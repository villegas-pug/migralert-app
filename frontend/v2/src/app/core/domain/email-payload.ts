/**
 * Construcción del payload de POST /api/enviar-correo/.
 * Reproduce `enviarCorreoDesdePanel` + `obtenerSeriesDesdeTabla` de la V1
 * (frontend/v1/static/js/dashboard_webalertas.js:3754-3929) pero a partir de los datos en memoria,
 * no del DOM. Emite EXACTAMENTE el mismo conjunto de campos:
 *   - sin frecuencia/pf/pp/pr: el backend guarda sus valores por defecto en SeguimientoAnomalia;
 *     enviarlos cambiaría registros de negocio.
 * Única diferencia documentada: `coordenadas` se envía con [lon, lat] en lugar de null
 * (defecto de la V1: leía `window.dependenciasData`, que no existe).
 */
import { EnviarCorreoPayload, SerieRiesgoCorreo } from '../models/api.models';
import { ayer, isoLocal } from './fechas';
import { SerieConRiesgo } from './risk';

export function construirSeriesCorreo(filasVisibles: SerieConRiesgo[], hoy: Date): SerieRiesgoCorreo[] {
  const fechaControl = isoLocal(ayer(hoy));
  return filasVisibles
    .filter((f) => f.riesgo === 'Medio' || f.riesgo === 'Alto')
    .map((f) => ({
      tipoFlujo: f.serie.tipoFlujo,
      nacionalidad: f.serie.nacionalidad,
      etareo: f.serie.etareo,
      sexo: f.serie.sexo,
      dep: f.serie.dep,
      valoresDias: [...f.valoresDias],
      riesgo: f.riesgo as 'Medio' | 'Alto',
      fechaControl,
    }));
}

/**
 * @param filasVisibles filas que se muestran en la tabla (respetan el filtro de nacionalidad)
 * @returns null cuando no hay series Medio/Alto (la V1 muestra "No hay series para enviar")
 */
export function construirPayloadCorreo(
  puestoNombre: string,
  sIdDependencia: string,
  coordenadas: [number, number] | null,
  filasVisibles: SerieConRiesgo[],
  hoy: Date,
): EnviarCorreoPayload | null {
  const series = construirSeriesCorreo(filasVisibles, hoy);
  if (series.length === 0) return null;
  const anomalias = series.reduce((s, x) => s + x.valoresDias.reduce((a, v) => a + v, 0), 0);
  return {
    puesto_nombre: puestoNombre,
    puesto_codigo: sIdDependencia,
    anomalias,
    coordenadas,
    series_riesgo: series,
  };
}
