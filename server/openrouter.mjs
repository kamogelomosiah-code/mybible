// OpenRouter, used for AI Explain: its OpenAI-compatible Responses API (POST https://openrouter.ai/api/v1/responses), streamed.
// The key stays on the server (OPENROUTER_API_KEY, sent as a Bearer token); the browser never sees it.
// The API is stateless: each question is sent on its own, with the passage and the instructions.
// Docs: https://openrouter.ai/docs/api_reference/responses/basic-usage.md
import { sseJson } from './sse.mjs';

/** A low-cost model that writes plain, warm English well. Change it with OPENROUTER_MODEL. */
export const DEFAULT_OPENROUTER_MODEL = 'nvidia/nemotron-3.5-lightning:free';

export class OpenRouterError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const errorMessage = (data, fallback) =>
  (typeof data?.error?.message === 'string' && data.error.message) || (typeof data?.message === 'string' && data.message) || fallback;

/** The answer text of a finished (not streamed) response: the output_text parts of its messages. */
export function responseText(response) {
  const output = Array.isArray(response?.output) ? response.output : [];
  return output
    .filter((o) => o?.type === 'message' && Array.isArray(o.content))
    .flatMap((o) => o.content.filter((c) => c?.type === 'output_text' && typeof c.text === 'string').map((c) => c.text))
    .join('');
}

const TEXT_DELTAS = ['response.output_text.delta', 'response.content_part.delta'];

/**
 * Yields the answer text from the event stream. Reasoning events are skipped; an error event stops it.
 * Text comes as response.output_text.delta (the OpenAI format); response.content_part.delta is understood too.
 * Whichever kind arrives first is used, so the same text is never counted twice.
 */
export async function* readResponseStream(body) {
  let kind = '';
  for await (const e of sseJson(body)) {
    const type = e?.type;
    if (type === 'error' || type === 'response.failed' || (e?.error && !type)) {
      throw new OpenRouterError(502, errorMessage(e?.response ?? e, 'The answer stopped'));
    }
    if (!TEXT_DELTAS.includes(type) || typeof e.delta !== 'string') continue;
    kind ||= type;
    if (type === kind) yield e.delta;
  }
}

export function createOpenRouter({ apiKey, model = DEFAULT_OPENROUTER_MODEL, fetchImpl = fetch, base = 'https://openrouter.ai/api/v1', siteUrl = '', appName = '' }) {
  return {
    name: 'openrouter',
    model,
    /** Yields pieces of the answer as they arrive. */
    async stream({ prompt, system, maxTokens = 600 }) {
      const res = await fetchImpl(`${base}/responses`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
          Accept: 'text/event-stream',
          // Optional: lets OpenRouter show which site the requests come from.
          ...(siteUrl ? { 'HTTP-Referer': siteUrl } : {}),
          ...(appName ? { 'X-Title': appName } : {}),
        },
        body: JSON.stringify({
          model,
          input: prompt,
          ...(system ? { instructions: system } : {}),
          stream: true,
          max_output_tokens: maxTokens, // a safety cap: Explain answers are asked to be under 70 words, chapter overviews get more room
        }),
        signal: AbortSignal.timeout(90_000),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new OpenRouterError(res.status, errorMessage(data, `OpenRouter answered HTTP ${res.status}`));
      }
      if ((res.headers.get('content-type') || '').includes('application/json')) {
        const text = responseText(await res.json());
        return (async function* () {
          if (text) yield text;
        })();
      }
      return readResponseStream(res.body);
    },
  };
}
