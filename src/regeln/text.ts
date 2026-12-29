import type { Satz } from './typen.ts';

export const zahl = (wert: number): string => String(Math.round(wert * 100) / 100).replace('.', ',');
export const kilo = (kg: number): string => `${zahl(kg)} kg`;

/** „10“, „10 und 9“, „10, 9 und 8“ */
export function aufzaehlen(werte: number[]): string {
  const texte = werte.map(zahl);
  const letzter = texte.pop() ?? '';
  return texte.length === 0 ? letzter : `${texte.join(', ')} und ${letzter}`;
}

export const wdhListe = (saetze: Satz[]): string => aufzaehlen(saetze.map(({ wdh }) => wdh));

export function inAllenSaetzen(anzahl: number): string {
  if (anzahl === 1) return 'im Satz';
  return anzahl === 2 ? 'in beiden Sätzen' : `in allen ${anzahl} Sätzen`;
}

export const tage = (anzahl: number): string => `${anzahl} Tage`;
