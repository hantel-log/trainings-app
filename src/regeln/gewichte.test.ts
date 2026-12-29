import { describe, expect, it } from 'vitest';
import { einstellbareGewichte, erwarteteWdh, leichteresGewicht, steigerung } from './gewichte.ts';
import { LEER, SPEC_BESTAND } from './testhilfe.ts';

const SPEC_GEWICHTE = [2, 4.5, 6, 7, 8.5, 9.5, 11, 12, 13.5, 14.5, 16, 17, 18.5, 19.5, 21, 23.5];

describe('einstellbare Gewichte (SPEC 5.2)', () => {
  it('rechnet den Testfall', () => {
    expect(einstellbareGewichte(SPEC_BESTAND, '2KH')).toEqual(SPEC_GEWICHTE);
  });
  it('hat bei einer Hantel doppelt so viele Scheiben je Seite', () => {
    const b = { stangeKg: 2, scheiben: [{ kg: 5, anzahl: 4 }] };
    expect(einstellbareGewichte(b, '2KH')).toEqual([2, 12]);
    expect(einstellbareGewichte(b, '1KH')).toEqual([2, 12, 22]);
  });
  it('lässt überzählige Scheiben weg', () => {
    expect(einstellbareGewichte({ stangeKg: 2, scheiben: [{ kg: 5, anzahl: 7 }] }, '2KH')).toEqual([2, 12]);
  });
  it('schneidet bei 40 kg ab', () => {
    const g = einstellbareGewichte({ stangeKg: 2, scheiben: [{ kg: 5, anzahl: 20 }, { kg: 2, anzahl: 4 }] }, '2KH');
    expect(g.at(-1)).toBe(36);
    expect(einstellbareGewichte({ stangeKg: 0, scheiben: [{ kg: 5, anzahl: 20 }] }, '2KH').at(-1)).toBe(40);
  });
  it('gilt ohne Stange oder Scheiben als nicht eingetragen', () => {
    expect(einstellbareGewichte(LEER, '2KH')).toEqual([]);
    expect(einstellbareGewichte({ stangeKg: 2, scheiben: [{ kg: 5, anzahl: 0 }] }, '2KH')).toEqual([]);
    expect(einstellbareGewichte({ scheiben: [{ kg: 5, anzahl: 4 }] }, '2KH')).toEqual([]);
  });
});

describe('Ziel-Wdh vor dem Steigern (SPEC 5.3)', () => {
  it.each([
    [6, 8, 30, 31, 8, 6.7, false],
    [6, 8, 22.5, 25, 10, 5.9, false],
    [8, 10, 10, 11.5, 13, 7.3, false],
    [10, 12, 8, 9, 15, 9.9, false],
    [10, 12, 8, 10.5, 15, 4.0, true],
  ])('%i–%i, %d → %d', (lo, hi, w, plus, zielWdh, erwartet, zuGross) => {
    const s = steigerung(lo, hi, w, plus);
    expect(s.zielWdh).toBe(zielWdh);
    expect(erwarteteWdh(w, plus, zielWdh)).toBeCloseTo(erwartet, 1);
    expect(s.zuGross).toBe(zuGross);
  });
  it('verlangt bei zu großem Sprung mehr Wdh, höchstens 25', () => {
    expect(steigerung(10, 12, 8, 10.5)).toMatchObject({ schwelle: 23, machbar: true });
    expect(steigerung(10, 12, 2, 4.5)).toMatchObject({ schwelle: 25, machbar: false });
  });
  it('wertet genau lo − 1 nicht als zu groß', () => {
    // 12 → 13,5 kg ergibt bei 15 Wdh genau 9.
    expect(erwarteteWdh(12, 13.5, 14)).toBeCloseTo(9, 5);
    expect(steigerung(10, 12, 12, 13.5).zuGross).toBe(false);
  });
});

describe('leichter werden', () => {
  it.each([
    ['R1/R6, normal', 23.5, 0.9, 0.8, 21],
    ['90 % unter der Untergrenze, w⁻ passt', 12, 0.9, 0.8, 11],
    ['nichts passt', 6, 0.9, 0.8, 6],
    ['lange Pause', 6, 0.8, 0.7, 4.5],
    ['lange Pause, 80 % zu tief, w⁻ passt', 7, 0.8, 0.7, 6],
    ['schon das leichteste', 2, 0.9, 0.8, 2],
  ])('%s: %d kg', (_name, w, anteil, grenze, ergebnis) => {
    expect(leichteresGewicht(SPEC_GEWICHTE, w, anteil, grenze)).toBe(ergebnis);
  });
});
