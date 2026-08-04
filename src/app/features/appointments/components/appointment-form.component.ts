import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { InputTextModule } from 'primeng/inputtext';
import { getApiErrorMessage } from '../../../core/api/api.utils';
import { AuthService } from '../../../core/auth/auth.service';
import {
  Appointment,
  AvailabilitySlot,
  DoctorOption,
  DURATION_OPTIONS,
  Patient,
} from '../../../shared/models';
import { toIsoWithOffset, toYmd } from '../../../shared/utils/date.utils';
import { PatientsService } from '../../patients/services/patients.service';
import { AppointmentsService } from '../services/appointments.service';

/**
 * Agenda una cita nueva o reagenda una existente. Ofrece los huecos libres que
 * calcula el backend (`GET /appointments/availability`) en vez de dejar teclear
 * una hora que después rebota con 409 o fuera de horario.
 */
@Component({
  selector: 'app-appointment-form',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    AutoCompleteModule,
    ButtonModule,
    DatePickerModule,
    DialogModule,
    InputTextModule,
    SelectModule,
    TextareaModule,
  ],
  templateUrl: './appointment-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppointmentFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly appointments = inject(AppointmentsService);
  private readonly patients = inject(PatientsService);
  private readonly messages = inject(MessageService);
  private readonly auth = inject(AuthService);

  readonly visible = input(false);
  /** Cita a reagendar; `null` para una nueva. */
  readonly appointment = input<Appointment | null>(null);
  /** Paciente fijo (cuando se agenda desde su expediente). */
  readonly fixedPatient = input<Patient | null>(null);
  readonly doctors = input<DoctorOption[]>([]);
  /** Día preseleccionado al abrir desde un clic en el calendario. */
  readonly initialDate = input<Date | null>(null);

  readonly closed = output<void>();
  readonly saved = output<Appointment>();

  readonly saving = signal(false);
  readonly slots = signal<AvailabilitySlot[]>([]);
  readonly loadingSlots = signal(false);
  readonly patientSuggestions = signal<Patient[]>([]);
  readonly durationOptions = DURATION_OPTIONS;
  readonly minDate = new Date();

  readonly form = this.fb.nonNullable.group({
    patient: this.fb.control<Patient | null>(null, [Validators.required]),
    doctorId: this.fb.control<string | null>(null),
    date: this.fb.control<Date | null>(new Date(), [Validators.required]),
    durationMinutes: this.fb.nonNullable.control<number>(30, [Validators.required]),
    slot: this.fb.control<AvailabilitySlot | null>(null, [Validators.required]),
    reason: [''],
    notes: [''],
  });

  constructor() {
    effect(() => {
      if (!this.visible()) {
        return;
      }
      const appointment = this.appointment();
      const fixed = this.fixedPatient();

      this.form.reset({
        patient: fixed ?? null,
        doctorId: appointment?.doctorId ?? this.auth.profile()?.uid ?? null,
        date: appointment?.startAt ?? this.initialDate() ?? new Date(),
        durationMinutes: appointment?.durationMinutes ?? 30,
        slot: null,
        reason: appointment?.reason ?? '',
        notes: appointment?.notes ?? '',
      });
      this.loadSlots();
    });
  }

  close(): void {
    this.closed.emit();
  }

  /** Reagendar no cambia paciente ni doctor: para eso se cancela y se crea otra. */
  get isReschedule(): boolean {
    return this.appointment() !== null;
  }

  searchPatients(event: AutoCompleteCompleteEvent): void {
    this.patients.list({ search: event.query, limit: 10 }).subscribe({
      next: (result) => this.patientSuggestions.set(result.items),
      error: () => this.patientSuggestions.set([]),
    });
  }

  loadSlots(): void {
    const { date, durationMinutes, doctorId } = this.form.getRawValue();
    if (!date) {
      return;
    }
    this.loadingSlots.set(true);
    this.form.controls.slot.setValue(null);
    this.appointments
      .availability(toYmd(date), doctorId ?? undefined, durationMinutes)
      .subscribe({
        next: (availability) => {
          this.slots.set(availability.slots);
          this.loadingSlots.set(false);
        },
        error: (error: unknown) => {
          this.slots.set([]);
          this.loadingSlots.set(false);
          this.messages.add({
            severity: 'warn',
            summary: 'Sin horarios disponibles',
            detail: getApiErrorMessage(error, 'El consultorio no atiende ese día'),
          });
        },
      });
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const startAt = toIsoWithOffset(value.slot!.startAt);
    const existing = this.appointment();

    const request$ = existing
      ? this.appointments.reschedule(existing.id, {
          startAt,
          durationMinutes: value.durationMinutes,
          reason: value.reason || null,
        })
      : this.appointments.create({
          patientId: value.patient!.id,
          doctorId: value.doctorId,
          startAt,
          durationMinutes: value.durationMinutes,
          reason: value.reason || null,
          notes: value.notes || null,
        });

    this.saving.set(true);
    request$.subscribe({
      next: (appointment) => {
        this.saving.set(false);
        this.messages.add({
          severity: 'success',
          summary: existing ? 'Cita reagendada' : 'Cita agendada',
          detail: appointment.patientName,
        });
        this.saved.emit(appointment);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.messages.add({
          severity: 'error',
          summary: 'No se pudo agendar',
          detail: getApiErrorMessage(error),
          life: 6000,
        });
        // Un 409 significa que alguien más tomó el hueco: se refresca la lista.
        this.loadSlots();
      },
    });
  }
}
