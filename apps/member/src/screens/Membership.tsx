import { cn, Stagger, StaggerItem } from '@poise/ui';
import { m } from 'motion/react';
import { useState } from 'react';
import { SAMPLE_PLANS } from '../sample/data';
import { Eyebrow, Screen, ScreenTitle } from './parts';

type PlanId = (typeof SAMPLE_PLANS)[number]['id'];
type PayWith = 'mpesa' | 'card';

/**
 * Static shell. No payment fields and no payment action here: payment happens through
 * Paystack (hosted form / M-Pesa prompt) and is confirmed only by the server webhook (task 4.3).
 */
export function Membership({ onBack }: { onBack: () => void }) {
  const [plan, setPlan] = useState<PlanId>('member');
  const [payWith, setPayWith] = useState<PayWith>('mpesa');

  return (
    <Screen>
      <button
        type="button"
        onClick={onBack}
        className="-ms-3 -mt-4 flex min-h-11 cursor-pointer items-center gap-1 px-3 text-[15px] font-semibold text-burgundy"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
          <path
            d="M15 6l-6 6 6 6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        Me
      </button>
      <ScreenTitle>Membership</ScreenTitle>
      <p className="mt-1.5 text-[14.5px] text-muted">Choose the plan that fits your routine.</p>

      <div role="radiogroup" aria-label="Plan" className="mt-5">
        <Stagger className="space-y-3">
          {SAMPLE_PLANS.map((p) => {
            const selected = plan === p.id;
            return (
              <StaggerItem key={p.id}>
                <m.button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setPlan(p.id)}
                  whileTap={{ scale: 0.98 }}
                  className="relative block w-full cursor-pointer overflow-hidden rounded-[var(--radius-card)] border border-line bg-[image:var(--gradient-card)] px-[18px] py-4 text-start shadow-card"
                >
                  <m.span
                    aria-hidden="true"
                    className="absolute inset-0 bg-burgundy"
                    initial={false}
                    animate={{ opacity: selected ? 1 : 0 }}
                    transition={{ duration: 0.25 }}
                  />
                  <span className="relative flex items-start justify-between gap-3">
                    <span
                      className={cn(
                        'font-serif text-[26px] leading-tight',
                        selected ? 'text-surface' : 'text-plum',
                      )}
                    >
                      {p.name}
                    </span>
                    {'popular' in p && (
                      <span
                        className={cn(
                          'mt-1 rounded-full px-3 py-1 text-[12px] font-semibold',
                          selected ? 'bg-surface text-burgundy' : 'bg-pale-rose text-burgundy',
                        )}
                      >
                        Most popular
                      </span>
                    )}
                  </span>
                  <span
                    className={cn(
                      'relative mt-0.5 block text-[15px] font-semibold',
                      selected ? 'text-surface' : 'text-plum',
                    )}
                  >
                    {p.price}
                  </span>
                  <span
                    className={cn(
                      'relative mt-0.5 block text-[13.5px]',
                      selected ? 'text-surface/90' : 'text-muted',
                    )}
                  >
                    {p.detail}
                  </span>
                </m.button>
              </StaggerItem>
            );
          })}
        </Stagger>
      </div>

      <Eyebrow className="mt-6 mb-2">Pay with</Eyebrow>
      <div role="radiogroup" aria-label="Pay with" className="grid grid-cols-2 gap-3">
        {(
          [
            { id: 'mpesa', label: 'M-Pesa' },
            { id: 'card', label: 'Card' },
          ] as const
        ).map((opt) => {
          const selected = payWith === opt.id;
          return (
            <m.button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setPayWith(opt.id)}
              whileTap={{ scale: 0.97 }}
              className="relative min-h-12 cursor-pointer overflow-hidden rounded-[var(--radius-field)] border border-burgundy bg-surface text-[16px] font-semibold"
            >
              <m.span
                aria-hidden="true"
                className="absolute inset-0 bg-burgundy"
                initial={false}
                animate={{ opacity: selected ? 1 : 0 }}
                transition={{ duration: 0.2 }}
              />
              <span className={cn('relative', selected ? 'text-surface' : 'text-burgundy')}>
                {opt.label}
              </span>
            </m.button>
          );
        })}
      </div>
      <p className="mt-3 text-[13px] leading-relaxed text-muted">
        Cards renew automatically. M-Pesa members get a renewal prompt on their phone.
      </p>
    </Screen>
  );
}
