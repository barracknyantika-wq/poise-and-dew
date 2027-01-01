import { Button, Sheet } from '@poise/ui';
import { canChangeAvatar, PHOTO_ACCEPT, PHOTO_MESSAGES, type SourceRect } from '@poise/shared';
import { useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { useHideNav } from '../../app/NavChrome';
import { toAvatarProblem, type AvatarState } from '../../avatar/api';
import { useAvatar } from '../../avatar/AvatarProvider';
import {
  encodeAvatar,
  preparePhoto,
  type DecodedImage,
  type MakeCanvas,
} from '../../avatar/encode';
import { CropScreen } from './CropScreen';
import { PHOTO_RULES } from './photoCopy';

export type PhotoPick = 'camera' | 'gallery';

export interface PhotoFlow {
  /** Opens the camera or the gallery; the picture rules come first when she has not agreed. */
  openPicker(pick: PhotoPick): void;
  /** Shows the rules card on its own (a task 1.11 photo, before it shows in the Lounge). */
  askRules(): void;
  busy: boolean;
  error: string | null;
  clearError(): void;
  setError(message: string | null): void;
  /** False after 5 changes in 24 hours. */
  canChange: boolean;
  /** Null while loading. */
  rulesAccepted: boolean | null;
  rulesOpen: boolean;
  /** The rules card, the hidden inputs and the crop screen. Render once. */
  ui: ReactNode;
}

/**
 * The photo flow from task 1.11, shared by Me and the onboarding photo step: the picture rules
 * (once), the pickers, the byte and size checks, the crop and the upload. A failed upload leaves
 * her old photo in place.
 */
export function usePhotoFlow({
  now,
  makeCanvas,
  onUploaded,
  onRulesClosed,
}: {
  now: Date;
  /** Tests pass a fake canvas (jsdom has none). */
  makeCanvas?: MakeCanvas;
  onUploaded?: (state: AvatarState) => void;
  /** Called when the rules card closes, with whether she agreed. */
  onRulesClosed?: (agreed: boolean) => void;
}): PhotoFlow {
  const { api, state, setState } = useAvatar();
  // undefined: not open. null: the card on its own. A pick: open that picker after I agree.
  const [rulesFor, setRulesFor] = useState<PhotoPick | null | undefined>(undefined);
  const [rulesAccepted, setRulesAccepted] = useState<boolean | null>(null);
  const [image, setImage] = useState<DecodedImage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cropError, setCropError] = useState<string | null>(null);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const rulesOpen = rulesFor !== undefined;
  useHideNav(rulesOpen);

  const canChange = canChangeAvatar(state?.recentChanges ?? [], now);

  useEffect(() => {
    let active = true;
    api.rulesAccepted().then(
      (accepted) => active && setRulesAccepted(accepted),
      () => active && setRulesAccepted(false),
    );
    return () => {
      active = false;
    };
  }, [api]);

  useEffect(() => () => image?.close(), [image]);

  const click = (pick: PhotoPick) =>
    (pick === 'camera' ? cameraInput : galleryInput).current?.click();

  function openPicker(pick: PhotoPick) {
    setError(null);
    if (!canChange) {
      setError(PHOTO_MESSAGES.quota);
      return;
    }
    // No rules, no picker: the upload path cannot be reached without her consent.
    if (rulesAccepted !== true) {
      setRulesFor(pick);
      return;
    }
    click(pick);
  }

  function closeRules(agreed: boolean) {
    setRulesFor(undefined);
    onRulesClosed?.(agreed);
  }

  async function agree() {
    const pick = rulesFor;
    setBusy(true);
    try {
      await api.acceptRules();
      setRulesAccepted(true);
      closeRules(true);
      if (pick) click(pick);
    } catch (e) {
      setError(toAvatarProblem(e).message);
      closeRules(false);
    } finally {
      setBusy(false);
    }
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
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
      const next = await api.upload(jpeg);
      setState(next);
      setImage(null);
      onUploaded?.(next);
    } catch (e) {
      setCropError(toAvatarProblem(e).message);
    } finally {
      setBusy(false);
    }
  }

  const ui = (
    <>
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

      <Sheet open={rulesOpen} onClose={() => closeRules(false)} title="Profile picture rules">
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
            onClick={() => closeRules(false)}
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

  return {
    openPicker,
    askRules: () => setRulesFor(null),
    busy,
    error,
    clearError: () => setError(null),
    setError,
    canChange,
    rulesAccepted,
    rulesOpen,
    ui,
  };
}
