import { describe, expect, it } from 'vitest';
import { startPlan, startUebungen } from './startplan.ts';

describe('Startplan (SPEC 4)', () => {
  const plan = startPlan();
  const uebungen = startUebungen();
  it('hat 21 Übungen, jede im Plan und jede bekannt', () => {
    const ids = uebungen.map(({ id }) => id);
    expect(new Set(ids).size).toBe(21);
    expect(new Set(plan.flatMap((tag) => tag.uebungen.map(({ uebungId }) => uebungId)))).toEqual(new Set(ids));
  });
  it('belegt jeden Wochentag genau einmal', () => {
    expect(plan.flatMap(({ wochentage }) => wochentage).sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });
  it('ergibt die direkten Sätze pro Woche', () => {
    const summe: Record<string, number> = {};
    for (const { uebungId, ziel } of plan.flatMap((tag) => tag.uebungen)) {
      const gruppe = uebungen.find(({ id }) => id === uebungId)!.muskelgruppe;
      summe[gruppe] = (summe[gruppe] ?? 0) + ziel.saetze;
    }
    expect(summe).toEqual({
      Brust: 7, Rücken: 8, Schultern: 8, 'Beine vorn': 4, 'Beine hinten': 2, Gesäß: 2, Waden: 2, Bizeps: 2, Trizeps: 4, Bauch: 4,
    });
  });
});
