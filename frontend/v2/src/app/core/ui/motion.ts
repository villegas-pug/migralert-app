import { Injectable, OnDestroy, signal } from '@angular/core';

/**
 * Duraciones en ms para APIs que no leen CSS (MapLibre, ECharts).
 * Espejo de --dur-fast / --dur-base / --dur-slow en src/styles.scss: mantenerlos sincronizados.
 */
export const MOVIMIENTO = { rapido: 120, base: 180, lento: 280 } as const;

const CONSULTA = '(prefers-reduced-motion: reduce)';

/** Preferencia «reducir movimiento» del sistema, reactiva y compartida por toda la app. */
@Injectable({ providedIn: 'root' })
export class MotionService implements OnDestroy {
  // matchMedia puede no existir (SSR, jsdom en Vitest): en ese caso se asume movimiento normal
  private readonly consulta = typeof matchMedia === 'function' ? matchMedia(CONSULTA) : null;
  readonly reducido = signal(this.consulta?.matches ?? false);
  private readonly alCambiar = () => this.reducido.set(this.consulta?.matches ?? false);

  constructor() {
    this.consulta?.addEventListener('change', this.alCambiar);
  }

  ngOnDestroy(): void {
    this.consulta?.removeEventListener('change', this.alCambiar);
  }
}
