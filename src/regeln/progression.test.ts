import { describe, expect, it } from 'vitest';
import { plusTage } from './datum.ts';
import { vorschlag, zielRir } from './progression.ts';
import { anfrage, bestand, kh, LEER, saetze, SPEC_BESTAND } from './testhilfe.ts';
import type { Bestand, VerlaufEintrag } from './typen.ts';

const HEUTE = '2027-01-08';
const LETZTES = '2027-01-04';
const MIT_31 = bestand(20, [5, 1], [0.5, 1]); // 20, 21, 30, 31
const MIT_25 = bestand(20, [1.25, 1], [2.5, 1]); // 20, 22,5, 25, 27,5
const MIT_9 = bestand(7, [0.5, 1], [1, 1]); // 7, 8, 9, 10
const MIT_10_5 = bestand(8, [1.25, 1]); // 8, 10,5
const DREIER = bestand(24, [1.5, 2]); // 24, 27, 30
const MIT_4_5 = bestand(4.5, [0.75, 1]); // 4,5, 6

const einmal = (lo: number, hi: number, kg: number, text: string, b: Bestand) =>
  vorschlag(anfrage(lo, hi, [kh(LETZTES, kg, text)], HEUTE, { bestand: b }));

describe('Pflicht-Testfälle (SPEC 5.7)', () => {
  it.each([
    [6, 8, 30, '8@1 8@1', MIT_31, 'R4', 31, [6, 6]],
    [6, 8, 30, '8@1 8@0', MIT_31, 'R7', 30, [8, 8]],
    [6, 8, 22.5, '8@1 8@1', MIT_25, 'R7', 22.5, [9, 9]],
    [6, 8, 22.5, '10@1 10@1', MIT_25, 'R4', 25, [6, 6]],
    [6, 8, 22.5, '8@3 8@3', MIT_25, 'R4', 25, [6, 6]],
    [10, 12, 8, '12@2 12@2', MIT_9, 'R7', 8, [13, 13]],
    [10, 12, 8, '15@1 15@1', MIT_10_5, 'R7', 8, [16, 16]],
    [10, 12, 8, '22@1 23@1', MIT_10_5, 'R7', 8, [23, 23]],
    [10, 12, 8, '23@1 23@1', MIT_10_5, 'R4', 10.5, [10, 10]],
    [6, 8, 30, '8@1', MIT_31, 'R3', 30, [8, 6]],
  ])('%i–%i, %d kg, %s', (lo, hi, kg, text, b, regel, neu, wdh) => {
    expect(einmal(lo, hi, kg, text, b)).toMatchObject({ regel, kg: neu, wdh });
  });
  it('sagt beim zu großen Sprung, warum', () => {
    expect(einmal(10, 12, 8, '15@1 15@1', MIT_10_5).begruendung).toMatch(/31 %.*23 Wdh/);
  });
  it('letztes Training vor 15 Tagen: R1', () => {
    const v = vorschlag(anfrage(6, 8, [kh('2027-01-04', 30, '8@1 8@1')], '2027-01-19', { bestand: DREIER }));
    expect(v.regel).toBe('R1');
  });
});

describe('R0, R3 und Grenzwerte', () => {
  it('R0 ohne Verlauf und bei nur leeren Trainings', () => {
    const v = vorschlag(anfrage(6, 8, [{ datum: LETZTES, saetze: [] }], HEUTE, { bestand: DREIER }));
    expect(v).toMatchObject({ regel: 'R0', wdh: [6, 6] });
    expect(v.kg).toBeUndefined();
  });
  it('R3, wenn ein Satz leichter war', () => {
    const verlauf = [{ datum: LETZTES, saetze: [...saetze('8@1', { kg: 30 }), { ...saetze('10@1', { kg: 27 })[0]!, nr: 2 }] }];
    expect(vorschlag(anfrage(6, 8, verlauf, HEUTE, { bestand: DREIER }))).toMatchObject({ regel: 'R3', kg: 30, wdh: [8, 6] });
  });
  it('wertet nur die ersten n Sätze', () => {
    expect(einmal(6, 8, 30, '8@1 8@1 3@0', MIT_31).regel).toBe('R4');
  });
  it('rechnet fehlendes RIR als RIR 1', () => {
    expect(einmal(6, 8, 30, '8 8', MIT_31).regel).toBe('R4');
    expect(einmal(6, 8, 30, '8 7', MIT_31)).toMatchObject({ regel: 'R7', wdh: [8, 8] });
  });
  it('zählt RIR 4+ wie 3', () => {
    expect(einmal(6, 8, 22.5, '8@4 8@4', MIT_25).regel).toBe('R4');
    expect(einmal(10, 12, 8, '12@4 12@4', MIT_9).regel).toBe('R7');
  });
  it.each([[13, 'R7'], [14, 'R1'], [27, 'R1'], [28, 'R1']])('%i Tage', (tage, regel) => {
    const v = vorschlag(anfrage(6, 8, [kh(LETZTES, 30, '7@1 7@1')], plusTage(LETZTES, tage), { bestand: DREIER }));
    expect(v.regel).toBe(regel);
    if (regel === 'R1') expect(v.kg).toBe(tage < 28 ? 27 : 24);
  });
  it('steigert bei 40 kg nicht', () => {
    const schwer = bestand(2, [5, 3], [2, 2]);
    const v = einmal(6, 8, 40, '10@1 10@1', schwer);
    expect(v).toMatchObject({ regel: 'R7', kg: 40, wdh: [10, 10] });
    expect(v.hinweis).toMatch(/einarmig/);
    expect(einmal(6, 8, 40, '10@1 10@1', LEER)).toMatchObject({ regel: 'R7', kg: 40 });
  });
  it('behandelt das Ende der Scheiben wie 40 kg', () => {
    expect(einmal(6, 8, 23.5, '8@1 8@1', SPEC_BESTAND)).toMatchObject({ regel: 'R7', kg: 23.5, wdh: [9, 9] });
    expect(einmal(6, 8, 23.5, '10@1 10@1', SPEC_BESTAND).hinweis).toMatch(/langsamer/);
  });
  it('hört bei riesigem Sprung mit 25 Wdh auf', () => {
    const v = einmal(10, 12, 2, '25@2 25@2', SPEC_BESTAND);
    expect(v).toMatchObject({ regel: 'R7', kg: 2, wdh: [25, 25] });
    expect(v.hinweis).toMatch(/kleinere Scheiben/i);
  });
});

describe('R7', () => {
  it('geht nie unter die Wdh vom letzten Mal', () => {
    expect(einmal(6, 8, 22.5, '12@1 7@1', MIT_25)).toMatchObject({ regel: 'R7', wdh: [12, 8] });
  });
  it('hält nach RIR 0 die Wdh', () => {
    expect(einmal(6, 8, 22.5, '8@0 7@1', MIT_25).wdh).toEqual([8, 8]);
  });
});

describe('R5 Zu schwer', () => {
  const zweimal = (kg: number, text: string, b: Bestand) =>
    vorschlag(anfrage(6, 8, [kh('2027-01-01', kg, text), kh(LETZTES, kg, text)], HEUTE, { bestand: b }));
  it('geht eine Stufe runter', () => {
    expect(zweimal(30, '4@1 4@1', DREIER)).toMatchObject({ regel: 'R5', kg: 27, wdh: [6, 6] });
  });
  it('braucht zwei Trainings und keinen guten Satz', () => {
    expect(einmal(6, 8, 30, '4@1 4@1', DREIER).regel).toBe('R7');
    expect(zweimal(30, '5@1 4@1', DREIER).regel).toBe('R7');
  });
  it('bleibt beim Gewicht, wenn die Stufe zu groß wäre', () => {
    expect(zweimal(4.5, '4@1 3@1', SPEC_BESTAND)).toMatchObject({ regel: 'R5', kg: 4.5, wdh: [4, 3] });
  });
});

describe('R6 Entlasten und Rückkehr', () => {
  const viermal = (kg: number) =>
    ['2027-01-01', '2027-01-04', '2027-01-07', '2027-01-10'].map((d) => kh(d, kg, '7@1 7@1'));
  const frage = (verlauf: VerlaufEintrag[], heute = '2027-01-16') =>
    vorschlag(anfrage(6, 8, verlauf, heute, { bestand: DREIER }));

  it('entlastet nach 4 Trainings ohne Fortschritt', () => {
    expect(frage(viermal(30), '2027-01-13')).toMatchObject({ regel: 'R6', kg: 27, wdh: [6, 6] });
    expect(frage(viermal(30).slice(1), '2027-01-13').regel).toBe('R7');
  });
  it('kehrt danach direkt zurück, auch ohne hi', () => {
    const v = frage([...viermal(30), kh('2027-01-13', 27, '6@3 6@3', { regel: 'R6', kg: 27 })]);
    expect(v).toMatchObject({ regel: 'R2', kg: 30, wdh: [7, 7] });
  });
  it('gilt nur, wenn die Entlastung befolgt wurde', () => {
    expect(frage([...viermal(30), kh('2027-01-13', 30, '7@1 7@1', { regel: 'R6', kg: 27 })]).regel).toBe('R6');
  });
  it('entlastet ohne leichteres Gewicht über die Wdh, ohne Dauerschleife', () => {
    const verlauf = viermal(24);
    expect(frage(verlauf, '2027-01-13')).toMatchObject({ regel: 'R6', kg: 24, wdh: [5, 5] });
    verlauf.push(kh('2027-01-13', 24, '5@3 5@3', { regel: 'R6', kg: 24 }));
    expect(frage(verlauf)).toMatchObject({ regel: 'R2', kg: 24, wdh: [7, 7] });
    verlauf.push(kh('2027-01-16', 24, '7@1 7@1'));
    expect(frage(verlauf, '2027-01-19').regel).toBe('R7');
  });
  it('rechnet eine Pause direkt danach vom alten Gewicht', () => {
    const verlauf = [...viermal(30), kh('2027-01-13', 27, '6@3 6@3', { regel: 'R6', kg: 27 })];
    expect(frage(verlauf, '2027-01-28')).toMatchObject({ regel: 'R1', kg: 27, wdh: [6, 6] });
  });
});

/** Spielt Vorschläge nach: Das Gewicht wird befolgt, die Wdh gibt der Test vor. */
function nachspielen(
  lo: number, hi: number, b: Bestand, start: VerlaufEintrag, schritte: [tage: number, text: string][],
) {
  const verlauf = [start];
  const ergebnis: { regel: string; kg: number | undefined; wdh: number[] }[] = [];
  for (const [tage, text] of schritte) {
    const datum = plusTage(verlauf.at(-1)!.datum, tage);
    const v = vorschlag(anfrage(lo, hi, verlauf, datum, { bestand: b }));
    ergebnis.push({ regel: v.regel, kg: v.kg, wdh: v.wdh });
    verlauf.push(kh(datum, v.kg!, text, { regel: v.regel, ...(v.kg === undefined ? {} : { kg: v.kg }) }));
  }
  return ergebnis;
}

describe('Pause und Rückweg', () => {
  it('lange Pause: 30 → 24 → 27 → 30', () => {
    const e = nachspielen(6, 8, DREIER, kh(LETZTES, 30, '8@1 7@1'), [[28, '10@1 10@1'], [4, '10@1 10@1'], [4, '7@1 7@1']]);
    expect(e.map((x) => [x.regel, x.kg])).toEqual([['R1', 24], ['R2', 27], ['R2', 30]]);
    expect(e.map((x) => x.wdh)).toEqual([[6, 6], [6, 6], [8, 7]]);
  });
  it('kurze Pause: 30 → 27 → 30', () => {
    const e = nachspielen(6, 8, DREIER, kh(LETZTES, 30, '8@1 7@1'), [[15, '10@1 10@1'], [4, '7@1 7@1'], [4, '7@1 7@1']]);
    expect(e.map((x) => [x.regel, x.kg])).toEqual([['R1', 27], ['R2', 30], ['R7', 30]]);
  });
  it('8@1 löst noch keine Rückkehr aus, R7 geht bis hi + 2', () => {
    const e = nachspielen(6, 8, DREIER, kh(LETZTES, 30, '8@1 7@1'), [[15, '8@1 8@1'], [4, '9@1 9@1'], [4, '10@1 10@1'], [4, '8@1 8@1']]);
    expect(e.map((x) => [x.regel, x.kg, x.wdh])).toEqual([
      ['R1', 27, [6, 6]], ['R7', 27, [9, 9]], ['R7', 27, [10, 10]], ['R2', 30, [8, 7]],
    ]);
  });
  it.each([['14@1 14@1', 'R7', 4.5], ['12@3 12@3', 'R2', 6], ['12@3 14@1', 'R7', 4.5]])('4,5 → 6 kg mit %s', (text, regel, kg) => {
    const e = nachspielen(10, 12, MIT_4_5, kh(LETZTES, 6, '12@1 11@1'), [[30, text], [4, '10@1 10@1']]);
    expect(e[0]).toMatchObject({ regel: 'R1', kg: 4.5 });
    expect(e[1]).toMatchObject({ regel, kg });
  });
  it('R4 greift auf dem Rückweg weiter', () => {
    // 24, 25, 27, 28, 30, …: Von 27 auf 28 reichen 8 Wdh.
    const fein = bestand(24, [0.5, 1], [1.5, 2]);
    const e = nachspielen(6, 8, fein, kh(LETZTES, 30, '8@1 8@1'), [[15, '8@1 8@1'], [4, '8@3 8@3'], [4, '6@1 6@1']]);
    expect(e.map((x) => [x.regel, x.kg])).toEqual([['R1', 27], ['R4', 28], ['R2', 30]]);
  });
  it('zwei 15-Tage-Pausen: 30 → 27 → 27', () => {
    const e = nachspielen(6, 8, DREIER, kh(LETZTES, 30, '8@1 8@1'), [[15, '8@1 7@1'], [15, '8@1 7@1'], [15, '8@1 7@1']]);
    expect(e.map((x) => [x.regel, x.kg, x.wdh])).toEqual([['R1', 27, [6, 6]], ['R1', 27, [8, 7]], ['R1', 27, [8, 7]]]);
  });
  it('kurze, dann lange Pause rechnet weiter vom alten Gewicht', () => {
    const e = nachspielen(6, 8, DREIER, kh(LETZTES, 30, '8@1 8@1'), [[15, '8@1 8@1'], [28, '10@1 10@1'], [4, '10@1 10@1'], [4, '6@1 6@1']]);
    expect(e.map((x) => x.kg)).toEqual([27, 24, 27, 30]);
  });
  it('Seitheben 6 kg, 15-Tage-Pausen: 10 → 8 → 8 Wdh', () => {
    const e = nachspielen(10, 12, SPEC_BESTAND, kh(LETZTES, 6, '10@1 10@1'), [[15, '8@2 8@2'], [15, '8@2 8@2'], [4, '9@2 9@2']]);
    expect(e).toEqual([
      { regel: 'R1', kg: 6, wdh: [8, 8] }, { regel: 'R1', kg: 6, wdh: [8, 8] }, { regel: 'R7', kg: 6, wdh: [9, 9] },
    ]);
  });
  it('R5 beendet den Rückweg', () => {
    const stufen = bestand(24, [1.5, 3]); // 24, 27, 30, 33
    const schwach: [number, string][] = [[15, '4@1 4@1'], [4, '4@1 4@1'], [4, '4@1 4@1'], [4, '8@3 8@3'], [4, '8@1 8@1']];
    const e = nachspielen(6, 8, stufen, kh(LETZTES, 33, '8@1 8@1'), schwach);
    expect(e.map((x) => [x.regel, x.kg])).toEqual([['R1', 27], ['R7', 27], ['R7', 27], ['R5', 24], ['R7', 24]]);
    // 8@3 (eff 10) würde auf dem Rückweg reichen. Für R4 von 24 auf 27 kg braucht es 11.
  });
  it('zählt das Training nach der Pause nicht für R5', () => {
    const e = nachspielen(6, 8, DREIER, kh(LETZTES, 30, '8@1 8@1'), [[15, '4@1 4@1'], [4, '4@1 4@1'], [4, '4@1 4@1']]);
    expect(e.map((x) => x.regel)).toEqual(['R1', 'R7', 'R7']);
  });
});

describe('leerer Bestand', () => {
  const leer = (verlauf: VerlaufEintrag[], heute: string) => vorschlag(anfrage(6, 8, verlauf, heute));
  it('nennt keine neue Kilozahl', () => {
    const t = (tage: number, text = '7@1 7@1') => leer([kh(LETZTES, 22.5, text)], plusTage(LETZTES, tage));
    expect(t(15)).toMatchObject({ regel: 'R1', anweisung: 'etwa 10 % leichter als 22,5 kg', wdh: [6, 6] });
    expect(t(28)).toMatchObject({ regel: 'R1', anweisung: 'etwa 20 % leichter als 22,5 kg' });
    expect(t(4, '10@1 10@1')).toMatchObject({ regel: 'R4', anweisung: 'nächste Stufe über 22,5 kg' });
    for (const v of [t(15), t(28), t(4, '10@1 10@1')]) expect(v.kg).toBeUndefined();
  });
  it('R5 und R6 nennen nur die Richtung', () => {
    const mal = (n: number, text: string) => leer(Array.from({ length: n }, (_, i) => kh(plusTage('2027-01-01', i * 3), 22.5, text)), '2027-01-13');
    expect(mal(2, '4@1 4@1')).toMatchObject({ regel: 'R5', anweisung: 'eine Stufe leichter als 22,5 kg' });
    expect(mal(4, '7@1 7@1')).toMatchObject({ regel: 'R6', anweisung: 'etwa 10 % leichter als 22,5 kg' });
    expect(mal(2, '4@1 4@1').kg).toBeUndefined();
    expect(mal(4, '7@1 7@1').kg).toBeUndefined();
  });
  it('R7 geht bis hi + 2', () => {
    expect(leer([kh(LETZTES, 22.5, '9@1 9@1')], HEUTE)).toMatchObject({ regel: 'R7', kg: 22.5, wdh: [10, 10] });
  });
  it('kennt den Rückweg', () => {
    const lang = [kh('2027-01-01', 30, '8@1 8@1'), kh('2027-01-31', 24, '10@1 10@1')];
    expect(leer(lang, '2027-02-04')).toMatchObject({ regel: 'R2', anweisung: 'etwa 10 % leichter als 30 kg' });
    lang.push(kh('2027-02-04', 26.5, '10@1 10@1'));
    expect(leer(lang, '2027-02-08')).toMatchObject({ regel: 'R2', kg: 30 });
  });
  it('senkt bei einer zweiten Pause nicht weiter', () => {
    const v = leer([kh('2027-01-01', 30, '8@1 8@1'), kh('2027-01-16', 27.5, '8@1 8@1')], '2027-01-31');
    expect(v).toMatchObject({ regel: 'R1', kg: 27.5, wdh: [8, 8] });
  });
});

describe('Begründungen (SPEC 5.6)', () => {
  it('nennt bei R4 Datum, Sätze, Ziel und Erwartung', () => {
    expect(einmal(6, 8, 22.5, '10@1 10@1', MIT_25).begruendung).toBe(
      'Am 04.01. hast du 10 und 10 Wdh mit 22,5 kg geschafft, Ziel war 10. Mit 25 kg erwarte ich etwa 6.',
    );
  });
  it('nennt bei R7 den Sprung und das Ziel', () => {
    expect(einmal(6, 8, 22.5, '8@1 7@1', MIT_25).begruendung).toBe(
      'Letztes Mal 8 und 7 mit 22,5 kg. Der nächste Sprung ist 11 %, darum steigern wir erst bei 10 Wdh in beiden Sätzen.',
    );
  });
});

describe('Ziel-RIR', () => {
  it('ist in den ersten 14 Tagen 2 bis 3', () => {
    expect(zielRir(undefined, HEUTE)).toEqual([2, 3]);
    expect(zielRir('2027-01-01', '2027-01-14')).toEqual([2, 3]);
    expect(zielRir('2027-01-01', '2027-01-15')).toEqual([1, 2]);
  });
});

describe('Grundregel über viele Verläufe', () => {
  /** Erfundene Person mit schwankender Kraft und gelegentlichen Pausen. Befolgt jeden Vorschlag. */
  function leben(lo: number, hi: number, b: Bestand, saat: number) {
    let z = saat;
    const zufall = () => (z = (z * 48271) % 2147483647) / 2147483647;
    const verstoesse: string[] = [];
    const verlauf: VerlaufEintrag[] = [];
    let datum = '2027-01-01';
    let max = 14;
    let hoechstes = 0;
    let zuLeichtInFolge = 0;
    let laengsteSerie = 0;
    for (let i = 0; i < 80; i += 1) {
      const v = vorschlag(anfrage(lo, hi, verlauf, datum, { bestand: b }));
      const kg = v.kg ?? 9.5;
      const vorher = verlauf.at(-1)?.saetze[0]?.kg ?? kg;
      const melden = (was: string) => verstoesse.push(`${lo}–${hi}, Saat ${saat}, Training ${i}, ${v.regel}: ${was}`);
      if (/undefined|NaN|Infinity/.test(v.begruendung + v.anweisung)) melden(v.begruendung);
      if (!v.wdh.every((w) => Number.isInteger(w) && w >= 1 && w <= 30)) melden(`Wdh ${v.wdh.join()}`);
      if (['R1', 'R3', 'R5', 'R6', 'R7'].includes(v.regel) && kg > vorher) melden(`schwerer: ${vorher} → ${kg}`);
      if (v.regel === 'R2' && kg > hoechstes) melden(`höher als je zuvor: ${kg}`);
      hoechstes = Math.max(hoechstes, kg);

      zuLeichtInFolge = 30 * (max / kg - 1) > hi + 12 ? zuLeichtInFolge + 1 : 0;
      laengsteSerie = Math.max(laengsteSerie, zuLeichtInFolge);
      const kann = Math.max(1, Math.floor(30 * ((max * (0.97 + 0.06 * zufall())) / kg - 1)));
      const text = v.wdh.map((ziel) => `${Math.min(ziel, kann)}@${Math.min(4, Math.max(0, kann - ziel))}`).join(' ');
      verlauf.push(kh(datum, kg, text, { regel: v.regel, ...(v.kg === undefined ? {} : { kg: v.kg }) }));
      const wuerfel = zufall();
      const tage = wuerfel < 0.06 ? 30 : wuerfel < 0.12 ? 16 : 4;
      max *= tage === 4 ? 1.004 : tage === 16 ? 0.97 : 0.92;
      datum = plusTage(datum, tage);
    }
    return { verstoesse, laengsteSerie };
  }

  it.each([[6, 8], [8, 10], [10, 12]])('%i–%i: nie grundlos schwerer, hängt nicht fest', (lo, hi) => {
    const alle = Array.from({ length: 20 }, (_, i) => leben(lo, hi, SPEC_BESTAND, i + 1));
    expect(alle.flatMap(({ verstoesse }) => verstoesse)).toEqual([]);
    // Viel zu leicht (über 12 Wdh Reserve) höchstens 12 Trainings hintereinander.
    expect(Math.max(...alle.map(({ laengsteSerie }) => laengsteSerie))).toBeLessThanOrEqual(12);
  });
});
