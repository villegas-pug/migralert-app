import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { SessionService } from './session.service';

/** Equivale a `@login_required` (redirige a /login?next=... ). Solo UX: Django es quien autoriza. */
export const authGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionService);
  const router = inject(Router);
  return session
    .comprobar()
    .pipe(map((ok) => (ok ? true : router.createUrlTree(['/login'], { queryParams: { next: state.url } }))));
};

/** Equivale a `@superuser_required` de la V1: exige puesto_control nulo; si no, /acceso-denegado. */
export const adminGuard: CanActivateFn = () => {
  const session = inject(SessionService);
  const router = inject(Router);
  // Se vuelve a comprobar la sesión: los guards pueden evaluarse en paralelo
  return session
    .comprobar()
    .pipe(map(() => (session.esAdministrador() ? true : router.createUrlTree(['/acceso-denegado']))));
};
