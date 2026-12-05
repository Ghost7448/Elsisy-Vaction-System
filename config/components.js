// ============================================================
// config/components.js – EMS Leave Management System
// ============================================================
import {
  ActionRowBuilder, ButtonBuilder, ButtonStyle,
  ModalBuilder, TextInputBuilder, TextInputStyle,
} from 'discord.js';
import { CUSTOM_IDS } from './constants.js';

export function buildSubmitButton() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(CUSTOM_IDS.LEAVE_BUTTON)
      .setLabel('تقديم طلب أجازة | Submit Leave Request').setStyle(ButtonStyle.Secondary)
  );
}

export function buildLeaveTypeButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(CUSTOM_IDS.DAILY_LEAVE_BUTTON)
      .setLabel('Daily Vacation').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(CUSTOM_IDS.HOURLY_LEAVE_BUTTON)
      .setLabel('Hourly Vacation').setStyle(ButtonStyle.Success),
  );
}

export function buildActionButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(CUSTOM_IDS.APPROVE_LEAVE).setLabel('✔️ موافقة | Approve').setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(CUSTOM_IDS.REJECT_LEAVE).setLabel('❌ رفض | Reject').setStyle(ButtonStyle.Danger)
  );
}
export function buildApprovedActionButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(CUSTOM_IDS.EXTEND_LEAVE).setLabel('🔄 تمديد الأجازة | Extend Leave').setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(CUSTOM_IDS.CANCEL_LEAVE).setLabel('🚫 إلغاء الأجازة | Cancel Leave').setStyle(ButtonStyle.Danger)
  );
}
export function buildDisabledButtons() {
  return new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId(CUSTOM_IDS.APPROVE_LEAVE).setLabel('✔️ موافقة | Approve').setStyle(ButtonStyle.Success).setDisabled(true),
    new ButtonBuilder().setCustomId(CUSTOM_IDS.REJECT_LEAVE).setLabel('❌ رفض | Reject').setStyle(ButtonStyle.Danger).setDisabled(true)
  );
}

export function buildLeaveModal() {
  return new ModalBuilder().setCustomId(CUSTOM_IDS.LEAVE_MODAL)
    .setTitle('🩺 Daily Vacation | أجازة يومية')
    .addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('badge_number').setLabel('Kick User').setStyle(TextInputStyle.Short).setPlaceholder('Example: Kareem_T_1').setRequired(true).setMaxLength(15)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('name').setLabel('الاسم الكامل | Full Name').setStyle(TextInputStyle.Short).setPlaceholder('Example: Kareem Tarek').setRequired(true).setMinLength(2).setMaxLength(80)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('start_date').setLabel('تاريخ البداية | Start Date').setStyle(TextInputStyle.Short).setPlaceholder('20/1, 20-01, 20.01, 20 1, 20/01/2026, ٢٠/١, 20 يناير').setRequired(true).setMaxLength(20)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('end_date').setLabel('تاريخ الانتهاء | End Date').setStyle(TextInputStyle.Short).setPlaceholder('25/1, 25-01, 25.01, 25 1, 25/01/2026, ٢٥/١, 25 يناير').setRequired(true).setMaxLength(20)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('reason').setLabel('سبب الأجازة | Reason for Leave').setStyle(TextInputStyle.Paragraph).setPlaceholder('اكتب سبب طلب الأجازة / Describe the reason').setRequired(true).setMaxLength(600))
    );
}

export function buildHourlyLeaveModal() {
  return new ModalBuilder().setCustomId(CUSTOM_IDS.HOURLY_LEAVE_MODAL)
    .setTitle('⏱️ Hourly Vacation | أجازة بالساعات')
    .addComponents(
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('badge_number').setLabel('Kick User').setStyle(TextInputStyle.Short).setPlaceholder('Example: Kareem_T_1').setRequired(true).setMaxLength(15)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('duration').setLabel('Vacation Duration | مدة الأجازة').setStyle(TextInputStyle.Short).setPlaceholder('ساعة، ساعتين، 1:30، 2.5، 3، 5، 10، 12، 23 ساعة، 23:00...').setRequired(true).setMaxLength(40)),
      new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('reason').setLabel('Reason for Leave | سبب الأجازة').setStyle(TextInputStyle.Paragraph).setPlaceholder('اكتب سبب طلب الأجازة / Describe the reason').setRequired(true).setMaxLength(600))
    );
}

export function buildRejectionModal(messageId) {
  return new ModalBuilder().setCustomId(CUSTOM_IDS.REJECT_MODAL+'_'+messageId).setTitle('❌ سبب الرفض | Rejection Reason')
    .addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('rejection_reason').setLabel('سبب الرفض | Reason for Rejection').setStyle(TextInputStyle.Paragraph).setPlaceholder('اكتب سبب الرفض / Explain the reason').setRequired(true).setMaxLength(400)));
}
export function buildExtendModal(messageId) {
  return new ModalBuilder().setCustomId(CUSTOM_IDS.EXTEND_MODAL+'_'+messageId).setTitle('🔄 تمديد الأجازة | Extend Leave')
    .addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('new_end_date').setLabel('تاريخ الانتهاء الجديد | New End Date').setStyle(TextInputStyle.Short).setPlaceholder('e.g. 20/05/2026 or 20052026').setRequired(true).setMaxLength(20)));
}

export function buildCancelModal(messageId) {
  return new ModalBuilder().setCustomId(CUSTOM_IDS.CANCEL_MODAL + '_' + messageId)
    .setTitle('🚫 سبب إلغاء الأجازة | Cancellation Reason')
    .addComponents(
      new ActionRowBuilder().addComponents(
        new TextInputBuilder().setCustomId('cancellation_reason')
          .setLabel('سبب الإلغاء | Reason for Cancellation')
          .setStyle(TextInputStyle.Paragraph)
          .setPlaceholder('اكتب سبب إلغاء الأجازة / Explain why this vacation is being cancelled')
          .setRequired(true).setMaxLength(600)
      )
    );
}
