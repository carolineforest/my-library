// "Find genres online" button: fills in genres for books that don't have one yet.
import { useEffect, useRef, useState } from 'react';
import type { Book } from '../../data/models';
import { Icon } from '../../components/Icon';
import { showToast } from '../../components/Toast';
import { fillMissingGenres, needsGenres, type FillProgress } from '../../services/genres/fillGenres';

export function FindGenres({ books }: { books: Book[] }) {
  const [progress, setProgress] = useState<FillProgress>();
  const cancelled = useRef(false);
  useEffect(() => () => void (cancelled.current = true), []);
  const missing = books.filter(needsGenres).length;
  const running = progress && progress.done < progress.total;

  async function run() {
    cancelled.current = false;
    const result = await fillMissingGenres(books, setProgress, () => cancelled.current);
    if (cancelled.current) return;
    setProgress(undefined);
    if (result.done < result.total) showToast("Couldn't reach the book catalogs. Try again when you're online.");
    else showToast(`Found genres for ${result.found} of ${result.total} books`);
  }

  if (running) {
    return (
      <div className="stack" role="status">
        <div className="goal-track" aria-hidden="true">
          <div className="goal-fill" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} />
        </div>
        <p className="small muted">
          Looking up genres… {progress.done} of {progress.total} (you can keep using the app)
        </p>
      </div>
    );
  }
  if (!missing) return null;
  return (
    <div className="stack">
      <p className="small muted">
        {missing} book{missing === 1 ? " doesn't" : "s don't"} have a genre yet. The app can look them up in the online book
        catalogs (you can change any genre on the book's Edit page).
      </p>
      <button type="button" className="btn btn-soft btn-block" onClick={run}>
        <Icon name="search" /> Find genres online
      </button>
    </div>
  );
}
