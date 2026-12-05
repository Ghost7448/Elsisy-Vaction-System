import { buildNoticeEmbed } from '../config/noticeEmbed.js';
// Opens the leave type selector.
import { buildLeaveTypeButtons } from '../config/components.js';
import { getWeeklyVacationStatus } from '../config/vacationStore.js';
import { isSuperAdmin } from '../config/constants.js';
export async function replyWeeklyLimitIfReached(interaction) {
  if (isSuperAdmin(interaction.user.id)) return false;
  const status = getWeeklyVacationStatus(interaction.user.id);
  if (status.allowed) return false;

  const resetTimestamp = Math.floor(status.resetAt / 1000);
  await interaction.reply({
    embeds: [buildNoticeEmbed('⛔ **وصلت للحد الأقصى من الأجازات.**\n' +
      'مسموح لك بـ **3 أجازات فقط خلال 7 أيام**. هيتجدد رصيدك <t:' +
      resetTimestamp + ':R>.\n' +
      '⛔ You have reached the limit of 3 approved vacations per 7 days. Your allowance resets <t:' +
      resetTimestamp + ':R>.')],
    flags: 64,
  });
  return true;
}

export async function handleLeaveButton(interaction) {
  try {
    if (await replyWeeklyLimitIfReached(interaction)) return;
    await interaction.reply({
      embeds: [buildNoticeEmbed('اختار نوع الأجازة | Choose vacation type:')],
      components: [buildLeaveTypeButtons()],
      flags: 64,
    });
  } catch (err) { console.error('[leaveButton] Error:', err.message); }
}
