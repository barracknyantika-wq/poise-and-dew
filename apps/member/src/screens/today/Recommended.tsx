import type { DailyProduct, DailyProductImage } from '@poise/shared';
import { Check, Heart, Plus } from 'lucide-react';
import { useState } from 'react';
import cream from '../../assets/photos/cream.webp';
import petals from '../../assets/photos/petals.webp';
import serum from '../../assets/photos/serum.webp';

/** Local placeholder photos until the admin app can upload product photos. */
const PHOTO: Record<DailyProductImage, string> = { serum, cream, petals };

/**
 * Recommended for you: two catalogue products a day from the rules engine. The plus saves the
 * product to her list and adds its routine step; "Not for me" hides it for good. The heart is a
 * look-again mark on this phone only.
 */
export function Recommended({
  products,
  addedIds,
  onAdd,
  onDismiss,
}: {
  products: DailyProduct[];
  addedIds: string[];
  onAdd: (product: DailyProduct) => void;
  onDismiss: (product: DailyProduct) => void;
}) {
  const [saved, setSaved] = useState<string[]>([]);
  if (products.length === 0) return null;
  return (
    <section aria-labelledby="recommended-title">
      <h2 id="recommended-title" className="font-sans text-[15px] font-semibold text-plum">
        Recommended for you
      </h2>
      <ul className="mt-2.5 grid grid-cols-2 gap-3">
        {products.map((p) => {
          const added = addedIds.includes(p.id);
          const isSaved = saved.includes(p.id);
          const routine = `${p.step.part} routine`;
          return (
            <li key={p.id} className="min-w-0">
              <div className="relative h-24 overflow-hidden rounded-[20px] bg-[linear-gradient(160deg,#EBDCCF,#D9C2AE)]">
                <img
                  src={PHOTO[p.image]}
                  alt=""
                  aria-hidden="true"
                  className="h-full w-full object-cover"
                />
                <button
                  type="button"
                  aria-label={`Save ${p.name}`}
                  aria-pressed={isSaved}
                  onClick={() =>
                    setSaved((s) => (isSaved ? s.filter((id) => id !== p.id) : [...s, p.id]))
                  }
                  className="absolute top-0 left-0 flex h-11 w-11 cursor-pointer items-center justify-center"
                >
                  <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-white/85 text-burgundy">
                    <Heart
                      className="h-4 w-4"
                      aria-hidden="true"
                      fill={isSaved ? 'currentColor' : 'none'}
                    />
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={
                    added
                      ? `${p.name} added to your ${routine}`
                      : `Add ${p.name} to your ${routine}`
                  }
                  disabled={added}
                  onClick={() => onAdd(p)}
                  className="absolute right-0 bottom-0 flex h-11 w-11 cursor-pointer items-center justify-center disabled:cursor-default"
                >
                  <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-plum text-white">
                    {added ? (
                      <Check className="h-4 w-4" aria-hidden="true" strokeWidth={2.6} />
                    ) : (
                      <Plus className="h-4 w-4" aria-hidden="true" strokeWidth={2.6} />
                    )}
                  </span>
                </button>
              </div>
              <p className="mt-2 text-[13px] leading-tight font-semibold text-plum">{p.name}</p>
              <p className="mt-0.5 text-[12px] leading-snug text-muted">
                {added ? `Added to your ${routine}` : p.reason}
              </p>
              {!added && (
                <button
                  type="button"
                  aria-label={`Not for me: ${p.name}`}
                  onClick={() => onDismiss(p)}
                  className="-ms-1 flex min-h-12 cursor-pointer items-center px-1 text-[12px] font-semibold text-burgundy"
                >
                  Not for me
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
