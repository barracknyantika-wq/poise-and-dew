import { Sheet } from '@poise/ui';
import { LEGAL_SOURCES, LEGAL_TITLES, type LegalDoc } from '../../content/legal';
import { renderMarkdown } from '../../content/markdown';

/** Drop the document's own top heading: the sheet title already says it. */
const withoutTitle = (source: string) => source.replace(/^#\s[^\n]*\n+/, '');

/**
 * Terms of Use or Privacy Policy in a sheet over the form, so whatever she typed stays put
 * (task 1.11).
 */
export function LegalSheet({ doc, onClose }: { doc: LegalDoc | null; onClose: () => void }) {
  return (
    <Sheet open={doc !== null} onClose={onClose} title={doc ? LEGAL_TITLES[doc] : ''}>
      {doc && (
        <article data-testid={`legal-sheet-${doc}`} className="max-h-[60dvh] overflow-y-auto">
          {renderMarkdown(withoutTitle(LEGAL_SOURCES[doc]))}
        </article>
      )}
    </Sheet>
  );
}
