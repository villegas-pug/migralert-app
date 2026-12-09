import type { Map as MlMap } from 'maplibre-gl';
import type { NivelRiesgo } from '../../../core/models/api.models';

interface RiskMarkerConfig {
  prioridad: number;
  radio: number;
  centro: number;
  anillo: number;
  halo: number;
  desenfoque: number;
  opacidadHalo: number;
  radioOnda: number;
  radioEstatico: number;
  periodo: number;
  duracion: number;
  desfase: number;
  anillos: number;
  opacidad: number;
  trazo: number;
  color: string;
  luminoso: string;
  luz: string;
  profundo: string;
  onda: string;
}

export const NIVELES_MARCADOR: NivelRiesgo[] = ['Alto', 'Medio', 'Bajo'];
export const MARCADORES: Record<NivelRiesgo, RiskMarkerConfig> = {
  Alto: {
    prioridad: 3, radio: 10, centro: 3, anillo: 1.5, halo: 30, desenfoque: 12, opacidadHalo: .30,
    radioOnda: 46, radioEstatico: 18, periodo: 3000, duracion: 3000, desfase: 1000, anillos: 3, opacidad: .85, trazo: 1.8,
    color: '#EF4444', luminoso: '#FF6B6B', luz: '#FFE4E6', profundo: '#B91C1C', onda: '#FF4D5E',
  },
  Medio: {
    prioridad: 2, radio: 7, centro: 2, anillo: 1, halo: 19, desenfoque: 8, opacidadHalo: .20,
    radioOnda: 28, radioEstatico: 12, periodo: 4000, duracion: 2800, desfase: 2000, anillos: 2, opacidad: .60, trazo: 1.2,
    color: '#F59E0B', luminoso: '#FBBF24', luz: '#FEF3C7', profundo: '#B45309', onda: '#FFB020',
  },
  Bajo: {
    prioridad: 1, radio: 4.5, centro: 1.5, anillo: .8, halo: 10, desenfoque: 4, opacidadHalo: .10,
    radioOnda: 15, radioEstatico: 7.5, periodo: 6000, duracion: 2100, desfase: 0, anillos: 1, opacidad: .30, trazo: .8,
    color: '#22C55E', luminoso: '#4ADE80', luz: '#DCFCE7', profundo: '#15803D', onda: '#34D399',
  },
};

function paradasNucleo(p: RiskMarkerConfig): [number, string][] {
  const centro = p.centro / p.radio;
  return [[0, p.luz], [centro, p.luz], [centro + .12, p.luminoso], [.72, p.color], [1, p.profundo]];
}

export function degradadoNucleo(nivel: NivelRiesgo): string {
  return `radial-gradient(circle closest-side, ${paradasNucleo(MARCADORES[nivel]).map(([pos, color]) => `${color} ${pos * 100}%`).join(', ')})`;
}

export function registrarTexturasRiesgo(map: MlMap): void {
  const escala = 3;
  for (const nivel of NIVELES_MARCADOR) {
    const p = MARCADORES[nivel];
    for (const tipo of ['nucleo', 'halo'] as const) {
      const radio = tipo === 'nucleo' ? p.radio : p.halo;
      const lado = Math.ceil((radio + 1) * 2 * escala);
      const lienzo = document.createElement('canvas');
      lienzo.width = lienzo.height = lado;
      const ctx = lienzo.getContext('2d')!;
      ctx.scale(escala, escala);
      ctx.translate(lado / (2 * escala), lado / (2 * escala));
      const degradado = ctx.createRadialGradient(0, 0, 0, 0, 0, radio);
      if (tipo === 'nucleo') {
        for (const [pos, color] of paradasNucleo(p)) degradado.addColorStop(pos, color);
      } else {
        const alpha = Math.round(p.opacidadHalo * 255).toString(16).padStart(2, '0');
        degradado.addColorStop(0, p.color + alpha);
        degradado.addColorStop((radio - p.desenfoque) / radio, p.color + alpha);
        degradado.addColorStop(1, p.color + '00');
      }
      ctx.beginPath();
      ctx.arc(0, 0, radio, 0, 2 * Math.PI);
      ctx.fillStyle = degradado;
      ctx.fill();
      if (tipo === 'nucleo') {
        ctx.beginPath();
        ctx.arc(0, 0, radio - p.anillo / 2, 0, Math.PI * 2);
        ctx.strokeStyle = p.luminoso + '8C';
        ctx.lineWidth = p.anillo;
        ctx.stroke();
      }
      map.addImage(`riesgo-${tipo}-${nivel}`, ctx.getImageData(0, 0, lado, lado), { pixelRatio: escala });
    }
  }
}
