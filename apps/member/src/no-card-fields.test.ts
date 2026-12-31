/**
 * Card details are entered only on Paystack's hosted page (CLAUDE.md, task 1.10). This fails if
 * any source file in the member app gives a field a card, CVC or expiry name, id, autocomplete
 * or label, including the legacy prototype port.
 */
const sources = import.meta.glob(['./**/*.{ts,tsx}', '!./no-card-fields.test.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

const FIELD_ATTR =
  /\b(name|id|autoComplete|autocomplete|label|htmlFor|placeholder)\s*=\s*(["'{`])([^"'}`]*)/g;
const CARD_WORDS = /card\s*number|card_?num|\bcvc\b|\bcvv\b|\bcsc\b|expir|\bcc-|\bpan\b/i;

describe('no card fields anywhere in apps/member', () => {
  it('scans the source files', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(50);
  });

  it('has no input named card, cvc or expiry', () => {
    const hits: string[] = [];
    for (const [file, text] of Object.entries(sources)) {
      for (const match of text.matchAll(FIELD_ATTR)) {
        if (CARD_WORDS.test(match[3])) hits.push(`${file}: ${match[0]}`);
      }
      if (/cc-(number|exp|csc|name)/i.test(text)) hits.push(`${file}: cc- autocomplete`);
    }
    expect(hits).toEqual([]);
  });

  it('would catch one', () => {
    const sample =
      '<input name="cardNumber" /><TextField label="Expiry date" autoComplete="cc-exp" />';
    const found = [...sample.matchAll(FIELD_ATTR)].filter((m) => CARD_WORDS.test(m[3]));
    expect(found.map((m) => m[3])).toEqual(['cardNumber', 'Expiry date', 'cc-exp']);
  });
});
