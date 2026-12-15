import { describe, expect, it } from 'vitest';
import { buildBook } from '../../data/repository';
import { readHistory } from './readHistory';

describe('readHistory', () => {
  it('groups reads by year, newest first, with re-reads and undated reads', () => {
    const circe = buildBook({ title: 'Circe', list: 'owned', status: 'read', pageCount: 400, reads: [
      { id: '1', finished: '2024-03-01' }, { id: '2', finished: '2026-02-10' },
    ] });
    const ebook = buildBook({ title: 'Ebook', list: 'readLog', status: 'read', pageCount: 100, reads: [{ id: '3', finished: '2026-05-01' }] });
    const undated = buildBook({ title: 'Old Favourite', list: 'owned', status: 'read' });
    const wish = buildBook({ title: 'Wish', list: 'toBuy', status: 'read', reads: [{ id: '4', finished: '2026-01-01' }] });
    const unread = buildBook({ title: 'Unread', list: 'owned', status: 'want' });

    const groups = readHistory([circe, ebook, undated, wish, unread]);
    expect(groups.map((g) => g.year)).toEqual([2026, 2024, null]);
    expect(groups[0].rows.map((r) => [r.book.title, r.nth])).toEqual([['Ebook', 1], ['Circe', 2]]);
    expect(groups[0].pages).toBe(500);
    expect(groups[1].rows[0]).toMatchObject({ finished: '2024-03-01', nth: 1 });
    expect(groups[2].rows[0].book.title).toBe('Old Favourite');
  });
});
