#!/usr/bin/env python
"""Script para verificar otras tablas de alertas"""
import os
import sys
import django

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'Alertas.settings')
django.setup()

from django.db import connections

connection = connections['alertas_db']
cursor = connection.cursor()

print("=" * 80)
print("VERIFICACION DE TABLAS DE ALERTAS")
print("=" * 80)

# Listar todas las tablas que contienen "saftm" o "alertas"
cursor.execute("""
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND (table_name LIKE '%saftm%' OR table_name LIKE '%alertas%')
    ORDER BY table_name
""")
tablas = cursor.fetchall()

print(f"\nTablas encontradas: {len(tablas)}")
for tabla in tablas:
    nombre_tabla = tabla[0]
    cursor.execute(f'SELECT COUNT(*) FROM "{nombre_tabla}"')
    total = cursor.fetchone()[0]
    
    # Verificar si tiene columnas de fecha y dependencia
    cursor.execute(f"""
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_name = '{nombre_tabla}'
        AND (column_name LIKE '%fecha%' OR column_name LIKE '%Fecha%' 
             OR column_name LIKE '%dependencia%' OR column_name LIKE '%Dependencia%')
    """)
    columnas_relevantes = cursor.fetchall()
    
    print(f"\n  {nombre_tabla}:")
    print(f"    Total registros: {total:,}")
    if columnas_relevantes:
        print(f"    Columnas relevantes: {[c[0] for c in columnas_relevantes]}")
    
    # Si tiene datos, mostrar rango de fechas
    if total > 0:
        # Buscar columna de fecha
        cursor.execute(f"""
            SELECT column_name 
            FROM information_schema.columns 
            WHERE table_name = '{nombre_tabla}'
            AND (column_name LIKE '%fecha%' OR column_name LIKE '%Fecha%')
            LIMIT 1
        """)
        col_fecha = cursor.fetchone()
        if col_fecha:
            col_fecha_nombre = col_fecha[0]
            try:
                cursor.execute(f"""
                    SELECT MIN("{col_fecha_nombre}"), MAX("{col_fecha_nombre}")
                    FROM "{nombre_tabla}"
                """)
                fechas = cursor.fetchone()
                print(f"    Rango de fechas: {fechas[0]} a {fechas[1]}")
            except Exception as e:
                print(f"    Error al obtener fechas: {e}")

# Verificar específicamente saftm_series_full_n4
print("\n" + "=" * 80)
print("DETALLE DE saftm_series_full_n4:")
print("=" * 80)

cursor.execute("""
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'saftm_series_full_n4' 
    ORDER BY ordinal_position
""")
columnas = cursor.fetchall()
print(f"\nColumnas ({len(columnas)}):")
for col in columnas:
    print(f"  - {col[0]}: {col[1]}")

print("\n" + "=" * 80)

