import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { Feature, FeatureCollection, Point } from 'geojson';
import type { ExpressionSpecification, GeoJSONSource, Map as MlMap, StyleSpecification } from 'maplibre-gl';
import { AlertasApiService } from '../../../core/api/alertas-api.service';
import { estiloMarcador, radioPixeles } from '../../../core/domain/risk';
import { DependenciaMapa, GeoJsonFeatureCollection, NivelRiesgo } from '../../../core/models/api.models';
import { Tema } from '../../../core/ui/theme.service';
import { RiskBadge } from '../../../shared/ui/risk-badge';
import { RiskSummary } from '../risk-summary';

/** Colores únicos del sistema de diseño (la clasificación sale de nivel_info, como en la V1). */
export const COLOR_RIESGO: Record<NivelRiesgo, string> = { Alto: '#dc2626', Medio: '#f59e0b', Bajo: '#16a34a' };
export const SIMBOLOS_RIESGO: Record<NivelRiesgo, string> = { Alto: '▲', Medio: '◆', Bajo: '●' };

const ESTILOS: Record<Tema, string> = {
  dark: 'https://tiles.openfreemap.org/styles/dark',
  light: 'https://tiles.openfreemap.org/styles/positron',
};
const CENTRO_PERU: [number, number] = [-75, -9.5];
const ZOOM_INICIAL = 5;
const LIMITES_PERU: [[number, number], [number, number]] = [[-81.6, -18.5], [-68.5, 0]];
const ANILLOS = 3;
const ONDAS = {
  Alto: { periodo: 2800, anillos: 3, alcance: 1.25, opacidad: .66 },
  Medio: { periodo: 4000, anillos: 2, alcance: .86, opacidad: .49 },
  Bajo: { periodo: 6000, anillos: 1, alcance: .55, opacidad: .34 },
};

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
        fase: Array.from(d.codigo).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 101, 0) / 101,
        total: d.alertas.total,
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

@Component({
  selector: 'ma-map-view',
  imports: [RiskBadge, RiskSummary],
  host: { '(document:keydown.escape)': 'ocultarFicha()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #mapa class="mapa" role="region" aria-label="Mapa de puestos de control con anomalías. Use la búsqueda o la lista de alertas para seleccionar con teclado."></div>
    @if (ficha(); as f) {
      <aside class="ficha" role="tooltip" [style.left.px]="f.x" [style.top.px]="f.y" [class.ficha--izquierda]="f.izquierda">
        <div class="ficha__meta"><ma-risk-badge [riesgo]="f.riesgo" /><span>Puesto {{ f.puesto.codigo }}</span></div>
        <strong>{{ f.puesto.nombre }}</strong>
        @if (f.puesto.ciudad) { <p>{{ f.puesto.ciudad }}</p> }
        @if (f.puesto.estado && f.puesto.estado !== f.puesto.ciudad) { <p>{{ f.puesto.estado }}</p> }
        <ma-risk-summary [puesto]="f.puesto" />
      </aside>
    }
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
    .ficha {
      position: absolute; z-index: 3; width: min(250px, calc(100% - 24px)); pointer-events: none;
      padding: 10px 12px; border: 1px solid var(--border); border-left: 3px solid var(--accent);
      border-radius: var(--radius-md); background: var(--surface); color: var(--text); box-shadow: var(--shadow);
      transform: translateX(12px); animation: ficha-aparece 150ms ease-out;
    }
    .ficha--izquierda { transform: translateX(calc(-100% - 12px)); }
    .ficha__meta { display: flex; align-items: center; justify-content: space-between; gap: 5px; margin-bottom: 5px; color: var(--text-muted); font-size: var(--fs-xs); }
    .ficha p { font-size: var(--fs-xs); color: var(--text-muted); margin: 0 0 5px; }
    @keyframes ficha-aparece { from { opacity: 0; } }
    @media (prefers-reduced-motion: reduce) { .ficha { animation: none; } }
    .aviso { position: absolute; inset: auto 16px 16px 16px; z-index: 2; }
    .respaldo { position: absolute; left: 50%; bottom: 40px; transform: translateX(-50%); z-index: 2; }
  `,
})
export class MapView {
  readonly dependencias = input.required<DependenciaMapa[]>();
  readonly visibles = input.required<NivelRiesgo[]>();
  readonly seleccionado = input<string | null>(null);
  readonly tema = input<Tema>('dark');
  readonly pausarOndas = input(false);
  readonly movimientoReducido = output<boolean>();
  readonly seleccionar = output<string>();
  readonly interaccion = output<boolean>();

  protected readonly sinWebGL = signal(false);
  protected readonly basemapRespaldo = signal(false);

  private readonly api = inject(AlertasApiService);
  private readonly contenedor = viewChild.required<ElementRef<HTMLDivElement>>('mapa');
  private map: MlMap | null = null;
  private ml: typeof import('maplibre-gl') | null = null;
  private departamentos: GeoJsonFeatureCollection | null = null;
  private temaAplicado: Tema | null = null;
  private animacion = 0;
  private anchoVisible = 0;
  private observador?: ResizeObserver;
  private readonly ancla = signal<{ codigo: string; x: number; y: number; izquierda: boolean } | null>(null);
  private sobreCodigo: string | null = null;
  private esperaFicha?: ReturnType<typeof setTimeout>;
  protected readonly ficha = computed(() => {
    const ancla = this.ancla();
    if (!ancla || this.seleccionado() === ancla.codigo) return null;
    const puesto = this.dependencias().find((d) => d.codigo === ancla.codigo);
    const riesgo = puesto && estiloMarcador(puesto)?.nivelRiesgo;
    return puesto && riesgo && this.visibles().includes(riesgo) ? { ...ancla, puesto, riesgo } : null;
  });
  private readonly destroyRef = inject(DestroyRef);
  private readonly listo = signal(false);
  private readonly preferenciaMovimiento = matchMedia('(prefers-reduced-motion: reduce)');
  private readonly reducirMovimiento = signal(this.preferenciaMovimiento.matches);
  private readonly actualizarMovimiento = () => {
    this.reducirMovimiento.set(this.preferenciaMovimiento.matches);
    this.movimientoReducido.emit(this.reducirMovimiento());
  };
  private readonly actualizarVisibilidad = () => this.sincronizarOndas();

  constructor() {
    afterNextRender(() => void this.iniciar());
    this.preferenciaMovimiento.addEventListener('change', this.actualizarMovimiento);
    document.addEventListener('visibilitychange', this.actualizarVisibilidad);
    this.destroyRef.onDestroy(() => {
      this.preferenciaMovimiento.removeEventListener('change', this.actualizarMovimiento);
      document.removeEventListener('visibilitychange', this.actualizarVisibilidad);
      cancelAnimationFrame(this.animacion);
      clearTimeout(this.esperaFicha);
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
      this.aplicarFiltros(visibles, sel);
    });
    effect(() => {
      const tema = this.tema();
      if (this.listo() && tema !== this.temaAplicado) void this.cargarEstilo(tema);
    });
    effect(() => {
      if (this.listo()) this.sincronizarOndas();
    });
  }

  /** Centra el mapa en un puesto (lista rotativa RF-004). */
  volarA(codigo: string, acercar = true): void {
    const d = this.dependencias().find((x) => x.codigo === codigo);
    if (!d?.coordenadas || !this.map) return;
    this.ocultarFicha();
    this.map.resize();
    this.map.flyTo({
      center: d.coordenadas,
      zoom: acercar ? Math.max(this.map.getZoom(), 8) : this.map.getZoom(),
      essential: true,
      duration: this.reducirMovimiento() ? 0 : 950,
    });
  }

  encuadreActual() {
    const mapa = this.map;
    if (!mapa) return undefined;
    return { center: mapa.getCenter(), zoom: mapa.getZoom(), bearing: mapa.getBearing(), pitch: mapa.getPitch() };
  }

  restaurarEncuadre(encuadre: NonNullable<ReturnType<MapView['encuadreActual']>>): void {
    this.map?.stop();
    this.map?.resize();
    this.map?.jumpTo(encuadre);
  }

  encuadrarPeru(): void {
    if (!this.map) return;
    this.ocultarFicha();
    this.map.resize();
    const movil = matchMedia('(max-width: 767px)').matches;
    this.map.fitBounds(LIMITES_PERU, {
      padding: { top: movil ? 12 : 20, bottom: 37, left: 23, right: 44 },
      maxZoom: 6.5,
      duration: 0,
    });
  }

  /** Recalcula el tamaño cuando cambia el ancho del panel. */
  redimensionar(): void {
    if (this.contenedor().nativeElement.clientWidth) this.map?.resize();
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
      this.observador = new ResizeObserver(([entry]) => {
        const ancho = entry.contentRect.width;
        if (Boolean(ancho) !== Boolean(this.anchoVisible)) {
          this.anchoVisible = ancho;
          this.sincronizarOndas();
        }
        this.redimensionar();
      });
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
          'circle-stroke-opacity': 0,
          'circle-stroke-opacity-transition': { duration: 0, delay: 0 },
          'circle-radius-transition': { duration: 0, delay: 0 },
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
    for (const [nivel, glifo] of Object.entries(SIMBOLOS_RIESGO)) {
      const lienzo = document.createElement('canvas');
      lienzo.width = lienzo.height = 24;
      const ctx = lienzo.getContext('2d')!;
      ctx.font = 'bold 20px system-ui';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = nivel === 'Medio' ? '#172331' : '#ffffff';
      ctx.fillText(glifo, 12, 12);
      map.addImage('simbolo-' + nivel, ctx.getImageData(0, 0, 24, 24), { pixelRatio: 2 });
    }
    map.addLayer({
      id: 'simbolos-riesgo', type: 'symbol', source: 'alertas',
      layout: { 'icon-image': ['concat', 'simbolo-', ['get', 'riesgo']], 'icon-allow-overlap': true, 'icon-ignore-placement': true },
    });
    this.listo.set(true);
    this.aplicarFiltros(this.visibles(), this.seleccionado());
    this.sincronizarOndas();
  }

  private aplicarFiltros(visibles: NivelRiesgo[], sel: string | null): void {
    const map = this.map;
    if (!map?.getLayer('alertas-circulo')) return;
    const porRiesgo: ExpressionSpecification = ['in', ['get', 'riesgo'], ['literal', visibles]];
    map.setFilter('alertas-circulo', porRiesgo);
    map.setFilter('simbolos-riesgo', porRiesgo);
    for (let i = 0; i < ANILLOS; i++) map.setFilter(`pulso-${i}`, porRiesgo);
    map.setFilter('seleccion', ['all', porRiesgo, ['==', ['get', 'codigo'], sel ?? '']]);
  }

  private sincronizarOndas(): void {
    const estaticas = this.pausarOndas() || this.reducirMovimiento();
    cancelAnimationFrame(this.animacion);
    const map = this.map;
    if (!map?.getLayer('pulso-0') || !this.listo() || !this.anchoVisible || document.hidden) return;
    if (estaticas) {
      map.setPaintProperty('pulso-0', 'circle-radius', ['+', ['get', 'radio'], 4]);
      map.setPaintProperty('pulso-0', 'circle-stroke-opacity', .55);
      for (let i = 1; i < ANILLOS; i++) map.setPaintProperty(`pulso-${i}`, 'circle-stroke-opacity', 0);
      return;
    }
    let ultimo = -Infinity;
    const paso = (ahora: number) => {
      if (!map.getLayer('pulso-0') || !this.listo()) return;
      if (ahora - ultimo >= 33) {
        ultimo = ahora;
        for (let i = 0; i < ANILLOS; i++) {
          const perfil = (onda: typeof ONDAS.Alto): { radio: ExpressionSpecification | number; opacidad: ExpressionSpecification | number } => {
            if (i >= onda.anillos) return { radio: 1, opacidad: 0 };
            const tiempo: ExpressionSpecification = ['%', ['+', ahora % onda.periodo, ['*', ['get', 'fase'], onda.periodo]], onda.periodo];
            const progreso: ExpressionSpecification = ['/', ['-', tiempo, i * 240], 1240];
            return {
              radio: ['+', 1, ['*', ['min', 1, ['max', 0, progreso]], onda.alcance]],
              opacidad: ['interpolate', ['linear'], progreso, -.01, 0, .07, onda.opacidad, 1, 0],
            };
          };
          const alto = perfil(ONDAS.Alto);
          const medio = perfil(ONDAS.Medio);
          const bajo = perfil(ONDAS.Bajo);
          const radio: ExpressionSpecification = ['match', ['get', 'riesgo'], 'Alto', alto.radio, 'Medio', medio.radio, 'Bajo', bajo.radio, 1];
          const opacidad: ExpressionSpecification = ['match', ['get', 'riesgo'], 'Alto', alto.opacidad, 'Medio', medio.opacidad, 'Bajo', bajo.opacidad, 0];
          map.setPaintProperty(`pulso-${i}`, 'circle-radius', ['*', ['get', 'radio'], radio]);
          map.setPaintProperty(`pulso-${i}`, 'circle-stroke-opacity', opacidad);
        }
      }
      this.animacion = requestAnimationFrame(paso);
    };
    this.animacion = requestAnimationFrame(paso);
  }

  private registrarEventos(): void {
    const map = this.map!;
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
    map.on('movestart', () => {
      this.ocultarFicha();
      this.sobreCodigo = null;
      this.interaccion.emit(true);
    });
    map.on('moveend', () => this.interaccion.emit(false));
    map.on('mousemove', 'alertas-circulo', (e) => {
      map.getCanvas().style.cursor = 'pointer';
      const f = e.features?.[0];
      const codigo = f?.properties['codigo'] as string | undefined;
      if (!f || !codigo || codigo === this.sobreCodigo || map.isMoving() || !matchMedia('(hover: hover)').matches) return;
      this.ocultarFicha();
      this.sobreCodigo = codigo;
      const coordenadas = (f.geometry as Point).coordinates as [number, number];
      this.esperaFicha = setTimeout(() => {
        const punto = map.project(coordenadas);
        const canvas = map.getCanvas();
        if (canvas.clientHeight < 150) return;
        const izquierda = punto.x > canvas.clientWidth / 2;
        const ancho = Math.min(250, canvas.clientWidth - 24);
        this.ancla.set({
          codigo,
          x: izquierda ? Math.max(ancho + 20, punto.x) : Math.min(punto.x, canvas.clientWidth - ancho - 20),
          y: Math.max(8, Math.min(punto.y - 38, canvas.clientHeight - 147)),
          izquierda,
        });
      }, 200);
    });
    map.on('mouseleave', 'alertas-circulo', () => {
      map.getCanvas().style.cursor = '';
      this.sobreCodigo = null;
      this.ocultarFicha();
    });
    map.on('click', 'alertas-circulo', (e) => {
      const codigo = e.features?.[0]?.properties['codigo'] as string | undefined;
      this.ocultarFicha();
      if (codigo) this.seleccionar.emit(codigo);
    });
  }

  protected ocultarFicha(): void {
    clearTimeout(this.esperaFicha);
    this.ancla.set(null);
  }
}
