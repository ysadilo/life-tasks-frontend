import type { SelectHTMLAttributes } from 'react';
import styles from './SelectChip.module.css';

interface SelectChipProps extends SelectHTMLAttributes<HTMLSelectElement> {
  /** Swatch colour (e.g. a life-area CSS var) shown before the selected label. */
  dot?: string;
}

/** Native <select> dressed as a v7 chip: outlined, 34px, chevron on the right. */
export function SelectChip({ dot, className, ...rest }: SelectChipProps) {
  return (
    <span className={styles.wrap}>
      {dot && <span className={styles.dot} style={{ background: dot }} aria-hidden />}
      <select className={[styles.select, dot ? styles.withDot : '', className].filter(Boolean).join(' ')} {...rest} />
    </span>
  );
}
