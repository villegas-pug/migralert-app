import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { Observable, Subscription, catchError, forkJoin, map, of, switchMap, tap } from 'rxjs';
import { AlertasApiService } from '../../../core/api/alertas-api.service';
import { nombreEtareo, nombreFlujo, nombrePais, nombreSexo } from '../../../core/domain/catalogos';
import { construirPayloadCorreo } from '../../../core/domain/email-payload';
import { DIAS_HISTORICO, RELOJ, fechaLarga, isoLocal, parseIsoLocal, ultimosDias, ventana } from '../../../core/domain/fechas';
import { SerieConRiesgo, calcularTablaSeries, estiloMarcador } from '../../../core/domain/risk';
import { DependenciaMapa, DetalleAlerta, EnviarCorreoPayload } from '../../../core/models/api.models';
import { Tema } from '../../../core/ui/theme.service';
import { environment } from '../../../../environments/environment';
import { AnimatedNumber } from '../../../shared/ui/animated-number';
import { Dialog } from '../../../shared/ui/dialog';
import { RiskBadge } from '../../../shared/ui/risk-badge';
import { PuntoSerie, SeriesChart } from './series-chart';
import { RiskSummary } from '../risk-summary';

type EstadoCorreo = { tipo: 'info' | 'success' | 'error'; texto: string } | null;

@Component({
  selector: 'ma-detail-panel',
  imports: [NgTemplateOutlet, RiskBadge, SeriesChart, Dialog, RiskSummary, AnimatedNumber],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './detail-panel.html',
  styleUrl: './detail-panel.scss',
})
export class DetailPanel {
  readonly dependencia = input.required<DependenciaMapa>();
  readonly tema = input<Tema>('dark');
  readonly cerrar = output<void>();

  private readonly api = inject(AlertasApiService);
  private readonly hoy = inject(RELOJ)();
  private readonly confirmar = viewChild.required<Dialog>('confirmar');
  private consultaHistorico?: Subscription;
  private readonly destroyRef = inject(DestroyRef);

  protected readonly nombreFlujo = nombreFlujo;
  protected readonly nombreEtareo = nombreEtareo;
  protected readonly nombreSexo = nombreSexo;
  protected readonly fechaLarga = fechaLarga;
  protected readonly mock = environment.useMocks;
  protected readonly diasHistorico = DIAS_HISTORICO;

  protected readonly periodo = ventana(this.hoy, 7);
  protected readonly cargando = signal(true);
  protected readonly error = signal('');
  private readonly detalle = signal<DetalleAlerta[]>([]);
  protected readonly nacionalidad = signal('');
  protected readonly registros = signal<Record<string, number | null>>({});
  protected readonly vistaHistorica = signal(true);
  protected readonly pagina = signal(0);
  /** Sentido del último cambio de página (1 = siguiente, -1 = anterior): orienta la animación de las tarjetas. */
  protected readonly direccionPagina = signal(1);
  private readonly tamanoPagina = signal(4);
  protected readonly seleccion = signal<SerieConRiesgo | null>(null);
  protected readonly puntos = signal<PuntoSerie[] | null>(null);
  protected readonly cargandoGrafico = signal(false);
  protected readonly errorGrafico = signal('');
  protected readonly estadoCorreo = signal<EstadoCorreo>(null);
  protected readonly enviando = signal(false);
  protected readonly verCalculo = signal(false);
  protected readonly payloadPendiente = signal<EnviarCorreoPayload | null>(null);

  private readonly codigoPuesto = computed(() => this.dependencia().sIdDependencia);
  protected readonly riesgoPuesto = computed(() => estiloMarcador(this.dependencia())?.nivelRiesgo ?? 'Bajo');
  protected readonly tabla = computed(() => calcularTablaSeries(this.detalle(), this.nacionalidad(), this.hoy));
  protected readonly totalPaginas = computed(() => Math.max(1, Math.ceil(this.tabla().seriesParaRenderizar.length / this.tamanoPagina())));
  protected readonly seriesPagina = computed(() => {
    const inicio = this.pagina() * this.tamanoPagina();
    return this.tabla().seriesParaRenderizar.slice(inicio, inicio + this.tamanoPagina());
  });
  private readonly formatoDia = new Intl.DateTimeFormat('es-PE', { weekday: 'short' });
  protected diaSemana(fecha: string): string {
    return this.formatoDia.format(parseIsoLocal(fecha)).replace('.', '');
  }
  /** Nacionalidades presentes en el detalle (la V1 lista los códigos tal cual). */
  protected readonly nacionalidades = computed(() =>
    [...new Set(this.detalle().map((d) => d.sIdPaisNacionalidad).filter(Boolean))]
      .map((c) => ({ codigo: c, nombre: nombrePais(c) }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre)),
  );

  constructor() {
    const bajo = matchMedia('(min-width: 1280px) and (min-height: 600px) and (max-height: 679px)');
    const medio = matchMedia('(min-width: 1280px) and (min-height: 680px) and (max-height: 759px)');
    const ajustar = () => {
      const tamano = bajo.matches ? 2 : medio.matches ? 3 : 4;
      if (tamano === this.tamanoPagina()) return;
      const serie = this.seleccion()?.serie.clave;
      const indice = this.tabla().seriesParaRenderizar.findIndex(fila => fila.serie.clave === serie);
      const posicion = indice >= 0 ? indice : this.pagina() * this.tamanoPagina();
      this.tamanoPagina.set(tamano);
      this.pagina.set(Math.min(this.totalPaginas() - 1, Math.floor(posicion / tamano)));
    };
    for (const media of [bajo, medio]) {
      media.addEventListener('change', ajustar);
      this.destroyRef.onDestroy(() => media.removeEventListener('change', ajustar));
    }
    ajustar();
    // Una sola petición por apertura del panel (la V1 la repetía hasta 3 veces: P3).
    // Se observa solo el código: el refresco de 30 s del mapa trae objetos nuevos del mismo puesto
    // y no debe reiniciar el panel (filtro, gráfico ni envío en curso).
    toObservable(this.codigoPuesto)
      .pipe(
        tap(() => this.reiniciar()),
        switchMap((codigo) =>
          this.api.datosMapa({ dependencia: codigo, fecha_desde: this.periodo.desde, fecha_hasta: this.periodo.hasta }).pipe(
            map((r) => r.dependencias.find((d) => d.sIdDependencia === codigo)?.alertas.detalle ?? this.dependencia().alertas.detalle ?? []),
            catchError(() => {
              this.error.set('No se pudo cargar el detalle del puesto. Se muestran los datos del mapa.');
              return of(this.dependencia().alertas.detalle ?? []);
            }),
          ),
        ),
        tap((detalle) => {
          this.detalle.set(detalle);
          this.cargando.set(false);
          this.sincronizarSeleccion();
        }),
        // "Registros" de cada fila visible: suma de /api/registros-serie/ en los 7 días (como la V1)
        switchMap(() => this.cargarRegistros()),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  private reiniciar(): void {
    this.consultaHistorico?.unsubscribe();
    this.pagina.set(0);
    this.cargando.set(true);
    this.error.set('');
    this.detalle.set([]);
    this.nacionalidad.set('');
    this.registros.set({});
    this.vistaHistorica.set(true);
    this.seleccion.set(null);
    this.puntos.set(null);
    this.estadoCorreo.set(null);
    this.enviando.set(false);
    this.payloadPendiente.set(null);
  }

  private cargarRegistros(): Observable<unknown> {
    const filas = this.tabla().seriesParaRenderizar.filter((f) => !(f.serie.clave in this.registros()));
    if (filas.length === 0) return of(null);
    const dep = this.dependencia().sIdDependencia;
    return forkJoin(
      filas.map((f) =>
        this.api.registrosSerie({ dependencia: dep, serie: f.serie.clave, fecha_desde: this.periodo.desde, fecha_hasta: this.periodo.hasta }).pipe(
          map((r) => [f.serie.clave, r.registros.reduce((s, x) => s + (x.registros || 0), 0)] as const),
          catchError(() => of([f.serie.clave, null] as const)),
        ),
      ),
    ).pipe(tap((pares) => {
      if (this.codigoPuesto() === dep) this.registros.update((r) => ({ ...r, ...Object.fromEntries(pares) }));
    }));
  }

  protected cambiarNacionalidad(codigo: string): void {
    this.nacionalidad.set(codigo);
    this.pagina.set(0);
    this.sincronizarSeleccion();
    this.cargarRegistros().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  private sincronizarSeleccion(): void {
    const visibles = this.tabla().seriesParaRenderizar;
    const actual = this.seleccion()?.serie.clave;
    const indice = visibles.findIndex((fila) => fila.serie.clave === actual);
    if (indice >= 0) {
      this.pagina.set(Math.floor(indice / this.tamanoPagina()));
      return;
    }
    if (visibles[0]) this.seleccionar(visibles[0], false);
    else {
      this.consultaHistorico?.unsubscribe();
      this.seleccion.set(null);
      this.puntos.set(null);
    }
  }

  protected cambiarPagina(paso: number): void {
    this.direccionPagina.set(paso < 0 ? -1 : 1);
    this.pagina.update((pagina) => Math.min(this.totalPaginas() - 1, Math.max(0, pagina + paso)));
  }

  /** Clic en una fila: gráfico de 90 días (datos-mapa + registros-serie sobre la misma ventana). */
  protected seleccionar(fila: SerieConRiesgo, navegar = true): void {
    if (navegar) {
      this.vistaHistorica.set(true);
      if (matchMedia('(max-width: 1279px)').matches) {
        requestAnimationFrame(() => document.getElementById('grafico-titulo')?.focus({ preventScroll: true }));
      }
    }
    if (this.seleccion()?.serie.clave === fila.serie.clave) return;
    this.seleccion.set(fila);
    // Los puntos anteriores se conservan mientras carga la nueva serie: el gráfico sigue montado y la línea se transforma
    this.cargandoGrafico.set(true);
    this.errorGrafico.set('');
    const dep = this.dependencia().sIdDependencia;
    this.consultaHistorico?.unsubscribe();
    const vigente = () => this.seleccion() === fila && this.codigoPuesto() === dep;
    const historico = ventana(this.hoy, DIAS_HISTORICO);
    this.consultaHistorico = forkJoin({
      mapa: this.api.datosMapa({ dependencia: dep, fecha_desde: historico.desde, fecha_hasta: historico.hasta }),
      serie: this.api.registrosSerie({ dependencia: dep, serie: fila.serie.clave, fecha_desde: historico.desde, fecha_hasta: historico.hasta }),
    }).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: ({ mapa, serie }) => {
        if (!vigente()) return;
        const detalle = mapa.dependencias.find((d) => d.sIdDependencia === dep)?.alertas.detalle ?? [];
        const porFecha = new Map(detalle.filter((d) => d.serie === fila.serie.clave).map((d) => [d.dFechaControl.slice(0, 10), d]));
        const regPorFecha = new Map(serie.registros.map((r) => [r.dFechaControl.slice(0, 10), r.registros]));
        this.puntos.set(
          ultimosDias(this.hoy, DIAS_HISTORICO).map((d) => {
            const f = isoLocal(d);
            const filaDia = porFecha.get(f);
            return {
              fecha: f,
              registros: regPorFecha.get(f) ?? filaDia?.registros ?? null,
              anomalia: (filaDia?.outliers_arima ?? 0) > 0,
              desviaciones: filaDia?.desviaciones ?? null,
            };
          }),
        );
        this.cargandoGrafico.set(false);
      },
      error: () => {
        if (!vigente()) return;
        // Sin datos válidos para esta serie: no se deja el gráfico de la anterior
        this.puntos.set(null);
        this.errorGrafico.set('No se pudo cargar el histórico de la serie.');
        this.cargandoGrafico.set(false);
      },
    });
  }

  protected volverASeries(): void {
    const clave = this.seleccion()?.serie.clave;
    this.vistaHistorica.set(false);
    requestAnimationFrame(() => (document.getElementById('serie-' + clave) ?? document.getElementById('series-titulo'))?.focus());
  }

  protected mostrarHistorico(): void {
    this.vistaHistorica.set(true);
    requestAnimationFrame(() => document.getElementById('grafico-titulo')?.focus({ preventScroll: true }));
  }

  protected prepararCorreo(): void {
    const dep = this.dependencia();
    const payload = construirPayloadCorreo(dep.nombre, dep.sIdDependencia, dep.coordenadas ?? null, this.tabla().seriesParaRenderizar, this.hoy);
    if (!payload) {
      this.estadoCorreo.set({ tipo: 'error', texto: 'No hay series de riesgo Medio o Alto para enviar.' });
      return;
    }
    this.payloadPendiente.set(payload);
    this.confirmar().abrir();
  }

  protected enviarCorreo(): void {
    const payload = this.payloadPendiente();
    this.confirmar().cerrar();
    if (!payload || this.enviando()) return;
    this.enviando.set(true);
    this.estadoCorreo.set({ tipo: 'info', texto: 'Enviando correo…' });
    this.api.enviarCorreo(payload).subscribe({
      next: (r) => {
        if (this.payloadPendiente() !== payload) return;
        this.enviando.set(false);
        this.estadoCorreo.set(
          r.success
            ? { tipo: 'success', texto: r.message || 'Correo enviado correctamente.' }
            : { tipo: 'error', texto: `Error: ${r.error ?? 'no se pudo enviar el correo.'}` },
        );
      },
      error: (e) => {
        if (this.payloadPendiente() !== payload) return;
        this.enviando.set(false);
        const body = e?.error as { error?: string; error_code?: string; retry_after?: number } | undefined;
        const texto =
          body?.error_code === 'RATE_LIMIT_EXCEEDED'
            ? `Se alcanzó el límite de envíos. Intente nuevamente en ${Math.ceil((body.retry_after ?? 300) / 60)} minutos.`
            : `Error: ${body?.error ?? 'no se pudo conectar con el servidor.'}`;
        this.estadoCorreo.set({ tipo: 'error', texto });
      },
    });
  }
}
