import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../ui/Button';
import { Tooltip } from '../../ui/Tooltip';
import { MenuButton } from '../../ui/MenuButton';
import { PanelClose } from '../../ui/SidePanel';
import { SamoyedNudge } from '../../ui/Samoyed';
import { RichText } from '../../ui/RichText';
import { PriorityFlag } from '../MetaChip';
import { ReminderIcon } from '../ReminderIcon';
import {
  NotesHeading,
  SheetBody,
  SheetField,
  SheetFooter,
  SheetHead,
  SheetProps,
  SheetTitle,
  useTaskSubtitle,
} from '../TaskSheet';
import { useLifeAreaLookup } from '../../../hooks/useLifeAreas';
import { useBoardMembers } from '../../../hooks/useBoards';
import { useSetTaskDone, useUpdateTask, useUpdateTaskStatus } from '../../../hooks/useTasks';
import { useDeleteTaskWithUndo } from '../../../hooks/useDeleteTaskWithUndo';
import { leaveThen } from '../taskLeavingStore';
import { canActOn } from '../../../lib/assigneeView';
import { checklistProgress, isBlankHtml } from '../../../lib/richText';
import { dayMonthLabel, dueDayLabel } from '../../../lib/dateUtils';
import { lifeAreaColorVar } from '../../../lib/lifeAreas';
import { tryAppear } from '../../../lib/samoyed';
import { daysOverdue, dueUrgency, isOverdue } from '../../../lib/taskDates';
import { hasOccurrenceOn, isOccurrenceDone, recurrenceLabel } from '../../../lib/recurrence';
import { hasReminder, reminderLabel } from '../../../lib/reminder';
import { formatMinutes } from '../../../lib/taskMeta';
import type { Task } from '../../../models';
import styles from './TaskDetails.module.css';

const NUDGE_AFTER_DAYS = 3;

interface TaskDetailsProps {
  task: Task;
  onEdit: (task: Task) => void;
  onClose: () => void;
}

const glyph = (path: ReactNode) => (
  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden className={styles.icon}>
    {path}
  </svg>
);
const CALENDAR = glyph(
  <>
    <rect x="2.5" y="3.5" width="11" height="10" rx="2" stroke="currentColor" strokeWidth="1.4" />
    <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </>
);
const REPEAT = glyph(
  <path
    d="M11.3 1.7 13.7 4l-2.4 2.3M13.7 4H5.3A2.6 2.6 0 0 0 2.7 6.6v.6M4.7 14.3 2.3 12l2.4-2.3M2.3 12h8.4a2.6 2.6 0 0 0 2.6-2.6v-.6"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
  />
);
const CLOCK = glyph(
  <>
    <circle cx="8" cy="8" r="6.2" stroke="currentColor" strokeWidth="1.4" />
    <path d="M8 4.6V8l2.3 1.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </>
);
const BOLT = glyph(
  <path d="M9 1.8 3.8 9h4l-1 5.2L12.2 7h-4l.8-5.2Z" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
);
const PENCIL = glyph(
  <path
    d="m10.5 2.8 2.7 2.7M2.5 13.5l.6-3.1 7.6-7.6a1.3 1.3 0 0 1 1.9 0l.8.8a1.3 1.3 0 0 1 0 1.9l-7.6 7.6-3.3.4Z"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinejoin="round"
  />
);
const CHECK = (
  <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
    <path d="M3 8.5l3.2 3L13 4.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/** Task sheet in view mode (v7): read-only properties, checklist ticks save at once; Edit opens the form. */
export function TaskDetails({ task, onEdit, onClose }: TaskDetailsProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const areas = useLifeAreaLookup();
  const area = task.areaId ? areas.get(task.areaId) : undefined;
  const board = useBoardMembers();
  const subtitle = useTaskSubtitle(task);
  // The day "Mark done" ticks for a repeating task; fixed for the sheet's lifetime like Today's checkboxes.
  const today = useMemo(() => new Date(), []);

  const updateTask = useUpdateTask();
  // Local copy so a ticked checklist item shows at once; reverted if the save fails.
  const [description, setDescription] = useState(task.description);
  const toggleItem = (html: string) => {
    const previous = description;
    setDescription(html);
    updateTask.mutate(
      { id: task.id, title: task.title, description: html },
      { onError: () => setDescription(previous) }
    );
  };
  // The store still holds the task as it was opened — hand on the current notes.
  const current = { ...task, description };
  const edit = () => onEdit(current);

  const deleteTask = useDeleteTaskWithUndo();
  const remove = () => {
    onClose();
    void deleteTask(current);
  };

  // Same rules as Today's swipe: repeating tasks aren't moved per day, and the BE would
  // promote a due-today/overdue task straight back to Today.
  const updateStatus = useUpdateTaskStatus();
  const canMoveToBacklog = task.status === 'today' && !task.recurrence;
  const urgency = dueUrgency(task);
  const mustStayToday = urgency === 'overdue' || urgency === 'today';
  // Close first so the row's exit animation is visible, then move it.
  const moveTo = (status: 'today' | 'backlog') => {
    onClose();
    void leaveThen(task.id, () => updateStatus.mutateAsync({ id: task.id, status }));
  };
  // The reverse from the backlog; repeating tasks are scheduled, not pulled in per day.
  const canAddToToday = task.status === 'backlog' && !task.recurrence;

  // Mark done / not done, as the row checkbox does (a repeating task: today's occurrence, if it has one).
  const setDone = useSetTaskDone();
  const canTick = canActOn(task, board.shared, board.me?.userId) && (!task.recurrence || hasOccurrenceOn(task, today));
  const isDone = task.recurrence ? isOccurrenceDone(task, today) : task.status === 'done';
  const toggleDone = () => {
    onClose();
    setDone(task, !isDone, today);
  };

  const nudge = isOverdue(task) && daysOverdue(task) >= NUDGE_AFTER_DAYS && tryAppear('overdue');
  const hasNotes = !!description && !isBlankHtml(description);
  const progress = hasNotes ? checklistProgress(description) : null;

  return (
    <div className={styles.view}>
      <SheetHead
        title={<SheetTitle>{task.title}</SheetTitle>}
        subtitle={subtitle}
        actions={
          <>
            <Button type="button" variant="secondary" className={styles.headBtn} onClick={edit}>
              {PENCIL}
              {t('taskView.edit')}
            </Button>
            <MenuButton
              className={styles.more}
              label={t('taskView.moreActions')}
              items={[{ label: t('taskForm.delete'), danger: true, onSelect: remove }]}
            />
            <PanelClose label={t('taskForm.close')} onClick={onClose} />
          </>
        }
      />

      <SheetBody>
        {nudge && (
          <SamoyedNudge
            moment="overdue"
            actions={
              <Button type="button" variant="primary" onClick={edit}>
                {t('samoyed.overdueAction')}
              </Button>
            }
          />
        )}
        <SheetProps>
          {task.dueDate && (
            <SheetField readOnly label={task.recurrence ? t('taskForm.startsOn') : t('taskForm.dueDate')}>
              {CALENDAR}
              {dueDayLabel(task.dueDate, lang)}
            </SheetField>
          )}
          {task.recurrence && (
            <SheetField readOnly label={t('taskForm.recurrence')}>
              {REPEAT}
              {recurrenceLabel(t, task)}
              {task.recurrenceEndDate &&
                ` · ${t('taskForm.recurrenceEnd')} ${dayMonthLabel(task.recurrenceEndDate, lang)}`}
            </SheetField>
          )}
          {task.dueDate && hasReminder(task) && (
            <SheetField readOnly label={t('taskForm.notify')}>
              <span className={styles.icon}>
                <ReminderIcon />
              </span>
              {reminderLabel(t, task, lang)}
            </SheetField>
          )}
          {area && (
            <SheetField readOnly label={t('taskForm.area')}>
              <span className={styles.dot} style={{ background: lifeAreaColorVar(area.order) }} />
              {area.name}
            </SheetField>
          )}
          {task.priority && (
            <SheetField readOnly label={t('taskForm.priority')}>
              <PriorityFlag priority={task.priority} />
              {t(`taskForm.priorityOption.${task.priority}`)}
            </SheetField>
          )}
          {task.estimatedMinutes != null && (
            <SheetField readOnly label={t('taskForm.duration')}>
              {CLOCK}
              {formatMinutes(task.estimatedMinutes)}
            </SheetField>
          )}
          {task.energy && (
            <SheetField readOnly label={t('taskForm.energy')}>
              {BOLT}
              {t(`taskForm.energyOption.${task.energy}`)}
            </SheetField>
          )}
          {task.feeling && (
            <SheetField readOnly label={t('taskView.feeling')}>
              {t(`reflect.feeling.${task.feeling}`)}
            </SheetField>
          )}
          {task.actualMinutes != null && (
            <SheetField readOnly label={t('taskView.took')}>
              {formatMinutes(task.actualMinutes)}
            </SheetField>
          )}
        </SheetProps>

        {hasNotes && (
          <section className={styles.notes}>
            <NotesHeading aside={progress && t('taskView.checklistDone', progress)} />
            <RichText className={styles.notesText} html={description} onChange={toggleItem} />
            {progress && <span className={styles.hint}>{t('taskView.tickHint')}</span>}
          </section>
        )}
      </SheetBody>

      {(canMoveToBacklog || canAddToToday || canTick) && (
        <SheetFooter
          stretchOnMobile
          start={
            canMoveToBacklog ? (
              <Tooltip text={mustStayToday && t('taskForm.backlogDueHint')}>
                <Button
                  type="button"
                  variant="secondary"
                  className={styles.footBtn}
                  aria-disabled={mustStayToday}
                  onClick={mustStayToday ? undefined : () => moveTo('backlog')}
                >
                  {t('taskForm.moveToBacklog')}
                </Button>
              </Tooltip>
            ) : (
              canAddToToday && (
                <Button type="button" variant="secondary" className={styles.footBtn} onClick={() => moveTo('today')}>
                  {t('taskForm.addToToday')}
                </Button>
              )
            )
          }
        >
          {canTick && (
            <Button type="button" variant="primary" className={styles.footBtn} onClick={toggleDone}>
              {!isDone && CHECK}
              {t(isDone ? 'taskForm.markNotDone' : 'taskView.markDone')}
            </Button>
          )}
        </SheetFooter>
      )}
    </div>
  );
}
