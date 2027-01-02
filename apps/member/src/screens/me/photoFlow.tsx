import { Button, Sheet } from '@poise/ui';
import { canChangeAvatar, PHOTO_ACCEPT, type SourceRect } from '@poise/shared';
import { useEffect, useMemo, useRef, useState, type ChangeEvent, type ReactNode } from 'react';
import { useHideNav } from '../../app/NavChrome';
import type { AvatarState } from '../../avatar/api';
import { defaultPhotoSource } from '../../avatar/capture';
import { PhotoFlowError, photoErrorMessage, withCode } from '../../avatar/photoErrors';
import { useAvatar } from '../../avatar/AvatarProvider';
import {
  encodeAvatar,
  preparePhoto,
  type DecodedImage,
  type MakeCanvas,
} from '../../avatar/encode';
import { CropScreen } from './CropScreen';
import { LegalSheet } from '../../auth/screens/LegalSheet';
import { PHOTO_RULES, PHOTO_RULES_TERMS_LINK } from './photoCopy';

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
 *
 * Task 1.14: on the phone the Camera plugin takes or picks the photo (the WebView ignores the
 * file input's capture hint); in the browser the hidden file inputs do. Both give a Blob to
 * handleBlob, so the checks, crop and upload are one path. Every failure shows a code.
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
  // The Terms replace the rules card while open, then the card comes back.
  const [termsOpen, setTermsOpen] = useState(false);
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const source = useMemo(() => defaultPhotoSource(), []);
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

  const fail = (e: unknown, step: Parameters<typeof photoErrorMessage>[1]) =>
    setError(photoErrorMessage(e, step));

  /** Camera and gallery meet here: byte and size checks, then the crop screen. */
  async function handleBlob(blob: Blob) {
    try {
      const prepared = await preparePhoto(blob);
      if (!prepared.ok) {
        console.warn('photo', 'E2');
        setError(withCode(prepared.message, 'E2'));
        return;
      }
      setError(null);
      setCropError(null);
      setImage(prepared.image);
    } catch (e) {
      fail(e, 'E2');
    }
  }

  async function pickNative(pick: PhotoPick) {
    try {
      const blob = await (pick === 'camera' ? source.take() : source.choose());
      if (blob) await handleBlob(blob);
    } catch (e) {
      fail(e, 'E8');
    }
  }

  // On the web the input is clicked inside her tap. After I agree the browser may still allow
  // it; if not, nothing opens and her next tap on the button works.
  const open = (pick: PhotoPick) => {
    if (source.native) void pickNative(pick);
    else (pick === 'camera' ? cameraInput : galleryInput).current?.click();
  };

  function openPicker(pick: PhotoPick) {
    setError(null);
    if (!canChange) {
      fail(new PhotoFlowError('E6'), 'E6');
      return;
    }
    // No rules, no picker: the upload path cannot be reached without her consent.
    if (rulesAccepted !== true) {
      setRulesFor(pick);
      return;
    }
    open(pick);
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
      if (pick) open(pick);
    } catch (e) {
      fail(e, 'E1');
      closeRules(false);
    } finally {
      setBusy(false);
    }
  }

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (file) await handleBlob(file);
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
      setCropError(photoErrorMessage(e, 'E3'));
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

      <Sheet
        open={rulesOpen && !termsOpen}
        onClose={() => closeRules(false)}
        title="Profile picture rules"
      >
        <ul className="type-body list-disc space-y-1.5 ps-5 text-start text-plum">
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
        <button
          type="button"
          onClick={() => setTermsOpen(true)}
          className="type-meta mx-auto mt-2 flex min-h-12 cursor-pointer items-center px-3 text-muted underline underline-offset-4 hover:text-burgundy"
        >
          {PHOTO_RULES_TERMS_LINK}
        </button>
      </Sheet>
      <LegalSheet doc={termsOpen ? 'terms' : null} onClose={() => setTermsOpen(false)} />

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
