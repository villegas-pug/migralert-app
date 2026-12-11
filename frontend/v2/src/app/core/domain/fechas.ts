import { InjectionToken } from '@angular/core';

/**
 * Reloj inyectable: permite fijar "hoy" en pruebas y en los datos ficticios.
 * La V1 usa `new Date()` del navegador; aquí se conserva ese comportamiento por defecto.
 */
export const RELOJ = new InjectionToken<() => Date>('RELOJ', {
  providedIn: 'root',
  factory: () => () => new Date(),
});

/** Fecha local en formato YYYY-MM-DD. */
export function isoLocal(fecha: Date): string {
  const y = fecha.getFullYear();
  const m = String(fecha.getMonth() + 1).padStart(2, '0');
  const d = String(fecha.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Interpreta YYYY-MM-DD como fecha local (sin desplazamiento UTC). */
export function parseIsoLocal(fecha: string): Date {
  const [y, m, d] = fecha.slice(0, 10).split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** Ayer a medianoche local (la V1 ancla todas las ventanas en "ayer"). */
export function ayer(hoy: Date): Date {
  const a = new Date(hoy);
  a.setDate(a.getDate() - 1);
  a.setHours(0, 0, 0, 0);
  return a;
}

/** Últimos `n` días terminando ayer, del más antiguo al más reciente (D7..D1 cuando n = 7). */
export function ultimosDias(hoy: Date, n: number): Date[] {
  const fin = ayer(hoy);
  const dias: Date[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const f = new Date(fin);
    f.setDate(f.getDate() - i);
    dias.push(f);
  }
  return dias;
}

/** Días del histórico de una serie (requisito 3; el backend limita `registros-serie` al mismo valor). */
export const DIAS_HISTORICO = 90;

/** Ventana [desde, hasta] de `n` días terminando ayer, en YYYY-MM-DD. */
export function ventana(hoy: Date, n: number): { desde: string; hasta: string } {
  const dias = ultimosDias(hoy, n);
  return { desde: isoLocal(dias[0]), hasta: isoLocal(dias[dias.length - 1]) };
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sept', 'oct', 'nov', 'dic'];

/** "5-dic" (formato de cabeceras D7..D1 y del eje del gráfico en la V1). */
export function fechaCorta(fecha: Date | string): string {
  const d = typeof fecha === 'string' ? parseIsoLocal(fecha) : fecha;
  return `${d.getDate()}-${MESES[d.getMonth()]}`;
}

/** "05/dic" (formato de la columna Periodo en la V1). */
export function fechaPeriodo(fecha: Date): string {
  return `${String(fecha.getDate()).padStart(2, '0')}/${MESES[fecha.getMonth()]}`;
}

/** "05/12/2026" para textos legibles. */
export function fechaLarga(fecha: string | Date): string {
  const d = typeof fecha === 'string' ? parseIsoLocal(fecha) : fecha;
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
}
