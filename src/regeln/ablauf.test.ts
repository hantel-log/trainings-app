import { describe, expect, it } from 'vitest';
import {
  fehlendesFeld, fortschritt, gewichtSchritt, istVerwaist, letztesBeendete, naechsteUebung, nochWasOffen, saetzeText, startHinweis,
  uebungDanach, vergleich, vorgabe,
} from './ablauf.ts';
import type { Satz, Training, TrainingsUebung, Uebung, Vorschlag, Ziel } from './typen.ts';

const ziel: Ziel = { saetze: 2, lo: 6, hi: 8, pauseSek: 150 };
const vorschlagMit = (rest: Partial<Vorschlag>): Vorschlag => ({ regel: 'R7', wdh: [8, 7], anweisung: '', begruendung: '', ...rest });
const satz = (nr: number, wdh: number, rest: Partial<Satz> = {}): Satz => ({ nr, wdh, zeit: `2027-01-04T17:0${nr}:00.000Z`, ...rest });
const eintrag = (rest: Partial<TrainingsUebung> = {}): TrainingsUebung => ({ uebungId: 'a', ziel, saetze: [], ...rest });
const uebung = (rest: Partial<Uebung> = {}): Uebung => ({
  id: 'a', name: 'A', lasttyp: '2KH', einseitig: false, muskelgruppe: 'Test', archiviert: false, ...rest,
});
const training = (uebungen: TrainingsUebung[], rest: Partial<Training> = {}): Training => ({
  id: 't', datum: '2027-01-04', planTagId: 'p', status: 'laufend', beginn: '2027-01-04T17:00:00.000Z', uebungen, ...rest,
});

describe('Vorgabe für den nächsten Satz', () => {
  const mitVorschlag = eintrag({ vorschlag: vorschlagMit({ kg: 20 }) });
  const nachSatz1 = eintrag({ vorschlag: vorschlagMit({ kg: 20 }), saetze: [satz(1, 6, { kg: 22 })] });
  it('füllt den Vorschlag aus', () => {
    expect(vorgabe(mitVorschlag, 1)).toEqual({ kg: 20, wdh: 8 });
    expect(vorgabe(mitVorschlag, 2)).toEqual({ kg: 20, wdh: 7 });
  });
  it('Satz 2 übernimmt das Gewicht aus Satz 1', () => {
    expect(vorgabe(nachSatz1, 2)).toEqual({ kg: 22, wdh: 7 });
  });
  it('aber nicht, wenn Satz 2 selbst geändert wurde', () => {
    expect(vorgabe(nachSatz1, 2, { nr: 2, kg: 18 })).toEqual({ kg: 18, wdh: 7 });
  });
  it('auch dann, wenn nur die Wdh geändert wurden', () => {
    expect(vorgabe(nachSatz1, 2, { nr: 2, wdh: 5 })).toEqual({ kg: 22, wdh: 5 });
  });
  it('ein Entwurf gilt nur für seinen Satz', () => {
    expect(vorgabe(nachSatz1, 2, { nr: 1, kg: 18 })).toEqual({ kg: 22, wdh: 7 });
  });
  it('ein geleertes Feld bleibt leer', () => {
    expect(vorgabe(mitVorschlag, 1, { nr: 1, kg: null })).toEqual({ wdh: 8 });
  });
  it('übernimmt auch das Band', () => {
    const e = eintrag({ vorschlag: vorschlagMit({ bandId: 'x' }), saetze: [satz(1, 5, { bandId: 'y' })] });
    expect(vorgabe(e, 2)).toEqual({ bandId: 'y', wdh: 7 });
  });
  it('nimmt ohne Wdh-Vorschlag die Wdh vom Satz davor, auch bei Zusatzsätzen', () => {
    expect(vorgabe(eintrag({ vorschlag: vorschlagMit({ wdh: [] }), saetze: [satz(1, 14)] }), 2)).toEqual({ wdh: 14 });
    expect(vorgabe(eintrag({ vorschlag: vorschlagMit({}), saetze: [satz(1, 8), satz(2, 6)] }), 3)).toEqual({ wdh: 6 });
  });
});

describe('fehlendes Feld', () => {
  it('Hanteln brauchen ein Gewicht, Körpergewicht nicht', () => {
    expect(fehlendesFeld(uebung(), { wdh: 6 }, 0)).toBe('kg');
    expect(fehlendesFeld(uebung(), { wdh: 6, kg: 0 }, 0)).toBe('kg');
    expect(fehlendesFeld(uebung(), { wdh: 6, kg: 5 }, 0)).toBeUndefined();
    expect(fehlendesFeld(uebung({ lasttyp: 'KG' }), { wdh: 6 }, 0)).toBeUndefined();
  });
  it('ein Band nur, wenn welche angelegt sind', () => {
    expect(fehlendesFeld(uebung({ lasttyp: 'BAND' }), { wdh: 6 }, 2)).toBe('band');
    expect(fehlendesFeld(uebung({ lasttyp: 'BAND' }), { wdh: 6 }, 0)).toBeUndefined();
  });
  it('Wdh immer', () => {
    expect(fehlendesFeld(uebung(), { kg: 5 }, 0)).toBe('wdh');
    expect(fehlendesFeld(uebung(), { kg: 5, wdh: 0 }, 0)).toBe('wdh');
  });
});

describe('Gewicht mit −/+', () => {
  const bestand = { stangeKg: 2, scheiben: [{ kg: 5, anzahl: 4 }, { kg: 2, anzahl: 4 }] }; // 2KH: 2, 6, 12, 16
  it('springt durch den Bestand, auch von einem fremden Gewicht aus', () => {
    expect(gewichtSchritt(bestand, '2KH', 6, 1)).toBe(12);
    expect(gewichtSchritt(bestand, '2KH', 14, 1)).toBe(16);
    expect(gewichtSchritt(bestand, '2KH', 14, -1)).toBe(12);
    expect(gewichtSchritt(bestand, '2KH', 48, -1)).toBe(16);
  });
  it('bleibt am Ende stehen', () => {
    expect(gewichtSchritt(bestand, '2KH', 16, 1)).toBeUndefined();
    expect(gewichtSchritt(bestand, '2KH', 2, -1)).toBeUndefined();
  });
  it('leeres Feld: + beginnt beim leichtesten, auch wenn es ein letztes Mal gab', () => {
    expect(gewichtSchritt(bestand, '2KH', undefined, 1)).toBe(2);
    expect(gewichtSchritt(bestand, '2KH', undefined, 1, 12)).toBe(2);
    expect(gewichtSchritt(bestand, '2KH', undefined, -1)).toBeUndefined();
    expect(gewichtSchritt(bestand, 'KG', undefined, 1)).toBe(2);
  });
  it('leeres Feld ohne Bestand: weiter vom letzten Mal aus', () => {
    expect(gewichtSchritt({ scheiben: [] }, '2KH', undefined, 1, 20)).toBe(20.5);
    expect(gewichtSchritt({ scheiben: [] }, '2KH', undefined, 1)).toBe(0.5);
  });
  it('ohne Bestand in 0,5er-Schritten', () => {
    expect(gewichtSchritt({ scheiben: [] }, '2KH', 20, 1)).toBe(20.5);
    expect(gewichtSchritt({ scheiben: [] }, '2KH', 0.5, -1)).toBeUndefined();
  });
  it('beim Körpergewicht geht es runter bis „ohne“', () => {
    expect(gewichtSchritt(bestand, 'KG', 0, 1)).toBe(2);
    expect(gewichtSchritt(bestand, 'KG', 2, -1)).toBe(0);
    expect(gewichtSchritt(bestand, 'KG', 0, -1)).toBeUndefined();
  });
});

describe('wo es weitergeht', () => {
  const fertig = (id: string, zeit = 1) => eintrag({ uebungId: id, saetze: [satz(1, 8), { ...satz(2, 8), zeit: `2027-01-04T17:${10 + zeit}:00.000Z` }] });
  const halb = (id: string) => eintrag({ uebungId: id, saetze: [satz(1, 8)] });
  const leer = (id: string) => eintrag({ uebungId: id });
  it('bei der angefangenen Übung', () => {
    expect(naechsteUebung(training([leer('a'), halb('b'), leer('c')]))).toBe('b');
  });
  it('nach einer fertigen bei der nächsten offenen, zuletzt wieder vorn', () => {
    expect(naechsteUebung(training([leer('a'), fertig('b'), leer('c')]))).toBe('c');
    expect(naechsteUebung(training([leer('a'), fertig('b')]))).toBe('a');
    expect(naechsteUebung(training([fertig('a'), eintrag({ uebungId: 'b', uebersprungen: true })]))).toBeUndefined();
  });
  it('„Nächste Übung“ führt zur nächsten offenen hinter dieser, auch wenn früher etwas offen blieb', () => {
    const t = training([leer('a'), fertig('b'), fertig('c'), halb('d')]);
    expect(uebungDanach(t, 'b')).toBe('d');
    expect(uebungDanach(t, 'd')).toBe('a');
    expect(uebungDanach(training([fertig('a'), fertig('b')]), 'b')).toBeUndefined();
    expect(uebungDanach(training([fertig('a'), halb('b')]), 'b')).toBeUndefined();
  });
  it('findet das zuletzt beendete Training', () => {
    const alt = training([], { id: 'alt', status: 'fertig', datum: '2027-01-02' });
    const neu = training([], { id: 'neu', status: 'fertig', datum: '2027-01-04', beginn: '2027-01-04T19:00:00.000Z' });
    const morgens = training([], { id: 'morgens', status: 'fertig', datum: '2027-01-04', beginn: '2027-01-04T07:00:00.000Z' });
    expect(letztesBeendete([neu, alt, morgens, training([], { id: 'l', datum: '2027-01-05' })])?.id).toBe('neu');
    expect(letztesBeendete([training([])])).toBeUndefined();
  });
  it('Pause nur, wenn danach noch etwas kommt', () => {
    expect(nochWasOffen(training([halb('a'), leer('b')]), 'a')).toBe(true);
    expect(nochWasOffen(training([fertig('a'), halb('b')]), 'b')).toBe(false);
    // Ein zusätzlicher Satz, wenn alles andere schon fertig ist oder eben noch nicht.
    expect(nochWasOffen(training([fertig('a'), fertig('b')]), 'b')).toBe(false);
    expect(nochWasOffen(training([halb('a'), fertig('b')]), 'b')).toBe(true);
  });
  it('zählt Sätze, übersprungene Übungen nur mit dem, was gemacht wurde', () => {
    expect(fortschritt(training([fertig('a'), halb('b'), leer('c')]))).toEqual({ gemacht: 3, gesamt: 6 });
    expect(fortschritt(training([fertig('a'), { ...halb('b'), uebersprungen: true }]))).toEqual({ gemacht: 3, gesamt: 3 });
    const extra = eintrag({ saetze: [satz(1, 8), satz(2, 8), satz(3, 8)] });
    expect(fortschritt(training([extra]))).toEqual({ gemacht: 2, gesamt: 2 });
  });
});

describe('vergessenes Training', () => {
  const abends = training([eintrag({ saetze: [{ ...satz(1, 8), zeit: '2027-01-04T22:50:00.000Z' }] })]);
  it('läuft über Mitternacht weiter und endet erst nach 3 Stunden', () => {
    expect(istVerwaist(abends, '2027-01-05', '2027-01-04T23:05:00.000Z')).toBe(false);
    expect(istVerwaist(abends, '2027-01-05', '2027-01-05T01:50:00.000Z')).toBe(false);
    expect(istVerwaist(abends, '2027-01-05', '2027-01-05T01:50:01.000Z')).toBe(true);
  });
  it('bleibt am selben Tag immer offen', () => {
    expect(istVerwaist(training([]), '2027-01-04', '2027-01-04T22:30:00.000Z')).toBe(false);
  });
  it('ohne Satz zählt der Start', () => {
    expect(istVerwaist(training([]), '2027-01-05', '2027-01-05T08:00:00.000Z')).toBe(true);
  });
  it('ein Training aus der Zukunft bleibt unberührt', () => {
    expect(istVerwaist(training([]), '2027-01-03', '2027-01-03T08:00:00.000Z')).toBe(false);
  });
});

describe('Texte', () => {
  it('fasst Sätze mit gleicher Last zusammen', () => {
    expect(saetzeText([satz(1, 8, { kg: 22.5, rir: 1 }), satz(2, 7, { kg: 22.5, rir: 4 })], [])).toBe('22,5 kg: 8 und 7 Wdh, RIR 1 und 4+');
    expect(saetzeText([satz(1, 8, { kg: 22.5 }), satz(2, 9, { kg: 20 })], [])).toBe('22,5 kg: 8 Wdh · 20 kg: 9 Wdh');
    expect(saetzeText([satz(1, 5, { bandId: 'x' })], [{ id: 'x', name: 'Rot', staerke: 1, archiviert: true }])).toBe('Band Rot: 5 Wdh');
    expect(saetzeText([satz(1, 5, { bandId: 'ohne' })], [])).toBe('ohne Band: 5 Wdh');
    expect(saetzeText([satz(1, 12)], [])).toBe('12 Wdh');
  });
  it('vergleicht mit dem letzten Mal', () => {
    const alt = [satz(1, 8, { kg: 20 }), satz(2, 7, { kg: 20 })];
    expect(vergleich([satz(1, 6, { kg: 22.5 })], alt)).toBe('+2,5 kg');
    expect(vergleich([satz(1, 6, { kg: 16 })], alt)).toBe('−4 kg');
    expect(vergleich([satz(1, 8, { kg: 20 }), satz(2, 8, { kg: 20 })], alt)).toBe('+1 Wdh');
    expect(vergleich([satz(1, 8, { kg: 20 })], alt)).toBe('−7 Wdh');
    expect(vergleich(alt, alt)).toBe('wie zuletzt');
    expect(vergleich([satz(1, 8, { bandId: 'x' })], [satz(1, 8, { bandId: 'y' })])).toBe('anderes Band');
    expect(vergleich(alt, undefined)).toBe('erstes Mal');
  });
  it('sagt beim ersten Mal, was zu tun ist', () => {
    expect(startHinweis(uebung(), ziel)).toBe('Nimm ein Gewicht, mit dem du 6 bis 8 schaffst und danach noch 2 bis 3 könntest.');
    expect(startHinweis(uebung({ lasttyp: 'BAND', bandRolle: 'hilfe' }), ziel)).toMatch(/^Nimm ein Band.*dickere\.$/);
    expect(startHinweis(uebung({ lasttyp: 'BAND', bandRolle: 'widerstand' }), ziel)).toMatch(/dünnere\.$/);
    expect(startHinweis(uebung({ lasttyp: 'KG' }), { saetze: 1, pauseSek: 1 })).toMatch(/so viele saubere/);
  });
});
