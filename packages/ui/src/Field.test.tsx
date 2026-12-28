import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { CodeInput, InlineAlert, PasswordField, TextField } from './Field';

describe('TextField', () => {
  it('is labelled and links its error', () => {
    render(
      <TextField label="Email" value="" onChange={() => {}} error="Please enter your email." />,
    );
    const input = screen.getByLabelText('Email');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription('Please enter your email.');
  });
});

describe('PasswordField', () => {
  it('shows and hides the password', () => {
    render(<PasswordField label="Password" value="secret12" onChange={() => {}} />);
    const input = screen.getByLabelText('Password');
    expect(input).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByRole('button', { name: 'Show password' }));
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Hide password' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

describe('CodeInput', () => {
  function Harness() {
    const [code, setCode] = useState('');
    return (
      <>
        <CodeInput label="Confirmation code" value={code} onChange={setCode} />
        <output data-testid="code">{code}</output>
      </>
    );
  }

  it('fills every box from a pasted code and ignores non-digits', () => {
    render(<Harness />);
    fireEvent.paste(screen.getByLabelText('Digit 1 of 6'), {
      clipboardData: { getData: () => '12 34-56' },
    });
    expect(screen.getByTestId('code')).toHaveTextContent('123456');
  });

  it('types digit by digit and backspaces', () => {
    render(<Harness />);
    fireEvent.change(screen.getByLabelText('Digit 1 of 6'), { target: { value: '4' } });
    fireEvent.change(screen.getByLabelText('Digit 2 of 6'), { target: { value: '2' } });
    expect(screen.getByTestId('code')).toHaveTextContent('42');
    fireEvent.keyDown(screen.getByLabelText('Digit 2 of 6'), { key: 'Backspace' });
    expect(screen.getByTestId('code')).toHaveTextContent('4');
    expect(screen.getByRole('group', { name: 'Confirmation code' })).toBeInTheDocument();
  });
});

describe('InlineAlert', () => {
  it('announces errors as alerts', () => {
    render(<InlineAlert tone="error">That code did not work.</InlineAlert>);
    expect(screen.getByRole('alert')).toHaveTextContent('That code did not work.');
  });
});
