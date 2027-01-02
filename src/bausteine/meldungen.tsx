import { useEffect, useState } from 'preact/hooks';

interface Meldung {
  nr: number;
  art: 'fehler' | 'info';
  text: string;
  aktion?: { name: string; ausfuehren: () => void };
  dauerMs?: number;
}

const INFO_DAUER_MS = 6000;
let meldung: Meldung | undefined;
let nr = 0;
let zeigen: (neu: Meldung | undefined) => void = () => undefined;

function setzen(neu: Meldung | undefined): void {
  meldung = neu;
  zeigen(neu);
}

export function melden(art: Meldung['art'], text: string, aktion?: Meldung['aktion'], dauerMs?: number): void {
  nr += 1;
  setzen({ nr, art, text, ...(aktion ? { aktion } : {}), ...(dauerMs === undefined ? {} : { dauerMs }) });
}

/** Nimmt einen Hinweis weg, dessen „Rückgängig“ nicht mehr passt. Fehler bleiben stehen. */
export function hinweisSchliessen(): void {
  if (meldung?.art === 'info') setzen(undefined);
}

/** Für jedes Schreiben in die Datenbank: Ein Fehler bleibt nie still. */
export async function speichern(vorgang: () => Promise<void>): Promise<boolean> {
  try {
    await vorgang();
    return true;
  } catch (fehler) {
    console.warn(fehler);
    melden('fehler', 'Das wurde nicht gespeichert. Versuch es noch mal.');
    return false;
  }
}

/** Fehler bleiben stehen, bis man sie schließt. Hinweise verschwinden von selbst. */
export function Meldungen() {
  const [aktuell, setAktuell] = useState(meldung);
  useEffect(() => {
    zeigen = setAktuell;
    setAktuell(meldung);
    return () => {
      zeigen = () => undefined;
    };
  }, []);
  useEffect(() => {
    if (aktuell?.art !== 'info') return undefined;
    const uhr = setTimeout(() => setzen(undefined), aktuell.dauerMs ?? INFO_DAUER_MS);
    return () => clearTimeout(uhr);
  }, [aktuell]);

  if (!aktuell) return null;
  const { art, text, aktion } = aktuell;
  return (
    <div class={`meldung ${art}`} role={art === 'fehler' ? 'alert' : 'status'}>
      <span>{text}</span>
      <button
        type="button"
        class="textknopf"
        onClick={() => {
          setzen(undefined);
          aktion?.ausfuehren();
        }}
      >
        {aktion?.name ?? 'OK'}
      </button>
    </div>
  );
}
