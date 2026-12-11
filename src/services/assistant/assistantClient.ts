// Talks to the Book Assistant's own small server (the Cloudflare Worker in /worker),
// which holds the AI key. The app only knows the server's address and a passcode,
// both typed in Settings and kept on this phone.
import { getSetting, setSetting } from '../../data/repository';
import { resizeImage } from '../covers/resizeImage';

export interface AssistantSettings {
  url: string;
  passcode: string;
  /** Send my book list along so recommendations fit my taste. */
  shareLibrary: boolean;
}

export const DEFAULT_ASSISTANT_SETTINGS: AssistantSettings = { url: '', passcode: '', shareLibrary: true };
const KEY = 'assistant';

export async function loadAssistantSettings(): Promise<AssistantSettings> {
  return { ...DEFAULT_ASSISTANT_SETTINGS, ...(await getSetting<Partial<AssistantSettings>>(KEY, {})) };
}

export async function saveAssistantSettings(s: AssistantSettings): Promise<void> {
  await setSetting(KEY, { ...s, url: s.url.trim().replace(/\/+$/, ''), passcode: s.passcode.trim() });
}

/** One piece of a chat message, in the shape the Claude API uses (text, image, tool call, ...). */
export interface Block {
  type: string;
  [field: string]: unknown;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: Block[];
}

export interface ChatReply {
  content: Block[];
  stopReason: string | null;
  container?: string;
}

async function call<T>(s: AssistantSettings, path: string, init: RequestInit = {}): Promise<T> {
  if (!s.url || !s.passcode) throw new Error('The Book Assistant is not set up yet. Add its address and passcode in Settings.');
  let res: Response;
  try {
    res = await fetch(s.url + path, { ...init, headers: { ...(init.headers ?? {}), 'X-Passcode': s.passcode } });
  } catch {
    throw new Error("Couldn't reach the Book Assistant. Check your internet connection and the address in Settings.");
  }
  const body = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(body.error || `The Book Assistant answered with an error (${res.status}).`);
  return body as T;
}

export function testConnection(s: AssistantSettings): Promise<{ ok: boolean }> {
  return call(s, '/health');
}

export function sendChat(s: AssistantSettings, messages: ChatMessage[], library?: string, container?: string): Promise<ChatReply> {
  return call(s, '/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages, library, container }),
  });
}

/** Shrinks a screenshot (Claude reads up to ~1568 px well) and turns it into an image block. */
export async function screenshotBlock(file: Blob): Promise<Block> {
  const small = await resizeImage(file, 1568, 0.85);
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(new Error('Could not read that image.'));
    reader.readAsDataURL(small);
  });
  return { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } };
}
