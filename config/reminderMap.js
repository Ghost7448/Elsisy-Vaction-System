import { buildNoticeEmbed } from './noticeEmbed.js';
// ============================================================
// config/reminderMap.js
// Reminder + automatic vacation expiration.
// ============================================================

import { cairoEndOfDay, parseDDMMYYYY, isValidSnowflake } from './constants.js';
import { removeVacation, getVacation } from './vacationStore.js';
import { applyExpired, buildExpiredUserPanel } from './embeds.js';

const MAX_TIMEOUT_MS = 2147483647;
const handles = new Map();

function safeUnref(t) { if (t?.unref) t.unref(); }

function hasManageButtons(message) {
  if (!message?.components?.length) return false;
  let hasExtend = false;
  let hasCancel = false;
  for (const row of message.components) {
    for (const component of row.components ?? []) {
      if (component.customId === 'extend_leave') hasExtend = true;
      if (component.customId === 'cancel_leave') hasCancel = true;
    }
  }
  return hasExtend && hasCancel;
}

async function updateExpiredMessage(channel, messageId, isUserPanel = false) {
  if (!channel || !messageId) return false;
  try {
    const message = await channel.messages.fetch(messageId);
    if (!message.embeds?.[0]) return false;

    // Never overwrite a vacation that was cancelled or rejected.
    const statusField = message.embeds[0].fields?.find(
      field => field.name.includes('الحالة') || field.name.includes('Status')
    );
    if (statusField && (
      statusField.value.includes('Cancelled') ||
      statusField.value.includes('ملغي') ||
      statusField.value.includes('Rejected') ||
      statusField.value.includes('مرفوض')
    )) {
      console.log('[expiry] Skipped cancelled/rejected message ' + messageId + '.');
      return false;
    }

    const expiredEmbed = isUserPanel
      ? buildExpiredUserPanel(message.embeds[0])
      : applyExpired(message.embeds[0]);

    await message.edit({ embeds: [expiredEmbed], components: [] });
    console.log('[expiry] Updated message ' + messageId + ' to Expired and removed management buttons.');
    return true;
  } catch (err) {
    console.warn('[expiry] Could not update message ' + messageId + ': ' + err.message);
    return false;
  }
}

export function scheduleReminder({ requestMsgId, ownerId, startDateStr, endDateStr, client, guildId, requestChannelId, panelMsgId, panelChannelId }) {
  cancelReminder(requestMsgId);

  if (!isValidSnowflake(ownerId)) return;
  const endDate = parseDDMMYYYY(endDateStr);
  const startDate = parseDDMMYYYY(startDateStr);
  if (!endDate || !startDate || endDate.getTime() <= startDate.getTime()) return;

  const endMs = cairoEndOfDay(endDateStr);
  if (endMs === null) return;
  if (endMs <= Date.now()) {
    // Run expiration immediately for already-ended vacations.
    setTimeout(() => fireVacationEnd({ ownerId, client, requestMsgId, guildId, requestChannelId, panelMsgId, panelChannelId }), 1000).unref?.();
    return;
  }

  const now = Date.now();
  const endIn = endMs - now;
  const durationDays = Math.max(1, Math.ceil((cairoEndOfDay(endDateStr) - cairoEndOfDay(startDateStr)) / 86400000));
  const offsetMs = durationDays > 3 ? 86400000 : 43200000;
  const reminderIn = endMs - offsetMs - now;

  let reminderHandle = null;
  if (reminderIn > 0 && reminderIn <= MAX_TIMEOUT_MS) {
    reminderHandle = setTimeout(() => fireReminder({ ownerId, endDateStr, client, requestChannelId }), reminderIn);
    safeUnref(reminderHandle);
  } else if (reminderIn <= 0) {
    reminderHandle = setTimeout(() => fireReminder({ ownerId, endDateStr, client, requestChannelId }), 5000);
    safeUnref(reminderHandle);
  }

  let endHandle = null;
  if (endIn <= MAX_TIMEOUT_MS) {
    endHandle = setTimeout(() => {
      handles.delete(requestMsgId);
      fireVacationEnd({ ownerId, client, requestMsgId, guildId, requestChannelId, panelMsgId, panelChannelId });
    }, endIn);
    safeUnref(endHandle);
  }

  handles.set(requestMsgId, { reminder: reminderHandle, end: endHandle });
  console.log('[reminder] Scheduled expiration for ' + ownerId + ' on ' + endDateStr);
}

export function scheduleHourlyReminder({ requestMsgId, ownerId, endAt, client, guildId, requestChannelId }) {
  cancelReminder(requestMsgId);
  if (!isValidSnowflake(ownerId) || !Number.isFinite(Number(endAt))) return false;
  const delay = Number(endAt) - Date.now();
  if (delay <= 0) {
    const timer = setTimeout(() => {
      handles.delete(requestMsgId);
      fireVacationEnd({ ownerId, client, requestMsgId, guildId, requestChannelId });
    }, 50);
    safeUnref(timer);
    handles.set(requestMsgId, { end: timer });
    return true;
  }
  if (delay > MAX_TIMEOUT_MS) return false;
  const timer = setTimeout(() => {
    handles.delete(requestMsgId);
    fireVacationEnd({ ownerId, client, requestMsgId, guildId, requestChannelId });
  }, delay);
  safeUnref(timer);
  handles.set(requestMsgId, { end: timer });
  console.log('[reminder] Scheduled hourly expiration for ' + ownerId + ' at ' + new Date(Number(endAt)).toISOString());
  return true;
}

export function cancelReminder(requestMsgId) {
  const h = handles.get(requestMsgId);
  if (!h) return;
  if (h.reminder) clearTimeout(h.reminder);
  if (h.end) clearTimeout(h.end);
  handles.delete(requestMsgId);
}

async function fireReminder({ ownerId, endDateStr, client, requestChannelId }) {
  try {
    const user = await client.users.fetch(ownerId);
    await user.send({ embeds: [buildNoticeEmbed('⏰ **أجازتك هتنتهي قريب!**\n📅 تاريخ الانتهاء: ' + endDateStr + '\n\n⏰ **Your vacation is about to end!**\n📅 End date: ' + endDateStr)] });
  } catch (err) { console.warn('[reminder] DM:', err.message); }

  try {
    const ch = await client.channels.fetch(requestChannelId || process.env.REQUESTS_CHANNEL_ID);
    if (ch?.isTextBased()) await ch.send({ content: '<@' + ownerId + '>', allowedMentions: { users: [ownerId] }, embeds: [buildNoticeEmbed('⏰ **الأجازة قاربت على الانتهاء  |  Vacation ending soon**\n📅 ' + endDateStr)] });
  } catch (err) { console.warn('[reminder] channel notification:', err.message); }
}

export async function fireVacationEnd({ ownerId, client, requestMsgId, guildId, requestChannelId, panelMsgId, panelChannelId }) {
  // A cancelled vacation is removed from the active store. This guard also
  // prevents a stale timer from expiring a newer vacation for the same user.
  const activeVacation = getVacation(ownerId);
  if (!activeVacation || activeVacation.requestMsgId !== requestMsgId) {
    console.log('[expiry] Ignored stale/cancelled expiration for ' + ownerId + '.');
    return false;
  }

  console.log('[expiry] Vacation expired for ' + ownerId);

  try {
    const requestChannel = await client.channels.fetch(requestChannelId || process.env.REQUESTS_CHANNEL_ID);
    await updateExpiredMessage(requestChannel, requestMsgId, false);
  } catch (err) { console.warn('[expiry] Request message:', err.message); }

  if (panelMsgId && panelChannelId) {
    try {
      const panelChannel = await client.channels.fetch(panelChannelId);
      await updateExpiredMessage(panelChannel, panelMsgId, true);
    } catch (err) { console.warn('[expiry] User panel:', err.message); }
  }

  removeVacation(ownerId);

  try {
    const sourceGuild = await client.guilds.fetch(guildId || process.env.GUILD_ID);
    const member = await sourceGuild.members.fetch(ownerId);
    if (member.roles.cache.has(process.env.VACATION_ROLE_ID)) await member.roles.remove(process.env.VACATION_ROLE_ID);
  } catch (err) { console.warn('[expiry] Role removal:', err.message); }

  try {
    const user = await client.users.fetch(ownerId);
    await user.send({ embeds: [buildNoticeEmbed('🔔 **انتهت أجازتك. يرجى العودة للعمل.**\\n\\n🔔 **Your vacation has ended. Please return to duty.**')] });
  } catch (err) { console.warn('[expiry] End DM:', err.message); }
}
