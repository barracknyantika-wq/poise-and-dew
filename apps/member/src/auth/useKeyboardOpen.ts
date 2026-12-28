import { useEffect, useState } from 'react';

/** How much the viewport must shrink before we call it a keyboard (px). */
export const KEYBOARD_THRESHOLD = 150;

const isTextField = (el: Element | null) =>
  el instanceof HTMLTextAreaElement ||
  (el instanceof HTMLInputElement &&
    !['button', 'checkbox', 'radio', 'submit', 'reset', 'range'].includes(el.type));

/**
 * True while the on-screen keyboard is (very likely) open.
 *
 * Primary signal: the visual viewport shrinks by more than the threshold
 * (Android resizes the WebView, or the browser shrinks the visual viewport).
 * Fallback for touch screens where the WebView does not resize (edge-to-edge
 * on new Android): a text field has focus. Desktop pointers use only the
 * viewport signal, so clicking a field with a mouse does not collapse anything.
 */
export function useKeyboardOpen(threshold = KEYBOARD_THRESHOLD): boolean {
  const [shrunk, setShrunk] = useState(false);
  const [fieldFocused, setFieldFocused] = useState(false);
  const [coarse] = useState(
    () => typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches,
  );

  useEffect(() => {
    const vv = window.visualViewport;
    const height = () => vv?.height ?? window.innerHeight;
    let base = height();
    const check = () => {
      const h = height();
      base = Math.max(base, h);
      setShrunk(base - h > threshold);
    };
    const resetBase = () => {
      base = height();
      check();
    };
    const target: EventTarget = vv ?? window;
    target.addEventListener('resize', check);
    window.addEventListener('orientationchange', resetBase);
    return () => {
      target.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', resetBase);
    };
  }, [threshold]);

  useEffect(() => {
    if (!coarse) return;
    const onIn = (e: FocusEvent) => setFieldFocused(isTextField(e.target as Element));
    const onOut = () => setFieldFocused(false);
    document.addEventListener('focusin', onIn);
    document.addEventListener('focusout', onOut);
    return () => {
      document.removeEventListener('focusin', onIn);
      document.removeEventListener('focusout', onOut);
    };
  }, [coarse]);

  return shrunk || fieldFocused;
}
