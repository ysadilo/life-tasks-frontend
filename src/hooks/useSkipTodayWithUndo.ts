import { useTranslation } from 'react-i18next';
import { toast } from '../components/ui/Toast';
import { occurrenceISO, occurrencesBetween } from '../lib/recurrence';
import { useSkipOccurrence } from './useTasks';
import type { Task } from '../models';

/** Skips a recurring task's occurrence on `day`, then says when it's back, with Undo. */
export function useSkipTodayWithUndo() {
  const { t, i18n } = useTranslation();
  const skip = useSkipOccurrence();

  return async (task: Task, day: Date) => {
    const date = occurrenceISO(day);
    await skip.mutateAsync({ id: task.id, date, skipped: true });
    const from = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
    const next = occurrencesBetween(task, from, new Date(from.getFullYear() + 1, from.getMonth(), from.getDate()))[0];
    toast.show(
      next
        ? t('task.skippedToastBack', {
            title: task.title,
            day: next.toLocaleDateString(i18n.language, { weekday: 'short' }),
          })
        : t('task.skippedToast', { title: task.title }),
      { label: t('task.undo'), onClick: () => skip.mutate({ id: task.id, date, skipped: false }) }
    );
  };
}
