/** Sobre de respuesta del backend jyv: `{ data, meta? }`. */
export interface ApiEnvelope<T> {
  data: T;
  meta?: ListMeta;
}

export interface ListMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ListResult<T> {
  items: T[];
  meta: ListMeta;
}

/** Error del backend: `{ error: { code, message } }`. */
export interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

export const EMPTY_META: ListMeta = { page: 1, limit: 50, total: 0, totalPages: 0 };
