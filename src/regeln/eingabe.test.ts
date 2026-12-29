import { describe, expect, it } from 'vitest';
import { zahlLesen } from './eingabe.ts';

describe('zahlLesen', () => {
  it.each([['2,5', 2.5], ['2.5', 2.5], [' 12 ', 12], ['0', 0], ['2,', 2]])('%s', (text, zahl) => {
    expect(zahlLesen(text)).toBe(zahl);
  });
  it.each(['', 'abc', '-2', '1,2,3', '1e3', ',5', '2 5'])('lehnt „%s“ ab', (text) => {
    expect(zahlLesen(text)).toBeUndefined();
  });
});
