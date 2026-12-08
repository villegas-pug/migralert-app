import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { API } from '../api/endpoints';
import { LoginPayload, LoginResponse, UsuarioSesion } from '../models/proposed.models';

/**
 * Sesión del usuario (contrato PROPUESTO, clase B).
 * En la V1 la sesión la gestiona Django (cookie de sesión) y el usuario llega en `#userData`.
 * Los guards del cliente son solo UX: la autorización real sigue en Django.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly http = inject(HttpClient);
  private readonly _usuario = signal<UsuarioSesion | null>(null);
  private comprobada = false;

  readonly usuario = this._usuario.asReadonly();
  readonly autenticado = computed(() => this._usuario() !== null);
  /** Regla `superuser_required` de la V1: administrador = sin puesto_control (no mira is_superuser). */
  readonly esAdministrador = computed(() => {
    const u = this._usuario();
    return u !== null && u.puesto_control === null;
  });

  /** Recupera la sesión una sola vez (equivale a la cookie de sesión de Django). */
  comprobar(): Observable<boolean> {
    if (this.comprobada) return of(this.autenticado());
    return this.http.get<UsuarioSesion>(API.sesion).pipe(
      tap((u) => this._usuario.set(u)),
      map(() => true),
      catchError(() => of(false)),
      tap(() => (this.comprobada = true)),
    );
  }

  login(datos: LoginPayload): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(API.login, datos).pipe(
      tap((r) => {
        if (r.success && r.usuario) {
          this._usuario.set(r.usuario);
          this.comprobada = true;
        }
      }),
    );
  }

  logout(): Observable<unknown> {
    return this.http.post(API.logout, {}).pipe(
      catchError(() => of(null)),
      tap(() => this._usuario.set(null)),
    );
  }
}
