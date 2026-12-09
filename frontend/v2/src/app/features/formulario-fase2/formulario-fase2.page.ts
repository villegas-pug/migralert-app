import { ChangeDetectionStrategy, Component, computed, inject, input, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormField, form, maxLength, min, required, submit } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { catchError, combineLatest, firstValueFrom, of, switchMap } from 'rxjs';
import { AdminApiService } from '../../core/api/admin-api.service';
import { nombreEtareo, nombreFlujo, nombrePais, nombreSexo } from '../../core/domain/catalogos';
import { RELOJ, fechaLarga, isoLocal } from '../../core/domain/fechas';
import { FormularioFase2, SeguimientoAnomalia, TipoEstablecimiento } from '../../core/models/proposed.models';
import { ThemeService } from '../../core/ui/theme.service';
import { Dialog } from '../../shared/ui/dialog';
import { RiskBadge } from '../../shared/ui/risk-badge';

interface ModeloFormulario {
  acciones_operativas: string;
  eventos_justificacion: string;
  cantidad_derivados_secundarios: number | null;
  cantidad_inadmitidos: number | null;
  cantidad_alertas_migratorias: number | null;
  eventos_pais_limitrofe: string;
  notas_adicionales: string;
}

const VACIO: ModeloFormulario = {
  acciones_operativas: '',
  eventos_justificacion: '',
  cantidad_derivados_secundarios: null,
  cantidad_inadmitidos: null,
  cantidad_alertas_migratorias: null,
  eventos_pais_limitrofe: '',
  notas_adicionales: '',
};

/**
 * Formulario Fase 2 (acciones operativas). Atiende las tres rutas de la V1:
 *  /formulario-fase2, /formulario-fase2/:codigoPuesto y /seguimiento/:seguimientoId/formulario.
 * Mismos campos y condiciones que core/forms.py: solo `acciones_operativas` es obligatorio;
 * PCM muestra justificación y 3 cantidades; JZ muestra eventos en país limítrofe.
 */
@Component({
  selector: 'ma-formulario-fase2-page',
  imports: [FormField, RouterLink, Dialog, RiskBadge],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './formulario-fase2.page.html',
  styleUrl: './formulario-fase2.page.scss',
})
export class FormularioFase2Page {
  readonly codigoPuesto = input<string>();
  readonly seguimientoId = input<string>();

  private readonly api = inject(AdminApiService);
  private readonly router = inject(Router);
  private readonly hoy = inject(RELOJ)();
  private readonly dlgHistorial = viewChild.required<Dialog>('dlgHist');

  protected readonly cantidades = [
    { id: 'derivados', clave: 'cantidad_derivados_secundarios', etiqueta: 'Ciudadanos derivados a control secundario' },
    { id: 'inadmitidos', clave: 'cantidad_inadmitidos', etiqueta: 'Ciudadanos inadmitidos' },
    { id: 'con-anomalias', clave: 'cantidad_alertas_migratorias', etiqueta: 'Ciudadanos con anomalías migratorias' },
  ] as const;
  protected readonly fechaLarga = fechaLarga;
  protected readonly nombreFlujo = nombreFlujo;
  protected readonly nombrePais = nombrePais;
  protected readonly nombreEtareo = nombreEtareo;
  protected readonly nombreSexo = nombreSexo;

  protected readonly cargando = signal(true);
  protected readonly errorCarga = signal('');
  protected readonly errorEnvio = signal('');
  protected readonly codigo = signal('');
  protected readonly nombre = signal('');
  protected readonly tipo = signal<TipoEstablecimiento | null>(null);
  protected readonly seguimiento = signal<SeguimientoAnomalia | null>(null);
  protected readonly historial = signal<FormularioFase2[]>([]);
  protected readonly verFormulario = signal<FormularioFase2 | null>(null);
  protected readonly puestoIncompleto = computed(() => !!this.codigo() && !this.nombre());

  private readonly modelo = signal<ModeloFormulario>({ ...VACIO });
  protected readonly f = form(this.modelo, (p) => {
    required(p.acciones_operativas, { message: 'Describa las acciones operativas realizadas.' });
    maxLength(p.acciones_operativas, 5000, { message: 'Máximo 5000 caracteres.' });
    min(p.cantidad_derivados_secundarios, 0, { message: 'Debe ser 0 o mayor.' });
    min(p.cantidad_inadmitidos, 0, { message: 'Debe ser 0 o mayor.' });
    min(p.cantidad_alertas_migratorias, 0, { message: 'Debe ser 0 o mayor.' });
  });

  constructor() {
    inject(ThemeService).usarPorDefecto('light');
    combineLatest([toObservable(this.codigoPuesto), toObservable(this.seguimientoId)])
      .pipe(
        switchMap(([codigo, segId]) => {
          this.cargando.set(true);
          this.errorCarga.set('');
          this.errorEnvio.set('');
          this.modelo.set({ ...VACIO });
          this.codigo.set('');
          this.nombre.set('');
          this.tipo.set(null);
          this.seguimiento.set(null);
          this.historial.set([]);
          if (segId) {
            return this.api.seguimientoDetalle(Number(segId)).pipe(
              switchMap((seg) => {
                this.seguimiento.set(seg);
                return this.cargarPuesto(seg.s_id_dependencia, seg.nombre_dependencia);
              }),
              catchError(() => {
                this.errorCarga.set('No se encontró el seguimiento indicado.');
                return of(null);
              }),
            );
          }
          return codigo ? this.cargarPuesto(codigo, '') : of(null);
        }),
        takeUntilDestroyed(),
      )
      .subscribe(() => this.cargando.set(false));
  }

  private cargarPuesto(codigo: string, nombrePorDefecto: string) {
    this.codigo.set(codigo);
    this.nombre.set(nombrePorDefecto);
    this.tipo.set(null);
    return combineLatest([
      this.api.puesto(codigo).pipe(catchError(() => of(null))),
      this.api.formulariosPuesto(codigo).pipe(catchError(() => of([] as FormularioFase2[]))),
    ]).pipe(
      switchMap(([puesto, historial]) => {
        if (puesto) {
          this.nombre.set(puesto.nombre || nombrePorDefecto);
          this.tipo.set(puesto.tipo_establecimiento);
        }
        this.historial.set(historial);
        return of(true);
      }),
    );
  }

  protected abrirHistorial(form: FormularioFase2): void {
    this.verFormulario.set(form);
    this.dlgHistorial().abrir();
  }

  protected async guardar(ev: Event): Promise<void> {
    ev.preventDefault();
    const formulario = ev.currentTarget as HTMLFormElement;
    this.errorEnvio.set('');
    await submit(this.f, async () => {
      const m = this.modelo();
      const tipo = this.tipo();
      const vacio = (s: string) => (s.trim() ? s.trim() : null);
      try {
        const creado = await firstValueFrom(
          this.api.crearFormulario({
            codigo_puesto: this.codigo(),
            nombre_puesto: this.nombre(),
            // Como la V1: campo oculto vacío si el puesto no tiene tipo conocido
            tipo_establecimiento: tipo ?? '',
            fecha_anomalia: isoLocal(this.hoy),
            acciones_operativas: m.acciones_operativas.trim(),
            eventos_justificacion: tipo === 'PCM' ? vacio(m.eventos_justificacion) : null,
            cantidad_derivados_secundarios: tipo === 'PCM' ? m.cantidad_derivados_secundarios : null,
            cantidad_inadmitidos: tipo === 'PCM' ? m.cantidad_inadmitidos : null,
            cantidad_alertas_migratorias: tipo === 'PCM' ? m.cantidad_alertas_migratorias : null,
            eventos_pais_limitrofe: tipo === 'JZ' ? vacio(m.eventos_pais_limitrofe) : null,
            notas_adicionales: vacio(m.notas_adicionales),
            seguimiento_id: this.seguimiento()?.id,
          }),
        );
        await this.router.navigate(['/formulario-fase2-exito', creado.id]);
      } catch (e) {
        const errores = (e as { error?: { errores?: Record<string, string[]> } }).error?.errores;
        this.errorEnvio.set(errores ? Object.values(errores).flat().join(' ') : 'No se pudo guardar el formulario. Intente nuevamente.');
      }
      return undefined;
    });
    if (this.f().invalid()) {
      requestAnimationFrame(() => formulario.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus());
    }
  }
}
