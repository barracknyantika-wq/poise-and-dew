import { describe, expect, it, vi } from 'vitest';
import {
  FRESH_SIGN_IN_SECONDS,
  MESSAGES,
  handleDeleteAccount,
  type DeleteAccountDeps,
  type Subscription,
} from './handler.ts';

const NOW = Date.UTC(2027, 0, 10, 9, 0, 0);
const AMARA = '00000000-0000-0000-0000-00000000000a';

/** An unsigned JWT-shaped token: the handler only reads claims after getUser() verified it. */
function token(signedInSecondsAgo: number) {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const amr = [{ method: 'password', timestamp: Math.floor(NOW / 1000) - signedInSecondsAgo }];
  return `${b64({ alg: 'HS256' })}.${b64({ sub: AMARA, amr })}.signature`;
}

function paystackResponse(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status });
}

function setup({
  user = { id: AMARA } as { id: string } | null,
  subscriptions = [] as Subscription[],
  paystack = [] as Response[],
  avatarFails = false,
} = {}) {
  const calls: string[] = [];
  const fetchMock = vi.fn(async (input: string | URL | Request) => {
    calls.push(`paystack ${String(input).replace('https://api.paystack.co', '')}`);
    const next = paystack.shift();
    if (!next) throw new Error('network down');
    return next;
  });
  const deps: DeleteAccountDeps = {
    getUser: vi.fn(async () => user),
    listChargeableSubscriptions: vi.fn(async () => subscriptions),
    removeAvatar: vi.fn(async (id: string) => {
      calls.push(`avatar ${id}`);
      if (avatarFails) throw new Error('storage down');
    }),
    deleteAccount: vi.fn(async (id: string) => {
      calls.push(`delete ${id}`);
      return 'ref-1234';
    }),
    fetch: fetchMock as unknown as typeof fetch,
    paystackSecretKey: 'sk_test_not_a_real_key',
    now: () => NOW,
  };
  return { deps, calls, fetchMock };
}

function request(body: unknown, jwt: string | null = token(30), method = 'POST') {
  return new Request('https://example.test/functions/v1/delete-account', {
    method,
    headers: jwt ? { Authorization: `Bearer ${jwt}` } : {},
    body: method === 'POST' ? JSON.stringify(body) : undefined,
  });
}

describe('delete-account Edge Function', () => {
  it('refuses a caller with no session', async () => {
    const { deps } = setup();
    const res = await handleDeleteAccount(request({ confirm: 'DELETE' }, null), deps);
    expect(res.status).toBe(401);
    expect(deps.deleteAccount).not.toHaveBeenCalled();
  });

  it('refuses a token Supabase does not accept', async () => {
    const { deps } = setup({ user: null });
    const res = await handleDeleteAccount(request({ confirm: 'DELETE' }), deps);
    expect(res.status).toBe(401);
    expect(deps.deleteAccount).not.toHaveBeenCalled();
  });

  it('needs DELETE typed exactly', async () => {
    const { deps } = setup();
    const res = await handleDeleteAccount(request({ confirm: 'delete' }), deps);
    expect(res.status).toBe(400);
    expect((await res.json()).message).toBe(MESSAGES.confirm);
    expect(deps.deleteAccount).not.toHaveBeenCalled();
  });

  it('needs a fresh sign-in', async () => {
    const { deps } = setup();
    const res = await handleDeleteAccount(
      request({ confirm: 'DELETE' }, token(FRESH_SIGN_IN_SECONDS + 60)),
      deps,
    );
    expect(res.status).toBe(403);
    expect(deps.deleteAccount).not.toHaveBeenCalled();
  });

  it('cancels the Paystack subscription before deleting, and deletes only the caller', async () => {
    const { deps, calls } = setup({
      subscriptions: [{ code: 'SUB_abc' }],
      paystack: [
        paystackResponse(200, { status: true, data: { status: 'active', email_token: 'tok' } }),
        paystackResponse(200, { status: true, message: 'Subscription disabled successfully' }),
      ],
    });
    const res = await handleDeleteAccount(
      request({ confirm: 'DELETE', target: '00000000-0000-0000-0000-00000000000b' }),
      deps,
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ reference: 'ref-1234' });
    expect(calls).toEqual([
      'paystack /subscription/SUB_abc',
      'paystack /subscription/disable',
      `avatar ${AMARA}`,
      `delete ${AMARA}`,
    ]);
  });

  it.each([
    ['Paystack answers with an error status', [paystackResponse(500, { status: false })]],
    [
      'Paystack refuses the disable',
      [
        paystackResponse(200, { status: true, data: { status: 'active', email_token: 'tok' } }),
        paystackResponse(400, { status: false, message: 'Subscription not found' }),
      ],
    ],
    [
      'Paystack says ok but status is false',
      [
        paystackResponse(200, { status: true, data: { status: 'active', email_token: 'tok' } }),
        paystackResponse(200, { status: false }),
      ],
    ],
    ['the network is down', []],
  ])('a failed cancel blocks deletion: %s', async (_label, paystack) => {
    const { deps } = setup({ subscriptions: [{ code: 'SUB_abc' }], paystack: [...paystack] });
    const res = await handleDeleteAccount(request({ confirm: 'DELETE' }), deps);
    expect(res.status).toBe(502);
    expect((await res.json()).message).toBe(MESSAGES.paystack);
    expect(deps.deleteAccount).not.toHaveBeenCalled();
    // Her photo stays too, so a retry finds her account whole.
    expect(deps.removeAvatar).not.toHaveBeenCalled();
  });

  it('skips a subscription that will not renew', async () => {
    const { deps, calls } = setup({
      subscriptions: [{ code: 'SUB_done' }],
      paystack: [paystackResponse(200, { status: true, data: { status: 'non-renewing' } })],
    });
    const res = await handleDeleteAccount(request({ confirm: 'DELETE' }), deps);
    expect(res.status).toBe(200);
    expect(calls).toEqual([
      'paystack /subscription/SUB_done',
      `avatar ${AMARA}`,
      `delete ${AMARA}`,
    ]);
  });

  it('an M-Pesa plan has nothing to cancel', async () => {
    const { deps, fetchMock } = setup({ subscriptions: [{ code: null }] });
    const res = await handleDeleteAccount(request({ confirm: 'DELETE' }), deps);
    expect(res.status).toBe(200);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(deps.deleteAccount).toHaveBeenCalledWith(AMARA);
  });

  it('answers the CORS preflight and refuses other methods', async () => {
    const { deps } = setup();
    expect((await handleDeleteAccount(request(null, null, 'OPTIONS'), deps)).status).toBe(200);
    expect((await handleDeleteAccount(request(null, token(30), 'GET'), deps)).status).toBe(405);
  });

  it('reports a database failure without claiming success', async () => {
    const { deps } = setup();
    deps.deleteAccount = vi.fn(async () => {
      throw new Error('db');
    });
    const res = await handleDeleteAccount(request({ confirm: 'DELETE' }), deps);
    expect(res.status).toBe(500);
  });

  it('removes her photo file after Paystack and before her rows (task 1.11)', async () => {
    const { deps, calls } = setup();
    const res = await handleDeleteAccount(request({ confirm: 'DELETE' }), deps);
    expect(res.status).toBe(200);
    expect(deps.removeAvatar).toHaveBeenCalledWith(AMARA);
    expect(calls).toEqual([`avatar ${AMARA}`, `delete ${AMARA}`]);
  });

  it('deletes nothing when the photo file cannot be removed', async () => {
    const { deps } = setup({ avatarFails: true });
    const res = await handleDeleteAccount(request({ confirm: 'DELETE' }), deps);
    expect(res.status).toBe(500);
    expect((await res.json()).message).toBe(MESSAGES.failed);
    expect(deps.deleteAccount).not.toHaveBeenCalled();
  });

  it('a refused request never touches her photo', async () => {
    const { deps } = setup();
    await handleDeleteAccount(request({ confirm: 'nope' }), deps);
    await handleDeleteAccount(
      request({ confirm: 'DELETE' }, token(FRESH_SIGN_IN_SECONDS + 60)),
      deps,
    );
    expect(deps.removeAvatar).not.toHaveBeenCalled();
  });
});
