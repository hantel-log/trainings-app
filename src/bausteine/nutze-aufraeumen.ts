import { useEffect } from 'preact/hooks';
import { verwaistesSchliessen } from '../daten/ablauf.ts';
import { db } from '../daten/datenbank.ts';
import { fensterLage } from '../daten/fenster.ts';
import { jetztIso } from '../daten/zeit.ts';
import { lokalerTag, tagKurz } from '../regeln/datum.ts';
import { melden } from './meldungen.tsx';

/** Schließt bei jedem Öffnen der App ein vergessenes Training vom Vortag. */
export function useAufraeumen(): void {
  useEffect(() => {
    const aufraeumen = () => {
      if (document.visibilityState !== 'visible' || fensterLage() !== 'normal') return;
      verwaistesSchliessen(db, lokalerTag(new Date()), jetztIso()).then(
        (tag) => tag && melden('info', `Dein Training vom ${tagKurz(tag)} ist beendet. Alle Sätze sind da.`),
        (fehler: unknown) => console.warn(fehler),
      );
    };
    aufraeumen();
    document.addEventListener('visibilitychange', aufraeumen);
    return () => document.removeEventListener('visibilitychange', aufraeumen);
  }, []);
}
