import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, map, of, switchMap, tap } from 'rxjs';
import { AdminApiService } from '../../core/api/admin-api.service';
import { nombreEtareo, nombreFlujo, nombrePais, nombreSexo } from '../../core/domain/catalogos';
import { fechaLarga } from '../../core/domain/fechas';
import { FiltrosSeguimiento, SeguimientoResponse } from '../../core/models/proposed.models';
import { ThemeService } from '../../core/ui/theme.service';
import { aplicarFiltros, leerFiltros } from '../../shared/query-filters';
import { Paginator } from '../../shared/ui/paginator';
import { RiskBadge } from '../../shared/ui/risk-badge';

const POR_DEFECTO: FiltrosSeguimiento = {
  dependencia: '',
  tipo_flujo: '',
  riesgo: '',
  con_comentarios: '',
  puesto: '',
  fecha_desde: '',
  fecha_hasta: '',
  page: 1,
};

/** /seguimiento-anomalias/ (vista `vista_administrador` de la V1): 5 KPIs, 7 filtros, tabla y paginación de 25. */
@Component({
  selector: 'ma-seguimiento-page',
  imports: [RouterLink, RiskBadge, Paginator],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './seguimiento.page.html',
  styleUrl: '../admin-shared.scss',
})
export class SeguimientoPage {
  private readonly api = inject(AdminApiService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  protected readonly nombreFlujo = nombreFlujo;
  protected readonly nombrePais = nombrePais;
  protected readonly nombreEtareo = nombreEtareo;
  protected readonly nombreSexo = nombreSexo;
  protected readonly fechaLarga = fechaLarga;

  protected readonly borrador = signal<FiltrosSeguimiento>({ ...POR_DEFECTO });
  protected readonly datos = signal<SeguimientoResponse | null>(null);
  protected readonly cargando = signal(true);
  protected readonly error = signal('');

  constructor() {
    inject(ThemeService).usarPorDefecto('light');
    this.route.queryParams
      .pipe(
        map((p) => leerFiltros(p, POR_DEFECTO)),
        tap((f) => {
          this.borrador.set(f);
          this.cargando.set(true);
          this.error.set('');
        }),
        switchMap((f) =>
          this.api.seguimiento(f).pipe(
            catchError(() => {
              this.error.set('No se pudo cargar el seguimiento.');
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

  protected campo<K extends keyof FiltrosSeguimiento>(k: K, v: FiltrosSeguimiento[K]): void {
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

  protected hora(iso: string): string {
    return iso.length > 10 ? new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : '';
  }
}
