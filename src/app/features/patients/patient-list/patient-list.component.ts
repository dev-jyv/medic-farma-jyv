import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { getApiErrorMessage } from '../../../core/api/api.utils';
import { AuthService } from '../../../core/auth/auth.service';
import { EMPTY_META, ListMeta, Patient, PatientSex, SEX_LABELS } from '../../../shared/models';
import { PatientFormComponent } from '../components/patient-form.component';
import { PatientsService } from '../services/patients.service';

@Component({
  selector: 'app-patient-list',
  imports: [
    DatePipe,
    RouterLink,
    FormsModule,
    ButtonModule,
    IconFieldModule,
    InputIconModule,
    InputTextModule,
    TableModule,
    TagModule,
    ToggleSwitchModule,
    PatientFormComponent,
  ],
  templateUrl: './patient-list.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientListComponent implements OnInit {
  private readonly patients = inject(PatientsService);
  private readonly auth = inject(AuthService);

  readonly rows = signal<Patient[]>([]);
  readonly meta = signal<ListMeta>(EMPTY_META);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly search = signal('');
  readonly includeInactive = signal(false);
  readonly page = signal(1);
  readonly limit = signal(25);

  readonly formVisible = signal(false);
  readonly editing = signal<Patient | null>(null);

  readonly canWrite = computed(() => this.auth.can('patients'));

  /** La tabla de PrimeNG entrega las filas como `any`; el label se resuelve aquí. */
  sexLabel(sex: PatientSex): string {
    return SEX_LABELS[sex];
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.patients
      .list({
        search: this.search().trim() || undefined,
        includeInactive: this.includeInactive(),
        page: this.page(),
        limit: this.limit(),
      })
      .subscribe({
        next: (result) => {
          this.rows.set(result.items);
          this.meta.set(result.meta);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.error.set(getApiErrorMessage(err, 'No se pudo cargar el padrón de pacientes'));
          this.loading.set(false);
        },
      });
  }

  /**
   * La tabla pagina en el servidor: cada cambio de página es una llamada nueva.
   * También dispara la carga inicial — `p-table` con `[lazy]` emite este evento
   * al montarse, así que un `ngOnInit` que llamara a `load()` duplicaría el GET.
   */
  onLazyLoad(event: TableLazyLoadEvent): void {
    const limit = event.rows ?? this.limit();
    this.limit.set(limit);
    this.page.set(Math.floor((event.first ?? 0) / limit) + 1);
    this.load();
  }

  applySearch(): void {
    this.page.set(1);
    this.load();
  }

  toggleInactive(value: boolean): void {
    this.includeInactive.set(value);
    this.page.set(1);
    this.load();
  }

  openCreate(): void {
    this.editing.set(null);
    this.formVisible.set(true);
  }

  openEdit(patient: Patient): void {
    this.editing.set(patient);
    this.formVisible.set(true);
  }

  onSaved(): void {
    this.formVisible.set(false);
    this.load();
  }
}
