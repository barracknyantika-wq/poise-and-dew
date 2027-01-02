import {
  dayKey,
  dueVisits,
  isDueOn,
  toTimeInZone,
  validateNewVisit,
  zonedToUtc,
  type Part,
  type RebookingInterval,
  type Step,
  type Visit,
} from '@poise/shared';
import {
  Button,
  Chip,
  DROP_PATH,
  EventMark,
  IconBadge,
  InlineAlert,
  PageHeader,
  Segmented,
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
import { useRef, useState, type PointerEvent, type ReactNode } from 'react';
import type { PlannerStatus } from '../planner/PlannerProvider';
import { newId } from '../planner/ids';
import { formatMinutes, type AgendaItem } from '../sample/data';
import { Screen, TextField } from './parts';
import { EmptyLine, ListSkeleton, RetryError } from './states';
import { swipeDirection } from './swipe';

/** An agenda line; visit lines carry the visit so she can open it. */
type Item = AgendaItem & { visit?: Visit };
type Kind = 'visit' | 'routine';

const toMinutes = (hhmm: string) => {
  const [h = 0, m = 0] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

const ROUTINE_LINES: [Part, string, number][] = [
  ['morning', 'Morning routine', 7 * 60],
  ['weekly', 'Weekly care', 10 * 60],
  ['evening', 'Evening routine', 21 * 60],
];

/** A day's plan: one line per routine part with steps due, and each visit, by time. */
function agendaFor(key: string, visits: Visit[], steps: Step[], timeZone: string): Item[] {
  const items: Item[] = [];
  for (const [part, title, fallback] of ROUTINE_LINES) {
    const due = steps.filter((s) => s.part === part && isDueOn(s, key));
    if (due.length === 0) continue;
    const times = due.flatMap((s) => (s.reminderTime ? [toMinutes(s.reminderTime)] : []));
    items.push({
      kind: 'routine',
      minutes: times.length > 0 ? Math.min(...times) : fallback,
      title,
      detail: due.map((s) => s.name).join(', '),
    });
  }
  for (const v of visits) {
    const at = new Date(v.startsAt);
    if (dayKey(at, timeZone) !== key) continue;
    const place = [v.venueName, v.venueArea].filter(Boolean).join(', ');
    items.push({
      kind: 'visit',
      minutes: toMinutes(toTimeInZone(at, timeZone)),
      title: v.service,
      detail: v.notes ?? '',
      ...(place ? { place } : {}),
      visit: v,
    });
  }
  return items.sort((a, b) => a.minutes - b.minutes);
}

const REMINDER_CHOICES = [
  { minutes: 1440, label: '1 day before' },
  { minutes: 60, label: '1 hour before' },
] as const;

interface VisitForm {
  id: string | null;
  service: string;
  venueName: string;
  venueArea: string;
  date: string;
  time: string;
  notes: string;
  offsets: number[];
}

const blankForm = (date: string, preset: Partial<VisitForm> = {}): VisitForm => ({
  id: null,
  service: '',
  venueName: '',
  venueArea: '',
  date,
  time: '',
  notes: '',
  offsets: [1440, 60],
  ...preset,
});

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
const toRef = (d: Date): DayRef => ({
  year: d.getFullYear(),
  month: d.getMonth(),
  day: d.getDate(),
});
const addDays = (a: DayRef, n: number) => toRef(new Date(a.year, a.month, a.day + n));
/** The Monday of the week a day falls in. */
const mondayOf = (a: DayRef) => addDays(a, -((new Date(a.year, a.month, a.day).getDay() + 6) % 7));
const dateKey = (a: DayRef) =>
  `${a.year}-${String(a.month + 1).padStart(2, '0')}-${String(a.day).padStart(2, '0')}`;
const WEEKDAY_NAMES = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
];

type Mode = 'month' | 'week';
const MODES: { value: Mode; label: string }[] = [
  { value: 'month', label: 'Month' },
  { value: 'week', label: 'Week' },
];

export interface CalendarProps {
  now: Date;
  /** Her visits (from 90 days back) and active steps. */
  visits: Visit[];
  steps: Step[];
  intervals?: RebookingInterval[];
  timezone?: string;
  status?: PlannerStatus;
  onRetry?: () => void;
  /** Saves a visit; resolves to an error message (the server's words), or null once saved. */
  onSaveVisit?: (visit: Visit) => Promise<string | null>;
  onDeleteVisit?: (id: string) => void;
  /** Her plan's monthly visit limit (checked here first; the server has the last word). */
  maxVisits?: number | null;
  initialMode?: Mode;
}

export function Calendar({
  now,
  visits,
  steps,
  intervals = [],
  timezone = 'Africa/Nairobi',
  status = 'ready',
  onRetry = () => {},
  onSaveVisit = async () => null,
  onDeleteVisit = () => {},
  maxVisits = null,
  initialMode = 'month',
}: CalendarProps) {
  const reduced = useReducedMotionSafe();
  const todayKey = dayKey(now, timezone);
  const [ty, tm, td] = todayKey.split('-').map(Number) as [number, number, number];
  const today: DayRef = { year: ty, month: tm - 1, day: td };
  const live = visits.filter((v) => v.status !== 'cancelled');
  const dateOf = (iso: string) => dayKey(new Date(iso), timezone);
  const visitsInMonth = (year: number, month: number, exceptId: string | null = null) => {
    const prefix = `${year}-${String(month + 1).padStart(2, '0')}`;
    return live.filter((v) => v.id !== exceptId && dateOf(v.startsAt).startsWith(prefix)).length;
  };
  const kindsFor = (ref: DayRef): Kind[] => {
    const key = dateKey(ref);
    const kinds: Kind[] = [];
    if (live.some((v) => dateOf(v.startsAt) === key)) kinds.push('visit');
    if (steps.some((s) => isDueOn(s, key))) kinds.push('routine');
    return kinds;
  };
  const agendaOf = (ref: DayRef) => agendaFor(dateKey(ref), live, steps, timezone);
  const due = dueVisits(visits, intervals, todayKey, dateOf)[0];
  const dueLast = due
    ? live.find((v) => v.service === due.service && dateOf(v.startsAt) === due.lastDate)
    : undefined;
  const dueInterval = due ? intervals.find((i) => i.serviceType === due.kind) : undefined;
  const [view, setView] = useState({ year: ty, month: tm - 1 });
  const [direction, setDirection] = useState(0);
  const [selected, setSelected] = useState<DayRef>(today);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [mode, setMode] = useState<Mode>(initialMode);
  const [weekStart, setWeekStart] = useState<DayRef>(() => mondayOf(today));
  const [form, setForm] = useState<VisitForm>(() => blankForm(''));
  const [visitError, setVisitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const editing = form.id !== null;

  const change = (patch: Partial<VisitForm>) => {
    setForm((f) => ({ ...f, ...patch }));
    setVisitError(null);
  };
  function openVisit(date: DayRef | null, preset: Partial<VisitForm> = {}) {
    setForm(blankForm(date ? dateKey(date) : '', preset));
    setVisitError(null);
    setSheetOpen(true);
  }
  function editVisit(v: Visit) {
    const at = new Date(v.startsAt);
    setForm({
      id: v.id,
      service: v.service,
      venueName: v.venueName ?? '',
      venueArea: v.venueArea ?? '',
      date: dayKey(at, timezone),
      time: toTimeInZone(at, timezone),
      notes: v.notes ?? '',
      offsets: v.reminderOffsets,
    });
    setVisitError(null);
    setSheetOpen(true);
  }
  async function saveVisit() {
    const service = form.service.trim();
    if (!service) return setVisitError('Add the service.');
    if (!form.date || !form.time) return setVisitError('Choose a date and time.');
    const [y = view.year, mo = 1] = form.date.split('-').map(Number);
    // The server's PD002 limit is checked here first, so she hears it before saving.
    const check = validateNewVisit(visitsInMonth(y, mo - 1, form.id), maxVisits);
    if (!check.ok) return setVisitError(check.message);
    const existing = form.id ? visits.find((v) => v.id === form.id) : undefined;
    const trim = (text: string) => text.trim() || null;
    setSaving(true);
    const message = await onSaveVisit({
      id: form.id ?? newId(),
      service,
      venueName: trim(form.venueName),
      venueArea: trim(form.venueArea),
      startsAt: zonedToUtc(form.date, form.time, timezone).toISOString(),
      notes: trim(form.notes),
      status: existing?.status ?? 'scheduled',
      reminderOffsets: [...form.offsets].sort((a, b) => b - a),
    });
    setSaving(false);
    if (message) return setVisitError(message);
    setSheetOpen(false);
  }
  function shiftWeek(delta: number) {
    setDirection(delta);
    const index = (new Date(selected.year, selected.month, selected.day).getDay() + 6) % 7;
    const next = addDays(weekStart, delta * 7);
    setWeekStart(next);
    setSelected(addDays(next, index));
  }
  function backToToday() {
    setDirection(order(today) < order(weekStart) ? -1 : 1);
    setWeekStart(mondayOf(today));
    setSelected(today);
  }
  function chooseMode(next: Mode) {
    if (next === 'week') setWeekStart(mondayOf(selected));
    else setView({ year: selected.year, month: selected.month });
    setMode(next);
  }

  function shiftMonth(delta: number) {
    setDirection(delta);
    setView(({ year, month }) => {
      const d = new Date(year, month + delta, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }
  function onSwipe(_: unknown, info: PanInfo) {
    const delta = swipeDirection(info.offset.x, info.velocity.x);
    if (delta !== 0) shiftMonth(delta);
  }

  const blanks = leadingBlanks(view.year, view.month);
  const count = daysInMonth(view.year, view.month);
  const trailing = (7 - ((blanks + count) % 7)) % 7;
  const agenda = agendaOf(selected);
  const selectedDate = new Date(selected.year, selected.month, selected.day);
  const [nh, nm] = toTimeInZone(now).split(':').map(Number) as [number, number];
  const nowMinutes = nh * 60 + nm;
  const statusOf = (item: Item): 'done' | 'upcoming' => {
    if (item.visit) {
      return item.visit.status === 'completed' || new Date(item.visit.startsAt) <= now
        ? 'done'
        : 'upcoming';
    }
    if (order(selected) < order(today)) return 'done';
    if (order(selected) > order(today)) return 'upcoming';
    return item.minutes <= nowMinutes ? 'done' : 'upcoming';
  };

  return (
    <Screen withHeader>
      <PageHeader
        titleLive
        title={
          mode === 'month' ? (
            <>
              {MONTHS[view.month]}{' '}
              <span className="type-accent text-[0.62em] text-gold-ink">{view.year}</span>
            </>
          ) : (
            <>
              {MONTHS[weekStart.month]}{' '}
              <span className="type-accent text-[0.62em] text-gold-ink">{weekStart.year}</span>
            </>
          )
        }
        subtitle={
          mode === 'month'
            ? status === 'ready'
              ? visitsLabel(visitsInMonth(view.year, view.month))
              : undefined
            : `Week of ${weekStart.day} ${MONTHS[weekStart.month]}`
        }
        actions={
          mode === 'month' ? (
            <>
              <MonthArrow label="Previous month" dir={-1} onPress={() => shiftMonth(-1)} />
              <MonthArrow label="Next month" dir={1} onPress={() => shiftMonth(1)} />
            </>
          ) : (
            <>
              <MonthArrow label="Previous week" dir={-1} onPress={() => shiftWeek(-1)} />
              <MonthArrow label="Next week" dir={1} onPress={() => shiftWeek(1)} />
            </>
          )
        }
      />
      <Segmented
        label="Calendar view"
        options={MODES}
        value={mode}
        onChange={chooseMode}
        size="lg"
        className="mt-2"
      />

      {mode === 'week' ? (
        <WeekView
          weekStart={weekStart}
          today={today}
          selected={selected}
          direction={direction}
          reduced={reduced}
          onSelect={setSelected}
          onShift={shiftWeek}
          onToday={backToToday}
          onAddVisit={openVisit}
          onOpenVisit={editVisit}
          kindsFor={kindsFor}
          plans={agendaOf(selected).filter((item) => item.kind !== 'routine')}
          status={status}
          onRetry={onRetry}
        />
      ) : (
        <>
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
                    const kinds = kindsFor(ref);
                    const isSelected = same(ref, selected);
                    const isToday = same(ref, today);
                    const weekend = (blanks + i) % 7 >= 5;
                    const label = `${day} ${MONTHS[view.month]}${isToday ? ', today' : ''}${
                      kinds.length > 0 ? `: ${kinds.join(' and ')}` : ''
                    }`;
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
                {same(selected, today) && (
                  <span className="type-accent text-gold-ink"> · today</span>
                )}
              </p>
            </div>
            <span className="type-meta ms-auto pb-2 text-muted">
              {status === 'ready' ? `${agenda.length} planned` : ''}
            </span>
          </div>

          {status === 'loading' && <ListSkeleton label="Loading your calendar" />}
          {status === 'error' && <RetryError onRetry={onRetry} />}
          {status === 'ready' && agenda.length === 0 && <EmptyLine body="Add a visit below." />}
          <AnimatePresence mode="wait" initial={false}>
            <m.div
              key={order(selected)}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: 0.12 } }}
            >
              <Stagger as="ul" className="relative mt-4 space-y-3">
                {/* The timeline thread */}
                <span
                  aria-hidden="true"
                  className="absolute top-3 bottom-3 left-[67px] w-px bg-line"
                />
                {status === 'ready' &&
                  agenda.map((item) => (
                    <StaggerItem
                      as="li"
                      key={item.visit?.id ?? item.title}
                      className="grid grid-cols-[52px_32px_1fr] items-start"
                    >
                      <TimeLabel minutes={item.minutes} />
                      <span className="relative flex justify-center pt-3" aria-hidden="true">
                        <span className="flex h-5 w-5 items-center justify-center rounded-full border border-line bg-surface shadow-card">
                          <EventMark kind={item.kind} size={item.kind === 'visit' ? 7 : 6} />
                        </span>
                      </span>
                      <AgendaCard
                        item={item}
                        status={statusOf(item)}
                        {...(item.visit ? { onEdit: () => editVisit(item.visit!) } : {})}
                      />
                    </StaggerItem>
                  ))}
              </Stagger>
            </m.div>
          </AnimatePresence>

          {status === 'ready' && due && (
            <RebookCard
              service={due.service}
              place={dueLast?.venueName ?? null}
              note={rebookNote(due.lastDate, dueInterval?.intervalDays ?? null)}
              due={dueLabel(due.daysLeft)}
              onAdd={() =>
                openVisit(null, {
                  service: due.service,
                  venueName: dueLast?.venueName ?? '',
                  venueArea: dueLast?.venueArea ?? '',
                })
              }
            />
          )}

          <Button block className="mt-5" onClick={() => openVisit(null)}>
            Add a visit
          </Button>
        </>
      )}

      <Sheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        title={editing ? 'Edit visit' : 'Add a visit'}
      >
        <div className="space-y-3">
          <TextField
            label="Service"
            placeholder="Hydrafacial"
            value={form.service}
            maxLength={80}
            onChange={(service) => change({ service })}
          />
          <div className="grid grid-cols-2 gap-3">
            <TextField
              label="Venue name"
              placeholder="Serein Skin Studio"
              value={form.venueName}
              maxLength={80}
              onChange={(venueName) => change({ venueName })}
            />
            <TextField
              label="Area"
              placeholder="Westlands"
              value={form.venueArea}
              maxLength={60}
              onChange={(venueArea) => change({ venueArea })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <TextField
              label="Date"
              type="date"
              value={form.date}
              onChange={(date) => change({ date })}
            />
            <TextField
              label="Time"
              type="time"
              value={form.time}
              onChange={(time) => change({ time })}
            />
          </div>
          <TextField
            label="Notes"
            placeholder="Anything to remember"
            value={form.notes}
            maxLength={200}
            onChange={(notes) => change({ notes })}
          />
          <div>
            <span className="mb-2 block text-[13px] font-semibold text-muted">Reminders</span>
            <div className="flex flex-wrap gap-2">
              {REMINDER_CHOICES.map((c) => (
                <Chip
                  key={c.minutes}
                  className="min-h-12"
                  selected={form.offsets.includes(c.minutes)}
                  onToggle={(on) =>
                    change({
                      offsets: on
                        ? [...form.offsets, c.minutes]
                        : form.offsets.filter((m) => m !== c.minutes),
                    })
                  }
                >
                  {c.label}
                </Chip>
              ))}
            </div>
          </div>
          {visitError && <InlineAlert tone="error">{visitError}</InlineAlert>}
          <Button block className="mt-2" disabled={saving} onClick={() => void saveVisit()}>
            Save visit
          </Button>
          {editing && (
            <Button
              variant="ghost"
              block
              className="min-h-12"
              onClick={() => {
                onDeleteVisit(form.id!);
                setSheetOpen(false);
              }}
            >
              Delete visit
            </Button>
          )}
        </div>
      </Sheet>
    </Screen>
  );
}

const rebookNote = (lastDate: string, intervalDays: number | null) => {
  const [, m = 1, d = 1] = lastDate.split('-').map(Number);
  const last = `Last visit ${d} ${MONTHS[m - 1]}.`;
  if (!intervalDays) return last;
  const every =
    intervalDays % 7 === 0 ? `every ${intervalDays / 7} weeks` : `every ${intervalDays} days`;
  return `${last} You usually go ${every}.`;
};

const dueLabel = (daysLeft: number) =>
  daysLeft < 0
    ? 'Overdue'
    : daysLeft === 0
      ? 'Due today'
      : daysLeft === 1
        ? 'Due tomorrow'
        : `Due in ${daysLeft} days`;

const visitsLabel = (n: number) =>
  n === 0 ? 'No visits this month' : n === 1 ? '1 visit this month' : `${n} visits this month`;

function MonthArrow({ label, dir, onPress }: { label: string; dir: -1 | 1; onPress: () => void }) {
  return (
    <m.button
      type="button"
      aria-label={label}
      onClick={onPress}
      whileTap={{ scale: 0.92 }}
      className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full border border-line bg-surface/80 text-burgundy shadow-card"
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

function AgendaCard({
  item,
  status,
  onEdit,
}: {
  item: Item;
  status: 'done' | 'upcoming';
  onEdit?: () => void;
}) {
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
        {item.detail && <p className="type-meta relative mt-0.5 text-surface/85">{item.detail}</p>}
        {item.place && (
          <p className="type-meta relative mt-2 flex items-center gap-1.5 text-surface/90">
            <MapPin className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            {item.place}
            {item.price && <span className="text-surface/75">· {item.price}</span>}
          </p>
        )}
        <div className="relative mt-4 flex gap-2 border-t border-surface/15 pt-3">
          <VisitAction
            icon={<Navigation className="h-4 w-4" strokeWidth={1.8} />}
            label="Directions"
          />
          <VisitAction
            icon={<CalendarClock className="h-4 w-4" strokeWidth={1.8} />}
            label="Reschedule"
            {...(onEdit ? { onPress: onEdit } : {})}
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

function VisitAction({
  icon,
  label,
  onPress,
}: {
  icon: ReactNode;
  label: string;
  onPress?: () => void;
}) {
  return (
    <m.button
      type="button"
      onClick={onPress}
      whileTap={{ scale: 0.95 }}
      className="type-label flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-full bg-surface/12 text-[14px] text-surface"
    >
      {icon}
      {label}
    </m.button>
  );
}

function RebookCard({
  service,
  place,
  note,
  due,
  onAdd,
}: {
  service: string;
  place: string | null;
  note: string;
  due: string;
  onAdd: () => void;
}) {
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
        Rebook soon · {due}
      </p>
      <h3 className="type-headline relative mt-2 text-plum">{service}</h3>
      <p className="type-meta relative mt-1 max-w-[30ch] text-muted">
        {place ? `${place}. ` : ''}
        {note}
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

function WeekView({
  weekStart,
  today,
  selected,
  direction,
  reduced,
  onSelect,
  onShift,
  onToday,
  onAddVisit,
  onOpenVisit,
  kindsFor,
  plans,
  status,
  onRetry,
}: {
  weekStart: DayRef;
  today: DayRef;
  selected: DayRef;
  direction: number;
  reduced: boolean;
  onSelect: (day: DayRef) => void;
  onShift: (delta: number) => void;
  onToday: () => void;
  onAddVisit: (day: DayRef) => void;
  onOpenVisit: (visit: Visit) => void;
  kindsFor: (day: DayRef) => Kind[];
  /** The selected day's visits. */
  plans: Item[];
  status: PlannerStatus;
  onRetry: () => void;
}) {
  const start = useRef<number | null>(null);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const thisWeek = same(weekStart, mondayOf(today));
  const selectedName =
    WEEKDAY_NAMES[(new Date(selected.year, selected.month, selected.day).getDay() + 6) % 7];

  function onPointerDown(e: PointerEvent) {
    start.current = e.clientX;
  }
  function onPointerUp(e: PointerEvent) {
    if (start.current === null) return;
    const delta = swipeDirection(e.clientX - start.current);
    start.current = null;
    if (delta !== 0) onShift(delta);
  }

  return (
    <>
      <div
        className="-mx-4 mt-4 touch-pan-y overflow-hidden rounded-[24px] border border-line bg-surface px-0 py-2 shadow-card"
        data-testid="week-strip"
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (start.current = null)}
      >
        <AnimatePresence mode="popLayout" initial={false} custom={direction}>
          <m.div
            key={order(weekStart)}
            role="group"
            aria-label={`Week of ${weekStart.day} ${MONTHS[weekStart.month]}`}
            className="flex justify-between"
            initial={reduced ? { opacity: 0 } : { opacity: 0, x: direction * 60 }}
            animate={{ opacity: 1, x: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, x: direction * -60 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            {days.map((d, i) => {
              const kinds = kindsFor(d);
              const isSelected = same(d, selected);
              const isToday = same(d, today);
              return (
                <button
                  key={d.day}
                  type="button"
                  aria-pressed={isSelected}
                  aria-current={isToday ? 'date' : undefined}
                  aria-label={`${WEEKDAY_NAMES[i]} ${d.day} ${MONTHS[d.month]}${isToday ? ', today' : ''}`}
                  onClick={() => onSelect(d)}
                  className={cn(
                    'flex min-h-[72px] w-12 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-[16px]',
                    isSelected ? 'bg-burgundy text-surface' : isToday ? 'bg-pale-rose' : '',
                  )}
                >
                  <span
                    className={cn(
                      'type-eyebrow text-[11px]',
                      isSelected ? 'text-surface/85' : 'text-muted',
                    )}
                  >
                    {WEEKDAYS[i]}
                  </span>
                  <span
                    className={cn(
                      'text-[16px] leading-none font-semibold',
                      isSelected ? 'text-surface' : 'text-plum',
                    )}
                  >
                    {d.day}
                  </span>
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex h-3 items-center gap-0.5 rounded-full px-1',
                      // On the burgundy selection the marks sit on a light pill so the visit shows.
                      isSelected && 'bg-surface',
                    )}
                  >
                    {kinds.map((k) => (
                      <EventMark key={k} kind={k} size={k === 'visit' ? 6 : 5} />
                    ))}
                  </span>
                </button>
              );
            })}
          </m.div>
        </AnimatePresence>
      </div>

      <div className="mt-3 flex min-h-12 items-center gap-3 ps-1">
        <span className="type-meta text-muted/80">Swipe for weeks</span>
        {!thisWeek && (
          <Button
            variant="secondary"
            className="ms-auto min-h-12 px-5 text-[14px]"
            onClick={onToday}
          >
            Today
          </Button>
        )}
      </div>

      <h2 className="type-subhead mt-5 ps-1 text-plum">
        {selectedName} {selected.day} {MONTHS[selected.month]}
        {same(selected, today) && <span className="type-accent text-gold-ink"> · today</span>}
      </h2>

      {status === 'loading' ? (
        <ListSkeleton label="Loading your calendar" rows={1} />
      ) : status === 'error' ? (
        <RetryError onRetry={onRetry} />
      ) : plans.length === 0 ? (
        <div
          className="mt-3 rounded-[22px] border border-dashed border-line bg-surface/60 p-5 text-center"
          data-testid="week-empty"
        >
          <p className="text-[15px] text-muted">Nothing planned for this day.</p>
          <Button className="mt-3 min-h-12" onClick={() => onAddVisit(selected)}>
            Add a visit
          </Button>
        </div>
      ) : (
        <ul className="mt-3 space-y-3" aria-label="Planned">
          {plans.map((item) => (
            <li key={item.visit?.id ?? item.title} data-testid="week-card">
              <button
                type="button"
                aria-label={`Edit ${item.title}`}
                onClick={() => item.visit && onOpenVisit(item.visit)}
                className="block w-full cursor-pointer text-start"
              >
                <WeekCard item={item} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

/** A day card in the Week view: time, what it is, and the place when there is one. */
function WeekCard({ item }: { item: Item }) {
  const { time, meridiem } = formatMinutes(item.minutes);
  const visit = item.kind === 'visit';
  return (
    <article
      className={cn(
        'flex items-start gap-3 rounded-[20px] border p-4',
        visit
          ? 'border-burgundy/20 bg-pale-rose'
          : 'border-gold/25 bg-[color-mix(in_srgb,var(--color-gold)_10%,var(--color-surface))]',
      )}
    >
      <span className="w-14 shrink-0 pt-0.5 text-end">
        <span className="type-label block leading-none text-plum">{time}</span>
        <span className="type-meta block text-[11px] tracking-[0.08em] text-muted">{meridiem}</span>
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="type-subhead text-plum">{item.title}</h3>
        {item.detail && <p className="type-meta mt-0.5 text-muted">{item.detail}</p>}
        {item.place && (
          <p className="type-meta mt-1.5 flex items-center gap-1.5 text-plum">
            <MapPin className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
            {item.place}
          </p>
        )}
      </div>
    </article>
  );
}
