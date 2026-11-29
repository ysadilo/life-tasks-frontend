import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './TaskSheet.module.css';

/** Building blocks shared by the task sheet's view mode (TaskDetails) and edit mode (TaskFormPanel), v7. */

/** Title (heading or input), "Added Monday · in Today", and the header buttons. */
export function SheetHead({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode;
  subtitle?: string | null;
  actions?: ReactNode;
}) {
  return (
    <div className={styles.head}>
      <div className={styles.headText}>
        {title}
        {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
      </div>
      {actions && <div className={styles.headActions}>{actions}</div>}
    </div>
  );
}

/** The scrolling middle of the sheet. */
export function SheetBody({ children }: { children: ReactNode }) {
  return <div className={styles.body}>{children}</div>;
}

/** The property list. */
export function SheetProps({ children }: { children: ReactNode }) {
  return <div className={styles.props}>{children}</div>;
}

interface SheetFieldProps {
  label: string;
  children: ReactNode;
  /** Edit mode: controls are taller, so align the label to the top row (e.g. Duration with its stepper). */
  top?: boolean;
  /** Edit mode: on phones the label sits above its control. */
  stackOnMobile?: boolean;
  /** View mode: a read-only value (15px text, 44px row). */
  readOnly?: boolean;
}

/** One property: label on the left, its value or control on the right. */
export function SheetField({ label, children, top, stackOnMobile, readOnly }: SheetFieldProps) {
  return (
    <div
      className={[
        styles.row,
        top ? styles.rowTop : '',
        stackOnMobile ? styles.stackOnMobile : '',
        readOnly ? styles.readOnly : '',
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <span className={styles.label}>{label}</span>
      <div className={styles.value}>{children}</div>
    </div>
  );
}

/** "NOTES", with an optional note on the right (e.g. "2 of 4 done"). */
export function NotesHeading({ aside }: { aside?: string | null }) {
  const { t } = useTranslation();
  return (
    <div className={styles.notesHead}>
      <span className={styles.notesLabel}>{t('taskForm.notes')}</span>
      {aside && <span className={styles.notesAside}>{aside}</span>}
    </div>
  );
}

/** Footer: `start` on the left, the rest pushed to the right; `stretchOnMobile` lets the buttons share the row on phones. */
export function SheetFooter({
  start,
  children,
  stretchOnMobile,
}: {
  start?: ReactNode;
  children?: ReactNode;
  stretchOnMobile?: boolean;
}) {
  return (
    <div className={[styles.footer, stretchOnMobile ? styles.stretch : ''].filter(Boolean).join(' ')}>
      {start}
      <div className={styles.footerRight}>{children}</div>
    </div>
  );
}

/** View mode's title. */
export function SheetTitle({ children }: { children: ReactNode }) {
  return <h3 className={styles.title}>{children}</h3>;
}

export function SheetError({ children }: { children: ReactNode }) {
  return <p className={styles.error}>{children}</p>;
}

/** Text-only danger button (Delete). */
export function SheetDelete(props: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={styles.delete} {...props} />;
}
