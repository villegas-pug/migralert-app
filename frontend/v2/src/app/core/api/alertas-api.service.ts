import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  CambiarPasswordPayload,
  CambiarPasswordResponse,
  DatosMapaParams,
  DatosMapaResponse,
  EnviarCorreoPayload,
  EnviarCorreoResponse,
  GeoJsonFeatureCollection,
  RegistrosSerieResponse,
} from '../models/api.models';
import { API } from './endpoints';

/** Endpoints EXISTENTES (clase A). Mismas URL, parámetros y cuerpos que la V1. */
@Injectable({ providedIn: 'root' })
export class AlertasApiService {
  private readonly http = inject(HttpClient);

  datosMapa(params: DatosMapaParams = {}): Observable<DatosMapaResponse> {
    return this.http.get<DatosMapaResponse>(API.datosMapa, { params: toParams(params) });
  }

  registrosSerie(params: { dependencia: string; serie: string; fecha_desde?: string; fecha_hasta?: string }): Observable<RegistrosSerieResponse> {
    return this.http.get<RegistrosSerieResponse>(API.registrosSerie, { params: toParams(params) });
  }

  /** POST con cabecera X-CSRFToken (cookie csrftoken), igual que la V1. */
  enviarCorreo(payload: EnviarCorreoPayload): Observable<EnviarCorreoResponse> {
    return this.http.post<EnviarCorreoResponse>(API.enviarCorreo, payload, {
      headers: { 'X-CSRFToken': leerCookie('csrftoken') ?? '' },
    });
  }

  cambiarPassword(payload: CambiarPasswordPayload): Observable<CambiarPasswordResponse> {
    return this.http.post<CambiarPasswordResponse>(API.cambiarPassword, payload, {
      headers: { 'X-CSRFToken': leerCookie('csrftoken') ?? '' },
    });
  }

  geojsonDepartamentos(): Observable<GeoJsonFeatureCollection> {
    return this.http.get<GeoJsonFeatureCollection>(API.geojsonDepartamentos);
  }
}

export function toParams(obj: object): HttpParams {
  let params = new HttpParams();
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined && v !== null && v !== '') params = params.set(k, String(v));
  }
  return params;
}

export function leerCookie(nombre: string): string | null {
  const par = document.cookie.split(';').map((c) => c.trim()).find((c) => c.startsWith(`${nombre}=`));
  return par ? decodeURIComponent(par.slice(nombre.length + 1)) : null;
}
