import { cn } from '@poise/ui';
import { useState } from 'react';
import { useLoungePhotoUrl } from '../../lounge/useLounge';

/**
 * The only way another member's photo appears in the Lounge (task 1.12). Shows the signed photo
 * when lounge_authors returned a path, otherwise a rose chip with the nickname's initial.
 * 32 px, or 24 px in dense lists (replies).
 */
export function LoungeAvatar({
  nickname,
  path,
  dense = false,
  className,
}: {
  nickname: string;
  /** From lounge_authors: null unless the owner's photo is visible to the viewer. */
  path: string | null;
  dense?: boolean;
  className?: string;
}) {
  const url = useLoungePhotoUrl(path);
  const [broken, setBroken] = useState<string | null>(null);
  const size = dense ? 24 : 32;
  const initial = (nickname.trim()[0] ?? '?').toUpperCase();
  const show = url && broken !== url;

  return (
    <span
      data-testid="lounge-avatar"
      className={cn(
        'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-rose font-semibold text-burgundy',
        className,
      )}
      style={{ width: size, height: size, fontSize: dense ? 11 : 13 }}
    >
      {show ? (
        <img
          src={url}
          alt={`Photo of ${nickname}`}
          loading="lazy"
          decoding="async"
          width={size}
          height={size}
          className="h-full w-full object-cover"
          onError={() => setBroken(url)}
        />
      ) : (
        <span aria-hidden="true">{initial}</span>
      )}
    </span>
  );
}
