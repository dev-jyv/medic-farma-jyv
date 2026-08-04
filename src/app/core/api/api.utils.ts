import { HttpErrorResponse } from '@angular/common/http';
import { ApiEnvelope, ApiErrorBody, EMPTY_META, ListResult } from '../../shared/models';

/**
 * El backend responde siempre `{ data, meta? }`, pero los timestamps llegan como
 * objetos `{ _seconds, _nanoseconds }` (serialización del `Timestamp` de
 * firebase-admin), como epoch o como string ISO según el campo. Todo eso se
 * normaliza aquí, una sola vez, en vez de en cada componente.
 */
export const toDate = (value: unknown): Date => {
  if (value instanceof Date) {
    return value;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    return new Date(value);
  }
  if (value && typeof value === 'object') {
    const candidate = value as { _seconds?: number; seconds?: number };
    const seconds = candidate._seconds ?? candidate.seconds;
    if (typeof seconds === 'number') {
      return new Date(seconds * 1000);
    }
  }
  return new Date(NaN);
};

export const toDateOrNull = (value: unknown): Date | null => {
  if (value === null || value === undefined) {
    return null;
  }
  const date = toDate(value);
  return Number.isNaN(date.getTime()) ? null : date;
};

export const unwrapEntity = <T>(response: ApiEnvelope<T>): T => response.data;

export const unwrapList = <T>(response: ApiEnvelope<T[]>): ListResult<T> => ({
  items: response.data ?? [],
  meta: response.meta ?? { ...EMPTY_META, total: response.data?.length ?? 0 },
});

/** Mensaje que ya viene en español desde el backend; el genérico es el último recurso. */
export const getApiErrorMessage = (
  error: unknown,
  fallback = 'Ocurrió un error inesperado',
): string => {
  if (error instanceof HttpErrorResponse) {
    const body = error.error as ApiErrorBody | string | null;
    if (typeof body === 'string' && body.trim()) {
      return body;
    }
    const message = (body as ApiErrorBody | null)?.error?.message;
    if (message) {
      return message;
    }
    if (error.status === 0) {
      return 'No se pudo conectar con el servidor';
    }
  }
  return fallback;
};

export const getApiErrorCode = (error: unknown): string | null => {
  if (error instanceof HttpErrorResponse) {
    return (error.error as ApiErrorBody | null)?.error?.code ?? null;
  }
  return null;
};

/** Descarta `null`/`undefined`/`''` para no mandar filtros vacíos como query params. */
export const toHttpParams = (
  source: Record<string, string | number | boolean | null | undefined>,
): Record<string, string> => {
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(source)) {
    if (value === null || value === undefined || value === '') {
      continue;
    }
    params[key] = String(value);
  }
  return params;
};
