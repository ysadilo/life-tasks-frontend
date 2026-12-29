import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FeedbackButton } from '../../components/feedback';
import { useActiveBoard, useBoards } from '../../hooks/useBoards';
import { useAgents } from '../../hooks/useAgents';
import { useLifeAreas } from '../../hooks/useLifeAreas';
import { useMyProfile } from '../../hooks/useMyProfile';
import { MAX_LIFE_AREAS } from '../../lib/lifeAreas';
import { AvatarMenu, LanguageSelect, MascotControls, NotificationsRow, ThemeTabs } from './SettingControls';
import { useSignOut } from '../../hooks/useSignOut';
import { DeleteAccountRow } from './DeleteAccount';
import styles from './Settings.module.css';

function LinkRow({ to, label, meta }: { to: string; label: string; meta?: ReactNode }) {
  return (
    <Link to={to} className={styles.mRow}>
      {label}
      <span className={styles.mRowMeta}>
        {meta}
        <span className={styles.chevron} aria-hidden="true">
          ›
        </span>
      </span>
    </Link>
  );
}

/** Phone and tablet Settings (v7): a list; Life areas, Boards and AI agents open their own pages. */
export function SettingsMobileList() {
  const { t } = useTranslation();
  const { displayName } = useMyProfile();
  const { data: areas } = useLifeAreas();
  const { data: boards } = useBoards();
  const { data: agents } = useAgents();
  const activeBoard = useActiveBoard();
  const signOut = useSignOut();

  return (
    <div className={styles.mList}>
      <div className={styles.mProfile}>
        <AvatarMenu avatarClassName={styles.mAvatar} />
        <Link to="/settings/boards" className={styles.mProfileLink}>
          <span className={styles.mProfileText}>
            <span className={styles.mName}>{displayName}</span>
            {activeBoard && (
              <span className={styles.hint}>
                {activeBoard.name} · {t('settings.switchBoard')}
              </span>
            )}
          </span>
          <span className={styles.chevron} aria-hidden="true">
            ›
          </span>
        </Link>
      </div>

      <div>
        <LinkRow
          to="/settings/life-areas"
          label={t('settings.nav.lifeAreas')}
          meta={areas && `${areas.length}/${MAX_LIFE_AREAS}`}
        />
        <LinkRow to="/settings/boards" label={t('settings.nav.boards')} meta={boards?.length} />
        <NotificationsRow className={styles.mRow} />
        <LinkRow to="/settings/agents" label={t('settings.nav.agents')} meta={agents?.agents.length || undefined} />
        <div className={styles.mStack}>
          <span className={styles.mLabel}>{t('settings.theme')}</span>
          <ThemeTabs />
        </div>
        <div className={styles.mStack}>
          <span className={styles.mLabel}>{t('samoyed.setting')}</span>
          <MascotControls />
        </div>
        <label className={styles.mRow}>
          {t('settings.language')}
          <LanguageSelect />
        </label>
      </div>

      <FeedbackButton className={styles.mFeedback} />
      <button type="button" className={styles.mSignOut} onClick={signOut}>
        {t('auth.signOut')}
      </button>
      <DeleteAccountRow />
    </div>
  );
}
