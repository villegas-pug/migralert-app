import { HttpErrorResponse, HttpInterceptorFn, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, delay, of, throwError } from 'rxjs';
import { API } from '../api/endpoints';
import { RELOJ } from '../domain/fechas';
import {
  CambiarPasswordPayload,
  EnviarCorreoPayload,
} from '../models/api.models';
import {
  FiltrosReporte,
  FiltrosSeguimiento,
  FormularioFase2Input,
  LoginPayload,
} from '../models/proposed.models';
import { consultarReporte, consultarSeguimiento } from './mock-admin';
import { MockDatabase } from './mock-data';

/** Base de datos ficticia en memoria (una por sesión de navegador). */
@Injectable({ providedIn: 'root' })
export class MockBackend {
  readonly db = new MockDatabase(inject(RELOJ)());
  usuarioActual: string | null = sessionStorage.getItem('ma.mock.usuario');
}

const LATENCIA_MS = 250;

/**
 * Escenarios para probar estados de error sin backend. Se eligen en la consola del navegador:
 *   localStorage.setItem('ma.mock.escenario', 'sin-alertas' | 'error-500' | 'rate-limit'); location.reload();
 * Por defecto: 'normal'.
 */
export type EscenarioMock = 'normal' | 'sin-alertas' | 'error-500' | 'rate-limit';
export function escenarioMock(): EscenarioMock {
  try {
    const v = localStorage.getItem('ma.mock.escenario');
    return v === 'sin-alertas' || v === 'error-500' || v === 'rate-limit' ? v : 'normal';
  } catch {
    return 'normal';
  }
}

/**
 * Atiende las URL reales con datos ficticios. Para integrar el backend basta con quitar este
 * interceptor (environment.useMocks = false) y configurar el proxy hacia Django.
 * NUNCA envía correos ni escribe en ninguna base de datos.
 */
export const mockApiInterceptor: HttpInterceptorFn = (req, next) => {
  const backend = inject(MockBackend);
  const url = new URL(req.urlWithParams, 'http://mock.local');
  const path = decodeURIComponent(url.pathname);
  const q = url.searchParams;
  const db = backend.db;

  if (path === API.geojsonDepartamentos) {
    // Silueta simplificada con la misma forma que la respuesta real (14 MB) del backend
    return next(req.clone({ url: 'mock/departamentos.geojson' }));
  }
  if (!path.startsWith('/api/')) return next(req);

  const ok = <T>(body: T, status = 200) => of(new HttpResponse<T>({ status, body, url: req.url })).pipe(delay(LATENCIA_MS));
  const error = (status: number, body: unknown) =>
    throwError(() => new HttpErrorResponse({ status, error: body, url: req.url })).pipe(delay(LATENCIA_MS)) as Observable<never>;

  const escenario = escenarioMock();

  // ---------------- Clase A (existentes)
  if (path === API.datosMapa && req.method === 'GET') {
    const r = db.datosMapa(q);
    if (escenario === 'sin-alertas') return ok({ ...r, dependencias: [], total: 0 });
    // Forma de la respuesta de error real de obtener_datos_mapa (500 con dependencias vacías)
    if (escenario === 'error-500') {
      return error(500, { error: 'Error simulado de conexión con alertas_db', dependencias: [], total: 0, debug: { tipo_error: 'OperationalError' } });
    }
    return ok(r);
  }

  if (path === API.registrosSerie && req.method === 'GET') {
    const r = db.registrosSerie(q);
    return r ? ok(r) : error(400, { error: 'Se requieren los parámetros dependencia y serie' });
  }

  if (path === API.enviarCorreo && req.method === 'POST') {
    const body = req.body as EnviarCorreoPayload;
    if (!Array.isArray(body?.series_riesgo)) return error(400, { success: false, error: 'series_riesgo debe ser una lista' });
    if (escenario === 'rate-limit') {
      // Mismo cuerpo y estado que views.py (429)
      return error(429, {
        success: false,
        error: 'Se ha excedido el límite de velocidad de envío del servidor de correo. Por favor, espere unos minutos antes de intentar enviar otro correo.',
        error_code: 'RATE_LIMIT_EXCEEDED',
        retry_after: 300,
      });
    }
    db.registrarEnvio(body.puesto_nombre, body.puesto_codigo, body.series_riesgo);
    console.info('[mock] /api/enviar-correo/ — payload recibido (no se envía ningún correo):', body);
    return ok({ success: true, message: 'Correo simulado (modo mock): no se envió ningún mensaje.', destinatarios: ['destinatario@ejemplo.invalid'] });
  }

  if (path === API.cambiarPassword && req.method === 'POST') {
    const body = req.body as CambiarPasswordPayload;
    const user = db.usuarios.find((u) => u.username === backend.usuarioActual);
    if (!user) return error(401, { success: false, error: 'No autenticado' });
    if (body.current_password !== user.password) return ok({ success: false, error: 'La contraseña actual es incorrecta' });
    if (body.new_password !== body.confirm_password) return ok({ success: false, error: 'Las contraseñas no coinciden' });
    user.password = body.new_password;
    return ok({ success: true, message: 'Contraseña actualizada (modo mock)' });
  }

  // ---------------- Clase B (propuestos)
  if (path === API.login && req.method === 'POST') {
    const { username, password } = req.body as LoginPayload;
    const user = db.usuarios.find((u) => u.username === username && u.password === password);
    if (!user) return ok({ success: false, error: 'Usuario o contraseña incorrectos' });
    backend.usuarioActual = user.username;
    sessionStorage.setItem('ma.mock.usuario', user.username);
    const { password: _p, ...usuario } = user;
    return ok({ success: true, usuario });
  }
  if (path === API.logout && req.method === 'POST') {
    backend.usuarioActual = null;
    sessionStorage.removeItem('ma.mock.usuario');
    return ok({ success: true });
  }
  if (path === API.sesion && req.method === 'GET') {
    const user = db.usuarios.find((u) => u.username === backend.usuarioActual);
    if (!user) return error(401, { error: 'No autenticado' });
    const { password: _p, ...usuario } = user;
    return ok(usuario);
  }

  if (path === API.seguimiento && req.method === 'GET') {
    return ok(consultarSeguimiento(db, leerFiltros<FiltrosSeguimiento>(q)));
  }
  const segMatch = path.match(/^\/api\/v2\/seguimiento-anomalias\/(\d+)\/$/);
  if (segMatch && req.method === 'GET') {
    const seg = db.seguimientos.find((s) => s.id === Number(segMatch[1]));
    return seg ? ok(seg) : error(404, { error: 'Seguimiento no encontrado' });
  }
  if (path === API.reporte && req.method === 'GET') {
    return ok(consultarReporte(db, leerFiltros<FiltrosReporte>(q)));
  }
  const puestoMatch = path.match(/^\/api\/v2\/puestos\/([^/]+)\/$/);
  if (puestoMatch && req.method === 'GET') {
    const p = db.puesto(puestoMatch[1]);
    return p
      ? ok({ codigo: p.sIdDependencia, nombre: p.nombre, tipo_establecimiento: db.tipoEstablecimiento(p.sIdDependencia) })
      : error(404, { error: 'Puesto no encontrado' });
  }
  if (path === API.formularios && req.method === 'GET') {
    const codigo = q.get('codigo_puesto') ?? '';
    return ok(db.formularios.filter((f) => f.codigo_puesto === codigo).slice(0, 10));
  }
  if (path === API.formularios && req.method === 'POST') {
    const datos = req.body as FormularioFase2Input;
    if (!datos.acciones_operativas?.trim()) return error(400, { errores: { acciones_operativas: ['Este campo es obligatorio.'] } });
    if (!datos.codigo_puesto || !datos.tipo_establecimiento) {
      return error(400, { errores: { codigo_puesto: ['No se pudo identificar el puesto de control.'] } });
    }
    return ok(db.crearFormulario(datos, backend.usuarioActual), 201);
  }
  const formMatch = path.match(/^\/api\/v2\/formularios-fase2\/(\d+)\/$/);
  if (formMatch && req.method === 'GET') {
    const f = db.formularios.find((x) => x.id === Number(formMatch[1]));
    return f ? ok(f) : error(404, { error: 'Formulario no encontrado' });
  }

  return error(404, { error: `Ruta mock no definida: ${req.method} ${path}` });
};

function leerFiltros<T>(q: URLSearchParams): T {
  const obj: Record<string, string | number> = {};
  q.forEach((v, k) => (obj[k] = k === 'page' ? Number(v) : v));
  return obj as T;
}
