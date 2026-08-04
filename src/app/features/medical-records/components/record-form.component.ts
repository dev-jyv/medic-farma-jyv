import { ChangeDetectionStrategy, Component, effect, inject, input, output, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { concatMap, from, last, of } from 'rxjs';
import { getApiErrorMessage } from '../../../core/api/api.utils';
import {
  ACCEPTED_ATTACHMENT_TYPES,
  MAX_ATTACHMENT_BYTES,
  MedicalRecord,
  MedicalRecordPayload,
  RECORD_TYPE_OPTIONS,
} from '../../../shared/models';
import { toIsoWithOffset } from '../../../shared/utils/date.utils';
import { MedicalRecordsService } from '../services/medical-records.service';

/**
 * Nota clínica: alta y edición. Los archivos se suben **después** de guardar la
 * nota, porque el endpoint de adjuntos necesita el id del documento; hasta
 * entonces se quedan en cola en el cliente.
 */
@Component({
  selector: 'app-record-form',
  imports: [
    ReactiveFormsModule,
    ButtonModule,
    DatePickerModule,
    DialogModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    TextareaModule,
  ],
  templateUrl: './record-form.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecordFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly records = inject(MedicalRecordsService);
  private readonly messages = inject(MessageService);

  readonly visible = input(false);
  readonly patientId = input.required<string>();
  readonly patientName = input('');
  /** `null` = nota nueva. */
  readonly record = input<MedicalRecord | null>(null);
  /** Cita que origina la nota; el backend las enlaza en ambos sentidos. */
  readonly appointmentId = input<string | null>(null);

  readonly closed = output<void>();
  readonly saved = output<MedicalRecord>();

  readonly saving = signal(false);
  readonly queuedFiles = signal<File[]>([]);
  readonly typeOptions = RECORD_TYPE_OPTIONS;
  readonly acceptedTypes = ACCEPTED_ATTACHMENT_TYPES;
  readonly maxDate = new Date();

  readonly form = this.fb.nonNullable.group({
    type: this.fb.nonNullable.control<MedicalRecordPayload['type']>('consultation'),
    visitedAt: this.fb.control<Date | null>(new Date()),
    chiefComplaint: [''],
    diagnosis: [''],
    treatment: [''],
    notes: [''],
    heightCm: this.fb.control<number | null>(null),
    weightKg: this.fb.control<number | null>(null),
    temperatureC: this.fb.control<number | null>(null),
    systolic: this.fb.control<number | null>(null),
    diastolic: this.fb.control<number | null>(null),
    heartRate: this.fb.control<number | null>(null),
    respiratoryRate: this.fb.control<number | null>(null),
    oxygenSaturation: this.fb.control<number | null>(null),
  });

  constructor() {
    effect(() => {
      if (!this.visible()) {
        return;
      }
      const record = this.record();
      this.queuedFiles.set([]);
      if (record) {
        this.form.reset({
          type: record.type,
          visitedAt: record.visitedAt,
          chiefComplaint: record.chiefComplaint ?? '',
          diagnosis: record.diagnosis ?? '',
          treatment: record.treatment ?? '',
          notes: record.notes ?? '',
          heightCm: record.vitals?.heightCm ?? null,
          weightKg: record.vitals?.weightKg ?? null,
          temperatureC: record.vitals?.temperatureC ?? null,
          systolic: record.vitals?.systolic ?? null,
          diastolic: record.vitals?.diastolic ?? null,
          heartRate: record.vitals?.heartRate ?? null,
          respiratoryRate: record.vitals?.respiratoryRate ?? null,
          oxygenSaturation: record.vitals?.oxygenSaturation ?? null,
        });
      } else {
        this.form.reset({ type: 'consultation', visitedAt: new Date() });
      }
    });
  }

  close(): void {
    this.closed.emit();
  }

  /** Valida tamaño en el cliente para no gastar la subida: el backend corta en 10 MB. */
  onFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    const accepted = files.filter((file) => {
      if (file.size > MAX_ATTACHMENT_BYTES) {
        this.messages.add({
          severity: 'warn',
          summary: 'Archivo muy grande',
          detail: `${file.name} excede el máximo de 10 MB`,
        });
        return false;
      }
      return true;
    });
    this.queuedFiles.update((current) => [...current, ...accepted]);
    input.value = '';
  }

  removeQueued(index: number): void {
    this.queuedFiles.update((files) => files.filter((_, position) => position !== index));
  }

  submit(): void {
    const value = this.form.getRawValue();

    const vitals = {
      heightCm: value.heightCm ?? undefined,
      weightKg: value.weightKg ?? undefined,
      temperatureC: value.temperatureC ?? undefined,
      systolic: value.systolic ?? undefined,
      diastolic: value.diastolic ?? undefined,
      heartRate: value.heartRate ?? undefined,
      respiratoryRate: value.respiratoryRate ?? undefined,
      oxygenSaturation: value.oxygenSaturation ?? undefined,
    };
    const hasVitals = Object.values(vitals).some((item) => item !== undefined);

    const payload: MedicalRecordPayload = {
      patientId: this.patientId(),
      type: value.type,
      visitedAt: value.visitedAt ? toIsoWithOffset(value.visitedAt) : null,
      appointmentId: this.appointmentId(),
      chiefComplaint: value.chiefComplaint || null,
      diagnosis: value.diagnosis || null,
      treatment: value.treatment || null,
      notes: value.notes || null,
      vitals: hasVitals ? vitals : null,
    };

    const existing = this.record();
    const save$ = existing
      ? this.records.update(existing.id, payload)
      : this.records.create(payload);

    this.saving.set(true);
    save$
      .pipe(
        // Los adjuntos se suben en serie sobre la nota ya creada; el último
        // resultado es el documento con todos los archivos ya listados.
        concatMap((saved) => {
          const files = this.queuedFiles();
          if (!files.length) {
            return of(saved);
          }
          return from(files).pipe(
            concatMap((file) => this.records.uploadAttachment(saved.id, file)),
            last(),
          );
        }),
      )
      .subscribe({
        next: (saved) => {
          this.saving.set(false);
          this.messages.add({
            severity: 'success',
            summary: existing ? 'Nota actualizada' : 'Nota guardada',
            detail: this.patientName(),
          });
          this.saved.emit(saved);
        },
        error: (error: unknown) => {
          this.saving.set(false);
          this.messages.add({
            severity: 'error',
            summary: 'No se pudo guardar la nota',
            detail: getApiErrorMessage(error),
            life: 6000,
          });
        },
      });
  }
}
