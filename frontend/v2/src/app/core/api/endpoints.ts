/**
 * Rutas de API.
 * - Clase A: endpoints EXISTENTES del backend Django (mismas URL que la V1).
 * - Clase B: endpoints PROPUESTOS (no existen en Django). Hoy solo los atiende el interceptor de mocks;
 *   crearlos en el backend requiere aprobación aparte.
 */
export const API = {
  // Clase A (existentes)
  datosMapa: '/api/datos-mapa/',
  registrosSerie: '/api/registros-serie/',
  enviarCorreo: '/api/enviar-correo/',
  cambiarPassword: '/api/cambiar-contraseña/',
  geojsonDepartamentos: '/api/geojson/departamentos/',

  // Clase B (propuestos)
  sesion: '/api/v2/sesion/',
  login: '/api/v2/sesion/login/',
  logout: '/api/v2/sesion/logout/',
  seguimiento: '/api/v2/seguimiento-anomalias/',
  seguimientoDetalle: (id: number) => `/api/v2/seguimiento-anomalias/${id}/`,
  reporte: '/api/v2/reporte-anomalias/',
  puesto: (codigo: string) => `/api/v2/puestos/${encodeURIComponent(codigo)}/`,
  formularios: '/api/v2/formularios-fase2/',
  formulario: (id: number) => `/api/v2/formularios-fase2/${id}/`,
} as const;
