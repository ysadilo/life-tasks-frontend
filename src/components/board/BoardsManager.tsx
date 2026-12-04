import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  useActiveBoard,
  useBoards,
  useSwitchBoard,
  useDeleteBoard,
  useLeaveBoard,
  useRemoveMember,
  useRenameBoard,
  useSetBoardCover,
  useClearBoardCover,
  useRevokeInvite,
  useTransferOwnership,
} from '../../hooks/useBoards';
import { useIsMobile } from '../../hooks/useIsMobile';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Switch } from '../ui/Switch';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { MenuButton, type MenuItem } from '../ui/MenuButton';
import { PanelClose, SidePanel } from '../ui/SidePanel';
import { toast } from '../ui/Toast';
import { useBoardMuted } from '../../hooks/useBoardMutes';
import { BoardTile, MemberAvatar } from './BoardTile';
import { DeleteIcon, MuteIcon, PictureIcon, RenameIcon } from './BoardActionIcons';
import { inviteModal } from './inviteModalStore';
import { newBoardModal } from './newBoardModalStore';
import type { Board } from '../../models';
import boardStyles from './board.module.css';
import styles from './BoardsManager.module.css';

/** A menu action; `toggle` makes it an on/off row with a switch in the phone sheet. */
type BoardAction = MenuItem & { toggle?: { on: boolean; label: string } };

/** One board as a row (v7): tile, name, Current or Switch, and a "⋯" with its actions. */
function BoardRow({ board, canDelete }: { board: Board; canDelete: boolean }) {
  const { t } = useTranslation();
  const isMobile = useIsMobile();
  const rename = useRenameBoard();
  const remove = useDeleteBoard();
  const setCover = useSetBoardCover();
  const clearCover = useClearBoardCover();
  const leave = useLeaveBoard();
  const removeMember = useRemoveMember();
  const revoke = useRevokeInvite();
  const transfer = useTransferOwnership();
  const active = useActiveBoard();
  const switchBoard = useSwitchBoard();
  const { muted, setMuted } = useBoardMuted(board.id);
  const current = active?.id === board.id;
  const owner = board.role === 'owner';
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(board.name);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [showMembers, setShowMembers] = useState(false);
  const picker = useRef<HTMLInputElement>(null);

  const [pending, setPending] = useState<{ message: string; confirmLabel: string; run: () => void } | null>(null);
  const confirmThen = (message: string, confirmLabel: string, run: () => void) =>
    setPending({ message, confirmLabel, run });
  // Every board action reports its outcome in a toast.
  const notify = (done: string) => ({
    onSuccess: () => toast.show(done),
    onError: () => toast.show(t('board.actionFailed')),
  });

  const saveName = () => {
    const trimmed = name.trim();
    if (!trimmed || trimmed === board.name) return setEditing(false);
    rename.mutate(
      { id: board.id, name: trimmed },
      { ...notify(t('board.renamed')), onSettled: () => setEditing(false) }
    );
  };

  const meta = board.shared ? t('board.membersCount', { count: board.members.length }) : t('board.personal');

  const actions = (
    [
      // Phones have no Switch button in the row, so switching lives in the sheet.
      isMobile && !current && { label: t('board.switchTo'), onSelect: () => switchBoard(board.id) },
      owner && {
        label: t('board.rename'),
        icon: <RenameIcon />,
        onSelect: () => {
          setName(board.name);
          setEditing(true);
        },
      },
      owner && {
        label: t(board.coverKey ? 'board.changePicture' : 'board.addPicture'),
        hint: t('board.pictureHint'),
        icon: <PictureIcon />,
        onSelect: () => picker.current?.click(),
      },
      owner &&
        board.coverKey && {
          label: t('board.removePicture'),
          onSelect: () => clearCover.mutate(board.id, notify(t('board.coverRemoved'))),
        },
      // Muting also silences task reminders, so personal boards get it too.
      {
        label: t(muted ? 'board.notify.unmute' : 'board.notify.mute'),
        hint: t('board.muteHint'),
        icon: <MuteIcon />,
        toggle: { on: !muted, label: t('board.notify.board') },
        onSelect: () => setMuted(!muted),
      },
      board.shared && { label: t('board.members'), onSelect: () => setShowMembers((v) => !v) },
      owner && board.shared && { label: t('board.invitePeople'), onSelect: () => inviteModal.open(board.id) },
      owner &&
        canDelete && {
          label: t('board.deleteBoard'),
          hint: board.shared ? t('board.deleteHint') : undefined,
          icon: <DeleteIcon />,
          danger: true,
          separated: true,
          onSelect: () =>
            confirmThen(t('board.deleteConfirm', { name: board.name }), t('board.delete'), () =>
              remove.mutate(board.id, notify(t('board.deleted', { name: board.name })))
            ),
        },
      !owner && {
        label: t('board.leave'),
        danger: true,
        separated: true,
        onSelect: () =>
          confirmThen(t('board.leaveConfirm', { name: board.name }), t('board.leave'), () =>
            leave.mutate(board.id, notify(t('board.left', { name: board.name })))
          ),
      },
    ] as (BoardAction | false | undefined | null | '')[]
  ).filter((a): a is BoardAction => !!a);

  return (
    <div className={styles.item}>
      <div className={styles.row}>
        <BoardTile id={board.id} name={board.name} coverKey={board.coverKey} className={styles.tile} />
        {editing ? (
          <form
            className={styles.renameForm}
            onSubmit={(e) => {
              e.preventDefault();
              saveName();
            }}
          >
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Escape' && setEditing(false)}
            />
            <Button type="submit" variant="primary" disabled={!name.trim() || rename.isPending}>
              {t('board.save')}
            </Button>
          </form>
        ) : (
          <span className={styles.text}>
            <span className={styles.name}>{board.name}</span>
            <span className={styles.meta}>{isMobile && current ? `${meta} · ${t('board.currentMeta')}` : meta}</span>
          </span>
        )}
        {!isMobile &&
          !editing &&
          (current ? (
            <span className={styles.current}>{t('board.current')}</span>
          ) : (
            <Button className={styles.switch} onClick={() => switchBoard(board.id)}>
              {t('board.switch')}
            </Button>
          ))}
        {isMobile ? (
          <button
            type="button"
            className={styles.more}
            aria-label={t('board.moreActions', { name: board.name })}
            aria-haspopup="dialog"
            onClick={() => setSheetOpen(true)}
          >
            <svg width="18" height="18" viewBox="0 0 16 16" aria-hidden>
              <circle cx="3.5" cy="8" r="1.3" fill="currentColor" />
              <circle cx="8" cy="8" r="1.3" fill="currentColor" />
              <circle cx="12.5" cy="8" r="1.3" fill="currentColor" />
            </svg>
          </button>
        ) : (
          <MenuButton label={t('board.moreActions', { name: board.name })} items={actions} />
        )}
        <input
          ref={picker}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) setCover.mutate({ id: board.id, file }, notify(t('board.coverUpdated')));
          }}
        />
      </div>

      {showMembers && board.shared && (
        <div className={styles.members}>
          {board.members.map((m) => (
            <div key={m.userId} className={boardStyles.member}>
              <MemberAvatar email={m.email} avatarKey={m.avatarKey} />
              <span className={boardStyles.rowText}>
                <span className={boardStyles.memberName}>{m.email}</span>
                <span className={boardStyles.rowMeta}>{t(`board.role.${m.role}`)}</span>
              </span>
              {owner && !m.isMe && (
                <button
                  type="button"
                  className={boardStyles.linkButton}
                  onClick={() =>
                    confirmThen(t('board.makeOwnerConfirm', { email: m.email }), t('board.makeOwner'), () =>
                      transfer.mutate(
                        { boardId: board.id, userId: m.userId },
                        notify(t('board.ownerChanged', { email: m.email }))
                      )
                    )
                  }
                >
                  {t('board.makeOwner')}
                </button>
              )}
              {owner && !m.isMe && (
                <button
                  type="button"
                  className={boardStyles.dangerButton}
                  onClick={() =>
                    confirmThen(t('board.removeMemberConfirm', { email: m.email }), t('board.remove'), () =>
                      removeMember.mutate(
                        { boardId: board.id, userId: m.userId },
                        notify(t('board.memberRemoved', { email: m.email }))
                      )
                    )
                  }
                >
                  {t('board.remove')}
                </button>
              )}
            </div>
          ))}
          {(board.invites ?? []).map((invite) => (
            <div key={invite.id} className={boardStyles.member}>
              <MemberAvatar email={invite.email} />
              <span className={boardStyles.rowText}>
                <span className={boardStyles.memberName}>{invite.email}</span>
                <span className={boardStyles.rowMeta}>{t('board.invitePending')}</span>
              </span>
              <button
                type="button"
                className={boardStyles.dangerButton}
                onClick={() =>
                  revoke.mutate(
                    { boardId: board.id, inviteId: invite.id },
                    notify(t('board.inviteRevoked', { email: invite.email }))
                  )
                }
              >
                {t('board.revoke')}
              </button>
            </div>
          ))}
        </div>
      )}

      {isMobile && (
        <SidePanel open={sheetOpen} onClose={() => setSheetOpen(false)} title={board.name} hideHeader fit>
          <div className={styles.sheet}>
            <div className={styles.sheetHeader}>
              <BoardTile id={board.id} name={board.name} coverKey={board.coverKey} className={styles.sheetTile} />
              <span className={styles.text}>
                <span className={styles.sheetName}>{board.name}</span>
                <span className={styles.meta}>{owner ? `${meta} · ${t('board.ownerMeta')}` : meta}</span>
              </span>
              <PanelClose label={t('board.close')} onClick={() => setSheetOpen(false)} />
            </div>
            <div>
              {actions.map((action) =>
                action.toggle ? (
                  <div key={action.label} className={styles.sheetRow}>
                    <span className={styles.text}>
                      <span className={styles.sheetLabel}>{action.toggle.label}</span>
                      {action.hint && <span className={styles.meta}>{action.hint}</span>}
                    </span>
                    <Switch checked={action.toggle.on} onChange={action.onSelect} label={action.toggle.label} />
                  </div>
                ) : (
                  <button
                    key={action.label}
                    type="button"
                    className={[styles.sheetRow, action.danger ? styles.danger : ''].filter(Boolean).join(' ')}
                    onClick={() => {
                      setSheetOpen(false);
                      action.onSelect();
                    }}
                  >
                    <span className={styles.text}>
                      <span className={styles.sheetLabel}>{action.label}</span>
                      {action.hint && <span className={styles.meta}>{action.hint}</span>}
                    </span>
                  </button>
                )
              )}
            </div>
            <button type="button" className={styles.cancel} onClick={() => setSheetOpen(false)}>
              {t('board.cancel')}
            </button>
          </div>
        </SidePanel>
      )}

      <ConfirmDialog
        open={!!pending}
        title={board.name}
        message={pending?.message ?? ''}
        confirmLabel={pending?.confirmLabel ?? ''}
        cancelLabel={t('board.cancel')}
        onCancel={() => setPending(null)}
        onConfirm={() => {
          pending?.run();
          setPending(null);
        }}
      />
    </div>
  );
}

/** Settings › Boards: switch, rename, picture, mute, delete or leave, and members of shared boards. */
export function BoardsManager() {
  const { t } = useTranslation();
  const { data: boards } = useBoards();
  const ownedCount = boards?.filter((b) => b.role === 'owner').length ?? 0;

  return (
    <div>
      {boards?.map((board) => (
        <BoardRow key={board.id} board={board} canDelete={ownedCount > 1} />
      ))}
      <button type="button" className={styles.newBoard} onClick={newBoardModal.open}>
        {t('board.newBoard')}
      </button>
    </div>
  );
}
