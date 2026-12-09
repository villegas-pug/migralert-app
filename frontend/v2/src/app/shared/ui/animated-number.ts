import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, signal, untracked } from '@angular/core';
import { MOVIMIENTO, MotionService, suavizarSalida } from '../../core/ui/motion';

const DURACION_MS = MOVIMIENTO.lento + 120;

/**
 * Muestra un valor y, cuando cambia, cuenta hasta el nuevo número en menos de medio segundo.
 * No es una región viva (aria-live): los lectores de pantalla leen el valor sin anuncios intermedios.
 * Los valores no numéricos (por ejemplo «—») se muestran tal cual. Con movimiento reducido el cambio es directo.
 */
@Component({
  selector: 'ma-numero',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `{{ texto() }}`,
  host: { style: 'font-variant-numeric: tabular-nums' },
})
export class AnimatedNumber {
  readonly valor = input.required<number | string>();
  /** Si es true, el primer valor también cuenta desde 0 (útil para cifras que llegan tras una carga). */
  readonly desdeCero = input(false);

  protected readonly texto = signal<string>('');
  private readonly motion = inject(MotionService);
  private cuadro = 0;
  private actual: number | null = null;

  constructor() {
    effect(() => {
      const destino = this.valor();
      const reducido = this.motion.reducido();
      untracked(() => this.ir(destino, reducido));
    });
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.cuadro));
  }

  private ir(destino: number | string, reducido: boolean): void {
    cancelAnimationFrame(this.cuadro);
    if (typeof destino !== 'number' || !Number.isFinite(destino)) {
      this.actual = null;
      this.texto.set(String(destino));
      return;
    }
    const origen = this.actual ?? (this.desdeCero() ? 0 : destino);
    this.actual = destino;
    if (reducido || origen === destino) {
      this.texto.set(String(destino));
      return;
    }
    const inicio = performance.now();
    const paso = (ahora: number) => {
      const progreso = Math.min(1, Math.max(0, (ahora - inicio) / DURACION_MS));
      this.texto.set(String(Math.round(origen + (destino - origen) * suavizarSalida(progreso))));
      if (progreso < 1) this.cuadro = requestAnimationFrame(paso);
    };
    this.cuadro = requestAnimationFrame(paso);
  }
}
