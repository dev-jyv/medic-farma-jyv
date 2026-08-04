import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { PermissionArea, PermissionLevel } from '../../shared/models';
import { AuthService } from './auth.service';

export const authGuard: CanActivateFn = async (_route, state) => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.whenReady();
  if (auth.isAuthenticated()) {
    return true;
  }
  return router.createUrlTree(['/login'], { queryParams: { redirect: state.url } });
};

export const guestGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.whenReady();
  return auth.isAuthenticated() ? router.createUrlTree(['/']) : true;
};

/**
 * Puerta por área de permiso, en paralelo a `PermissionsGuard` del backend: la
 * API es la que manda, esto solo evita mostrar pantallas que terminarían en 403.
 */
export const permissionGuard = (
  area: PermissionArea,
  level: PermissionLevel = 'read',
): CanActivateFn => async () => {
  const auth = inject(AuthService);
  const router = inject(Router);

  await auth.whenReady();
  if (auth.can(area, level)) {
    return true;
  }
  return router.createUrlTree(['/sin-acceso']);
};
