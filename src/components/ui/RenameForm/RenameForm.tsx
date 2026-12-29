import { useState } from 'react';
import { Button } from '../Button';
import { Input } from '../Input';
import styles from './RenameForm.module.css';

interface RenameFormProps {
  /** The current name; the field opens with it. */
  initialValue: string;
  saveLabel: string;
  cancelLabel: string;
  /** Disables Save while the rename is in flight. */
  pending?: boolean;
  /** Called with the trimmed, non-empty name. */
  onSave: (name: string) => void;
  onCancel: () => void;
}

/** An inline rename row: a field that fills the row, Save, and Cancel (Escape cancels too). */
export function RenameForm({ initialValue, saveLabel, cancelLabel, pending, onSave, onCancel }: RenameFormProps) {
  const [value, setValue] = useState(initialValue);
  const trimmed = value.trim();

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        if (trimmed) onSave(trimmed);
      }}
    >
      <Input
        autoFocus
        className={styles.input}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      />
      <span className={styles.actions}>
        <Button type="submit" variant="primary" disabled={!trimmed || pending}>
          {saveLabel}
        </Button>
        <button type="button" className={styles.cancel} onClick={onCancel}>
          {cancelLabel}
        </button>
      </span>
    </form>
  );
}
