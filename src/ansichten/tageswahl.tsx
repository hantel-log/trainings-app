import { useState } from 'preact/hooks';
import type { Tag } from '../regeln/datum.ts';

const GEZEIGT = 10;

interface Props {
  heute: Tag;
  datum: Tag;
  eintraege: { schluessel: string; datum: Tag; text: string }[];
  onWahl: (datum: Tag, schluessel?: string) => void;
}

/** Für vergangene Tage nachtragen und frühere Einträge ändern. */
export function Tageswahl({ heute, datum, eintraege, onWahl }: Props) {
  const [falsch, setFalsch] = useState(false);
  return (
    <details class="mehr">
      <summary>Nachtragen und frühere Einträge</summary>
      <label class="datumsfeld">
        Tag
        <input
          type="date" max={heute} value={datum}
          onInput={(ereignis) => {
            const neu = ereignis.currentTarget.value;
            const gueltig = /^\d{4}-\d{2}-\d{2}$/.test(neu) && neu <= heute;
            setFalsch(!gueltig);
            if (gueltig) onWahl(neu);
          }}
        />
      </label>
      {falsch && <p class="fehlertext" role="alert">Bitte einen Tag bis heute wählen.</p>}
      <ul class="zeilen">
        {eintraege.slice(0, GEZEIGT).map((eintrag) => (
          <li key={eintrag.schluessel}>
            <button type="button" class="tauschziel" onClick={() => onWahl(eintrag.datum, eintrag.schluessel)}>
              <span>{eintrag.text}</span>
              <span class="textknopf">Ändern</span>
            </button>
          </li>
        ))}
      </ul>
    </details>
  );
}
