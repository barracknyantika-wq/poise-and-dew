import { toDateKeyInZone } from '@poise/shared';
import { Button, Card, Sheet, cn, popSpring, spring, useReducedMotionSafe } from '@poise/ui';
import { AnimatePresence, m } from 'motion/react';
import { useState } from 'react';
import { sampleItemsForDay, sampleKindForDay } from '../sample/data';
import { Eyebrow, KIND_BORDER, KIND_DOT, Screen, TextField } from './parts';

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}
/** Monday-first offset of the 1st of the month. */
function leadingBlanks(year: number, month: number) {
  return (new Date(year, month, 1).getDay() + 6) % 7;
}

export function Calendar({ now }: { now: Date }) {
  const reduced = useReducedMotionSafe();
  const [ty, tm, td] = toDateKeyInZone(now).split('-').map(Number) as [number, number, number];
  const [view, setView] = useState({ year: ty, month: tm - 1 });
  const [direction, setDirection] = useState(0);
  const [selected, setSelected] = useState({ year: ty, month: tm - 1, day: td });
  const [sheetOpen, setSheetOpen] = useState(false);

  function shiftMonth(delta: number) {
    setDirection(delta);
    setView(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }

  const blanks = leadingBlanks(view.year, view.month);
  const count = daysInMonth(view.year, view.month);
  const items = sampleItemsForDay(selected.year, selected.month, selected.day);
  const selectedDate = new Date(selected.year, selected.month, selected.day);
  const selectedLabel = `${selectedDate.toLocaleDateString('en-GB', { weekday: 'long' })} ${selected.day}`;

  return (
    <Screen>
      <div className="flex items-center justify-between">
        <h1 className="text-[34px] leading-tight text-burgundy" aria-live="polite">
          {MONTHS[view.month]} {view.year}
        </h1>
        <div className="flex">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => shiftMonth(-1)}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-plum active:bg-pale-rose"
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
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => shiftMonth(1)}
            className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full text-plum active:bg-pale-rose"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
              <path
                d="M9 6l6 6-6 6"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>

      <div
        className="mt-4 grid grid-cols-7 text-center text-[12px] font-semibold text-muted"
        aria-hidden="true"
      >
        {WEEKDAYS.map((d, i) => (
          <span key={i}>{d}</span>
        ))}
      </div>

      <div className="relative mt-2 overflow-hidden">
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <m.div
            key={`${view.year}-${view.month}`}
            custom={direction}
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: direction * 48 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: direction * -48 }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className="grid grid-cols-7 gap-y-1"
            role="grid"
            aria-label={`${MONTHS[view.month]} ${view.year}`}
          >
            {Array.from({ length: blanks }, (_, i) => (
              <span key={`b${i}`} />
            ))}
            {Array.from({ length: count }, (_, i) => {
              const day = i + 1;
              const kind = sampleKindForDay(view.year, view.month, day);
              const isSelected =
                selected.year === view.year &&
                selected.month === view.month &&
                selected.day === day;
              const isToday = ty === view.year && tm - 1 === view.month && td === day;
              return (
                <button
                  key={day}
                  type="button"
                  role="gridcell"
                  aria-selected={isSelected}
                  aria-current={isToday ? 'date' : undefined}
                  aria-label={`${day} ${MONTHS[view.month]}, ${kind === 'visit' ? 'visit' : kind === 'me' ? 'me time' : 'routine'}`}
                  onClick={() => setSelected({ year: view.year, month: view.month, day })}
                  className="relative mx-auto flex h-12 w-11 cursor-pointer flex-col items-center justify-center gap-1"
                >
                  {isToday && !isSelected && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-1 rounded-xl bg-burgundy/10 motion-safe:animate-breathe"
                    />
                  )}
                  {isSelected && (
                    <m.span
                      layoutId="calendar-selected"
                      aria-hidden="true"
                      className="absolute inset-0.5 rounded-xl bg-burgundy shadow-card"
                      transition={spring}
                    />
                  )}
                  <span
                    className={cn(
                      'relative text-[15px]',
                      isSelected ? 'font-semibold text-surface' : 'text-plum',
                    )}
                  >
                    {day}
                  </span>
                  <m.span
                    aria-hidden="true"
                    className={cn(
                      'relative block h-1.5 w-1.5 rounded-full',
                      isSelected ? 'bg-surface' : KIND_DOT[kind],
                    )}
                    initial={reduced ? false : { scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ ...popSpring, delay: reduced ? 0 : 0.12 + i * 0.012 }}
                  />
                </button>
              );
            })}
          </m.div>
        </AnimatePresence>
      </div>

      <div className="mt-3 flex gap-4 text-[12px] text-muted" aria-hidden="true">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-burgundy" />
          Visit
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-sage" />
          Routine
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-gold" />
          Me time
        </span>
      </div>

      <Eyebrow className="mt-6">{selectedLabel}</Eyebrow>
      <div className="mt-2 space-y-3">
        <AnimatePresence mode="popLayout" initial={false}>
          {items.map((item, i) => (
            <m.div
              key={`${selected.year}-${selected.month}-${selected.day}-${i}`}
              initial={reduced ? { opacity: 0 } : { opacity: 0, y: 14, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
              transition={{ ...spring, delay: reduced ? 0 : i * 0.05 }}
            >
              <Card className={cn('border-s-4 px-[18px] py-3.5', KIND_BORDER[item.kind])}>
                <p className="text-[13px] text-muted">{item.time}</p>
                <p className="mt-0.5 text-[16px] font-semibold text-plum">{item.title}</p>
                <p className="mt-0.5 text-[13.5px] text-muted">{item.detail}</p>
              </Card>
            </m.div>
          ))}
        </AnimatePresence>
      </div>

      <Button block className="mt-6" onClick={() => setSheetOpen(true)}>
        Add a visit
      </Button>

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Add a visit">
        <div className="space-y-3">
          <TextField label="Service" placeholder="Hydrafacial" />
          <TextField label="Place" placeholder="Serein Skin Studio" />
          <div className="grid grid-cols-2 gap-3">
            <TextField label="Date" type="date" />
            <TextField label="Time" type="time" />
          </div>
          <TextField label="Notes" placeholder="Anything to remember" />
          <Button block className="mt-2" onClick={() => setSheetOpen(false)}>
            Save visit
          </Button>
        </div>
      </Sheet>
    </Screen>
  );
}
