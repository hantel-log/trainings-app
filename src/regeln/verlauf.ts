import type { Training, VerlaufEintrag } from './typen.ts';

/** Alle beendeten Trainings einer Übung, ältestes zuerst. Zwei am selben Tag bleiben in ihrer Reihenfolge. */
export function verlaufFuer(trainings: Training[], uebungId: string): VerlaufEintrag[] {
  return trainings
    .filter(({ status }) => status === 'fertig')
    .sort((a, b) => a.datum.localeCompare(b.datum) || a.beginn.localeCompare(b.beginn))
    .flatMap(({ datum, uebungen }) =>
      uebungen
        .filter((uebung) => uebung.uebungId === uebungId && uebung.saetze.length > 0)
        .map(({ saetze, vorschlag }) => ({ datum, saetze, ...(vorschlag ? { vorschlag } : {}) })),
    );
}
