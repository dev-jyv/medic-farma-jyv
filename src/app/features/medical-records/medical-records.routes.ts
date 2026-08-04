import { Routes } from '@angular/router';

export const MEDICAL_RECORDS_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./record-search/record-search.component').then((m) => m.RecordSearchComponent),
  },
];
