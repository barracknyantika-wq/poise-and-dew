import { fireEvent, render, screen, within } from '@testing-library/react';
import App from '../App';
import { markSplashShown } from '../app/splash';
import { signedIn } from '../test/services';

beforeEach(() => {
  markSplashShown();
  window.history.replaceState(null, '', '/');
});

const forYou = () => screen.findByRole('region', { name: 'For you' });

describe('For you cards on Today', () => {
  it('shows the cards the rules engine chose from her answers', async () => {
    render(<App services={signedIn()} />);
    const section = await forYou();
    const cards = within(section).getAllByRole('article');
    expect(cards).toHaveLength(3);
    expect(cards[0]).toHaveAccessibleName('1 of 3: Sunday deep moisture mask');
    expect(within(cards[0]!).getByText('For your hair')).toBeInTheDocument();
    expect(
      within(cards[0]!).getByText(
        'Because you told us your hair is coily and loses moisture quickly.',
      ),
    ).toBeInTheDocument();
    expect(within(cards[0]!).getByText('20 min')).toBeInTheDocument();
    expect(within(cards[0]!).getByText('Weekly')).toBeInTheDocument();
    expect(cards[1]).toHaveAccessibleName('2 of 3: SPF before you step out');
    expect(within(cards[1]!).getByText('Daily')).toBeInTheDocument();
  });

  it('page dots follow the scroll and move the row', async () => {
    render(<App services={signedIn()} />);
    const section = await forYou();
    const dots = within(section).getAllByRole('button', { name: /Show suggestion/ });
    expect(dots).toHaveLength(3);
    expect(dots[0]).toHaveAttribute('aria-current', 'true');

    const row = screen.getByTestId('for-you-row');
    Object.defineProperty(row, 'scrollLeft', { value: 304, configurable: true });
    fireEvent.scroll(row);
    expect(dots[1]).toHaveAttribute('aria-current', 'true');
    expect(dots[0]).not.toHaveAttribute('aria-current');

    fireEvent.click(dots[2]!);
    expect(dots[2]).toHaveAttribute('aria-current', 'true');
  });

  it('adds the step to her Sunday routine, once', async () => {
    render(<App services={signedIn()} />);
    const section = await forYou();
    const add = within(section).getByRole('button', {
      name: 'Add to Sunday routine: Sunday deep moisture mask',
    });
    fireEvent.click(add);
    const added = within(section).getByRole('button', { name: 'Sunday deep moisture mask added' });
    expect(added).toBeDisabled();
    expect(added).toHaveTextContent('Added');

    const nav = screen.getByRole('navigation', { name: 'Main' });
    fireEvent.click(within(nav).getByRole('button', { name: 'Routines' }));
    await screen.findByRole('heading', { name: 'Routines' });
    fireEvent.click(screen.getByRole('tab', { name: 'Weekly' }));
    expect(await screen.findAllByText('Deep moisture mask')).toHaveLength(1);

    // Back on Today, the added suggestion is no longer offered.
    fireEvent.click(within(nav).getByRole('button', { name: 'Today' }));
    const again = await forYou();
    expect(within(again).getAllByRole('article')).toHaveLength(2);
    expect(within(again).queryByText('Sunday deep moisture mask')).toBeNull();
  });
});
