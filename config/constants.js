// ============================================================
// config/constants.js – EMS Leave Management System
// ============================================================

export const COLORS = {
  PENDING: 0xF39C12, APPROVED: 0x1ABC9C, REJECTED: 0xE74C3C,
  EXTENDED: 0x8B0000, CANCELLED: 0x95A5A6, EXPIRED: 0x7F8C8D,
  INFO: 0x8B0000, STATS: 0x8B0000,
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
  CANCEL_MODAL: 'cancel_modal',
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

export function parseDate(raw, referenceDate = null) {
  if (!raw || typeof raw !== 'string') return '';
  const original = raw.trim();
  if (!original) return '';

  const clean = original.toLowerCase()
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
    .replace(/[إأآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[،]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const months = {
    jan:1, january:1, يناير:1, feb:2, february:2, فبراير:2,
    mar:3, march:3, مارس:3, apr:4, april:4, ابريل:4, نيسان:4,
    may:5, مايو:5, jun:6, june:6, يونيو:6, jul:7, july:7, يوليو:7,
    aug:8, august:8, اغسطس:8, sep:9, sept:9, september:9, سبتمبر:9,
    oct:10, october:10, اكتوبر:10, nov:11, november:11, نوفمبر:11,
    dec:12, december:12, ديسمبر:12,
  };

  let day, month, year = null;
  const monthName = Object.keys(months).sort((a, b) => b.length - a.length)
    .find(name => new RegExp('(^|\\s)' + name + '($|\\s)', 'i').test(clean));

  if (monthName) {
    month = months[monthName];
    const nums = clean.match(/\d+/g) || [];
    if (!nums.length) return original;
    day = Number(nums[0]);
    if (nums.length > 1) year = Number(nums[1]);
  } else {
    const nums = clean.match(/\d+/g) || [];
    if (nums.length === 2) {
      const first = Number(nums[0]), second = Number(nums[1]);
      if (second > 12 && first >= 1 && first <= 12) { month = first; day = second; }
      else { day = first; month = second; }
    } else if (nums.length === 3) {
      const values = nums.map(Number);
      if (values[0] > 31) { year = values[0]; month = values[1]; day = values[2]; }
      else if (values[0] <= 12 && values[1] > 12) { month = values[0]; day = values[1]; year = values[2]; }
      else { [day, month, year] = values; }
    } else if (nums.length === 1) {
      const digits = nums[0];
      if (digits.length === 4) { day = Number(digits.slice(0, 2)); month = Number(digits.slice(2, 4)); }
      else if (digits.length === 6) { day = Number(digits.slice(0, 2)); month = Number(digits.slice(2, 4)); year = Number('20' + digits.slice(4)); }
      else if (digits.length === 8 && Number(digits.slice(0, 4)) >= 2000) { year = Number(digits.slice(0, 4)); month = Number(digits.slice(4, 6)); day = Number(digits.slice(6, 8)); }
      else if (digits.length === 8) { day = Number(digits.slice(0, 2)); month = Number(digits.slice(2, 4)); year = Number(digits.slice(4)); }
      else return original;
    } else return original;
  }

  if (year !== null && year < 100) year += 2000;
  if (year === null) {
    const parts = new Intl.DateTimeFormat('en', { timeZone: 'Africa/Cairo', year: 'numeric' }).formatToParts(new Date());
    year = Number(parts.find(part => part.type === 'year').value);
    if (referenceDate) {
      const ref = parseDDMMYYYY(referenceDate);
      if (ref && new Date(Date.UTC(year, Number(month) - 1, Number(day))).getTime() < ref.getTime()) {
        year = ref.getUTCFullYear() + 1;
      }
    }
  }

  day = Number(day);
  month = Number(month);
  if (!Number.isInteger(day) || !Number.isInteger(month) || !Number.isInteger(year) ||
      day < 1 || day > 31 || month < 1 || month > 12 || year < 2000 || year > 2100) return original;

  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCDate() !== day || check.getUTCMonth() !== month - 1 || check.getUTCFullYear() !== year) return original;
  return String(day).padStart(2, '0') + '/' + String(month).padStart(2, '0') + '/' + year;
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

// Permanent super administrator. This account bypasses approver-role checks.
export const SUPER_ADMIN_ID = '1229173247157997721';

export function isSuperAdmin(member) {
  const userId = typeof member === 'string' ? member : (member?.user?.id ?? member?.id);
  return userId === SUPER_ADMIN_ID;
}

export function isApprover(member) {
  if (isSuperAdmin(member)) return true;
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
