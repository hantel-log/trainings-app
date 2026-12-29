import { tageZwischen, tagKurz } from './datum.ts';
import { einstellbareGewichte, naechstLeichter, naechstSchwerer } from './gewichte.ts';
import { EPSILON } from './konstanten.ts';
import {
  alleGeschafft, geordnet, gewerteteSaetze, istPause, jeSatz, keinSatzReicht, mitAbzug, naechsteWdh, wieZuletzt,
} from './satzwerte.ts';
import { inAllenSaetzen, kilo, tage, wdhListe } from './text.ts';
import type { Anfrage, Vorschlag } from './typen.ts';

export function koerpergewichtVorschlag({ ziel, verlauf, bestand, heute }: Anfrage): Vorschlag {
  const { lo, hi } = ziel;
  const trainings = geordnet(verlauf);
  const letztes = trainings.at(-1);
  if (letztes === undefined) {
    return {
      regel: 'K0', wdh: lo === undefined ? [] : jeSatz(ziel, lo), anweisung: 'ohne Zusatzgewicht',
      begruendung: lo === undefined
        ? 'Mach so viele saubere Wdh, wie mit RIR 1 bis 2 gehen.'
        : 'Bleib im Bereich und lass RIR 2 bis 3 übrig.',
    };
  }

  // Zusatzgewicht ist eine einzelne Hantel.
  const gewichte = einstellbareGewichte(bestand, '1KH');
  const saetze = gewerteteSaetze(letztes, ziel);
  const zusatz = saetze[0]?.kg ?? 0;
  const mitZusatz = (kg: number) =>
    kg > 0 ? { kg, anweisung: `${kilo(kg)} Zusatzgewicht` } : { anweisung: 'ohne Zusatzgewicht' };
  const gleich = mitZusatz(zusatz);
  const zuletzt = `Letztes Mal ${wdhListe(saetze)} Wdh${zusatz > 0 ? ` mit ${kilo(zusatz)} Zusatzgewicht` : ''}.`;
  const vorletztes = trainings.at(-2);
  const nachPause = vorletztes !== undefined && istPause(vorletztes.datum, letztes.datum);

  // K1 Pause
  if (istPause(letztes.datum, heute)) {
    const wdh = wieZuletzt(ziel, saetze);
    const einleitung = `Dein letztes Mal ist ${tage(tageZwischen(letztes.datum, heute))} her.`;
    return {
      regel: 'K1', ...gleich, wdh: nachPause ? wdh : mitAbzug(wdh),
      begruendung: `${einleitung} ${nachPause ? 'Davor war auch schon eine Pause, darum bleiben die Wdh wie zuletzt.' : 'Starte mit weniger Wdh.'}`,
    };
  }

  // K2 Unvollständig
  const istLeichter = (kg = 0) => kg < zusatz - EPSILON;
  if (saetze.length < ziel.saetze || saetze.some(({ kg }) => istLeichter(kg))) {
    const wdh = wieZuletzt(ziel, saetze).map((anzahl, i) => (istLeichter(saetze[i]?.kg ?? zusatz) ? (lo ?? anzahl) : anzahl));
    const grund = saetze.length < ziel.saetze
      ? `Letztes Mal waren es ${saetze.length} von ${ziel.saetze} Sätzen.`
      : 'Letztes Mal war ein Satz mit weniger Zusatzgewicht als der erste.';
    return { regel: 'K2', ...gleich, wdh, begruendung: `${grund} Schaff erst alle Sätze gleich.` };
  }

  // K3 Steigern
  const geschafft = lo !== undefined && hi !== undefined && alleGeschafft(saetze, hi, hi);
  if (geschafft) {
    const plus = naechstSchwerer(gewichte, zusatz);
    const last = plus === undefined
      ? { anweisung: gewichte.length > 0 ? 'schwerere Variante' : `${zusatz > 0 ? 'nächstes' : 'kleinstes'} Zusatzgewicht oder schwerere Variante` }
      : { kg: plus, anweisung: `${kilo(plus)} Zusatzgewicht oder schwerere Variante` };
    return {
      regel: 'K3', ...last, wdh: jeSatz(ziel, lo),
      begruendung: `Am ${tagKurz(letztes.datum)} hast du ${wdhListe(saetze)} Wdh geschafft, Ziel war ${hi}. Jetzt wird es schwerer.`,
    };
  }

  // K4 Zu schwer. Das Training direkt nach einer Pause zählt nicht mit.
  const vorvorletztes = trainings.at(-3);
  if (
    lo !== undefined && zusatz > 0 && vorletztes && !nachPause &&
    !(vorvorletztes && istPause(vorvorletztes.datum, vorletztes.datum)) &&
    [vorletztes, letztes].every((training) => {
      const gewertet = gewerteteSaetze(training, ziel);
      return Math.abs((gewertet[0]?.kg ?? 0) - zusatz) < EPSILON && keinSatzReicht(gewertet, lo);
    })
  ) {
    const last = mitZusatz(naechstLeichter(gewichte, zusatz) ?? 0);
    return {
      regel: 'K4', ...last, wdh: jeSatz(ziel, lo),
      begruendung: `Zweimal hintereinander zu schwer, zuletzt ${wdhListe(saetze)} Wdh mit ${kilo(zusatz)}. Darum leichter: ${last.anweisung}.`,
    };
  }

  // K5 Halten
  if (hi === undefined) {
    return {
      regel: 'K5', ...gleich, wdh: wieZuletzt(ziel, saetze).map((wdh) => wdh + 1),
      begruendung: `${zuletzt} Versuch heute 1 mehr.`,
    };
  }
  return {
    regel: 'K5', ...gleich, wdh: naechsteWdh(ziel, saetze, hi),
    begruendung: `${zuletzt} Weiter geht es bei ${hi} Wdh mit 1 in Reserve ${inAllenSaetzen(ziel.saetze)}.`,
  };
}
