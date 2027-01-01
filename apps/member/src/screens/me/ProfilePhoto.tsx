import { AvatarRing, Button, InlineAlert, Sheet } from '@poise/ui';
import { canChangeAvatar, PHOTO_ACCEPT, PHOTO_MESSAGES, type SourceRect } from '@poise/shared';
import { Camera, ImageIcon, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { useHideNav } from '../../app/NavChrome';
import { toAvatarProblem } from '../../avatar/api';
import { useAvatar } from '../../avatar/AvatarProvider';
import {
  encodeAvatar,
  preparePhoto,
  type DecodedImage,
  type MakeCanvas,
} from '../../avatar/encode';
import { CropScreen } from './CropScreen';
import { PHOTO_RULES, REMOVED_NOTICE } from './photoCopy';

type Pick = 'camera' | 'gallery';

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
 * the upload. A failed upload leaves her old photo in place.
 */
export function ProfilePhoto({
  name,
  now,
  makeCanvas,
}: {
  name: string;
  now: Date;
  /** Tests pass a fake canvas (jsdom has none). */
  makeCanvas?: MakeCanvas;
}) {
  const { api, state, photoUrl, setState } = useAvatar();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [rulesFor, setRulesFor] = useState<Pick | null>(null);
  const [rulesAccepted, setRulesAccepted] = useState<boolean | null>(null);
  const [image, setImage] = useState<DecodedImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cropError, setCropError] = useState<string | null>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  useHideNav(sheetOpen || rulesFor !== null);

  const hasPhoto = state?.status === 'active';
  const canChange = canChangeAvatar(state?.recentChanges ?? [], now);

  useEffect(() => {
    if (!sheetOpen || rulesAccepted !== null) return;
    let active = true;
    api.rulesAccepted().then(
      (accepted) => active && setRulesAccepted(accepted),
      () => active && setRulesAccepted(false),
    );
    return () => {
      active = false;
    };
  }, [api, sheetOpen, rulesAccepted]);

  useEffect(() => () => image?.close(), [image]);

  function openPicker(pick: Pick) {
    setError(null);
    if (!canChange) {
      setError(PHOTO_MESSAGES.quota);
      return;
    }
    // No rules, no picker: the upload path cannot be reached without her consent.
    if (rulesAccepted !== true) {
      setSheetOpen(false);
      setRulesFor(pick);
      return;
    }
    (pick === 'camera' ? cameraInput : galleryInput).current?.click();
  }

  async function agree() {
    const pick = rulesFor;
    setBusy(true);
    try {
      await api.acceptRules();
      setRulesAccepted(true);
      setRulesFor(null);
      if (pick) (pick === 'camera' ? cameraInput : galleryInput).current?.click();
    } catch (e) {
      setError(toAvatarProblem(e).message);
      setRulesFor(null);
    } finally {
      setBusy(false);
    }
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setSheetOpen(false);
    const prepared = await preparePhoto(file);
    if (!prepared.ok) {
      setError(prepared.message);
      return;
    }
    setError(null);
    setCropError(null);
    setImage(prepared.image);
  }

  async function use(rect: SourceRect) {
    if (!image) return;
    setBusy(true);
    setCropError(null);
    try {
      const jpeg = await encodeAvatar(image, rect, makeCanvas);
      setState(await api.upload(jpeg));
      setImage(null);
    } catch (e) {
      setCropError(toAvatarProblem(e).message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      setState(await api.remove());
      setSheetOpen(false);
    } catch (e) {
      setError(toAvatarProblem(e).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setSheetOpen(true);
        }}
        aria-label={hasPhoto ? 'Change profile photo' : 'Add a profile photo'}
        className="relative mx-auto block cursor-pointer rounded-full focus:outline-none focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-burgundy)_28%,transparent)]"
      >
        <AvatarRing name={name} size={104} photo={photoUrl ?? undefined} />
        <span
          aria-hidden="true"
          data-testid="camera-badge"
          className="absolute right-0.5 bottom-0.5 flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-blush bg-burgundy text-white shadow-card"
        >
          <Camera className="h-4 w-4" strokeWidth={2} />
        </span>
      </button>

      {state?.status === 'removed' && (
        <p role="status" className="type-meta mx-auto mt-3 max-w-[300px] text-plum">
          {REMOVED_NOTICE}
        </p>
      )}
      {error && !sheetOpen && (
        <div className="mx-auto mt-3 max-w-[320px] text-start">
          <InlineAlert tone="error">{error}</InlineAlert>
        </div>
      )}

      {/* Hidden pickers: the bytes decide the type; accept only filters the chooser. */}
      <input
        ref={cameraInput}
        type="file"
        accept={PHOTO_ACCEPT}
        capture="user"
        className="hidden"
        data-testid="photo-camera-input"
        onChange={(e) => void onFile(e)}
      />
      <input
        ref={galleryInput}
        type="file"
        accept={PHOTO_ACCEPT}
        className="hidden"
        data-testid="photo-gallery-input"
        onChange={(e) => void onFile(e)}
      />

      <Sheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Profile photo">
        <p className="type-body -mt-1 mb-3 text-muted">Only you and our moderators can see it.</p>
        <div className="space-y-1">
          <SheetRow
            icon={<Camera className="h-5 w-5" strokeWidth={1.8} />}
            label="Take a photo"
            disabled={busy || !canChange}
            onPress={() => openPicker('camera')}
          />
          <SheetRow
            icon={<ImageIcon className="h-5 w-5" strokeWidth={1.8} />}
            label="Choose from gallery"
            disabled={busy || !canChange}
            onPress={() => openPicker('gallery')}
          />
          {hasPhoto && (
            <SheetRow
              icon={<Trash2 className="h-5 w-5" strokeWidth={1.8} />}
              label="Remove photo"
              tone="danger"
              disabled={busy}
              onPress={() => void remove()}
            />
          )}
        </div>
        {!canChange && <p className="type-meta mt-3 text-muted">{PHOTO_MESSAGES.quota}</p>}
        {error && (
          <div className="mt-3">
            <InlineAlert tone="error">{error}</InlineAlert>
          </div>
        )}
      </Sheet>

      <Sheet
        open={rulesFor !== null}
        onClose={() => setRulesFor(null)}
        title="Profile picture rules"
      >
        <ul className="type-body list-disc space-y-2 ps-5 text-start text-plum">
          {PHOTO_RULES.map((rule) => (
            <li key={rule}>{rule}</li>
          ))}
        </ul>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Button
            variant="secondary"
            className="min-h-12"
            disabled={busy}
            onClick={() => setRulesFor(null)}
          >
            Cancel
          </Button>
          <Button className="min-h-12" disabled={busy} onClick={() => void agree()}>
            I agree
          </Button>
        </div>
      </Sheet>

      {image && (
        <CropScreen
          image={image}
          busy={busy}
          error={cropError}
          onUse={(rect) => void use(rect)}
          onCancel={() => {
            setImage(null);
            setCropError(null);
          }}
        />
      )}
    </>
  );
}
