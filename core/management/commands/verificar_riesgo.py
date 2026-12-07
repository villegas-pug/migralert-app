"""
Comando para verificar qué valores tiene realmente el campo RIESGO
"""
from django.core.management.base import BaseCommand
from django.db import connections

class Command(BaseCommand):
    help = 'Verifica los valores del campo RIESGO en la tabla alertas'

    def handle(self, *args, **options):
        try:
            connection = connections['alertas_db']
            with connection.cursor() as cursor:
                # Ver valores distintos de RIESGO (usar comillas dobles para nombres con mayúsculas)
                cursor.execute("""
                    SELECT DISTINCT "RIESGO", COUNT(*) as cantidad
                    FROM alertas 
                    WHERE nivel = '4'
                    GROUP BY "RIESGO"
                    ORDER BY cantidad DESC
                """)
                
                self.stdout.write('=' * 60)
                self.stdout.write('Valores del campo RIESGO (nivel 4)')
                self.stdout.write('=' * 60)
                
                for row in cursor.fetchall():
                    riesgo, cantidad = row
                    self.stdout.write(f'{riesgo}: {cantidad} alertas')
                
                # Ver algunos ejemplos de sIdDependencia
                cursor.execute("""
                    SELECT DISTINCT "sIdDependencia", COUNT(*) as cantidad
                    FROM alertas 
                    WHERE nivel = '4'
                    GROUP BY "sIdDependencia"
                    ORDER BY cantidad DESC
                    LIMIT 10
                """)
                
                self.stdout.write('\n' + '=' * 60)
                self.stdout.write('Top 10 códigos de dependencia (sIdDependencia)')
                self.stdout.write('=' * 60)
                
                for row in cursor.fetchall():
                    dep, cantidad = row
                    self.stdout.write(f'{dep}: {cantidad} alertas')
                
                # Ver departamentos disponibles
                cursor.execute("""
                    SELECT DISTINCT departamento, COUNT(*) as cantidad
                    FROM alertas 
                    WHERE nivel = '4' AND "RIESGO" LIKE '%Alto%'
                    GROUP BY departamento
                    ORDER BY cantidad DESC
                    LIMIT 10
                """)
                
                self.stdout.write('\n' + '=' * 60)
                self.stdout.write('Top 10 departamentos con alertas de riesgo Alto')
                self.stdout.write('=' * 60)
                
                for row in cursor.fetchall():
                    dep, cantidad = row
                    self.stdout.write(f'{dep}: {cantidad} alertas')
                    
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'Error: {e}'))
            import traceback
            self.stdout.write(traceback.format_exc())

