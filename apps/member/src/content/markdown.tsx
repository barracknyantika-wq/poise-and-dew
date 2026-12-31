import type { ReactNode } from 'react';

// A tiny markdown renderer for the in-app legal pages: # and ## headings, paragraphs, "-" lists
// and **bold**. Output is React elements only (no HTML strings), so pasted text cannot inject
// markup. Anything else renders as plain text.

function inline(text: string, key: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={`${key}-${i}`} className="font-semibold text-plum">
        {part.slice(2, -2)}
      </strong>
    ) : (
      part
    ),
  );
}

export function renderMarkdown(source: string): ReactNode[] {
  const out: ReactNode[] = [];
  const blocks = source.replace(/\r\n/g, '\n').split(/\n\s*\n/);
  blocks.forEach((raw, b) => {
    const block = raw.trim();
    if (!block) return;
    const key = `b${b}`;
    if (block.startsWith('## ')) {
      out.push(
        <h2 key={key} className="type-subhead mt-6 text-plum">
          {inline(block.slice(3), key)}
        </h2>,
      );
    } else if (block.startsWith('# ')) {
      out.push(
        <h1 key={key} className="type-title text-burgundy">
          {inline(block.slice(2), key)}
        </h1>,
      );
    } else if (block.split('\n').every((line) => line.trim().startsWith('- '))) {
      out.push(
        <ul key={key} className="type-body mt-3 list-disc space-y-1 ps-5 text-plum">
          {block.split('\n').map((line, i) => (
            <li key={`${key}-${i}`}>{inline(line.trim().slice(2), `${key}-${i}`)}</li>
          ))}
        </ul>,
      );
    } else {
      out.push(
        <p key={key} className="type-body mt-3 text-plum">
          {inline(block.replace(/\n/g, ' '), key)}
        </p>,
      );
    }
  });
  return out;
}
