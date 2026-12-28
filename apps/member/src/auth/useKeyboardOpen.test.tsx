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

  it('does not collapse for a mouse click into a field', () => {
    const { result } = renderHook(() => useKeyboardOpen());
    const input = document.createElement('input');
    document.body.appendChild(input);
    act(() => input.focus());
    expect(result.current).toBe(false);
    input.remove();
  });
});
