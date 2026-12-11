/**
 * Generador DETERMINISTA de datos ficticios (semilla fija) que reproduce la forma exacta de las
 * respuestas del backend. Geografía: puestos reales de dependencias.csv (dato institucional, no
 * personal); flujos, anomalías, usuarios y formularios: FICTICIOS.
 * Fuente central de datos de la V2: todo dato mostrado en modo mock sale de aquí.
 */
import {
  AlertasDependencia,
  DatosMapaResponse,
  DependenciaMapa,
  DetalleAlerta,
  NivelRiesgo,
  RegistrosSerieResponse,
  TipoFlujo,
} from '../models/api.models';
import {
  FormularioFase2,
  FormularioFase2Input,
  SeguimientoAnomalia,
  TipoEstablecimiento,
  UsuarioSesion,
} from '../models/proposed.models';
import { calcularPF, calcularPP, calcularPersistencia, riesgoDesdePR } from '../domain/risk';
import { DIAS_HISTORICO, isoLocal, parseIsoLocal, ultimosDias } from '../domain/fechas';
import puestosJson from './fixtures/puestos.json';

interface PuestoFixture {
  sIdDependencia: string;
  nombre: string;
  direccion: string;
  tipo: string;
  descJZ: string;
  lon: number;
  lat: number;
}

interface SerieMock {
  clave: string;
  dep: string;
  tipo: TipoFlujo;
  pais: string;
  etareo: string;
  sexo: string;
  /** registros por fecha ISO */
  registros: Map<string, number>;
  /** marca de anomalía por fecha ISO: 'arima' | 'desv' */
  anomalias: Map<string, 'arima' | 'desv'>;
  desviaciones: Map<string, number>;
}

const PUESTOS: PuestoFixture[] = puestosJson as PuestoFixture[];
/** Réplica de TIPOS_PUNTO_CONTROL del backend: el mapa solo muestra puntos de entrada y salida del país. */
const TIPOS_PUNTO_CONTROL = new Set(['PCM', 'PCF', 'CEBAF', 'PVM']);
const PUESTOS_PUNTO_CONTROL = PUESTOS.filter((p) => TIPOS_PUNTO_CONTROL.has(p.tipo));
/** Histórico de la serie (DIAS_HISTORICO) + ventana de riesgo de 7 días. */
const HISTORIA_DIAS = DIAS_HISTORICO + 10;
const PAISES = ['VEN', 'COL', 'CHL', 'BOL', 'ECU', 'ARN', 'USA', 'BRA', 'ESP', 'CHN', 'MEX', 'FRA', 'RFA', 'ITA', 'CAN', 'RDO', 'CUB', 'HAI', 'JAP', 'CSU'];
const ETAREOS = ['AD', 'ME', 'AM'];
const SEXOS = ['F', 'M'];
const COLORES: Record<NivelRiesgo, [number, number, number]> = {
  Bajo: [34, 197, 94],
  Medio: [234, 179, 8],
  Alto: [239, 68, 68],
};
const NIVEL: Record<NivelRiesgo, number> = { Bajo: 1, Medio: 2, Alto: 3 };

/** PRNG mulberry32: misma semilla => mismos datos en cada recarga. */
function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class MockDatabase {
  readonly hoy: Date;
  private readonly rnd: () => number;
  private readonly series: SerieMock[] = [];
  private readonly puestosConAlertas: PuestoFixture[] = [];
  readonly usuarios: Array<UsuarioSesion & { password: string }>;
  readonly seguimientos: SeguimientoAnomalia[] = [];
  readonly formularios: FormularioFase2[] = [];
  private secuenciaFormulario = 1;
  private secuenciaSeguimiento = 1;

  constructor(hoy: Date, seed = 20261204) {
    this.hoy = hoy;
    this.rnd = prng(seed);
    this.usuarios = [
      {
        username: 'admin',
        password: 'admin123',
        nombre_completo: 'Administrador Ficticio',
        email: 'admin@ejemplo.invalid',
        numero_empleado: 'ADM-0001',
        puesto_control: null,
        ultimo_acceso: isoLocal(hoy),
      },
      {
        username: 'inspector',
        password: 'inspector123',
        nombre_completo: 'Inspector Ficticio',
        email: 'inspector@ejemplo.invalid',
        numero_empleado: 'INS-0002',
        puesto_control: { codigo: '27', nombre: 'A.I.J.CH.' },
        ultimo_acceso: isoLocal(hoy),
      },
    ];
    this.generarSeries();
    this.generarSeguimientos();
  }

  // ---------------------------------------------------------------- generación
  private pick<T>(lista: readonly T[]): T {
    return lista[Math.floor(this.rnd() * lista.length)];
  }

  private escalaPuesto(p: PuestoFixture): number {
    if (p.tipo === 'AAC') return p.sIdDependencia === '27' ? 900 : 120;
    if (p.tipo === 'CEBAF' || p.tipo === 'CEVAF') return 250;
    if (p.tipo === 'JZ') return 40;
    return 12;
  }

  /** Patrón de anomalías de los últimos 7 días (D7..D1) que produce el riesgo deseado. */
  private patron7(riesgo: NivelRiesgo): number[] {
    const patrones: Record<NivelRiesgo, number[][]> = {
      Alto: [[0, 0, 0, 1, 1, 1, 1], [1, 1, 1, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1, 1], [1, 1, 0, 1, 1, 1, 0]],
      Medio: [[0, 0, 0, 0, 1, 1, 1], [1, 0, 1, 1, 0, 1, 0], [0, 1, 1, 1, 0, 0, 0], [1, 1, 0, 0, 1, 1, 0]],
      Bajo: [[0, 0, 0, 0, 0, 0, 1], [0, 1, 0, 0, 0, 1, 0], [1, 0, 0, 0, 0, 0, 0], [0, 0, 1, 1, 0, 0, 0]],
    };
    return this.pick(patrones[riesgo]);
  }

  private generarSeries(): void {
    const dias = ultimosDias(this.hoy, HISTORIA_DIAS).map(isoLocal);
    const ult7 = dias.slice(-7);
    // ~40 puestos con alertas (la respuesta real de referencia tenía 39), solo PCM/PCF/CEBAF/PVM
    const candidatos = [...PUESTOS_PUNTO_CONTROL].sort(() => this.rnd() - 0.5).slice(0, 40);
    // Garantiza el aeropuerto Jorge Chávez (27) y algunos puntos citados en [R1]
    for (const cod of ['27', '70', '37']) {
      const p = PUESTOS.find((x) => x.sIdDependencia === cod);
      if (p && !candidatos.includes(p)) candidatos.push(p);
    }
    this.puestosConAlertas.push(...candidatos);

    candidatos.forEach((p, i) => {
      const escala = this.escalaPuesto(p);
      const riesgoPuesto: NivelRiesgo = i % 9 === 0 ? 'Alto' : i % 4 === 0 ? 'Medio' : 'Bajo';
      const nSeries = p.tipo === 'AAC' && p.sIdDependencia === '27' ? 28 : 3 + Math.floor(this.rnd() * 9);
      const usadas = new Set<string>();
      for (let s = 0; s < nSeries; s++) {
        const tipo: TipoFlujo = this.rnd() < 0.5 ? 'E' : 'S';
        const pais = this.pick(PAISES);
        const etareo = this.pick(ETAREOS);
        const sexo = this.pick(SEXOS);
        const clave = `${tipo}${p.sIdDependencia}${pais}${etareo}${sexo}`;
        if (usadas.has(clave)) continue;
        usadas.add(clave);
        // La primera serie fija el riesgo del puesto; el resto suele ser Bajo o Medio
        const riesgoSerie: NivelRiesgo =
          s === 0 ? riesgoPuesto : this.rnd() < 0.12 ? 'Medio' : this.rnd() < 0.05 ? 'Alto' : 'Bajo';
        const patron = this.patron7(riesgoSerie);
        const base = Math.max(1, Math.round(escala * (0.05 + this.rnd() * 0.4)));
        const serie: SerieMock = {
          clave,
          dep: p.sIdDependencia,
          tipo,
          pais,
          etareo,
          sexo,
          registros: new Map(),
          anomalias: new Map(),
          desviaciones: new Map(),
        };
        dias.forEach((f, idx) => {
          const semanal = 1 + 0.25 * Math.sin((idx / 7) * Math.PI * 2);
          let valor = Math.max(0, Math.round(base * semanal * (0.75 + this.rnd() * 0.5)));
          const idx7 = ult7.indexOf(f);
          const esAnomalo = idx7 >= 0 ? patron[idx7] === 1 : this.rnd() < 0.04;
          if (esAnomalo) {
            valor = this.rnd() < 0.8 ? Math.round(valor * (1.6 + this.rnd())) : Math.round(valor * 0.3);
            // ~10 % de las anomalías solo por desviaciones (rareza del backend: sin nivel/riesgo)
            const soloDesv = this.rnd() < 0.1;
            serie.anomalias.set(f, soloDesv ? 'desv' : 'arima');
            serie.desviaciones.set(f, Math.round((3 + this.rnd() * 2.5) * 10) / 10);
          }
          serie.registros.set(f, valor);
        });
        this.series.push(serie);
      }
    });
  }

  private generarSeguimientos(): void {
    // Envíos de correo y formularios previos (ficticios) para alimentar Seguimiento y Reporte
    const dias = ultimosDias(this.hoy, 40);
    const candidatas = this.series.filter((s) => s.anomalias.size >= 3).slice(0, 70);
    candidatas.forEach((s, i) => {
      const fechaEnvio = dias[Math.floor(this.rnd() * dias.length)];
      const valores = Array.from({ length: 7 }, () => (this.rnd() < 0.45 ? 1 : 0));
      const frecuencia = valores.reduce<number>((a, b) => a + b, 0);
      const persistencia = calcularPersistencia(valores);
      const pf = calcularPF(frecuencia);
      const pp = calcularPP(persistencia);
      const riesgo = riesgoDesdePR(pf * pp);
      const seg: SeguimientoAnomalia = {
        id: this.secuenciaSeguimiento++,
        s_id_dependencia: s.dep,
        nombre_dependencia: this.puesto(s.dep)?.nombre ?? s.dep,
        tipo_flujo: s.tipo,
        nacionalidad: s.pais,
        etareo: s.etareo,
        sexo: s.sexo,
        fecha_envio_correo: `${isoLocal(fechaEnvio)}T09:${String(10 + (i % 50)).padStart(2, '0')}:00`,
        fecha_envio_dia: isoLocal(fechaEnvio),
        valores_dias: valores,
        // La V1 guarda los valores por defecto (no recibe pf/pp/pr del front): se replica.
        frecuencia: 0,
        persistencia: 0,
        pf: 1,
        pp: 1,
        pr: 1,
        riesgo: riesgo === 'Bajo' ? 'Medio' : riesgo,
        formulario_fase2: null,
      };
      if (this.rnd() < 0.55) {
        const completado = new Date(fechaEnvio);
        completado.setDate(completado.getDate() + Math.floor(this.rnd() * 5));
        const form = this.crearFormulario(
          {
            codigo_puesto: s.dep,
            nombre_puesto: seg.nombre_dependencia,
            tipo_establecimiento: this.tipoEstablecimiento(s.dep) ?? 'PCM',
            fecha_anomalia: isoLocal(completado),
            acciones_operativas: 'Se reforzó el control documentario en el turno y se revisó el flujo con el supervisor (texto ficticio).',
            eventos_justificacion: this.rnd() < 0.5 ? 'Arribo de vuelo chárter no programado (texto ficticio).' : null,
            cantidad_derivados_secundarios: Math.floor(this.rnd() * 6),
            cantidad_inadmitidos: Math.floor(this.rnd() * 3),
            cantidad_alertas_migratorias: Math.floor(this.rnd() * 4),
            eventos_pais_limitrofe: null,
            notas_adicionales: null,
            seguimiento_id: seg.id,
          },
          this.rnd() < 0.5 ? 'inspector' : 'admin',
          `${isoLocal(completado)}T15:30:00`,
        );
        seg.formulario_fase2 = { id: form.id, usuario: form.usuario, fecha_creacion: form.fecha_creacion };
      }
      this.seguimientos.push(seg);
    });
    this.seguimientos.sort((a, b) => b.fecha_envio_correo.localeCompare(a.fecha_envio_correo));
  }

  // ---------------------------------------------------------------- consultas
  puesto(codigo: string): PuestoFixture | undefined {
    return PUESTOS.find((p) => p.sIdDependencia === codigo);
  }

  tipoEstablecimiento(codigo: string): TipoEstablecimiento | null {
    const p = this.puesto(codigo);
    if (!p) return null;
    return p.tipo === 'JZ' ? 'JZ' : 'PCM';
  }

  /** Departamentos/jefaturas zonales para filtros (equivale a TABLA_DEPENDENCIAS[*].dpto). */
  jefaturas(): string[] {
    return [...new Set(PUESTOS.map((p) => p.descJZ).filter(Boolean))].sort();
  }

  private filaDetalle(s: SerieMock, fecha: string): DetalleAlerta {
    const tipoAnomalia = s.anomalias.get(fecha)!;
    const registros = s.registros.get(fecha) ?? 0;
    const fila: DetalleAlerta = {
      Id: `${fecha.replaceAll('-', '')}${s.clave}`,
      serie: s.clave,
      dFechaControl: fecha,
      sTipo: s.tipo,
      sIdDependencia: s.dep,
      sIdPaisNacionalidad: s.pais,
      etareo: s.etareo,
      sSexo: s.sexo,
      registros,
      outliers_arima: tipoAnomalia === 'arima' ? 1 : 0,
      desviaciones: s.desviaciones.get(fecha),
    };
    if (tipoAnomalia === 'arima') {
      // Rareza del backend: nivel_info llega como repr de dict de Python
      fila.nivel_info =
        "{'nivel': 1, 'riesgo': 'Preventiva', 'nivel_riesgo': 'Bajo', 'color': [34, 197, 94], " +
        "'color_hex': '#22C55E', 'color_rgb': '34, 197, 94', 'descripcion': '1 anomalía(s) detectada(s) - " +
        "Alerta Preventiva', 'accion': 'Requiere observación para conocimiento', 'modelo': '01'}";
      fila.nivel = 1;
      fila.riesgo = 'Preventiva';
    }
    return fila;
  }

  /** GET /api/datos-mapa/ */
  datosMapa(params: URLSearchParams): DatosMapaResponse {
    const ventana7 = ultimosDias(this.hoy, 7).map(isoLocal);
    const d7 = ventana7[0];
    const d1 = ventana7[6];
    const desde = params.get('fecha_desde') || d7;
    const hasta = params.get('fecha_hasta') || d1;
    const dependencia = params.get('dependencia');
    const enRango = (f: string) => f >= desde && f <= hasta;

    const porDep = new Map<string, SerieMock[]>();
    for (const s of this.series) {
      if (dependencia && s.dep !== dependencia) continue;
      if (![...s.anomalias.keys()].some(enRango)) continue;
      porDep.set(s.dep, [...(porDep.get(s.dep) ?? []), s]);
    }

    const dependencias: DependenciaMapa[] = [];
    for (const [dep, series] of porDep) {
      const p = this.puesto(dep);
      // el backend descarta puntos sin coordenadas en el CSV y los que no son punto de control
      if (!p || !TIPOS_PUNTO_CONTROL.has(p.tipo)) continue;
      const detalle: DetalleAlerta[] = [];
      for (const s of series) {
        for (const f of [...s.anomalias.keys()].sort()) if (enRango(f)) detalle.push(this.filaDetalle(s, f));
      }
      // Riesgo del puesto: máximo PF×PP de sus series en la ventana fija ayer-6..ayer (como el backend)
      let riesgo: NivelRiesgo = 'Bajo';
      for (const s of series) {
        const valores = ventana7.map((f) => (s.anomalias.has(f) ? 1 : 0));
        const fr = valores.reduce<number>((a, b) => a + b, 0);
        const r = riesgoDesdePR(calcularPF(fr) * calcularPP(calcularPersistencia(valores)));
        if (NIVEL[r] > NIVEL[riesgo]) riesgo = r;
      }
      const total = detalle.length;
      const nivel = NIVEL[riesgo];
      const alertas: AlertasDependencia = {
        total,
        total_n3: 0,
        total_n4: total,
        nivel_1: nivel === 1 ? total : 0,
        nivel_2: nivel === 2 ? total : 0,
        nivel_3: nivel === 3 ? total : 0,
        nivel_4: 0,
        alto: riesgo === 'Alto' ? total : 0,
        medio: riesgo === 'Medio' ? total : 0,
        bajo: riesgo === 'Bajo' ? total : 0,
        nivel_riesgo: riesgo,
        max_outlier: riesgo === 'Alto' ? total : riesgo === 'Medio' ? 2 : 1,
        nivel_info: { nivel, nivel_riesgo: riesgo, color: COLORES[riesgo], modelo: '01', tabla: `n${nivel}` },
        modelo_usado: '01',
        indicador_sintetico: null,
        pf: null,
        pp: null,
        accion: '',
        detalle,
      };
      dependencias.push({
        id: `ALERTA_${dep}`,
        nombre: p.nombre,
        codigo: dep,
        sIdDependencia: dep,
        ciudad: p.descJZ,
        estado: p.descJZ,
        direccion: p.direccion,
        telefono: '',
        email: '',
        coordenadas: [p.lon, p.lat],
        lat: p.lat,
        lng: p.lon,
        areas_count: 0,
        puestos_count: 0,
        alertas,
      });
    }

    return {
      dependencias,
      total: dependencias.length,
      debug: {
        alertas_encontradas: dependencias.length,
        codigos_alertas: dependencias.slice(0, 10).map((d) => d.codigo),
        dependencias_coincidentes: 0,
        puntos_creados_desde_alertas: dependencias.length,
        tabla_usada: 'saftm_series_full_n4',
        fecha_desde: desde,
        fecha_hasta: hasta,
      },
      filtros_aplicados: { dependencia, estado: null, tipo_puesto: null, fecha_desde: desde, fecha_hasta: hasta },
    };
  }

  /** GET /api/registros-serie/ (por defecto hoy-89..hoy, tope de 90 días, orden descendente). */
  registrosSerie(params: URLSearchParams): RegistrosSerieResponse | null {
    const dependencia = params.get('dependencia');
    const serie = params.get('serie');
    if (!dependencia || !serie) return null;
    const hoyIso = isoLocal(this.hoy);
    const def = new Date(this.hoy);
    def.setDate(def.getDate() - (DIAS_HISTORICO - 1));
    const hasta = params.get('fecha_hasta') || hoyIso;
    // Tope de rango como el backend: nunca más de DIAS_HISTORICO días
    const minimo = parseIsoLocal(hasta);
    minimo.setDate(minimo.getDate() - (DIAS_HISTORICO - 1));
    const pedido = params.get('fecha_desde') || isoLocal(def);
    const desde = pedido < isoLocal(minimo) ? isoLocal(minimo) : pedido;
    const s = this.series.find((x) => x.clave === serie && x.dep === dependencia);
    const registros: RegistrosSerieResponse['registros'] = [];
    if (s) {
      for (let d = parseIsoLocal(hasta); isoLocal(d) >= desde; d.setDate(d.getDate() - 1)) {
        const f = isoLocal(d);
        if (!s.registros.has(f)) continue;
        registros.push({
          dFechaControl: f,
          registros: s.registros.get(f) ?? 0,
          serie: s.clave,
          sTipo: s.tipo,
          sIdDependencia: s.dep,
          sIdPaisNacionalidad: s.pais,
          etareo: s.etareo,
          sSexo: s.sexo,
        });
      }
    }
    return { registros, total: registros.length, fecha_desde: desde, fecha_hasta: hasta, serie, dependencia };
  }

  // ---------------------------------------------------------------- escrituras (en memoria)
  crearFormulario(
    datos: FormularioFase2Input,
    usuario: string | null,
    fechaCreacion = new Date().toISOString(),
  ): FormularioFase2 {
    // El interceptor rechaza tipo vacío antes de llegar aquí (como el formulario de Django)
    const form: FormularioFase2 = {
      ...datos,
      tipo_establecimiento: datos.tipo_establecimiento as TipoEstablecimiento,
      id: this.secuenciaFormulario++,
      usuario,
      fecha_creacion: fechaCreacion,
    };
    this.formularios.unshift(form);
    if (datos.seguimiento_id) {
      const seg = this.seguimientos.find((s) => s.id === datos.seguimiento_id);
      if (seg) seg.formulario_fase2 = { id: form.id, usuario, fecha_creacion: form.fecha_creacion };
    }
    return form;
  }

  /** Simula el registro en SeguimientoAnomalia que hace /api/enviar-correo/ (sin enviar nada). */
  registrarEnvio(nombre: string, codigo: string, series: Array<{ tipoFlujo: TipoFlujo; nacionalidad: string; etareo: string; sexo: string; valoresDias: number[]; riesgo: 'Medio' | 'Alto' }>): void {
    const ahora = new Date();
    for (const s of series) {
      this.seguimientos.unshift({
        id: this.secuenciaSeguimiento++,
        s_id_dependencia: codigo,
        nombre_dependencia: nombre,
        tipo_flujo: s.tipoFlujo,
        nacionalidad: s.nacionalidad,
        // Se replica el truncado del backend (views.py:777): etareo[0]
        etareo: s.etareo.slice(0, 1),
        sexo: s.sexo,
        fecha_envio_correo: ahora.toISOString(),
        fecha_envio_dia: isoLocal(ahora),
        valores_dias: s.valoresDias,
        frecuencia: 0,
        persistencia: 0,
        pf: 1,
        pp: 1,
        pr: 1,
        riesgo: s.riesgo,
        formulario_fase2: null,
      });
    }
  }
}
