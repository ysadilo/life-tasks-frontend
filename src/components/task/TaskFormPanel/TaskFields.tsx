import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ToggleChip, ToggleChips, type ToggleOption } from '../../ui/ToggleChips';
import { addDays, dayMonthLabel, localISODate, useLocalToday, weekendDay } from '../../../lib/dateUtils';
import { DURATION_PRESETS, DURATION_STEP, formatMinutes, parseDuration } from '../../../lib/taskMeta';
import styles from './TaskFormPanel.module.css';

interface DateChipsProps {
  label: string;
  /** `YYYY-MM-DD`, or '' for no date. */
  value: string;
  onChange: (value: string) => void;
}

/** Today / Tomorrow / Weekend quick picks, then "Pick…" for any other day (shows that day once picked). */
export function DateChips({ label, value, onChange }: DateChipsProps) {
  const { t, i18n } = useTranslation();
  const today = useLocalToday();
  const now = new Date(today + 'T00:00:00');
  const quick: ToggleOption<string>[] = [
    { value: today, label: t('taskForm.dateToday') },
    { value: localISODate(addDays(now, 1)), label: t('taskForm.dateTomorrow') },
    { value: localISODate(weekendDay(now)), label: t('taskForm.dateWeekend') },
  ].filter((option, i, all) => all.findIndex((o) => o.value === option.value) === i);
  const picked = !!value && !quick.some((option) => option.value === value);

  const picker = useRef<HTMLInputElement>(null);
  const openPicker = () => {
    try {
      picker.current?.showPicker();
    } catch {
      picker.current?.focus();
    }
  };

  return (
    <ToggleChips label={label} value={picked ? '' : value} options={quick} onChange={onChange}>
      <span className={styles.pick}>
        <ToggleChip selected={picked} onClick={openPicker}>
          {picked ? dayMonthLabel(value + 'T00:00:00', i18n.language) : t('taskForm.datePick')}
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
          onClick={openPicker}
          onChange={(e) => onChange(e.target.value)}
        />
      </span>
    </ToggleChips>
  );
}

interface DurationFieldProps {
  label: string;
  value: number | null;
  onChange: (value: number | null) => void;
}

/** Preset durations, or Custom with a ± stepper that also takes typed input ("75m", "1h 15m"). */
export function DurationField({ label, value, onChange }: DurationFieldProps) {
  const { t } = useTranslation();
  const [custom, setCustom] = useState(value != null && !DURATION_PRESETS.includes(value));
  // What is typed into the custom field, until it is committed on blur / Enter.
  const [typed, setTyped] = useState<string | null>(null);

  const presets = DURATION_PRESETS.map((m) => ({ value: String(m), label: formatMinutes(m) }));
  const pickPreset = (v: string) => {
    setCustom(false);
    onChange(v ? Number(v) : null);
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
