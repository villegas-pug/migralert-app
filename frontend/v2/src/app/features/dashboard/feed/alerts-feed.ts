import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, output } from '@angular/core';
import { estiloMarcador } from '../../../core/domain/risk';
import { DependenciaMapa, NivelRiesgo } from '../../../core/models/api.models';
import { MotionService } from '../../../core/ui/motion';
import { resumirNacionalidad } from './alert-nationality';
import { AlertRank } from './alert-rank';

const PESO: Record<NivelRiesgo, number> = { Alto: 3, Medio: 2, Bajo: 1 };

const MAXIMO = 15;
const ROTACION_MS = 4500;

@Component({
  selector: 'ma-alerts-feed',
  imports: [AlertRank, NgTemplateOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(mouseenter)': 'punteroDentro.set(true)',
    '(mouseleave)': 'punteroDentro.set(false)',
    '(focusin)': 'focoDentro.set(true)',
    '(focusout)': 'actualizarFoco($event)',
    '(window:resize)': 'actualizarTamano()',
    '(keydown.escape)': 'cerrarLista()',
  },
  template: `
    <section class="feed" aria-labelledby="feed-titulo">
      <div class="feed__label">
        <i class="fa-solid fa-tower-broadcast" aria-hidden="true"></i>
        <h2 id="feed-titulo">Alertas en curso</h2>
      </div>
      @if (cargando()) {
        <p class="feed__estado" role="status">Cargando alertas…</p>
      } @else if (error() && !items().length) {
        <p class="feed__estado" role="status">Alertas temporalmente no disponibles</p>
      } @else if (!items().length) {
        <p class="feed__estado" role="status">Sin alertas para los niveles seleccionados</p>
      } @else {
        <ul class="feed__turno" [style.--dir]="direccion()">
          @for (it of ventana(); track it.puesto.codigo) {
            <li [style.--i]="$index">
              <button type="button" class="feed__puesto" [attr.data-riesgo]="it.riesgo" [attr.aria-current]="it.puesto.codigo === seleccionado() ? 'true' : null"
                (click)="elegir.emit(it.puesto.codigo)">
                <ng-container *ngTemplateOutlet="encabezado; context: { $implicit: it }" />
                <ng-container *ngTemplateOutlet="resumen; context: { $implicit: it }" />
              </button>
            </li>
          }
        </ul>
        <div class="feed__controles">
          @if (paginas() > 1) {
            <button type="button" class="btn btn--ghost btn--icon btn--sm" (click)="irAlExtremo(false)" aria-label="Primera página de alertas" title="Primera página"><i class="fa-solid fa-angles-left" aria-hidden="true"></i></button>
            <button type="button" class="btn btn--ghost btn--icon btn--sm" (click)="mover(-1)" aria-label="Alertas anteriores"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
            <button type="button" class="btn btn--ghost btn--icon btn--sm" (click)="pausada.set(!pausada())"
              [attr.aria-pressed]="pausada()" [attr.aria-label]="pausada() ? 'Reanudar rotación de alertas' : 'Pausar rotación de alertas'">
              <i class="fa-solid" [class.fa-pause]="!pausada()" [class.fa-play]="pausada()" aria-hidden="true"></i>
            </button>
            <button type="button" class="btn btn--ghost btn--icon btn--sm" (click)="mover(1)" aria-label="Alertas siguientes"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
            <button type="button" class="btn btn--ghost btn--icon btn--sm" (click)="irAlExtremo(true)" aria-label="Última página de alertas" title="Última página"><i class="fa-solid fa-angles-right" aria-hidden="true"></i></button>
          }
          <button type="button" class="btn btn--sm feed__todas" id="ver-alertas" (click)="listaAbierta.set(!listaAbierta())"
            [attr.aria-expanded]="listaAbierta()" aria-controls="feed-lista" aria-label="Ver alertas">
            <i class="fa-solid fa-list" aria-hidden="true"></i><span>Ver alertas</span><strong>{{ items().length }}</strong>
          </button>
        </div>
      }
      <div id="feed-lista" class="feed__lista" [hidden]="!listaAbierta() || !items().length">
        <div class="feed__cabecera">
          <strong>Puestos con alertas</strong>
          <button type="button" class="btn btn--ghost btn--icon btn--sm" (click)="cerrarLista()" aria-label="Cerrar lista de alertas"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
        </div>
        <ul>
          @for (it of items(); track it.puesto.codigo) {
            <li><button type="button" class="feed__puesto" [attr.data-riesgo]="it.riesgo" (click)="elegirDesdeLista(it.puesto.codigo)">
              <ng-container *ngTemplateOutlet="encabezado; context: { $implicit: it }" />
              <span class="feed__secundario">{{ it.puesto.ciudad }}</span>
              <ng-container *ngTemplateOutlet="resumen; context: { $implicit: it }" />
            </button></li>
          }
        </ul>
      </div>
    </section>
    <ng-template #encabezado let-it>
      <span class="feed__encabezado-puesto">
        <ma-alert-rank [posicion]="it.posicion" [total]="items().length" [riesgo]="it.riesgo" />
        <span class="feed__puesto-titulo"><strong class="feed__nombre-puesto">{{ it.puesto.nombre }}</strong><span>Puesto de control</span></span>
        <span class="feed__riesgo risk-badge risk-badge--{{ it.riesgo }}"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> Riesgo {{ it.riesgo.toLowerCase() }}</span>
      </span>
    </ng-template>
    <ng-template #resumen let-it>
      <span class="feed__registros"><i class="fa-solid fa-chart-line feed__registro-icono" aria-hidden="true"></i><span class="feed__registro-texto">Registros anómalos <span>Detectados en el puesto</span></span><strong>{{ formatoCantidad.format(it.puesto.alertas.total) }}</strong></span>
      @if (it.nacionalidad; as nacionalidad) {
        <span class="feed__nacionalidad">
          <span class="feed__nacionalidad-titulo"><span><i class="fa-solid fa-globe" aria-hidden="true"></i> Nacionalidad de mayor riesgo</span><strong>{{ nacionalidad.codigo }}</strong></span>
          <span class="feed__flujos">
          <span class="feed__flujo">
            <span class="feed__tipo-flujo"><i class="fa-solid fa-right-to-bracket" aria-hidden="true"></i> Entradas</span>
            <strong [class.feed__cantidad-cero]="nacionalidad.entradas === 0">{{ formatoCantidad.format(nacionalidad.entradas) }}</strong>
            <span class="sr-only">pasajeros</span>
          </span>
          <span class="feed__flujo">
            <span class="feed__tipo-flujo"><i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i> Salidas</span>
            <strong [class.feed__cantidad-cero]="nacionalidad.salidas === 0">{{ formatoCantidad.format(nacionalidad.salidas) }}</strong>
            <span class="sr-only">pasajeros</span>
          </span>
          </span>
          @let total = nacionalidad.entradas + nacionalidad.salidas;
          @let porcentajeEntrada = total ? nacionalidad.entradas / total * 100 : 0;
          @let porcentajeSalida = total ? nacionalidad.salidas / total * 100 : 0;
          <span class="feed__distribucion" [attr.aria-label]="'Distribución de movimientos. Entradas ' + formatoPorcentaje.format(porcentajeEntrada) + ' por ciento. Salidas ' + formatoPorcentaje.format(porcentajeSalida) + ' por ciento'">
            <span class="feed__porcentajes" aria-hidden="true"><span>{{ formatoPorcentaje.format(porcentajeEntrada) }}%</span><span>{{ formatoPorcentaje.format(porcentajeSalida) }}%</span></span>
            <span class="feed__barra" aria-hidden="true"><span [style.width.%]="porcentajeEntrada"></span><span [style.width.%]="porcentajeSalida"></span></span>
            <span class="feed__leyenda" aria-hidden="true">Distribución de movimientos</span>
          </span>
        </span>
      }
    </ng-template>
  `,
  styleUrl: './alerts-feed.scss',
})
export class AlertsFeed {
  readonly dependencias = input.required<DependenciaMapa[]>();
  readonly hoy = input.required<Date>();
  readonly visiblesRiesgo = input.required<NivelRiesgo[]>();
  readonly seleccionado = input<string | null>(null);
  readonly elegir = output<string>();
  readonly cargando = input(false);
  readonly error = input('');
  readonly mapaEnUso = input(false);
  protected readonly formatoCantidad = new Intl.NumberFormat('es-PE');
  protected readonly formatoPorcentaje = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  private readonly motion = inject(MotionService);
  protected readonly pausada = signal(this.motion.reducido());
  /** Sentido del último cambio de página (1 = siguiente, -1 = anterior): orienta la animación de entrada. */
  protected readonly direccion = signal(1);
  protected readonly listaAbierta = signal(false);
  readonly compacto = input(false);
  private readonly tamano = signal(this.tamanoTurno());
  private readonly visibles = computed(() => this.compacto() ? 1 : this.tamano());
  protected readonly punteroDentro = signal(false);
  protected readonly focoDentro = signal(false);
  private readonly pagina = signal(0);

  protected readonly items = computed(() => {
    const visibles = this.visiblesRiesgo();
    const hoy = this.hoy();
    return this.dependencias()
      .flatMap((puesto) => {
        const estilo = estiloMarcador(puesto);
        return estilo && visibles.includes(estilo.nivelRiesgo) ? [{ puesto, riesgo: estilo.nivelRiesgo }] : [];
      })
      .sort((a, b) => PESO[b.riesgo] - PESO[a.riesgo] || b.puesto.alertas.total - a.puesto.alertas.total)
      .slice(0, MAXIMO)
      .map((item, index) => ({
        ...item,
        posicion: index + 1,
        nacionalidad: resumirNacionalidad(item.puesto.alertas.detalle ?? [], hoy),
      }));
  });

  protected readonly paginas = computed(() => Math.max(1, Math.ceil(this.items().length / this.visibles())));
  protected readonly inicio = computed(() => (this.pagina() % this.paginas()) * this.visibles());
  protected readonly ventana = computed(() => this.items().slice(this.inicio(), this.inicio() + this.visibles()));

  constructor() {
    // Si el usuario activa «reducir movimiento» con la página abierta, la rotación se pausa.
    // Al desactivarlo no se reanuda sola: se respeta la decisión manual de pausa.
    effect(() => {
      if (this.motion.reducido()) this.pausada.set(true);
    });
    const id = setInterval(() => {
      if (!this.pausada() && !this.punteroDentro() && !this.focoDentro() && !this.listaAbierta() && !this.mapaEnUso() && this.paginas() > 1) {
        this.mover(1);
      }
    }, ROTACION_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }

  protected mover(paso: number): void {
    const total = this.paginas();
    this.direccion.set(paso < 0 ? -1 : 1);
    this.pagina.update((pagina) => (pagina + paso + total) % total);
  }

  protected irAlExtremo(ultimo: boolean): void {
    this.direccion.set(ultimo ? 1 : -1);
    this.pagina.set(ultimo ? this.paginas() - 1 : 0);
  }

  private tamanoTurno(): number {
    if (matchMedia('(min-width: 1200px)').matches) return 3;
    return matchMedia('(min-width: 768px)').matches ? 2 : 1;
  }

  protected actualizarTamano(): void {
    this.tamano.set(this.tamanoTurno());
  }

  protected cerrarLista(): void {
    if (!this.listaAbierta()) return;
    this.listaAbierta.set(false);
    document.getElementById('ver-alertas')?.focus();
  }

  protected elegirDesdeLista(codigo: string): void {
    this.cerrarLista();
    this.elegir.emit(codigo);
  }

  protected actualizarFoco(evento: FocusEvent): void {
    this.focoDentro.set(evento.currentTarget instanceof Node && evento.relatedTarget instanceof Node &&
      evento.currentTarget.contains(evento.relatedTarget));
  }
}
