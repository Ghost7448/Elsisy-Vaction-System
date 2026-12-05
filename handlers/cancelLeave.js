import { buildNoticeEmbed } from '../config/noticeEmbed.js';
import { applyCancelled, buildCancelledLog, buildCancelledUserPanel } from '../config/embeds.js';
import { buildCancelModal, buildDisabledButtons } from '../config/components.js';
import { CUSTOM_IDS, isApprover, extractUserId, fieldValue, isValidSnowflake } from '../config/constants.js';
import { cancelReminder } from '../config/reminderMap.js';
import { removeVacation } from '../config/vacationStore.js';
import { getRequestFromPanel, removeUserPanelByPanelId } from '../config/pendingMap.js';
import { getLogsChannel } from '../config/logger.js';

const inProgress = new Set();

function getStatus(embed) {
  return embed?.fields?.find(f => f.name.includes('الحالة') || f.name.includes('Status'))?.value ?? '';
}

function isFinalStatus(embed) {
  const status = getStatus(embed);
  return status.includes('Cancelled') || status.includes('ملغي') ||
    status.includes('Rejected') || status.includes('مرفوض') ||
    status.includes('Expired') || status.includes('انتهت');
}

export async function handleCancelLeave(interaction) {
  const { member, message } = interaction;
  const embed = message.embeds[0];
  const ownerId = embed ? extractUserId(embed) : null;

  if (!isValidSnowflake(ownerId)) {
    await interaction.reply({ embeds: [buildNoticeEmbed('❌ Could not identify vacation owner.')], flags: 64 }).catch(() => {});
    return;
  }

  if (member.user.id !== ownerId && !isApprover(member)) {
    await interaction.reply({ embeds: [buildNoticeEmbed('❌ You are not allowed to manage this vacation.')], flags: 64 }).catch(() => {});
    return;
  }

  if (isFinalStatus(embed)) {
    await interaction.reply({ embeds: [buildNoticeEmbed('⚠️ هذه الأجازة ملغية أو مرفوضة أو منتهية بالفعل.\\n| This vacation is already in a final state.')], flags: 64 }).catch(() => {});
    return;
  }

  try {
    await interaction.showModal(buildCancelModal(message.id));
  } catch (err) {
    console.error('[cancelLeave] showModal:', err.message);
    if (!interaction.replied && !interaction.deferred) {
      await interaction.reply({ embeds: [buildNoticeEmbed('❌ تعذر فتح نموذج سبب الإلغاء.')], flags: 64 }).catch(() => {});
    }
  }
}

export async function handleCancelModal(interaction) {
  const { member, customId, channel, guild } = interaction;
  await interaction.deferReply({ flags: 64 }).catch(() => {});

  const messageId = customId.replace(CUSTOM_IDS.CANCEL_MODAL + '_', '');
  if (!isValidSnowflake(messageId)) {
    await interaction.editReply({ embeds: [buildNoticeEmbed('❌ Invalid vacation panel ID.')] }).catch(() => {});
    return;
  }

  if (inProgress.has(messageId)) {
    await interaction.editReply({ embeds: [buildNoticeEmbed('⏳ جاري معالجة الإلغاء بالفعل.')] }).catch(() => {});
    return;
  }
  inProgress.add(messageId);

  try {
    let cancellationReason = interaction.fields.getTextInputValue('cancellation_reason').trim();
    cancellationReason = cancellationReason.replace(/<@[!&]?\\d+>/g, '[mention]');
    if (!cancellationReason) {
      await interaction.editReply({ embeds: [buildNoticeEmbed('❌ لازم تكتب سبب الإلغاء.')] }).catch(() => {});
      return;
    }

    const panelMsg = await channel.messages.fetch(messageId).catch(() => null);
    if (!panelMsg?.embeds?.[0]) {
      await interaction.editReply({ embeds: [buildNoticeEmbed('❌ لم يتم العثور على لوحة الأجازة.')] }).catch(() => {});
      return;
    }

    const embed = panelMsg.embeds[0];
    const ownerId = extractUserId(embed);
    if (!isValidSnowflake(ownerId)) {
      await interaction.editReply({ embeds: [buildNoticeEmbed('❌ Could not identify vacation owner.')] }).catch(() => {});
      return;
    }

    if (member.user.id !== ownerId && !isApprover(member)) {
      await interaction.editReply({ embeds: [buildNoticeEmbed('🚫 ليس لديك صلاحية إلغاء الأجازة.')] }).catch(() => {});
      return;
    }
    if (isFinalStatus(embed)) {
      await interaction.editReply({ embeds: [buildNoticeEmbed('⚠️ الأجازة تمت معالجتها بالفعل ولا يمكن إلغاؤها مرة أخرى.')] }).catch(() => {});
      return;
    }

    const officerTag = '<@' + member.user.id + '>';
    const name = fieldValue(embed, 'الاسم') || fieldValue(embed, 'Name');

    await panelMsg.edit({
      embeds: [buildCancelledUserPanel(embed, cancellationReason)],
      components: [buildDisabledButtons()],
    });

    const requestMsgId = getRequestFromPanel(messageId) || messageId;
    if (isValidSnowflake(requestMsgId)) {
      try {
        const requestsCh = await guild.channels.fetch(process.env.REQUESTS_CHANNEL_ID);
        const requestMsg = await requestsCh.messages.fetch(requestMsgId);
        if (requestMsg.embeds[0]) {
          await requestMsg.edit({
            embeds: [applyCancelled(requestMsg.embeds[0], officerTag, cancellationReason)],
            components: [buildDisabledButtons()],
          });
        }
      } catch (err) {
        console.warn('[cancelLeave] update request embed:', err.message);
      }
    }

    removeUserPanelByPanelId(messageId);
    cancelReminder(requestMsgId);
    removeVacation(ownerId);

    try {
      const ownerMember = await guild.members.fetch(ownerId);
      if (ownerMember.roles.cache.has(process.env.VACATION_ROLE_ID)) {
        await ownerMember.roles.remove(process.env.VACATION_ROLE_ID);
      }
    } catch (err) {
      console.error('[cancelLeave] remove role:', err.message);
    }

    let dmSent = false;
    try {
      const user = await guild.client.users.fetch(ownerId);
      await user.send({
        embeds: [buildNoticeEmbed(
          '🚫 **تم إلغاء أجازتك.**\\n📝 **سبب الإلغاء:**\\n' + cancellationReason +
          '\\n\\n🚫 **Your vacation has been cancelled.**\\n📝 **Cancellation reason:**\\n' + cancellationReason
        )],
      });
      dmSent = true;
    } catch (err) {
      console.warn('[cancelLeave] DM:', err.message);
    }

    await interaction.editReply({
      embeds: [buildNoticeEmbed(
        '🚫 **تم إلغاء الأجازة.**\\n👤 <@' + ownerId + '>\\n📝 **السبب:** ' + cancellationReason +
        (dmSent ? '\\n✉️ تم إرسال رسالة للشخص على الخاص.' : '\\n⚠️ تعذر إرسال DM (قد تكون الرسائل الخاصة مغلقة).')
      )],
    }).catch(() => {});

    try {
      const logsCh = await getLogsChannel(guild.client);
      await logsCh.send({ embeds: [buildCancelledLog({ name, decidedBy: officerTag, cancellationReason })] });
    } catch (err) {
      console.error('[cancelLeave] logs:', err.message);
    }
  } catch (err) {
    console.error('[cancelLeave] modal submit:', err);
    await interaction.editReply({ embeds: [buildNoticeEmbed('❌ حصل خطأ أثناء إلغاء الأجازة.')] }).catch(() => {});
  } finally {
    inProgress.delete(messageId);
  }
}
