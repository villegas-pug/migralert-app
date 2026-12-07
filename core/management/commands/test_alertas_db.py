"""
Comando para probar la conexión a la base de datos de alertas
"""
from django.core.management.base import BaseCommand
from django.db import connections
from django.db.utils import OperationalError
from core.alertas_service import obtener_alertas_por_dependencia, obtener_resumen_alertas


class Command(BaseCommand):
    help = 'Prueba la conexión a la base de datos de alertas y muestra información'

    def handle(self, *args, **options):
        self.stdout.write('=' * 60)
        self.stdout.write('Prueba de Conexión a Base de Datos de Alertas')
        self.stdout.write('=' * 60)
        
        # Probar conexión
        try:
            connection = connections['alertas_db']
            with connection.cursor() as cursor:
                cursor.execute("SELECT version();")
                version = cursor.fetchone()
                self.stdout.write(self.style.SUCCESS(f'✓ Conexión exitosa'))
                self.stdout.write(f'  Versión PostgreSQL: {version[0][:50]}...')
        except OperationalError as e:
            self.stdout.write(self.style.ERROR(f'✗ Error de conexión: {e}'))
            return
        
        # Probar estructura de tabla
        try:
            connection = connections['alertas_db']
            with connection.cursor() as cursor:
                cursor.execute("""
                    SELECT column_name, data_type 
                    FROM information_schema.columns 
                    WHERE table_name = 'alertas'
                    ORDER BY ordinal_position
                """)
                columns = cursor.fetchall()
                
                if columns:
                    self.stdout.write(self.style.SUCCESS(f'\n✓ Tabla "alertas" encontrada'))
                    self.stdout.write('  Columnas:')
                    for col_name, col_type in columns:
                        self.stdout.write(f'    - {col_name} ({col_type})')
                else:
                    self.stdout.write(self.style.WARNING('\n⚠ Tabla "alertas" no encontrada'))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'\n✗ Error al leer estructura: {e}'))
        
        # Probar obtener alertas
        self.stdout.write('\n' + '=' * 60)
        self.stdout.write('Probando obtención de alertas (Nivel 4, Riesgo Alto y Medio)')
        self.stdout.write('=' * 60)
        
        try:
            alertas = obtener_alertas_por_dependencia(nivel=4)
            
            if alertas:
                self.stdout.write(self.style.SUCCESS(f'✓ Se encontraron alertas en {len(alertas)} dependencias'))
                for codigo_dep, lista_alertas in list(alertas.items())[:5]:  # Mostrar primeras 5
                    alto = sum(1 for a in lista_alertas if a.get('riesgo') == 'Alto')
                    medio = sum(1 for a in lista_alertas if a.get('riesgo') == 'Medio')
                    self.stdout.write(f'  - {codigo_dep}: {len(lista_alertas)} alertas (Alto: {alto}, Medio: {medio})')
                if len(alertas) > 5:
                    self.stdout.write(f'  ... y {len(alertas) - 5} dependencias más')
            else:
                self.stdout.write(self.style.WARNING('⚠ No se encontraron alertas con los criterios especificados'))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'✗ Error al obtener alertas: {e}'))
            import traceback
            self.stdout.write(traceback.format_exc())
        
        # Mostrar resumen
        self.stdout.write('\n' + '=' * 60)
        self.stdout.write('Resumen de Alertas')
        self.stdout.write('=' * 60)
        
        try:
            resumen = obtener_resumen_alertas(nivel=4)
            if resumen:
                for dep, stats in list(resumen.items())[:10]:
                    self.stdout.write(f'{dep}:')
                    self.stdout.write(f'  Alto: {stats.get("Alto", 0)}')
                    self.stdout.write(f'  Medio: {stats.get("Medio", 0)}')
                    self.stdout.write(f'  Total: {stats.get("total", 0)}')
            else:
                self.stdout.write(self.style.WARNING('⚠ No hay datos de resumen disponibles'))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'✗ Error al obtener resumen: {e}'))
        
        self.stdout.write('\n' + '=' * 60)
        self.stdout.write('Prueba completada')
        self.stdout.write('=' * 60)

