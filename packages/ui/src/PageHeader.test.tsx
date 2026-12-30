import { act, fireEvent, render, screen } from '@testing-library/react';
import { HeaderAvatar, HeaderBell, PageHeader, ProgressRing } from './PageHeader';

type Callback = (entries: Array<{ isIntersecting: boolean }>) => void;
let observed: Callback | null = null;

beforeEach(() => {
  observed = null;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: Callback) {
        observed = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

describe('PageHeader', () => {
  it('renders the title as the page heading, the subtitle and the actions', () => {
    render(
      <PageHeader
        title="Routines"
        subtitle="3 of 4 done this morning"
        actions={<button type="button">Act</button>}
      />,
    );
    const h1 = screen.getByRole('heading', { level: 1, name: 'Routines' });
    expect(h1).toHaveClass('text-[30px]', 'truncate', 'whitespace-nowrap');
    const subtitle = screen.getByText('3 of 4 done this morning');
    expect(subtitle).toHaveClass('truncate', 'whitespace-nowrap');
    expect(screen.getByRole('button', { name: 'Act' })).toBeInTheDocument();
  });

  it('starts at the safe area plus 12 px and sticks to the top', () => {
    render(<PageHeader title="Me" />);
    const header = screen.getByTestId('page-header');
    expect(header).toHaveClass('sticky', 'top-0');
    expect(header.style.paddingTop).toBe('calc(env(safe-area-inset-top) + 12px)');
  });

  it('collapses once she scrolls: 20 px title, subtitle hidden', () => {
    render(<PageHeader title="Calendar" subtitle="3 visits this month" />);
    const header = screen.getByTestId('page-header');
    expect(header).not.toHaveAttribute('data-collapsed');
    act(() => observed?.([{ isIntersecting: false }]));
    expect(header).toHaveAttribute('data-collapsed', 'true');
    expect(screen.getByRole('heading', { level: 1 })).toHaveClass('text-[20px]');
    expect(screen.getByText('3 visits this month')).toHaveClass('hidden');
    act(() => observed?.([{ isIntersecting: true }]));
    expect(header).not.toHaveAttribute('data-collapsed');
  });

  it('can announce title changes and can sit on a page without side padding', () => {
    render(<PageHeader title="January 2027" titleLive bleed={false} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveAttribute('aria-live', 'polite');
    expect(screen.getByTestId('page-header')).not.toHaveClass('-mx-6');
  });
});

describe('PageHeader fitTitle', () => {
  // jsdom has no layout: pretend the text is 8 px wide per pixel of font size, in a 200 px box.
  const proto = HTMLElement.prototype;
  beforeEach(() => {
    vi.spyOn(proto, 'scrollWidth', 'get').mockImplementation(function (this: HTMLElement) {
      return (parseFloat(this.style.fontSize) || 30) * 8;
    });
    vi.spyOn(proto, 'clientWidth', 'get').mockReturnValue(200);
  });
  afterEach(() => vi.restoreAllMocks());

  it('steps a long title down until it fits, never under 22 px', () => {
    const { rerender } = render(<PageHeader fitTitle title="Good morning, Amara" />);
    expect(screen.getByRole('heading', { level: 1 }).style.fontSize).toBe('25px');
    vi.spyOn(proto, 'clientWidth', 'get').mockReturnValue(100);
    rerender(<PageHeader fitTitle title="Good afternoon, Amara" />);
    expect(screen.getByRole('heading', { level: 1 }).style.fontSize).toBe('22px');
  });

  it('leaves other titles at the class size', () => {
    render(<PageHeader title="Good morning, Amara" />);
    expect(screen.getByRole('heading', { level: 1 }).style.fontSize).toBe('');
  });
});

describe('header actions', () => {
  it('bell: names the due dot and opens reminders', () => {
    const onPress = vi.fn();
    render(<HeaderBell due onPress={onPress} />);
    fireEvent.click(screen.getByRole('button', { name: 'Reminders, something is due today' }));
    expect(onPress).toHaveBeenCalled();
    expect(screen.getByTestId('reminder-dot')).toBeInTheDocument();
  });

  it('avatar: a photo, else the initial, in a 44 px target that opens Me', () => {
    const onPress = vi.fn();
    const { rerender } = render(<HeaderAvatar name="Amara" photo="/a.webp" onPress={onPress} />);
    const button = screen.getByRole('button', { name: 'Open Me' });
    expect(button).toHaveClass('h-11', 'w-11');
    expect(button.querySelector('img')).toHaveAttribute('src', '/a.webp');
    rerender(<HeaderAvatar name="wanjiru" onPress={onPress} />);
    expect(screen.getByRole('button', { name: 'Open Me' })).toHaveTextContent('W');
    fireEvent.click(screen.getByRole('button', { name: 'Open Me' }));
    expect(onPress).toHaveBeenCalled();
  });

  it('progress ring: share of steps, with a spoken label, safe with no steps', () => {
    const { rerender } = render(<ProgressRing done={3} total={4} label="3 of 4 done" />);
    expect(screen.getByRole('img', { name: '3 of 4 done' })).toHaveAttribute('data-share', '0.75');
    rerender(<ProgressRing done={0} total={0} label="No steps" />);
    expect(screen.getByRole('img', { name: 'No steps' })).toHaveAttribute('data-share', '0.00');
  });
});
