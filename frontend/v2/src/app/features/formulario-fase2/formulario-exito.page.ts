import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { toObservable, toSignal } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { catchError, map, of, startWith, switchMap } from 'rxjs';
import { AdminApiService } from '../../core/api/admin-api.service';
import { fechaLarga } from '../../core/domain/fechas';
import { FormularioFase2 } from '../../core/models/proposed.models';
import { ThemeService } from '../../core/ui/theme.service';

interface Estado {
  cargando: boolean;
  formulario: FormularioFase2 | null;
}

/** Equivale a formulario_fase2_exito.html: resumen del registro y accesos. */
@Component({
  selector: 'ma-formulario-exito-page',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="page exito">
      @let e = estado();
      @if (e.cargando) {
        <div class="empty-state" role="status"><span class="spinner" aria-hidden="true"></span> Cargando…</div>
      } @else if (e.formulario; as f) {
        <section class="card exito__card" aria-labelledby="exito-titulo">
          <div class="exito__icono" aria-hidden="true"><i class="fa-solid fa-circle-check"></i></div>
          <h1 id="exito-titulo">Formulario registrado</h1>
          <dl class="resumen">
            <div><dt>Puesto</dt><dd>{{ f.nombre_puesto }}</dd></div>
            <div><dt>Código</dt><dd>{{ f.codigo_puesto }}</dd></div>
            <div>
              <dt>Tipo</dt>
              <dd>{{ f.tipo_establecimiento === 'PCM' ? 'Puesto de Control Migratorio (PCM)' : f.tipo_establecimiento === 'JZ' ? 'Jefatura Zonal (JZ)' : f.tipo_establecimiento }}</dd>
            </div>
            <div><dt>Fecha de anomalía</dt><dd>{{ fechaLarga(f.fecha_anomalia) }}</dd></div>
            <div><dt>Fecha de registro</dt><dd>{{ fechaLarga(f.fecha_creacion) }} {{ f.fecha_creacion.slice(11, 16) }}</dd></div>
          </dl>
          <div class="acciones">
            <a class="btn btn--primary" [routerLink]="['/formulario-fase2', f.codigo_puesto]">
              <i class="fa-solid fa-plus" aria-hidden="true"></i> Registrar otro formulario
            </a>
            <a class="btn" routerLink="/"><i class="fa-solid fa-map-location-dot" aria-hidden="true"></i> Ir al geovisor</a>
          </div>
        </section>
      } @else {
        <div class="alert alert--error" role="alert">No se encontró el formulario indicado.</div>
      }
    </div>
  `,
  styles: `
    .exito { max-width: 720px; }
    .exito__card { padding: var(--space-6) var(--space-5); display: flex; flex-direction: column; gap: var(--space-3); }
    .exito__icono {
      width: 48px; height: 48px; display: grid; place-items: center;
      font-size: 1.4rem; color: var(--risk-low-text); background: var(--risk-low-soft); border-radius: var(--radius-md);
    }
    h1 { font-size: var(--fs-xl); }
    /* Check de confirmación: aparece con un pequeño rebote, una sola vez */
    .exito__icono i { animation: exito-check 420ms var(--ease-out) both; }
    @keyframes exito-check { from { opacity: 0; scale: .5; } 60% { scale: 1.12; } }
    @media (prefers-reduced-motion: reduce) { .exito__icono i { animation: none; } }
    .resumen { margin: var(--space-3) 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: var(--space-3); text-align: left; }
    dt { font-size: var(--fs-xs); color: var(--text-muted); text-transform: uppercase; }
    dd { margin: 2px 0 0; font-weight: 600; }
    .acciones { display: flex; flex-wrap: wrap; gap: var(--space-2); }
  `,
})
export class FormularioExitoPage {
  readonly id = input.required<string>();
  private readonly api = inject(AdminApiService);
  protected readonly fechaLarga = fechaLarga;

  protected readonly estado = toSignal(
    toObservable(this.id).pipe(
      switchMap((id) =>
        this.api.formulario(Number(id)).pipe(
          map((formulario): Estado => ({ cargando: false, formulario })),
          catchError(() => of<Estado>({ cargando: false, formulario: null })),
          startWith<Estado>({ cargando: true, formulario: null }),
        ),
      ),
    ),
    { initialValue: { cargando: true, formulario: null } as Estado },
  );

  constructor() {
    inject(ThemeService).usarPorDefecto('light');
  }
}
