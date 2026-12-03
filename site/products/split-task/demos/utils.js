/** Global date/time/format helpers. */


/** ID hashing for Capacitor notification IDs */
export const hashStringToInt = (str) => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % 400000000;
};

/** Converts "10:30 PM" into total minutes from midnight */
export const timeToMinutesGlobal = (tStr) => {
  if (!tStr) return 0;
  const parts = tStr.toUpperCase().trim().split(/\s+/);
  const [hPart, mPart] = parts[0].split(':').map(Number);
  let h = hPart;
  if (parts[1] === 'PM' && h !== 12) h += 12;
  if (parts[1] === 'AM' && h === 12) h = 0;
  return h * 60 + (mPart || 0);
};

/** Merges an item's date and time string into a native Date */
export const getItemDateTime = (item) => {
  const timeStr = item.type === 'event' ? item.startTime : item.deadline;
  if (!timeStr) return null;
  // A task's due time belongs to its due date when one is set (that is the
  // moment the reminder is about); without a due date it stays on the task's
  // own date, which is exactly what pre-due-date tasks do.
  const daySource = item.type === 'task' ? (item.dueDate || item.date) : item.date;
  const d = parseDateString(toDayKey(daySource) || daySource);
  const minutes = timeToMinutesGlobal(timeStr);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m, 0, 0);
};

export const addDays = (date, days) => {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
};

export const isValidMonthDay = (year, month, day) => {
  return day >= 1 && day <= new Date(year, month + 1, 0).getDate();
};

export const getNextWeeklyDate = (afterDate, weekdays) => {
  if (!Array.isArray(weekdays) || weekdays.length === 0) return null;
  const sorted = [...weekdays].sort((a, b) => a - b);
  for (let offset = 1; offset <= 14; offset += 1) {
    const next = addDays(afterDate, offset);
    if (sorted.includes(next.getDay())) return next;
  }
  return null;
};

export const getNextMonthlyDate = (afterDate, monthDays) => {
  if (!Array.isArray(monthDays) || monthDays.length === 0) return null;
  const sorted = [...monthDays].sort((a, b) => a - b);
  const year = afterDate.getFullYear();
  const month = afterDate.getMonth();
  const currentDay = afterDate.getDate();
  const lastDayOfMonth = (y, m) => new Date(y, m + 1, 0).getDate();
  // Clamp requested day-of-month values to the last day of the target month
  // so a recurrence pinned to the 31st still lands in short months instead of
  // being skipped or rolling into the following month.
  const candidatesFor = (y, m) => [...new Set(sorted.map(d => Math.min(d, lastDayOfMonth(y, m))))].sort((a, b) => a - b);

  const currentCandidates = candidatesFor(year, month);
  for (const day of currentCandidates) {
    if (day > currentDay && isValidMonthDay(year, month, day)) {
      return new Date(year, month, day);
    }
  }

  let nextYear = year;
  let nextMonth = month + 1;
  for (let i = 0; i < 24; i += 1) {
    if (nextMonth > 11) {
      nextMonth = 0;
      nextYear += 1;
    }
    const nextCandidates = candidatesFor(nextYear, nextMonth);
    for (const day of nextCandidates) {
      if (isValidMonthDay(nextYear, nextMonth, day)) {
        return new Date(nextYear, nextMonth, day);
      }
    }
    nextMonth += 1;
  }
  return null;
};

export const getNextRecurrenceDate = (afterDate, recurrence) => {
  if (!recurrence || recurrence.type === 'none') return null;
  if (recurrence.type === 'custom') return addDays(afterDate, recurrence.interval || 1);
  if (recurrence.type === 'week') return getNextWeeklyDate(afterDate, recurrence.days);
  if (recurrence.type === 'month') return getNextMonthlyDate(afterDate, recurrence.days);
  if (recurrence.type === 'year') {
    const next = new Date(afterDate);
    const month = next.getMonth();
    next.setFullYear(next.getFullYear() + 1);
    // Keep Feb 29 from rolling into March on non-leap years.
    if (next.getMonth() !== month) next.setDate(0);
    return next;
  }
  return null;
};

export const toDateInputValue = (date) => (
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
);

export const toDisplayTime = (hours24, minutes = 0) => {
  const suffix = hours24 >= 12 ? 'PM' : 'AM';
  const hour12 = hours24 % 12 || 12;
  return `${String(hour12).padStart(2, '0')}:${String(minutes).padStart(2, '0')} ${suffix}`;
};

export const roundToNearestIncrement = (totalMinutes, increment) => {
  const rounded = Math.round(totalMinutes / increment) * increment;
  const hours = Math.floor(rounded / 60) % 24;
  const minutes = rounded % 60;
  return { hours, minutes };
};

export const isSameDay = (a, b) => {
  if (!a || !b) return false;
  const da = new Date(a);
  const db = new Date(b);
  return da.getFullYear() === db.getFullYear() && da.getMonth() === db.getMonth() && da.getDate() === db.getDate();
};

/** Day-only 'YYYY-MM-DD' key. Strings are cut at the day part (no `new Date()`,
 * which shifts bare dates across timezones). */
export const toDayKey = (value) => {
  if (value === null || value === undefined || value === '') return '';
  if (typeof value === 'string') {
    const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (match) return `${match[1]}-${match[2]}-${match[3]}`;
  }
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** True when day `a` is the same day as `b` or later (day-level). */
export const isDayOnOrAfter = (a, b) => {
  const keyA = toDayKey(a);
  const keyB = toDayKey(b);
  return Boolean(keyA && keyB && keyA >= keyB);
};

/** Compact "Sep 22" label for a day-level value. */
export const fmtDay = (value) => {
  const d = parseDateString(toDayKey(value) || value);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
};

/** True once auto push-back walks a task's completion date onto/past its due date (flags red). */
export const isTaskAtDueDate = (item) => (
  item?.type === 'task' && Boolean(item.dueDate) && isDayOnOrAfter(item.date, item.dueDate)
);

/** Relative due chip ("Due today/tomorrow/yesterday/N days ago"); day-level, else absolute. */
export const fmtDueRelative = (dueValue, baseDate = new Date()) => {
  const due = parseDateString(toDayKey(dueValue) || dueValue);
  const base = baseDate instanceof Date ? baseDate : new Date(baseDate);
  const today = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  const dueDay = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const diffDays = Math.round((today - dueDay) / 86400000);
  if (diffDays === 0) return 'Due today';
  if (diffDays === -1) return 'Due tomorrow';
  if (diffDays === 1) return 'Due yesterday';
  if (diffDays > 1) return `Due ${diffDays} days ago`;
  // Anything further out keeps its absolute day label.
  return `Due ${fmtDay(dueValue)}`;
};

export function parseDateString(str) {
  if (!str) return new Date();
  if (str instanceof Date) return str;
  const parts = str.split('-');
  if (parts.length !== 3) return new Date(str);
  return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
}

export function fmtTime(t, use24h) {
  if (!t) return null;
  const upperT = t.toUpperCase();
  if (use24h) {
    if (upperT.includes('AM') || upperT.includes('PM')) {
      const parts = upperT.split(' ');
      const timePart = parts[0];
      const ap = parts[1] || (upperT.endsWith('PM') ? 'PM' : 'AM');
      let [h, m] = timePart.replace(/[AP]M/, '').split(':').map(Number);
      if (ap === 'PM' && h !== 12) h += 12;
      if (ap === 'AM' && h === 12) h = 0;
      return `${h === 0 ? '24' : h}:${String(m).padStart(2, '0')}`;
    }
    const [h, m] = t.split(':').map(Number);
    return `${h === 0 ? '24' : h}:${String(m).padStart(2, '0')}`;
  }
  if (upperT.includes('AM') || upperT.includes('PM')) return t;
  const [h, m] = t.split(":").map(Number);
  const ap = h >= 12 ? 'PM' : 'AM';
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${ap}`;
}

export const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const WEEKDAY_SHORT = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
export const WEEKDAY_FULL = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Collapse stacked size openers (++14++++15++ -> ++15++) so a -/+ resize never
 * leaves nested ++N++ blocks the renderers can't consume. Callers re-wrap with
 * a fresh ++/++ after stripping, so only consecutive openers need collapsing. */
export const cleanupSizeMarkers = (text) => {
  let s = String(text ?? '');
  let prev;
  do {
    prev = s;
    // Collapse stacked openers ++N++++M++ -> ++M++
    s = s.replace(/(\+\+\d+\+\+)(\+\+\d+\+\+)/g, '$2');
    // Collapse stacked closers ++/+++++/++ -> ++/++
    s = s.replace(/(\+\+\/\+\+)(\+\+\/\+\+)/g, '$1');
  } while (s !== prev);
  return s;
};