// A short ranked list with a bar for each row, e.g. favourite authors or shelves.
// One color only (the accent); the numbers are always written out too.
import type { RankRow } from './insights';

export function RankList({ rows, linkOf }: { rows: RankRow[]; linkOf?: (row: RankRow) => string | undefined }) {
  const max = Math.max(1, ...rows.map((r) => r.books));
  return (
    <ol className="rank-list">
      {rows.map((r) => {
        const link = linkOf?.(r);
        const name = link ? <a href={link}>{r.name}</a> : r.name;
        return (
          <li key={r.name} className="rank-row">
            <div className="rank-top">
              <span className="rank-name">{name}</span>
              <span className="rank-value">
                {r.books} book{r.books === 1 ? '' : 's'}
                {r.avgRating !== undefined && <span className="muted"> · {r.avgRating}★</span>}
              </span>
            </div>
            <div className="rank-track" aria-hidden="true">
              <div className="rank-fill" style={{ width: `${(r.books / max) * 100}%` }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}
