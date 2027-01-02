import { useState } from 'preact/hooks';
import { speichern } from '../bausteine/meldungen.tsx';
import { useDaten } from '../bausteine/nutze-daten.ts';
import { useHeute } from '../bausteine/nutze-heute.ts';
import { trainingStarten } from '../daten/ablauf.ts';
import { db } from '../daten/datenbank.ts';
import { jetztIso } from '../daten/zeit.ts';
import { letztesBeendete } from '../regeln/ablauf.ts';
import { tagKurz, wochentag, wochentagKurz } from '../regeln/datum.ts';
import type { Ziel } from '../regeln/typen.ts';
import { ErgometerKarte } from './ergometer-karte.tsx';
import { LaufendesTraining } from './laufendes-training.tsx';
import { Zusammenfassung } from './zusammenfassung.tsx';

const laden = async () => ({
  tage: await db.planTage.toArray(),
  uebungen: await db.uebungen.toArray(),
  trainings: await db.trainings.toArray(),
  baender: await db.baender.toArray(),
  app: await db.einstellungen.get('app'),
  ergometer: await db.ergometer.toArray(),
});
export type TrainingsDaten = Awaited<ReturnType<typeof laden>>;

const zielText = ({ saetze, lo, hi }: Ziel) => `${saetze} × ${lo === undefined || hi === undefined ? 'offen' : `${lo}–${hi}`}`;

function Plan({ daten, onAnsehen }: { daten: TrainingsDaten; onAnsehen: (id: string) => void }) {
  const letztes = letztesBeendete(daten.trainings);
  const heute = useHeute();
  const [eintragen, setEintragen] = useState(false);
  const tagNr = wochentag(heute);
  const namen = new Map(daten.uebungen.map((uebung) => [uebung.id, uebung]));
  const tage = [...daten.tage].sort((a, b) => Math.min(...a.wochentage) - Math.min(...b.wochentage));
  return (
    <>
      <header class="kopf">
        <h1>Training</h1>
      </header>
      {letztes && (
        <section class="karte zuletzt" aria-label="Zuletzt">
          <p>
            Zuletzt: {daten.tage.find(({ id }) => id === letztes.planTagId)?.name ?? 'Training'}
            <span class="leise"> · {tagKurz(letztes.datum)}</span>
          </p>
          <button type="button" class="textknopf" onClick={() => onAnsehen(letztes.id)}>Öffnen</button>
        </section>
      )}
      {tage.map(({ id, name, art, wochentage, uebungen }) => (art === 'ergometer' && eintragen ? (
        <ErgometerKarte key={`${id}-${heute}`} eintraege={daten.ergometer} heute={heute} />
      ) : (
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
          {art === 'ergometer' && (
            <button
              type="button" class={`knopf breit ${wochentage.includes(tagNr) ? '' : 'zweit'}`} aria-label={`${name} eintragen`}
              onClick={() => setEintragen(true)}
            >
              Eintragen
            </button>
          )}
        </section>
      )))}
    </>
  );
}

export function Training() {
  const daten = useDaten(laden);
  const heute = useHeute();
  const [angesehen, setAngesehen] = useState<{ id: string; frisch: boolean }>();
  const ansehen = (neu: typeof angesehen) => {
    setAngesehen(neu);
    window.scrollTo(0, 0);
  };
  if (!daten) return null;
  const laufend = daten.trainings.find(({ status }) => status === 'laufend');
  if (laufend) {
    return (
      <LaufendesTraining
        key={laufend.id} training={laufend} daten={daten}
        onBeendet={(id) => ansehen(id === undefined ? undefined : { id, frisch: true })}
      />
    );
  }
  const beendet = daten.trainings.find(({ id }) => id === angesehen?.id);
  if (beendet) {
    return <Zusammenfassung training={beendet} daten={daten} frisch={angesehen?.frisch ?? false} heute={heute} onSchliessen={() => ansehen(undefined)} />;
  }
  return <Plan daten={daten} onAnsehen={(id) => ansehen({ id, frisch: false })} />;
}
