import type { Plan } from '../../account/api';

/** "KSh 1,500". */
export const formatKes = (amount: number) => `KSh ${amount.toLocaleString('en-KE')}`;

/** "KSh 1,500 a month", or "Price to be confirmed" while the plans table has no price. */
export function priceLine(plan: Plan): string {
  if (plan.key === 'essential' && plan.priceKesMonthly === null) return 'Free';
  return plan.priceKesMonthly === null
    ? 'Price to be confirmed'
    : `${formatKes(plan.priceKesMonthly)} a month`;
}

export interface Feature {
  label: string;
  /** Not on this plan: shown dimmed, with the plan that has it. */
  locked?: boolean;
}

/** The checklist, built from the plans table columns (there is no features column). */
export function planFeatures(plan: Plan): Feature[] {
  const features: Feature[] = [
    {
      label:
        plan.maxRoutineSteps === null
          ? 'Unlimited routine steps'
          : `Up to ${plan.maxRoutineSteps} routine steps`,
    },
    {
      label:
        plan.maxVisitsPerMonth === null
          ? 'Unlimited salon visits'
          : `Up to ${plan.maxVisitsPerMonth} salon visits a month`,
    },
    { label: 'Daily checklists and reminders' },
  ];
  if (plan.circlesAccess) features.push({ label: 'Community Lounge circles' });
  features.push(
    plan.careAccess
      ? { label: 'Care appointments' }
      : { label: 'Care appointments, Pro', locked: true },
  );
  return features;
}
