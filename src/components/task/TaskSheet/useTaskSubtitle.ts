import { useTranslation } from 'react-i18next';
import { relativeDayLabel } from '../../../lib/dateUtils';
import type { Task } from '../../../models';

/** "Added Monday · in Today" for a saved task. */
export function useTaskSubtitle(task: Task | null): string | null {
  const { t, i18n } = useTranslation();
  if (!task) return null;
  const list = t(`taskForm.list.${task.status}`);
  return task.createdAt ? t('taskForm.added', { when: relativeDayLabel(task.createdAt, i18n.language), list }) : list;
}
