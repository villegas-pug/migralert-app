import { Injectable, signal } from '@angular/core';

export interface Toast {
  id: number;
  tipo: 'success' | 'error' | 'info' | 'warning';
  texto: string;
}

/** Avisos no bloqueantes (sustituyen a los alert()/confirm() nativos de la V1). */
@Injectable({ providedIn: 'root' })
export class ToastService {
  private secuencia = 0;
  readonly toasts = signal<Toast[]>([]);

  mostrar(tipo: Toast['tipo'], texto: string, duracionMs = 5000): void {
    const id = ++this.secuencia;
    this.toasts.update((t) => [...t, { id, tipo, texto }]);
    setTimeout(() => this.cerrar(id), duracionMs);
  }

  cerrar(id: number): void {
    this.toasts.update((t) => t.filter((x) => x.id !== id));
  }
}
