import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { datenLesen } from './backup.ts';
import { datenbankAnlegen, type Datenbank } from './datenbank.ts';
import { ergometerSpeichern, gewichtSpeichern, trainingLoeschen, trainingZurueckholen } from './tagebuch.ts';
import { volleDaten } from './testdaten.ts';

let db: Datenbank;
let nr = 0;
beforeEach(() => {
  nr += 1;
  db = datenbankAnlegen(`tagebuch-${nr}`);
});
afterEach(() => db.delete());

describe('Tagebuch speichern', () => {
  it('ein Wert pro Tag, ein zweiter ersetzt den ersten', async () => {
    await gewichtSpeichern(db, { datum: '2027-01-04', kg: 70 });
    await gewichtSpeichern(db, { datum: '2027-01-04', kg: 70.5 });
    expect(await db.gewichte.toArray()).toEqual([{ datum: '2027-01-04', kg: 70.5 }]);
  });
  it('dieselbe Ergometer-Kennung ergibt nur einen Eintrag, auch bei Doppeltipp', async () => {
    const eintrag = { id: 'e1', datum: '2027-01-06', minuten: 35 };
    await Promise.all([ergometerSpeichern(db, eintrag), ergometerSpeichern(db, eintrag)]);
    expect((await datenLesen(db)).ergometer).toEqual([eintrag]);
  });
  it('Training löschen und zurückholen ergibt denselben Stand', async () => {
    const training = volleDaten().trainings.find(({ status }) => status === 'fertig')!;
    await db.trainings.add(training);
    const weg = await trainingLoeschen(db, training.id);
    expect(await db.trainings.count()).toBe(0);
    await trainingZurueckholen(db, weg);
    expect(await db.trainings.toArray()).toEqual([training]);
  });
  it('ein laufendes Training wird nicht gelöscht', async () => {
    const training = { ...volleDaten().trainings[0]!, status: 'laufend' as const };
    await db.trainings.add(training);
    await expect(trainingLoeschen(db, training.id)).rejects.toThrow();
    expect(await db.trainings.count()).toBe(1);
  });
});
