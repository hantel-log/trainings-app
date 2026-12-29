import { useEffect, useLayoutEffect } from 'preact/hooks';
import { hinweisSchliessen, speichern } from '../bausteine/meldungen.tsx';
import { useBildschirmAn } from '../bausteine/nutze-bildschirm-an.ts';
import { useEntwurf } from '../bausteine/nutze-entwurf.ts';
import { trainingBeenden, vorschlaegeErneuern } from '../daten/ablauf.ts';
import { db } from '../daten/datenbank.ts';
import { jetztIso } from '../daten/zeit.ts';
import { fortschritt, hatSaetze, naechsteUebung } from '../regeln/ablauf.ts';
import { tagAusgeschrieben } from '../regeln/datum.ts';
import { zielRir } from '../regeln/progression.ts';
import type { Training } from '../regeln/typen.ts';
import { verlaufFuer } from '../regeln/verlauf.ts';
import type { TrainingsDaten } from './training.tsx';
import { doppeltippSchlucken, Uebungskarte } from './uebungskarte.tsx';

interface Props {
  training: Training;
  daten: TrainingsDaten;
  onBeendet: (id: string | undefined) => void;
}

export function LaufendesTraining({ training, daten, onBeendet }: Props) {
  const entwurf = useEntwurf(training.id);
  const bildschirmAn = useBildschirmAn();
  const { id } = training;

  // Vor den Karten: Die rücken danach die Eingabe ins Bild.
  useLayoutEffect(() => window.scrollTo(0, 0), []);

  useEffect(() => {
    void speichern(() => vorschlaegeErneuern(db, id));
  }, [id]);

  const { gemacht, gesamt } = fortschritt(training);
  const offen = training.uebungen.some((u) => u.uebungId === entwurf.offen) ? entwurf.offen : naechsteUebung(training);
  const erstes = daten.trainings.filter(({ status }) => status === 'fertig').map(({ datum }) => datum).sort()[0];
  const mitSaetzen = hatSaetze(training);
  const beenden = async () => {
    let bleibt = false;
    if (!(await speichern(async () => { bleibt = await trainingBeenden(db, id, jetztIso()); }))) return;
    hinweisSchliessen();
    onBeendet(bleibt ? id : undefined);
  };

  return (
    <div onClickCapture={doppeltippSchlucken}>
      <header class="kopf">
        <div>
          <h1>{daten.tage.find((tag) => tag.id === training.planTagId)?.name ?? 'Training'}</h1>
          <p class="leise">{tagAusgeschrieben(training.datum)} · {gemacht} von {gesamt} Sätzen</p>
        </div>
      </header>
      {!bildschirmAn && <p class="leise vorspann">Dein Handy lässt den Bildschirm gerade nicht dauerhaft an, vielleicht wegen des Energiesparmodus.</p>}
      {training.uebungen.map((eintrag, i) => {
        const uebung = daten.uebungen.find((u) => u.id === eintrag.uebungId);
        return uebung && (
          <Uebungskarte
            key={eintrag.uebungId} training={training} eintrag={eintrag} uebung={uebung} uebungen={daten.uebungen} baender={daten.baender}
            bestand={daten.app ?? { scheiben: [] }} zielRir={zielRir(erstes, training.datum)} entwurf={entwurf}
            neuling={!daten.trainings.some(hatSaetze)}
            letztes={verlaufFuer(daten.trainings, uebung.id).at(-1)} offen={offen === uebung.id} erste={i === 0}
          />
        );
      })}
      <button type="button" class={`knopf breit ${gemacht >= gesamt ? '' : 'zweit'}`} onClick={() => void beenden()}>
        {mitSaetzen ? 'Fertig' : 'Training abbrechen'}
      </button>
      {!mitSaetzen && <p class="leise vorspann">Ohne einen Satz bleibt davon nichts gespeichert.</p>}
    </div>
  );
}
