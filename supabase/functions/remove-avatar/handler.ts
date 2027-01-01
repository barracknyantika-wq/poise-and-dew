// remove-avatar: a moderator removes a member's profile photo (task 1.11).
// The staff check happens in SQL: public.remove_avatar runs with the caller's own session and
// refuses anyone without an admin_users row. Only after it succeeds is the file deleted, with the
// service role, because Supabase blocks SQL deletes on storage.objects.
// Plain TypeScript with every outside call injected, so it runs under Vitest as well as Deno.
// Nothing here logs tokens, keys or bodies.

export const MAX_REASON = 300;

export const MESSAGES = {
  signedOut: 'Please sign in again.',
  forbidden: 'Only moderators can remove a photo.',
  target: 'Choose a member.',
  reason: `Please give a reason of up to ${MAX_REASON} characters.`,
  notFound: 'That member was not found.',
  file: 'The photo is hidden, but the file could not be deleted yet. Please try again.',
  failed: 'Something went wrong and the photo was not removed. Please try again.',
} as const;

export interface RemoveAvatarDeps {
  /** Verifies the access token with Supabase Auth; null when it is missing, expired or forged. */
  getUser(jwt: string): Promise<{ id: string } | null>;
  /**
   * Calls public.remove_avatar(target, reason) as the caller (her JWT, not the service role), so
   * the moderator check runs in the database. Rejects with the Postgres error code on failure.
   */
  removeAvatarRow(jwt: string, target: string, reason: string): Promise<void>;
  /** Deletes {target}/avatar.jpg from the private avatars bucket with the service role. */
  deleteFile(path: string): Promise<void>;
}

export const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
} as const;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function json(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

/** The only path a member can ever upload to, so it is the only one to delete. */
export const avatarObjectPath = (memberId: string) => `${memberId.toLowerCase()}/avatar.jpg`;

function errorCode(error: unknown): string | undefined {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' ? code : undefined;
}

export async function handleRemoveAvatar(req: Request, deps: RemoveAvatarDeps): Promise<Response> {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json(405, { error: 'method_not_allowed' });

  const auth = req.headers.get('Authorization') ?? '';
  const jwt = auth.startsWith('Bearer ') ? auth.slice(7).trim() : '';
  if (!jwt) return json(401, { error: 'signed_out', message: MESSAGES.signedOut });
  const user = await deps.getUser(jwt).catch(() => null);
  if (!user) return json(401, { error: 'signed_out', message: MESSAGES.signedOut });

  const body = (await req.json().catch(() => null)) as {
    target?: unknown;
    reason?: unknown;
  } | null;
  const target = typeof body?.target === 'string' ? body.target.trim() : '';
  if (!UUID.test(target)) return json(400, { error: 'target', message: MESSAGES.target });
  const reason = typeof body?.reason === 'string' ? body.reason.trim() : '';
  if (reason.length === 0 || reason.length > MAX_REASON) {
    return json(400, { error: 'reason', message: MESSAGES.reason });
  }

  // 1. The database: staff check, status removed with the reason, moderation log.
  try {
    await deps.removeAvatarRow(jwt, target, reason);
  } catch (error) {
    const code = errorCode(error);
    if (code === '42501') return json(403, { error: 'forbidden', message: MESSAGES.forbidden });
    if (code === '22023') return json(400, { error: 'reason', message: MESSAGES.reason });
    if (code === 'P0002') return json(404, { error: 'not_found', message: MESSAGES.notFound });
    return json(500, { error: 'failed', message: MESSAGES.failed });
  }

  // 2. The file. Already hidden from everyone, so a failure here is safe to retry.
  try {
    await deps.deleteFile(avatarObjectPath(target));
  } catch {
    return json(502, { error: 'file', message: MESSAGES.file });
  }
  return json(200, { removed: true });
}
