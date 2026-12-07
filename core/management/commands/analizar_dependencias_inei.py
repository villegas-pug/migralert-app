"""
Comando para analizar la tabla pg_dependencias_inei
"""
from django.core.management.base import BaseCommand
from django.db import connections


class Command(BaseCommand):
    help = 'Analiza la tabla pg_dependencias_inei para entender su estructura'

    def handle(self, *args, **options):
        self.stdout.write('=' * 80)
        self.stdout.write('ANALISIS DE LA TABLA pg_dependencias_inei')
        self.stdout.write('=' * 80)
        
        try:
            connection = connections['alertas_db']
            
            with connection.cursor() as cursor:
                # Verificar existencia
                cursor.execute("""
                    SELECT EXISTS (
                        SELECT FROM information_schema.tables 
                        WHERE table_schema = 'public' 
                        AND table_name = 'pg_dependencias_inei'
                    )
                """)
                existe = cursor.fetchone()[0]
                
                if not existe:
                    self.stdout.write('  [ERROR] La tabla pg_dependencias_inei NO existe')
                    return
                
                self.stdout.write('  [OK] La tabla pg_dependencias_inei existe')
                
                # Estructura de columnas
                cursor.execute("""
                    SELECT 
                        column_name,
                        data_type,
                        is_nullable
                    FROM information_schema.columns 
                    WHERE table_name = 'pg_dependencias_inei'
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
                cursor.execute('SELECT COUNT(*) FROM pg_dependencias_inei')
                total = cursor.fetchone()[0]
                self.stdout.write(f'\n  Total de registros: {total:,}')
                
                # Buscar columnas clave
                tiene_codigo = any('codigo' in col.lower() or 'id' in col.lower() or 'dependencia' in col.lower() for col in nombres_columnas)
                tiene_coordenadas = any('lat' in col.lower() or 'lon' in col.lower() or 'coord' in col.lower() or 'geometry' in col.lower() for col in nombres_columnas)
                
                self.stdout.write(f'\n  Caracteristicas:')
                self.stdout.write(f'    - Tiene codigo/dependencia: {tiene_codigo}')
                self.stdout.write(f'    - Tiene coordenadas: {tiene_coordenadas}')
                
                # Muestra de datos
                cursor.execute('SELECT * FROM pg_dependencias_inei LIMIT 5')
                muestras = cursor.fetchall()
                if muestras:
                    self.stdout.write(f'\n  Muestra de datos (5 registros):')
                    for idx, muestra in enumerate(muestras, 1):
                        registro = dict(zip(nombres_columnas, muestra))
                        self.stdout.write(f'\n    Registro #{idx}:')
                        for col in nombres_columnas:
                            valor = registro.get(col)
                            if valor is not None:
                                valor_str = str(valor)[:100]
                                self.stdout.write(f'      {col}: {valor_str}')
                
                # Buscar códigos de dependencia que coincidan con los de las alertas
                cursor.execute("""
                    SELECT DISTINCT "sIdDependencia" 
                    FROM saftm_tabla_n3 
                    WHERE "sIdDependencia" IS NOT NULL 
                    LIMIT 10
                """)
                codigos_n3 = [row[0] for row in cursor.fetchall()]
                
                cursor.execute("""
                    SELECT DISTINCT "sIdDependencia" 
                    FROM saftm_tabla_n4 
                    WHERE "sIdDependencia" IS NOT NULL 
                    LIMIT 10
                """)
                codigos_n4 = [row[0] for row in cursor.fetchall()]
                
                codigos_alertas = list(set(codigos_n3 + codigos_n4))[:10]
                
                if codigos_alertas:
                    self.stdout.write(f'\n  Buscando coincidencias con códigos de alertas:')
                    for codigo in codigos_alertas:
                        # Buscar en pg_dependencias_inei
                        for col in nombres_columnas:
                            if 'codigo' in col.lower() or 'id' in col.lower() or 'dependencia' in col.lower():
                                cursor.execute(f"""
                                    SELECT * FROM pg_dependencias_inei 
                                    WHERE "{col}" = %s 
                                    LIMIT 1
                                """, [str(codigo)])
                                match = cursor.fetchone()
                                if match:
                                    self.stdout.write(f'\n    Codigo {codigo} encontrado en columna {col}:')
                                    match_dict = dict(zip(nombres_columnas, match))
                                    for k, v in match_dict.items():
                                        if v is not None:
                                            self.stdout.write(f'      {k}: {v}')
                                    break
                        
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'\n[ERROR] Error: {str(e)}'))
            import traceback
            self.stdout.write(traceback.format_exc())

