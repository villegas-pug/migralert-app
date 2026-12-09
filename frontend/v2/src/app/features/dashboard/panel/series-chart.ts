import { ChangeDetectionStrategy, Component, DestroyRef, ElementRef, afterNextRender, effect, inject, input, viewChild } from '@angular/core';
import { BarChart, LineChart, ScatterChart } from 'echarts/charts';
import { DataZoomComponent, GridComponent, LegendComponent, MarkAreaComponent, TooltipComponent } from 'echarts/components';
import * as echarts from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { fechaCorta, fechaLarga } from '../../../core/domain/fechas';
import { Tema } from '../../../core/ui/theme.service';

echarts.use([BarChart, LineChart, ScatterChart, GridComponent, TooltipComponent, LegendComponent, DataZoomComponent, MarkAreaComponent, CanvasRenderer]);

export interface PuntoSerie {
  fecha: string; // YYYY-MM-DD
  registros: number;
  anomalia: boolean; // outliers_arima > 0 (criterio de los puntos del gráfico en la V1)
  desviaciones: number | null;
}

/**
 * Gráfico de 30 días de una serie. Replica `graficos_series.js` de la V1: barras sin anomalía
 * (claras) y con anomalía, puntos de anomalía, línea de registros y sombreado
 * de los últimos 7 días. Añade zoom (dataZoom) y tooltip con fecha, flujo y estado (PD-006).
 */
@Component({
  selector: 'ma-series-chart',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div #grafico class="grafico" role="img" [attr.aria-label]="descripcion()"></div>`,
  styles: `
    :host { display: block; }
    .grafico { width: 100%; height: 300px; }
  `,
})
export class SeriesChart {
  readonly puntos = input.required<PuntoSerie[]>();
  readonly flujo = input.required<string>();
  readonly tema = input<Tema>('dark');
  private readonly el = viewChild.required<ElementRef<HTMLDivElement>>('grafico');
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
      this.tema();
      this.dibujar();
    });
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
        grid: { left: 62, right: 18, top: 64, bottom: 62 },
        legend: { top: 4, left: 'center', textStyle: { color: tenue, fontSize: 11 }, itemWidth: 12, itemHeight: 9 },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: oscuro ? '#14212e' : '#ffffff',
          borderColor: rejilla,
          textStyle: { color: texto },
          formatter: (params: unknown) => {
            const lista = params as Array<{ dataIndex: number }>;
            const x = p[lista[0]?.dataIndex ?? 0];
            if (!x) return '';
            const estado = x.anomalia
              ? `<span style="color:${oscuro ? '#ffacac' : '#a02327'};font-weight:700">● Anomalía detectada</span>`
              : '<span>○ Sin anomalía</span>';
            const desv = x.desviaciones !== null ? `<br/>Desviaciones: ${x.desviaciones}` : '';
            return `<strong>${fechaLarga(x.fecha)}</strong><br/>Flujo: ${this.flujo()}<br/>Registros: <strong>${x.registros}</strong><br/>${estado}${desv}`;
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
          { type: 'slider', height: 18, bottom: 6, borderColor: rejilla, textStyle: { color: tenue, fontSize: 10 } },
        ],
        series: [
          {
            name: 'Sin anomalía',
            type: 'bar',
            stack: 'reg',
            data: p.map((x) => (x.anomalia ? null : x.registros)),
            itemStyle: { color: oscuro ? '#59737e' : '#c4d5dc', borderRadius: [3, 3, 0, 0] },
            markArea: {
              silent: true,
              itemStyle: { color: oscuro ? 'rgba(113,222,207,0.12)' : 'rgba(8,108,102,0.09)' },
              label: { show: true, position: 'insideTop', color: tenue, fontSize: 10, formatter: 'Últimos 7 días' },
              data: [[{ xAxis: inicio7 }, { xAxis: fin7 }]],
            },
          },
          {
            name: 'Con anomalía',
            type: 'bar',
            stack: 'reg',
            data: p.map((x) => (x.anomalia ? x.registros : null)),
            itemStyle: { color: '#ec847d', borderRadius: [3, 3, 0, 0] },
          },
          {
            name: 'Registros',
            type: 'line',
            data: p.map((x) => x.registros),
            smooth: true,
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
