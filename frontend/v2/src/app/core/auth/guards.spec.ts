import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { Observable, firstValueFrom, of } from 'rxjs';
import { destinoSeguro } from '../../features/login/login.page';
import { adminGuard, authGuard } from './guards';
import { SessionService } from './session.service';

function configurar(autenticado: boolean, admin: boolean) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: SessionService, useValue: { comprobar: () => of(autenticado), esAdministrador: signal(admin) } },
    ],
  });
}

async function ejecutar(guard: typeof authGuard, url = '/seguimiento-anomalias'): Promise<boolean | UrlTree> {
  const r = TestBed.runInInjectionContext(() => guard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot));
  return firstValueFrom(r as Observable<boolean | UrlTree>);
}

describe('Guards (equivalentes a @login_required y @superuser_required)', () => {
  it('authGuard redirige a /login?next=... sin sesión', async () => {
    configurar(false, false);
    const r = await ejecutar(authGuard);
    expect(TestBed.inject(Router).serializeUrl(r as UrlTree)).toBe('/login?next=%2Fseguimiento-anomalias');
  });

  it('authGuard deja pasar con sesión', async () => {
    configurar(true, false);
    expect(await ejecutar(authGuard)).toBe(true);
  });

  it('adminGuard envía a /acceso-denegado a un usuario con puesto de control', async () => {
    configurar(true, false);
    const r = await ejecutar(adminGuard);
    expect(TestBed.inject(Router).serializeUrl(r as UrlTree)).toBe('/acceso-denegado');
  });

  it('adminGuard deja pasar a un usuario sin puesto de control', async () => {
    configurar(true, true);
    expect(await ejecutar(adminGuard)).toBe(true);
  });
});

describe('destinoSeguro (?next= del login)', () => {
  it.each([
    ['/reporte-anomalias', '/reporte-anomalias'],
    ['https://externo.invalid', '/'],
    ['//externo.invalid', '/'],
    ['/\\externo.invalid', '/'],
    [undefined, '/'],
  ])('%s → %s', (entrada, esperado) => {
    expect(destinoSeguro(entrada)).toBe(esperado);
  });
});
