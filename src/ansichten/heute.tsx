import { speichern } from '../bausteine/meldungen.tsx';
import { useDaten } from '../bausteine/nutze-daten.ts';
import { useHeute } from '../bausteine/nutze-heute.ts';
import { trainingStarten } from '../daten/ablauf.ts';
import { db } from '../daten/datenbank.ts';
import { jetztIso } from '../daten/zeit.ts';
import { fortschritt } from '../regeln/ablauf.ts';
import { backupFaellig } from '../regeln/backup-erinnerung.ts';
import { lokalerTag, tagAusgeschrieben, wochentag, wochentagKurz, type Tag } from '../regeln/datum.ts';
import { einstellbareGewichte } from '../regeln/gewichte.ts';
import { dieseWoche, offeneEinheiten } from '../regeln/tagebuch.ts';
import { ErgometerKarte } from './ergometer-karte.tsx';
import { GewichtKarte } from './gewicht-karte.tsx';

const laden = async () => ({
  einstellungen: await db.einstellungen.get('app'),
  trainings: await db.trainings.toArray(),
  tage: await db.planTage.toArray(),
  ergometer: await db.ergometer.toArray(),
  gewichte: await db.gewichte.toArray(),
});

type HeuteDaten = Awaited<ReturnType<typeof laden>>;

const starten = async (id: string, heute: Tag) => {
  if (await speichern(() => trainingStarten(db, id, heute, jetztIso()))) location.hash = '#/training';
};

function TrainingsKarte({ daten, heute }: { daten: HeuteDaten; heute: Tag }) {
  const { trainings, tage } = daten;
  const laufend = trainings.find(({ status }) => status === 'laufend');
  if (laufend) {
    const { gemacht, gesamt } = fortschritt(laufend);
    return (
      <section class="karte heute" aria-label="Training">
        <h2>{tage.find(({ id }) => id === laufend.planTagId)?.name ?? 'Training'}</h2>
        <p class="leise">Läuft, {gemacht} von {gesamt} Sätzen</p>
        <a class="knopf breit" href="#/training">Fortsetzen</a>
      </section>
    );
  }
  const heuteNr = wochentag(heute);
  const einheit = tage.find(({ wochentage }) => wochentage.includes(heuteNr));
  // Am Ergometer-Tag steht an dieser Stelle die Ergometer-Karte.
  if (einheit?.art === 'ergometer') return null;
  const erledigt = einheit?.art === 'kraft'
    && dieseWoche(trainings, einheit.id, heute) >= einheit.wochentage.filter((nr) => nr <= heuteNr).length;
  return (
    <section class="karte" aria-label="Training">
      <h2>{einheit?.name ?? 'Kein Training geplant'}</h2>
      {einheit?.art === 'kraft' && !erledigt ? (
        <>
          <p class="leise">{einheit.uebungen.length} Übungen</p>
          <button type="button" class="knopf breit" onClick={() => void starten(einheit.id, heute)}>Starten</button>
        </>
      ) : (
        <p class="leise">
          {!erledigt ? 'Heute ist frei.'
            : trainings.some((t) => t.datum === heute && t.planTagId === einheit?.id) ? 'Für heute erledigt.' : 'Diese Woche schon erledigt.'} Andere Einheiten startest du unter „Training“.
        </p>
      )}
    </section>
  );
}

function OffeneEinheiten({ daten, heute }: { daten: HeuteDaten; heute: Tag }) {
  const offene = offeneEinheiten(daten.tage, daten.trainings, heute);
  if (offene.length === 0 || daten.trainings.some(({ status }) => status === 'laufend')) return null;
  return (
    <section class="karte" aria-label="Noch offen">
      <h2>Diese Woche noch offen</h2>
      <ul class="zeilen">
        {offene.map(({ id, name, wochentage }) => (
          <li key={id} class="eintrag">
            <p>{name} <span class="leise">· {wochentage.map(wochentagKurz).join(', ')}</span></p>
            <button type="button" class="textknopf" aria-label={`${name} starten`} onClick={() => void starten(id, heute)}>Starten</button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Heute() {
  const heute = useHeute();
  const daten = useDaten(laden);
  const letztes = daten?.einstellungen?.letztesBackup;
  const backup = letztes ? { zeitpunkt: letztes, tag: lokalerTag(new Date(letztes)) } : undefined;
  const ergometerTag = daten?.tage.some(({ art, wochentage }) => art === 'ergometer' && wochentage.includes(wochentag(heute)));
  const ohneHanteln = daten?.einstellungen && einstellbareGewichte(daten.einstellungen, '2KH').length === 0;
  return (
    <>
      <header class="kopf">
        <div>
          <h1>Heute</h1>
          <p class="leise">{tagAusgeschrieben(heute)}</p>
        </div>
        <a class="symbolknopf" href="#/einstellungen" aria-label="Einstellungen">
          <svg class="symbol" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="3" />
            <path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2" />
            <circle cx="12" cy="12" r="6.5" />
          </svg>
        </a>
      </header>
      {daten && backupFaellig(daten.trainings, backup, heute) && (
        <a class="hinweis" href="#/backup">
          <span>Zeit für ein Backup.</span>
          <span class="textknopf">Öffnen</span>
        </a>
      )}
      {daten && (
        <>
          <TrainingsKarte daten={daten} heute={heute} />
          {(ergometerTag || daten.ergometer.some(({ datum }) => datum === heute)) && (
            <ErgometerKarte key={`ergometer-${heute}`} eintraege={daten.ergometer} heute={heute} />
          )}
          <OffeneEinheiten daten={daten} heute={heute} />
          <GewichtKarte key={`gewicht-${heute}`} werte={daten.gewichte} heute={heute} />
        </>
      )}
      {ohneHanteln && (
        <a class="hinweis ruhig" href="#/hanteln">
          <span>Trag deine Hanteln ein, dann passen die Gewichte.</span>
          <span class="textknopf">Öffnen</span>
        </a>
      )}
    </>
  );
}
