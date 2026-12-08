import { ChangeDetectionStrategy, Component, inject, signal, viewChild } from '@angular/core';
import { FormField, form, minLength, required, submit, validate } from '@angular/forms/signals';
import { firstValueFrom } from 'rxjs';
import { AlertasApiService } from '../core/api/alertas-api.service';
import { ToastService } from '../core/ui/toast.service';
import { Dialog } from '../shared/ui/dialog';

/**
 * Cambiar contraseña: mismas validaciones del cliente que la V1 (todos los campos, coincidencia,
 * mínimo 8 caracteres) y mismo endpoint POST /api/cambiar-contraseña/.
 */
@Component({
  selector: 'ma-password-dialog',
  imports: [Dialog, FormField],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ma-dialog titulo="Cambiar contraseña" tituloId="dlg-pass-titulo" (cerrado)="limpiar()">
      <form class="modal__body" (submit)="enviar($event)" novalidate>
        @if (errorServidor()) {
          <div class="alert alert--error" role="alert">{{ errorServidor() }}</div>
        }
        @for (c of campos; track c.clave) {
          <div class="field">
            <label [for]="'pass-' + c.clave">{{ c.etiqueta }} <span class="req" aria-hidden="true">*</span></label>
            <input
              class="input"
              type="password"
              [id]="'pass-' + c.clave"
              [formField]="f[c.clave]"
              [attr.autocomplete]="c.autocomplete"
              [attr.aria-invalid]="f[c.clave]().touched() && f[c.clave]().invalid()"
              [attr.aria-describedby]="'pass-' + c.clave + '-err'"
            />
            <span class="field__error" [id]="'pass-' + c.clave + '-err'">
              @if (f[c.clave]().touched()) {
                {{ f[c.clave]().errors()[0]?.message }}
              }
            </span>
          </div>
        }
        <div class="modal__footer" style="padding: 0; border: 0">
          <button type="button" class="btn" (click)="dialog().cerrar()">Cancelar</button>
          <button type="submit" class="btn btn--primary" [disabled]="f().submitting()">
            @if (f().submitting()) {
              <span class="spinner" aria-hidden="true"></span>
            }
            Cambiar contraseña
          </button>
        </div>
      </form>
    </ma-dialog>
  `,
})
export class PasswordDialog {
  private readonly api = inject(AlertasApiService);
  private readonly toasts = inject(ToastService);
  protected readonly dialog = viewChild.required(Dialog);
  protected readonly errorServidor = signal('');

  protected readonly campos = [
    { clave: 'current_password', etiqueta: 'Contraseña actual', autocomplete: 'current-password' },
    { clave: 'new_password', etiqueta: 'Nueva contraseña', autocomplete: 'new-password' },
    { clave: 'confirm_password', etiqueta: 'Confirmar nueva contraseña', autocomplete: 'new-password' },
  ] as const;

  private readonly modelo = signal({ current_password: '', new_password: '', confirm_password: '' });
  protected readonly f = form(this.modelo, (p) => {
    required(p.current_password, { message: 'Ingrese su contraseña actual.' });
    required(p.new_password, { message: 'Ingrese la nueva contraseña.' });
    minLength(p.new_password, 8, { message: 'La nueva contraseña debe tener al menos 8 caracteres.' });
    required(p.confirm_password, { message: 'Confirme la nueva contraseña.' });
    validate(p.confirm_password, ({ value, valueOf }) =>
      value() && value() !== valueOf(p.new_password) ? { kind: 'mismatch', message: 'Las contraseñas no coinciden.' } : null,
    );
  });

  abrir(): void {
    this.dialog().abrir();
  }

  protected async enviar(ev: Event): Promise<void> {
    ev.preventDefault();
    this.errorServidor.set('');
    await submit(this.f, async () => {
      try {
        const r = await firstValueFrom(this.api.cambiarPassword(this.modelo()));
        if (r.success) {
          this.toasts.mostrar('success', r.message ?? 'Contraseña actualizada correctamente.');
          this.dialog().cerrar();
        } else {
          this.errorServidor.set(r.error ?? 'No se pudo cambiar la contraseña.');
        }
      } catch {
        this.errorServidor.set('Error de conexión al cambiar la contraseña.');
      }
      return undefined;
    });
  }

  protected limpiar(): void {
    this.modelo.set({ current_password: '', new_password: '', confirm_password: '' });
    this.f().reset();
    this.errorServidor.set('');
  }
}
