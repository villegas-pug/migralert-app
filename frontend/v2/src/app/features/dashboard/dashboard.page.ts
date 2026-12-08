import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of, switchMap, timer } from 'rxjs';
import { AlertasApiService } from '../../core/api/alertas-api.service';
import { RELOJ, fechaLarga, ventana } from '../../core/domain/fechas';
import { estiloMarcador } from '../../core/domain/risk';
import { DependenciaMapa, NivelRiesgo } from '../../core/models/api.models';
import { ThemeService } from '../../core/ui/theme.service';
import { AlertsFeed } from './feed/alerts-feed';
import { MapView } from './map/map-view';
import { DetailPanel } from './panel/detail-panel';

const REFRESCO_MS = 30_000; // igual que la V1
const CLAVE_ANCHO = 'alertPanelWidth'; // misma clave de localStorage que la V1
const ANCHO_MIN = 360;
const NIVELES: NivelRiesgo[] = ['Alto', 'Medio', 'Bajo'];
type AlturaHoja = 'baja' | 'media' | 'alta';

@Component({
  selector: 'ma-dashboard-page',
  imports: [MapView, AlertsFeed, DetailPanel],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
  host: { '(window:resize)': 'limitarAncho()' },
})
export class DashboardPage {
  private readonly api = inject(AlertasApiService);
  protected readonly theme = inject(ThemeService);
  private readonly mapa = viewChild(MapView);
  private readonly hoy = inject(RELOJ)();

  protected readonly niveles = NIVELES;
  protected readonly periodo = ventana(this.hoy, 7);
  protected readonly fechaLarga = fechaLarga;
  protected readonly dependencias = signal<DependenciaMapa[]>([]);
  protected readonly cargando = signal(true);
  protected readonly error = signal('');
  protected readonly actualizado = signal<Date | null>(null);
  protected readonly visibles = signal<NivelRiesgo[]>([...NIVELES]);
  protected readonly seleccionado = signal<string | null>(null);
  protected readonly anchoPanel = signal(this.anchoInicial());
  protected readonly expandido = signal(false);
  protected readonly altura = signal<AlturaHoja>('media');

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
        this.error.set(r.error ? `El servidor informó un error: ${r.error}` : '');
        this.dependencias.set(r.dependencias ?? []);
        this.actualizado.set(new Date());
      });
    inject(DestroyRef).onDestroy(() => this.theme.modoSala.set(false));
  }

  protected alternarNivel(n: NivelRiesgo, activo: boolean): void {
    this.visibles.update((v) => (activo ? NIVELES.filter((x) => x === n || v.includes(x)) : v.filter((x) => x !== n)));
  }

  /** Clic en el mapa: abre el panel una sola vez (la V1 lo abría hasta 3 veces). */
  protected seleccionar(codigo: string): void {
    this.seleccionado.set(codigo);
    this.altura.set('media');
    queueMicrotask(() => this.mapa()?.redimensionar());
  }

  /** Lista RF-004: centra el mapa y abre el análisis. */
  protected desdeLista(codigo: string): void {
    this.mapa()?.volarA(codigo);
    this.seleccionar(codigo);
  }

  protected cerrarPanel(): void {
    this.seleccionado.set(null);
    this.expandido.set(false);
    queueMicrotask(() => this.mapa()?.redimensionar());
  }

  protected alternarExpandido(): void {
    this.expandido.update((e) => !e);
    queueMicrotask(() => this.mapa()?.redimensionar());
  }

  protected alternarSala(): void {
    const activar = !this.theme.modoSala();
    this.theme.modoSala.set(activar);
    if (activar) document.documentElement.requestFullscreen?.().catch(() => undefined);
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => undefined);
    queueMicrotask(() => this.mapa()?.redimensionar());
  }

  protected ciclarAltura(): void {
    const orden: AlturaHoja[] = ['baja', 'media', 'alta'];
    this.altura.update((a) => orden[(orden.indexOf(a) + 1) % orden.length]);
  }

  // ---------------- Redimensionado del panel (como la V1, persistido en localStorage)
  protected iniciarArrastre(ev: PointerEvent): void {
    ev.preventDefault();
    const handle = ev.currentTarget as HTMLElement;
    handle.setPointerCapture(ev.pointerId);
    const mover = (e: PointerEvent) => this.fijarAncho(window.innerWidth - e.clientX);
    const soltar = () => {
      handle.removeEventListener('pointermove', mover);
      handle.removeEventListener('pointerup', soltar);
      this.guardarAncho();
      this.mapa()?.redimensionar();
    };
    handle.addEventListener('pointermove', mover);
    handle.addEventListener('pointerup', soltar);
  }

  protected teclaSeparador(ev: KeyboardEvent): void {
    const paso = ev.shiftKey ? 80 : 20;
    if (ev.key === 'ArrowLeft') this.fijarAncho(this.anchoPanel() + paso);
    else if (ev.key === 'ArrowRight') this.fijarAncho(this.anchoPanel() - paso);
    else return;
    ev.preventDefault();
    this.guardarAncho();
    this.mapa()?.redimensionar();
  }

  protected limitarAncho(): void {
    this.fijarAncho(this.anchoPanel());
  }

  protected anchoMaximo(): number {
    return Math.max(ANCHO_MIN, Math.round(window.innerWidth * 0.75));
  }

  private fijarAncho(px: number): void {
    this.anchoPanel.set(Math.round(Math.min(Math.max(px, ANCHO_MIN), this.anchoMaximo())));
  }

  private guardarAncho(): void {
    try {
      localStorage.setItem(CLAVE_ANCHO, String(this.anchoPanel()));
    } catch {
      /* sin almacenamiento: el ancho dura la sesión */
    }
  }

  private anchoInicial(): number {
    let guardado = NaN;
    try {
      guardado = Number.parseInt(localStorage.getItem(CLAVE_ANCHO) ?? '', 10);
    } catch {
      /* sin almacenamiento */
    }
    // Por defecto 45 % (RF-002: el panel ya no ocupa más que el mapa; proporción por validar)
    const base = Number.isFinite(guardado) ? guardado : Math.round(window.innerWidth * 0.45);
    return Math.min(Math.max(base, ANCHO_MIN), Math.max(ANCHO_MIN, Math.round(window.innerWidth * 0.75)));
  }
}
