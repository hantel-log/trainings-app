/** Alle Zahlen der Progressionsregeln (SPEC, Abschnitt 5). */

export const HOECHSTGEWICHT_KG = 40;

/** Pausen */
export const PAUSE_TAGE = 14;
export const LANGE_PAUSE_TAGE = 28;

/** Leichter werden: angestrebter Anteil und Untergrenze */
export const LEICHTER = { anteil: 0.9, untergrenze: 0.8 } as const;
export const LEICHTER_LANGE_PAUSE = { anteil: 0.8, untergrenze: 0.7 } as const;
export const UNTERGRENZE_ZU_SCHWER = 0.7;
export const WDH_ABZUG = 2;

/** Rückweg nach langer Pause: Zwischenstufe höchstens bei diesem Anteil des alten Gewichts */
export const ZWISCHENSTUFE_ANTEIL = 0.9;
/** Ohne Bestand schätzt der Nutzer das Gewicht. So weit darf er danebenliegen. */
export const SCHAETZ_TOLERANZ = 0.05;

/** Reserve in Wdh über hi: für die Rückkehr, ohne Bestand und auf der schwersten Stufe */
export const EXTRA_WDH = 2;
/** Ab diesem RIR unterschätzt die Formel eher. Mehr wird auch nicht angerechnet. */
export const VIEL_RESERVE_RIR = 3;

/** Steigern */
export const ZIEL_WDH_SPIELRAUM = 3;
export const HOECHSTE_WDH = 25;

/** Entlasten nach so vielen Trainings ohne Fortschritt */
export const STILLSTAND_TRAININGS = 4;

export const EINSTIEG_TAGE = 14;
export const ZIEL_RIR = [1, 2] as const;
export const ZIEL_RIR_EINSTIEG = [2, 3] as const;

/** Erinnerung ans Backup */
export const BACKUP_NACH_TAGEN = 7;
export const BACKUP_NACH_TRAININGS = 4;

/** Training */
export const VERWAIST_NACH_STUNDEN = 3;
export const HOECHSTES_HANDGEWICHT_KG = 200;
export const HOECHSTE_EINGABE_WDH = 99;
export const SCHRITT_OHNE_BESTAND_KG = 0.5;
export const PAUSEN_SCHRITT_SEK = 15;
export const HOECHSTE_PAUSE_SEK = 600;

/** Körpergewicht */
export const SCHNITT_TAGE = 7;
/** Ab dieser Abweichung fragt die App vor dem Speichern nach */
export const GEWICHT_NACHFRAGE_ANTEIL = 0.05;
export const KOERPERGEWICHT_MIN_KG = 20;
export const KOERPERGEWICHT_MAX_KG = 300;

/** Ergometer */
export const ERGOMETER_START_MIN = 35;
export const ERGOMETER_ZIEL_MIN = 45;
export const ERGOMETER_ERHOEHEN_NACH_TAGEN = 28;
export const ERGOMETER_ERHOEHEN_AB_EINHEITEN = 6;
export const ERGOMETER_MAX_MIN = 300;
export const PULS_MIN = 30;
export const PULS_MAX = 250;

/** Gegen Rundungsfehler beim Vergleichen */
export const EPSILON = 1e-6;
