// Settings → Book Assistant: where the assistant's server is and its passcode.
// These stay on this phone. The AI key itself is never in the app (it lives on the server).
import { useEffect, useState } from 'react';
import { href } from '../../app/router';
import { Icon } from '../../components/Icon';
import { showToast } from '../../components/Toast';
import {
  loadAssistantSettings,
  saveAssistantSettings,
  testConnection,
  type AssistantSettings,
} from '../../services/assistant/assistantClient';

export function AssistantSection() {
  const [s, setS] = useState<AssistantSettings>();
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    loadAssistantSettings().then(setS);
  }, []);
  if (!s) return null;

  const update = (changes: Partial<AssistantSettings>) => {
    setS({ ...s, ...changes });
    setStatus('');
  };

  async function saveAndTest(e: React.FormEvent) {
    e.preventDefault();
    if (!s) return;
    setBusy(true);
    await saveAssistantSettings(s);
    const saved = await loadAssistantSettings();
    setS(saved);
    try {
      await testConnection(saved);
      setStatus('');
      showToast('Book Assistant is connected');
    } catch (err) {
      setStatus((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card stack" aria-labelledby="assistant-title">
      <h2 id="assistant-title" className="section-title">
        Book Assistant
      </h2>
      <p className="small muted">
        An AI that gives recommendations, reads screenshots and looks things up online.{' '}
        <a href={href('/assistant')}>Open it</a>
      </p>
      <form className="stack" onSubmit={saveAndTest}>
        <label className="field">
          <span className="field-label">Assistant address</span>
          <input
            className="input"
            type="url"
            inputMode="url"
            autoCapitalize="off"
            autoCorrect="off"
            placeholder="https://my-library-assistant….workers.dev"
            value={s.url}
            onChange={(e) => update({ url: e.target.value })}
          />
        </label>
        <label className="field">
          <span className="field-label">Passcode</span>
          <input
            className="input"
            type="password"
            autoCapitalize="off"
            autoComplete="off"
            value={s.passcode}
            onChange={(e) => update({ passcode: e.target.value })}
          />
        </label>
        <label className="row small">
          <input type="checkbox" checked={s.shareLibrary} onChange={(e) => update({ shareLibrary: e.target.checked })} />
          <span>Share my book list with the assistant (titles, ratings, shelves) for better suggestions</span>
        </label>
        {status && (
          <p className="notice" role="alert">
            <Icon name="info" />
            <span>{status}</span>
          </p>
        )}
        <button type="submit" className="btn btn-block" disabled={busy}>
          {busy ? 'Checking…' : 'Save and test connection'}
        </button>
      </form>
    </section>
  );
}
