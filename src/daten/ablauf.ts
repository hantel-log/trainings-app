import { darfSatzLoeschen, endeVon, hatSaetze, istVerwaist, kannWeitermachen, letzteAktivitaet, type Eingabe } from '../regeln/ablauf.ts';
import type { Tag } from '../regeln/datum.ts';
import { vorschlag } from '../regeln/progression.ts';
import type { PlanTag, Rir, Satz, Training, TrainingsUebung, Ziel } from '../regeln/typen.ts';
import { verlaufFuer } from '../regeln/verlauf.ts';
import type { Datenbank } from './datenbank.ts';
import { neueId } from './id.ts';

function ohne<T extends object, K extends keyof T>(objekt: T, feld: K): Omit<T, K> {
  const neu: Partial<T> = { ...objekt };
  delete neu[feld];
  return neu as Omit<T, K>;
}

const laufendes = (db: Datenbank): Promise<Training | undefined> =>
  db.trainings.where('status').equals('laufend').first();

/** Setzt die Vorschläge für alle Übungen, die noch keinen Satz haben. */
async function mitVorschlaegen(db: Datenbank, uebungen: TrainingsUebung[], datum: Tag): Promise<TrainingsUebung[]> {
  const [trainings, bekannte, baender, app] = await Promise.all([
    db.trainings.toArray(), db.uebungen.toArray(), db.baender.toArray(), db.einstellungen.get('app'),
  ]);
  return uebungen.map((eintrag) => {
    const uebung = bekannte.find(({ id }) => id === eintrag.uebungId);
    if (!uebung || eintrag.saetze.length > 0) return eintrag;
    return {
      ...eintrag,
      vorschlag: vorschlag({
        uebung, ziel: eintrag.ziel, verlauf: verlaufFuer(trainings, uebung.id),
        bestand: app ?? { scheiben: [] }, baender, heute: datum,
      }),
    };
  });
}

const tabellen = (db: Datenbank) => [db.trainings, db.planTage, db.uebungen, db.baender, db.einstellungen];

/** Startet eine Einheit. Läuft schon ein Training mit Sätzen, geht es dort weiter. */
export async function trainingStarten(db: Datenbank, planTagId: string, heute: Tag, jetzt: string): Promise<void> {
  await db.transaction('rw', tabellen(db), async () => {
    const offen = await laufendes(db);
    if (offen && hatSaetze(offen)) return;
    if (offen) await db.trainings.delete(offen.id);
    const planTag = await db.planTage.get(planTagId);
    if (!planTag) throw new Error('Einheit fehlt');
    const uebungen = planTag.uebungen.map(({ uebungId, ziel }) => ({ uebungId, ziel: { ...ziel }, saetze: [] }));
    await db.trainings.add({
      id: neueId(), datum: heute, planTagId, status: 'laufend', beginn: jetzt,
      uebungen: await mitVorschlaegen(db, uebungen, heute),
    });
  });
}

async function aendern(db: Datenbank, id: string, neu: (bisher: Training) => Training | Promise<Training>): Promise<void> {
  await db.transaction('rw', tabellen(db), async () => {
    const bisher = await db.trainings.get(id);
    if (bisher?.status !== 'laufend') throw new Error('Dieses Training läuft nicht mehr');
    await db.trainings.put(await neu(bisher));
  });
}

/** Gespeicherte Sätze lassen sich auch nach dem Beenden korrigieren. Status und Datum bleiben. */
async function saetzeKorrigieren(
  db: Datenbank, id: string, uebungId: string, neu: (bisher: Satz[], training: Training) => Satz[],
): Promise<void> {
  await db.transaction('rw', db.trainings, async () => {
    const training = await db.trainings.get(id);
    if (!training) throw new Error('Training fehlt');
    await db.trainings.put({
      ...training,
      uebungen: training.uebungen.map((u) => (u.uebungId === uebungId ? { ...u, saetze: neu(u.saetze, training) } : u)),
    });
  });
}

const uebungAendern = (
  db: Datenbank, id: string, uebungId: string, neu: (bisher: TrainingsUebung) => TrainingsUebung,
): Promise<void> =>
  aendern(db, id, (training) => ({
    ...training, uebungen: training.uebungen.map((eintrag) => (eintrag.uebungId === uebungId ? neu(eintrag) : eintrag)),
  }));

function mitPause(training: Training, pauseEnde: string | undefined): Training {
  const rest = ohne(training, 'pauseEnde');
  return pauseEnde === undefined ? rest : { ...rest, pauseEnde };
}

/** Bestand oder Bänder können sich seit dem Start geändert haben. */
export const vorschlaegeErneuern = (db: Datenbank, id: string): Promise<void> =>
  aendern(db, id, async (training) => ({
    ...training, uebungen: await mitVorschlaegen(db, training.uebungen, training.datum),
  }));

export interface SatzEingabe extends Eingabe {
  nr: number;
  wdh: number;
  rir: Rir;
  zeit: string;
  /** Fehlt, wenn danach keine Pause nötig ist. */
  pauseEnde?: string;
}

/**
 * Speichert einen Satz und startet die Pause.
 * Gibt es den Satz schon, war es ein doppelter Tipp. Dann passiert nichts und es kommt `undefined` zurück.
 */
export async function satzSpeichern(
  db: Datenbank, id: string, uebungId: string, { pauseEnde, ...satz }: SatzEingabe,
): Promise<{ pauseDavor: string | undefined } | undefined> {
  let ergebnis: { pauseDavor: string | undefined } | undefined;
  await aendern(db, id, (training) => {
    const eintrag = training.uebungen.find((u) => u.uebungId === uebungId);
    if (!eintrag) throw new Error('Übung fehlt im Training');
    if (satz.nr !== eintrag.saetze.length + 1) return training;
    ergebnis = { pauseDavor: training.pauseEnde };
    const uebungen = training.uebungen.map((u) =>
      u === eintrag ? { ...ohne(u, 'uebersprungen'), saetze: [...u.saetze, satz] } : u);
    return mitPause({ ...training, uebungen }, pauseEnde);
  });
  return ergebnis;
}

const nummerieren = (saetze: Satz[]): Satz[] => saetze.map((satz, i) => ({ ...satz, nr: i + 1 }));

/** Nimmt das Speichern zurück. `zeit` stellt sicher, dass es genau dieser Satz ist. */
export const satzZuruecknehmen = (
  db: Datenbank, id: string, uebungId: string, zeit: string, pauseDavor: string | undefined,
): Promise<void> =>
  aendern(db, id, (training) => mitPause({
    ...training,
    uebungen: training.uebungen.map((u) =>
      u.uebungId === uebungId ? { ...u, saetze: nummerieren(u.saetze.filter((s) => s.zeit !== zeit)) } : u),
  }, pauseDavor));

export const satzLoeschen = (db: Datenbank, id: string, uebungId: string, nr: number): Promise<void> =>
  saetzeKorrigieren(db, id, uebungId, (saetze, training) => {
    if (!darfSatzLoeschen(training)) throw new Error('Der letzte Satz bleibt');
    return nummerieren(saetze.filter((s) => s.nr !== nr));
  });

/** Holt einen gelöschten Satz an seinen alten Platz zurück. */
export const satzEinfuegen = (db: Datenbank, id: string, uebungId: string, satz: Satz): Promise<void> =>
  saetzeKorrigieren(db, id, uebungId, (saetze) => nummerieren(saetze.toSpliced(satz.nr - 1, 0, satz)));

export const satzAendern = (db: Datenbank, id: string, uebungId: string, satz: Satz): Promise<void> =>
  saetzeKorrigieren(db, id, uebungId, (saetze) => saetze.map((s) => (s.nr === satz.nr ? satz : s)));

export const ueberspringen = (db: Datenbank, id: string, uebungId: string, ja: boolean): Promise<void> =>
  uebungAendern(db, id, uebungId, (u) => (ja ? { ...u, uebersprungen: true } : ohne(u, 'uebersprungen')));

/** Nur für heute. Schon gemachte Sätze bleiben, die neue Übung kommt dann dahinter. */
export const uebungTauschen = (db: Datenbank, id: string, alteId: string, neueUebungId: string): Promise<void> =>
  aendern(db, id, async (training) => {
    const platz = training.uebungen.findIndex((u) => u.uebungId === alteId);
    const alt = training.uebungen[platz];
    if (!alt || training.uebungen.some((u) => u.uebungId === neueUebungId)) throw new Error('Tausch geht nicht');
    const imPlan = (await db.planTage.toArray()).flatMap((tag) => tag.uebungen).find((u) => u.uebungId === neueUebungId);
    const neu: TrainingsUebung = {
      uebungId: neueUebungId, saetze: [], ziel: { ...(imPlan?.ziel ?? alt.ziel), pauseSek: alt.ziel.pauseSek },
    };
    const ersatz = alt.saetze.length > 0 ? [{ ...alt, uebersprungen: true }, neu] : [neu];
    const uebungen = training.uebungen.toSpliced(platz, 1, ...ersatz);
    return { ...training, uebungen: await mitVorschlaegen(db, uebungen, training.datum) };
  });

/** Gilt für heute und dauerhaft für diese Einheit. */
export async function pausenlaengeSetzen(db: Datenbank, id: string, uebungId: string, pauseSek: number): Promise<void> {
  const setzen = <T extends { uebungId: string; ziel: Ziel }>(liste: T[]): T[] =>
    liste.map((u) => (u.uebungId === uebungId ? { ...u, ziel: { ...u.ziel, pauseSek } } : u));
  await aendern(db, id, async (training) => {
    const planTag: PlanTag | undefined = await db.planTage.get(training.planTagId);
    if (planTag) await db.planTage.put({ ...planTag, uebungen: setzen(planTag.uebungen) });
    return { ...training, uebungen: setzen(training.uebungen) };
  });
}

export const pauseSetzen = (db: Datenbank, id: string, pauseEnde: string | undefined): Promise<void> =>
  aendern(db, id, (training) => mitPause(training, pauseEnde));

export const notizSetzen = async (db: Datenbank, uebungId: string, notiz: string): Promise<void> => {
  await db.transaction('rw', db.uebungen, async () => {
    const bisher = await db.uebungen.get(uebungId);
    if (!bisher) throw new Error('Übung fehlt');
    await db.uebungen.put(notiz.trim() === '' ? ohne(bisher, 'notiz') : { ...bisher, notiz });
  });
};

/** Beendet das Training. Ohne einen einzigen Satz wird es verworfen. */
async function abschliessen(db: Datenbank, training: Training, ende: string): Promise<boolean> {
  if (!hatSaetze(training)) {
    await db.trainings.delete(training.id);
    return false;
  }
  await db.trainings.put({ ...mitPause(training, undefined), status: 'fertig', ende });
  return true;
}

export const trainingBeenden = (db: Datenbank, id: string, jetzt: string): Promise<boolean> =>
  db.transaction('rw', db.trainings, async () => {
    const training = await db.trainings.get(id);
    return training?.status === 'laufend' ? abschliessen(db, training, endeVon(training, jetzt)) : training !== undefined;
  });

/** „Weitermachen“ nach dem Beenden, nur am selben Tag. */
export const trainingFortsetzen = (db: Datenbank, id: string, heute: Tag): Promise<void> =>
  db.transaction('rw', db.trainings, async () => {
    const training = await db.trainings.get(id);
    if (!training || !kannWeitermachen(training, heute) || (await laufendes(db))) throw new Error('Fortsetzen geht nicht');
    await db.trainings.put({ ...ohne(training, 'ende'), status: 'laufend' });
  });

/** Schließt ein vergessenes Training vom Vortag. Gibt sein Datum zurück, wenn es im Verlauf bleibt. */
export const verwaistesSchliessen = (db: Datenbank, heute: Tag, jetzt: string): Promise<Tag | undefined> =>
  db.transaction('rw', db.trainings, async () => {
    const training = await laufendes(db);
    if (!training || !istVerwaist(training, heute, jetzt)) return undefined;
    return (await abschliessen(db, training, letzteAktivitaet(training))) ? training.datum : undefined;
  });
