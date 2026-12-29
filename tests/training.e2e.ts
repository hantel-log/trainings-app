import { expect, test, type Page } from '@playwright/test';
import { alsUpload, backupText, datenbankLesen, einspielen, mitLetztemMal } from './hilfe.ts';

const uhr = (page: Page, zeit: string) => page.clock.install({ time: new Date(zeit) });
const karte = (page: Page, name: string) => page.getByRole('region', { name });
const rir = (page: Page, nr: number, wert: string) => page.getByRole('button', { name: `Satz ${nr} speichern mit RIR ${wert}` });
const kg = (page: Page) => page.getByLabel('kg je Hand', { exact: true });
const wdh = (page: Page) => page.getByLabel('Wdh', { exact: true });
/** Jeder RIR-Knopf liegt frei, nichts verdeckt ihn. */
const rirFrei = (page: Page) => page.evaluate(() => {
  const knoepfe = [...document.querySelectorAll('.satz-neu .rir-knopf')];
  return knoepfe.length === 5 && knoepfe.every((knopf) => {
    const { left, right, top, bottom } = knopf.getBoundingClientRect();
    return [top + 2, bottom - 2].every((y) => document.elementFromPoint((left + right) / 2, y) === knopf);
  });
});
const laufendes = async (page: Page) => (await datenbankLesen(page)).trainings.find(({ status }) => status === 'laufend');
/** Der Doppeltipp-Schutz sperrt kurz nach jedem Satz. */
const kurzWarten = (page: Page) => page.clock.fastForward(1000);

async function montagMitVerlauf(page: Page): Promise<void> {
  await uhr(page, '2027-01-11T18:00:00+01:00');
  await einspielen(page, backupText(mitLetztemMal()));
  await page.goto('./#/heute');
  await page.getByRole('button', { name: 'Starten' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Upper A');
}

test('ein Tipp auf RIR speichert den Satz wie vorgeschlagen und startet die Pause', async ({ page }) => {
  await montagMitVerlauf(page);
  await expect(karte(page, 'Schrägbankdrücken KH')).toContainText('Letztes Mal (04.01.): 21 kg: 7 und 6 Wdh, RIR 1 und 1');
  await expect(kg(page)).toHaveValue('21');
  await expect(wdh(page)).toHaveValue('8');
  await rir(page, 1, '1').click();
  await expect(page.getByRole('timer')).toContainText(/2:(30|29)/);
  await expect.poll(() => rirFrei(page)).toBe(true);
  const training = await laufendes(page);
  const [eintrag] = training!.uebungen;
  expect(eintrag!.saetze).toMatchObject([{ nr: 1, kg: 21, wdh: 8, rir: 1 }]);
  expect(eintrag!.vorschlag).toMatchObject({ kg: 21, wdh: [8, 7] });
});

test('doppelter Tipp speichert nur einen Satz, „Rückgängig“ holt die Werte zurück', async ({ page }) => {
  await montagMitVerlauf(page);
  await page.getByRole('button', { name: 'kg je Hand mehr' }).click();
  await expect(kg(page)).toHaveValue('22,5');
  // Stehende Uhr: Alle Tipps liegen sicher innerhalb der Sperrzeit, egal wie langsam der Rechner ist.
  await page.clock.setFixedTime(new Date('2027-01-11T18:05:00+01:00'));
  await rir(page, 1, '2').dblclick();
  await expect(page.getByRole('button', { name: 'Satz 1 ändern' })).toBeVisible();
  // Der nächste Satz steht an derselben Stelle. Auch dort darf der schnelle zweite Tipp nichts speichern.
  await rir(page, 2, '2').click({ timeout: 2000 });
  await page.getByRole('button', { name: 'Wdh weniger' }).click({ timeout: 2000 });
  await expect(wdh(page)).toHaveValue('7');
  expect((await laufendes(page))!.uebungen[0]!.saetze).toHaveLength(1);

  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(rir(page, 1, '2')).toBeVisible();
  await expect(kg(page)).toHaveValue('22,5');
  await expect(page.getByRole('timer')).toHaveCount(0);
  expect((await laufendes(page))!.uebungen[0]!.saetze).toHaveLength(0);
});

test('Satz 2 übernimmt das Gewicht aus Satz 1, eine eigene Änderung bleibt', async ({ page }) => {
  await montagMitVerlauf(page);
  await kg(page).fill('16,3');
  await rir(page, 1, '1').click();
  await expect(rir(page, 2, '1')).toBeVisible();
  await expect(kg(page)).toHaveValue('16,3');

  await kurzWarten(page);
  const satz1Aendern = async (wert: string) => {
    await page.getByRole('button', { name: 'Satz 1 ändern' }).click();
    const feld = page.getByRole('group', { name: 'Satz 1 ändern' });
    await feld.getByLabel('kg je Hand', { exact: true }).fill(wert);
    await feld.getByRole('button', { name: 'Speichern' }).click();
    await expect(feld).toHaveCount(0);
  };
  await satz1Aendern('18');
  await expect(kg(page)).toHaveValue('18');
  await page.getByRole('button', { name: 'kg je Hand weniger' }).click();
  await expect(kg(page)).toHaveValue('16,5');
  await satz1Aendern('24');
  await expect(kg(page)).toHaveValue('16,5');
});

test('nach dem Schließen geht es genau dort weiter', async ({ page, context }) => {
  await montagMitVerlauf(page);
  await rir(page, 1, '1').click();
  await expect(rir(page, 2, '1')).toBeVisible();
  await kurzWarten(page);
  await page.getByRole('button', { name: 'Wdh weniger' }).click();
  await expect(wdh(page)).toHaveValue('6');
  await page.close();

  const neu = await context.newPage();
  await uhr(neu, '2027-01-11T18:01:00+01:00');
  await neu.goto('./');
  await expect(karte(neu, 'Training')).toContainText('1 von 9 Sätzen');
  await expect(neu.getByRole('timer')).toContainText(/1:\d\d/);
  await neu.getByRole('link', { name: 'Fortsetzen' }).click();
  await expect(rir(neu, 2, '1')).toBeVisible();
  await expect(wdh(neu)).toHaveValue('6');
  await expect(kg(neu)).toHaveValue('21');
});

test('erstes Mal: Anleitung, Pflichtfeld und fremdes Gewicht', async ({ page }) => {
  await uhr(page, '2027-01-11T18:00:00+01:00');
  await page.goto('./');
  await page.getByRole('button', { name: 'Starten' }).click();
  await expect(page.getByRole('note', { name: 'Erstes Mal' })).toContainText('mit dem du 6 bis 8 schaffst und danach noch 2 bis 3 könntest');
  await expect(kg(page)).toHaveValue('');
  await rir(page, 1, '2').click();
  await expect(page.getByRole('alert')).toContainText('Trag zuerst dein Gewicht ein');
  await expect(kg(page)).toBeFocused();
  expect((await laufendes(page))!.uebungen[0]!.saetze).toHaveLength(0);
  await kg(page).fill('zwölf');
  await rir(page, 1, '2').click();
  expect((await laufendes(page))!.uebungen[0]!.saetze).toHaveLength(0);
  await kg(page).fill('48');
  await rir(page, 1, '2').click();
  await expect(page.getByRole('button', { name: 'Satz 1 ändern' })).toContainText('48 kg × 6');
});

// Jedes Handy hat eine andere Schrift. Mit einer breiten brechen die Texte öfter um.
for (const schrift of ['normal', 'Verdana, "DejaVu Sans"']) {
  test(`allererstes Training: RIR-Knöpfe liegen auch bei Klimmzügen mit Bändern und Timer frei (${schrift})`, async ({ page }) => {
    await uhr(page, '2027-01-11T18:00:00+01:00');
    // Bänder sind da, aber noch kein einziges Training.
    await einspielen(page, backupText({ ...mitLetztemMal(), trainings: [] }));
    await page.goto('./#/heute');
    if (schrift !== 'normal') await page.evaluate((name) => { document.body.style.fontFamily = name; }, schrift);
    await page.getByRole('button', { name: 'Starten' }).click();
    await expect(page.getByText('Das heißt RIR und speichert den Satz.')).toBeVisible();
    await kg(page).fill('16');
    await rir(page, 1, '2').click();
    await expect.poll(() => rirFrei(page)).toBe(true);
    await kurzWarten(page);
    await rir(page, 2, '2').click();
    const klimmzug = karte(page, 'Klimmzüge mit Band, Obergriff breit');
    await expect(klimmzug.getByRole('note')).toContainText('Im Zweifel das dickere.');
    await expect(page.getByRole('timer')).toBeVisible();
    await expect.poll(() => rirFrei(page)).toBe(true);
    await kurzWarten(page);
    // Ohne Band wird nicht gespeichert.
    await rir(page, 1, '2').click();
    await expect(page.getByText('Wähl zuerst dein Band.')).toBeVisible();
    await klimmzug.getByRole('button', { name: 'Blau' }).click();
    await page.clock.fastForward(160_000);
    await expect(page.getByText('Pause vorbei')).toBeVisible();
    await expect.poll(() => rirFrei(page)).toBe(true);
    await rir(page, 1, '2').click();
    await expect(klimmzug.getByRole('button', { name: 'Satz 1 ändern' })).toContainText('Band Blau × 4');
  });
}

test('ganzes Training offline: eintragen, neu laden, beenden, vergleichen', async ({ page, context }) => {
  await montagMitVerlauf(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  for (const nr of [1, 2, 1, 2, 1, 2]) {
    await rir(page, nr, '1').click();
    await expect(page.getByText(`Satz ${nr} gespeichert.`)).toBeVisible();
    await kurzWarten(page);
  }
  await page.reload();
  await expect(karte(page, 'Seitheben KH').getByRole('group', { name: 'Satz 1' })).toBeVisible();
  for (const nr of [1, 2, 1]) {
    await rir(page, nr, '1').click();
    await expect(page.getByText(`Satz ${nr} gespeichert.`)).toBeVisible();
    await kurzWarten(page);
  }
  await expect(page.getByText('9 von 9 Sätzen')).toBeVisible();
  // Nach dem letzten Satz braucht es keine Pause mehr.
  await expect(page.getByRole('timer')).toHaveCount(0);
  await page.getByRole('button', { name: 'Fertig' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Geschafft');
  const liste = karte(page, 'Zusammenfassung').getByRole('listitem');
  await expect(liste).toHaveCount(5);
  await expect(liste.first()).toContainText('+2 Wdh');

  const { trainings } = await datenbankLesen(page);
  expect(trainings).toHaveLength(2);
  expect(trainings.every(({ status }) => status === 'fertig')).toBe(true);
  await page.getByRole('button', { name: 'Doch weitermachen' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Upper A');
  await page.getByRole('button', { name: 'Fertig' }).click();
  await page.getByRole('link', { name: 'Zu Heute' }).click();
  await expect(karte(page, 'Training')).toContainText('Für heute erledigt.');
});

test('Pausenende ist ohne Ton und Vibration deutlich zu sehen', async ({ page }) => {
  await page.addInitScript(() => {
    navigator.vibrate = () => {
      document.title = 'vibriert';
      return true;
    };
  });
  await montagMitVerlauf(page);
  await page.goto('./#/einstellungen');
  for (const name of ['Ton', 'Vibration']) {
    await page.getByLabel(name).click();
    await expect(page.getByLabel(name)).not.toBeChecked();
  }
  await page.goto('./#/training');
  await rir(page, 1, '1').click();
  const timer = page.getByRole('timer');
  await page.getByRole('button', { name: '15 Sekunden mehr' }).click();
  await expect(timer).toContainText('2:4');
  await page.getByRole('button', { name: '15 Sekunden weniger' }).click();
  await expect(timer).toContainText('2:2');
  await page.clock.fastForward(100_000);
  await expect(timer).toContainText(/0:[45]\d/);
  await page.reload();
  await expect(timer).toContainText(/0:[345]\d/);
  await page.clock.fastForward(60_000);
  await expect(page.getByRole('alert')).toContainText('Pause vorbei');
  await expect(page.getByRole('alert')).toContainText('Satz 2: Schrägbankdrücken KH');
  await expect(page.locator('.pausen-rahmen')).toBeVisible();
  await expect.poll(() => rirFrei(page)).toBe(true);
  await expect(page).not.toHaveTitle('vibriert');
  // Bleibt stehen, bis man tippt, und verdeckt die Eingabe nicht.
  await page.clock.fastForward(60_000);
  await expect(page.getByRole('alert')).toBeVisible();
  await page.getByRole('button', { name: 'OK' }).click();
  await expect(page.locator('.pausen-rahmen')).toHaveCount(0);

  // Auf anderen Seiten verdeckt der Timer keine Meldung.
  await rir(page, 2, '1').click();
  await expect(timer).toBeVisible();
  await page.goto('./#/backup');
  await page.locator('input[type=file]').setInputFiles(alsUpload(backupText(mitLetztemMal())));
  await expect(timer).toBeVisible();
  await page.getByRole('button', { name: 'Alles ersetzen' }).click();
  await page.getByText('Backup eingespielt.').waitFor();
  await page.getByRole('button', { name: 'OK' }).click();
  await expect(timer).toHaveCount(0);
});

test('Pausenende vibriert, wenn es eingeschaltet ist, aber nur einmal', async ({ page }) => {
  await page.addInitScript(() => {
    let anzahl = 0;
    navigator.vibrate = () => {
      anzahl += 1;
      document.title = `vibriert ${anzahl}`;
      return true;
    };
  });
  await montagMitVerlauf(page);
  await rir(page, 1, '1').click();
  await expect(page.getByRole('timer')).toBeVisible();
  await page.clock.runFor(151_000);
  await expect(page).toHaveTitle('vibriert 1');
  await page.clock.runFor(5000);
  await expect(page).toHaveTitle('vibriert 1');
});

test('über Mitternacht bleibt das Datum vom Start, ein vergessenes Training schließt sich', async ({ page }) => {
  await uhr(page, '2027-01-11T23:50:00+01:00');
  await einspielen(page, backupText(mitLetztemMal()));
  await page.goto('./#/heute');
  await page.getByRole('button', { name: 'Starten' }).click();
  await rir(page, 1, '1').click();
  await expect(page.getByRole('button', { name: 'Satz 1 ändern' })).toBeVisible();
  await page.clock.fastForward('20:00');
  await page.reload();
  await expect.poll(() => rirFrei(page)).toBe(true);
  await expect(page.getByText('Montag, 11. Januar')).toBeVisible();
  await rir(page, 2, '1').click();
  // Nach dem letzten Satz klappt die Übung zu.
  await expect(karte(page, 'Schrägbankdrücken KH')).toContainText('✓ 2 Sätze');
  const training = await laufendes(page);
  expect(training?.datum).toBe('2027-01-11');
  expect(training?.uebungen[0]?.saetze).toHaveLength(2);

  await page.clock.fastForward('04:00:00');
  await page.reload();
  await expect(page.getByText('Dein Training vom 11.01. ist beendet.')).toBeVisible();
  const { trainings } = await datenbankLesen(page);
  expect(trainings.find(({ id }) => id !== 't-montag')).toMatchObject({ datum: '2027-01-11', status: 'fertig' });
});

test('Training ohne Satz hinterlässt nichts', async ({ page }) => {
  await montagMitVerlauf(page);
  await page.getByRole('button', { name: 'Training abbrechen' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Training');
  expect((await datenbankLesen(page)).trainings).toHaveLength(1);
});

test('Band wählen, tauschen, überspringen, Notiz, Satz löschen', async ({ page }) => {
  await montagMitVerlauf(page);
  const klimmzug = karte(page, 'Klimmzüge mit Band, Obergriff breit');
  await klimmzug.getByRole('button').first().click();
  await expect(klimmzug.getByRole('button', { name: 'Blau' })).toHaveAttribute('aria-pressed', 'true');
  await klimmzug.getByRole('button', { name: 'ohne Band' }).click();
  await rir(page, 1, '0').click();
  await expect(klimmzug.getByRole('button', { name: 'Satz 1 ändern' })).toContainText('ohne Band × 7');
  await kurzWarten(page);

  await klimmzug.getByRole('button', { name: 'Satz 1 ändern' }).click();
  await klimmzug.getByRole('button', { name: 'Löschen' }).click();
  await expect(klimmzug.getByRole('button', { name: 'Satz 1 ändern' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Rückgängig' }).click();
  await expect(klimmzug.getByRole('button', { name: 'Satz 1 ändern' })).toBeVisible();

  const bank = karte(page, 'Schrägbankdrücken KH');
  await bank.getByRole('button').first().click();
  await bank.getByText('Notiz, Pause, tauschen').click();
  await bank.getByLabel('Notiz').fill('Test-Notiz');
  await bank.getByRole('button', { name: 'Pause kürzer' }).click();
  await expect(bank.getByText('Pause 2:15')).toBeVisible();
  await bank.getByRole('button', { name: 'Heute tauschen' }).click();
  await expect(bank.getByRole('list', { name: 'Tauschen gegen' }).getByRole('button').first()).toContainText('Brust');
  await bank.getByRole('button', { name: /Flachbankdrücken/ }).click();
  await expect(karte(page, 'Flachbankdrücken KH').getByRole('note')).toBeVisible();
  await expect(bank).toHaveCount(0);

  const seit = karte(page, 'Seitheben KH');
  await seit.getByRole('button').first().click();
  await seit.getByText('Notiz, Pause, tauschen').click();
  await seit.getByRole('button', { name: 'Überspringen' }).click();
  await expect(seit).toContainText('übersprungen');
  const { uebungen, planTage } = await datenbankLesen(page);
  expect(uebungen.find(({ id }) => id === 'incline')?.notiz).toBe('Test-Notiz');
  expect(planTage.find(({ id }) => id === 'upper-a')?.uebungen[0]).toMatchObject({ uebungId: 'incline', ziel: { pauseSek: 135 } });
});

test('Bildschirm: nach App-Wechsel und Rückkehr wird das Wachhalten neu angefordert', async ({ page }) => {
  await page.addInitScript(() => {
    const zustand = { anfragen: 0, aktiv: 0 };
    Object.assign(window, { zustand });
    let loslassen: () => void = () => undefined;
    Object.defineProperty(navigator, 'wakeLock', {
      value: {
        request: () => {
          zustand.anfragen += 1;
          zustand.aktiv += 1;
          const sperre = { released: false, release: () => { loslassen(); return Promise.resolve(); } };
          loslassen = () => {
            if (!sperre.released) zustand.aktiv -= 1;
            sperre.released = true;
          };
          return Promise.resolve(sperre);
        },
      },
    });
    let sichtbar = 'visible';
    Object.defineProperty(document, 'visibilityState', { get: () => sichtbar });
    Object.assign(window, {
      wechseln: (neu: string) => {
        sichtbar = neu;
        // Android nimmt die Sperre beim Wegwechseln weg.
        if (neu === 'hidden') loslassen();
        document.dispatchEvent(new Event('visibilitychange'));
      },
    });
  });
  const zustand = () => page.evaluate(() => (window as unknown as { zustand: { anfragen: number; aktiv: number } }).zustand);
  const wechseln = (neu: string) => page.evaluate((wert) => (window as unknown as { wechseln: (w: string) => void }).wechseln(wert), neu);

  await montagMitVerlauf(page);
  await expect.poll(zustand).toEqual({ anfragen: 1, aktiv: 1 });
  await wechseln('hidden');
  await expect.poll(zustand).toEqual({ anfragen: 1, aktiv: 0 });
  await wechseln('visible');
  await expect.poll(zustand).toEqual({ anfragen: 2, aktiv: 1 });
  await page.goto('./#/heute');
  await expect.poll(async () => (await zustand()).aktiv).toBe(0);
});

test('Manifest ist dunkel wie die Leiste', async ({ request }) => {
  const manifest = (await (await request.get('./manifest.webmanifest')).json()) as Record<string, string>;
  expect(manifest).toMatchObject({ background_color: '#161a1f', theme_color: '#161a1f' });
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`laufendes Training passt ins Bild (${colorScheme})`, async ({ page }, info) => {
    const bild = async (name: string, ganz = false) => {
      expect(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth)).toBe(false);
      const normal = page.viewportSize()!;
      if (ganz) await page.setViewportSize({ width: normal.width, height: await page.evaluate(() => document.documentElement.scrollHeight) });
      await page.screenshot({ path: `test-results/bilder/${info.project.name}-${colorScheme}-lauf-${name}.png`, animations: 'disabled' });
      await page.setViewportSize(normal);
    };
    await page.emulateMedia({ colorScheme });
    await montagMitVerlauf(page);
    await page.getByRole('button', { name: 'OK' }).click();
    await rir(page, 1, '1').click();
    await expect(rir(page, 2, '1')).toBeVisible();
    await kurzWarten(page);
    await bild('gespeichert');
    await page.getByRole('button', { name: 'Rückgängig' }).waitFor({ state: 'detached', timeout: 10_000 });
    await bild('ganz', true);
    await page.clock.fastForward(160_000);
    await expect(page.getByText('Pause vorbei')).toBeVisible();
    await bild('pause-vorbei');
    await rir(page, 2, '1').click();
    await expect(karte(page, 'Klimmzüge mit Band, Obergriff breit').getByRole('group', { name: 'Satz 1' })).toBeVisible();
    await kurzWarten(page);
    await expect.poll(() => rirFrei(page)).toBe(true);
    await bild('band');
    await page.getByRole('button', { name: 'Fertig' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Geschafft');
    await expect(page.getByRole('button', { name: 'Rückgängig' })).toHaveCount(0);
    await bild('fertig');
    await page.goto('./#/training');
    await page.reload();
    await page.getByRole('button', { name: 'Lower starten' }).click();
    await expect(page.getByRole('note')).toBeVisible();
    await bild('erstes-mal');
    await page.goto('./#/heute');
    await expect(page.getByRole('link', { name: 'Fortsetzen' })).toBeVisible();
    await bild('heute');
  });
}
