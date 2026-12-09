import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';
import { MotionService } from './motion';

export type Tema = 'dark' | 'light';
const CLAVE = 'ma.tema';

/**
 * Tema visual. Por defecto: geovisor oscuro (centro de monitoreo) y pantallas administrativas claras.
 * Si el usuario elige un tema, su preferencia prevalece en todas las pantallas.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
  private readonly motion = inject(MotionService);
  private readonly preferencia = signal<Tema | null>(leer());
  private readonly porDefecto = signal<Tema>('dark');
  readonly modoSala = signal(false);

  readonly tema = () => this.preferencia() ?? this.porDefecto();

  constructor() {
    effect(() => {
      const html = this.doc.documentElement;
      html.dataset['theme'] = this.tema();
      html.dataset['sala'] = String(this.modoSala());
    });
  }

  /** Cada página declara su tema por defecto. */
  usarPorDefecto(tema: Tema): void {
    this.porDefecto.set(tema);
  }

  alternar(): void {
    const nuevo: Tema = this.tema() === 'dark' ? 'light' : 'dark';
    const aplicar = () => {
      this.preferencia.set(nuevo);
      // El efecto que escribe data-theme corre después; aquí se aplica ya para que la captura «nueva» sea correcta
      this.doc.documentElement.dataset['theme'] = nuevo;
    };
    // Fundido entre temas con View Transitions; sin soporte o con movimiento reducido, cambio directo
    if (typeof this.doc.startViewTransition === 'function' && !this.motion.reducido()) {
      this.doc.startViewTransition(aplicar);
    } else {
      aplicar();
    }
    try {
      localStorage.setItem(CLAVE, nuevo);
    } catch {
      /* almacenamiento no disponible: la preferencia dura la sesión */
    }
  }
}

function leer(): Tema | null {
  try {
    const v = localStorage.getItem(CLAVE);
    return v === 'dark' || v === 'light' ? v : null;
  } catch {
    return null;
  }
}
