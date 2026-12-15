// The "Read" tab (#/read): every book I've finished, with covers, grouped by year.
// The drop-down shows all years or just one (kept in the address, e.g. #/read?year=2025).
import { useBooks } from '../../data/hooks';
import { href, navigate } from '../../app/router';
import { Cover } from '../../components/Cover';
import { EmptyState } from '../../components/EmptyState';
import { StarsSmall } from '../../components/Stars';
import { formatDate } from '../../utils/dates';
import { joinAuthors } from '../../utils/text';
import { readHistory, type ReadRow, type YearGroup } from './readHistory';
import './read.css';

const NO_DATE = 'none';
const keyOf = (g: YearGroup) => (g.year === null ? NO_DATE : String(g.year));
const nameOf = (g: YearGroup) => (g.year === null ? 'No date' : String(g.year));
const count = (n: number) => `${n} book${n === 1 ? '' : 's'}`;

function Row({ row }: { row: ReadRow }) {
  const b = row.book;
  return (
    <li>
      <a className="book-row read-row" href={href('/book/' + b.id)}>
        <Cover book={b} />
        <div className="book-row-body">
          <div className="book-row-title">{b.title}</div>
          <div className="book-row-sub">{joinAuthors(b.authors)}</div>
          <div className="row-wrap" style={{ marginTop: 4 }}>
            <StarsSmall value={b.rating} />
            {b.list === 'readLog' && <span className="badge">{b.format === 'Ebook' || b.format === 'Audiobook' ? b.format : 'Borrowed'}</span>}
            {row.nth > 1 && <span className="badge badge-accent">Re-read</span>}
          </div>
          {row.finished && <div className="book-row-sub read-date">Finished {formatDate(row.finished)}</div>}
        </div>
      </a>
    </li>
  );
}

export function ReadScreen({ year = 'all' }: { year?: string }) {
  const books = useBooks();
  if (!books) return <div className="page" />;

  const groups = readHistory(books);
  const shown = year === 'all' ? groups : groups.filter((g) => keyOf(g) === year);
  const total = groups.reduce((s, g) => s + g.rows.length, 0);

  return (
    <div className="page">
      <header className="page-header">
        <h1>Books I've Read</h1>
        {groups.length > 0 && (
          <select
            className="select"
            style={{ width: 'auto' }}
            aria-label="Year"
            value={shown.length ? year : 'all'}
            onChange={(e) => navigate(e.target.value === 'all' ? '/read' : `/read?year=${e.target.value}`, { replace: true })}
          >
            <option value="all">All years ({total})</option>
            {groups.map((g) => (
              <option key={keyOf(g)} value={keyOf(g)}>
                {nameOf(g)} ({g.rows.length})
              </option>
            ))}
          </select>
        )}
      </header>

      {groups.length === 0 ? (
        <EmptyState
          title="No finished books yet"
          message="When you mark a book as Read (or log an ebook or audiobook from Stats), it shows up here with its cover."
        />
      ) : (
        (shown.length ? shown : groups).map((g) => (
          <section key={keyOf(g)} className="read-year" aria-labelledby={`year-${keyOf(g)}`}>
            <h2 id={`year-${keyOf(g)}`} className="read-year-title">
              <span>{nameOf(g)}</span>
              <span className="read-year-count">
                {count(g.rows.length)}
                {g.pages > 0 && ` · ${g.pages.toLocaleString()} pages`}
              </span>
            </h2>
            <ul className="book-list">
              {g.rows.map((r) => (
                <Row key={r.book.id + (r.finished ?? '')} row={r} />
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}
