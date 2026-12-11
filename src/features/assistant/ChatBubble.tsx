// One message in the Book Assistant chat: my text and screenshot, or the assistant's
// answer with its web searches, sources and book cards.
import type { Block, ChatMessage } from '../../services/assistant/assistantClient';
import { Icon } from '../../components/Icon';
import { RichText } from './RichText';
import { BookCards, type SuggestedBook } from './BookCards';

interface Source {
  url: string;
  title: string;
}

function imageSrc(b: Block): string | undefined {
  const src = b.source as { type?: string; media_type?: string; data?: string } | undefined;
  return src?.type === 'base64' ? `data:${src.media_type};base64,${src.data}` : undefined;
}

export function ChatBubble({ message }: { message: ChatMessage }) {
  if (message.role === 'user') {
    return (
      <div className="bubble bubble-me">
        {message.content.map((b, i) =>
          b.type === 'image' ? (
            <img key={i} className="bubble-image" src={imageSrc(b)} alt="Screenshot I shared" />
          ) : b.type === 'text' ? (
            <p key={i}>{String(b.text)}</p>
          ) : null,
        )}
      </div>
    );
  }

  // Assistant: join the text pieces (web citations split sentences into several pieces).
  let text = '';
  const sources: Source[] = [];
  const searches: string[] = [];
  let cards: SuggestedBook[] = [];
  for (const b of message.content) {
    if (b.type === 'text') {
      text += String(b.text ?? '');
      for (const c of (b.citations as { url?: string; title?: string }[] | null) ?? []) {
        if (c.url && !sources.some((s) => s.url === c.url)) sources.push({ url: c.url, title: c.title || c.url });
      }
    } else if (b.type === 'server_tool_use') {
      const input = b.input as { query?: string; url?: string } | undefined;
      if (input?.query) searches.push(input.query);
      else if (input?.url) searches.push(input.url.replace(/^https?:\/\//, '').split('/')[0]);
    } else if (b.type === 'tool_use' && b.name === 'show_books') {
      cards = ((b.input as { books?: SuggestedBook[] })?.books ?? []).filter((x) => x?.title);
    }
  }

  return (
    <div className="bubble bubble-ai">
      {searches.length > 0 && (
        <p className="bubble-searches small muted">
          <Icon name="search" /> Looked up: {searches.join(' · ')}
        </p>
      )}
      {text.trim() && <RichText text={text.trim()} />}
      {cards.length > 0 && <BookCards books={cards} />}
      {sources.length > 0 && (
        <details className="bubble-sources small">
          <summary>Sources ({sources.length})</summary>
          <ul>
            {sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noopener noreferrer">
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
