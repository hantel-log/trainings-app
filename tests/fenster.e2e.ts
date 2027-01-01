import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join, normalize } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { alsUpload, backupText, datenbankLesen, einspielen } from './hilfe.ts';

const merken = (page: Page) => page.evaluate(() => void Object.assign(window, { nichtNeuGeladen: true }));
const gemerkt = (page: Page) => page.evaluate(() => 'nichtNeuGeladen' in window);

/** Eine Seite derselben Adresse, auf der die App nicht läuft. */
const OHNE_APP = './icons/icon-192.png';

test('Einspielen: das andere Fenster bekommt einen Hinweis und die neuen Daten', async ({ page, context }) => {
  const anderes = await context.newPage();
  await anderes.goto('./#/hanteln');
  await expect(anderes.getByLabel('Leere Stange')).toHaveValue('');
  await merken(anderes);
  await einspielen(page, backupText());
  await expect(anderes.getByText('In einem anderen Fenster wurde ein Backup eingespielt.')).toBeVisible();
  await expect(anderes.getByLabel('Leere Stange')).toHaveValue('3');
  expect(await gemerkt(anderes)).toBe(true);
});

test('Einspielen hängt nicht, wenn ein anderes Fenster blockiert', async ({ page, context }) => {
  await page.goto('./#/backup');
  await page.locator('input[type=file]').setInputFiles(alsUpload(backupText()));
  await expect(page.getByRole('button', { name: 'Alles ersetzen' })).toBeVisible();
  const vorher = await datenbankLesen(page);

  const anderes = await context.newPage();
  await anderes.goto(OHNE_APP);
  await anderes.evaluate(
    () =>
      new Promise<void>((bereit) => {
        const oeffnen = indexedDB.open('trainings-app');
        oeffnen.onsuccess = () => {
          const tabelle = oeffnen.result.transaction('einstellungen', 'readwrite').objectStore('einstellungen');
          const festhalten = () => {
            const anfrage = tabelle.count();
            anfrage.onsuccess = () => {
              bereit();
              festhalten();
            };
          };
          festhalten();
        };
      }),
  );
  await page.getByRole('button', { name: 'Alles ersetzen' }).click();
  await expect(page.getByRole('alert')).toContainText('Ein anderes Fenster der App blockiert', { timeout: 12_000 });
  await anderes.close();
  await expect.poll(() => datenbankLesen(page)).toEqual(vorher);

  // Danach klappt es im zweiten Anlauf.
  await page.getByRole('button', { name: 'Alles ersetzen' }).click();
  await expect(page.getByText('Backup eingespielt.')).toBeVisible();
});

test('Datenbank-Update: altes Fenster macht Platz und bittet um Neuladen', async ({ page, context }) => {
  await page.goto('./#/training');
  await expect(page.getByRole('heading', { name: 'Upper A' })).toBeVisible();
  const anderes = await context.newPage();
  await anderes.goto(OHNE_APP);
  const ergebnis = await anderes.evaluate(
    () =>
      new Promise<string>((fertig) => {
        const oeffnen = indexedDB.open('trainings-app', 30);
        oeffnen.onsuccess = () => fertig('offen');
        oeffnen.onerror = () => fertig('fehler');
      }),
  );
  expect(ergebnis).toBe('offen');
  await expect(page.getByRole('heading', { name: 'Bitte neu laden' })).toBeVisible();
});

test('Datenbank-Update: blockierendes Fenster wird gemeldet, danach geht es weiter', async ({ page, context }) => {
  const anderes = await context.newPage();
  await anderes.goto(OHNE_APP);
  await anderes.evaluate(
    () =>
      new Promise<void>((offen) => {
        const oeffnen = indexedDB.open('trainings-app', 5);
        oeffnen.onsuccess = () => offen();
      }),
  );
  await page.goto('./');
  await expect(page.getByRole('heading', { name: 'Die App ist noch woanders offen' })).toBeVisible();
  await anderes.close();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Heute');
});

test('App-Update: nur das Fenster mit dem Tipp lädt neu, Daten bleiben', async ({ browser }, info) => {
  // Eigener Server, damit sich die neue Version einspielen lässt.
  const typen: Record<string, string> = {
    '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml',
    '.webmanifest': 'application/manifest+json',
  };
  let zusatz = '';
  const server = createServer((anfrage, antwort) => {
    const pfad = normalize(new URL(anfrage.url ?? '/', 'http://localhost').pathname.replace('/trainings-app/', '/'));
    const datei = join('dist', pfad.endsWith('\\') || pfad.endsWith('/') ? 'index.html' : pfad);
    readFile(datei).then(
      (inhalt) => {
        antwort.setHeader('content-type', typen[extname(datei)] ?? 'application/octet-stream');
        antwort.setHeader('cache-control', 'no-store');
        antwort.end(datei.endsWith('sw.js') ? inhalt.toString() + zusatz : inhalt);
      },
      () => antwort.writeHead(404).end(),
    );
  });
  await new Promise<void>((bereit) => void server.listen(0, 'localhost', bereit));
  const baseURL = `http://localhost:${(server.address() as AddressInfo).port}/trainings-app/`;
  const context = await browser.newContext({ ...info.project.use, baseURL });
  try {
    const [a, b] = [await context.newPage(), await context.newPage()];
    await a.goto('./');
    await a.evaluate(() => navigator.serviceWorker.ready);
    await einspielen(a, backupText());
    await a.reload();
    await b.goto('./#/hanteln');
    await expect(b.getByLabel('Leere Stange')).toHaveValue('3');
    const vorher = await datenbankLesen(a);
    await Promise.all([merken(a), merken(b)]);

    zusatz = '\n// neue Version';
    await a.evaluate(async () => (await navigator.serviceWorker.ready).update());
    await expect(a.getByText('Es gibt eine neue Version.')).toBeVisible();
    await a.getByRole('button', { name: 'Neu laden' }).click();
    await expect.poll(() => gemerkt(a).catch(() => true)).toBe(false);
    await expect(a.getByRole('heading', { level: 1 })).toHaveText('Backup');
    await expect(b.getByText('In einem anderen Fenster wurde die neue Version geladen.')).toBeVisible();
    expect(await gemerkt(b)).toBe(true);
    expect(await datenbankLesen(a)).toEqual(vorher);
  } finally {
    await context.close();
    server.close();
  }
});
