import { describe, expect, it } from 'vitest';
import { backupFaellig } from './backup-erinnerung.ts';

const t = (datum: string, status: 'fertig' | 'laufend' = 'fertig') => ({ datum, beginn: `${datum}T17:00:00.000Z`, status });
const backup = { zeitpunkt: '2027-01-04T12:00:00.000Z', tag: '2027-01-04' };

describe('Erinnerung ans Backup', () => {
  it('kommt ohne Trainings nie', () => {
    expect(backupFaellig([], undefined, '2027-03-01')).toBe(false);
    expect(backupFaellig([t('2027-01-01', 'laufend')], undefined, '2027-03-01')).toBe(false);
  });
  it('kommt nach 7 Tagen', () => {
    expect(backupFaellig([t('2027-01-01')], backup, '2027-01-10')).toBe(false);
    expect(backupFaellig([t('2027-01-01')], backup, '2027-01-11')).toBe(true);
    expect(backupFaellig([t('2027-01-01')], undefined, '2027-01-07')).toBe(false);
    expect(backupFaellig([t('2027-01-01')], undefined, '2027-01-08')).toBe(true);
  });
  it('kommt nach 4 Trainings seit dem Backup', () => {
    const drei = [t('2027-01-01'), t('2027-01-04'), t('2027-01-05'), t('2027-01-06')];
    expect(backupFaellig(drei, backup, '2027-01-07')).toBe(false);
    expect(backupFaellig([...drei, t('2027-01-07')], backup, '2027-01-07')).toBe(true);
  });
});
