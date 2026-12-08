"""
Comando para probar las alertas simuladas
"""
from django.core.management.base import BaseCommand
from core.alertas_service import _obtener_alertas_por_dependencia_simuladas, _obtener_alertas_simuladas_fronteras
from core.views import obtener_datos_mapa
from django.test import RequestFactory

class Command(BaseCommand):
    help = 'Prueba las alertas simuladas'

    def handle(self, *args, **options):
        self.stdout.write('=' * 60)
        self.stdout.write('Prueba de Alertas Simuladas')
        self.stdout.write('=' * 60)
        
        # Probar función de alertas simuladas
        self.stdout.write('\n1. Probando _obtener_alertas_simuladas_fronteras...')
        alertas = _obtener_alertas_simuladas_fronteras(nivel=4, riesgo='Alto')
        self.stdout.write(f'   Total de alertas: {len(alertas)}')
        if alertas:
            self.stdout.write(f'   Primera alerta: {alertas[0].get("departamento")} - {alertas[0].get("establecimiento")}')
        
        # Probar función de agrupación
        self.stdout.write('\n2. Probando _obtener_alertas_por_dependencia_simuladas...')
        alertas_por_dep = _obtener_alertas_por_dependencia_simuladas(nivel=4, riesgo='Alto')
        self.stdout.write(f'   Dependencias con alertas: {len(alertas_por_dep)}')
        for codigo, lista in alertas_por_dep.items():
            self.stdout.write(f'   - {codigo}: {len(lista)} alertas')
            if lista:
                depto = lista[0].get('departamento', 'N/A')
                self.stdout.write(f'     Departamento: {depto}')
        
        # Probar endpoint
        self.stdout.write('\n3. Probando endpoint obtener_datos_mapa...')
        factory = RequestFactory()
        request = factory.get('/api/datos-mapa/?nivel=4&riesgo=Alto')
        response = obtener_datos_mapa(request)
        
        if hasattr(response, 'content'):
            import json
            data = json.loads(response.content)
            self.stdout.write(f'   Total de dependencias en respuesta: {data.get("total", 0)}')
            self.stdout.write(f'   Dependencias: {len(data.get("dependencias", []))}')
            if data.get('dependencias'):
                for dep in data['dependencias']:
                    self.stdout.write(f'   - {dep.get("nombre")} ({dep.get("codigo")})')
                    self.stdout.write(f'     Coordenadas: {dep.get("coordenadas")}')
                    self.stdout.write(f'     Alertas: {dep.get("alertas", {}).get("total", 0)}')
        
        self.stdout.write('\n' + '=' * 60)
        self.stdout.write('Prueba completada')
        self.stdout.write('=' * 60)

