import { useState } from 'preact/hooks';
import { melden, speichern } from '../bausteine/meldungen.tsx';
import { useDaten } from '../bausteine/nutze-daten.ts';
import { Unterseite } from '../bausteine/unterseite.tsx';
import { bandAendern, bandAnlegen, bandVerschieben } from '../daten/bestand.ts';
import { db } from '../daten/datenbank.ts';
import type { Band } from '../regeln/typen.ts';

const alleBaender = () => db.baender.toArray();

function namensProblem(name: string, andere: Band[]): string | undefined {
  if (name === '') return 'Bitte einen Namen eingeben.';
  const gleich = andere.some((band) => band.name.toLocaleLowerCase('de') === name.toLocaleLowerCase('de'));
  return gleich ? `„${name}“ gibt es schon.` : undefined;
}

function BandZeile({ band, platz, anzahl, andere }: { band: Band; platz: number; anzahl: number; andere: Band[] }) {
  const [entwurf, setEntwurf] = useState<string>();
  const umbenennen = async () => {
    if (entwurf === undefined) return;
    const name = entwurf.trim();
    const problem = namensProblem(name, andere);
    if (problem) melden('fehler', `${problem} Der alte Name bleibt.`);
    else if (name !== band.name) await speichern(() => bandAendern(db, band.id, { name }));
    setEntwurf(undefined);
  };
  const archivieren = async () => {
    if (await speichern(() => bandAendern(db, band.id, { archiviert: true }))) {
      melden('info', `„${band.name}“ ist archiviert.`, {
        name: 'Rückgängig',
        ausfuehren: () => void speichern(() => bandAendern(db, band.id, { archiviert: false })),
      });
    }
  };
  return (
    <li class="band">
      <input
        type="text"
        aria-label={`Name von Band ${band.name}`}
        value={entwurf ?? band.name}
        onInput={(e) => setEntwurf(e.currentTarget.value)}
        onBlur={() => void umbenennen()}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
      />
      <div class="band-knoepfe">
        <button type="button" class="rund" aria-label={`${band.name} dünner einordnen`} disabled={platz === 0} onClick={() => void speichern(() => bandVerschieben(db, band.id, -1))}>
          ↑
        </button>
        <button type="button" class="rund" aria-label={`${band.name} stärker einordnen`} disabled={platz === anzahl - 1} onClick={() => void speichern(() => bandVerschieben(db, band.id, 1))}>
          ↓
        </button>
        <button type="button" class="textknopf" aria-label={`${band.name} archivieren`} onClick={() => void archivieren()}>
          Archivieren
        </button>
      </div>
    </li>
  );
}

export function Baender() {
  const alle = useDaten(alleBaender);
  const [neu, setNeu] = useState('');
  if (!alle) return <Unterseite titel="Bänder">{null}</Unterseite>;

  const sortiert = [...alle].sort((a, b) => a.staerke - b.staerke);
  const aktive = sortiert.filter(({ archiviert }) => !archiviert);
  const archivierte = sortiert.filter(({ archiviert }) => archiviert);
  const anlegen = async (ereignis: Event) => {
    ereignis.preventDefault();
    const name = neu.trim();
    const problem = namensProblem(name, alle);
    if (problem) melden('fehler', problem);
    else if (await speichern(() => bandAnlegen(db, name))) setNeu('');
  };

  return (
    <Unterseite titel="Bänder">
      <section class="karte">
        <p class="leise">Oben steht das dünnste, unten das stärkste Band.</p>
        {aktive.length === 0 ? (
          <p class="leer">Noch kein Band angelegt.</p>
        ) : (
          <ol class="zeilen" aria-label="Bänder von dünn nach stark">
            {aktive.map((band, platz) => (
              <BandZeile key={band.id} band={band} platz={platz} anzahl={aktive.length} andere={alle.filter(({ id }) => id !== band.id)} />
            ))}
          </ol>
        )}
        <form class="neu" onSubmit={(ereignis) => void anlegen(ereignis)}>
          <label for="neues-band">Neues Band</label>
          <div class="eingabe">
            <input id="neues-band" type="text" autocomplete="off" value={neu} onInput={(e) => setNeu(e.currentTarget.value)} />
            <button type="submit" class="knopf zweit">
              Hinzufügen
            </button>
          </div>
        </form>
      </section>
      {archivierte.length > 0 && (
        <section class="karte">
          <h2>Archiviert</h2>
          <p class="leise">Diese Bänder werden nicht mehr vorgeschlagen. Alte Trainings behalten den Namen.</p>
          <ul class="zeilen">
            {archivierte.map((band) => (
              <li key={band.id} class="scheibe">
                <span>{band.name}</span>
                <button type="button" class="textknopf" aria-label={`${band.name} wieder benutzen`} onClick={() => void speichern(() => bandAendern(db, band.id, { archiviert: false }))}>
                  Wieder benutzen
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </Unterseite>
  );
}
