import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { AdminApiService } from '../../core/api/admin-api.service';
import { nombreEtareo } from '../../core/domain/catalogos';
import { fechaLarga } from '../../core/domain/fechas';
import { EstadisticaGrupo, FiltrosReporte, ReporteResponse } from '../../core/models/proposed.models';
import { ThemeService } from '../../core/ui/theme.service';
import { aplicarFiltros, leerFiltros } from '../../shared/query-filters';
import { Paginator } from '../../shared/ui/paginator';
import { RiskBadge } from '../../shared/ui/risk-badge';

const POR_DEFECTO: FiltrosReporte = {
  dependencia: '',
  tipo_establecimiento: '',
  estado: 'todos',
  riesgo: '',
  puesto: '',
  fecha_desde: '',
  fecha_hasta: '',
  page: 1,
};

/**
 * /reporte-anomalias/ (vista `seguimiento_anomalias` de la V1). Además de filtros, tabla y paginación,
 * muestra las estadísticas que la vista ya calculaba y la plantilla nunca mostraba (A-06).
 */
@Component({
  selector: 'ma-reporte-page',
  imports: [RouterLink, RiskBadge, Paginator],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './reporte.page.html',
  styleUrl: '../admin-shared.scss',
})
export class ReportePage {
  private readonly api = inject(AdminApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly fechaLarga = fechaLarga;
  protected readonly nombreEtareo = nombreEtareo;
  protected readonly borrador = signal<FiltrosReporte>({ ...POR_DEFECTO });
  protected readonly datos = signal<ReporteResponse | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal('');

  constructor() {
    inject(ThemeService).usarPorDefecto('light');
    this.route.queryParams
      .pipe(
        map((p) => leerFiltros(p, POR_DEFECTO)),
        tap(() => {
          this.cargando.set(true);
          this.error.set('');
        }),
        switchMap((f) =>
          this.api.reporte(f).pipe(
            tap((r) => this.borrador.set({ ...f, fecha_desde: f.fecha_desde || r.filtros_aplicados.fecha_desde, fecha_hasta: f.fecha_hasta || r.filtros_aplicados.fecha_hasta })),
            catchError(() => {
              this.error.set('No se pudo cargar el reporte.');
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((r) => {
        this.datos.set(r);
        this.cargando.set(false);
      });
  }

  protected campo<K extends keyof FiltrosReporte>(k: K, v: FiltrosReporte[K]): void {
    this.borrador.update((f) => ({ ...f, [k]: v }));
  }

  protected filtrar(ev: Event): void {
    ev.preventDefault();
    aplicarFiltros(this.router, this.route, { ...this.borrador(), page: 1 });
  }

  protected limpiar(): void {
    aplicarFiltros(this.router, this.route, POR_DEFECTO);
  }

  protected irPagina(page: number): void {
    aplicarFiltros(this.router, this.route, { ...leerFiltros(this.route.snapshot.queryParams, POR_DEFECTO), page });
  }

  protected pct(g: EstadisticaGrupo, parte: number): number {
    return g.total ? Math.round((parte / g.total) * 100) : 0;
  }
}
