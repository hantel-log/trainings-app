import { describe, expect, it } from 'vitest';
import { einstellbareGewichte } from './gewichte.ts';
import { vorschlag } from './progression.ts';
import { anfrage, kh, SPEC_BESTAND } from './testhilfe.ts';
import type { VerlaufEintrag } from './typen.ts';

/** Von Hand eingetippt, zum Beispiel eine Kettlebell: Das Gewicht steckt nicht im Bestand. */
const mitBestand = (verlauf: VerlaufEintrag[], heute = '2027-01-08') =>
  vorschlag(anfrage(6, 8, verlauf, heute, { bestand: SPEC_BESTAND }));
const stufen = einstellbareGewichte(SPEC_BESTAND, '2KH');

describe('Gewicht außerhalb des Bestands', () => {
  it('noch nicht geschafft: Das fremde Gewicht bleibt', () => {
    expect(stufen).not.toContain(22.7);
    expect(mitBestand([kh('2027-01-04', 22.7, '7@1 6@1')])).toMatchObject({ regel: 'R7', kg: 22.7 });
  });
  it('geschafft: weiter mit der nächsten Hantelstufe', () => {
    const ergebnis = mitBestand([kh('2027-01-04', 22.7, '10@2 10@2')]);
    expect(ergebnis.regel).toBe('R4');
    expect(ergebnis.kg).toBe(stufen.find((stufe) => stufe > 22.7));
  });
  it('schwerer als alles im Bestand: nie eine erfundene schwerere Stufe', () => {
    const ergebnis = mitBestand([kh('2027-01-04', 48, '8@2 8@2')]);
    expect(ergebnis.kg).toBeLessThanOrEqual(48);
    expect(ergebnis.wdh).toHaveLength(2);
  });
  it('nach langer Pause: leichter und einstellbar', () => {
    const ergebnis = mitBestand([kh('2027-01-04', 22.7, '8@1 8@1')], '2027-02-05');
    expect(ergebnis.regel).toBe('R1');
    expect(ergebnis.kg).toBeLessThan(22.7);
    expect(stufen).toContain(ergebnis.kg);
  });
  it('ohne Bestand: geschafft heißt nächste Stufe, ohne erfundene Zahl', () => {
    const ergebnis = vorschlag(anfrage(6, 8, [kh('2027-01-04', 16, '10@2 10@2')], '2027-01-08'));
    expect(ergebnis).toMatchObject({ regel: 'R4', anweisung: 'nächste Stufe über 16 kg' });
    expect(ergebnis.kg).toBeUndefined();
  });
});
