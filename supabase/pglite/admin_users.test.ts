// Fast local mirror of supabase/tests/admin_users_rls.test.sql (CI's pgTAP run is the source of truth).
import type { PGlite } from '@electric-sql/pglite';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { asUser, createTestDb } from './db';

const ADMIN = '11111111-1111-1111-1111-111111111111';
const MEMBER = '22222222-2222-2222-2222-222222222222';

describe('admin_users RLS', () => {
  let db: PGlite;

  beforeAll(async () => {
    db = await createTestDb();
    await db.exec(`
      insert into auth.users (id, email) values
        ('${ADMIN}', 'admin@example.test'),
        ('${MEMBER}', 'member@example.test');
      insert into public.admin_users (user_id, role) values ('${ADMIN}', 'owner');
    `);
  });

  afterAll(async () => {
    await db?.close();
  });

  it('has RLS enabled', async () => {
    const res = await db.query<{ relrowsecurity: boolean }>(
      `select relrowsecurity from pg_class where oid = 'public.admin_users'::regclass`,
    );
    expect(res.rows[0]?.relrowsecurity).toBe(true);
  });

  it('denies anonymous visitors', async () => {
    await expect(
      asUser(db, null, (tx) => tx.query('select * from public.admin_users')),
    ).rejects.toThrow(/permission denied/);
  });

  it('shows a member no admin rows and is_admin() is false', async () => {
    const { count, isAdmin } = await asUser(db, MEMBER, async (tx) => {
      const c = await tx.query<{ count: number }>(
        'select count(*)::int as count from public.admin_users',
      );
      const a = await tx.query<{ is_admin: boolean }>('select public.is_admin() as is_admin');
      return { count: c.rows[0]?.count, isAdmin: a.rows[0]?.is_admin };
    });
    expect(count).toBe(0);
    expect(isAdmin).toBe(false);
  });

  it('stops a member from making herself an admin', async () => {
    await expect(
      asUser(db, MEMBER, (tx) =>
        tx.query(`insert into public.admin_users (user_id, role) values ($1, 'owner')`, [MEMBER]),
      ),
    ).rejects.toThrow(/permission denied/);
  });

  it('stops a member from deleting admin rows', async () => {
    await expect(
      asUser(db, MEMBER, (tx) => tx.query('delete from public.admin_users')),
    ).rejects.toThrow(/permission denied/);
  });

  it('lets an admin read admin rows and is_admin() is true', async () => {
    const { count, isAdmin } = await asUser(db, ADMIN, async (tx) => {
      const c = await tx.query<{ count: number }>(
        'select count(*)::int as count from public.admin_users',
      );
      const a = await tx.query<{ is_admin: boolean }>('select public.is_admin() as is_admin');
      return { count: c.rows[0]?.count, isAdmin: a.rows[0]?.is_admin };
    });
    expect(count).toBe(1);
    expect(isAdmin).toBe(true);
  });
});
