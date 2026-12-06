import { buildNoticeEmbed } from '../config/noticeEmbed.js';
// ============================================================
// handlers/approve.js – approve daily and hourly vacations
// ============================================================
import { applyApproved, buildApprovedLog } from '../config/embeds.js';
import { buildApprovedActionButtons } from '../config/components.js';
import {
  isApprover, extractUserId, fieldValue, isValidSnowflake,
  validateDateRange, parseHourlyDuration, formatDuration, cairoTodayString, isSuperAdmin,
} from '../config/constants.js';
import { popPending } from '../config/pendingMap.js';
import { scheduleReminder, scheduleHourlyReminder } from '../config/reminderMap.js';
import { addVacation, incApproved, getVacation, consumeWeeklyVacation } from '../config/vacationStore.js';
import { getLogsChannel } from '../config/logger.js';

const inProgress = new Set();

export async function handleApprove(interaction) {
  const { member, message, guild } = interaction;
  if (!isApprover(member)) {
    await interaction.reply({ embeds: [buildNoticeEmbed('🚫 ليس لديك صلاحية للموافقة. | Not authorized.')], flags: 64 }).catch(() => {});
    return;
  }
  const originalEmbed = message.embeds[0];
  if (!originalEmbed) {
    await interaction.reply({ embeds: [buildNoticeEmbed('❌ Embed not found.')], flags: 64 }).catch(() => {});
    return;
  }
  const statusField = originalEmbed.fields?.find(f => f.name.includes('الحالة') || f.name.includes('Status'));
  if (statusField && !statusField.value.includes('Pending') && !statusField.value.includes('قيد')) {
    await interaction.reply({ embeds: [buildNoticeEmbed('⚠️ هذا الطلب تمت معالجته بالفعل. | Already processed.')], flags: 64 }).catch(() => {});
    return;
  }
  if (inProgress.has(message.id)) {
    await interaction.reply({ embeds: [buildNoticeEmbed('⏳ جاري المعالجة... | Already being processed.')], flags: 64 }).catch(() => {});
    return;
  }
  inProgress.add(message.id);
  try { await interaction.deferUpdate(); }
  catch (err) { inProgress.delete(message.id); console.error('[approve] deferUpdate:', err.message); return; }

  try {
    const officerTag = '<@' + member.user.id + '>';
    const ownerId = extractUserId(originalEmbed);
    if (!isValidSnowflake(ownerId)) {
      await interaction.followUp({ embeds: [buildNoticeEmbed('❌ Could not identify request owner. Contact admin.')], flags: 64 }).catch(() => {});
      return;
    }

    // Members currently holding the vacation role cannot approve anyone else's request.
    const vacationRoleId = process.env.VACATION_ROLE_ID;
    if (vacationRoleId && member?.roles?.cache?.has(vacationRoleId)) {
      await interaction.followUp({
        embeds: [buildNoticeEmbed('🚫 مينفعش توافق على أجازة حد تاني وإنت معاك رتبة الأجازة. لازم تشيل رتبة الأجازة الأول.\\nYou cannot approve another member\'s vacation while you have the vacation role.')],
        flags: 64,
      }).catch(() => {});
      return;
    }

    // A requester must never approve their own vacation, even if they have
    // an approver role.
    if (interaction.user.id === ownerId && !isSuperAdmin(interaction.user.id)) {
      await interaction.followUp({
        embeds: [buildNoticeEmbed('🚫 مينفعش توافق على طلب الأجازة بتاعك. لازم مسؤول تاني يوافق عليه.\\nYou cannot approve your own vacation request. Another approver must review it.')],
        flags: 64,
      }).catch(() => {});
      return;
    }
    const hourly = originalEmbed.fields?.some(f => f.name.includes('Vacation Duration'));
    const name = fieldValue(originalEmbed, 'الاسم') !== '—'
      ? fieldValue(originalEmbed, 'الاسم')
      : (fieldValue(originalEmbed, 'Name') !== '—' ? fieldValue(originalEmbed, 'Name') : fieldValue(originalEmbed, 'Kick User'));
    const badge = fieldValue(originalEmbed, 'Kick User') !== '—'
      ? fieldValue(originalEmbed, 'Kick User')
      : (fieldValue(originalEmbed, 'الرقم الوظيفي') || fieldValue(originalEmbed, 'Badge Number'));
    const reason = fieldValue(originalEmbed, 'سبب الأجازة') !== '—'
      ? fieldValue(originalEmbed, 'سبب الأجازة')
      : fieldValue(originalEmbed, 'Reason');

    if (getVacation(ownerId)) {
      await interaction.followUp({ embeds: [buildNoticeEmbed('⚠️ العضو لديه أجازة نشطة بالفعل. ألغِ الأجازة الحالية أولاً. | This member already has an active vacation.')], flags: 64 }).catch(() => {});
      return;
    }

    let startDate, endDate, durationMinutes = null, endAt = null;
    if (hourly) {
      const rawDuration = fieldValue(originalEmbed, 'Vacation Duration');
      durationMinutes = parseHourlyDuration(rawDuration);
      if (!durationMinutes) {
        await interaction.followUp({ embeds: [buildNoticeEmbed('❌ مدة الأجازة الموجودة في الطلب غير صالحة؛ لم يتم اعتماد الطلب.')], flags: 64 }).catch(() => {});
        return;
      }
      startDate = cairoTodayString();
      endDate = formatDuration(durationMinutes);
    } else {
      startDate = fieldValue(originalEmbed, 'تاريخ البداية') !== '—'
        ? fieldValue(originalEmbed, 'تاريخ البداية') : fieldValue(originalEmbed, 'Start Date');
      endDate = fieldValue(originalEmbed, 'تاريخ الانتهاء') !== '—'
        ? fieldValue(originalEmbed, 'تاريخ الانتهاء') : fieldValue(originalEmbed, 'End Date');
      if (!validateDateRange(startDate, endDate)) {
        await interaction.followUp({ embeds: [buildNoticeEmbed('❌ نطاق التواريخ غير صالح؛ لم يتم اعتماد الطلب.')], flags: 64 }).catch(() => {});
        return;
      }
    }

    // Enforce a maximum of 3 approved vacations per 7-day period.
    // Daily and hourly vacations share the same allowance.
    const weeklyUsage = isSuperAdmin(ownerId)
      ? { allowed: true }
      : consumeWeeklyVacation(ownerId);
    if (!weeklyUsage.allowed) {
      await interaction.followUp({
        embeds: [buildNoticeEmbed('⛔ **وصلت للحد الأقصى من الأجازات.**\n' +
          'مسموح لك بـ **3 أجازات فقط خلال 7 أيام**. هيتجدد رصيدك <t:' +
          Math.floor(weeklyUsage.resetAt / 1000) + ':R>.\n' +
          '⛔ You have reached the limit of 3 approved vacations per 7 days. Your allowance resets <t:' +
          Math.floor(weeklyUsage.resetAt / 1000) + ':R>.')],
        flags: 64,
      }).catch(() => {});
      return;
    }

    await message.edit({
      embeds: [applyApproved(originalEmbed, officerTag)],
      components: [buildApprovedActionButtons()],
    });

    const submitMsgId = popPending(message.id);
    if (submitMsgId) {
      try {
        const ch = await guild.channels.fetch(process.env.SUBMIT_CHANNEL_ID);
        const msg = await ch.messages.fetch(submitMsgId);
        await msg.delete();
      } catch (err) { console.warn('[approve] delete pending:', err.message); }
    }

    const ownerMember = await guild.members.fetch(ownerId).catch(err => {
      console.error('[approve] fetch member:', err.message); return null;
    });
    if (ownerMember && !ownerMember.roles.cache.has(process.env.VACATION_ROLE_ID)) {
      await ownerMember.roles.add(process.env.VACATION_ROLE_ID).catch(err => console.error('[approve] assign role:', err.message));
    }

    if (hourly) endAt = Date.now() + durationMinutes * 60000;

    const entry = {
      ownerId, name, badge, startDate, endDate,
      leaveType: hourly ? 'hourly' : 'daily',
      ...(hourly ? { durationMinutes, endAt } : {}),
      requestMsgId: message.id, requestChannelId: message.channel.id, guildId: guild.id,
    };
    addVacation(entry);
    incApproved();

    if (hourly) {
      scheduleHourlyReminder({
        requestMsgId: message.id, ownerId, endAt,
        client: guild.client, guildId: guild.id, requestChannelId: message.channel.id,
      });
    } else {
      scheduleReminder({
        requestMsgId: message.id, ownerId, startDateStr: startDate, endDateStr: endDate,
        client: guild.client, guildId: guild.id, requestChannelId: message.channel.id,
      });
    }

    let dmSent = false;
    try {
      const u = await guild.client.users.fetch(ownerId);
      if (hourly) {
        const dmText = '✅ تمت الموافقة على أجازتك بالساعات!\n⏱️ المدة: ' + formatDuration(durationMinutes) +
          '\n⏰ بدأ حساب المدة من وقت الموافقة وتنتهي تلقائياً.\n\nYour hourly vacation is approved for ' + formatDuration(durationMinutes) + '.';
        await u.send({ embeds: [buildNoticeEmbed(dmText)] });
      } else {
        const dmText = '✅ تمت الموافقة على طلب أجازتك!\n📅 من ' + startDate + ' إلى ' + endDate +
          '\n\nYour vacation request has been approved!\nFrom ' + startDate + ' to ' + endDate;
        await u.send({ embeds: [buildNoticeEmbed(dmText)] });
      }
      dmSent = true;
    } catch (err) { console.warn('[approve] DM:', err.message); }

    await interaction.followUp({
      embeds: [buildNoticeEmbed('✅ تمت الموافقة.\n👤 <@' + ownerId + '>\n' +
        (hourly ? '⏱️ ' + formatDuration(durationMinutes) : '📅 ' + startDate + ' ← ' + endDate) +
        '\n' + '📊 الأجازات المستخدمة: ' + weeklyUsage.count + '/3 خلال الفترة الحالية.' + '\n' +
        (dmSent ? '✉️ DM sent.' : '⚠️ DM not sent (closed).'))],
      flags: 64,
    }).catch(() => {});

    try {
      const logsCh = await getLogsChannel(guild.client);
      await logsCh.send({ embeds: [buildApprovedLog({
        name, startDate: hourly ? 'وقت الموافقة' : startDate,
        endDate: hourly ? formatDuration(durationMinutes) : endDate,
        reason, decidedBy: officerTag,
        leaveType: hourly ? 'hourly' : 'daily',
        durationMinutes: hourly ? durationMinutes : undefined,
        endAt: hourly ? endAt : undefined,
      })] });
    } catch (err) { console.error('[approve] logs:', err.message); }
  } finally {
    inProgress.delete(message.id);
  }
}
