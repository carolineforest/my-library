// "Book Assistant" (#/assistant): chat with an AI that knows my books, can read
// screenshots and look things up on the web. The chat stays while the app is open;
// "New chat" clears it. Nothing here is saved to my library unless I tap "Add to To Buy".
import { useEffect, useRef, useState } from 'react';
import { goBack, href } from '../../app/router';
import { Icon } from '../../components/Icon';
import { listBooks } from '../../data/repository';
import {
  loadAssistantSettings,
  screenshotBlock,
  sendChat,
  type AssistantSettings,
  type Block,
  type ChatMessage,
} from '../../services/assistant/assistantClient';
import { librarySummary } from '../../services/assistant/librarySummary';
import { ChatBubble } from './ChatBubble';
import './assistant.css';

interface Conversation {
  messages: ChatMessage[];
  /** My book list, taken once at the start of a chat so every message sends the same text. */
  library?: string;
  container?: string;
}

// Kept outside the screen so the chat survives visiting another tab.
let current: Conversation = { messages: [] };
const MAX_MESSAGES = 40;

const STARTERS = [
  'What should I read next?',
  'Find books like my 5-star reads',
  "What's new from authors I love?",
];

export function AssistantScreen() {
  const [settings, setSettings] = useState<AssistantSettings>();
  const [chat, setChat] = useState<Conversation>(current);
  const [text, setText] = useState('');
  const [image, setImage] = useState<Block>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    loadAssistantSettings().then(setSettings);
  }, []);
  useEffect(() => {
    current = chat;
    endRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [chat, busy]);

  async function pickImage(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setImage(await screenshotBlock(file));
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function send(question = text) {
    if (!settings || busy) return;
    const words = question.trim() || (image ? 'What do you think of the books in this screenshot?' : '');
    if (!words) return;
    setError('');
    setBusy(true);
    const content: Block[] = [...(image ? [image] : []), { type: 'text', text: words }];
    let library = chat.library;
    if (chat.messages.length === 0 && settings.shareLibrary) library = librarySummary(await listBooks());
    const asked: Conversation = { ...chat, library, messages: [...chat.messages, { role: 'user', content }] };
    setChat(asked);
    setText('');
    setImage(undefined);
    try {
      const reply = await sendChat(settings, asked.messages, library, chat.container);
      if (reply.stopReason === 'refusal') {
        setChat(chat);
        setText(question);
        setError("The assistant couldn't help with that one. Try asking another way.");
      } else {
        setChat({ ...asked, container: reply.container, messages: [...asked.messages, { role: 'assistant', content: reply.content }] });
      }
    } catch (err) {
      // Put things back so nothing I typed is lost.
      setChat(chat);
      setText(question);
      setImage(content.find((b) => b.type === 'image'));
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const notSetUp = settings && (!settings.url || !settings.passcode);
  const tooLong = chat.messages.length >= MAX_MESSAGES;

  return (
    <div className="page assistant-page">
      <header className="page-header">
        <button type="button" className="icon-btn" onClick={() => goBack('/library')} aria-label="Back">
          <Icon name="back" />
        </button>
        <h1>Book Assistant</h1>
        {chat.messages.length > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" disabled={busy} onClick={() => setChat({ messages: [] })}>
            New chat
          </button>
        )}
      </header>

      {notSetUp && (
        <div className="notice" role="status">
          <Icon name="info" />
          <span>
            The assistant needs a one-time setup before it can answer. <a href={href('/settings')}>Open Settings</a> →
            Book Assistant.
          </span>
        </div>
      )}

      {chat.messages.length === 0 && !notSetUp && (
        <div className="assistant-intro stack">
          <p className="muted">
            Ask for recommendations, or share a screenshot (a bookshop shelf, a list, a post) and ask what's worth reading.
            {settings?.shareLibrary ? ' It knows the books in your app.' : ''}
          </p>
          <div className="row-wrap">
            {STARTERS.map((s) => (
              <button key={s} type="button" className="chip" onClick={() => send(s)} disabled={busy}>
                {s}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="chat-log" aria-live="polite">
        {chat.messages.map((m, i) => (
          <ChatBubble key={i} message={m} />
        ))}
        {busy && (
          <div className="bubble bubble-ai bubble-thinking muted small">
            <Icon name="sparkle" /> Thinking… (looking things up can take up to a minute)
          </div>
        )}
        <div ref={endRef} />
      </div>

      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}

      {tooLong ? (
        <p className="notice">This chat is getting long. Tap “New chat” to start fresh.</p>
      ) : (
        <form
          className="chat-compose"
          onSubmit={(e) => {
            e.preventDefault();
            send();
          }}
        >
          {image && (
            <div className="compose-image">
              <img src={`data:image/jpeg;base64,${(image.source as { data: string }).data}`} alt="Screenshot to send" />
              <button type="button" className="icon-btn" aria-label="Remove screenshot" onClick={() => setImage(undefined)}>
                <Icon name="close" />
              </button>
            </div>
          )}
          <div className="row">
            <button
              type="button"
              className="icon-btn"
              aria-label="Add a screenshot or photo"
              onClick={() => fileRef.current?.click()}
              disabled={busy || !!notSetUp}
            >
              <Icon name="image" />
            </button>
            <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickImage} />
            <textarea
              className="textarea chat-input"
              rows={1}
              placeholder={image ? 'Ask about this screenshot…' : 'Ask about books…'}
              aria-label="Message"
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={!!notSetUp}
            />
            <button
              type="submit"
              className="icon-btn send-btn"
              aria-label="Send"
              disabled={busy || !!notSetUp || (!text.trim() && !image)}
            >
              <Icon name="send" />
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
