import { act, renderHook } from '@testing-library/react';
import { useKeyboardOpen } from './useKeyboardOpen';

class FakeViewport extends EventTarget {
  height = 844;
}

describe('useKeyboardOpen', () => {
  let vv: FakeViewport;
  beforeEach(() => {
    vv = new FakeViewport();
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: vv });
  });
  afterEach(() => {
    Object.defineProperty(window, 'visualViewport', { configurable: true, value: undefined });
  });

  const resize = (height: number) =>
    act(() => {
      vv.height = height;
      vv.dispatchEvent(new Event('resize'));
    });

  it('is open while the visual viewport is shrunk by a keyboard', () => {
    const { result } = renderHook(() => useKeyboardOpen());
    expect(result.current).toBe(false);
    resize(500);
    expect(result.current).toBe(true);
    resize(844);
    expect(result.current).toBe(false);
  });

  it('ignores small changes such as a browser toolbar', () => {
    const { result } = renderHook(() => useKeyboardOpen());
    resize(780);
    expect(result.current).toBe(false);
  });

  describe('on a touch screen', () => {
    const realMatchMedia = window.matchMedia;
    beforeEach(() => {
      window.matchMedia = ((query: string) => ({
        ...realMatchMedia(query),
        matches: query === '(pointer: coarse)',
      })) as typeof window.matchMedia;
    });
    afterEach(() => {
      window.matchMedia = realMatchMedia;
      vi.useRealTimers();
    });

    it('opens when a tap focuses a field, stays open moving to the next, closes on leaving', () => {
      vi.useFakeTimers();
      const { result } = renderHook(() => useKeyboardOpen());
      const a = document.createElement('input');
      const b = document.createElement('input');
      document.body.append(a, b);
      act(() => {
        a.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        a.focus();
      });
      expect(result.current).toBe(true);
      act(() => {
        b.focus();
        vi.advanceTimersByTime(100);
      });
      expect(result.current).toBe(true);
      act(() => {
        b.blur();
        vi.advanceTimersByTime(100);
      });
      expect(result.current).toBe(false);
      a.remove();
      b.remove();
    });

    it('ignores a field focused by code (autofocus) without a tap', () => {
      const { result } = renderHook(() => useKeyboardOpen());
      const input = document.createElement('input');
      document.body.appendChild(input);
      act(() => input.focus());
      expect(result.current).toBe(false);
      input.remove();
    });
  });

  it('does not collapse for a mouse click into a field', () => {
    const { result } = renderHook(() => useKeyboardOpen());
    const input = document.createElement('input');
    document.body.appendChild(input);
    act(() => input.focus());
    expect(result.current).toBe(false);
    input.remove();
  });
});
