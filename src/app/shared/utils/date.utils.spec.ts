import { describe, expect, it } from 'vitest';
import { addDays, combineDateAndTime, toIsoWithOffset, toYmd } from './date.utils';

describe('toYmd', () => {
  it('usa la fecha local, no la UTC', () => {
    // 23:30 local del 9 de agosto: en UTC-6 esto ya es el día 10 en UTC.
    const date = new Date(2026, 7, 9, 23, 30);
    expect(toYmd(date)).toBe('2026-08-09');
  });

  it('rellena mes y día a dos dígitos', () => {
    expect(toYmd(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});

describe('toIsoWithOffset', () => {
  it('conserva la hora de pared que eligió el usuario', () => {
    const date = new Date(2026, 7, 10, 10, 0, 0);
    expect(toIsoWithOffset(date)).toMatch(/^2026-08-10T10:00:00[+-]\d{2}:\d{2}$/);
  });

  it('emite el offset local, no Z', () => {
    const iso = toIsoWithOffset(new Date(2026, 7, 10, 10, 0, 0));
    expect(iso.endsWith('Z')).toBe(false);
  });

  it('el instante resultante es el mismo que el de la fecha original', () => {
    const date = new Date(2026, 7, 10, 16, 45, 30);
    expect(new Date(toIsoWithOffset(date)).getTime()).toBe(date.getTime());
  });

  it('rellena horas y minutos a dos dígitos', () => {
    expect(toIsoWithOffset(new Date(2026, 7, 10, 9, 5, 3))).toContain('T09:05:03');
  });
});

describe('addDays', () => {
  it('avanza y retrocede días', () => {
    const base = new Date(2026, 7, 10, 12, 0, 0);
    expect(toYmd(addDays(base, 1))).toBe('2026-08-11');
    expect(toYmd(addDays(base, -1))).toBe('2026-08-09');
  });

  it('cruza el fin de mes', () => {
    expect(toYmd(addDays(new Date(2026, 7, 31, 12, 0, 0), 1))).toBe('2026-09-01');
  });

  it('no muta la fecha original', () => {
    const base = new Date(2026, 7, 10, 12, 0, 0);
    addDays(base, 5);
    expect(toYmd(base)).toBe('2026-08-10');
  });
});

describe('combineDateAndTime', () => {
  it('toma el día de la primera y la hora de la segunda', () => {
    const day = new Date(2026, 7, 10, 0, 0, 0);
    const time = new Date(1999, 0, 1, 16, 45, 0);
    const combined = combineDateAndTime(day, time);
    expect(toYmd(combined)).toBe('2026-08-10');
    expect(combined.getHours()).toBe(16);
    expect(combined.getMinutes()).toBe(45);
    expect(combined.getSeconds()).toBe(0);
  });

  it('no muta la fecha recibida', () => {
    const day = new Date(2026, 7, 10, 0, 0, 0);
    combineDateAndTime(day, new Date(1999, 0, 1, 16, 45, 0));
    expect(day.getHours()).toBe(0);
  });
});
