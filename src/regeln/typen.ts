import type { Tag } from './datum.ts';

export type Lasttyp = '2KH' | '1KH' | 'BAND' | 'KG';

export interface Uebung {
  id: string;
  name: string;
  lasttyp: Lasttyp;
  einseitig: boolean;
  bandRolle?: 'hilfe' | 'widerstand';
  muskelgruppe: string;
  tipp?: string;
  notiz?: string;
  archiviert: boolean;
}

export interface Ziel {
  saetze: number;
  lo?: number;
  hi?: number;
  pauseSek: number;
}

/** 4 steht für „4+“. */
export type Rir = 0 | 1 | 2 | 3 | 4;

export interface Satz {
  nr: number;
  kg?: number;
  /** 'ohne' = ohne Band, fehlt = nicht eingetragen */
  bandId?: string;
  wdh: number;
  rir?: Rir;
  zeit: string;
}

export interface Band {
  id: string;
  name: string;
  /** 1 = dünnstes */
  staerke: number;
  /** Wird nicht mehr vorgeschlagen, behält aber Namen und Stärke für den Verlauf. */
  archiviert: boolean;
}

export interface Bestand {
  stangeKg?: number;
  scheiben: { kg: number; anzahl: number }[];
}

export type Regel =
  | 'R0' | 'R1' | 'R2' | 'R3' | 'R4' | 'R5' | 'R6' | 'R7'
  | 'B0' | 'B1' | 'B2' | 'B3' | 'B4' | 'B5' | 'B6'
  | 'K0' | 'K1' | 'K2' | 'K3' | 'K4' | 'K5';

export interface Vorschlag {
  regel: Regel;
  /** Fehlt, wenn die App keine Zahl nennen kann. Dann bleibt das Feld leer. */
  kg?: number;
  bandId?: string;
  /** Pro Satz. Leer, wenn es keine Vorgabe gibt. */
  wdh: number[];
  /** Kurz, zum Beispiel „22,5 kg“ oder „etwa 10 % leichter als 22,5 kg“. */
  anweisung: string;
  begruendung: string;
  hinweis?: string;
}

export interface PlanTag {
  id: string;
  name: string;
  art: 'kraft' | 'ergometer' | 'pause';
  /** 1 = Montag … 7 = Sonntag */
  wochentage: number[];
  uebungen: { uebungId: string; ziel: Ziel }[];
}

export interface TrainingsUebung {
  uebungId: string;
  /** Kopie vom Trainingstag */
  ziel: Ziel;
  vorschlag?: Vorschlag;
  saetze: Satz[];
  uebersprungen?: boolean;
}

export interface Training {
  id: string;
  datum: Tag;
  planTagId: string;
  status: 'laufend' | 'fertig';
  beginn: string;
  ende?: string;
  /** Ende des laufenden Pausentimers, übersteht einen Neustart */
  pauseEnde?: string;
  uebungen: TrainingsUebung[];
}

/** Ein früheres Training dieser einen Übung. */
export interface VerlaufEintrag {
  datum: Tag;
  saetze: Satz[];
  vorschlag?: Pick<Vorschlag, 'regel' | 'kg'>;
}

export interface Anfrage {
  uebung: Pick<Uebung, 'lasttyp' | 'bandRolle'>;
  ziel: Ziel;
  verlauf: VerlaufEintrag[];
  bestand: Bestand;
  baender: Band[];
  heute: Tag;
}
