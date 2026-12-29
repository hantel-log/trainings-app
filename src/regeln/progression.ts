import { bandVorschlag } from './baender.ts';
import { tageZwischen, type Tag } from './datum.ts';
import { hantelVorschlag } from './hanteln.ts';
import { koerpergewichtVorschlag } from './koerpergewicht.ts';
import { EINSTIEG_TAGE, ZIEL_RIR, ZIEL_RIR_EINSTIEG } from './konstanten.ts';
import type { Anfrage, Vorschlag } from './typen.ts';

/** Vorschlag für das nächste Training einer Übung (SPEC, Abschnitt 5). */
export function vorschlag(anfrage: Anfrage): Vorschlag {
  switch (anfrage.uebung.lasttyp) {
    case 'BAND':
      return bandVorschlag(anfrage);
    case 'KG':
      return koerpergewichtVorschlag(anfrage);
    case '1KH':
    case '2KH':
      return hantelVorschlag(anfrage);
  }
}

/** Ziel-RIR von–bis. In den ersten 14 Tagen etwas mehr Reserve. */
export function zielRir(erstesTraining: Tag | undefined, heute: Tag): readonly [number, number] {
  const einstieg = erstesTraining === undefined || tageZwischen(erstesTraining, heute) < EINSTIEG_TAGE;
  return einstieg ? ZIEL_RIR_EINSTIEG : ZIEL_RIR;
}
