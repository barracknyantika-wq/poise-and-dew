import { AvatarRing, InlineAlert, Sheet } from '@poise/ui';
import { PHOTO_MESSAGES } from '@poise/shared';
import { Camera, ImageIcon, Trash2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useHideNav } from '../../app/NavChrome';
import { photoErrorMessage } from '../../avatar/photoErrors';
import { useAvatar } from '../../avatar/AvatarProvider';
import type { MakeCanvas } from '../../avatar/encode';
import { HIDDEN_NOTICE, REMOVED_NOTICE } from './photoCopy';
import { usePhotoFlow, type PhotoPick } from './photoFlow';

function SheetRow({
  icon,
  label,
  tone = 'plain',
  disabled,
  onPress,
}: {
  icon: ReactNode;
  label: string;
  tone?: 'plain' | 'danger';
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onPress}
      disabled={disabled}
      className={`flex min-h-14 w-full cursor-pointer items-center gap-3.5 rounded-2xl px-3 text-start text-[16px] font-semibold transition-colors hover:bg-pale-rose disabled:cursor-default disabled:opacity-50 ${tone === 'danger' ? 'text-danger' : 'text-plum'}`}
    >
      <span
        aria-hidden="true"
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${tone === 'danger' ? 'bg-danger-soft' : 'bg-rose text-burgundy'}`}
      >
        {icon}
      </span>
      {label}
    </button>
  );
}

/**
 * Her avatar on Me, with the camera badge. Tapping opens Take a photo, Choose from gallery and
 * (with a photo) Remove photo. The picture rules come first, once; then the checks, the crop and
 * the upload. A task 1.11 photo (agreed before the Lounge could see it) brings the new rules
 * card up once, so her photo shows in the Lounge only after she agrees.
 */
export function ProfilePhoto({
  name,
  now,
  size = 104,
  aside,
  makeCanvas,
}: {
  name: string;
  now: Date;
  /** The avatar's size in px (Me's profile card: 88). */
  size?: number;
  /** Shown to the right of the avatar (Me: name, email, plan chip); notices go below both. */
  aside?: ReactNode;
  /** Tests pass a fake canvas (jsdom has none). */
  makeCanvas?: MakeCanvas;
}) {
  const { api, state, photoUrl, setState, askedPublic, markAskedPublic } = useAvatar();
  const [sheetOpen, setSheetOpen] = useState(false);
  const flow = usePhotoFlow({ now, makeCanvas });
  useHideNav(sheetOpen);

  const hasPhoto = state?.status === 'active' || state?.status === 'hidden';
  const { rulesAccepted, askRules } = flow;

  // A photo from before task 1.12: ask once, on its own, before it can show in the Lounge.
  useEffect(() => {
    if (hasPhoto && rulesAccepted === false && askedPublic === false) {
      markAskedPublic();
      askRules();
    }
  }, [hasPhoto, rulesAccepted, askedPublic, markAskedPublic, askRules]);

  function pick(which: PhotoPick) {
    setSheetOpen(false);
    flow.openPicker(which);
  }

  async function remove() {
    flow.clearError();
    try {
      setState(await api.remove());
      setSheetOpen(false);
    } catch (e) {
      flow.setError(photoErrorMessage(e, 'E4'));
    }
  }

  const avatarButton = (
    <button
      type="button"
      onClick={() => {
        flow.clearError();
        setSheetOpen(true);
      }}
      aria-label={hasPhoto ? 'Change profile photo' : 'Add a profile photo'}
      className={`relative block shrink-0 cursor-pointer rounded-full ${aside ? '' : 'mx-auto'} focus:outline-none focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-burgundy)_28%,transparent)]`}
    >
      <AvatarRing name={name} size={size} photo={photoUrl ?? undefined} />
      <span
        aria-hidden="true"
        data-testid="camera-badge"
        className="absolute right-0.5 bottom-0.5 flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-blush bg-burgundy text-white shadow-card"
      >
        <Camera className="h-4 w-4" strokeWidth={2} />
      </span>
    </button>
  );

  return (
    <>
      {aside ? (
        <div className="flex items-center gap-4">
          {avatarButton}
          <div className="min-w-0 flex-1">{aside}</div>
        </div>
      ) : (
        avatarButton
      )}

      {(state?.status === 'removed' || state?.status === 'hidden') && (
        <p role="status" className="type-meta mx-auto mt-3 max-w-[300px] text-plum">
          {state.status === 'removed' ? REMOVED_NOTICE : HIDDEN_NOTICE}
        </p>
      )}
      {flow.error && !sheetOpen && (
        <div className="mx-auto mt-3 max-w-[320px] text-start">
          <InlineAlert tone="error">{flow.error}</InlineAlert>
        </div>
      )}

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Profile photo">
        <div className="space-y-1">
          <SheetRow
            icon={<Camera className="h-5 w-5" strokeWidth={1.8} />}
            label="Take a photo"
            disabled={flow.busy || !flow.canChange}
            onPress={() => pick('camera')}
          />
          <SheetRow
            icon={<ImageIcon className="h-5 w-5" strokeWidth={1.8} />}
            label="Choose from gallery"
            disabled={flow.busy || !flow.canChange}
            onPress={() => pick('gallery')}
          />
          {hasPhoto && (
            <SheetRow
              icon={<Trash2 className="h-5 w-5" strokeWidth={1.8} />}
              label="Remove photo"
              tone="danger"
              disabled={flow.busy}
              onPress={() => void remove()}
            />
          )}
        </div>
        {!flow.canChange && <p className="type-meta mt-3 text-muted">{PHOTO_MESSAGES.quota}</p>}
        {flow.error && (
          <div className="mt-3">
            <InlineAlert tone="error">{flow.error}</InlineAlert>
          </div>
        )}
      </Sheet>

      {flow.ui}
    </>
  );
}
