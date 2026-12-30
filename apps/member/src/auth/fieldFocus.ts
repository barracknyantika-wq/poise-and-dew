import type { KeyboardEvent, RefObject } from 'react';

/** Keyboard Next: Enter on this field moves focus to `next` instead of submitting the form. */
export function focusNextOnEnter(
  e: KeyboardEvent<HTMLInputElement>,
  next: RefObject<HTMLInputElement | null>,
): void {
  if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
  e.preventDefault();
  next.current?.focus();
}
