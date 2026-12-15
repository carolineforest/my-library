// Pick a book's genres from the app's list. Shows the chosen ones; "Change" opens the full list.
import { useState } from 'react';
import { GENRES } from '../data/models';
import { Icon } from './Icon';

export function GenrePicker({ value, onChange }: { value: string[]; onChange: (genres: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const toggle = (g: string) => onChange(value.includes(g) ? value.filter((x) => x !== g) : [...value, g]);
  const shown = open ? [...GENRES] : value;

  return (
    <div className="field">
      <span className="field-label">Genre</span>
      <div className="row-wrap">
        {shown.map((g) => (
          <button key={g} type="button" className="chip" aria-pressed={value.includes(g)} onClick={() => toggle(g)}>
            {value.includes(g) && <Icon name="check" />}
            {g}
          </button>
        ))}
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? 'Done' : value.length ? 'Change' : 'Choose a genre'}
        </button>
      </div>
    </div>
  );
}
