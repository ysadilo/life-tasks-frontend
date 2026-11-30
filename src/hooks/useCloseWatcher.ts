import { useEffect, useRef } from 'react';

/** The browser's CloseWatcher (Chromium 120+); TypeScript's DOM lib doesn't declare it yet. */
interface CloseWatcher {
  onclose: (() => void) | null;
  destroy(): void;
}
const CloseWatcherCtor = (window as Window & { CloseWatcher?: new () => CloseWatcher }).CloseWatcher;

/**
 * Where true, the browser routes Escape and the Android back button/gesture to the newest open layer
 * (see `useCloseWatcher`), so popups skip their own Escape handlers. Safari and Firefox: false.
 */
export const hasCloseWatcher = CloseWatcherCtor !== undefined;

/**
 * While `open`, Escape or Android back calls `onClose` instead of navigating. Layers stack: the most
 * recently opened one (a menu inside a sheet, a native <dialog> over a panel) closes first.
 * No-op where CloseWatcher is missing; iPhone has no back button, and Escape falls back to the caller's handler.
 */
export function useCloseWatcher(open: boolean, onClose: () => void) {
  // A ref, so a new inline onClose doesn't recreate the watcher and move it above layers opened later.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!open || !CloseWatcherCtor) return;
    const watcher = new CloseWatcherCtor();
    watcher.onclose = () => onCloseRef.current();
    return () => watcher.destroy();
  }, [open]);
}
