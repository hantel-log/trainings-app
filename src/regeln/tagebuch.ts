/** Regeln für die Heute-Seite: offene Einheiten, Ergometer und Wiegen. */
import { plusTage, tageZwischen, wochentag, type Tag } from './datum.ts';
import {
  ERGOMETER_ERHOEHEN_AB_EINHEITEN, ERGOMETER_ERHOEHEN_NACH_TAGEN, ERGOMETER_START_MIN, ERGOMETER_ZIEL_MIN,
  GEWICHT_NACHFRAGE_ANTEIL, SCHNITT_TAGE,
} from './konstanten.ts';
import type { PlanTag, Training } from './typen.ts';

interface Messwert {
  datum: Tag;
  kg: number;
}

interface Einheit {
  datum: Tag;
  minuten: number;
}

export const wochenBeginn = (tag: Tag): Tag => plusTage(tag, 1 - wochentag(tag));

/** Wie oft diese Einheit seit Montag begonnen wurde. */
export const dieseWoche = (trainings: Training[], planTagId: string, heute: Tag): number => {
  const montag = wochenBeginn(heute);
  return trainings.filter((t) => t.planTagId === planTagId && t.datum >= montag && t.datum <= heute).length;
};

/** Krafteinheiten, deren Tag diese Woche schon vorbei ist und die noch fehlen. */
export function offeneEinheiten(tage: PlanTag[], trainings: Training[], heute: Tag): PlanTag[] {
  const heuteNr = wochentag(heute);
  return tage
    .filter((tag) => tag.art === 'kraft' && tag.uebungen.length > 0)
    .filter((tag) => dieseWoche(trainings, tag.id, heute) < tag.wochentage.filter((nr) => nr < heuteNr).length)
    .sort((a, b) => Math.min(...a.wochentage) - Math.min(...b.wochentage));
}

/** Vorausgefüllt ist der letzte Eintrag. Mehr wird nur vorgeschlagen, nie eingesetzt. */
export function ergometerVorschlag(eintraege: Einheit[], heute: Tag): { minuten: number; erhoehenAuf?: number } {
  const bisher = eintraege.filter(({ datum }) => datum <= heute).sort((a, b) => a.datum.localeCompare(b.datum));
  const minuten = bisher.at(-1)?.minuten ?? ERGOMETER_START_MIN;
  const erster = bisher[0];
  const ab = plusTage(heute, -ERGOMETER_ERHOEHEN_NACH_TAGEN);
  const erhoehen = minuten < ERGOMETER_ZIEL_MIN
    && erster !== undefined && erster.datum <= ab
    && bisher.filter(({ datum }) => datum >= ab).length >= ERGOMETER_ERHOEHEN_AB_EINHEITEN;
  return erhoehen ? { minuten, erhoehenAuf: ERGOMETER_ZIEL_MIN } : { minuten };
}

/** Schnitt aus heute und den Tagen davor. */
export function gewichtSchnitt(werte: Messwert[], heute: Tag): { kg: number; anzahl: number } | undefined {
  const ab = plusTage(heute, 1 - SCHNITT_TAGE);
  const im = werte.filter(({ datum }) => datum >= ab && datum <= heute);
  if (im.length === 0) return undefined;
  return { kg: Math.round((im.reduce((summe, { kg }) => summe + kg, 0) / im.length) * 10) / 10, anzahl: im.length };
}

/** Der zeitlich nächste Wert eines anderen Tages, falls der neue auffällig davon abweicht. */
export function gewichtWeichtAb(werte: Messwert[], datum: Tag, kg: number): Messwert | undefined {
  const abstand = (wert: Messwert) => Math.abs(tageZwischen(datum, wert.datum));
  const [naechster] = werte
    .filter((wert) => wert.datum !== datum)
    .sort((a, b) => abstand(a) - abstand(b) || a.datum.localeCompare(b.datum));
  return naechster && Math.abs(kg - naechster.kg) / naechster.kg > GEWICHT_NACHFRAGE_ANTEIL ? naechster : undefined;
}
