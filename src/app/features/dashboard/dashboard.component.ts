import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { AuthService } from '../../core/auth/auth.service';
import { getApiErrorMessage } from '../../core/api/api.utils';
import { Appointment, STATUS_LABELS, STATUS_SEVERITY } from '../../shared/models';
import { toYmd } from '../../shared/utils/date.utils';
import { AppointmentsService } from '../appointments/services/appointments.service';

@Component({
  selector: 'app-dashboard',
  imports: [DatePipe, RouterLink, ButtonModule, CardModule, SkeletonModule, TagModule],
  templateUrl: './dashboard.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardComponent implements OnInit {
  private readonly appointments = inject(AppointmentsService);
  private readonly auth = inject(AuthService);

  readonly loading = signal(true);
  readonly error = signal<string | null>(null);
  readonly today = signal<Appointment[]>([]);

  readonly displayName = this.auth.displayName;
  readonly canSeeRecords = computed(() => this.auth.can('medicalRecords', 'read'));

  readonly pending = computed(() =>
    this.today().filter((item) => item.status === 'scheduled' || item.status === 'confirmed'),
  );
  readonly attended = computed(() =>
    this.today().filter((item) => item.status === 'completed'),
  );
  readonly nextAppointment = computed(() =>
    this.pending().find((item) => item.startAt.getTime() >= Date.now()) ?? null,
  );

  readonly statusLabels = STATUS_LABELS;
  readonly statusSeverity = STATUS_SEVERITY;

  ngOnInit(): void {
    const day = toYmd(new Date());
    this.appointments.calendar(day, day).subscribe({
      next: (items) => {
        this.today.set(items);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.error.set(getApiErrorMessage(err, 'No se pudo cargar la agenda de hoy'));
        this.loading.set(false);
      },
    });
  }
}
