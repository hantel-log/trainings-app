import { describe, expect, it } from 'vitest';
import {
  enthaeltEingebettetesBild,
  gefundeneBegriffe,
  istFremdesBild,
  istPrivat,
  sperrlisteLesen,
} from './datenschutz-regeln.ts';

describe('Datenschutz-Prüfung', () => {
  it('erkennt private Dateien', () => {
    expect(istPrivat('private/quellen/plan.html')).toBe(true);
    expect(istPrivat('Private/x.txt')).toBe(true);
    expect(istPrivat('public/paket.json')).toBe(true);
    expect(istPrivat('src/private-paket.ts')).toBe(false);
    expect(istPrivat('package.json')).toBe(false);
  });
  it('lässt nur die App-Symbole als Bilder zu', () => {
    expect(istFremdesBild('icons/icon-192.png')).toBe(false);
    expect(istFremdesBild('bilder/curl-0.JPG')).toBe(true);
    expect(istFremdesBild('index.html')).toBe(false);
  });
  it('erkennt eingebettete Bilder', () => {
    expect(enthaeltEingebettetesBild('src="data:image/jpeg;base64,AAAA"')).toBe(true);
    expect(enthaeltEingebettetesBild('const a = 1')).toBe(false);
  });
  it('liest die Sperrliste ohne Leerzeilen und Kommentare', () => {
    expect(sperrlisteLesen('# Namen\r\nMuster\r\n\r\n a.b@example.org \n')).toEqual(['Muster', 'a.b@example.org']);
  });
  it('findet ganze Wörter, auch mit Umlaut und Sonderzeichen', () => {
    expect(gefundeneBegriffe('Hallo MUSTER!', ['Muster'])).toEqual(['Muster']);
    expect(gefundeneBegriffe('Bemusterung, Müstern', ['Muster', 'müster'])).toEqual([]);
    expect(gefundeneBegriffe('ist Übelkeit da', ['übelkeit'])).toEqual(['übelkeit']);
    expect(gefundeneBegriffe('aXb@example.org', ['a.b@example.org'])).toEqual([]);
  });
  it('findet mit Sternen auch Wortteile', () => {
    expect(gefundeneBegriffe('Bemusterung', ['*Muster*'])).toEqual(['*Muster*']);
    expect(gefundeneBegriffe('Musterung', ['Muster*'])).toEqual(['Muster*']);
    expect(gefundeneBegriffe('Bemusterung', ['Muster*'])).toEqual([]);
    expect(gefundeneBegriffe('irgendwas', ['*', '**'])).toEqual([]);
  });
});
