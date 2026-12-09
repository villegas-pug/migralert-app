import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { SessionService } from '../../core/auth/session.service';
import { ThemeService } from '../../core/ui/theme.service';

/** Equivale a acceso_denegado.html; muestra el rol real (la V1 lo tenía fijo como "Inspector"). */
@Component({
  selector: 'ma-acceso-denegado-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main id="contenido" class="denegado">
      <section class="card denegado__card" aria-labelledby="denegado-titulo">
        <div class="denegado__icon" aria-hidden="true"><i class="fa-solid fa-lock"></i></div>
        <h1 id="denegado-titulo">Acceso restringido</h1>
        <p>No tiene permisos para acceder a esta sección.</p>
        @if (session.usuario(); as u) {
          <p class="rol">
            Su rol actual:
            <strong>{{ u.puesto_control ? 'Inspector · ' + u.puesto_control.nombre : 'Administrador' }}</strong>
          </p>
        }
        <div class="grid">
          <div class="permisos">
            <div>
              <strong>Funciones permitidas</strong>
              <ul>
                <li>Geovisor de anomalías</li>
                <li>Formulario Fase 2</li>
                <li>Cambiar contraseña</li>
              </ul>
            </div>
          </div>
          <div class="permisos">
            <div>
              <strong>Requiere perfil administrador</strong>
              <ul>
                <li>Seguimiento de anomalías</li>
                <li>Reporte de anomalías</li>
              </ul>
            </div>
          </div>
        </div>
        <div class="acciones">
          <a class="btn btn--primary" routerLink="/"><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i> Ir al geovisor</a>
          @if (session.autenticado()) {
            <button type="button" class="btn" (click)="salir()">
              <i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i> Cerrar sesión
            </button>
          }
        </div>
      </section>
    </main>
  `,
  styles: `
    .denegado {
      min-height: 100dvh;
      display: grid;
      place-items: center;
      padding: var(--space-4);
    }
    .denegado__card {
      width: min(640px, 100%);
      padding: var(--space-6) var(--space-5);
      display: flex;
      flex-direction: column;
      gap: var(--space-3);
    }
    .denegado__icon {
      width: 48px;
      height: 48px;
      display: grid;
      place-items: center;
      border-radius: var(--radius-md);
      background: var(--accent-soft);
      color: var(--accent);
      font-size: 1.3rem;
    }
    p { margin: 0; color: var(--text-muted); }
    .rol { color: var(--text); }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(220px, 100%), 1fr)); gap: var(--space-3); }
    .permisos { padding: var(--space-3); background: var(--surface-2); border-radius: var(--radius-sm); }
    ul { margin: var(--space-2) 0 0; padding-left: 1.2em; }
    .acciones { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  `,
})
export class AccesoDenegadoPage {
  protected readonly session = inject(SessionService);
  private readonly router = inject(Router);

  constructor() {
    inject(ThemeService).usarPorDefecto('light');
    this.session.comprobar().subscribe();
  }

  protected salir(): void {
    this.session.logout().subscribe(() => this.router.navigate(['/login']));
  }
}
