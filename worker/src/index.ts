// The Book Assistant's tiny server (a Cloudflare Worker). It exists only to keep the
// AI key secret: the app sends the chat here with a passcode, this adds the key and asks Claude.
//   GET  /health  -> checks the passcode (used by "Test connection" in Settings)
//   POST /chat    -> one chat turn (see chat.ts)
import Anthropic from '@anthropic-ai/sdk';
import { runChat, type ChatRequest } from './chat';

export interface Env {
  ANTHROPIC_API_KEY: string;
  APP_PASSCODE: string;
  ALLOWED_ORIGINS: string;
}

const MAX_BODY = 20 * 1024 * 1024; // screenshots are resized by the app, so this is plenty
const MAX_MESSAGES = 80;

function cors(request: Request, env: Env): Record<string, string> {
  const origin = request.headers.get('Origin') ?? '';
  const allowed = env.ALLOWED_ORIGINS.split(',').map((s) => s.trim());
  return allowed.includes(origin)
    ? {
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type, X-Passcode',
        'Access-Control-Max-Age': '86400',
        Vary: 'Origin',
      }
    : { Vary: 'Origin' };
}

function json(body: unknown, status: number, headers: Record<string, string>): Response {
  return new Response(JSON.stringify(body), { status, headers: { ...headers, 'Content-Type': 'application/json' } });
}

// Compares without stopping at the first wrong letter (so guessing by timing doesn't work).
function samePasscode(a: string, b: string): boolean {
  if (!a || !b) return false;
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

// Turns API problems into messages the owner can act on.
export function friendlyError(e: unknown): { status: number; error: string } {
  if (e instanceof Anthropic.AuthenticationError) return { status: 502, error: 'The AI key was not accepted. Check the ANTHROPIC_API_KEY secret on GitHub.' };
  if (e instanceof Anthropic.PermissionDeniedError) return { status: 502, error: 'The AI account does not allow this request (permission denied).' };
  if (e instanceof Anthropic.RateLimitError) return { status: 429, error: 'The assistant is busy. Please try again in a minute.' };
  if (e instanceof Anthropic.BadRequestError) {
    if (/credit|billing/i.test(e.message)) return { status: 402, error: 'Your Anthropic account is out of credit. Add credit in the Anthropic Console.' };
    return { status: 400, error: `The request was not accepted: ${e.message}` };
  }
  if (e instanceof Anthropic.APIError) return { status: 502, error: `The AI service had a problem (${e.status ?? 'no answer'}). Please try again.` };
  return { status: 500, error: (e as Error)?.message || 'Something went wrong.' };
}

export async function handle(request: Request, env: Env, makeClient = (key: string) => new Anthropic({ apiKey: key })): Promise<Response> {
  const headers = cors(request, env);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers });

  const url = new URL(request.url);
  if (!samePasscode(request.headers.get('X-Passcode') ?? '', env.APP_PASSCODE ?? '')) {
    return json({ error: 'Wrong passcode.' }, 401, headers);
  }
  if (!env.ANTHROPIC_API_KEY) return json({ error: 'The AI key has not been set up yet.' }, 500, headers);

  if (url.pathname === '/health' && request.method === 'GET') return json({ ok: true }, 200, headers);

  if (url.pathname === '/chat' && request.method === 'POST') {
    if (Number(request.headers.get('Content-Length') ?? 0) > MAX_BODY) return json({ error: 'That is too large to send.' }, 413, headers);
    let body: ChatRequest;
    try {
      body = (await request.json()) as ChatRequest;
    } catch {
      return json({ error: 'Could not read the request.' }, 400, headers);
    }
    const msgs = body?.messages;
    if (!Array.isArray(msgs) || msgs.length === 0 || msgs.length > MAX_MESSAGES || msgs[msgs.length - 1]?.role !== 'user') {
      return json({ error: 'This chat is too long. Start a new chat.' }, 400, headers);
    }
    const client = makeClient(env.ANTHROPIC_API_KEY);
    try {
      return json(await runChat(client, body), 200, headers);
    } catch (e) {
      // An old search workspace may have expired between messages: try once without it.
      if (body.container && e instanceof Anthropic.BadRequestError && /container/i.test(e.message)) {
        try {
          return json(await runChat(client, { ...body, container: undefined }), 200, headers);
        } catch (e2) {
          const f = friendlyError(e2);
          return json({ error: f.error }, f.status, headers);
        }
      }
      const f = friendlyError(e);
      return json({ error: f.error }, f.status, headers);
    }
  }
  return json({ error: 'Not found.' }, 404, headers);
}

export default {
  fetch: (request: Request, env: Env) => handle(request, env),
};
