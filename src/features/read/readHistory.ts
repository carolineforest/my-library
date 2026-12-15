// Groups everything I've read by the year I finished it (pure, tested).
// Includes My Library and Reading Log books; a re-read shows up again in its own year.
// "Read" books with no finish date go in a last group (year: null).
import type { Book } from '../../data/models';

export interface ReadRow {
  book: Book;
  finished?: string;
  /** 1 = first time, 2 = second read, ... */
  nth: number;
}

export interface YearGroup {
  year: number | null;
  rows: ReadRow[];
  pages: number;
}

export function readHistory(books: Book[]): YearGroup[] {
  const groups = new Map<number | null, ReadRow[]>();
  const add = (year: number | null, row: ReadRow) => groups.set(year, [...(groups.get(year) ?? []), row]);

  for (const book of books) {
    if (book.list === 'toBuy') continue;
    const finished = book.reads.map((r) => r.finished).filter((f): f is string => !!f).sort();
    if (finished.length) finished.forEach((f, i) => add(Number(f.slice(0, 4)), { book, finished: f, nth: i + 1 }));
    else if (book.status === 'read') add(null, { book, nth: 1 });
  }

  return [...groups.entries()]
    .sort(([a], [b]) => (a === null ? 1 : b === null ? -1 : b - a))
    .map(([year, rows]) => ({
      year,
      rows: rows.sort((a, b) => (b.finished ?? '').localeCompare(a.finished ?? '') || a.book.title.localeCompare(b.book.title)),
      pages: rows.reduce((s, r) => s + (r.book.pageCount ?? 0), 0),
    }));
}
