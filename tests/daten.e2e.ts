import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { alleVorschlaege, volleDaten } from '../src/daten/testdaten.ts';
import { einstellbareGewichte } from '../src/regeln/gewichte.ts';
import { alsUpload, backupText, datenbankLesen, einspielen, ohneLaufendes } from './hilfe.ts';

const ueberschrift = (page: Page) => page.getByRole('heading', { level: 1 });

test('Hanteln: Gewichte erscheinen sofort und bleiben nach dem Neuladen', async ({ page }) => {
  await page.goto('./#/hanteln');
  await page.getByLabel('Leere Stange').fill('3,5');
  const plus = page.getByRole('button', { name: 'Eine 5 kg Scheibe mehr' });
  // Schnell getippt darf nichts verloren gehen.
  await plus.evaluate((knopf: HTMLButtonElement) => {
    for (let i = 0; i < 4; i += 1) knopf.click();
  });
  await expect(page.getByLabel('Anzahl Scheiben mit 5 kg')).toHaveValue('4');
  await page.getByLabel('Anzahl Scheiben mit 1,25 kg').fill('8');
  await page.getByLabel('Andere Größe in kg').fill('0.5');
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await page.getByLabel('Anzahl Scheiben mit 0,5 kg').fill('4');

  const bestand = { stangeKg: 3.5, scheiben: [{ kg: 0.5, anzahl: 4 }, { kg: 1.25, anzahl: 8 }, { kg: 5, anzahl: 4 }] };
  const pruefen = async () => {
    for (const [name, lasttyp] of [['Mit zwei Hanteln', '2KH'], ['Mit einer Hantel', '1KH']] as const) {
      const soll = einstellbareGewichte(bestand, lasttyp).map((kg) => String(kg).replace('.', ','));
      await expect(page.getByRole('region', { name }).getByRole('listitem')).toHaveText(soll);
    }
  };
  await pruefen();
  await page.reload();
  await pruefen();
  await expect(page.getByLabel('Leere Stange')).toHaveValue('3,5');
});

test('Hanteln: ungültige Eingabe wird gemeldet und ändert nichts', async ({ page }) => {
  await page.goto('./#/hanteln');
  const anzahl = page.getByLabel('Anzahl Scheiben mit 2 kg');
  await anzahl.fill('6');
  await anzahl.blur();
  await anzahl.focus();
  await anzahl.fill('');
  await anzahl.pressSequentially('100');
  await expect(page.getByRole('alert')).toContainText('Nicht gespeichert');
  await expect
    .poll(async () => (await datenbankLesen(page)).einstellungen[0]?.scheiben.find(({ kg }) => kg === 2)?.anzahl)
    .toBe(6);
});

test('fehlgeschlagenes Speichern bleibt nicht still', async ({ page }) => {
  await page.goto('./#/baender');
  await expect(page.getByText('Noch kein Band angelegt.')).toBeVisible();
  await page.evaluate(() => {
    IDBObjectStore.prototype.add = () => {
      throw new DOMException('voll', 'QuotaExceededError');
    };
  });
  await page.getByLabel('Neues Band').fill('Test');
  await page.getByRole('button', { name: 'Hinzufügen' }).click();
  await expect(page.getByRole('alert')).toContainText('nicht gespeichert');
  await expect(page.getByLabel('Neues Band')).toHaveValue('Test');
});

test('Bänder: anlegen, umbenennen, sortieren, archivieren', async ({ page }) => {
  await page.goto('./#/baender');
  const namen = page.getByRole('list', { name: 'Bänder von dünn nach stark' }).getByRole('textbox');
  for (const [i, name] of ['Rot', 'Blau', 'Grün'].entries()) {
    await page.getByLabel('Neues Band').fill(name);
    await page.getByRole('button', { name: 'Hinzufügen' }).click();
    await expect(namen).toHaveCount(i + 1);
  }
  await page.getByRole('button', { name: 'Grün dünner einordnen' }).click();
  await expect(namen.nth(1)).toHaveValue('Grün');
  await namen.nth(0).fill('Gelb');
  await namen.nth(0).press('Enter');
  await expect(page.getByRole('button', { name: 'Gelb archivieren' })).toBeVisible();
  await namen.nth(0).fill('blau');
  await namen.nth(0).blur();
  await expect(page.getByRole('alert')).toContainText('gibt es schon');
  await expect(namen.nth(0)).toHaveValue('Gelb');

  await page.getByRole('button', { name: 'Gelb archivieren' }).click();
  await expect(namen).toHaveCount(2);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(namen).toHaveCount(3);
  await page.getByRole('button', { name: 'Gelb archivieren' }).click();
  await expect(page.getByRole('heading', { name: 'Archiviert' })).toBeVisible();
  expect((await datenbankLesen(page)).baender).toHaveLength(3);
});

test('Startplan kommt genau einmal', async ({ page }) => {
  await page.goto('./#/training');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText([
    'Upper A', 'Lower', 'Ergometer', 'Upper B', 'Schulter, Arme, Core', 'Pause',
  ]);
  // Läuft ein Training, zeigt die Seite dieses statt des Plans.
  await einspielen(page, backupText(ohneLaufendes(volleDaten())));
  const erwartet = await datenbankLesen(page);
  await page.goto('./#/training');
  await page.reload();
  await expect(page.getByText('Beinheben hängend')).toBeVisible();
  await expect(page.getByText('Crunch, Schrägbank')).toHaveCount(0);
  expect(await datenbankLesen(page)).toEqual(erwartet);
});

test('Backup: speichern, bestätigen, in leere App einspielen, vergleichen', async ({ page, browser }, info) => {
  await einspielen(page, backupText());
  await page.reload();
  const vorher = await datenbankLesen(page);
  const altesBackup = vorher.einstellungen[0]?.letztesBackup;
  expect(alleVorschlaege(vorher)).toEqual(alleVorschlaege(volleDaten()));

  const speichern = async () => {
    const download = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Datei speichern' }).click();
    const datei = await download;
    await expect(page.getByRole('heading', { name: 'Ist die Datei angekommen?' })).toBeVisible();
    return datei;
  };
  await speichern();
  await page.getByRole('button', { name: 'Nein' }).click();
  await expect(page.getByText('zählt es nicht als Backup')).toBeVisible();
  expect((await datenbankLesen(page)).einstellungen[0]?.letztesBackup).toBe(altesBackup);

  const datei = await speichern();
  expect(datei.suggestedFilename()).toMatch(/^trainings-app-backup-\d{4}-\d\d-\d\d\.json$/);
  const text = await readFile(await datei.path(), 'utf8');
  await page.getByRole('button', { name: 'Ja', exact: true }).click();
  await expect(page.getByText('Backup erledigt.')).toBeVisible();
  expect((await datenbankLesen(page)).einstellungen[0]?.letztesBackup).not.toBe(altesBackup);

  const leer = await browser.newContext({ ...info.project.use, baseURL: info.project.use.baseURL! });
  const neu = await leer.newPage();
  await neu.goto('./');
  await expect(ueberschrift(neu)).toHaveText('Heute');
  await einspielen(neu, text);
  await neu.reload();
  await expect(ueberschrift(neu)).toHaveText('Backup');
  const nachher = await datenbankLesen(neu);
  expect(nachher).toEqual(vorher);
  expect(alleVorschlaege(nachher)).toEqual(alleVorschlaege(volleDaten()));
  await leer.close();
});

for (const [name, text, meldung] of [
  ['leere', '', 'leer'],
  ['kaputte', backupText().slice(0, 4000), 'beschädigt'],
  ['fremde', '{"rezepte":[]}', 'kein Backup'],
  ['neuere', backupText({ anders: true }, { formatVersion: 99 }), 'neueren Version'],
] as const) {
  test(`Backup: ${name} Datei ändert nichts`, async ({ page }) => {
    await einspielen(page, backupText());
    const vorher = await datenbankLesen(page);
    await page.locator('input[type=file]').setInputFiles(alsUpload(text));
    await expect(page.getByRole('alert')).toContainText(meldung);
    await expect(page.getByRole('alert')).toContainText('unverändert');
    await expect(page.getByRole('button', { name: 'Alles ersetzen' })).toHaveCount(0);
    expect(await datenbankLesen(page)).toEqual(vorher);
  });
}

test('Backup: App beim Einspielen geschlossen, alter Stand bleibt', async ({ page, context }) => {
  await page.goto('./#/backup');
  await page.locator('input[type=file]').setInputFiles(alsUpload(backupText()));
  await expect(page.getByRole('button', { name: 'Alles ersetzen' })).toBeVisible();
  const vorher = await datenbankLesen(page);

  // Hält genau vor „gewichte“ an. Übungen, Plan und Trainings sind da schon überschrieben, aber nicht abgeschlossen.
  await page.evaluate(() => {
    const echt = Object.getOwnPropertyDescriptor(IDBObjectStore.prototype, 'add')!.value as IDBObjectStore['add'];
    IDBObjectStore.prototype.add = function (this: IDBObjectStore, ...werte: Parameters<IDBObjectStore['add']>) {
      if (this.name !== 'gewichte') return echt.apply(this, werte);
      const offenHalten = () => {
        const anfrage = this.count();
        anfrage.onsuccess = offenHalten;
      };
      const trainings = this.transaction.objectStore('trainings').count();
      trainings.onsuccess = () => {
        document.title = `halb:${trainings.result}`;
        offenHalten();
      };
      return {} as IDBRequest<IDBValidKey>;
    };
  });
  await page.getByRole('button', { name: 'Alles ersetzen' }).click();
  await expect(page).toHaveTitle(`halb:${volleDaten().trainings.length}`);
  await page.close();

  const neu = await context.newPage();
  await neu.goto('./#/training');
  await expect(neu.getByText('Crunch, Schrägbank')).toBeVisible();
  expect(await datenbankLesen(neu)).toEqual(vorher);
});

test('Hanteln und Backup gehen auch offline', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await page.goto('./#/hanteln');
  await page.getByLabel('Leere Stange').fill('3');
  await einspielen(page, backupText());
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Datei speichern' }).click();
  expect(JSON.parse(await readFile(await (await download).path(), 'utf8'))).toMatchObject({ format: 'trainings-app-backup' });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`gefüllte Ansichten passen ins Bild (${colorScheme})`, async ({ page }, info) => {
    const bild = async (name: string) => {
      const zuBreit = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
      expect(zuBreit).toBe(false);
      // So hoch wie die Seite, sonst liegt die Leiste mitten im Bild.
      const normal = page.viewportSize()!;
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      await page.setViewportSize({ width: normal.width, height });
      await page.screenshot({ path: `test-results/bilder/${info.project.name}-${colorScheme}-${name}.png` });
      await page.setViewportSize(normal);
    };
    await page.emulateMedia({ colorScheme });
    await page.goto('./#/backup');
    await page.locator('input[type=file]').setInputFiles(alsUpload(backupText()));
    await expect(page.getByRole('table')).toBeVisible();
    await bild('voll-einspielen');
    await page.getByRole('button', { name: 'Alles ersetzen' }).click();
    await page.getByText('Backup eingespielt.').waitFor();
    await page.getByRole('button', { name: 'OK' }).click();
    await page.getByRole('button', { name: 'Datei speichern' }).click();
    await expect(page.getByRole('button', { name: 'Ja', exact: true })).toBeVisible();
    await bild('voll-nachfrage');
    for (const seite of ['hanteln', 'baender', 'training', 'einstellungen', 'heute']) {
      await page.goto(`./#/${seite}`);
      await expect(page.locator('main section, main nav').first()).toBeVisible();
      await bild(`voll-${seite}`);
    }
  });
}
