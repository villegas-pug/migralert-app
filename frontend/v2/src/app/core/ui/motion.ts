import { Injectable, Injector, OnDestroy, afterNextRender, inject, signal } from '@angular/core';

/**
 * Duraciones en ms para APIs que no leen CSS (MapLibre, ECharts).
 * Espejo de --dur-fast / --dur-base / --dur-slow en src/styles.scss: mantenerlos sincronizados.
 */
export const MOVIMIENTO = { rapido: 120, base: 180, lento: 280 } as const;

/** Ease-out cúbico: misma sensación que --ease-out para animaciones calculadas en JS. */
export const suavizarSalida = (t: number): number => 1 - Math.pow(1 - t, 3);

const CONSULTA = '(prefers-reduced-motion: reduce)';
/** Clase temporal en <html> que activa los view-transition-name del geovisor (ver styles.scss). */
const CLASE_DETALLE = 'vt-detalle';

export interface ResultadoTransicion {
  /** El cambio ya está pintado en el DOM (Angular terminó de renderizar). */
  aplicado: Promise<void>;
  /** La animación terminó (o no hubo animación). */
  terminado: Promise<void>;
}

/** Preferencia «reducir movimiento» del sistema, reactiva y compartida por toda la app. */
@Injectable({ providedIn: 'root' })
export class MotionService implements OnDestroy {
  // matchMedia puede no existir (SSR, jsdom en Vitest): en ese caso se asume movimiento normal
  private readonly consulta = typeof matchMedia === 'function' ? matchMedia(CONSULTA) : null;
  private readonly injector = inject(Injector);
  readonly reducido = signal(this.consulta?.matches ?? false);
  private readonly alCambiar = () => this.reducido.set(this.consulta?.matches ?? false);

  constructor() {
    this.consulta?.addEventListener('change', this.alCambiar);
  }

  ngOnDestroy(): void {
    this.consulta?.removeEventListener('change', this.alCambiar);
  }

  /**
   * Ejecuta un cambio de estado dentro de una View Transition (el navegador anima entre el antes y el después).
   * Sin soporte, o con movimiento reducido, el cambio se aplica de inmediato y ambas promesas resuelven al instante.
   * Con `conClase` se añade la clase `vt-detalle` a <html> mientras dura, que activa los
   * view-transition-name del geovisor (mapa y panel de detalle).
   */
  transicion(cambio: () => void, conClase = true): ResultadoTransicion {
    const doc = typeof document === 'undefined' ? null : document;
    if (!doc || typeof doc.startViewTransition !== 'function' || this.reducido()) {
      cambio();
      return { aplicado: Promise.resolve(), terminado: Promise.resolve() };
    }
    const html = doc.documentElement;
    if (conClase) html.classList.add(CLASE_DETALLE);
    const t = doc.startViewTransition(
      () =>
        new Promise<void>((resolver) => {
          cambio();
          // Se espera a que Angular pinte; el temporizador evita bloquear si no hubo nada que renderizar
          const respaldo = setTimeout(resolver, 120);
          afterNextRender(() => { clearTimeout(respaldo); resolver(); }, { injector: this.injector });
        }),
    );
    const terminado = t.finished.catch(() => undefined).then(() => html.classList.remove(CLASE_DETALLE));
    return { aplicado: t.updateCallbackDone.catch(() => undefined), terminado };
  }
}
