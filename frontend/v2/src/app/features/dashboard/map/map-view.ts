import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { Feature, FeatureCollection, Point } from 'geojson';
import type { ExpressionSpecification, FilterSpecification, GeoJSONSource, Map as MlMap, StyleSpecification } from 'maplibre-gl';
import { AlertasApiService } from '../../../core/api/alertas-api.service';
import { estiloMarcador, radioPixeles } from '../../../core/domain/risk';
import { DependenciaMapa, GeoJsonFeatureCollection, NivelRiesgo } from '../../../core/models/api.models';
import { Tema } from '../../../core/ui/theme.service';

/** Colores únicos del sistema de diseño (la clasificación sale de nivel_info, como en la V1). */
export const COLOR_RIESGO: Record<NivelRiesgo, string> = { Alto: '#dc2626', Medio: '#f59e0b', Bajo: '#16a34a' };

const ESTILOS: Record<Tema, string> = {
  dark: 'https://tiles.openfreemap.org/styles/dark',
  light: 'https://tiles.openfreemap.org/styles/positron',
};
const CENTRO_PERU: [number, number] = [-75, -9.5];
const ZOOM_INICIAL = 5;
const LIMITES_PERU: [[number, number], [number, number]] = [[-81.6, -18.5], [-68.5, 0]];
const PERIODO_PULSO_MS = 2400;
const ANILLOS = 3;

/** Estilo local (sin red) usado si el basemap externo no responde. */
function estiloRespaldo(tema: Tema): StyleSpecification {
  return {
    version: 8,
    sources: {},
    layers: [{ id: 'fondo', type: 'background', paint: { 'background-color': tema === 'dark' ? '#0b1220' : '#dfe7f1' } }],
  };
}

/** Convierte las dependencias en GeoJSON con las propiedades que usan las capas. */
export function aGeoJson(deps: DependenciaMapa[]): FeatureCollection<Point> {
  const features: Feature<Point>[] = [];
  for (const d of deps) {
    const estilo = estiloMarcador(d);
    if (!estilo || !d.coordenadas) continue;
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: d.coordenadas },
      properties: {
        codigo: d.codigo,
        nombre: d.nombre,
        ciudad: d.ciudad,
        estado: d.estado,
        riesgo: estilo.nivelRiesgo,
        color: COLOR_RIESGO[estilo.nivelRiesgo],
        radio: radioPixeles(estilo.size) * 0.55,
        total: d.alertas.total,
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

@Component({
  selector: 'ma-map-view',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #mapa class="mapa" role="region" aria-label="Mapa de puestos de control con anomalías. Use la búsqueda o la lista de alertas para seleccionar con teclado."></div>
    @if (sinWebGL()) {
      <div class="aviso alert alert--warning" role="alert">
        <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
        <span>Este equipo no admite WebGL: el mapa no puede mostrarse. La lista de alertas y el panel de detalle siguen disponibles.</span>
      </div>
    }
    @if (basemapRespaldo()) {
      <div class="respaldo chip" role="status">
        <i class="fa-solid fa-wifi" aria-hidden="true"></i> Mapa base no disponible: se muestra la silueta del Perú
      </div>
    }
  `,
  styles: `
    :host { position: relative; display: block; width: 100%; height: 100%; }
    .mapa { position: absolute; inset: 0; }
    .aviso { position: absolute; inset: auto 16px 16px 16px; z-index: 2; }
    .respaldo { position: absolute; left: 50%; bottom: 40px; transform: translateX(-50%); z-index: 2; }
  `,
})
export class MapView {
  readonly dependencias = input.required<DependenciaMapa[]>();
  readonly visibles = input.required<NivelRiesgo[]>();
  readonly seleccionado = input<string | null>(null);
  readonly tema = input<Tema>('dark');
  readonly seleccionar = output<string>();

  protected readonly sinWebGL = signal(false);
  protected readonly basemapRespaldo = signal(false);

  private readonly api = inject(AlertasApiService);
  private readonly contenedor = viewChild.required<ElementRef<HTMLDivElement>>('mapa');
  private map: MlMap | null = null;
  private ml: typeof import('maplibre-gl') | null = null;
  private departamentos: GeoJsonFeatureCollection | null = null;
  private temaAplicado: Tema | null = null;
  private animacion = 0;
  private observador?: ResizeObserver;
  private popup?: import('maplibre-gl').Popup;
  private readonly destroyRef = inject(DestroyRef);
  private readonly listo = signal(false);
  private readonly reducirMovimiento = matchMedia('(prefers-reduced-motion: reduce)').matches;

  constructor() {
    afterNextRender(() => void this.iniciar());
    this.destroyRef.onDestroy(() => {
      cancelAnimationFrame(this.animacion);
      this.observador?.disconnect();
      this.map?.remove();
    });

    // Refresco: se actualizan los datos de la fuente (setData), sin recrear capas (antipatrón P2 de la V1)
    effect(() => {
      const datos = aGeoJson(this.dependencias());
      if (!this.listo()) return;
      (this.map?.getSource('alertas') as GeoJSONSource | undefined)?.setData(datos);
    });
    effect(() => {
      const visibles = this.visibles();
      const sel = this.seleccionado();
      if (!this.listo()) return;
      if (!sel) this.popup?.remove();
      this.aplicarFiltros(visibles, sel);
    });
    effect(() => {
      const tema = this.tema();
      if (this.listo() && tema !== this.temaAplicado) void this.cargarEstilo(tema);
    });
  }

  /** Centra el mapa en un puesto (lista rotativa RF-004). */
  volarA(codigo: string, acercar = true): void {
    const d = this.dependencias().find((x) => x.codigo === codigo);
    if (!d?.coordenadas || !this.map) return;
    if (acercar) this.popup?.remove();
    this.map.resize();
    const altura = this.contenedor().nativeElement.clientHeight;
    const desplazamiento = matchMedia('(max-width: 767px)').matches ? Math.max(58, altura * 0.12) - altura / 2 : 0;
    this.map.flyTo({
      center: d.coordenadas,
      zoom: acercar ? Math.max(this.map.getZoom(), 8) : this.map.getZoom(),
      offset: [0, desplazamiento],
      essential: true,
      duration: this.reducirMovimiento ? 0 : 950,
    });
  }

  encuadrarPeru(): void {
    if (!this.map) return;
    this.popup?.remove();
    this.map.resize();
    const ancho = this.contenedor().nativeElement.clientWidth;
    const movil = matchMedia('(max-width: 767px)').matches;
    this.map.fitBounds(LIMITES_PERU, {
      padding: { top: movil ? 64 : 24, bottom: 46, left: ancho >= 860 ? 245 : 20, right: 35 },
      maxZoom: 6.5,
      duration: 0,
    });
  }

  /** Recalcula el tamaño cuando cambia el ancho del panel. */
  redimensionar(): void {
    this.map?.resize();
  }

  private async iniciar(): Promise<void> {
    try {
      this.ml = await import('maplibre-gl');
      this.ml.setWorkerUrl(new URL('maplibre/maplibre-gl-worker.mjs', document.baseURI).href);
      this.departamentos = await new Promise<GeoJsonFeatureCollection | null>((resolve) =>
        this.api.geojsonDepartamentos().subscribe({ next: resolve, error: () => resolve(null) }),
      );
      const { Map, NavigationControl, ScaleControl, FullscreenControl, AttributionControl } = this.ml;
      const tema = this.tema();
      const { estilo, respaldo } = await this.resolverEstilo(tema);
      if (this.destroyRef.destroyed) return;
      this.basemapRespaldo.set(respaldo);
      this.map = new Map({
        container: this.contenedor().nativeElement,
        style: estilo,
        center: CENTRO_PERU,
        zoom: ZOOM_INICIAL,
        minZoom: 3,
        maxZoom: 16,
        dragRotate: false,
        pitchWithRotate: false,
        touchPitch: false,
        attributionControl: false,
        locale: {
          'NavigationControl.ZoomIn': 'Acercar',
          'NavigationControl.ZoomOut': 'Alejar',
          'FullscreenControl.Enter': 'Ampliar mapa a pantalla completa',
          'FullscreenControl.Exit': 'Salir de pantalla completa del mapa',
          'AttributionControl.ToggleAttribution': 'Fuentes cartográficas',
        },
      });
      this.temaAplicado = tema;
      this.map.touchZoomRotate.disableRotation();
      this.map.keyboard.disableRotation();
      this.map.addControl(new NavigationControl({ showCompass: false }), 'top-right');
      this.map.addControl(new FullscreenControl(), 'top-right');
      this.map.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-right');
      this.map.addControl(new AttributionControl({ compact: true }), 'bottom-right');
      // Cada carga de estilo (inicial o cambio de tema) vuelve a instalar las capas propias
      this.map.on('style.load', () => this.instalarCapas());
      this.registrarEventos();
      this.observador = new ResizeObserver(() => this.redimensionar());
      this.observador.observe(this.contenedor().nativeElement);
      this.encuadrarPeru();
    } catch (e) {
      console.error('[mapa] No se pudo iniciar MapLibre', e);
      this.sinWebGL.set(true);
    }
  }

  /** Comprueba el basemap externo; si falla, usa el estilo local con la silueta del Perú. */
  private async resolverEstilo(tema: Tema): Promise<{ estilo: StyleSpecification; respaldo: boolean }> {
    const ctrl = new AbortController();
    const tiempo = setTimeout(() => ctrl.abort(), 5000);
    try {
      const r = await fetch(ESTILOS[tema], { signal: ctrl.signal });
      if (!r.ok) throw new Error(String(r.status));
      const estilo = (await r.json()) as StyleSpecification;
      if (tema === 'dark') {
        for (const capa of estilo.layers) {
          if (capa.type === 'background') capa.paint = { ...capa.paint, 'background-color': '#1b2d35' };
          if (capa.type === 'fill' && capa['source-layer'] === 'water') {
            capa.paint = { ...capa.paint, 'fill-color': '#0d1d2a' };
          }
          if (capa.type === 'symbol' && capa.layout?.['text-field']) {
            const principal = ['place', 'water_name'].includes(capa['source-layer'] ?? '');
            capa.paint = {
              ...capa.paint, 'text-color': principal ? '#a9bdc4' : '#8097a1',
              'text-halo-color': '#0d1d2a', 'text-halo-width': 1,
            };
          }
        }
      }
      return { estilo, respaldo: false };
    } catch {
      return { estilo: estiloRespaldo(tema), respaldo: true };
    } finally {
      clearTimeout(tiempo);
    }
  }

  private async cargarEstilo(tema: Tema): Promise<void> {
    this.listo.set(false);
    const { estilo, respaldo } = await this.resolverEstilo(tema);
    if (this.destroyRef.destroyed) return;
    if (this.tema() !== tema) {
      void this.cargarEstilo(this.tema());
      return;
    }
    this.temaAplicado = tema;
    this.basemapRespaldo.set(respaldo);
    // diff: false fuerza una carga completa y, con ella, el evento style.load que reinstala las capas propias
    this.map?.setStyle(estilo, { diff: false });
  }

  private instalarCapas(): void {
    const map = this.map!;
    const oscuro = this.temaAplicado === 'dark';
    if (this.departamentos && !map.getSource('departamentos')) {
      map.addSource('departamentos', { type: 'geojson', data: this.departamentos as unknown as FeatureCollection });
      map.addLayer({
        id: 'peru-relleno', type: 'fill', source: 'departamentos',
        paint: { 'fill-color': oscuro ? '#3a6673' : '#a9ced9', 'fill-opacity': this.basemapRespaldo() ? 0.65 : 0.11 },
      });
      map.addLayer({
        id: 'peru-borde',
        type: 'line',
        source: 'departamentos',
        paint: { 'line-color': oscuro ? '#5ca8b4' : '#467689', 'line-width': 1, 'line-opacity': 0.65 },
      });
    }
    map.addSource('alertas', { type: 'geojson', data: aGeoJson(this.dependencias()) });
    for (let i = 0; i < ANILLOS; i++) {
      map.addLayer({
        id: `pulso-${i}`,
        type: 'circle',
        source: 'alertas',
        paint: {
          'circle-radius': ['get', 'radio'],
          'circle-color': ['get', 'color'],
          'circle-opacity': 0,
          'circle-stroke-color': ['get', 'color'],
          'circle-stroke-width': 1.3,
          'circle-stroke-opacity': this.reducirMovimiento && i === 0 ? 0.45 : 0,
          'circle-pitch-alignment': 'map',
        },
      });
    }
    map.addLayer({
      id: 'seleccion',
      type: 'circle',
      source: 'alertas',
      paint: {
        'circle-radius': ['+', ['get', 'radio'], 6],
        'circle-color': 'transparent',
        'circle-stroke-color': oscuro ? '#ffffff' : '#0f172a',
        'circle-stroke-width': 2,
      },
    });
    map.addLayer({
      id: 'alertas-circulo',
      type: 'circle',
      source: 'alertas',
      paint: {
        'circle-radius': ['get', 'radio'],
        'circle-color': ['get', 'color'],
        'circle-opacity': 0.92,
        'circle-stroke-color': oscuro ? '#e2edf1' : '#ffffff',
        'circle-stroke-width': 1.2,
      },
    });
    if (this.reducirMovimiento) {
      // Movimiento reducido: halo estático en lugar de los anillos animados
      map.setPaintProperty('pulso-0', 'circle-radius', ['*', ['get', 'radio'], 1.8]);
    }
    this.listo.set(true);
    this.aplicarFiltros(this.visibles(), this.seleccionado());
    if (!this.reducirMovimiento) this.animar();
  }

  private aplicarFiltros(visibles: NivelRiesgo[], sel: string | null): void {
    const map = this.map;
    if (!map?.getLayer('alertas-circulo')) return;
    const porRiesgo: ExpressionSpecification = ['in', ['get', 'riesgo'], ['literal', visibles]];
    map.setFilter('alertas-circulo', porRiesgo);
    // RF-003: anillos solo en riesgo Medio y Alto
    const pulso: FilterSpecification = ['all', porRiesgo, ['in', ['get', 'riesgo'], ['literal', ['Medio', 'Alto']]]];
    for (let i = 0; i < ANILLOS; i++) map.setFilter(`pulso-${i}`, pulso);
    map.setFilter('seleccion', ['all', porRiesgo, ['==', ['get', 'codigo'], sel ?? '']]);
  }

  /** RF-003: 3 anillos desfasados que crecen de 1× a 2,5× y se desvanecen. */
  private animar(): void {
    const paso = (ahora: number) => {
      const map = this.map;
      if (map?.getLayer('pulso-0') && this.listo()) {
        for (let i = 0; i < ANILLOS; i++) {
          const p = ((ahora % PERIODO_PULSO_MS) / PERIODO_PULSO_MS + i / ANILLOS) % 1;
          map.setPaintProperty(`pulso-${i}`, 'circle-radius', ['*', ['get', 'radio'], 1 + 1.5 * p]);
          map.setPaintProperty(`pulso-${i}`, 'circle-stroke-opacity', 0.55 * (1 - p));
        }
      }
      this.animacion = requestAnimationFrame(paso);
    };
    cancelAnimationFrame(this.animacion);
    this.animacion = requestAnimationFrame(paso);
  }

  private registrarEventos(): void {
    const map = this.map!;
    const { Popup } = this.ml!;
    map.setMissingStyleImageResolver((id) => {
      if (id !== 'circle-11' || map.hasImage(id)) return;
      // Algunos estilos de OpenFreeMap referencian este símbolo sin incluirlo en el sprite.
      const lienzo = document.createElement('canvas');
      lienzo.width = lienzo.height = 12;
      const contexto = lienzo.getContext('2d');
      if (!contexto) return;
      contexto.fillStyle = this.temaAplicado === 'dark' ? '#a9bdc4' : '#4b6270';
      contexto.beginPath();
      contexto.arc(6, 6, 2.5, 0, Math.PI * 2);
      contexto.fill();
      map.addImage(id, contexto.getImageData(0, 0, 12, 12));
    });
    // Un solo listener por evento, registrado una vez (antipatrón P3 de la V1: listeners duplicados)
    map.on('mouseenter', 'alertas-circulo', () => (map.getCanvas().style.cursor = 'pointer'));
    map.on('mouseleave', 'alertas-circulo', () => (map.getCanvas().style.cursor = ''));
    map.on('click', 'alertas-circulo', (e) => {
      const f = e.features?.[0];
      if (!f) return;
      const p = f.properties as { codigo: string; nombre: string; ciudad: string; estado: string; riesgo: NivelRiesgo };
      const cont = document.createElement('div');
      cont.className = 'popup';
      // Se construye con textContent (sin HTML sin escapar: corrige el XSS de la V1)
      const filas: Array<[string, string]> = [
        ['Código', p.codigo],
        ['Ciudad', p.ciudad || '—'],
        ['Estado', p.estado || '—'],
        ['Riesgo', p.riesgo],
      ];
      const h = document.createElement('strong');
      h.textContent = p.nombre;
      cont.appendChild(h);
      for (const [k, v] of filas) {
        const div = document.createElement('div');
        div.style.fontSize = '0.8rem';
        div.textContent = `${k}: ${v}`;
        cont.appendChild(div);
      }
      this.popup?.remove();
      this.popup = new Popup({ closeButton: true, focusAfterOpen: false, maxWidth: '260px' })
        .setLngLat((f.geometry as Point).coordinates as [number, number])
        .setDOMContent(cont)
        .addTo(map);
      this.seleccionar.emit(p.codigo);
    });
  }
}
