import { useRef, useState, type ReactNode, type RefObject } from 'react';
import { useOutsideClick } from '../../../hooks/useOutsideClick';
import { hasCloseWatcher } from '../../../hooks/useCloseWatcher';
import styles from './MenuButton.module.css';

export interface MenuItem {
  label: string;
  onSelect: () => void;
  /** Destructive action (e.g. Delete): shown in the danger colour. */
  danger?: boolean;
  /** Second line under the label, e.g. what the action affects. */
  hint?: string;
  /** 16px icon before the label. */
  icon?: ReactNode;
  /** Draws a divider above this item. */
  separated?: boolean;
}

interface MenuButtonProps {
  /** Accessible name of the "⋯" trigger. */
  label: string;
  items: MenuItem[];
  className?: string;
}

/** "⋯" icon button that drops a small menu of actions under its right edge. */
export function MenuButton({ label, items, className }: MenuButtonProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  return (
    <div
      ref={ref}
      className={[styles.wrap, className].filter(Boolean).join(' ')}
      onKeyDown={(e) => {
        // Escape closes just the menu, not a sheet or dialog around it (CloseWatcher already does that).
        if (!hasCloseWatcher && e.key === 'Escape' && open) e.preventDefault();
      }}
    >
      <button
        type="button"
        className={styles.trigger}
        aria-label={label}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
          <circle cx="3.5" cy="8" r="1.3" fill="currentColor" />
          <circle cx="8" cy="8" r="1.3" fill="currentColor" />
          <circle cx="12.5" cy="8" r="1.3" fill="currentColor" />
        </svg>
      </button>
      {open && <Menu anchor={ref} items={items} onClose={() => setOpen(false)} />}
    </div>
  );
}

function Menu({
  anchor,
  items,
  onClose,
}: {
  anchor: RefObject<HTMLDivElement>;
  items: MenuItem[];
  onClose: () => void;
}) {
  useOutsideClick(anchor, onClose);
  // Once any item has an icon, every item keeps the icon slot so the labels line up.
  const withIcons = items.some((item) => item.icon);
  return (
    <div role="menu" className={styles.menu}>
      {items.map((item) => (
        <div key={item.label} className={styles.itemWrap}>
          {item.separated && <span className={styles.divider} aria-hidden />}
          <button
            type="button"
            role="menuitem"
            className={[styles.item, item.danger ? styles.danger : ''].filter(Boolean).join(' ')}
            onClick={() => {
              onClose();
              item.onSelect();
            }}
          >
            {withIcons && <span className={styles.icon}>{item.icon}</span>}
            <span className={styles.text}>
              {item.label}
              {item.hint && <span className={styles.hint}>{item.hint}</span>}
            </span>
          </button>
        </div>
      ))}
    </div>
  );
}
