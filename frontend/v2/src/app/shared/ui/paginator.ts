import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

/** Paginación de la V1 (Primera · Anterior · Página N de M · Siguiente · Última), accesible. */
@Component({
  selector: 'ma-paginator',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (paginas() > 1) {
      <nav class="pagination" aria-label="Paginación">
        <button type="button" class="btn btn--sm" [disabled]="pagina() <= 1" (click)="ir.emit(1)">Primera</button>
        <button type="button" class="btn btn--sm" [disabled]="pagina() <= 1" (click)="ir.emit(pagina() - 1)">
          <i class="fa-solid fa-chevron-left" aria-hidden="true"></i> Anterior
        </button>
        <span aria-current="page">Página {{ pagina() }} de {{ paginas() }}</span>
        <button type="button" class="btn btn--sm" [disabled]="pagina() >= paginas()" (click)="ir.emit(pagina() + 1)">
          Siguiente <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
        </button>
        <button type="button" class="btn btn--sm" [disabled]="pagina() >= paginas()" (click)="ir.emit(paginas())">Última</button>
      </nav>
    }
  `,
  styles: `span { font-size: var(--fs-sm); font-weight: 600; padding: 0 var(--space-2); }`,
})
export class Paginator {
  readonly pagina = input.required<number>();
  readonly paginas = input.required<number>();
  readonly ir = output<number>();
}
