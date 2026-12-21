import type { EventRecord, TimetableSlot } from '../types/portal';

const DAY_NAMES: TimetableSlot['day'][] = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

export function formatShortDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Returns number of full days from today (negative if past).
 */
export function daysUntilDate(dateStr?: string): number | null {
  if (!dateStr) return null;
  const target = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
}

export function formatCountdownLabel(dateStr?: string): {
  label: string;
  tone: 'urgent' | 'soon' | 'normal' | 'past';
} | null {
  const days = daysUntilDate(dateStr);
  if (days === null) return null;
  if (days < 0) {
    return { label: `${Math.abs(days)}d ago`, tone: 'past' };
  }
  if (days === 0) return { label: 'Due today', tone: 'urgent' };
  if (days === 1) return { label: 'Tomorrow', tone: 'urgent' };
  if (days <= 5) return { label: `${days} days left`, tone: 'soon' };
  return { label: `${days} days left`, tone: 'normal' };
}

/**
 * Non-destructive 2-day auto-archive rule:
 * Events automatically show under Past Events 2 days after their eventDate.
 */
export function isEventArchived(event: EventRecord): boolean {
  if (event.archived) return true;
  const days = daysUntilDate(event.eventDate);
  return days !== null && days < -2;
}

export function getCurrentScheduleSnapshot(
  slots: TimetableSlot[],
  studentName: string
): {
  currentDay: string;
  currentTime: string;
  scheduledNow: string;
  todaySchedule: string[];
  activeSlot: TimetableSlot | null;
} {
  const now = new Date();
  const jsDay = now.getDay(); // 0=Sun..6=Sat
  const dayLabel =
    jsDay === 0
      ? 'Sunday'
      : DAY_NAMES[jsDay - 1] || 'Monday';
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const currentTime = `${hh}:${mm}`;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const todaysSlots = slots
    .filter((s) => s.day === dayLabel)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const toMinutes = (t: string) => {
    const [h, m] = t.split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const activeSlot =
    todaysSlots.find(
      (s) => currentMinutes >= toMinutes(s.startTime) && currentMinutes < toMinutes(s.endTime)
    ) || null;

  let scheduledNow = '';
  if (dayLabel === 'Sunday') {
    scheduledNow = `Today is Sunday (weekend), so ${studentName} has no regular classes scheduled.`;
  } else if (activeSlot) {
    scheduledNow = `According to today's timetable, ${studentName} is scheduled to be in Room ${activeSlot.room} for ${activeSlot.subject} (${activeSlot.startTime}–${activeSlot.endTime}, ${activeSlot.facultyName}).`;
  } else if (todaysSlots.length > 0) {
    const nextSlot = todaysSlots.find((s) => toMinutes(s.startTime) > currentMinutes);
    if (nextSlot) {
      scheduledNow = `According to today's timetable, ${studentName} is between classes or before college hours right now. The next scheduled class is ${nextSlot.subject} in Room ${nextSlot.room} at ${nextSlot.startTime}.`;
    } else {
      scheduledNow = `According to today's timetable, ${studentName}'s scheduled classes for ${dayLabel} have concluded (last class ended at ${todaysSlots[todaysSlots.length - 1].endTime}).`;
    }
  } else {
    scheduledNow = `No classes are listed in the timetable for ${studentName} on ${dayLabel}.`;
  }

  return {
    currentDay: dayLabel,
    currentTime,
    scheduledNow,
    todaySchedule: todaysSlots.map(
      (s) => `${s.startTime}-${s.endTime}: ${s.subject} in Room ${s.room} (${s.facultyName})`
    ),
    activeSlot,
  };
}

export function makeSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`.replace(/[^a-zA-Z0-9_-]/g, '_');
}
