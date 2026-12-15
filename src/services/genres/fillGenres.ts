// "Find genres": looks up genres online for every book that doesn't have any yet,
// a few at a time, saving each one as soon as it's found.
import type { Book } from '../../data/models';
import { updateBook } from '../../data/repository';
import { findGenres } from './findGenres';

export interface FillProgress {
  done: number;
  total: number;
  found: number;
}

export function needsGenres(b: Book): boolean {
  return b.genres === undefined;
}

export async function fillMissingGenres(
  books: Book[],
  onProgress: (p: FillProgress) => void,
  isCancelled: () => boolean = () => false,
  lookup = findGenres,
): Promise<FillProgress> {
  const todo = books.filter(needsGenres);
  const p: FillProgress = { done: 0, total: todo.length, found: 0 };
  onProgress({ ...p });
  let next = 0;
  let failures = 0;
  const worker = async () => {
    while (next < todo.length && !isCancelled()) {
      const book = todo[next++];
      try {
        const genres = await lookup(book);
        await updateBook(book.id, { genres });
        if (genres.length) p.found++;
      } catch {
        // Couldn't reach the catalogs: leave this book for next time.
        failures++;
      }
      p.done++;
      onProgress({ ...p });
      // Offline or the services are down: stop instead of failing on every book.
      if (failures >= 5 && failures === p.done) return;
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return p;
}
