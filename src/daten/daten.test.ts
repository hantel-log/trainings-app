import { readFileSync } from 'node:fs';
import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startPlan, startUebungen } from '../startdaten/startplan.ts';
import {
  backupBestaetigen, backupEinspielen, backupErstellen, backupPruefen, datenLesen, dateiName, FORMAT_VERSION, type BackupProblem,
} from './backup.ts';
import { bandAendern, bandAnlegen, bandVerschieben, designSetzen, scheibenSetzen, stangeSetzen } from './bestand.ts';
import { datenbankAnlegen, type Datenbank } from './datenbank.ts';
import type { FensterLage } from './fenster.ts';
import { neueId } from './id.ts';
import type { Daten } from './modell.ts';
import { alleVorschlaege, FAELLE, volleDaten } from './testdaten.ts';

let name: string;
let offen: Datenbank[];
let lagen: FensterLage[];

function oeffnen(): Datenbank {
  const db = datenbankAnlegen(name, (lage) => lagen.push(lage));
  offen.push(db);
  return db;
}
const neuLaden = (db: Datenbank) => {
  db.close();
  return oeffnen();
};
const alsText = async (db: Datenbank) => (await backupErstellen(db, '2027-02-01T10:00:00.000Z')).text;
/** Die Datenbank sortiert nach Schlüssel, darum für den Vergleich gleich ordnen. */
const sortiert = (daten: Daten) =>
  Object.fromEntries(Object.entries(daten).map(([tabelle, zeilen]) => [
    tabelle,
    (zeilen as { id?: string; datum?: string }[]).toSorted((a, b) => (a.id ?? a.datum!).localeCompare(b.id ?? b.datum!)),
  ]));

beforeEach(() => {
  name = `test-${neueId()}`;
  offen = [];
  lagen = [];
});
afterEach(async () => {
  offen.forEach((db) => db.close());
  await Dexie.delete(name);
});

describe('Startplan genau einmal', () => {
  it('entsteht beim ersten Öffnen, der Bestand bleibt leer', async () => {
    const daten = await datenLesen(oeffnen());
    expect(daten.uebungen).toHaveLength(startUebungen().length);
    expect(daten.planTage).toHaveLength(startPlan().length);
    expect(daten.baender).toEqual([]);
    expect(daten.einstellungen[0]?.stangeKg).toBeUndefined();
    expect(daten.einstellungen[0]?.scheiben.every(({ anzahl }) => anzahl === 0)).toBe(true);
  });

  it('kommt nach Neustart und Update nicht zurück und nicht doppelt', async () => {
    let db = oeffnen();
    await db.planTage.update('upper-a', { uebungen: [] });
    await db.planTage.delete('pause');
    await db.uebungen.update('incline', { archiviert: true });
    const vorher = await datenLesen(db);
    db = neuLaden(db);
    expect(await datenLesen(db)).toEqual(vorher);
    db.close();

    // Ein späteres Update der Datenbank
    const neuer = datenbankAnlegen(name, () => undefined);
    neuer.version(3).stores({ zusatz: 'id' });
    await neuer.open().catch(() => undefined);
    neuer.close();
    const roh = await new Dexie(name).open();
    expect(await roh.table('planTage').count()).toBe(vorher.planTage.length);
    expect(await roh.table('uebungen').count()).toBe(vorher.uebungen.length);
    roh.close();
  });

  it('mischt sich beim Einspielen nicht mit dem Backup', async () => {
    const db = oeffnen();
    await backupEinspielen(db, backupPruefen(JSON.stringify(huelle(volleDaten()))));
    expect(sortiert(await datenLesen(neuLaden(db)))).toEqual(sortiert(volleDaten()));
  });
});

const huelle = (daten: unknown, rest: object = {}) => ({
  format: 'trainings-app-backup', formatVersion: FORMAT_VERSION, appVersion: '0.0.0', erstellt: '2027-02-01T10:00:00.000Z', daten, ...rest,
});

describe('Vorschläge überleben Speichern, Neuladen und Backup', () => {
  it('sind jedes Mal dieselben', async () => {
    const soll = alleVorschlaege(volleDaten());
    // Die Fälle prüfen wirklich, was sie sollen.
    expect(Object.fromEntries(FAELLE.map((f) => [f.name, soll[f.name]?.regel]))).toEqual(
      Object.fromEntries(FAELLE.map((f) => [f.name, f.regel])),
    );

    let db = oeffnen();
    await backupEinspielen(db, { erstellt: '2027-02-01T10:00:00.000Z', daten: volleDaten() });
    db = neuLaden(db);
    expect(alleVorschlaege(await datenLesen(db))).toEqual(soll);

    const text = await alsText(db);
    db.close();
    await Dexie.delete(name);
    db = oeffnen();
    expect(await db.trainings.count()).toBe(0);
    await backupEinspielen(db, backupPruefen(text));
    db = neuLaden(db);
    expect(alleVorschlaege(await datenLesen(db))).toEqual(soll);
  });
});

describe('Backup', () => {
  it('exportieren, alles löschen, einspielen, vergleichen', async () => {
    let db = oeffnen();
    await backupEinspielen(db, { erstellt: '', daten: volleDaten() });
    const vorher = await datenLesen(db);
    const text = await alsText(db);
    db.close();
    await Dexie.delete(name);
    db = oeffnen();
    expect(sortiert(await datenLesen(db))).not.toEqual(sortiert(vorher));
    await backupEinspielen(db, backupPruefen(text));
    expect(await datenLesen(db)).toEqual(vorher);
  });

  const gut = () => volleDaten();
  const mitTraining = (aendern: (t: Daten['trainings'][number]) => void) => {
    const daten = gut();
    aendern(daten.trainings[0]!);
    return JSON.stringify(huelle(daten));
  };
  const faelle: [string, () => string, BackupProblem][] = [
    ['leer', () => '', 'leer'],
    ['nur Leerzeichen', () => ' \n ', 'leer'],
    ['abgeschnitten', () => JSON.stringify(huelle(gut())).slice(0, 5000), 'kaputt'],
    ['Tabelle fehlt', () => JSON.stringify(huelle({ ...gut(), baender: undefined })), 'kaputt'],
    ['Text statt Zahl', () => mitTraining((t) => Object.assign(t.uebungen[0]!.saetze[0]!, { wdh: '8' })), 'kaputt'],
    ['unmögliches Datum', () => mitTraining((t) => Object.assign(t, { datum: '2027-02-30' })), 'kaputt'],
    ['unbekanntes Feld', () => mitTraining((t) => Object.assign(t, { extra: 1 })), 'kaputt'],
    ['unbekannte Übung', () => mitTraining((t) => Object.assign(t.uebungen[0]!, { uebungId: 'gibtsnicht' })), 'kaputt'],
    ['doppelte ID', () => { const d = gut(); d.trainings.push(d.trainings[0]!); return JSON.stringify(huelle(d)); }, 'kaputt'],
    ['ohne Einstellungen', () => JSON.stringify(huelle({ ...gut(), einstellungen: [] })), 'kaputt'],
    ['Kopf ohne Version', () => JSON.stringify(huelle(gut(), { formatVersion: undefined })), 'kaputt'],
    ['fremdes JSON', () => '{"format":"etwas-anderes","daten":[]}', 'fremd'],
    ['fremde Liste', () => '[1,2,3]', 'fremd'],
    ['JSON null', () => 'null', 'fremd'],
    ['gar kein JSON', () => '<html>Hallo</html>', 'fremd'],
    ['neuere Version', () => JSON.stringify(huelle({ ganz: 'anders' }, { formatVersion: FORMAT_VERSION + 1 })), 'neuer'],
  ];
  it.each(faelle)('lehnt ab: %s', (_name, text, problem) => {
    expect(() => backupPruefen(text())).toThrow(expect.objectContaining({ problem }) as Error);
  });
  it('verträgt ein BOM am Anfang', () => {
    expect(backupPruefen(`\uFEFF${JSON.stringify(huelle(gut()))}`).daten.trainings.length).toBeGreaterThan(0);
  });

  it.each(['uebungen', 'planTage', 'trainings', 'ergometer', 'gewichte', 'baender', 'einstellungen'] as const)(
    'Abbruch beim Schreiben von „%s“ ändert nichts',
    async (tabelle) => {
      const db = oeffnen();
      await stangeSetzen(db, 4);
      await bandAnlegen(db, 'Vorher');
      await db.gewichte.add({ datum: '2026-12-01', kg: 50 });
      const vorher = await datenLesen(db);
      const letzter = volleDaten()[tabelle].length;
      let nummer = 0;
      db.table(tabelle).hook('creating', () => {
        nummer += 1;
        if (nummer === letzter) throw new Error('Absichtlicher Abbruch');
      });
      await expect(backupEinspielen(db, { erstellt: '', daten: volleDaten() })).rejects.toThrow();
      expect(nummer).toBe(letzter);
      expect(await datenLesen(neuLaden(db))).toEqual(vorher);
    },
  );

  it('hängt nicht, wenn ein anderes Fenster schreibt, und spielt später nichts nach', async () => {
    const db = oeffnen();
    const anderes = oeffnen();
    const vorher = await datenLesen(db);
    let freigeben = false;
    const { promise: gesperrt, resolve: istGesperrt } = Promise.withResolvers<void>();
    const sperre = anderes.transaction('rw', anderes.tables, async () => {
      await anderes.gewichte.count();
      istGesperrt();
      while (!freigeben) await anderes.gewichte.count();
    });
    await gesperrt;
    await expect(backupEinspielen(db, { erstellt: '', daten: volleDaten() }, 50)).rejects.toMatchObject({ problem: 'blockiert' });
    freigeben = true;
    await sperre;
    await new Promise((fertig) => setTimeout(fertig, 50));
    expect(await datenLesen(db)).toEqual(vorher);
  });

  it('lässt das private Paket in Ruhe', async () => {
    const db = oeffnen();
    await db.paket.add({ id: 'paket', version: 1, hinweise: { incline: ['Test'] }, bilder: {} });
    await backupEinspielen(db, { erstellt: '', daten: volleDaten() });
    expect(await db.paket.count()).toBe(1);
  });

  it('gibt die Daten auch heraus, wenn ein Eintrag fehlerhaft ist', async () => {
    const db = oeffnen();
    await db.gewichte.bulkAdd([{ datum: '2027-01-01', kg: 50 }, { datum: '2027-01-02', kg: -1 }]);
    const { text, einspielbar } = await backupErstellen(db);
    expect(einspielbar).toBe(false);
    expect((JSON.parse(text) as { daten: Daten }).daten.gewichte).toHaveLength(2);
  });

  it('gilt erst nach der Bestätigung als erledigt', async () => {
    const db = oeffnen();
    const { erstellt } = await backupErstellen(db);
    expect((await db.einstellungen.get('app'))?.letztesBackup).toBeUndefined();
    await backupBestaetigen(db, erstellt);
    expect((await db.einstellungen.get('app'))?.letztesBackup).toBe(erstellt);
  });

  it('nennt die Datei nach dem lokalen Tag', () => {
    expect(dateiName('2027-01-04T23:30:00.000Z')).toBe('trainings-app-backup-2027-01-05.json');
  });
});

describe('Übernahme aus Version 1', () => {
  const alteDatei = () => readFileSync('tests/backups/format-1.json', 'utf8');
  type AlteDatei = { daten: Daten };
  const mitHell = (daten: Daten): Daten => ({
    ...daten, einstellungen: daten.einstellungen.map((e) => ({ ...e, design: 'hell' as const })),
  });

  it('altes Backup: alles bleibt, nur der nie gewählte Standard wird hell', async () => {
    const { daten } = JSON.parse(alteDatei()) as AlteDatei;
    expect(daten.einstellungen[0]?.design).toBe('system');
    const db = oeffnen();
    await backupEinspielen(db, backupPruefen(alteDatei()));
    expect(sortiert(await datenLesen(db))).toEqual(sortiert(mitHell(daten)));
  });
  it('alte Datenbank am Handy: alles bleibt, das Aussehen wird hell', async () => {
    const { daten } = JSON.parse(alteDatei()) as AlteDatei;
    const alt = new Dexie(name);
    alt.version(1).stores({
      uebungen: 'id', planTage: 'id', trainings: 'id, datum, status', ergometer: 'id, datum',
      gewichte: 'datum', baender: 'id', einstellungen: 'id', paket: 'id',
    });
    for (const [tabelle, zeilen] of Object.entries(daten)) await alt.table(tabelle).bulkAdd(zeilen as object[]);
    alt.close();
    expect(sortiert(await datenLesen(oeffnen()))).toEqual(sortiert(mitHell(daten)));
  });
  it('eine eigene Wahl bleibt, auch „Wie Handy“ im neuen Format', async () => {
    const db = oeffnen();
    expect((await datenLesen(db)).einstellungen[0]?.design).toBe('hell');
    for (const design of ['system', 'dunkel'] as const) {
      await designSetzen(db, design);
      const text = await alsText(db);
      await designSetzen(db, 'hell');
      await backupEinspielen(db, backupPruefen(text));
      expect((await datenLesen(neuLaden(db))).einstellungen[0]?.design).toBe(design);
      await db.open();
    }
  });
});

describe('zwei Fenster', () => {
  it('altes Fenster macht einem Update Platz und schreibt nicht mehr', async () => {
    const alt = oeffnen();
    await alt.open();
    const neu = new Dexie(name);
    neu.version(3).stores({ neu: 'id' });
    await neu.open();
    expect(lagen).toContain('veraltet');
    await expect(alt.gewichte.count()).rejects.toThrow();
    neu.close();
  });
  it('alte App schreibt nicht in eine neuere Datenbank', async () => {
    const neu = new Dexie(name);
    neu.version(3).stores({ gewichte: 'datum' });
    await neu.open();
    neu.close();
    await expect(oeffnen().gewichte.count()).rejects.toThrow();
    expect(lagen).toContain('veraltet');
  });
});

describe('Bestand', () => {
  it('ändert Stange und Scheiben, ohne anderes anzufassen', async () => {
    const db = oeffnen();
    await Promise.all([stangeSetzen(db, 3), scheibenSetzen(db, 5, 6), scheibenSetzen(db, 0.5, 4)]);
    const e = (await db.einstellungen.get('app'))!;
    expect(e.stangeKg).toBe(3);
    expect(e.scheiben).toEqual([
      { kg: 0.5, anzahl: 4 }, { kg: 1.25, anzahl: 0 }, { kg: 2, anzahl: 0 }, { kg: 2.5, anzahl: 0 }, { kg: 5, anzahl: 6 },
    ]);
    await stangeSetzen(db, undefined);
    expect('stangeKg' in (await db.einstellungen.get('app'))!).toBe(false);
  });
  it('sortiert Bänder und überspringt archivierte', async () => {
    const db = oeffnen();
    for (const n of ['A', 'B', 'C']) await bandAnlegen(db, n);
    const namen = async () => (await db.baender.toArray()).sort((a, b) => a.staerke - b.staerke).map((b) => b.name).join('');
    const id = async (n: string) => (await db.baender.toArray()).find((b) => b.name === n)!.id;
    expect(await namen()).toBe('ABC');
    await bandAendern(db, await id('B'), { archiviert: true });
    await bandVerschieben(db, await id('C'), -1);
    expect(await namen()).toBe('CBA');
    await bandVerschieben(db, await id('C'), -1);
    expect(await namen()).toBe('CBA');
    expect(await db.baender.count()).toBe(3);
  });
});
