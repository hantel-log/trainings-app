import Dexie from 'dexie';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { backupErstellen } from './backup.ts';
import {
  notizSetzen, pausenlaengeSetzen, satzAendern, satzEinfuegen, satzLoeschen, satzSpeichern, satzZuruecknehmen,
  trainingBeenden, trainingFortsetzen, trainingStarten, ueberspringen, uebungTauschen, verwaistesSchliessen, vorschlaegeErneuern,
} from './ablauf.ts';
import { HOECHSTE_EINGABE_WDH, HOECHSTE_PAUSE_SEK, HOECHSTES_HANDGEWICHT_KG } from '../regeln/konstanten.ts';
import { scheibenSetzen, stangeSetzen } from './bestand.ts';
import { datenbankAnlegen, type Datenbank } from './datenbank.ts';
import { neueId } from './id.ts';

let db: Datenbank;
beforeEach(() => {
  db = datenbankAnlegen(`test-${neueId()}`, () => undefined);
});
afterEach(async () => {
  // Was der Ablauf schreibt, muss immer ein gültiges Backup ergeben.
  expect((await backupErstellen(db)).einspielbar).toBe(true);
  db.close();
  await Dexie.delete(db.name);
});

const zeit = (tag: string, uhr: string) => `${tag}T${uhr}:00.000Z`;
const laufend = async () => (await db.trainings.where('status').equals('laufend').first())!;
const starten = async (tag = '2027-01-04', planTagId = 'upper-a') => {
  await trainingStarten(db, planTagId, tag, zeit(tag, '17:00'));
  return laufend();
};
const satz = (nr: number, uhr: string, wdh = 7, kg = 20, tag = '2027-01-04') =>
  ({ nr, wdh, kg, rir: 1 as const, zeit: zeit(tag, uhr) });
const eintrag = async (uebungId: string) => (await laufend()).uebungen.find((u) => u.uebungId === uebungId)!;

describe('Training starten', () => {
  it('speichert Datum, Ziele und Vorschläge', async () => {
    const t = await starten();
    expect(t.datum).toBe('2027-01-04');
    expect(t.uebungen.map((u) => u.uebungId)).toEqual(['incline', 'pullA', 'row1', 'lateral', 'pushup']);
    expect(t.uebungen.map((u) => u.vorschlag?.regel)).toEqual(['R0', 'B0', 'R0', 'R0', 'K0']);
  });
  it('es läuft nie mehr als eins, Sätze gehen dabei nicht verloren', async () => {
    const t = await starten();
    await Promise.all([starten('2027-01-04', 'lower'), starten('2027-01-04', 'lower')]);
    expect(await db.trainings.count()).toBe(1);
    expect((await laufend()).planTagId).toBe('lower');
    const l = await laufend();
    expect(l.id).not.toBe(t.id);
    await satzSpeichern(db, l.id, 'goblet', satz(1, '17:05'));
    await starten('2027-01-04', 'upper-a');
    expect((await laufend()).id).toBe(l.id);
  });
  it('erneuert Vorschläge nur für Übungen ohne Satz', async () => {
    const erstes = await starten();
    await satzSpeichern(db, erstes.id, 'incline', satz(1, '17:05', 10));
    await satzSpeichern(db, erstes.id, 'incline', satz(2, '17:08', 10));
    await satzSpeichern(db, erstes.id, 'row1', satz(1, '17:10', 12));
    await satzSpeichern(db, erstes.id, 'row1', satz(2, '17:12', 12));
    await trainingBeenden(db, erstes.id, zeit('2027-01-04', '18:00'));
    const zweites = await starten('2027-01-07');
    expect((await eintrag('incline')).vorschlag).toMatchObject({ regel: 'R4', anweisung: 'nächste Stufe über 20 kg' });
    await satzSpeichern(db, zweites.id, 'row1', satz(1, '17:05', 8, 20, '2027-01-07'));
    const row1 = await eintrag('row1');
    await stangeSetzen(db, 2);
    await scheibenSetzen(db, 5, 8);
    await scheibenSetzen(db, 1.25, 4);
    await vorschlaegeErneuern(db, zweites.id);
    expect((await eintrag('incline')).vorschlag?.kg).toBeGreaterThan(20);
    expect(await eintrag('row1')).toEqual(row1);
  });
});

describe('Sätze', () => {
  it('doppelter Tipp speichert nur einen Satz', async () => {
    const { id } = await starten();
    const ergebnisse = await Promise.all([
      satzSpeichern(db, id, 'incline', satz(1, '17:05')), satzSpeichern(db, id, 'incline', satz(1, '17:06')),
    ]);
    expect(ergebnisse.filter((e) => e !== undefined)).toHaveLength(1);
    expect((await eintrag('incline')).saetze).toHaveLength(1);
  });
  it('„Rückgängig“ nimmt genau diesen Satz und seine Pause zurück', async () => {
    const { id } = await starten();
    await satzSpeichern(db, id, 'incline', { ...satz(1, '17:05'), pauseEnde: zeit('2027-01-04', '17:08') });
    const ergebnis = await satzSpeichern(db, id, 'incline', { ...satz(2, '17:09'), pauseEnde: zeit('2027-01-04', '17:12') });
    expect(ergebnis).toEqual({ pauseDavor: zeit('2027-01-04', '17:08') });
    await satzZuruecknehmen(db, id, 'incline', zeit('2027-01-04', '17:09'), ergebnis?.pauseDavor);
    expect((await laufend()).pauseEnde).toBe(zeit('2027-01-04', '17:08'));
    expect((await eintrag('incline')).saetze).toEqual([satz(1, '17:05')]);
    await satzZuruecknehmen(db, id, 'incline', zeit('2027-01-04', '17:05'), undefined);
    expect('pauseEnde' in (await laufend())).toBe(false);
  });
  it('auch die größten erlaubten Eingaben ergeben ein gültiges Backup', async () => {
    const { id } = await starten();
    await satzSpeichern(db, id, 'incline', satz(1, '17:05', HOECHSTE_EINGABE_WDH, HOECHSTES_HANDGEWICHT_KG));
    await pausenlaengeSetzen(db, id, 'incline', HOECHSTE_PAUSE_SEK);
    await notizSetzen(db, 'incline', 'Notiz '.repeat(1000));
    expect((await backupErstellen(db)).einspielbar).toBe(true);
  });
  it('ändern, löschen und zurückholen', async () => {
    const { id } = await starten();
    await satzSpeichern(db, id, 'incline', satz(1, '17:05', 8));
    await satzSpeichern(db, id, 'incline', satz(2, '17:08', 7));
    await satzAendern(db, id, 'incline', { ...satz(1, '17:05', 6), kg: 16 });
    const [erster] = (await eintrag('incline')).saetze;
    expect(erster).toMatchObject({ kg: 16, wdh: 6 });
    await satzLoeschen(db, id, 'incline', 1);
    expect((await eintrag('incline')).saetze).toEqual([satz(1, '17:08', 7)]);
    await satzEinfuegen(db, id, 'incline', erster!);
    expect((await eintrag('incline')).saetze.map((s) => [s.nr, s.wdh])).toEqual([[1, 6], [2, 7]]);
  });
});

describe('Übung heute tauschen und überspringen', () => {
  it('ersetzt nur in diesem Training und mit eigenem Verlauf', async () => {
    const { id } = await starten();
    await uebungTauschen(db, id, 'incline', 'flat');
    expect((await laufend()).uebungen[0]).toMatchObject({ uebungId: 'flat', saetze: [], vorschlag: { regel: 'R0' } });
    expect((await db.planTage.get('upper-a'))!.uebungen[0]!.uebungId).toBe('incline');
    await expect(uebungTauschen(db, id, 'row1', 'flat')).rejects.toThrow();
  });
  it('behält schon gemachte Sätze', async () => {
    const { id } = await starten();
    await satzSpeichern(db, id, 'incline', satz(1, '17:05'));
    await uebungTauschen(db, id, 'incline', 'flat');
    expect((await laufend()).uebungen.slice(0, 2)).toMatchObject([
      { uebungId: 'incline', uebersprungen: true, saetze: [{ nr: 1 }] }, { uebungId: 'flat', saetze: [] },
    ]);
  });
  it('ein Satz hebt das Überspringen auf', async () => {
    const { id } = await starten();
    await ueberspringen(db, id, 'incline', true);
    expect((await eintrag('incline')).uebersprungen).toBe(true);
    await satzSpeichern(db, id, 'incline', satz(1, '17:05'));
    expect((await eintrag('incline')).uebersprungen).toBeUndefined();
  });
  it('Pausenlänge gilt heute und im Plan, Notiz bleibt an der Übung', async () => {
    const { id } = await starten();
    await pausenlaengeSetzen(db, id, 'incline', 90);
    expect((await eintrag('incline')).ziel.pauseSek).toBe(90);
    expect((await db.planTage.get('upper-a'))!.uebungen.map((u) => u.ziel.pauseSek)).toEqual([90, 150, 150, 150, 150]);
    await notizSetzen(db, 'incline', 'Test');
    expect((await db.uebungen.get('incline'))?.notiz).toBe('Test');
    await notizSetzen(db, 'incline', ' ');
    expect('notiz' in (await db.uebungen.get('incline'))!).toBe(false);
  });
});

describe('beenden', () => {
  it('ohne Satz bleibt nichts zurück, auch nichts für Pausen und Vorschläge', async () => {
    const erstes = await starten('2027-01-04');
    await satzSpeichern(db, erstes.id, 'incline', satz(1, '17:05'));
    await satzSpeichern(db, erstes.id, 'incline', satz(2, '17:08'));
    await trainingBeenden(db, erstes.id, zeit('2027-01-04', '18:00'));
    const leer = await starten('2027-01-12');
    expect(await trainingBeenden(db, leer.id, zeit('2027-01-12', '17:10'))).toBe(false);
    expect(await db.trainings.count()).toBe(1);
    await starten('2027-01-20');
    // 16 Tage seit dem 04.01., das leere Training dazwischen ändert daran nichts.
    expect((await eintrag('incline')).vorschlag?.regel).toBe('R1');
  });
  it('lässt sich zurücknehmen', async () => {
    const { id } = await starten();
    await satzSpeichern(db, id, 'incline', { ...satz(1, '17:05'), pauseEnde: zeit('2027-01-04', '17:08') });
    expect(await trainingBeenden(db, id, zeit('2027-01-04', '18:00'))).toBe(true);
    expect(await db.trainings.get(id)).toMatchObject({ status: 'fertig', ende: zeit('2027-01-04', '18:00') });
    await trainingFortsetzen(db, id, '2027-01-04');
    const t = await laufend();
    expect(t.id).toBe(id);
    expect('ende' in t || 'pauseEnde' in t).toBe(false);
  });
  it('weitermachen geht nur am selben Tag, das Ende bleibt ohne neuen Satz das alte', async () => {
    const { id } = await starten();
    await satzSpeichern(db, id, 'incline', satz(1, '17:05'));
    await trainingBeenden(db, id, zeit('2027-01-04', '17:10'));
    const vorher = await db.trainings.get(id);
    await expect(trainingFortsetzen(db, id, '2027-01-05')).rejects.toThrow();
    expect(await db.trainings.get(id)).toEqual(vorher);
    await trainingFortsetzen(db, id, '2027-01-04');
    await trainingBeenden(db, id, zeit('2027-01-04', '22:00'));
    expect(await db.trainings.get(id)).toMatchObject({ status: 'fertig', ende: zeit('2027-01-04', '17:05') });
  });
  it('ein beendetes Training lässt sich korrigieren und bleibt beendet, der letzte Satz bleibt', async () => {
    const { id } = await starten();
    await satzSpeichern(db, id, 'incline', satz(1, '17:05'));
    await satzSpeichern(db, id, 'incline', satz(2, '17:08'));
    await trainingBeenden(db, id, zeit('2027-01-04', '18:00'));
    const vorher = (await db.trainings.get(id))!;
    await satzAendern(db, id, 'incline', { ...satz(2, '17:08'), wdh: 9 });
    await satzLoeschen(db, id, 'incline', 1);
    const danach = (await db.trainings.get(id))!;
    expect(danach.uebungen[0]!.saetze).toEqual([{ ...satz(1, '17:08'), wdh: 9 }]);
    expect({ ...danach, uebungen: [] }).toEqual({ ...vorher, uebungen: [] });
    await expect(satzLoeschen(db, id, 'incline', 1)).rejects.toThrow();
    await satzEinfuegen(db, id, 'incline', satz(1, '17:05'));
    expect((await db.trainings.get(id))!.uebungen[0]!.saetze.map(({ wdh }) => wdh)).toEqual([7, 9]);
    // Neue Sätze nimmt ein beendetes Training nicht an.
    await expect(satzSpeichern(db, id, 'incline', satz(3, '17:11'))).rejects.toThrow();
  });
  it('über Mitternacht bleibt das Startdatum, danach schließt es sich', async () => {
    await trainingStarten(db, 'upper-a', '2027-01-04', zeit('2027-01-04', '22:40'));
    const { id } = await laufend();
    await satzSpeichern(db, id, 'incline', satz(1, '22:50'));
    expect(await verwaistesSchliessen(db, '2027-01-05', zeit('2027-01-04', '23:10'))).toBeUndefined();
    await satzSpeichern(db, id, 'incline', satz(2, '23:15'));
    expect((await laufend()).datum).toBe('2027-01-04');
    expect(await verwaistesSchliessen(db, '2027-01-05', zeit('2027-01-05', '07:00'))).toBe('2027-01-04');
    expect(await db.trainings.get(id)).toMatchObject({ status: 'fertig', datum: '2027-01-04', ende: zeit('2027-01-04', '23:15') });
  });
  it('ein vergessenes leeres Training verschwindet', async () => {
    await starten('2027-01-04');
    expect(await verwaistesSchliessen(db, '2027-01-05', zeit('2027-01-05', '07:00'))).toBeUndefined();
    expect(await db.trainings.count()).toBe(0);
  });
});
