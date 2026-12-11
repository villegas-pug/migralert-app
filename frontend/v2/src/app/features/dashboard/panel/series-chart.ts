import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { LineChart, ScatterChart } from 'echarts/charts';
import { DataZoomComponent, GridComponent, LegendComponent, MarkAreaComponent, MarkLineComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { fechaCorta, parseIsoLocal } from '../../../core/domain/fechas';
import { MotionService, MOVIMIENTO } from '../../../core/ui/motion';
import { Tema } from '../../../core/ui/theme.service';

echarts.use([LineChart, ScatterChart, GridComponent, TooltipComponent, LegendComponent, DataZoomComponent, MarkAreaComponent, MarkLineComponent, CanvasRenderer]);

export interface PuntoSerie {
  fecha: string; // YYYY-MM-DD
  registros: number | null;
  anomalia: boolean; // outliers_arima > 0 (criterio de los puntos del gráfico en la V1)
  desviaciones: number | null;
}

/** Histórico diario con ventana semanal, anomalías marcadas y zoom. */
@Component({
  selector: 'ma-series-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div #grafico class="grafico" role="img" [attr.aria-label]="descripcion()"></div>
    @if (detalleDia(); as dia) {
      <section class="dia" aria-label="Registro diario">
        <div class="dia__nav">
          <button type="button" class="btn btn--sm" aria-label="Día anterior" [disabled]="indiceActivo() === 0" (click)="seleccionar(indiceActivo() - 1)">‹</button>
          <strong>{{ dia.fecha }}</strong>
          <button type="button" class="btn btn--sm" aria-label="Día siguiente" [disabled]="indiceActivo() === puntos().length - 1" (click)="seleccionar(indiceActivo() + 1)">›</button>
          <button #elegir type="button" class="btn btn--sm dia__elegir" aria-haspopup="dialog" (click)="fechas.showModal()">
            <i class="fa-solid fa-calendar-days" aria-hidden="true"></i> Elegir fecha
          </button>
        </div>
        <div class="dia__valor" aria-live="polite">
          <span class="dia__cifra">{{ dia.registros }}</span>
          <span [class.anomalia]="dia.anomalia">{{ dia.estado }}</span>
          @if (dia.variacion) { <span class="dia__variacion">{{ dia.variacion }}</span> }
          @if (fueraDelZoom()) { <span>Fecha fuera del tramo ampliado</span> }
        </div>
      </section>
      <dialog #fechas class="fechas" aria-labelledby="fechas-historico" (close)="elegir.focus()">
        <header>
          <h4 id="fechas-historico">Elegir fecha · últimos {{ puntos().length }} días</h4>
          <button autofocus type="button" class="btn btn--sm" aria-label="Cerrar calendario" (click)="fechas.close()">×</button>
        </header>
        <p class="fechas__leyenda">● Anomalía · – Sin dato</p>
        <div class="fechas__dias">
          @for (punto of puntos(); track punto.fecha; let i = $index) {
            <button type="button" class="btn btn--sm" [attr.aria-pressed]="i === indiceActivo()"
              [attr.aria-label]="etiquetaFecha(i)" (click)="seleccionar(i); fechas.close()">
              {{ fechaCorta(punto.fecha) }}
              @if (punto.anomalia) { <span class="anomalia" aria-hidden="true">●</span> }
              @else if (punto.registros === null) { <span aria-hidden="true">–</span> }
            </button>
          }
        </div>
      </dialog>
    }
  `,
  styles: `
    :host { display: flex; flex-direction: column; min-width: 0; gap: 5px; }
    .grafico { width: 100%; height: clamp(240px, 34dvh, 340px); }
    .dia { display: grid; gap: 4px; padding: 6px 8px; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius-sm); }
    .dia__nav, .dia__valor { display: flex; flex-wrap: wrap; align-items: center; gap: 3px 8px; font-size: var(--fs-xs); }
    .dia__nav .btn { padding-inline: 7px; }
    .dia__elegir { margin-inline-start: auto; }
    .dia__valor { color: var(--text-muted); }
    .dia__cifra { font-size: var(--fs-md); font-weight: 700; color: var(--text); }
    .dia__variacion { color: var(--accent); }
    .anomalia { color: var(--risk-high-text); font-weight: 650; }
    .fechas { width: min(520px, calc(100% - 24px)); max-height: calc(100dvh - 24px); color: var(--text); background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius-lg); padding: 12px; box-shadow: var(--shadow); }
    .fechas::backdrop { background: rgb(0 0 0 / .24); }
    .fechas header { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .fechas__leyenda { font-size: var(--fs-xs); color: var(--text-muted); }
    .fechas__dias { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 5px; }
    .fechas__dias .btn { padding-inline: 2px; }
    .fechas__dias [aria-pressed='true'] { border-color: var(--accent); background: var(--accent-soft); }
    @media (min-width: 1280px) and (min-height: 600px) {
      :host { flex: 1; min-height: 0; }
      .grafico { flex: 1 1 0; height: auto; min-height: 130px; }
    }
  `,
})
export class SeriesChart {
  readonly puntos = input.required<PuntoSerie[]>();
  readonly flujo = input.required<string>();
  readonly tema = input<Tema>('dark');
  private readonly el = viewChild.required<ElementRef<HTMLDivElement>>('grafico');
  private readonly fechaActiva = signal<string | null>(null);
  protected readonly fechaCorta = fechaCorta;
  private readonly tramo = signal({ start: 0, end: 100 });
  protected readonly indiceActivo = computed(() => {
    const indice = this.puntos().findIndex(punto => punto.fecha === this.fechaActiva());
    return indice >= 0 ? indice : this.puntos().length - 1;
  });
  protected readonly fueraDelZoom = computed(() => {
    const { start, end } = this.tramo();
    const ultimo = Math.max(0, this.puntos().length - 1);
    const indice = this.indiceActivo();
    return indice < Math.round(start * ultimo / 100) || indice > Math.round(end * ultimo / 100);
  });
  protected readonly detalleDia = computed(() => this.resumenDia(this.indiceActivo()));
  private readonly fechaCompleta = new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  private readonly fechaBreve = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' });
  private readonly cantidad = new Intl.NumberFormat('es-PE');
  private readonly diferencia = new Intl.NumberFormat('es-PE', { signDisplay: 'exceptZero' });
  private readonly porcentaje = new Intl.NumberFormat('es-PE', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
  private chart: echarts.ECharts | null = null;
  private readonly destroyRef = inject(DestroyRef);
  private readonly motion = inject(MotionService);

  protected readonly descripcion = () => {
    const p = this.puntos();
    const anom = p.filter((x) => x.anomalia).length;
    return `Gráfico de registros diarios de ${p.length} días con ${anom} días con anomalía detectada.`;
  };

  constructor() {
    afterNextRender(() => {
      this.chart = echarts.init(this.el().nativeElement, undefined, { renderer: 'canvas' });
      this.chart.getZr().on('click', ({ offsetX, offsetY }) => {
        if (!this.chart?.containPixel({ gridIndex: 0 }, [offsetX, offsetY])) return;
        const [coordenada] = this.chart.convertFromPixel({ gridIndex: 0 }, [offsetX, offsetY]);
        const indice = Math.round(coordenada);
        this.seleccionar(indice);
      });
      this.chart.on('datazoom', () => {
        const zoom = (this.chart?.getOption() as { dataZoom?: { start: number; end: number }[] })?.dataZoom?.[0];
        if (zoom) this.tramo.set({ start: zoom.start, end: zoom.end });
      });
      const ro = new ResizeObserver(() => this.chart?.resize());
      ro.observe(this.el().nativeElement);
      this.destroyRef.onDestroy(() => {
        ro.disconnect();
        this.chart?.dispose();
      });
      this.dibujar();
    });
    effect(() => {
      this.puntos();
      this.fechaActiva.set(null);
      this.tramo.set({ start: 0, end: 100 });
    });
    effect(() => {
      this.puntos();
      this.tema();
      untracked(() => this.dibujar());
    });
    effect(() => {
      this.dibujarFecha(this.fueraDelZoom() ? -1 : this.indiceActivo());
    });
  }

  protected seleccionar(indice: number): void {
    const punto = this.puntos()[indice];
    if (punto) this.fechaActiva.set(punto.fecha);
  }

  protected etiquetaFecha(indice: number): string {
    const dia = this.resumenDia(indice);
    return dia ? `${dia.fecha} · ${dia.registros} · ${dia.estado}` : '';
  }

  private dibujarFecha(indice: number): void {
    const punto = this.puntos()[indice];
    this.chart?.setOption({
      series: [{ id: 'registros', markLine: { silent: true, symbol: 'none', label: { show: false },
        lineStyle: { color: this.tema() === 'dark' ? '#a5bac5' : '#4b6270', type: 'dashed' },
        data: punto ? [{ xAxis: indice }] : [] } }],
    });
  }

  private resumenDia(indice: number) {
    const dia = this.puntos()[indice];
    const previo = this.puntos()[indice - 1];
    if (!dia) return null;
    let variacion = '';
    if (dia.registros !== null && previo && previo.registros !== null) {
      const delta = dia.registros - previo.registros;
      const direccion = delta > 0 ? '↑' : delta < 0 ? '↓' : '→';
      const relativo = previo.registros === 0 ? '' : ' (' + this.porcentaje.format(delta / previo.registros) + ')';
      variacion = direccion + ' ' + this.diferencia.format(delta) + relativo + ' frente al ' + this.fechaBreve.format(parseIsoLocal(previo.fecha));
    }
    return {
      fecha: this.fechaCompleta.format(parseIsoLocal(dia.fecha)),
      registros: dia.registros === null ? 'Sin dato informado' : this.cantidad.format(dia.registros) + ' registros',
      variacion,
      anomalia: dia.anomalia,
      estado: dia.anomalia ? '● Anomalía detectada' : dia.registros === null ? 'Estado no disponible' : '○ Sin anomalía detectada',
    };
  }

  private dibujar(): void {
    if (!this.chart) return;
    const p = this.puntos();
    const oscuro = this.tema() === 'dark';
    const texto = oscuro ? '#eef5f7' : '#142535';
    const tenue = oscuro ? '#a5bac5' : '#4b6270';
    const rejilla = oscuro ? '#2b4151' : '#d1dde2';
    const linea = oscuro ? '#71decf' : '#086c66';
    const etiquetas = p.map((x) => fechaCorta(x.fecha));
    const inicio7 = etiquetas[Math.max(0, etiquetas.length - 7)];
    const fin7 = etiquetas[etiquetas.length - 1];

    this.chart.setOption(
      {
        backgroundColor: 'transparent',
        textStyle: { color: texto, fontFamily: "'Inter Variable', Inter, system-ui, sans-serif" },
        animation: !this.motion.reducido(),
        animationDuration: MOVIMIENTO.lento * 2,
        animationDurationUpdate: MOVIMIENTO.lento,
        animationEasing: 'cubicOut',
        animationEasingUpdate: 'cubicOut',
        grid: { left: 47, right: 13, top: 39, bottom: 37 },
        legend: { top: 4, left: 'center', textStyle: { color: tenue, fontSize: 11 }, itemWidth: 12, itemHeight: 9 },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'line' },
          confine: true,
          backgroundColor: oscuro ? '#14212e' : '#ffffff',
          borderColor: rejilla,
          textStyle: { color: texto },
          show: matchMedia('(hover: hover) and (pointer: fine)').matches,
          transitionDuration: this.motion.reducido() ? 0 : MOVIMIENTO.rapido / 1000,
          padding: [10, 13],
          borderRadius: 8,
          formatter: (params: unknown) => {
            const lista = params as Array<{ dataIndex: number }>;
            const dia = this.resumenDia(lista[0]?.dataIndex ?? -1);
            if (!dia) return '';
            const color = dia.anomalia ? (oscuro ? '#ffacac' : '#a02327') : tenue;
            return '<div style="font-size:12px;color:' + tenue + '">' + dia.fecha + '</div>' +
              '<strong style="font-size:18px">' + dia.registros + '</strong>' +
              (dia.variacion ? '<div style="color:' + linea + '">' + dia.variacion + '</div>' : '') +
              '<div style="margin-top:5px;color:' + color + '">' + dia.estado + '</div>';
          },
        },
        xAxis: {
          type: 'category',
          data: etiquetas,
          axisLabel: { color: tenue, fontSize: 10, hideOverlap: true },
          axisLine: { lineStyle: { color: rejilla } },
        },
        yAxis: {
          type: 'value',
          name: 'Registros',
          nameTextStyle: { color: tenue, fontSize: 11 },
          axisLabel: { color: tenue, fontSize: 10 },
          splitLine: { lineStyle: { color: rejilla } },
        },
        dataZoom: [
          { type: 'inside', start: 0, end: 100 },
          { type: 'slider', height: 14, bottom: 3, borderColor: rejilla, textStyle: { color: tenue, fontSize: 10 } },
        ],
        series: [
          {
            id: 'registros',
            name: 'Registros',
            type: 'line',
            data: p.map((x) => x.registros),
            smooth: false,
            areaStyle: { color: linea, opacity: 0.10 },
            markArea: {
              silent: true,
              itemStyle: { color: oscuro ? 'rgba(113,222,207,0.12)' : 'rgba(8,108,102,0.09)' },
              label: { show: true, position: 'insideTop', color: tenue, fontSize: 10, formatter: 'Últimos 7 días' },
              data: [[{ xAxis: inicio7 }, { xAxis: fin7 }]],
            },
            symbol: 'none',
            lineStyle: { color: linea, width: 2 },
            itemStyle: { color: linea },
          },
          {
            name: 'Anomalía detectada',
            type: 'scatter',
            data: p.map((x) => (x.anomalia ? x.registros : null)),
            symbolSize: 9,
            itemStyle: { color: '#ef4444', borderColor: '#ffffff', borderWidth: 1 },
            z: 5,
            // Primera carga: los puntos de anomalía aparecen cuando la línea ya pasó por ellos
            animationDuration: MOVIMIENTO.lento,
            animationDelay: (indice: number) => MOVIMIENTO.lento + indice * 14,
          },
        ],
      },
      { notMerge: true },
    );
    this.dibujarFecha(this.fueraDelZoom() ? -1 : this.indiceActivo());
  }
}
