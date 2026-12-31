import privacy from '../content/legal/privacy.md?raw';
import terms from '../content/legal/terms.md?raw';
import { renderMarkdown } from '../content/markdown';
import { BackButton, Screen } from './parts';

export type LegalDoc = 'terms' | 'privacy';

const SOURCES: Record<LegalDoc, string> = { terms, privacy };

/** Terms of Use and Privacy Policy, from apps/member/src/content/legal/*.md (task 1.10). */
export function Legal({ doc, onBack }: { doc: LegalDoc; onBack: () => void }) {
  return (
    <Screen>
      <BackButton label="Me" onClick={onBack} />
      <article data-testid={`legal-${doc}`}>{renderMarkdown(SOURCES[doc])}</article>
    </Screen>
  );
}
