import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TagModule } from 'primeng/tag';
import { getApiErrorMessage } from '../../../core/api/api.utils';
import {
  ACCEPTED_ATTACHMENT_TYPES,
  MAX_ATTACHMENT_BYTES,
  MedicalRecord,
  MedicalRecordAttachment,
  RECORD_TYPE_LABELS,
} from '../../../shared/models';
import { MedicalRecordsService } from '../services/medical-records.service';

/**
 * Línea de tiempo del expediente. Presentacional respecto a la carga (recibe las
 * notas), pero sí ejecuta las acciones sobre adjuntos, porque son operaciones de
 * una sola nota y no cambian el listado completo.
 */
@Component({
  selector: 'app-record-list',
  imports: [DatePipe, ButtonModule, ConfirmDialogModule, TagModule],
  providers: [ConfirmationService],
  templateUrl: './record-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecordListComponent {
  private readonly records = inject(MedicalRecordsService);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly router = inject(Router);

  readonly items = input.required<MedicalRecord[]>();
  readonly canWrite = input(false);
  /** Muestra el nombre del paciente en cada tarjeta (vista global del expediente). */
  readonly showPatient = input(false);

  readonly edit = output<MedicalRecord>();
  readonly changed = output<MedicalRecord>();

  readonly busyAttachment = signal<string | null>(null);
  readonly typeLabels = RECORD_TYPE_LABELS;
  readonly acceptedTypes = ACCEPTED_ATTACHMENT_TYPES;

  /**
   * La URL se pide al abrir, no al listar: es temporal y pedirla por adjunto en
   * cada render costaría una llamada a Storage por archivo.
   */
  openAttachment(record: MedicalRecord, attachment: MedicalRecordAttachment): void {
    this.busyAttachment.set(attachment.id);
    this.records.attachmentUrl(record.id, attachment.id).subscribe({
      next: (download) => {
        this.busyAttachment.set(null);
        window.open(download.fileUrl, '_blank', 'noopener');
      },
      error: (error: unknown) => {
        this.busyAttachment.set(null);
        this.messages.add({
          severity: 'error',
          summary: 'No se pudo abrir el archivo',
          detail: getApiErrorMessage(error),
        });
      },
    });
  }

  /**
   * La receta se imprime desde su propia hoja, fuera del shell. Pestaña nueva
   * para no perder el expediente que el doctor tiene abierto.
   */
  printPrescription(record: MedicalRecord): void {
    const url = this.router.serializeUrl(this.router.createUrlTree(['/receta', record.id]));
    window.open(url, '_blank', 'noopener');
  }

  uploadTo(record: MedicalRecord, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) {
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      this.messages.add({
        severity: 'warn',
        summary: 'Archivo muy grande',
        detail: 'El máximo por archivo es 10 MB',
      });
      return;
    }

    this.busyAttachment.set(record.id);
    this.records.uploadAttachment(record.id, file).subscribe({
      next: (updated) => {
        this.busyAttachment.set(null);
        this.messages.add({ severity: 'success', summary: 'Archivo agregado', detail: file.name });
        this.changed.emit(updated);
      },
      error: (error: unknown) => {
        this.busyAttachment.set(null);
        this.messages.add({
          severity: 'error',
          summary: 'No se pudo subir el archivo',
          detail: getApiErrorMessage(error),
        });
      },
    });
  }

  confirmRemove(record: MedicalRecord, attachment: MedicalRecordAttachment): void {
    this.confirmation.confirm({
      header: 'Quitar archivo',
      message: `¿Quitar "${attachment.fileName}" del expediente? Queda registrado en la bitácora.`,
      acceptLabel: 'Quitar',
      rejectLabel: 'Cancelar',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.removeAttachment(record, attachment),
    });
  }

  private removeAttachment(record: MedicalRecord, attachment: MedicalRecordAttachment): void {
    this.busyAttachment.set(attachment.id);
    this.records.removeAttachment(record.id, attachment.id).subscribe({
      next: (updated) => {
        this.busyAttachment.set(null);
        this.changed.emit(updated);
      },
      error: (error: unknown) => {
        this.busyAttachment.set(null);
        this.messages.add({
          severity: 'error',
          summary: 'No se pudo quitar el archivo',
          detail: getApiErrorMessage(error),
        });
      },
    });
  }
}
