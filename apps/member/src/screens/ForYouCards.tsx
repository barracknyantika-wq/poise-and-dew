import type { ForYouCard } from '@poise/shared';
import { cn, useReducedMotionSafe } from '@poise/ui';
import { Check, Clock, Droplet, Gem, Plus, Repeat, Sparkle } from 'lucide-react';
import { useRef, useState, type ReactNode } from 'react';

const CARD_WIDTH = 292;
const GAP = 12;

const AREA_ICON: Record<ForYouCard['area'], ReactNode> = {
  hair: <Sparkle className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />,
  skin: <Droplet className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />,
  nails: <Gem className="h-3.5 w-3.5" strokeWidth={2.2} aria-hidden="true" />,
};

/** Card 1 rose, card 2 sage, then alternating, as in the design. */
const TONES = [
  { bg: 'bg-[linear-gradient(155deg,#FBEAEC_0%,#F1D5D9_100%)]', title: 'text-burgundy' },
  { bg: 'bg-[linear-gradient(155deg,#EDF3E8_0%,#DCE8D4_100%)]', title: 'text-[#2F4A2A]' },
];

/** Swipeable routine suggestions with page dots. Tapping the button adds the step. */
export function ForYouCards({
  cards,
  addedIds,
  onAdd,
  className,
}: {
  cards: ForYouCard[];
  addedIds: string[];
  onAdd: (card: ForYouCard) => void;
  className?: string;
}) {
  const reduced = useReducedMotionSafe();
  const rowRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  function onScroll() {
    const row = rowRef.current;
    if (!row) return;
    const index = Math.round(row.scrollLeft / (CARD_WIDTH + GAP));
    setActive(Math.max(0, Math.min(cards.length - 1, index)));
  }

  function goTo(index: number) {
    setActive(index);
    rowRef.current?.scrollTo?.({
      left: index * (CARD_WIDTH + GAP),
      behavior: reduced ? 'auto' : 'smooth',
    });
  }

  return (
    <section aria-label="For you" className={className}>
      <div
        ref={rowRef}
        onScroll={onScroll}
        data-testid="for-you-row"
        className="-me-6 flex snap-x snap-mandatory gap-3 overflow-x-auto pe-6 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {cards.map((card, i) => {
          const tone = TONES[i % TONES.length]!;
          const added = addedIds.includes(card.id);
          return (
            <article
              key={card.id}
              aria-roledescription="card"
              aria-label={`${i + 1} of ${cards.length}: ${card.title}`}
              className={cn(
                'w-[292px] flex-none snap-start rounded-[26px] border border-burgundy/[0.08] p-4',
                tone.bg,
              )}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-surface py-1.5 ps-[9px] pe-[11px] text-[12px] font-semibold text-burgundy">
                  {AREA_ICON[card.area]}
                  {card.tag}
                </span>
                <span className="text-[11.5px] font-semibold text-muted">
                  {i + 1} of {cards.length}
                </span>
              </div>
              <h3
                className={cn(
                  'type-headline mt-3 text-[calc(1.625rem*var(--heading-scale))] leading-[1.08]',
                  tone.title,
                )}
              >
                {card.title}
              </h3>
              <p className="mt-1.5 text-[13px] leading-snug text-muted">{card.reason}</p>
              <div className="mt-3 flex gap-3.5 text-[12px] text-muted">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  {card.minutes} min
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Repeat className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
                  {card.frequency === 'daily' ? 'Daily' : 'Weekly'}
                </span>
              </div>
              <button
                type="button"
                disabled={added}
                onClick={() => onAdd(card)}
                aria-label={added ? `${card.title} added` : `${card.actionLabel}: ${card.title}`}
                className={cn(
                  'mt-3.5 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full text-[14px] font-semibold transition-colors',
                  added
                    ? 'cursor-default border border-burgundy/25 bg-surface text-burgundy'
                    : 'bg-burgundy text-surface active:bg-[color-mix(in_srgb,var(--color-burgundy)_86%,black)]',
                )}
              >
                {added ? (
                  <Check className="h-[17px] w-[17px]" strokeWidth={2.4} aria-hidden="true" />
                ) : (
                  <Plus className="h-[17px] w-[17px]" strokeWidth={2.4} aria-hidden="true" />
                )}
                {added ? 'Added' : card.actionLabel}
              </button>
            </article>
          );
        })}
      </div>
      {cards.length > 1 && (
        <div className="mt-2.5 flex justify-center gap-0.5">
          {cards.map((card, i) => (
            <button
              key={card.id}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Show suggestion ${i + 1} of ${cards.length}`}
              aria-current={i === active ? 'true' : undefined}
              className="flex h-6 min-w-6 cursor-pointer items-center justify-center"
            >
              <span
                aria-hidden="true"
                className={cn(
                  'block h-1.5 rounded-full transition-[width,background-color] duration-300',
                  i === active ? 'w-[18px] bg-burgundy' : 'w-1.5 bg-[#D8B9BE]',
                )}
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
