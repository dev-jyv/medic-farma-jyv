import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { TabsModule } from 'primeng/tabs';
import { TagModule } from 'primeng/tag';
import { getApiErrorMessage } from '../../../core/api/api.utils';
import { AuthService } from '../../../core/auth/auth.service';
import {
  Appointment,
  DoctorOption,
  MedicalRecord,
  Patient,
  PatientOverview,
  SEX_LABELS,
  STATUS_LABELS,
  STATUS_SEVERITY,
} from '../../../shared/models';
import { AppointmentFormComponent } from '../../appointments/components/appointment-form.component';
import { AppointmentsService } from '../../appointments/services/appointments.service';
import { RecordFormComponent } from '../../medical-records/components/record-form.component';
import { RecordListComponent } from '../../medical-records/components/record-list.component';
import { MedicalRecordsService } from '../../medical-records/services/medical-records.service';
import { PatientFormComponent } from '../components/patient-form.component';
import { PatientsService } from '../services/patients.service';

@Component({
  selector: 'app-patient-detail',
  imports: [
    DatePipe,
    RouterLink,
    ButtonModule,
    SkeletonModule,
    TabsModule,
    TagModule,
    PatientFormComponent,
    RecordFormComponent,
    RecordListComponent,
    AppointmentFormComponent,
  ],
  templateUrl: './patient-detail.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientDetailComponent {
  private readonly patients = inject(PatientsService);
  private readonly records = inject(MedicalRecordsService);
  private readonly appointmentsApi = inject(AppointmentsService);
  private readonly auth = inject(AuthService);

  /** Viene del path `/pacientes/:id` vía `withComponentInputBinding`. */
  readonly id = input.required<string>();

  readonly overview = signal<PatientOverview | null>(null);
  readonly timeline = signal<MedicalRecord[]>([]);
  readonly appointments = signal<Appointment[]>([]);
  readonly doctors = signal<DoctorOption[]>([]);
  readonly loading = signal(true);
  readonly loadingTimeline = signal(false);
  readonly error = signal<string | null>(null);

  readonly patientFormVisible = signal(false);
  readonly recordFormVisible = signal(false);
  readonly editingRecord = signal<MedicalRecord | null>(null);
  readonly appointmentFormVisible = signal(false);

  readonly canWritePatients = computed(() => this.auth.can('patients'));
  readonly canReadRecords = computed(() => this.auth.can('medicalRecords', 'read'));
  readonly canWriteRecords = computed(() => this.auth.can('medicalRecords'));
  readonly canWriteAppointments = computed(() => this.auth.can('appointments'));

  readonly patient = computed<Patient | null>(() => this.overview()?.patient ?? null);
  readonly sexLabels = SEX_LABELS;
  readonly statusLabels = STATUS_LABELS;
  readonly statusSeverity = STATUS_SEVERITY;

  constructor() {
    // Navegar de un paciente a otro reutiliza el componente: la recarga cuelga
    // del input de ruta, no de `ngOnInit`, que solo correría la primera vez.
    effect(() => {
      this.id();
      this.loadOverview();
      if (untracked(this.canReadRecords)) {
        this.loadTimeline();
      }
      this.loadAppointments();
    });

    // Sin la lista, el selector de doctor del diálogo no se muestra y la cita
    // quedaría a nombre de quien la agenda, aunque no sea el médico.
    this.appointmentsApi.doctors().subscribe({
      next: (doctors) => this.doctors.set(doctors),
      error: () => this.doctors.set([]),
    });
  }

  loadOverview(): void {
    this.loading.set(true);
    this.patients.overview(this.id()).subscribe({
      next: (overview) => {
        this.overview.set(overview);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(getApiErrorMessage(err, 'No se pudo cargar el paciente'));
        this.loading.set(false);
      },
    });
  }

  loadTimeline(): void {
    this.loadingTimeline.set(true);
    this.records.timeline(this.id(), { limit: 50 }).subscribe({
      next: (result) => {
        this.timeline.set(result.items);
        this.loadingTimeline.set(false);
      },
      error: () => this.loadingTimeline.set(false),
    });
  }

  loadAppointments(): void {
    this.appointmentsApi.list({ patientId: this.id(), limit: 50 }).subscribe({
      next: (result) => this.appointments.set(result.items),
      error: () => this.appointments.set([]),
    });
  }

  openNewRecord(): void {
    this.editingRecord.set(null);
    this.recordFormVisible.set(true);
  }

  openEditRecord(record: MedicalRecord): void {
    this.editingRecord.set(record);
    this.recordFormVisible.set(true);
  }

  onRecordSaved(): void {
    this.recordFormVisible.set(false);
    this.loadTimeline();
    this.loadOverview();
  }

  /** Un adjunto agregado o quitado solo cambia esa nota: se sustituye en la lista. */
  onRecordChanged(updated: MedicalRecord): void {
    this.timeline.update((items) =>
      items.map((item) => (item.id === updated.id ? updated : item)),
    );
  }

  onPatientSaved(): void {
    this.patientFormVisible.set(false);
    this.loadOverview();
  }

  onAppointmentSaved(): void {
    this.appointmentFormVisible.set(false);
    this.loadAppointments();
    this.loadOverview();
  }
}
