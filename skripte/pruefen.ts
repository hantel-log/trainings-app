// npm run check: alle Prüfungen gleichzeitig, Ausgabe nacheinander.
import { spawn } from 'node:child_process';

const PRUEFUNGEN = [
  ['Typen', 'node_modules/typescript/bin/tsc', '--noEmit'],
  ['Lint', 'node_modules/eslint/bin/eslint.js', '.', '--max-warnings', '0'],
  ['Unit-Tests', 'node_modules/vitest/vitest.mjs', 'run'],
  ['Datenschutz', 'skripte/datenschutz.ts'],
] as const;

function ausfuehren([name, ...argumente]: readonly [string, ...string[]]): Promise<boolean> {
  return new Promise((fertig) => {
    let ausgabe = '';
    const prozess = spawn(process.execPath, argumente);
    prozess.stdout.on('data', (teil: Buffer) => (ausgabe += teil.toString()));
    prozess.stderr.on('data', (teil: Buffer) => (ausgabe += teil.toString()));
    const abschliessen = (ok: boolean) => {
      console.log(`${ok ? 'OK    ' : 'FEHLER'} ${name}\n${ausgabe}`);
      fertig(ok);
    };
    prozess.on('error', (fehler) => {
      ausgabe += fehler.message;
      abschliessen(false);
    });
    prozess.on('close', (code) => abschliessen(code === 0));
  });
}

const ergebnisse = await Promise.all(PRUEFUNGEN.map(ausfuehren));
process.exitCode = ergebnisse.every(Boolean) ? 0 : 1;
