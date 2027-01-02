import { expect, test, type Page } from '@playwright/test';
import type { Design } from '../src/daten/modell.ts';
import { backupText, datenbankLesen, einspielen, mitDesign, mitLetztemMal } from './hilfe.ts';

// Alle Werte sind erfunden. 2027-01-04 ist ein Montag, 05.01. Lower, 06.01. Ergometer, 07.01. Upper B.
const uhr = (page: Page, zeit: string) => page.clock.setFixedTime(new Date(zeit));
const karte = (page: Page, name: string) => page.getByRole('region', { name, exact: true });
const heuteSeite = async (page: Page, zeit: string, design: Design = 'hell') => {
  await uhr(page, zeit);
  await einspielen(page, backupText(mitDesign({ ...mitLetztemMal(), gewichte: [], ergometer: [] }, design)));
  await page.goto('./#/heute');
};

test('offene Einheiten dieser Woche, am Montag keine', async ({ page }) => {
  await heuteSeite(page, '2027-01-07T12:00:00+01:00');
  const offen = karte(page, 'Noch offen');
  await expect(offen).toContainText('Lower');
  await expect(offen).not.toContainText('Upper');
  await uhr(page, '2027-01-11T12:00:00+01:00');
  await page.reload();
  await expect(karte(page, 'Gewicht')).toBeVisible();
  await expect(offen).toHaveCount(0);
});

test('offene Einheit starten, danach ist die Liste weg', async ({ page }) => {
  await heuteSeite(page, '2027-01-07T12:00:00+01:00');
  await page.getByRole('button', { name: 'Lower starten' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lower');
  await page.goto('./#/heute');
  await expect(karte(page, 'Training')).toContainText('Läuft');
  await expect(karte(page, 'Noch offen')).toHaveCount(0);
});

test('Gewicht eintragen, ändern, löschen, zurückholen, auch offline', async ({ page, context }) => {
  await heuteSeite(page, '2027-02-08T08:00:00+01:00');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  const gewicht = karte(page, 'Gewicht');
  await expect(gewicht).toContainText('noch kein Wert');
  await gewicht.getByLabel('Heute').fill('70,5');
  await gewicht.getByRole('button', { name: 'Speichern' }).dblclick();
  await expect(gewicht).toContainText('Heute: 70,5 kg');
  await expect(gewicht).toContainText('70,5 kg, aus 1 Wert');
  await gewicht.getByRole('button', { name: 'Ändern' }).first().click();
  await gewicht.getByLabel('Heute').fill('71.5');
  await gewicht.getByRole('button', { name: 'Speichern' }).click();
  await expect(gewicht).toContainText('Heute: 71,5 kg');
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(gewicht).toContainText('Heute: 70,5 kg');
  await gewicht.getByRole('button', { name: 'Ändern' }).first().click();
  await gewicht.getByRole('button', { name: 'Löschen' }).click();
  await expect(gewicht.getByLabel('Heute')).toHaveValue('');
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(gewicht).toContainText('Heute: 70,5 kg');
});

test('Tippfehler: die App fragt nach und speichert erst nach Ja; Unsinn wird nicht gespeichert', async ({ page }) => {
  await heuteSeite(page, '2027-02-08T08:00:00+01:00');
  const gewicht = karte(page, 'Gewicht');
  const speichern = gewicht.getByRole('button', { name: 'Speichern' });
  for (const falsch of ['', '0', 'abc']) {
    await gewicht.getByLabel('Heute').fill(falsch);
    await speichern.click();
    await expect(gewicht.getByRole('alert')).toBeVisible();
  }
  await gewicht.getByLabel('Heute').fill('70');
  await speichern.click();
  await expect(gewicht).toContainText('Heute: 70 kg');
  await uhr(page, '2027-02-10T08:00:00+01:00');
  await page.reload();
  await gewicht.getByLabel('Heute').fill('80');
  await speichern.click();
  await expect(gewicht.getByRole('alert')).toContainText('Stimmt 80 kg?');
  expect((await datenbankLesen(page)).gewichte).toHaveLength(1);
  await gewicht.getByRole('button', { name: 'Ja, speichern' }).click();
  await expect(gewicht).toContainText('Heute: 80 kg');
  await expect(gewicht).toContainText('aus 2 Werten');
});

test('Gewicht nachtragen und über Mitternacht nicht den falschen Tag treffen', async ({ page }) => {
  await heuteSeite(page, '2027-02-08T08:00:00+01:00');
  const gewicht = karte(page, 'Gewicht');
  await gewicht.getByText('Nachtragen und frühere Einträge').click();
  await gewicht.getByLabel('Tag', { exact: true }).fill('2027-02-05');
  await gewicht.getByLabel('Freitag, 5. Februar').fill('70');
  await gewicht.getByRole('button', { name: 'Speichern' }).click();
  await expect(gewicht).toContainText('Freitag, 5. Februar: 70 kg');
  await gewicht.getByLabel('Tag', { exact: true }).fill('2027-03-01');
  await expect(gewicht.getByRole('alert')).toContainText('bis heute');
  await gewicht.getByRole('button', { name: 'Zurück' }).click();
  await gewicht.getByLabel('Heute').fill('70,2');
  await gewicht.getByRole('button', { name: 'Speichern' }).click();
  // Die App lag im Hintergrund, inzwischen ist Dienstag.
  await uhr(page, '2027-02-09T08:00:00+01:00');
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByText('Dienstag, 9. Februar')).toBeVisible();
  await gewicht.getByLabel('Heute').fill('70,4');
  await gewicht.getByRole('button', { name: 'Speichern' }).click();
  await expect(gewicht).toContainText('Heute: 70,4 kg');
  expect((await datenbankLesen(page)).gewichte.map(({ datum, kg }) => [datum, kg])).toEqual(
    [['2027-02-05', 70], ['2027-02-08', 70.2], ['2027-02-09', 70.4]],
  );
});

test('Ergometer am Mittwoch: Vorgabe 35, ein Doppeltipp ergibt einen Eintrag', async ({ page }) => {
  await heuteSeite(page, '2027-01-06T18:00:00+01:00');
  const rad = karte(page, 'Ergometer');
  await expect(rad.getByLabel('Minuten')).toHaveValue('35');
  await rad.getByLabel('Puls (freiwillig)').fill('5');
  await rad.getByRole('button', { name: 'Erledigt' }).click();
  await expect(rad.getByRole('alert')).toBeVisible();
  await rad.getByLabel('Puls (freiwillig)').fill('130');
  await rad.getByRole('button', { name: 'Erledigt' }).dblclick();
  await expect(rad).toContainText('Erledigt: 35 Min · Puls 130');
  expect((await datenbankLesen(page)).ergometer).toHaveLength(1);
  await rad.getByRole('button', { name: 'Ändern' }).first().click();
  await rad.getByRole('button', { name: 'Löschen' }).click();
  await expect(rad.getByLabel('Minuten')).toBeVisible();
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(rad).toContainText('Erledigt: 35 Min');
});

test('Ergometer an anderen Tagen über den Reiter Training, auch nachträglich', async ({ page }) => {
  await heuteSeite(page, '2027-01-07T18:00:00+01:00');
  await expect(karte(page, 'Ergometer')).toHaveCount(0);
  await page.goto('./#/training');
  await page.getByRole('button', { name: /eintragen$/ }).click();
  const rad = karte(page, 'Ergometer');
  await rad.getByText('Nachtragen und frühere Einträge').click();
  await rad.getByLabel('Tag', { exact: true }).fill('2027-01-05');
  await rad.getByLabel('Minuten').fill('40');
  await rad.getByRole('button', { name: 'Erledigt' }).click();
  await expect(rad).toContainText('Erledigt: 40 Min');
  expect((await datenbankLesen(page)).ergometer).toMatchObject([{ datum: '2027-01-05', minuten: 40 }]);
});

test('45 Minuten nur als Hinweis, auch nach geleertem Feld speicherbar', async ({ page }) => {
  await uhr(page, '2027-02-10T18:00:00+01:00');
  const ergometer = ['13', '15', '20', '22', '27', '29'].map((t, i) => ({ id: `e-${i}`, datum: `2027-01-${t}`, minuten: 35 }));
  await einspielen(page, backupText({ ...mitLetztemMal(), gewichte: [], ergometer }));
  await page.goto('./#/heute');
  const rad = karte(page, 'Ergometer');
  await expect(rad).toContainText('Du kannst auf 45 Minuten erhöhen.');
  await expect(rad.getByLabel('Minuten')).toHaveValue('35');
  await rad.getByLabel('Minuten').fill('');
  await rad.getByRole('button', { name: '45 nehmen' }).click();
  await expect(rad.getByLabel('Minuten')).toHaveValue('45');
  await rad.getByRole('button', { name: 'Erledigt' }).click();
  await expect(rad).toContainText('Erledigt: 45 Min');
});

test('viele Tipps auf „Erledigt“ ergeben genau einen Eintrag mit den eingetippten Werten', async ({ page }) => {
  await heuteSeite(page, '2027-01-06T18:00:00+01:00');
  const rad = karte(page, 'Ergometer');
  await rad.getByLabel('Minuten').fill('41');
  await rad.getByLabel('Puls (freiwillig)').fill('130');
  await page.evaluate(() => new Promise<void>((fertig) => {
    const ende = performance.now() + 500;
    const tippen = () => {
      [...document.querySelectorAll('button')].find((k) => k.textContent === 'Erledigt')?.click();
      if (performance.now() < ende) setTimeout(tippen, 0);
      else fertig();
    };
    tippen();
  }));
  await expect(rad).toContainText('Erledigt: 41 Min');
  expect((await datenbankLesen(page)).ergometer).toMatchObject([{ minuten: 41, puls: 130 }]);
  expect((await datenbankLesen(page)).ergometer).toHaveLength(1);
});

test('alter Eintrag unten in der Liste: Das Formular kommt ins Bild', async ({ page }) => {
  await uhr(page, '2027-02-08T08:00:00+01:00');
  const gewichte = Array.from({ length: 10 }, (_, i) => ({ datum: `2027-01-${String(i + 11)}`, kg: 70 }));
  await einspielen(page, backupText({ ...mitLetztemMal(), gewichte, ergometer: [] }));
  await page.goto('./#/heute');
  const gewicht = karte(page, 'Gewicht');
  await gewicht.getByText('Nachtragen und frühere Einträge').click();
  await gewicht.getByRole('button', { name: 'Mo 11.01.' }).click();
  await expect(gewicht.getByLabel('Montag, 11. Januar')).toBeInViewport({ ratio: 1 });
  await expect(gewicht.getByLabel('Montag, 11. Januar')).toHaveValue('70');
});

test('beendetes Training löschen und zurückholen', async ({ page }) => {
  await heuteSeite(page, '2027-01-07T18:00:00+01:00');
  const vorher = (await datenbankLesen(page)).trainings;
  await page.goto('./#/training');
  await karte(page, 'Zuletzt').getByRole('button', { name: 'Öffnen' }).click();
  await page.getByRole('button', { name: 'Training löschen' }).click();
  await expect(page.getByText('Training gelöscht.')).toBeVisible();
  await expect(karte(page, 'Zuletzt')).toHaveCount(0);
  expect((await datenbankLesen(page)).trainings).toEqual([]);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(karte(page, 'Zuletzt')).toBeVisible();
  expect((await datenbankLesen(page)).trainings).toEqual(vorher);
});

for (const design of ['hell', 'dunkel'] as const) {
  test(`Heute passt ins Bild (${design})`, async ({ page }, info) => {
    const bild = async (name: string) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
      await page.screenshot({ path: `test-results/bilder/${info.project.name}-${design}-heute-${name}.png`, });
    };
    await heuteSeite(page, '2027-01-07T18:00:00+01:00', design);
    await page.getByRole('button', { name: 'OK' }).click();
    const gewicht = karte(page, 'Gewicht');
    await gewicht.getByLabel('Heute').fill('70,4');
    await gewicht.getByRole('button', { name: 'Speichern' }).click();
    await bild('krafttag');
    await gewicht.getByText('Nachtragen und frühere Einträge').click();
    await gewicht.getByLabel('Tag', { exact: true }).fill('2027-01-05');
    await expect(gewicht.getByLabel('Dienstag, 5. Januar')).toBeVisible();
    await bild('nachtragen');
    await uhr(page, '2027-01-08T18:00:00+01:00');
    await page.reload();
    await expect(karte(page, 'Ergometer')).toBeVisible();
    await bild('ergometer');
  });
}
