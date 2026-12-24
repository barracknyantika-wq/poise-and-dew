import { fireEvent, render, screen } from '@testing-library/react';
import { CountUp } from './CountUp';
import { ListGroup, ListRow } from './ListGroup';

describe('CountUp', () => {
  it('gives screen readers the final value', () => {
    render(<CountUp value={48} />);
    expect(screen.getByText('48', { selector: '.sr-only' })).toBeInTheDocument();
  });
});

describe('ListRow', () => {
  it('pressable rows are buttons; rows with a control are not', () => {
    const onPress = vi.fn();
    render(
      <ListGroup title="Account">
        <ListRow label="Payment history" onPress={onPress} />
        <ListRow label="Notifications" trailing={<input aria-label="toggle" type="checkbox" />} />
      </ListGroup>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Payment history' }));
    expect(onPress).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: /Notifications/ })).toBeNull();
    expect(screen.getByRole('region', { name: 'Account' })).toBeInTheDocument();
  });
});
