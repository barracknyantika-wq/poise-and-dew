import { Eye, EyeOff } from 'lucide-react';
import { m } from 'motion/react';
import { useId, useRef, useState, type InputHTMLAttributes, type ReactNode, type Ref } from 'react';
import { cn } from './cn';

/** Burgundy border plus a soft burgundy halo, shown whenever a field has focus. */
const focusGlow =
  'focus:outline-none focus:border-burgundy focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-burgundy)_18%,transparent)]';

const inputClass = cn(
  'peer block min-h-14 w-full rounded-[var(--radius-field)] border bg-surface px-4 pt-5 pb-1.5 text-[16px] text-plum',
  'transition-[border-color,box-shadow] duration-200 placeholder:text-transparent focus:placeholder:text-muted/60',
  focusGlow,
);

/**
 * Filled: always exactly 56 px (h-14, never min-h), no border, focus shown as an inset ring so
 * the box size never changes. The value sits under the floating label. scroll-mb keeps a focused
 * field clear of the pinned button when the keyboard is open.
 */
const filledClass = cn(
  'peer block h-14 w-full rounded-[18px] border-0 bg-pale-rose px-4 pt-[22px] pb-[6px] text-[16px] leading-[22px] text-plum',
  'scroll-mt-4 scroll-mb-28 transition-shadow duration-200 placeholder:text-transparent focus:placeholder:text-muted/60',
  'focus:outline-none focus:shadow-[inset_0_0_0_1.5px_var(--color-burgundy)]',
);

export interface TextFieldProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'onChange' | 'value' | 'className'
> {
  label: string;
  /**
   * outline (default): white field with a hairline border.
   * filled: the sign in look, a pale rose box of fixed 56 px height that never grows on focus,
   * with an optional leading icon and the label floating inside the same box.
   */
  variant?: 'outline' | 'filled';
  /** Icon at the start of a filled field (decorative). */
  leading?: ReactNode;
  inputRef?: Ref<HTMLInputElement>;
  /** Shown right under the box, above the hint or error (the password strength bar). */
  addon?: ReactNode;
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
  variant = 'outline',
  leading,
  inputRef,
  addon,
  ...rest
}: TextFieldProps) {
  const filled = variant === 'filled';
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
        {filled && leading && (
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none absolute start-4 top-1/2 flex -translate-y-1/2 [&>svg]:h-5 [&>svg]:w-5',
              focused || error ? 'text-burgundy' : 'text-muted',
            )}
          >
            {leading}
          </span>
        )}
        <input
          ref={inputRef}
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
          data-variant={variant}
          className={cn(
            filled ? filledClass : inputClass,
            filled
              ? error && 'shadow-[inset_0_0_0_1.5px_var(--color-burgundy)]'
              : error
                ? 'border-burgundy'
                : 'border-line',
            filled && leading ? 'ps-12' : null,
            trailing ? 'pe-14' : null,
          )}
          {...rest}
        />
        <label
          htmlFor={inputId}
          data-floating={floating || undefined}
          className={cn(
            'pointer-events-none absolute top-1/2 origin-[0_50%] -translate-y-1/2 text-[16px] leading-none whitespace-nowrap text-muted',
            'transition-[transform,color] duration-200 ease-out motion-reduce:transition-none',
            filled && leading ? 'start-12' : 'start-4',
            filled
              ? 'peer-autofill:-translate-y-[1.2rem] peer-autofill:scale-[0.75]'
              : 'peer-autofill:-translate-y-[1.15rem] peer-autofill:scale-[0.78]',
            floating &&
              (filled
                ? '-translate-y-[1.2rem] scale-[0.75]'
                : '-translate-y-[1.15rem] scale-[0.78]'),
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
      {addon}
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
          className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full text-muted transition-shadow focus:outline-none focus-visible:text-burgundy focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-burgundy)_18%,transparent)]"
        >
          {visible ? (
            <EyeOff className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
          ) : (
            <Eye className="h-5 w-5" strokeWidth={1.7} aria-hidden="true" />
          )}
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
