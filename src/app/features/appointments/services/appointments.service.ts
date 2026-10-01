import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable, shareReplay } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { toDate, toHttpParams, unwrapEntity, unwrapList } from '../../../core/api/api.utils';
import {
  ApiEnvelope,
  Appointment,
  AppointmentPayload,
  AppointmentStatus,
  Availability,
  ClinicSettings,
  DoctorOption,
  ListResult,
  ReschedulePayload,
} from '../../../shared/models';

interface RawAppointment
  extends Omit<Appointment, 'startAt' | 'endAt' | 'createdAt' | 'updatedAt'> {
  startAt: unknown;
  endAt: unknown;
  createdAt: unknown;
  updatedAt: unknown;
}

const mapAppointment = (raw: RawAppointment): Appointment => ({
  ...raw,
  startAt: toDate(raw.startAt),
  endAt: toDate(raw.endAt),
  createdAt: toDate(raw.createdAt),
  updatedAt: toDate(raw.updatedAt),
});

@Injectable({ providedIn: 'root' })
export class AppointmentsService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiBaseUrl}/appointments`;
  private settings$?: Observable<ClinicSettings>;

  list(filters: {
    patientId?: string;
    doctorId?: string;
    status?: AppointmentStatus;
    from?: string;
    to?: string;
    page?: number;
    limit?: number;
  } = {}): Observable<ListResult<Appointment>> {
    return this.http
      .get<ApiEnvelope<RawAppointment[]>>(this.baseUrl, { params: toHttpParams({ ...filters }) })
      .pipe(
        map(unwrapList),
        map((result) => ({ ...result, items: result.items.map(mapAppointment) })),
      );
  }

  /** Rango completo sin paginar: es lo que pinta el calendario. */
  calendar(from: string, to: string, doctorId?: string): Observable<Appointment[]> {
    return this.http
      .get<ApiEnvelope<RawAppointment[]>>(`${this.baseUrl}/calendar`, {
        params: toHttpParams({ from, to, doctorId }),
      })
      .pipe(map(unwrapEntity), map((items) => items.map(mapAppointment)));
  }

  /**
   * Horario y parámetros de la agenda. Se cachea: son constantes del backend y
   * el calendario los pide en cada navegación de rango.
   */
  settings(): Observable<ClinicSettings> {
    this.settings$ ??= this.http
      .get<ApiEnvelope<ClinicSettings>>(`${this.baseUrl}/settings`)
      .pipe(map(unwrapEntity), shareReplay({ bufferSize: 1, refCount: false }));
    return this.settings$;
  }

  doctors(): Observable<DoctorOption[]> {
    return this.http
      .get<ApiEnvelope<DoctorOption[]>>(`${this.baseUrl}/doctors`)
      .pipe(map(unwrapEntity));
  }

  availability(date: string, doctorId?: string, durationMinutes?: number): Observable<Availability> {
    return this.http
      .get<ApiEnvelope<{ date: string; doctorId: string; durationMinutes: number;
        slots: Array<{ startAt: string; endAt: string }>; }>>(`${this.baseUrl}/availability`, {
        params: toHttpParams({ date, doctorId, durationMinutes }),
      })
      .pipe(
        map(unwrapEntity),
        map((data) => ({
          ...data,
          slots: data.slots.map((slot) => ({
            startAt: toDate(slot.startAt),
            endAt: toDate(slot.endAt),
          })),
        })),
      );
  }

  get(id: string): Observable<Appointment> {
    return this.http
      .get<ApiEnvelope<RawAppointment>>(`${this.baseUrl}/${id}`)
      .pipe(map(unwrapEntity), map(mapAppointment));
  }

  create(payload: AppointmentPayload): Observable<Appointment> {
    return this.http
      .post<ApiEnvelope<RawAppointment>>(this.baseUrl, payload)
      .pipe(map(unwrapEntity), map(mapAppointment));
  }

  update(id: string, payload: { reason?: string | null; notes?: string | null }) {
    return this.http
      .patch<ApiEnvelope<RawAppointment>>(`${this.baseUrl}/${id}`, payload)
      .pipe(map(unwrapEntity), map(mapAppointment));
  }

  reschedule(id: string, payload: ReschedulePayload): Observable<Appointment> {
    return this.http
      .post<ApiEnvelope<RawAppointment>>(`${this.baseUrl}/${id}/reschedule`, payload)
      .pipe(map(unwrapEntity), map(mapAppointment));
  }

  /** El backend exige `cancelReason` cuando el estado nuevo es `cancelled`. */
  changeStatus(
    id: string,
    status: AppointmentStatus,
    cancelReason?: string,
  ): Observable<Appointment> {
    return this.http
      .post<ApiEnvelope<RawAppointment>>(`${this.baseUrl}/${id}/status`, { status, cancelReason })
      .pipe(map(unwrapEntity), map(mapAppointment));
  }
}
