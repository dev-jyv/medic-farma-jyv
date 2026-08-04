import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { toDate, toDateOrNull, toHttpParams, unwrapEntity, unwrapList } from '../../../core/api/api.utils';
import {
  ApiEnvelope,
  ListResult,
  Patient,
  PatientOverview,
  PatientPayload,
} from '../../../shared/models';

interface RawPatient extends Omit<Patient, 'birthDate' | 'createdAt' | 'updatedAt'> {
  birthDate: unknown;
  createdAt: unknown;
  updatedAt: unknown;
}

const mapPatient = (raw: RawPatient): Patient => ({
  ...raw,
  birthDate: toDate(raw.birthDate),
  createdAt: toDate(raw.createdAt),
  updatedAt: toDate(raw.updatedAt),
});

@Injectable({ providedIn: 'root' })
export class PatientsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/patients`;

  list(filters: {
    search?: string;
    includeInactive?: boolean;
    page?: number;
    limit?: number;
  } = {}): Observable<ListResult<Patient>> {
    return this.http
      .get<ApiEnvelope<RawPatient[]>>(this.baseUrl, {
        params: toHttpParams({
          search: filters.search,
          includeInactive: filters.includeInactive ? 'true' : undefined,
          page: filters.page,
          limit: filters.limit,
        }),
      })
      .pipe(
        map(unwrapList),
        map((result) => ({ ...result, items: result.items.map(mapPatient) })),
      );
  }

  get(id: string): Observable<Patient> {
    return this.http
      .get<ApiEnvelope<RawPatient>>(`${this.baseUrl}/${id}`)
      .pipe(map(unwrapEntity), map(mapPatient));
  }

  /** Encabezado del expediente: paciente + conteos de notas y citas próximas. */
  overview(id: string): Observable<PatientOverview> {
    return this.http
      .get<ApiEnvelope<{ patient: RawPatient; recordCount: number; upcomingAppointments: number;
        lastVisitAt: unknown; }>>(`${this.baseUrl}/${id}/overview`)
      .pipe(
        map(unwrapEntity),
        map((data) => ({
          patient: mapPatient(data.patient),
          recordCount: data.recordCount,
          upcomingAppointments: data.upcomingAppointments,
          lastVisitAt: toDateOrNull(data.lastVisitAt),
        })),
      );
  }

  create(payload: PatientPayload): Observable<Patient> {
    return this.http
      .post<ApiEnvelope<RawPatient>>(this.baseUrl, payload)
      .pipe(map(unwrapEntity), map(mapPatient));
  }

  update(id: string, payload: Partial<PatientPayload>): Observable<Patient> {
    return this.http
      .patch<ApiEnvelope<RawPatient>>(`${this.baseUrl}/${id}`, payload)
      .pipe(map(unwrapEntity), map(mapPatient));
  }

  /** Baja lógica: el expediente se conserva, el paciente sale del padrón activo. */
  deactivate(id: string): Observable<Patient> {
    return this.update(id, { isActive: false });
  }
}
