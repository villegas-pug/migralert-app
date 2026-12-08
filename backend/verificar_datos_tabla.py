#!/usr/bin/env python
"""Script para verificar qué datos hay en la tabla"""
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
print("VERIFICACION DE DATOS EN saftm_series_full_n4")
print("=" * 80)

# 1. Verificar si la tabla tiene datos
cursor.execute("SELECT COUNT(*) FROM saftm_series_full_n4")
total_registros = cursor.fetchone()[0]
print(f"\n1. Total de registros en la tabla: {total_registros:,}")

if total_registros == 0:
    print("   [WARN] La tabla esta vacia")
    print("\n   Verificando conexion a la base de datos...")
    cursor.execute("SELECT current_database(), current_user")
    db_info = cursor.fetchone()
    print(f"   Base de datos: {db_info[0]}")
    print(f"   Usuario: {db_info[1]}")
    
    # Verificar si la tabla existe
    cursor.execute("""
        SELECT EXISTS (
            SELECT FROM information_schema.tables 
            WHERE table_schema = 'public' 
            AND table_name = 'saftm_series_full_n4'
        )
    """)
    tabla_existe = cursor.fetchone()[0]
    print(f"   Tabla existe: {tabla_existe}")
    
    if tabla_existe:
        # Verificar estructura de la tabla
        cursor.execute("""
            SELECT column_name, data_type 
            FROM information_schema.columns 
            WHERE table_name = 'saftm_series_full_n4' 
            ORDER BY ordinal_position
            LIMIT 10
        """)
        columnas = cursor.fetchall()
        print(f"   Columnas encontradas: {len(columnas)}")
        for col in columnas[:5]:
            print(f"     - {col[0]}: {col[1]}")
    
    sys.exit(0)

# 2. Verificar rango de fechas
cursor.execute("""
    SELECT 
        MIN("dFechaControl") as fecha_min,
        MAX("dFechaControl") as fecha_max,
        COUNT(DISTINCT "dFechaControl") as fechas_distintas
    FROM saftm_series_full_n4
""")
info_fechas = cursor.fetchone()
print(f"\n2. Rango de fechas:")
print(f"   Fecha mínima: {info_fechas[0]}")
print(f"   Fecha máxima: {info_fechas[1]}")
print(f"   Fechas distintas: {info_fechas[2]}")

# 3. Verificar si hay registros con outlier
cursor.execute("SELECT COUNT(*) FROM saftm_series_full_n4 WHERE \"outlier\" >= 1")
total_alertas = cursor.fetchone()[0]
print(f"\n3. Total registros con outlier >= 1: {total_alertas:,}")

if total_alertas > 0:
    # 4. Verificar rango de fechas con alertas
    cursor.execute("""
        SELECT 
            MIN("dFechaControl") as fecha_min,
            MAX("dFechaControl") as fecha_max,
            COUNT(DISTINCT "sIdDependencia") as dependencias_distintas
        FROM saftm_series_full_n4
        WHERE "outlier" >= 1
    """)
    info_alertas = cursor.fetchone()
    print(f"\n4. Rango de fechas con alertas:")
    print(f"   Fecha mínima con alertas: {info_alertas[0]}")
    print(f"   Fecha máxima con alertas: {info_alertas[1]}")
    print(f"   Dependencias distintas con alertas: {info_alertas[2]}")
    
    # 5. Mostrar últimas 20 alertas
    cursor.execute("""
        SELECT 
            "sIdDependencia",
            "dFechaControl",
            "outlier",
            COUNT(*) as total
        FROM saftm_series_full_n4
        WHERE "outlier" >= 1
        GROUP BY "sIdDependencia", "dFechaControl", "outlier"
        ORDER BY "dFechaControl" DESC, "outlier" DESC
        LIMIT 20
    """)
    alertas_recientes = cursor.fetchall()
    print(f"\n5. Últimas 20 alertas (agrupadas por dependencia y fecha):")
    for row in alertas_recientes:
        print(f"   {row[0]} - {row[1]} - outlier: {row[2]} - registros: {row[3]}")
    
    # 6. Verificar dependencias con alertas en el rango objetivo (2025-12-19 a 2025-12-25)
    from datetime import date
    fecha_desde = date(2025, 12, 19)
    fecha_hasta = date(2025, 12, 25)
    
    cursor.execute("""
        SELECT 
            "sIdDependencia",
            COUNT(*) as total
        FROM saftm_series_full_n4
        WHERE "dFechaControl" >= %s 
            AND "dFechaControl" <= %s 
            AND "outlier" >= 1
        GROUP BY "sIdDependencia"
        ORDER BY total DESC
    """, [fecha_desde, fecha_hasta])
    alertas_rango = cursor.fetchall()
    print(f"\n6. Alertas en el rango objetivo ({fecha_desde} a {fecha_hasta}):")
    if alertas_rango:
        for row in alertas_rango:
            print(f"   {row[0]}: {row[1]} alertas")
    else:
        print(f"   [WARN] No hay alertas en este rango")
        
        # Sugerir rango alternativo
        if info_alertas[1]:  # Si hay fecha máxima con alertas
            fecha_max_alertas = info_alertas[1]
            from datetime import timedelta
            fecha_desde_alt = fecha_max_alertas - timedelta(days=6)
            print(f"\n   💡 Sugerencia: Usar rango {fecha_desde_alt} a {fecha_max_alertas}")
            
            cursor.execute("""
                SELECT 
                    "sIdDependencia",
                    COUNT(*) as total
                FROM saftm_series_full_n4
                WHERE "dFechaControl" >= %s 
                    AND "dFechaControl" <= %s 
                    AND "outlier" >= 1
                GROUP BY "sIdDependencia"
                ORDER BY total DESC
            """, [fecha_desde_alt, fecha_max_alertas])
            alertas_alt = cursor.fetchall()
            if alertas_alt:
                print(f"   Este rango tiene {len(alertas_alt)} dependencias con alertas:")
                for row in alertas_alt[:10]:
                    print(f"     {row[0]}: {row[1]} alertas")
else:
    print("\n   [WARN] No hay registros con outlier >= 1 en toda la tabla")

print("\n" + "=" * 80)

