import { localISODate, localDayAsUTC, addDays } from './dateUtils';
import type { TaskInput } from '../hooks/useTasks';
import type { Energy, LifeArea, LifeAreaId, Priority, Recurrence, RecurrenceUnit, TaskStatus } from '../models';

/** What a quick-add line resolves to; also the prefill handed to the full task form. */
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

const PRIORITY = new Map<string, Priority>([
  ['p1', 'high'],
  ['p2', 'medium'],
  ['p3', 'low'],
]);
const EFFORT = /^(\d+)(m|h|хв|год)$/i;
const TODAY = new Set(['today', 'сьогодні']);
const TOMORROW = new Set(['tomorrow', 'завтра']);

/**
 * Pulls `today|tomorrow` (or `сьогодні|завтра`), `p1`–`p3` (high, medium, low), `#Area` and `15m`/`2h` (or `15хв`/`2год`) tokens out of a line; the rest is the title.
 * Each kind is taken once (first wins); an unknown `#tag` stays in the title.
 */
export function parseQuickAdd(input: string, areas: LifeArea[], now = new Date()): TaskDraft {
  const draft: TaskDraft = { title: '', dueDate: null, priority: null, areaId: null, minutes: null };
  const rest: string[] = [];

  for (const word of input.trim().split(/\s+/).filter(Boolean)) {
    const lower = word.toLowerCase();
    const effort = EFFORT.exec(word);
    if (!draft.dueDate && (TODAY.has(lower) || TOMORROW.has(lower))) {
      draft.dueDate = localISODate(TODAY.has(lower) ? now : addDays(now, 1));
    } else if (!draft.priority && PRIORITY.has(lower)) {
      draft.priority = PRIORITY.get(lower)!;
    } else if (!draft.minutes && effort && Number(effort[1]) > 0) {
      draft.minutes = Number(effort[1]) * (['h', 'год'].includes(effort[2].toLowerCase()) ? 60 : 1);
    } else if (!draft.areaId && word.length > 1 && word.startsWith('#')) {
      const name = lower.slice(1);
      const area =
        areas.find((a) => a.name.toLowerCase() === name) ?? areas.find((a) => a.name.toLowerCase().startsWith(name));
      if (area) draft.areaId = area.id;
      else rest.push(word);
    } else {
      rest.push(word);
    }
  }

  draft.title = rest.join(' ');
  return draft;
}
