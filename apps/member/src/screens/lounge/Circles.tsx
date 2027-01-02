import { Button, Card, InlineAlert, Sheet, Skeleton } from '@poise/ui';
import { Ban, Flag, ImageOff, MessageCircle, MoreHorizontal } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useHideNav } from '../../app/NavChrome';
import {
  LoungeProblem,
  REPORT_REASONS,
  type LoungeAuthor,
  type LoungeCircle,
  type LoungePost,
  type LoungeReply,
  type ReportReason,
  type ReportTarget,
} from '../../lounge/api';
import { useLoungeApi } from '../../lounge/LoungeProvider';
import { timeAgo, useAuthors } from '../../lounge/useLounge';
import { BackButton } from '../parts';
import { LoungeAvatar } from './LoungeAvatar';

const calm = (error: unknown) =>
  (error instanceof LoungeProblem ? error : new LoungeProblem('unknown')).message;

/** The circles list: joined circles open their feed; the rest offer Join. */
export function CirclesHome({
  nickname,
  onOpen,
}: {
  nickname: string;
  onOpen: (circle: LoungeCircle) => void;
}) {
  const api = useLoungeApi();
  const [circles, setCircles] = useState<LoungeCircle[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.listCircles().then(
      (rows) => active && setCircles(rows),
      (e: unknown) => active && setError(calm(e)),
    );
    return () => {
      active = false;
    };
  }, [api]);

  async function join(circle: LoungeCircle) {
    setBusy(circle.id);
    setError(null);
    try {
      await api.joinCircle(circle.id);
      setCircles(
        (rows) => rows?.map((c) => (c.id === circle.id ? { ...c, joined: true } : c)) ?? rows,
      );
    } catch (e) {
      setError(calm(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div>
      <p className="type-meta mb-3 text-muted">You&apos;re in as {nickname}.</p>
      {error && (
        <InlineAlert tone="error" className="mb-3">
          {error}
        </InlineAlert>
      )}
      {circles === null && !error ? (
        <div role="status" aria-label="Loading circles" className="space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-20 w-full" />
        </div>
      ) : (
        <ul className="space-y-3">
          {(circles ?? []).map((circle) => (
            <li key={circle.id}>
              <Card className="flex items-center gap-3 p-4">
                <div className="min-w-0 flex-1">
                  <h2 className="type-headline text-[19px] text-plum">{circle.name}</h2>
                  {circle.description && (
                    <p className="text-[13.5px] text-muted">{circle.description}</p>
                  )}
                </div>
                {circle.joined ? (
                  <Button
                    variant="secondary"
                    className="min-h-12 shrink-0 px-5"
                    onClick={() => onOpen(circle)}
                    aria-label={`Open ${circle.name}`}
                  >
                    Open
                  </Button>
                ) : (
                  <Button
                    className="min-h-12 shrink-0 px-5"
                    disabled={busy === circle.id}
                    onClick={() => void join(circle)}
                    aria-label={`Join ${circle.name}`}
                  >
                    Join
                  </Button>
                )}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type MenuTarget = {
  kind: 'post' | 'comment';
  id: string;
  author: LoungeAuthor;
};

/** Nickname, photo or initial, time, and the options button. */
function AuthorRow({
  author,
  authorId,
  createdAt,
  now,
  dense,
  onMenu,
}: {
  author: LoungeAuthor | undefined;
  authorId: string;
  createdAt: string;
  now: Date;
  dense?: boolean;
  onMenu?: () => void;
}) {
  const nickname = author?.nickname ?? 'Member';
  return (
    <div className="flex items-center gap-2.5" data-author={authorId}>
      <LoungeAvatar nickname={nickname} path={author?.avatarPath ?? null} dense={dense} />
      <p className="min-w-0 flex-1 truncate text-[14px]">
        <span className="font-semibold text-plum">{nickname}</span>
        <span className="text-muted"> · {timeAgo(createdAt, now)}</span>
      </p>
      {onMenu && author && (
        <button
          type="button"
          onClick={onMenu}
          aria-label={`Options for ${nickname}`}
          className="-me-3 flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-pale-rose"
        >
          <MoreHorizontal className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

function MenuRow({
  icon,
  label,
  danger,
  onPress,
}: {
  icon: ReactNode;
  label: string;
  danger?: boolean;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPress}
      className={`flex min-h-14 w-full cursor-pointer items-center gap-3.5 rounded-2xl px-3 text-start text-[16px] font-semibold hover:bg-pale-rose ${danger ? 'text-danger' : 'text-plum'}`}
    >
      <span
        aria-hidden="true"
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${danger ? 'bg-danger-soft' : 'bg-rose text-burgundy'}`}
      >
        {icon}
      </span>
      {label}
    </button>
  );
}

const REPORT_TITLES: Record<ReportTarget, string> = {
  post: 'Report post',
  comment: 'Report reply',
  profile_photo: 'Report profile photo',
};

/**
 * The author options (report the post or reply, report the profile photo, block) and the one
 * report sheet they share. After a report or a block the item hides at once, as on the server.
 */
function useSafetySheets({ onChanged }: { onChanged: () => void }) {
  const api = useLoungeApi();
  const [menu, setMenu] = useState<MenuTarget | null>(null);
  const [report, setReport] = useState<{
    target: ReportTarget;
    id: string;
    nickname: string;
  } | null>(null);
  const [blocking, setBlocking] = useState<LoungeAuthor | null>(null);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [thanks, setThanks] = useState<string | null>(null);
  useHideNav(menu !== null || report !== null || blocking !== null);

  function startReport(target: ReportTarget, id: string, nickname: string) {
    setMenu(null);
    setReason(null);
    setNote('');
    setError(null);
    setReport({ target, id, nickname });
  }

  async function send() {
    if (!report || !reason) return;
    setBusy(true);
    setError(null);
    try {
      await api.report(report.target, report.id, reason, note);
      setReport(null);
      setThanks('Thank you for telling us. We will look at it within 24 hours.');
      onChanged();
    } catch (e) {
      setError(calm(e));
    } finally {
      setBusy(false);
    }
  }

  async function block() {
    if (!blocking) return;
    setBusy(true);
    setError(null);
    try {
      await api.block(blocking.memberId);
      setThanks(`You will no longer see ${blocking.nickname}, and she will not see you.`);
      setBlocking(null);
      onChanged();
    } catch (e) {
      setError(calm(e));
    } finally {
      setBusy(false);
    }
  }

  const sheets = (
    <>
      <Sheet open={menu !== null} onClose={() => setMenu(null)} title="Options">
        {menu && (
          <div className="space-y-1">
            <MenuRow
              icon={<Flag className="h-5 w-5" strokeWidth={1.8} />}
              label={menu.kind === 'post' ? 'Report post' : 'Report reply'}
              onPress={() => startReport(menu.kind, menu.id, menu.author.nickname)}
            />
            {menu.author.avatarPath && (
              <MenuRow
                icon={<ImageOff className="h-5 w-5" strokeWidth={1.8} />}
                label="Report profile photo"
                onPress={() =>
                  startReport('profile_photo', menu.author.memberId, menu.author.nickname)
                }
              />
            )}
            <MenuRow
              icon={<Ban className="h-5 w-5" strokeWidth={1.8} />}
              label={`Block ${menu.author.nickname}`}
              danger
              onPress={() => {
                setError(null);
                setBlocking(menu.author);
                setMenu(null);
              }}
            />
          </div>
        )}
      </Sheet>

      <Sheet
        open={report !== null}
        onClose={() => setReport(null)}
        title={report ? REPORT_TITLES[report.target] : ''}
      >
        {report && (
          <div className="text-start">
            <p className="type-body -mt-1 mb-3 text-muted">
              {report.target === 'profile_photo'
                ? `What is wrong with ${report.nickname}'s photo? It stays private to our moderators who review it.`
                : 'What is wrong with it? Your report is private.'}
            </p>
            <div role="radiogroup" aria-label="Reason" className="flex flex-wrap gap-2">
              {REPORT_REASONS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  role="radio"
                  aria-checked={reason === r.value}
                  onClick={() => setReason(r.value)}
                  className={`min-h-12 cursor-pointer rounded-full border px-4 text-[14px] font-semibold ${
                    reason === r.value
                      ? 'border-burgundy bg-burgundy text-white'
                      : 'border-line bg-surface text-plum'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <label className="mt-4 block">
              <span className="mb-1.5 block text-[13px] font-semibold text-muted">
                Anything to add (optional)
              </span>
              <textarea
                value={note}
                maxLength={300}
                rows={2}
                onChange={(e) => setNote(e.target.value)}
                className="w-full rounded-[var(--radius-field)] border border-line bg-surface px-4 py-3 text-[15px] text-plum"
              />
            </label>
            {error && (
              <InlineAlert tone="error" className="mt-3">
                {error}
              </InlineAlert>
            )}
            <Button
              block
              className="mt-4 min-h-12"
              disabled={!reason || busy}
              onClick={() => void send()}
            >
              Send report
            </Button>
          </div>
        )}
      </Sheet>

      <Sheet
        open={blocking !== null}
        onClose={() => setBlocking(null)}
        title={blocking ? `Block ${blocking.nickname}?` : ''}
      >
        <p className="type-body -mt-1 text-muted">
          You will not see each other&apos;s posts, replies or photos. She is not told.
        </p>
        {error && (
          <InlineAlert tone="error" className="mt-3">
            {error}
          </InlineAlert>
        )}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button variant="secondary" className="min-h-12" onClick={() => setBlocking(null)}>
            Cancel
          </Button>
          <Button className="min-h-12" disabled={busy} onClick={() => void block()}>
            Block
          </Button>
        </div>
      </Sheet>
    </>
  );

  return {
    openMenu: setMenu,
    thanks,
    clearThanks: () => setThanks(null),
    sheets,
  };
}

function Thanks({ text, onClose }: { text: string | null; onClose: () => void }) {
  if (!text) return null;
  return (
    <div role="status" className="mb-3">
      <InlineAlert tone="info">
        {text}{' '}
        <button type="button" onClick={onClose} className="min-h-12 font-semibold underline">
          OK
        </button>
      </InlineAlert>
    </div>
  );
}

/** One circle's posts, newest first (read only in this release). */
export function LoungeFeed({
  circle,
  now,
  onBack,
  onOpenPost,
}: {
  circle: LoungeCircle;
  now: Date;
  onBack: () => void;
  onOpenPost: (post: LoungePost) => void;
}) {
  const api = useLoungeApi();
  const [posts, setPosts] = useState<LoungePost[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const { authors, refresh } = useAuthors((posts ?? []).map((p) => p.authorId));
  const safety = useSafetySheets({
    onChanged: () => {
      setVersion((v) => v + 1);
      refresh();
    },
  });

  useEffect(() => {
    let active = true;
    api.listPosts(circle.id).then(
      (rows) => active && setPosts(rows),
      (e: unknown) => active && setError(calm(e)),
    );
    return () => {
      active = false;
    };
  }, [api, circle.id, version]);

  return (
    <section aria-label={`${circle.name} circle`}>
      <BackButton label="Circles" onClick={onBack} />
      <h2 className="type-headline mt-1 text-[24px] text-plum">{circle.name}</h2>
      {circle.description && <p className="type-meta mb-4 text-muted">{circle.description}</p>}
      <Thanks text={safety.thanks} onClose={safety.clearThanks} />
      {error && <InlineAlert tone="error">{error}</InlineAlert>}
      {posts === null && !error ? (
        <div role="status" aria-label="Loading posts" className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : posts && posts.length === 0 ? (
        <p className="type-body rounded-[22px] border border-line bg-surface p-6 text-center text-muted">
          No posts here yet. New conversations will appear here.
        </p>
      ) : (
        <ul className="space-y-3">
          {(posts ?? []).map((post) => (
            <li key={post.id}>
              <Card className="p-4" data-testid="lounge-post">
                <AuthorRow
                  author={authors.get(post.authorId)}
                  authorId={post.authorId}
                  createdAt={post.createdAt}
                  now={now}
                  onMenu={() => {
                    const author = authors.get(post.authorId);
                    if (author) safety.openMenu({ kind: 'post', id: post.id, author });
                  }}
                />
                <button
                  type="button"
                  onClick={() => onOpenPost(post)}
                  className="mt-2 block w-full cursor-pointer text-start"
                >
                  <p className="type-body text-plum">{post.body}</p>
                  <span className="mt-2 flex min-h-12 items-center gap-1.5 text-[13.5px] font-semibold text-burgundy">
                    <MessageCircle className="h-4 w-4" strokeWidth={1.9} aria-hidden="true" />
                    {post.replyCount === 1 ? '1 reply' : `${post.replyCount} replies`}
                  </span>
                </button>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {safety.sheets}
    </section>
  );
}

/** A post and its replies (read only in this release). */
export function PostDetail({
  postId,
  circleName,
  now,
  onBack,
}: {
  postId: string;
  circleName: string;
  now: Date;
  onBack: () => void;
}) {
  const api = useLoungeApi();
  const [data, setData] = useState<{ post: LoungePost; replies: LoungeReply[] } | null | 'gone'>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const ids =
    data && data !== 'gone' ? [data.post.authorId, ...data.replies.map((r) => r.authorId)] : [];
  const { authors, refresh } = useAuthors(ids);
  const safety = useSafetySheets({
    onChanged: () => {
      setVersion((v) => v + 1);
      refresh();
    },
  });

  useEffect(() => {
    let active = true;
    api.getPost(postId).then(
      (row) => active && setData(row ?? 'gone'),
      (e: unknown) => active && setError(calm(e)),
    );
    return () => {
      active = false;
    };
  }, [api, postId, version]);

  return (
    <section aria-label="Post">
      <BackButton label={circleName} onClick={onBack} />
      <Thanks text={safety.thanks} onClose={safety.clearThanks} />
      {error && <InlineAlert tone="error">{error}</InlineAlert>}
      {data === 'gone' ? (
        <p className="type-body mt-3 rounded-[22px] border border-line bg-surface p-6 text-center text-muted">
          This post is no longer available.
        </p>
      ) : data === null ? (
        !error && <Skeleton className="mt-3 h-40 w-full" />
      ) : (
        <>
          <Card className="mt-2 p-4" data-testid="post-detail">
            <AuthorRow
              author={authors.get(data.post.authorId)}
              authorId={data.post.authorId}
              createdAt={data.post.createdAt}
              now={now}
              onMenu={() => {
                const author = authors.get(data.post.authorId);
                if (author) safety.openMenu({ kind: 'post', id: data.post.id, author });
              }}
            />
            <p className="type-body mt-2 text-plum">{data.post.body}</p>
          </Card>
          <h3 className="type-eyebrow mt-6 mb-2 text-muted">
            {data.replies.length === 1 ? '1 reply' : `${data.replies.length} replies`}
          </h3>
          <ul className="space-y-2">
            {data.replies.map((reply) => (
              <li key={reply.id}>
                <Card className="p-3.5" data-testid="lounge-reply">
                  <AuthorRow
                    author={authors.get(reply.authorId)}
                    authorId={reply.authorId}
                    createdAt={reply.createdAt}
                    now={now}
                    dense
                    onMenu={() => {
                      const author = authors.get(reply.authorId);
                      if (author) safety.openMenu({ kind: 'comment', id: reply.id, author });
                    }}
                  />
                  <p className="mt-1.5 text-[14.5px] text-plum">{reply.body}</p>
                </Card>
              </li>
            ))}
          </ul>
          <p className="type-meta mt-4 text-center text-muted">
            Replying opens in the next update.
          </p>
        </>
      )}
      {safety.sheets}
    </section>
  );
}
