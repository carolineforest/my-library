// "Taste & Habits" (#/stats/insights): what my reading says about me. Favourite genres, authors
// and shelves, how I rate, book length and era, how fast I read, streaks and my unread pile.
// Uses every book I've read (My Library + Reading Log). The math is in insights.ts.
import { useState, type ReactNode } from 'react';
import { useBooks } from '../../data/hooks';
import { goBack, href } from '../../app/router';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { formatDate } from '../../utils/dates';
import { BarChart } from './BarChart';
import { RankList } from './RankList';
import { FindGenres } from './FindGenres';
import { perYear } from './computeStats';
import { computeInsights, insightSentences, type Bucket } from './insights';
import './stats.css';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** Turns **bold** markers from insightSentences into <strong>. */
function withBold(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith('**') ? <strong key={i}>{part.slice(2, -2)}</strong> : part));
}

function bucketBars(buckets: Bucket[], suffix = '') {
  return buckets.map((b) => ({
    label: b.label,
    fullLabel: b.label + suffix,
    value: b.books,
    detail: b.avgRating !== undefined ? `you rate them ${b.avgRating}★ on average` : undefined,
  }));
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

const bookLink = (b: { id: string; title: string }) => <a href={href('/book/' + b.id)}>{b.title}</a>;
const days = (n: number) => `${Math.round(n)} day${Math.round(n) === 1 ? '' : 's'}`;

function waitText(d: number): string {
  if (d < 45) return days(d);
  if (d < 365 * 1.5) return `about ${Math.round(d / 30)} months`;
  return `about ${Math.round(d / 365)} years`;
}

export function InsightsScreen() {
  const books = useBooks();
  const [scope, setScope] = useState<'all' | number>('all');
  if (!books) return <div className="page" />;

  const year = scope === 'all' ? undefined : scope;
  const ins = computeInsights(books, year);
  const sentences = insightSentences(ins);
  const years = perYear(books).map((y) => y.year).reverse();
  const scopeName = year ? `in ${year}` : 'so far';
  const measuredLengths = ins.lengths.some((l) => l.books > 0);

  return (
    <div className="page stack-lg">
      <header className="page-header" style={{ marginBottom: 0 }}>
        <button type="button" className="icon-btn" onClick={() => goBack('/stats')} aria-label="Back">
          <Icon name="back" />
        </button>
        <h1>Taste &amp; Habits</h1>
        {years.length > 0 && (
          <select
            className="select"
            style={{ width: 'auto' }}
            aria-label="Time period"
            value={scope}
            onChange={(e) => setScope(e.target.value === 'all' ? 'all' : Number(e.target.value))}
          >
            <option value="all">All time</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        )}
      </header>

      {ins.booksRead === 0 ? (
        <EmptyState
          art="chart"
          title={year ? `No books finished in ${year}` : 'Nothing to analyze yet'}
          message="Mark books as Read (with a star rating and shelves if you like) and this page will describe your reading taste and habits."
        />
      ) : (
        <>
          {sentences.length > 0 && (
            <section className="card insight-card" aria-labelledby="insights-title">
              <h2 id="insights-title" className="section-title">
                What your reading says
              </h2>
              <ul className="insight-list">
                {sentences.map((s) => (
                  <li key={s}>{withBold(s)}</li>
                ))}
              </ul>
            </section>
          )}

          <section className="tiles" aria-label="Summary">
            <div className="tile">
              <div className="tile-value">{ins.booksRead}</div>
              <div className="tile-label">Books read {scopeName}</div>
            </div>
            <div className="tile">
              <div className="tile-value">{ins.avgRating !== undefined ? `${ins.avgRating}★` : '–'}</div>
              <div className="tile-label">Average rating</div>
            </div>
            <div className="tile">
              <div className="tile-value">{ins.avgPages ?? '–'}</div>
              <div className="tile-label">Average pages</div>
            </div>
            <div className="tile">
              <div className="tile-value">{ins.typicalDays !== undefined ? days(ins.typicalDays) : '–'}</div>
              <div className="tile-label">Usual time to finish</div>
            </div>
          </section>

          <h2 className="group-title">Your taste</h2>

          <section className="card stack">
            <h3 className="section-title">Favorite genres</h3>
            {ins.genres.length > 0 ? (
              <>
                <RankList rows={ins.genres} />
                {ins.favoriteGenres.length > 0 && (
                  <p className="small muted">
                    Highest rated (2+ rated books): {ins.favoriteGenres.map((g) => `${g.name} ${g.avgRating}★`).join(' · ')}
                  </p>
                )}
              </>
            ) : (
              <p className="small muted">No genres yet.</p>
            )}
            <FindGenres books={books} />
          </section>

          {ins.topAuthors.length > 0 && (
            <section className="card">
              <h3 className="section-title">Most-read authors</h3>
              <RankList rows={ins.topAuthors} />
              {ins.favoriteAuthors.length > 0 && (
                <p className="small muted" style={{ marginTop: 10 }}>
                  Highest rated (2+ rated books):{' '}
                  {ins.favoriteAuthors.map((a) => `${a.name} ${a.avgRating}★`).join(' · ')}
                </p>
              )}
            </section>
          )}

          <section className="card">
            <h3 className="section-title">Favorite shelves</h3>
            {ins.shelves.length > 0 ? (
              <RankList rows={ins.shelves} linkOf={(r) => href('/library?tag=' + encodeURIComponent(r.name))} />
            ) : (
              <p className="small muted">Put books on shelves (like Fantasy or Romance) to see which kinds you read and love most.</p>
            )}
          </section>

          <section className="card">
            <h3 className="section-title">How you rate</h3>
            {ins.rated > 0 ? (
              <BarChart
                title="Books per star rating"
                unit="book"
                bars={ins.ratingCounts.map((n, i) => ({ label: `${i + 1}★`, fullLabel: `${i + 1} star${i ? 's' : ''}`, value: n }))}
              />
            ) : (
              <p className="small muted">Give books a star rating to see how you rate.</p>
            )}
          </section>

          {measuredLengths && (
            <section className="card">
              <h3 className="section-title">Book length</h3>
              <BarChart title="Books by number of pages" unit="book" bars={bucketBars(ins.lengths, ' pages')} />
              {ins.shortest && ins.longest && ins.shortest !== ins.longest && (
                <p className="small muted">
                  Shortest: {bookLink(ins.shortest)} ({ins.shortest.pageCount} pages). Longest: {bookLink(ins.longest)} (
                  {ins.longest.pageCount} pages).
                </p>
              )}
            </section>
          )}

          {ins.decades.length > 0 && (
            <section className="card">
              <h3 className="section-title">When your books were published</h3>
              <BarChart title="Books by publication decade" unit="book" bars={bucketBars(ins.decades)} />
              <p className="small muted">Uses the year saved on each book (sometimes the edition's year).</p>
            </section>
          )}

          <section className="card">
            <h3 className="section-title">How you read</h3>
            <RankList rows={ins.formats} />
          </section>

          <h2 className="group-title">Your habits</h2>

          <section className="card">
            <h3 className="section-title">When you finish books</h3>
            <BarChart
              title={`Books finished per month ${year ? `in ${year}` : '(all years together)'}`}
              unit="book"
              bars={ins.months.map((n, i) => ({ label: MONTHS[i].slice(0, 1), fullLabel: MONTH_NAMES[i], value: n }))}
            />
          </section>

          <section className="card">
            <h3 className="section-title">Pace & streaks</h3>
            <dl className="facts">
              {ins.typicalDays !== undefined && <Fact label="Usual time to finish a book">{days(ins.typicalDays)}</Fact>}
              {ins.fastest && (
                <Fact label="Fastest read">
                  {bookLink(ins.fastest.book)} in {days(ins.fastest.days)}
                </Fact>
              )}
              {ins.slowest && (
                <Fact label="Longest read">
                  {bookLink(ins.slowest.book)} over {days(ins.slowest.days)}
                </Fact>
              )}
              {ins.pagesPerDay !== undefined && <Fact label="Reading speed">about {ins.pagesPerDay} pages a day</Fact>}
              <Fact label="Re-reads">
                {ins.rereads === 0 ? 'None' : ins.rereads}
                {ins.mostReread && (
                  <>
                    {' '}
                    · most re-read: {bookLink(ins.mostReread.book)} ({ins.mostReread.times} times)
                  </>
                )}
              </Fact>
              <Fact label="Monthly streak (all time)">
                {ins.streak.current
                  ? `${ins.streak.current} month${ins.streak.current === 1 ? '' : 's'} in a row`
                  : 'No book finished last month or this month yet'}
                {ins.streak.longest > ins.streak.current ? ` · best: ${ins.streak.longest}` : ''}
              </Fact>
              {ins.readingNow > 0 && <Fact label="Reading right now">{ins.readingNow} book{ins.readingNow === 1 ? '' : 's'}</Fact>}
            </dl>
            {ins.typicalDays === undefined && (
              <p className="small muted">Tip: when you mark a book as Reading and later as Read, the app saves both dates, so it can show your pace.</p>
            )}
          </section>

          <section className="card">
            <h3 className="section-title">Your unread pile</h3>
            <dl className="facts">
              <Fact label="Owned, not read yet">
                <a href={href('/library?status=unread')}>{ins.unread.count} books</a>
              </Fact>
              {ins.unread.oldest && (
                <Fact label="Waiting the longest">
                  {bookLink(ins.unread.oldest)} (added {formatDate(ins.unread.oldest.dateAdded.slice(0, 10))})
                </Fact>
              )}
              {ins.shelfWaitDays !== undefined && (
                <Fact label="Books usually wait on your shelf">{waitText(ins.shelfWaitDays)} before you start them</Fact>
              )}
              {ins.unread.monthsToClear !== undefined && (
                <Fact label="At your pace of the last 12 months">
                  you'd finish the pile in {ins.unread.monthsToClear < 24 ? `about ${ins.unread.monthsToClear} months` : `about ${Math.round(ins.unread.monthsToClear / 12)} years`}
                </Fact>
              )}
            </dl>
          </section>
        </>
      )}
    </div>
  );
}
