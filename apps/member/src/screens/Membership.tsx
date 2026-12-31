import { Button, cn, NAV_CLEARANCE, Segmented } from '@poise/ui';
import type { PaidPlanKey } from '@poise/shared';
import { Check, Lock } from 'lucide-react';
import { useState } from 'react';
import { useLoad } from '../account/AccountProvider';
import {
  currentPlan,
  loadPlans,
  loadSubscription,
  SEEDED_PLANS,
  type PlanKey,
} from '../account/api';
import { CheckoutSheet } from './membership/CheckoutSheet';
import { planFeatures, priceLine } from './membership/plans';
import { BackButton, Screen, ScreenTitle } from './parts';

const PLAN_ORDER: PlanKey[] = ['essential', 'member', 'pro'];

/**
 * Me > Membership (task 1.10). Plans and prices come from the plans table; a null price reads
 * "Price to be confirmed". Choosing a paid plan opens the Checkout sheet. Payment is confirmed
 * only by the server webhook (Phase 4), never here.
 */
export function Membership({ onBack, now }: { onBack: () => void; now: Date }) {
  const plansState = useLoad(loadPlans);
  const subState = useLoad(loadSubscription);
  const plans =
    plansState.status === 'ready' && plansState.value.length > 0 ? plansState.value : SEEDED_PLANS;
  const current: PlanKey =
    subState.status === 'ready' ? currentPlan(subState.value, now) : 'essential';
  const [picked, setPicked] = useState<PlanKey | null>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);

  // Open on the next plan up from hers, so the first view shows something to choose.
  const selected = picked ?? (current === 'essential' ? 'member' : current);
  const plan = plans.find((p) => p.key === selected) ?? SEEDED_PLANS[1];
  const isCurrent = plan.key === current;
  const canChoose = !isCurrent && plan.key !== 'essential';

  return (
    <Screen>
      <BackButton label="Me" onClick={onBack} />
      <ScreenTitle>Membership</ScreenTitle>
      <p className="mt-1.5 text-[14.5px] text-muted">Choose the plan that fits your routine.</p>

      <Segmented
        className="mt-5"
        label="Plan"
        size="lg"
        value={plan.key}
        onChange={setPicked}
        options={PLAN_ORDER.map((key) => ({
          value: key,
          label: plans.find((p) => p.key === key)?.name ?? key,
        }))}
      />

      <section
        aria-label={`${plan.name} plan`}
        className="mt-5 overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface shadow-card"
      >
        {/* TODO(paula): licensed stock photo per plan goes here. No AI images. */}
        <div
          data-todo="stock-photo"
          aria-hidden="true"
          className="aspect-[2/1] w-full bg-[linear-gradient(135deg,var(--color-rose)_0%,var(--color-pale-rose)_55%,var(--color-blush)_100%)]"
        />
        <div className="px-5 pt-4 pb-5">
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-serif text-[30px] leading-tight font-semibold text-plum">
              {plan.name}
            </h2>
            {isCurrent && (
              <span className="mt-1.5 rounded-full bg-pale-rose px-3 py-1 text-[12px] font-semibold text-burgundy">
                Your plan
              </span>
            )}
          </div>
          <p data-testid="plan-price" className="mt-0.5 text-[16px] font-semibold text-burgundy">
            {priceLine(plan)}
          </p>
          <ul aria-label="What you get" className="mt-4 space-y-2.5">
            {planFeatures(plan).map((f) => (
              <li
                key={f.label}
                data-locked={f.locked ? 'true' : undefined}
                className={cn(
                  'flex items-center gap-3 text-[15px]',
                  f.locked ? 'text-muted opacity-60' : 'text-plum',
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
                    f.locked ? 'bg-line text-muted' : 'bg-burgundy text-surface',
                  )}
                >
                  {f.locked ? (
                    <Lock className="h-3.5 w-3.5" strokeWidth={2} />
                  ) : (
                    <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
                  )}
                </span>
                {f.label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Pinned above the floating nav; solid, with a short fade so the list slides under it. */}
      <div
        className="sticky -mx-6 mt-5 bg-blush px-6 pt-2 pb-2"
        style={{ bottom: `calc(${NAV_CLEARANCE} - 16px)` }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-6 h-6 bg-gradient-to-t from-blush to-transparent"
        />
        {canChoose ? (
          <>
            <p className="type-meta text-center text-muted">Pay with M-Pesa or Card</p>
            <Button className="mt-2 min-h-12 w-full" onClick={() => setCheckoutOpen(true)}>
              Choose {plan.name}
            </Button>
          </>
        ) : (
          <p className="type-meta text-center font-semibold text-plum">
            {isCurrent ? 'This is your plan.' : 'Essential is free, nothing to pay.'}
          </p>
        )}
        <p className="type-meta mt-2 text-center text-muted">
          Monthly, stop any time. We remind you 5, 3 and 0 days before it ends.
        </p>
      </div>

      {canChoose && (
        <CheckoutSheet
          open={checkoutOpen}
          onClose={() => setCheckoutOpen(false)}
          plan={plan.key as PaidPlanKey}
          planName={plan.name}
          price={plan.priceKesMonthly}
        />
      )}
    </Screen>
  );
}
