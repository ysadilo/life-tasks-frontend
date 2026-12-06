import i18next, { type TFunction } from 'i18next';
import type { Task } from '../models';
import type { Recurrence, RecurrenceUnit } from '../models/Recurrence';

/** Recurrence options offered in the task form, in the order shown. `custom` opens the interval + unit fields. */
export const RECURRENCES: Recurrence[] = ['daily', 'weekdays', 'weekly', 'biweekly', 'monthly', 'custom'];

export const RECURRENCE_UNITS: RecurrenceUnit[] = ['day', 'week', 'month'];

/** Largest custom interval; the BE rejects anything above it. */
export const MAX_CUSTOM_INTERVAL = 365;

export function isValidCustomInterval(interval: number): boolean {
  return Number.isInteger(interval) && interval >= 1 && interval <= MAX_CUSTOM_INTERVAL;
}

/** "Every week", "Every 3 days" — the cadence of a recurring task, in words. */
export function recurrenceLabel(
  t: TFunction,
  task: Pick<Task, 'recurrence' | 'recurrenceInterval' | 'recurrenceUnit' | 'recurrenceDays'>
): string {
  const cadence =
    task.recurrence === 'custom'
      ? t(`taskForm.customSchedule.${task.recurrenceUnit ?? 'day'}`, { count: task.recurrenceInterval ?? 1 })
      : t(`taskForm.recurrenceOption.${task.recurrence}`);
  if (!task.recurrenceDays?.length) return cadence;
  // 2023-01-01 was a Sunday, so day `d` of that week is weekday `d`. Listed Monday first.
  const names = [...task.recurrenceDays]
    .sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7))
    .map((d) => new Date(2023, 0, 1 + d).toLocaleDateString(i18next.language, { weekday: 'short' }));
  return t('taskForm.recurrenceOn', { cadence, days: new Intl.ListFormat(i18next.language).format(names) });
}

const DAY = 86_400_000;

/** The fields a series' dates are worked out from — a saved task, or one still in the form. */
type Series = Pick<
  Task,
  | 'recurrence'
  | 'dueDate'
  | 'recurrenceInterval'
  | 'recurrenceUnit'
  | 'recurrenceDays'
  | 'recurrenceEndDate'
  | 'skippedDates'
>;

/** Whole Monday-to-Sunday weeks from `start`'s week to `day`'s (both UTC-midnight keys). */
function weeksBetween(start: Date, day: Date): number {
  const monday = (d: Date) => d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY;
  return Math.round((monday(day) - monday(start)) / (7 * DAY));
}

/** UTC-midnight of the calendar day a stored ISO date refers to (stored UTC-midnight). */
function fromStored(value: string): Date {
  return new Date(value.slice(0, 10) + 'T00:00:00.000Z');
}

/** UTC-midnight key for the wall-clock (local) day of a Date — today, a calendar cell. */
function fromLocal(d: Date): Date {
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
}

function matchesCustom(day: Date, start: Date, interval: number, unit: RecurrenceUnit, days: number[]): boolean {
  const diffDays = Math.round((day.getTime() - start.getTime()) / DAY);
  switch (unit) {
    case 'day':
      return diffDays % interval === 0;
    case 'week':
      if (days.length) return days.includes(day.getUTCDay()) && weeksBetween(start, day) % interval === 0;
      return diffDays % (7 * interval) === 0;
    case 'month': {
      const months = (day.getUTCFullYear() - start.getUTCFullYear()) * 12 + day.getUTCMonth() - start.getUTCMonth();
      // ponytail: like `monthly`, a series anchored on the 29th–31st skips months that are shorter.
      return day.getUTCDate() === start.getUTCDate() && months % interval === 0;
    }
  }
}

function matchesRule(day: Date, start: Date, task: Series, r: Recurrence): boolean {
  const diffDays = Math.round((day.getTime() - start.getTime()) / DAY);
  switch (r) {
    case 'daily':
      return true;
    case 'weekdays':
      return day.getUTCDay() >= 1 && day.getUTCDay() <= 5;
    case 'weekly':
      // Mirrors the BE: stored weekdays, else the start date's own weekday.
      return task.recurrenceDays?.length ? task.recurrenceDays.includes(day.getUTCDay()) : diffDays % 7 === 0;
    case 'biweekly':
      return diffDays % 14 === 0;
    case 'monthly':
      // ponytail: a series anchored on the 29th–31st skips months that are shorter.
      return day.getUTCDate() === start.getUTCDate();
    case 'custom':
      return matchesCustom(
        day,
        start,
        task.recurrenceInterval ?? 1,
        task.recurrenceUnit ?? 'day',
        task.recurrenceDays ?? []
      );
  }
}

/** `d` is a UTC-midnight day key. */
function occursOn(task: Series, d: Date): boolean {
  if (!task.recurrence || !task.dueDate) return false;
  const start = fromStored(task.dueDate);
  if (d < start) return false;
  if (task.recurrenceEndDate && d > fromStored(task.recurrenceEndDate)) return false;
  if ((task.skippedDates ?? []).some((iso) => fromStored(iso).getTime() === d.getTime())) return false;
  return matchesRule(d, start, task, task.recurrence);
}

/** Does the recurring series have an occurrence on `day` (a local wall-clock day) —
 *  by its normal cadence, or forced in via a Triage "add to today" resolution? */
export function hasOccurrenceOn(task: Task, day: Date): boolean {
  const d = fromLocal(day);
  if (occursOn(task, d)) return true;
  return (task.extraTodayDates ?? []).some((iso) => fromStored(iso).getTime() === d.getTime());
}

/** Occurrence days of a recurring series within [from, to], as local-midnight Dates. */
export function occurrencesBetween(task: Series, from: Date, to: Date): Date[] {
  if (!task.recurrence || !task.dueDate) return [];
  const out: Date[] = [];
  const end = fromLocal(to);
  const cursor = fromLocal(from);
  let guard = 0;
  while (cursor <= end && guard++ < 500) {
    if (occursOn(task, cursor)) {
      out.push(new Date(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate()));
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return out;
}

/** Has this occurrence day been ticked off? */
export function isOccurrenceDone(task: Task, day: Date): boolean {
  const t = fromLocal(day).getTime();
  return (task.completedDates ?? []).some((d) => fromStored(d).getTime() === t);
}

/** The `YYYY-MM-DD` to send as `occurrenceDate` for a given local day. */
export function occurrenceISO(day: Date): string {
  return fromLocal(day).toISOString().slice(0, 10);
}

/** Recurring series with an occurrence on `day` that hasn't been ticked off yet. */
export function openRecurringOn(tasks: Task[] | undefined, day: Date): Task[] {
  return (tasks ?? []).filter((task) => hasOccurrenceOn(task, day) && !isOccurrenceDone(task, day));
}

/** Picked weekdays (as `Date#getDay`, 0 = Sunday) as a stored cadence: all seven read as `daily`,
 *  Mon–Fri as `weekdays` (both understood by every client), any other mix as `weekly` on those days. Null for none. */
export function weeklyRecurrence(days: number[]): 'weekly' | 'weekdays' | 'daily' | null {
  const set = [...new Set(days)].sort((a, b) => a - b);
  if (!set.length) return null;
  if (set.length === 7) return 'daily';
  return set.join() === '1,2,3,4,5' ? 'weekdays' : 'weekly';
}

/** The first `weekday` (0 = Sunday) on or after `from` (`YYYY-MM-DD`), as `YYYY-MM-DD`. */
export function nextWeekdayOnOrAfter(from: string, weekday: number): string {
  const d = new Date(from + 'T00:00:00.000Z');
  d.setUTCDate(d.getUTCDate() + ((weekday - d.getUTCDay() + 7) % 7));
  return d.toISOString().slice(0, 10);
}

/** Weekday (0 = Sunday) of a `YYYY-MM-DD` day. */
export const weekdayOf = (day: string) => new Date(day + 'T00:00:00.000Z').getUTCDay();

const WEEKDAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/** A cadence spotted in a task's name ("Call Mom every Sunday"), offered as a one-tap switch to a routine. */
export interface RoutineHint {
  /** The words as typed, removed from the name on switching. */
  phrase: string;
  repeat: 'daily' | 'weekly' | 'monthly';
  /** Weekdays (0 = Sunday) for a weekly hint; empty = the start date's own weekday. */
  days: number[];
}

// ponytail: English phrases only; add the other locales' words when someone types them.
const ROUTINE_PHRASE = /\bevery\s+(day|weekday|week|month|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b/i;

export function routineHint(title: string): RoutineHint | null {
  const match = ROUTINE_PHRASE.exec(title);
  if (!match) return null;
  const word = match[1].toLowerCase();
  const phrase = match[0];
  switch (word) {
    case 'day':
      return { phrase, repeat: 'daily', days: [] };
    case 'weekday':
      return { phrase, repeat: 'weekly', days: [1, 2, 3, 4, 5] };
    case 'week':
      return { phrase, repeat: 'weekly', days: [] };
    case 'month':
      return { phrase, repeat: 'monthly', days: [] };
    default:
      return { phrase, repeat: 'weekly', days: [WEEKDAY_NAMES.indexOf(word)] };
  }
}

/** How a routine repeats in the form; `weekly` and `custom` weeks also pick weekdays. */
export type RoutineRepeat = 'daily' | 'weekly' | 'monthly' | 'custom';

export interface RoutineChoice {
  repeat: RoutineRepeat;
  /** Picked weekdays (0 = Sunday), for `weekly` and `custom` weeks. */
  days: number[];
  /** `YYYY-MM-DD` the user chose as the start. */
  start: string;
  interval: number;
  unit: RecurrenceUnit;
}

export interface RoutineRule {
  recurrence: Recurrence;
  recurrenceInterval: number | null;
  recurrenceUnit: RecurrenceUnit | null;
  /** Weekdays (0 = Sunday) of a `weekly` or custom-week series; empty otherwise. */
  recurrenceDays: number[];
  /** The series' first day: the start, moved forward onto the first picked weekday. */
  dueDate: string;
}

/** The earliest of the picked weekdays on or after `start`. */
const firstOn = (start: string, days: number[]) => days.map((d) => nextWeekdayOnOrAfter(start, d)).sort()[0] ?? start;

/** The stored rule for what the form shows; null when a weekly routine has no weekday picked. */
export function routineRule({ repeat, days, start, interval, unit }: RoutineChoice): RoutineRule | null {
  const sorted = [...new Set(days)].sort((a, b) => a - b);
  const plain = (recurrence: Recurrence, dueDate = start, recurrenceDays: number[] = []): RoutineRule => ({
    recurrence,
    recurrenceInterval: null,
    recurrenceUnit: null,
    recurrenceDays,
    dueDate,
  });
  switch (repeat) {
    case 'daily':
      return plain('daily');
    case 'monthly':
      return plain('monthly');
    case 'weekly': {
      const recurrence = weeklyRecurrence(sorted);
      if (!recurrence) return null;
      return recurrence === 'weekly' ? plain('weekly', firstOn(start, sorted), sorted) : plain(recurrence);
    }
    case 'custom': {
      const weekly = unit === 'week' && sorted.length > 0;
      return {
        recurrence: 'custom',
        recurrenceInterval: interval,
        recurrenceUnit: unit,
        recurrenceDays: weekly ? sorted : [],
        dueDate: weekly ? firstOn(start, sorted) : start,
      };
    }
  }
}

/** The form's view of a stored rule — the inverse of `routineRule`. `biweekly` reads as custom, every 2 weeks. */
export function routineChoice(
  task: Pick<Task, 'recurrence' | 'recurrenceInterval' | 'recurrenceUnit' | 'recurrenceDays'>,
  start: string
): Omit<RoutineChoice, 'start'> {
  const days = task.recurrenceDays?.length ? task.recurrenceDays : [weekdayOf(start)];
  const base = { repeat: 'weekly' as RoutineRepeat, days, interval: 1, unit: 'week' as RecurrenceUnit };
  switch (task.recurrence) {
    case 'daily':
      return { ...base, repeat: 'daily' };
    case 'weekdays':
      return { ...base, days: [1, 2, 3, 4, 5] };
    case 'biweekly':
      return { ...base, repeat: 'custom', interval: 2 };
    case 'monthly':
      return { ...base, repeat: 'monthly' };
    case 'custom':
      return { ...base, repeat: 'custom', interval: task.recurrenceInterval ?? 1, unit: task.recurrenceUnit ?? 'day' };
    default:
      return base;
  }
}

/** One day on a routine's "Recent" strip. */
export interface RoutineDay {
  day: Date;
  state: 'done' | 'missed' | 'today' | 'next';
}

export interface RoutineHistory {
  /** The last `past` settled occurrences, today's open one, then the next `next` — oldest first. */
  days: RoutineDay[];
  /** Settled occurrences done in a row, counting back from the latest. */
  streak: number;
  /** Share of settled occurrences done, 0–100; null before the first one. */
  rate: number | null;
}

const localDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const shiftDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** How a routine has gone over the last `lookbackDays`. Today's occurrence only counts once ticked: leaving it open isn't a miss yet. */
export function routineHistory(
  task: Task,
  now: Date,
  { past = 7, next = 0, lookbackDays = 365 }: { past?: number; next?: number; lookbackDays?: number } = {}
): RoutineHistory {
  const today = localDay(now);
  const occurrences = occurrencesBetween(task, shiftDays(today, -lookbackDays), today);
  const last = occurrences[occurrences.length - 1];
  const todayOpen = !!last && last.getTime() === today.getTime() && !isOccurrenceDone(task, today);
  const settled = todayOpen ? occurrences.slice(0, -1) : occurrences;
  const done = settled.map((d) => isOccurrenceDone(task, d));
  const firstMiss = done.lastIndexOf(false);
  const upcoming = next ? occurrencesBetween(task, shiftDays(today, 1), shiftDays(today, 400)).slice(0, next) : [];
  return {
    days: [
      ...(past ? settled.slice(-past) : []).map((day, i, shown) => ({
        day,
        state: done[settled.length - shown.length + i] ? ('done' as const) : ('missed' as const),
      })),
      ...(todayOpen ? [{ day: today, state: 'today' as const }] : []),
      ...upcoming.map((day) => ({ day, state: 'next' as const })),
    ],
    streak: settled.length - 1 - firstMiss,
    rate: settled.length ? Math.round((done.filter(Boolean).length / settled.length) * 100) : null,
  };
}
