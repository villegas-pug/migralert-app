/**
 * Lógica de riesgo portada LITERALMENTE de la V1:
 *  - Tabla de 7 días: `renderSerieDailyTableMain` (frontend/v1/static/js/dashboard_webalertas.js:4013-4465).
 *  - Marcadores del mapa: `createAlertLayer` (mismo archivo, líneas 576-628).
 * NO usar `renderSerieDailyTable` (código muerto de la V1 con otra regla de PP).
 * Cualquier cambio aquí altera reglas de negocio visibles: requiere aprobación.
 */
import { DependenciaMapa, DetalleAlerta, NivelRiesgo, TipoFlujo } from '../models/api.models';
import { nombrePais } from './catalogos';
import { isoLocal, ultimosDias } from './fechas';

export interface SerieAgrupada {
  /** Clave de serie del backend (p. ej. "S70USAADM"). */
  clave: string;
  dep: string;
  tipoFlujo: TipoFlujo;
  nacionalidad: string; // código
  nacionalidadNombre: string;
  etareo: string;
  sexo: string;
  /** Suma de `registros` de las filas anómalas (lo que la V1 rotulaba "Total Registros"). */
  registrosAnomalos: number;
  /** Suma de `outliers_arima` (lo que la V1 rotulaba "Total Anomalias"). */
  sumaOutliers: number;
  fechas: string[];
}

export interface SerieConRiesgo {
  serie: SerieAgrupada;
  valoresDias: number[]; // D7..D1 (1 = anomalía)
  frecuencia: number;
  persistencia: number;
  pf: number;
  pp: number;
  pr: number;
  riesgo: NivelRiesgo;
  /** Índice de la serie en el arreglo agrupado (equivale a `data-serie-index` de la V1). */
  index: number;
}

export interface ResultadoTabla {
  /** Fechas D7..D1 en YYYY-MM-DD. */
  dias: string[];
  seriesArray: SerieAgrupada[];
  /** Todas las series con riesgo, ordenadas Alto > Medio > Bajo y PR descendente. */
  seriesConRiesgo: SerieConRiesgo[];
  /** Filas visibles: todas las Alto + todas las Medio + máximo 5 Bajo. */
  seriesParaRenderizar: SerieConRiesgo[];
  conteo: { alto: number; medio: number; bajo: number; bajoOcultas: number };
  /** La V1 muestra el botón de correo solo si existe alguna serie Medio o Alto. */
  mostrarBotonCorreo: boolean;
}

export const LIMITE_SERIES_BAJO = 5;

const PESO_RIESGO: Record<NivelRiesgo, number> = { Alto: 3, Medio: 2, Bajo: 1 };

/** Criterio de día anómalo de la tabla V1: desviaciones >= 3 o outliers_arima > 0. */
export function esDiaAnomalo(fila: DetalleAlerta): boolean {
  return (fila.desviaciones || 0) >= 3 || (fila.outliers_arima || 0) > 0;
}

export function calcularPersistencia(fila: number[]): number {
  let maxRacha = 0;
  let rachaActual = 0;
  for (const v of fila) {
    if (v === 1) {
      rachaActual++;
      maxRacha = Math.max(maxRacha, rachaActual);
    } else {
      rachaActual = 0;
    }
  }
  return maxRacha;
}

/** PF: bins [-1, 2, 4, 7] -> [1, 2, 3]. */
export function calcularPF(frecuencia: number): number {
  if (frecuencia <= 2) return 1;
  if (frecuencia <= 4) return 2;
  return 3;
}

/** PP: bins [-1, 1, 3, 7] -> [1, 2, 3]. */
export function calcularPP(persistencia: number): number {
  if (persistencia <= 1) return 1;
  if (persistencia <= 3) return 2;
  return 3;
}

/** Matriz de riesgo (Modelo 02): PR 6/9 Alto, 3/4 Medio, resto Bajo. */
export function riesgoDesdePR(pr: number): NivelRiesgo {
  if (pr === 6 || pr === 9) return 'Alto';
  if (pr === 3 || pr === 4) return 'Medio';
  return 'Bajo';
}

/**
 * Reproduce el cálculo de la tabla de 7 días de la V1.
 * @param detalle filas `alertas.detalle` de la dependencia (ventana de 7 días)
 * @param nacionalidadFiltro código de país del selector ('' = todas)
 * @param hoy fecha actual (la ventana termina ayer)
 */
export function calcularTablaSeries(
  detalle: DetalleAlerta[],
  nacionalidadFiltro: string,
  hoy: Date,
): ResultadoTabla {
  const dias = ultimosDias(hoy, 7).map(isoLocal);
  const datos = nacionalidadFiltro
    ? detalle.filter((a) => a.sIdPaisNacionalidad === nacionalidadFiltro)
    : detalle;

  // Agrupar por serie (mismo orden de inserción que la V1)
  const grupos = new Map<string, SerieAgrupada & { _fechas: Set<string> }>();
  for (const a of datos) {
    const clave = a.serie || `${a.sTipo}${a.sIdDependencia}${a.sIdPaisNacionalidad}${a.etareo}${a.sSexo}`;
    let g = grupos.get(clave);
    if (!g) {
      g = {
        clave,
        dep: a.sIdDependencia || 'N/A',
        tipoFlujo: a.sTipo === 'E' ? 'E' : 'S',
        nacionalidad: a.sIdPaisNacionalidad || 'N/A',
        nacionalidadNombre: nombrePais(a.sIdPaisNacionalidad) || 'N/A',
        etareo: a.etareo || 'N/A',
        sexo: a.sSexo || 'N/A',
        registrosAnomalos: 0,
        sumaOutliers: 0,
        fechas: [],
        _fechas: new Set<string>(),
      };
      grupos.set(clave, g);
    }
    g.registrosAnomalos += a.registros || 0;
    g.sumaOutliers += a.outliers_arima || 0;
    if (a.dFechaControl) g._fechas.add(a.dFechaControl);
  }

  // Orden por suma de outliers descendente (orden estable, como Array.sort de la V1)
  const seriesArray: SerieAgrupada[] = [...grupos.values()]
    .map(({ _fechas, ...s }) => ({ ...s, fechas: [..._fechas] }))
    .sort((a, b) => b.sumaOutliers - a.sumaOutliers);

  const seriesConRiesgo: SerieConRiesgo[] = seriesArray.map((serie, index) => {
    const datosSerie = datos.filter(
      (a) =>
        a.sIdDependencia === serie.dep &&
        a.sTipo === (serie.tipoFlujo === 'E' ? 'E' : 'S') &&
        a.sIdPaisNacionalidad === serie.nacionalidad &&
        a.etareo === serie.etareo &&
        a.sSexo === serie.sexo,
    );
    const porFecha = new Map<string, DetalleAlerta[]>();
    for (const d of datosSerie) {
      const f = d.dFechaControl?.slice(0, 10);
      if (!f) continue;
      const lista = porFecha.get(f) ?? [];
      lista.push(d);
      porFecha.set(f, lista);
    }
    const valoresDias = dias.map((f) => ((porFecha.get(f) ?? []).some(esDiaAnomalo) ? 1 : 0));
    const frecuencia = valoresDias.reduce<number>((s, v) => s + v, 0);
    const persistencia = calcularPersistencia(valoresDias);
    const pf = calcularPF(frecuencia);
    const pp = calcularPP(persistencia);
    const pr = pf * pp;
    return { serie, valoresDias, frecuencia, persistencia, pf, pp, pr, riesgo: riesgoDesdePR(pr), index };
  });

  seriesConRiesgo.sort((a, b) => {
    const diff = PESO_RIESGO[b.riesgo] - PESO_RIESGO[a.riesgo];
    return diff !== 0 ? diff : b.pr - a.pr;
  });

  const alto = seriesConRiesgo.filter((s) => s.riesgo === 'Alto');
  const medio = seriesConRiesgo.filter((s) => s.riesgo === 'Medio');
  const bajo = seriesConRiesgo.filter((s) => s.riesgo === 'Bajo');
  const bajoVisibles = bajo.slice(0, LIMITE_SERIES_BAJO);

  return {
    dias,
    seriesArray,
    seriesConRiesgo,
    seriesParaRenderizar: [...alto, ...medio, ...bajoVisibles],
    conteo: {
      alto: alto.length,
      medio: medio.length,
      bajo: bajo.length,
      bajoOcultas: bajo.length - bajoVisibles.length,
    },
    mostrarBotonCorreo: alto.length + medio.length > 0,
  };
}

export interface EstiloMarcador {
  color: [number, number, number];
  nivelMaximo: number;
  nivelRiesgo: NivelRiesgo;
  /** Tamaño en puntos tal como lo calcula la V1 (ArcGIS `size`). */
  size: number;
}

/** Color, nivel y tamaño del marcador: port de `createAlertLayer` (V1, líneas 581-628). */
export function estiloMarcador(dep: DependenciaMapa): EstiloMarcador | null {
  const alertas = dep.alertas;
  if (!alertas || !(alertas.total > 0)) return null; // la V1 solo dibuja puntos con alertas

  let nivelRiesgo: NivelRiesgo = alertas.nivel_riesgo || 'Bajo';
  const info = alertas.nivel_info;
  let color: [number, number, number];
  let nivelMaximo: number;

  if (info && info.color) {
    color = info.color;
    nivelMaximo = info.nivel || 1;
    nivelRiesgo = info.nivel_riesgo || nivelRiesgo;
  } else if (alertas.nivel_3 > 0 || alertas.nivel_4 > 0 || nivelRiesgo === 'Alto') {
    nivelRiesgo = 'Alto';
    color = [239, 68, 68];
    nivelMaximo = 3;
  } else if (alertas.nivel_2 > 0 || nivelRiesgo === 'Medio') {
    nivelRiesgo = 'Medio';
    color = [234, 179, 8];
    nivelMaximo = 2;
  } else {
    nivelRiesgo = 'Bajo';
    color = [34, 197, 94];
    nivelMaximo = 1;
  }

  const baseSize = nivelMaximo === 4 ? 30 : nivelMaximo === 3 ? 26 : nivelMaximo === 2 ? 22 : 18;
  const size = Math.min(baseSize + alertas.total * 0.5, 30);
  return { color, nivelMaximo, nivelRiesgo, size };
}

/** Radio en píxeles CSS equivalente al `size` (diámetro en puntos) de ArcGIS: 1 pt = 4/3 px. */
export function radioPixeles(size: number): number {
  return (size * 4) / 3 / 2;
}
