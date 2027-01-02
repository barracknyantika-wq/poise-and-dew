import { nicknameProblem } from '@poise/shared';
import {
  LoungeProblem,
  type LoungeAccess,
  type LoungeApi,
  type LoungeCircle,
  type LoungePost,
  type LoungeReply,
  type ReportTarget,
} from './api';

export interface FakeLoungeApi extends LoungeApi {
  access: LoungeAccess;
  setOffline(offline: boolean): void;
  /** Nicknames other members already use. */
  takenNicknames: Set<string>;
  /** Fake members of the Lounge: nickname, and whether her photo is visible. */
  authors: Map<string, { nickname: string; photo: boolean }>;
  reports: { target: ReportTarget; targetId: string; reason: string }[];
  blocked: Set<string>;
  /** Signed photo URLs fail (the avatar falls back to the initial). */
  failPhotos(fail: boolean): void;
}

const tint = (from: string, to: string) =>
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${from}"/><stop offset="1" stop-color="${to}"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><circle cx="50" cy="40" r="17" fill="#3B2230" opacity=".45"/><path d="M18 100c4-22 17-33 32-33s28 11 32 33z" fill="#3B2230" opacity=".45"/></svg>`,
  );

/** Stand-ins for members' photos: soft gradients with a figure, never a real person. */
export const FAKE_LOUNGE_PHOTOS: Record<string, string> = {
  'm-coils': tint('#F1DDD9', '#B98A4E'),
  'm-nails': tint('#F6E4E6', '#7C3A4E'),
  'm-glow': tint('#E3ECDD', '#6F8A66'),
};

const CIRCLES: Omit<LoungeCircle, 'joined'>[] = [
  {
    id: 'c-everyone',
    slug: 'everyone',
    name: 'Everyone',
    description: 'For every member of Poise and Dew.',
  },
  {
    id: 'c-skin',
    slug: 'skin',
    name: 'Skin',
    description: 'Skin care routines, products and questions.',
  },
  {
    id: 'c-hair',
    slug: 'hair',
    name: 'Hair',
    description: 'Hair care for every pattern and porosity.',
  },
  {
    id: 'c-nails',
    slug: 'nails',
    name: 'Nails',
    description: 'Natural, gel and everything nails.',
  },
  {
    id: 'c-goals',
    slug: 'goals',
    name: 'Goals',
    description: 'Glow goals, habits and encouragement.',
  },
];

const SEED_POSTS: LoungePost[] = [
  {
    id: 'p-1',
    circleId: 'c-hair',
    authorId: 'm-coils',
    body: 'Wash day tip: I now do the LOC method on damp hair and my 4C curls stay soft until Thursday.',
    createdAt: '2026-12-22T09:10:00+03:00',
    replyCount: 2,
  },
  {
    id: 'p-2',
    circleId: 'c-hair',
    authorId: 'm-dewy',
    body: 'Has anyone tried a satin pillowcase for breakage? Worth it, or is a bonnet enough?',
    createdAt: '2026-12-22T07:45:00+03:00',
    replyCount: 1,
  },
  {
    id: 'p-3',
    circleId: 'c-hair',
    authorId: 'm-glow',
    body: 'Three weeks of scalp massage every evening. Slow progress, but my edges are filling in.',
    createdAt: '2026-12-21T20:30:00+03:00',
    replyCount: 0,
  },
  {
    id: 'p-4',
    circleId: 'c-hair',
    authorId: 'm-aloe',
    body: 'Protective style ideas for a wedding in January? Something that lasts two weeks.',
    createdAt: '2026-12-21T16:05:00+03:00',
    replyCount: 0,
  },
];

const SEED_REPLIES: LoungeReply[] = [
  {
    id: 'r-1',
    postId: 'p-1',
    authorId: 'm-nails',
    body: 'Trying this on Saturday. Which oil do you seal with?',
    createdAt: '2026-12-22T09:40:00+03:00',
  },
  {
    id: 'r-2',
    postId: 'p-1',
    authorId: 'm-dewy',
    body: 'Same here, LOC changed everything for me too.',
    createdAt: '2026-12-22T10:05:00+03:00',
  },
  {
    id: 'r-3',
    postId: 'p-2',
    authorId: 'm-coils',
    body: 'I use both. The pillowcase catches the nights the bonnet slips off.',
    createdAt: '2026-12-22T08:20:00+03:00',
  },
];

/** The gates as they open: Essential with the circles and care flags on. */
export const ESSENTIAL_ACCESS: LoungeAccess = {
  plan: 'essential',
  circlesFlag: true,
  careFlag: true,
  canUseCircles: false,
  canAddCare: false,
  rulesAccepted: false,
  careConsent: false,
  nickname: null,
};

/** Named states for tests and the screenshot build (?lounge=...). */
export const LOUNGE_PRESETS: Record<string, LoungeAccess> = {
  off: { ...ESSENTIAL_ACCESS, circlesFlag: false, careFlag: false },
  essential: ESSENTIAL_ACCESS,
  join: { ...ESSENTIAL_ACCESS, plan: 'member', canUseCircles: true },
  member: {
    ...ESSENTIAL_ACCESS,
    plan: 'member',
    canUseCircles: true,
    rulesAccepted: true,
    nickname: 'PetalGlow7',
  },
  consent: {
    ...ESSENTIAL_ACCESS,
    plan: 'pro',
    canUseCircles: true,
    rulesAccepted: true,
    nickname: 'PetalGlow7',
  },
  pro: {
    ...ESSENTIAL_ACCESS,
    plan: 'pro',
    canUseCircles: true,
    canAddCare: true,
    rulesAccepted: true,
    careConsent: true,
    nickname: 'PetalGlow7',
  },
};

/**
 * In-memory LoungeApi. Mirrors the server: plan and flag gates, nickname rules, and what
 * lounge_authors returns (a photo path only when visible; reported or blocked members hidden).
 */
export function createFakeLoungeApi(start: LoungeAccess = ESSENTIAL_ACCESS): FakeLoungeApi {
  let offline = false;
  let photosFail = false;
  const joined = new Set<string>(start.canUseCircles && start.nickname ? ['c-hair'] : []);
  const online = () => {
    if (offline) throw new LoungeProblem('offline');
  };
  const inLounge = () => {
    online();
    if (!api.access.canUseCircles) throw new LoungeProblem('not_allowed');
  };
  const reported = (target: ReportTarget, id: string) =>
    api.reports.some((r) => r.target === target && r.targetId === id);
  const visiblePost = (p: LoungePost) =>
    joined.has(p.circleId) && !api.blocked.has(p.authorId) && !reported('post', p.id);
  const visibleReplies = (postId: string) =>
    SEED_REPLIES.filter(
      (r) => r.postId === postId && !api.blocked.has(r.authorId) && !reported('comment', r.id),
    );
  const withCount = (p: LoungePost): LoungePost => ({
    ...p,
    replyCount: visibleReplies(p.id).length,
  });
  const photoVisible = (memberId: string) =>
    Boolean(api.authors.get(memberId)?.photo) &&
    !api.blocked.has(memberId) &&
    !reported('profile_photo', memberId);

  const api: FakeLoungeApi = {
    access: { ...start },
    takenNicknames: new Set(['dewyrose42']),
    authors: new Map([
      ['m-coils', { nickname: 'ShineCoils', photo: true }],
      ['m-dewy', { nickname: 'DewyMorning', photo: false }],
      ['m-glow', { nickname: 'GlowGetter', photo: true }],
      ['m-aloe', { nickname: 'AloeVera22', photo: false }],
      ['m-nails', { nickname: 'NailedItNia', photo: true }],
    ]),
    reports: [],
    blocked: new Set(),
    setOffline(value) {
      offline = value;
    },
    failPhotos(fail) {
      photosFail = fail;
    },
    async listCircles() {
      inLounge();
      return CIRCLES.map((c) => ({ ...c, joined: joined.has(c.id) }));
    },
    async joinCircle(circleId) {
      inLounge();
      joined.add(circleId);
    },
    async listPosts(circleId) {
      inLounge();
      return SEED_POSTS.filter((p) => p.circleId === circleId && visiblePost(p)).map(withCount);
    },
    async getPost(postId) {
      inLounge();
      const post = SEED_POSTS.find((p) => p.id === postId);
      if (!post || !visiblePost(post)) return null;
      return { post: withCount(post), replies: visibleReplies(postId) };
    },
    async loadAuthors(memberIds) {
      inLounge();
      return [...new Set(memberIds)]
        .filter((id) => api.authors.has(id) && !api.blocked.has(id))
        .map((id) => ({
          memberId: id,
          nickname: api.authors.get(id)!.nickname,
          avatarPath: photoVisible(id) ? `${id}/avatar.jpg` : null,
        }));
    },
    async photoUrl(path) {
      online();
      if (photosFail) throw new LoungeProblem('unknown');
      const url = FAKE_LOUNGE_PHOTOS[path.split('/')[0]];
      if (!url) throw new LoungeProblem('unknown');
      return url;
    },
    async report(target, targetId, reason) {
      inLounge();
      if (reported(target, targetId)) throw new LoungeProblem('already_reported');
      if (target === 'profile_photo' && !photoVisible(targetId)) {
        throw new LoungeProblem('not_allowed');
      }
      api.reports.push({ target, targetId, reason });
    },
    async block(memberId) {
      inLounge();
      api.blocked.add(memberId);
    },
    async loadAccess() {
      if (offline) throw new LoungeProblem('offline');
      return { ...api.access };
    },
    async joinLounge(nickname) {
      if (offline) throw new LoungeProblem('offline');
      if (!api.access.canUseCircles) throw new LoungeProblem('not_allowed');
      if (nicknameProblem(nickname)) throw new LoungeProblem('nickname_invalid');
      if (api.takenNicknames.has(nickname.trim().toLowerCase())) {
        throw new LoungeProblem('nickname_taken');
      }
      api.access = { ...api.access, nickname: nickname.trim(), rulesAccepted: true };
    },
    async grantCareConsent() {
      if (offline) throw new LoungeProblem('offline');
      const careOpen = api.access.careFlag && api.access.plan === 'pro';
      api.access = { ...api.access, careConsent: true, canAddCare: careOpen };
    },
  };
  return api;
}
