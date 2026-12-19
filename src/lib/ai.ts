// "Explain this": asks the site's server, which asks MasterAPI's AI (the key never reaches the browser).
import { useEffect, useState } from 'react';
import { serverInfo } from '../cloud/api.ts';
import { API_URL } from '../config.ts';

export type ExplainKind = 'meaning' | 'context' | 'apply' | 'words' | 'question' | 'translate' | 'minister' | 'sermon' | 'guide';

export interface ExplainRequest {
  kind: ExplainKind;
  /** e.g. "John 3:16–17" */
  reference: string;
  text: string;
  /** The complete surrounding chapter, when explaining a selected part of it. */
  context?: string;
  translation: string;
  question?: string;
  targetLanguage?: string;
  /** Translate: the text is a summary or reflection, not a Bible passage. */
  plain?: boolean;
  /** Book code and chapter, so the server can use the chapter's overview to ground the answer. */
  book?: string;
  chapter?: number;
  /** The answer the reader just read, when they follow up with a question, so the AI builds on it. */
  previous?: { question: string; answer: string };
}

/** True once we know the server can explain passages. */
export function useAiAvailable(): boolean {
  const [on, setOn] = useState(false);
  useEffect(() => {
    let live = true;
    serverInfo(API_URL).then((i) => live && setOn(Boolean(i?.ai)));
    return () => {
      live = false;
    };
  }, []);
  return on;
}

/** Streams the answer: onText gets the whole answer so far each time more arrives. Resolves with the full answer. */
export async function explain(req: ExplainRequest, onText: (full: string) => void, signal?: AbortSignal): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api/ai/explain`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      body: JSON.stringify(req),
      signal,
    });
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    throw new Error('No connection. Check your internet and try again');
  }
  if (!res.ok || !res.body) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data?.error?.message || 'The explanation isn’t available right now. Try again in a moment');
  }
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = '';
  let full = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buf += dec.decode(value, { stream: true });
    let i;
    while ((i = buf.indexOf('\n\n')) >= 0) {
      const line = buf.slice(0, i).replace(/^data:\s*/, '');
      buf = buf.slice(i + 2);
      let j: { delta?: string; done?: boolean; error?: string };
      try {
        j = JSON.parse(line);
      } catch {
        continue;
      }
      if (j.error) throw new Error(j.error);
      if (j.delta) {
        full += j.delta;
        onText(full);
      }
      if (j.done) return full;
    }
    if (done) return full;
  }
}
