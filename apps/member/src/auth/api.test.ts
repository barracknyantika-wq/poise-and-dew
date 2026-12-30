import type { PoiseClient } from '@poise/shared';
import { FunctionsFetchError, FunctionsHttpError } from '@supabase/supabase-js';
import { createSupabaseAuthApi } from './api';

function apiReturning(result: { data: unknown; error: unknown }) {
  const invoke = vi.fn().mockResolvedValue(result);
  const client = { functions: { invoke } } as unknown as PoiseClient;
  return { api: createSupabaseAuthApi(client), invoke };
}
const httpError = (status: number, body: Record<string, string>) =>
  new FunctionsHttpError(new Response(JSON.stringify(body), { status }));

describe('deleteAccount over the Edge Function', () => {
  it('sends only the confirmation word and returns the reference', async () => {
    const { api, invoke } = apiReturning({ data: { reference: 'abc-123' }, error: null });
    await expect(api.deleteAccount()).resolves.toBe('abc-123');
    expect(invoke).toHaveBeenCalledWith('delete-account', { body: { confirm: 'DELETE' } });
  });

  it('asks her to confirm again when the sign-in is stale', async () => {
    const { api } = apiReturning({ data: null, error: httpError(403, { error: 'stale_sign_in' }) });
    await expect(api.deleteAccount()).rejects.toMatchObject({ code: 'stale_sign_in' });
  });

  it("shows the server's words when Paystack blocks the deletion", async () => {
    const message = "We couldn't cancel your subscription, so nothing was deleted.";
    const { api } = apiReturning({
      data: null,
      error: httpError(502, { error: 'paystack', message }),
    });
    await expect(api.deleteAccount()).rejects.toMatchObject({ code: 'delete_blocked', message });
  });

  it('reports offline calmly', async () => {
    const { api } = apiReturning({ data: null, error: new FunctionsFetchError('down') });
    await expect(api.deleteAccount()).rejects.toMatchObject({ code: 'offline' });
  });
});
