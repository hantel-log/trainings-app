import { liveQuery } from 'dexie';
import { useEffect, useState } from 'preact/hooks';
import { fensterLage } from '../daten/fenster.ts';
import { melden } from './meldungen.tsx';

/**
 * Liest aus der Datenbank und bleibt aktuell, auch wenn ein anderes Fenster etwas ändert.
 * `abfrage` muss außerhalb der Ansicht stehen, damit sie sich nicht bei jedem Zeichnen ändert.
 */
export function useDaten<T>(abfrage: () => Promise<T>): T | undefined {
  const [wert, setWert] = useState<T>();
  useEffect(() => {
    const abo = liveQuery(abfrage).subscribe({
      next: (neu) => setWert(() => neu),
      error: (fehler: unknown) => {
        console.warn(fehler);
        if (fensterLage() !== 'veraltet') melden('fehler', 'Deine Daten konnten nicht geladen werden. Starte die App neu.');
      },
    });
    return () => abo.unsubscribe();
  }, [abfrage]);
  return wert;
}
