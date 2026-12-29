import { useCallback, useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LANGUAGES } from '../../i18n';
import { FilePickButton, ProfileAvatar, SamoyedAvatar, SegmentedTabs, Switch, toast } from '../../components/ui';
import { useOutsideClick } from '../../hooks/useOutsideClick';
import { useClearAvatar, useMyAvatarKey, useSetAvatar } from '../../hooks/useBoards';
import { useMyProfile } from '../../hooks/useMyProfile';
import { useNotificationsSwitch } from '../../hooks/usePushNotifications';
import {
  getMascot,
  getSamoyedMode,
  MASCOTS,
  SAMOYED_MODES,
  setMascot,
  setSamoyedMode,
  type SamoyedMode,
} from '../../lib/samoyed';
import { useTheme, type ThemeName } from '../../theme/ThemeProvider';
import styles from './Settings.module.css';

const THEMES: ThemeName[] = ['powder', 'glamour'];

/** Settings controls shown in both the desktop sections and the mobile list. */

export function ThemeTabs() {
  const { t } = useTranslation();
  const { theme, setTheme } = useTheme();
  return (
    <SegmentedTabs
      value={theme}
      onChange={(name) => setTheme(name as ThemeName)}
      options={THEMES.map((name) => ({ value: name, label: t(`theme.${name}`) }))}
    />
  );
}

/** Which mascot shows up, and how often. */
export function MascotControls() {
  const { t } = useTranslation();
  const [mode, setMode] = useState(getSamoyedMode);
  const [mascot, setChosen] = useState(getMascot);
  // The desktop sections and the mobile list are both in the DOM: each needs its own radio group.
  const groupName = useId();
  return (
    <>
      <div className={styles.mascots} role="radiogroup" aria-label={t('samoyed.setting')}>
        {MASCOTS.map((id) => (
          <label key={id} className={styles.mascot}>
            <input
              type="radio"
              name={groupName}
              value={id}
              checked={id === mascot}
              onChange={() => {
                setMascot(id);
                setChosen(id);
              }}
            />
            <SamoyedAvatar moment="allDone" mascot={id} size={56} />
            {t(`samoyed.mascot.${id}`)}
            {id === mascot && (
              <span className={styles.mascotCheck} aria-hidden="true">
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
                  <path
                    d="M2 5.2l2 2 4-4.4"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
            )}
          </label>
        ))}
      </div>
      <span className={styles.subLabel}>{t('samoyed.frequency')}</span>
      <SegmentedTabs
        value={mode}
        onChange={(value) => {
          setSamoyedMode(value as SamoyedMode);
          setMode(value as SamoyedMode);
        }}
        options={SAMOYED_MODES.map((value) => ({ value, label: t(`samoyed.mode.${value}`) }))}
      />
      <p className={styles.hint}>{t(`samoyed.modeHint.${mode}`)}</p>
    </>
  );
}

export function LanguageSelect() {
  const { t, i18n } = useTranslation();
  return (
    <span className={styles.selectWrap}>
      <select
        className={styles.select}
        value={i18n.resolvedLanguage ?? 'en'}
        onChange={(e) => void i18n.changeLanguage(e.target.value)}
      >
        {LANGUAGES.map((lng) => (
          <option key={lng} value={lng}>
            {t(`language.${lng}`)}
          </option>
        ))}
      </select>
      {/* Our own arrow: the native one sits flush against the edge and ignores the theme. */}
      <svg className={styles.selectArrow} width="10" height="10" viewBox="0 0 10 10" aria-hidden>
        <path
          d="M2 3.5l3 3 3-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}

/** The user's avatar; tapping it opens a menu to add, change or remove the photo. */
export function AvatarMenu({ avatarClassName }: { avatarClassName?: string }) {
  const { t } = useTranslation();
  const { displayName, avatarSrc } = useMyProfile();
  const avatarKey = useMyAvatarKey();
  const setAvatar = useSetAvatar();
  const clearAvatar = useClearAvatar();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useOutsideClick(ref, close, open);

  return (
    <div ref={ref} className={styles.avatarMenuWrap}>
      <button
        type="button"
        className={styles.avatarButton}
        aria-label={t(avatarKey ? 'settings.changeAvatar' : 'settings.addAvatar')}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <ProfileAvatar src={avatarSrc} name={displayName} className={avatarClassName} />
      </button>
      {open && (
        <div className={styles.avatarMenu} role="menu">
          <FilePickButton
            disabled={setAvatar.isPending}
            onFile={(file) => {
              close();
              setAvatar.mutate(file, {
                onSuccess: () => toast.show(t('settings.avatarUpdated')),
                onError: () => toast.show(t('board.actionFailed')),
              });
            }}
          >
            {t(avatarKey ? 'settings.changeAvatar' : 'settings.addAvatar')}
          </FilePickButton>
          {avatarKey && (
            <button
              type="button"
              role="menuitem"
              className={styles.removePhoto}
              onClick={() => {
                close();
                clearAvatar.mutate();
              }}
            >
              {t('settings.removeAvatar')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/** The push notifications on/off row; nothing where the browser can't do push. */
export function NotificationsRow({ className }: { className: string }) {
  const { t } = useTranslation();
  const push = useNotificationsSwitch();
  if (!push.available) return null;
  return (
    <div className={className}>
      <span className={styles.rowText}>
        <span className={styles.label}>{t('board.notify.all')}</span>
        <span className={styles.rowHint}>{t(push.blocked ? 'board.notify.blocked' : 'board.notify.allHint')}</span>
      </span>
      <Switch
        checked={push.on}
        onChange={push.setOn}
        disabled={push.pending || (push.blocked && !push.on)}
        label={t('board.notify.all')}
      />
    </div>
  );
}
