// The planner as the app holds it (task 1.13). Rows from Supabase are mapped to these shapes by
// repo.ts; the fake planner in the member app uses the same shapes.

export type Part = 'morning' | 'evening' | 'weekly';
export type Area = 'skin' | 'hair' | 'nails' | 'other';
export type Cadence = 'daily' | 'every_other_day' | 'weekdays';
export type VisitStatus = 'scheduled' | 'completed' | 'cancelled';
export type ProductCategory = 'skin' | 'hair' | 'nails' | 'body';
export type TipCategory = 'skin' | 'hair' | 'nails' | 'routine' | 'general';
export type PlanKey = 'essential' | 'member' | 'pro';

export interface Routine {
  id: string;
  part: Part;
  name: string;
  sortOrder: number;
}

export interface Step {
  id: string;
  routineId: string;
  /** From the routine the step belongs to. */
  part: Part;
  name: string;
  detail: string | null;
  area: Area;
  /** Local "HH:MM" in her time zone; null means no reminder. */
  reminderTime: string | null;
  cadence: Cadence;
  /** 0 = Sunday ... 6 = Saturday, used when cadence is `weekdays`. */
  weekdays: number[];
  /** YYYY-MM-DD, the first day the step is due. */
  startDate: string;
  active: boolean;
  sortOrder: number;
  /** Set when the step came from a Recommended card. */
  suggestionId: string | null;
}

export interface Completion {
  stepId: string;
  /** YYYY-MM-DD in her time zone. */
  date: string;
}

export interface Visit {
  id: string;
  service: string;
  venueName: string | null;
  venueArea: string | null;
  /** ISO timestamp in UTC. */
  startsAt: string;
  notes: string | null;
  status: VisitStatus;
  /** Minutes before the visit for each reminder she chose. */
  reminderOffsets: number[];
}

export interface MemberProduct {
  id: string;
  catalogueProductId: string | null;
  name: string;
  category: ProductCategory;
  addedAt: string;
}

export interface Dismissal {
  itemType: 'insight' | 'product';
  itemId: string;
  dismissedAt: string;
}

export interface Tip {
  id: string;
  category: TipCategory;
  title: string;
  body: string;
  minPlan: PlanKey;
}

export interface CatalogueProduct {
  id: string;
  name: string;
  category: ProductCategory;
  skinTypes: string[];
  hairTypes: string[];
  goals: string[];
  /** A local image key (serum, cream, petals) until the admin app uploads photos. */
  imagePath: string | null;
  sortOrder: number;
}

export interface RebookingInterval {
  serviceType: string;
  label: string;
  intervalDays: number;
}

export interface UpcomingReminder {
  id: string;
  targetType: 'visit' | 'routine_step' | 'rebooking' | 'renewal' | 'care_appointment';
  targetId: string;
  fireAt: string;
}

/** Everything the planner screens read, as cached on the phone. */
export interface PlannerSnapshot {
  timezone: string;
  routines: Routine[];
  /** Active steps only. */
  steps: Step[];
  /** The last 60 days. */
  completions: Completion[];
  /** From 90 days back onwards. */
  visits: Visit[];
  products: MemberProduct[];
  dismissals: Dismissal[];
  tips: Tip[];
  catalogue: CatalogueProduct[];
  intervals: RebookingInterval[];
  reminders: UpcomingReminder[];
  /** ISO time of the last server read. */
  fetchedAt: string;
}

export const EMPTY_SNAPSHOT: PlannerSnapshot = {
  timezone: 'Africa/Nairobi',
  routines: [],
  steps: [],
  completions: [],
  visits: [],
  products: [],
  dismissals: [],
  tips: [],
  catalogue: [],
  intervals: [],
  reminders: [],
  fetchedAt: '1970-01-01T00:00:00.000Z',
};
