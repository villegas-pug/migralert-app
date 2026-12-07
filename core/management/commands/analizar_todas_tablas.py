"""
Comando para analizar las 4 tablas saftm_tabla_n1, n2, n3, n4
"""
from django.core.management.base import BaseCommand
from django.db import connections


class Command(BaseCommand):
    help = 'Analiza las 4 tablas saftm_tabla_n1, n2, n3, n4 para entender su estructura'

    def handle(self, *args, **options):
        self.stdout.write('=' * 80)
        self.stdout.write('ANALISIS DE LAS 4 TABLAS SAFTM')
        self.stdout.write('=' * 80)
        
        tablas = ['saftm_tabla_n1', 'saftm_tabla_n2', 'saftm_tabla_n3', 'saftm_tabla_n4']
        
        try:
            connection = connections['alertas_db']
            
            for tabla in tablas:
                self.stdout.write(f'\n{"="*80}')
                self.stdout.write(f'TABLA: {tabla}')
                self.stdout.write('='*80)
                
                with connection.cursor() as cursor:
                    # Verificar existencia
                    cursor.execute("""
                        SELECT EXISTS (
                            SELECT FROM information_schema.tables 
                            WHERE table_schema = 'public' 
                            AND table_name = %s
                        )
                    """, [tabla])
                    existe = cursor.fetchone()[0]
                    
                    if not existe:
                        self.stdout.write(f'  [ERROR] La tabla {tabla} NO existe')
                        continue
                    
                    self.stdout.write(f'  [OK] La tabla {tabla} existe')
                    
                    # Estructura de columnas
                    cursor.execute(f"""
                        SELECT 
                            column_name,
                            data_type,
                            is_nullable
                        FROM information_schema.columns 
                        WHERE table_name = '{tabla}'
                        ORDER BY ordinal_position
                    """)
                    columnas = cursor.fetchall()
                    
                    self.stdout.write(f'\n  Columnas ({len(columnas)}):')
                    nombres_columnas = []
                    for col in columnas:
                        nombre, tipo, nullable = col
                        nombres_columnas.append(nombre)
                        self.stdout.write(f'    - {nombre} ({tipo}) {"NULL" if nullable == "YES" else "NOT NULL"}')
                    
                    # Estadísticas básicas
                    cursor.execute(f'SELECT COUNT(*) FROM {tabla}')
                    total = cursor.fetchone()[0]
                    self.stdout.write(f'\n  Total de registros: {total:,}')
                    
                    # Buscar columnas clave
                    tiene_dependencia = any('dependencia' in col.lower() or 'siddependencia' in col.lower() for col in nombres_columnas)
                    tiene_outliers = any('outlier' in col.lower() for col in nombres_columnas)
                    tiene_fecha = any('fecha' in col.lower() for col in nombres_columnas)
                    
                    self.stdout.write(f'\n  Caracteristicas:')
                    self.stdout.write(f'    - Tiene codigo dependencia: {tiene_dependencia}')
                    self.stdout.write(f'    - Tiene outliers: {tiene_outliers}')
                    self.stdout.write(f'    - Tiene fecha: {tiene_fecha}')
                    
                    # Si tiene dependencia, mostrar distribución
                    if tiene_dependencia:
                        col_dep = None
                        for col in nombres_columnas:
                            if 'dependencia' in col.lower() or 'siddependencia' in col.lower():
                                col_dep = col
                                break
                        
                        if col_dep:
                            cursor.execute(f"""
                                SELECT COUNT(DISTINCT "{col_dep}") 
                                FROM {tabla}
                                WHERE "{col_dep}" IS NOT NULL
                            """)
                            deps_unicas = cursor.fetchone()[0]
                            self.stdout.write(f'\n  Dependencias unicas: {deps_unicas}')
                            
                            cursor.execute(f"""
                                SELECT "{col_dep}", COUNT(*) as cantidad
                                FROM {tabla}
                                WHERE "{col_dep}" IS NOT NULL
                                GROUP BY "{col_dep}"
                                ORDER BY cantidad DESC
                                LIMIT 5
                            """)
                            top_deps = cursor.fetchall()
                            if top_deps:
                                self.stdout.write('  Top 5 dependencias:')
                                for dep, cant in top_deps:
                                    self.stdout.write(f'    - {dep}: {cant:,} registros')
                    
                    # Muestra de datos
                    cursor.execute(f'SELECT * FROM {tabla} LIMIT 2')
                    muestras = cursor.fetchall()
                    if muestras:
                        self.stdout.write(f'\n  Muestra de datos (2 registros):')
                        for idx, muestra in enumerate(muestras, 1):
                            registro = dict(zip(nombres_columnas, muestra))
                            self.stdout.write(f'\n    Registro #{idx}:')
                            for col in nombres_columnas[:10]:  # Primeras 10 columnas
                                valor = registro.get(col)
                                if valor is not None:
                                    valor_str = str(valor)[:50]
                                    self.stdout.write(f'      {col}: {valor_str}')
                    
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'\n[ERROR] Error: {str(e)}'))
            import traceback
            self.stdout.write(traceback.format_exc())

