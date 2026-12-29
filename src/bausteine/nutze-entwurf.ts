import { useState } from 'preact/hooks';
import type { Entwurf } from '../regeln/ablauf.ts';

const SCHLUESSEL = 'training-entwurf';

interface Zwischenstand {
  trainingId: string;
  /** Von Hand geöffnete Übung */
  offen?: string;
  saetze: Record<string, Entwurf>;
}

function lesen(trainingId: string): Zwischenstand {
  try {
    const roh = JSON.parse(localStorage.getItem(SCHLUESSEL) ?? 'null') as Zwischenstand | null;
    if (roh?.trainingId === trainingId && typeof roh.saetze === 'object') return roh;
  } catch (fehler) {
    console.warn(fehler);
  }
  return { trainingId, saetze: {} };
}

/** Eingestellte, noch nicht gespeicherte Werte. Sie überstehen einen Neustart, gehören aber nicht zu den Trainingsdaten. */
export function useEntwurf(trainingId: string) {
  const [stand, setStand] = useState(() => lesen(trainingId));
  const setzen = (aendern: (bisher: Zwischenstand) => Zwischenstand) =>
    setStand((bisher) => {
      const neu = aendern(bisher);
      try {
        localStorage.setItem(SCHLUESSEL, JSON.stringify(neu));
      } catch (fehler) {
        console.warn(fehler);
      }
      return neu;
    });
  return {
    offen: stand.offen,
    entwurf: (uebungId: string): Entwurf | undefined => stand.saetze[uebungId],
    oeffnen: (offen: string | undefined) => setzen(({ trainingId: id, saetze }) => ({ trainingId: id, saetze, ...(offen ? { offen } : {}) })),
    /** Ergänzt den Entwurf für genau diesen Satz. Einer für einen anderen Satz verfällt. */
    einstellen: (uebungId: string, nr: number, werte: Omit<Entwurf, 'nr'>) =>
      setzen((bisher) => {
        const alt = bisher.saetze[uebungId];
        return { ...bisher, saetze: { ...bisher.saetze, [uebungId]: { ...(alt?.nr === nr ? alt : {}), ...werte, nr } } };
      }),
    verwerfen: (uebungId: string) =>
      setzen((bisher) => ({
        ...bisher, saetze: Object.fromEntries(Object.entries(bisher.saetze).filter(([id]) => id !== uebungId)),
      })),
  };
}
