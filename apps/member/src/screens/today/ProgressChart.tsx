import { Card } from '@poise/ui';
import type { HistoryDay } from '../../planner/derive';
import { Eyebrow } from '../parts';

const W = 300;
const H = 110;

/** A simple 30 day bar chart of the share of steps ticked each day, drawn from the data. */
export function ProgressChart({ days, streakDays }: { days: HistoryDay[]; streakDays: number }) {
  const last30 = days.slice(-30);
  const fractions = last30.map((d) => (d.due > 0 ? d.done / d.due : 0));
  const average = fractions.length
    ? Math.round((fractions.reduce((a, b) => a + b, 0) / fractions.length) * 100)
    : 0;
  const gap = 3;
  const barW = (W - gap * (last30.length - 1)) / Math.max(1, last30.length);

  return (
    <Card className="px-5 py-4">
      <div className="flex items-baseline justify-between">
        <Eyebrow>Last 30 days</Eyebrow>
        <p className="text-[13px] text-muted">
          <span className="font-semibold text-burgundy">{streakDays} day</span> streak
        </p>
      </div>
      <p className="type-numeral mt-1 text-[34px] text-burgundy">
        {average}%
        <span className="ms-1.5 font-sans text-[13px] text-muted">of steps, on average</span>
      </p>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="mt-3 h-28 w-full"
        role="img"
        aria-label={`Steps done each day for the last 30 days, ${average} percent on average`}
        preserveAspectRatio="none"
      >
        {fractions.map((f, i) => {
          const h = Math.max(3, f * (H - 4));
          const today = i === fractions.length - 1;
          return (
            <rect
              key={last30[i]!.date}
              data-bar=""
              x={i * (barW + gap)}
              y={H - h}
              width={barW}
              height={h}
              rx={Math.min(3, barW / 2)}
              fill={
                today
                  ? 'var(--color-burgundy)'
                  : 'color-mix(in srgb, var(--color-burgundy) 38%, var(--color-rose))'
              }
            />
          );
        })}
      </svg>
      <div className="mt-1 flex justify-between text-[11px] text-muted" aria-hidden="true">
        <span>30 days ago</span>
        <span>Today</span>
      </div>
      <table className="sr-only">
        <caption>Steps done each day</caption>
        <tbody>
          {last30.map((d) => (
            <tr key={d.date}>
              <th scope="row">{d.date}</th>
              <td>
                {d.done} of {d.due}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}
