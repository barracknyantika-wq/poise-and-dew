import { render, screen } from '@testing-library/react';
import { App } from './App';

describe('admin placeholder', () => {
  it('shows the brand name', () => {
    render(<App />);
    expect(screen.getByRole('heading', { name: 'Poise and Dew' })).toBeInTheDocument();
  });
});
