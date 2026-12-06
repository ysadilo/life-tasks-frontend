import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ToggleChip, ToggleChips, type ToggleOption } from '../../ui/ToggleChips';
import { addDays, dayMonthLabel, localISODate, useLocalToday } from '../../../lib/dateUtils';
import { DURATION_PRESETS, DURATION_STEP, formatMinutes, parseDuration } from '../../../lib/taskMeta';
import styles from './TaskFormPanel.module.css';

/** `When` of a task with no date: it waits in the backlog. */
export const SOMEDAY = 'someday';

export function CalendarIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden className={styles.icon}>
      <rect x="2.5" y="3.5" width="11" height="10" rx="2" stroke="currentColor" strokeWidth="1.4" />
      <path d="M2.5 6.5h11M5.5 2v3M10.5 2v3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 16 16" fill="none" aria-hidden className={styles.icon}>
      <path d="M8 3.5v9M3.5 8h9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** A chip that opens the native date picker and shows the picked day. */
export function PickDateChip({
  value,
  selected,
  label,
  icon,
  min,
  onChange,
}: {
  /** `YYYY-MM-DD`, or '' before one is picked. */
  value: string;
  selected: boolean;
  label: string;
  icon?: ReactNode;
  min?: string;
  onChange: (value: string) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const openPicker = () => {
    try {
      picker.current?.showPicker();
    } catch {
      picker.current?.focus();
    }
  };

  return (
    <span className={styles.pick}>
      <ToggleChip selected={selected} icon={icon} onClick={openPicker}>
        {label}
      </ToggleChip>
      {/* Invisible input laid over the chip: iOS Safari only opens the calendar when the tap lands on the input itself.
          The chip stays for keyboard users. */}
      <input
        ref={picker}
        type="date"
        className={styles.pickInput}
        tabIndex={-1}
        aria-hidden
        value={value}
        min={min}
        onClick={openPicker}
        onChange={(e) => e.target.value && onChange(e.target.value)}
      />
    </span>
  );
}

interface WhenChipsProps {
  label: string;
  /** `YYYY-MM-DD`, or `SOMEDAY`. */
  value: string;
  onChange: (value: string) => void;
}

/** Today / Tomorrow / Pick a date… / Someday — a task's one required choice. */
export function WhenChips({ label, value, onChange }: WhenChipsProps) {
  const { t, i18n } = useTranslation();
  const today = useLocalToday();
  const quick: ToggleOption<string>[] = [
    { value: today, label: t('taskForm.dateToday'), icon: <CalendarIcon /> },
    { value: localISODate(addDays(new Date(today + 'T00:00:00'), 1)), label: t('taskForm.dateTomorrow') },
  ];
  const picked = value !== SOMEDAY && !quick.some((option) => option.value === value);

  return (
    <div className={styles.inline}>
      <ToggleChips label={label} value={picked ? '' : value} options={quick} onChange={(v) => v && onChange(v)}>
        <PickDateChip
          value={picked ? value : ''}
          selected={picked}
          label={picked ? dayMonthLabel(value + 'T00:00:00', i18n.language) : t('taskForm.datePick')}
          onChange={onChange}
        />
        <ToggleChip selected={value === SOMEDAY} onClick={() => onChange(SOMEDAY)}>
          {t('taskForm.someday')}
        </ToggleChip>
      </ToggleChips>
      <span className={styles.aside}>{t('taskForm.somedayHint')}</span>
    </div>
  );
}

const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

/** M T W T F S S, Monday first. `days` are `Date#getDay` values (0 = Sunday). */
export function WeekdayPicker({
  label,
  days,
  onToggle,
}: {
  label: string;
  days: number[];
  onToggle: (day: number) => void;
}) {
  const { i18n } = useTranslation();
  // 2023-01-01 was a Sunday, so day `d` of that week is weekday `d`.
  const name = (d: number, weekday: 'narrow' | 'long') =>
    new Date(2023, 0, 1 + d).toLocaleDateString(i18n.language, { weekday });

  return (
    <div role="group" aria-label={label} className={styles.weekdays}>
      {WEEK_ORDER.map((d) => (
        <button
          key={d}
          type="button"
          className={styles.weekday}
          aria-pressed={days.includes(d)}
          aria-label={name(d, 'long')}
          onClick={() => onToggle(d)}
        >
          {name(d, 'narrow')}
        </button>
      ))}
    </div>
  );
}

/** − N + */
export function NumberStepper({
  value,
  min,
  max,
  lessLabel,
  moreLabel,
  onChange,
}: {
  value: number;
  min: number;
  max: number;
  lessLabel: string;
  moreLabel: string;
  onChange: (value: number) => void;
}) {
  return (
    <span className={styles.numberStepper}>
      <button type="button" aria-label={lessLabel} disabled={value <= min} onClick={() => onChange(value - 1)}>
        −
      </button>
      <span aria-live="polite">{value}</span>
      <button type="button" aria-label={moreLabel} disabled={value >= max} onClick={() => onChange(value + 1)}>
        +
      </button>
    </span>
  );
}

/** One optional detail: a dashed "+ Priority" until it is set, then a solid chip with its value and a ×. */
export function DetailChip({
  label,
  value,
  icon,
  open,
  removeLabel,
  onOpen,
  onClear,
}: {
  label: string;
  /** What is set, or null. */
  value: string | null;
  icon?: ReactNode;
  open: boolean;
  removeLabel: string;
  onOpen: () => void;
  onClear: () => void;
}) {
  if (value == null) {
    return (
      <button type="button" className={styles.detailEmpty} aria-expanded={open} onClick={onOpen}>
        <PlusIcon />
        {label}
      </button>
    );
  }
  return (
    <span className={styles.detailSet}>
      <button
        type="button"
        className={styles.detailValue}
        aria-expanded={open}
        aria-label={`${label}: ${value}`}
        onClick={onOpen}
      >
        {icon}
        {value}
      </button>
      <button type="button" className={styles.detailRemove} aria-label={removeLabel} onClick={onClear}>
        ×
      </button>
    </span>
  );
}

interface DurationFieldProps {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
  /** After a preset is picked (not while a custom duration is being set). */
  onPreset?: () => void;
}

/** Preset durations, or Custom with a ± stepper that also takes typed input ("75m", "1h 15m"). */
export function DurationField({ label, value, onChange, onPreset }: DurationFieldProps) {
  const { t } = useTranslation();
  const [custom, setCustom] = useState(value != null && !DURATION_PRESETS.includes(value));
  // What is typed into the custom field, until it is committed on blur / Enter.
  const [typed, setTyped] = useState<string | null>(null);

  const presets = DURATION_PRESETS.map((m) => ({ value: String(m), label: formatMinutes(m) }));
  const pickPreset = (v: string) => {
    setCustom(false);
    onChange(v ? Number(v) : null);
    onPreset?.();
  };
  const toggleCustom = () => {
    if (custom) {
      setCustom(false);
      onChange(null);
    } else {
      setCustom(true);
      onChange(value ?? DURATION_STEP * 3);
    }
  };
  const commit = () => {
    if (typed != null) onChange(parseDuration(typed) ?? value);
    setTyped(null);
  };
  const step = (delta: number) => onChange(Math.max(DURATION_STEP, (value ?? 0) + delta));

  return (
    <div className={styles.stack}>
      <ToggleChips label={label} value={custom ? '' : String(value ?? '')} options={presets} onChange={pickPreset}>
        <ToggleChip selected={custom} onClick={toggleCustom}>
          {t('taskForm.durationCustom')}
        </ToggleChip>
      </ToggleChips>
      {custom && (
        <div className={styles.stepper}>
          <button
            type="button"
            className={styles.stepBtn}
            aria-label={t('taskForm.durationLess', { step: DURATION_STEP })}
            disabled={(value ?? 0) <= DURATION_STEP}
            onClick={() => step(-DURATION_STEP)}
          >
            −
          </button>
          <input
            className={styles.stepValue}
            aria-label={t('taskForm.durationValue')}
            value={typed ?? (value != null ? formatMinutes(value) : '')}
            onChange={(e) => setTyped(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              // Commit the typed value instead of submitting the form.
              e.preventDefault();
              commit();
            }}
          />
          <button
            type="button"
            className={styles.stepBtn}
            aria-label={t('taskForm.durationMore', { step: DURATION_STEP })}
            onClick={() => step(DURATION_STEP)}
          >
            +
          </button>
          <span className={styles.hint}>{t('taskForm.durationHint', { step: DURATION_STEP })}</span>
        </div>
      )}
    </div>
  );
}
