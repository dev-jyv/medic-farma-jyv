import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { PaginatorModule } from 'primeng/paginator';
import { SelectModule } from 'primeng/select';
import { SkeletonModule } from 'primeng/skeleton';
import { getApiErrorMessage } from '../../../core/api/api.utils';
import { AuthService } from '../../../core/auth/auth.service';
import {
  EMPTY_META,
  ListMeta,
  MedicalRecord,
  MedicalRecordType,
  RECORD_TYPE_OPTIONS,
} from '../../../shared/models';
import { toYmd } from '../../../shared/utils/date.utils';
import { RecordFormComponent } from '../components/record-form.component';
import { RecordListComponent } from '../components/record-list.component';
import { MedicalRecordsService } from '../services/medical-records.service';

/**
 * Vista global del expediente: notas de todos los pacientes filtradas por tipo y
 * fecha. Para trabajar sobre un paciente concreto se entra por su ficha.
 */
@Component({
  selector: 'app-record-search',
  imports: [
    FormsModule,
    ButtonModule,
    DatePickerModule,
    PaginatorModule,
    SelectModule,
    SkeletonModule,
    RecordFormComponent,
    RecordListComponent,
  ],
  templateUrl: './record-search.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RecordSearchComponent implements OnInit {
  private readonly records = inject(MedicalRecordsService);
  private readonly auth = inject(AuthService);

  readonly items = signal<MedicalRecord[]>([]);
  readonly meta = signal<ListMeta>(EMPTY_META);
  readonly loading = signal(true);
  readonly error = signal<string | null>(null);

  readonly type = signal<MedicalRecordType | null>(null);
  readonly range = signal<Date[] | null>(null);
  readonly onlyMine = signal(false);
  readonly page = signal(1);
  readonly limit = signal(20);

  readonly editing = signal<MedicalRecord | null>(null);
  readonly formVisible = signal(false);

  readonly typeOptions = RECORD_TYPE_OPTIONS;
  readonly canWrite = computed(() => this.auth.can('medicalRecords'));

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    const range = this.range();
    const profile = this.auth.profile();

    this.records
      .list({
        type: this.type() ?? undefined,
        doctorId: this.onlyMine() ? profile?.uid : undefined,
        from: range?.[0] ? toYmd(range[0]) : undefined,
        to: range?.[1] ? toYmd(range[1]) : undefined,
        page: this.page(),
        limit: this.limit(),
      })
      .subscribe({
        next: (result) => {
          this.items.set(result.items);
          this.meta.set(result.meta);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.error.set(getApiErrorMessage(err, 'No se pudieron cargar las notas'));
          this.loading.set(false);
        },
      });
  }

  applyFilters(): void {
    this.page.set(1);
    this.load();
  }

  clearFilters(): void {
    this.type.set(null);
    this.range.set(null);
    this.onlyMine.set(false);
    this.applyFilters();
  }

  onPage(event: { first?: number; rows?: number }): void {
    const rows = event.rows ?? this.limit();
    this.limit.set(rows);
    this.page.set(Math.floor((event.first ?? 0) / rows) + 1);
    this.load();
  }

  openEdit(record: MedicalRecord): void {
    this.editing.set(record);
    this.formVisible.set(true);
  }

  onSaved(): void {
    this.formVisible.set(false);
    this.load();
  }

  onChanged(updated: MedicalRecord): void {
    this.items.update((items) => items.map((item) => (item.id === updated.id ? updated : item)));
  }
}
