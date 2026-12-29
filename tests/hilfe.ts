import type { Page } from '@playwright/test';
import type { Daten } from '../src/daten/modell.ts';
import { volleDaten } from '../src/daten/testdaten.ts';

export const backupText = (daten: unknown = volleDaten(), rest: object = {}): string =>
  JSON.stringify({
    format: 'trainings-app-backup', formatVersion: 1, appVersion: '0.0.0', erstellt: '2027-02-01T10:00:00.000Z', daten, ...rest,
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
