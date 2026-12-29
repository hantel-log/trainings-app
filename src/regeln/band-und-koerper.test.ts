import { describe, expect, it } from 'vitest';
import { plusTage } from './datum.ts';
import { vorschlag } from './progression.ts';
import { anfrage, band, kh, saetze, SPEC_BESTAND } from './testhilfe.ts';
import type { Anfrage, Band, VerlaufEintrag } from './typen.ts';

const BAENDER: Band[] = [
  { id: 'duenn', name: 'Dünn', staerke: 1, archiviert: false },
  { id: 'mittel', name: 'Mittel', staerke: 2, archiviert: false },
  { id: 'dick', name: 'Dick', staerke: 3, archiviert: false },
];
const TAG = '2027-01-04';
const HILFE: Partial<Anfrage> = { uebung: { lasttyp: 'BAND', bandRolle: 'hilfe' }, baender: BAENDER };
const WIDERSTAND: Partial<Anfrage> = { uebung: { lasttyp: 'BAND', bandRolle: 'widerstand' }, baender: BAENDER };

const klimmzug = (verlauf: VerlaufEintrag[], heute = plusTage(verlauf.at(-1)!.datum, 3)) =>
  vorschlag(anfrage(4, 8, verlauf, heute, HILFE));
const pushdown = (verlauf: VerlaufEintrag[], heute = plusTage(verlauf.at(-1)!.datum, 3)) =>
  vorschlag(anfrage(10, 12, verlauf, heute, WIDERSTAND));

describe('Band als Hilfe', () => {
  it('startet ohne Vorgabe', () => {
    const v = vorschlag(anfrage(4, 8, [], TAG, HILFE));
    expect(v).toMatchObject({ regel: 'B0', wdh: [4, 4] });
    expect(v.bandId).toBeUndefined();
  });
  it('führt zu dünner, nach dem dünnsten zu ohne Band', () => {
    expect(klimmzug([band(TAG, 'dick', '8@1 8@1')])).toMatchObject({ regel: 'B4', bandId: 'mittel', wdh: [4, 4] });
    expect(klimmzug([band(TAG, 'mittel', '8@1 8@1')])).toMatchObject({ regel: 'B4', bandId: 'duenn' });
    expect(klimmzug([band(TAG, 'duenn', '8@1 8@1')])).toMatchObject({ regel: 'B4', bandId: 'ohne', anweisung: 'ohne Band' });
  });
  it('steigert nur mit echten Wdh', () => {
    expect(klimmzug([band(TAG, 'mittel', '6@3 6@3')])).toMatchObject({ regel: 'B6', bandId: 'mittel', wdh: [7, 7] });
    expect(klimmzug([band(TAG, 'mittel', '8@1 8@0')])).toMatchObject({ regel: 'B6', wdh: [8, 8] });
  });
  it('schlägt ohne Band mehr Wdh oder langsamer vor', () => {
    const v = klimmzug([band(TAG, 'ohne', '8@1 8@1')]);
    expect(v).toMatchObject({ regel: 'B6', bandId: 'ohne', wdh: [9, 9] });
    expect(v.hinweis).toMatch(/langsamer/);
  });
  it('schlägt am dicksten Band Negative vor, vor allem anderen außer der Pause', () => {
    const v = klimmzug([band(TAG, 'dick', '3@0 2@0')]);
    expect(v.regel).toBe('B2');
    expect(v.anweisung).toMatch(/3 bis 5 Negative/);
    expect(klimmzug([band(TAG, 'dick', '3@0 2@0'), band('2027-01-07', 'dick', '2@0 2@0')]).regel).toBe('B2');
    expect(klimmzug([band(TAG, 'dick', '3@0')]).regel).toBe('B2');
    expect(klimmzug([band(TAG, 'dick', '4@0 2@0')]).regel).toBe('B6');
  });
  it('geht nach zweimal zu schwer eine Stufe leichter', () => {
    const zweimal = (id: string) => klimmzug([band(TAG, id, '2@1 2@1'), band('2027-01-07', id, '2@1 2@1')]);
    expect(zweimal('mittel')).toMatchObject({ regel: 'B5', bandId: 'dick' });
    expect(zweimal('ohne')).toMatchObject({ regel: 'B5', bandId: 'duenn' });
    expect(klimmzug([band(TAG, 'mittel', '2@1 2@1')]).regel).toBe('B6');
  });
  it('nimmt bei zwei Bändern das erste', () => {
    const zwei = (a: string, b: string): VerlaufEintrag[] => [
      { datum: TAG, saetze: [...saetze('6@1', { bandId: a }), { ...saetze('8@1', { bandId: b })[0]!, nr: 2 }] },
    ];
    expect(klimmzug(zwei('mittel', 'dick'))).toMatchObject({ regel: 'B3', bandId: 'mittel', wdh: [6, 4] });
    expect(klimmzug(zwei('mittel', 'duenn')).regel).toBe('B6');
  });
  it('fordert fehlende Sätze', () => {
    expect(klimmzug([band(TAG, 'mittel', '8@1')])).toMatchObject({ regel: 'B3', bandId: 'mittel', wdh: [8, 4] });
  });
  it('kennt kurze und lange Pausen', () => {
    const v = [band(TAG, 'mittel', '8@1 8@1')];
    expect(klimmzug(v, plusTage(TAG, 13)).regel).toBe('B4');
    expect(klimmzug(v, plusTage(TAG, 14))).toMatchObject({ regel: 'B1', bandId: 'mittel', wdh: [4, 4] });
    expect(klimmzug(v, plusTage(TAG, 28))).toMatchObject({ regel: 'B1', bandId: 'dick', wdh: [4, 4] });
    expect(klimmzug([band(TAG, 'dick', '8@1 8@1')], plusTage(TAG, 28))).toMatchObject({ bandId: 'dick', wdh: [4, 4] });
  });
  it('wird bei mehreren Pausen nicht immer leichter', () => {
    const v = [band(TAG, 'duenn', '8@1 8@1'), band(plusTage(TAG, 28), 'mittel', '6@1 5@1')];
    expect(klimmzug(v, plusTage(TAG, 56))).toMatchObject({ regel: 'B1', bandId: 'mittel', wdh: [6, 5] });
    expect(klimmzug(v, plusTage(TAG, 43))).toMatchObject({ regel: 'B1', bandId: 'mittel', wdh: [6, 5] });
  });
  it('geht ohne angelegte Bänder nur in die Richtung', () => {
    const v = vorschlag(anfrage(4, 8, [{ datum: TAG, saetze: saetze('8@1 8@1') }], '2027-01-07', { ...HILFE, baender: [] }));
    expect(v).toMatchObject({ regel: 'B4', anweisung: 'nächst dünneres Band' });
    expect(v.bandId).toBeUndefined();
  });
});

describe('archivierte Bänder', () => {
  const mitArchiv = (weg: string, verlauf: VerlaufEintrag[], rest: Partial<Anfrage> = HILFE) =>
    vorschlag(anfrage(4, 8, verlauf, '2027-01-07', {
      ...rest, baender: BAENDER.map((b) => ({ ...b, archiviert: b.id === weg })),
    }));
  it('überspringt sie beim Steigern', () => {
    expect(mitArchiv('mittel', [band(TAG, 'dick', '8@1 8@1')])).toMatchObject({ regel: 'B4', bandId: 'duenn' });
  });
  it('ersetzt ein archiviertes Band durch das nächstleichtere', () => {
    const v = mitArchiv('mittel', [band(TAG, 'mittel', '6@1 6@1')]);
    expect(v).toMatchObject({ bandId: 'dick', wdh: [4, 4] });
    expect(v.begruendung).toMatch(/Mittel benutzt du nicht mehr/);
  });
  it('schlägt nie von selbst ein schwereres vor', () => {
    const v = mitArchiv('dick', [band(TAG, 'dick', '6@1 6@1')]);
    expect(v.bandId).toBeUndefined();
    expect(v.anweisung).toBe('Band selbst wählen');
  });
});

describe('Band als Widerstand', () => {
  it('führt zu stärker, nie zu dünner', () => {
    expect(pushdown([band(TAG, 'duenn', '12@1 12@1')])).toMatchObject({ regel: 'B4', bandId: 'mittel', wdh: [10, 10] });
  });
  it('schlägt am stärksten Band mehr Wdh oder langsamer vor', () => {
    const v = pushdown([band(TAG, 'dick', '12@1 12@1')]);
    expect(v).toMatchObject({ regel: 'B6', bandId: 'dick', wdh: [13, 13] });
    expect(v.hinweis).toMatch(/langsamer/);
  });
  it('wird bei zu schwer und langer Pause dünner', () => {
    expect(pushdown([band(TAG, 'mittel', '7@1 7@1'), band('2027-01-07', 'mittel', '7@1 7@1')])).toMatchObject({ regel: 'B5', bandId: 'duenn' });
    expect(pushdown([band(TAG, 'mittel', '12@1 12@1')], plusTage(TAG, 28))).toMatchObject({ regel: 'B1', bandId: 'duenn' });
  });
  it('kennt keine Negativen', () => {
    expect(pushdown([band(TAG, 'dick', '5@0 5@0')]).regel).toBe('B6');
  });
});

describe('Körpergewicht', () => {
  const KG: Partial<Anfrage> = { uebung: { lasttyp: 'KG' }, bestand: SPEC_BESTAND };
  const mit = (lo: number, hi: number, verlauf: VerlaufEintrag[], heute = '2027-01-08', rest: Partial<Anfrage> = {}) =>
    vorschlag(anfrage(lo, hi, verlauf, heute, { ...KG, ...rest }));
  const ohneKg = (datum: string, text: string): VerlaufEintrag => ({ datum, saetze: saetze(text) });
  const liegestuetz = (verlauf: VerlaufEintrag[], heute: string) =>
    vorschlag(anfrage(undefined, undefined, verlauf, heute, { ...KG, ziel: { saetze: 1, pauseSek: 90 } }));

  it('steigert mit Zusatzgewicht', () => {
    expect(mit(8, 12, [ohneKg(TAG, '12@1 12@1')])).toMatchObject({ regel: 'K3', kg: 2, wdh: [8, 8] });
    expect(mit(8, 12, [kh(TAG, 2, '12@1 12@1')])).toMatchObject({ regel: 'K3', kg: 4.5 });
    const leer = mit(8, 12, [ohneKg(TAG, '12@1 12@1')], '2027-01-08', { bestand: { scheiben: [] } });
    expect(leer).toMatchObject({ regel: 'K3', anweisung: 'kleinstes Zusatzgewicht oder schwerere Variante' });
    expect(leer.kg).toBeUndefined();
  });
  it('hält sonst und erhöht die Wdh', () => {
    expect(mit(8, 12, [ohneKg(TAG, '10@1 9@0')])).toMatchObject({ regel: 'K5', wdh: [11, 9] });
  });
  it('fordert fehlende Sätze', () => {
    expect(mit(8, 12, [ohneKg(TAG, '10@1')])).toMatchObject({ regel: 'K2', wdh: [10, 8] });
  });
  it('nimmt zu schweres Zusatzgewicht zurück', () => {
    const zweimal = (kg: number) => mit(8, 12, [kh('2027-01-01', kg, '5@1 5@1'), kh(TAG, kg, '5@1 5@1')]);
    expect(zweimal(4.5)).toMatchObject({ regel: 'K4', kg: 2 });
    expect(zweimal(2)).toMatchObject({ regel: 'K4', anweisung: 'ohne Zusatzgewicht' });
  });
  it('zieht nach einer Pause nur einmal 2 Wdh ab', () => {
    const v = [ohneKg(TAG, '12@1 10@1')];
    expect(mit(8, 12, v, plusTage(TAG, 15))).toMatchObject({ regel: 'K1', wdh: [10, 8] });
    v.push(ohneKg(plusTage(TAG, 15), '10@1 8@1'));
    expect(mit(8, 12, v, plusTage(TAG, 30))).toMatchObject({ regel: 'K1', wdh: [10, 8] });
  });
  it('ohne Bereich immer 1 Wdh mehr', () => {
    expect(liegestuetz([], TAG)).toMatchObject({ regel: 'K0', wdh: [] });
    expect(liegestuetz([ohneKg(TAG, '20@0')], '2027-01-08')).toMatchObject({ regel: 'K5', wdh: [21] });
    expect(liegestuetz([ohneKg(TAG, '20@0')], plusTage(TAG, 15))).toMatchObject({ regel: 'K1', wdh: [18] });
  });
});
