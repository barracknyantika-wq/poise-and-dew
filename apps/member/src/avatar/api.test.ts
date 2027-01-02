// Task 1.14: the avatar API keeps working when migration 0400 is not live yet, never reports a
// saved photo as failed, and only calls PD007 the daily limit.
import type { PoiseClient } from '@poise/shared';
import { createSupabaseAvatarApi } from './api';
import { toPhotoFlowError } from './photoErrors';

type Result = { data?: unknown; error?: { code?: string; message?: string } | null };

const ME = 'a0000000-0000-4000-8000-000000000001';

/** A tiny PostgREST stand in: every chain resolves with what `answer` returns for it. */
function fakeClient(answer: (call: { table: string; op: string; arg: unknown }) => Result) {
  const calls: Array<{ table: string; op: string; arg: unknown }> = [];
  const from = (table: string) => {
    let call = { table, op: 'select', arg: undefined as unknown };
    const chain: Record<string, unknown> = {};
    const settle = () => {
      calls.push(call);
      const { data = null, error = null } = answer(call);
      return Promise.resolve({ data, error });
    };
    for (const name of ['eq', 'gt', 'in', 'order', 'limit']) chain[name] = () => chain;
    chain.select = (arg: unknown) => {
      if (call.op === 'select') call = { ...call, arg };
      return chain;
    };
    chain.insert = (arg: unknown) => {
      call = { table, op: 'insert', arg };
      return chain;
    };
    chain.update = (arg: unknown) => {
      call = { table, op: 'update', arg };
      return chain;
    };
    chain.maybeSingle = settle;
    chain.then = (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) =>
      settle().then(ok, bad);
    return chain;
  };
  const upload = vi.fn(async () => ({ data: {}, error: null }));
  const client = {
    auth: { getSession: async () => ({ data: { session: { user: { id: ME } } } }) },
    from,
    storage: { from: () => ({ upload }) },
  } as unknown as PoiseClient;
  return { client, calls, upload };
}

const PROFILE = { avatar_path: null, avatar_status: 'none', avatar_updated_at: null };

describe('avatar api robustness (task 1.14)', () => {
  it('saves the rules consent on its own first, then the public consent', async () => {
    const { client, calls } = fakeClient(() => ({}));
    await createSupabaseAvatarApi(client).acceptRules();
    const inserts = calls
      .filter((c) => c.op === 'insert')
      .map((c) => (c.arg as { kind: string }).kind);
    expect(inserts).toEqual(['profile_photo_rules', 'profile_photo_public']);
  });

  it('without migration 0400 the refused public kind is skipped and the rules alone count', async () => {
    const { client } = fakeClient(({ op, arg, table }) => {
      if (op === 'insert' && (arg as { kind: string }).kind === 'profile_photo_public') {
        return { error: { code: '23514', message: 'violates check constraint' } };
      }
      if (table === 'consents' && op === 'select') {
        return { data: [{ kind: 'profile_photo_rules', granted: true }] };
      }
      return {};
    });
    const api = createSupabaseAvatarApi(client);
    await expect(api.acceptRules()).resolves.toBeUndefined();
    await expect(api.rulesAccepted()).resolves.toBe(true);
  });

  it('with 0400 live, both consents are needed', async () => {
    const { client } = fakeClient(({ table }) =>
      table === 'consents' ? { data: [{ kind: 'profile_photo_rules', granted: true }] } : {},
    );
    await expect(createSupabaseAvatarApi(client).rulesAccepted()).resolves.toBe(false);
  });

  it('a failed rules insert is E1', async () => {
    const { client } = fakeClient(({ op }) =>
      op === 'insert' ? { error: { code: '42501', message: 'row-level security' } } : {},
    );
    await expect(createSupabaseAvatarApi(client).acceptRules()).rejects.toMatchObject({
      code: 'E1',
    });
  });

  it('reads the profile without show_photo_in_lounge when that column is missing', async () => {
    const { client, calls } = fakeClient(({ table, arg }) => {
      if (table === 'profiles' && String(arg).includes('show_photo_in_lounge')) {
        return { error: { code: '42703', message: 'column does not exist' } };
      }
      if (table === 'profiles') return { data: PROFILE };
      return { data: [] };
    });
    const state = await createSupabaseAvatarApi(client).load();
    expect(state).toMatchObject({ status: 'none', showInLounge: true });
    expect(calls.filter((c) => c.table === 'profiles')).toHaveLength(2);
  });

  it('a saved photo is never reported as failed when the read afterwards fails', async () => {
    const { client, upload } = fakeClient(({ table, op }) =>
      table === 'profiles' && op === 'select' ? { error: { code: 'XX000', message: 'boom' } } : {},
    );
    const state = await createSupabaseAvatarApi(client).upload(new Blob(['x']));
    expect(upload).toHaveBeenCalledWith(`${ME}/avatar.jpg`, expect.any(Blob), expect.anything());
    expect(state).toMatchObject({ path: `${ME}/avatar.jpg`, status: 'active' });
  });

  it('a storage refusal is E3, not the daily limit', async () => {
    const { client, upload } = fakeClient(() => ({}));
    upload.mockResolvedValueOnce({
      data: null,
      error: { message: 'new row violates row-level security policy' },
    } as never);
    await expect(createSupabaseAvatarApi(client).upload(new Blob(['x']))).rejects.toMatchObject({
      code: 'E3',
    });
  });

  it.each([
    [{ code: 'PD007' }, 'E6'],
    [{ message: 'You have changed your photo 5 times today' }, 'E6'],
    [{ code: '42501', message: 'row-level security' }, 'E3'],
    [new TypeError('Failed to fetch'), 'E5'],
  ])('maps %o to %s', (error, code) => {
    expect(toPhotoFlowError(error, 'E3').code).toBe(code);
  });
});
