import { DOCUMENT } from '@angular/common';
import { Injectable, effect, inject, signal } from '@angular/core';

export type Tema = 'dark' | 'light';
const CLAVE = 'ma.tema';

/**
 * Tema visual. Por defecto: geovisor oscuro (centro de monitoreo) y pantallas administrativas claras.
 * Si el usuario elige un tema, su preferencia prevalece en todas las pantallas.
 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly doc = inject(DOCUMENT);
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
    this.preferencia.set(nuevo);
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
