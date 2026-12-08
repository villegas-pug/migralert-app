import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import {
  FiltrosReporte,
  FiltrosSeguimiento,
  FormularioFase2,
  FormularioFase2Input,
  PuestoInfo,
  ReporteResponse,
  SeguimientoAnomalia,
  SeguimientoResponse,
} from '../models/proposed.models';
import { toParams } from './alertas-api.service';
import { API } from './endpoints';

/**
 * Endpoints PROPUESTOS (clase B). Las pantallas equivalentes de la V1 se renderizan en el servidor;
 * hasta que existan estos endpoints, solo los responde el interceptor de mocks.
 */
@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private readonly http = inject(HttpClient);

  seguimiento(filtros: FiltrosSeguimiento): Observable<SeguimientoResponse> {
    return this.http.get<SeguimientoResponse>(API.seguimiento, { params: toParams(filtros) });
  }

  seguimientoDetalle(id: number): Observable<SeguimientoAnomalia> {
    return this.http.get<SeguimientoAnomalia>(API.seguimientoDetalle(id));
  }

  reporte(filtros: FiltrosReporte): Observable<ReporteResponse> {
    return this.http.get<ReporteResponse>(API.reporte, { params: toParams(filtros) });
  }

  puesto(codigo: string): Observable<PuestoInfo> {
    return this.http.get<PuestoInfo>(API.puesto(codigo));
  }

  /** Historial: últimos 10 formularios del puesto (como la V1). */
  formulariosPuesto(codigo: string): Observable<FormularioFase2[]> {
    return this.http.get<FormularioFase2[]>(API.formularios, { params: toParams({ codigo_puesto: codigo }) });
  }

  formulario(id: number): Observable<FormularioFase2> {
    return this.http.get<FormularioFase2>(API.formulario(id));
  }

  crearFormulario(datos: FormularioFase2Input): Observable<FormularioFase2> {
    return this.http.post<FormularioFase2>(API.formularios, datos);
  }
}
