// ============================================================
// config/constants.js – EMS Leave Management System
// ============================================================

export const COLORS = {
  PENDING: 0xF39C12, APPROVED: 0x1ABC9C, REJECTED: 0xE74C3C,
  EXTENDED: 0x3498DB, CANCELLED: 0x95A5A6, EXPIRED: 0x7F8C8D,
  INFO: 0x1A252F, STATS: 0x2980B9,
};

export const CUSTOM_IDS = {
  LEAVE_BUTTON: 'leave_button',
  DAILY_LEAVE_BUTTON: 'daily_leave_button',
  HOURLY_LEAVE_BUTTON: 'hourly_leave_button',
  LEAVE_MODAL: 'leave_modal',
  HOURLY_LEAVE_MODAL: 'hourly_leave_modal',
  APPROVE_LEAVE: 'approve_leave',
  REJECT_LEAVE: 'reject_leave',
  REJECT_MODAL: 'reject_modal',
  EXTEND_LEAVE: 'extend_leave',
  EXTEND_MODAL: 'extend_modal',
  CANCEL_LEAVE: 'cancel_leave',
};

export const STATUS = {
  PENDING: '⏳ قيد المراجعة  |  Pending',
  APPROVED: '✅ تمت الموافقة  |  Approved',
  REJECTED: '❌ مرفوض  |  Rejected',
  EXTENDED: '🔄 تم التمديد  |  Extended',
  CANCELLED: '🚫 ملغي  |  Cancelled',
  EXPIRED: '⏰ انتهت الأجازة  |  Expired',
};

const CAIRO_OFFSET_MS = 2 * 60 * 60 * 1000;

export function cairoEndOfDay(formatted) {
  const parsed = parseDDMMYYYY(formatted);
  if (!parsed) return null;
  return parsed.getTime() - CAIRO_OFFSET_MS + 86399999;
}

export function cairoTodayString(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Cairo', day: '2-digit', month: '2-digit', year: 'numeric',
  }).formatToParts(date);
  const p = Object.fromEntries(parts.map(x => [x.type, x.value]));
  return p.day + '/' + p.month + '/' + p.year;
}

// Accepts Arabic/English duration expressions. A plain number means hours.
// Colon notation is hours:minutes (e.g. 1:20 = 80 minutes).
export function parseHourlyDuration(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  let s = raw.trim().toLowerCase()
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/٫/g, '.')
    .replace(/،/g, ' ')
    .replace(/ـ/g, '')
    .replace(/[إأآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/[ً-ٟ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  const words = s.replace(/[ًٌٍَُِّْ]/g, '');
  let minutes = null;

  const arabicRaw = raw.trim().toLowerCase().replace(/[إأآ]/g, 'ا').replace(/ة/g, 'ه').replace(/\s+/g, ' ');
  const namedDurations = {
    'an hour': 60, 'one hour': 60, 'one hr': 60,
    'two hours': 120, 'two hrs': 120,
    'three hours': 180, 'four hours': 240, 'five hours': 300,
    'half an hour': 30, 'one and a half hours': 90,
    'two and a half hours': 150,
  };
  if (Object.prototype.hasOwnProperty.call(namedDurations, s)) minutes = namedDurations[s];
  else if (/^(ربع ساعه|ربع ساعة)$/.test(arabicRaw)) minutes = 15;
  else if (/^(تلت ساعه|ثلث ساعه)$/.test(arabicRaw)) minutes = 20;
  else if (/^(نص ساعه|نصف ساعه)$/.test(arabicRaw)) minutes = 30;
  else if (/^ساعه وربع$/.test(arabicRaw)) minutes = 75;
  else if (/^ساعه الا ربع$/.test(arabicRaw)) minutes = 45;
  else if (/^ساعه الا عشر$/.test(arabicRaw)) minutes = 50;
  else if (/^ساعه وثلث$/.test(arabicRaw)) minutes = 80;
  else if (/^ساعتين وربع$/.test(arabicRaw)) minutes = 135;
  else if (/^ساعتين الا ربع$/.test(arabicRaw)) minutes = 105;
  else if (/^ساعتين وثلث$/.test(arabicRaw)) minutes = 140;
  else if (/^ساعه واحده$/.test(arabicRaw)) minutes = 60;
  else if (/^(ساعه ونص|ساعه ونصف)$/.test(arabicRaw)) minutes = 90;
  else if (/^(ساعتين ونص|ساعتين ونصف)$/.test(arabicRaw)) minutes = 150;
  else if (/^(\d+)\s*(?:ساعه|ساعات|hour|hours|hr|hrs|h)?\s*(?:و|and)?\s*(?:نص|نصف)$/.test(s)) {
    const m = s.match(/^(\d+)\s*(?:ساعه|ساعات|hour|hours|hr|hrs|h)?\s*(?:و|and)?\s*(?:نص|نصف)$/);
    minutes = Number(m[1]) * 60 + 30;
  }
  else if (/^(ساعه|ساعات?)\s*(?:و|and)?\s*(\d+)\s*(دقيقه|دقائق|min|mins|minute|minutes|m)$/.test(s)) {
    const m = s.match(/^(ساعه|ساعات?)\s*(?:و|and)?\s*(\d+)\s*(?:دقيقه|دقائق|min|mins|minute|minutes|m)$/);
    minutes = 60 + Number(m[2]);
  }
  else if (/^(تلت ساعات|ثلث ساعات|تلات ساعات|ثلاث ساعات)$/.test(words)) minutes = 180;
  else if (/^ساعه$/.test(words)) minutes = 60;
  else if (/^ساعتين$/.test(words)) minutes = 120;
  else if (/^(دقيقه|دقيقتين)$/.test(words)) minutes = words === 'دقيقتين' ? 2 : 1;
  else if (/^(\d{1,2})\s*:\s*(\d{1,2})$/.test(s)) {
    const m = s.match(/^(\d{1,2})\s*:\s*(\d{1,2})$/);
    const h = Number(m[1]), mm = Number(m[2]);
    if (mm > 59) return null;
    minutes = h * 60 + mm;
  } else if (/^(\d+(?:\.\d+)?)$/.test(s)) {
    minutes = Math.round(Number(s) * 60);
  } else {
    const minuteMatch = s.match(/^(\d+)\s*(دقيقه|دقائق|min|mins|minute|minutes|m)$/);
    const hourMinuteMatch = s.match(/^(\d+)\s*(?:ساعه|ساعات|ساعة|hour|hours|hr|hrs|h)\s*(?:(?:و|and)?\s*(\d+)\s*(?:دقيقه|دقائق|min|mins|minute|minutes|m))?$/);
    const mixedMatch = s.match(/^(\d+)\s*h\s*(\d+)\s*m$/);
    const hourMatch = s.match(/^(\d+)\s*(ساعه|ساعات|ساعة|hour|hours|hr|hrs|h)$/);
    if (minuteMatch) minutes = Number(minuteMatch[1]);
    else if (hourMinuteMatch) minutes = Number(hourMinuteMatch[1]) * 60 + Number(hourMinuteMatch[2] || 0);
    else if (mixedMatch) minutes = Number(mixedMatch[1]) * 60 + Number(mixedMatch[2]);
    else if (hourMatch) minutes = Number(hourMatch[1]) * 60;
    else {
      const decimalHour = s.match(/^(\d+(?:\.5)?)\s*(ساعه|ساعات|ساعة|hour|hours|hr|hrs)$/);
      if (decimalHour) minutes = Math.round(Number(decimalHour[1]) * 60);
    }
  }

  if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1380) return null;
  return minutes;
}

export function formatDuration(minutes) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return m + ' دقيقة';
  if (!m) return h + (h === 1 ? ' ساعة' : ' ساعات');
  return h + ' ساعة و ' + m + ' دقيقة';
}

export function parseDate(raw) {
  if (!raw) return '';
  const trimmed = raw.trim();
  try {
    let day, month, year;
    if (/[\/\-\.\s]/.test(trimmed)) {
      const parts = trimmed.split(/[^0-9]+/).filter(Boolean);
      if (parts.length < 3) throw new Error('not enough parts');
      [day, month, year] = parts;
    } else {
      const digits = trimmed.replace(/\D/g, '');
      if (digits.length === 6) { day = digits[0]; month = digits[1]; year = digits.slice(2); }
      else if (digits.length === 7) { day = digits.slice(0,2); month = digits[2]; year = digits.slice(3); }
      else if (digits.length === 8) { day = digits.slice(0,2); month = digits.slice(2,4); year = digits.slice(4); }
      else if (digits.length >= 9) { day = digits.slice(0,2); month = digits.slice(2,4); year = digits.slice(digits.length-4); }
      else return trimmed;
    }
    const d = parseInt(day,10), m = parseInt(month,10), y = parseInt(year,10);
    if (isNaN(d)||isNaN(m)||isNaN(y)||d<1||d>31||m<1||m>12||y<2000||y>2100) return trimmed;
    const check = new Date(Date.UTC(y,m-1,d));
    if (check.getUTCDate()!==d||check.getUTCMonth()!==m-1) return trimmed;
    return String(d).padStart(2,'0')+'/'+String(m).padStart(2,'0')+'/'+y;
  } catch { return trimmed; }
}

export function parseDDMMYYYY(formatted) {
  if (!formatted || typeof formatted !== 'string') return null;
  const parts = formatted.split('/');
  if (parts.length !== 3) return null;
  const d = parseInt(parts[0],10), m = parseInt(parts[1],10), y = parseInt(parts[2],10);
  if (isNaN(d)||isNaN(m)||isNaN(y)||d<1||d>31||m<1||m>12||y<2000||y>2100) return null;
  const date = new Date(Date.UTC(y,m-1,d));
  if (date.getUTCDate()!==d||date.getUTCMonth()!==m-1) return null;
  return date;
}

export function validateDateRange(startStr, endStr) {
  const s = parseDDMMYYYY(startStr), e = parseDDMMYYYY(endStr);
  return !!s && !!e && e.getTime() > s.getTime();
}

export function extractUserId(embed) {
  if (!embed) return null;
  const match = (embed.footer?.text ?? '').match(/\bID:\s*(\d{17,20})\b/);
  return match ? match[1] : null;
}

export function isApprover(member) {
  if (!member?.roles?.cache) return false;
  const raw = process.env.APPROVER_ROLE_IDS ?? '';
  if (!raw.trim()) return false;
  const roles = raw.split(',').map(r => r.trim()).filter(Boolean);
  return member.roles.cache.some(r => roles.includes(r.id));
}

export function fieldValue(embed, keyword) {
  if (!embed?.fields) return '—';
  const field = embed.fields.find(f => f.name.includes(keyword));
  return field?.value ? field.value.replace(/```/g, '').trim() || '—' : '—';
}

export function isValidSnowflake(id) {
  return typeof id === 'string' && /^\d{17,20}$/.test(id);
}
