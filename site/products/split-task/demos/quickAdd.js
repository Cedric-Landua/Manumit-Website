/**
 * ── Quick Add Natural Language Parser ───────────────────────
 */
import { toDateInputValue, toDisplayTime, roundToNearestIncrement, timeToMinutesGlobal, isValidMonthDay } from './utils.js';

const QUICK_MONTHS = {
  jan: 0, january: 0, feb: 1, february: 1, mar: 2, march: 2, apr: 3, april: 3,
  may: 4, jun: 5, june: 5, jul: 6, july: 6, aug: 7, august: 7, sep: 8, sept: 8,
  september: 8, oct: 9, october: 9, nov: 10, november: 10, dec: 11, december: 11
};

const QUICK_WEEKDAYS = {
  sunday: 0, sun: 0, monday: 1, mon: 1, tuesday: 2, tue: 2, tues: 2,
  wednesday: 3, wed: 3, thursday: 4, thu: 4, thur: 4, thurs: 4,
  friday: 5, fri: 5, saturday: 6, sat: 6
};

// Spelled-out clock numbers ("call at three") resolve exactly like their
// digits, so a time never has to be typed as a numeral to be understood.
const QUICK_WORD_NUMBERS = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6,
  seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12
};

// Time-of-day words carry a natural clock hour, so "morning", "lunch" and
// "tonight" read as times even when no number appears at all.
const QUICK_TIME_OF_DAY = {
  dawn: 6, sunrise: 6, morning: 9, breakfast: 8, brunch: 10,
  noon: 12, midday: 12, lunch: 12, afternoon: 14,
  dusk: 18, sunset: 18, evening: 18, dinner: 18, supper: 18,
  tonight: 20, night: 20, nighttime: 20, midnight: 0
};

const QUICK_WORD_NUMBER_LIST = Object.keys(QUICK_WORD_NUMBERS).join('|');
// One hour slot: a time-of-day word, a spelled number, or a literal hour.
const QUICK_HOUR_ALT = `noon|midnight|midday|dawn|sunrise|morning|breakfast|brunch|lunch|afternoon|dusk|sunset|evening|dinner|supper|tonight|night|nighttime|${QUICK_WORD_NUMBER_LIST}|\\d{1,2}`;
// A span amount: digits (with optional fraction), a spelled number, or
// "a"/"a couple (of)" for "in a couple days".
const QUICK_AMOUNT_ALT = `\\d{1,3}(?:\\.\\d+)?|a\\s+couple(?:\\s+of)?|couple(?:\\s+of)?|a|an|${QUICK_WORD_NUMBER_LIST}`;

const quickWordToNumber = (raw) => {
  const token = String(raw || '').toLowerCase().trim();
  if (Object.prototype.hasOwnProperty.call(QUICK_WORD_NUMBERS, token)) return QUICK_WORD_NUMBERS[token];
  const n = Number(token);
  return Number.isFinite(n) ? n : null;
};

/** "a couple (of)" → 2, "an"/"a" → 1, else the number itself. */
const quickAmountToNumber = (raw) => {
  const token = String(raw || '').toLowerCase().trim();
  if (/\bcouple\b/.test(token)) return 2;
  if (token === 'a' || token === 'an') return 1;
  return quickWordToNumber(token);
};

/**
 * Resolve an hour slot to a 0-23 hour. Time-of-day words ("noon", "tonight"),
 * spelled numbers ("three") and an explicit am/pm suffix all funnel through
 * here, so "call at three" or "dinner" parse as surely as "at 3pm" once did. A
 * bare 1-7 leans PM when the text already hints at the evening, and a bare 8-11
 * leans PM at "night".
 */
const resolveQuickHour = (rawToken, suffix = '', contextHint = '') => {
  const token = String(rawToken || '').toLowerCase().trim();
  if (Object.prototype.hasOwnProperty.call(QUICK_TIME_OF_DAY, token)) return QUICK_TIME_OF_DAY[token];
  let hours = quickWordToNumber(token);
  if (hours === null) return null;
  const hint = contextHint.toLowerCase();
  if (suffix === 'pm') {
    if (hours !== 12) hours += 12;
  } else if (suffix === 'am') {
    if (hours === 12) hours = 0;
  } else if (hours >= 1 && hours <= 7 && /\b(evening|tonight|dinner|supper|night|pm|after work)\b/.test(hint)) {
    hours += 12;
  } else if (hours >= 8 && hours <= 11 && /\b(night|tonight)\b/.test(hint)) {
    hours += 12;
  }
  return Math.max(0, Math.min(23, hours));
};

const QUICK_EVENT_WORDS = /\b(appointment|appt|meeting|meet|call|class|event|visit|dinner|lunch|breakfast|brunch|interview|practice|workout|gym|party|reservation|flight|doctor|dentist|therapy|session)\b/;
const QUICK_TASK_WORDS = /\b(due|deadline|homework|paper|essay|assignment|submit|finish|complete|turn in|turn-in|file|send|email|pay|buy|pick up|pickup|read|study|review|write|draft|clean|renew|return)\b/;

const QUICK_WORD_NORMALIZATIONS = [
  [/\b(?:to+m+o?r+o?w+|tomor+ow|tomaro+w|tomm?or+ow|tmrw|tmr)\b/g, 'tomorrow'],
  [/\b(?:todya|tody|2day)\b/g, 'today'],
  [/\b(?:tonite|tonigth|tonigt|2nite)\b/g, 'tonight'],
  [/\b(?:yesturday|yesterdy|yday)\b/g, 'yesterday'],
  [/\b(?:appointm?e?n?t|appt|apointm?e?n?t)\b/g, 'appointment'],
  [/\b(?:meating|meetng|meting)\b/g, 'meeting'],
  [/\b(?:cal|phon[e ]?call)\b/g, 'call'],
  [/\b(?:clas|clss)\b/g, 'class'],
  [/\b(?:dedline|deadlne|dead line)\b/g, 'deadline'],
  [/\b(?:ass?ignm?e?n?t|assingment)\b/g, 'assignment'],
  [/\b(?:homewrk|hmwrk|hw)\b/g, 'homework'],
  [/\b(?:submitt?|sumbit|sumit)\b/g, 'submit'],
  [/\b(?:finsh|finsih|finnish)\b/g, 'finish'],
  [/\b(?:complet|complte|compelete)\b/g, 'complete'],
  [/\b(?:dentst|denist)\b/g, 'dentist'],
  [/\b(?:docter|dr)\b/g, 'doctor'],
  [/\b(?:interveiw|intrview)\b/g, 'interview'],
  [/\b(?:restaraunt|resturant)\b/g, 'restaurant']
];

const normalizeQuickText = (text) => (
  QUICK_WORD_NORMALIZATIONS.reduce((next, [pattern, replacement]) => next.replace(pattern, replacement), text.toLowerCase())
);

const cloneQuickDate = (date) => {
  const next = new Date(date);
  next.setHours(0, 0, 0, 0);
  return next;
};

const addQuickDays = (date, days) => {
  const next = cloneQuickDate(date);
  next.setDate(next.getDate() + days);
  return next;
};

const nextQuickWeekday = (baseDate, weekday, allowToday = false) => {
  const base = cloneQuickDate(baseDate);
  let offset = (weekday - base.getDay() + 7) % 7;
  if (offset === 0 && !allowToday) offset = 7;
  return addQuickDays(base, offset);
};

const parseQuickDate = (text, baseDate = new Date()) => {
  const lower = text.toLowerCase();
  const today = cloneQuickDate(baseDate);

  if (/\b(today|tonight)\b/.test(lower)) return today;
  if (/\btomorrow\b/.test(lower)) return addQuickDays(today, 1);
  if (/\b(day after tomorrow)\b/.test(lower)) return addQuickDays(today, 2);
  if (/\bnext\s+week\b/.test(lower)) return addQuickDays(today, 7);
  if (/\bnext\s+month\b/.test(lower)) {
    const next = cloneQuickDate(today);
    next.setMonth(next.getMonth() + 1);
    return next;
  }
  const weekendMatch = lower.match(/\b(next|this)?\s*weekend\b/);
  if (weekendMatch) {
    const saturday = nextQuickWeekday(today, 6, false);
    return weekendMatch[1] === 'next' ? addQuickDays(saturday, 7) : saturday;
  }

  const inDaysMatch = lower.match(new RegExp(`\\bin\\s+(${QUICK_AMOUNT_ALT})\\s+days?\\b`));
  if (inDaysMatch) return addQuickDays(today, quickAmountToNumber(inDaysMatch[1]));

  const inWeeksMatch = lower.match(new RegExp(`\\bin\\s+(${QUICK_AMOUNT_ALT})\\s+weeks?\\b`));
  if (inWeeksMatch) return addQuickDays(today, quickAmountToNumber(inWeeksMatch[1]) * 7);

  const inMonthsMatch = lower.match(new RegExp(`\\bin\\s+(${QUICK_AMOUNT_ALT})\\s+months?\\b`));
  if (inMonthsMatch) {
    const next = cloneQuickDate(today);
    next.setMonth(next.getMonth() + quickAmountToNumber(inMonthsMatch[1]));
    if (next.getDate() !== today.getDate()) {
      next.setDate(0);
    }
    return next;
  }

  const nextWeekMatch = lower.match(/\bnext\s+(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday|rday)?|fri(?:day)?|sat(?:urday)?)\b/);
  if (nextWeekMatch) {
    const weekday = QUICK_WEEKDAYS[nextWeekMatch[1]];
    return addQuickDays(nextQuickWeekday(today, weekday, false), 7);
  }

  const weekdayMatch = lower.match(/\b(?:this\s+)?(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday|rday)?|fri(?:day)?|sat(?:urday)?)\b/);
  if (weekdayMatch) {
    return nextQuickWeekday(today, QUICK_WEEKDAYS[weekdayMatch[1]], true);
  }

  const monthNames = Object.keys(QUICK_MONTHS).join('|');
  const monthMatch = lower.match(new RegExp(`\\b(${monthNames})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s*(\\d{4}))?\\b`));
  if (monthMatch) {
    const month = QUICK_MONTHS[monthMatch[1]];
    const day = Number(monthMatch[2]);
    const year = monthMatch[3] ? Number(monthMatch[3]) : today.getFullYear();
    const parsed = new Date(year, month, day);
    if (!monthMatch[3] && parsed < today) parsed.setFullYear(parsed.getFullYear() + 1);
    return cloneQuickDate(parsed);
  }

  const numericMatch = lower.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/);
  if (numericMatch) {
    const month = Number(numericMatch[1]) - 1;
    const day = Number(numericMatch[2]);
    let year = numericMatch[3] ? Number(numericMatch[3]) : today.getFullYear();
    if (year < 100) year += 2000;
    const parsed = new Date(year, month, day);
    if (!numericMatch[3] && parsed < today) parsed.setFullYear(parsed.getFullYear() + 1);
    return cloneQuickDate(parsed);
  }

  // "on the 15th" - this month if it is still ahead, otherwise next month.
  const nthMatch = lower.match(/\b(?:on\s+)?the\s+(\d{1,2})(?:st|nd|rd|th)\b/);
  if (nthMatch) {
    const day = Number(nthMatch[1]);
    const thisMonth = new Date(today.getFullYear(), today.getMonth(), day);
    if (isValidMonthDay(today.getFullYear(), today.getMonth(), day) && thisMonth >= today) {
      return cloneQuickDate(thisMonth);
    }
    return cloneQuickDate(new Date(today.getFullYear(), today.getMonth() + 1, day));
  }

  return today;
};

const parseQuickTimes = (text) => {
  const lower = text.toLowerCase();
  const empty = { startTime: '', endTime: '', deadline: '', matchedText: '' };

  // "half past three", "quarter to four" - the spelled fractions of an hour.
  const fractionMatch = lower.match(new RegExp(`\\b(half|quarter)\\s+(past|after|to|til|till|before)\\s+(${QUICK_HOUR_ALT})(?:\\s*(am|pm))?\\b`));
  if (fractionMatch) {
    const baseHour = resolveQuickHour(fractionMatch[3], fractionMatch[4] || '', lower);
    if (baseHour !== null) {
      const minutes = fractionMatch[1] === 'half' ? 30 : 15;
      const forward = fractionMatch[2] === 'past' || fractionMatch[2] === 'after';
      const hour = forward ? baseHour : (baseHour + 23) % 24;
      const finalMinutes = forward ? minutes : (60 - minutes) % 60;
      return {
        startTime: toDisplayTime(hour, finalMinutes),
        endTime: toDisplayTime((hour + 1) % 24, finalMinutes),
        deadline: toDisplayTime(hour, finalMinutes),
        matchedText: fractionMatch[0]
      };
    }
  }

  // "from 2 to 4", "9am-11am", "nine to eleven".
  const rangeMatch = lower.match(new RegExp(`\\b(?:from\\s+)?(${QUICK_HOUR_ALT})(?::(\\d{2}))?\\s*(am|pm)?\\s*(?:-|to|until|til|till|through)\\s*(${QUICK_HOUR_ALT})(?::(\\d{2}))?\\s*(am|pm)?\\b`));
  if (rangeMatch) {
    const startHour = resolveQuickHour(rangeMatch[1], rangeMatch[3] || rangeMatch[6], lower);
    const endHour = resolveQuickHour(rangeMatch[4], rangeMatch[6], lower);
    if (startHour !== null && endHour !== null) {
      return {
        startTime: toDisplayTime(startHour, Number(rangeMatch[2] || 0)),
        endTime: toDisplayTime(endHour, Number(rangeMatch[5] || 0)),
        deadline: toDisplayTime(endHour, Number(rangeMatch[5] || 0)),
        matchedText: rangeMatch[0]
      };
    }
  }

  // A time with an explicit am/pm ("3pm", "at 3:30 PM", "three pm", "9 o'clock").
  const suffixMatch = lower.match(new RegExp(`\\b(?:at|by|before|around|@)?\\s*(${QUICK_HOUR_ALT})(?::(\\d{2}))?\\s*(?:o'?\\s?clock\\s*)?(am|pm)\\b`));
  // A bare hour that only reads as a time behind a preposition ("at three", "around 8").
  const prefixMatch = suffixMatch ? null : lower.match(new RegExp(`\\b(?:at|by|before|around|@)\\s*(${QUICK_HOUR_ALT})(?::(\\d{2}))?(?:\\s*o'?\\s?clock)?\\b`));
  // A bare time-of-day word with no number at all ("noon", "tonight", "dinner").
  const namedMatch = (suffixMatch || prefixMatch) ? null : lower.match(/\b(noon|midnight|midday|dawn|sunrise|morning|breakfast|brunch|lunch|afternoon|dusk|sunset|evening|dinner|supper|tonight|night|nighttime)\b/);

  const match = suffixMatch || prefixMatch || namedMatch;
  if (!match) return empty;
  const hour = resolveQuickHour(match[1], suffixMatch ? match[3] : '', lower);
  if (hour === null) return empty;
  const minutes = Number(match[2] || 0);

  return {
    startTime: toDisplayTime(hour, minutes),
    endTime: toDisplayTime((hour + 1) % 24, minutes),
    deadline: toDisplayTime(hour, minutes),
    matchedText: match[0]
  };
};

const extractQuickLocation = (original, type, timeText) => {
  if (type !== 'event') return '';
  const withoutTime = timeText ? original.replace(new RegExp(timeText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), '') : original;

  let locationMatch = withoutTime.match(/\b(?:at|in|@)\s+([^,]+)$/i);

  if (!locationMatch) {
    locationMatch = withoutTime.match(/\b(?:go(?:ing)?\s+to|head(?:ing)?\s+to|driv(?:e|ing)\s+to|walk(?:ing)?\s+to|come\s+to|get\s+to|stop\s+by|swing\s+by|drop\s+(?:by|in))\s+([^,]+)$/i);
  }

  if (!locationMatch) return '';
  const location = locationMatch[1].trim();
  if (/^\d/.test(location) || /\b(am|pm|noon|midnight|minutes?|hours?)\b/i.test(location)) return '';
  return location;
};

const cleanQuickTitle = (original, location, timeText) => {
  const escapedTime = timeText ? timeText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') : '';
  let title = original;

  // A bare meal word ("dinner", "lunch") is the subject of the event, not just
  // its clock - keep it in the title even though it resolved to an hour.
  if (escapedTime && !/^(dinner|lunch|breakfast|brunch|supper)$/i.test(timeText.trim())) {
    title = title.replace(new RegExp(escapedTime, 'i'), '');
  }

  if (location) {
    const escapedLocation = location.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    title = title.replace(new RegExp(`\\b(?:at|in|@)\\s+${escapedLocation}`, 'gi'), '');
    title = title.replace(new RegExp(`\\b(?:go(?:ing)?\\s+to|head(?:ing)?\\s+to|driv(?:e|ing)\\s+to|walk(?:ing)?\\s+to|come\\s+to|get\\s+to|stop\\s+by|swing\\s+by|drop\\s+(?:by|in))\\s+${escapedLocation}`, 'gi'), '');
  }

  title = title
    .replace(/\b(day after tomorrow|tomorrow|today|tonight|yesterday)\b/gi, '')
    .replace(/\bnext\s+week(?:end)?\b/gi, '')
    .replace(/\bthis\s+weekend\b/gi, '')
    .replace(/\bweekend\b/gi, '')
    .replace(/\b(?:on\s+)?next\s+(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday|rday)?|fri(?:day)?|sat(?:urday)?)\b/gi, '')
    .replace(/\b(?:on\s+)?(?:this\s+)?(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday|rday)?|fri(?:day)?|sat(?:urday)?)\b/gi, '')
    .replace(new RegExp(`\\bin\\s+(?:${QUICK_AMOUNT_ALT})\\s+(?:days?|weeks?|hours?|hrs?|minutes?|mins?|months?)\\b`, 'gi'), '')
    .replace(/\b(?:on\s+)?the\s+\d{1,2}(?:st|nd|rd|th)\b/gi, '')
    .replace(/\bo'?\s?clock\b/gi, '')
    .replace(/\b(due|deadline|by|before|around|at|from|until|through)\b/gi, '')
    .replace(/\b(?:go(?:ing)?\s+to|head(?:ing)?\s+to|driv(?:e|ing)\s+to|walk(?:ing)?\s+to|come\s+to|get\s+to|stop\s+by|swing\s+by|drop\s+(?:by|in))\b/gi, '')
    .replace(/\b(?:category|cat)\s+[a-z0-9]+\b/gi, '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.;:!?])/g, '$1')
    .trim();
  return title || original.trim();
};

const extractQuickCategory = (text, categories) => {
  if (!categories || categories.length === 0) return null;
  const lower = text.toLowerCase();

  const explicitMatch = lower.match(/\b(?:category|cat)\s+([a-z0-9\s]+?)(?:\s+(?:at|in|@|by|for|on|tomorrow|today|tonight|next|this|with|and|the|a|an)\b|$)/i);
  if (explicitMatch) {
    const catName = explicitMatch[1].trim().toLowerCase();
    const found = categories.find(c => c.name.toLowerCase() === catName);
    if (found) return found;
  }

  const categoryKeywords = {
    work: ['boss', 'meeting', 'deadline', 'project', 'report', 'presentation', 'client', 'office', 'colleague', 'manager', 'email', 'call', 'conference', 'standup', 'sprint', 'task', 'assignment', 'submit', 'finish', 'complete'],
    school: ['class', 'homework', 'exam', 'test', 'study', 'lecture', 'professor', 'teacher', 'course', 'grade', 'paper', 'essay', 'assignment', 'dorm', 'campus', 'library', 'lab', 'semester', 'quiz'],
    fun: ['beach', 'park', 'walk', 'hike', 'movie', 'game', 'party', 'concert', 'dinner', 'lunch', 'brunch', 'friend', 'date', 'fun', 'relax', 'vacation', 'trip', 'travel', 'bbq', 'cookout'],
    health: ['gym', 'workout', 'exercise', 'run', 'jog', 'yoga', 'doctor', 'dentist', 'therapy', 'medication', 'pill', 'appointment', 'checkup', 'fitness', 'diet', 'nutrition'],
    home: ['clean', 'laundry', 'dishes', 'groceries', 'repair', 'fix', 'organize', 'decorate', 'garden', 'yard', 'maintenance', 'chore', 'cook', 'meal prep'],
    finance: ['pay', 'bill', 'invoice', 'budget', 'bank', 'transfer', 'deposit', 'withdraw', 'tax', 'insurance', 'subscription', 'renew', 'rent', 'mortgage']
  };

  const scores = categories.map(cat => {
    const catLower = cat.name.toLowerCase();
    let score = 0;

    if (lower.includes(catLower)) {
      score += 3;
    }

    const keywords = categoryKeywords[catLower];
    if (keywords) {
      keywords.forEach(keyword => {
        if (lower.includes(keyword)) {
          score += 1;
        }
      });
    }

    return { category: cat, score };
  });

  const best = scores.reduce((max, curr) => curr.score > max.score ? curr : max, { category: null, score: 0 });
  return best.score >= 1 ? best.category : null;
};

export const parseQuickCreateInput = (rawText, fallbackCategoryId = '', categories = [], taskCreationIncrement = 15) => {
  const original = rawText.trim();
  const text = normalizeQuickText(original);
  const date = parseQuickDate(text);
  let times = parseQuickTimes(text);

  let inTimeOffset = null;
  const inMinMatch = text.match(new RegExp(`\\bin\\s+(${QUICK_AMOUNT_ALT})\\s+(?:minutes?|mins?)\\b`));
  if (inMinMatch) inTimeOffset = quickAmountToNumber(inMinMatch[1]);
  const inHrMatch = text.match(new RegExp(`\\bin\\s+(${QUICK_AMOUNT_ALT})\\s+(?:hours?|hrs?)\\b`));
  if (inHrMatch) inTimeOffset = (inTimeOffset || 0) + quickAmountToNumber(inHrMatch[1]) * 60;

  if (inTimeOffset !== null && !times.matchedText) {
    const now = new Date();
    const futureMin = now.getHours() * 60 + now.getMinutes() + inTimeOffset;
    const rounded = roundToNearestIncrement(futureMin, taskCreationIncrement);
    const displayTime = toDisplayTime(rounded.hours, rounded.minutes);
    times = {
      startTime: displayTime,
      endTime: toDisplayTime((rounded.hours + 1) % 24, rounded.minutes),
      deadline: displayTime,
      matchedText: (inMinMatch || inHrMatch)[0]
    };
  } else if (times.matchedText) {
    const t = times.startTime || times.deadline;
    if (t) {
      const totalMin = timeToMinutesGlobal(t);
      const rounded = roundToNearestIncrement(totalMin, taskCreationIncrement);
      const displayTime = toDisplayTime(rounded.hours, rounded.minutes);
      times.startTime = displayTime;
      times.deadline = displayTime;
      if (times.endTime) {
        const endMin = timeToMinutesGlobal(times.endTime);
        const endRounded = roundToNearestIncrement(endMin, taskCreationIncrement);
        if (endRounded.hours !== rounded.hours || endRounded.minutes !== rounded.minutes) {
          times.endTime = toDisplayTime(endRounded.hours, endRounded.minutes);
        } else {
          times.endTime = toDisplayTime((rounded.hours + 1) % 24, rounded.minutes);
        }
      }
    }
  }

  const hasTaskSignal = QUICK_TASK_WORDS.test(text);
  const hasEventSignal = QUICK_EVENT_WORDS.test(text);
  const type = hasEventSignal && !hasTaskSignal ? 'event' : 'task';
  const location = extractQuickLocation(original, type, times.matchedText);
  const title = cleanQuickTitle(original, location, times.matchedText);

  const detectedCategory = extractQuickCategory(original, categories);
  const categoryId = detectedCategory ? detectedCategory.id : fallbackCategoryId;

  const finalTitle = detectedCategory
    ? cleanQuickTitle(title.replace(new RegExp(`\\b(?:category|cat)\\s+${detectedCategory.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'gi'), ''), '', '')
    : title;

  return {
    type,
    title: finalTitle,
    categoryId,
    itemDate: toDateInputValue(date),
    // Quick-add reads a single day, which becomes the completion date - the day
    // the task shows up to be done. A due date is opt-in in the editor, so a
    // quick-added task never opens life already flagged at its due date.
    dueDate: '',
    deadline: type === 'task' ? times.deadline : '',
    startTime: type === 'event' ? (times.startTime || toDisplayTime(9, 0)) : '',
    endTime: type === 'event' ? (times.endTime || toDisplayTime(10, 0)) : '',
    location,
    notes: '',
    recurrence: { type: 'none', days: [], interval: 1 }
  };
};