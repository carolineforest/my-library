// Book cards the assistant suggests. Each shows whether I already have it,
// or offers "Add to To Buy" (opens the usual search, already filled in).
import { useBooks } from '../../data/hooks';
import { LIST_LABELS, type Book } from '../../data/models';
import { navigate } from '../../app/router';
import { Icon } from '../../components/Icon';
import { authorKey, titleKey } from '../../utils/text';

export interface SuggestedBook {
  title: string;
  author: string;
  reason: string;
}

function findMine(books: Book[], s: SuggestedBook): Book | undefined {
  const t = titleKey(s.title);
  const a = authorKey([s.author]);
  return books.find((b) => titleKey(b.title) === t && (!a || !b.authors.length || authorKey(b.authors) === a));
}

export function BookCards({ books }: { books: SuggestedBook[] }) {
  const mine = useBooks() ?? [];
  return (
    <ul className="assistant-cards">
      {books.map((s, i) => {
        const have = findMine(mine, s);
        return (
          <li key={i} className="assistant-card">
            <div className="book-row-title">{s.title}</div>
            {s.author && <div className="book-row-sub">{s.author}</div>}
            {s.reason && <p className="small">{s.reason}</p>}
            {have ? (
              <a className="badge badge-accent" href={'#/book/' + have.id}>
                <Icon name="check" /> In {LIST_LABELS[have.list]}
              </a>
            ) : (
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => navigate(`/add?list=toBuy&mode=search&q=${encodeURIComponent(`${s.title} ${s.author}`.trim())}`)}
              >
                <Icon name="plus" /> Add to To Buy
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
