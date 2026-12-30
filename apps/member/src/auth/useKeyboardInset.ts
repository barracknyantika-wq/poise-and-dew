import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { Keyboard } from '@capacitor/keyboard';
import { useEffect, useState } from 'react';
import { useKeyboardOpen } from './useKeyboardOpen';

export interface KeyboardInset {
  /** True while the on-screen keyboard is open. */
  open: boolean;
  /**
   * How far the keyboard still overlaps the page (CSS px): its height minus however much the
   * WebView already shrank. Usually 0 on Android with resizeOnFullScreen; a safety net when a
   * phone does not resize the WebView.
   */
  inset: number;
}

/**
 * Keyboard state for the sign in sheet. On the phone the Keyboard plugin reports the real
 * height; in the browser and in tests the viewport and focus signals of useKeyboardOpen decide.
 */
export function useKeyboardInset(): KeyboardInset {
  const fallbackOpen = useKeyboardOpen();
  const [height, setHeight] = useState<number | null>(null);
  const [shrunk, setShrunk] = useState(0);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let cancelled = false;
    const handles: PluginListenerHandle[] = [];
    const keep = (h: PluginListenerHandle) => (cancelled ? void h.remove() : handles.push(h));
    void Keyboard.addListener('keyboardWillShow', (info) => setHeight(info.keyboardHeight)).then(
      keep,
    );
    void Keyboard.addListener('keyboardWillHide', () => setHeight(0)).then(keep);
    return () => {
      cancelled = true;
      handles.forEach((h) => void h.remove());
    };
  }, []);

  useEffect(() => {
    const vv = window.visualViewport;
    const read = () => vv?.height ?? window.innerHeight;
    let base = read();
    const check = () => {
      const h = read();
      base = Math.max(base, h);
      setShrunk(base - h);
    };
    const target: EventTarget = vv ?? window;
    target.addEventListener('resize', check);
    return () => target.removeEventListener('resize', check);
  }, []);

  const open = height === null ? fallbackOpen : height > 0;
  const inset = height ? Math.max(0, Math.round(height - shrunk)) : 0;
  return { open, inset };
}
