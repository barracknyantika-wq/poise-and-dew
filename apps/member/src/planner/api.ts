import { createPlannerRepo, type PlannerRepo, type PoiseClient } from '@poise/shared';

/** The planner over Supabase (task 1.13): the shared repository with her own session. */
export const createSupabasePlannerApi = (client: PoiseClient): PlannerRepo =>
  createPlannerRepo(client);
