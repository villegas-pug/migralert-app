import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap, timer } from 'rxjs';
import { AlertasApiService } from '../../core/api/alertas-api.service';
import { RELOJ, fechaLarga, ventana } from '../../core/domain/fechas';
import { estiloMarcador } from '../../core/domain/risk';
import { DependenciaMapa, NivelRiesgo } from '../../core/models/api.models';
import { MotionService, ResultadoTransicion } from '../../core/ui/motion';
import { ThemeService } from '../../core/ui/theme.service';
import { environment } from '../../../environments/environment';
import { AnimatedNumber } from '../../shared/ui/animated-number';
import { RiskBadge } from '../../shared/ui/risk-badge';
import { AlertsFeed } from './feed/alerts-feed';
import { MapView } from './map/map-view';
import { degradadoNucleo, MARCADORES } from './map/risk-marker';
import { DetailPanel } from './panel/detail-panel';

const REFRESCO_MS = 30_000; // igual que la V1
const NIVELES: NivelRiesgo[] = ['Alto', 'Medio', 'Bajo'];

@Component({
  selector: 'ma-dashboard-page',
  imports: [MapView, AlertsFeed, DetailPanel, RiskBadge, AnimatedNumber],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
  host: { '(document:fullscreenchange)': 'ajustarSala()' },
})
export class DashboardPage {
  private readonly api = inject(AlertasApiService);
  protected readonly theme = inject(ThemeService);
  private readonly mapa = viewChild(MapView);
  private encuadreAnterior?: ReturnType<MapView['encuadreActual']>;
  private focoAnterior: HTMLElement | null = null;
  private regresoAAlertas = false;
  private salaEnPantallaCompleta = false;
  protected readonly hoy = inject(RELOJ)();

  protected readonly niveles = NIVELES;
  protected readonly marcadoresRiesgo = MARCADORES;
  protected readonly degradadoRiesgo = degradadoNucleo;
  protected readonly pausarOndas = signal(false);
  private readonly motion = inject(MotionService);
  protected readonly movimientoReducido = this.motion.reducido;
  protected readonly periodo = ventana(this.hoy, 7);
  protected readonly fechaLarga = fechaLarga;
  protected readonly dependencias = signal<DependenciaMapa[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal('');
  protected readonly actualizado = signal<Date | null>(null);
  protected readonly visibles = signal<NivelRiesgo[]>([...NIVELES]);
  protected readonly seleccionado = signal<string | null>(null);
  protected readonly mapaEnUso = signal(false);
  protected readonly busqueda = signal('');
  protected readonly mock = environment.useMocks;

  protected readonly resultados = computed(() => {
    const normalizar = (valor: string) => valor.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('es-PE');
    const consulta = normalizar(this.busqueda().trim());
    if (!consulta) return [];
    const visibles = this.visibles();
    return this.dependencias()
      .flatMap((puesto) => {
        const estilo = estiloMarcador(puesto);
        const texto = normalizar(`${puesto.nombre} ${puesto.codigo} ${puesto.ciudad}`);
        return estilo && visibles.includes(estilo.nivelRiesgo) && texto.includes(consulta)
          ? [{ puesto, riesgo: estilo.nivelRiesgo }]
          : [];
      })
      .slice(0, 8);
  });
  protected readonly conteo = computed(() => {
    const c: Record<NivelRiesgo, number> = { Alto: 0, Medio: 0, Bajo: 0 };
    for (const d of this.dependencias()) {
      const e = estiloMarcador(d);
      if (e) c[e.nivelRiesgo]++;
    }
    return c;
  });
  protected readonly depSeleccionada = computed(() => this.dependencias().find((d) => d.codigo === this.seleccionado()) ?? null);

  constructor() {
    this.theme.usarPorDefecto('dark');
    // Refresco cada 30 s (la V1 borraba y recreaba todas las capas; aquí solo se actualizan los datos)
    timer(0, REFRESCO_MS)
      .pipe(
        switchMap(() =>
          this.api.datosMapa().pipe(
            catchError(() => {
              this.error.set('No se pudieron actualizar las alertas. Se reintentará en 30 segundos.');
              return of(null);
            }),
          ),
        ),
        takeUntilDestroyed(),
      )
      .subscribe((r) => {
        this.cargando.set(false);
        if (!r) return;
        if (r.error) {
          this.error.set(`El servidor informó un error: ${r.error}`);
          return;
        }
        this.error.set('');
        this.dependencias.set(r.dependencias ?? []);
        this.actualizado.set(new Date());
      });
    inject(DestroyRef).onDestroy(() => this.theme.modoSala.set(false));
  }

  protected alternarNivel(n: NivelRiesgo, activo: boolean): void {
    this.visibles.update((v) => (activo ? NIVELES.filter((x) => x === n || v.includes(x)) : v.filter((x) => x !== n)));
  }

  /**
   * Clic en el mapa: abre el panel una sola vez (la V1 lo abría hasta 3 veces).
   * Al abrirlo cambia el layout (el mapa cede ancho), así que ese paso se anima como transición de vista.
   * Devuelve una promesa que resuelve cuando termina la animación, para encadenar el vuelo del mapa.
   */
  protected seleccionar(codigo: string): Promise<void> {
    const foco = document.activeElement;
    if (foco instanceof HTMLElement && !foco.closest('#panel-detalle')) {
      this.focoAnterior = foco;
      this.regresoAAlertas = Boolean(foco.closest('ma-alerts-feed'));
    }
    const abriendo = !this.seleccionado();
    if (abriendo) this.encuadreAnterior = this.mapa()?.encuadreActual();
    const aplicar = () => this.seleccionado.set(codigo);
    let resultado: ResultadoTransicion = { aplicado: Promise.resolve(), terminado: Promise.resolve() };
    if (abriendo) resultado = this.motion.transicion(aplicar);
    else aplicar();
    const { aplicado, terminado } = resultado;
    // El foco pasa al título del panel en cuanto existe en el DOM, sin esperar al final de la animación
    void aplicado.then(() => document.getElementById('panel-titulo')?.focus({ preventScroll: true }));
    return terminado;
  }

  /** Lista RF-004: centra el mapa y abre el análisis. */
  protected desdeLista(codigo: string): void {
    void this.seleccionar(codigo).then(() => this.centrarEnEscritorio(codigo, true));
  }

  protected desdeMapa(codigo: string): void {
    void this.seleccionar(codigo).then(() => this.centrarEnEscritorio(codigo, false));
  }

  protected desdeBusqueda(codigo: string): void {
    this.desdeLista(codigo);
    this.busqueda.set('');
  }

  protected cerrarPanel(): void {
    const destino = this.focoAnterior;
    const { aplicado, terminado } = this.motion.transicion(() => this.seleccionado.set(null));
    // El foco vuelve al disparador en cuanto el mapa reaparece; el encuadre se restaura al terminar la animación
    void aplicado.then(() => {
      if (destino?.isConnected && destino !== document.body) destino.focus();
      else (document.getElementById(this.regresoAAlertas ? 'ver-alertas' : 'buscar-puesto') ?? document.getElementById('buscar-puesto'))?.focus();
    });
    void terminado.then(() => {
      // Si el usuario eligió otro puesto mientras tanto, no se pisa su encuadre
      if (this.encuadreAnterior && !this.seleccionado()) this.mapa()?.restaurarEncuadre(this.encuadreAnterior);
      this.encuadreAnterior = undefined;
    });
  }

  private centrarEnEscritorio(codigo: string, acercar: boolean): void {
    if (matchMedia('(min-width: 1280px)').matches) {
      requestAnimationFrame(() => this.mapa()?.volarA(codigo, acercar));
    }
  }

  protected alternarSala(): void {
    const activar = !this.theme.modoSala();
    this.theme.modoSala.set(activar);
    if (activar) document.documentElement.requestFullscreen?.().then(() => {
      this.salaEnPantallaCompleta = true;
    }).catch(() => undefined);
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    queueMicrotask(() => this.mapa()?.redimensionar());
  }

  protected ajustarSala(): void {
    if (!this.salaEnPantallaCompleta || document.fullscreenElement) return;
    this.salaEnPantallaCompleta = false;
    this.theme.modoSala.set(false);
  }

  protected vistaNacional(): void {
    this.mapa()?.encuadrarPeru();
  }

}
