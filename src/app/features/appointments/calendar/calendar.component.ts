import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  CalendarOptions,
  DateClickInfo,
  DatesSetInfo,
  EventClickInfo,
  FullCalendarModule,
} from '@fullcalendar/angular';
import dayGridPlugin from '@fullcalendar/angular/daygrid';
import timeGridPlugin from '@fullcalendar/angular/timegrid';
import listPlugin from '@fullcalendar/angular/list';
import interactionPlugin from '@fullcalendar/angular/interaction';
import classicTheme from '@fullcalendar/angular/themes/classic';
import esLocale from 'fullcalendar/locales/es';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { TextareaModule } from 'primeng/textarea';
import { getApiErrorMessage } from '../../../core/api/api.utils';
import { AuthService } from '../../../core/auth/auth.service';
import {
  ALLOWED_TRANSITIONS,
  Appointment,
  AppointmentStatus,
  ClinicSettings,
  DoctorOption,
  STATUS_COLORS,
  STATUS_LABELS,
  STATUS_SEVERITY,
} from '../../../shared/models';
import { toYmd } from '../../../shared/utils/date.utils';
import { RecordFormComponent } from '../../medical-records/components/record-form.component';
import { AppointmentFormComponent } from '../components/appointment-form.component';
import { AppointmentsService } from '../services/appointments.service';

const toMinutes = (clock: string): number => {
  const [hours, minutes] = clock.split(':').map(Number);
  return hours * 60 + (minutes || 0);
};

const toClock = (minuteOfDay: number): string => {
  const hours = Math.floor(minuteOfDay / 60);
  const minutes = minuteOfDay % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:00`;
};

@Component({
  selector: 'app-calendar',
  imports: [
    DatePipe,
    FormsModule,
    FullCalendarModule,
    ButtonModule,
    ConfirmDialogModule,
    DialogModule,
    SelectModule,
    TagModule,
    TextareaModule,
    AppointmentFormComponent,
    RecordFormComponent,
  ],
  providers: [ConfirmationService],
  templateUrl: './calendar.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarComponent implements OnInit {
  private readonly appointments = inject(AppointmentsService);
  private readonly auth = inject(AuthService);
  private readonly messages = inject(MessageService);
  private readonly confirmation = inject(ConfirmationService);
  private readonly router = inject(Router);

  readonly items = signal<Appointment[]>([]);
  readonly doctors = signal<DoctorOption[]>([]);
  readonly doctorFilter = signal<string | null>(null);
  readonly loading = signal(false);
  readonly error = signal<string | null>(null);

  readonly formVisible = signal(false);
  readonly rescheduling = signal<Appointment | null>(null);
  readonly initialDate = signal<Date | null>(null);

  readonly selected = signal<Appointment | null>(null);
  readonly recordFormVisible = signal(false);

  readonly canWrite = computed(() => this.auth.can('appointments'));
  readonly canWriteRecords = computed(() => this.auth.can('medicalRecords'));

  readonly statusLabels = STATUS_LABELS;
  readonly statusSeverity = STATUS_SEVERITY;

  /** Rango visible del calendario; lo fija FullCalendar en cada navegación. */
  private range: { from: string; to: string } | null = null;

  /** Horario publicado por el backend; `null` hasta que responde o si falla. */
  readonly settings = signal<ClinicSettings | null>(null);

  /**
   * Bloques de atención en el formato de FullCalendar. Sin horario del backend
   * se devuelve `[]`: preferible no pintar nada a pintar un horario inventado
   * que contradiga al servidor al momento de agendar.
   */
  private readonly businessHours = computed(() =>
    (this.settings()?.workingHours ?? []).map((block) => ({
      daysOfWeek: [block.weekday],
      startTime: block.startTime,
      endTime: block.endTime,
    })),
  );

  /** Franja visible: una hora de holgura a cada lado del horario de atención. */
  private readonly slotWindow = computed(() => {
    const blocks = this.settings()?.workingHours ?? [];
    if (blocks.length === 0) {
      return { min: '07:00:00', max: '22:00:00' };
    }
    const starts = blocks.map((block) => toMinutes(block.startTime));
    const ends = blocks.map((block) => toMinutes(block.endTime));
    return {
      min: toClock(Math.max(0, Math.min(...starts) - 60)),
      max: toClock(Math.min(24 * 60, Math.max(...ends) + 60)),
    };
  });

  readonly calendarOptions = computed<CalendarOptions>(() => ({
    plugins: [dayGridPlugin, timeGridPlugin, listPlugin, interactionPlugin, classicTheme],
    initialView: 'timeGridWeek',
    locale: esLocale,
    height: 'auto',
    firstDay: 1,
    nowIndicator: true,
    slotMinTime: this.slotWindow().min,
    slotMaxTime: this.slotWindow().max,
    // Horario del backend: los días sin bloque (domingo) quedan fuera de horario.
    businessHours: this.businessHours(),
    headerToolbar: {
      start: 'prev,next today',
      center: 'title',
      end: 'timeGridDay,timeGridWeek,dayGridMonth,listWeek',
    },
    buttonText: { today: 'Hoy', month: 'Mes', week: 'Semana', day: 'Día', list: 'Lista' },
    selectable: this.canWrite(),
    events: this.items().map((appointment) => ({
      id: appointment.id,
      title: `${appointment.patientName}`,
      start: appointment.startAt.toISOString(),
      end: appointment.endAt.toISOString(),
      backgroundColor: STATUS_COLORS[appointment.status],
      borderColor: STATUS_COLORS[appointment.status],
    })),
    datesSet: (info: DatesSetInfo) => this.onDatesSet(info),
    eventClick: (info: EventClickInfo) => this.onEventClick(info.event.id),
    dateClick: (info: DateClickInfo) => this.onDateClick(new Date(info.date.valueOf())),
  }));

  ngOnInit(): void {
    this.appointments.settings().subscribe({
      next: (settings) => this.settings.set(settings),
      // El calendario sigue siendo usable sin el sombreado del horario.
      error: () => this.settings.set(null),
    });

    this.appointments.doctors().subscribe({
      next: (doctors) => this.doctors.set(doctors),
      // Un doctor sin permiso de ver personal igual puede usar la agenda.
      error: () => this.doctors.set([]),
    });
  }

  private onDatesSet(info: DatesSetInfo): void {
    // `end` es exclusivo en FullCalendar; se resta un día para el rango del API.
    const to = new Date(info.end.getTime() - 24 * 60 * 60 * 1000);
    this.range = { from: toYmd(info.start), to: toYmd(to) };
    this.load();
  }

  load(): void {
    if (!this.range) {
      return;
    }
    this.loading.set(true);
    this.error.set(null);
    this.appointments
      .calendar(this.range.from, this.range.to, this.doctorFilter() ?? undefined)
      .subscribe({
        next: (items) => {
          this.items.set(items);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.error.set(getApiErrorMessage(err, 'No se pudo cargar la agenda'));
          this.loading.set(false);
        },
      });
  }

  onDoctorFilterChange(doctorId: string | null): void {
    this.doctorFilter.set(doctorId);
    this.load();
  }

  private onEventClick(id: string): void {
    const appointment = this.items().find((item) => item.id === id) ?? null;
    this.selected.set(appointment);
  }

  private onDateClick(date: Date): void {
    if (!this.canWrite()) {
      return;
    }
    this.rescheduling.set(null);
    this.initialDate.set(date);
    this.formVisible.set(true);
  }

  openCreate(): void {
    this.rescheduling.set(null);
    this.initialDate.set(null);
    this.formVisible.set(true);
  }

  openReschedule(appointment: Appointment): void {
    this.selected.set(null);
    this.rescheduling.set(appointment);
    this.formVisible.set(true);
  }

  onSaved(): void {
    this.formVisible.set(false);
    this.load();
  }

  /** Solo se ofrecen las transiciones que el backend acepta. */
  nextStatuses(appointment: Appointment): AppointmentStatus[] {
    return ALLOWED_TRANSITIONS[appointment.status];
  }

  changeStatus(appointment: Appointment, status: AppointmentStatus): void {
    if (status === 'cancelled') {
      this.confirmCancel(appointment);
      return;
    }
    this.applyStatus(appointment, status);
  }

  private confirmCancel(appointment: Appointment): void {
    this.confirmation.confirm({
      header: 'Cancelar cita',
      message:
        `¿Cancelar la cita de ${appointment.patientName}? ` +
        'Se registra en la bitácora con el motivo.',
      acceptLabel: 'Cancelar cita',
      rejectLabel: 'Volver',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.applyStatus(appointment, 'cancelled', 'Cancelada desde la agenda'),
    });
  }

  private applyStatus(
    appointment: Appointment,
    status: AppointmentStatus,
    cancelReason?: string,
  ): void {
    this.appointments.changeStatus(appointment.id, status, cancelReason).subscribe({
      next: (updated) => {
        this.selected.set(updated);
        this.messages.add({
          severity: 'success',
          summary: 'Cita actualizada',
          detail: STATUS_LABELS[updated.status],
        });
        this.load();
      },
      error: (error: unknown) => {
        this.messages.add({
          severity: 'error',
          summary: 'No se pudo actualizar',
          detail: getApiErrorMessage(error),
        });
      },
    });
  }

  /** Al iniciar la consulta se captura la nota clínica enlazada a la cita. */
  openRecordForm(): void {
    this.recordFormVisible.set(true);
  }

  onRecordSaved(): void {
    this.recordFormVisible.set(false);
    const appointment = this.selected();
    if (appointment && appointment.status === 'in_progress') {
      this.applyStatus(appointment, 'completed');
    } else {
      this.load();
    }
  }

  openPatient(appointment: Appointment): void {
    void this.router.navigate(['/pacientes', appointment.patientId]);
  }
}
