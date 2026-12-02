import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { PanelClose, SidePanel } from '../../ui/SidePanel';
import { Button } from '../../ui/Button';
import { Tooltip } from '../../ui/Tooltip';
import { Input } from '../../ui/Input';
import { DateField } from '../../ui/DateField';
import { RichTextEditor } from '../../ui/RichText';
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
import {
  DEFAULT_NOTIFY_TIME,
  NOTIFY_DAYS_BEFORE,
  draftToInput,
  mustBeBacklog,
  mustBeToday,
  type TaskDraft,
} from '../../../lib/taskDraft';
import { PRIORITIES } from '../../../lib/priority';
import { lifeAreaColorVar } from '../../../lib/lifeAreas';
import { RECURRENCES, RECURRENCE_UNITS, MAX_CUSTOM_INTERVAL, isValidCustomInterval } from '../../../lib/recurrence';
import { ENERGIES } from '../../../lib/taskMeta';
import type { Energy, LifeAreaId, Priority, Recurrence, RecurrenceUnit, Task, TaskStatus } from '../../../models';
import { PriorityFlag } from '../MetaChip';
import { PhotoImportButton } from '../PhotoImportButton';
import { PhotoTaskList } from '../PhotoTaskList';
import { TaskDetails } from '../TaskDetails';
import {
  NotesHeading,
  SheetBody,
  SheetDelete,
  SheetError,
  SheetField as Field,
  SheetFooter,
  SheetHead,
  SheetProps,
  useTaskSubtitle,
} from '../TaskSheet';
import { DateChips, DurationField } from './TaskFields';
import styles from './TaskFormPanel.module.css';

/**
 * Mount once (see AppShell, beside <main>); opened from anywhere via `taskForm.openNew()` / `openView()` / `openEdit()`.
 * A task opens in view mode (ticking its checklist saves at once); Edit switches to the form, Cancel back.
 */
const UNASSIGNED = 'unassigned';

export function TaskFormPanel() {
  const { open, task, mode, presetDate, draft, batch } = useTaskFormState();
  const { t } = useTranslation();
  const onClose = taskForm.close;

  return (
    <SidePanel
      open={open}
      onClose={onClose}
      closeLabel={t('taskForm.close')}
      hideHeader={!batch}
      title={
        batch ? t('photoBatch.title', { count: batch.drafts.length }) : t(task ? 'taskView.title' : 'taskForm.newTitle')
      }
    >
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
  const { t } = useTranslation();
  const { data: lifeAreas } = useLifeAreas();
  const board = useBoardMembers();
  const isEdit = task != null;

  const [title, setTitle] = useState(task?.title ?? draft?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? draft?.description ?? '');
  const [dueDate, setDueDate] = useState(
    task?.dueDate ? task.dueDate.slice(0, 10) : (presetDate ?? draft?.dueDate ?? '')
  );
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
  const [recurrence, setRecurrence] = useState<Recurrence | ''>(task?.recurrence ?? draft?.recurrence ?? '');
  const [interval, setInterval] = useState(String(task?.recurrenceInterval ?? draft?.recurrenceInterval ?? 1));
  const [unit, setUnit] = useState<RecurrenceUnit>(task?.recurrenceUnit ?? draft?.recurrenceUnit ?? 'week');
  const [recurrenceEnd, setRecurrenceEnd] = useState(
    task?.recurrenceEndDate ? task.recurrenceEndDate.slice(0, 10) : (draft?.recurrenceEndDate ?? '')
  );
  const [notifyDays, setNotifyDays] = useState(String(task?.notifyDaysBefore ?? draft?.notifyDaysBefore ?? ''));
  const [notifyTime, setNotifyTime] = useState(task?.notifyTime ?? draft?.notifyTime ?? DEFAULT_NOTIFY_TIME);

  const createTask = useCreateTask();
  const updateTask = useUpdateTask();
  const deleteTask = useDeleteTaskWithUndo();

  const pending = createTask.isPending || updateTask.isPending;
  const failed = createTask.isError || updateTask.isError;
  const trimmedTitle = title.trim();
  // A recurring task needs a start date to anchor the cadence (enforced by the BE too).
  const missingStart = !!recurrence && !dueDate;
  const custom = recurrence === 'custom';
  const badInterval = custom && !isValidCustomInterval(Number(interval));
  const blocked = pending || !trimmedTitle || missingStart || badInterval;

  const currentDraft = (): TaskDraft => ({
    title: trimmedTitle,
    description: isBlankHtml(description) ? null : description,
    dueDate: dueDate || null,
    areaId: area || null,
    assigneeId: assignee || null,
    priority: priority || null,
    energy: energy || null,
    minutes,
    recurrence: recurrence || null,
    recurrenceInterval: custom ? Number(interval) : null,
    recurrenceUnit: custom ? unit : null,
    recurrenceEndDate: recurrenceEnd || null,
    // A reminder needs a due date to count back from.
    notifyDaysBefore: dueDate && notifyDays !== '' ? Number(notifyDays) : null,
    notifyTime,
  });
  const dueToday = mustBeToday(currentDraft());
  // A new task dated after today is headed for the backlog: that becomes the primary action, and Today is muted.
  const dueLater = mustBeBacklog(currentDraft());
  // aria-disabled (not disabled) so a tap still reaches the button and shows the tooltip.
  const toBacklog = () => !dueToday && save('backlog');

  const buildInput = (status: TaskStatus): TaskInput => draftToInput(currentDraft(), status, board.shared);

  const save = (status: TaskStatus) => {
    if (blocked) return;
    if (isEdit && task.status === 'today' && status === 'backlog') {
      // Close first so the row's exit animation is visible, then move it.
      const input = { id: task.id, ...buildInput(status) };
      if (recurrence) toast.show(t('taskForm.scheduledToast'));
      onClose();
      void leaveThen(task.id, () => updateTask.mutateAsync(input));
      return;
    }
    const done = () => {
      if (recurrence) toast.show(t('taskForm.scheduledToast'));
      onClose();
    };
    if (isEdit) {
      updateTask.mutate({ id: task.id, ...buildInput(status) }, { onSuccess: done });
    } else {
      createTask.mutate(buildInput(status), { onSuccess: done });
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
    save(recurrence ? 'backlog' : isEdit ? task.status : dueLater ? 'backlog' : 'today');
  };

  const selectedArea = lifeAreas?.find((a) => a.id === area);
  const subtitle = useTaskSubtitle(task);

  const backlogButton = (variant: 'primary' | 'secondary') => (
    <Tooltip text={dueToday && t('taskForm.backlogDueHint')}>
      <Button
        type={variant === 'primary' ? 'submit' : 'button'}
        variant={variant}
        disabled={blocked}
        aria-disabled={dueToday}
        onClick={variant === 'primary' ? undefined : toBacklog}
      >
        {t('taskForm.addToBacklog')}
      </Button>
    </Tooltip>
  );

  return (
    <form className={styles.form} onSubmit={onSubmit}>
      <SheetHead
        title={
          <input
            // Only a new task jumps into typing; editing one (a saved task or a photo-batch row) keeps the phone keyboard down until a field is tapped.
            autoFocus={!isEdit && !onDone}
            className={styles.titleInput}
            aria-label={t('taskForm.titlePlaceholder')}
            placeholder={t('taskForm.titlePlaceholder')}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        }
        subtitle={subtitle}
        actions={
          isEdit ? (
            <PanelClose label={t('taskForm.close')} onClick={onClose} />
          ) : (
            !onDone && (
              <>
                <PhotoImportButton presetDate={presetDate} />
                <PanelClose label={t('taskForm.close')} onClick={onClose} />
              </>
            )
          )
        }
      />

      <SheetBody>
        <SheetProps>
          <Field stackOnMobile label={recurrence ? t('taskForm.startsOn') : t('taskForm.dueDate')}>
            <DateChips
              label={recurrence ? t('taskForm.startsOn') : t('taskForm.dueDate')}
              value={dueDate}
              onChange={setDueDate}
            />
          </Field>

          <Field stackOnMobile label={t('taskForm.recurrence')}>
            <SelectChip
              aria-label={t('taskForm.recurrence')}
              value={recurrence}
              onChange={(e) => setRecurrence(e.target.value as Recurrence | '')}
            >
              <option value="">{t('taskForm.recurrenceNever')}</option>
              {RECURRENCES.map((r) => (
                <option key={r} value={r}>
                  {t(`taskForm.recurrenceOption.${r}`)}
                </option>
              ))}
            </SelectChip>
          </Field>
          {custom && (
            <Field stackOnMobile label={t('taskForm.customEvery')}>
              <Input
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_CUSTOM_INTERVAL}
                className={styles.interval}
                aria-label={t('taskForm.customEvery')}
                value={interval}
                onChange={(e) => setInterval(e.target.value)}
              />
              <SelectChip
                aria-label={t('taskForm.customEvery')}
                value={unit}
                onChange={(e) => setUnit(e.target.value as RecurrenceUnit)}
              >
                {RECURRENCE_UNITS.map((u) => (
                  <option key={u} value={u}>
                    {t(`taskForm.customUnit.${u}`, { count: Number(interval) || 1 })}
                  </option>
                ))}
              </SelectChip>
            </Field>
          )}
          {recurrence && (
            <Field stackOnMobile label={t('taskForm.recurrenceEnd')}>
              <DateField
                className={styles.endDate}
                aria-label={t('taskForm.recurrenceEnd')}
                value={recurrenceEnd}
                min={dueDate || undefined}
                onChange={setRecurrenceEnd}
              />
            </Field>
          )}

          {dueDate && (
            <Field stackOnMobile label={t('taskForm.notify')}>
              {notifyDays !== '' && (
                <Input
                  type="time"
                  className={styles.time}
                  aria-label={t('taskForm.notifyTime')}
                  value={notifyTime}
                  onChange={(e) => setNotifyTime(e.target.value)}
                />
              )}
              <SelectChip
                aria-label={t('taskForm.notify')}
                value={notifyDays}
                onChange={(e) => setNotifyDays(e.target.value)}
              >
                <option value="">{t('taskForm.notifyOff')}</option>
                {NOTIFY_DAYS_BEFORE.map((d) => (
                  <option key={d} value={d}>
                    {t('taskForm.notifyDaysBefore', { count: d })}
                  </option>
                ))}
              </SelectChip>
            </Field>
          )}

          <Field stackOnMobile label={t('taskForm.area')}>
            <SelectChip
              aria-label={t('taskForm.area')}
              dot={selectedArea && lifeAreaColorVar(selectedArea.order)}
              value={area}
              onChange={(e) => setArea(e.target.value as LifeAreaId | '')}
            >
              <option value="">{t('taskForm.areaNone')}</option>
              {lifeAreas?.map(({ id, name }) => (
                <option key={id} value={id}>
                  {name}
                </option>
              ))}
            </SelectChip>
          </Field>

          {board.shared && (
            <Field stackOnMobile label={t('board.assignee')}>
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
            </Field>
          )}

          <Field stackOnMobile label={t('taskForm.priority')}>
            <ToggleChips
              label={t('taskForm.priority')}
              value={priority}
              onChange={setPriority}
              options={PRIORITIES.map((p) => ({
                value: p,
                label: t(`taskForm.priorityOption.${p}`),
                icon: <PriorityFlag priority={p} />,
              }))}
            />
          </Field>

          <Field stackOnMobile label={t('taskForm.duration')} top>
            <DurationField label={t('taskForm.duration')} value={minutes} onChange={setMinutes} />
          </Field>

          <Field stackOnMobile label={t('taskForm.energy')}>
            <ToggleChips
              label={t('taskForm.energy')}
              value={energy}
              onChange={setEnergy}
              options={ENERGIES.map((e) => ({ value: e, label: t(`taskForm.energyOption.${e}`) }))}
            />
          </Field>
        </SheetProps>
        {missingStart && <SheetError>{t('taskForm.startsOnRequired')}</SheetError>}
        {badInterval && <SheetError>{t('taskForm.customIntervalInvalid', { max: MAX_CUSTOM_INTERVAL })}</SheetError>}

        <section className={styles.notes}>
          <NotesHeading />
          <RichTextEditor
            value={description}
            onChange={setDescription}
            placeholder={t('taskForm.descriptionPlaceholder')}
            ariaLabel={t('taskForm.descriptionPlaceholder')}
          />
        </section>

        {failed && <SheetError>{t('taskForm.error')}</SheetError>}
      </SheetBody>

      <SheetFooter
        start={
          isEdit ? (
            <SheetDelete disabled={pending} onClick={remove}>
              {t('taskForm.delete')}
            </SheetDelete>
          ) : (
            <Button type="button" variant="ghost" onClick={onCancel}>
              {t('taskForm.cancel')}
            </Button>
          )
        }
      >
        {onDone ? (
          <Button type="submit" variant="primary" disabled={blocked}>
            {t('photoBatch.done')}
          </Button>
        ) : isEdit ? (
          <>
            <Button type="button" variant="ghost" onClick={onCancel}>
              {t('taskForm.cancel')}
            </Button>
            <Button type="submit" variant="primary" disabled={blocked}>
              {t('taskForm.save')}
            </Button>
          </>
        ) : recurrence ? (
          <Button type="submit" variant="primary" disabled={blocked}>
            {t('taskForm.schedule')}
          </Button>
        ) : dueLater ? (
          <>
            <Tooltip text={t('taskForm.todayLaterHint')}>
              <Button type="button" variant="secondary" disabled={blocked} aria-disabled>
                {t('taskForm.addToToday')}
              </Button>
            </Tooltip>
            {backlogButton('primary')}
          </>
        ) : (
          <>
            {backlogButton('secondary')}
            <Button type="submit" variant="primary" disabled={blocked}>
              {t('taskForm.addToToday')}
            </Button>
          </>
        )}
      </SheetFooter>
    </form>
  );
}
