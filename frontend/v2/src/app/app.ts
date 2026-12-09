import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ThemeService } from './core/ui/theme.service';
import { ToastService } from './core/ui/toast.service';

@Component({
  selector: 'ma-root',
  imports: [RouterOutlet],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a class="skip-link" href="#contenido">Saltar al contenido</a>
    <router-outlet />
    <div class="toasts" aria-live="polite" aria-atomic="false">
      @for (t of toasts.toasts(); track t.id) {
        <div class="alert alert--{{ t.tipo }} toast ma-emerge" animate.leave="ma-salida" role="status">
          <span>{{ t.texto }}</span>
          <button type="button" class="btn btn--ghost btn--sm" (click)="toasts.cerrar(t.id)" aria-label="Cerrar aviso">
            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
          </button>
        </div>
      }
    </div>
  `,
  styles: `
    .toasts {
      position: fixed;
      right: 16px;
      bottom: 16px;
      z-index: 3000;
      display: flex;
      flex-direction: column;
      gap: 8px;
      max-width: min(420px, calc(100vw - 32px));
    }
    .toast {
      background: var(--surface);
      box-shadow: var(--shadow);
      align-items: center;
      justify-content: space-between;
    }
  `,
})
export class App {
  protected readonly toasts = inject(ToastService);
  // Inyectado para aplicar el tema desde el arranque
  private readonly theme = inject(ThemeService);
}
