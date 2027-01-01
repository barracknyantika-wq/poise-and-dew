// Deno entry point for the delete-account Edge Function (deployed by the team, not from CI yet).
// Secrets are read by name from the Edge Function environment and never logged:
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (provided by Supabase),
//   PAYSTACK_SECRET_KEY (set with `supabase secrets set`).
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { handleDeleteAccount } from './handler.ts';

function secret(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing Edge Function secret ${name}`);
  return value;
}

Deno.serve((req) => {
  const url = secret('SUPABASE_URL');
  const anon = createClient(url, secret('SUPABASE_ANON_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const admin = createClient(url, secret('SUPABASE_SERVICE_ROLE_KEY'), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return handleDeleteAccount(req, {
    async getUser(jwt) {
      const { data, error } = await anon.auth.getUser(jwt);
      return error || !data.user ? null : { id: data.user.id };
    },
    async listChargeableSubscriptions(memberId) {
      const { data, error } = await admin
        .from('subscriptions')
        .select('provider_subscription_code')
        .eq('member_id', memberId)
        .in('status', ['active', 'pending']);
      if (error) throw error;
      return (data ?? []).map((row) => ({ code: row.provider_subscription_code }));
    },
    async removeAvatar(memberId) {
      // remove() succeeds when the file is already gone.
      const { error } = await admin.storage.from('avatars').remove([`${memberId}/avatar.jpg`]);
      if (error) throw error;
    },
    async deleteAccount(memberId) {
      const { data, error } = await admin.rpc('delete_account', { target: memberId });
      if (error) throw error;
      return String(data);
    },
    fetch,
    paystackSecretKey: secret('PAYSTACK_SECRET_KEY'),
    now: () => Date.now(),
  });
});
