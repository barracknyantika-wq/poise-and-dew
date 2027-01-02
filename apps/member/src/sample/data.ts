// Sample content for the static shells (task 1.1). Names, salons and times come from the
// design PNGs and are placeholders; Phase 3 replaces this module with real data.

export type RoutinePart = 'morning' | 'evening' | 'weekly';

export interface SampleStep {
  id: string;
  name: string;
  detail: string;
  time: string;
  part: RoutinePart;
  /** Which area the step looks after (feeds the glow score). */
  area?: 'skin' | 'hair' | 'nails' | 'other';
  /** Set when the step was added from a For you card. */
  suggestionId?: string;
}

/** Amara's survey answers (prototype option keys): the default for screens rendered on their own. */
export const SAMPLE_SURVEY_ANSWERS = {
  skinType: 'combination',
  hairType: '4c',
  hairPorosity: 'high',
  nailType: 'enhanced',
} as const;

export const SAMPLE_MEMBER = {
  name: 'Amara',
  email: 'amara@email.com',
  plan: 'Member',
  renews: '22 January',
  beautyProfile: ['Combination skin', 'Type 4C hair', 'Gel nails', 'Goal: glow'],
} as const;

export const SAMPLE_STEPS: SampleStep[] = [
  {
    id: 'm1',
    name: 'Gentle cleanser',
    detail: 'Fragrance free',
    time: '7:00 AM',
    part: 'morning',
    area: 'skin',
  },
  {
    id: 'm2',
    name: 'Hydrating serum',
    detail: 'Hyaluronic acid',
    time: '7:05 AM',
    part: 'morning',
    area: 'skin',
  },
  {
    id: 'm3',
    name: 'Moisturiser',
    detail: 'Light gel cream',
    time: '7:10 AM',
    part: 'morning',
    area: 'skin',
  },
  {
    id: 'm4',
    name: 'SPF 30+',
    detail: 'Mineral, no white cast',
    time: '7:15 AM',
    part: 'morning',
    area: 'skin',
  },
  {
    id: 'e1',
    name: 'Cleansing balm',
    detail: 'Melts off the day',
    time: '9:00 PM',
    part: 'evening',
    area: 'skin',
  },
  {
    id: 'e2',
    name: 'Night serum',
    detail: 'Niacinamide',
    time: '9:05 PM',
    part: 'evening',
    area: 'skin',
  },
  {
    id: 'e3',
    name: 'Moisturiser',
    detail: 'Rich night cream',
    time: '9:10 PM',
    part: 'evening',
    area: 'skin',
  },
  {
    id: 'w1',
    name: 'Hot oil treatment',
    detail: 'Saturdays',
    time: '5:00 PM',
    part: 'weekly',
    area: 'hair',
  },
  {
    id: 'w2',
    name: 'Gentle exfoliation',
    detail: 'Wednesdays',
    time: '8:30 PM',
    part: 'weekly',
    area: 'skin',
  },
];

/** The design shows 3 of 4 morning steps done. */
export const SAMPLE_INITIAL_DONE: Record<string, boolean> = { m1: true, m2: true, m3: true };

export const SAMPLE_NEXT_VISIT = {
  service: 'Hydrafacial',
  place: 'Serein Skin Studio',
  /** Local time in Africa/Nairobi on the sample day. */
  time: '14:30',
  timeLabel: '2:30 PM',
  price: 'KSh [PRICE]',
} as const;

export type CalendarKind = 'visit' | 'routine' | 'me';

export interface SampleReminder {
  id: string;
  kind: CalendarKind;
  title: string;
  when: string;
  on: boolean;
  /** Falls due today (drives the gold dot on the Today bell until task 4.1). */
  dueToday: boolean;
}

/** True when a switched-on reminder falls due today. */
export function hasReminderDueToday(reminders: SampleReminder[]): boolean {
  return reminders.some((r) => r.on && r.dueToday);
}

export const SAMPLE_REMINDERS: SampleReminder[] = [
  {
    id: 'r1',
    kind: 'visit',
    title: 'Hydrafacial',
    when: 'Today, 1:30 PM, 1 hour before',
    on: true,
    dueToday: true,
  },
  {
    id: 'r2',
    kind: 'routine',
    title: 'Evening routine',
    when: 'Every day, 9:00 PM',
    on: true,
    dueToday: false,
  },
  {
    id: 'r3',
    kind: 'routine',
    title: 'Hot oil treatment',
    when: 'Saturdays, 5:00 PM',
    on: true,
    dueToday: false,
  },
  {
    id: 'r4',
    kind: 'visit',
    title: 'Hair appointment',
    when: 'Mon 28 Dec, 1 day before',
    on: true,
    dueToday: false,
  },
];

export const SAMPLE_REMINDER_PREFS = [
  { id: 'visits', title: 'Visit reminders', detail: '1 day and 1 hour before', on: true },
  { id: 'routines', title: 'Routine reminders', detail: 'At the times you set', on: true },
  { id: 'rebooking', title: 'Rebooking nudges', detail: 'When a service is due again', on: true },
  { id: 'quiet', title: 'Quiet hours', detail: '10:00 PM to 7:00 AM', on: true },
] as const;

// ---- Calendar redesign (task 1.1b) -------------------------------------------------------------

export interface AgendaItem {
  kind: CalendarKind;
  /** Minutes after local midnight, for ordering and Upcoming/Done. */
  minutes: number;
  title: string;
  detail: string;
  place?: string;
  price?: string;
}

export function formatMinutes(minutes: number): { time: string; meridiem: 'AM' | 'PM' } {
  const h24 = Math.floor(minutes / 60);
  const m = minutes % 60;
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { time: `${h12}:${String(m).padStart(2, '0')}`, meridiem: h24 < 12 ? 'AM' : 'PM' };
}

// ---- Me redesign (task 1.1b) ---------------------------------------------------------------------

export const SAMPLE_ME = {
  memberSince: 'December 2026',
  stats: { streak: 12, routinesThisMonth: 48, visitsThisMonth: 3 },
  profile: [
    { group: 'skin', label: 'Skin', chips: ['Combination', 'Dehydrated'] },
    { group: 'hair', label: 'Hair', chips: ['Type 4C', 'High porosity'] },
    { group: 'nails', label: 'Nails', chips: ['Gel nails'] },
    { group: 'goals', label: 'Goals', chips: ['Glow', 'Even tone'] },
  ],
  quietHours: '10 PM to 7 AM',
} as const;
