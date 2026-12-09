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
  untracked,
  viewChild,
} from '@angular/core';
import type { Feature, FeatureCollection, Point } from 'geojson';
import type { ExpressionSpecification, GeoJSONSource, Map as MlMap, StyleSpecification } from 'maplibre-gl';
import { AlertasApiService } from '../../../core/api/alertas-api.service';
import { estiloMarcador } from '../../../core/domain/risk';
import { DependenciaMapa, GeoJsonFeatureCollection, NivelRiesgo } from '../../../core/models/api.models';
import { Tema } from '../../../core/ui/theme.service';
import { RiskBadge } from '../../../shared/ui/risk-badge';
import { RiskSummary } from '../risk-summary';

/** Colores únicos del sistema de diseño (la clasificación sale de nivel_info, como en la V1). */
export const COLOR_RIESGO: Record<NivelRiesgo, string> = { Alto: '#dc2626', Medio: '#f59e0b', Bajo: '#16a34a' };

const ESTILOS: Record<Tema, string> = {
  dark: 'https://tiles.openfreemap.org/styles/dark',
  light: 'https://tiles.openfreemap.org/styles/positron',
};
const CENTRO_PERU: [number, number] = [-75, -9.5];
const ZOOM_INICIAL = 5;
const LIMITES_PERU: [[number, number], [number, number]] = [[-81.6, -18.5], [-68.5, 0]];
const ANILLOS = 3;
export const MARCADORES = {
  Alto: { prioridad: 3, radio: 10, halo: 4, opacidadHalo: .22, periodo: 2800, duracion: 1050, anillos: 3, alcance: 17, opacidad: .54, trazo: 1.5 },
  Medio: { prioridad: 2, radio: 7, halo: 3, opacidadHalo: .15, periodo: 4200, duracion: 1250, anillos: 2, alcance: 10, opacidad: .38, trazo: 1.15 },
  Bajo: { prioridad: 1, radio: 4.5, halo: 2, opacidadHalo: .08, periodo: 6200, duracion: 1450, anillos: 1, alcance: 5, opacidad: .24, trazo: .9 },
};
type PuestoProyectado = { codigo: string; nombre: string; riesgo: NivelRiesgo; x: number; y: number };
type GrupoPuestos = { principal: PuestoProyectado; puestos: PuestoProyectado[]; x: number; y: number; panelX: number; panelY: number };
type PropiedadesMarcador = { codigo: string; nombre: string; riesgo: NivelRiesgo; radio: number; color: string; halo: number; opacidadHalo: number; trazo: number; fase: number; orden: number };

function distancia(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/** Estilo local (sin red) usado si el basemap externo no responde. */
function estiloRespaldo(tema: Tema): StyleSpecification {
  return {
    version: 8,
    sources: {},
    layers: [{ id: 'fondo', type: 'background', paint: { 'background-color': tema === 'dark' ? '#0b1220' : '#dfe7f1' } }],
  };
}

/** Convierte las dependencias en GeoJSON con las propiedades que usan las capas. */
export function aGeoJson(deps: DependenciaMapa[]): FeatureCollection<Point, PropiedadesMarcador> {
  const features: Feature<Point, PropiedadesMarcador>[] = [];
  const ordenados = [...deps].sort((a, b) => b.codigo.localeCompare(a.codigo, 'es', { numeric: true }));
  for (const [indice, d] of ordenados.entries()) {
    const estilo = estiloMarcador(d);
    if (!estilo || !d.coordenadas) continue;
    const perfil = MARCADORES[estilo.nivelRiesgo];
    features.push({
      type: 'Feature',
      geometry: { type: 'Point', coordinates: d.coordenadas },
      properties: {
        codigo: d.codigo,
        nombre: d.nombre,
        riesgo: estilo.nivelRiesgo,
        color: COLOR_RIESGO[estilo.nivelRiesgo],
        radio: perfil.radio,
        halo: perfil.halo,
        opacidadHalo: perfil.opacidadHalo,
        trazo: perfil.trazo,
        orden: perfil.prioridad * ordenados.length + indice,
        fase: Array.from(d.codigo).reduce((hash, char) => (hash * 31 + char.charCodeAt(0)) % 101, 0) / 101,
      },
    });
  }
  return { type: 'FeatureCollection', features };
}

@Component({
  selector: 'ma-map-view',
  imports: [RiskBadge, RiskSummary],
  host: { '(document:keydown.escape)': 'cerrarSelector(); ocultarFicha()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #mapa class="mapa" role="region" aria-label="Mapa de puestos de control con anomalías. Use la búsqueda o la lista de alertas para seleccionar con teclado."></div>
    @for (grupo of grupos(); track grupo.principal.codigo) {
      <button type="button" class="grupo" [attr.id]="'grupo-puestos-' + grupo.principal.codigo"
        [style.left.px]="grupo.x" [style.top.px]="grupo.y"
        [attr.aria-label]="grupo.puestos.length + ' puestos cercanos a ' + grupo.principal.nombre"
        [attr.aria-expanded]="selector()?.principal?.codigo === grupo.principal.codigo"
        (click)="abrirSelector(grupo)">+{{ grupo.puestos.length - 1 }}</button>
    }
    @if (selector(); as grupo) {
      <section class="selector-puestos" aria-label="Puestos superpuestos" [style.left.px]="grupo.panelX" [style.top.px]="grupo.panelY">
        <header><strong>Puestos superpuestos</strong>
          <button #cerrarGrupo type="button" class="btn btn--sm" aria-label="Cerrar selector de puestos" (click)="cerrarSelector()">×</button>
        </header>
        <ul>
          @for (puesto of grupo.puestos; track puesto.codigo) {
            <li><button type="button" (click)="elegirPuesto(puesto.codigo)">
              <span>{{ puesto.nombre }} <small>· {{ puesto.codigo }}</small></span><ma-risk-badge [riesgo]="puesto.riesgo" />
            </button></li>
          }
        </ul>
      </section>
    }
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
    .grupo {
      position: absolute; z-index: 3; transform: translate(-50%, -50%); border: 1px solid var(--border);
      background: var(--surface); color: var(--text); border-radius: 999px; padding: 2px 5px;
      min-width: 23px; min-height: 22px; font-size: var(--fs-xs); font-weight: 700; cursor: pointer;
      line-height: 1; box-shadow: 0 1px 4px rgb(0 0 0 / .25);
    }
    .grupo:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .selector-puestos {
      position: absolute; z-index: 4; transform: translateX(-50%);
      width: min(280px, calc(100% - 24px)); max-height: min(272px, calc(100% - 24px)); display: flex; flex-direction: column;
      border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--surface); box-shadow: var(--shadow);
      color: var(--text); font-size: var(--fs-sm);
    }
    .selector-puestos header { display: flex; justify-content: space-between; align-items: center; padding: 5px 8px 5px 12px; }
    .selector-puestos ul { list-style: none; margin: 0; padding: 0; overflow: auto; }
    .selector-puestos li button {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      width: 100%; padding: 8px 12px; text-align: left; font: inherit; color: inherit;
      background: transparent; border: 0; border-top: 1px solid var(--border); cursor: pointer;
    }
    .selector-puestos li button:hover, .selector-puestos li button:focus-visible { background: var(--accent-soft); outline-offset: -2px; }
    .selector-puestos small { color: var(--text-muted); }
    @media (pointer: coarse) { .selector-puestos li button { min-height: 44px; } }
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
  private readonly cerrarGrupo = viewChild<ElementRef<HTMLButtonElement>>('cerrarGrupo');
  private readonly datosMapa = computed(() => aGeoJson(this.dependencias()));
  protected readonly grupos = signal<GrupoPuestos[]>([]);
  private readonly grupoAbierto = signal<string | null>(null);
  protected readonly selector = computed(() => this.grupos().find(g => g.principal.codigo === this.grupoAbierto()));
  private proyectados: PuestoProyectado[] = [];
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
      const datos = this.datosMapa();
      if (!this.listo()) return;
      (this.map?.getSource('alertas') as GeoJSONSource | undefined)?.setData(datos);
    });
    effect(() => {
      const datos = this.datosMapa();
      const visibles = this.visibles();
      if (!this.listo()) return;
      untracked(() => this.actualizarDensidad(datos, visibles));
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
      this.map.addControl(new FullscreenControl({ container: this.contenedor().nativeElement.parentElement! }), 'top-right');
      this.map.addControl(new ScaleControl({ unit: 'metric' }), 'bottom-right');
      this.map.addControl(new AttributionControl({ compact: true }), 'bottom-right');
      // Cada carga de estilo (inicial o cambio de tema) vuelve a instalar las capas propias
      this.map.on('style.load', () => this.instalarCapas());
      this.registrarEventos();
      this.observador = new ResizeObserver(([entry]) => {
        const visible = Boolean(this.anchoVisible);
        this.anchoVisible = entry.contentRect.width;
        if (visible !== Boolean(this.anchoVisible)) this.sincronizarOndas();
        this.redimensionar();
        this.actualizarDensidad();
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
    map.addSource('alertas', { type: 'geojson', data: this.datosMapa() });
    map.addLayer({
      id: 'halos-riesgo', type: 'circle', source: 'alertas',
      paint: {
        'circle-radius': ['+', ['get', 'radio'], ['get', 'halo']],
        'circle-color': ['get', 'color'],
        'circle-opacity': ['get', 'opacidadHalo'],
        'circle-blur': .48,
      },
    });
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
          'circle-stroke-width': ['get', 'trazo'],
          'circle-stroke-opacity': 0,
          'circle-stroke-opacity-transition': { duration: 0, delay: 0 },
          'circle-radius-transition': { duration: 0, delay: 0 },
        },
      });
    }
    map.addLayer({
      id: 'alertas-circulo',
      type: 'circle',
      source: 'alertas',
      layout: { 'circle-sort-key': ['get', 'orden'] },
      paint: {
        'circle-radius': ['get', 'radio'],
        'circle-color': ['get', 'color'],
        'circle-stroke-color': oscuro ? '#0c1921' : '#293843',
        'circle-stroke-opacity': oscuro ? .85 : .66,
        'circle-stroke-width': .75,
      },
    });
    map.addLayer({
      id: 'seleccion', type: 'circle', source: 'alertas',
      paint: {
        'circle-radius': ['+', ['get', 'radio'], 3],
        'circle-opacity': 0,
        'circle-stroke-color': oscuro ? '#e9f6fb' : '#182c39',
        'circle-stroke-width': 1.5,
      },
    });
    this.listo.set(true);
    this.aplicarFiltros(this.visibles(), this.seleccionado());
    this.actualizarDensidad();
    this.sincronizarOndas();
  }

  private aplicarFiltros(visibles: NivelRiesgo[], sel: string | null): void {
    const map = this.map;
    if (!map?.getLayer('alertas-circulo')) return;
    const porRiesgo: ExpressionSpecification = ['in', ['get', 'riesgo'], ['literal', visibles]];
    map.setFilter('alertas-circulo', porRiesgo);
    map.setFilter('halos-riesgo', porRiesgo);
    map.setFilter('seleccion', ['all', porRiesgo, ['==', ['get', 'codigo'], sel ?? '']]);
  }

  private actualizarDensidad(datos = this.datosMapa(), visibles = this.visibles()): void {
    const map = this.map;
    if (!map?.getLayer('alertas-circulo') || !this.listo() || map.isMoving()) return;
    const { clientWidth: ancho, clientHeight: alto } = map.getCanvas();
    const escala = .75 + .25 * Math.min(1, Math.max(0, (map.getZoom() - 6) / 2));
    const puntos: PuestoProyectado[] = [];
    const grupos: PuestoProyectado[][] = [];
    const animados: PuestoProyectado[] = [];
    const alcance = (p: PuestoProyectado) => {
      const perfil = MARCADORES[p.riesgo];
      return perfil.radio + perfil.alcance * escala + perfil.trazo / 2;
    };
    for (const f of [...datos.features].sort((a, b) => b.properties.orden - a.properties.orden)) {
      const { codigo, nombre, riesgo, radio } = f.properties;
      if (!visibles.includes(riesgo) || !ancho || !alto) continue;
      const { x, y } = map.project(f.geometry.coordinates as [number, number]);
      const p = { codigo, nombre, riesgo, x, y };
      if (x + alcance(p) < 0 || y + alcance(p) < 0 || x - alcance(p) > ancho || y - alcance(p) > alto) continue;
      if (!animados.some(a => distancia(a, p) < alcance(a) + alcance(p))) animados.push(p);
      if (x + radio < 0 || y + radio < 0 || x - radio > ancho || y - radio > alto) continue;
      const cercanos = grupos.filter(g => g.some(a => distancia(a, p) <= radio + MARCADORES[a.riesgo].radio));
      const [primero, ...resto] = cercanos;
      if (primero) {
        for (const g of resto) {
          primero.push(...g);
          grupos.splice(grupos.indexOf(g), 1);
        }
        primero.push(p);
      } else grupos.push([p]);
      puntos.push(p);
    }
    this.proyectados = puntos;
    this.grupos.set(grupos.filter(g => g.length > 1).map(puestos => {
      const principal = puestos[0];
      const margen = Math.min(150, ancho / 2);
      const lateral = principal.x + (principal.x < ancho / 2 ? 165 : -165);
      return {
        principal, puestos: puestos.sort((a, b) => puntos.indexOf(a) - puntos.indexOf(b)),
        x: Math.max(13, Math.min(ancho - 13, principal.x + (principal.x >= ancho - 96 ? -17 : 17))),
        y: Math.max(13, Math.min(alto - 13, principal.y - 11)),
        panelX: Math.max(margen, Math.min(ancho - margen, lateral)),
        panelY: Math.max(8, Math.min(alto - 284, principal.y - 32)),
      };
    }));
    if (this.grupoAbierto() && !this.selector()) this.cerrarSelector(false);
    const activos = animados.map(p => p.codigo);
    for (let i = 0; i < ANILLOS; i++) map.setFilter(`pulso-${i}`, ['in', ['get', 'codigo'], ['literal', activos]]);
  }

  private sincronizarOndas(): void {
    const estaticas = this.pausarOndas() || this.reducirMovimiento();
    cancelAnimationFrame(this.animacion);
    const map = this.map;
    if (!map?.getLayer('pulso-0') || !this.listo() || !this.anchoVisible || document.hidden) return;
    if (estaticas || map.isMoving()) {
      for (let i = 0; i < ANILLOS; i++) map.setPaintProperty(`pulso-${i}`, 'circle-stroke-opacity', 0);
      return;
    }
    const escala = .75 + .25 * Math.min(1, Math.max(0, (map.getZoom() - 6) / 2));
    let ultimo = -Infinity;
    const paso = (ahora: number) => {
      if (!map.getLayer('pulso-0') || !this.listo()) return;
      if (ahora - ultimo >= 1000 / 30) {
        ultimo = ahora;
        for (let i = 0; i < ANILLOS; i++) {
          const perfil = (onda: typeof MARCADORES.Alto): { radio: ExpressionSpecification | number; opacidad: ExpressionSpecification | number } => {
            if (i >= onda.anillos) return { radio: 0, opacidad: 0 };
            const tiempo: ExpressionSpecification = ['%', ['+', ahora % onda.periodo, ['*', ['get', 'fase'], onda.periodo]], onda.periodo];
            const progreso: ExpressionSpecification = ['/', ['-', tiempo, i * 220], onda.duracion];
            return {
              radio: ['*', onda.alcance * escala, ['-', 1, ['^', ['-', 1, ['min', 1, ['max', 0, progreso]]], 2]]],
              opacidad: ['interpolate', ['linear'], progreso, 0, 0, .12, onda.opacidad, .45, onda.opacidad * .6, 1, 0],
            };
          };
          const alto = perfil(MARCADORES.Alto);
          const medio = perfil(MARCADORES.Medio);
          const bajo = perfil(MARCADORES.Bajo);
          const radio: ExpressionSpecification = ['match', ['get', 'riesgo'], 'Alto', alto.radio, 'Medio', medio.radio, 'Bajo', bajo.radio, 0];
          const opacidad: ExpressionSpecification = ['match', ['get', 'riesgo'], 'Alto', alto.opacidad, 'Medio', medio.opacidad, 'Bajo', bajo.opacidad, 0];
          map.setPaintProperty(`pulso-${i}`, 'circle-radius', ['+', ['get', 'radio'], radio]);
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
      this.cerrarSelector(false);
      this.sobreCodigo = null;
      this.grupos.set([]);
      this.sincronizarOndas();
      this.interaccion.emit(true);
    });
    map.on('moveend', () => {
      this.actualizarDensidad();
      this.sincronizarOndas();
      this.interaccion.emit(false);
    });
    map.on('mousemove', 'alertas-circulo', (e) => {
      map.getCanvas().style.cursor = 'pointer';
      const f = e.features?.[0];
      const codigo = f?.properties['codigo'] as string | undefined;
      if (!f || !codigo || codigo === this.sobreCodigo || map.isMoving() || this.selector() || !matchMedia('(hover: hover)').matches) return;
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
    map.on('click', (e) => {
      if (map.isMoving()) return;
      this.ocultarFicha();
      const impactos = this.proyectados.filter(p => distancia(p, e.point) <= MARCADORES[p.riesgo].radio + .75);
      if (impactos.length > 1) {
        const grupo = this.grupos().find(g => g.puestos.includes(impactos[0]));
        if (grupo) {
          this.abrirSelector(grupo);
          return;
        }
      }
      const tolerancia = matchMedia('(pointer: coarse)').matches ? 22 : 10;
      const cercano = impactos[0] ?? this.proyectados
        .filter(p => distancia(p, e.point) <= tolerancia)
        .sort((a, b) => distancia(a, e.point) - distancia(b, e.point))[0];
      this.cerrarSelector(false);
      if (cercano) this.seleccionar.emit(cercano.codigo);
    });
  }

  protected abrirSelector(grupo: GrupoPuestos): void {
    this.ocultarFicha();
    this.sobreCodigo = null;
    this.grupoAbierto.set(grupo.principal.codigo);
    requestAnimationFrame(() => this.cerrarGrupo()?.nativeElement.focus());
  }

  protected cerrarSelector(devolverFoco = true): void {
    const codigo = this.grupoAbierto();
    if (!codigo) return;
    this.grupoAbierto.set(null);
    if (devolverFoco) document.getElementById('grupo-puestos-' + codigo)?.focus();
  }

  protected elegirPuesto(codigo: string): void {
    this.cerrarSelector();
    this.seleccionar.emit(codigo);
  }

  protected ocultarFicha(): void {
    clearTimeout(this.esperaFicha);
    this.ancla.set(null);
  }
}
