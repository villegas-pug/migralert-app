/**
 * Paridad con la V1: el cálculo de riesgo y el payload del correo de la V2 deben producir
 * exactamente lo mismo que el código de la V1 con los mismos datos.
 * El ORÁCULO es una transcripción literal (sin DOM) de `renderSerieDailyTableMain` y de
 * `obtenerSeriesDesdeTabla` + `enviarCorreoDesdePanel` (frontend/v1/static/js/dashboard_webalertas.js).
 */
import { DetalleAlerta } from '../models/api.models';
import { construirPayloadCorreo } from './email-payload';
import { isoLocal, ultimosDias } from './fechas';
import { calcularPF, calcularPP, calcularPersistencia, calcularTablaSeries, estiloMarcador, riesgoDesdePR } from './risk';

// La V1 se usa en Perú: su `toISOString()` solo coincide con la fecha local en husos UTC-negativos.
(globalThis as { process?: { env: Record<string, string> } }).process!.env['TZ'] = 'America/Lima';

// ------------------------------------------------------------------ oráculo V1 (transcripción)
interface FilaOraculo {
  serie: { dep: string; tipoFlujo: string; nacionalidad: string; etareo: string; sexo: string; registros: number; anomalias: number };
  valoresDias: number[];
  frecuencia: number;
  persistencia: number;
  pf: number;
  pp: number;
  pr: number;
  riesgo: string;
}

function oraculoTablaV1(detalle: DetalleAlerta[], nacionalidadFiltro: string, hoy: Date): FilaOraculo[] {
  let datosFiltrados = detalle;
  if (nacionalidadFiltro) datosFiltrados = detalle.filter((a) => a.sIdPaisNacionalidad === nacionalidadFiltro);
  if (datosFiltrados.length === 0) return [];
  const seriesAgrupadas: Record<string, FilaOraculo['serie']> = {};
  datosFiltrados.forEach((alerta) => {
    const serie = alerta.serie || `${alerta.sTipo}${alerta.sIdDependencia}${alerta.sIdPaisNacionalidad}${alerta.etareo}${alerta.sSexo}`;
    if (!seriesAgrupadas[serie]) {
      seriesAgrupadas[serie] = {
        dep: alerta.sIdDependencia || 'N/A',
        tipoFlujo: alerta.sTipo === 'E' ? 'E' : 'S',
        nacionalidad: alerta.sIdPaisNacionalidad || 'N/A',
        etareo: alerta.etareo || 'N/A',
        sexo: alerta.sSexo || 'N/A',
        registros: 0,
        anomalias: 0,
      };
    }
    seriesAgrupadas[serie].registros += alerta.registros || 0;
    seriesAgrupadas[serie].anomalias += alerta.outliers_arima || 0;
  });
  const seriesArray = Object.values(seriesAgrupadas).sort((a, b) => b.anomalias - a.anomalias);
  const ayer = new Date(hoy);
  ayer.setDate(ayer.getDate() - 1);
  ayer.setHours(0, 0, 0, 0);
  const ultimos7Dias: Date[] = [];
  for (let i = 6; i >= 0; i--) {
    const fecha = new Date(ayer);
    fecha.setDate(fecha.getDate() - i);
    ultimos7Dias.push(fecha);
  }
  const formatearFecha = (fecha: Date | string) => new Date(fecha).toISOString().split('T')[0];
  const seriesConRiesgo = seriesArray.map((serie) => {
    const datosSerie = datosFiltrados.filter(
      (a) =>
        a.sIdDependencia === serie.dep &&
        a.sTipo === (serie.tipoFlujo === 'E' ? 'E' : 'S') &&
        a.sIdPaisNacionalidad === serie.nacionalidad &&
        a.etareo === serie.etareo &&
        a.sSexo === serie.sexo,
    );
    const datosPorFecha: Record<string, DetalleAlerta[]> = {};
    datosSerie.forEach((dato) => {
      const fechaStr = formatearFecha(dato.dFechaControl);
      (datosPorFecha[fechaStr] ??= []).push(dato);
    });
    const valoresDias = ultimos7Dias.map((fecha) =>
      (datosPorFecha[formatearFecha(fecha)] || []).some((d) => (d.desviaciones || 0) >= 3 || (d.outliers_arima || 0) > 0) ? 1 : 0,
    );
    const frecuencia = valoresDias.reduce<number>((s, v) => s + v, 0);
    let maxRacha = 0;
    let racha = 0;
    for (const v of valoresDias) {
      if (v === 1) {
        racha++;
        maxRacha = Math.max(maxRacha, racha);
      } else racha = 0;
    }
    const persistencia = maxRacha;
    const pf = frecuencia <= 2 ? 1 : frecuencia <= 4 ? 2 : 3;
    const pp = persistencia <= 1 ? 1 : persistencia <= 3 ? 2 : 3;
    const pr = pf * pp;
    const riesgo = pr === 6 || pr === 9 ? 'Alto' : pr === 3 || pr === 4 ? 'Medio' : 'Bajo';
    return { serie, valoresDias, frecuencia, persistencia, pf, pp, pr, riesgo };
  });
  const nivel = (r: string) => (r === 'Alto' ? 3 : r === 'Medio' ? 2 : 1);
  seriesConRiesgo.sort((a, b) => (nivel(a.riesgo) !== nivel(b.riesgo) ? nivel(b.riesgo) - nivel(a.riesgo) : b.pr - a.pr));
  const alto = seriesConRiesgo.filter((s) => s.riesgo === 'Alto');
  const medio = seriesConRiesgo.filter((s) => s.riesgo === 'Medio');
  const bajo = seriesConRiesgo.filter((s) => s.riesgo === 'Bajo').slice(0, 5);
  return [...alto, ...medio, ...bajo];
}

/** `obtenerSeriesDesdeTabla` + cálculo de `anomalias` de `enviarCorreoDesdePanel`, leyendo filas en memoria. */
function oraculoCorreoV1(filas: FilaOraculo[], sIdDependencia: string, hoy: Date) {
  const ayer = new Date(hoy);
  ayer.setDate(ayer.getDate() - 1);
  ayer.setHours(0, 0, 0, 0);
  const fechaControl = ayer.toISOString().split('T')[0];
  const series = filas
    .filter((f) => f.riesgo === 'Medio' || f.riesgo === 'Alto')
    .map((f) => ({
      tipoFlujo: f.serie.tipoFlujo,
      nacionalidad: f.serie.nacionalidad,
      etareo: f.serie.etareo,
      sexo: f.serie.sexo,
      dep: f.serie.dep || sIdDependencia || '',
      valoresDias: f.valoresDias,
      riesgo: f.riesgo,
      fechaControl,
    }));
  const anomalias = series.reduce((sum, s) => sum + s.valoresDias.reduce((a, v) => a + v, 0), 0);
  return { series, anomalias };
}

// ------------------------------------------------------------------ generador de casos
function prng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function generarDetalle(seed: number, hoy: Date): DetalleAlerta[] {
  const r = prng(seed);
  const dias = ultimosDias(hoy, 9).map(isoLocal); // incluye 2 días fuera de la ventana
  const filas: DetalleAlerta[] = [];
  const nSeries = 1 + Math.floor(r() * 14);
  for (let s = 0; s < nSeries; s++) {
    const tipo = r() < 0.5 ? 'E' : 'S';
    const pais = ['VEN', 'COL', 'USA', 'CHL', 'BOL'][Math.floor(r() * 5)];
    const etareo = ['AD', 'ME', 'AM'][Math.floor(r() * 3)];
    const sexo = ['F', 'M', 'N'][Math.floor(r() * 3)];
    const sinClave = r() < 0.1; // filas sin `serie`: se usa la clave compuesta
    for (const f of dias) {
      if (r() < 0.45) continue;
      const modo = r();
      filas.push({
        serie: sinClave ? '' : `${tipo}70${pais}${etareo}${sexo}`,
        dFechaControl: f,
        sTipo: tipo,
        sIdDependencia: '70',
        sIdPaisNacionalidad: pais,
        etareo,
        sSexo: sexo,
        registros: Math.floor(r() * 200),
        outliers_arima: modo < 0.6 ? 1 : 0,
        desviaciones: modo < 0.6 ? undefined : Math.round(r() * 60) / 10, // 0..6: a veces >= 3
      });
    }
  }
  return filas;
}

const HOY = new Date(2026, 11, 7, 10, 30); // 7 de diciembre de 2026, 10:30 (hora local de Lima)

// ------------------------------------------------------------------ pruebas
describe('Paridad V1: reglas puntuales', () => {
  it('PF, PP y la matriz PR coinciden con los bins del backend', () => {
    expect([0, 1, 2, 3, 4, 5, 7].map(calcularPF)).toEqual([1, 1, 1, 2, 2, 3, 3]);
    expect([0, 1, 2, 3, 4, 7].map(calcularPP)).toEqual([1, 1, 2, 2, 3, 3]);
    expect([1, 2, 3, 4, 6, 9].map(riesgoDesdePR)).toEqual(['Bajo', 'Bajo', 'Medio', 'Medio', 'Alto', 'Alto']);
  });

  it('persistencia = racha máxima de días consecutivos', () => {
    expect(calcularPersistencia([1, 1, 0, 1, 1, 1, 0])).toBe(3);
    expect(calcularPersistencia([0, 0, 0, 0, 0, 0, 0])).toBe(0);
  });

  // Casos de la tabla de Fernando [R1] frente al Modelo 02 implementado (PD-001: la regla no cambia)
  it.each([
    { dias: [0, 0, 0, 0, 0, 0, 1], esperado: 'Bajo' }, // 1 día
    { dias: [0, 0, 0, 0, 0, 1, 1], esperado: 'Bajo' }, // 2 días seguidos: PF1×PP2 = 2
    { dias: [0, 0, 0, 0, 1, 1, 1], esperado: 'Medio' }, // 3 seguidos: PF2×PP2 = 4
    { dias: [1, 0, 1, 0, 1, 0, 0], esperado: 'Bajo' }, // 3 alternos: PF2×PP1 = 2
    { dias: [0, 0, 0, 1, 1, 1, 1], esperado: 'Alto' }, // 4 seguidos: PF2×PP3 = 6
    // 5 días con racha 2: PF3×PP2 = 6 → Alto en el código (por conteo simple sería "Medio": PD-001)
    { dias: [1, 1, 0, 1, 1, 0, 1], esperado: 'Alto' },
  ])('patrón $dias → $esperado', ({ dias, esperado }) => {
    const fr = dias.reduce((a, b) => a + b, 0);
    expect(riesgoDesdePR(calcularPF(fr) * calcularPP(calcularPersistencia(dias)))).toBe(esperado);
  });
});

describe('Paridad V1: tabla de series (oráculo)', () => {
  for (let seed = 1; seed <= 150; seed++) {
    it(`caso aleatorio #${seed}`, () => {
      const detalle = generarDetalle(seed, HOY);
      for (const filtro of ['', 'VEN', 'XXX']) {
        const esperado = oraculoTablaV1(detalle, filtro, HOY);
        const obtenido = calcularTablaSeries(detalle, filtro, HOY).seriesParaRenderizar.map((f) => ({
          serie: {
            dep: f.serie.dep,
            tipoFlujo: f.serie.tipoFlujo,
            nacionalidad: f.serie.nacionalidad,
            etareo: f.serie.etareo,
            sexo: f.serie.sexo,
            registros: f.serie.registrosAnomalos,
            anomalias: f.serie.sumaOutliers,
          },
          valoresDias: f.valoresDias,
          frecuencia: f.frecuencia,
          persistencia: f.persistencia,
          pf: f.pf,
          pp: f.pp,
          pr: f.pr,
          riesgo: f.riesgo,
        }));
        expect(obtenido).toEqual(esperado);
      }
    });
  }

  it('muestra todas las Alto/Medio y como máximo 5 Bajo', () => {
    const t = calcularTablaSeries(generarDetalle(42, HOY), '', HOY);
    expect(t.seriesParaRenderizar.filter((s) => s.riesgo === 'Bajo').length).toBeLessThanOrEqual(5);
    expect(t.conteo.bajoOcultas).toBe(Math.max(0, t.conteo.bajo - 5));
    expect(t.mostrarBotonCorreo).toBe(t.conteo.alto + t.conteo.medio > 0);
  });
});

describe('Paridad V1: payload de /api/enviar-correo/', () => {
  for (let seed = 1; seed <= 150; seed++) {
    it(`caso aleatorio #${seed}`, () => {
      const detalle = generarDetalle(seed, HOY);
      const filas = calcularTablaSeries(detalle, '', HOY).seriesParaRenderizar;
      const v1 = oraculoCorreoV1(oraculoTablaV1(detalle, '', HOY), '70', HOY);
      const payload = construirPayloadCorreo('Puesto ficticio', '70', [-77.1, -12.0], filas, HOY);
      if (v1.series.length === 0) {
        expect(payload).toBeNull();
        return;
      }
      // Mismo conjunto de campos que la V1; la única diferencia documentada es `coordenadas` (antes null)
      expect(payload).toEqual({
        puesto_nombre: 'Puesto ficticio',
        puesto_codigo: '70',
        anomalias: v1.anomalias,
        coordenadas: [-77.1, -12.0],
        series_riesgo: v1.series,
      });
      for (const s of payload!.series_riesgo) {
        expect(Object.keys(s).sort()).toEqual(['dep', 'etareo', 'fechaControl', 'nacionalidad', 'riesgo', 'sexo', 'tipoFlujo', 'valoresDias']);
      }
    });
  }

  it('fechaControl es ayer', () => {
    const detalle: DetalleAlerta[] = ultimosDias(HOY, 7).map((d) => ({
      serie: 'S70USAADM',
      dFechaControl: isoLocal(d),
      sTipo: 'S',
      sIdDependencia: '70',
      sIdPaisNacionalidad: 'USA',
      etareo: 'AD',
      sSexo: 'M',
      registros: 5,
      outliers_arima: 1,
    }));
    const p = construirPayloadCorreo('X', '70', null, calcularTablaSeries(detalle, '', HOY).seriesParaRenderizar, HOY)!;
    expect(p.series_riesgo[0].fechaControl).toBe('2026-12-06');
    expect(p.series_riesgo[0].riesgo).toBe('Alto');
    expect(p.anomalias).toBe(7);
  });
});

describe('Paridad V1: marcador del mapa', () => {
  const dep = (total: number, nivel: number, riesgo: 'Bajo' | 'Medio' | 'Alto') =>
    ({ alertas: { total, nivel_1: 0, nivel_2: 0, nivel_3: 0, nivel_4: 0, nivel_riesgo: riesgo, nivel_info: { nivel, nivel_riesgo: riesgo, color: [1, 2, 3], modelo: '01' } } }) as never;

  it('no dibuja dependencias sin alertas', () => {
    expect(estiloMarcador(dep(0, 1, 'Bajo'))).toBeNull();
  });

  it('tamaño = min(base + total × 0,5, 30) con base 18/22/26/30', () => {
    expect(estiloMarcador(dep(4, 1, 'Bajo'))!.size).toBe(20);
    expect(estiloMarcador(dep(4, 2, 'Medio'))!.size).toBe(24);
    expect(estiloMarcador(dep(4, 3, 'Alto'))!.size).toBe(28);
    expect(estiloMarcador(dep(40, 1, 'Bajo'))!.size).toBe(30);
  });
});
