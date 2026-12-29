import { speichern } from '../bausteine/meldungen.tsx';
import { trainingFortsetzen } from '../daten/ablauf.ts';
import { db } from '../daten/datenbank.ts';
import { fortschritt, saetzeText, vergleich } from '../regeln/ablauf.ts';
import type { Training } from '../regeln/typen.ts';
import { verlaufFuer } from '../regeln/verlauf.ts';
import type { TrainingsDaten } from './training.tsx';

export function Zusammenfassung({ training, daten, onSchliessen }: { training: Training; daten: TrainingsDaten; onSchliessen: () => void }) {
  const { gemacht, gesamt } = fortschritt(training);
  const davor = daten.trainings.filter(({ id, datum, beginn }) =>
    id !== training.id && (datum < training.datum || (datum === training.datum && beginn < training.beginn)));
  return (
    <>
      <header class="kopf">
        <div>
          <h1>Geschafft</h1>
          <p class="leise">{daten.tage.find(({ id }) => id === training.planTagId)?.name} · {gemacht} von {gesamt} Sätzen</p>
        </div>
      </header>
      <section class="karte" aria-label="Zusammenfassung">
        <ul class="zeilen">
          {training.uebungen.map(({ uebungId, saetze }) => (
            <li key={uebungId} class="planzeile">
              <span>{daten.uebungen.find(({ id }) => id === uebungId)?.name}</span>
              <span class="ziel">{saetze.length === 0 ? '–' : vergleich(saetze, verlaufFuer(davor, uebungId).at(-1)?.saetze)}</span>
              <span class="leise tipp">{saetze.length === 0 ? 'nicht gemacht' : saetzeText(saetze, daten.baender)}</span>
            </li>
          ))}
        </ul>
      </section>
      <a class="knopf breit" href="#/heute" onClick={onSchliessen}>Zu Heute</a>
      <button type="button" class="knopf zweit breit" onClick={() => void speichern(() => trainingFortsetzen(db, training.id)).then((ok) => ok && onSchliessen())}>
        Doch weitermachen
      </button>
    </>
  );
}
