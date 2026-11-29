import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './ToggleChips.module.css';

interface ToggleChipProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  selected: boolean;
  /** Shown before the label, e.g. a priority flag. */
  icon?: ReactNode;
}

/** One v7 option chip: outlined, filled with the ink accent when selected. */
export function ToggleChip({ selected, icon, children, className, ...rest }: ToggleChipProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={[styles.chip, className].filter(Boolean).join(' ')}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}

export interface ToggleOption<T extends string> {
  value: T;
  label: string;
  icon?: ReactNode;
}

interface ToggleChipsProps<T extends string> {
  /** Accessible name of the group. */
  label: string;
  value: T | '';
  options: ToggleOption<T>[];
  /** Clicking the selected chip again clears the value (`''`). */
  onChange: (value: T | '') => void;
  /** Extra chips after the options (e.g. a date picker chip). */
  children?: ReactNode;
}

/** Single-select row of toggle chips. */
export function ToggleChips<T extends string>({ label, value, options, onChange, children }: ToggleChipsProps<T>) {
  return (
    <div role="group" aria-label={label} className={styles.group}>
      {options.map((option) => (
        <ToggleChip
          key={option.value}
          selected={option.value === value}
          icon={option.icon}
          onClick={() => onChange(option.value === value ? '' : option.value)}
        >
          {option.label}
        </ToggleChip>
      ))}
      {children}
    </div>
  );
}
