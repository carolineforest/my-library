// Turns my books into a short text list the Book Assistant can read to learn my taste,
// e.g. "- Circe — Madeline Miller | Read ★5 (2024) | shelves: Myths".
import type { Book, BookList } from '../../data/models';
import { READING_STATUS_LABELS } from '../../data/models';
import { lastFinished } from '../../data/reading';
import { joinAuthors } from '../../utils/text';

const SECTIONS: { list: BookList; heading: string }[] = [
  { list: 'owned', heading: 'MY LIBRARY (physical books I own)' },
  { list: 'readLog', heading: "READING LOG (books I read but don't own)" },
  { list: 'toBuy', heading: 'TO BUY (books I want)' },
];

export function bookLine(b: Book): string {
  const parts = [`${b.title}${b.authors.length ? ' — ' + joinAuthors(b.authors) : ''}`];
  const status = b.status && b.status !== 'none' ? READING_STATUS_LABELS[b.status] : '';
  const finished = lastFinished(b);
  const reading = [status, b.rating ? '★' + b.rating : '', finished ? `(${finished.slice(0, 4)})` : ''].filter(Boolean).join(' ');
  if (reading) parts.push(reading);
  if (b.tags.length) parts.push('shelves: ' + b.tags.join(', '));
  return '- ' + parts.join(' | ');
}

export function librarySummary(books: Book[]): string {
  return SECTIONS.map(({ list, heading }) => {
    const inList = books.filter((b) => b.list === list);
    return `${heading}: ${inList.length} books\n${inList.map(bookLine).join('\n')}`;
  }).join('\n\n');
}
