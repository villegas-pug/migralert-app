import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, signal, output } from '@angular/core';
import { estiloMarcador } from '../../../core/domain/risk';
import { DependenciaMapa, NivelRiesgo } from '../../../core/models/api.models';
import { RiskBadge } from '../../../shared/ui/risk-badge';

const PESO: Record<NivelRiesgo, number> = { Alto: 3, Medio: 2, Bajo: 1 };
const VISIBLES = 5;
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
  },
  template: `
    <section class="feed" aria-labelledby="feed-titulo">
      <header class="feed__header">
        <span class="feed__icon" aria-hidden="true"><i class="fa-solid fa-tower-broadcast"></i></span>
        <h2 id="feed-titulo">Alertas en curso <small>{{ items().length }} puestos{{ pausada() && paginas() > 1 ? ' · En pausa' : '' }}</small></h2>
        <button type="button" class="btn btn--ghost btn--icon btn--sm" (click)="plegada.set(!plegada())"
          [attr.aria-expanded]="!plegada()" aria-controls="feed-contenido"
          [attr.aria-label]="plegada() ? 'Mostrar lista de alertas' : 'Ocultar lista de alertas'">
          <i class="fa-solid" [class.fa-chevron-up]="!plegada()" [class.fa-chevron-down]="plegada()" aria-hidden="true"></i>
        </button>
      </header>
      <div id="feed-contenido" [hidden]="plegada()">
        @if (items().length) {
          <ul class="feed__lista">
            @for (it of ventana(); track it.puesto.codigo) {
              <li>
                <button type="button" class="feed__item" [class.activo]="it.puesto.codigo === seleccionado()"
                  [attr.aria-current]="it.puesto.codigo === seleccionado() ? 'true' : null" (click)="elegir.emit(it.puesto.codigo)">
                  <span class="feed__texto">
                    <strong>{{ it.puesto.nombre }}</strong>
                    <small>{{ it.puesto.ciudad }}</small>
                  </span>
                  <span class="feed__metric">
                    <ma-risk-badge [riesgo]="it.riesgo" />
                    <small title="Registros anómalos">{{ it.puesto.alertas.total }} {{ it.puesto.alertas.total === 1 ? 'registro' : 'registros' }}<span class="sr-only"> con anomalía</span></small>
                  </span>
                </button>
              </li>
            }
          </ul>
          @if (paginas() > 1) {
            <footer class="feed__pie">
              <span>{{ inicio() + 1 }}–{{ inicio() + ventana().length }} de {{ items().length }}</span>
              <div class="feed__nav">
                <button type="button" class="btn btn--ghost btn--icon btn--sm" (click)="mover(-1)" aria-label="Alertas anteriores">
                  <i class="fa-solid fa-chevron-left" aria-hidden="true"></i>
                </button>
                <button type="button" class="btn btn--ghost btn--icon btn--sm" (click)="pausada.set(!pausada())"
                  [attr.aria-pressed]="pausada()" [attr.aria-label]="pausada() ? 'Reanudar rotación de alertas' : 'Pausar rotación de alertas'">
                  <i class="fa-solid" [class.fa-pause]="!pausada()" [class.fa-play]="pausada()" aria-hidden="true"></i>
                </button>
                <button type="button" class="btn btn--ghost btn--icon btn--sm" (click)="mover(1)" aria-label="Alertas siguientes">
                  <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
                </button>
              </div>
            </footer>
          }
        } @else {
          <p class="feed__vacio">Sin alertas para los niveles seleccionados.</p>
        }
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

  protected readonly pausada = signal(matchMedia('(prefers-reduced-motion: reduce)').matches);
  protected readonly plegada = signal(matchMedia('(max-width: 767px)').matches);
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

  protected readonly paginas = computed(() => Math.max(1, Math.ceil(this.items().length / VISIBLES)));
  protected readonly inicio = computed(() => (this.pagina() % this.paginas()) * VISIBLES);
  protected readonly ventana = computed(() => this.items().slice(this.inicio(), this.inicio() + VISIBLES));

  constructor() {
    const id = setInterval(() => {
      if (!this.pausada() && !this.punteroDentro() && !this.focoDentro() && !this.plegada() && this.paginas() > 1) {
        this.mover(1);
      }
    }, ROTACION_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }

  protected mover(paso: number): void {
    const total = this.paginas();
    this.pagina.update((pagina) => (pagina + paso + total) % total);
  }

  protected actualizarFoco(evento: FocusEvent): void {
    this.focoDentro.set(evento.currentTarget instanceof Node && evento.relatedTarget instanceof Node &&
      evento.currentTarget.contains(evento.relatedTarget));
  }
}
