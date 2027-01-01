// Deno entry point for the remove-avatar Edge Function (deployed by the team, not from CI yet).
// Secrets are read by name from the Edge Function environment and never logged:
//   SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY (provided by Supabase).
import { createClient } from 'npm:@supabase/supabase-js@2.121.0';
import { handleRemoveAvatar } from './handler.ts';

function secret(name: string): string {
  const value = Deno.env.get(name);
  if (!value) throw new Error(`Missing Edge Function secret ${name}`);
  return value;
}

const NO_SESSION = { persistSession: false, autoRefreshToken: false } as const;

Deno.serve((req) => {
  const url = secret('SUPABASE_URL');
  const anonKey = secret('SUPABASE_ANON_KEY');
  const anon = createClient(url, anonKey, { auth: NO_SESSION });
  const admin = createClient(url, secret('SUPABASE_SERVICE_ROLE_KEY'), { auth: NO_SESSION });

  return handleRemoveAvatar(req, {
    async getUser(jwt) {
      const { data, error } = await anon.auth.getUser(jwt);
      return error || !data.user ? null : { id: data.user.id };
    },
    async removeAvatarRow(jwt, target, reason) {
      // The caller's own session, so private.is_admin() decides inside the database.
      const asCaller = createClient(url, anonKey, {
        auth: NO_SESSION,
        global: { headers: { Authorization: `Bearer ${jwt}` } },
      });
      const { error } = await asCaller.rpc('remove_avatar', { target, reason });
      if (error) throw error;
    },
    async deleteFile(path) {
      // remove() succeeds when the file is already gone.
      const { error } = await admin.storage.from('avatars').remove([path]);
      if (error) throw error;
    },
  });
});
