import { describe, expect, it } from 'vitest';
import { buildBook } from '../../data/repository';
import { librarySummary } from './librarySummary';

describe('librarySummary', () => {
  it('lists each list with status, rating, year read and shelves', () => {
    const circe = buildBook({
      title: 'Circe', authors: ['Madeline Miller'], list: 'owned', status: 'read', rating: 5, tags: ['Myths'],
      reads: [{ id: 'r1', started: '2024-01-02', finished: '2024-02-01' }],
    } as never);
    const want = buildBook({ title: 'Piranesi', authors: ['Susanna Clarke'], list: 'toBuy' } as never);
    const text = librarySummary([circe, want]);
    expect(text).toContain('MY LIBRARY (physical books I own): 1 books\n- Circe — Madeline Miller | Read ★5 (2024) | shelves: Myths');
    expect(text).toContain('TO BUY (books I want): 1 books\n- Piranesi — Susanna Clarke');
    expect(text).toContain("READING LOG (books I read but don't own): 0 books");
  });
});
