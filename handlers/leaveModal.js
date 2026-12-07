import { buildNoticeEmbed } from '../config/noticeEmbed.js';
import { buildRequestEmbed, buildHourlyRequestEmbed } from '../config/embeds.js';
import { buildActionButtons } from '../config/components.js';
import { parseDate, parseDDMMYYYY, validateDateRange, parseHourlyDuration, formatDuration, cairoTodayString } from '../config/constants.js';
import { storePending } from '../config/pendingMap.js';
import { incSubmitted } from '../config/vacationStore.js';

export async function handleLeaveModal(interaction, leaveType = 'daily') {
  try { await interaction.deferReply({ flags: 64 }); }
  catch (err) { console.error('[leaveModal] defer:', err.message); return; }

  const { user, guild } = interaction;
  let badge, name = '', startDate = '', endDate = '', durationMinutes = 0, reason;
  try {
    badge = interaction.fields.getTextInputValue('badge_number').trim();
    reason = interaction.fields.getTextInputValue('reason').trim();
    if (leaveType === 'hourly') {
      const rawDuration = interaction.fields.getTextInputValue('duration').trim();
      durationMinutes = parseHourlyDuration(rawDuration);
      if (!durationMinutes) {
        await interaction.editReply({
          embeds: [buildNoticeEmbed('❌ مدة الأجازة غير مفهومة أو خارج الحد المسموح. اكتب مدة من دقيقة إلى 23 ساعة. أمثلة: ساعة، ساعتين، ساعة ونص، 1:20، 1:30، 2.5، 3 ساعات، 4، 5، 10، 12، 23 ساعة، 90 دقيقة، 23:00.\\n| Invalid duration. Use a duration from 1 minute to 23 hours.')],
        }).catch(() => {});
        return;
      }
    } else {
      name = interaction.fields.getTextInputValue('name').trim();

      // Daily vacation starts on the Cairo calendar date when the request is submitted.
      startDate = cairoTodayString();
      endDate = parseDate(interaction.fields.getTextInputValue('end_date').trim(), startDate);

      if (!parseDDMMYYYY(startDate) || !parseDDMMYYYY(endDate) || !validateDateRange(startDate, endDate)) {
        await interaction.editReply({
          embeds: [buildNoticeEmbed('❌ تاريخ الانتهاء غير صالح أو أقدم من تاريخ تقديم الطلب. اكتب اليوم/الشهر فقط أو اليوم/الشهر/السنة. أمثلة: 20/1، 20-01، 20.01، 20 1، 20/01/2026، ٢٠/١، 20 يناير، Jan 20.\\n| Invalid end date. Use DD/MM or DD/MM/YYYY, and it cannot be before the submission date.')],
        }).catch(() => {});
        return;
      }
    }
  } catch (err) {
    console.error('[leaveModal] read fields:', err.message);
    await interaction.editReply({ embeds: [buildNoticeEmbed('❌ خطأ في قراءة البيانات. | Error reading form data.')]}).catch(() => {});
    return;
  }

  const requestsChannel = await guild.channels.fetch(process.env.REQUESTS_CHANNEL_ID).catch(err => {
    console.error('[leaveModal] fetch REQUESTS_CHANNEL:', err.message); return null;
  });
  if (!requestsChannel) {
    await interaction.editReply({ embeds: [buildNoticeEmbed('❌ قناة الطلبات غير موجودة. | Requests channel not found.')]}).catch(() => {});
    return;
  }

  const common = {
    badge, reason, submittedBy: user.username + ' (' + user.tag + ')',
    userId: user.id, avatarUrl: user.displayAvatarURL({ dynamic: true }),
  };
  const embed = leaveType === 'hourly'
    ? buildHourlyRequestEmbed({ ...common, durationMinutes, durationText: formatDuration(durationMinutes) })
    : buildRequestEmbed({ ...common, name, startDate, endDate });

  try {
    const requestMsg = await requestsChannel.send({
      content: '📬 طلب أجازة جديد من <@' + user.id + '>',
      allowedMentions: { users: [user.id] },
      embeds: [embed],
      components: [buildActionButtons()],
    });
    storePending(requestMsg.id, null);
    incSubmitted();
    await interaction.editReply({
      embeds: [buildNoticeEmbed('📨 تم إرسال طلب الأجازة وهو قيد المراجعة.\\n⏳ Your leave request has been submitted and is under review.')],
    }).catch(() => {});
  } catch (err) {
    console.error('[leaveModal] send request:', err.message);
    await interaction.editReply({ embeds: [buildNoticeEmbed('❌ فشل إرسال الطلب. | Failed to send request.')]}).catch(() => {});
  }
}
