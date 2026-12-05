import { buildNoticeEmbed } from '../config/noticeEmbed.js';
// ============================================================
//  handlers/extendModal.js
//  SECURITY FIXES:
//  - customId message ID validated as snowflake
//  - new end date validated: must be after current end date
//  - cannot extend a cancelled/ended vacation
//  - re-permission check (user could submit stale modal)
// ============================================================

import { applyExtended, buildExtendedLog, buildExtendedUserPanel } from '../config/embeds.js';
import { buildApprovedActionButtons }                from '../config/components.js';
import { CUSTOM_IDS, extractUserId, fieldValue, parseDate, parseDDMMYYYY, isApprover, isValidSnowflake, validateDateRange } from '../config/constants.js';
import { scheduleReminder, cancelReminder }          from '../config/reminderMap.js';
import { updateEndDate }                             from '../config/vacationStore.js';

import { getLogsChannel } from '../config/logger.js';

export async function handleExtendModal(interaction) {
  const { member, customId, guild } = interaction;

  try { await interaction.deferReply({ flags: 64 }); }
  catch (err) { console.error('[extendModal] defer:', err.message); return; }

  // ── Extract and validate panelMsgId from customId ─────────────
  const panelMsgId = customId.replace(CUSTOM_IDS.EXTEND_MODAL + '_', '');
  if (!isValidSnowflake(panelMsgId)) {
    await interaction.editReply({ embeds: [buildNoticeEmbed('❌ Invalid request ID.')]}).catch(() => {});
    return;
  }

  const requestMsgId = panelMsgId;

  // ── Read and validate new end date ────────────────────────────
  let rawNewEnd = '';
  try { rawNewEnd = interaction.fields.getTextInputValue('new_end_date').trim(); }
  catch (err) { await interaction.editReply({ embeds: [buildNoticeEmbed('❌ Error reading date.')]}).catch(() => {}); return; }

  const newEndDate = parseDate(rawNewEnd);
  if (!parseDDMMYYYY(newEndDate)) {
    await interaction.editReply({ embeds: [buildNoticeEmbed('❌ تاريخ غير صالح.\n|  Invalid date format. Use DD/MM/YYYY.')]}).catch(() => {});
    return;
  }

  // ── Fetch panel message ───────────────────────────────────────
  let panelMsg = null;
  try { panelMsg = await interaction.channel.messages.fetch(panelMsgId); }
  catch (err) { console.warn('[extendModal] Could not fetch panel msg:', err.message); }

  // ── Re-validate permission from panel embed ───────────────────
  const panelEmbed = panelMsg?.embeds[0];
  if (panelEmbed?.fields?.some(f => f.name.includes('Vacation Duration'))) {
    await interaction.editReply({ embeds: [buildNoticeEmbed('⚠️ لا يمكن تمديد الأجازة بالساعات من خلال نموذج التمديد اليومي. | Hourly vacations cannot use the daily extension form.')]}).catch(() => {});
    return;
  }
  const ownerId    = panelEmbed ? extractUserId(panelEmbed) : null;

  if (!isValidSnowflake(ownerId)) {
    await interaction.editReply({ embeds: [buildNoticeEmbed('❌ Could not identify vacation owner.')]}).catch(() => {});
    return;
  }

  const isOwner   = member.user.id === ownerId;
  const isOfficer = isApprover(member);

  if (!isOwner && !isOfficer) {
    await interaction.editReply({ embeds: [buildNoticeEmbed('❌ You are not allowed to manage this vacation.')]}).catch(() => {});
    return;
  }

  // ── Guard: vacation not cancelled ────────────────────────────
  if (panelEmbed) {
    const statusField = panelEmbed.fields?.find(f => f.name.includes('الحالة') || f.name.includes('Status'));
    if (statusField && (statusField.value.includes('Cancelled') || statusField.value.includes('ملغي') ||
                        statusField.value.includes('Rejected')  || statusField.value.includes('مرفوض'))) {
      await interaction.editReply({ embeds: [buildNoticeEmbed('⚠️ لا يمكن تمديد أجازة ملغية أو مرفوضة.\n|  Cannot extend a cancelled or rejected vacation.')]}).catch(() => {});
      return;
    }
  }

  // ── Validate new end > current end ───────────────────────────
  const endField = panelEmbed?.fields?.find(f => f.name.includes('تاريخ الانتهاء') || f.name.includes('End Date') || f.name.includes('الانتهاء'));
  const startField = panelEmbed?.fields?.find(f => f.name.includes('تاريخ البداية') || f.name.includes('Start Date') || f.name.includes('البداية'));
  const currentEndDate = endField?.value?.replace(/```/g, '').replace(/`/g, '').trim() || '—';
  const startDate      = startField?.value?.replace(/```/g, '').replace(/`/g, '').trim() || '—';

  if (!validateDateRange(currentEndDate, newEndDate)) {
    await interaction.editReply({
      embeds: [buildNoticeEmbed('❌ تاريخ الانتهاء الجديد يجب أن يكون بعد التاريخ الحالي (' + currentEndDate + ').\n|  New end date must be after current end (' + currentEndDate + ').')],
    }).catch(() => {});
    return;
  }

  const officerTag = '<@' + member.user.id + '>';
  const name       = panelEmbed ? (fieldValue(panelEmbed, 'الاسم') || fieldValue(panelEmbed, 'Name')) : '—';

  // ── Update panel embed ────────────────────────────────────────
  if (panelMsg && panelMsg.embeds[0]) {
    try {
      await panelMsg.edit({
        embeds:     [buildExtendedUserPanel(panelMsg.embeds[0], newEndDate)],
        components: [buildApprovedActionButtons()],
      });
    } catch (err) { console.error('[extendModal] edit panel:', err.message); }
  }

  // ── Update request embed in REQUESTS_CHANNEL ─────────────────
  if (requestMsgId && isValidSnowflake(requestMsgId)) {
    try {
      const requestsCh = await guild.channels.fetch(process.env.REQUESTS_CHANNEL_ID);
      const requestMsg = await requestsCh.messages.fetch(requestMsgId);
      await requestMsg.edit({
        embeds:     [applyExtended(requestMsg.embeds[0], officerTag, newEndDate)],
        components: [buildApprovedActionButtons()],
      });
    } catch (err) { console.warn('[extendModal] edit request embed:', err.message); }
  }

  // ── Update vacation store ─────────────────────────────────────
  updateEndDate(ownerId, newEndDate);

  // ── Reschedule reminder with new end date ─────────────────────
  const reminderKey = requestMsgId ?? panelMsgId;
  cancelReminder(reminderKey);
  scheduleReminder({ requestMsgId: reminderKey, ownerId, startDateStr: startDate, endDateStr: newEndDate, client: guild.client, guildId: guild.id, requestChannelId: guild.channels.cache.get(process.env.REQUESTS_CHANNEL_ID)?.id || process.env.REQUESTS_CHANNEL_ID });

  // ── DM owner if extended by officer ──────────────────────────
  if (member.user.id !== ownerId) {
    try {
      const u = await guild.client.users.fetch(ownerId);
      await u.send({ embeds: [buildNoticeEmbed('🔄 **تم تمديد أجازتك!**\n📅 تاريخ الانتهاء الجديد: ' + newEndDate + '\n\n🔄 **Your vacation has been extended!**\n📅 New end date: ' + newEndDate)] });
    } catch (err) { console.warn('[extendModal] DM:', err.message); }
  }

  await interaction.editReply({
    embeds: [buildNoticeEmbed('🔄 **تم التمديد.**\n👤 <@' + ownerId + '>\n📅 ' + currentEndDate + ' → ' + newEndDate)],
  }).catch(() => {});

  try {
    const logsCh = await getLogsChannel(guild.client);
    await logsCh.send({ embeds: [buildExtendedLog({ name, oldEndDate: currentEndDate, newEndDate, decidedBy: officerTag })] });
  } catch (err) { console.error('[extendModal] logs:', err.message); }
}
