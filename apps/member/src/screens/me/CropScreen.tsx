import { Button, InlineAlert } from '@poise/ui';
import { clampZoom, cropScale, cropSourceRect, maxOffset, MAX_ZOOM, MIN_ZOOM } from '@poise/shared';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { useHideNav } from '../../app/NavChrome';
import type { DecodedImage } from '../../avatar/encode';

/** The on-screen square, in CSS pixels. */
export const CROP_VIEWPORT = 288;

const clampOffset = (image: DecodedImage, zoom: number, x: number, y: number) => {
  const limit = maxOffset({
    imageW: image.width,
    imageH: image.height,
    zoom,
    viewport: CROP_VIEWPORT,
  });
  return {
    x: Math.min(limit.x, Math.max(-limit.x, x)),
    y: Math.min(limit.y, Math.max(-limit.y, y)),
  };
};

/**
 * A square crop with drag and pinch (and a zoom slider for one hand or a screen reader). "Use
 * photo" hands back the source square; the caller encodes and uploads it.
 */
export function CropScreen({
  image,
  busy,
  error,
  onUse,
  onCancel,
}: {
  image: DecodedImage;
  busy: boolean;
  error: string | null;
  onUse: (rect: ReturnType<typeof cropSourceRect>) => void;
  onCancel: () => void;
}) {
  useHideNav(true);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ distance: number; zoom: number } | null>(null);

  const scale = cropScale(image.width, image.height, zoom, CROP_VIEWPORT);
  const w = image.width * scale;
  const h = image.height * scale;

  function applyZoom(next: number) {
    const z = clampZoom(next);
    setZoom(z);
    setOffset((o) => clampOffset(image, z, o.x, o.y));
  }

  function onPointerDown(e: ReactPointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { distance: Math.hypot(a.x - b.x, a.y - b.y), zoom };
    }
  }

  function onPointerMove(e: ReactPointerEvent<HTMLDivElement>) {
    const last = pointers.current.get(e.pointerId);
    if (!last) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size >= 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      if (pinch.current.distance > 0)
        applyZoom((pinch.current.zoom * distance) / pinch.current.distance);
      return;
    }
    const dx = e.clientX - last.x;
    const dy = e.clientY - last.y;
    setOffset((o) => clampOffset(image, zoom, o.x + dx, o.y + dy));
  }

  function onPointerUp(e: ReactPointerEvent<HTMLDivElement>) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Crop your photo"
      className="fixed inset-0 z-50 flex flex-col items-center bg-blush px-6"
      style={{
        paddingTop: 'calc(env(safe-area-inset-top) + 1.5rem)',
        paddingBottom: 'calc(env(safe-area-inset-bottom) + 1.25rem)',
      }}
    >
      <h2 className="type-headline w-full max-w-md text-[30px] text-plum">Crop your photo</h2>
      <p className="type-body w-full max-w-md text-muted">
        Drag to move, pinch or use the slider to zoom.
      </p>

      <div
        data-testid="crop-frame"
        className="relative mt-6 shrink-0 touch-none overflow-hidden rounded-[24px] bg-plum/10 select-none"
        style={{ width: CROP_VIEWPORT, height: CROP_VIEWPORT }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {image.url && (
          <img
            src={image.url}
            alt=""
            draggable={false}
            className="pointer-events-none absolute max-w-none"
            style={{
              width: w,
              height: h,
              left: (CROP_VIEWPORT - w) / 2 + offset.x,
              top: (CROP_VIEWPORT - h) / 2 + offset.y,
            }}
          />
        )}
        {/* The round avatar inside the square: everything outside the circle is dimmed. */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[24px]"
          style={{
            background:
              'radial-gradient(circle at center, transparent 0, transparent 70.5%, rgba(59,34,48,0.45) 71%)',
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 m-auto rounded-full border-2 border-white/90"
          style={{ width: CROP_VIEWPORT * 0.98, height: CROP_VIEWPORT * 0.98 }}
        />
      </div>

      <label className="mt-6 flex min-h-12 w-full max-w-[288px] items-center gap-3">
        <ZoomOut className="h-5 w-5 shrink-0 text-muted" strokeWidth={1.8} aria-hidden="true" />
        <span className="sr-only">Zoom</span>
        <input
          type="range"
          min={MIN_ZOOM}
          max={MAX_ZOOM}
          step={0.01}
          value={zoom}
          onChange={(e) => applyZoom(Number(e.target.value))}
          className="h-12 w-full cursor-pointer accent-[var(--color-burgundy)]"
        />
        <ZoomIn className="h-5 w-5 shrink-0 text-muted" strokeWidth={1.8} aria-hidden="true" />
      </label>

      {error && (
        <div className="mt-3 w-full max-w-md">
          <InlineAlert tone="error">{error}</InlineAlert>
        </div>
      )}

      <div className="mt-auto grid w-full max-w-md gap-3">
        <Button
          className="min-h-12 w-full"
          disabled={busy}
          onClick={() =>
            onUse(
              cropSourceRect({
                imageW: image.width,
                imageH: image.height,
                zoom,
                offsetX: offset.x,
                offsetY: offset.y,
                viewport: CROP_VIEWPORT,
              }),
            )
          }
        >
          {busy ? 'Saving...' : 'Use photo'}
        </Button>
        <Button variant="secondary" className="min-h-12 w-full" disabled={busy} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
