// Looks up genres for a book that's already saved (e.g. imported from Goodreads, or added
// before genres existed): Open Library work subjects first, then Google Books categories.
import type { Book } from '../../data/models';
import { getOpenLibraryWork, searchOpenLibraryByTitleAuthor } from '../bookLookup/openLibrary';
import { searchGoogleBooks } from '../bookLookup/googleBooks';
import { authorKey, titleKey } from '../../utils/text';
import { genresFromSubjects } from './fromSubjects';

type BookRef = Pick<Book, 'title' | 'authors' | 'isbn13' | 'isbn10' | 'openLibraryWorkKey'>;

function sameBook(found: { title: string; authors: string[] }, book: BookRef) {
  if (titleKey(found.title) !== titleKey(book.title)) return false;
  const a = authorKey(book.authors);
  return !a || !found.authors.length || authorKey(found.authors) === a;
}

/** Genres for one book ([] if the catalogs know none). Throws if the catalogs can't be reached at all. */
export async function findGenres(book: BookRef): Promise<string[]> {
  let reached = false;
  let failure: unknown;
  const attempt = async (subjects: () => Promise<string[] | undefined>) => {
    try {
      const g = genresFromSubjects(await subjects());
      reached = true;
      return g;
    } catch (e) {
      failure = e;
      return [];
    }
  };

  // 1. Open Library, by the work I already know or by title + author.
  let g = await attempt(async () => {
    let key = book.openLibraryWorkKey;
    if (!key) {
      const hits = await searchOpenLibraryByTitleAuthor(book.title.split(':')[0], book.authors[0], 5);
      const hit = hits.find((h) => sameBook(h, book));
      if (hit?.subjects?.length) return hit.subjects;
      key = hit?.openLibraryWorkKey;
    }
    return key ? (await getOpenLibraryWork(key)).subjects : undefined;
  });
  if (g.length) return g;

  // 2. Google Books categories.
  g = await attempt(async () => {
    const isbn = book.isbn13 ?? book.isbn10;
    const author = book.authors[0];
    const q = isbn ? `isbn:${isbn}` : `intitle:${book.title.split(':')[0]}` + (author ? `+inauthor:${author.split(' ').pop()}` : '');
    const hits = await searchGoogleBooks(q, 5);
    return hits.find((h) => isbn || sameBook(h, book))?.subjects;
  });
  if (g.length || reached) return g;
  throw failure;
}
