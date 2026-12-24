/** The dewdrop silhouette, shared by the progress drop, the week drops and the nav icon. */
export const DROP_VIEWBOX = { width: 88, height: 112 } as const;
export const DROP_PATH = 'M44 3 C44 3 84 50 84 73 A40 38 0 0 1 4 73 C4 50 44 3 44 3 Z';

const maskSvg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${DROP_VIEWBOX.width} ${DROP_VIEWBOX.height}'><path d='${DROP_PATH}' fill='black'/></svg>`;

/** CSS mask that cuts any HTML layer to the drop shape (compositor friendly). */
export const dropMaskStyle = {
  maskImage: `url("data:image/svg+xml,${encodeURIComponent(maskSvg)}")`,
  WebkitMaskImage: `url("data:image/svg+xml,${encodeURIComponent(maskSvg)}")`,
  maskSize: '100% 100%',
  WebkitMaskSize: '100% 100%',
  maskRepeat: 'no-repeat',
  WebkitMaskRepeat: 'no-repeat',
} as const;

/** Clamp a progress value into 0..1 (NaN becomes 0). */
export function clampFill(fill: number): number {
  if (!Number.isFinite(fill)) return 0;
  return Math.min(1, Math.max(0, fill));
}
