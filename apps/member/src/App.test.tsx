import { fireEvent, render, screen } from '@testing-library/react';
import App from './App';

describe('member app (Phase 0 port)', () => {
  it('renders the welcome intake with the brand name', () => {
    render(<App />);
    expect(screen.getAllByText('Poise and Dew').length).toBeGreaterThan(0);
  });

  it('opens the calendar from the navigation without Firebase', () => {
    render(<App />);
    fireEvent.click(screen.getAllByRole('button', { name: 'Calendar' })[0]!);
    expect(document.getElementById('poise-dew-calendar-section')).not.toBeNull();
  });
});
