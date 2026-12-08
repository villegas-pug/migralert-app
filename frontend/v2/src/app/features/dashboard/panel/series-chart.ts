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
 * (claras) y con anomalía (#ff8a80), puntos "Outliers detectados", línea de registros y sombreado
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
    const texto = oscuro ? '#e6edf7' : '#0f172a';
    const tenue = oscuro ? '#9fb0cc' : '#475569';
    const rejilla = oscuro ? '#2a3752' : '#e2e8f0';
    const etiquetas = p.map((x) => fechaCorta(x.fecha));
    const inicio7 = etiquetas[Math.max(0, etiquetas.length - 7)];
    const fin7 = etiquetas[etiquetas.length - 1];

    this.chart.setOption(
      {
        backgroundColor: 'transparent',
        textStyle: { color: texto, fontFamily: "'Inter Variable', Inter, system-ui, sans-serif" },
        grid: { left: 48, right: 16, top: 40, bottom: 64 },
        legend: { top: 4, textStyle: { color: tenue, fontSize: 11 }, itemWidth: 14, itemHeight: 10 },
        tooltip: {
          trigger: 'axis',
          axisPointer: { type: 'shadow' },
          backgroundColor: oscuro ? '#111a2e' : '#ffffff',
          borderColor: rejilla,
          textStyle: { color: texto },
          formatter: (params: unknown) => {
            const lista = params as Array<{ dataIndex: number }>;
            const x = p[lista[0]?.dataIndex ?? 0];
            if (!x) return '';
            const estado = x.anomalia
              ? '<span style="color:#ef4444;font-weight:700">● Anomalía detectada</span>'
              : '<span>○ Sin anomalía</span>';
            const desv = x.desviaciones !== null ? `<br/>Desviaciones: ${x.desviaciones}` : '';
            return `<strong>${fechaLarga(x.fecha)}</strong><br/>Flujo: ${this.flujo()}<br/>Registros: <strong>${x.registros}</strong><br/>${estado}${desv}`;
          },
        },
        xAxis: {
          type: 'category',
          data: etiquetas,
          axisLabel: { color: tenue, fontSize: 10, rotate: 45 },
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
            name: 'Registros sin anomalía',
            type: 'bar',
            stack: 'reg',
            data: p.map((x) => (x.anomalia ? null : x.registros)),
            itemStyle: { color: oscuro ? '#e2e8f0' : '#ffffff', borderColor: '#999999', borderWidth: 1 },
            markArea: {
              silent: true,
              itemStyle: { color: oscuro ? 'rgba(56,189,248,0.10)' : 'rgba(26,69,148,0.08)' },
              label: { show: true, position: 'insideTop', color: tenue, fontSize: 10, formatter: 'Últimos 7 días' },
              data: [[{ xAxis: inicio7 }, { xAxis: fin7 }]],
            },
          },
          {
            name: 'Registros con anomalía',
            type: 'bar',
            stack: 'reg',
            data: p.map((x) => (x.anomalia ? x.registros : null)),
            itemStyle: { color: '#ff8a80' },
          },
          {
            name: 'Cantidad de registros',
            type: 'line',
            data: p.map((x) => x.registros),
            smooth: true,
            symbol: 'none',
            lineStyle: { color: '#3b82f6', width: 2 },
            itemStyle: { color: '#3b82f6' },
          },
          {
            name: 'Outliers detectados',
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
