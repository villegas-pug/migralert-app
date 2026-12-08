import { ActivatedRoute, Params, Router } from '@angular/router';

/**
 * Los filtros viven en la URL (?dependencia=...&page=2), como los formularios GET de la V1:
 * los enlaces se pueden compartir y el botón Atrás funciona.
 */
export function leerFiltros<T extends object>(params: Params, porDefecto: T): T {
  const r: Record<string, unknown> = { ...(porDefecto as Record<string, unknown>) };
  for (const k of Object.keys(porDefecto)) {
    if (params[k] === undefined) continue;
    r[k] = typeof (porDefecto as Record<string, unknown>)[k] === 'number' ? Number(params[k]) || 1 : String(params[k]);
  }
  return r as T;
}

export function aplicarFiltros(router: Router, route: ActivatedRoute, filtros: object): void {
  const queryParams: Params = {};
  for (const [k, v] of Object.entries(filtros)) queryParams[k] = v === '' || v === null ? null : v;
  void router.navigate([], { relativeTo: route, queryParams });
}
