import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { switchMap } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { getApiErrorMessage } from '../../../core/api/api.utils';
import { MedicalRecord, Patient, SEX_LABELS } from '../../../shared/models';
import { PatientsService } from '../../patients/services/patients.service';
import { MedicalRecordsService } from '../services/medical-records.service';

/**
 * Hoja imprimible de una receta. Vive fuera del shell a propósito: la ventana de
 * impresión sale sin menú ni barra lateral, sin depender de reglas `@media print`
 * que oculten media aplicación.
 *
 * No inventa datos clínicos: imprime la nota tal como está en el expediente. La
 * receta se sigue capturando como una nota tipo `prescription`.
 */
@Component({
  selector: 'app-prescription-print',
  imports: [DatePipe, ButtonModule],
  templateUrl: './prescription-print.component.html',
  styleUrl: './prescription-print.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PrescriptionPrintComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly records = inject(MedicalRecordsService);
  private readonly patients = inject(PatientsService);

  readonly record = signal<MedicalRecord | null>(null);
  readonly patient = signal<Patient | null>(null);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly sexLabels = SEX_LABELS;

  /** Lo que se imprime como indicación: el tratamiento y, debajo, las notas. */
  readonly hasContent = computed(() => {
    const record = this.record();
    return Boolean(record?.treatment || record?.notes);
  });

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      this.error.set('Receta no encontrada');
      this.loading.set(false);
      return;
    }

    this.records
      .get(id)
      .pipe(
        switchMap((record) => {
          this.record.set(record);
          return this.patients.get(record.patientId);
        }),
      )
      .subscribe({
        next: (patient) => {
          this.patient.set(patient);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.error.set(getApiErrorMessage(err, 'No se pudo cargar la receta'));
          this.loading.set(false);
        },
      });
  }

  print(): void {
    window.print();
  }
}
