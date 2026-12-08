/**
 * Contratos de clase B (PROPUESTOS).
 * Estas pantallas hoy se renderizan en el servidor (plantillas Django) y NO tienen API JSON.
 * Las interfaces derivan de los modelos y vistas actuales (core/models.py, core/views.py) para que
 * la V2 funcione con datos ficticios. Integrarlas exige endpoints nuevos en el backend: fuera de
 * alcance y sujeto a aprobación aparte.
 */
import { NivelRiesgo, TipoFlujo } from './api.models';

export type TipoEstablecimiento = 'PCM' | 'JZ';

/** Equivale al JSON embebido `#userData` y al contexto `user` de las plantillas. */
export interface UsuarioSesion {
  username: string;
  nombre_completo: string;
  email: string;
  numero_empleado: string;
  /** null = administrador (regla `superuser_required` de la V1: solo exige puesto_control nulo). */
  puesto_control: { codigo: string; nombre: string } | null;
  ultimo_acceso: string;
}

export interface LoginPayload {
  username: string;
  password: string;
}

export interface LoginResponse {
  success: boolean;
  usuario?: UsuarioSesion;
  error?: string;
}

/** Campos de FormularioFase2 (core/models.py) que recoge el formulario. */
export interface FormularioFase2 {
  id: number;
  codigo_puesto: string;
  nombre_puesto: string;
  tipo_establecimiento: TipoEstablecimiento;
  fecha_anomalia: string;
  acciones_operativas: string;
  eventos_justificacion: string | null;
  cantidad_derivados_secundarios: number | null;
  cantidad_inadmitidos: number | null;
  cantidad_alertas_migratorias: number | null;
  eventos_pais_limitrofe: string | null;
  notas_adicionales: string | null;
  usuario: string | null;
  fecha_creacion: string;
  /** Solo cuando se crea desde un seguimiento. */
  seguimiento_id?: number;
}

/** En la V1 `tipo_establecimiento` llega vacío ('') cuando no se conoce el tipo del puesto. */
export type FormularioFase2Input = Omit<FormularioFase2, 'id' | 'usuario' | 'fecha_creacion' | 'tipo_establecimiento'> & {
  tipo_establecimiento: TipoEstablecimiento | '';
};

export interface PuestoInfo {
  codigo: string;
  nombre: string;
  tipo_establecimiento: TipoEstablecimiento | null;
}

/** SeguimientoAnomalia (core/models.py). */
export interface SeguimientoAnomalia {
  id: number;
  s_id_dependencia: string;
  nombre_dependencia: string;
  tipo_flujo: TipoFlujo;
  nacionalidad: string;
  etareo: string;
  sexo: string;
  fecha_envio_correo: string;
  fecha_envio_dia: string;
  valores_dias: number[];
  frecuencia: number;
  persistencia: number;
  pf: number;
  pp: number;
  pr: number;
  riesgo: NivelRiesgo;
  formulario_fase2: { id: number; usuario: string | null; fecha_creacion: string } | null;
}

export interface Pagina<T> {
  items: T[];
  page: number;
  num_pages: number;
  total: number;
}

/** Filtros de /seguimiento-anomalias/ (vista_administrador). */
export interface FiltrosSeguimiento {
  dependencia: string;
  tipo_flujo: '' | TipoFlujo;
  riesgo: '' | NivelRiesgo;
  con_comentarios: '' | 'si' | 'no';
  puesto: string;
  fecha_desde: string;
  fecha_hasta: string;
  page: number;
}

export interface SeguimientoResponse {
  pagina: Pagina<SeguimientoAnomalia>;
  dependencias: Array<{ codigo: string; nombre: string }>;
  total_seguimientos: number;
  total_medio: number;
  total_alto: number;
  total_con_comentarios: number;
  total_filtrados: number;
}

/** Filtros de /reporte-anomalias/ (vista seguimiento_anomalias). */
export interface FiltrosReporte {
  dependencia: string;
  tipo_establecimiento: '' | TipoEstablecimiento;
  estado: 'todos' | 'con_formulario' | 'sin_formulario';
  riesgo: '' | NivelRiesgo;
  puesto: string;
  fecha_desde: string;
  fecha_hasta: string;
  page: number;
}

export interface FilaReporte {
  id: number;
  codigo_puesto: string;
  nombre_puesto: string;
  tipo_flujo: string; // display: Entradas/Salidas
  nacionalidad: string; // nombre del país
  nacionalidad_codigo: string;
  etareo: string;
  sexo: string; // display
  fecha_envio: string;
  riesgo: NivelRiesgo;
  tiene_formulario: boolean;
  formulario_id: number | null;
  usuario_completo: string | null;
  tiempo_respuesta: number | null;
}

export interface EstadisticaGrupo {
  clave: string;
  total: number;
  con_formulario: number;
  sin_formulario: number;
}

export interface ReporteResponse {
  pagina: Pagina<FilaReporte>;
  dependencias: Array<{ codigo: string; nombre: string }>;
  filtros_aplicados: { fecha_desde: string; fecha_hasta: string };
  total_seguimientos: number;
  total_con_formulario: number;
  total_sin_formulario: number;
  porcentaje_completado: number;
  tiempo_promedio_respuesta: number;
  estadisticas_riesgo: EstadisticaGrupo[];
  estadisticas_flujo: EstadisticaGrupo[];
  estadisticas_puestos: EstadisticaGrupo[];
  usuarios_completadores: Array<{ usuario: string; total_completados: number }>;
}
