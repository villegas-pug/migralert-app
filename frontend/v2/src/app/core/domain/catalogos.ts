import { TABLA_PAISES } from './tabla-paises';

/** Igual que `getNombrePaisCompleto` de la V1. */
export function nombrePais(codigo: string | null | undefined): string {
  if (!codigo || codigo === 'N/A') return 'N/A';
  return TABLA_PAISES[codigo.toUpperCase()] ?? codigo;
}

const ETAREOS: Readonly<Record<string, string>> = {
  AD: 'Adulto',
  ME: 'Menor Edad',
  AM: 'Adulto Mayor',
};

/** Igual que `getNombreEtareoCompleto` de la V1. */
export function nombreEtareo(codigo: string | null | undefined): string {
  if (!codigo || codigo === 'N/A') return 'N/A';
  return ETAREOS[codigo.toUpperCase()] ?? codigo;
}

const SEXOS: Readonly<Record<string, string>> = { F: 'Femenino', M: 'Masculino' };

export function nombreSexo(codigo: string | null | undefined): string {
  if (!codigo) return 'N/A';
  return SEXOS[codigo.toUpperCase()] ?? codigo;
}

export function nombreFlujo(tipo: string | null | undefined): string {
  return tipo === 'E' ? 'Entradas' : 'Salidas';
}
