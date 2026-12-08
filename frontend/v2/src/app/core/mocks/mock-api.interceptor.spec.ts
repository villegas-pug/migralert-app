import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { API } from '../api/endpoints';
import { RELOJ } from '../domain/fechas';
import { DatosMapaResponse, EnviarCorreoPayload, EnviarCorreoResponse } from '../models/api.models';
import { mockApiInterceptor } from './mock-api.interceptor';

describe('mockApiInterceptor', () => {
  let http: HttpClient;
  let backendReal: HttpTestingController;

  beforeEach(() => {
    localStorage.removeItem('ma.mock.escenario');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([mockApiInterceptor])),
        provideHttpClientTesting(),
        { provide: RELOJ, useValue: () => new Date(2026, 11, 7, 10, 0) },
      ],
    });
    http = TestBed.inject(HttpClient);
    backendReal = TestBed.inject(HttpTestingController);
  });

  // Toda petición que llegue aquí habría salido hacia el servidor real
  afterEach(() => backendReal.verify());

  it('POST /api/enviar-correo/ nunca llega al backend real', async () => {
    const payload: EnviarCorreoPayload = {
      puesto_nombre: 'Puesto ficticio',
      puesto_codigo: '27',
      anomalias: 3,
      coordenadas: [-77.1, -12.0],
      series_riesgo: [
        { tipoFlujo: 'E', nacionalidad: 'VEN', etareo: 'AD', sexo: 'F', dep: '27', valoresDias: [0, 0, 0, 0, 1, 1, 1], riesgo: 'Medio', fechaControl: '2026-12-06' },
      ],
    };
    const r = await firstValueFrom(http.post<EnviarCorreoResponse>(API.enviarCorreo, payload));
    expect(r.success).toBe(true);
    backendReal.expectNone(() => true);
  });

  it('simula el límite de envíos (429 RATE_LIMIT_EXCEEDED, retry_after 300)', async () => {
    localStorage.setItem('ma.mock.escenario', 'rate-limit');
    const payload = { puesto_nombre: 'X', puesto_codigo: '27', anomalias: 1, coordenadas: null, series_riesgo: [] };
    const err = await firstValueFrom(http.post(API.enviarCorreo, payload)).catch((e) => e);
    expect(err.status).toBe(429);
    expect(err.error).toMatchObject({ error_code: 'RATE_LIMIT_EXCEEDED', retry_after: 300 });
  });

  it('GET /api/datos-mapa/ responde con el contrato real (clase A)', async () => {
    const r = await firstValueFrom(http.get<DatosMapaResponse>(API.datosMapa));
    expect(r.dependencias.length).toBeGreaterThan(0);
    const d = r.dependencias[0];
    expect(d.id).toBe(`ALERTA_${d.codigo}`);
    expect(d.estado).toBe(d.ciudad);
    expect(d.coordenadas).toEqual([d.lng, d.lat]);
    expect(d.alertas.pf).toBeNull();
    expect(d.alertas.pp).toBeNull();
    expect(d.alertas.modelo_usado).toBe('01');
    expect(r.debug?.fecha_desde).toBe('2026-11-30');
    expect(r.debug?.fecha_hasta).toBe('2026-12-06');
  });

  it('el escenario sin alertas devuelve dependencias vacías', async () => {
    localStorage.setItem('ma.mock.escenario', 'sin-alertas');
    const r = await firstValueFrom(http.get<DatosMapaResponse>(API.datosMapa));
    expect(r.dependencias).toEqual([]);
  });

  it('GET /api/registros-serie/ sin parámetros responde 400 como Django', async () => {
    const err = await firstValueFrom(http.get(API.registrosSerie)).catch((e) => e);
    expect(err.status).toBe(400);
  });

  it('los datos ficticios son deterministas', async () => {
    const a = await firstValueFrom(http.get<DatosMapaResponse>(API.datosMapa));
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([mockApiInterceptor])),
        provideHttpClientTesting(),
        { provide: RELOJ, useValue: () => new Date(2026, 11, 7, 10, 0) },
      ],
    });
    const b = await firstValueFrom(TestBed.inject(HttpClient).get<DatosMapaResponse>(API.datosMapa));
    expect(b.dependencias.map((d) => d.codigo)).toEqual(a.dependencias.map((d) => d.codigo));
    backendReal = TestBed.inject(HttpTestingController);
  });
});
