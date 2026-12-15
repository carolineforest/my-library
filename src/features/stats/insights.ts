// "Taste & Habits" number crunching (pure functions, tested in insights.test.ts).
// Looks at every book I've read (My Library + Reading Log, never To Buy) and works out
// favourite genres, authors and shelves, how I rate, book length, publication era, format,
// how fast I read, streaks, and how long books wait on my shelf.
import type { Book } from '../../data/models';
import { simplify } from '../../utils/text';

/** One finished read-through (a re-read is a second one). Undated "Read" books count once, all-time only. */
interface ReadItem {
  book: Book;
  started?: string;
  finished?: string;
}

export interface RankRow {
  name: string;
  books: number;
  /** Average of my star ratings for these books, if any are rated. */
  avgRating?: number;
  rated: number;
}

export interface Bucket {
  label: string;
  books: number;
  avgRating?: number;
}

export interface Insights {
  year?: number;
  /** Different books read. */
  booksRead: number;
  /** Read-throughs, re-reads included. */
  readsCount: number;
  rereads: number;
  mostReread?: { book: Book; times: number };
  rated: number;
  avgRating?: number;
  /** Index 0 = 1 star. */
  ratingCounts: number[];
  topAuthors: RankRow[];
  favoriteAuthors: RankRow[];
  shelves: RankRow[];
  genres: RankRow[];
  /** Genres with 2+ rated books, best average first. */
  favoriteGenres: RankRow[];
  /** Read books that have no genre yet (not looked up, or nothing found). */
  withoutGenre: number;
  lengths: Bucket[];
  avgPages?: number;
  longest?: Book;
  shortest?: Book;
  decades: Bucket[];
  /** Share (0-1) of books with a known publication year published in the last 10 years. */
  recentShare?: number;
  formats: RankRow[];
  /** Finished reads per month, index 0 = January. */
  months: number[];
  /** Median days from starting to finishing a book. */
  typicalDays?: number;
  fastest?: { book: Book; days: number };
  slowest?: { book: Book; days: number };
  pagesPerDay?: number;
  /** Months in a row with at least one finished book (all-time). */
  streak: { current: number; longest: number };
  /** Median days an owned book waited between being added and being started. */
  shelfWaitDays?: number;
  unread: { count: number; oldest?: Book; monthsToClear?: number };
  readingNow: number;
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const avg = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : undefined);

function median(xs: number[]): number | undefined {
  if (!xs.length) return undefined;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Days between two "YYYY-MM-DD" dates; a book started and finished the same day counts as 1. */
function daysTaken(started: string, finished: string): number | undefined {
  const d = Math.round((Date.parse(finished.slice(0, 10)) - Date.parse(started.slice(0, 10))) / 86_400_000);
  return Number.isFinite(d) && d >= 0 ? Math.max(1, d) : undefined;
}

function readItems(books: Book[], year?: number): ReadItem[] {
  const out: ReadItem[] = [];
  for (const book of books) {
    if (book.list === 'toBuy') continue;
    const done = book.reads.filter((r) => r.finished);
    if (done.length) {
      for (const r of done) if (!year || r.finished!.startsWith(String(year))) out.push({ book, started: r.started, finished: r.finished });
    } else if (!year && book.status === 'read') out.push({ book });
  }
  return out;
}

function rank(groups: Map<string, { name: string; books: Book[] }>): RankRow[] {
  return [...groups.values()].map(({ name, books }) => {
    const ratings = books.map((b) => b.rating).filter((r): r is number => !!r);
    const a = avg(ratings);
    return { name, books: books.length, rated: ratings.length, avgRating: a === undefined ? undefined : round1(a) };
  });
}

function groupBy(books: Book[], keysOf: (b: Book) => string[]): Map<string, { name: string; books: Book[] }> {
  const map = new Map<string, { name: string; books: Book[] }>();
  for (const b of books) {
    for (const name of new Set(keysOf(b).map((k) => k.trim()).filter(Boolean))) {
      const key = simplify(name);
      const g = map.get(key) ?? { name, books: [] };
      g.books.push(b);
      map.set(key, g);
    }
  }
  return map;
}

const byBooksThenRating = (a: RankRow, b: RankRow) =>
  b.books - a.books || (b.avgRating ?? 0) - (a.avgRating ?? 0) || a.name.localeCompare(b.name);

const LENGTHS: { label: string; max: number }[] = [
  { label: 'Under 200', max: 199 },
  { label: '200–349', max: 349 },
  { label: '350–499', max: 499 },
  { label: '500+', max: Infinity },
];

function bucketRows(books: Book[], labelOf: (b: Book) => string | undefined, order: string[]): Bucket[] {
  return order.map((label) => {
    const inB = books.filter((b) => labelOf(b) === label);
    const a = avg(inB.map((b) => b.rating).filter((r): r is number => !!r));
    return { label, books: inB.length, avgRating: a === undefined ? undefined : round1(a) };
  });
}

function formatGroup(b: Book): string {
  if (b.format === 'Ebook') return 'Ebook';
  if (b.format === 'Audiobook') return 'Audiobook';
  return b.list === 'owned' ? 'Print (my own)' : 'Print (borrowed)';
}

function monthKey(date: string) {
  return date.slice(0, 7);
}

function prevMonth(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
}

function streaks(allFinished: string[], now: Date): { current: number; longest: number } {
  const months = new Set(allFinished.map(monthKey));
  const sorted = [...months].sort();
  let longest = 0;
  let run = 0;
  let last = '';
  for (const k of sorted) {
    run = last && prevMonth(k) === last ? run + 1 : 1;
    longest = Math.max(longest, run);
    last = k;
  }
  // The current month still counts as "in progress", so an empty one doesn't break the streak yet.
  let k = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  if (!months.has(k)) k = prevMonth(k);
  let current = 0;
  while (months.has(k)) {
    current++;
    k = prevMonth(k);
  }
  return { current, longest };
}

export function computeInsights(books: Book[], year?: number, now = new Date()): Insights {
  const items = readItems(books, year);
  const distinct = [...new Map(items.map((i) => [i.book.id, i.book])).values()];

  // Re-reads
  const timesRead = new Map<string, number>();
  for (const i of items) timesRead.set(i.book.id, (timesRead.get(i.book.id) ?? 0) + 1);
  let mostReread: Insights['mostReread'];
  for (const b of distinct) {
    const t = timesRead.get(b.id) ?? 0;
    if (t > 1 && (!mostReread || t > mostReread.times)) mostReread = { book: b, times: t };
  }

  // Ratings
  const ratings = distinct.map((b) => b.rating).filter((r): r is number => !!r && r >= 1 && r <= 5);
  const ratingCounts = [1, 2, 3, 4, 5].map((s) => ratings.filter((r) => Math.round(r) === s).length);
  const avgRating = avg(ratings);

  // Authors & shelves
  const authors = rank(groupBy(distinct, (b) => b.authors));
  const topAuthors = [...authors].sort(byBooksThenRating).slice(0, 5);
  const favoriteAuthors = authors
    .filter((a) => a.rated >= 2 && a.avgRating !== undefined)
    .sort((a, b) => b.avgRating! - a.avgRating! || b.rated - a.rated || a.name.localeCompare(b.name))
    .slice(0, 3);
  const shelves = rank(groupBy(distinct, (b) => b.tags)).sort(byBooksThenRating).slice(0, 8);
  const allGenres = rank(groupBy(distinct, (b) => b.genres ?? []));
  const genres = [...allGenres].sort(byBooksThenRating).slice(0, 8);
  const favoriteGenres = allGenres
    .filter((g) => g.rated >= 2 && g.avgRating !== undefined)
    .sort((a, b) => b.avgRating! - a.avgRating! || b.rated - a.rated || a.name.localeCompare(b.name))
    .slice(0, 3);

  // Length
  const withPages = distinct.filter((b) => b.pageCount && b.pageCount > 0);
  const lengths = bucketRows(withPages, (b) => LENGTHS.find((l) => b.pageCount! <= l.max)?.label, LENGTHS.map((l) => l.label));
  const avgPages = avg(withPages.map((b) => b.pageCount!));
  const byPages = [...withPages].sort((a, b) => a.pageCount! - b.pageCount!);

  // Publication era
  const withYear = distinct.filter((b) => b.year && b.year > 0);
  const decadeOf = (b: Book) => (b.year! < 1900 ? 'Before 1900' : `${Math.floor(b.year! / 10) * 10}s`);
  const decadeLabels = [...new Set(withYear.map(decadeOf))].sort((a, b) => (a === 'Before 1900' ? -1 : b === 'Before 1900' ? 1 : a.localeCompare(b)));
  const decades = bucketRows(withYear, decadeOf, decadeLabels);
  const thisYear = now.getFullYear();
  const recentShare = withYear.length ? withYear.filter((b) => b.year! > thisYear - 10).length / withYear.length : undefined;

  // Formats
  const formats = rank(groupBy(distinct, (b) => [formatGroup(b)])).sort(byBooksThenRating);

  // Months of the year
  const months = Array.from({ length: 12 }, () => 0);
  for (const i of items) if (i.finished) months[Number(i.finished.slice(5, 7)) - 1]++;

  // Pace
  const timed = items
    .map((i) => ({ book: i.book, days: i.started && i.finished ? daysTaken(i.started, i.finished) : undefined }))
    .filter((t): t is { book: Book; days: number } => t.days !== undefined);
  const sortedTimed = [...timed].sort((a, b) => a.days - b.days);
  const pagedTimed = timed.filter((t) => t.book.pageCount);
  const pagesPerDay = pagedTimed.length
    ? pagedTimed.reduce((s, t) => s + t.book.pageCount!, 0) / pagedTimed.reduce((s, t) => s + t.days, 0)
    : undefined;

  // All-time habits (not limited to the chosen year)
  const allFinished = readItems(books).map((i) => i.finished).filter((f): f is string => !!f);
  const owned = books.filter((b) => b.list === 'owned');
  const waits = owned
    .map((b) => {
      const firstStart = b.reads.map((r) => r.started ?? r.finished).filter((d): d is string => !!d).sort()[0];
      return firstStart ? daysTaken(b.dateAdded, firstStart) : undefined;
    })
    .filter((d): d is number => d !== undefined);
  const unreadBooks = owned.filter((b) => b.status !== 'read' && !b.reads.some((r) => r.finished));
  const oldest = [...unreadBooks].sort((a, b) => a.dateAdded.localeCompare(b.dateAdded))[0];
  const yearAgo = new Date(now);
  yearAgo.setFullYear(now.getFullYear() - 1);
  const lastYearReads = allFinished.filter((f) => Date.parse(f) >= yearAgo.getTime() && Date.parse(f) <= now.getTime()).length;
  const monthsToClear = unreadBooks.length && lastYearReads ? Math.ceil(unreadBooks.length / (lastYearReads / 12)) : undefined;

  return {
    year,
    booksRead: distinct.length,
    readsCount: items.length,
    rereads: items.length - distinct.length,
    mostReread,
    rated: ratings.length,
    avgRating: avgRating === undefined ? undefined : round1(avgRating),
    ratingCounts,
    topAuthors,
    favoriteAuthors,
    shelves,
    genres,
    favoriteGenres,
    withoutGenre: distinct.filter((b) => !b.genres?.length).length,
    lengths,
    avgPages: avgPages === undefined ? undefined : Math.round(avgPages),
    longest: byPages.at(-1),
    shortest: byPages[0],
    decades,
    recentShare,
    formats,
    months,
    typicalDays: median(timed.map((t) => t.days)),
    fastest: sortedTimed[0],
    slowest: sortedTimed.length > 1 ? sortedTimed.at(-1) : undefined,
    pagesPerDay: pagesPerDay === undefined ? undefined : Math.round(pagesPerDay),
    streak: streaks(allFinished, now),
    shelfWaitDays: median(waits),
    unread: { count: unreadBooks.length, oldest, monthsToClear },
    readingNow: books.filter((b) => b.list !== 'toBuy' && b.status === 'reading').length,
  };
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const pct = (x: number) => `${Math.round(x * 100)}%`;
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** A few plain-language observations. **Words** in double stars are shown in bold. */
export function insightSentences(ins: Insights): string[] {
  const out: string[] = [];
  const genre = ins.genres[0];
  const shelf = ins.shelves[0];
  if (genre && genre.books >= 2) {
    out.push(
      `Your favorite genre is **${genre.name}** (${plural(genre.books, 'book')})` +
        (genre.avgRating ? `, and you rate it ${genre.avgRating}★ on average.` : '.'),
    );
    const second = ins.genres[1];
    if (second && second.books >= 2) out.push(`After that comes **${second.name}** (${plural(second.books, 'book')}).`);
    const best = ins.favoriteGenres[0];
    if (best && best.name !== genre.name && best.avgRating! - (genre.avgRating ?? 0) >= 0.3) {
      out.push(`You rate **${best.name}** highest: ${best.avgRating}★ on average.`);
    }
  } else if (shelf && shelf.books >= 2) {
    out.push(
      `**${shelf.name}** is your most-read shelf (${plural(shelf.books, 'book')})` +
        (shelf.avgRating ? `, and you rate it ${shelf.avgRating}★ on average.` : '.'),
    );
  }
  const fav = ins.favoriteAuthors[0];
  const top = ins.topAuthors[0];
  if (fav) out.push(`Your highest-rated author is **${fav.name}**: ${fav.avgRating}★ across ${plural(fav.rated, 'book')}.`);
  if (top && top.books >= 2 && top.name !== fav?.name) out.push(`You've read the most books by **${top.name}** (${top.books}).`);

  if (ins.avgRating !== undefined && ins.rated >= 3) {
    if (ins.avgRating >= 4.2) out.push(`You're a **generous rater**: your average is ${ins.avgRating}★.`);
    else if (ins.avgRating <= 3.2) out.push(`You're a **tough critic**: your average is ${ins.avgRating}★.`);
    else out.push(`Your average rating is **${ins.avgRating}★**.`);
  }

  const measured = ins.lengths.reduce((s, b) => s + b.books, 0);
  if (measured >= 3) {
    const sweet = [...ins.lengths].sort((a, b) => b.books - a.books)[0];
    out.push(`Your sweet spot is **${sweet.label.toLowerCase()} pages** (${pct(sweet.books / measured)} of your books).`);
    const short = ins.lengths.slice(0, 2).filter((b) => b.avgRating !== undefined);
    const long = ins.lengths.slice(2).filter((b) => b.avgRating !== undefined);
    const s = avg(short.map((b) => b.avgRating!));
    const l = avg(long.map((b) => b.avgRating!));
    if (s !== undefined && l !== undefined && Math.abs(l - s) >= 0.4) {
      out.push(l > s ? 'You tend to rate **longer books** higher than short ones.' : 'You tend to rate **shorter books** higher than long ones.');
    }
  }

  if (ins.recentShare !== undefined && ins.decades.reduce((s, d) => s + d.books, 0) >= 3) {
    if (ins.recentShare >= 0.6) out.push(`You mostly read **recent books**: ${pct(ins.recentShare)} came out in the last 10 years.`);
    else if (ins.recentShare <= 0.3) out.push(`You love **older books**: only ${pct(ins.recentShare)} came out in the last 10 years.`);
  }

  if (ins.typicalDays !== undefined) out.push(`You usually finish a book in about **${plural(Math.round(ins.typicalDays), 'day')}**.`);

  const datedReads = ins.months.reduce((s, m) => s + m, 0);
  if (datedReads >= 6) {
    const max = Math.max(...ins.months);
    const best = MONTH_NAMES.filter((_, i) => ins.months[i] === max);
    // Only worth saying when one or two months clearly stand out.
    if (best.length <= 2) out.push(`You finish the most books in **${best.join('** and **')}**.`);
  }

  const digital = ins.formats.filter((f) => f.name === 'Ebook' || f.name === 'Audiobook').reduce((s, f) => s + f.books, 0);
  if (digital > 0 && ins.booksRead > 0) out.push(`${pct(digital / ins.booksRead)} of your reading is **ebooks or audiobooks**.`);

  return out;
}
