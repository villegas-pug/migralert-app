#!/usr/bin/env python
"""Script para verificar alertas en todas las tablas"""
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
print("BUSQUEDA DE ALERTAS EN TODAS LAS TABLAS")
print("=" * 80)

tablas_a_verificar = [
    'saftm_series_full_n4',
    'saftm_series_n4',
    'saftm_tabla_n4',
    'saftm_series_full_n3',
    'saftm_series_n3',
    'saftm_tabla_n3',
    'alertas'
]

fecha_hasta = date(2025, 12, 25)
fecha_desde = fecha_hasta - timedelta(days=6)

print(f"\nBuscando alertas en rango: {fecha_desde} a {fecha_hasta}\n")

for tabla in tablas_a_verificar:
    # Verificar si la tabla existe
    cursor.execute("""
        SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = %s
        )
    """, [tabla])
    
    if not cursor.fetchone()[0]:
        continue
    
    # Obtener columnas
    cursor.execute(f"""
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name = '{tabla}'
    """)
    columnas = [c[0] for c in cursor.fetchall()]
    
    # Determinar columna de alerta
    col_alerta = None
    if 'outlier' in columnas:
        col_alerta = 'outlier'
    elif 'outliers_arima' in columnas:
        col_alerta = 'outliers_arima'
    elif 'desviaciones' in columnas:
        col_alerta = 'desviaciones'
    
    if not col_alerta:
        continue
    
    # Verificar si tiene columna de fecha
    tiene_fecha = 'dFechaControl' in columnas
    tiene_dependencia = 'sIdDependencia' in columnas
    
    if not tiene_fecha:
        continue
    
    # Contar total
    cursor.execute(f'SELECT COUNT(*) FROM "{tabla}"')
    total = cursor.fetchone()[0]
    
    # Contar alertas
    if col_alerta == 'desviaciones':
        query_alerta = f'SELECT COUNT(*) FROM "{tabla}" WHERE "{col_alerta}" >= 3'
    else:
        query_alerta = f'SELECT COUNT(*) FROM "{tabla}" WHERE "{col_alerta}" >= 1'
    
    cursor.execute(query_alerta)
    total_alertas = cursor.fetchone()[0]
    
    # Alertas en rango
    if tiene_fecha:
        if col_alerta == 'desviaciones':
            query_rango = f'''
                SELECT COUNT(DISTINCT "sIdDependencia")
                FROM "{tabla}"
                WHERE "dFechaControl" >= %s 
                    AND "dFechaControl" <= %s 
                    AND "{col_alerta}" >= 3
            '''
        else:
            query_rango = f'''
                SELECT COUNT(DISTINCT "sIdDependencia")
                FROM "{tabla}"
                WHERE "dFechaControl" >= %s 
                    AND "dFechaControl" <= %s 
                    AND "{col_alerta}" >= 1
            '''
        
        cursor.execute(query_rango, [fecha_desde, fecha_hasta])
        alertas_rango = cursor.fetchone()[0]
    else:
        alertas_rango = 0
    
    print(f"{tabla}:")
    print(f"  Total registros: {total:,}")
    print(f"  Total alertas ({col_alerta}): {total_alertas:,}")
    print(f"  Alertas en rango: {alertas_rango} dependencias")
    
    if alertas_rango > 0:
        # Mostrar dependencias con alertas
        if col_alerta == 'desviaciones':
            query_deps = f'''
                SELECT "sIdDependencia", COUNT(*) as total
                FROM "{tabla}"
                WHERE "dFechaControl" >= %s 
                    AND "dFechaControl" <= %s 
                    AND "{col_alerta}" >= 3
                GROUP BY "sIdDependencia"
                ORDER BY total DESC
                LIMIT 10
            '''
        else:
            query_deps = f'''
                SELECT "sIdDependencia", COUNT(*) as total
                FROM "{tabla}"
                WHERE "dFechaControl" >= %s 
                    AND "dFechaControl" <= %s 
                    AND "{col_alerta}" >= 1
                GROUP BY "sIdDependencia"
                ORDER BY total DESC
                LIMIT 10
            '''
        
        cursor.execute(query_deps, [fecha_desde, fecha_hasta])
        deps = cursor.fetchall()
        print(f"  Dependencias con alertas:")
        for dep in deps:
            print(f"    {dep[0]}: {dep[1]} alertas")
    print()

print("=" * 80)

