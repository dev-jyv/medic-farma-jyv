import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, from, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth.service';

/**
 * Adjunta el token de Firebase a las llamadas al backend jyv. Solo a esas: un
 * `Authorization` enviado a un tercero filtraría la credencial.
 *
 * Un 401 significa token vencido o usuario desactivado; el `AuthGuard` del
 * backend ya expiró la sesión, así que se cierra aquí también y se manda a login
 * en vez de dejar la pantalla pidiendo datos que nunca llegarán.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!req.url.startsWith(environment.apiBaseUrl)) {
    return next(req);
  }

  const auth = inject(AuthService);
  const router = inject(Router);

  return from(auth.getToken()).pipe(
    switchMap((token) => {
      const authorized = token
        ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
        : req;
      return next(authorized);
    }),
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        void auth.signOut().then(() => router.navigate(['/login']));
      }
      return throwError(() => error);
    }),
  );
};
