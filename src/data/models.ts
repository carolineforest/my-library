// The shapes of everything the app saves. If you add a field here that must be
// stored or searched, also check db.ts (indexes) and backup.ts (export/import).

/**
 * Which list a book lives on:
 * - owned:   My Library, the PHYSICAL books I own.
 * - toBuy:   books I want to buy (shown as the "Wish List").
 * - readLog: books I read but don't own physically (ebooks, audiobooks,
 *            borrowed books). They count in Stats but never appear in My Library.
 */
export type BookList = 'owned' | 'toBuy' | 'readLog';

export const LIST_LABELS: Record<BookList, string> = {
  owned: 'My Library',
  toBuy: 'Wish List',
  readLog: 'Reading Log',
};

/** The screen each list lives on (used for Back buttons). */
export const LIST_HOME: Record<BookList, string> = {
  owned: '/library',
  toBuy: '/tobuy',
  readLog: '/stats/log',
};

/** Turn an address value like "?list=readLog" into a list, defaulting to My Library. */
export function parseList(value: string | undefined): BookList {
  return value === 'toBuy' || value === 'readLog' ? value : 'owned';
}

export type ReadingStatus = 'none' | 'want' | 'reading' | 'read';

export const READING_STATUS_LABELS: Record<ReadingStatus, string> = {
  none: 'No status',
  want: 'Want to Read',
  reading: 'Currently Reading',
  read: 'Read',
};

/** The genres the app knows. Online subjects are matched to these (services/genres). */
export const GENRES = [
  'Fantasy',
  'Science Fiction',
  'Romance',
  'Mystery & Thriller',
  'Horror',
  'Historical Fiction',
  'Literary Fiction',
  'Classics',
  'Young Adult',
  "Children's",
  'Graphic Novels & Comics',
  'Poetry',
  'Biography & Memoir',
  'History',
  'True Crime',
  'Science & Nature',
  'Self-Help',
  'Business & Money',
  'Philosophy & Religion',
  'Travel',
  'Cooking',
  'Art & Design',
  'Humor',
] as const;

export const FORMATS = [
  'Paperback',
  'Hardcover',
  'Mass Market Paperback',
  'Trade Paperback',
  'Ebook',
  'Audiobook',
  'Other',
] as const;
export type BookFormat = (typeof FORMATS)[number];

/** One reading of a book. A book read twice has two of these. Dates are "YYYY-MM-DD". */
export interface ReadEntry {
  id: string;
  started?: string;
  finished?: string;
}

export interface Book {
  id: string;
  list: BookList;
  title: string;
  authors: string[];
  isbn13?: string;
  isbn10?: string;
  publisher?: string;
  year?: number;
  pageCount?: number;
  format: BookFormat;
  description?: string;

  /** The cover shown now (a web address), unless customCoverId is set. */
  coverUrl?: string;
  /** The cover the book had when first added, so "Reset Cover" can go back. */
  originalCoverUrl?: string;
  /** A photo I uploaded myself (stored in the `covers` table). Wins over coverUrl. */
  customCoverId?: string;

  /** Where the book physically sits, e.g. "Living room, top shelf". */
  location?: string;
  /** Shelves / tags, e.g. ["Fiction", "Signed"]. */
  tags: string[];
  /**
   * Genres from the GENRES list, e.g. ["Fantasy"]. Filled in from the online catalogs or picked by hand.
   * Missing = not looked up yet; [] = looked up, nothing found (I can still pick one).
   * Added later without a database upgrade: it's an optional, unindexed field.
   */
  genres?: string[];

  status: ReadingStatus;
  /** 1-5 stars, or undefined for no rating. */
  rating?: number;
  notes?: string;
  reads: ReadEntry[];

  /** Ids from the online catalogs, used to look up other editions and covers. */
  openLibraryWorkKey?: string;
  openLibraryEditionKey?: string;
  googleVolumeId?: string;

  /** ISO timestamps. */
  dateAdded: string;
  updatedAt: string;
}

/** One time I lent a book to someone. Open loans have no returnedDate. */
export interface Loan {
  id: string;
  bookId: string;
  /** Name as I typed it. */
  person: string;
  /** Lower-cased, trimmed name, so "Anna" and "anna " count as one person. */
  personKey: string;
  lentDate: string; // YYYY-MM-DD
  returnedDate?: string; // YYYY-MM-DD
}

/** A cover photo I uploaded (books with no online cover). */
export interface CoverImage {
  id: string;
  blob: Blob;
}

/** A shelf/tag I created. Tags used on books also appear even if not saved here. */
export interface Tag {
  name: string;
}

/** Small app settings stored as key/value pairs. */
export interface Setting {
  key: string;
  value: unknown;
}

/** Fields the user fills in when adding a book; the rest get defaults. */
export type NewBook = Partial<Omit<Book, 'id' | 'dateAdded' | 'updatedAt'>> & {
  title: string;
  list: BookList;
};
