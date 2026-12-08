import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { NivelRiesgo } from '../../core/models/api.models';

const ICONOS: Record<NivelRiesgo, string> = {
  Alto: 'fa-triangle-exclamation',
  Medio: 'fa-circle-exclamation',
  Bajo: 'fa-circle-check',
};

/** Riesgo comunicado con color + icono + texto (nunca solo color). */
@Component({
  selector: 'ma-risk-badge',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<span class="risk-badge risk-badge--{{ riesgo() }}"
    ><i class="fa-solid {{ icono() }}" aria-hidden="true"></i>{{ riesgo() }}</span
  >`,
})
export class RiskBadge {
  readonly riesgo = input.required<NivelRiesgo>();
  protected readonly icono = computed(() => ICONOS[this.riesgo()] ?? ICONOS.Bajo);
}
