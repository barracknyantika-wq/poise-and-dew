/**
 * Her name as shown in the app (task 1.14). A name typed all in capitals or all in lower case
 * is shown in Title Case ("NIFA" and "nifa" become "Nifa", "mary-jane" becomes "Mary-Jane");
 * a name with its own mix of cases ("McKenzie", "deAnna") is shown as typed. Only for display:
 * the stored name never changes.
 */
export function displayName(name: string | null | undefined): string {
  const trimmed = (name ?? '').trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';
  const lower = trimmed.toLocaleLowerCase();
  const upper = trimmed.toLocaleUpperCase();
  if (trimmed !== lower && trimmed !== upper) return trimmed;
  // Capitalise the first letter of each word and after a hyphen or apostrophe.
  return lower.replace(
    /(^|[\s\-'’])(\p{L})/gu,
    (_, lead: string, letter: string) => `${lead}${letter.toLocaleUpperCase()}`,
  );
}
