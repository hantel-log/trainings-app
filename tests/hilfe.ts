import type { Page } from '@playwright/test';
import type { Daten, Design } from '../src/daten/modell.ts';
import { volleDaten } from '../src/daten/testdaten.ts';

export const backupText = (daten: unknown = volleDaten(), rest: object = {}): string =>
  JSON.stringify({
    format: 'trainings-app-backup', formatVersion: 2, appVersion: '0.0.0', erstellt: '2027-02-01T10:00:00.000Z', daten, ...rest,
  });

export const alsUpload = (text: string, name = 'backup.json') => ({ name, mimeType: 'application/json', buffer: Buffer.from(text) });

/** Liest die Datenbank direkt aus, ohne Umweg über die App. */
export const datenbankLesen = (page: Page): Promise<Daten> =>
  page.evaluate(async () => {
    const warten = <T>(anfrage: IDBRequest<T>) =>
      new Promise<T>((ja, nein) => {
        anfrage.onsuccess = () => ja(anfrage.result);
        anfrage.onerror = () => nein(new Error('Lesen fehlgeschlagen'));
      });
    const db = await warten(indexedDB.open('trainings-app'));
    const namen = [...db.objectStoreNames].filter((name) => name !== 'paket');
    const tx = db.transaction(namen);
    const tabellen = await Promise.all(namen.map(async (name) => [name, await warten(tx.objectStore(name).getAll())]));
    db.close();
    return Object.fromEntries(tabellen) as Daten;
  });

export async function einspielen(page: Page, text: string): Promise<void> {
  await page.goto('./#/backup');
  await page.locator('input[type=file]').setInputFiles(alsUpload(text));
  await page.getByRole('button', { name: 'Alles ersetzen' }).click();
  await page.getByText('Backup eingespielt.').waitFor();
}

/** Die App ist hell, bis man in den Einstellungen etwas anderes wählt. */
export const mitDesign = (daten: Daten, design: Design): Daten => ({
  ...daten, einstellungen: daten.einstellungen.map((e) => ({ ...e, design })),
});

export const ohneLaufendes = (daten: Daten): Daten => ({
  ...daten, trainings: daten.trainings.filter(({ status }) => status === 'fertig'),
});

/** Erfundener Stand: Upper A am Montag, 04.01.2027 fertig. Am 11.01. ist die Einheit wieder dran. */
export function mitLetztemMal(): Daten {
  const daten = volleDaten();
  const tag = daten.planTage.find(({ id }) => id === 'upper-a')!;
  const saetze = (kg: number | undefined, bandId: string | undefined, ...wdh: number[]) =>
    wdh.map((anzahl, i) => ({
      nr: i + 1, wdh: anzahl, rir: 1 as const, zeit: `2027-01-04T17:${String(i).padStart(2, '0')}:00.000Z`,
      ...(kg === undefined ? {} : { kg }), ...(bandId === undefined ? {} : { bandId }),
    }));
  const gemacht: Record<string, ReturnType<typeof saetze>> = {
    incline: saetze(21, undefined, 7, 6), pullA: saetze(undefined, 'b-2', 6, 5), row1: saetze(24, undefined, 9, 8),
    lateral: saetze(6, undefined, 12, 11), pushup: saetze(undefined, undefined, 15),
  };
  return {
    ...daten,
    trainings: [{
      id: 't-montag', datum: '2027-01-04', planTagId: 'upper-a', status: 'fertig',
      beginn: '2027-01-04T17:00:00.000Z', ende: '2027-01-04T18:00:00.000Z',
      uebungen: tag.uebungen.map(({ uebungId, ziel }) => ({ uebungId, ziel, saetze: gemacht[uebungId] ?? [] })),
    }],
  };
}
