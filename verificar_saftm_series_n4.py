#!/usr/bin/env python
"""Script para verificar saftm_series_n4 que tiene datos"""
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
print("VERIFICACION DE saftm_series_n4 (tabla con datos)")
print("=" * 80)

# Verificar columnas
cursor.execute("""
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'saftm_series_n4' 
    ORDER BY ordinal_position
""")
columnas = cursor.fetchall()
columnas_nombres = [c[0] for c in columnas]

print(f"\nColumnas encontradas ({len(columnas)}):")
for col in columnas:
    print(f"  - {col[0]}: {col[1]}")

# Verificar si tiene columna outlier
tiene_outlier = 'outlier' in columnas_nombres
tiene_outliers_arima = 'outliers_arima' in columnas_nombres
tiene_desviaciones = 'desviaciones' in columnas_nombres

print(f"\nColumnas de alertas:")
print(f"  - outlier: {tiene_outlier}")
print(f"  - outliers_arima: {tiene_outliers_arima}")
print(f"  - desviaciones: {tiene_desviaciones}")

# Verificar rango de fechas
cursor.execute("""
    SELECT 
        MIN("dFechaControl") as fecha_min,
        MAX("dFechaControl") as fecha_max,
        COUNT(*) as total
    FROM saftm_series_n4
""")
info = cursor.fetchone()
print(f"\nRango de fechas:")
print(f"  Fecha mínima: {info[0]}")
print(f"  Fecha máxima: {info[1]}")
print(f"  Total registros: {info[2]:,}")

# Verificar alertas
if tiene_outlier:
    cursor.execute('SELECT COUNT(*) FROM saftm_series_n4 WHERE "outlier" >= 1')
    total_alertas = cursor.fetchone()[0]
    print(f"\nTotal registros con outlier >= 1: {total_alertas:,}")
    
    if total_alertas > 0:
        # Rango de fechas con alertas
        cursor.execute("""
            SELECT 
                MIN("dFechaControl") as fecha_min,
                MAX("dFechaControl") as fecha_max,
                COUNT(DISTINCT "sIdDependencia") as dependencias
            FROM saftm_series_n4
            WHERE "outlier" >= 1
        """)
        info_alertas = cursor.fetchone()
        print(f"\nRango de fechas con alertas:")
        print(f"  Fecha mínima: {info_alertas[0]}")
        print(f"  Fecha máxima: {info_alertas[1]}")
        print(f"  Dependencias distintas: {info_alertas[2]}")
        
        # Alertas en el rango objetivo
        fecha_hasta = date(2025, 12, 25)
        fecha_desde = fecha_hasta - timedelta(days=6)
        
        cursor.execute("""
            SELECT 
                "sIdDependencia",
                COUNT(*) as total
            FROM saftm_series_n4
            WHERE "dFechaControl" >= %s 
                AND "dFechaControl" <= %s 
                AND "outlier" >= 1
            GROUP BY "sIdDependencia"
            ORDER BY total DESC
            LIMIT 20
        """, [fecha_desde, fecha_hasta])
        alertas_rango = cursor.fetchall()
        print(f"\nAlertas en rango {fecha_desde} a {fecha_hasta}: {len(alertas_rango)} dependencias")
        for row in alertas_rango[:10]:
            print(f"  {row[0]}: {row[1]} alertas")
        
        # Últimas alertas
        cursor.execute("""
            SELECT 
                "sIdDependencia",
                "dFechaControl",
                "outlier"
            FROM saftm_series_n4
            WHERE "outlier" >= 1
            ORDER BY "dFechaControl" DESC, "outlier" DESC
            LIMIT 10
        """)
        ultimas = cursor.fetchall()
        print(f"\nÚltimas 10 alertas:")
        for row in ultimas:
            print(f"  {row[0]} - {row[1]} - outlier: {row[2]}")

elif tiene_outliers_arima:
    cursor.execute('SELECT COUNT(*) FROM saftm_series_n4 WHERE "outliers_arima" >= 1')
    total_alertas = cursor.fetchone()[0]
    print(f"\nTotal registros con outliers_arima >= 1: {total_alertas:,}")
elif tiene_desviaciones:
    cursor.execute('SELECT COUNT(*) FROM saftm_series_n4 WHERE "desviaciones" >= 3')
    total_alertas = cursor.fetchone()[0]
    print(f"\nTotal registros con desviaciones >= 3: {total_alertas:,}")
else:
    print("\n[WARN] No se encontraron columnas de alertas conocidas")

print("\n" + "=" * 80)

