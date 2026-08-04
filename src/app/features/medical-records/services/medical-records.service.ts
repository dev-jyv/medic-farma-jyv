import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import {
  toDate,
  toHttpParams,
  unwrapEntity,
  unwrapList,
} from '../../../core/api/api.utils';
import {
  ApiEnvelope,
  AttachmentDownload,
  ListResult,
  MedicalRecord,
  MedicalRecordAttachment,
  MedicalRecordPayload,
  MedicalRecordType,
} from '../../../shared/models';

interface RawAttachment extends Omit<MedicalRecordAttachment, 'uploadedAt'> {
  uploadedAt: unknown;
}

interface RawRecord
  extends Omit<MedicalRecord, 'visitedAt' | 'createdAt' | 'updatedAt' | 'attachments'> {
  visitedAt: unknown;
  createdAt: unknown;
  updatedAt: unknown;
  attachments?: RawAttachment[];
}

const mapRecord = (raw: RawRecord): MedicalRecord => ({
  ...raw,
  visitedAt: toDate(raw.visitedAt),
  createdAt: toDate(raw.createdAt),
  updatedAt: toDate(raw.updatedAt),
  attachments: (raw.attachments ?? []).map((attachment) => ({
    ...attachment,
    uploadedAt: toDate(attachment.uploadedAt),
  })),
});

@Injectable({ providedIn: 'root' })
export class MedicalRecordsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/medical-records`;

  list(filters: {
    patientId?: string;
    doctorId?: string;
    type?: MedicalRecordType;
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
  } = {}): Observable<ListResult<MedicalRecord>> {
    return this.http
      .get<ApiEnvelope<RawRecord[]>>(this.baseUrl, { params: toHttpParams({ ...filters }) })
      .pipe(
        map(unwrapList),
        map((result) => ({ ...result, items: result.items.map(mapRecord) })),
      );
  }

  /** Línea de tiempo del paciente (endpoint dedicado, ya ordenado por fecha). */
  timeline(
    patientId: string,
    filters: { page?: number; limit?: number } = {},
  ): Observable<ListResult<MedicalRecord>> {
    return this.http
      .get<ApiEnvelope<RawRecord[]>>(`${environment.apiBaseUrl}/patients/${patientId}/records`, {
        params: toHttpParams({ ...filters }),
      })
      .pipe(
        map(unwrapList),
        map((result) => ({ ...result, items: result.items.map(mapRecord) })),
      );
  }

  get(id: string): Observable<MedicalRecord> {
    return this.http
      .get<ApiEnvelope<RawRecord>>(`${this.baseUrl}/${id}`)
      .pipe(map(unwrapEntity), map(mapRecord));
  }

  create(payload: MedicalRecordPayload): Observable<MedicalRecord> {
    return this.http
      .post<ApiEnvelope<RawRecord>>(this.baseUrl, payload)
      .pipe(map(unwrapEntity), map(mapRecord));
  }

  update(id: string, payload: Partial<MedicalRecordPayload>): Observable<MedicalRecord> {
    return this.http
      .patch<ApiEnvelope<RawRecord>>(`${this.baseUrl}/${id}`, payload)
      .pipe(map(unwrapEntity), map(mapRecord));
  }

  /**
   * Sube el archivo a la nota. El backend lo espera en el campo `file` de un
   * `multipart/form-data`; no se fija `Content-Type` a mano para que el navegador
   * agregue el `boundary`.
   */
  uploadAttachment(id: string, file: File): Observable<MedicalRecord> {
    const form = new FormData();
    form.append('file', file, file.name);
    return this.http
      .post<ApiEnvelope<RawRecord>>(`${this.baseUrl}/${id}/attachments`, form)
      .pipe(map(unwrapEntity), map(mapRecord));
  }

  /** URL temporal de descarga; se pide al abrir el archivo, no al listar. */
  attachmentUrl(id: string, attachmentId: string): Observable<AttachmentDownload> {
    return this.http
      .get<ApiEnvelope<AttachmentDownload>>(
        `${this.baseUrl}/${id}/attachments/${attachmentId}/url`,
      )
      .pipe(map(unwrapEntity));
  }

  removeAttachment(id: string, attachmentId: string): Observable<MedicalRecord> {
    return this.http
      .delete<ApiEnvelope<RawRecord>>(`${this.baseUrl}/${id}/attachments/${attachmentId}`)
      .pipe(map(unwrapEntity), map(mapRecord));
  }
}
