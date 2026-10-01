import { HttpErrorResponse } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import {
  getApiErrorCode,
  getApiErrorMessage,
  toDate,
  toDateOrNull,
  toHttpParams,
  unwrapEntity,
  unwrapList,
} from './api.utils';

describe('toDate', () => {
  it('normaliza el Timestamp serializado de firebase-admin', () => {
    expect(toDate({ _seconds: 1785545917, _nanoseconds: 0 }).getTime()).toBe(1785545917000);
  });

  it('acepta la variante `seconds` sin guion bajo', () => {
    expect(toDate({ seconds: 1785545917 }).getTime()).toBe(1785545917000);
  });

  it('acepta ISO y epoch en milisegundos', () => {
    expect(toDate('2026-08-10T16:00:00.000Z').toISOString()).toBe('2026-08-10T16:00:00.000Z');
    expect(toDate(1785545917000).getTime()).toBe(1785545917000);
  });

  it('devuelve la misma instancia si ya es Date', () => {
    const date = new Date(2026, 7, 10);
    expect(toDate(date)).toBe(date);
  });

  it('devuelve una fecha inválida ante un valor que no reconoce', () => {
    expect(Number.isNaN(toDate(null).getTime())).toBe(true);
    expect(Number.isNaN(toDate({ foo: 'bar' }).getTime())).toBe(true);
  });
});

describe('toDateOrNull', () => {
  it('mapea null/undefined a null', () => {
    expect(toDateOrNull(null)).toBeNull();
    expect(toDateOrNull(undefined)).toBeNull();
  });

  it('mapea una fecha inválida a null en vez de propagar NaN', () => {
    expect(toDateOrNull('no es fecha')).toBeNull();
  });

  it('convierte un valor válido', () => {
    expect(toDateOrNull({ _seconds: 1785545917 })?.getTime()).toBe(1785545917000);
  });
});

describe('unwrapEntity / unwrapList', () => {
  it('saca `data` del sobre', () => {
    expect(unwrapEntity({ data: { id: 'p1' } })).toEqual({ id: 'p1' });
  });

  it('conserva el `meta` de la lista', () => {
    const meta = { page: 2, limit: 10, total: 25, totalPages: 3 };
    expect(unwrapList({ data: [{ id: 'p1' }], meta })).toEqual({ items: [{ id: 'p1' }], meta });
  });

  it('inventa un `meta` con el total real cuando el backend no lo manda', () => {
    const result = unwrapList<{ id: string }>({ data: [{ id: 'a' }, { id: 'b' }] });
    expect(result.items).toHaveLength(2);
    expect(result.meta.total).toBe(2);
  });

  it('tolera `data` ausente y no revienta el listado', () => {
    const result = unwrapList<{ id: string }>({ data: undefined as never });
    expect(result.items).toEqual([]);
    expect(result.meta.total).toBe(0);
  });
});

describe('getApiErrorMessage', () => {
  const httpError = (body: unknown, status = 400) =>
    new HttpErrorResponse({ error: body, status });

  it('usa el mensaje en español del backend', () => {
    expect(getApiErrorMessage(httpError({ error: { code: 'conflict', message: 'El horario ya está ocupado' } })))
      .toBe('El horario ya está ocupado');
  });

  it('acepta un cuerpo de texto plano', () => {
    expect(getApiErrorMessage(httpError('Servicio no disponible'))).toBe('Servicio no disponible');
  });

  it('distingue el fallo de red (status 0)', () => {
    expect(getApiErrorMessage(httpError(null, 0))).toBe('No se pudo conectar con el servidor');
  });

  it('cae al mensaje de respaldo cuando el error no es HTTP', () => {
    expect(getApiErrorMessage(new Error('boom'), 'No se pudo guardar')).toBe('No se pudo guardar');
  });
});

describe('getApiErrorCode', () => {
  it('devuelve el código del sobre de error', () => {
    const error = new HttpErrorResponse({ error: { error: { code: 'slot_taken', message: 'x' } } });
    expect(getApiErrorCode(error)).toBe('slot_taken');
  });

  it('devuelve null si no hay código o el error no es HTTP', () => {
    expect(getApiErrorCode(new HttpErrorResponse({ error: {} }))).toBeNull();
    expect(getApiErrorCode(new Error('boom'))).toBeNull();
  });
});

describe('toHttpParams', () => {
  it('descarta null, undefined y cadena vacía', () => {
    expect(toHttpParams({ search: '', page: null, limit: undefined, doctorId: 'd1' }))
      .toEqual({ doctorId: 'd1' });
  });

  it('convierte números y booleanos a string', () => {
    expect(toHttpParams({ page: 2, includeInactive: true })).toEqual({
      page: '2',
      includeInactive: 'true',
    });
  });

  it('conserva el 0 y el false, que sí son filtros válidos', () => {
    expect(toHttpParams({ page: 0, includeInactive: false })).toEqual({
      page: '0',
      includeInactive: 'false',
    });
  });
});
