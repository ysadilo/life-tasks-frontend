import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../ui';
import { useNotificationsSwitch } from '../../../hooks/usePushNotifications';
import styles from './NotificationsPrompt.module.css';

const DISMISSED_KEY = 'lt.notificationsPromptDismissed';

const wasDismissed = () => {
  try {
    return localStorage.getItem(DISMISSED_KEY) === '1';
  } catch {
    return false;
  }
};

/**
 * Notifications are on by default, but nothing reaches a device until the user agrees. This card asks first
 * and says what they'll get. The browser's own prompt only opens from the "Turn on" click.
 */
export function NotificationsPrompt() {
  const { t } = useTranslation();
  const push = useNotificationsSwitch();
  const [dismissed, setDismissed] = useState(wasDismissed);
  if (!push.available || !push.shouldAsk || dismissed) return null;

  const notNow = () => {
    setDismissed(true);
    try {
      localStorage.setItem(DISMISSED_KEY, '1');
    } catch {
      // Storage unavailable: we'll just ask again next visit.
    }
  };

  return (
    <div className={styles.card} role="dialog" aria-labelledby="notifications-prompt-title">
      <p id="notifications-prompt-title" className={styles.title}>
        {t('board.notify.ask')}
      </p>
      <p className={styles.hint}>{t('board.notify.askHint')}</p>
      <div className={styles.actions}>
        <Button variant="ghost" onClick={notNow}>
          {t('board.notify.notNow')}
        </Button>
        <Button variant="primary" onClick={() => push.setOn(true)} disabled={push.pending}>
          {t('board.notify.turnOn')}
        </Button>
      </div>
    </div>
  );
}
