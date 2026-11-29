import { useTranslation } from 'react-i18next';
import { LifeAreasManager } from '../../components/lifeAreas';
import { BoardsManager } from '../../components/board';
import { SettingsShell } from './SettingsShell';
import styles from './Settings.module.css';

/** Settings › Life areas: opened from the mobile list. */
export function LifeAreasPage() {
  const { t } = useTranslation();
  return (
    <SettingsShell page="lifeAreas" sections={[]} title={t('settings.nav.lifeAreas')}>
      <section className={styles.section}>
        <LifeAreasManager />
      </section>
    </SettingsShell>
  );
}

/** Settings › Boards: opened from the mobile list. */
export function BoardsPage() {
  const { t } = useTranslation();
  return (
    <SettingsShell page="boards" sections={[]} title={t('settings.nav.boards')} subtitle={t('settings.boardsHint')}>
      <section className={styles.section}>
        <BoardsManager />
      </section>
    </SettingsShell>
  );
}
