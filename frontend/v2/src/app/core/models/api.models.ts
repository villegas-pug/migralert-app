/**
 * Contratos de clase A: reflejan EXACTAMENTE las respuestas actuales del backend Django
 * (verificadas contra core/views.py y una respuesta real de /api/datos-mapa/).
 * Las rarezas se conservan a propósito para que la sustitución de mocks por servicios reales
 * no requiera cambios en los componentes.
 */

export type NivelRiesgo = 'Bajo' | 'Medio' | 'Alto';
export type TipoFlujo = 'E' | 'S';

/** Fila de `alertas.detalle[]` (solo filas anómalas de saftm_series_full_n4). */
export interface DetalleAlerta {
  Id?: string | number;
  serie: string;
  dFechaControl: string; // YYYY-MM-DD
  sTipo: TipoFlujo | string;
  sIdDependencia: string;
  sIdPaisNacionalidad: string;
  etareo: string; // AD | ME | AM
  sSexo: string; // F | M | N
  registros: number;
  outliers_arima?: number;
  outlier?: number;
  desviaciones?: number;
  /** Rareza del backend: llega como repr de un dict de Python (string), no como objeto. */
  nivel_info?: string;
  /** Ausentes en las filas marcadas solo por `desviaciones >= 3`. */
  nivel?: number;
  riesgo?: string;
}

export interface NivelInfo {
  nivel: number;
  nivel_riesgo: NivelRiesgo;
  color: [number, number, number];
  modelo: string; // hoy siempre '01'
  tabla?: string;
}

export interface AlertasDependencia {
  total: number;
  total_n3: number;
  total_n4: number;
  nivel_1: number;
  nivel_2: number;
  nivel_3: number;
  nivel_4: number;
  alto: number;
  medio: number;
  bajo: number;
  nivel_riesgo: NivelRiesgo;
  max_outlier: number;
  nivel_info: NivelInfo;
  modelo_usado: string;
  /** Hoy siempre null por un defecto de la vista (reportado, no se corrige desde el front). */
  indicador_sintetico: number | null;
  pf: number | null;
  pp: number | null;
  accion: string;
  detalle: DetalleAlerta[];
}

export interface DependenciaMapa {
  id: string; // "ALERTA_<cod>"
  nombre: string;
  codigo: string;
  sIdDependencia: string;
  ciudad: string;
  estado: string; // mismo valor que ciudad
  direccion: string;
  telefono: string;
  email: string;
  coordenadas: [number, number]; // [lon, lat]
  lat: number;
  lng: number;
  areas_count: number;
  puestos_count: number;
  alertas: AlertasDependencia;
}

export interface DatosMapaResponse {
  dependencias: DependenciaMapa[];
  total: number;
  debug?: {
    alertas_encontradas?: number;
    codigos_alertas?: string[];
    dependencias_coincidentes?: number;
    puntos_creados_desde_alertas?: number;
    tabla_usada?: string;
    fecha_desde?: string;
    fecha_hasta?: string;
    mensaje?: string;
    tipo_error?: string;
  };
  filtros_aplicados?: {
    dependencia: string | null;
    estado: string | null;
    tipo_puesto: string | null;
    fecha_desde: string;
    fecha_hasta: string;
  };
  error?: string;
}

export interface DatosMapaParams {
  nivel_min?: number;
  nivel_max?: number;
  dependencia?: string;
  fecha_desde?: string;
  fecha_hasta?: string;
}

export interface RegistroSerie {
  dFechaControl: string;
  registros: number;
  serie: string;
  sTipo: string;
  sIdDependencia: string;
  sIdPaisNacionalidad: string;
  etareo: string;
  sSexo: string;
}

export interface RegistrosSerieResponse {
  registros: RegistroSerie[];
  total: number;
  fecha_desde?: string;
  fecha_hasta?: string;
  serie: string;
  dependencia: string;
  error?: string;
  error_detail?: string;
}

/** Serie enviada en el correo: conjunto de campos IDÉNTICO al de la V1 (sin pf/pp/pr). */
export interface SerieRiesgoCorreo {
  tipoFlujo: TipoFlujo;
  nacionalidad: string;
  etareo: string;
  sexo: string;
  dep: string;
  valoresDias: number[];
  riesgo: 'Medio' | 'Alto';
  fechaControl: string;
}

export interface EnviarCorreoPayload {
  puesto_nombre: string;
  puesto_codigo: string;
  anomalias: number;
  coordenadas: [number, number] | null;
  series_riesgo: SerieRiesgoCorreo[];
}

export interface EnviarCorreoResponse {
  success: boolean;
  message?: string;
  destinatarios?: string[];
  error?: string;
  error_code?: 'RATE_LIMIT_EXCEEDED' | string;
  retry_after?: number;
}

export interface CambiarPasswordPayload {
  current_password: string;
  new_password: string;
  confirm_password: string;
}

export interface CambiarPasswordResponse {
  success: boolean;
  message?: string;
  error?: string;
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: Array<{
    type: 'Feature';
    properties: Record<string, unknown>;
    geometry: { type: string; coordinates: unknown };
  }>;
}
