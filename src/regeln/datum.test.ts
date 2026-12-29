import { describe, expect, it } from 'vitest';
import { lokalerTag, plusTage, tagAusgeschrieben, tageZwischen, tagKurz, wochentag } from './datum.ts';

describe('lokalerTag (Europe/Berlin)', () => {
  it('läuft in der richtigen Zeitzone', () => {
    expect(new Date('2027-01-04T12:00:00Z').getHours()).toBe(13);
  });
  it('wechselt genau um Mitternacht', () => {
    expect(lokalerTag(new Date(2027, 0, 4, 23, 59, 59))).toBe('2027-01-04');
    expect(lokalerTag(new Date(2027, 0, 5, 0, 0, 0))).toBe('2027-01-05');
  });
  it('liefert kurz nach Mitternacht nicht den Vortag', () => {
    // 00:30 in Berlin ist in UTC noch der Tag davor.
    expect(lokalerTag(new Date('2027-01-04T23:30:00Z'))).toBe('2027-01-05');
  });
  it('kann Monats- und Jahreswechsel', () => {
    expect(lokalerTag(new Date('2027-01-31T23:30:00Z'))).toBe('2027-02-01');
    expect(lokalerTag(new Date('2026-12-31T23:30:00Z'))).toBe('2027-01-01');
  });
  it('kann beide Zeitumstellungen', () => {
    expect(lokalerTag(new Date('2027-03-27T23:30:00Z'))).toBe('2027-03-28');
    expect(lokalerTag(new Date('2027-03-28T21:59:59Z'))).toBe('2027-03-28');
    expect(lokalerTag(new Date('2027-03-28T22:00:00Z'))).toBe('2027-03-29');
    expect(lokalerTag(new Date('2027-10-31T22:59:59Z'))).toBe('2027-10-31');
    expect(lokalerTag(new Date('2027-10-31T23:00:00Z'))).toBe('2027-11-01');
  });
});

describe('Wochentag', () => {
  it('zählt von Montag = 1 bis Sonntag = 7', () => {
    expect(wochentag('2027-01-04')).toBe(1);
    expect(wochentag('2027-01-10')).toBe(7);
  });
  it('schreibt den Tag aus', () => {
    expect(tagAusgeschrieben('2027-03-28')).toBe('Sonntag, 28. März');
  });
  it('lehnt anderes Format ab', () => {
    expect(() => wochentag('4.1.2027')).toThrow();
  });
});

describe('Rechnen mit Tagen', () => {
  it('zählt über Zeitumstellung, Monat und Jahr', () => {
    expect(tageZwischen('2027-03-27', '2027-03-29')).toBe(2);
    expect(tageZwischen('2027-10-30', '2027-11-01')).toBe(2);
    expect(tageZwischen('2026-12-31', '2027-01-01')).toBe(1);
    expect(plusTage('2028-02-28', 2)).toBe('2028-03-01');
  });
  it('schreibt kurz', () => {
    expect(tagKurz('2027-01-04')).toBe('04.01.');
  });
});
