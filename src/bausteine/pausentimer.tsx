import { useEffect, useRef, useState } from 'preact/hooks';
import { pauseSetzen } from '../daten/ablauf.ts';
import { db } from '../daten/datenbank.ts';
import { naechsteUebung, uhrText } from '../regeln/ablauf.ts';
import { PAUSEN_SCHRITT_SEK } from '../regeln/konstanten.ts';
import { speichern } from './meldungen.tsx';
import { useDaten } from './nutze-daten.ts';
import { signalGeben } from './signal.ts';

/** Später zurückgekommen: Das Ende ist zu sehen, aber es piept nicht mehr. */
const SIGNAL_FRIST_MS = 3000;
/** Danach interessiert die alte Pause niemanden mehr. */
const ANZEIGE_FRIST_MS = 15 * 60_000;
/** Länger kann keine Pause dauern. Dann stimmt die Uhr des Handys nicht. */
const UNMOEGLICH_MS = 60 * 60_000;

const laden = async () => {
  const training = await db.trainings.where('status').equals('laufend').first();
  const naechste = training && naechsteUebung(training);
  return {
    training, app: await db.einstellungen.get('app'),
    satzNr: (training?.uebungen.find((u) => u.uebungId === naechste)?.saetze.length ?? 0) + 1,
    name: naechste ? (await db.uebungen.get(naechste))?.name : undefined,
  };
};

export function Pausentimer() {
  const stand = useDaten(laden);
  const [jetzt, setJetzt] = useState(() => Date.now());
  const gemeldetRef = useRef<string>(undefined);
  const { training, app, name, satzNr } = stand ?? {};
  const pauseEnde = training?.pauseEnde;
  const signal = { ton: app?.ton ?? false, vibration: app?.vibration ?? false };
  const signalRef = useRef(signal);

  useEffect(() => {
    signalRef.current = signal;
  });

  useEffect(() => {
    if (pauseEnde === undefined) return undefined;
    // Gerechnet wird immer mit der gespeicherten Endzeit, nie mit gezählten Sekunden.
    const pruefen = () => {
      const zeit = Date.now();
      setJetzt(zeit);
      const vorbeiSeit = zeit - Date.parse(pauseEnde);
      if (vorbeiSeit >= 0 && gemeldetRef.current !== pauseEnde) {
        gemeldetRef.current = pauseEnde;
        if (vorbeiSeit < SIGNAL_FRIST_MS) signalGeben(signalRef.current);
      }
    };
    pruefen();
    const uhr = setInterval(pruefen, 250);
    document.addEventListener('visibilitychange', pruefen);
    return () => {
      clearInterval(uhr);
      document.removeEventListener('visibilitychange', pruefen);
    };
  }, [pauseEnde]);

  if (!training || pauseEnde === undefined) return null;
  const rest = Date.parse(pauseEnde) - jetzt;
  if (rest < -ANZEIGE_FRIST_MS || rest > UNMOEGLICH_MS) return null;
  const setzen = (neu: string | undefined) => void speichern(() => pauseSetzen(db, training.id, neu));
  const verschieben = (sekunden: number) =>
    setzen(new Date(Math.max(Date.now(), Date.parse(pauseEnde) + sekunden * 1000)).toISOString());

  if (rest <= 0) {
    return (
      <>
        <div class="pausen-rahmen" aria-hidden="true" />
        <div class="pause vorbei">
          <div role="alert">
            <strong>Pause vorbei</strong>
            {name && <span>Weiter: {name}, Satz {satzNr}</span>}
          </div>
          <span class="seit">+{uhrText(-rest / 1000)}</span>
          <button type="button" class="pausenknopf" onClick={() => setzen(undefined)}>
            OK
          </button>
        </div>
      </>
    );
  }
  return (
    <div class="pause" role="timer" aria-label="Pause">
      <button type="button" class="pausenknopf" aria-label="15 Sekunden weniger" onClick={() => verschieben(-PAUSEN_SCHRITT_SEK)}>
        −15
      </button>
      <strong class="restzeit">{uhrText(Math.ceil(rest / 1000))}</strong>
      <button type="button" class="pausenknopf" aria-label="15 Sekunden mehr" onClick={() => verschieben(PAUSEN_SCHRITT_SEK)}>
        +15
      </button>
      <button type="button" class="pausenknopf" onClick={() => setzen(undefined)}>
        Beenden
      </button>
    </div>
  );
}
