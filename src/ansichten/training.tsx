import { useState } from 'preact/hooks';
import { speichern } from '../bausteine/meldungen.tsx';
import { useDaten } from '../bausteine/nutze-daten.ts';
import { useHeute } from '../bausteine/nutze-heute.ts';
import { trainingStarten } from '../daten/ablauf.ts';
import { db } from '../daten/datenbank.ts';
import { jetztIso } from '../daten/zeit.ts';
import { wochentag, wochentagKurz } from '../regeln/datum.ts';
import type { Ziel } from '../regeln/typen.ts';
import { LaufendesTraining } from './laufendes-training.tsx';
import { Zusammenfassung } from './zusammenfassung.tsx';

const laden = async () => ({
  tage: await db.planTage.toArray(),
  uebungen: await db.uebungen.toArray(),
  trainings: await db.trainings.toArray(),
  baender: await db.baender.toArray(),
  app: await db.einstellungen.get('app'),
});
export type TrainingsDaten = Awaited<ReturnType<typeof laden>>;

const zielText = ({ saetze, lo, hi }: Ziel) => `${saetze} × ${lo === undefined || hi === undefined ? 'offen' : `${lo}–${hi}`}`;

function Plan({ daten }: { daten: TrainingsDaten }) {
  const heute = useHeute();
  const tagNr = wochentag(heute);
  const namen = new Map(daten.uebungen.map((uebung) => [uebung.id, uebung]));
  const tage = [...daten.tage].sort((a, b) => Math.min(...a.wochentage) - Math.min(...b.wochentage));
  return (
    <>
      <header class="kopf">
        <h1>Training</h1>
      </header>
      {tage.map(({ id, name, art, wochentage, uebungen }) => (
        <section key={id} class={`karte ${wochentage.includes(tagNr) ? 'heute' : ''}`}>
          <div class="plankopf">
            <h2>{name}</h2>
            <span class="leise">{wochentage.map(wochentagKurz).join(', ')}{wochentage.includes(tagNr) && ' · heute'}</span>
          </div>
          {uebungen.length > 0 && (
            <ul class="zeilen">
              {uebungen.map(({ uebungId, ziel }) => (
                <li key={uebungId} class="planzeile">
                  <span>{namen.get(uebungId)?.name ?? uebungId}</span>
                  <span class="ziel">{zielText(ziel)}</span>
                  {namen.get(uebungId)?.tipp && <span class="leise tipp">{namen.get(uebungId)?.tipp}</span>}
                </li>
              ))}
            </ul>
          )}
          {art === 'kraft' && uebungen.length > 0 && (
            <button
              type="button" class={`knopf breit ${wochentage.includes(tagNr) ? '' : 'zweit'}`} aria-label={`${name} starten`}
              onClick={() => void speichern(() => trainingStarten(db, id, heute, jetztIso()))}
            >
              Starten
            </button>
          )}
        </section>
      ))}
    </>
  );
}

export function Training() {
  const daten = useDaten(laden);
  const [beendetId, setBeendetId] = useState<string>();
  if (!daten) return null;
  const laufend = daten.trainings.find(({ status }) => status === 'laufend');
  if (laufend) {
    return (
      <LaufendesTraining
        key={laufend.id} training={laufend} daten={daten}
        onBeendet={(id) => {
          setBeendetId(id);
          window.scrollTo(0, 0);
        }}
      />
    );
  }
  const beendet = daten.trainings.find(({ id }) => id === beendetId);
  if (beendet) return <Zusammenfassung training={beendet} daten={daten} onSchliessen={() => setBeendetId(undefined)} />;
  return <Plan daten={daten} />;
}
