import { ChangeDetectionStrategy, Component, ElementRef, input, output, viewChild } from '@angular/core';

/**
 * Diálogo modal accesible sobre <dialog> nativo: foco atrapado, cierre con Esc y
 * devolución del foco al disparador (comportamiento nativo de showModal()).
 */
@Component({
  selector: 'ma-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dlg class="modal" [attr.aria-labelledby]="tituloId()" (close)="cerrado.emit()" (click)="clickFondo($event)">
      <div class="modal__header">
        <h2 [id]="tituloId()">{{ titulo() }}</h2>
        <button type="button" class="btn btn--ghost btn--icon" (click)="cerrar()" aria-label="Cerrar">
          <i class="fa-solid fa-xmark" aria-hidden="true"></i>
        </button>
      </div>
      <ng-content />
    </dialog>
  `,
})
export class Dialog {
  readonly titulo = input.required<string>();
  readonly tituloId = input.required<string>();
  readonly cerrado = output<void>();
  private readonly dlg = viewChild.required<ElementRef<HTMLDialogElement>>('dlg');

  abrir(): void {
    if (!this.dlg().nativeElement.open) this.dlg().nativeElement.showModal();
  }

  cerrar(): void {
    this.dlg().nativeElement.close();
  }

  protected clickFondo(ev: MouseEvent): void {
    // Clic en el fondo (el propio <dialog>) cierra, como los modales de la V1
    if (ev.target === this.dlg().nativeElement) this.cerrar();
  }
}
