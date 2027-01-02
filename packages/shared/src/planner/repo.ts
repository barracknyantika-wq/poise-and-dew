// Typed reads and writes for the planner (task 1.13), through RLS with her own session.
// Ids are made on the phone, so a replayed write (the offline queue) is an upsert of the same
// row: last write wins per row. Ticks are idempotent per step per day.
import type { PoiseClient } from '../supabase';
import { toPlannerProblem } from './errors';
import type {
  Area,
  Cadence,
  CatalogueProduct,
  Completion,
  Dismissal,
  MemberProduct,
  Part,
  PlanKey,
  PlannerSnapshot,
  ProductCategory,
  RebookingInterval,
  Routine,
  Step,
  Tip,
  TipCategory,
  UpcomingReminder,
  Visit,
  VisitStatus,
} from './types';

export interface LoadWindow {
  memberId: string;
  /** First day of completions to read (YYYY-MM-DD). */
  completionsSince: string;
  /** ISO time: visits from here on. */
  visitsSince: string;
  /** ISO time: upcoming reminders from here on. */
  now: string;
}

export interface PlannerRepo {
  loadAll(window: LoadWindow): Promise<PlannerSnapshot>;
  upsertRoutine(routine: Routine): Promise<void>;
  upsertStep(step: Step): Promise<void>;
  deleteStep(id: string): Promise<void>;
  tick(completion: Completion): Promise<void>;
  untick(completion: Completion): Promise<void>;
  upsertVisit(visit: Visit): Promise<void>;
  deleteVisit(id: string): Promise<void>;
  saveProduct(product: MemberProduct): Promise<void>;
  dismiss(item: Pick<Dismissal, 'itemType' | 'itemId'>): Promise<void>;
}

interface Result<T> {
  data: T | null;
  error: unknown;
}

/** Throws a PlannerProblem for any error; returns the rows otherwise. */
function rows<T>(result: Result<T>): T {
  if (result.error) throw toPlannerProblem(result.error);
  return result.data as T;
}

/** "07:00:00" -> "07:00". */
const hhmm = (t: string | null) => (t ? t.slice(0, 5) : null);

type StepRow = {
  id: string;
  routine_id: string;
  name: string;
  detail: string | null;
  area: string;
  reminder_time: string | null;
  cadence: string;
  weekdays: number[];
  start_date: string;
  active: boolean;
  sort_order: number;
  suggestion_id: string | null;
  routines: { part: string } | { part: string }[] | null;
};

export function stepFromRow(row: StepRow): Step {
  const routine = Array.isArray(row.routines) ? row.routines[0] : row.routines;
  return {
    id: row.id,
    routineId: row.routine_id,
    part: (routine?.part ?? 'morning') as Part,
    name: row.name,
    detail: row.detail,
    area: row.area as Area,
    reminderTime: hhmm(row.reminder_time),
    cadence: row.cadence as Cadence,
    weekdays: row.weekdays ?? [],
    startDate: row.start_date,
    active: row.active,
    sortOrder: row.sort_order,
    suggestionId: row.suggestion_id,
  };
}

type VisitRow = {
  id: string;
  service: string;
  venue_name: string | null;
  venue_area: string | null;
  starts_at: string;
  notes: string | null;
  status: string;
  reminder_offsets: number[];
};

export function visitFromRow(row: VisitRow): Visit {
  return {
    id: row.id,
    service: row.service,
    venueName: row.venue_name,
    venueArea: row.venue_area,
    startsAt: new Date(row.starts_at).toISOString(),
    notes: row.notes,
    status: row.status as VisitStatus,
    reminderOffsets: row.reminder_offsets ?? [],
  };
}

const STEP_COLUMNS =
  'id, routine_id, name, detail, area, reminder_time, cadence, weekdays, start_date, active, sort_order, suggestion_id, routines(part)';

export function createPlannerRepo(client: PoiseClient): PlannerRepo {
  return {
    async loadAll(w) {
      const [
        profile,
        routines,
        steps,
        logs,
        visits,
        products,
        dismissals,
        tips,
        catalogue,
        intervals,
        reminders,
      ] = await Promise.all([
        client.from('profiles').select('timezone').eq('id', w.memberId).maybeSingle(),
        client.from('routines').select('id, part, name, sort_order').order('sort_order'),
        client.from('routine_steps').select(STEP_COLUMNS).eq('active', true).order('sort_order'),
        client.from('routine_logs').select('step_id, log_date').gte('log_date', w.completionsSince),
        client
          .from('visits')
          .select('id, service, venue_name, venue_area, starts_at, notes, status, reminder_offsets')
          .gte('starts_at', w.visitsSince)
          .order('starts_at'),
        client
          .from('member_products')
          .select('id, catalogue_product_id, name, category, added_at')
          .order('added_at'),
        client.from('dismissed_items').select('item_type, item_id, dismissed_at'),
        client
          .from('insight_tips')
          .select('id, category, title, body, min_plan')
          .eq('active', true),
        client
          .from('catalogue_products')
          .select('id, name, category, skin_types, hair_types, goals, image_path, sort_order')
          .eq('active', true)
          .order('sort_order'),
        client.from('rebooking_intervals').select('service_type, label, interval_days'),
        client
          .from('reminders')
          .select('id, target_type, target_id, fire_at')
          .eq('status', 'pending')
          .gte('fire_at', w.now)
          .order('fire_at')
          .limit(20),
      ]);
      return {
        timezone: rows(profile)?.timezone ?? 'Africa/Nairobi',
        routines: rows(routines).map((r): Routine => ({
          id: r.id,
          part: r.part as Part,
          name: r.name,
          sortOrder: r.sort_order,
        })),
        steps: (rows(steps) as unknown as StepRow[]).map(stepFromRow),
        completions: rows(logs).map((l): Completion => ({ stepId: l.step_id, date: l.log_date })),
        visits: (rows(visits) as VisitRow[]).map(visitFromRow),
        products: rows(products).map((p): MemberProduct => ({
          id: p.id,
          catalogueProductId: p.catalogue_product_id,
          name: p.name,
          category: p.category as ProductCategory,
          addedAt: p.added_at,
        })),
        dismissals: rows(dismissals).map((d): Dismissal => ({
          itemType: d.item_type as Dismissal['itemType'],
          itemId: d.item_id,
          dismissedAt: d.dismissed_at,
        })),
        tips: rows(tips).map((t): Tip => ({
          id: t.id,
          category: t.category as TipCategory,
          title: t.title,
          body: t.body,
          minPlan: t.min_plan as PlanKey,
        })),
        catalogue: rows(catalogue).map((c): CatalogueProduct => ({
          id: c.id,
          name: c.name,
          category: c.category as ProductCategory,
          skinTypes: c.skin_types,
          hairTypes: c.hair_types,
          goals: c.goals,
          imagePath: c.image_path,
          sortOrder: c.sort_order,
        })),
        intervals: rows(intervals).map((i): RebookingInterval => ({
          serviceType: i.service_type,
          label: i.label,
          intervalDays: i.interval_days,
        })),
        reminders: rows(reminders).map((r): UpcomingReminder => ({
          id: r.id,
          targetType: r.target_type as UpcomingReminder['targetType'],
          targetId: r.target_id,
          fireAt: r.fire_at,
        })),
        fetchedAt: w.now,
      };
    },

    async upsertRoutine(r) {
      rows(
        await client
          .from('routines')
          .upsert({ id: r.id, part: r.part, name: r.name, sort_order: r.sortOrder }),
      );
    },

    async upsertStep(s) {
      rows(
        await client.from('routine_steps').upsert({
          id: s.id,
          routine_id: s.routineId,
          name: s.name,
          detail: s.detail,
          area: s.area,
          reminder_time: s.reminderTime,
          cadence: s.cadence,
          weekdays: s.weekdays,
          start_date: s.startDate,
          active: s.active,
          sort_order: s.sortOrder,
          suggestion_id: s.suggestionId,
        }),
      );
    },

    async deleteStep(id) {
      rows(await client.from('routine_steps').delete().eq('id', id));
    },

    async tick(c) {
      rows(
        await client
          .from('routine_logs')
          .upsert(
            { step_id: c.stepId, log_date: c.date },
            { onConflict: 'step_id,log_date', ignoreDuplicates: true },
          ),
      );
    },

    async untick(c) {
      rows(
        await client.from('routine_logs').delete().eq('step_id', c.stepId).eq('log_date', c.date),
      );
    },

    async upsertVisit(v) {
      rows(
        await client.from('visits').upsert({
          id: v.id,
          service: v.service,
          venue_name: v.venueName,
          venue_area: v.venueArea,
          starts_at: v.startsAt,
          notes: v.notes,
          status: v.status,
          reminder_offsets: v.reminderOffsets,
        }),
      );
    },

    async deleteVisit(id) {
      rows(await client.from('visits').delete().eq('id', id));
    },

    async saveProduct(p) {
      rows(
        await client.from('member_products').upsert(
          {
            id: p.id,
            catalogue_product_id: p.catalogueProductId,
            name: p.name,
            category: p.category,
          },
          { onConflict: 'member_id,catalogue_product_id', ignoreDuplicates: true },
        ),
      );
    },

    async dismiss(d) {
      rows(
        await client
          .from('dismissed_items')
          .upsert(
            { item_type: d.itemType, item_id: d.itemId },
            { onConflict: 'member_id,item_type,item_id', ignoreDuplicates: true },
          ),
      );
    },
  };
}
