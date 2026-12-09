
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RELOJ, fechaCorta } from '../../core/domain/fechas';
import { calcularTablaSeries } from '../../core/domain/risk';
import { DependenciaMapa } from '../../core/models/api.models';

@Component({
  selector: 'ma-risk-summary',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="summary">
      <span><strong>{{ puesto().alertas.total }}</strong> registros anómalos</span>
      @if (dias().length) {
        <div class="semana">
          <span>Series con anomalía · 7 días</span>
          <div class="barras" role="img" [attr.aria-label]="descripcion()">
            @for (dia of dias(); track dia.fecha) {
              <span [style.--barra]="dia.cantidad / maximo()" [class.sin-eventos]="dia.cantidad === 0" [title]="dia.fecha + ': ' + dia.cantidad" aria-hidden="true"></span>
            }
          </div>
        </div>
      }
    </div>
  `,
  styles: `
    .summary { display: flex; flex-wrap: wrap; align-items: center; gap: 4px 14px; color: var(--text-muted); font-size: var(--fs-xs); }
    strong { color: var(--text); font-variant-numeric: tabular-nums; }
    .semana { display: flex; align-items: center; gap: 6px; }
    .barras { display: grid; grid-template-columns: repeat(7, 5px); gap: 2px; align-items: end; height: 17px; }
    .barras span { height: max(2px, calc(var(--barra) * 100%)); border-radius: 2px; background: var(--accent); }
    .barras span.sin-eventos { opacity: .45; }
  `,
})
export class RiskSummary {
  readonly puesto = input.required<DependenciaMapa>();
  private readonly hoy = inject(RELOJ)();
  protected readonly dias = computed(() => {
    const detalle = this.puesto().alertas.detalle;
    if (!detalle?.length) return [];
    const tabla = calcularTablaSeries(detalle, '', this.hoy);
    return tabla.dias.map((fecha, i) => ({
      fecha: fechaCorta(fecha),
      cantidad: tabla.seriesConRiesgo.reduce((total, serie) => total + serie.valoresDias[i], 0),
    }));
  });
  protected readonly maximo = computed(() => Math.max(1, ...this.dias().map((dia) => dia.cantidad)));
  protected readonly descripcion = computed(() =>
    'Series con anomalía por día. ' + this.dias().map((dia) => dia.fecha + ': ' + dia.cantidad).join(', '),
  );
}
