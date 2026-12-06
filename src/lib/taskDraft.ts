import { localISODate, localDayAsUTC } from './dateUtils';
import type { TaskInput } from '../hooks/useTasks';
import type { Energy, LifeAreaId, Priority, Recurrence, RecurrenceUnit, TaskStatus } from '../models';

/** A task being drafted: the prefill handed to the full task form, and each task read from a photo. */
export interface TaskDraft {
  title: string;
  /** `YYYY-MM-DD`. */
  dueDate: string | null;
  priority: Priority | null;
  areaId: LifeAreaId | null;
  minutes: number | null;
  /** Rich-text HTML; only a photo import or the form itself fills the fields below. */
  description?: string | null;
  energy?: Energy | null;
  recurrence?: Recurrence | null;
  recurrenceInterval?: number | null;
  recurrenceUnit?: RecurrenceUnit | null;
  recurrenceDays?: number[];
  /** `YYYY-MM-DD`. */
  recurrenceEndDate?: string | null;
  assigneeId?: string | null;
  /** Reminder days before the due date; null = off. */
  notifyDaysBefore?: number | null;
  /** `HH:MM`, local. */
  notifyTime?: string | null;
}

/** Reminder offsets offered in the form: on the due date, 1, 2 and 7 days before. */
export const NOTIFY_DAYS_BEFORE = [0, 1, 2, 7] as const;
export const DEFAULT_NOTIFY_TIME = '09:00';

/** A one-off task due today (or earlier) belongs on Today — it can't go to the backlog. */
export const mustBeToday = (draft: TaskDraft) =>
  !draft.recurrence && !!draft.dueDate && draft.dueDate <= localISODate();

/** A one-off task planned for a later day waits in the backlog — it comes to Today on that day. */
export const mustBeBacklog = (draft: TaskDraft) =>
  !draft.recurrence && !!draft.dueDate && draft.dueDate > localISODate();

/** What the API gets for a draft. `shared` boards also carry the assignee. A repeating task is always scheduled (backlog). */
export function draftToInput(draft: TaskDraft, status: TaskStatus, shared: boolean): TaskInput {
  const custom = draft.recurrence === 'custom';
  return {
    title: draft.title,
    description: draft.description ?? null,
    dueDate: draft.dueDate ? new Date(draft.dueDate).toISOString() : null,
    areaId: draft.areaId,
    ...(shared ? { assigneeId: draft.assigneeId ?? null } : {}),
    priority: draft.priority,
    energy: draft.energy ?? null,
    estimatedMinutes: draft.minutes,
    recurrence: draft.recurrence ?? null,
    recurrenceInterval: custom ? (draft.recurrenceInterval ?? null) : null,
    recurrenceUnit: custom ? (draft.recurrenceUnit ?? null) : null,
    recurrenceDays: draft.recurrence ? (draft.recurrenceDays ?? []) : [],
    recurrenceEndDate:
      draft.recurrence && draft.recurrenceEndDate ? new Date(draft.recurrenceEndDate).toISOString() : null,
    // The BE fires reminders in the user's own time zone, so it travels with the time.
    ...(draft.notifyDaysBefore != null
      ? {
          notifyDaysBefore: draft.notifyDaysBefore,
          notifyTime: draft.notifyTime || DEFAULT_NOTIFY_TIME,
          notifyTimeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }
      : { notifyDaysBefore: null, notifyTime: null, notifyTimeZone: null }),
    status,
    todayDate: status === 'today' ? localDayAsUTC() : null,
  };
}
