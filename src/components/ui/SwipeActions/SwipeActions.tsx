import { useRef, type CSSProperties, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { useSwipe } from '../../../hooks/useSwipe';
import styles from './SwipeActions.module.css';

type SwipeIconName = 'check' | 'today' | 'arrow' | 'trash' | 'repeat';

export type SwipeAction =
  | {
      label: string;
      /** v7: acid for Done / → Today, slate for → Backlog, grey for Skip today, red for Delete. */
      tone: 'active' | 'neutral' | 'muted' | 'danger';
      icon: SwipeIconName;
      /** The row stays off-screen until this settles, so it can't flash back before the list refetches. */
      onAction: () => void | Promise<unknown>;
    }
  /** Not allowed: the label explains why, and the row springs back instead of committing. */
  | { label: string; tone: 'blocked' };

interface SwipeActionsProps {
  /** Revealed by swiping left (finger moves left), on the right edge. */
  left?: SwipeAction;
  /** Revealed by swiping right, on the left edge. */
  right?: SwipeAction;
  /** A tap on the row. Pointer capture retargets touch clicks here, so the handler gets them; drags don't count. */
  onClick?: (e: MouseEvent) => void;
  children: ReactNode;
}

const TAP_SLOP_PX = 8;

const ICON_PATHS: Record<SwipeIconName, string> = {
  check: 'M3.5 8.5l3 3 6-7',
  // The Today tab's ticked circle.
  today: 'M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM5.4 8.2l1.8 1.7 3.4-3.5',
  arrow: 'M2.5 8h10M9 4.5 12.5 8 9 11.5',
  trash: 'M3.2 4.8h9.6M6.4 4.8V3.2h3.2v1.6M4.8 4.8l.64 8h5.12l.64-8',
  repeat: 'M2.5 8a5.5 5.5 0 0 1 9.6-3.6M13.5 8a5.5 5.5 0 0 1-9.6 3.6M12.5 1.8v2.8H9.7M3.5 14.2v-2.8h2.8',
};

function SwipeIcon({ name }: { name: SwipeIconName }) {
  return (
    <svg className={styles.icon} width="18" height="18" viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d={ICON_PATHS[name]} stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** Touch-only: drag the row sideways past the threshold to trigger an action; mouse users keep their buttons. */
export function SwipeActions({ left, right, onClick, children }: SwipeActionsProps) {
  const downX = useRef(0);
  const sides = [
    { direction: 'left' as const, action: left },
    { direction: 'right' as const, action: right },
  ].filter((side): side is { direction: 'left' | 'right'; action: SwipeAction } => !!side.action);
  const swipe = useSwipe(
    (direction) => {
      const action = direction === 'left' ? left : right;
      return action?.tone === 'blocked' ? undefined : action?.onAction();
    },
    sides.map((side) => side.direction),
    {
      horizontalOnly: true,
      blocked: sides.filter((side) => side.action.tone === 'blocked').map((side) => side.direction),
    }
  );
  const active = swipe.direction === 'left' ? left : swipe.direction === 'right' ? right : undefined;
  // The icon sits on the outer edge; → Backlog's arrow follows its label to point the way.
  const iconAfter = swipe.direction === 'left' || (active?.tone !== 'blocked' && active?.icon === 'arrow');

  return (
    <div className={`${styles.wrap} ${swipe.flying ? styles.collapsed : ''}`}>
      <div className={styles.inner}>
        {active && (
          <div
            className={`${styles.backdrop} ${styles[active.tone]} ${swipe.direction === 'left' ? styles.alignEnd : ''} ${iconAfter ? styles.iconAfter : ''}`}
            style={{ '--swipe-progress': swipe.progress } as CSSProperties}
            aria-hidden
          >
            {active.tone !== 'blocked' && <SwipeIcon name={active.icon} />}
            {active.label}
          </div>
        )}
        <div
          {...swipe.bind}
          onPointerDown={(e: PointerEvent) => {
            downX.current = e.clientX;
            swipe.bind.onPointerDown(e);
          }}
          onClick={onClick && ((e) => Math.abs(e.clientX - downX.current) < TAP_SLOP_PX && onClick(e))}
          style={swipe.style}
          className={styles.content}
        >
          {children}
        </div>
      </div>
    </div>
  );
}
