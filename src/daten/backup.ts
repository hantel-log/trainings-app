import { lokalerTag } from '../regeln/datum.ts';
import type { Datenbank } from './datenbank.ts';
import { designUebernehmen, type Daten } from './modell.ts';
import { datenSchema, kopfSchema } from './schema.ts';
import { jetztIso } from './zeit.ts';

export const BACKUP_FORMAT = 'trainings-app-backup';
export const FORMAT_VERSION = 2;
const START_FRIST_MS = 8000;

const TABELLEN = [
  'uebungen', 'planTage', 'trainings', 'ergometer', 'gewichte', 'baender', 'einstellungen',
] as const satisfies readonly (keyof Daten)[];

export type BackupProblem = 'leer' | 'kaputt' | 'fremd' | 'neuer' | 'blockiert';

const TEXTE: Record<BackupProblem, string> = {
  leer: 'Diese Datei ist leer.',
  kaputt: 'Dieses Backup ist beschädigt oder unvollständig.',
  fremd: 'Diese Datei ist kein Backup der Trainings-App.',
  neuer: 'Dieses Backup stammt aus einer neueren Version der App. Lade zuerst die neue Version.',
  blockiert: 'Ein anderes Fenster der App blockiert das Einspielen. Schließe alle anderen Fenster und versuch es noch mal.',
};

export class BackupFehler extends Error {
  readonly problem: BackupProblem;
  constructor(problem: BackupProblem) {
    super(TEXTE[problem]);
    this.name = 'BackupFehler';
    this.problem = problem;
  }
}

export interface Backup {
  erstellt: string;
  daten: Daten;
}

export const dateiName = (erstellt: string): string => `trainings-app-backup-${lokalerTag(new Date(erstellt))}.json`;

export async function datenLesen(db: Datenbank): Promise<Daten> {
  // Eine Transaktion, damit alles zum selben Zeitpunkt passt.
  return db.transaction('r', TABELLEN.map((name) => db[name]), async () => ({
    uebungen: await db.uebungen.toArray(),
    planTage: await db.planTage.toArray(),
    trainings: await db.trainings.toArray(),
    ergometer: await db.ergometer.toArray(),
    gewichte: await db.gewichte.toArray(),
    baender: await db.baender.toArray(),
    einstellungen: await db.einstellungen.toArray(),
  }));
}

export interface NeuesBackup {
  text: string;
  erstellt: string;
  /** false: Die Datei rettet die Daten, lässt sich so aber nicht einspielen. */
  einspielbar: boolean;
}

export async function backupErstellen(db: Datenbank, erstellt = jetztIso()): Promise<NeuesBackup> {
  const daten = await datenLesen(db);
  const text = JSON.stringify(
    { format: BACKUP_FORMAT, formatVersion: FORMAT_VERSION, appVersion: __APP_VERSION__, erstellt, daten },
    null,
    1,
  );
  try {
    backupPruefen(text);
    return { text, erstellt, einspielbar: true };
  } catch {
    return { text, erstellt, einspielbar: false };
  }
}

/** Prüft die ganze Datei, ohne etwas zu ändern. */
export function backupPruefen(text: string): Backup {
  const inhalt = text.replace(/^\uFEFF/, '').trim();
  if (inhalt === '') throw new BackupFehler('leer');
  let roh: unknown;
  try {
    roh = JSON.parse(inhalt);
  } catch {
    // Abgeschnittene eigene Datei oder etwas ganz anderes?
    throw new BackupFehler(inhalt.includes(BACKUP_FORMAT) ? 'kaputt' : 'fremd');
  }
  if (typeof roh !== 'object' || roh === null || !('format' in roh) || roh.format !== BACKUP_FORMAT) {
    throw new BackupFehler('fremd');
  }
  if ('formatVersion' in roh && typeof roh.formatVersion === 'number' && roh.formatVersion > FORMAT_VERSION) {
    throw new BackupFehler('neuer');
  }
  const kopf = kopfSchema.safeParse(roh);
  const daten = kopf.success ? datenSchema.safeParse(kopf.data.daten) : undefined;
  if (!kopf.success || !daten?.success) throw new BackupFehler('kaputt');
  return {
    erstellt: kopf.data.erstellt,
    daten: kopf.data.formatVersion < 2
      ? { ...daten.data, einstellungen: daten.data.einstellungen.map(designUebernehmen) }
      : daten.data,
  };
}

/** Ersetzt alles in einem Zug. Schlägt etwas fehl, bleibt der alte Stand. */
export async function backupEinspielen(db: Datenbank, { daten }: Backup, frist = START_FRIST_MS): Promise<void> {
  let begonnen = false;
  let abgelaufen = false;
  let uhr: ReturnType<typeof setTimeout> | undefined;

  const ersetzen = async () => {
    await db.transaction('rw', TABELLEN.map((name) => db[name]), async () => {
      // Wartet hier, solange ein anderes Fenster schreibt.
      await db.einstellungen.count();
      if (abgelaufen) throw new BackupFehler('blockiert');
      begonnen = true;
      for (const name of TABELLEN) await db.table(name).clear();
      for (const name of TABELLEN) await db.table(name).bulkAdd(daten[name]);
    });
  };
  const warten = new Promise<never>((_, ablehnen) => {
    uhr = setTimeout(() => {
      if (begonnen) return;
      abgelaufen = true;
      ablehnen(new BackupFehler('blockiert'));
    }, frist);
  });

  const vorgang = ersetzen();
  try {
    await Promise.race([vorgang, warten]);
  } finally {
    clearTimeout(uhr);
    // Nach Ablauf der Frist scheitert der Vorgang absichtlich, das ist schon gemeldet.
    vorgang.catch(() => undefined);
  }
}

export async function backupBestaetigen(db: Datenbank, erstellt: string): Promise<void> {
  const anzahl = await db.einstellungen.update('app', { letztesBackup: erstellt });
  if (anzahl === 0) throw new Error('Einstellungen fehlen');
}
