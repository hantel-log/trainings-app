// Bricht ab, wenn etwas Privates ins Repo oder in die fertige App geraten würde.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import {
  enthaeltEingebettetesBild,
  gefundeneBegriffe,
  istFremdesBild,
  istPrivat,
  sperrlisteLesen,
} from './datenschutz-regeln.ts';

const SPERRLISTE = 'private/sperrliste.txt';
const fehler: string[] = [];

const git = (...argumente: string[]) =>
  execFileSync('git', argumente, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

// Erfasste Dateien und alle, die beim nächsten „git add“ dazukämen.
const repoDateien = git('ls-files', '-z', '--cached', '--others', '--exclude-standard')
  .split('\0')
  .filter((pfad) => pfad !== '');
const buildDateien = existsSync('dist')
  ? readdirSync('dist', { recursive: true, encoding: 'utf8' })
      .map((pfad) => pfad.replaceAll('\\', '/'))
      .filter((pfad) => statSync(`dist/${pfad}`).isFile())
  : [];

let begriffe: string[] = [];
if (existsSync(SPERRLISTE)) {
  begriffe = sperrlisteLesen(readFileSync(SPERRLISTE, 'utf8'));
  if (begriffe.length === 0) fehler.push(`${SPERRLISTE} ist leer.`);
} else if (existsSync('private')) {
  fehler.push(`${SPERRLISTE} fehlt.`);
} else {
  console.log('Hinweis: Ohne private/ (z. B. auf GitHub) wird die Sperrliste nicht geprüft.');
}

function pruefen(pfad: string, kurzpfad: string): void {
  if (istPrivat(pfad)) fehler.push(`Private Datei: ${pfad}`);
  if (istFremdesBild(kurzpfad)) fehler.push(`Nicht erlaubtes Bild: ${pfad}`);
  // In Git erfasst, aber auf der Platte gelöscht: Es bleibt nur der Name zu prüfen.
  const bytes = existsSync(pfad) ? readFileSync(pfad) : Buffer.alloc(0);
  const text = bytes.includes(0) ? '' : bytes.toString('utf8');
  if (/\.(js|css|html|json|webmanifest)$/.test(pfad) && enthaeltEingebettetesBild(text)) {
    fehler.push(`Eingebettetes Bild: ${pfad}`);
  }
  for (const begriff of gefundeneBegriffe(`${pfad}\n${text}`, begriffe)) {
    fehler.push(`Gesperrter Begriff „${begriff}“ in ${pfad}`);
  }
}

for (const pfad of repoDateien) pruefen(pfad, pfad.replace(/^public\//, ''));
for (const pfad of buildDateien) pruefen(`dist/${pfad}`, pfad);

// Commits: Text, Name und E-Mail sind ebenfalls öffentlich.
if (begriffe.length > 0 && git('rev-list', '--all', '--max-count=1') !== '') {
  const commits = git('log', '--all', '--format=%an %ae %cn %ce%n%B');
  for (const begriff of gefundeneBegriffe(commits, begriffe)) {
    fehler.push(`Gesperrter Begriff „${begriff}“ in einem Commit`);
  }
}

if (fehler.length > 0) {
  console.error(fehler.join('\n'));
  process.exitCode = 1;
} else {
  console.log(
    `Datenschutz: ${repoDateien.length} Repo-Dateien und ${buildDateien.length} Build-Dateien geprüft, ${begriffe.length} gesperrte Begriffe.`,
  );
}
