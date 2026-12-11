import { describe, expect, it } from 'vitest';
import Anthropic from '@anthropic-ai/sdk';
import { handle, type Env } from './index';
import { withToolResults } from './chat';

const env: Env = { ANTHROPIC_API_KEY: 'test-key', APP_PASSCODE: 'secret', ALLOWED_ORIGINS: 'https://carolineforest.github.io' };
const ORIGIN = 'https://carolineforest.github.io';

// A fake Claude API: answers each request with the next canned response and records what was sent.
function fakeClient(responses: object[]) {
  const sent: any[] = [];
  const fetch = async (_url: any, init: any) => {
    sent.push(JSON.parse(init.body));
    const body = responses.shift();
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  return { sent, make: () => new Anthropic({ apiKey: 'test-key', fetch: fetch as any, maxRetries: 0 }) };
}

const msg = (content: object[], stop_reason: string, extra = {}) => ({
  id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content, stop_reason, stop_sequence: null,
  usage: { input_tokens: 1, output_tokens: 1 }, ...extra,
});

function chatRequest(body: object, passcode = 'secret') {
  return new Request('https://w.example/chat', {
    method: 'POST',
    headers: { Origin: ORIGIN, 'X-Passcode': passcode, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
}

describe('assistant worker', () => {
  it('rejects a wrong passcode', async () => {
    const res = await handle(chatRequest({ messages: [] }, 'nope'), env);
    expect(res.status).toBe(401);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBe(ORIGIN);
  });

  it('does not allow other websites', async () => {
    const res = await handle(new Request('https://w.example/health', { headers: { Origin: 'https://evil.example', 'X-Passcode': 'secret' } }), env);
    expect(res.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('sends the chat with the library, tools and fallback, and resumes a paused search', async () => {
    const { sent, make } = fakeClient([
      msg([{ type: 'text', text: 'Looking…', citations: null }], 'pause_turn', { container: { id: 'cnt_1', expires_at: '2030-01-01T00:00:00Z' } }),
      msg([{ type: 'text', text: 'Try Piranesi.', citations: null }], 'end_turn'),
    ]);
    const res = await handle(chatRequest({ messages: [{ role: 'user', content: 'What next?' }], library: 'Circe — Madeline Miller | ★5' }), env, make);
    const body = (await res.json()) as any;
    expect(res.status).toBe(200);
    expect(body.content.map((b: any) => b.text)).toEqual(['Looking…', 'Try Piranesi.']);
    expect(body.container).toBe('cnt_1');
    expect(sent).toHaveLength(2);
    expect(sent[0].model).toBe('claude-opus-5-5');
    expect(sent[0].fallbacks).toBe('default');
    expect(sent[0].system[1].text).toContain('Circe');
    expect(sent[0].tools.map((t: any) => t.name)).toEqual(['web_search', 'web_fetch', 'show_books']);
    // The resume sends the paused reply back, plus the container.
    expect(sent[1].messages.at(-1).role).toBe('assistant');
    expect(sent[1].container).toBe('cnt_1');
  });

  it('answers show_books calls before the next message', () => {
    const out = withToolResults([
      { role: 'user', content: 'Recommend something' },
      { role: 'assistant', content: [{ type: 'tool_use', id: 'tu_1', name: 'show_books', input: { books: [] } }] },
      { role: 'user', content: 'Thanks! More?' },
    ]);
    expect(out[2].content).toEqual([
      { type: 'tool_result', tool_use_id: 'tu_1', content: 'Shown to the owner as cards.' },
      { type: 'text', text: 'Thanks! More?' },
    ]);
  });

  it('explains an empty account in plain words', async () => {
    const fetch = async () =>
      new Response(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'Your credit balance is too low' } }), { status: 400 });
    const res = await handle(chatRequest({ messages: [{ role: 'user', content: 'Hi' }] }), env, () => new Anthropic({ apiKey: 'k', fetch: fetch as any, maxRetries: 0 }));
    expect(res.status).toBe(402);
    expect(((await res.json()) as any).error).toMatch(/out of credit/);
  });
});
