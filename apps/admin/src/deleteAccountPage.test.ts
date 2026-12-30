import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// The public /delete-account page that Google Play links to. Served as-is from public/.
const html = readFileSync(resolve(__dirname, '../public/delete-account/index.html'), 'utf8');

describe('/delete-account page', () => {
  it('explains the in-app path', () => {
    expect(html).toContain('Tap <strong>Account</strong>, then <strong>Delete my account</strong>');
  });

  it('offers deletion by email (address still to come from Paula)', () => {
    expect(html).toContain('[PLACEHOLDER: support email from Paula]');
    expect(html).toContain('within 7 days');
  });

  it('lists Care and Lounge content as deleted, and what is kept', () => {
    expect(html).toContain('Care appointments and consents');
    expect(html).toContain('Lounge posts and replies');
    expect(html).toContain('Payment records held by Paystack');
  });

  it('loads nothing from other sites', () => {
    expect(html).not.toMatch(/<(script|link)\b/i);
  });
});
