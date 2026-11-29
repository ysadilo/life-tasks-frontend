import { useEffect, useState } from 'react';

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

/** Monday-based week start. */
export function startOfWeek(date: Date): Date {
  const d = startOfDay(date);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

/** The weekend's Saturday: the coming one, or today when it is already the weekend. */
export function weekendDay(date = new Date()): Date {
  const day = startOfDay(date);
  const weekday = day.getDay();
  return weekday === 0 || weekday === 6 ? day : addDays(day, 6 - weekday);
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

export function toISODate(date: Date): string {
  return startOfDay(date).toISOString().slice(0, 10);
}

/** `YYYY-MM-DD` for a Date's local wall-clock day (matches an <input type="date"> value). */
export function localISODate(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function weekdayLabel(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date);
}

export function monthLabel(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { month: 'long' }).format(date);
}

/** "2–8 листопада" / "November 2 – 8": Intl picks the grammatical month form (uk genitive) and word order. */
export function formatWeekRangeTitle(weekStart: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long' }).formatRange(
    weekStart,
    addDays(weekStart, 6)
  );
}

/** "Листопад 2026": capitalised, as Ukrainian month names are lowercase mid-sentence. */
export function formatMonthTitle(date: Date, locale: string): string {
  const month = monthLabel(date, locale);
  return `${month.charAt(0).toLocaleUpperCase(locale)}${month.slice(1)} ${date.getFullYear()}`;
}

export interface MonthCell {
  date: Date;
  isCurrentMonth: boolean;
}

export function buildMonthGrid(monthDate: Date): MonthCell[] {
  const firstOfMonth = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const gridStart = startOfWeek(firstOfMonth);
  const firstOfNextMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 1);
  const lastOfMonth = addDays(firstOfNextMonth, -1);
  const gridEnd = addDays(startOfWeek(lastOfMonth), 6);

  const cells: MonthCell[] = [];
  for (let d = gridStart; d <= gridEnd; d = addDays(d, 1)) {
    cells.push({ date: d, isCurrentMonth: d.getMonth() === monthDate.getMonth() });
  }
  return cells;
}

/** Local `YYYY-MM-DD`, re-evaluated when the tab regains focus so a page left open past midnight rolls over. */
export function useLocalToday(): string {
  const [today, setToday] = useState(localISODate);
  useEffect(() => {
    const refresh = () => setToday(localISODate());
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => {
      document.removeEventListener('visibilitychange', refresh);
      window.removeEventListener('focus', refresh);
    };
  }, []);
  return today;
}

/** The user's local calendar day as a UTC-midnight ISO instant — the form dates are stored in. */
export function localDayAsUTC(date = new Date()): string {
  return new Date(localISODate(date)).toISOString();
}

/** "09:41" for today, "12 Oct 09:41" for an earlier day — the activity feeds' timestamp. */
export function activityTimeLabel(iso: string, locale: string): string {
  const date = new Date(iso);
  const time = date.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' });
  return date.toDateString() === new Date().toDateString()
    ? time
    : `${date.toLocaleDateString(locale, { day: 'numeric', month: 'short' })} ${time}`;
}

/** "12 Oct": day first, as the mockups write it (English falls back to the day-first UK order). */
export function dayMonthLabel(iso: string, locale: string): string {
  return new Date(iso).toLocaleDateString(locale.startsWith('en') ? 'en-GB' : locale, {
    day: 'numeric',
    month: 'short',
  });
}

/** "today" / "yesterday", the weekday within the last week, else "12 Oct" — e.g. when a task was added. */
export function relativeDayLabel(iso: string, locale: string, now = new Date()): string {
  const days = Math.round((startOfDay(now).getTime() - startOfDay(new Date(iso)).getTime()) / 86_400_000);
  if (days >= 0 && days <= 1) return new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(-days, 'day');
  if (days > 1 && days < 7) return new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(new Date(iso));
  return dayMonthLabel(iso, locale);
}

/** A task's day for reading: "Today, Wed 26 Aug" / "Tomorrow, …" / "Yesterday, …", else "Mon 31 Aug" (year added when not this year). */
export function dueDayLabel(isoDay: string, locale: string, now = new Date()): string {
  const date = new Date(isoDay.slice(0, 10) + 'T00:00:00');
  const day = date.toLocaleDateString(locale.startsWith('en') ? 'en-GB' : locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    ...(date.getFullYear() !== now.getFullYear() && { year: 'numeric' }),
  });
  const days = Math.round((date.getTime() - startOfDay(now).getTime()) / 86_400_000);
  if (Math.abs(days) > 1) return day;
  const word = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' }).format(days, 'day');
  return `${word[0].toLocaleUpperCase(locale)}${word.slice(1)}, ${day}`;
}
