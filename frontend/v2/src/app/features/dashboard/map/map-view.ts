import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  NgZone,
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
import { MotionService, MOVIMIENTO, suavizarSalida } from '../../../core/ui/motion';
import { Tema } from '../../../core/ui/theme.service';
import { RiskBadge } from '../../../shared/ui/risk-badge';
import { RiskSummary } from '../risk-summary';
import { degradadoNucleo, MARCADORES, NIVELES_MARCADOR, registrarTexturasRiesgo } from './risk-marker';

const ESTILOS: Record<Tema, string> = {
  dark: 'https://tiles.openfreemap.org/styles/dark',
  light: 'https://tiles.openfreemap.org/styles/positron',
};
const CENTRO_PERU: [number, number] = [-75, -9.5];
const ZOOM_INICIAL = 5;
const LIMITES_PERU: [[number, number], [number, number]] = [[-81.6, -18.5], [-68.5, 0]];
const ECO_MS = 450;
const ANILLOS = Math.max(...Object.values(MARCADORES).map(p => p.anillos));
type PuestoProyectado = { codigo: string; nombre: string; riesgo: NivelRiesgo; x: number; y: number };
type GrupoPuestos = { principal: PuestoProyectado; puestos: PuestoProyectado[]; conteos: Record<NivelRiesgo, number>; x: number; y: number; panelX: number; panelY: number };
type PropiedadesMarcador = { codigo: string; nombre: string; riesgo: NivelRiesgo; radio: number; onda: string; radioEstatico: number; anillo: number; fase: number; orden: number };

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
        radio: perfil.radio,
        onda: perfil.onda,
        radioEstatico: perfil.radioEstatico,
        anillo: perfil.anillo,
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
        [attr.aria-label]="grupo.puestos.length + ' puestos cercanos a ' + grupo.principal.nombre + ' · Riesgo máximo ' + grupo.principal.riesgo"
        [title]="grupo.puestos.length + ' puestos superpuestos · Riesgo máximo ' + grupo.principal.riesgo"
        [attr.aria-expanded]="selector()?.principal?.codigo === grupo.principal.codigo"
        (click)="abrirSelector(grupo)">+{{ grupo.puestos.length - 1 }}</button>
    }
    @if (selector(); as grupo) {
      <section class="selector-puestos ma-emerge" animate.leave="ma-salida" aria-label="Puestos superpuestos" [style.left.px]="grupo.panelX" [style.top.px]="grupo.panelY">
        <header><strong>{{ grupo.puestos.length }} puestos superpuestos</strong>
          <button #cerrarGrupo type="button" class="btn btn--sm" aria-label="Cerrar selector de puestos" (click)="cerrarSelector()">×</button>
        </header>
        <div class="grupo__resumen" aria-label="Distribución por riesgo">
          @for (nivel of niveles; track nivel) {
            <span><i [style.background]="degradado(nivel)" aria-hidden="true"></i>{{ nivel }} <strong>{{ grupo.conteos[nivel] }}</strong></span>
          }
        </div>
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
      <aside class="ficha" role="tooltip" animate.leave="ficha-salida" [style.left.px]="f.x" [style.top.px]="f.y"
        [style.--ficha-riesgo]="marcadores[f.riesgo].onda" [class.ficha--izquierda]="f.izquierda">
        <header class="ficha__cabecera">
          <i class="ficha__nucleo" [style.background]="degradado(f.riesgo)" aria-hidden="true"></i>
          <div><strong>{{ f.puesto.nombre }}</strong>
            <p>Puesto {{ f.puesto.codigo }} @if (f.puesto.ciudad) { · {{ f.puesto.ciudad }} }</p>
            @if (f.puesto.estado && f.puesto.estado !== f.puesto.ciudad) { <p>{{ f.puesto.estado }}</p> }
          </div>
        </header>
        <div class="ficha__datos">
          <div class="ficha__meta"><span>Riesgo</span><ma-risk-badge [riesgo]="f.riesgo" /></div>
          @if (esIndicador(f.puesto.alertas.indicador_sintetico)) {
            <div class="ficha__meta"><span>Indicador de riesgo</span><strong>{{ f.puesto.alertas.indicador_sintetico }}</strong></div>
          }
          <ma-risk-summary [puesto]="f.puesto" />
        </div>
        @if (fechaActualizacion(); as fecha) { <small class="ficha__fecha">Mapa actualizado · {{ fecha }}</small> }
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
      position: absolute; z-index: 3; transform: translate(-50%, -50%); border: 1px solid #536477;
      background: rgb(16 35 46 / .93); color: #f1f5f9; border-radius: 9px; padding: 2px 6px;
      min-width: 23px; min-height: 22px; font-size: var(--fs-xs); font-weight: 700; cursor: pointer;
      line-height: 1; box-shadow: 0 1px 4px rgb(0 0 0 / .25);
      transition: background var(--transition), border-color var(--transition);
    }
    .grupo:hover { background: rgb(16 35 46); border-color: var(--accent); }
    .grupo:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
    .selector-puestos {
      position: absolute; z-index: 4; transform: translateX(-50%);
      width: min(280px, calc(100% - 24px)); max-height: min(272px, calc(100% - 24px)); display: flex; flex-direction: column;
      border: 1px solid var(--border); border-radius: var(--radius-md); background: var(--surface); box-shadow: var(--shadow);
      color: var(--text); font-size: var(--fs-sm);
    }
    .selector-puestos header { display: flex; justify-content: space-between; align-items: center; padding: 5px 8px 5px 12px; }
    .grupo__resumen { display: flex; flex-wrap: wrap; gap: 4px 10px; padding: 0 12px 8px; color: var(--text-muted); font-size: var(--fs-xs); }
    .grupo__resumen span { display: inline-flex; align-items: center; gap: 4px; }
    .grupo__resumen i { width: 8px; height: 8px; border-radius: 50%; }
    .grupo__resumen strong { color: var(--text); }
    .selector-puestos ul { list-style: none; margin: 0; padding: 0; overflow: auto; }
    .selector-puestos li button {
      display: flex; align-items: center; justify-content: space-between; gap: 8px;
      width: 100%; padding: 8px 12px; text-align: left; font: inherit; color: inherit;
      background: transparent; border: 0; border-top: 1px solid var(--border); cursor: pointer;
      transition: background var(--transition);
    }
    .selector-puestos li button:hover, .selector-puestos li button:focus-visible { background: var(--accent-soft); outline-offset: -2px; }
    .selector-puestos small { color: var(--text-muted); }
    @media (pointer: coarse) { .selector-puestos li button { min-height: 44px; } }
    .ficha {
      position: absolute; z-index: 3; width: min(274px, calc(100% - 32px)); pointer-events: none;
      max-height: calc(100% - 16px); overflow: auto; padding: 14px;
      border: 1px solid var(--border); border-top-color: color-mix(in srgb, var(--ficha-riesgo) 48%, var(--border));
      border-radius: 12px; background: var(--surface); color: var(--text); box-shadow: var(--shadow);
      transform: translateX(15px); animation: ficha-aparece var(--dur-base) var(--ease-out);
    }
    .ficha--izquierda { transform: translateX(calc(-100% - 15px)); }
    .ficha__cabecera { display: flex; gap: 10px; align-items: flex-start; font-size: var(--fs-sm); }
    .ficha__nucleo { width: 18px; height: 18px; flex: 0 0 18px; margin-top: 2px; border-radius: 50%; box-shadow: 0 0 11px color-mix(in srgb, var(--ficha-riesgo) 50%, transparent); }
    .ficha__datos { margin-top: 8px; padding: 7px 8px; background: var(--surface-2); border: 1px solid var(--border); border-radius: 8px; }
    .ficha__meta { display: flex; align-items: center; justify-content: space-between; gap: 5px; margin-bottom: 5px; color: var(--text-muted); font-size: var(--fs-xs); }
    .ficha p, .ficha__fecha { font-size: var(--fs-xs); color: var(--text-muted); margin: 0; }
    .ficha__fecha { display: block; margin-top: 6px; }
    .ficha-salida { animation: ficha-sale var(--dur-fast) var(--ease-in) forwards; }
    @keyframes ficha-aparece { from { opacity: 0; translate: 0 4px; scale: .98; } }
    @keyframes ficha-sale { to { opacity: 0; translate: 0 4px; scale: .98; } }
    @media (prefers-reduced-motion: reduce) { .ficha, .ficha-salida { animation: none; } }
    .aviso { position: absolute; inset: auto 16px 16px 16px; z-index: 2; }
    .respaldo { position: absolute; left: 50%; bottom: 40px; transform: translateX(-50%); z-index: 2; }
  `,
})
export class MapView {
  readonly dependencias = input.required<DependenciaMapa[]>();
  readonly visibles = input.required<NivelRiesgo[]>();
  readonly seleccionado = input<string | null>(null);
  readonly tema = input<Tema>('dark');
  readonly actualizado = input<Date | null>(null);
  readonly pausarOndas = input(false);
  readonly seleccionar = output<string>();
  readonly interaccion = output<boolean>();

  protected readonly sinWebGL = signal(false);
  protected readonly basemapRespaldo = signal(false);

  private readonly api = inject(AlertasApiService);
  private readonly zona = inject(NgZone);
  protected readonly marcadores = MARCADORES;
  protected readonly degradado = degradadoNucleo;
  protected readonly niveles = NIVELES_MARCADOR;
  protected readonly fechaActualizacion = computed(() => this.actualizado()?.toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }));
  protected esIndicador(valor: number | null): boolean { return typeof valor === 'number' && Number.isFinite(valor); }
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
  private amplitudOnda: number | ExpressionSpecification = 1;
  private hayOndas = false;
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
  private readonly reducirMovimiento = inject(MotionService).reducido;
  private readonly actualizarVisibilidad = () => this.sincronizarOndas();
  /** Intensidad global de las ondas (0–1): permite aparecer y apagarse con suavidad. */
  private intensidad = 0;
  private ecoAnimacion = 0;
  private ecoInicio = 0;
  private readonly ecoCodigos = new Set<string>();
  private riesgoPrevio = new Map<string, NivelRiesgo>();

  constructor() {
    afterNextRender(() => void this.iniciar());
    document.addEventListener('visibilitychange', this.actualizarVisibilidad);
    this.destroyRef.onDestroy(() => {
      document.removeEventListener('visibilitychange', this.actualizarVisibilidad);
      cancelAnimationFrame(this.animacion);
      cancelAnimationFrame(this.ecoAnimacion);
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
      const datos = this.datosMapa();
      untracked(() => this.detectarAscensos(datos));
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
    const zoomActual = this.map.getZoom();
    const zoom = acercar ? Math.max(zoomActual, 8) : zoomActual;
    if (this.reducirMovimiento()) {
      this.map.jumpTo({ center: d.coordenadas, zoom });
    } else if (zoomActual >= 8 && this.map.getBounds().contains(d.coordenadas)) {
      // Destino ya visible y cercano: desplazamiento corto en lugar de un vuelo completo
      this.map.easeTo({
        center: d.coordenadas, zoom, essential: true,
        duration: MOVIMIENTO.lento * 2, easing: suavizarSalida,
      });
    } else {
      this.map.flyTo({ center: d.coordenadas, zoom, essential: true, maxDuration: 1400 });
    }
  }

  encuadreActual() {
    const mapa = this.map;
    if (!mapa) return undefined;
    return { center: mapa.getCenter(), zoom: mapa.getZoom(), bearing: mapa.getBearing(), pitch: mapa.getPitch() };
  }

  restaurarEncuadre(encuadre: NonNullable<ReturnType<MapView['encuadreActual']>>): void {
    const map = this.map;
    if (!map) return;
    map.stop();
    map.resize();
    if (this.reducirMovimiento()) map.jumpTo(encuadre);
    else map.easeTo({ ...encuadre, essential: true, duration: MOVIMIENTO.lento * 2, easing: suavizarSalida });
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
    registrarTexturasRiesgo(map);
    map.addLayer({
      id: 'halos-riesgo', type: 'symbol', source: 'alertas',
      layout: {
        'icon-image': ['concat', 'riesgo-halo-', ['get', 'riesgo']],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-pitch-alignment': 'viewport',
        'symbol-sort-key': ['get', 'orden'],
      },
    });
    for (let i = 0; i < ANILLOS; i++) {
      map.addLayer({
        id: `pulso-${i}`,
        type: 'circle',
        source: 'alertas',
        paint: {
          'circle-radius': ['get', 'radio'],
          'circle-opacity': 0,
          'circle-stroke-color': ['get', 'onda'],
          'circle-stroke-width-transition': { duration: 0, delay: 0 },
          'circle-stroke-opacity': 0,
          'circle-stroke-opacity-transition': { duration: 0, delay: 0 },
          'circle-radius-transition': { duration: 0, delay: 0 },
        },
      });
    }
    map.addLayer({
      id: 'anillo-estatico', type: 'circle', source: 'alertas',
      layout: { visibility: 'none' },
      paint: {
        'circle-radius': ['get', 'radioEstatico'],
        'circle-opacity': 0,
        'circle-stroke-color': ['get', 'onda'],
        'circle-stroke-opacity': ['match', ['get', 'riesgo'], 'Alto', .42, 'Medio', .30, .22],
        'circle-stroke-width': ['get', 'anillo'],
      },
    });
    map.addLayer({
      id: 'alertas-nucleo', type: 'symbol', source: 'alertas',
      layout: {
        'icon-image': ['concat', 'riesgo-nucleo-', ['get', 'riesgo']],
        'icon-allow-overlap': true,
        'icon-ignore-placement': true,
        'icon-pitch-alignment': 'viewport',
        'symbol-sort-key': ['get', 'orden'],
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
    // Eco de un solo anillo (confirma un clic o avisa de un aumento de riesgo); sin filtro no dibuja nada
    map.addLayer({
      id: 'eco', type: 'circle', source: 'alertas',
      filter: ['==', ['get', 'codigo'], ''],
      paint: {
        'circle-radius': ['get', 'radioEstatico'],
        'circle-opacity': 0,
        'circle-stroke-color': ['get', 'onda'],
        'circle-stroke-width': 2,
        'circle-stroke-opacity': 0,
      },
    });
    this.listo.set(true);
    this.aplicarFiltros(this.visibles(), this.seleccionado());
    this.actualizarDensidad();
    this.sincronizarOndas();
  }

  private aplicarFiltros(visibles: NivelRiesgo[], sel: string | null): void {
    const map = this.map;
    if (!map?.getLayer('alertas-nucleo')) return;
    const porRiesgo: ExpressionSpecification = ['in', ['get', 'riesgo'], ['literal', visibles]];
    map.setFilter('alertas-nucleo', porRiesgo);
    map.setFilter('seleccion', ['all', porRiesgo, ['==', ['get', 'codigo'], sel ?? '']]);
  }

  private actualizarDensidad(datos = this.datosMapa(), visibles = this.visibles()): void {
    const map = this.map;
    if (!map?.getLayer('alertas-nucleo') || !this.listo() || map.isMoving()) return;
    const { clientWidth: ancho, clientHeight: alto } = map.getCanvas();
    const escala = ancho < 768 ? .8 : 1;
    const puntos: PuestoProyectado[] = [];
    const grupos: PuestoProyectado[][] = [];
    const candidatos: PuestoProyectado[] = [];
    const animados: { punto: PuestoProyectado; alcance: number }[] = [];
    const reducidos: string[] = [];
    const alcance = (p: PuestoProyectado, factor: number) => {
      const perfil = MARCADORES[p.riesgo];
      return perfil.radio + (perfil.radioOnda - perfil.radio) * factor + perfil.trazo / 2;
    };
    for (const f of [...datos.features].sort((a, b) => b.properties.orden - a.properties.orden)) {
      const { codigo, nombre, riesgo, radio } = f.properties;
      if (!visibles.includes(riesgo) || !ancho || !alto) continue;
      const { x, y } = map.project(f.geometry.coordinates as [number, number]);
      const p = { codigo, nombre, riesgo, x, y };
      const margen = alcance(p, escala);
      if (x + margen < 0 || y + margen < 0 || x - margen > ancho || y - margen > alto) continue;
      candidatos.push(p);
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
      const conteos = { Alto: 0, Medio: 0, Bajo: 0 };
      for (const p of puestos) conteos[p.riesgo]++;
      return {
        principal, conteos, puestos: puestos.sort((a, b) => puntos.indexOf(a) - puntos.indexOf(b)),
        x: Math.max(13, Math.min(ancho - 13, principal.x + (principal.x >= ancho - 96 ? -17 : 17))),
        y: Math.max(13, Math.min(alto - 13, principal.y - 11)),
        panelX: Math.max(margen, Math.min(ancho - margen, lateral)),
        panelY: Math.max(8, Math.min(alto - 284, principal.y - 32)),
      };
    }));
    if (this.grupoAbierto() && !this.selector()) this.cerrarSelector(false);
    const halos = grupos.map(g => g[0]);
    const atenuados = halos.filter((p, i) => halos.slice(0, i).some(a =>
      distancia(a, p) < MARCADORES[a.riesgo].halo + MARCADORES[p.riesgo].halo,
    )).map(p => p.codigo);
    const codigosHalo = halos.map(p => p.codigo);
    map.setFilter('halos-riesgo', ['in', ['get', 'codigo'], ['literal', codigosHalo]]);
    map.setFilter('anillo-estatico', ['in', ['get', 'codigo'], ['literal', codigosHalo]]);
    map.setPaintProperty('halos-riesgo', 'icon-opacity', ['case', ['in', ['get', 'codigo'], ['literal', atenuados]], .45, 1]);
    const ocultos = new Set(grupos.flatMap(g => g.slice(1).map(p => p.codigo)));
    for (const p of candidatos) {
      if (ocultos.has(p.codigo)) continue;
      const radio = alcance(p, escala);
      const cruza = (r: number) => animados.some(a => distancia(a.punto, p) < a.alcance + r);
      if (!cruza(radio)) {
        animados.push({ punto: p, alcance: radio });
      } else {
        const reducido = alcance(p, escala * .75);
        if (!cruza(reducido)) {
          animados.push({ punto: p, alcance: reducido });
          reducidos.push(p.codigo);
        }
      }
    }
    this.amplitudOnda = ['case', ['in', ['get', 'codigo'], ['literal', reducidos]], escala * .75, escala];
    const activos = animados.map(a => a.punto.codigo);
    for (let i = 0; i < ANILLOS; i++) map.setFilter(`pulso-${i}`, ['in', ['get', 'codigo'], ['literal', activos]]);
    if (this.hayOndas !== Boolean(activos.length)) {
      this.hayOndas = Boolean(activos.length);
      this.sincronizarOndas();
    }
  }

  /** Anillo único de ~450 ms sobre los puestos indicados. Sin movimiento reducido ni pestaña oculta. */
  private emitirEco(codigos: string[]): void {
    const map = this.map;
    if (!map?.getLayer('eco') || !codigos.length || this.reducirMovimiento() || document.hidden) return;
    for (const codigo of codigos) this.ecoCodigos.add(codigo);
    this.ecoInicio = performance.now();
    map.setFilter('eco', ['in', ['get', 'codigo'], ['literal', [...this.ecoCodigos]]]);
    cancelAnimationFrame(this.ecoAnimacion);
    const paso = (ahora: number) => {
      const actual = this.map;
      if (!actual?.getLayer('eco')) return;
      const progreso = Math.min(1, Math.max(0, (ahora - this.ecoInicio) / ECO_MS));
      actual.setPaintProperty('eco', 'circle-radius', ['*', ['get', 'radioEstatico'], 0.6 + 0.9 * suavizarSalida(progreso)]);
      actual.setPaintProperty('eco', 'circle-stroke-opacity', 0.9 * (1 - progreso));
      actual.setPaintProperty('eco', 'circle-stroke-width', 2 - progreso);
      if (progreso < 1) {
        this.ecoAnimacion = requestAnimationFrame(paso);
      } else {
        this.ecoCodigos.clear();
        actual.setFilter('eco', ['==', ['get', 'codigo'], '']);
      }
    };
    this.zona.runOutsideAngular(() => { this.ecoAnimacion = requestAnimationFrame(paso); });
  }

  /** Tras cada refresco, emite un eco sobre los puestos que suben de nivel o aparecen con alerta. */
  private detectarAscensos(datos: FeatureCollection<Point, PropiedadesMarcador>): void {
    const actual = new Map(datos.features.map((f) => [f.properties.codigo, f.properties.riesgo] as const));
    if (this.riesgoPrevio.size) {
      const visibles = this.visibles();
      const suben = [...actual]
        .filter(([codigo, riesgo]) => {
          const previo = this.riesgoPrevio.get(codigo);
          return visibles.includes(riesgo) && MARCADORES[riesgo].prioridad > (previo ? MARCADORES[previo].prioridad : 0);
        })
        .map(([codigo]) => codigo);
      this.emitirEco(suben);
    }
    this.riesgoPrevio = actual;
  }

  private apagarOndas(map: MlMap): void {
    this.intensidad = 0;
    for (let i = 0; i < ANILLOS; i++) map.setPaintProperty(`pulso-${i}`, 'circle-stroke-opacity', 0);
  }

  private sincronizarOndas(): void {
    const reducido = this.reducirMovimiento();
    const estaticas = this.pausarOndas() || reducido;
    cancelAnimationFrame(this.animacion);
    const map = this.map;
    if (!map?.getLayer('pulso-0') || !this.listo() || !this.anchoVisible || document.hidden) return;
    map.setLayoutProperty('anillo-estatico', 'visibility', estaticas ? 'visible' : 'none');
    const activas = !estaticas && !map.isMoving() && this.hayOndas;
    // Sin movimiento reducido las ondas aparecen y se apagan con un fundido; con él, cambio inmediato
    if (!activas && (reducido || this.intensidad === 0)) {
      this.apagarOndas(map);
      return;
    }
    let ultimo = -Infinity;
    const paso = (ahora: number) => {
      if (!map.getLayer('pulso-0') || !this.listo()) return;
      const transcurrido = ahora - ultimo;
      if (transcurrido >= 1000 / 30) {
        const delta = Number.isFinite(transcurrido) ? transcurrido : 0;
        ultimo = ahora;
        this.intensidad = activas
          ? Math.min(1, this.intensidad + delta / MOVIMIENTO.lento)
          : Math.max(0, this.intensidad - delta / MOVIMIENTO.base);
        if (!activas && this.intensidad === 0) {
          this.apagarOndas(map);
          return;
        }
        for (let i = 0; i < ANILLOS; i++) {
          const perfil = (onda: typeof MARCADORES.Alto): Record<'radio' | 'opacidad' | 'trazo', ExpressionSpecification | number> => {
            if (i >= onda.anillos) return { radio: 0, opacidad: 0, trazo: 0 };
            const tiempo: ExpressionSpecification = ['%', ['+', ahora % onda.periodo + onda.periodo - i * onda.desfase, ['*', ['get', 'fase'], onda.periodo]], onda.periodo];
            const progreso: ExpressionSpecification = ['/', tiempo, onda.duracion];
            return {
              radio: ['*', onda.radioOnda - onda.radio, this.amplitudOnda, ['-', 1, ['^', ['-', 1, ['min', 1, progreso]], 3]]],
              opacidad: ['interpolate', ['linear'], progreso, 0, 0, .1, onda.opacidad, .55, onda.opacidad * .55, 1, 0],
              trazo: ['interpolate', ['linear'], progreso, 0, onda.trazo, 1, onda.trazo * .5],
            };
          };
          const alto = perfil(MARCADORES.Alto);
          const medio = perfil(MARCADORES.Medio);
          const bajo = perfil(MARCADORES.Bajo);
          const radio: ExpressionSpecification = ['match', ['get', 'riesgo'], 'Alto', alto.radio, 'Medio', medio.radio, 'Bajo', bajo.radio, 0];
          const opacidad: ExpressionSpecification = ['match', ['get', 'riesgo'], 'Alto', alto.opacidad, 'Medio', medio.opacidad, 'Bajo', bajo.opacidad, 0];
          map.setPaintProperty(`pulso-${i}`, 'circle-radius', ['+', ['get', 'radio'], radio]);
          map.setPaintProperty(`pulso-${i}`, 'circle-stroke-opacity', ['*', this.intensidad, opacidad]);
          map.setPaintProperty(`pulso-${i}`, 'circle-stroke-width', ['match', ['get', 'riesgo'], 'Alto', alto.trazo, 'Medio', medio.trazo, 'Bajo', bajo.trazo, 0]);
        }
      }
      this.animacion = requestAnimationFrame(paso);
    };
    this.zona.runOutsideAngular(() => { this.animacion = requestAnimationFrame(paso); });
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
    map.on('mousemove', (e) => {
      const punto = map.isMoving() ? undefined : this.proyectados.find(p => this.enNucleo(p, e.point));
      map.getCanvas().style.cursor = punto ? 'pointer' : '';
      const codigo = punto?.codigo ?? null;
      if (codigo === this.sobreCodigo) return;
      this.ocultarFicha();
      this.sobreCodigo = codigo;
      if (!punto || this.selector() || !matchMedia('(hover: hover)').matches) return;
      this.esperaFicha = setTimeout(() => {
        const canvas = map.getCanvas();
        if (canvas.clientHeight < 160) return;
        const izquierda = punto.x > canvas.clientWidth / 2;
        const ancho = Math.min(274, canvas.clientWidth - 32);
        this.ancla.set({
          codigo: punto.codigo,
          x: izquierda ? Math.max(ancho + 20, punto.x) : Math.min(punto.x, canvas.clientWidth - ancho - 20),
          y: Math.max(8, Math.min(punto.y - 32, canvas.clientHeight - 180)),
          izquierda,
        });
      }, 200);
    });
    map.on('mouseout', () => {
      map.getCanvas().style.cursor = '';
      this.sobreCodigo = null;
      this.ocultarFicha();
    });
    map.on('click', (e) => {
      if (map.isMoving()) return;
      this.ocultarFicha();
      const impactos = this.proyectados.filter(p => this.enNucleo(p, e.point));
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
      if (cercano) {
        this.emitirEco([cercano.codigo]);
        this.seleccionar.emit(cercano.codigo);
      }
    });
  }

  private enNucleo(p: PuestoProyectado, objetivo: { x: number; y: number }): boolean {
    return distancia(p, objetivo) <= MARCADORES[p.riesgo].radio + .75;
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
    this.emitirEco([codigo]);
    this.cerrarSelector();
    this.seleccionar.emit(codigo);
  }

  protected ocultarFicha(): void {
    clearTimeout(this.esperaFicha);
    this.ancla.set(null);
  }
}
