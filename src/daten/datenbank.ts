import Dexie, { type Table } from 'dexie';
import type { Band, PlanTag, Training, Uebung } from '../regeln/typen.ts';
import { startPlan, startUebungen } from '../startdaten/startplan.ts';
import { fensterLage, fensterLageSetzen, type FensterLage } from './fenster.ts';
import { designUebernehmen, startEinstellungen, type Einstellungen, type Ergometer, type Gewicht, type Paket } from './modell.ts';

export type Datenbank = Dexie & {
  uebungen: Table<Uebung, string>;
  planTage: Table<PlanTag, string>;
  trainings: Table<Training, string>;
  ergometer: Table<Ergometer, string>;
  gewichte: Table<Gewicht, string>;
  baender: Table<Band, string>;
  einstellungen: Table<Einstellungen, string>;
  paket: Table<Paket, string>;
};

export const DATENBANK_NAME = 'trainings-app';
export const DATENBANK_VERSION = 2;

export function datenbankAnlegen(
  name = DATENBANK_NAME,
  melden: (lage: FensterLage) => void = fensterLageSetzen,
): Datenbank {
  // „strict“: Ein Satz gilt erst als gespeichert, wenn er wirklich auf dem Gerät liegt.
  const db = new Dexie(name, { chromeTransactionDurability: 'strict' }) as Datenbank;

  // Veröffentlichte Versionen nie ändern, nur neue anhängen.
  db.version(1).stores({
    uebungen: 'id',
    planTage: 'id',
    trainings: 'id, datum, status',
    ergometer: 'id, datum',
    gewichte: 'datum',
    baender: 'id',
    einstellungen: 'id',
    paket: 'id',
  });

  db.version(2).stores({}).upgrade(async (tx) => {
    const tabelle = tx.table<Einstellungen>('einstellungen');
    await tabelle.bulkPut((await tabelle.toArray()).map(designUebernehmen));
  });

  // Läuft nur, wenn die Datenbank neu entsteht, und im selben Zug. Der Startplan kommt also genau einmal.
  db.on('populate', async (tx) => {
    await tx.table<Uebung>('uebungen').bulkAdd(startUebungen());
    await tx.table<PlanTag>('planTage').bulkAdd(startPlan());
    await tx.table<Einstellungen>('einstellungen').add(startEinstellungen());
  });

  db.on('blocked', () => melden('blockiert'));

  // Ein anderes Fenster will die Datenbank erneuern oder löschen: Platz machen und nicht wieder öffnen.
  db.on('versionchange', () => {
    db.close({ disableAutoOpen: true });
    melden('veraltet');
    return false;
  });

  db.on('ready', () => {
    // Alte App-Version, neuere Datenbank: nichts hineinschreiben.
    if (db.backendDB().version > DATENBANK_VERSION * 10) {
      melden('veraltet');
      throw new Error('Die Datenbank gehört zu einer neueren Version der App.');
    }
    if (fensterLage() === 'blockiert') melden('normal');
  }, true);

  return db;
}

export const db = datenbankAnlegen();
