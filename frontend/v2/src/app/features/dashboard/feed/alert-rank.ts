import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { NivelRiesgo } from '../../../core/models/api.models';

@Component({
  selector: 'ma-alert-rank',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '[class]': "'risk-badge--' + riesgo()" },
  template: `
    <strong aria-hidden="true">{{ posicion() }}.º</strong>
    <small class="sr-only">Posición {{ posicion() }} de {{ total() }}</small>
  `,
  styles: `
    :host {
      display: inline-grid;
      place-items: center;
      flex: none;
      inline-size: 2.5rem;
      min-block-size: 1.5rem;
      border: 1px solid currentColor;
      border-radius: var(--radius-sm);
      font-size: var(--fs-sm);
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
    }
  `,
})
export class AlertRank {
  readonly posicion = input.required<number>();
  readonly total = input.required<number>();
  readonly riesgo = input.required<NivelRiesgo>();
}
