import { defineConfig, devices } from '@playwright/test';

// Wie auf GitHub Pages: fertige App in einem Unterordner.
const ADRESSE = 'http://localhost:4173/trainings-app/';

const handy = (width: number, height: number) => ({
  ...devices['Pixel 7'],
  channel: 'chromium',
  viewport: { width, height },
  locale: 'de-DE',
  timezoneId: 'Europe/Berlin',
});

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL: ADRESSE, trace: 'retain-on-failure' },
  projects: [
    { name: '360x800', use: handy(360, 800) },
    { name: '412x915', use: handy(412, 915) },
  ],
  webServer: {
    command: 'npm run build && npx vite preview --base /trainings-app/ --port 4173 --strictPort',
    url: ADRESSE,
    reuseExistingServer: false,
  },
});
