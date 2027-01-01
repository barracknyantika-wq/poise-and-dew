// delete-account: deletes the signed-in caller's account, and only hers.
// Plain TypeScript with every outside call injected, so it runs under Vitest as well as Deno.
// index.ts wires the real Supabase clients and Paystack. Nothing here logs tokens, keys or bodies.

/** The newest sign-in must be this recent (she just re-entered her password or a code). */
export const FRESH_SIGN_IN_SECONDS = 10 * 60;

export const MESSAGES = {
  signedOut: 'Please sign in again to delete your account.',
  confirm: 'Please type DELETE to confirm.',
  stale: "Please confirm it's you again, then try once more.",
  paystack:
    "We couldn't cancel your subscription, so nothing was deleted. Please try again in a few minutes, or contact support.",
  failed: 'Something went wrong and nothing was deleted. Please try again.',
} as const;

export interface Subscription {
  /** Paystack subscription code (SUB_...). Null for M-Pesa plans, which do not renew by themselves. */
  code: string | null;
}

export interface DeleteAccountDeps {
  /** Verifies the access token with Supabase Auth; null when it is missing, expired or forged. */
  getUser(jwt: string): Promise<{ id: string } | null>;
  /** Her subscriptions that could still charge her (status active or pending). */
  listChargeableSubscriptions(memberId: string): Promise<Subscription[]>;
  /**
   * Deletes her profile photo file ({id}/avatar.jpg in the private avatars bucket) with the
   * service role. A missing file is not an error. Supabase blocks SQL deletes on storage, so this
   * goes through the Storage API before her rows are removed.
   */
  removeAvatar(memberId: string): Promise<void>;
  /** Calls public.delete_account(target) with the service role; returns the audit reference. */
  deleteAccount(memberId: string): Promise<string>;
  /** fetch, pointed at Paystack by the handler. */
  fetch: typeof fetch;
  /** The Paystack secret key, passed in by value from Edge Function secrets. */
  paystackSecretKey: string;
  now(): number;
}

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
} as const;

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

/** Reads the JWT payload. Only after getUser() has verified the token. */
export function readClaims(jwt: string): Record<string, unknown> {
  const part = jwt.split('.')[1] ?? '';
  const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
  const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
  try {
    return JSON.parse(atob(padded)) as Record<string, unknown>;
  } catch {
    return {};
  }
}

/** Seconds since her most recent sign-in (Supabase puts each method and time in `amr`). */
export function secondsSinceSignIn(claims: Record<string, unknown>, nowMs: number): number {
  const amr = Array.isArray(claims.amr) ? claims.amr : [];
  const times = amr
    .map((entry) => (entry as { timestamp?: unknown }).timestamp)
    .filter((t): t is number => typeof t === 'number');
  if (times.length === 0) return Number.POSITIVE_INFINITY;
  return nowMs / 1000 - Math.max(...times);
}

const PAYSTACK = 'https://api.paystack.co';
/** Paystack statuses that will never charge again. */
const NOT_RENEWING = new Set(['non-renewing', 'cancelled', 'complete', 'completed']);

/** Stops one Paystack subscription. Throws on any failure, so the caller can stop. */
export async function cancelPaystackSubscription(code: string, deps: DeleteAccountDeps) {
  const headers = {
    Authorization: `Bearer ${deps.paystackSecretKey}`,
    'Content-Type': 'application/json',
  };
  const fetched = await deps.fetch(`${PAYSTACK}/subscription/${encodeURIComponent(code)}`, {
    headers,
  });
  const fetchedBody = (await fetched.json().catch(() => null)) as {
    status?: boolean;
    data?: { status?: string; email_token?: string };
  } | null;
  if (!fetched.ok || !fetchedBody?.status || !fetchedBody.data) {
    throw new Error('paystack lookup failed');
  }
  if (NOT_RENEWING.has(fetchedBody.data.status ?? '')) return;
  if (!fetchedBody.data.email_token) throw new Error('paystack token missing');

  const disabled = await deps.fetch(`${PAYSTACK}/subscription/disable`, {
    method: 'POST',
    headers,
    body: JSON.stringify({ code, token: fetchedBody.data.email_token }),
  });
  const disabledBody = (await disabled.json().catch(() => null)) as { status?: boolean } | null;
  if (!disabled.ok || !disabledBody?.status) throw new Error('paystack disable failed');
}

export async function handleDeleteAccount(
  req: Request,
  deps: DeleteAccountDeps,
): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  // 1. Who is asking. The target is always the verified caller, never something in the body.
  const auth = req.headers.get('Authorization') ?? '';
  const jwt = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!jwt) return json(401, { error: 'signed_out', message: MESSAGES.signedOut });
  const user = await deps.getUser(jwt).catch(() => null);
  if (!user) return json(401, { error: 'signed_out', message: MESSAGES.signedOut });

  // 2. She typed DELETE.
  const body = (await req.json().catch(() => null)) as { confirm?: unknown } | null;
  if (body?.confirm !== 'DELETE') return json(400, { error: 'confirm', message: MESSAGES.confirm });

  // 3. She proved it's her just now (password or email code), not on a phone left unlocked.
  if (secondsSinceSignIn(readClaims(jwt), deps.now()) > FRESH_SIGN_IN_SECONDS) {
    return json(403, { error: 'stale_sign_in', message: MESSAGES.stale });
  }

  // 4. Stop any card subscription first. If Paystack fails, delete nothing.
  try {
    const subscriptions = await deps.listChargeableSubscriptions(user.id);
    for (const sub of subscriptions) {
      if (sub.code) await cancelPaystackSubscription(sub.code, deps);
    }
  } catch {
    return json(502, { error: 'paystack', message: MESSAGES.paystack });
  }

  // 5. Her profile photo. If the file cannot be removed, delete nothing, so no orphan is left.
  try {
    await deps.removeAvatar(user.id);
  } catch {
    return json(500, { error: 'failed', message: MESSAGES.failed });
  }

  // 6. Delete her, and only her.
  try {
    const reference = await deps.deleteAccount(user.id);
    return json(200, { reference });
  } catch {
    return json(500, { error: 'failed', message: MESSAGES.failed });
  }
}
