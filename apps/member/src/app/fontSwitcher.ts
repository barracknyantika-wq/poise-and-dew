// DEV / CAPTURE ONLY (task 1.1b). Loads the chosen candidate pairing and switches the type
// tokens via :root[data-font]. Delete this file and the unused @fontsource packages once a
// pairing is chosen.
import { fontParam, type FontOption } from './devParams';

const loaders: Record<Exclude<FontOption, 'current'>, () => Promise<unknown>> = {
  a: () => import('@poise/ui/fonts/a.css'),
  b: () => import('@poise/ui/fonts/b.css'),
  c: () => import('@poise/ui/fonts/c.css'),
};

export async function applyFontOption(option: FontOption = fontParam()): Promise<void> {
  if (option === 'current') return;
  await loaders[option]();
  document.documentElement.dataset.font = option;
  await document.fonts?.ready;
}
