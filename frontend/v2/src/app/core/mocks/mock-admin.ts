/**
 * Consultas ficticias de las pantallas administrativas (contratos de clase B, PROPUESTOS).
 * Replican los filtros, la paginación (25 por página) y las estadísticas de
 * `vista_administrador` y `seguimiento_anomalias` (core/views.py).
 */
import { NivelRiesgo } from '../models/api.models';
import {
  EstadisticaGrupo,
  FilaReporte,
  FiltrosReporte,
  FiltrosSeguimiento,
  Pagina,
  ReporteResponse,
  SeguimientoAnomalia,
  SeguimientoResponse,
} from '../models/proposed.models';
import { nombreFlujo, nombrePais, nombreSexo } from '../domain/catalogos';
import { isoLocal, parseIsoLocal } from '../domain/fechas';
import { MockDatabase } from './mock-data';

const POR_PAGINA = 25;

function paginar<T>(items: T[], page: number): Pagina<T> {
  const num_pages = Math.max(1, Math.ceil(items.length / POR_PAGINA));
  const p = Math.min(Math.max(1, page || 1), num_pages);
  return { items: items.slice((p - 1) * POR_PAGINA, p * POR_PAGINA), page: p, num_pages, total: items.length };
}

const contiene = (texto: string, buscado: string) => texto.toLowerCase().includes(buscado.toLowerCase());

export function consultarSeguimiento(db: MockDatabase, f: FiltrosSeguimiento): SeguimientoResponse {
  let lista = [...db.seguimientos];
  if (f.dependencia) lista = lista.filter((s) => contiene(s.s_id_dependencia, f.dependencia) || contiene(s.nombre_dependencia, f.dependencia));
  if (f.tipo_flujo) lista = lista.filter((s) => s.tipo_flujo === f.tipo_flujo);
  if (f.riesgo) lista = lista.filter((s) => s.riesgo === f.riesgo);
  if (f.puesto) lista = lista.filter((s) => contiene(s.nombre_dependencia, f.puesto) || contiene(s.s_id_dependencia, f.puesto));
  if (f.fecha_desde) lista = lista.filter((s) => s.fecha_envio_dia >= f.fecha_desde);
  if (f.fecha_hasta) lista = lista.filter((s) => s.fecha_envio_dia <= f.fecha_hasta);
  if (f.con_comentarios === 'si') lista = lista.filter((s) => s.formulario_fase2 !== null);
  if (f.con_comentarios === 'no') lista = lista.filter((s) => s.formulario_fase2 === null);

  const deps = new Map<string, string>();
  lista.forEach((s) => deps.set(s.s_id_dependencia, s.nombre_dependencia));
  const todos = db.seguimientos;
  return {
    pagina: paginar(lista, f.page),
    dependencias: [...deps].map(([codigo, nombre]) => ({ codigo, nombre })).sort((a, b) => a.nombre.localeCompare(b.nombre)),
    total_seguimientos: todos.length,
    total_medio: todos.filter((s) => s.riesgo === 'Medio').length,
    total_alto: todos.filter((s) => s.riesgo === 'Alto').length,
    total_con_comentarios: todos.filter((s) => s.formulario_fase2 !== null).length,
    total_filtrados: lista.length,
  };
}

function agrupar(lista: SeguimientoAnomalia[], clave: (s: SeguimientoAnomalia) => string): EstadisticaGrupo[] {
  const m = new Map<string, EstadisticaGrupo>();
  for (const s of lista) {
    const k = clave(s);
    const g = m.get(k) ?? { clave: k, total: 0, con_formulario: 0, sin_formulario: 0 };
    g.total++;
    if (s.formulario_fase2) g.con_formulario++;
    else g.sin_formulario++;
    m.set(k, g);
  }
  return [...m.values()];
}

export function consultarReporte(db: MockDatabase, f: FiltrosReporte): ReporteResponse {
  // Fechas por defecto: últimos 30 días (como la vista)
  const hoy = db.hoy;
  const hace30 = new Date(hoy);
  hace30.setDate(hace30.getDate() - 30);
  const desde = f.fecha_desde || isoLocal(hace30);
  const hasta = f.fecha_hasta || isoLocal(hoy);

  let lista = db.seguimientos.filter((s) => s.fecha_envio_dia >= desde && s.fecha_envio_dia <= hasta);
  if (f.dependencia) {
    // La vista filtra por departamento (TABLA_DEPENDENCIAS[*].dpto) o por código
    lista = lista.filter((s) => db.puesto(s.s_id_dependencia)?.descJZ === f.dependencia || s.s_id_dependencia === f.dependencia);
  }
  if (f.puesto) lista = lista.filter((s) => contiene(s.nombre_dependencia, f.puesto) || contiene(s.s_id_dependencia, f.puesto));
  if (f.riesgo) lista = lista.filter((s) => s.riesgo === f.riesgo);
  if (f.estado === 'con_formulario') lista = lista.filter((s) => s.formulario_fase2 !== null);
  if (f.estado === 'sin_formulario') lista = lista.filter((s) => s.formulario_fase2 === null);
  // Nota: la V1 lee `tipo_establecimiento` pero no lo aplica (defecto de backend reportado); se replica.
  lista.sort((a, b) => b.fecha_envio_correo.localeCompare(a.fecha_envio_correo));

  const filas: FilaReporte[] = lista.map((s) => {
    const tiempo = s.formulario_fase2
      ? Math.round((parseIsoLocal(s.formulario_fase2.fecha_creacion).getTime() - parseIsoLocal(s.fecha_envio_dia).getTime()) / 86400000)
      : null;
    return {
      id: s.id,
      codigo_puesto: s.s_id_dependencia,
      nombre_puesto: s.nombre_dependencia,
      tipo_flujo: nombreFlujo(s.tipo_flujo),
      nacionalidad: nombrePais(s.nacionalidad),
      nacionalidad_codigo: s.nacionalidad,
      etareo: s.etareo,
      sexo: nombreSexo(s.sexo),
      fecha_envio: s.fecha_envio_correo,
      riesgo: s.riesgo as NivelRiesgo,
      tiene_formulario: s.formulario_fase2 !== null,
      formulario_id: s.formulario_fase2?.id ?? null,
      usuario_completo: s.formulario_fase2?.usuario ?? null,
      tiempo_respuesta: tiempo,
    };
  });

  const total = lista.length;
  const con = lista.filter((s) => s.formulario_fase2 !== null).length;
  const tiempos = filas.map((x) => x.tiempo_respuesta).filter((t): t is number => t !== null && t >= 0);
  const usuarios = new Map<string, number>();
  lista.forEach((s) => {
    const u = s.formulario_fase2?.usuario;
    if (u) usuarios.set(u, (usuarios.get(u) ?? 0) + 1);
  });

  return {
    pagina: paginar(filas, f.page),
    dependencias: db.jefaturas().map((j) => ({ codigo: j, nombre: j })),
    filtros_aplicados: { fecha_desde: desde, fecha_hasta: hasta },
    total_seguimientos: total,
    total_con_formulario: con,
    total_sin_formulario: total - con,
    porcentaje_completado: total ? Math.round((con / total) * 1000) / 10 : 0,
    tiempo_promedio_respuesta: tiempos.length ? Math.round((tiempos.reduce((a, b) => a + b, 0) / tiempos.length) * 10) / 10 : 0,
    estadisticas_riesgo: agrupar(lista, (s) => s.riesgo).sort((a, b) => a.clave.localeCompare(b.clave)),
    estadisticas_flujo: agrupar(lista, (s) => nombreFlujo(s.tipo_flujo)),
    estadisticas_puestos: agrupar(lista, (s) => s.nombre_dependencia).sort((a, b) => b.total - a.total).slice(0, 10),
    usuarios_completadores: [...usuarios]
      .map(([usuario, total_completados]) => ({ usuario, total_completados }))
      .sort((a, b) => b.total_completados - a.total_completados)
      .slice(0, 10),
  };
}
