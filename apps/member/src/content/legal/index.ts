import privacy from './privacy.md?raw';
import terms from './terms.md?raw';

export type LegalDoc = 'terms' | 'privacy';

/** Terms of Use and Privacy Policy sources (placeholders until Paula's final text). */
export const LEGAL_SOURCES: Record<LegalDoc, string> = { terms, privacy };

export const LEGAL_TITLES: Record<LegalDoc, string> = {
  terms: 'Terms of Use',
  privacy: 'Privacy Policy',
};
