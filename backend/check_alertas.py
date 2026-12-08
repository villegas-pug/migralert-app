#!/usr/bin/env python
"""Script para verificar dependencias con alertas en los últimos 7 días"""
import os
import sys
import django

# Configurar Django
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'Alertas.settings')
django.setup()

from django.db import connections
from datetime import date, timedelta
from core.dependencias_geo import obtener_todas_dependencias_csv

# Calcular fechas: últimos 7 días desde ayer
# Asegurar que las fechas sean del año correcto
hoy = date.today()
fecha_hasta = hoy - timedelta(days=1)  # Ayer
fecha_desde = fecha_hasta - timedelta(days=6)  # 7 días desde ayer

# Conectar a la base de datos
connection = connections['alertas_db']
cursor = connection.cursor()

print("=" * 80)
print(f"CONSULTA DE ALERTAS: {fecha_desde} a {fecha_hasta}")
print("=" * 80)

# Verificar qué fechas hay en la tabla
cursor.execute("""
    SELECT 
        MIN("dFechaControl") as fecha_min,
        MAX("dFechaControl") as fecha_max,
        COUNT(*) as total_registros,
        COUNT(DISTINCT "sIdDependencia") as total_dependencias
    FROM saftm_series_full_n4
""")
info_tabla = cursor.fetchone()
print(f"\nINFORMACION DE LA TABLA:")
print(f"  Fecha minima: {info_tabla[0]}")
print(f"  Fecha maxima: {info_tabla[1]}")
print(f"  Total registros: {info_tabla[2]}")
print(f"  Total dependencias distintas: {info_tabla[3]}")

# Verificar si hay alertas en cualquier fecha (usar outliers_arima)
cursor.execute("""
    SELECT COUNT(*) 
    FROM saftm_series_full_n4 
    WHERE "outliers_arima" >= 1
""")
total_alertas = cursor.fetchone()[0]
print(f"  Total alertas (outliers_arima >= 1) en toda la tabla: {total_alertas}")

# Si no hay alertas en el rango, buscar en un rango más amplio
if total_alertas > 0:
    cursor.execute("""
        SELECT 
            MIN("dFechaControl") as fecha_min,
            MAX("dFechaControl") as fecha_max
        FROM saftm_series_full_n4 
        WHERE "outliers_arima" >= 1
    """)
    rango_alertas = cursor.fetchone()
    print(f"  Rango de fechas con alertas: {rango_alertas[0]} a {rango_alertas[1]}")
    
    # Si el rango solicitado no tiene alertas, usar el rango más reciente con alertas
    if fecha_hasta < rango_alertas[1] or fecha_desde > rango_alertas[0]:
        print(f"\nADVERTENCIA: El rango solicitado no tiene alertas.")
        print(f"Usando el rango más reciente con alertas: últimos 7 días desde {rango_alertas[1]}")
        fecha_hasta = rango_alertas[1]
        fecha_desde = fecha_hasta - timedelta(days=6)
        print(f"Nuevo rango: {fecha_desde} a {fecha_hasta}")

print()

# Conectar a la base de datos
connection = connections['alertas_db']
cursor = connection.cursor()

# Primero verificar qué columnas tiene la tabla
cursor.execute("""
    SELECT column_name, data_type 
    FROM information_schema.columns 
    WHERE table_name = 'saftm_series_full_n4' 
    ORDER BY ordinal_position
""")
columnas_info = cursor.fetchall()
columnas = [col[0] for col in columnas_info]
print(f"\nColumnas disponibles en saftm_series_full_n4: {columnas[:10]}...")

# Construir query dinámicamente
tiene_outlier = 'outlier' in columnas
tiene_outliers_arima = 'outliers_arima' in columnas
tiene_desviaciones = 'desviaciones' in columnas

# Determinar qué columna usar para alertas (prioridad: outliers_arima > outlier > desviaciones)
columna_alerta = None
if tiene_outliers_arima:
    columna_alerta = 'outliers_arima'
elif tiene_outlier:
    columna_alerta = 'outlier'
elif tiene_desviaciones:
    columna_alerta = 'desviaciones'

if not columna_alerta:
    print("ERROR: No se encontraron columnas de alertas (outlier, outliers_arima o desviaciones)")
    print(f"Columnas disponibles: {columnas}")
    sys.exit(1)

print(f"Usando columna de alertas: {columna_alerta}")

# Construir query
if tiene_desviaciones and columna_alerta != 'desviaciones':
    if columna_alerta == 'outliers_arima':
        query = f"""
            SELECT DISTINCT 
                "sIdDependencia", 
                COUNT(*) as total,
                MAX("{columna_alerta}") as max_outlier,
                MAX("desviaciones") as max_desviacion
            FROM saftm_series_full_n4 
            WHERE "dFechaControl" >= %s 
                AND "dFechaControl" <= %s 
                AND ("{columna_alerta}" >= 1 OR "desviaciones" >= 3)
            GROUP BY "sIdDependencia" 
            ORDER BY total DESC
        """
    else:
        query = f"""
            SELECT DISTINCT 
                "sIdDependencia", 
                COUNT(*) as total,
                MAX("{columna_alerta}") as max_outlier,
                MAX("desviaciones") as max_desviacion
            FROM saftm_series_full_n4 
            WHERE "dFechaControl" >= %s 
                AND "dFechaControl" <= %s 
                AND ("{columna_alerta}" >= 1 OR "desviaciones" >= 3)
            GROUP BY "sIdDependencia" 
            ORDER BY total DESC
        """
else:
    if columna_alerta == 'desviaciones':
        query = f"""
            SELECT DISTINCT 
                "sIdDependencia", 
                COUNT(*) as total,
                0 as max_outlier,
                MAX("{columna_alerta}") as max_desviacion
            FROM saftm_series_full_n4 
            WHERE "dFechaControl" >= %s 
                AND "dFechaControl" <= %s 
                AND "{columna_alerta}" >= 3
            GROUP BY "sIdDependencia" 
            ORDER BY total DESC
        """
    else:
        query = f"""
            SELECT DISTINCT 
                "sIdDependencia", 
                COUNT(*) as total,
                MAX("{columna_alerta}") as max_outlier,
                0 as max_desviacion
            FROM saftm_series_full_n4 
            WHERE "dFechaControl" >= %s 
                AND "dFechaControl" <= %s 
                AND "{columna_alerta}" >= 1
            GROUP BY "sIdDependencia" 
            ORDER BY total DESC
        """

cursor.execute(query, [fecha_desde, fecha_hasta])
resultados = cursor.fetchall()

print(f"\nDEPENDENCIAS CON ALERTAS EN LA BASE DE DATOS: {len(resultados)}")
print("-" * 80)

dependencias_en_bd = {}
for row in resultados:
    sIdDependencia = str(row[0]).strip() if row[0] else None
    total = row[1]
    max_outlier = row[2] or 0
    max_desviacion = row[3] or 0
    dependencias_en_bd[sIdDependencia] = {
        'total': total,
        'max_outlier': max_outlier,
        'max_desviacion': max_desviacion
    }
    print(f"  {sIdDependencia}: {total} alertas (outlier_max: {max_outlier}, desv_max: {max_desviacion})")

# Cargar dependencias del CSV
print(f"\nDEPENDENCIAS EN EL CSV:")
print("-" * 80)
dependencias_csv = obtener_todas_dependencias_csv()
print(f"Total en CSV: {len(dependencias_csv)} dependencias")

# Verificar cuáles están en ambos
print(f"\nDEPENDENCIAS QUE ESTAN EN BD Y CSV (se mostraran en el mapa):")
print("-" * 80)
encontradas = []
no_encontradas = []

for sIdDependencia in dependencias_en_bd.keys():
    # Intentar diferentes formatos
    codigos_a_buscar = [sIdDependencia]
    if sIdDependencia.isdigit():
        codigos_a_buscar.append(sIdDependencia.zfill(2))
        codigos_a_buscar.append(sIdDependencia.lstrip('0') or '0')
        if len(sIdDependencia) == 1:
            codigos_a_buscar.append(sIdDependencia.zfill(3))
    
    encontrada = False
    codigo_encontrado = None
    for codigo in codigos_a_buscar:
        if codigo in dependencias_csv:
            encontrada = True
            codigo_encontrado = codigo
            info = dependencias_csv[codigo]
            tiene_coordenadas = info.get('coordenadas') is not None
            tiene_nombre = bool(info.get('sNombre', '').strip())
            
            if tiene_coordenadas and tiene_nombre:
                encontradas.append({
                    'sIdDependencia_bd': sIdDependencia,
                    'sIdDependencia_csv': codigo_encontrado,
                    'nombre': info.get('sNombre'),
                    'total_alertas': dependencias_en_bd[sIdDependencia]['total'],
                    'coordenadas': info.get('coordenadas')
                })
                print(f"  [OK] {sIdDependencia} -> {codigo_encontrado}: {info.get('sNombre')} ({dependencias_en_bd[sIdDependencia]['total']} alertas)")
            else:
                print(f"  [WARN] {sIdDependencia} -> {codigo_encontrado}: {info.get('sNombre')} - SIN COORDENADAS O NOMBRE")
            break
    
    if not encontrada:
        no_encontradas.append({
            'sIdDependencia': sIdDependencia,
            'total_alertas': dependencias_en_bd[sIdDependencia]['total'],
            'codigos_intentados': codigos_a_buscar[:3]
        })

print(f"\nDEPENDENCIAS EN BD PERO NO EN CSV (NO se mostraran en el mapa):")
print("-" * 80)
for dep in no_encontradas:
    print(f"  [NO] {dep['sIdDependencia']}: {dep['total_alertas']} alertas (intento: {dep['codigos_intentados']})")

print(f"\nRESUMEN:")
print("-" * 80)
print(f"  Total dependencias con alertas en BD: {len(dependencias_en_bd)}")
print(f"  Total dependencias en CSV: {len(dependencias_csv)}")
print(f"  Dependencias que se mostraran en el mapa: {len(encontradas)}")
print(f"  Dependencias que NO se mostraran: {len(no_encontradas)}")

if no_encontradas:
    print(f"\nRECOMENDACION: Agregar estas dependencias al CSV o verificar los codigos:")
    for dep in no_encontradas:
        print(f"     - {dep['sIdDependencia']} ({dep['total_alertas']} alertas)")

print("\n" + "=" * 80)

