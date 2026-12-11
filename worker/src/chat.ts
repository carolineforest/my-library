// One chat turn: sends the conversation to Claude and returns the new assistant reply.
// The app keeps the conversation and sends it every time (this worker stores nothing).
import Anthropic from '@anthropic-ai/sdk';
import { INSTRUCTIONS, MODEL, SHOW_BOOKS, TOOLS } from './prompt';

export interface ChatRequest {
  messages: Anthropic.Beta.BetaMessageParam[];
  library?: string;
  container?: string;
}

export interface ChatReply {
  content: Anthropic.Beta.BetaContentBlock[];
  stopReason: string | null;
  container?: string;
}

const MAX_RESUMES = 4;

// Every show_books call gets a short answer before the owner's next message
// (the API requires a tool_result for each tool call). Done the same way every time,
// so the conversation the API sees only ever grows at the end.
export function withToolResults(messages: Anthropic.Beta.BetaMessageParam[]): Anthropic.Beta.BetaMessageParam[] {
  return messages.map((msg, i) => {
    const prev = messages[i - 1];
    if (msg.role !== 'user' || !prev || prev.role !== 'assistant' || typeof prev.content === 'string') return msg;
    const calls = prev.content.filter((b) => b.type === 'tool_use' && b.name === SHOW_BOOKS) as Anthropic.Beta.BetaToolUseBlockParam[];
    if (calls.length === 0) return msg;
    const content = typeof msg.content === 'string' ? [{ type: 'text' as const, text: msg.content }] : msg.content;
    if (content.some((b) => b.type === 'tool_result')) return msg;
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = calls.map((c) => ({
      type: 'tool_result',
      tool_use_id: c.id,
      content: 'Shown to the owner as cards.',
    }));
    return { ...msg, content: [...results, ...content] };
  });
}

export function systemPrompt(library?: string): Anthropic.Beta.BetaTextBlockParam[] {
  const blocks: Anthropic.Beta.BetaTextBlockParam[] = [{ type: 'text', text: INSTRUCTIONS }];
  if (library?.trim()) blocks.push({ type: 'text', text: `The owner's books:\n${library}` });
  return blocks;
}

export async function runChat(client: Anthropic, req: ChatRequest): Promise<ChatReply> {
  const messages = withToolResults(req.messages);
  const system = systemPrompt(req.library);
  let container = req.container;
  const content: Anthropic.Beta.BetaContentBlock[] = [];
  let stopReason: string | null = null;

  for (let i = 0; i <= MAX_RESUMES; i++) {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'medium' },
      cache_control: { type: 'ephemeral' },
      system,
      tools: TOOLS,
      messages: content.length ? [...messages, { role: 'assistant', content: [...content] }] : messages,
      ...(container ? { container } : {}),
    });
    content.push(...response.content);
    stopReason = response.stop_reason;
    if (response.container?.id) container = response.container.id;
    // The server-side search loop paused: send everything back and it carries on.
    if (response.stop_reason !== 'pause_turn') break;
  }
  return { content, stopReason, container };
}
