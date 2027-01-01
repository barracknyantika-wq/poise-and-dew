import { AvatarRing, Button, InlineAlert } from '@poise/ui';
import { Camera, ImageIcon } from 'lucide-react';
import { useAvatar } from '../avatar/AvatarProvider';
import type { MakeCanvas } from '../avatar/encode';
import { PHOTO_STEP_LINE, PHOTO_STEP_TITLE } from './me/photoCopy';
import { usePhotoFlow } from './me/photoFlow';

/**
 * Onboarding, after Welcome and before the survey (task 1.12): an optional profile photo, with
 * the same rules card, checks, crop and upload as Me. Skip is always there and remembered.
 */
export function PhotoStep({
  name,
  now,
  onDone,
  makeCanvas,
}: {
  name: string | null;
  now: Date;
  /** Called after an upload or Skip for now; the step is then never shown again. */
  onDone: () => void;
  makeCanvas?: MakeCanvas;
}) {
  const { photoUrl } = useAvatar();
  const flow = usePhotoFlow({ now, makeCanvas, onUploaded: onDone });

  return (
    <main
      aria-labelledby="photo-step-title"
      data-testid="photo-step"
      className="relative mx-auto flex min-h-dvh w-full max-w-md flex-col px-4"
      style={{ paddingTop: 'calc(env(safe-area-inset-top) + 1.25rem)' }}
    >
      <p className="type-headline ps-3 text-[19px] tracking-[0.01em] text-burgundy">
        Poise and Dew
      </p>
      <section className="relative mt-4 flex flex-1 flex-col rounded-t-[28px] border border-line/70 border-b-0 bg-blush px-6 pt-8 shadow-[0_-14px_36px_-20px_rgba(59,34,48,0.35)] supports-[backdrop-filter]:bg-[rgba(251,241,238,0.9)] supports-[backdrop-filter]:backdrop-blur-xl">
        <div className="mx-auto">
          <AvatarRing name={name || 'You'} size={120} photo={photoUrl ?? undefined} />
        </div>
        <h1 id="photo-step-title" className="type-headline mt-6 text-center text-[32px] text-plum">
          {PHOTO_STEP_TITLE}
        </h1>
        <p className="type-body mx-auto mt-2 max-w-[320px] text-center text-muted">
          {PHOTO_STEP_LINE}
        </p>
        {flow.error && (
          <div className="mt-4">
            <InlineAlert tone="error">{flow.error}</InlineAlert>
          </div>
        )}

        <div
          className="sticky bottom-0 -mx-6 mt-auto space-y-3 bg-blush px-6 pt-6 supports-[backdrop-filter]:bg-[rgba(251,241,238,0.96)]"
          style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.25rem)' }}
        >
          <Button
            block
            className="min-h-14"
            disabled={flow.busy}
            onClick={() => flow.openPicker('gallery')}
          >
            <ImageIcon className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
            Choose a photo
          </Button>
          <Button
            block
            variant="secondary"
            className="min-h-14"
            disabled={flow.busy}
            onClick={() => flow.openPicker('camera')}
          >
            <Camera className="h-5 w-5" strokeWidth={1.9} aria-hidden="true" />
            Take a photo
          </Button>
          <Button block variant="ghost" className="min-h-12" onClick={onDone}>
            Skip for now
          </Button>
        </div>
      </section>
      {flow.ui}
    </main>
  );
}
