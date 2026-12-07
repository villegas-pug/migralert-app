"""
Comando para analizar la distribución de outliers_arima en saftm_tabla_n4
"""
from django.core.management.base import BaseCommand
from django.db import connections


class Command(BaseCommand):
    help = 'Analiza la distribución de outliers_arima para entender los niveles de alerta'

    def handle(self, *args, **options):
        self.stdout.write('=' * 80)
        self.stdout.write('ANALISIS DE DISTRIBUCION DE OUTLIERS_ARIMA')
        self.stdout.write('=' * 80)
        
        try:
            connection = connections['alertas_db']
            
            with connection.cursor() as cursor:
                # 1. Distribución general de outliers_arima
                self.stdout.write('\n1. DISTRIBUCION GENERAL DE OUTLIERS_ARIMA...')
                cursor.execute("""
                    SELECT 
                        outliers_arima,
                        COUNT(*) as cantidad,
                        ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 2) as porcentaje
                    FROM saftm_tabla_n4
                    WHERE outliers_arima IS NOT NULL
                    GROUP BY outliers_arima
                    ORDER BY outliers_arima
                    LIMIT 20
                """)
                
                resultados = cursor.fetchall()
                self.stdout.write('\n   Valor | Cantidad      | Porcentaje')
                self.stdout.write('   ' + '-' * 50)
                for valor, cantidad, porcentaje in resultados:
                    self.stdout.write(f'   {valor:5} | {cantidad:13,} | {porcentaje:8}%')
                
                # 2. Agrupación por niveles de alerta
                self.stdout.write('\n2. AGRUPACION POR NIVELES DE ALERTA...')
                cursor.execute("""
                    SELECT 
                        nivel_alerta,
                        cantidad,
                        porcentaje,
                        min_valor,
                        max_valor,
                        promedio
                    FROM (
                        SELECT 
                            CASE 
                                WHEN outliers_arima = 0 THEN 'Sin alerta'
                                WHEN outliers_arima = 1 THEN 'Nivel 1 - Bajo'
                                WHEN outliers_arima BETWEEN 2 AND 3 THEN 'Nivel 2 - Medio'
                                WHEN outliers_arima BETWEEN 4 AND 9 THEN 'Nivel 3 - Alto'
                                WHEN outliers_arima >= 10 THEN 'Nivel 4 - Critico'
                                ELSE 'Otro'
                            END as nivel_alerta,
                            COUNT(*) as cantidad,
                            ROUND(COUNT(*) * 100.0 / SUM(COUNT(*)) OVER (), 2) as porcentaje,
                            MIN(outliers_arima) as min_valor,
                            MAX(outliers_arima) as max_valor,
                            AVG(outliers_arima) as promedio
                        FROM saftm_tabla_n4
                        WHERE outliers_arima IS NOT NULL
                        GROUP BY 
                            CASE 
                                WHEN outliers_arima = 0 THEN 'Sin alerta'
                                WHEN outliers_arima = 1 THEN 'Nivel 1 - Bajo'
                                WHEN outliers_arima BETWEEN 2 AND 3 THEN 'Nivel 2 - Medio'
                                WHEN outliers_arima BETWEEN 4 AND 9 THEN 'Nivel 3 - Alto'
                                WHEN outliers_arima >= 10 THEN 'Nivel 4 - Critico'
                                ELSE 'Otro'
                            END
                    ) subquery
                    ORDER BY 
                        CASE nivel_alerta
                            WHEN 'Sin alerta' THEN 0
                            WHEN 'Nivel 1 - Bajo' THEN 1
                            WHEN 'Nivel 2 - Medio' THEN 2
                            WHEN 'Nivel 3 - Alto' THEN 3
                            WHEN 'Nivel 4 - Critico' THEN 4
                            ELSE 5
                        END
                """)
                
                niveles = cursor.fetchall()
                self.stdout.write('\n   Nivel de Alerta        | Cantidad      | Porcentaje | Min | Max | Promedio')
                self.stdout.write('   ' + '-' * 75)
                for nivel, cantidad, porcentaje, min_val, max_val, promedio in niveles:
                    self.stdout.write(f'   {nivel:22} | {cantidad:13,} | {porcentaje:8}% | {min_val or 0:3} | {max_val or 0:3} | {promedio or 0:.2f}')
                
                # 3. Alertas por dependencia (solo con outliers > 0)
                self.stdout.write('\n3. TOP 10 DEPENDENCIAS CON MAS ALERTAS...')
                cursor.execute("""
                    SELECT 
                        "sIdDependencia",
                        COUNT(*) as total_alertas,
                        SUM(CASE WHEN outliers_arima = 1 THEN 1 ELSE 0 END) as nivel_1,
                        SUM(CASE WHEN outliers_arima BETWEEN 2 AND 3 THEN 1 ELSE 0 END) as nivel_2,
                        SUM(CASE WHEN outliers_arima BETWEEN 4 AND 9 THEN 1 ELSE 0 END) as nivel_3,
                        SUM(CASE WHEN outliers_arima >= 10 THEN 1 ELSE 0 END) as nivel_4,
                        MAX(outliers_arima) as max_outlier
                    FROM saftm_tabla_n4
                    WHERE outliers_arima > 0
                    GROUP BY "sIdDependencia"
                    ORDER BY total_alertas DESC
                    LIMIT 10
                """)
                
                dependencias = cursor.fetchall()
                self.stdout.write('\n   Dep | Total    | N1   | N2   | N3   | N4   | Max')
                self.stdout.write('   ' + '-' * 50)
                for dep, total, n1, n2, n3, n4, max_out in dependencias:
                    self.stdout.write(f'   {dep:3} | {total:8,} | {n1:5} | {n2:5} | {n3:5} | {n4:5} | {max_out or 0:3}')
                
                # 4. Alertas recientes (últimos 30 días)
                self.stdout.write('\n4. ALERTAS EN LOS ULTIMOS 30 DIAS...')
                cursor.execute("""
                    SELECT 
                        nivel_alerta,
                        cantidad
                    FROM (
                        SELECT 
                            CASE 
                                WHEN outliers_arima = 1 THEN 'Nivel 1 - Bajo'
                                WHEN outliers_arima BETWEEN 2 AND 3 THEN 'Nivel 2 - Medio'
                                WHEN outliers_arima BETWEEN 4 AND 9 THEN 'Nivel 3 - Alto'
                                WHEN outliers_arima >= 10 THEN 'Nivel 4 - Critico'
                            END as nivel_alerta,
                            COUNT(*) as cantidad
                        FROM saftm_tabla_n4
                        WHERE outliers_arima > 0
                            AND "dFechaControl" >= CURRENT_DATE - INTERVAL '30 days'
                        GROUP BY 
                            CASE 
                                WHEN outliers_arima = 1 THEN 'Nivel 1 - Bajo'
                                WHEN outliers_arima BETWEEN 2 AND 3 THEN 'Nivel 2 - Medio'
                                WHEN outliers_arima BETWEEN 4 AND 9 THEN 'Nivel 3 - Alto'
                                WHEN outliers_arima >= 10 THEN 'Nivel 4 - Critico'
                            END
                    ) subquery
                    ORDER BY 
                        CASE nivel_alerta
                            WHEN 'Nivel 1 - Bajo' THEN 1
                            WHEN 'Nivel 2 - Medio' THEN 2
                            WHEN 'Nivel 3 - Alto' THEN 3
                            WHEN 'Nivel 4 - Critico' THEN 4
                        END
                """)
                
                alertas_recientes = cursor.fetchall()
                if alertas_recientes:
                    self.stdout.write('\n   Nivel de Alerta        | Cantidad')
                    self.stdout.write('   ' + '-' * 40)
                    for nivel, cantidad in alertas_recientes:
                        self.stdout.write(f'   {nivel:22} | {cantidad:8,}')
                else:
                    self.stdout.write('\n   [INFO] No hay alertas en los ultimos 30 dias')
                
                # 5. Valores extremos
                self.stdout.write('\n5. VALORES EXTREMOS DE OUTLIERS_ARIMA...')
                cursor.execute("""
                    SELECT 
                        MIN(outliers_arima) as min_valor,
                        MAX(outliers_arima) as max_valor,
                        AVG(outliers_arima) as promedio,
                        PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY outliers_arima) as mediana,
                        PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY outliers_arima) as percentil_95,
                        PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY outliers_arima) as percentil_99
                    FROM saftm_tabla_n4
                    WHERE outliers_arima IS NOT NULL
                """)
                
                estadisticas = cursor.fetchone()
                if estadisticas:
                    min_val, max_val, promedio, mediana, p95, p99 = estadisticas
                    self.stdout.write(f'\n   Minimo: {min_val or 0}')
                    self.stdout.write(f'   Maximo: {max_val or 0}')
                    self.stdout.write(f'   Promedio: {promedio or 0:.2f}')
                    self.stdout.write(f'   Mediana: {mediana or 0:.2f}')
                    self.stdout.write(f'   Percentil 95: {p95 or 0:.2f}')
                    self.stdout.write(f'   Percentil 99: {p99 or 0:.2f}')
                
                self.stdout.write('\n' + '=' * 80)
                self.stdout.write('ANALISIS COMPLETADO')
                self.stdout.write('=' * 80)
                
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'\n[ERROR] Error al analizar: {str(e)}'))
            import traceback
            self.stdout.write(traceback.format_exc())

