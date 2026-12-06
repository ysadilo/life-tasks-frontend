import { useState, type FormEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';
import { PanelClose, SidePanel } from '../../ui/SidePanel';
import { Button } from '../../ui/Button';
import { Input } from '../../ui/Input';
import { RichTextEditor } from '../../ui/RichText';
import { SegmentedTabs } from '../../ui/SegmentedTabs';
import { SelectChip } from '../../ui/SelectChip';
import { ToggleChips } from '../../ui/ToggleChips';
import { toast } from '../../ui/Toast';
import { isBlankHtml } from '../../../lib/richText';
import { useCreateTask, useUpdateTask, type TaskInput } from '../../../hooks/useTasks';
import { useDeleteTaskWithUndo } from '../../../hooks/useDeleteTaskWithUndo';
import { usePhotoBatch } from '../../../hooks/usePhotoBatch';
import { taskForm, useTaskFormState } from '../taskFormStore';
import { leaveThen } from '../taskLeavingStore';
import { useLifeAreas } from '../../../hooks/useLifeAreas';
import { useBoardMembers } from '../../../hooks/useBoards';
import { memberLabel } from '../../board';
import { DEFAULT_NOTIFY_TIME, NOTIFY_DAYS_BEFORE, draftToInput, type TaskDraft } from '../../../lib/taskDraft';
import { PRIORITIES } from '../../../lib/priority';
import { lifeAreaColorVar } from '../../../lib/lifeAreas';
import { dayMonthLabel, dueDayLabel, localISODate, useLocalToday } from '../../../lib/dateUtils';
import {
  MAX_CUSTOM_INTERVAL,
  RECURRENCE_UNITS,
  occurrencesBetween,
  recurrenceLabel,
  routineChoice,
  routineHint,
  routineRule,
  type RoutineRepeat,
} from '../../../lib/recurrence';
import { ENERGIES, formatMinutes } from '../../../lib/taskMeta';
import type { Energy, LifeAreaId, Priority, RecurrenceUnit, Task, TaskStatus } from '../../../models';
import { PriorityFlag } from '../MetaChip';
import { ReminderIcon } from '../ReminderIcon';
import { PhotoImportButton } from '../PhotoImportButton';
import { PhotoTaskList } from '../PhotoTaskList';
import { TaskDetails } from '../TaskDetails';
import { SheetDelete, SheetError } from '../TaskSheet';
import {
  CalendarIcon,
  DetailChip,
  DurationField,
  NumberStepper,
  PickDateChip,
  SOMEDAY,
  WeekdayPicker,
  WhenChips,
} from './TaskFields';
import styles from './TaskFormPanel.module.css';

/**
 * Mount once (see AppShell, beside <main>); opened from anywhere via `taskForm.openNew()` / `openView()` / `openEdit()`.
 * View, add and edit all live in the side panel (a bottom sheet on phones). Ticking a checklist in view mode
 * saves at once; Edit swaps in the composer and Cancel goes back to the view.
 */
const UNASSIGNED = 'unassigned';

export function TaskFormPanel() {
  const { open, task, mode, presetDate, draft, batch } = useTaskFormState();
  const { t } = useTranslation();
  const onClose = taskForm.close;
  const title = batch
    ? t('photoBatch.title', { count: batch.drafts.length })
    : t(task ? 'taskView.title' : 'taskForm.newTitle');

  return (
    <SidePanel open={open} onClose={onClose} closeLabel={t('taskForm.close')} hideHeader={!batch} title={title}>
      {batch ? (
        <PhotoBatch key={batch.photoUrl ?? 'batch'} drafts={batch.drafts} photoUrl={batch.photoUrl} onClose={onClose} />
      ) : task && mode === 'view' ? (
        <TaskDetails key={task.id} task={task} onEdit={taskForm.openEdit} onClose={onClose} />
      ) : (
        <TaskForm
          key={`${task?.id ?? ''}|${presetDate ?? ''}|${draft?.title ?? ''}`}
          task={task}
          presetDate={presetDate}
          draft={draft}
          onClose={onClose}
          // Editing a saved task: Cancel drops the changes and goes back to its view.
          onCancel={task ? () => taskForm.openView(task) : onClose}
        />
      )}
    </SidePanel>
  );
}

/** Several tasks from one photo: the review list, or — after tapping a row — that task in the regular form. */
function PhotoBatch({
  drafts,
  photoUrl,
  onClose,
}: {
  drafts: TaskDraft[];
  photoUrl: string | null;
  onClose: () => void;
}) {
  const flow = usePhotoBatch(drafts, onClose);
  const { editing, setEditing } = flow;

  if (editing != null) {
    return (
      <TaskForm
        key={editing}
        task={null}
        presetDate={null}
        draft={flow.drafts[editing]}
        onClose={() => setEditing(null)}
        onDone={(edited) => {
          flow.update(editing, edited);
          setEditing(null);
        }}
      />
    );
  }

  return (
    <PhotoTaskList
      drafts={flow.drafts}
      included={flow.included}
      photoUrl={photoUrl}
      count={flow.count}
      canBacklog={flow.canBacklog}
      canToday={flow.canToday}
      pending={flow.pending}
      failed={flow.failed}
      onToggle={flow.toggle}
      onOpen={setEditing}
      onCancel={onClose}
      onAdd={(status) => void flow.add(status)}
    />
  );
}

/** Label on the left, its control on the right (stacked on phones). */
function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.row}>
      <span className={styles.label}>{label}</span>
      <div className={styles.value}>{children}</div>
    </div>
  );
}

type Kind = 'task' | 'routine';
/** The one detail open below the chips; opening another closes it. */
type Detail = 'priority' | 'time' | 'energy' | 'reminder' | 'notes';
const REPEATS: RoutineRepeat[] = ['daily', 'weekly', 'monthly', 'custom'];

function TaskForm({
  task,
  presetDate,
  draft,
  onClose,
  onCancel = onClose,
  onDone,
}: {
  task: Task | null;
  presetDate: string | null;
  draft: TaskDraft | null;
  /** After saving, and the header ×. */
  onClose: () => void;
  /** The footer's Cancel (defaults to `onClose`). */
  onCancel?: () => void;
  /** Set when editing one row of a photo batch: the form hands the result back instead of creating a task. */
  onDone?: (draft: TaskDraft) => void;
}) {
  const { t, i18n } = useTranslation();
  const { data: lifeAreas } = useLifeAreas();
  const board = useBoardMembers();
  const { pathname } = useLocation();
  const today = useLocalToday();
  const isEdit = task != null;

  const savedDay = task?.dueDate?.slice(0, 10) ?? draft?.dueDate ?? presetDate ?? null;
  const savedRecurrence = task?.recurrence ?? draft?.recurrence ?? null;
  const [kind, setKind] = useState<Kind>(savedRecurrence ? 'routine' : 'task');
  const [title, setTitle] = useState(task?.title ?? draft?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? draft?.description ?? '');
  // A task's day; a Today task without one shows as Today. Adding from Backlog starts on Someday.
  const [when, setWhen] = useState(
    savedDay ??
      (task
        ? task.status === 'today'
          ? localISODate()
          : SOMEDAY
        : pathname.startsWith('/backlog')
          ? SOMEDAY
          : localISODate())
  );
  // A routine's start; its weekday seeds the weekday picker.
  const [start, setStart] = useState(savedDay ?? localISODate());
  const initialChoice = routineChoice(
    {
      recurrence: savedRecurrence,
      recurrenceInterval: task?.recurrenceInterval ?? draft?.recurrenceInterval ?? null,
      recurrenceUnit: task?.recurrenceUnit ?? draft?.recurrenceUnit ?? null,
      recurrenceDays: task?.recurrenceDays ?? draft?.recurrenceDays,
    },
    start
  );
  const [repeat, setRepeat] = useState<RoutineRepeat>(initialChoice.repeat);
  const [days, setDays] = useState(initialChoice.days);
  const [interval, setInterval] = useState(initialChoice.interval);
  const [unit, setUnit] = useState<RecurrenceUnit>(initialChoice.unit);
  const [endOn, setEndOn] = useState(
    task?.recurrenceEndDate ? task.recurrenceEndDate.slice(0, 10) : (draft?.recurrenceEndDate ?? '')
  );
  const [hasEnd, setHasEnd] = useState(!!endOn);

  const [area, setArea] = useState<LifeAreaId | ''>(task?.areaId ?? draft?.areaId ?? '');
  // New tasks on a shared board start on the creator's plate; clicking the chip again hands it to anyone.
  const [assignee, setAssignee] = useState(
    task
      ? (task.assigneeId ?? '')
      : draft?.assigneeId !== undefined
        ? (draft.assigneeId ?? '')
        : (board.me?.userId ?? '')
  );
  const [priority, setPriority] = useState<Priority | ''>(task?.priority ?? draft?.priority ?? '');
  const [energy, setEnergy] = useState<Energy | ''>(task?.energy ?? draft?.energy ?? '');
  const [minutes, setMinutes] = useState<number | null>(task?.estimatedMinutes ?? draft?.minutes ?? null);
  const [notifyDays, setNotifyDays] = useState(String(task?.notifyDaysBefore ?? draft?.notifyDaysBefore ?? ''));
  const [notifyTime, setNotifyTime] = useState(task?.notifyTime ?? draft?.notifyTime ?? DEFAULT_NOTIFY_TIME);
  // A task that already has notes opens with them showing.
  const [openDetail, setOpenDetail] = useState<Detail | null>(
    isBlankHtml(task?.description ?? draft?.description ?? '') ? null : 'notes'
  );
  // "every Sunday" in the name offers a routine until the user keeps it as a task.
  const [keptPhrase, setKeptPhrase] = useState<string | null>(null);

  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTaskWithUndo();

  const pending = createTask.isPending || updateTask.isPending;
  const failed = createTask.isError || updateTask.isError;
  const trimmedTitle = title.trim();
  const routine = kind === 'routine';
  const rule = routine ? routineRule({ repeat, days, start, interval, unit }) : null;
  const blocked = pending || !trimmedTitle || (routine && !rule);
  const hint = !routine ? routineHint(title) : null;
  const showHint = hint && hint.phrase.toLowerCase() !== keptPhrase;
  const hasNotes = !isBlankHtml(description);

  // A Today task keeps no date of its own unless it had one or needs one to count a reminder back from.
  const taskDay = when === SOMEDAY ? null : when === today && !task?.dueDate && notifyDays === '' ? null : when;
  const dueDate = rule ? rule.dueDate : taskDay;

  const currentDraft = (): TaskDraft => ({
    title: trimmedTitle,
    description: hasNotes ? description : null,
    dueDate,
    areaId: area || null,
    assigneeId: assignee || null,
    priority: priority || null,
    energy: energy || null,
    minutes,
    recurrence: rule?.recurrence ?? null,
    recurrenceInterval: rule?.recurrenceInterval ?? null,
    recurrenceUnit: rule?.recurrenceUnit ?? null,
    recurrenceDays: rule?.recurrenceDays ?? [],
    recurrenceEndDate: rule && hasEnd && endOn ? endOn : null,
    // A reminder needs a day to count back from.
    notifyDaysBefore: dueDate && notifyDays !== '' ? Number(notifyDays) : null,
    notifyTime,
  });

  /** Routines are scheduled (backlog); a task goes where its day puts it. Done / triage tasks stay put. */
  const status = (): TaskStatus => {
    if (routine) return 'backlog';
    if (task && task.status !== 'today' && task.status !== 'backlog') return task.status;
    return when === SOMEDAY || when > today ? 'backlog' : 'today';
  };

  const save = () => {
    if (blocked) return;
    const next = status();
    const input: TaskInput = draftToInput(currentDraft(), next, board.shared);
    const done = () => {
      if (routine) toast.show(t('taskForm.scheduledToast'));
      onClose();
    };
    if (task && task.status === 'today' && next === 'backlog') {
      // Close first so the row's exit animation is visible, then move it.
      done();
      void leaveThen(task.id, () => updateTask.mutateAsync({ id: task.id, ...input }));
    } else if (task) {
      updateTask.mutate({ id: task.id, ...input }, { onSuccess: done });
    } else {
      createTask.mutate(input, { onSuccess: done });
    }
  };

  const remove = () => {
    if (!task) return;
    onClose();
    void deleteTask(task);
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (onDone) {
      if (!blocked) onDone(currentDraft());
      return;
    }
    save();
  };

  const makeRoutine = () => {
    if (!hint) return;
    setTitle(title.replace(hint.phrase, ' ').replace(/\s+/g, ' ').trim());
    setKind('routine');
    setRepeat(hint.repeat);
    if (hint.days.length) setDays(hint.days);
  };

  // At least one weekday stays picked.
  const toggleDay = (day: number) =>
    setDays(days.includes(day) ? (days.length > 1 ? days.filter((d) => d !== day) : days) : [...days, day]);

  const toggleDetail = (detail: Detail) => setOpenDetail(openDetail === detail ? null : detail);
  const openReminder = () => {
    if (notifyDays === '') setNotifyDays('0');
    toggleDetail('reminder');
  };

  const routineSummary = () => {
    if (!rule) return null;
    const series = { ...rule, recurrenceEndDate: hasEnd && endOn ? endOn : null, dueDate: rule.dueDate };
    const from = new Date(Math.max(Date.now(), new Date(rule.dueDate + 'T00:00:00').getTime()));
    const next = occurrencesBetween(series, from, new Date(from.getTime() + 400 * 86_400_000))
      .slice(0, 3)
      .map((d) => dayMonthLabel(localISODate(d) + 'T00:00:00', i18n.language));
    return t('taskForm.routineSummary', {
      cadence: recurrenceLabel(t, rule),
      start: dueDayLabel(rule.dueDate, i18n.language),
      next: new Intl.ListFormat(i18n.language).format(next),
      count: next.length,
    });
  };

  const detailPanel = () => {
    switch (openDetail) {
      case 'priority':
        return (
          <ToggleChips
            label={t('taskForm.priority')}
            value={priority}
            onChange={(p) => {
              setPriority(p);
              setOpenDetail(null);
            }}
            options={PRIORITIES.map((p) => ({
              value: p,
              label: t(`taskForm.priorityOption.${p}`),
              icon: <PriorityFlag priority={p} />,
            }))}
          />
        );
      case 'time':
        return (
          <DurationField
            label={t('taskForm.duration')}
            value={minutes}
            onChange={setMinutes}
            onPreset={() => setOpenDetail(null)}
          />
        );
      case 'energy':
        return (
          <div role="radiogroup" aria-label={t('taskForm.energy')} className={styles.energyList}>
            {ENERGIES.map((e) => (
              <button
                key={e}
                type="button"
                role="radio"
                aria-checked={energy === e}
                className={styles.energyOption}
                onClick={() => {
                  setEnergy(e);
                  setOpenDetail(null);
                }}
              >
                <span>{t(`taskForm.energyOption.${e}`)}</span>
                <span className={styles.aside}>{t(`taskForm.energyHint.${e}`)}</span>
              </button>
            ))}
          </div>
        );
      case 'reminder':
        return (
          <div className={styles.inline}>
            <SelectChip
              aria-label={t('taskForm.notify')}
              value={notifyDays}
              onChange={(e) => setNotifyDays(e.target.value)}
            >
              {NOTIFY_DAYS_BEFORE.map((d) => (
                <option key={d} value={d}>
                  {t('taskForm.notifyDaysBefore', { count: d })}
                </option>
              ))}
            </SelectChip>
            <Input
              type="time"
              className={styles.time}
              aria-label={t('taskForm.notifyTime')}
              value={notifyTime}
              onChange={(e) => setNotifyTime(e.target.value)}
            />
          </div>
        );
      // The notes editor sits below the panel box, full width.
      case 'notes':
      case null:
        return null;
    }
  };

  const primaryLabel = onDone
    ? t('photoBatch.done')
    : isEdit
      ? t('taskForm.save')
      : t(routine ? 'taskForm.addRoutine' : 'taskForm.addTask');
  // A Someday task has no day to remind on.
  const canRemind = routine || when !== SOMEDAY;
  const panel = detailPanel();

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <div className={styles.scroll}>
        <div className={styles.head}>
          <SegmentedTabs
            options={[
              { value: 'task', label: t('taskForm.kind.task') },
              { value: 'routine', label: t('taskForm.kind.routine') },
            ]}
            value={kind}
            onChange={(v) => setKind(v as Kind)}
          />
          <div className={styles.headActions}>
            {!isEdit && !onDone && <PhotoImportButton presetDate={presetDate} />}
            {!onDone && <PanelClose label={t('taskForm.close')} onClick={onClose} />}
          </div>
        </div>

        <input
          // Only a new task jumps into typing; editing one (a saved task or a photo-batch row) keeps the phone keyboard down until a field is tapped.
          autoFocus={!isEdit && !onDone}
          className={styles.titleInput}
          aria-label={t('taskForm.titlePlaceholder')}
          placeholder={t('taskForm.titlePlaceholder')}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />

        {showHint && (
          <div className={styles.routineHint}>
            <span className={styles.hintText}>
              <b>“{hint.phrase}”</b> {t('taskForm.routineHint')}
            </span>
            <button type="button" className={styles.hintAction} onClick={makeRoutine}>
              {t('taskForm.makeRoutine')}
            </button>
            <button
              type="button"
              className={styles.hintDismiss}
              onClick={() => setKeptPhrase(hint.phrase.toLowerCase())}
            >
              {t('taskForm.keepTask')}
            </button>
          </div>
        )}

        <div className={styles.fields}>
          {routine ? (
            <>
              <Row label={t('taskForm.recurrence')}>
                <SegmentedTabs
                  size="sm"
                  options={REPEATS.map((r) => ({ value: r, label: t(`taskForm.repeat.${r}`) }))}
                  value={repeat}
                  onChange={(v) => setRepeat(v as RoutineRepeat)}
                />
              </Row>
              {repeat === 'custom' && (
                <Row label={t('taskForm.customEvery')}>
                  <NumberStepper
                    value={interval}
                    min={1}
                    max={MAX_CUSTOM_INTERVAL}
                    lessLabel={t('taskForm.fewer')}
                    moreLabel={t('taskForm.more')}
                    onChange={setInterval}
                  />
                  <SelectChip
                    aria-label={t('taskForm.customEvery')}
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as RecurrenceUnit)}
                  >
                    {RECURRENCE_UNITS.map((u) => (
                      <option key={u} value={u}>
                        {t(`taskForm.customUnit.${u}`, { count: interval })}
                      </option>
                    ))}
                  </SelectChip>
                </Row>
              )}
              {(repeat === 'weekly' || (repeat === 'custom' && unit === 'week')) && (
                <Row label={t('taskForm.on')}>
                  <WeekdayPicker label={t('taskForm.on')} days={days} onToggle={toggleDay} />
                </Row>
              )}
              <Row label={t('taskForm.startsOn')}>
                <PickDateChip
                  value={start}
                  selected={false}
                  icon={<CalendarIcon />}
                  label={dueDayLabel(rule?.dueDate ?? start, i18n.language)}
                  onChange={setStart}
                />
              </Row>
              <Row label={t('taskForm.ends')}>
                <SegmentedTabs
                  size="sm"
                  options={[
                    { value: 'never', label: t('taskForm.endsNever') },
                    { value: 'on', label: t('taskForm.endsOn') },
                  ]}
                  value={hasEnd ? 'on' : 'never'}
                  onChange={(v) => setHasEnd(v === 'on')}
                />
                {hasEnd && (
                  <PickDateChip
                    value={endOn}
                    selected={!!endOn}
                    min={rule?.dueDate ?? start}
                    icon={<CalendarIcon />}
                    label={endOn ? dueDayLabel(endOn, i18n.language) : t('taskForm.datePick')}
                    onChange={setEndOn}
                  />
                )}
              </Row>
            </>
          ) : (
            <Row label={t('taskForm.when')}>
              <WhenChips label={t('taskForm.when')} value={when} onChange={setWhen} />
            </Row>
          )}

          <Row label={t('taskForm.area')}>
            <ToggleChips
              label={t('taskForm.area')}
              value={area}
              onChange={setArea}
              options={(lifeAreas ?? []).map(({ id, name, order }) => ({
                value: id,
                label: name,
                icon: <span className={styles.dot} style={{ background: lifeAreaColorVar(order) }} />,
              }))}
            />
          </Row>

          {board.shared && (
            <Row label={t('board.assignee')}>
              {/* Done tasks can't be reassigned (the BE rejects it too); a disabled fieldset disables its buttons. */}
              <fieldset disabled={task?.status === 'done'} className={styles.fieldset}>
                <ToggleChips
                  label={t('board.assignee')}
                  value={assignee || UNASSIGNED}
                  onChange={(v) => setAssignee(v === UNASSIGNED ? '' : v)}
                  options={[
                    ...board.members.map((m) => ({ value: m.userId, label: memberLabel(m, t) })),
                    { value: UNASSIGNED, label: t('board.unassigned') },
                  ]}
                />
              </fieldset>
            </Row>
          )}

          {routine && rule && <p className={styles.summary}>{routineSummary()}</p>}
        </div>

        <section className={styles.details} aria-label={t('taskForm.details')}>
          <div className={styles.detailsHead}>
            <span className={styles.label}>{t('taskForm.details')}</span>
            <span className={styles.aside}>{t('taskForm.detailsHint')}</span>
          </div>
          <div className={styles.inline}>
            <DetailChip
              label={t('taskForm.priority')}
              value={priority ? t(`taskForm.priorityOption.${priority}`) : null}
              icon={priority && <PriorityFlag priority={priority} />}
              open={openDetail === 'priority'}
              removeLabel={t('taskForm.remove', { what: t('taskForm.priority') })}
              onOpen={() => toggleDetail('priority')}
              onClear={() => setPriority('')}
            />
            <DetailChip
              label={t('taskForm.time')}
              value={minutes != null ? formatMinutes(minutes) : null}
              open={openDetail === 'time'}
              removeLabel={t('taskForm.remove', { what: t('taskForm.time') })}
              onOpen={() => toggleDetail('time')}
              onClear={() => setMinutes(null)}
            />
            <DetailChip
              label={t('taskForm.energy')}
              value={energy ? t(`taskForm.energyOption.${energy}`) : null}
              open={openDetail === 'energy'}
              removeLabel={t('taskForm.remove', { what: t('taskForm.energy') })}
              onOpen={() => toggleDetail('energy')}
              onClear={() => setEnergy('')}
            />
            {canRemind && (
              <DetailChip
                label={t('taskForm.reminder')}
                value={
                  notifyDays !== ''
                    ? `${t('taskForm.notifyDaysBefore', { count: Number(notifyDays) })} · ${notifyTime}`
                    : null
                }
                icon={<ReminderIcon />}
                open={openDetail === 'reminder'}
                removeLabel={t('taskForm.remove', { what: t('taskForm.reminder') })}
                onOpen={openReminder}
                onClear={() => {
                  setNotifyDays('');
                  if (openDetail === 'reminder') setOpenDetail(null);
                }}
              />
            )}
            <DetailChip
              label={t('taskForm.notes')}
              value={openDetail === 'notes' || hasNotes ? t('taskForm.notes') : null}
              open={openDetail === 'notes'}
              removeLabel={t('taskForm.remove', { what: t('taskForm.notes') })}
              onOpen={() => toggleDetail('notes')}
              onClear={() => {
                setDescription('');
                if (openDetail === 'notes') setOpenDetail(null);
              }}
            />
          </div>
          {panel && <div className={styles.detailPanel}>{panel}</div>}
          {openDetail === 'notes' && (
            <RichTextEditor
              value={description}
              onChange={setDescription}
              placeholder={t('taskForm.descriptionPlaceholder')}
              ariaLabel={t('taskForm.descriptionPlaceholder')}
            />
          )}
        </section>

        {failed && <SheetError>{t('taskForm.error')}</SheetError>}
      </div>

      <div className={styles.footer}>
        {isEdit ? (
          <SheetDelete disabled={pending} onClick={remove}>
            {t('taskForm.delete')}
          </SheetDelete>
        ) : (
          <span className={styles.keys}>{t('taskForm.keysHint')}</span>
        )}
        <div className={styles.footerActions}>
          <Button type="button" variant="secondary" onClick={onCancel}>
            {t('taskForm.cancel')}
          </Button>
          <Button type="submit" variant="primary" disabled={blocked}>
            {primaryLabel}
          </Button>
        </div>
      </div>
    </form>
  );
}
