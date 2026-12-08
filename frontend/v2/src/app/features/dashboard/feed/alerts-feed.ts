import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { estiloMarcador } from '../../../core/domain/risk';
import { DependenciaMapa, NivelRiesgo } from '../../../core/models/api.models';
import { RiskBadge } from '../../../shared/ui/risk-badge';

const PESO: Record<NivelRiesgo, number> = { Alto: 3, Medio: 2, Bajo: 1 };
const VISIBLES = 5;
const MAXIMO = 15;
const ROTACION_MS = 5000;

interface ItemFeed {
  codigo: string;
  nombre: string;
  ciudad: string;
  riesgo: NivelRiesgo;
  total: number;
}

/**
 * RF-004: lista flotante de alertas en curso que rota sola (15 como máximo, 5 a la vez).
 * Se puede pausar (WCAG 2.2.2) y se detiene al pasar el ratón o al enfocarla.
 * Clic: centra el mapa en el puesto y abre su análisis.
 */
@Component({
  selector: 'ma-alerts-feed',
  imports: [RiskBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(mouseenter)': 'hover.set(true)',
    '(mouseleave)': 'hover.set(false)',
    '(focusin)': 'hover.set(true)',
    '(focusout)': 'hover.set(false)',
  },
  template: `
    <section class="feed card" aria-labelledby="feed-titulo">
      <header class="feed__header">
        <h2 id="feed-titulo"><i class="fa-solid fa-tower-broadcast" aria-hidden="true"></i> Alertas en curso</h2>
        <span class="chip">{{ items().length }}</span>
        <button
          type="button"
          class="btn btn--ghost btn--icon btn--sm"
          (click)="pausada.set(!pausada())"
          [attr.aria-pressed]="pausada()"
          [attr.aria-label]="pausada() ? 'Reanudar rotación de alertas' : 'Pausar rotación de alertas'"
        >
          <i class="fa-solid" [class.fa-pause]="!pausada()" [class.fa-play]="pausada()" aria-hidden="true"></i>
        </button>
        <button
          type="button"
          class="btn btn--ghost btn--icon btn--sm"
          (click)="plegada.set(!plegada())"
          [attr.aria-expanded]="!plegada()"
          aria-controls="feed-lista"
          [attr.aria-label]="plegada() ? 'Mostrar lista de alertas' : 'Ocultar lista de alertas'"
        >
          <i class="fa-solid" [class.fa-chevron-up]="!plegada()" [class.fa-chevron-down]="plegada()" aria-hidden="true"></i>
        </button>
      </header>
      @if (!plegada()) {
        @if (items().length === 0) {
          <p class="feed__vacio">Sin alertas en el periodo.</p>
        } @else {
          <ul id="feed-lista" class="feed__lista">
            @for (it of ventana(); track it.codigo) {
              <li>
                <button type="button" class="feed__item feed__item--{{ it.riesgo }}" [class.activo]="it.codigo === seleccionado()" (click)="elegir.emit(it.codigo)">
                  <ma-risk-badge [riesgo]="it.riesgo" />
                  <span class="feed__texto">
                    <strong>{{ it.nombre }}</strong>
                    <small>{{ it.ciudad }} · {{ it.total }} registro(s) anómalo(s)</small>
                  </span>
                </button>
              </li>
            }
          </ul>
          @if (items().length > visibles) {
            <p class="feed__pie">{{ inicio() + 1 }}–{{ fin() }} de {{ items().length }}{{ pausada() ? ' · en pausa' : '' }}</p>
          }
        }
      }
    </section>
  `,
  styleUrl: './alerts-feed.scss',
})
export class AlertsFeed {
  readonly dependencias = input.required<DependenciaMapa[]>();
  readonly visiblesRiesgo = input.required<NivelRiesgo[]>();
  readonly seleccionado = input<string | null>(null);
  readonly elegir = output<string>();

  protected readonly visibles = VISIBLES;
  protected readonly pausada = signal(false);
  protected readonly plegada = signal(matchMedia('(max-width: 767px)').matches);
  protected readonly hover = signal(false);
  protected readonly inicio = signal(0);

  protected readonly items = computed<ItemFeed[]>(() => {
    const filtro = this.visiblesRiesgo();
    return this.dependencias()
      .map((d) => ({ d, e: estiloMarcador(d) }))
      .filter((x): x is { d: DependenciaMapa; e: NonNullable<typeof x.e> } => x.e !== null && filtro.includes(x.e.nivelRiesgo))
      .sort((a, b) => PESO[b.e.nivelRiesgo] - PESO[a.e.nivelRiesgo] || b.d.alertas.total - a.d.alertas.total)
      .slice(0, MAXIMO)
      .map(({ d, e }) => ({ codigo: d.codigo, nombre: d.nombre, ciudad: d.ciudad, riesgo: e.nivelRiesgo, total: d.alertas.total }));
  });

  protected readonly ventana = computed(() => {
    const lista = this.items();
    if (lista.length <= VISIBLES) return lista;
    return Array.from({ length: VISIBLES }, (_, i) => lista[(this.inicio() + i) % lista.length]);
  });
  protected readonly fin = computed(() => Math.min(this.inicio() + VISIBLES, this.items().length));

  constructor() {
    const reducir = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reducir) this.pausada.set(true);
    const id = setInterval(() => {
      const n = this.items().length;
      if (this.pausada() || this.hover() || this.plegada() || n <= VISIBLES) return;
      this.inicio.update((i) => (i + 1) % n);
    }, ROTACION_MS);
    inject(DestroyRef).onDestroy(() => clearInterval(id));
  }
}
