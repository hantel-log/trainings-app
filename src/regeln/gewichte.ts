import { EPSILON, HOECHSTE_WDH, HOECHSTGEWICHT_KG, ZIEL_WDH_SPIELRAUM } from './konstanten.ts';
import type { Bestand } from './typen.ts';

const runden = (kg: number) => Math.round(kg * 100) / 100;

/** Alle einstellbaren Gewichte, sortiert. Leer, wenn Stange oder Scheiben noch fehlen. */
export function einstellbareGewichte({ stangeKg, scheiben }: Bestand, lasttyp: '2KH' | '1KH'): number[] {
  const seiten = lasttyp === '2KH' ? 4 : 2;
  const nutzbar = scheiben
    .map(({ kg, anzahl }) => ({ kg, jeSeite: Math.floor(anzahl / seiten) }))
    .filter(({ kg, jeSeite }) => kg > 0 && jeSeite > 0);
  if (stangeKg === undefined || nutzbar.length === 0) return [];

  let gewichte = new Set([runden(stangeKg)]);
  for (const { kg, jeSeite } of nutzbar) {
    const neu = new Set<number>();
    for (const bisher of gewichte) {
      for (let stueck = 0; stueck <= jeSeite; stueck += 1) {
        const gesamt = runden(bisher + 2 * stueck * kg);
        if (gesamt > HOECHSTGEWICHT_KG) break;
        neu.add(gesamt);
      }
    }
    gewichte = neu;
  }
  return [...gewichte].sort((a, b) => a - b);
}

export function naechstSchwerer(gewichte: number[], w: number): number | undefined {
  return gewichte.find((kg) => kg > w + EPSILON);
}

export function naechstLeichter(gewichte: number[], w: number): number | undefined {
  return gewichte.findLast((kg) => kg < w - EPSILON);
}

export function groesstesBis(gewichte: number[], grenze: number): number | undefined {
  return gewichte.findLast((kg) => kg <= grenze + EPSILON);
}

/**
 * Größtes Gewicht bis `anteil` von w. Liegt es unter der Untergrenze, das nächstleichtere.
 * Passt auch das nicht, bleibt es bei w.
 */
export function leichteresGewicht(gewichte: number[], w: number, anteil: number, untergrenze: number): number {
  const erlaubt = (kg: number | undefined): kg is number =>
    kg !== undefined && kg < w - EPSILON && kg >= untergrenze * w - EPSILON;
  return [groesstesBis(gewichte, anteil * w), naechstLeichter(gewichte, w)].find(erlaubt) ?? w;
}

/** Wdh, die nach der Epley-Schätzung auf dem Gewicht z zu erwarten sind. */
export function erwarteteWdh(w: number, z: number, eff: number): number {
  return 30 * ((w / z) * (1 + (eff + 1) / 30) - 1) - 1;
}

export interface Steigerung {
  /** Sprung in Prozent */
  prozent: number;
  zielWdh: number;
  zuGross: boolean;
  /** So viele eff-Wdh braucht jeder Satz vor dem Steigern. */
  schwelle: number;
  /** false: Der Sprung wäre auch mit den höchsten sinnvollen Wdh zu groß. */
  machbar: boolean;
}

export function steigerung(lo: number, hi: number, w: number, plus: number): Steigerung {
  const noetig = Math.round(erwarteteWdh(plus, w, lo));
  const zielWdh = Math.min(Math.max(noetig, hi), hi + ZIEL_WDH_SPIELRAUM);
  const zuGross = erwarteteWdh(w, plus, zielWdh) < lo - 1 - EPSILON;
  return {
    prozent: Math.round((plus / w - 1) * 100),
    zielWdh,
    zuGross,
    schwelle: zuGross ? Math.min(noetig, HOECHSTE_WDH) : zielWdh,
    machbar: !zuGross || noetig <= HOECHSTE_WDH,
  };
}
