#!/usr/bin/env python
"""Script para probar la API del mapa"""
import os
import sys
import django
import json

# Configurar Django
sys.path.append(os.path.dirname(os.path.abspath(__file__)))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'Alertas.settings')
django.setup()

from django.test import RequestFactory
from core.views import obtener_datos_mapa

# Crear request factory
factory = RequestFactory()

# Probar la API
print("=" * 80)
print("PROBANDO API /api/datos-mapa/")
print("=" * 80)

# Crear request GET
request = factory.get('/api/datos-mapa/')

# Llamar a la vista
response = obtener_datos_mapa(request)

# Obtener contenido JSON
if hasattr(response, 'content'):
    data = json.loads(response.content.decode('utf-8'))
    
    print(f"\nRESPUESTA DE LA API:")
    print(f"  Total dependencias: {data.get('total', 0)}")
    print(f"  Dependencias en respuesta: {len(data.get('dependencias', []))}")
    
    if data.get('debug'):
        debug = data['debug']
        print(f"\nDEBUG INFO:")
        print(f"  Alertas encontradas: {debug.get('alertas_encontradas', 0)}")
        print(f"  Puntos creados: {debug.get('puntos_creados_desde_alertas', 0)}")
        print(f"  Tabla usada: {debug.get('tabla_usada', 'N/A')}")
        print(f"  Fecha desde: {debug.get('fecha_desde', 'N/A')}")
        print(f"  Fecha hasta: {debug.get('fecha_hasta', 'N/A')}")
    
    print(f"\nDEPENDENCIAS EN LA RESPUESTA:")
    print("-" * 80)
    for i, dep in enumerate(data.get('dependencias', [])[:10], 1):
        print(f"{i}. {dep.get('nombre', 'N/A')} (Código: {dep.get('codigo', 'N/A')})")
        print(f"   - sIdDependencia: {dep.get('sIdDependencia', 'N/A')}")
        print(f"   - Coordenadas: {dep.get('coordenadas', 'N/A')}")
        print(f"   - Alertas total: {dep.get('alertas', {}).get('total', 0)}")
        print(f"   - Nivel riesgo: {dep.get('alertas', {}).get('nivel_riesgo', 'N/A')}")
        print()
    
    if len(data.get('dependencias', [])) > 10:
        print(f"... y {len(data.get('dependencias', [])) - 10} más")
    
    # Verificar estructura de datos
    print(f"\nVERIFICACION DE ESTRUCTURA:")
    print("-" * 80)
    if data.get('dependencias'):
        primera = data['dependencias'][0]
        campos_requeridos = ['id', 'nombre', 'codigo', 'sIdDependencia', 'coordenadas', 'lat', 'lng', 'alertas']
        for campo in campos_requeridos:
            tiene = campo in primera
            valor = primera.get(campo, 'N/A')
            status = "OK" if tiene else "FALTA"
            print(f"  {campo}: {status} - {str(valor)[:50]}")
    
    # Guardar respuesta en archivo para inspección
    with open('api_response.json', 'w', encoding='utf-8') as f:
        json.dump(data, f, indent=2, ensure_ascii=False, default=str)
    print(f"\nRespuesta completa guardada en: api_response.json")
    
else:
    print("ERROR: No se pudo obtener respuesta de la API")

print("\n" + "=" * 80)

