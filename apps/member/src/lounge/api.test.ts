import type { PoiseClient } from '@poise/shared';
import { createSupabaseLoungeApi, toLoungeProblem } from './api';

describe('LoungeApi over Supabase', () => {
  it('reads my_access and maps it, defaulting anything unknown to closed', async () => {
    const rpc = vi.fn().mockResolvedValue({
      data: { plan: 'member', circles_flag: true, can_use_circles: true, nickname: 'AloeAmara' },
      error: null,
    });
    const api = createSupabaseLoungeApi({ rpc } as unknown as PoiseClient);
    await expect(api.loadAccess()).resolves.toEqual({
      plan: 'member',
      circlesFlag: true,
      careFlag: false,
      canUseCircles: true,
      canAddCare: false,
      rulesAccepted: false,
      careConsent: false,
      nickname: 'AloeAmara',
    });
    expect(rpc).toHaveBeenCalledWith('my_access');
  });

  it('treats an unexpected plan as Essential', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: { plan: 'gold' }, error: null });
    const api = createSupabaseLoungeApi({ rpc } as unknown as PoiseClient);
    expect((await api.loadAccess()).plan).toBe('essential');
  });

  it.each([
    ['23505', 'nickname_taken'],
    ['23514', 'nickname_invalid'],
    ['PD004', 'nickname_real_name'],
    ['PD003', 'nickname_too_soon'],
    ['42501', 'not_allowed'],
    ['XX000', 'unknown'],
  ])('maps database code %s to %s', (code, expected) => {
    expect(toLoungeProblem({ code }).code).toBe(expected);
  });

  it('maps a network failure to offline', () => {
    expect(toLoungeProblem(new TypeError('Failed to fetch')).code).toBe('offline');
  });
});
