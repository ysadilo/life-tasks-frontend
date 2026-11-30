import { useEffect, type RefObject } from 'react';
import { hasCloseWatcher, useCloseWatcher } from './useCloseWatcher';

/**
 * While `open`, calls `onOutside` on a click outside `ref`'s element, on Escape, or on the Android back
 * button/gesture. Components mounted only while open can leave `open` at its default.
 */
export function useOutsideClick(ref: RefObject<HTMLElement>, onOutside: () => void, open = true) {
  useCloseWatcher(open, onOutside);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside();
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOutside();
    };
    document.addEventListener('mousedown', onPointerDown);
    if (!hasCloseWatcher) document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [ref, onOutside, open]);
}
