import type { Datenbank } from './datenbank.ts';
import type { Ergometer, Gewicht } from './modell.ts';
import type { Training } from '../regeln/typen.ts';

/** Pro Tag ein Wert, ein neuer ersetzt den alten. */
export const gewichtSpeichern = async (db: Datenbank, wert: Gewicht): Promise<void> => {
  await db.gewichte.put(wert);
};
export const gewichtLoeschen = (db: Datenbank, datum: string): Promise<void> => db.gewichte.delete(datum);

export const ergometerSpeichern = async (db: Datenbank, eintrag: Ergometer): Promise<void> => {
  await db.ergometer.put(eintrag);
};
export const ergometerLoeschen = (db: Datenbank, id: string): Promise<void> => db.ergometer.delete(id);

/** Nur beendete Trainings. Gibt den Datensatz für „Rückgängig“ zurück. */
export const trainingLoeschen = (db: Datenbank, id: string): Promise<Training> =>
  db.transaction('rw', db.trainings, async () => {
    const training = await db.trainings.get(id);
    if (training?.status !== 'fertig') throw new Error('Nur ein beendetes Training lässt sich löschen');
    await db.trainings.delete(id);
    return training;
  });
export const trainingZurueckholen = async (db: Datenbank, training: Training): Promise<void> => {
  await db.trainings.add(training);
};
