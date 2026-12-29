import { tageZwischen, tagKurz } from './datum.ts';
import {
  einstellbareGewichte, erwarteteWdh, groesstesBis, leichteresGewicht, naechstLeichter, naechstSchwerer, steigerung,
} from './gewichte.ts';
import {
  EPSILON, EXTRA_WDH, HOECHSTE_WDH, HOECHSTGEWICHT_KG, LANGE_PAUSE_TAGE, LEICHTER, LEICHTER_LANGE_PAUSE, SCHAETZ_TOLERANZ,
  STILLSTAND_TRAININGS, UNTERGRENZE_ZU_SCHWER, VIEL_RESERVE_RIR, ZWISCHENSTUFE_ANTEIL,
} from './konstanten.ts';
import {
  alleGeschafft, eff, geordnet, gewerteteSaetze, istPause, jeSatz, keinSatzReicht, mitAbzug, naechsteWdh, wieZuletzt,
} from './satzwerte.ts';
import { inAllenSaetzen, kilo, tage, wdhListe } from './text.ts';
import type { Anfrage, Satz, VerlaufEintrag, Vorschlag, Ziel } from './typen.ts';

type ZielMitBereich = Ziel & { lo: number; hi: number };

/** Ein Training mit dem, was die Regeln daraus brauchen. */
interface Stand {
  eintrag: VerlaufEintrag;
  saetze: Satz[];
  w: number;
}

/** Ein leichteres Training nach Pause oder Entlastung, das zum alten Gewicht zurückführen soll. */
interface Rueckweg {
  grund: 'pause' | 'entlastung';
  altesKg: number;
  alteWdh: number[];
  lang: boolean;
}

interface Lage {
  letzter: Stand;
  rueckweg: Rueckweg | undefined;
  /** Trainings nach der letzten Pause oder Entlastung, nur sie zählen für R5 und R6. */
  gezaehlt: Stand[];
  /** Das letzte Training folgte selbst auf eine Pause oder war eine Entlastung. */
  warSchonLeichter: boolean;
}

function entlastungBefolgt(vorher: Stand, jetzt: Stand): boolean {
  const { vorschlag } = jetzt.eintrag;
  if (vorschlag?.regel !== 'R6') return false;
  return vorschlag.kg === undefined ? jetzt.w < vorher.w - EPSILON : jetzt.w <= vorschlag.kg + EPSILON;
}

function lageBestimmen(staende: [Stand, ...Stand[]], ziel: Ziel): Lage {
  let letzter = staende[0];
  let rueckweg: Rueckweg | undefined;
  let gezaehlt = [letzter];
  let warSchonLeichter = false;

  for (const jetzt of staende.slice(1)) {
    const vorher = letzter;
    letzter = jetzt;
    const altesKg = rueckweg?.altesKg ?? vorher.w;
    const alteWdh = rueckweg?.alteWdh ?? wieZuletzt(ziel, vorher.saetze);

    if (istPause(vorher.eintrag.datum, jetzt.eintrag.datum)) {
      const lang =
        tageZwischen(vorher.eintrag.datum, jetzt.eintrag.datum) >= LANGE_PAUSE_TAGE || rueckweg?.lang === true;
      rueckweg = jetzt.w < altesKg - EPSILON ? { grund: 'pause', altesKg, alteWdh, lang } : undefined;
      gezaehlt = [];
      warSchonLeichter = true;
    } else if (entlastungBefolgt(vorher, jetzt)) {
      rueckweg = { grund: 'entlastung', altesKg: vorher.w, alteWdh: wieZuletzt(ziel, vorher.saetze), lang: false };
      gezaehlt = [];
      warSchonLeichter = true;
    } else {
      const beendet =
        rueckweg?.grund === 'entlastung' ||
        jetzt.w >= altesKg - EPSILON ||
        jetzt.eintrag.vorschlag?.regel === 'R5' ||
        jetzt.eintrag.vorschlag?.regel === 'R6';
      if (beendet) rueckweg = undefined;
      gezaehlt.push(jetzt);
      warSchonLeichter = false;
    }
  }
  return { letzter, rueckweg, gezaehlt, warSchonLeichter };
}

export function hantelVorschlag({ uebung, ziel: zielRoh, verlauf, bestand, heute }: Anfrage): Vorschlag {
  // Ohne Bereich gibt es kein Steigern, nur Halten.
  const ziel: ZielMitBereich = { ...zielRoh, lo: zielRoh.lo ?? 1, hi: zielRoh.hi ?? HOECHSTE_WDH };
  const { lo, hi, saetze: n } = ziel;
  const gewichte = einstellbareGewichte(bestand, uebung.lasttyp === '1KH' ? '1KH' : '2KH');
  const ohneBestand = gewichte.length === 0;

  const staende = geordnet(verlauf).flatMap((eintrag): Stand[] => {
    const saetze = gewerteteSaetze(eintrag, ziel);
    const w = saetze[0]?.kg;
    return w === undefined || w <= 0 ? [] : [{ eintrag, saetze, w }];
  });
  const [erster, ...weitere] = staende;

  if (erster === undefined) {
    return {
      regel: 'R0',
      wdh: zielRoh.lo === undefined ? [] : jeSatz(ziel, lo),
      anweisung: 'Gewicht selbst wählen',
      begruendung: 'Nimm ein Gewicht, mit dem du den Bereich mit RIR 2 bis 3 schaffst.',
    };
  }

  const { letzter, rueckweg, gezaehlt, warSchonLeichter } = lageBestimmen([erster, ...weitere], ziel);
  const { w, saetze } = letzter;
  const zuletzt = `Letztes Mal ${wdhListe(saetze)} mit ${kilo(w)}.`;
  const mitKg = (kg: number) => ({ kg, anweisung: kilo(kg) });
  /** Bleibt das Gewicht gleich, werden es weniger Wdh, aber nur einmal. */
  const wenigerWdh = () => {
    const wdh = wieZuletzt(ziel, saetze);
    return warSchonLeichter ? wdh : mitAbzug(wdh);
  };

  // R1 Pause
  const pause = tageZwischen(letzter.eintrag.datum, heute);
  if (istPause(letzter.eintrag.datum, heute)) {
    const { anteil, untergrenze } = pause >= LANGE_PAUSE_TAGE ? LEICHTER_LANGE_PAUSE : LEICHTER;
    const prozent = Math.round((1 - anteil) * 100);
    const altesKg = rueckweg?.altesKg ?? w;
    const einleitung = `Dein letztes Mal ist ${tage(pause)} her.`;

    if (ohneBestand && w > altesKg * (anteil + SCHAETZ_TOLERANZ)) {
      const anweisung = `etwa ${prozent} % leichter als ${kilo(altesKg)}`;
      return { regel: 'R1', wdh: jeSatz(ziel, lo), anweisung, begruendung: `${einleitung} Starte ${anweisung}.` };
    }
    const kg = ohneBestand ? w : Math.min(w, leichteresGewicht(gewichte, altesKg, anteil, untergrenze));
    if (kg < w - EPSILON) {
      const weniger = Math.round((1 - kg / altesKg) * 100);
      return {
        regel: 'R1', ...mitKg(kg), wdh: jeSatz(ziel, lo),
        begruendung: `${einleitung} Starte mit ${kilo(kg)}, das sind ${weniger} % weniger als ${kilo(altesKg)}.`,
      };
    }
    const grund = warSchonLeichter
      ? `Du warst schon nach der letzten Pause oder Entlastung vorsichtig, darum bleibt es bei ${kilo(w)} und den Wdh vom letzten Mal.`
      : `Eine passende leichtere Stufe unter ${kilo(w)} gibt es nicht, darum weniger Wdh.`;
    return { regel: 'R1', ...mitKg(w), wdh: wenigerWdh(), begruendung: `${einleitung} ${grund}` };
  }

  // R2 Rückkehr nach einer Entlastung
  if (rueckweg?.grund === 'entlastung') {
    return {
      regel: 'R2', ...mitKg(rueckweg.altesKg), wdh: rueckweg.alteWdh,
      begruendung: `Die Entlastung mit ${kilo(w)} ist geschafft. Jetzt zurück auf ${kilo(rueckweg.altesKg)}.`,
    };
  }

  const komplett = saetze.length >= n && saetze.every(({ kg }) => (kg ?? 0) >= w - EPSILON);
  const effMin = Math.min(...saetze.map(eff));

  // R2 Rückkehr nach einer Pause
  let naechsteStufe: { kg: number; genau: boolean } | undefined;
  if (rueckweg) {
    const { altesKg, lang } = rueckweg;
    naechsteStufe = { kg: altesKg, genau: true };
    if (lang && ohneBestand && w < altesKg * (ZWISCHENSTUFE_ANTEIL - SCHAETZ_TOLERANZ)) {
      naechsteStufe = { kg: altesKg * ZWISCHENSTUFE_ANTEIL, genau: false };
    } else if (lang && !ohneBestand) {
      const zwischen = groesstesBis(gewichte, altesKg * ZWISCHENSTUFE_ANTEIL);
      if (zwischen !== undefined && zwischen > w + EPSILON) naechsteStufe = { kg: zwischen, genau: true };
    }
    const stufe = naechsteStufe;
    const zuerwarten = saetze.every(
      (satz) => (satz.rir ?? 0) >= VIEL_RESERVE_RIR || erwarteteWdh(w, stufe.kg, eff(satz)) >= lo - 1 - EPSILON,
    );
    if (komplett && alleGeschafft(saetze, hi, hi + EXTRA_WDH) && zuerwarten) {
      const angekommen = stufe.kg >= altesKg - EPSILON;
      const last = stufe.genau
        ? mitKg(stufe.kg)
        : { anweisung: `etwa ${Math.round((1 - ZWISCHENSTUFE_ANTEIL) * 100)} % leichter als ${kilo(altesKg)}` };
      return {
        regel: 'R2', ...last, wdh: angekommen ? rueckweg.alteWdh : jeSatz(ziel, lo),
        begruendung: angekommen
          ? `${zuletzt} Das reicht, um auf ${kilo(altesKg)} wie vor der Pause zurückzugehen.`
          : `${zuletzt} Das reicht für den nächsten Schritt zurück zu ${kilo(altesKg)}.`,
      };
    }
  }

  // R3 Unvollständig
  if (!komplett) {
    const wdh = Array.from({ length: n }, (_, i) => {
      const satz = saetze[i];
      return satz && (satz.kg ?? 0) >= w - EPSILON ? satz.wdh : lo;
    });
    const grund = saetze.length < n
      ? `Letztes Mal waren es ${saetze.length} von ${n} Sätzen.`
      : 'Letztes Mal war ein Satz leichter als der erste.';
    return { regel: 'R3', ...mitKg(w), wdh, begruendung: `${grund} Schaff erst alle ${n} Sätze mit ${kilo(w)}.` };
  }

  // R4 Steigern
  const plus = w >= HOECHSTGEWICHT_KG ? undefined : naechstSchwerer(gewichte, w);
  const schwersteStufe = plus === undefined && (!ohneBestand || w >= HOECHSTGEWICHT_KG);
  const sprung = plus === undefined ? undefined : steigerung(lo, hi, w, plus);
  const schwelle = sprung?.schwelle ?? hi + EXTRA_WDH;
  const geschafft = zielRoh.hi !== undefined && alleGeschafft(saetze, hi, schwelle);
  if (geschafft && !schwersteStufe && sprung?.machbar !== false) {
    const erreicht = `Am ${tagKurz(letzter.eintrag.datum)} hast du ${wdhListe(saetze)} Wdh mit ${kilo(w)} geschafft, Ziel war ${schwelle}.`;
    if (plus === undefined) {
      return {
        regel: 'R4', wdh: jeSatz(ziel, lo), anweisung: `nächste Stufe über ${kilo(w)}`,
        begruendung: `${erreicht} Nimm die nächste Stufe.`,
      };
    }
    return {
      regel: 'R4', ...mitKg(plus), wdh: jeSatz(ziel, lo),
      begruendung: `${erreicht} Mit ${kilo(plus)} erwarte ich etwa ${Math.round(erwarteteWdh(w, plus, effMin))}.`,
    };
  }

  // R5 Zu schwer
  const letzteZwei = gezaehlt.slice(-2);
  const [vorletzter] = letzteZwei;
  if (
    vorletzter && letzteZwei.length === 2 &&
    letzteZwei.every((stand) => Math.abs(stand.w - w) < EPSILON && keinSatzReicht(stand.saetze, lo))
  ) {
    const grund = `Zweimal hintereinander zu schwer: ${wdhListe(vorletzter.saetze)}, dann ${wdhListe(saetze)} Wdh mit ${kilo(w)}.`;
    if (ohneBestand) {
      const anweisung = `eine Stufe leichter als ${kilo(w)}`;
      return { regel: 'R5', wdh: jeSatz(ziel, lo), anweisung, begruendung: `${grund} Nimm eine Stufe weniger.` };
    }
    const minus = naechstLeichter(gewichte, w);
    if (minus !== undefined && minus >= UNTERGRENZE_ZU_SCHWER * w - EPSILON) {
      return { regel: 'R5', ...mitKg(minus), wdh: jeSatz(ziel, lo), begruendung: `${grund} Darum zurück auf ${kilo(minus)}.` };
    }
    return {
      regel: 'R5', ...mitKg(w), wdh: wieZuletzt(ziel, saetze),
      begruendung: `${grund} Eine passende leichtere Stufe gibt es nicht, darum bleibt es bei ${kilo(w)}.`,
    };
  }

  // R6 Entlasten
  const stillstand = gezaehlt.slice(-STILLSTAND_TRAININGS);
  const summen = stillstand.map((stand) => stand.saetze.reduce((summe, satz) => summe + eff(satz), 0));
  const [ersteSumme = 0, ...spaetere] = summen;
  if (
    stillstand.length === STILLSTAND_TRAININGS &&
    stillstand.every((stand) => Math.abs(stand.w - w) < EPSILON) &&
    spaetere.every((summe) => summe <= ersteSumme)
  ) {
    const grund = `${STILLSTAND_TRAININGS} Trainings mit ${kilo(w)} ohne Fortschritt.`;
    if (ohneBestand) {
      const anweisung = `etwa ${Math.round((1 - LEICHTER.anteil) * 100)} % leichter als ${kilo(w)}`;
      return { regel: 'R6', wdh: jeSatz(ziel, lo), anweisung, begruendung: `${grund} Einmal ${anweisung}, danach zurück.` };
    }
    const kg = leichteresGewicht(gewichte, w, LEICHTER.anteil, LEICHTER.untergrenze);
    if (kg < w - EPSILON) {
      return {
        regel: 'R6', ...mitKg(kg), wdh: jeSatz(ziel, lo),
        begruendung: `${grund} Einmal leichter mit ${kilo(kg)}, danach zurück auf ${kilo(w)}.`,
      };
    }
    return {
      regel: 'R6', ...mitKg(w), wdh: wenigerWdh(),
      begruendung: `${grund} Eine passende leichtere Stufe gibt es nicht, darum einmal weniger Wdh.`,
    };
  }

  // R7 Halten
  const obergrenze = rueckweg ? Math.max(schwelle, hi + EXTRA_WDH) : schwelle;
  const wo = inAllenSaetzen(n);
  const halten = (begruendung: string, hinweis?: string): Vorschlag => ({
    regel: 'R7', ...mitKg(w), wdh: naechsteWdh(ziel, saetze, obergrenze),
    begruendung: `${zuletzt} ${begruendung}`, ...(hinweis ? { hinweis } : {}),
  });
  if (zielRoh.hi === undefined) return halten('Ohne Wdh-Bereich geht es Wdh für Wdh weiter.');
  if (schwersteStufe) {
    return geschafft
      ? halten('Schwerer geht es mit deinen Hanteln nicht.', 'Mach es einarmig, einbeinig oder lass langsamer ab.')
      : halten(`Das ist deine schwerste Stufe, darum geht es über mehr Wdh bis ${schwelle} ${wo}.`);
  }
  if (rueckweg && naechsteStufe) {
    const stufe = naechsteStufe.genau ? kilo(naechsteStufe.kg) : `etwa ${kilo(naechsteStufe.kg)}`;
    let noetig = hi + EXTRA_WDH;
    while (erwarteteWdh(w, naechsteStufe.kg, noetig) < lo - 1 - EPSILON) noetig += 1;
    const bedingung = noetig > hi + EXTRA_WDH ? `${hi} Wdh und RIR 3` : `${noetig} Wdh`;
    return halten(`Zurück auf ${stufe} geht es ab ${bedingung} ${wo}.`);
  }
  if (sprung === undefined || plus === undefined) return halten(`Die nächste Stufe kommt bei ${schwelle} Wdh ${wo}.`);
  if (!sprung.machbar) {
    const tippen = geschafft || saetze.every(({ wdh }) => wdh >= HOECHSTE_WDH);
    return halten(
      `Der nächste Sprung auf ${kilo(plus)} ist mit ${sprung.prozent} % zu groß, darum geht es nur bis ${HOECHSTE_WDH} Wdh weiter.`,
      tippen
        ? 'Kleinere Scheiben, eine schwerere Variante oder 3 Sekunden ablassen und 1 Sekunde Pause unten.'
        : 'Kleinere Scheiben würden helfen.',
    );
  }
  if (saetze.every(({ wdh }) => wdh >= schwelle)) {
    return halten(`Ziel sind ${schwelle} Wdh ${wo}, aber mit 1 Wdh in Reserve.`);
  }
  return halten(
    `Der nächste Sprung ist ${sprung.prozent} %, darum steigern wir erst bei ${schwelle} Wdh ${wo}.`,
    sprung.zuGross ? 'Mit kleineren Scheiben ginge es schneller.' : undefined,
  );
}
