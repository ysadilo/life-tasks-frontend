import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { PageHeader } from '../../components/layout';
import styles from './Settings.module.css';

export interface SettingsSection {
  id: string;
  label: string;
  /** Small trailing text, e.g. a count. */
  meta?: string;
}

interface SettingsShellProps {
  /** `lifeAreas`, `boards` and `deleteAccount` are the mobile list's own pages; on desktop they are part of `general`. */
  page: 'general' | 'agents' | 'lifeAreas' | 'boards' | 'deleteAccount';
  /** What "On this page" lists: the sections on the current page. */
  sections: SettingsSection[];
  title: string;
  subtitle?: string;
  children: ReactNode;
}

const PAGES = [
  { page: 'general', to: '/settings' },
  { page: 'agents', to: '/settings/agents' },
] as const;

/** The Settings frame (v7): a section index on the left, the page's sections on the right. */
export function SettingsShell({ page, sections, title, subtitle, children }: SettingsShellProps) {
  const { t } = useTranslation();
  const [active, setActive] = useState(sections[0]?.id);
  const sectionKey = sections.map((s) => s.id).join();
  const scrollRef = useRef<HTMLDivElement>(null);
  /** A section picked in the index stays highlighted until the user scrolls by hand. */
  const picked = useRef(false);

  // Highlight the last section whose top has passed the upper third of the scroll area,
  // or the last section once scrolled to the end (it may never reach the top).
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || !sectionKey) return;
    const ids = sectionKey.split(',');
    const update = () => {
      if (picked.current) return;
      const atEnd = el.scrollTop > 0 && el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
      const line = el.getBoundingClientRect().top + el.clientHeight / 3;
      const passed = ids.filter((id) => (document.getElementById(id)?.getBoundingClientRect().top ?? Infinity) <= line);
      setActive(atEnd ? ids[ids.length - 1] : (passed[passed.length - 1] ?? ids[0]));
    };
    const release = () => {
      picked.current = false;
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    el.addEventListener('wheel', release, { passive: true });
    el.addEventListener('touchstart', release, { passive: true });
    el.addEventListener('keydown', release);
    return () => {
      el.removeEventListener('scroll', update);
      el.removeEventListener('wheel', release);
      el.removeEventListener('touchstart', release);
      el.removeEventListener('keydown', release);
    };
  }, [sectionKey]);

  const goTo = (id: string) => {
    picked.current = true;
    setActive(id);
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div ref={scrollRef} className={styles.page}>
      <div className={styles.mobileHeader}>
        {page !== 'general' && (
          <Link to="/settings" className={styles.back}>
            ‹ {t('settings.title')}
          </Link>
        )}
        <PageHeader title={title} subtitle={subtitle} profile={false} />
      </div>

      <nav className={styles.nav} aria-label={t('settings.onThisPage')}>
        {sections.length > 0 && <span className={styles.navLabel}>{t('settings.onThisPage')}</span>}
        {sections.map(({ id, label, meta }) => (
          <button
            key={id}
            type="button"
            className={[styles.navItem, id === active ? styles.navItemActive : ''].filter(Boolean).join(' ')}
            aria-current={id === active}
            onClick={() => goTo(id)}
          >
            {label}
            {meta && <span className={styles.navMeta}>{meta}</span>}
          </button>
        ))}
        <span className={[styles.navLabel, styles.navLabelOther].join(' ')}>{t('settings.otherPages')}</span>
        {PAGES.filter((p) => p.page !== page).map(({ page: id, to }) => (
          <Link key={id} to={to} className={styles.navItem}>
            {t(`settings.pages.${id}`)}
            <span className={styles.navMeta}>›</span>
          </Link>
        ))}
      </nav>

      <div className={styles.sections}>
        <header className={styles.heading}>
          <div className={styles.headingText}>
            <h1 className={styles.title}>{title}</h1>
            {subtitle && <p className={styles.hint}>{subtitle}</p>}
          </div>
          <span className={styles.autosave}>{t('settings.autosave')}</span>
        </header>
        {children}
      </div>
    </div>
  );
}
