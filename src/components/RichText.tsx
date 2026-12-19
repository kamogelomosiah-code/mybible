import type { ReactNode } from 'react';
import { parseRichText, type Inline } from '../lib/richText.ts';

function inline(parts: Inline[]): ReactNode[] {
  return parts.map((p, i) => (p.bold ? <strong key={i} className="font-semibold text-ink">{p.text}</strong> : p.italic ? <em key={i}>{p.text}</em> : p.text));
}

/** An AI answer with light formatting. `tail` (the typing cursor) is drawn at the very end. */
export function RichText({ text, tail, className = '' }: { text: string; tail?: ReactNode; className?: string }) {
  const blocks = parseRichText(text);
  return (
    <div className={`space-y-3 ${className}`}>
      {blocks.map((b, i) => {
        const end = i === blocks.length - 1 ? tail : null;
        if (b.type === 'heading') {
          return (
            <p key={i} className="pt-1 font-semibold">
              {inline(b.inline)}
              {end}
            </p>
          );
        }
        if (b.type === 'p') {
          return (
            <p key={i}>
              {b.lines.map((l, j) => (
                <span key={j}>
                  {j > 0 && <br />}
                  {inline(l)}
                </span>
              ))}
              {end}
            </p>
          );
        }
        const List = b.type === 'ul' ? 'ul' : 'ol';
        return (
          <List key={i} className={`space-y-1.5 pl-5 ${b.type === 'ul' ? 'list-disc' : 'list-decimal'} marker:text-accent`}>
            {b.items.map((it, j) => (
              <li key={j} className="pl-1">
                {inline(it)}
                {j === b.items.length - 1 && end}
              </li>
            ))}
          </List>
        );
      })}
      {!blocks.length && tail}
    </div>
  );
}
