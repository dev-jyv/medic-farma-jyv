import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-forbidden',
  imports: [RouterLink, ButtonModule],
  template: `
    <div class="mx-auto max-w-md py-16 text-center">
      <i class="pi pi-lock mb-4 text-4xl text-surface-400" aria-hidden="true"></i>
      <h1 class="mb-2 text-xl font-semibold">Sin acceso</h1>
      <p class="mb-6 text-sm text-surface-500">
        Tu rol no tiene permiso para esta sección. Si lo necesitas, pídelo al administrador.
      </p>
      <p-button label="Volver al inicio" routerLink="/inicio" [outlined]="true" />
    </div>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForbiddenComponent {}
