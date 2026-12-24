import '@testing-library/jest-dom/vitest';

// jsdom has no matchMedia; motion and our hooks read it. Default: no reduced motion.
// Tests that need reduced motion mock `useReducedMotion` from 'motion/react'.
if (typeof window !== 'undefined' && !window.matchMedia) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

// jsdom does not implement scrolling; the app resets scroll on screen change.
if (typeof window !== 'undefined') {
  window.scrollTo = () => {};
}
