import { expect, test, type Page } from '@playwright/test';

const SEITEN = [
  ['heute', 'Heute'], ['training', 'Training'], ['fortschritt', 'Fortschritt'], ['einstellungen', 'Einstellungen'],
  ['hanteln', 'Hanteln'], ['baender', 'Bänder'], ['backup', 'Backup'],
] as const;

const fehlerJeSeite = new WeakMap<Page, string[]>();

test.beforeEach(({ page }) => {
  const fehler: string[] = [];
  fehlerJeSeite.set(page, fehler);
  page.on('pageerror', (e) => fehler.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') fehler.push(m.text());
  });
});

test.afterEach(({ page }) => {
  expect(fehlerJeSeite.get(page)).toEqual([]);
});

test('zeigt nur die Reiter von Phase 1 und wechselt zwischen ihnen', async ({ page }) => {
  await page.goto('./');
  const leiste = page.getByRole('navigation');
  await expect(leiste.getByRole('link')).toHaveText(['Heute', 'Training', 'Fortschritt']);
  for (const name of ['Training', 'Fortschritt', 'Heute']) {
    await leiste.getByRole('link', { name }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
    await expect(leiste.getByRole('link', { name })).toHaveAttribute('aria-current', 'page');
  }
});

test('Zurück-Taste führt von den Einstellungen zu Heute', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('link', { name: 'Einstellungen' }).click();
  await expect(page.getByText('0.1.0')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Heute');
});

test('zeigt nach Mitternacht ohne Neustart den neuen Tag', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-04T23:50:00+01:00') });
  await page.goto('./');
  await expect(page.getByText('Montag, 4. Januar')).toBeVisible();
  await page.clock.setFixedTime(new Date('2027-01-05T00:10:00+01:00'));
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await expect(page.getByText('Dienstag, 5. Januar')).toBeVisible();
});

test('startet ohne Internet', async ({ page, context }) => {
  await page.goto('./');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Heute');
  await page.getByRole('link', { name: 'Einstellungen' }).click();
  await expect(page.getByText('Bereit')).toBeVisible();
});

test('verbietet Verbindungen nach außen', async ({ page }) => {
  await page.goto('./');
  const gesperrt = await page.evaluate(
    () =>
      new Promise<string>((fertig) => {
        document.addEventListener('securitypolicyviolation', (e) => fertig(e.effectiveDirective));
        fetch('https://example.org/').catch(() => undefined);
      }),
  );
  expect(gesperrt).toBe('connect-src');
  // Die Meldung darüber ist hier gewollt.
  fehlerJeSeite.get(page)?.splice(0);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`passt ins Bild (${colorScheme})`, async ({ page }, info) => {
    await page.emulateMedia({ colorScheme });
    for (const [seite, titel] of SEITEN) {
      await page.goto(`./#/${seite}`);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titel);
      const zuBreit = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(zuBreit).toBe(false);
      await page.screenshot({ path: `test-results/bilder/${info.project.name}-${colorScheme}-${seite}.png` });
    }
  });
}
