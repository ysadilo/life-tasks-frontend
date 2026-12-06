import type { Energy } from './Energy';
import type { Feeling } from './Feeling';
import type { LifeAreaId } from './LifeAreaId';
import type { Priority } from './Priority';
import type { Recurrence, RecurrenceUnit } from './Recurrence';
import type { TaskStatus } from './TaskStatus';

export interface Task {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  todayDate?: string | null;
  status: TaskStatus;
  priority?: Priority;
  energy?: Energy;
  estimatedMinutes?: number;
  areaId?: LifeAreaId | null;
  /** Board member the task is assigned to (shared boards); null/absent = anyone can take it. */
  assigneeId?: string | null;
  recurrence?: Recurrence | null;
  /** Only for `recurrence: 'custom'`: repeat every `recurrenceInterval` × `recurrenceUnit`. */
  recurrenceInterval?: number | null;
  recurrenceUnit?: RecurrenceUnit | null;
  /** `weekly` / custom weeks: the weekdays it falls on (0 = Sunday); empty = the start date's weekday. */
  recurrenceDays?: number[];
  recurrenceEndDate?: string | null;
  /** Reminder: days before the due date (0 = on the day); null = no reminder. */
  notifyDaysBefore?: number | null;
  /** "HH:MM" in `notifyTimeZone` (IANA). */
  notifyTime?: string | null;
  notifyTimeZone?: string | null;
  /** Occurrence days (ISO) that have been ticked off, for a recurring series. */
  completedDates?: string[];
  /** Unresolved missed occurrence day(s) (ISO), surfaced in Triage. In practice holds at most one. */
  missedDates?: string[];
  /** Occurrence day(s) (ISO) forced onto Today outside the normal cadence. */
  extraTodayDates?: string[];
  /** Occurrence days (ISO) skipped with "Skip today": dropped from the series, not done. */
  skippedDates?: string[];
  completedAt?: string | null;
  createdAt?: string;
  /** Optional check-in, captured when finishing the task or added later with Reflect. */
  feeling?: Feeling | null;
  actualMinutes?: number | null;
  /** Recurring series: each ticked day's check-in, keyed by ISO day. */
  occurrenceCheckins?: Record<string, { feeling?: Feeling; actualMinutes?: number }>;
  /** Name of the AI agent that added / finished the task, when one did. */
  createdVia?: string | null;
  completedVia?: string | null;
}
