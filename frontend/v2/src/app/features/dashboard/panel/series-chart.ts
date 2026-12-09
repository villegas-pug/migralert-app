import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, computed, effect, inject, input, signal, viewChild } from '@angular/core';
import { LineChart, ScatterChart } from 'echarts/charts';
import { DataZoomComponent, GridComponent, LegendComponent, MarkAreaComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { fechaCorta, parseIsoLocal } from '../../../core/domain/fechas';
import { Tema } from '../../../core/ui/theme.service';

echarts.use([LineChart, ScatterChart, GridComponent, TooltipComponent, LegendComponent, DataZoomComponent, MarkAreaComponent, CanvasRenderer]);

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
      <div class="dia">
        <div class="dia__valor" aria-live="polite">
          <strong>{{ dia.fecha }}</strong>
          <span class="dia__cifra">{{ dia.registros }}</span>
          @if (dia.variacion) { <span class="dia__variacion">{{ dia.variacion }}</span> }
          <span [class.anomalia]="dia.anomalia">{{ dia.estado }}</span>
        </div>
        <label class="dia__selector">
          Explorar fecha
          <input type="range" min="0" [max]="puntos().length - 1" [value]="indiceActivo()"
            [attr.aria-valuetext]="dia.fecha" (input)="fechaActiva.set(+$any($event.target).value)" />
        </label>
      </div>
    }
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .grafico { width: 100%; height: clamp(240px, 34dvh, 340px); }
    .dia { display: flex; flex-wrap: wrap; gap: 8px; padding: 8px; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius-sm); }
    .dia__valor, .dia__selector { display: grid; flex: 1 1 140px; gap: 2px; min-width: 0; color: var(--text-muted); font-size: var(--fs-xs); }
    .dia__cifra { font-size: var(--fs-md); font-weight: 700; color: var(--text); }
    .dia__variacion { color: var(--accent); }
    .dia .anomalia { color: var(--risk-high-text); font-weight: 650; }
    input { width: 100%; accent-color: var(--accent); }
  `,
})
export class SeriesChart {
  readonly puntos = input.required<PuntoSerie[]>();
  readonly flujo = input.required<string>();
  readonly tema = input<Tema>('dark');
  private readonly el = viewChild.required<ElementRef<HTMLDivElement>>('grafico');
  protected readonly fechaActiva = signal<number | null>(null);
  protected readonly indiceActivo = computed(() => Math.min(this.puntos().length - 1, this.fechaActiva() ?? this.puntos().length - 1));
  protected readonly detalleDia = computed(() => this.resumenDia(this.indiceActivo()));
  private readonly fechaCompleta = new Intl.DateTimeFormat('es-PE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  private readonly fechaBreve = new Intl.DateTimeFormat('es-PE', { day: 'numeric', month: 'short' });
  private readonly cantidad = new Intl.NumberFormat('es-PE');
  private readonly diferencia = new Intl.NumberFormat('es-PE', { signDisplay: 'exceptZero' });
  private readonly porcentaje = new Intl.NumberFormat('es-PE', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' });
  private chart: echarts.ECharts | null = null;
  private readonly destroyRef = inject(DestroyRef);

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
        if (indice >= 0 && indice < this.puntos().length) this.fechaActiva.set(indice);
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
    });
    effect(() => {
      this.puntos();
      this.tema();
      this.dibujar();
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
        animation: !matchMedia('(prefers-reduced-motion: reduce)').matches,
        grid: { left: 52, right: 13, top: 43, bottom: 42 },
        legend: { top: 4, left: 'center', textStyle: { color: tenue, fontSize: 11 }, itemWidth: 12, itemHeight: 9 },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'line' },
          confine: true,
          backgroundColor: oscuro ? '#14212e' : '#ffffff',
          borderColor: rejilla,
          textStyle: { color: texto },
          show: matchMedia('(hover: hover) and (pointer: fine)').matches,
          transitionDuration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.14,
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
          },
        ],
      },
      { notMerge: true },
    );
  }
}
