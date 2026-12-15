import { describe, expect, it } from 'vitest';
import { genresFromSubjects } from './fromSubjects';

describe('genresFromSubjects', () => {
  it('reads Open Library subjects', () => {
    expect(
      genresFromSubjects(['Fiction, fantasy, general', 'Greek mythology', 'Witches', 'Women', 'Fiction, historical, general']),
    ).toEqual(['Fantasy', 'Historical Fiction']);
  });
  it('reads Google Books categories', () => {
    expect(genresFromSubjects(['Fiction / Romance / Contemporary'])).toEqual(['Romance']);
  });
  it('does not confuse science fiction with science, or historical novels with history', () => {
    expect(genresFromSubjects(['Science fiction', 'Space flight', 'Fiction'])).toEqual(['Science Fiction']);
    expect(genresFromSubjects(['History', 'World War, 1939-1945', 'Fiction', 'Novel'])).toEqual(['Historical Fiction']);
    expect(genresFromSubjects(['History', 'Nonfiction', 'Rome'])).toEqual(['History']);
  });
  it('falls back to Literary Fiction for plain fiction, and nothing for unknown subjects', () => {
    expect(genresFromSubjects(['Fiction', 'Families'])).toEqual(['Literary Fiction']);
    expect(genresFromSubjects(['Large type books'])).toEqual([]);
    expect(genresFromSubjects(undefined)).toEqual([]);
  });
  it('recognises memoir and true crime', () => {
    expect(genresFromSubjects(['Biography & Autobiography / Personal Memoirs'])).toEqual(['Biography & Memoir']);
    expect(genresFromSubjects(['True Crime / Murder / General'])).toEqual(['True Crime']);
  });
});
