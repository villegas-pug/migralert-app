import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, signal, output } from '@angular/core';
import { estiloMarcador } from '../../../core/domain/risk';
import { DependenciaMapa, NivelRiesgo } from '../../../core/models/api.models';
import { MotionService } from '../../../core/ui/motion';
import { RiskBadge } from '../../../shared/ui/risk-badge';

const PESO: Record<NivelRiesgo, number> = { Alto: 3, Medio: 2, Bajo: 1 };

const MAXIMO = 15;
const ROTACION_MS = 5000;

@Component({
  selector: 'ma-alerts-feed',
  imports: [RiskBadge],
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
              <button type="button" class="feed__puesto" [attr.aria-current]="it.puesto.codigo === seleccionado() ? 'true' : null"
                (click)="elegir.emit(it.puesto.codigo)">
                <strong>{{ it.puesto.nombre }}</strong>
                <span><ma-risk-badge [riesgo]="it.riesgo" /> <small>{{ it.puesto.alertas.total }} <span class="feed__registros">registros</span><span class="sr-only"> con anomalía</span></small></span>
              </button>
            </li>
          }
        </ul>
        <div class="feed__controles">
          @if (paginas() > 1) {
            <button type="button" class="btn btn--ghost btn--icon btn--sm" (click)="mover(-1)" aria-label="Alertas anteriores"><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>
            <button type="button" class="btn btn--ghost btn--icon btn--sm" (click)="pausada.set(!pausada())"
              [attr.aria-pressed]="pausada()" [attr.aria-label]="pausada() ? 'Reanudar rotación de alertas' : 'Pausar rotación de alertas'">
              <i class="fa-solid" [class.fa-pause]="!pausada()" [class.fa-play]="pausada()" aria-hidden="true"></i>
            </button>
            <button type="button" class="btn btn--ghost btn--icon btn--sm" (click)="mover(1)" aria-label="Alertas siguientes"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>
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
            <li><button type="button" class="feed__puesto" (click)="elegirDesdeLista(it.puesto.codigo)">
              <strong>{{ it.puesto.nombre }}</strong><span>{{ it.puesto.ciudad }}</span>
              <span><ma-risk-badge [riesgo]="it.riesgo" /> <small>{{ it.puesto.alertas.total }} registros anómalos</small></span>
            </button></li>
          }
        </ul>
      </div>
    </section>
  `,
  styleUrl: './alerts-feed.scss',
})
export class AlertsFeed {
  readonly dependencias = input.required<DependenciaMapa[]>();
  readonly visiblesRiesgo = input.required<NivelRiesgo[]>();
  readonly seleccionado = input<string | null>(null);
  readonly elegir = output<string>();
  readonly cargando = input(false);
  readonly error = input('');
  readonly mapaEnUso = input(false);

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
    return this.dependencias()
      .flatMap((puesto) => {
        const estilo = estiloMarcador(puesto);
        return estilo && visibles.includes(estilo.nivelRiesgo) ? [{ puesto, riesgo: estilo.nivelRiesgo }] : [];
      })
      .sort((a, b) => PESO[b.riesgo] - PESO[a.riesgo] || b.puesto.alertas.total - a.puesto.alertas.total)
      .slice(0, MAXIMO);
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
