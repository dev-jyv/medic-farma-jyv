import { Routes } from '@angular/router';
import { authGuard, guestGuard, permissionGuard } from './core/auth/guards';
import { ShellComponent } from './core/layout/shell.component';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login.component').then((m) => m.LoginComponent),
  },
  /**
   * Hoja de receta: fuera del shell para que se imprima sin menú ni cabecera.
   * Se abre en pestaña nueva desde el expediente.
   */
  {
    path: 'receta/:id',
    canActivate: [authGuard, permissionGuard('medicalRecords', 'read')],
    loadComponent: () =>
      import('./features/medical-records/prescription-print/prescription-print.component').then(
        (m) => m.PrescriptionPrintComponent,
      ),
  },
  {
    path: '',
    component: ShellComponent,
    canActivate: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'inicio' },
      {
        path: 'inicio',
        loadComponent: () =>
          import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent),
      },
      {
        path: 'agenda',
        canActivate: [permissionGuard('appointments', 'read')],
        loadChildren: () =>
          import('./features/appointments/appointments.routes').then((m) => m.APPOINTMENTS_ROUTES),
      },
      {
        path: 'pacientes',
        canActivate: [permissionGuard('patients', 'read')],
        loadChildren: () =>
          import('./features/patients/patients.routes').then((m) => m.PATIENTS_ROUTES),
      },
      {
        path: 'expediente',
        canActivate: [permissionGuard('medicalRecords', 'read')],
        loadChildren: () =>
          import('./features/medical-records/medical-records.routes').then(
            (m) => m.MEDICAL_RECORDS_ROUTES,
          ),
      },
      {
        path: 'sin-acceso',
        loadComponent: () =>
          import('./features/errors/forbidden.component').then((m) => m.ForbiddenComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
