// Turns the messy subject lists from Open Library ("Fiction, fantasy, general",
// "Greek mythology", "Witches"...) and Google Books ("Fiction / Romance / Contemporary")
// into a few genres from the app's GENRES list.
import { GENRES } from '../../data/models';
import { simplify } from '../../utils/text';

type Genre = (typeof GENRES)[number];

// Checked in order: the first rule that matches a subject wins, so specific rules come first
// (e.g. "science fiction" before "science", "historical fiction" before "history").
const RULES: [Genre, RegExp][] = [
  ['Graphic Novels & Comics', /\b(comic|comics|graphic novels?|manga)\b/],
  ['Young Adult', /\b(young adult|teen|teenagers?|juvenile fiction|ya)\b/],
  ["Children's", /\b(juvenile literature|children s|childrens|picture books?|board books?)\b/],
  ['Science Fiction', /\b(science fiction|sci fi|scifi|space opera|dystopia[ns]?|cyberpunk|time travel|extraterrestrial)\b/],
  ['Fantasy', /\b(fantasy|fantastic fiction|magic|dragons|wizards|witches|fairy tales|mythology|elves)\b/],
  ['Horror', /\b(horror|ghost stories|vampires|zombies|haunted)\b/],
  ['True Crime', /\btrue crime\b/],
  ['Mystery & Thriller', /\b(mystery|mysteries|detective|thrillers?|suspense|crime fiction|espionage|spy stories)\b/],
  ['Romance', /\b(romance|romances|love stories|romantic)\b/],
  ['Historical Fiction', /\b(historical fiction|fiction historical|historical novels?)\b/],
  ['Poetry', /\b(poetry|poems|verse)\b/],
  ['Biography & Memoir', /\b(biography|biographies|autobiography|memoirs?|personal narratives?)\b/],
  ['Classics', /\b(classics?|classic literature)\b/],
  ['Self-Help', /\b(self help|self improvement|personal growth|motivational|success|happiness|mindfulness)\b/],
  ['Business & Money', /\b(business|economics|management|finance|investing|leadership|entrepreneurship)\b/],
  ['Cooking', /\b(cooking|cookery|cookbooks?|recipes|baking)\b/],
  ['Travel', /\b(travel|voyages and travels|guidebooks?)\b/],
  ['Art & Design', /\b(art|arts|design|photography|architecture|painting)\b/],
  ['Humor', /\b(humor|humour|humorous|wit and humor)\b/],
  ['Philosophy & Religion', /\b(philosophy|religion|spirituality|christianity|buddhism|theology|ethics)\b/],
  ['Science & Nature', /\b(science|nature|biology|physics|chemistry|astronomy|ecology|evolution|mathematics|psychology|medicine)\b/],
  ['History', /\b(history|historical)\b/],
];

const FICTION = /\b(fiction|novels?|literary)\b/;
const NON_FICTION = /\b(nonfiction|non fiction)\b/;

/** Up to `max` genres, most mentioned first. Returns [] if nothing matches. */
export function genresFromSubjects(subjects: string[] | undefined, max = 2): string[] {
  const counts = new Map<Genre, number>();
  let fiction = 0;
  let nonFiction = 0;
  for (const raw of subjects ?? []) {
    // Google uses "Fiction / Fantasy / Epic": look at each part.
    for (const part of raw.split(/\s*\/\s*/)) {
      const s = simplify(part);
      if (!s) continue;
      if (NON_FICTION.test(s)) nonFiction++;
      else if (FICTION.test(s)) fiction++;
      const rule = RULES.find(([, re]) => re.test(s));
      if (rule) counts.set(rule[0], (counts.get(rule[0]) ?? 0) + 1);
    }
  }
  // A novel about history is historical fiction, not a history book.
  if (fiction > nonFiction && counts.has('History')) {
    counts.set('Historical Fiction', (counts.get('Historical Fiction') ?? 0) + counts.get('History')!);
    counts.delete('History');
  }
  const found = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || GENRES.indexOf(a[0]) - GENRES.indexOf(b[0]))
    .map(([g]) => g as string)
    .slice(0, max);
  // Plain "Fiction" with nothing more specific.
  if (!found.length && fiction > 0 && fiction >= nonFiction) return ['Literary Fiction'];
  return found;
}
