"""
Comando para debug de alertas - muestra información detallada
"""
from django.core.management.base import BaseCommand
from django.db import connections
from core.models import Dependencia
from core.alertas_service import obtener_alertas_por_dependencia
import logging

logger = logging.getLogger(__name__)

class Command(BaseCommand):
    help = 'Debug de alertas - muestra información detallada del proceso'

    def handle(self, *args, **options):
        self.stdout.write('=' * 80)
        self.stdout.write('DEBUG DE ALERTAS - Información Detallada')
        self.stdout.write('=' * 80)
        
        # 1. Verificar conexión
        try:
            connection = connections['alertas_db']
            with connection.cursor() as cursor:
                cursor.execute("SELECT COUNT(*) FROM alertas WHERE nivel::text = '4'")
                total = cursor.fetchone()[0]
                self.stdout.write(f'\nOK Total de alertas nivel 4 en BD: {total}')
                
                # Obtener estructura de la tabla PRIMERO
                cursor.execute("""
                    SELECT column_name, data_type 
                    FROM information_schema.columns 
                    WHERE table_name = 'alertas'
                    ORDER BY ordinal_position
                """)
                columns = cursor.fetchall()
                self.stdout.write(f'\nOK Columnas de la tabla alertas:')
                col_names = []
                for col_name, col_type in columns:
                    self.stdout.write(f'  - {col_name} ({col_type})')
                    col_names.append(col_name)
                
                # Buscar columna de riesgo
                riesgo_col = None
                for col in col_names:
                    if 'riesgo' in col.lower() or 'risk' in col.lower() or 'nivel_riesgo' in col.lower():
                        riesgo_col = col
                        break
                
                if riesgo_col:
                    self.stdout.write(f'\nOK Columna de riesgo encontrada: {riesgo_col}')
                    # Usar comillas dobles para nombres de columnas con mayúsculas
                    cursor.execute(f'SELECT COUNT(*) FROM alertas WHERE "nivel"::text = \'4\' AND "{riesgo_col}" = \'Alto\'')
                    total_alto = cursor.fetchone()[0]
                    self.stdout.write(f'OK Total de alertas nivel 4 riesgo Alto: {total_alto}')
                else:
                    self.stdout.write(f'\nADVERTENCIA: No se encontro columna de riesgo')
                    self.stdout.write(f'Intentando obtener muestra de datos sin filtro de riesgo...')
                
                # Obtener muestra de datos
                if riesgo_col:
                    query = f"""
                        SELECT * FROM alertas 
                        WHERE "nivel"::text = '4' AND "{riesgo_col}" = 'Alto' 
                        LIMIT 5
                    """
                else:
                    query = """
                        SELECT * FROM alertas 
                        WHERE "nivel"::text = '4' 
                        LIMIT 5
                    """
                cursor.execute(query)
                sample_rows = cursor.fetchall()
                if sample_rows:
                    col_names = [col[0] for col in cursor.description]
                    self.stdout.write(f'\nOK Muestra de alertas (primeras 5):')
                    for row in sample_rows:
                        row_dict = dict(zip(col_names, row))
                        dep_code = row_dict.get('dependencia') or row_dict.get('codigo_dependencia') or 'N/A'
                        self.stdout.write(f'  - Dependencia: {dep_code}, Riesgo: {row_dict.get("riesgo")}, ID: {row_dict.get("id")}')
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'\nERROR al consultar BD: {e}'))
            import traceback
            self.stdout.write(traceback.format_exc())
            return
        
        # 2. Obtener alertas por dependencia
        self.stdout.write('\n' + '=' * 80)
        self.stdout.write('Alertas agrupadas por dependencia')
        self.stdout.write('=' * 80)
        
        try:
            alertas_por_dep = obtener_alertas_por_dependencia(nivel=4, riesgo='Alto')
            
            if alertas_por_dep:
                self.stdout.write(f'\nOK Se encontraron {len(alertas_por_dep)} dependencias con alertas')
                self.stdout.write(f'\nCodigos de dependencias con alertas:')
                for codigo, alertas in list(alertas_por_dep.items())[:10]:
                    self.stdout.write(f'  - {codigo}: {len(alertas)} alertas')
            else:
                self.stdout.write(self.style.WARNING('\nADVERTENCIA: No se encontraron alertas agrupadas'))
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'\nERROR: {e}'))
            import traceback
            self.stdout.write(traceback.format_exc())
        
        # 3. Verificar dependencias en BD local
        self.stdout.write('\n' + '=' * 80)
        self.stdout.write('Dependencias en BD local')
        self.stdout.write('=' * 80)
        
        try:
            dependencias = Dependencia.objects.filter(activa=True)
            self.stdout.write(f'\nOK Total de dependencias activas: {dependencias.count()}')
            self.stdout.write(f'\nCodigos de dependencias disponibles:')
            for dep in dependencias[:10]:
                self.stdout.write(f'  - {dep.codigo}: {dep.nombre} ({dep.ciudad})')
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'\nERROR: {e}'))
        
        # 4. Comparar códigos
        self.stdout.write('\n' + '=' * 80)
        self.stdout.write('Comparación de códigos')
        self.stdout.write('=' * 80)
        
        try:
            codigos_alertas = set(alertas_por_dep.keys()) if alertas_por_dep else set()
            codigos_dependencias = set(Dependencia.objects.filter(activa=True).values_list('codigo', flat=True))
            
            coincidencias = codigos_alertas.intersection(codigos_dependencias)
            solo_en_alertas = codigos_alertas - codigos_dependencias
            solo_en_dependencias = codigos_dependencias - codigos_alertas
            
            self.stdout.write(f'\nOK Codigos que coinciden: {len(coincidencias)}')
            if coincidencias:
                self.stdout.write(f'  {list(coincidencias)[:10]}')
            
            self.stdout.write(f'\nADVERTENCIA: Codigos solo en alertas (no en dependencias): {len(solo_en_alertas)}')
            if solo_en_alertas:
                self.stdout.write(f'  {list(solo_en_alertas)[:10]}')
            
            self.stdout.write(f'\nADVERTENCIA: Codigos solo en dependencias (no en alertas): {len(solo_en_dependencias)}')
            if solo_en_dependencias:
                self.stdout.write(f'  {list(solo_en_dependencias)[:10]}')
                
        except Exception as e:
            self.stdout.write(self.style.ERROR(f'\nERROR: {e}'))
        
        self.stdout.write('\n' + '=' * 80)
        self.stdout.write('Debug completado')
        self.stdout.write('=' * 80)

