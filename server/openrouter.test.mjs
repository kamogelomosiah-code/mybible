import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createOpenRouter, responseText } from './openrouter.mjs';

const sse = (chunks) =>
  new Response(
    new ReadableStream({
      start(c) {
        for (const ch of chunks) c.enqueue(new TextEncoder().encode(ch));
        c.close();
      },
    }),
    { status: 200, headers: { 'content-type': 'text/event-stream' } },
  );
const ev = (o) => `data: ${JSON.stringify(o)}\n\n`;

test('OpenRouter: Bearer key, model, instructions and the question are sent; only the answer text is streamed', async () => {
  let seen;
  const ai = createOpenRouter({
    apiKey: 'sk-or-secret',
    model: 'openai/gpt-4o-mini',
    siteUrl: 'https://mybible.space/',
    appName: 'Daily Bible',
    fetchImpl: async (url, init) => {
      seen = { url, init };
      const events =
        ': OPENROUTER PROCESSING\n\n' +
        ev({ type: 'response.created', response: { id: 'r1', status: 'in_progress' } }) +
        ev({ type: 'response.reasoning_summary_text.delta', delta: 'thinking…' }) +
        ev({ type: 'response.output_text.delta', output_index: 0, content_index: 0, delta: 'Hello ' }) +
        ev({ type: 'response.content_part.delta', delta: 'Hello ' }) +
        ev({ type: 'response.output_text.delta', output_index: 0, content_index: 0, delta: 'there' }) +
        ev({ type: 'response.output_text.done', text: 'Hello there' }) +
        ev({ type: 'response.completed', response: { id: 'r1', status: 'completed' } }) +
        'data: [DONE]\n\n';
      return sse([events.slice(0, 120), events.slice(120, 300), events.slice(300)]);
    },
  });
  const out = [];
  for await (const t of await ai.stream({ prompt: 'John 3:16', system: 'Be kind' })) out.push(t);
  assert.equal(out.join(''), 'Hello there');
  assert.equal(seen.url, 'https://openrouter.ai/api/v1/responses');
  assert.equal(seen.init.method, 'POST');
  assert.equal(seen.init.headers.Authorization, 'Bearer sk-or-secret');
  assert.equal(seen.init.headers['HTTP-Referer'], 'https://mybible.space/');
  assert.ok(!seen.url.includes('secret'), 'the key is never put in the address');
  const body = JSON.parse(seen.init.body);
  assert.deepEqual(body, { model: 'openai/gpt-4o-mini', input: 'John 3:16', instructions: 'Be kind', stream: true, max_output_tokens: 600 });
  assert.equal('store' in body, false, 'OpenRouter refuses store: true, so it is never sent');
});

test('OpenRouter: a refused request or a failure mid-answer becomes an error with its message', async () => {
  const refused = createOpenRouter({ apiKey: 'k', fetchImpl: async () => Response.json({ error: { code: 'invalid_prompt', message: 'Missing required parameter' } }, { status: 400 }) });
  await assert.rejects(refused.stream({ prompt: 'x' }), /Missing required parameter/);
  for (const bad of [{ type: 'error', message: 'Rate limited' }, { type: 'response.failed', response: { error: { message: 'Rate limited' } } }, { error: { message: 'Rate limited' } }]) {
    const ai = createOpenRouter({ apiKey: 'k', fetchImpl: async () => sse([ev({ type: 'response.output_text.delta', delta: 'Hi' }), ev(bad)]) });
    await assert.rejects(async () => {
      for await (const _ of await ai.stream({ prompt: 'x' }));
    }, /Rate limited/);
  }
});

test('OpenRouter: an answer that comes back whole is used as one piece', async () => {
  const whole = { output: [{ type: 'reasoning' }, { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: 'All at once' }] }] };
  assert.equal(responseText(whole), 'All at once');
  const ai = createOpenRouter({ apiKey: 'k', fetchImpl: async () => Response.json(whole) });
  const out = [];
  for await (const t of await ai.stream({ prompt: 'x' })) out.push(t);
  assert.deepEqual(out, ['All at once']);
});

test('OpenRouter: content_part deltas work when they are the only kind of text event', async () => {
  const ai = createOpenRouter({ apiKey: 'k', fetchImpl: async () => sse([ev({ type: 'response.content_part.delta', delta: 'Grace ' }), ev({ type: 'response.content_part.delta', delta: 'and peace' })]) });
  const out = [];
  for await (const t of await ai.stream({ prompt: 'x' })) out.push(t);
  assert.equal(out.join(''), 'Grace and peace');
});
