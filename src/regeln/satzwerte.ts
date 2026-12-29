import { tageZwischen, type Tag } from './datum.ts';
import { PAUSE_TAGE, VIEL_RESERVE_RIR, WDH_ABZUG } from './konstanten.ts';
import type { Satz, VerlaufEintrag, Ziel } from './typen.ts';

/** Auf RIR 1 umgerechnete Wdh. */
export function eff({ wdh, rir }: Pick<Satz, 'wdh' | 'rir'>): number {
  return rir === undefined ? wdh : wdh + Math.min(rir, VIEL_RESERVE_RIR) - 1;
}

export function gewerteteSaetze({ saetze }: VerlaufEintrag, ziel: Ziel): Satz[] {
  return [...saetze].sort((a, b) => a.nr - b.nr).slice(0, ziel.saetze);
}

/** Nur Trainings mit Sätzen, ältestes zuerst. */
export function geordnet(verlauf: VerlaufEintrag[]): VerlaufEintrag[] {
  return verlauf
    .filter(({ saetze }) => saetze.length > 0)
    .sort((a, b) => (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0));
}

export const istPause = (von: Tag, bis: Tag): boolean => tageZwischen(von, bis) >= PAUSE_TAGE;

export const jeSatz = (ziel: Ziel, wdh: number): number[] => Array.from({ length: ziel.saetze }, () => wdh);

/** Wdh wie zuletzt, fehlende Sätze ab `lo`. */
export function wieZuletzt(ziel: Ziel, saetze: Satz[]): number[] {
  return Array.from({ length: ziel.saetze }, (_, i) => saetze[i]?.wdh ?? ziel.lo ?? saetze.at(-1)?.wdh ?? 1);
}

export function mitAbzug(wdh: number[]): number[] {
  return wdh.map((anzahl) => Math.max(1, anzahl - WDH_ABZUG));
}

/** Pro Satz 1 mehr, höchstens `obergrenze`, nie weniger als zuletzt. Nach RIR 0 gleich viele. */
export function naechsteWdh(ziel: Ziel, saetze: Satz[], obergrenze: number): number[] {
  return wieZuletzt(ziel, saetze).map((wdh, i) =>
    saetze[i]?.rir === 0 ? wdh : Math.max(wdh, Math.min(wdh + 1, obergrenze)),
  );
}

export const alleGeschafft = (saetze: Satz[], hi: number, noetigEff: number): boolean =>
  saetze.every((satz) => satz.wdh >= hi && eff(satz) >= noetigEff);

export const keinSatzReicht = (saetze: Satz[], lo: number): boolean => saetze.every((satz) => eff(satz) < lo - 1);
