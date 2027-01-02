import { isScreenId, type ScreenId } from './navigation';

/**
 * URL overrides used by the dev server and the screenshot build only, so captures are
 * deterministic (fixed screen, clock and ticks). Ignored in release builds.
 */
const enabled = import.meta.env.DEV || import.meta.env.VITE_CAPTURE === 'true';

function param(name: string): string | null {
  if (!enabled || typeof window === 'undefined') return null;
  return new URLSearchParams(window.location.search).get(name);
}

export function initialScreen(): ScreenId {
  const s = param('screen');
  return isScreenId(s) ? s : 'today';
}

/** Fixed "now" for captures, e.g. ?now=2026-12-22T08:30:00%2B03:00 */
export function fixedNow(): Date | null {
  const raw = param('now');
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Start with this many morning steps done, e.g. ?ticks=0 for the dewdrop capture. */
export function initialTicks(): number | null {
  const raw = param('ticks');
  if (raw === null) return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

/**
 * Loading screen override: ?splash=1 forces it, ?splash=0 skips it. A capture URL that opens a
 * specific ?screen= skips it by default. Returns null when nothing overrides (normal behaviour).
 */
export function splashParam(): boolean | null {
  const raw = param('splash');
  if (raw === '1') return true;
  if (raw === '0') return false;
  if (param('screen') !== null) return false;
  return null;
}

export type FontOption = 'current' | 'a' | 'b' | 'c';

/** Dev-only font pairing switcher: ?font=a | b | c | current. Temporary until a pairing is chosen. */
export function fontParam(): FontOption {
  const raw = param('font');
  return raw === 'a' || raw === 'b' || raw === 'c' ? raw : 'current';
}

/** Capture builds only: ?auth=signed_out starts without a session (to capture the sign in screens). */
/** Screenshot build only: which Lounge state the fake access shows (?lounge=essential|join|member|consent|pro|off). */
export function captureLoungePreset(): string | null {
  return import.meta.env.VITE_CAPTURE === 'true' ? param('lounge') : null;
}

/** Screenshot build only: which Lounge section to open first (?lounge_tab=care). */
export function initialLoungeTab(): 'circles' | 'care' {
  return param('lounge_tab') === 'care' ? 'care' : 'circles';
}

export function captureSignedOut(): boolean {
  return import.meta.env.VITE_CAPTURE === 'true' && param('auth') === 'signed_out';
}

export type TodayTab = 'overview' | 'routine' | 'progress' | 'visits';

/** Dev and screenshot builds only: which Today tab to open first (?today_tab=routine). */
export function initialTodayTab(): TodayTab {
  const t = param('today_tab');
  return t === 'routine' || t === 'progress' || t === 'visits' ? t : 'overview';
}

/** Screenshot build only: ?survey=empty starts the fake survey with no answers (survey captures). */
/** Screenshot build only: her profile photo state (?avatar=none|active|removed|hidden). */
export function captureAvatarPreset(): 'none' | 'active' | 'removed' | 'hidden' {
  const raw = import.meta.env.VITE_CAPTURE === 'true' ? param('avatar') : null;
  return raw === 'active' || raw === 'removed' || raw === 'hidden' ? raw : 'none';
}

/** Screenshot build only: ?plan=essential starts on the free plan (limit captures, task 1.12). */
export function captureEssentialPlan(): boolean {
  return import.meta.env.VITE_CAPTURE === 'true' && param('plan') === 'essential';
}

/** Screenshot build only: the planner state (?planner=ready|empty|loading|error, task 1.13). */
export function capturePlannerPreset(): 'ready' | 'empty' | 'loading' | 'error' {
  const raw = import.meta.env.VITE_CAPTURE === 'true' ? param('planner') : null;
  return raw === 'empty' || raw === 'loading' || raw === 'error' ? raw : 'ready';
}

export function captureSurveyEmpty(): boolean {
  return import.meta.env.VITE_CAPTURE === 'true' && param('survey') === 'empty';
}
