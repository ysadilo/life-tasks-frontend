import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { MOBILE_QUERY } from '../../../hooks/useIsMobile';
import { hasCloseWatcher, useCloseWatcher } from '../../../hooks/useCloseWatcher';
import styles from './SidePanel.module.css';

const EXIT_MS = 250;
const DISMISS_DRAG_PX = 100;

/** True when a vertical touch scroll starting at `el` can be consumed by `el` or an ancestor below `root`. */
function canScroll(el: Element | null, root: Element, dy: number): boolean {
  for (; el && el !== root; el = el.parentElement) {
    const { overflowY } = getComputedStyle(el);
    if ((overflowY === 'auto' || overflowY === 'scroll') && el.scrollHeight > el.clientHeight) {
      // dy > 0: finger moving down = scrolling up.
      if (dy > 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight) return true;
    }
  }
  return false;
}

interface SidePanelProps {
  open: boolean;
  onClose: () => void;
  title: string;
  closeLabel?: string;
  /** Sits beside the close button. */
  headerAction?: ReactNode;
  /** The content draws its own header (e.g. the task form's title field); `title` still names the panel. */
  hideHeader?: boolean;
  /** On phones, size the sheet to its content (e.g. a short list of actions) instead of nearly full height. */
  fit?: boolean;
  children: ReactNode;
}

/** The panel's × button, for content that draws its own header (`hideHeader`). */
export function PanelClose({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" className={styles.close} onClick={onClick} aria-label={label}>
      ×
    </button>
  );
}

/** Slide-over sheet over the page with a scrim (bottom-up sheet on mobile). Mount once, e.g. beside <main>. */
export function SidePanel({
  open,
  onClose,
  title,
  closeLabel = 'Close',
  headerAction,
  hideHeader = false,
  fit = false,
  children,
}: SidePanelProps) {
  // Android back closes the sheet instead of navigating away; CloseWatcher also handles Escape.
  useCloseWatcher(open, onClose);
  useEffect(() => {
    if (!open || hasCloseWatcher) return;
    const onKeyDown = (e: KeyboardEvent) => {
      // A nested dialog (e.g. the link editor) owns Escape while it is open.
      if (e.key === 'Escape' && !e.defaultPrevented && !document.querySelector('dialog[open]')) onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  // Stay mounted while the sheet slides out, rendering the last content the panel had.
  const [mounted, setMounted] = useState(open);
  const lastChildren = useRef(children);
  if (open) lastChildren.current = children;

  useEffect(() => {
    if (open) {
      setMounted(true);
      setDragY(0);
      return;
    }
    const timer = window.setTimeout(() => setMounted(false), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  // Drag the handle/header down to dismiss (mobile sheet only; the CSS disables touch scrolling there).
  const [dragY, setDragY] = useState(0);
  const dragStart = useRef<number | null>(null);
  const drag = {
    onPointerDown: (e: PointerEvent) => {
      // Capturing the pointer would redirect the click away from a header button.
      if (!window.matchMedia(MOBILE_QUERY).matches || (e.target as Element).closest('button')) return;
      dragStart.current = e.clientY;
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e: PointerEvent) => {
      if (dragStart.current != null) setDragY(Math.max(0, e.clientY - dragStart.current));
    },
    onPointerUp: () => {
      if (dragStart.current == null) return;
      dragStart.current = null;
      // A short (`fit`) sheet sits near the screen's bottom edge, so it can't travel the full distance.
      const height = panelRef.current?.offsetHeight ?? Infinity;
      if (dragY > Math.min(DISMISS_DRAG_PX, height * 0.3)) onClose();
      else setDragY(0);
    },
    onPointerCancel: () => {
      dragStart.current = null;
      setDragY(0);
    },
  };

  // The mobile sheet is fixed: touches on its non-scrolling areas (footer, gaps) must not scroll the page behind.
  const panelRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    let lastY = 0;
    const onStart = (e: TouchEvent) => {
      lastY = e.touches[0].clientY;
    };
    const onMove = (e: TouchEvent) => {
      const y = e.touches[0].clientY;
      const dy = y - lastY;
      lastY = y;
      if (window.matchMedia(MOBILE_QUERY).matches && !canScroll(e.target as Element, panel, dy)) e.preventDefault();
    };
    panel.addEventListener('touchstart', onStart, { passive: true });
    panel.addEventListener('touchmove', onMove, { passive: false });
    return () => {
      panel.removeEventListener('touchstart', onStart);
      panel.removeEventListener('touchmove', onMove);
    };
  }, [mounted]);

  if (!mounted) return null;

  return (
    <>
      <button
        type="button"
        className={[styles.scrim, open ? '' : styles.leaving].join(' ')}
        aria-hidden
        tabIndex={-1}
        onClick={onClose}
      />
      <aside
        ref={panelRef}
        className={[styles.panel, fit ? styles.fit : '', open ? '' : styles.leaving].filter(Boolean).join(' ')}
        style={
          dragY
            ? { transform: `translateY(${dragY}px)`, transition: dragStart.current == null ? undefined : 'none' }
            : undefined
        }
        aria-label={title}
      >
        <span className={styles.handle} aria-hidden {...drag} />
        {!hideHeader && (
          <div className={styles.header} {...drag}>
            <h3 className={styles.title}>{title}</h3>
            <div className={styles.actions}>
              {headerAction}
              <PanelClose label={closeLabel} onClick={onClose} />
            </div>
          </div>
        )}
        <div className={styles.body}>{open ? children : lastChildren.current}</div>
      </aside>
    </>
  );
}
