import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTagsModule } from 'primeng/inputtags';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageService } from 'primeng/api';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { getApiErrorMessage } from '../../../core/api/api.utils';
import {
  BLOOD_TYPES,
  Patient,
  PatientPayload,
  PatientSex,
  SEX_OPTIONS,
} from '../../../shared/models';
import { toYmd } from '../../../shared/utils/date.utils';
import { PatientsService } from '../services/patients.service';

/** Alta y edición de paciente. El mismo formulario para los dos casos. */
@Component({
  selector: 'app-patient-form',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    InputTagsModule,
    DatePickerModule,
    DialogModule,
    InputTextModule,
    SelectModule,
    TextareaModule,
  ],
  templateUrl: './patient-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly patients = inject(PatientsService);
  private readonly messages = inject(MessageService);

  readonly visible = input(false);
  /** `null` = alta; con paciente = edición. */
  readonly patient = input<Patient | null>(null);

  readonly closed = output<void>();
  readonly saved = output<Patient>();

  readonly saving = signal(false);
  readonly today = new Date();
  /** El calendario abre en 1990 y no en el mes actual: nadie nace hoy en el padrón. */
  readonly defaultBirthDate = new Date(1990, 0, 1);
  readonly sexOptions = SEX_OPTIONS;
  readonly bloodTypes = BLOOD_TYPES.map((value) => ({ value, label: value }));

  readonly form = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.maxLength(80)]],
    lastName: ['', [Validators.required, Validators.maxLength(80)]],
    birthDate: this.fb.control<Date | null>(null, [Validators.required]),
    sex: this.fb.nonNullable.control<PatientSex>('female', [Validators.required]),
    phone: [''],
    email: ['', [Validators.email]],
    curp: [''],
    bloodType: this.fb.control<string | null>(null),
    allergies: this.fb.nonNullable.control<string[]>([]),
    chronicConditions: this.fb.nonNullable.control<string[]>([]),
    address: [''],
    emergencyName: [''],
    emergencyPhone: [''],
    emergencyRelationship: [''],
    notes: [''],
  });

  constructor() {
    // Cada apertura del diálogo parte del paciente actual: sin esto, editar un
    // paciente y luego dar de alta otro arrastraría los datos del anterior.
    effect(() => {
      if (!this.visible()) {
        return;
      }
      const patient = this.patient();
      if (patient) {
        this.form.reset({
          firstName: patient.firstName,
          lastName: patient.lastName,
          birthDate: patient.birthDate,
          sex: patient.sex,
          phone: patient.phone ?? '',
          email: patient.email ?? '',
          curp: patient.curp ?? '',
          bloodType: patient.bloodType ?? null,
          allergies: [...patient.allergies],
          chronicConditions: [...patient.chronicConditions],
          address: patient.address ?? '',
          emergencyName: patient.emergencyContact?.name ?? '',
          emergencyPhone: patient.emergencyContact?.phone ?? '',
          emergencyRelationship: patient.emergencyContact?.relationship ?? '',
          notes: patient.notes ?? '',
        });
      } else {
        this.form.reset({ sex: 'female', allergies: [], chronicConditions: [] });
      }
    });
  }

  isInvalid(control: keyof typeof this.form.controls): boolean {
    const field = this.form.controls[control];
    return field.invalid && (field.dirty || field.touched);
  }

  close(): void {
    this.closed.emit();
  }

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const emergencyContact = value.emergencyName && value.emergencyPhone
      ? {
          name: value.emergencyName,
          phone: value.emergencyPhone,
          relationship: value.emergencyRelationship || undefined,
        }
      : null;

    // Los opcionales vacíos van como `null`: el backend los normaliza a
    // `undefined` y así se pueden limpiar campos que antes tenían valor.
    const payload: PatientPayload = {
      firstName: value.firstName.trim(),
      lastName: value.lastName.trim(),
      birthDate: toYmd(value.birthDate!),
      sex: value.sex,
      phone: value.phone || null,
      email: value.email || null,
      curp: value.curp ? value.curp.toUpperCase() : null,
      bloodType: (value.bloodType as PatientPayload['bloodType']) ?? null,
      allergies: value.allergies,
      chronicConditions: value.chronicConditions,
      address: value.address || null,
      emergencyContact,
      notes: value.notes || null,
    };

    const current = this.patient();
    const request$ = current
      ? this.patients.update(current.id, payload)
      : this.patients.create(payload);

    this.saving.set(true);
    request$.subscribe({
      next: (patient) => {
        this.saving.set(false);
        this.messages.add({
          severity: 'success',
          summary: current ? 'Paciente actualizado' : 'Paciente registrado',
          detail: `${patient.fullName} · ${patient.folio}`,
        });
        this.saved.emit(patient);
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.messages.add({
          severity: 'error',
          summary: 'No se pudo guardar',
          detail: getApiErrorMessage(error),
          life: 6000,
        });
      },
    });
  }
}
