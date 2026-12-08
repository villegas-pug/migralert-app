import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormField, form, required, submit } from '@angular/forms/signals';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { SessionService } from '../../core/auth/session.service';
import { ThemeService } from '../../core/ui/theme.service';

/** Solo rutas internas relativas: evita redirecciones abiertas con ?next=. */
export function destinoSeguro(next: string | undefined | null): string {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/';
}

@Component({
  selector: 'ma-login-page',
  imports: [FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './login.page.html',
  styleUrl: './login.page.scss',
})
export class LoginPage {
  private readonly session = inject(SessionService);
  private readonly router = inject(Router);
  /** ?next= (lo añade el guard, como @login_required de Django). */
  readonly next = input<string>();

  protected readonly mock = environment.useMocks;
  protected readonly error = signal('');
  protected readonly verPassword = signal(false);
  private readonly modelo = signal({ username: '', password: '' });
  protected readonly f = form(this.modelo, (p) => {
    required(p.username, { message: 'Ingrese su usuario.' });
    required(p.password, { message: 'Ingrese su contraseña.' });
  });

  constructor() {
    inject(ThemeService).usarPorDefecto('light');
  }

  protected async ingresar(ev: Event): Promise<void> {
    ev.preventDefault();
    this.error.set('');
    await submit(this.f, async () => {
      try {
        const r = await firstValueFrom(this.session.login(this.modelo()));
        if (r.success) {
          await this.router.navigateByUrl(destinoSeguro(this.next()));
        } else {
          // Se conserva el usuario y solo se limpia la contraseña
          this.error.set(r.error ?? 'Usuario o contraseña incorrectos.');
          this.modelo.update((m) => ({ ...m, password: '' }));
        }
      } catch {
        this.error.set('No se pudo conectar con el servidor. Intente nuevamente.');
      }
      return undefined;
    });
  }
}
