import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from '../../ui/Toast';
import { Button, Modal } from '../../ui';
import { usePhotoImport } from '../../../hooks/usePhotoImport';
import { AI_UNAVAILABLE, ApiError } from '../../../lib/api';
import { taskForm } from '../taskFormStore';
import styles from './PhotoImportButton.module.css';

/**
 * "From photo" in the New task header: pick or take a picture, optionally tell the AI how to split it
 * ("separate task per item", "group by store"), and the form below is prefilled from it.
 */
export function PhotoImportButton({ presetDate }: { presetDate: string | null }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const photo = usePhotoImport();
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const [hint, setHint] = useState('');

  const close = () => {
    if (picked) URL.revokeObjectURL(picked.url);
    setPicked(null);
  };

  const onPick = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) setPicked({ file, url: URL.createObjectURL(file) });
  };

  const onRead = (e: FormEvent) => {
    e.preventDefault();
    if (!picked) return;
    const { file } = picked;
    close();
    photo.mutate(
      { file, hint },
      {
        onSuccess: (drafts) => {
          setHint('');
          switch (drafts.length) {
            case 0:
              return toast.show(t('photo.empty'));
            case 1:
              // A deadline read from the photo beats the calendar day the panel was opened from.
              return taskForm.openNew(drafts[0].dueDate ? null : presetDate, drafts[0]);
            default:
              return taskForm.openBatch(drafts, URL.createObjectURL(file));
          }
        },
        onError: (error) =>
          toast.show(error instanceof ApiError && error.code === AI_UNAVAILABLE ? t('photo.busy') : t('photo.error')),
      }
    );
  };

  return (
    <>
      <input ref={input} type="file" accept="image/*" hidden onChange={onPick} />
      <button type="button" className={styles.button} disabled={photo.isPending} onClick={() => input.current?.click()}>
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <rect x="1.5" y="4" width="13" height="9.5" rx="2" stroke="currentColor" strokeWidth="1.4" />
          <circle cx="8" cy="8.7" r="2.4" stroke="currentColor" strokeWidth="1.4" />
          <path d="M5.5 4l1-1.8h3l1 1.8" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
        </svg>
        {photo.isPending ? t('photo.reading') : t('photo.button')}
      </button>
      <Modal open={!!picked} onClose={close} title={t('photo.button')} closeLabel={t('taskForm.close')}>
        {picked && (
          <form className={styles.form} onSubmit={onRead}>
            <button type="button" className={styles.preview} onClick={() => input.current?.click()}>
              <img src={picked.url} alt="" />
              <span>{t('photo.replace')}</span>
            </button>
            <label className={styles.label}>
              {t('photo.hintLabel')}
              <textarea
                className={styles.hint}
                value={hint}
                onChange={(e) => setHint(e.target.value)}
                placeholder={t('photo.hintPlaceholder')}
                maxLength={300}
                rows={2}
              />
            </label>
            <p className={styles.note}>{t('photo.notStored')}</p>
            <Button type="submit" variant="primary">
              {t('photo.read')}
            </Button>
          </form>
        )}
      </Modal>
    </>
  );
}
