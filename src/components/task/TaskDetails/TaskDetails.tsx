import { useMemo, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../ui/Button';
import { MenuButton } from '../../ui/MenuButton';
import { PanelClose } from '../../ui/SidePanel';
import { SamoyedNudge } from '../../ui/Samoyed';
import { RichText } from '../../ui/RichText';
import { PriorityFlag } from '../MetaChip';
import { ReminderIcon } from '../ReminderIcon';
import { NotesHeading, SheetBody, SheetFooter, SheetHead, SheetTitle } from '../TaskSheet';
import { useLifeAreaLookup } from '../../../hooks/useLifeAreas';
import { useBoardMembers } from '../../../hooks/useBoards';
import { useIsMobile } from '../../../hooks/useIsMobile';
import { useSkipTodayWithUndo } from '../../../hooks/useSkipTodayWithUndo';
import { useSetTaskDone, useUpdateTask, useUpdateTaskStatus } from '../../../hooks/useTasks';
import { useDeleteTaskWithUndo } from '../../../hooks/useDeleteTaskWithUndo';
import { leaveThen } from '../taskLeavingStore';
import { canActOn } from '../../../lib/assigneeView';
import { checklistProgress, isBlankHtml } from '../../../lib/richText';
import { dayMonthLabel, dueDayLabel, localISODate } from '../../../lib/dateUtils';
import { lifeAreaColorVar } from '../../../lib/lifeAreas';
import { tryAppear } from '../../../lib/samoyed';
import { daysOverdue, isOverdue } from '../../../lib/taskDates';
import {
  hasOccurrenceOn,
  isOccurrenceDone,
  occurrencesBetween,
  recurrenceLabel,
  routineHistory,
} from '../../../lib/recurrence';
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

/** One of the main fields: label above, value below (v7 view mode). */
function MainField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.mainField}>
      <span className={styles.mainLabel}>{label}</span>
      <span className={styles.mainValue}>{children}</span>
    </div>
  );
}

/** Task sheet in view mode: When (or Repeats) and Life area first, details as quiet chips, notes below.
 *  Checklist ticks save at once; Edit opens the composer. */
export function TaskDetails({ task, onEdit, onClose }: TaskDetailsProps) {
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const areas = useLifeAreaLookup();
  const area = task.areaId ? areas.get(task.areaId) : undefined;
  const board = useBoardMembers();
  const isMobile = useIsMobile();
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

  // Same rule as Today's swipe: repeating tasks aren't moved per day.
  const updateStatus = useUpdateTaskStatus();
  const canMoveToBacklog = task.status === 'today' && !task.recurrence;
  // Close first so the row's exit animation is visible, then move it.
  const moveTo = (status: 'today' | 'backlog') => {
    onClose();
    void leaveThen(task.id, () => updateStatus.mutateAsync({ id: task.id, status }));
  };
  // The reverse from the backlog; repeating tasks are scheduled, not pulled in per day.
  const canAddToToday = task.status === 'backlog' && !task.recurrence;

  // Mark done / not done, as the row checkbox does (a repeating task: today's occurrence, if it has one).
  const setDone = useSetTaskDone();
  const plannedToday = !!task.recurrence && hasOccurrenceOn(task, today);
  const canTick = canActOn(task, board.shared, board.me?.userId) && (!task.recurrence || plannedToday);
  const isDone = task.recurrence ? isOccurrenceDone(task, today) : task.status === 'done';
  const toggleDone = () => {
    onClose();
    setDone(task, !isDone, today);
  };
  // A routine's open occurrence today can be skipped instead (with Undo).
  const skipToday = useSkipTodayWithUndo();
  const canSkip = plannedToday && !isDone && canActOn(task, board.shared, board.me?.userId);
  const skip = () => {
    onClose();
    void skipToday(task, today);
  };

  const nudge = isOverdue(task) && daysOverdue(task) >= NUDGE_AFTER_DAYS && tryAppear('overdue');
  const hasNotes = !!description && !isBlankHtml(description);
  const progress = hasNotes ? checklistProgress(description) : null;

  const eyebrow = task.recurrence
    ? t(plannedToday ? 'taskView.routineToday' : 'taskView.routine')
    : t('taskView.taskIn', { list: t(`taskForm.list.${task.status}`) });
  // A Today task without a day of its own reads as today; an undated backlog task as Someday.
  const when = task.dueDate
    ? dueDayLabel(task.dueDate, lang)
    : task.status === 'today'
      ? dueDayLabel(localISODate(today), lang)
      : task.status === 'backlog'
        ? t('taskForm.someday')
        : null;

  const history = task.recurrence ? routineHistory(task, today, isMobile ? { past: 4, next: 2 } : { past: 7 }) : null;
  const nextDay =
    task.recurrence &&
    occurrencesBetween(
      task,
      new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1),
      new Date(today.getFullYear() + 1, today.getMonth(), today.getDate())
    )[0];
  const schedule =
    task.recurrence &&
    task.dueDate &&
    [
      t('taskView.since', { day: dayMonthLabel(task.dueDate, lang) }),
      task.recurrenceEndDate
        ? t('taskView.until', { day: dayMonthLabel(task.recurrenceEndDate, lang) })
        : t('taskView.noEnd'),
      nextDay && t('taskView.nextAfterToday', { day: dueDayLabel(localISODate(nextDay), lang) }),
    ]
      .filter(Boolean)
      .join(' · ');

  const chips: { key: string; icon?: ReactNode; label: string }[] = [
    ...(task.priority
      ? [
          {
            key: 'priority',
            icon: <PriorityFlag priority={task.priority} />,
            label: t(`taskForm.priorityOption.${task.priority}`),
          },
        ]
      : []),
    ...(task.estimatedMinutes != null
      ? [{ key: 'time', icon: CLOCK, label: formatMinutes(task.estimatedMinutes) }]
      : []),
    ...(task.energy
      ? [
          {
            key: 'energy',
            icon: BOLT,
            label: t('taskView.energyChip', { level: t(`taskForm.energyOption.${task.energy}`) }),
          },
        ]
      : []),
    ...(task.dueDate && hasReminder(task)
      ? [{ key: 'reminder', icon: <ReminderIcon />, label: reminderLabel(t, task, lang) }]
      : []),
    ...(task.feeling
      ? [{ key: 'feeling', label: `${t('taskView.feeling')} · ${t(`reflect.feeling.${task.feeling}`)}` }]
      : []),
    ...(task.actualMinutes != null
      ? [{ key: 'took', label: `${t('taskView.took')} · ${formatMinutes(task.actualMinutes)}` }]
      : []),
  ];

  return (
    <div className={styles.view}>
      <SheetHead
        title={
          <>
            <span className={styles.eyebrow}>{eyebrow}</span>
            <SheetTitle>{task.title}</SheetTitle>
          </>
        }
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

        <section className={styles.main}>
          <div className={styles.mainGrid}>
            {task.recurrence ? (
              <MainField label={t('taskForm.recurrence')}>
                {REPEAT}
                {recurrenceLabel(t, task)}
              </MainField>
            ) : (
              when && (
                <MainField label={t('taskForm.when')}>
                  {CALENDAR}
                  {when}
                </MainField>
              )
            )}
            <MainField label={t('taskForm.area')}>
              {area ? (
                <>
                  <span className={styles.dot} style={{ background: lifeAreaColorVar(area.order) }} />
                  {area.name}
                </>
              ) : (
                <span className={styles.muted}>{t('taskForm.areaNone')}</span>
              )}
            </MainField>
          </div>
          {schedule && <span className={styles.schedule}>{schedule}</span>}
        </section>

        {chips.length > 0 && (
          <div className={styles.chips}>
            {chips.map((chip) => (
              <span key={chip.key} className={styles.chip}>
                {chip.icon}
                {chip.label}
              </span>
            ))}
          </div>
        )}

        {history && history.days.length > 0 && (
          <section className={styles.recent}>
            <div className={styles.sectionHead}>
              <span className={styles.mainLabel}>{t('taskView.recent')}</span>
              {history.rate != null && (
                <span className={styles.muted}>
                  {t('taskView.recentStats', { count: history.streak, rate: history.rate })}
                </span>
              )}
            </div>
            <ol className={styles.strip}>
              {history.days.map(({ day, state }) => (
                <li key={day.getTime()} className={styles.stripDay}>
                  <span className={styles.mark} data-state={state} aria-hidden />
                  <span className={styles.stripLabel}>
                    {state === 'today' ? t('taskForm.dateToday') : dayMonthLabel(localISODate(day), lang)}
                    <span className={styles.srOnly}> · {t(`taskView.state.${state}`)}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}

        {hasNotes && (
          <section className={styles.notes}>
            <NotesHeading aside={progress && t('taskView.checklistDone', progress)} />
            <RichText className={styles.notesText} html={description} onChange={toggleItem} />
            {progress && <span className={styles.hint}>{t('taskView.tickHint')}</span>}
          </section>
        )}
      </SheetBody>

      {(canMoveToBacklog || canAddToToday || canSkip || canTick) && (
        <SheetFooter
          stretchOnMobile
          start={
            canMoveToBacklog ? (
              <Button type="button" variant="secondary" className={styles.footBtn} onClick={() => moveTo('backlog')}>
                {t('taskForm.moveToBacklog')}
              </Button>
            ) : canAddToToday ? (
              <Button type="button" variant="secondary" className={styles.footBtn} onClick={() => moveTo('today')}>
                {t('taskForm.addToToday')}
              </Button>
            ) : (
              canSkip && (
                <Button type="button" variant="secondary" className={styles.footBtn} onClick={skip}>
                  {t('task.swipe.skipToday')}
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
      {task.recurrence && <p className={styles.editHint}>{t('taskView.editHint')}</p>}
    </div>
  );
}
