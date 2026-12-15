import { describe, expect, it } from 'vitest';
import { addBook, getBook } from '../../data/repository';
import { fillMissingGenres } from './fillGenres';

describe('fillMissingGenres', () => {
  it('saves genres for books without any and skips the rest', async () => {
    const a = await addBook({ title: 'Circe', list: 'owned' });
    const b = await addBook({ title: 'Mystery Book', list: 'owned' });
    const c = await addBook({ title: 'Chosen', list: 'owned', genres: ['Poetry'] });
    const offline = await addBook({ title: 'Offline', list: 'owned' });
    const seen: string[] = [];
    const result = await fillMissingGenres([a, b, c, offline], () => {}, undefined, async (book) => {
      seen.push(book.title);
      if (book.title === 'Offline') throw new Error('no network');
      return book.title === 'Circe' ? ['Fantasy'] : [];
    });
    expect(seen.sort()).toEqual(['Circe', 'Mystery Book', 'Offline']);
    expect(result).toEqual({ done: 3, total: 3, found: 1 });
    expect((await getBook(a.id))?.genres).toEqual(['Fantasy']);
    expect((await getBook(b.id))?.genres).toEqual([]);
    expect((await getBook(c.id))?.genres).toEqual(['Poetry']);
    expect((await getBook(offline.id))?.genres).toBeUndefined();
  });
});
