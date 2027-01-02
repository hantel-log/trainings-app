import { describe, expect, it } from 'vitest';
import { dieseWoche, ergometerVorschlag, gewichtSchnitt, gewichtWeichtAb, offeneEinheiten, wochenBeginn } from './tagebuch.ts';
import type { PlanTag, Training } from './typen.ts';

const tag = (id: string, wochentage: number[], art: PlanTag['art'] = 'kraft'): PlanTag =>
  ({ id, name: id, art, wochentage, uebungen: art === 'kraft' ? [{ uebungId: 'x', ziel: { saetze: 2, pauseSek: 90 } }] : [] });
const plan = [tag('lower', [4]), tag('upper', [1]), tag('upper-b', [2]), tag('rad', [3], 'ergometer')];
const training = (planTagId: string, datum: string): Training =>
  ({ id: `${planTagId}-${datum}`, datum, planTagId, status: 'fertig', beginn: `${datum}T17:00:00.000Z`, uebungen: [] });
const namen = (heute: string, ...trainings: Training[]) => offeneEinheiten(plan, trainings, heute).map(({ id }) => id);

// 2027-01-04 ist ein Montag.
describe('offene Einheiten', () => {
  it('Wochenbeginn, auch über den Jahreswechsel', () => {
    expect(wochenBeginn('2027-01-04')).toBe('2027-01-04');
    expect(wochenBeginn('2027-01-10')).toBe('2027-01-04');
    expect(wochenBeginn('2027-01-01')).toBe('2026-12-28');
  });
  it('am Montag ist nichts offen', () => {
    expect(namen('2027-01-04')).toEqual([]);
  });
  it('am Freitag alle verpassten Krafttage in Wochenreihenfolge, ohne Ergometer und ohne heute', () => {
    expect(namen('2027-01-08')).toEqual(['upper', 'upper-b', 'lower']);
    expect(namen('2027-01-07')).toEqual(['upper', 'upper-b']);
  });
  it('gemacht zählt an jedem Tag der Woche, die Vorwoche nicht', () => {
    expect(namen('2027-01-08', training('upper', '2027-01-06'), training('lower', '2027-01-02'))).toEqual(['upper-b', 'lower']);
  });
  it('vorgezogene Einheit gilt als erledigt', () => {
    expect(dieseWoche([training('lower', '2027-01-04')], 'lower', '2027-01-07')).toBe(1);
    expect(namen('2027-01-09', training('lower', '2027-01-04'))).toEqual(['upper', 'upper-b']);
  });
});

describe('Ergometer', () => {
  const alle = (...daten: string[]) => daten.map((datum) => ({ datum, minuten: 35 }));
  const sechs = alle('2027-01-06', '2027-01-08', '2027-01-13', '2027-01-15', '2027-01-20', '2027-01-22');
  it('ohne Eintrag 35, danach der letzte nach Datum', () => {
    expect(ergometerVorschlag([], '2027-01-06')).toEqual({ minuten: 35 });
    expect(ergometerVorschlag([{ datum: '2027-01-08', minuten: 40 }, { datum: '2027-01-06', minuten: 30 }], '2027-01-13')).toEqual({ minuten: 40 });
  });
  it('45 erst nach 4 Wochen und mit 6 Einheiten darin', () => {
    expect(ergometerVorschlag(sechs, '2027-02-02')).toEqual({ minuten: 35 });
    expect(ergometerVorschlag(sechs, '2027-02-03')).toEqual({ minuten: 35, erhoehenAuf: 45 });
    expect(ergometerVorschlag(sechs.slice(0, 5), '2027-02-03')).toEqual({ minuten: 35 });
  });
  it('nach langer Pause und wenn schon 45 gefahren werden kein Vorschlag', () => {
    expect(ergometerVorschlag(sechs, '2027-04-01')).toEqual({ minuten: 35 });
    expect(ergometerVorschlag([...sechs, { datum: '2027-02-01', minuten: 45 }], '2027-02-03')).toEqual({ minuten: 45 });
  });
});

describe('Wiegen', () => {
  const werte = [{ datum: '2027-01-04', kg: 70 }, { datum: '2027-01-06', kg: 70.4 }, { datum: '2027-01-08', kg: 69.9 }];
  it('Schnitt aus heute und den 6 Tagen davor, mit Anzahl', () => {
    expect(gewichtSchnitt(werte, '2027-01-10')).toEqual({ kg: 70.1, anzahl: 3 });
    expect(gewichtSchnitt(werte, '2027-01-11')).toEqual({ kg: 70.2, anzahl: 2 });
    expect(gewichtSchnitt(werte, '2027-01-15')).toBeUndefined();
    expect(gewichtSchnitt(werte, '2027-01-07')).toEqual({ kg: 70.2, anzahl: 2 });
  });
  it('fragt ab mehr als 5 % Abweichung vom nächsten anderen Tag', () => {
    expect(gewichtWeichtAb(werte, '2027-01-09', 7)?.datum).toBe('2027-01-08');
    expect(gewichtWeichtAb(werte, '2027-01-09', 73)).toBeUndefined();
    expect(gewichtWeichtAb(werte, '2027-01-08', 74)?.datum).toBe('2027-01-06');
    expect(gewichtWeichtAb([], '2027-01-08', 7)).toBeUndefined();
    expect(gewichtWeichtAb([werte[0]!], '2027-01-04', 7)).toBeUndefined();
  });
});
