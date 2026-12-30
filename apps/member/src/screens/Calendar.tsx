import { toDateKeyInZone, toTimeInZone } from '@poise/shared';
import {
  Button,
  DROP_PATH,
  EventMark,
  IconBadge,
  PageHeader,
  Sheet,
  Stagger,
  StaggerItem,
  StatusChip,
  cn,
  popSpring,
  spring,
  useReducedMotionSafe,
} from '@poise/ui';
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Leaf,
  MapPin,
  Navigation,
  Sparkles,
} from 'lucide-react';
import { AnimatePresence, m, type PanInfo } from 'motion/react';
import { useState, type ReactNode } from 'react';
import {
  SAMPLE_REBOOK,
  formatMinutes,
  sampleAgendaForDay,
  sampleKindsForDay,
  sampleVisitCount,
  type AgendaItem,
} from '../sample/data';
import { Screen, TextField } from './parts';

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

type DayRef = { year: number; month: number; day: number };
const same = (a: DayRef, b: DayRef) => a.year === b.year && a.month === b.month && a.day === b.day;
const order = (a: DayRef) => a.year * 10000 + a.month * 100 + a.day;

export function Calendar({ now }: { now: Date }) {
  const reduced = useReducedMotionSafe();
  const [ty, tm, td] = toDateKeyInZone(now).split('-').map(Number) as [number, number, number];
  const today: DayRef = { year: ty, month: tm - 1, day: td };
  const [view, setView] = useState({ year: ty, month: tm - 1 });
  const [direction, setDirection] = useState(0);
  const [selected, setSelected] = useState<DayRef>(today);
  const [sheetOpen, setSheetOpen] = useState(false);

  function shiftMonth(delta: number) {
    setDirection(delta);
    setView(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }
  function onSwipe(_: unknown, info: PanInfo) {
    if (info.offset.x < -60 || info.velocity.x < -500) shiftMonth(1);
    else if (info.offset.x > 60 || info.velocity.x > 500) shiftMonth(-1);
  }

  const blanks = leadingBlanks(view.year, view.month);
  const count = daysInMonth(view.year, view.month);
  const trailing = (7 - ((blanks + count) % 7)) % 7;
  const agenda = sampleAgendaForDay(selected.year, selected.month, selected.day);
  const selectedDate = new Date(selected.year, selected.month, selected.day);
  const [nh, nm] = toTimeInZone(now).split(':').map(Number) as [number, number];
  const nowMinutes = nh * 60 + nm;
  const statusOf = (item: AgendaItem): 'done' | 'upcoming' => {
    if (order(selected) < order(today)) return 'done';
    if (order(selected) > order(today)) return 'upcoming';
    return item.minutes <= nowMinutes ? 'done' : 'upcoming';
  };

  return (
    <Screen withHeader>
      <PageHeader
        titleLive
        title={
          <>
            {MONTHS[view.month]}{' '}
            <span className="type-accent text-[0.62em] text-gold-ink">{view.year}</span>
          </>
        }
        subtitle={visitsLabel(sampleVisitCount(view.year, view.month))}
        actions={
          <>
            <MonthArrow label="Previous month" dir={-1} onPress={() => shiftMonth(-1)} />
            <MonthArrow label="Next month" dir={1} onPress={() => shiftMonth(1)} />
          </>
        }
      />

      {/* Bordered month grid: hairlines come from a 1 px gap over a line-coloured base */}
      <div className="mt-4 overflow-hidden rounded-[24px] border border-line bg-line/70 shadow-card">
        <div className="grid grid-cols-7 bg-pale-rose" aria-hidden="true">
          {WEEKDAYS.map((d, i) => (
            <span
              key={i}
              className={cn(
                'type-eyebrow py-2.5 text-center',
                i >= 5 ? 'text-burgundy/80' : 'text-muted',
              )}
            >
              {d}
            </span>
          ))}
        </div>
        <div className="relative overflow-hidden border-t border-line">
          <AnimatePresence mode="popLayout" initial={false} custom={direction}>
            <m.div
              key={`${view.year}-${view.month}`}
              role="grid"
              aria-label={`${MONTHS[view.month]} ${view.year}`}
              className="grid touch-pan-y grid-cols-7 gap-px"
              initial={reduced ? { opacity: 0 } : { opacity: 0, x: direction * 60 }}
              animate={{ opacity: 1, x: 0 }}
              exit={reduced ? { opacity: 0 } : { opacity: 0, x: direction * -60 }}
              transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
              drag={reduced ? false : 'x'}
              dragConstraints={{ left: 0, right: 0 }}
              dragElastic={0.18}
              onDragEnd={onSwipe}
            >
              {Array.from({ length: blanks }, (_, i) => (
                <span key={`b${i}`} className="h-[58px] bg-blush/80" aria-hidden="true" />
              ))}
              {Array.from({ length: count }, (_, i) => {
                const day = i + 1;
                const ref = { year: view.year, month: view.month, day };
                const kinds = sampleKindsForDay(view.year, view.month, day);
                const isSelected = same(ref, selected);
                const isToday = same(ref, today);
                const weekend = (blanks + i) % 7 >= 5;
                const label = `${day} ${MONTHS[view.month]}${isToday ? ', today' : ''}: ${kinds
                  .map((k) => (k === 'me' ? 'me time' : k))
                  .join(' and ')}`;
                return (
                  <button
                    key={day}
                    type="button"
                    role="gridcell"
                    aria-selected={isSelected}
                    aria-current={isToday ? 'date' : undefined}
                    aria-label={label}
                    onClick={() => setSelected(ref)}
                    className={cn(
                      'relative flex h-[58px] cursor-pointer flex-col justify-between p-1.5 text-start',
                      isToday
                        ? 'bg-pale-rose'
                        : weekend
                          ? 'bg-[color-mix(in_srgb,var(--color-blush)_60%,var(--color-surface))]'
                          : 'bg-surface',
                    )}
                  >
                    {isToday && (
                      <span
                        aria-hidden="true"
                        className="absolute top-0 right-0 h-0 w-0 border-t-[14px] border-l-[14px] border-t-burgundy border-l-transparent"
                      />
                    )}
                    {isSelected && (
                      <m.span
                        layoutId="calendar-selected"
                        aria-hidden="true"
                        className="absolute -inset-px z-10 rounded-[10px] border-2 border-burgundy shadow-lift"
                        transition={spring}
                      />
                    )}
                    <m.span
                      className={cn(
                        'relative z-20 text-[14px] leading-none',
                        isSelected || isToday ? 'font-semibold text-burgundy' : 'text-plum',
                      )}
                      animate={{ y: isSelected && !reduced ? -1 : 0 }}
                      transition={spring}
                    >
                      {day}
                    </m.span>
                    <span className="relative z-20 flex items-end gap-1">
                      {kinds.map((k, j) => (
                        <m.span
                          key={k}
                          className="flex"
                          initial={reduced ? false : { scale: 0, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          transition={{
                            ...popSpring,
                            delay: reduced ? 0 : 0.1 + i * 0.01 + j * 0.04,
                          }}
                        >
                          <EventMark kind={k} size={k === 'visit' ? 7 : 6} />
                        </m.span>
                      ))}
                    </span>
                  </button>
                );
              })}
              {Array.from({ length: trailing }, (_, i) => (
                <span key={`t${i}`} className="h-[58px] bg-blush/80" aria-hidden="true" />
              ))}
            </m.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-5 ps-1" aria-hidden="true">
        <Legend kind="visit" label="Visit" />
        <Legend kind="routine" label="Routine" />
        <Legend kind="me" label="Me time" />
        <span className="type-meta ms-auto text-muted/80">Swipe for months</span>
      </div>

      {/* Agenda for the selected day */}
      <div className="mt-8 flex items-end gap-3">
        <span className="type-numeral text-[56px] text-burgundy">{selected.day}</span>
        <div className="pb-1.5">
          <p className="type-eyebrow text-muted">
            {selectedDate.toLocaleDateString('en-GB', { weekday: 'long' })}
          </p>
          <p className="type-subhead text-plum">
            {MONTHS[selected.month]}
            {same(selected, today) && <span className="type-accent text-gold-ink"> · today</span>}
          </p>
        </div>
        <span className="type-meta ms-auto pb-2 text-muted">{agenda.length} planned</span>
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <m.div
          key={order(selected)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.12 } }}
        >
          <Stagger as="ul" className="relative mt-4 space-y-3">
            {/* The timeline thread */}
            <span aria-hidden="true" className="absolute top-3 bottom-3 left-[67px] w-px bg-line" />
            {agenda.map((item) => (
              <StaggerItem
                as="li"
                key={`${item.kind}-${item.minutes}`}
                className="grid grid-cols-[52px_32px_1fr] items-start"
              >
                <TimeLabel minutes={item.minutes} />
                <span className="relative flex justify-center pt-3" aria-hidden="true">
                  <span className="flex h-5 w-5 items-center justify-center rounded-full border border-line bg-surface shadow-card">
                    <EventMark kind={item.kind} size={item.kind === 'visit' ? 7 : 6} />
                  </span>
                </span>
                <AgendaCard item={item} status={statusOf(item)} />
              </StaggerItem>
            ))}
          </Stagger>
        </m.div>
      </AnimatePresence>

      <RebookCard onAdd={() => setSheetOpen(true)} />

      <Button block className="mt-5" onClick={() => setSheetOpen(true)}>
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

const visitsLabel = (n: number) =>
  n === 0 ? 'No visits this month' : n === 1 ? '1 visit this month' : `${n} visits this month`;

function MonthArrow({ label, dir, onPress }: { label: string; dir: -1 | 1; onPress: () => void }) {
  return (
    <m.button
      type="button"
      aria-label={label}
      onClick={onPress}
      whileTap={{ scale: 0.92 }}
      className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-line bg-surface/80 text-burgundy shadow-card"
    >
      {dir < 0 ? (
        <ChevronLeft className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
      ) : (
        <ChevronRight className="h-4 w-4" strokeWidth={1.8} aria-hidden="true" />
      )}
    </m.button>
  );
}

function Legend({ kind, label }: { kind: 'visit' | 'routine' | 'me'; label: string }) {
  return (
    <span className="type-meta flex items-center gap-1.5 text-muted">
      <EventMark kind={kind} size={kind === 'visit' ? 8 : 7} />
      {label}
    </span>
  );
}

function TimeLabel({ minutes }: { minutes: number }) {
  const { time, meridiem } = formatMinutes(minutes);
  return (
    <span className="pt-2.5 text-end">
      <span className="type-label block leading-none text-plum">{time}</span>
      <span className="type-meta block text-[11px] tracking-[0.08em] text-muted">{meridiem}</span>
    </span>
  );
}

const STATUS_LABEL = { done: 'Done', upcoming: 'Upcoming' } as const;

function AgendaCard({ item, status }: { item: AgendaItem; status: 'done' | 'upcoming' }) {
  if (item.kind === 'visit') {
    return (
      <m.article
        whileTap={{ scale: 0.985 }}
        className="relative overflow-hidden rounded-[22px] bg-[linear-gradient(150deg,var(--color-burgundy)_0%,color-mix(in_srgb,var(--color-burgundy)_72%,var(--color-plum))_100%)] p-4 text-surface shadow-lift"
      >
        {/* Dewdrop watermark */}
        <svg
          viewBox="0 0 88 112"
          aria-hidden="true"
          className="pointer-events-none absolute -top-4 -right-6 h-32 w-28 text-surface/[0.07]"
        >
          <path d={DROP_PATH} fill="currentColor" />
        </svg>
        <div className="relative flex items-start justify-between gap-2">
          <IconBadge tone="onDark" size={36}>
            <Sparkles className="h-[18px] w-[18px]" strokeWidth={1.8} />
          </IconBadge>
          <StatusChip tone="onDark">{STATUS_LABEL[status]}</StatusChip>
        </div>
        <h3 className="type-headline relative mt-3">{item.title}</h3>
        <p className="type-meta relative mt-0.5 text-surface/85">{item.detail}</p>
        <p className="type-meta relative mt-2 flex items-center gap-1.5 text-surface/90">
          <MapPin className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
          {item.place}
          {item.price && <span className="text-surface/75">· {item.price}</span>}
        </p>
        <div className="relative mt-4 flex gap-2 border-t border-surface/15 pt-3">
          <VisitAction
            icon={<Navigation className="h-4 w-4" strokeWidth={1.8} />}
            label="Directions"
          />
          <VisitAction
            icon={<CalendarClock className="h-4 w-4" strokeWidth={1.8} />}
            label="Reschedule"
          />
        </div>
      </m.article>
    );
  }

  const routine = item.kind === 'routine';
  return (
    <m.article
      whileTap={{ scale: 0.985 }}
      className={cn(
        'flex items-start gap-3 rounded-[20px] border p-3.5',
        routine
          ? 'border-sage/20 bg-[color-mix(in_srgb,var(--color-sage)_9%,var(--color-surface))]'
          : 'border-gold/25 bg-[color-mix(in_srgb,var(--color-gold)_10%,var(--color-surface))]',
      )}
    >
      <IconBadge tone={routine ? 'sage' : 'gold'} size={36}>
        {routine ? (
          <Leaf className="h-[17px] w-[17px]" strokeWidth={1.8} />
        ) : (
          <Sparkles className="h-[17px] w-[17px]" strokeWidth={1.8} />
        )}
      </IconBadge>
      <div className="min-w-0 flex-1">
        <h3 className="type-subhead text-plum">{item.title}</h3>
        <p className="type-meta mt-0.5 text-muted">{item.detail}</p>
        <div className="mt-2">
          <StatusChip tone={status === 'done' ? (routine ? 'sage' : 'gold') : 'rose'}>
            {STATUS_LABEL[status]}
          </StatusChip>
        </div>
      </div>
    </m.article>
  );
}

function VisitAction({ icon, label }: { icon: ReactNode; label: string }) {
  return (
    <m.button
      type="button"
      whileTap={{ scale: 0.95 }}
      className="type-label flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-surface/12 text-[14px] text-surface"
    >
      {icon}
      {label}
    </m.button>
  );
}

function RebookCard({ onAdd }: { onAdd: () => void }) {
  return (
    <m.aside
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.35, duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
      className="relative mt-6 overflow-hidden rounded-[22px] border border-dashed border-gold/60 bg-[color-mix(in_srgb,var(--color-gold)_7%,var(--color-blush))] p-4"
      aria-label="Rebook soon"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-10 -bottom-12 h-40 w-40 rounded-full bg-[radial-gradient(circle,color-mix(in_srgb,var(--color-gold)_22%,transparent),transparent_70%)]"
      />
      <p className="type-eyebrow relative flex items-center gap-2 text-[color-mix(in_srgb,var(--color-gold)_50%,var(--color-plum))]">
        <span aria-hidden="true" className="h-px w-5 bg-gold" />
        Rebook soon · {SAMPLE_REBOOK.due}
      </p>
      <h3 className="type-headline relative mt-2 text-plum">{SAMPLE_REBOOK.service}</h3>
      <p className="type-meta relative mt-1 max-w-[30ch] text-muted">
        {SAMPLE_REBOOK.place}. {SAMPLE_REBOOK.note}
      </p>
      <Button
        variant="secondary"
        className="relative mt-3 min-h-11 px-4 text-[14px]"
        onClick={onAdd}
      >
        Plan it
      </Button>
    </m.aside>
  );
}
