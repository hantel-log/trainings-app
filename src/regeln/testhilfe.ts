import type { Anfrage, Bestand, Rir, Satz, VerlaufEintrag } from './typen.ts';

/** '8@1 8@3 7' → drei Sätze, der letzte ohne RIR. */
export function saetze(text: string, last: Pick<Satz, 'kg' | 'bandId'> = {}): Satz[] {
  return text.split(' ').map((teil, index) => {
    const [wdh, rir] = teil.split('@');
    return {
      nr: index + 1,
      wdh: Number(wdh),
      zeit: '2027-01-01T10:00:00.000Z',
      ...last,
      ...(rir === undefined ? {} : { rir: Number(rir) as Rir }),
    };
  });
}

export function kh(datum: string, kg: number, text: string, vorschlag?: VerlaufEintrag['vorschlag']): VerlaufEintrag {
  return { datum, saetze: saetze(text, { kg }), ...(vorschlag ? { vorschlag } : {}) };
}

export function band(datum: string, bandId: string, text: string): VerlaufEintrag {
  return { datum, saetze: saetze(text, { bandId }) };
}

export const LEER: Bestand = { scheiben: [] };

/** SPEC 5.2: Stange 2 kg, je 4 Scheiben. */
export const SPEC_BESTAND: Bestand = {
  stangeKg: 2,
  scheiben: [1.25, 2, 2.5, 5].map((kg) => ({ kg, anzahl: 4 })),
};

/** Zwei gleiche Hanteln: je Größe `stueck` Scheiben pro Seite. */
export function bestand(stangeKg: number, ...scheibenJeSeite: [kg: number, stueck: number][]): Bestand {
  return { stangeKg, scheiben: scheibenJeSeite.map(([kg, stueck]) => ({ kg, anzahl: stueck * 4 })) };
}

export function anfrage(
  lo: number | undefined,
  hi: number | undefined,
  verlauf: VerlaufEintrag[],
  heute: string,
  rest: Partial<Anfrage> = {},
): Anfrage {
  return {
    uebung: { lasttyp: '2KH' },
    ziel: { saetze: 2, pauseSek: 150, ...(lo === undefined ? {} : { lo }), ...(hi === undefined ? {} : { hi }) },
    verlauf,
    bestand: LEER,
    baender: [],
    heute,
    ...rest,
  };
}
