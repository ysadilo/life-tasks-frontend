import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { peek } from '../components/ui';
import { getActiveBoardId } from '../lib/activeBoard';
import { bumpAdded, doneMilestone } from '../lib/samoyed';
import { isSameDay, localDayAsUTC, localISODate, useLocalToday } from '../lib/dateUtils';
import { hasOccurrenceOn, isOccurrenceDone, occurrenceISO } from '../lib/recurrence';
import type { Energy, Feeling, LifeAreaId, Priority, Recurrence, RecurrenceUnit, Task, TaskStatus } from '../models';

/** Task changes also add entries to a shared board's activity feed. */
function invalidateTasks(queryClient: QueryClient) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: ['tasks'] }),
    queryClient.invalidateQueries({ queryKey: ['activity'] }),
  ]);
}

const byStatusQuery = (status: TaskStatus, today: string) => ({
  queryKey: ['tasks', { status, today }],
  queryFn: () => api.get<Task[]>(`/tasks?status=${status}&today=${today}`),
});

const recurringQuery = (today: string) => ({
  queryKey: ['tasks', { recurring: true, today }],
  queryFn: () => api.get<Task[]>(`/tasks?recurring=true&today=${today}`),
});

/**
 * After a completion: refreshes the task lists, counts what is actually done today on the board (as Today's done list
 * does — so deletes, undos and other devices are reflected) and lets the dog peek on the 3rd, 6th or 10th.
 */
async function countDoneToday(queryClient: QueryClient) {
  const boardId = getActiveBoardId() ?? '';
  await invalidateTasks(queryClient);
  const today = localISODate();
  const day = new Date();
  const [done, recurring] = await Promise.all([
    queryClient.fetchQuery(byStatusQuery('done', today)),
    queryClient.fetchQuery(recurringQuery(today)),
  ]);
  const count =
    done.filter((t) => t.completedAt && isSameDay(new Date(t.completedAt), day)).length +
    recurring.filter((t) => hasOccurrenceOn(t, day) && isOccurrenceDone(t, day)).length;
  const milestone = doneMilestone(boardId, count);
  if (milestone) peek.show(milestone);
}

/** Fire-and-forget: a failed refetch only means no peek this time. */
const refreshAfterDone = (queryClient: QueryClient) => countDoneToday(queryClient).catch(() => {});

export type ResolveMissedAction = 'done' | 'dismiss' | 'addToday';

export interface TaskInput {
  title: string;
  description?: string | null;
  dueDate?: string | null;
  status?: TaskStatus;
  todayDate?: string | null;
  areaId?: LifeAreaId | null;
  assigneeId?: string | null;
  priority?: Priority | null;
  energy?: Energy | null;
  estimatedMinutes?: number | null;
  recurrence?: Recurrence | null;
  recurrenceInterval?: number | null;
  recurrenceUnit?: RecurrenceUnit | null;
  recurrenceDays?: number[];
  recurrenceEndDate?: string | null;
  notifyDaysBefore?: number | null;
  notifyTime?: string | null;
  notifyTimeZone?: string | null;
}

/** Every user-editable field of a task, for re-creating it (undo-delete, copy). Callers set `status`. */
export function taskToInput(task: Task): TaskInput {
  return {
    title: task.title,
    description: task.description,
    dueDate: task.dueDate,
    areaId: task.areaId ?? null,
    assigneeId: task.assigneeId ?? null,
    priority: task.priority ?? null,
    energy: task.energy ?? null,
    estimatedMinutes: task.estimatedMinutes ?? null,
    recurrence: task.recurrence ?? null,
    recurrenceEndDate: task.recurrenceEndDate ?? null,
    notifyDaysBefore: task.notifyDaysBefore ?? null,
    notifyTime: task.notifyTime ?? null,
    notifyTimeZone: task.notifyTimeZone ?? null,
  };
}

/** Passing the local calendar day drives the BE's lazy today→triage rollover
 *  and recurring missed-occurrence detection (see the tasks-backend repo). */
export function useTasksByStatus(status: TaskStatus) {
  const today = useLocalToday();
  return useQuery(byStatusQuery(status, today));
}

export function useTasksInRange(from: string, to: string) {
  return useQuery({
    queryKey: ['tasks', { from, to }],
    queryFn: () => api.get<Task[]>(`/tasks?from=${from}&to=${to}`),
  });
}

/** Recurring series (the calendar/Today expand their virtual occurrences). */
export function useRecurringTasks() {
  const today = useLocalToday();
  return useQuery(recurringQuery(today));
}

export function useToggleOccurrence() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      date,
      done,
      feeling,
      actualMinutes,
    }: {
      id: string;
      date: string;
      done: boolean;
      feeling?: Feeling | null;
      actualMinutes?: number | null;
    }) =>
      api.patch<Task>(`/tasks/${id}`, {
        occurrenceDate: date,
        occurrenceDone: done,
        occurrenceFeeling: feeling,
        occurrenceMinutes: actualMinutes,
      }),
    onSuccess: (_task, { done }) => {
      if (done) refreshAfterDone(queryClient);
      else invalidateTasks(queryClient);
    },
  });
}

/** Skips (or un-skips) one occurrence day of a recurring series: it drops out of that day, without counting as done. */
export function useSkipOccurrence() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, date, skipped }: { id: string; date: string; skipped: boolean }) =>
      api.patch<Task>(`/tasks/${id}`, { occurrenceDate: date, occurrenceSkipped: skipped }),
    onSuccess: () => invalidateTasks(queryClient),
  });
}

export function useResolveMissedOccurrence() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, action }: { id: string; action: ResolveMissedAction }) =>
      api.patch<Task>(`/tasks/${id}`, { resolveMissedAction: action }),
    onSuccess: () => invalidateTasks(queryClient),
  });
}

/** Ticks a task done or back to open — a repeating task only for `day`'s occurrence (the row checkbox and the sheet share this). */
export function useSetTaskDone() {
  const updateStatus = useUpdateTaskStatus();
  const toggleOccurrence = useToggleOccurrence();
  return (task: Task, done: boolean, day = new Date()) => {
    if (task.recurrence) toggleOccurrence.mutate({ id: task.id, date: occurrenceISO(day), done });
    else updateStatus.mutate({ id: task.id, status: done ? 'done' : 'today' });
  };
}

export function useUpdateTaskStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      id,
      ...patch
    }: {
      id: string;
      status: TaskStatus;
      dueDate?: string | null;
      feeling?: Feeling | null;
      actualMinutes?: number | null;
      assigneeId?: string | null;
    }) =>
      // Stamp the user's local day, not the server's UTC day, when entering Today.
      api.patch<Task>(
        `/tasks/${id}?today=${localISODate()}`,
        patch.status === 'today' ? { ...patch, todayDate: localDayAsUTC() } : patch
      ),
    onSuccess: (_task, { status }) => {
      if (status === 'done') refreshAfterDone(queryClient);
      else invalidateTasks(queryClient);
    },
  });
}

export function useCreateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: TaskInput) => api.post<Task>(`/tasks?today=${localISODate()}`, input),
    onSuccess: () => {
      invalidateTasks(queryClient);
      // The 10th-add nudge ("park some in Backlog?") only makes sense when Today is already crowded.
      const todayCount = queryClient
        .getQueriesData<Task[]>({
          predicate: (q) => (q.queryKey[1] as { status?: TaskStatus } | undefined)?.status === 'today',
        })
        .reduce((sum, [, tasks]) => sum + (tasks?.length ?? 0), 0);
      const milestone = bumpAdded((id) => id !== 'added10' || todayCount >= 6);
      if (milestone) peek.show(milestone);
    },
  });
}

export function useUpdateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...input }: TaskInput & { id: string }) =>
      api.patch<Task>(`/tasks/${id}?today=${localISODate()}`, input),
    onSuccess: () => invalidateTasks(queryClient),
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => api.delete<void>(`/tasks/${id}`),
    onSuccess: () => invalidateTasks(queryClient),
  });
}
