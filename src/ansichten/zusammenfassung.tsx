import { hinweisSchliessen, melden, speichern } from '../bausteine/meldungen.tsx';
import { trainingFortsetzen } from '../daten/ablauf.ts';
import { db } from '../daten/datenbank.ts';
import { trainingLoeschen, trainingZurueckholen } from '../daten/tagebuch.ts';
import { fortschritt, kannWeitermachen, saetzeText, vergleich } from '../regeln/ablauf.ts';
import { tagAusgeschrieben, type Tag } from '../regeln/datum.ts';
import type { Training } from '../regeln/typen.ts';
import { verlaufFuer } from '../regeln/verlauf.ts';
import { zielRir } from '../regeln/progression.ts';
import type { TrainingsDaten } from './training.tsx';
import { GespeicherterSatz } from './uebungskarte.tsx';

const LOESCHEN_RUECKGAENGIG_MS = 15_000;

interface Props {
  training: Training;
  daten: TrainingsDaten;
  /** Gerade beendet, sonst später wieder angesehen */
  frisch: boolean;
  heute: Tag;
  onSchliessen: () => void;
}

export function Zusammenfassung({ training, daten, frisch, heute, onSchliessen }: Props) {
  const einheit = daten.tage.find(({ id }) => id === training.planTagId)?.name ?? 'Training';
  const oeffnen = async () => {
    if (!(await speichern(() => trainingFortsetzen(db, training.id, heute)))) return;
    hinweisSchliessen();
    onSchliessen();
  };
  const loeschen = async () => {
    let weg: Training | undefined;
    if (!(await speichern(async () => { weg = await trainingLoeschen(db, training.id); }))) return;
    const alt = weg;
    onSchliessen();
    if (alt) {
      melden('info', 'Training gelöscht.', {
        name: 'Rückgängig', ausfuehren: () => void speichern(() => trainingZurueckholen(db, alt)),
      }, LOESCHEN_RUECKGAENGIG_MS);
    }
  };
  const { gemacht, gesamt } = fortschritt(training);
  const davor = daten.trainings.filter(({ id, datum, beginn }) =>
    id !== training.id && (datum < training.datum || (datum === training.datum && beginn < training.beginn)));
  const erstes = daten.trainings.filter(({ status }) => status === 'fertig').map(({ datum }) => datum).sort()[0];
  const zumSatz = { training, baender: daten.baender, bestand: daten.app ?? { scheiben: [] }, zielRir: zielRir(erstes, training.datum) };
  return (
    <>
      <header class="kopf">
        <div>
          <h1>{frisch ? 'Geschafft' : einheit}</h1>
          <p class="leise">{frisch ? einheit : tagAusgeschrieben(training.datum)} · {gemacht} von {gesamt} Sätzen</p>
        </div>
      </header>
      <section class="karte" aria-label="Zusammenfassung">
        <ul class="zeilen">
          {training.uebungen.map(({ uebungId, saetze }) => {
            const uebung = daten.uebungen.find(({ id }) => id === uebungId);
            return (
              <li key={uebungId} class="korrektur">
                <div class="planzeile">
                  <span>{uebung?.name}</span>
                  <span class="ziel">{saetze.length === 0 ? '–' : vergleich(saetze, verlaufFuer(davor, uebungId).at(-1)?.saetze)}</span>
                  {(frisch || saetze.length === 0) && (
                    <span class="leise tipp">{saetze.length === 0 ? 'nicht gemacht' : saetzeText(saetze, daten.baender)}</span>
                  )}
                </div>
                {!frisch && uebung && saetze.length > 0 && (
                  <ul class="satzliste" aria-label={`Sätze ${uebung.name}`}>
                    {saetze.map((satz) => <li key={satz.zeit}><GespeicherterSatz {...zumSatz} uebung={uebung} satz={satz} /></li>)}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </section>
      {frisch
        ? <a class="knopf breit" href="#/heute" onClick={onSchliessen}>Zu Heute</a>
        : <button type="button" class="knopf breit" onClick={onSchliessen}>Zurück</button>}
      {kannWeitermachen(training, heute) && (
        <button type="button" class="knopf zweit breit" onClick={() => void oeffnen()}>
          {frisch ? 'Doch weitermachen' : 'Weitermachen'}
        </button>
      )}
      <button type="button" class="textknopf loeschen" onClick={() => void loeschen()}>Training löschen</button>
    </>
  );
}
