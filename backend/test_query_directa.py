#!/usr/bin/env python
"""Script para probar la consulta SQL directamente"""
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

fecha_desde = date(2025, 12, 19)
fecha_hasta = date(2025, 12, 25)

print(f"Consultando desde {fecha_desde} hasta {fecha_hasta}")

# Probar consulta directa
query = """
    SELECT "sIdDependencia", COUNT(*) as total
    FROM saftm_series_full_n4 
    WHERE "dFechaControl" >= %s 
        AND "dFechaControl" <= %s 
        AND "outlier" >= 1
    GROUP BY "sIdDependencia"
    ORDER BY total DESC
"""

cursor.execute(query, [fecha_desde, fecha_hasta])
resultados = cursor.fetchall()

print(f"\nResultados encontrados: {len(resultados)}")
for row in resultados:
    print(f"  {row[0]}: {row[1]} alertas")

# Verificar si hay registros en ese rango sin filtro de outlier
query2 = """
    SELECT COUNT(*) 
    FROM saftm_series_full_n4 
    WHERE "dFechaControl" >= %s 
        AND "dFechaControl" <= %s
"""
cursor.execute(query2, [fecha_desde, fecha_hasta])
total_registros = cursor.fetchone()[0]
print(f"\nTotal registros en el rango (sin filtro outlier): {total_registros}")

# Verificar si hay registros con outlier en cualquier fecha
query3 = """
    SELECT "sIdDependencia", "dFechaControl", "outlier"
    FROM saftm_series_full_n4 
    WHERE "outlier" >= 1
    ORDER BY "dFechaControl" DESC
    LIMIT 10
"""
cursor.execute(query3)
alertas_recientes = cursor.fetchall()
print(f"\nÚltimas 10 alertas (cualquier fecha):")
for row in alertas_recientes:
    print(f"  {row[0]} - {row[1]} - outlier: {row[2]}")

