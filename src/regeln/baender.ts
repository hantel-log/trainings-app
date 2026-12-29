import { tageZwischen, tagKurz } from './datum.ts';
import { LANGE_PAUSE_TAGE } from './konstanten.ts';
import {
  alleGeschafft, geordnet, gewerteteSaetze, istPause, jeSatz, keinSatzReicht, naechsteWdh, wieZuletzt,
} from './satzwerte.ts';
import { inAllenSaetzen, tage, wdhListe } from './text.ts';
import type { Anfrage, Band, Satz, VerlaufEintrag, Vorschlag } from './typen.ts';

export const OHNE_BAND = 'ohne';

interface Stufe {
  id: string;
  name: string;
  archiviert: boolean;
}

/** Alle Stufen von leicht nach schwer. */
function stufenBilden(baender: Band[], hilfe: boolean): Stufe[] {
  const nachStaerke = [...baender].sort((a, b) => a.staerke - b.staerke);
  if (!hilfe) return nachStaerke;
  // Dickes Band hilft am meisten, ganz ohne Band ist es am schwersten.
  return nachStaerke.length === 0 ? [] : [...nachStaerke.reverse(), { id: OHNE_BAND, name: 'ohne Band', archiviert: false }];
}

/** Die nächstleichtere Stufe, die nicht archiviert ist. */
const leichtereStufe = (stufen: Stufe[], platz: number): Stufe | undefined =>
  stufen.slice(0, Math.max(0, platz)).findLast(({ archiviert }) => !archiviert);

const alsLast = ({ id, name }: Stufe) => ({ bandId: id, anweisung: id === OHNE_BAND ? name : `Band ${name}` });

export function bandVorschlag(anfrage: Anfrage): Vorschlag {
  const vorschlag = nachRegeln(anfrage);
  const stufen = stufenBilden(anfrage.baender, anfrage.uebung.bandRolle !== 'widerstand');
  const platz = stufen.findIndex(({ id }) => id === vorschlag.bandId);
  const stufe = stufen[platz];
  if (!stufe?.archiviert) return vorschlag;

  // Das Band gibt es nicht mehr. Schwerer wird es dadurch nie von selbst.
  const ersatz = leichtereStufe(stufen, platz);
  const last = ersatz ? alsLast(ersatz) : { anweisung: 'Band selbst wählen' };
  return {
    regel: vorschlag.regel, ...last, wdh: jeSatz(anfrage.ziel, anfrage.ziel.lo ?? 1),
    begruendung: `Band ${stufe.name} benutzt du nicht mehr. ${ersatz ? `Darum leichter: ${last.anweisung}.` : 'Nimm eines, mit dem du den Bereich schaffst.'}`,
  };
}

function nachRegeln({ uebung, ziel, verlauf, baender, heute }: Anfrage): Vorschlag {
  const hilfe = uebung.bandRolle !== 'widerstand';
  const lo = ziel.lo ?? 1;
  const stufen = stufenBilden(baender, hilfe);
  const rang = (id: string | undefined) => stufen.findIndex((stufe) => stufe.id === id);
  const trainings = geordnet(verlauf);
  const letztes = trainings.at(-1);

  if (letztes === undefined) {
    return {
      regel: 'B0', wdh: ziel.lo === undefined ? [] : jeSatz(ziel, lo), anweisung: 'Band selbst wählen',
      begruendung: `Nimm ein Band, mit dem du den Bereich mit RIR 2 bis 3 schaffst. Im Zweifel das ${hilfe ? 'dickere' : 'dünnere'}.`,
    };
  }

  const bandVon = (training: VerlaufEintrag) => gewerteteSaetze(training, ziel)[0]?.bandId;
  const saetze = gewerteteSaetze(letztes, ziel);
  const bandId = bandVon(letztes);
  const platz = rang(bandId);
  const jetzt = stufen[platz];
  const gleiches = jetzt
    ? alsLast(jetzt)
    : { ...(bandId === undefined ? {} : { bandId }), anweisung: bandId === OHNE_BAND ? 'ohne Band' : 'gleiches Band' };
  const zuletzt = `Letztes Mal ${wdhListe(saetze)} Wdh (${gleiches.anweisung}).`;
  const leichter = leichtereStufe(stufen, platz);
  const schwerer = platz >= 0 ? stufen.slice(platz + 1).find(({ archiviert }) => !archiviert) : undefined;
  const leichterText = hilfe ? 'nächst dickeres Band' : 'nächst dünneres Band';
  const schwererText = hilfe ? 'nächst dünneres Band' : 'nächst stärkeres Band';

  // B1 Pause
  const pause = tageZwischen(letztes.datum, heute);
  if (istPause(letztes.datum, heute)) {
    const vorletztes = trainings.at(-2);
    const einleitung = `Dein letztes Mal ist ${tage(pause)} her.`;
    if (vorletztes && istPause(vorletztes.datum, letztes.datum)) {
      return {
        regel: 'B1', ...gleiches, wdh: wieZuletzt(ziel, saetze),
        begruendung: `${einleitung} Davor war auch schon eine Pause, darum bleibt alles wie zuletzt.`,
      };
    }
    if (pause >= LANGE_PAUSE_TAGE && (leichter || !jetzt)) {
      const last = leichter ? alsLast(leichter) : { anweisung: leichterText };
      return {
        regel: 'B1', ...last, wdh: jeSatz(ziel, lo),
        begruendung: `${einleitung} Starte eine Stufe leichter: ${last.anweisung}.`,
      };
    }
    // Nie mehr als zuletzt, auch wenn das unter dem Bereich lag.
    const wdh = wieZuletzt(ziel, saetze).map((anzahl) => Math.min(anzahl, lo));
    return { regel: 'B1', ...gleiches, wdh, begruendung: `${einleitung} Gleiche Stufe, aber mit wenigen Wdh starten.` };
  }

  // B2 Negative
  if (hilfe && jetzt && !leichter && Math.max(...saetze.map(({ wdh }) => wdh)) < lo) {
    return {
      regel: 'B2', ...gleiches, wdh: jeSatz(ziel, 3), anweisung: '3 bis 5 Negative, 4 bis 5 Sekunden ablassen',
      begruendung: `${zuletzt} Dicker geht es nicht, darum Kraft über langsames Ablassen aufbauen.`,
    };
  }

  // B3 Unvollständig
  const istLeichter = (satz: Satz) => platz >= 0 && rang(satz.bandId) >= 0 && rang(satz.bandId) < platz;
  if (saetze.length < ziel.saetze || saetze.some(istLeichter)) {
    const wdh = Array.from({ length: ziel.saetze }, (_, i) => {
      const satz = saetze[i];
      return satz && !istLeichter(satz) ? satz.wdh : lo;
    });
    const grund = saetze.length < ziel.saetze
      ? `Letztes Mal waren es ${saetze.length} von ${ziel.saetze} Sätzen.`
      : 'Letztes Mal war ein Satz mit leichterem Band als der erste.';
    return { regel: 'B3', ...gleiches, wdh, begruendung: `${grund} Schaff erst alle Sätze gleich: ${gleiches.anweisung}.` };
  }

  // B4 Steigern
  const geschafft = ziel.hi !== undefined && alleGeschafft(saetze, ziel.hi, ziel.hi);
  if (geschafft && (schwerer || !jetzt) && bandId !== OHNE_BAND) {
    const last = schwerer ? alsLast(schwerer) : { anweisung: schwererText };
    return {
      regel: 'B4', ...last, wdh: jeSatz(ziel, lo),
      begruendung: `Am ${tagKurz(letztes.datum)} hast du ${wdhListe(saetze)} Wdh geschafft (${gleiches.anweisung}), Ziel war ${ziel.hi}. Weiter geht es so: ${last.anweisung}.`,
    };
  }

  // B5 Zu schwer. Das Training direkt nach einer Pause zählt nicht mit.
  const letzteDrei = trainings.slice(-3);
  const [vorletztes] = trainings.slice(-2);
  const vorvorletztes = letzteDrei.length === 3 ? letzteDrei[0] : undefined;
  if (
    vorletztes && vorletztes !== letztes && bandVon(vorletztes) === bandId &&
    !istPause(vorletztes.datum, letztes.datum) &&
    !(vorvorletztes && istPause(vorvorletztes.datum, vorletztes.datum)) &&
    [vorletztes, letztes].every((training) => keinSatzReicht(gewerteteSaetze(training, ziel), lo))
  ) {
    const grund = `Zweimal hintereinander zu schwer, zuletzt ${wdhListe(saetze)} Wdh (${gleiches.anweisung}).`;
    if (leichter || !jetzt) {
      const last = leichter ? alsLast(leichter) : { anweisung: leichterText };
      return { regel: 'B5', ...last, wdh: jeSatz(ziel, lo), begruendung: `${grund} Darum leichter: ${last.anweisung}.` };
    }
    return { regel: 'B5', ...gleiches, wdh: wieZuletzt(ziel, saetze), begruendung: `${grund} Leichter geht es nicht, bleib dabei.` };
  }

  // B6 Halten
  if (geschafft) {
    return {
      regel: 'B6', ...gleiches, wdh: naechsteWdh(ziel, saetze, Number.POSITIVE_INFINITY),
      begruendung: `${zuletzt} Eine schwerere Stufe gibt es nicht.`, hinweis: 'Mach mehr Wdh oder lass langsamer ab.',
    };
  }
  // Über hi hinaus geht es nur auf der schwersten Stufe.
  const obergrenze = ziel.hi ?? Number.POSITIVE_INFINITY;
  return {
    regel: 'B6', ...gleiches, wdh: naechsteWdh(ziel, saetze, obergrenze),
    begruendung: ziel.hi === undefined
      ? `${zuletzt} Ohne Wdh-Bereich geht es Wdh für Wdh weiter.`
      : `${zuletzt} Weiter geht es bei ${ziel.hi} Wdh mit 1 in Reserve ${inAllenSaetzen(ziel.saetze)}.`,
  };
}
