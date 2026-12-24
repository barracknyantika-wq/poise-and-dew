import { partOfDay, type PartOfDay } from '@poise/shared';
import { m } from 'motion/react';

const PARTS: PartOfDay[] = ['morning', 'afternoon', 'evening', 'night'];

/**
 * A very soft background that shifts from morning to night. Four fixed gradient layers;
 * only the current one is visible, cross-faded by opacity.
 */
export function TimeOfDayBackdrop({ now }: { now: Date }) {
  const current = partOfDay(now);
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 bg-blush">
      {PARTS.map((part) => (
        <m.div
          key={part}
          className="absolute inset-0"
          style={{ backgroundImage: `var(--tod-${part})` }}
          initial={false}
          animate={{ opacity: part === current ? 1 : 0 }}
          transition={{ duration: 1.6, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}
