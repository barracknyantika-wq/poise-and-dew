import type { PoiseClient } from '@poise/shared';
import { createSignedUrlCache, AVATAR_BUCKET, SIGNED_URL_SECONDS } from '../avatar/api';
import { isAuthRetryableFetchError } from '@supabase/supabase-js';

export type PlanKey = 'essential' | 'member' | 'pro';

/** Her Lounge and Care gates, from my_access() (the same helpers RLS uses). */
export interface LoungeAccess {
  plan: PlanKey;
  circlesFlag: boolean;
  careFlag: boolean;
  canUseCircles: boolean;
  canAddCare: boolean;
  rulesAccepted: boolean;
  careConsent: boolean;
  nickname: string | null;
}

export interface LoungeCircle {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  joined: boolean;
}

/** What the Lounge may know about another member: her nickname and, if allowed, a photo path. */
export interface LoungeAuthor {
  memberId: string;
  nickname: string;
  /** Set only when lounge_authors says her photo is visible to the caller. */
  avatarPath: string | null;
}

export interface LoungePost {
  id: string;
  circleId: string;
  authorId: string;
  body: string;
  createdAt: string;
  replyCount: number;
}

export interface LoungeReply {
  id: string;
  postId: string;
  authorId: string;
  body: string;
  createdAt: string;
}

export type ReportTarget = 'post' | 'comment' | 'profile_photo';
export const REPORT_REASONS = [
  { value: 'spam', label: 'Spam or selling' },
  { value: 'harassment', label: 'Bullying or harassment' },
  { value: 'hate', label: 'Hate' },
  { value: 'sexual', label: 'Nudity or sexual content' },
  { value: 'misinformation', label: 'False or harmful advice' },
  { value: 'self_harm', label: 'Self harm' },
  { value: 'other', label: 'Something else' },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]['value'];

export type LoungeProblemCode =
  | 'offline'
  | 'nickname_taken'
  | 'nickname_invalid'
  | 'nickname_real_name'
  | 'nickname_too_soon'
  | 'not_allowed'
  | 'already_reported'
  | 'unknown';

const MESSAGES: Record<LoungeProblemCode, string> = {
  offline: 'You seem to be offline. Please connect and try again.',
  nickname_taken: 'That nickname is taken. Try another, or shuffle for a new one.',
  nickname_invalid: 'Use 3 to 24 letters or numbers. A dot, dash or underscore is fine.',
  nickname_real_name: 'Please choose a nickname that is not your real name.',
  nickname_too_soon: 'You can change your nickname once every 30 days.',
  not_allowed: 'This needs a paid plan. Please check your membership.',
  already_reported: 'You have already reported this. Thank you.',
  unknown: 'Something went wrong on our side. Please try again in a moment.',
};

export class LoungeProblem extends Error {
  readonly code: LoungeProblemCode;
  constructor(code: LoungeProblemCode) {
    super(MESSAGES[code]);
    this.name = 'LoungeProblem';
    this.code = code;
  }
}

export const COMMUNITY_RULES_VERSION = 'community-rules-v1';
export const CARE_CONSENT_VERSION = 'care-v1';

/** Maps a PostgREST or network error to a calm LoungeProblem. */
export function toLoungeProblem(error: unknown): LoungeProblem {
  if (error instanceof LoungeProblem) return error;
  if (
    isAuthRetryableFetchError(error) ||
    (error instanceof TypeError && /fetch|network/i.test(error.message))
  ) {
    return new LoungeProblem('offline');
  }
  const code = (error as { code?: string } | null)?.code ?? '';
  if (code === '23505') return new LoungeProblem('nickname_taken');
  if (code === '23514') return new LoungeProblem('nickname_invalid');
  if (code === 'PD004') return new LoungeProblem('nickname_real_name');
  if (code === 'PD003') return new LoungeProblem('nickname_too_soon');
  if (code === '42501') return new LoungeProblem('not_allowed');
  return new LoungeProblem('unknown');
}

export interface LoungeApi {
  loadAccess(): Promise<LoungeAccess>;
  /** Saves her nickname and her acceptance of the community rules. */
  joinLounge(nickname: string): Promise<void>;
  grantCareConsent(): Promise<void>;
  /** Active circles, with the ones she has joined marked. */
  listCircles(): Promise<LoungeCircle[]>;
  joinCircle(circleId: string): Promise<void>;
  /** Newest first. Only what RLS lets her see (published, her circles, not blocked or reported). */
  listPosts(circleId: string): Promise<LoungePost[]>;
  getPost(postId: string): Promise<{ post: LoungePost; replies: LoungeReply[] } | null>;
  /** Nicknames and, when visible, photo paths (lounge_authors). Nothing else about her. */
  loadAuthors(memberIds: string[]): Promise<LoungeAuthor[]>;
  /** A signed URL for a photo path lounge_authors returned (1 hour, reused while fresh). */
  photoUrl(path: string): Promise<string>;
  report(
    target: ReportTarget,
    targetId: string,
    reason: ReportReason,
    note?: string,
  ): Promise<void>;
  block(memberId: string): Promise<void>;
}

function asAccess(raw: Record<string, unknown>): LoungeAccess {
  const plan = raw.plan === 'member' || raw.plan === 'pro' ? raw.plan : 'essential';
  return {
    plan,
    circlesFlag: raw.circles_flag === true,
    careFlag: raw.care_flag === true,
    canUseCircles: raw.can_use_circles === true,
    canAddCare: raw.can_add_care === true,
    rulesAccepted: raw.rules_accepted === true,
    careConsent: raw.care_consent === true,
    nickname: typeof raw.nickname === 'string' ? raw.nickname : null,
  };
}

export function createSupabaseLoungeApi(client: PoiseClient): LoungeApi {
  const photoCache = createSignedUrlCache();
  async function run<R extends { error: unknown }>(fn: () => PromiseLike<R>): Promise<R> {
    let result: R;
    try {
      result = await fn();
    } catch (error) {
      throw toLoungeProblem(error);
    }
    if (result.error) throw toLoungeProblem(result.error);
    return result;
  }

  return {
    async loadAccess() {
      const { data } = await run(() => client.rpc('my_access'));
      return asAccess((data ?? {}) as Record<string, unknown>);
    },
    async joinLounge(nickname) {
      const { data: session } = await client.auth.getSession();
      const memberId = session.session?.user.id;
      if (!memberId) throw new LoungeProblem('not_allowed');
      await run(() =>
        client
          .from('nicknames')
          .upsert({ member_id: memberId, nickname: nickname.trim() }, { onConflict: 'member_id' }),
      );
      await run(() =>
        client.from('consents').insert({
          kind: 'community_rules',
          granted: true,
          wording_version: COMMUNITY_RULES_VERSION,
        }),
      );
    },
    async grantCareConsent() {
      await run(() =>
        client
          .from('consents')
          .insert({ kind: 'care', granted: true, wording_version: CARE_CONSENT_VERSION }),
      );
    },
    async listCircles() {
      const [circles, mine] = await Promise.all([
        run(() =>
          client
            .from('circles')
            .select('id, slug, name, description')
            .eq('is_active', true)
            .order('sort_order'),
        ),
        run(() => client.from('circle_members').select('circle_id')),
      ]);
      const joined = new Set((mine.data ?? []).map((row) => row.circle_id));
      return (circles.data ?? []).map((c) => ({
        id: c.id,
        slug: c.slug,
        name: c.name,
        description: c.description,
        joined: joined.has(c.id),
      }));
    },
    async joinCircle(circleId) {
      await run(() => client.from('circle_members').insert({ circle_id: circleId }));
    },
    async listPosts(circleId) {
      const { data } = await run(() =>
        client
          .from('posts')
          .select('id, circle_id, author_id, body, created_at, comments(count)')
          .eq('circle_id', circleId)
          .order('created_at', { ascending: false })
          .limit(50),
      );
      return (data ?? []).map(asPost);
    },
    async getPost(postId) {
      const [post, replies] = await Promise.all([
        run(() =>
          client
            .from('posts')
            .select('id, circle_id, author_id, body, created_at, comments(count)')
            .eq('id', postId)
            .maybeSingle(),
        ),
        run(() =>
          client
            .from('comments')
            .select('id, post_id, author_id, body, created_at')
            .eq('post_id', postId)
            .order('created_at'),
        ),
      ]);
      if (!post.data) return null;
      return {
        post: asPost(post.data),
        replies: (replies.data ?? []).map((r) => ({
          id: r.id,
          postId: r.post_id,
          authorId: r.author_id,
          body: r.body,
          createdAt: r.created_at,
        })),
      };
    },
    async loadAuthors(memberIds) {
      const ids = [...new Set(memberIds)].slice(0, 100);
      if (ids.length === 0) return [];
      const { data } = await run(() => client.rpc('lounge_authors', { ids }));
      return (data ?? []).map((row) => ({
        memberId: row.member_id,
        nickname: row.nickname,
        avatarPath: row.avatar_path,
      }));
    },
    async photoUrl(path) {
      const cached = photoCache.get(path);
      if (cached) return cached;
      const { data, error } = await client.storage
        .from(AVATAR_BUCKET)
        .createSignedUrl(path, SIGNED_URL_SECONDS);
      if (error || !data?.signedUrl) throw toLoungeProblem(error ?? new Error('no url'));
      photoCache.set(path, data.signedUrl);
      return data.signedUrl;
    },
    async report(target, targetId, reason, note) {
      try {
        await run(() =>
          client.from('reports').insert({
            target_type: target,
            target_id: targetId,
            reason,
            note: note?.trim() ? note.trim().slice(0, 300) : null,
          }),
        );
      } catch (error) {
        // A unique clash here means she reported it before, not a nickname.
        if (error instanceof LoungeProblem && error.code === 'nickname_taken') {
          throw new LoungeProblem('already_reported');
        }
        throw error;
      }
    },
    async block(memberId) {
      await run(() => client.from('blocks').insert({ blocked_id: memberId }));
    },
  };
}

function asPost(row: {
  id: string;
  circle_id: string;
  author_id: string;
  body: string;
  created_at: string;
  comments?: unknown;
}): LoungePost {
  const count = Array.isArray(row.comments)
    ? Number((row.comments[0] as { count?: number } | undefined)?.count ?? 0)
    : 0;
  return {
    id: row.id,
    circleId: row.circle_id,
    authorId: row.author_id,
    body: row.body,
    createdAt: row.created_at,
    replyCount: count,
  };
}
