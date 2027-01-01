import { OHNE_BAND } from './baender.ts';
import type { Tag } from './datum.ts';
import { einstellbareGewichte, naechstLeichter, naechstSchwerer } from './gewichte.ts';
import { EPSILON, SCHRITT_OHNE_BESTAND_KG, VERWAIST_NACH_STUNDEN, ZIEL_RIR_EINSTIEG } from './konstanten.ts';
import { aufzaehlen, kilo, wdhListe, zahl } from './text.ts';
import type { Band, Bestand, Lasttyp, Rir, Satz, Training, TrainingsUebung, Uebung, Ziel } from './typen.ts';

/** Was für einen Satz eingestellt, aber noch nicht gespeichert ist. `null` heißt: absichtlich leer. */
export interface Entwurf {
  nr: number;
  kg?: number | null;
  wdh?: number | null;
  bandId?: string;
}

export interface Eingabe {
  kg?: number;
  wdh?: number;
  bandId?: string;
}

/** Womit ein Satz vorausgefüllt wird: eigene Änderung, sonst Satz davor, sonst Vorschlag. */
export function vorgabe({ saetze, vorschlag }: TrainingsUebung, nr: number, entwurf?: Entwurf): Eingabe {
  const eigen = entwurf?.nr === nr ? entwurf : undefined;
  const davor = saetze.findLast((satz) => satz.nr < nr);
  const kg = eigen?.kg === undefined ? (davor ?? vorschlag)?.kg : eigen.kg;
  const wdh = eigen?.wdh === undefined ? (vorschlag?.wdh[nr - 1] ?? davor?.wdh) : eigen.wdh;
  const bandId = eigen?.bandId ?? (davor ?? vorschlag)?.bandId;
  return {
    ...(kg == null ? {} : { kg }), ...(wdh == null ? {} : { wdh }), ...(bandId === undefined ? {} : { bandId }),
  };
}

export type Feld = 'kg' | 'band' | 'wdh';

/** Das erste Feld, ohne das ein Satz nicht gespeichert wird. */
export function fehlendesFeld({ lasttyp }: Uebung, { kg, wdh, bandId }: Eingabe, anzahlBaender: number): Feld | undefined {
  if ((lasttyp === '2KH' || lasttyp === '1KH') && !(kg !== undefined && kg > 0)) return 'kg';
  if (lasttyp === 'BAND' && bandId === undefined && anzahlBaender > 0) return 'band';
  return wdh !== undefined && wdh > 0 ? undefined : 'wdh';
}

/**
 * Nächstes Gewicht für −/+. Beim Körpergewicht steht 0 für „ohne Zusatzgewicht“.
 * Ist das Feld leer, beginnt + beim leichtesten einstellbaren. Ohne Bestand geht es vom letzten Mal aus weiter.
 */
export function gewichtSchritt(
  bestand: Bestand, lasttyp: Lasttyp, eingestellt: number | undefined, richtung: -1 | 1, zuletzt = 0,
): number | undefined {
  const gewichte = einstellbareGewichte(bestand, lasttyp === '2KH' ? '2KH' : '1KH');
  const kg = eingestellt ?? (gewichte.length > 0 || lasttyp === 'KG' ? 0 : zuletzt);
  const neu = gewichte.length === 0
    ? kg + richtung * SCHRITT_OHNE_BESTAND_KG
    : richtung === 1 ? naechstSchwerer(gewichte, kg) : naechstLeichter(gewichte, kg);
  if (neu !== undefined && neu > EPSILON) return neu;
  return lasttyp === 'KG' && richtung === -1 && kg > EPSILON ? 0 : undefined;
}

export const istErledigt = ({ saetze, ziel, uebersprungen }: TrainingsUebung): boolean =>
  uebersprungen === true || saetze.length >= ziel.saetze;

export const hatSaetze = ({ uebungen }: Training): boolean => uebungen.some(({ saetze }) => saetze.length > 0);

/** Zusätzliche Sätze zählen nicht mit, sonst stünde dort „3 von 2“. */
export function fortschritt({ uebungen }: Training): { gemacht: number; gesamt: number } {
  let gemacht = 0;
  let gesamt = 0;
  for (const { saetze, ziel, uebersprungen } of uebungen) {
    const zaehlt = Math.min(saetze.length, ziel.saetze);
    gemacht += zaehlt;
    gesamt += uebersprungen ? zaehlt : ziel.saetze;
  }
  return { gemacht, gesamt };
}

/** Ob nach diesem Satz noch etwas kommt. Wenn nicht, braucht es keine Pause. */
export function nochWasOffen(training: Training, uebungId: string): boolean {
  const { gemacht, gesamt } = fortschritt(training);
  const eintrag = training.uebungen.find((u) => u.uebungId === uebungId);
  return gemacht + (eintrag && !istErledigt(eintrag) ? 1 : 0) < gesamt;
}

const letzteZeit = (saetze: Satz[]): string => saetze.reduce((spaeteste, { zeit }) => (zeit > spaeteste ? zeit : spaeteste), '');

const ersteOffene = (uebungen: TrainingsUebung[], ab: number): string | undefined =>
  [...uebungen.slice(ab), ...uebungen.slice(0, ab)].find((eintrag) => !istErledigt(eintrag))?.uebungId;

/** Wohin „Nächste Übung“ führt: die nächste offene hinter dieser, am Ende wieder von vorn. */
export const uebungDanach = ({ uebungen }: Training, uebungId: string): string | undefined =>
  ersteOffene(uebungen.filter((u) => u.uebungId !== uebungId), uebungen.findIndex((u) => u.uebungId === uebungId));

/** Die Übung, an der zuletzt gearbeitet wurde, sonst die nächste offene. */
export function naechsteUebung({ uebungen }: Training): string | undefined {
  let zuletzt = 0;
  uebungen.forEach(({ saetze }, i) => {
    if (letzteZeit(saetze) > letzteZeit(uebungen[zuletzt]?.saetze ?? [])) zuletzt = i;
  });
  return ersteOffene(uebungen, zuletzt);
}

/** Zeitpunkt des letzten Satzes, ohne Satz der Start. */
export const letzteAktivitaet = ({ beginn, uebungen }: Training): string =>
  letzteZeit(uebungen.flatMap(({ saetze }) => saetze)) || beginn;

const stundenSeit = (zeit: string, jetzt: string): number => (Date.parse(jetzt) - Date.parse(zeit)) / 3_600_000;

/** Wird ein Training am selben Tag noch einmal geöffnet und nur angesehen, endet es trotzdem mit seinem letzten Satz. */
export const endeVon = (training: Training, jetzt: string): string =>
  (stundenSeit(letzteAktivitaet(training), jetzt) > VERWAIST_NACH_STUNDEN ? letzteAktivitaet(training) : jetzt);

/** Ältere Trainings lassen sich nur ansehen und korrigieren. */
export const kannWeitermachen = ({ datum }: Training, heute: Tag): boolean => datum === heute;

/** Ein beendetes Training behält mindestens einen Satz, sonst stünde ein leeres im Verlauf. */
export const darfSatzLoeschen = ({ status, uebungen }: Training): boolean =>
  status === 'laufend' || uebungen.reduce((summe, { saetze }) => summe + saetze.length, 0) > 1;

/** Das zuletzt beendete Training. */
export const letztesBeendete = (trainings: Training[]): Training | undefined =>
  trainings
    .filter(({ status }) => status === 'fertig')
    .sort((a, b) => a.datum.localeCompare(b.datum) || a.beginn.localeCompare(b.beginn))
    .at(-1);

/** Ein vergessenes Training vom Vortag. Über Mitternacht darf man weitertrainieren. */
export function istVerwaist(training: Training, heute: Tag, jetzt: string): boolean {
  return training.datum < heute && stundenSeit(letzteAktivitaet(training), jetzt) > VERWAIST_NACH_STUNDEN;
}

export const rirText = (rir: Rir): string => (rir === 4 ? '4+' : String(rir));

export function lastText({ kg, bandId }: Pick<Satz, 'kg' | 'bandId'>, baender: Band[]): string | undefined {
  if (kg !== undefined && kg > 0) return kilo(kg);
  if (bandId === undefined) return undefined;
  if (bandId === OHNE_BAND) return 'ohne Band';
  return `Band ${baender.find(({ id }) => id === bandId)?.name ?? 'unbekannt'}`;
}

/** „22,5 kg: 8 und 7 Wdh, RIR 1 und 2“ */
export function saetzeText(saetze: Satz[], baender: Band[]): string {
  const gruppen: { last: string | undefined; saetze: Satz[] }[] = [];
  for (const satz of saetze) {
    const last = lastText(satz, baender);
    const letzte = gruppen.at(-1);
    if (letzte && letzte.last === last) letzte.saetze.push(satz);
    else gruppen.push({ last, saetze: [satz] });
  }
  return gruppen
    .map(({ last, saetze: gleiche }) => {
      const rirs = gleiche.flatMap(({ rir }) => (rir === undefined ? [] : [rirText(rir)]));
      const rir = rirs.length === gleiche.length ? `, RIR ${rirs.join(' und ')}` : '';
      return `${last ? `${last}: ` : ''}${wdhListe(gleiche)} Wdh${rir}`;
    })
    .join(' · ');
}

const mitVorzeichen = (wert: number): string => `${wert > 0 ? '+' : '−'}${zahl(Math.abs(wert))}`;

/** Kurzer Vergleich mit dem letzten Mal für die Zusammenfassung. */
export function vergleich(neu: Satz[], alt: Satz[] | undefined): string {
  const [erster] = neu;
  const [alterErster] = alt ?? [];
  if (!erster || !alt || !alterErster) return 'erstes Mal';
  if (erster.bandId !== alterErster.bandId) return 'anderes Band';
  const kg = (erster.kg ?? 0) - (alterErster.kg ?? 0);
  if (Math.abs(kg) > EPSILON) return `${mitVorzeichen(kg)} kg`;
  const summe = (saetze: Satz[]) => saetze.reduce((bisher, { wdh }) => bisher + wdh, 0);
  const wdh = summe(neu) - summe(alt);
  return wdh === 0 ? 'wie zuletzt' : `${mitVorzeichen(wdh)} Wdh`;
}

/** Beim ersten Mal gibt es keine Zahl, nur eine klare Anleitung. */
export function startHinweis({ lasttyp, bandRolle }: Uebung, { lo, hi }: Ziel): string {
  const [von, bis] = ZIEL_RIR_EINSTIEG;
  if (lo === undefined || hi === undefined) {
    return lasttyp === 'KG'
      ? 'Mach so viele saubere Wdh, dass du danach noch 1 bis 2 könntest.'
      : `Nimm ${lasttyp === 'BAND' ? 'ein Band' : 'ein Gewicht'}, mit dem du danach noch ${von} bis ${bis} Wdh könntest.`;
  }
  const bereich = `${lo} bis ${hi} schaffst und danach noch ${von} bis ${bis} könntest.`;
  if (lasttyp === 'BAND') {
    return `Nimm ein Band, mit dem du ${bereich} Im Zweifel das ${bandRolle === 'widerstand' ? 'dünnere' : 'dickere'}.`;
  }
  return lasttyp === 'KG'
    ? `Mach ${lo} bis ${hi} saubere Wdh, so dass du danach noch ${von} bis ${bis} könntest.`
    : `Nimm ein Gewicht, mit dem du ${bereich}`;
}

export const wdhVorgabe = (wdh: number[]): string => (wdh.length === 0 ? '' : `${aufzaehlen(wdh)} Wdh`);

/** Sekunden als „2:30“ */
export const uhrText = (sekunden: number): string =>
  `${Math.floor(sekunden / 60)}:${String(Math.floor(sekunden % 60)).padStart(2, '0')}`;
