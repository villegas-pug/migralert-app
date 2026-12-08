#!/usr/bin/env python
"""Script para analizar la tabla saftm_series_full_n4 actualizada"""
import os
import sys
import django

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'Alertas.settings')
django.setup()

from django.db import connections
from datetime import date, timedelta

connection = connections['alertas_db']
cursor = connection.cursor()

print("=" * 80)
print("ANALISIS COMPLETO DE saftm_series_full_n4")
print("=" * 80)

# 1. Verificar estructura de la tabla
print("\n1. ESTRUCTURA DE LA TABLA:")
print("-" * 80)
cursor.execute("""
    SELECT column_name, data_type, is_nullable
    FROM information_schema.columns 
    WHERE table_name = 'saftm_series_full_n4' 
    ORDER BY ordinal_position
""")
columnas = cursor.fetchall()
columnas_nombres = [c[0] for c in columnas]

print(f"Total columnas: {len(columnas)}")
for col in columnas:
    print(f"  - {col[0]}: {col[1]} (nullable: {col[2]})")

# 2. Verificar total de registros
print("\n2. TOTAL DE REGISTROS:")
print("-" * 80)
cursor.execute("SELECT COUNT(*) FROM saftm_series_full_n4")
total = cursor.fetchone()[0]
print(f"Total registros: {total:,}")

if total == 0:
    print("  [WARN] La tabla esta vacia")
    sys.exit(0)

# 3. Verificar rango de fechas
print("\n3. RANGO DE FECHAS:")
print("-" * 80)
cursor.execute("""
    SELECT 
        MIN("dFechaControl") as fecha_min,
        MAX("dFechaControl") as fecha_max,
        COUNT(DISTINCT "dFechaControl") as fechas_distintas,
        COUNT(DISTINCT "sIdDependencia") as dependencias_distintas
    FROM saftm_series_full_n4
""")
info = cursor.fetchone()
print(f"  Fecha minima: {info[0]}")
print(f"  Fecha maxima: {info[1]}")
print(f"  Fechas distintas: {info[2]:,}")
print(f"  Dependencias distintas: {info[3]:,}")

# 4. Verificar columnas de alertas
print("\n4. COLUMNAS DE ALERTAS:")
print("-" * 80)
tiene_outlier = 'outlier' in columnas_nombres
tiene_outliers_arima = 'outliers_arima' in columnas_nombres
tiene_desviaciones = 'desviaciones' in columnas_nombres

print(f"  - outlier: {tiene_outlier}")
print(f"  - outliers_arima: {tiene_outliers_arima}")
print(f"  - desviaciones: {tiene_desviaciones}")

# 5. Estadísticas de alertas
if tiene_outlier:
    print("\n5. ESTADISTICAS DE outlier:")
    print("-" * 80)
    cursor.execute("""
        SELECT 
            COUNT(*) as total,
            COUNT(CASE WHEN "outlier" IS NULL THEN 1 END) as nulls,
            COUNT(CASE WHEN "outlier" = 0 THEN 1 END) as ceros,
            COUNT(CASE WHEN "outlier" > 0 THEN 1 END) as positivos,
            COUNT(CASE WHEN "outlier" >= 1 THEN 1 END) as alertas,
            MIN("outlier") as min_val,
            MAX("outlier") as max_val,
            AVG("outlier") as avg_val
        FROM saftm_series_full_n4
    """)
    stats = cursor.fetchone()
    print(f"  Total registros: {stats[0]:,}")
    print(f"  Valores NULL: {stats[1]:,}")
    print(f"  Valores = 0: {stats[2]:,}")
    print(f"  Valores > 0: {stats[3]:,}")
    print(f"  Alertas (>= 1): {stats[4]:,}")
    print(f"  Minimo: {stats[5]}")
    print(f"  Maximo: {stats[6]}")
    print(f"  Promedio: {stats[7]:.2f}")

if tiene_outliers_arima:
    print("\n6. ESTADISTICAS DE outliers_arima:")
    print("-" * 80)
    cursor.execute("""
        SELECT 
            COUNT(*) as total,
            COUNT(CASE WHEN "outliers_arima" IS NULL THEN 1 END) as nulls,
            COUNT(CASE WHEN "outliers_arima" = 0 THEN 1 END) as ceros,
            COUNT(CASE WHEN "outliers_arima" > 0 THEN 1 END) as positivos,
            COUNT(CASE WHEN "outliers_arima" >= 1 THEN 1 END) as alertas,
            MIN("outliers_arima") as min_val,
            MAX("outliers_arima") as max_val,
            AVG("outliers_arima") as avg_val
        FROM saftm_series_full_n4
    """)
    stats = cursor.fetchone()
    print(f"  Total registros: {stats[0]:,}")
    print(f"  Valores NULL: {stats[1]:,}")
    print(f"  Valores = 0: {stats[2]:,}")
    print(f"  Valores > 0: {stats[3]:,}")
    print(f"  Alertas (>= 1): {stats[4]:,}")
    print(f"  Minimo: {stats[5]}")
    print(f"  Maximo: {stats[6]}")
    print(f"  Promedio: {stats[7]:.2f}")

if tiene_desviaciones:
    print("\n7. ESTADISTICAS DE desviaciones:")
    print("-" * 80)
    cursor.execute("""
        SELECT 
            COUNT(*) as total,
            COUNT(CASE WHEN "desviaciones" IS NULL THEN 1 END) as nulls,
            COUNT(CASE WHEN "desviaciones" < 3 THEN 1 END) as menores_3,
            COUNT(CASE WHEN "desviaciones" >= 3 THEN 1 END) as alertas,
            MIN("desviaciones") as min_val,
            MAX("desviaciones") as max_val,
            AVG("desviaciones") as avg_val
        FROM saftm_series_full_n4
    """)
    stats = cursor.fetchone()
    print(f"  Total registros: {stats[0]:,}")
    print(f"  Valores NULL: {stats[1]:,}")
    print(f"  Valores < 3: {stats[2]:,}")
    print(f"  Alertas (>= 3): {stats[3]:,}")
    print(f"  Minimo: {stats[4]}")
    print(f"  Maximo: {stats[5]}")
    print(f"  Promedio: {stats[6]:.2f}")

# 6. Verificar alertas en el rango objetivo
print("\n8. ALERTAS EN RANGO OBJETIVO (2025-12-19 a 2025-12-25):")
print("-" * 80)
fecha_hasta = date(2025, 12, 25)
fecha_desde = fecha_hasta - timedelta(days=6)

# Determinar qué columna usar
col_alerta = None
if tiene_outlier:
    col_alerta = 'outlier'
elif tiene_outliers_arima:
    col_alerta = 'outliers_arima'
elif tiene_desviaciones:
    col_alerta = 'desviaciones'

if col_alerta:
    if col_alerta == 'desviaciones':
        query = f'''
            SELECT 
                "sIdDependencia",
                COUNT(*) as total,
                MAX("{col_alerta}") as max_val
            FROM saftm_series_full_n4
            WHERE "dFechaControl" >= %s 
                AND "dFechaControl" <= %s 
                AND "{col_alerta}" >= 3
            GROUP BY "sIdDependencia"
            ORDER BY total DESC
        '''
    else:
        query = f'''
            SELECT 
                "sIdDependencia",
                COUNT(*) as total,
                MAX("{col_alerta}") as max_val
            FROM saftm_series_full_n4
            WHERE "dFechaControl" >= %s 
                AND "dFechaControl" <= %s 
                AND "{col_alerta}" >= 1
            GROUP BY "sIdDependencia"
            ORDER BY total DESC
        '''
    
    cursor.execute(query, [fecha_desde, fecha_hasta])
    alertas_rango = cursor.fetchall()
    
    print(f"Usando columna: {col_alerta}")
    print(f"Dependencias con alertas: {len(alertas_rango)}")
    
    if alertas_rango:
        for row in alertas_rango[:20]:
            print(f"  {row[0]}: {row[1]} alertas (max {col_alerta}: {row[2]})")
    else:
        print("  [WARN] No hay alertas en este rango")
        
        # Buscar alertas en cualquier fecha reciente
        print("\n9. BUSCANDO ALERTAS EN FECHAS RECIENTES:")
        print("-" * 80)
        if col_alerta == 'desviaciones':
            query_reciente = f'''
                SELECT 
                    "sIdDependencia",
                    "dFechaControl",
                    "{col_alerta}",
                    COUNT(*) as total
                FROM saftm_series_full_n4
                WHERE "{col_alerta}" >= 3
                GROUP BY "sIdDependencia", "dFechaControl", "{col_alerta}"
                ORDER BY "dFechaControl" DESC, "{col_alerta}" DESC
                LIMIT 20
            '''
        else:
            query_reciente = f'''
                SELECT 
                    "sIdDependencia",
                    "dFechaControl",
                    "{col_alerta}",
                    COUNT(*) as total
                FROM saftm_series_full_n4
                WHERE "{col_alerta}" >= 1
                GROUP BY "sIdDependencia", "dFechaControl", "{col_alerta}"
                ORDER BY "dFechaControl" DESC, "{col_alerta}" DESC
                LIMIT 20
            '''
        
        cursor.execute(query_reciente)
        alertas_recientes = cursor.fetchall()
        
        if alertas_recientes:
            print(f"Alertas encontradas (cualquier fecha): {len(alertas_recientes)}")
            for row in alertas_recientes:
                print(f"  {row[0]} - {row[1]} - {col_alerta}: {row[2]} - registros: {row[3]}")
        else:
            print("  [WARN] No se encontraron alertas en ninguna fecha")
else:
    print("  [ERROR] No se encontro columna de alertas conocida")

# 7. Ejemplos de registros
print("\n10. EJEMPLOS DE REGISTROS:")
print("-" * 80)
cursor.execute("""
    SELECT *
    FROM saftm_series_full_n4
    ORDER BY "dFechaControl" DESC
    LIMIT 5
""")
ejemplos = cursor.fetchall()
columnas_desc = [desc[0] for desc in cursor.description]

print(f"Ultimos 5 registros:")
for i, row in enumerate(ejemplos, 1):
    print(f"\n  Registro {i}:")
    for j, col in enumerate(columnas_desc):
        valor = row[j]
        if valor is not None:
            print(f"    {col}: {valor}")

print("\n" + "=" * 80)

