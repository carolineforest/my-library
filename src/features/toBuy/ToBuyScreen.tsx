// The "Wish List": books I want to buy (stored as list 'toBuy'). Opened from the button on My Library.
import { useBooks } from '../../data/hooks';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { goBack, href } from '../../app/router';
import { BookGrid } from '../library/BookGrid';
import { useViewMode } from '../library/useViewMode';
import { ViewToggle } from '../library/ViewToggle';

export function ToBuyScreen() {
  const books = useBooks('toBuy');
  const [view, setView] = useViewMode('tobuy');
  const sorted = [...(books ?? [])].sort((a, b) => b.dateAdded.localeCompare(a.dateAdded));

  return (
    <div className="page">
      <header className="page-header">
        <button type="button" className="icon-btn" onClick={() => goBack('/library')} aria-label="Back to My Library">
          <Icon name="back" />
        </button>
        <h1>Wish List</h1>
        {sorted.length > 0 && <ViewToggle view={view} onChange={setView} />}
        <a className="add-btn" href={href('/add?list=toBuy&mode=search')} aria-label="Add a book to my Wish List">
          <Icon name="plus" />
        </a>
      </header>
      {books && books.length === 0 && (
        <EmptyState
          art="bag"
          title="Your Wish List is empty"
          message="Spotted a book you want? Scan it in the shop or search for it, and compare prices later."
          action={
            <a className="btn btn-primary" href={href('/add?list=toBuy&mode=search')}>
              <Icon name="plus" /> Add a book I want
            </a>
          }
        />
      )}
      {sorted.length > 0 && <BookGrid books={sorted} view={view} />}
    </div>
  );
}
