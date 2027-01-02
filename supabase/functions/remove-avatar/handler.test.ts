import { describe, expect, it, vi } from 'vitest';
import { MESSAGES, handleRemoveAvatar, type RemoveAvatarDeps } from './handler.ts';

const MODERATOR = '00000000-0000-0000-0000-0000000000f1';
const AMARA = '00000000-0000-0000-0000-00000000000a';
const JWT = 'header.payload.signature';

function pgError(code: string) {
  return Object.assign(new Error('refused'), { code });
}

function setup({
  user = { id: MODERATOR } as { id: string } | null,
  rowError = null as Error | null,
  fileError = null as Error | null,
} = {}) {
  const calls: string[] = [];
  const deps: RemoveAvatarDeps = {
    getUser: vi.fn(async () => user),
    removeAvatarRow: vi.fn(async (jwt: string, target: string, reason: string) => {
      calls.push(`row ${jwt} ${target} ${reason}`);
      if (rowError) throw rowError;
    }),
    deleteFile: vi.fn(async (path: string) => {
      calls.push(`file ${path}`);
      if (fileError) throw fileError;
    }),
  };
  return { deps, calls };
}

function request(body: unknown, jwt: string | null = JWT, method = 'POST') {
  return new Request('https://example.test/functions/v1/remove-avatar', {
    method,
    headers: jwt ? { Authorization: `Bearer ${jwt}` } : {},
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  });
}

const GOOD = { target: AMARA, reason: 'Not a photo of the member.' };

describe('remove-avatar Edge Function', () => {
  it('marks the photo removed as the caller, then deletes the file', async () => {
    const { deps, calls } = setup();
    const res = await handleRemoveAvatar(request(GOOD), deps);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ removed: true });
    // The RPC gets her JWT (the staff check is in SQL), and only then the file goes.
    expect(calls).toEqual([
      `row ${JWT} ${AMARA} Not a photo of the member.`,
      `file ${AMARA}/avatar.jpg`,
    ]);
  });

  it('removes a photo hidden by three reports the same way (task 1.12)', async () => {
    // The handler never reads the status: remove_avatar accepts active or hidden in SQL
    // (pgTAP lounge_photos), so a hidden photo goes through the same two steps.
    const { deps, calls } = setup();
    const res = await handleRemoveAvatar(
      request({ target: AMARA, reason: 'Reported by three members.' }),
      deps,
    );
    expect(res.status).toBe(200);
    expect(calls).toEqual([
      `row ${JWT} ${AMARA} Reported by three members.`,
      `file ${AMARA}/avatar.jpg`,
    ]);
  });

  it('refuses a caller with no session or a token Supabase does not accept', async () => {
    for (const [jwt, user] of [
      [null, { id: MODERATOR }],
      [JWT, null],
    ] as const) {
      const { deps } = setup({ user });
      const res = await handleRemoveAvatar(request(GOOD, jwt), deps);
      expect(res.status).toBe(401);
      expect(deps.removeAvatarRow).not.toHaveBeenCalled();
      expect(deps.deleteFile).not.toHaveBeenCalled();
    }
  });

  it('a member who is not staff is refused by the database and no file is touched', async () => {
    const { deps } = setup({ user: { id: AMARA }, rowError: pgError('42501') });
    const res = await handleRemoveAvatar(request(GOOD), deps);
    expect(res.status).toBe(403);
    expect((await res.json()).message).toBe(MESSAGES.forbidden);
    expect(deps.deleteFile).not.toHaveBeenCalled();
  });

  it.each([
    ['no target', { reason: 'x' }],
    ['a target that is not a uuid', { target: '../other/avatar.jpg', reason: 'x' }],
    ['a path in place of a member', { target: `${AMARA}/../x`, reason: 'x' }],
  ])('validates the target: %s', async (_label, body) => {
    const { deps } = setup();
    const res = await handleRemoveAvatar(request(body), deps);
    expect(res.status).toBe(400);
    expect((await res.json()).message).toBe(MESSAGES.target);
    expect(deps.removeAvatarRow).not.toHaveBeenCalled();
  });

  it.each([
    ['missing', undefined],
    ['blank', '   '],
    ['over 300 characters', 'x'.repeat(301)],
    ['not text', 42],
  ])('needs a reason of 1 to 300 characters: %s', async (_label, reason) => {
    const { deps } = setup();
    const res = await handleRemoveAvatar(request({ target: AMARA, reason }), deps);
    expect(res.status).toBe(400);
    expect((await res.json()).message).toBe(MESSAGES.reason);
    expect(deps.removeAvatarRow).not.toHaveBeenCalled();
  });

  it('accepts a reason of exactly 300 characters, trimmed', async () => {
    const { deps } = setup();
    const reason = 'y'.repeat(300);
    const res = await handleRemoveAvatar(request({ target: AMARA, reason: `  ${reason} ` }), deps);
    expect(res.status).toBe(200);
    expect(deps.removeAvatarRow).toHaveBeenCalledWith(JWT, AMARA, reason);
  });

  it('an unknown member is a 404 and nothing is deleted', async () => {
    const { deps } = setup({ rowError: pgError('P0002') });
    const res = await handleRemoveAvatar(request(GOOD), deps);
    expect(res.status).toBe(404);
    expect(deps.deleteFile).not.toHaveBeenCalled();
  });

  it('a database failure is reported and the file stays', async () => {
    const { deps } = setup({ rowError: new Error('connection reset') });
    const res = await handleRemoveAvatar(request(GOOD), deps);
    expect(res.status).toBe(500);
    expect((await res.json()).message).toBe(MESSAGES.failed);
    expect(deps.deleteFile).not.toHaveBeenCalled();
  });

  it('a storage failure says so; a retry deletes the same fixed path', async () => {
    const failing = setup({ fileError: new Error('storage down') });
    const res = await handleRemoveAvatar(request(GOOD), failing.deps);
    expect(res.status).toBe(502);
    expect((await res.json()).message).toBe(MESSAGES.file);

    const retry = setup();
    expect((await handleRemoveAvatar(request(GOOD), retry.deps)).status).toBe(200);
    expect(retry.deps.deleteFile).toHaveBeenCalledWith(`${AMARA}/avatar.jpg`);
  });

  it('answers the CORS preflight and refuses other methods', async () => {
    const { deps } = setup();
    expect((await handleRemoveAvatar(request(null, JWT, 'OPTIONS'), deps)).status).toBe(200);
    expect((await handleRemoveAvatar(request(null, JWT, 'GET'), deps)).status).toBe(405);
  });
});
