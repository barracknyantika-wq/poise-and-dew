import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { BottomNav } from './BottomNav';
import { Button } from './Button';
import { Chip } from './Chip';
import { Segmented } from './Segmented';
import { Sheet } from './Sheet';
import { Switch } from './Switch';
import { TickCircle } from './TickCircle';
import { RoundCheck } from './RoundCheck';

function ControlledSwitch() {
  const [on, setOn] = useState(false);
  return <Switch checked={on} onChange={setOn} label="Visit reminders" />;
}

describe('Switch', () => {
  it('is a named switch that toggles aria-checked', () => {
    render(<ControlledSwitch />);
    const sw = screen.getByRole('switch', { name: 'Visit reminders' });
    expect(sw).toHaveAttribute('aria-checked', 'false');
    fireEvent.click(sw);
    expect(sw).toHaveAttribute('aria-checked', 'true');
  });

  it('meets the 48 px touch target', () => {
    render(<ControlledSwitch />);
    expect(screen.getByRole('switch').className).toMatch(/h-12/);
  });
});

describe('TickCircle', () => {
  it('is a named checkbox', () => {
    const onChange = vi.fn();
    render(<TickCircle checked={false} onChange={onChange} label="SPF 30+" />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'SPF 30+' }));
    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('draws the 22 px design tick inside a 44 px target, filled only when on', () => {
    const { rerender } = render(<TickCircle checked={false} onChange={() => {}} label="SPF 30+" />);
    const box = screen.getByRole('checkbox', { name: 'SPF 30+' });
    expect(box).toHaveClass('h-11', 'w-11');
    const dot = box.querySelector('[data-tick-dot]');
    expect(dot).toHaveClass('h-[22px]', 'w-[22px]');
    expect(dot?.querySelector('.border-tick-border')).not.toBeNull();
    expect(box.querySelector('[data-tick-on]')).toBeNull();
    rerender(<TickCircle checked onChange={() => {}} label="SPF 30+" />);
    expect(box).toHaveAttribute('aria-checked', 'true');
    expect(box.querySelector('[data-tick-on]')).toHaveClass('bg-burgundy');
  });
});

function ControlledRoundCheck() {
  const [on, setOn] = useState(false);
  return (
    <RoundCheck checked={on} onChange={setOn}>
      I agree to the community rules
    </RoundCheck>
  );
}

describe('RoundCheck', () => {
  it('is a native checkbox named by its label that toggles its checked state', () => {
    render(<ControlledRoundCheck />);
    const box = screen.getByRole('checkbox', { name: 'I agree to the community rules' });
    expect(box.tagName).toBe('INPUT');
    expect(box).not.toBeChecked();
    fireEvent.click(box);
    expect(box).toBeChecked();
    expect(box.parentElement?.querySelector('[data-tick-on]')).not.toBeNull();
    fireEvent.click(screen.getByText('I agree to the community rules'));
    expect(box).not.toBeChecked();
  });

  it('gives the tick a 44 px touch target with the round design tick', () => {
    render(<ControlledRoundCheck />);
    const box = screen.getByRole('checkbox');
    expect(box.parentElement).toHaveClass('h-11', 'w-11');
    expect(box.parentElement?.querySelector('[data-tick-dot]')).toHaveClass('h-[22px]');
  });
});

describe('Button and Chip', () => {
  it('button defaults to type=button', () => {
    render(<Button>Continue</Button>);
    expect(screen.getByRole('button', { name: 'Continue' })).toHaveAttribute('type', 'button');
  });

  it('selectable chip exposes aria-pressed', () => {
    const onToggle = vi.fn();
    render(
      <Chip selected onToggle={onToggle}>
        Gel nails
      </Chip>,
    );
    const chip = screen.getByRole('button', { name: 'Gel nails' });
    expect(chip).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(chip);
    expect(onToggle).toHaveBeenCalledWith(false);
  });
});

describe('Segmented', () => {
  it('marks the selected tab', () => {
    const onChange = vi.fn();
    render(
      <Segmented
        label="Routine time"
        value="morning"
        onChange={onChange}
        options={[
          { value: 'morning', label: 'Morning' },
          { value: 'evening', label: 'Evening' },
        ]}
      />,
    );
    expect(screen.getByRole('tab', { name: 'Morning' })).toHaveAttribute('aria-selected', 'true');
    fireEvent.click(screen.getByRole('tab', { name: 'Evening' }));
    expect(onChange).toHaveBeenCalledWith('evening');
  });
});

describe('BottomNav', () => {
  it('marks the current tab and reports selection', () => {
    const onSelect = vi.fn();
    render(
      <BottomNav
        active="today"
        onSelect={onSelect}
        items={[
          { id: 'today', label: 'Today', icon: () => null },
          { id: 'calendar', label: 'Calendar', icon: () => null },
        ]}
      />,
    );
    expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('button', { name: 'Calendar' })).not.toHaveAttribute('aria-current');
    fireEvent.click(screen.getByRole('button', { name: 'Calendar' }));
    expect(onSelect).toHaveBeenCalledWith('calendar');
  });
});

describe('Sheet', () => {
  function Harness() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Add a visit
        </button>
        <Sheet open={open} onClose={() => setOpen(false)} title="New visit">
          <button type="button">First</button>
          <button type="button">Last</button>
        </Sheet>
      </>
    );
  }

  it('opens as a labelled modal dialog, moves focus in, and closes on Escape', async () => {
    render(<Harness />);
    const opener = screen.getByRole('button', { name: 'Add a visit' });
    opener.focus(); // browsers focus a clicked button; jsdom does not
    fireEvent.click(opener);
    const dialog = screen.getByRole('dialog', { name: 'New visit' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(screen.getByRole('button', { name: 'First' })).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(screen.getByRole('button', { name: 'Last' })).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByRole('button', { name: 'Add a visit' })).toHaveFocus();
  });
});
