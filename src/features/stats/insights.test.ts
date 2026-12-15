import { describe, expect, it } from 'vitest';
import { buildBook } from '../../data/repository';
import { computeInsights, insightSentences } from './insights';

const NOW = new Date('2026-06-15T12:00:00');
const read = (finished: string, started?: string) => ({ id: finished + (started ?? ''), started, finished });

// buildBook stamps today's date as dateAdded, so put the test's own date back on.
const made = (input: Parameters<typeof buildBook>[0] & { dateAdded?: string }) => ({ ...buildBook(input), ...(input.dateAdded ? { dateAdded: input.dateAdded } : {}) });

const books = [
  made({ title: 'Circe', authors: ['Madeline Miller'], list: 'owned', tags: ['Fantasy', 'Myths'], genres: ['Fantasy'], rating: 5, pageCount: 400, year: 2018,
    status: 'read', dateAdded: '2025-01-01T10:00:00Z', reads: [read('2025-01-20', '2025-01-10'), read('2026-05-10', '2026-05-01')] }),
  made({ title: 'Song of Achilles', authors: ['Madeline Miller'], list: 'owned', tags: ['Fantasy'], genres: ['Fantasy', 'Historical Fiction'], rating: 5, pageCount: 380, year: 2011,
    status: 'read', dateAdded: '2025-03-01T10:00:00Z', reads: [read('2026-04-05', '2026-03-31')] }),
  made({ title: 'Short One', authors: ['A. Writer'], list: 'readLog', format: 'Ebook', tags: ['Fantasy'], genres: ['Romance'], rating: 3, pageCount: 150, year: 1950,
    status: 'read', reads: [read('2026-06-02', '2026-06-01')] }),
  made({ title: 'Old Import', authors: ['B. Author'], list: 'owned', status: 'read', rating: 4, reads: [] }),
  made({ title: 'Waiting', authors: ['C. Author'], list: 'owned', status: 'want', dateAdded: '2024-02-01T10:00:00Z' }),
  made({ title: 'Wishlist', authors: ['Madeline Miller'], list: 'toBuy', rating: 1 }),
];

describe('computeInsights', () => {
  const all = computeInsights(books, undefined, NOW);

  it('counts books and re-reads, ignoring To Buy', () => {
    expect(all.booksRead).toBe(4);
    expect(all.readsCount).toBe(5);
    expect(all.rereads).toBe(1);
    expect(all.mostReread?.book.title).toBe('Circe');
  });

  it('finds favourite authors and shelves with average ratings', () => {
    expect(all.topAuthors[0]).toMatchObject({ name: 'Madeline Miller', books: 2, avgRating: 5 });
    expect(all.favoriteAuthors.map((a) => a.name)).toEqual(['Madeline Miller']);
    expect(all.shelves[0]).toMatchObject({ name: 'Fantasy', books: 3, avgRating: 4.3 });
    expect(all.avgRating).toBe(4.3);
    expect(all.genres[0]).toMatchObject({ name: 'Fantasy', books: 2, avgRating: 5 });
    expect(all.favoriteGenres.map((g) => g.name)).toEqual(['Fantasy']);
    expect(all.withoutGenre).toBe(1);
    expect(all.ratingCounts).toEqual([0, 0, 1, 1, 2]);
  });

  it('works out length, era, format and pace', () => {
    expect(all.lengths.map((l) => l.books)).toEqual([1, 0, 2, 0]);
    expect(all.avgPages).toBe(310);
    expect(all.longest?.title).toBe('Circe');
    expect(all.decades.map((d) => d.label)).toEqual(['1950s', '2010s']);
    expect(all.recentShare).toBeCloseTo(1 / 3);
    expect(all.formats.find((f) => f.name === 'Ebook')?.books).toBe(1);
    // Reads took 10, 9, 5 and 1 days.
    expect(all.typicalDays).toBe(7);
    expect(all.fastest).toMatchObject({ days: 1 });
    expect(all.slowest).toMatchObject({ days: 10 });
  });

  it('tracks streaks, shelf waiting time and the unread pile', () => {
    // Finished in Apr, May and Jun 2026 (and Jan 2025).
    expect(all.streak).toEqual({ current: 3, longest: 3 });
    // Circe waited 9 days, Song of Achilles about a year.
    expect(all.shelfWaitDays).toBeGreaterThan(9);
    expect(all.unread.count).toBe(1);
    expect(all.unread.oldest?.title).toBe('Waiting');
    // 3 reads in the last 12 months -> 0.25 a month -> 4 months for 1 book.
    expect(all.unread.monthsToClear).toBe(4);
  });

  it('can be limited to one year', () => {
    const y = computeInsights(books, 2025, NOW);
    expect(y.booksRead).toBe(1);
    expect(y.months[0]).toBe(1);
  });

  it('describes the results in plain words', () => {
    const text = insightSentences(all).join(' ');
    expect(text).toContain('Your favorite genre is **Fantasy** (2 books), and you rate it 5★ on average.');
    // Without genres, the most-read shelf is used instead.
    const noGenres = computeInsights(books.map((b) => ({ ...b, genres: undefined })), undefined, NOW);
    expect(insightSentences(noGenres).join(' ')).toContain('**Fantasy** is your most-read shelf (3 books), and you rate it 4.3★ on average.');
    expect(text).toContain('**Madeline Miller**');
    expect(text).toContain('generous rater');
    expect(text).toContain('ebooks or audiobooks');
  });

  it('handles no reading at all', () => {
    const none = computeInsights([], undefined, NOW);
    expect(none.booksRead).toBe(0);
    expect(insightSentences(none)).toEqual([]);
  });
});
