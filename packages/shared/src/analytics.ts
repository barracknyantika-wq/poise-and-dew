/**
 * Privacy-first analytics. Nothing is sent unless the member opted in (consents.kind = 'analytics').
 * Events are a fixed allowlist whose properties cannot carry names, emails, survey or health
 * answers, or free text. There is no transport yet: when a provider (for example Firebase
 * Analytics) is added, its collection starts disabled and is switched on only by setConsent(true).
 */

export type ScreenName =
  | 'today'
  | 'calendar'
  | 'routines'
  | 'reminders'
  | 'me'
  | 'membership'
  | 'survey'
  | 'sign_in'
  | 'sign_up';

export interface AnalyticsEvents {
  screen_opened: { screen: ScreenName };
  routine_step_completed: { part: 'morning' | 'evening' | 'weekly' };
  visit_added: Record<string, never>;
  survey_completed: Record<string, never>;
}

export type AnalyticsEventName = keyof AnalyticsEvents;

export type AnalyticsTransport = (name: AnalyticsEventName, params: Record<string, string>) => void;

const ALLOWED: {
  [K in AnalyticsEventName]: { [P in keyof AnalyticsEvents[K]]: readonly string[] };
} = {
  screen_opened: {
    screen: [
      'today',
      'calendar',
      'routines',
      'reminders',
      'me',
      'membership',
      'survey',
      'sign_in',
      'sign_up',
    ],
  },
  routine_step_completed: { part: ['morning', 'evening', 'weekly'] },
  visit_added: {},
  survey_completed: {},
};

export interface Analytics {
  setConsent(granted: boolean): void;
  setTransport(transport: AnalyticsTransport | null): void;
  track<K extends AnalyticsEventName>(name: K, params: AnalyticsEvents[K]): boolean;
}

/** Returns false (and sends nothing) without consent, without a transport, or for disallowed data. */
export function createAnalytics(): Analytics {
  let consent = false;
  let transport: AnalyticsTransport | null = null;
  return {
    setConsent(granted) {
      consent = granted;
    },
    setTransport(next) {
      transport = next;
    },
    track(name, params) {
      if (!consent || !transport) return false;
      const allowed = ALLOWED[name] as Record<string, readonly string[]> | undefined;
      if (!allowed) return false;
      const entries = Object.entries(params as Record<string, unknown>);
      // Every property must be known and take one of its listed values: no free text ever.
      for (const [key, value] of entries) {
        const values = allowed[key];
        if (!values || typeof value !== 'string' || !values.includes(value)) return false;
      }
      transport(name, Object.fromEntries(entries) as Record<string, string>);
      return true;
    },
  };
}

/** The app's single analytics instance. */
export const analytics = createAnalytics();
