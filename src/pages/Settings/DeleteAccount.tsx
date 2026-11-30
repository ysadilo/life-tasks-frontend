import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BoardTile } from '../../components/board';
import { memberLabel } from '../../components/board/memberLabel';
import { Button, Input, Modal } from '../../components/ui';
import { useBoards } from '../../hooks/useBoards';
import { useDeleteAccount, type HandOver } from '../../hooks/useDeleteAccount';
import type { Board } from '../../models';
import { SettingsShell } from './SettingsShell';
import styles from './DeleteAccount.module.css';

/** Typed to arm the button; the same word in every language. */
const CONFIRM_WORD = 'DELETE';

/** Who a kept board goes to: the first other member. */
const heirOf = (board: Board) => board.members.find((m) => !m.isMe)!;

/** The account deletion form (v7): what goes, a choice per shared board the user owns, then type DELETE. */
export function DeleteAccountForm({ onCancel }: { onCancel: () => void }) {
  const { t, i18n } = useTranslation();
  const { data: boards = [] } = useBoards();
  const deleteAccount = useDeleteAccount();
  const [deleting, setDeleting] = useState<Set<string>>(new Set());
  const [typed, setTyped] = useState('');

  // A shared board nobody else is on is just deleted, like a personal one.
  const shared = boards.filter((b) => b.role === 'owner' && b.shared && b.members.some((m) => !m.isMe));
  const list = new Intl.ListFormat(i18n.language, { type: 'conjunction' });

  const choose = (id: string, remove: boolean) =>
    setDeleting((prev) => {
      const next = new Set(prev);
      if (remove) next.add(id);
      else next.delete(id);
      return next;
    });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const handOver: HandOver = Object.fromEntries(
      shared.filter((b) => !deleting.has(b.id)).map((b) => [b.id, heirOf(b).userId])
    );
    deleteAccount.mutate(handOver);
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      <p className={styles.intro}>{t('deleteAccount.intro')}</p>

      <div className={styles.group}>
        <span className={styles.label}>{t('deleteAccount.whatGoes')}</span>
        <ul className={styles.list}>
          <li>{t('deleteAccount.goesBoards')}</li>
          <li>{t('deleteAccount.goesSettings')}</li>
          <li>{t('deleteAccount.goesSignIn')}</li>
        </ul>
      </div>

      {shared.length > 0 && (
        <div className={styles.group}>
          <span className={styles.label}>{t('deleteAccount.sharedBoards')}</span>
          {shared.map((board) => {
            const others = list.format(board.members.filter((m) => !m.isMe).map((m) => memberLabel(m, t)));
            const othersCount = board.members.length - 1;
            return (
              <fieldset key={board.id} className={styles.board}>
                <legend className={styles.boardHead}>
                  <BoardTile id={board.id} name={board.name} coverKey={board.coverKey} className={styles.tile} />
                  <span className={styles.boardText}>
                    <span className={styles.boardName}>{board.name}</span>
                    <span className={styles.meta}>{t('deleteAccount.ownerMeta', { count: board.members.length })}</span>
                  </span>
                </legend>
                <label className={styles.choice}>
                  <input
                    type="radio"
                    name={`board-${board.id}`}
                    checked={!deleting.has(board.id)}
                    onChange={() => choose(board.id, false)}
                  />
                  <span className={styles.choiceText}>
                    <span className={styles.choiceName}>
                      {t('deleteAccount.handOver', { name: memberLabel(heirOf(board), t) })}
                    </span>
                    <span className={styles.meta}>{t('deleteAccount.handOverHint', { names: others })}</span>
                  </span>
                </label>
                <label className={styles.choice}>
                  <input
                    type="radio"
                    name={`board-${board.id}`}
                    checked={deleting.has(board.id)}
                    onChange={() => choose(board.id, true)}
                  />
                  <span className={styles.choiceText}>
                    <span className={styles.choiceName}>{t('deleteAccount.deleteBoard')}</span>
                    <span className={styles.meta}>
                      {t('deleteAccount.deleteBoardHint', { names: others, count: othersCount })}
                    </span>
                  </span>
                </label>
              </fieldset>
            );
          })}
        </div>
      )}

      <label className={styles.group}>
        <span className={styles.label}>{t('deleteAccount.typeToConfirm', { word: CONFIRM_WORD })}</span>
        <Input
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={CONFIRM_WORD}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />
      </label>

      {deleteAccount.isError && (
        <p className={styles.error} role="alert">
          {t('deleteAccount.failed')}
        </p>
      )}

      <div className={styles.actions}>
        <Button type="button" onClick={onCancel}>
          {t('deleteAccount.cancel')}
        </Button>
        <button
          type="submit"
          className={styles.confirm}
          disabled={typed.trim() !== CONFIRM_WORD || deleteAccount.isPending}
        >
          {t('deleteAccount.confirm')}
        </button>
      </div>
    </form>
  );
}

/** Desktop Settings › Account: the danger card; the form opens in a dialog. */
export function DeleteAccountCard() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <div className={styles.card}>
      <div className={styles.cardText}>
        <span className={styles.cardTitle}>{t('deleteAccount.title')}</span>
        <span className={styles.cardHint}>{t('deleteAccount.cardHint')}</span>
      </div>
      <button type="button" className={styles.cardButton} onClick={() => setOpen(true)}>
        {t('deleteAccount.open')}
      </button>
      <Modal
        open={open}
        onClose={() => setOpen(false)}
        title={t('deleteAccount.dialogTitle')}
        closeLabel={t('deleteAccount.cancel')}
      >
        <DeleteAccountForm onCancel={() => setOpen(false)} />
      </Modal>
    </div>
  );
}

/** Mobile Settings list: the row under Log out that opens the page below. */
export function DeleteAccountRow() {
  const { t } = useTranslation();
  return (
    <Link to="/settings/delete-account" className={styles.mRow}>
      {t('deleteAccount.open')}
    </Link>
  );
}

/** Settings › Delete account: opened from the mobile list. */
export function DeleteAccountPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <SettingsShell page="deleteAccount" sections={[]} title={t('deleteAccount.title')}>
      <DeleteAccountForm onCancel={() => navigate('/settings')} />
    </SettingsShell>
  );
}
