import { useId, useRef, useState } from 'preact/hooks';
import { zahlLesen } from '../regeln/eingabe.ts';
import { zahl } from '../regeln/text.ts';

interface Eigenschaften {
  name: string;
  wert: number | undefined;
  max: number;
  /** Nur ganze Zahlen */
  ganz?: boolean;
  leerErlaubt?: boolean;
  einheit?: string;
  nameVerstecken?: boolean;
  onWert: (wert: number | undefined) => void;
}

/** Nimmt Komma und Punkt an und speichert jede gültige Eingabe sofort. */
export function Zahlenfeld({ name, wert, max, ganz = false, leerErlaubt = false, einheit, nameVerstecken = false, onWert }: Eigenschaften) {
  const id = useId();
  const [entwurf, setEntwurf] = useState<string>();
  const vorherRef = useRef(wert);
  const text = entwurf ?? (wert === undefined ? '' : zahl(wert));

  const lesen = (eingabe: string): { gueltig: boolean; wert?: number } => {
    if (eingabe.trim() === '') return { gueltig: leerErlaubt };
    const gelesen = zahlLesen(eingabe);
    const gueltig = gelesen !== undefined && gelesen <= max && (!ganz || Number.isInteger(gelesen));
    return gueltig ? { gueltig, wert: gelesen } : { gueltig };
  };
  const { gueltig } = entwurf === undefined ? { gueltig: true } : lesen(entwurf);

  return (
    <div class="feld">
      <label for={id} class={nameVerstecken ? 'nur-vorlesen' : undefined}>
        {name}
      </label>
      <div class="eingabe">
        <input
          id={id}
          type="text"
          inputMode={ganz ? 'numeric' : 'decimal'}
          autocomplete="off"
          value={text}
          aria-invalid={!gueltig}
          aria-describedby={gueltig ? undefined : `${id}-fehler`}
          onFocus={(ereignis) => {
            if (entwurf === undefined) vorherRef.current = wert;
            ereignis.currentTarget.select();
          }}
          onInput={(ereignis) => {
            const eingabe = ereignis.currentTarget.value;
            setEntwurf(eingabe);
            const gelesen = lesen(eingabe);
            // Bei „100“ ist „10“ schon gespeichert. Ist das Ganze ungültig, gilt wieder der alte Wert.
            onWert(gelesen.gueltig ? gelesen.wert : vorherRef.current);
          }}
          onBlur={() => gueltig && setEntwurf(undefined)}
        />
        {einheit && <span class="leise">{einheit}</span>}
      </div>
      {!gueltig && (
        <p id={`${id}-fehler`} class="fehlertext" role="alert">
          {ganz ? `Bitte eine ganze Zahl von 0 bis ${max}. Nicht gespeichert.` : `Bitte eine Zahl von 0 bis ${max}, z. B. 2,5. Nicht gespeichert.`}
        </p>
      )}
    </div>
  );
}
