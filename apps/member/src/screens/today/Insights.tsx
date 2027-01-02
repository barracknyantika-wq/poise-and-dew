import type { DailyInsight } from '@poise/shared';
import { cn } from '@poise/ui';
import { CalendarClock, ListChecks, RotateCcw, Sun } from 'lucide-react';
import { useRef, useState, type ComponentType } from 'react';
import petals from '../../assets/photos/petals.webp';

const TONE: Record<DailyInsight['tone'], { bg: string; ink: string }> = {
  sage: { bg: 'bg-[linear-gradient(135deg,#F1F6EC,#F9E4E4)]', ink: 'text-[#3F5A38]' },
  rose: { bg: 'bg-[linear-gradient(135deg,#FBEFF0,#F6E4E6)]', ink: 'text-burgundy' },
  gold: { bg: 'bg-[linear-gradient(135deg,#FFF4D6,#FDE8BE)]', ink: 'text-gold-ink' },
};

const ICON: Record<DailyInsight['kind'], ComponentType<{ className?: string }>> = {
  rebook: CalendarClock,
  streak: RotateCcw,
  skipped: ListChecks,
  tip: Sun,
};

/** Today's insights: a swipeable row of small cards from the rules engine, with page dots. */
export function Insights({ insights }: { insights: DailyInsight[] }) {
  const [index, setIndex] = useState(0);
  const row = useRef<HTMLUListElement>(null);
  if (insights.length === 0) return null;

  const onScroll = () => {
    const el = row.current;
    const first = el?.firstElementChild as HTMLElement | null;
    if (!el || !first || first.offsetWidth === 0) return;
    setIndex(Math.min(insights.length - 1, Math.round(el.scrollLeft / (first.offsetWidth + 10))));
  };

  return (
    <section aria-labelledby="insights-title">
      <h2 id="insights-title" className="font-sans text-[15px] font-semibold text-plum">
        Today's insights
      </h2>
      <ul
        ref={row}
        onScroll={onScroll}
        className="-me-6 mt-2.5 flex snap-x snap-mandatory gap-2.5 overflow-x-auto pe-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {insights.map((insight, i) => {
          const tone = TONE[insight.tone];
          const Icon = ICON[insight.kind];
          return (
            <li
              key={insight.id}
              className={cn(
                'relative h-[118px] w-[200px] shrink-0 snap-start overflow-hidden rounded-[22px] p-3.5',
                tone.bg,
              )}
            >
              {i === 0 && (
                <img
                  src={petals}
                  alt=""
                  aria-hidden="true"
                  className="absolute inset-y-0 right-0 h-full w-24 object-cover opacity-80"
                  style={{
                    maskImage: 'linear-gradient(90deg, transparent, black 70%)',
                    WebkitMaskImage: 'linear-gradient(90deg, transparent, black 70%)',
                  }}
                />
              )}
              <span className={cn('relative flex', tone.ink)}>
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <p className="relative mt-2 max-w-[128px] text-[14px] leading-tight font-semibold text-plum">
                {insight.title}
              </p>
              <p className="relative mt-1 max-w-[132px] text-[11.5px] leading-snug text-muted">
                {insight.detail}
              </p>
            </li>
          );
        })}
      </ul>
      {insights.length > 1 && (
        <div aria-hidden="true" className="mt-2.5 flex justify-center gap-1.5">
          {insights.map((insight, i) => (
            <span
              key={insight.id}
              className={cn(
                'h-1.5 rounded-full transition-[width] duration-300 motion-reduce:transition-none',
                i === index ? 'w-4 bg-burgundy' : 'w-1.5 bg-burgundy/25',
              )}
            />
          ))}
        </div>
      )}
    </section>
  );
}
