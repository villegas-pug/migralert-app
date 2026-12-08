#!/usr/bin/env python
"""Script para verificar valores de ejemplo en las tablas"""
import os
import sys
import django

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'Alertas.settings')
django.setup()

from django.db import connections
from datetime import date

connection = connections['alertas_db']
cursor = connection.cursor()

print("=" * 80)
print("VERIFICACION DE VALORES DE EJEMPLO")
print("=" * 80)

# Verificar saftm_series_n4 (la que tiene más datos)
print("\n1. VALORES DE EJEMPLO EN saftm_series_n4:")
print("-" * 80)

# Obtener algunos registros recientes
cursor.execute("""
    SELECT 
        "sIdDependencia",
        "dFechaControl",
        "outliers_arima",
        "registros"
    FROM saftm_series_n4
    WHERE "dFechaControl" >= '2025-12-20'
    ORDER BY "dFechaControl" DESC
    LIMIT 20
""")
ejemplos = cursor.fetchall()

print(f"Registros recientes (últimos 20 desde 2025-12-20):")
for i, row in enumerate(ejemplos, 1):
    print(f"  {i}. Dep: {row[0]}, Fecha: {row[1]}, outliers_arima: {row[2]}, registros: {row[3]}")

# Estadísticas de outliers_arima
cursor.execute("""
    SELECT 
        COUNT(*) as total,
        COUNT(CASE WHEN "outliers_arima" IS NULL THEN 1 END) as nulls,
        COUNT(CASE WHEN "outliers_arima" = 0 THEN 1 END) as ceros,
        COUNT(CASE WHEN "outliers_arima" > 0 THEN 1 END) as positivos,
        MIN("outliers_arima") as min_val,
        MAX("outliers_arima") as max_val,
        AVG("outliers_arima") as avg_val
    FROM saftm_series_n4
    WHERE "dFechaControl" >= '2025-12-20'
""")
stats = cursor.fetchone()
print(f"\nEstadísticas de outliers_arima (desde 2025-12-20):")
print(f"  Total registros: {stats[0]:,}")
print(f"  Valores NULL: {stats[1]:,}")
print(f"  Valores = 0: {stats[2]:,}")
print(f"  Valores > 0: {stats[3]:,}")
print(f"  Mínimo: {stats[4]}")
print(f"  Máximo: {stats[5]}")
print(f"  Promedio: {stats[6]:.2f}")

# Verificar saftm_series_full_n4 (aunque esté vacía, verificar estructura)
print("\n2. VERIFICACION DE saftm_series_full_n4:")
print("-" * 80)
cursor.execute("SELECT COUNT(*) FROM saftm_series_full_n4")
total = cursor.fetchone()[0]
print(f"Total registros: {total}")

if total == 0:
    print("  [INFO] La tabla está vacía - los datos deben cargarse aquí")
    print("  [SUGERENCIA] Verificar proceso de carga de datos o usar otra tabla")

# Verificar si hay datos en otras fechas
print("\n3. BUSCAR ALERTAS EN CUALQUIER FECHA:")
print("-" * 80)

# En saftm_series_n4
cursor.execute("""
    SELECT 
        "sIdDependencia",
        "dFechaControl",
        "outliers_arima"
    FROM saftm_series_n4
    WHERE "outliers_arima" > 0
    ORDER BY "dFechaControl" DESC, "outliers_arima" DESC
    LIMIT 10
""")
alertas_cualquier_fecha = cursor.fetchall()

if alertas_cualquier_fecha:
    print(f"Alertas encontradas en saftm_series_n4 (cualquier fecha): {len(alertas_cualquier_fecha)}")
    for row in alertas_cualquier_fecha:
        print(f"  {row[0]} - {row[1]} - outliers_arima: {row[2]}")
else:
    print("No se encontraron alertas en saftm_series_n4 (ninguna fecha)")

# En saftm_series_full_n3
cursor.execute("""
    SELECT 
        "sIdDependencia",
        "dFechaControl",
        "outlier"
    FROM saftm_series_full_n3
    WHERE "outlier" > 0
    ORDER BY "dFechaControl" DESC, "outlier" DESC
    LIMIT 10
""")
alertas_n3 = cursor.fetchall()

if alertas_n3:
    print(f"\nAlertas encontradas en saftm_series_full_n3 (cualquier fecha): {len(alertas_n3)}")
    for row in alertas_n3:
        print(f"  {row[0]} - {row[1]} - outlier: {row[2]}")

print("\n" + "=" * 80)

