import { LEGAL_SOURCES, type LegalDoc } from '../content/legal';
import { renderMarkdown } from '../content/markdown';
import { BackButton, Screen } from './parts';

export type { LegalDoc };

/** Terms of Use and Privacy Policy, from apps/member/src/content/legal/*.md (task 1.10). */
export function Legal({ doc, onBack }: { doc: LegalDoc; onBack: () => void }) {
  return (
    <Screen>
      <BackButton label="Me" onClick={onBack} />
      <article data-testid={`legal-${doc}`}>{renderMarkdown(LEGAL_SOURCES[doc])}</article>
    </Screen>
  );
}
