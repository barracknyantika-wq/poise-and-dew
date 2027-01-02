// Survey option pictures (task 1.14). Files are found by name when the app builds:
// hair/{id}.jpg and nails/{id}.jpg (see docs/design/survey-images.md). A missing file has no
// entry, and the option shows a rose tile with its short code instead.
const HAIR = import.meta.glob<string>('./hair/*.jpg', { eager: true, import: 'default' });
const NAILS = import.meta.glob<string>('./nails/*.jpg', { eager: true, import: 'default' });

export type SurveyImageKind = 'hair' | 'nails';

/** The picture for an option, or null when the file is not there yet. */
export function surveyImage(kind: SurveyImageKind, id: string): string | null {
  const files = kind === 'hair' ? HAIR : NAILS;
  return files[`./${kind}/${id}.jpg`] ?? null;
}

/** The short code on the tile when there is no picture: 3B, or Strong, Soft, Brittle, Ridged, Gel. */
const NAIL_CODES: Record<string, string> = {
  strong: 'Strong',
  soft: 'Soft',
  brittle: 'Brittle',
  ridged: 'Ridged',
  enhanced: 'Gel',
};

export function surveyImageCode(kind: SurveyImageKind, id: string): string {
  return kind === 'hair' ? id.toUpperCase() : (NAIL_CODES[id] ?? id);
}
