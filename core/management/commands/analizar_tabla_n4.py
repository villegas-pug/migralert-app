"""
Comando para analizar la tabla saftm_tabla_n4 de la base de datos
"""
from django.core.management.base import BaseCommand
from django.db import connections
import json


class Command(BaseCommand):
    help = 'Analiza la estructura y contenido de la tabla saftm_tabla_n4'

    def add_arguments(self, parser):
        parser.add_argument(
            '--limit',
            type=int,
            default=10,
            help='Número de registros a mostrar (default: 10)'
        )
        parser.add_argument(
            '--columnas',
            action='store_true',
            help='Mostrar solo información de columnas'
        )
        parser.add_argument(
            '--estadisticas',
            action='store_true',
            help='Mostrar estadísticas de la tabla'
        )
        parser.add_argument(
            '--muestras',
            action='store_true',
            help='Mostrar muestras de datos'
        )

    def handle(self, *args, **options):
        self.stdout.write('=' * 80)
        self.stdout.write('ANÁLISIS DE LA TABLA: saftm_tabla_n4')
        self.stdout.write('=' * 80)
        
        try:
            connection = connections['alertas_db']
            
            with connection.cursor() as cursor:
                # 1. Verificar si la tabla existe
                self.stdout.write('\n1. VERIFICANDO EXISTENCIA DE LA TABLA...')
                cursor.execute("""
                    SELECT EXISTS (
                        SELECT FROM information_schema.tables 
                        WHERE table_schema = 'public' 
                        AND table_name = 'saftm_tabla_n4'
                    )
                """)
                existe = cursor.fetchone()[0]
                
                if not existe:
                    self.stdout.write(self.style.ERROR('   [ERROR] La tabla saftm_tabla_n4 NO existe'))
                    # Intentar con diferentes variaciones del nombre
                    self.stdout.write('\n   Buscando tablas similares...')
                    cursor.execute("""
                        SELECT table_name 
                        FROM information_schema.tables 
                        WHERE table_schema = 'public' 
                        AND (table_name LIKE '%n4%' OR table_name LIKE '%saftm%' OR table_name LIKE '%tabla%')
                        ORDER BY table_name
                    """)
                    tablas_similares = cursor.fetchall()
                    if tablas_similares:
                        self.stdout.write('   Tablas encontradas:')
                        for tabla in tablas_similares:
                            self.stdout.write(f'     - {tabla[0]}')
                    return
                
                self.stdout.write(self.style.SUCCESS('   [OK] La tabla saftm_tabla_n4 existe'))
                
                # 2. Obtener estructura de columnas
                self.stdout.write('\n2. ESTRUCTURA DE COLUMNAS...')
                cursor.execute("""
                    SELECT 
                        column_name,
                        data_type,
                        character_maximum_length,
                        is_nullable,
                        column_default
                    FROM information_schema.columns 
                    WHERE table_name = 'saftm_tabla_n4'
                    ORDER BY ordinal_position
                """)
                columnas = cursor.fetchall()
                
                if not columnas:
                    self.stdout.write(self.style.WARNING('   [WARNING] No se encontraron columnas'))
                    return
                
                self.stdout.write(f'   Total de columnas: {len(columnas)}')
                self.stdout.write('\n   Detalle de columnas:')
                self.stdout.write('   ' + '-' * 75)
                self.stdout.write('   {:<30} {:<20} {:<10} {:<10}'.format(
                    'COLUMNA', 'TIPO', 'NULL', 'LONGITUD'
                ))
                self.stdout.write('   ' + '-' * 75)
                
                nombres_columnas = []
                for col in columnas:
                    nombre, tipo, longitud, nullable, default = col
                    nombres_columnas.append(nombre)
                    longitud_str = str(longitud) if longitud else 'N/A'
                    nullable_str = 'Sí' if nullable == 'YES' else 'No'
                    self.stdout.write('   {:<30} {:<20} {:<10} {:<10}'.format(
                        nombre[:30], tipo[:20], nullable_str, longitud_str
                    ))
                
                # 3. Estadísticas básicas
                self.stdout.write('\n3. ESTADÍSTICAS BÁSICAS...')
                cursor.execute("SELECT COUNT(*) FROM saftm_tabla_n4")
                total_registros = cursor.fetchone()[0]
                self.stdout.write(f'   Total de registros: {total_registros:,}')
                
                # 4. Valores únicos en columnas clave
                self.stdout.write('\n4. ANÁLISIS DE COLUMNAS CLAVE...')
                
                # Buscar columnas que puedan ser importantes
                columnas_interesantes = ['nivel', 'RIESGO', 'riesgo', 'sIdDependencia', 
                                        'dependencia', 'departamento', 'dpto_inei', 
                                        'establecimiento', 'fecha', 'tipo_alerta']
                
                for col_interesante in columnas_interesantes:
                    # Buscar variaciones (case insensitive)
                    col_encontrada = None
                    for col_nombre in nombres_columnas:
                        if col_interesante.lower() == col_nombre.lower():
                            col_encontrada = col_nombre
                            break
                    
                    if col_encontrada:
                        try:
                            # Contar valores distintos
                            cursor.execute(f"""
                                SELECT COUNT(DISTINCT "{col_encontrada}") 
                                FROM saftm_tabla_n4
                            """)
                            valores_unicos = cursor.fetchone()[0]
                            
                            # Obtener valores más frecuentes
                            cursor.execute(f"""
                                SELECT "{col_encontrada}", COUNT(*) as cantidad
                                FROM saftm_tabla_n4
                                WHERE "{col_encontrada}" IS NOT NULL
                                GROUP BY "{col_encontrada}"
                                ORDER BY cantidad DESC
                                LIMIT 10
                            """)
                            valores_frecuentes = cursor.fetchall()
                            
                            self.stdout.write(f'\n   [INFO] Columna: {col_encontrada}')
                            self.stdout.write(f'      Valores únicos: {valores_unicos:,}')
                            if valores_frecuentes:
                                self.stdout.write('      Top 10 valores más frecuentes:')
                                for valor, cantidad in valores_frecuentes[:5]:
                                    valor_str = str(valor)[:50] if valor else 'NULL'
                                    self.stdout.write(f'        - {valor_str}: {cantidad:,} registros')
                        except Exception as e:
                            self.stdout.write(f'      [WARNING] Error al analizar {col_encontrada}: {str(e)[:50]}')
                
                # 5. Muestras de datos
                if options['muestras'] or not options['columnas']:
                    self.stdout.write('\n5. MUESTRAS DE DATOS...')
                    limit = options['limit']
                    cursor.execute(f"""
                        SELECT * FROM saftm_tabla_n4 
                        LIMIT {limit}
                    """)
                    
                    muestras = cursor.fetchall()
                    if muestras:
                        self.stdout.write(f'   Mostrando {len(muestras)} registros de ejemplo:')
                        self.stdout.write('   ' + '=' * 75)
                        
                        for idx, registro in enumerate(muestras, 1):
                            self.stdout.write(f'\n   [REGISTRO #{idx}]')
                            registro_dict = dict(zip(nombres_columnas, registro))
                            
                            # Mostrar solo columnas importantes
                            columnas_mostrar = ['id', 'nivel', 'RIESGO', 'riesgo', 
                                              'sIdDependencia', 'departamento', 
                                              'establecimiento', 'fecha', 'descripcion']
                            
                            for col_mostrar in columnas_mostrar:
                                # Buscar la columna (case insensitive)
                                col_real = None
                                for col_nombre in nombres_columnas:
                                    if col_mostrar.lower() == col_nombre.lower():
                                        col_real = col_nombre
                                        break
                                
                                if col_real and col_real in registro_dict:
                                    valor = registro_dict[col_real]
                                    if valor is not None:
                                        valor_str = str(valor)[:100]
                                        self.stdout.write(f'      {col_real}: {valor_str}')
                            
                            # Mostrar todas las columnas si son pocas
                            if len(nombres_columnas) <= 15:
                                self.stdout.write('      --- Todas las columnas ---')
                                for col_nombre in nombres_columnas:
                                    valor = registro_dict.get(col_nombre)
                                    if valor is not None:
                                        valor_str = str(valor)[:80]
                                        self.stdout.write(f'      {col_nombre}: {valor_str}')
                    else:
                        self.stdout.write('   [WARNING] No hay registros en la tabla')
                
                # 6. Relación con otras tablas
                self.stdout.write('\n6. RELACIONES CON OTRAS TABLAS...')
                cursor.execute("""
                    SELECT 
                        tc.table_name, 
                        kcu.column_name,
                        ccu.table_name AS foreign_table_name,
                        ccu.column_name AS foreign_column_name 
                    FROM information_schema.table_constraints AS tc 
                    JOIN information_schema.key_column_usage AS kcu
                      ON tc.constraint_name = kcu.constraint_name
                    JOIN information_schema.constraint_column_usage AS ccu
                      ON ccu.constraint_name = tc.constraint_name
                    WHERE tc.constraint_type = 'FOREIGN KEY' 
                    AND tc.table_name = 'saftm_tabla_n4'
                """)
                relaciones = cursor.fetchall()
                
                if relaciones:
                    self.stdout.write('   Relaciones encontradas:')
                    for rel in relaciones:
                        self.stdout.write(f'     - {rel[1]} -> {rel[2]}.{rel[3]}')
                else:
                    self.stdout.write('   [INFO] No se encontraron relaciones de clave foránea definidas')
                
                # 7. Índices
                self.stdout.write('\n7. ÍNDICES...')
                cursor.execute("""
                    SELECT 
                        indexname,
                        indexdef
                    FROM pg_indexes 
                    WHERE tablename = 'saftm_tabla_n4'
                """)
                indices = cursor.fetchall()
                
                if indices:
                    self.stdout.write(f'   Total de índices: {len(indices)}')
                    for idx in indices:
                        self.stdout.write(f'     - {idx[0]}')
                        self.stdout.write(f'       {idx[1][:100]}')
                else:
                    self.stdout.write('   [INFO] No se encontraron índices')
                
                # 8. Resumen final
                self.stdout.write('\n' + '=' * 80)
                self.stdout.write('RESUMEN')
                self.stdout.write('=' * 80)
                self.stdout.write(f'[OK] Tabla: saftm_tabla_n4')
                self.stdout.write(f'[OK] Columnas: {len(columnas)}')
                self.stdout.write(f'[OK] Registros: {total_registros:,}')
                self.stdout.write(f'[OK] Indices: {len(indices) if indices else 0}')
                self.stdout.write('=' * 80)
                
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'\n[ERROR] Error al analizar la tabla: {str(e)}'))
            import traceback
            self.stdout.write(traceback.format_exc())

