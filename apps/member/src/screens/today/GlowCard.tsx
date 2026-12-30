import type { GlowScore } from '@poise/shared';
import { Sheet } from '@poise/ui';
import { Sparkles, TrendingDown, TrendingUp } from 'lucide-react';
import { useState } from 'react';

/** The six parts, placed around the glow clockwise from the top (design canvas order). */
const LABELS = [
  { key: 'skin', label: 'Skin', angle: -100 },
  { key: 'hair', label: 'Hair', angle: -38 },
  { key: 'nails', label: 'Nails', angle: 12 },
  { key: 'visits', label: 'Visits', angle: 62 },
  { key: 'streak', label: 'Streak', angle: 118 },
  { key: 'routine', label: 'Routine', angle: 180 },
] as const;

function Change({ delta }: { delta: number | null }) {
  if (delta === null) {
    return (
      <p className="flex items-center gap-1.5 text-[12px] font-semibold text-muted">
        <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
        Your first month
      </p>
    );
  }
  if (delta === 0) {
    return <p className="text-[12px] font-semibold text-muted">Same as the last 30 days</p>;
  }
  const up = delta > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <p
      className={`flex items-center gap-1.5 text-[12px] font-semibold ${up ? 'text-[#3F5A38]' : 'text-muted'}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {up ? '+' : ''}
      {delta}% vs last 30 days
    </p>
  );
}

/**
 * Glow score card: a borderless soft cream panel with the score, the change against the last
 * 30 days and a rose glow ringed by the six parts. Counts planner activity, not skin.
 */
export function GlowCard({ glow }: { glow: GlowScore }) {
  const [explain, setExplain] = useState(false);
  return (
    <section
      aria-label="Your glow score"
      data-capture="glow-score"
      className="relative flex overflow-hidden rounded-[26px] bg-[linear-gradient(160deg,rgba(255,255,255,0.92),rgba(255,246,244,0.6))] px-4 pt-4 pb-2"
    >
      <div className="relative z-10 min-w-0 flex-1">
        <h2 className="font-sans text-[15px] leading-tight font-medium text-plum">
          Your glow
          <br />
          score
        </h2>
        <p className="mt-2.5 flex items-baseline gap-1">
          <span className="type-numeral text-[64px] leading-[0.9] text-plum">{glow.score}</span>
          <span className="text-[13px] text-muted">/100</span>
        </p>
        <div className="mt-3">
          <Change delta={glow.deltaPercent} />
        </div>
        <button
          type="button"
          onClick={() => setExplain(true)}
          className="-ms-1 mt-1 min-h-11 cursor-pointer px-1 text-start text-[12px] text-muted underline underline-offset-[3px]"
        >
          How is this worked out?
        </button>
      </div>

      {/* The glow and its six parts. */}
      <div className="relative w-[148px] shrink-0">
        <div aria-hidden="true" className="absolute top-1/2 left-1/2 h-0 w-0">
          <div className="absolute -top-[46px] -left-[46px] h-[92px] w-[92px] rounded-full bg-[radial-gradient(circle,#EE8E8E_0%,#F4B1AE_38%,rgba(246,200,196,0.55)_62%,rgba(246,200,196,0)_78%)] blur-[1.5px]" />
          <div className="absolute -top-[3.5px] -left-[3.5px] h-[7px] w-[7px] rounded-full bg-white shadow-[0_0_0_3px_rgba(255,255,255,0.35)]" />
        </div>
        <ul aria-label="Glow score parts" className="absolute top-1/2 left-1/2 h-0 w-0">
          {LABELS.map(({ key, label, angle }) => {
            const rad = (angle * Math.PI) / 180;
            return (
              <li
                key={key}
                className="absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center leading-none whitespace-nowrap"
                style={{ left: Math.cos(rad) * 56, top: Math.sin(rad) * 62 }}
              >
                <span className="text-[10.5px] font-medium text-muted">{label}</span>
                <span className="mt-0.5 text-[11px] font-semibold text-plum">
                  {glow.parts[key]}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <Sheet open={explain} onClose={() => setExplain(false)} title="How your glow score works">
        <div className="space-y-3 text-[14.5px] leading-relaxed text-plum">
          <p>
            Your glow score shows how your planner went over the last 30 days. It counts what you do
            in the app. It does not look at your skin and it is not medical advice.
          </p>
          <ul className="list-disc space-y-1 ps-5">
            <li>Routine: the steps you ticked out of the steps that were due.</li>
            <li>Skin, Hair and Nails: the same, for each area.</li>
            <li>Streak: full days in a row, 14 days fills it.</li>
            <li>Visits: the visits you kept out of those you booked.</li>
          </ul>
          <p className="text-muted">
            New here? You start from a kind score, and finishing your beauty survey helps a little.
          </p>
        </div>
      </Sheet>
    </section>
  );
}
