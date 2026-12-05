import { buildNoticeEmbed } from '../config/noticeEmbed.js';
// Opens the leave type selector.
import { buildLeaveTypeButtons } from '../config/components.js';
export async function handleLeaveButton(interaction) {
  try {
    await interaction.reply({
      embeds: [buildNoticeEmbed('اختار نوع الأجازة | Choose vacation type:')],
      components: [buildLeaveTypeButtons()],
      flags: 64,
    });
  } catch (err) { console.error('[leaveButton] Error:', err.message); }
}
