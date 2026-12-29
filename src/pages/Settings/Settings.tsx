import { useTranslation } from 'react-i18next';
import { useAuth0 } from '@auth0/auth0-react';
import { LifeAreasManager } from '../../components/lifeAreas';
import { BoardsManager } from '../../components/board';
import { FeedbackButton } from '../../components/feedback';
import { useLifeAreas } from '../../hooks/useLifeAreas';
import { useBoards } from '../../hooks/useBoards';
import { Button } from '../../components/ui';
import { useMyProfile } from '../../hooks/useMyProfile';
import { MAX_LIFE_AREAS } from '../../lib/lifeAreas';
import { useTheme } from '../../theme/ThemeProvider';
import { SettingsShell, type SettingsSection } from './SettingsShell';
import { SettingsMobileList } from './SettingsMobileList';
import { AvatarMenu, LanguageSelect, MascotControls, NotificationsRow, ThemeTabs } from './SettingControls';
import { useNotificationsSwitch } from '../../hooks/usePushNotifications';
import { useSignOut } from '../../hooks/useSignOut';
import { DeleteAccountCard } from './DeleteAccount';
import styles from './Settings.module.css';

export default function Settings() {
  const { t } = useTranslation();
  const { user } = useAuth0();
  const { theme } = useTheme();
  const { data: areas } = useLifeAreas();
  const { data: boards } = useBoards();
  const { displayName } = useMyProfile();
  const signOut = useSignOut();
  const push = useNotificationsSwitch();
  const googleSignIn = user?.sub?.startsWith('google-oauth2|');

  const sections: SettingsSection[] = [
    {
      id: 'lifeAreas',
      label: t('settings.nav.lifeAreas'),
      meta: areas ? `${areas.length}/${MAX_LIFE_AREAS}` : undefined,
    },
    { id: 'boards', label: t('settings.nav.boards'), meta: boards ? String(boards.length) : undefined },
    { id: 'appearance', label: t('settings.nav.appearance'), meta: t(`theme.${theme}`) },
    ...(push.available ? [{ id: 'notifications', label: t('board.notify.all') }] : []),
    { id: 'account', label: t('settings.nav.account') },
  ];

  return (
    <SettingsShell page="general" sections={sections} title={t('settings.title')}>
      <SettingsMobileList />

      <div className={styles.desktopOnly}>
        <section id="lifeAreas" className={styles.section}>
          <h2 className={styles.sectionTitle}>{t('sidebar.lifeAreas')}</h2>
          <LifeAreasManager />
        </section>

        <section id="boards" className={styles.section}>
          <div className={styles.sectionHeading}>
            <h2 className={styles.sectionTitle}>{t('board.boards')}</h2>
            <p className={styles.hint}>{t('settings.boardsHint')}</p>
          </div>
          <BoardsManager />
        </section>

        <section id="appearance" className={styles.section}>
          <div className={styles.sectionHeading}>
            <h2 className={styles.sectionTitle}>{t('settings.appearance')}</h2>
            <p className={styles.hint}>{t('settings.appearanceHint')}</p>
          </div>
          <div className={styles.group}>
            <ThemeTabs />
          </div>
          <div className={styles.group}>
            <span className={styles.label}>{t('samoyed.setting')}</span>
            <MascotControls />
          </div>
        </section>

        <section className={styles.section}>
          <h2 className={styles.sectionTitle}>{t('settings.language')}</h2>
          <label className={styles.row}>
            <span className={styles.label}>{t('settings.language')}</span>
            <LanguageSelect />
          </label>
        </section>

        {push.available && (
          <section id="notifications" className={styles.section}>
            <h2 className={styles.sectionTitle}>{t('board.notify.all')}</h2>
            <NotificationsRow className={styles.row} />
          </section>
        )}

        <section id="account" className={styles.section}>
          <h2 className={styles.sectionTitle}>{t('settings.nav.account')}</h2>
          <div className={styles.account}>
            <AvatarMenu avatarClassName={styles.accountAvatar} />
            <div className={styles.accountText}>
              <span className={styles.accountName}>{displayName}</span>
              {user?.email && (
                <span className={styles.accountEmail}>
                  {googleSignIn ? `${user.email} · ${t('settings.googleSignIn')}` : user.email}
                </span>
              )}
            </div>
            <div className={styles.accountActions}>
              <FeedbackButton />
              <Button onClick={signOut}>{t('auth.signOut')}</Button>
            </div>
          </div>
          <DeleteAccountCard />
        </section>
      </div>
    </SettingsShell>
  );
}
