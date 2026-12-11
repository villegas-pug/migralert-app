import { ventana } from '../../../core/domain/fechas';
import { calcularTablaSeries } from '../../../core/domain/risk';
import { DetalleAlerta } from '../../../core/models/api.models';

export function resumirNacionalidad(detalle: DetalleAlerta[], hoy: Date) {
  const { desde, hasta } = ventana(hoy, 7);
  const filas = detalle.filter((fila) => {
    const fecha = fila.dFechaControl?.slice(0, 10);
    return fecha && fecha >= desde && fecha <= hasta && (fila.sTipo === 'E' || fila.sTipo === 'S');
  });
  const { seriesConRiesgo } = calcularTablaSeries(filas, '', hoy);
  const porNacionalidad = new Map<
    string,
    { codigo: string; pr: number; entradas: number; salidas: number }
  >();

  for (const { serie, pr } of seriesConRiesgo) {
    const codigo = serie.nacionalidad.trim().toUpperCase();
    if (!/^[A-Z]{3}$/.test(codigo)) continue;

    const resumen = porNacionalidad.get(codigo) ?? { codigo, pr: 0, entradas: 0, salidas: 0 };
    resumen.pr = Math.max(resumen.pr, pr);
    if (serie.tipoFlujo === 'E') resumen.entradas += serie.registrosAnomalos;
    else resumen.salidas += serie.registrosAnomalos;
    porNacionalidad.set(codigo, resumen);
  }

  return [...porNacionalidad.values()].sort(
    (a, b) =>
      b.pr - a.pr ||
      b.entradas + b.salidas - (a.entradas + a.salidas) ||
      a.codigo.localeCompare(b.codigo),
  )[0];
}
