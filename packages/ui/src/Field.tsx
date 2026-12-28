import { m } from 'motion/react';
import { useId, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from './cn';

/** Burgundy border plus a soft burgundy halo, shown whenever a field has focus. */
const focusGlow =
  'focus:outline-none focus:border-burgundy focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-burgundy)_18%,transparent)]';

const inputClass = cn(
  'peer block min-h-14 w-full rounded-[var(--radius-field)] border bg-surface px-4 pt-5 pb-1.5 text-[16px] text-plum',
  'transition-[border-color,box-shadow] duration-200 placeholder:text-transparent focus:placeholder:text-muted/60',
  focusGlow,
);

export interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'onChange' | 'value' | 'className'
> {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string | null;
  hint?: string;
  trailing?: ReactNode;
  className?: string;
}

/**
 * Large soft input with a floating label: the label sits inside the field and
 * floats up when it has focus or a value. Errors are announced and linked.
 */
export function TextField({
  label,
  value,
  onChange,
  error,
  hint,
  trailing,
  className,
  id,
  onFocus,
  onBlur,
  ...rest
}: TextFieldProps) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const [focused, setFocused] = useState(false);
  const floating = focused || value !== '';
  const describedBy =
    [hint ? hintId : null, error ? errorId : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className={className}>
      <div className="relative">
        <input
          id={inputId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            inputClass,
            error ? 'border-burgundy' : 'border-line',
            trailing ? 'pe-14' : null,
          )}
          {...rest}
        />
        <label
          htmlFor={inputId}
          data-floating={floating || undefined}
          className={cn(
            'pointer-events-none absolute start-4 top-1/2 origin-[0_50%] -translate-y-1/2 text-[16px] text-muted',
            'transition-[transform,color] duration-200 ease-out motion-reduce:transition-none',
            'peer-autofill:-translate-y-[1.15rem] peer-autofill:scale-[0.78]',
            floating && '-translate-y-[1.15rem] scale-[0.78]',
            focused && 'text-burgundy',
            error && 'text-burgundy',
          )}
        >
          {label}
        </label>
        {trailing && (
          <div className="absolute inset-y-0 end-0 flex items-center pe-1.5">{trailing}</div>
        )}
      </div>
      {hint && !error && (
        <p id={hintId} className="type-meta mt-1.5 ps-1 text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="type-meta mt-1.5 ps-1 text-burgundy">
          {error}
        </p>
      )}
    </div>
  );
}

/** Password with a show/hide toggle (44 px target). */
export function PasswordField(props: Omit<TextFieldProps, 'type' | 'trailing'>) {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible((v) => !v)}
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-muted transition-shadow focus:outline-none focus-visible:text-burgundy focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-burgundy)_18%,transparent)]"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
            <path
              d="M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12Z"
              stroke="currentColor"
              strokeWidth="1.7"
            />
            <circle cx="12" cy="12" r="2.8" stroke="currentColor" strokeWidth="1.7" />
            {!visible && (
              <path d="M4 4l16 16" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
            )}
          </svg>
        </button>
      }
    />
  );
}

export interface CodeInputProps {
  value: string;
  onChange: (value: string) => void;
  length?: number;
  label: string;
  error?: string | null;
  autoFocus?: boolean;
}

/** One box per digit. Typing moves on, backspace moves back, a pasted code fills every box. */
export function CodeInput({
  value,
  onChange,
  length = 6,
  label,
  error,
  autoFocus,
}: CodeInputProps) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const errorId = useId();
  const digits = Array.from({ length }, (_, i) => value[i] ?? '');

  function setFrom(index: number, raw: string) {
    const clean = raw.replace(/\D/g, '');
    if (!clean) return;
    const next = (value.slice(0, index) + clean).slice(0, length);
    onChange(next);
    refs.current[Math.min(next.length, length - 1)]?.focus();
  }

  return (
    <div>
      <div
        role="group"
        aria-label={label}
        aria-describedby={error ? errorId : undefined}
        className="flex justify-between gap-2"
      >
        {digits.map((digit, i) => (
          <m.input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            value={digit}
            inputMode="numeric"
            autoComplete={i === 0 ? 'one-time-code' : 'off'}
            aria-label={`Digit ${i + 1} of ${length}`}
            aria-invalid={error ? true : undefined}
            maxLength={length}
            autoFocus={autoFocus && i === 0}
            animate={{ scale: digit ? [1, 1.06, 1] : 1 }}
            transition={{ duration: 0.18 }}
            onChange={(e) => setFrom(i, e.target.value)}
            onPaste={(e) => {
              e.preventDefault();
              setFrom(0, e.clipboardData.getData('text'));
            }}
            onKeyDown={(e) => {
              if (e.key === 'Backspace' && !digit && i > 0) {
                onChange(value.slice(0, i - 1));
                refs.current[i - 1]?.focus();
              } else if (e.key === 'Backspace' && digit) {
                onChange(value.slice(0, i));
              }
            }}
            className={cn(
              'h-14 w-full min-w-0 rounded-[var(--radius-field)] border bg-surface text-center font-serif text-[26px] text-burgundy transition-[border-color,box-shadow] duration-200',
              focusGlow,
              error ? 'border-burgundy' : 'border-line',
            )}
          />
        ))}
      </div>
      {error && (
        <p id={errorId} className="type-meta mt-2 text-burgundy">
          {error}
        </p>
      )}
    </div>
  );
}

/** A short message in the flow of a form. */
export function InlineAlert({
  tone = 'info',
  children,
  className,
}: {
  tone?: 'error' | 'info' | 'success';
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      role={tone === 'error' ? 'alert' : 'status'}
      className={cn(
        'type-meta rounded-[var(--radius-field)] border px-4 py-3 text-[14px]',
        tone === 'error' && 'border-burgundy/30 bg-pale-rose text-burgundy',
        tone === 'info' && 'border-line bg-surface text-plum',
        tone === 'success' &&
          'border-sage/30 bg-[color-mix(in_srgb,var(--color-sage)_10%,var(--color-surface))] text-[color-mix(in_srgb,var(--color-sage)_55%,var(--color-plum))]',
        className,
      )}
    >
      {children}
    </div>
  );
}
