export type AppointmentStatus =
  | 'scheduled'
  | 'confirmed'
  | 'in_progress'
  | 'completed'
  | 'cancelled'
  | 'no_show';

export interface Appointment {
  id: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  startAt: Date;
  endAt: Date;
  durationMinutes: number;
  reason?: string;
  status: AppointmentStatus;
  notes?: string;
  cancelReason?: string;
  medicalRecordId?: string;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface AppointmentPayload {
  patientId: string;
  doctorId?: string | null;
  /** ISO 8601 con offset. */
  startAt: string;
  durationMinutes: number;
  reason?: string | null;
  notes?: string | null;
}

export interface ReschedulePayload {
  startAt: string;
  durationMinutes?: number | null;
  reason?: string | null;
}

export interface AvailabilitySlot {
  startAt: Date;
  endAt: Date;
}

export interface Availability {
  date: string;
  doctorId: string;
  durationMinutes: number;
  slots: AvailabilitySlot[];
}

/** Bloque de atención tal como lo publica `GET /appointments/settings`; `weekday` 0 = domingo. */
export interface WorkingHourBlock {
  weekday: number;
  /** `HH:mm` local del consultorio. */
  startTime: string;
  endTime: string;
}

/**
 * Parámetros de operación del consultorio. Vienen del backend
 * (`constants/clinic.ts`) para que el calendario no mantenga una segunda copia
 * del horario que se desincroniza en cuanto cambia el del servidor.
 */
export interface ClinicSettings {
  timeZone: string;
  defaultDurationMinutes: number;
  slotGridMinutes: number;
  maxCalendarRangeDays: number;
  workingHours: WorkingHourBlock[];
}

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  scheduled: 'Agendada',
  confirmed: 'Confirmada',
  in_progress: 'En consulta',
  completed: 'Atendida',
  cancelled: 'Cancelada',
  no_show: 'No asistió',
};

/** Severidad del `p-tag` por estado. */
export const STATUS_SEVERITY: Record<
  AppointmentStatus,
  'success' | 'secondary' | 'info' | 'warn' | 'danger' | 'contrast'
> = {
  scheduled: 'info',
  confirmed: 'success',
  in_progress: 'warn',
  completed: 'contrast',
  cancelled: 'danger',
  no_show: 'secondary',
};

/** Color del evento en el calendario. */
export const STATUS_COLORS: Record<AppointmentStatus, string> = {
  scheduled: '#0ea5e9',
  confirmed: '#059669',
  in_progress: '#d97706',
  completed: '#475569',
  cancelled: '#dc2626',
  no_show: '#78716c',
};

/**
 * Transiciones que acepta el backend (`ALLOWED_TRANSITIONS` en
 * `appointments.service.ts`). Se replica aquí para no ofrecer botones que la API
 * va a rechazar con 400.
 */
export const ALLOWED_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  scheduled: ['confirmed', 'in_progress', 'cancelled', 'no_show'],
  confirmed: ['in_progress', 'cancelled', 'no_show'],
  in_progress: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
  no_show: [],
};

export const DURATION_OPTIONS = [15, 20, 30, 45, 60, 90].map((value) => ({
  value,
  label: `${value} min`,
}));
