from django.shortcuts import render, redirect
from django.http import JsonResponse, HttpResponse
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.hashers import check_password
from django.contrib.auth import update_session_auth_hash
from django.contrib.auth.decorators import login_required
from django.contrib import messages
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from django.conf import settings
from functools import wraps
from .models import Dependencia, Area, PuestoControl, UsuarioInstitucional, FormularioFase2, SeguimientoAnomalia
from .forms import FormularioFase2Form
from .tablas_referencia import TABLA_DEPENDENCIAS
from .alertas_service import obtener_alertas_por_dependencia, obtener_resumen_alertas
from .dependencias_geo import obtener_coordenadas_dependencia
import json
import os
import logging
import traceback

# Configurar logger
logger = logging.getLogger(__name__)
import smtplib
import ssl
import time
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.base import MIMEBase
from email import encoders
from datetime import date, datetime, timedelta
from pathlib import Path
from django.db import connections


def _serialize_alerta(alerta):
    """Serializa una alerta para JSON, convirtiendo tipos no serializables"""
    serialized = {}
    for key, value in alerta.items():
        if value is None:
            serialized[key] = None
        elif isinstance(value, (date, datetime)):
            serialized[key] = value.isoformat()
        elif isinstance(value, (int, float, str, bool)):
            serialized[key] = value
        else:
            # Convertir otros tipos a string
            serialized[key] = str(value)
    return serialized


def superuser_required(view_func):
    """
    Decorador que verifica que el usuario sea superuser (sin puesto_control).
    Si el usuario tiene puesto_control (es inspector), redirige a página de acceso denegado.
    """
    @wraps(view_func)
    def _wrapped_view(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return redirect('core:login')
        
        # Verificar si el usuario tiene puesto_control asignado
        # Si tiene puesto_control, es inspector y no puede acceder
        if hasattr(request.user, 'puesto_control') and request.user.puesto_control is not None:
            return redirect('core:acceso_denegado')
        
        # Si no tiene puesto_control, es administrador/superuser
        return view_func(request, *args, **kwargs)
    
    return _wrapped_view


def acceso_denegado(request):
    """
    Vista para mostrar página de acceso denegado con iconos
    """
    return render(request, 'core/acceso_denegado.html')


@login_required
def dashboard_principal(request):
    """
    Vista principal del dashboard con mapa de Perú avanzado
    """
    context = {
        'titulo': 'Dashboard de Alertas Migratorias',
        'dependencias': Dependencia.objects.filter(activa=True),
        'areas': Area.objects.filter(activa=True),
        'puestos': PuestoControl.objects.filter(activo=True),
    }
    return render(request, 'core/dashboard_webalertas.html', context)

@never_cache
def login_view(request):
    """
    Vista de login del sistema
    """
    if request.user.is_authenticated:
        return redirect('core:dashboard_principal')
    
    if request.method == 'POST':
        username = request.POST.get('username')
        password = request.POST.get('password')
        
        if username and password:
            user = authenticate(request, username=username, password=password)
            if user is not None:
                login(request, user)
                messages.success(request, f'Bienvenido, {user.get_full_name() or user.username}')
                return redirect('core:dashboard_principal')
            else:
                messages.error(request, 'Credenciales inválidas. Por favor, intente nuevamente.')
        else:
            messages.error(request, 'Por favor, complete todos los campos.')
    
    return render(request, 'core/login.html')

def logout_view(request):
    """
    Vista de logout del sistema
    """
    logout(request)
    messages.info(request, 'Has cerrado sesión exitosamente.')
    return redirect('core:login')

def obtener_datos_mapa(request):
    """
    API endpoint para obtener datos de dependencias para el mapa con filtros y alertas
    Solo muestra dependencias con alertas de nivel 4 y riesgo Alto
    """
    import logging
    import traceback
    logger = logging.getLogger(__name__)
    
    try:
        # Obtener filtros de la URL
        dependencia_id = request.GET.get('dependencia')
        estado = request.GET.get('estado')
        tipo_puesto = request.GET.get('tipo_puesto')
        nivel_min = int(request.GET.get('nivel_min', 1))  # Por defecto nivel 1 (outliers_arima >= 1)
        nivel_max = request.GET.get('nivel_max')
        nivel_max = int(nivel_max) if nivel_max else None
        fecha_desde = request.GET.get('fecha_desde')
        fecha_hasta = request.GET.get('fecha_hasta')
        tipo_movimiento = request.GET.get('tipo_movimiento')  # 'E' o 'S'
        
        logger.info(f"Obteniendo datos del mapa desde saftm_series_full_n4 - Últimos 7 días desde ayer")
        
        # Usar saftm_series_full_n4 con filtro de últimos 7 días desde ayer
        from core.alertas_service import obtener_alertas_por_dependencia_saftm_series_full_n4
        from datetime import date, timedelta
        
        # Calcular fechas: últimos 7 días desde hoy (para incluir alertas más recientes)
        # Usar hoy como fecha máxima para capturar las alertas más recientes
        fecha_hasta_default = date.today() - timedelta(days=1)  # Ayer (�ltimos 7 d�as completos)
        fecha_desde_default = fecha_hasta_default - timedelta(days=6)  # 7 días desde hoy
        
        # Usar fechas del request si vienen, sino usar las por defecto
        if fecha_desde:
            try:
                fecha_desde = datetime.strptime(fecha_desde, '%Y-%m-%d').date()
            except:
                fecha_desde = fecha_desde_default
        else:
            fecha_desde = fecha_desde_default
            
        if fecha_hasta:
            try:
                fecha_hasta = datetime.strptime(fecha_hasta, '%Y-%m-%d').date()
            except:
                fecha_hasta = fecha_hasta_default
        else:
            fecha_hasta = fecha_hasta_default
        
        alertas_por_dep = obtener_alertas_por_dependencia_saftm_series_full_n4(
            codigo_dependencia=dependencia_id,
            fecha_desde=fecha_desde,
            fecha_hasta=fecha_hasta
        )
        
        
        # Obtener solo los códigos de dependencias que tienen alertas
        codigos_dep_con_alertas = set(alertas_por_dep.keys())
        
        # Si no hay alertas, retornar vacío
        if not codigos_dep_con_alertas:
            logger.warning(f"No se encontraron alertas en saftm_series_full_n4 para el rango {fecha_desde} a {fecha_hasta}")
            return JsonResponse({
                'dependencias': [],
                'total': 0,
                'debug': {
                    'alertas_encontradas': 0,
                    'codigos_alertas': [],
                    'mensaje': 'No se encontraron alertas con los criterios especificados',
                    'tabla_usada': 'saftm_series_full_n4',
                    'fecha_desde': fecha_desde.isoformat() if fecha_desde else None,
                    'fecha_hasta': fecha_hasta.isoformat() if fecha_hasta else None
                },
                'filtros_aplicados': {
                    'dependencia': dependencia_id,
                    'estado': estado,
                    'tipo_puesto': tipo_puesto,
                    'fecha_desde': fecha_desde.isoformat() if fecha_desde else None,
                    'fecha_hasta': fecha_hasta.isoformat() if fecha_hasta else None
                }
            })
        
        # SIEMPRE crear puntos directamente desde las alertas agrupadas por departamento
        # Esto asegura que usemos pg_dependencias_inei para obtener información correcta
        logger.info("Creando puntos directamente desde las alertas agrupadas por departamento")
        
        # Agrupar alertas por dependencia (ya vienen agrupadas desde el servicio)
        # Usar directamente los códigos de dependencia
        alertas_por_departamento = {}
        for codigo_dep, datos_alertas in alertas_por_dep.items():
            if datos_alertas.get('total', 0) > 0:
                # Usar el código de dependencia como clave
                depto = str(codigo_dep).strip()
                if depto not in alertas_por_departamento:
                    alertas_por_departamento[depto] = {
                        'detalle': [],
                        'total_n3': 0,
                        'total_n4': 0,
                        'nivel_1': 0,
                        'nivel_2': 0,
                        'nivel_3': 0,
                        'nivel_4': 0
                    }
                # Agregar todas las alertas del detalle
                alertas_por_departamento[depto]['detalle'].extend(datos_alertas.get('detalle', []))
                # Acumular estadísticas
                alertas_por_departamento[depto]['total_n3'] += datos_alertas.get('total_n3', 0)
                alertas_por_departamento[depto]['total_n4'] += datos_alertas.get('total_n4', 0)
                alertas_por_departamento[depto]['nivel_1'] += datos_alertas.get('nivel_1', 0)
                alertas_por_departamento[depto]['nivel_2'] += datos_alertas.get('nivel_2', 0)
                alertas_por_departamento[depto]['nivel_3'] += datos_alertas.get('nivel_3', 0)
                alertas_por_departamento[depto]['nivel_4'] += datos_alertas.get('nivel_4', 0)

        # CRÍTICO: Después de acumular, calcular el nivel_riesgo máximo para cada departamento
        # Esto asegura que el color del mapa refleje el riesgo más alto presente
        for depto, datos_depto in alertas_por_departamento.items():
            # Determinar el nivel de riesgo basado en los contadores acumulados
            # Prioridad: Alto (nivel_3, nivel_4) > Medio (nivel_2) > Bajo (nivel_1)
            if datos_depto.get('nivel_3', 0) > 0 or datos_depto.get('nivel_4', 0) > 0:
                nivel_riesgo_final = 'Alto'
                color_final = [239, 68, 68]  # Rojo
                nivel_final = 3
            elif datos_depto.get('nivel_2', 0) > 0:
                nivel_riesgo_final = 'Medio'
                color_final = [234, 179, 8]  # Amarillo/Naranja
                nivel_final = 2
            else:
                nivel_riesgo_final = 'Bajo'
                color_final = [34, 197, 94]  # Verde
                nivel_final = 1
            
            # Propagar nivel_riesgo y nivel_info al diccionario del departamento
            alertas_por_departamento[depto]['nivel_riesgo'] = nivel_riesgo_final
            alertas_por_departamento[depto]['nivel_info'] = {
                'nivel': nivel_final,
                'nivel_riesgo': nivel_riesgo_final,
                'color': color_final,
                'modelo': '01',  # Modelo por defecto
                'tabla': f'n{nivel_final}'
            }
            alertas_por_departamento[depto]['modelo_usado'] = '01'
            
            logger.debug(f"Departamento {depto}: nivel_riesgo={nivel_riesgo_final}, nivel_3={datos_depto.get('nivel_3', 0)}, nivel_4={datos_depto.get('nivel_4', 0)}")
        
        logger.info(f"Alertas agrupadas por departamento: {len(alertas_por_departamento)} departamentos")
        logger.info(f"Departamentos con alertas: {list(alertas_por_departamento.keys())[:20]}")
        
        # Cargar todas las dependencias del CSV para validación
        from core.dependencias_geo import obtener_todas_dependencias_csv, es_punto_control_movimiento
        dependencias_csv = obtener_todas_dependencias_csv()
        logger.info(f"Dependencias disponibles en CSV: {len(dependencias_csv)} registros")
        
        # Crear datos de mapa SOLO para dependencias que existen en el CSV
        datos_mapa = []
        dependencias_no_encontradas = []
        
        for depto, datos_depto in alertas_por_departamento.items():
                # Verificar si hay alertas totales, no solo detalle
                total_alertas_depto = datos_depto.get('nivel_1', 0) + datos_depto.get('nivel_2', 0) + datos_depto.get('nivel_3', 0) + datos_depto.get('nivel_4', 0)
                alertas_lista = datos_depto.get('detalle', [])
                
                # SOLO crear punto si hay alertas Y la dependencia existe en el CSV
                if (total_alertas_depto > 0 or len(alertas_lista) > 0):
                    # Obtener sIdDependencia real de las alertas (más confiable)
                    sIdDependencia_real = None
                    if alertas_lista and len(alertas_lista) > 0:
                        primera_alerta = alertas_lista[0]
                        sIdDependencia_de_alerta = primera_alerta.get('sIdDependencia')
                        if sIdDependencia_de_alerta:
                            sIdDependencia_real = str(sIdDependencia_de_alerta).strip()
                    
                    # Si no hay sIdDependencia en las alertas, usar el código del grupo
                    if not sIdDependencia_real or sIdDependencia_real == '' or sIdDependencia_real == 'None':
                        sIdDependencia_real = str(depto).strip()
                    
                    # Normalizar código para búsqueda en CSV (intentar múltiples formatos)
                    codigos_a_buscar = [sIdDependencia_real]
                    
                    # Si es numérico, agregar variantes
                    if sIdDependencia_real.isdigit():
                        codigos_a_buscar.append(sIdDependencia_real.zfill(2))  # Con cero a la izquierda
                        codigos_a_buscar.append(sIdDependencia_real.lstrip('0') or '0')  # Sin ceros
                        if len(sIdDependencia_real) == 1:
                            codigos_a_buscar.append(sIdDependencia_real.zfill(3))  # 3 dígitos
                    
                    # Buscar en CSV con diferentes formatos
                    info_csv = None
                    sIdDependencia_final = None
                    for codigo in codigos_a_buscar:
                        if codigo in dependencias_csv:
                            info_csv = dependencias_csv[codigo]
                            sIdDependencia_final = codigo
                            logger.debug(f"Dependencia encontrada en CSV: {codigo} (buscado como {sIdDependencia_real})")
                            break
                    
                    # SOLO crear punto si la dependencia existe en el CSV
                    if not info_csv:
                        dependencias_no_encontradas.append(sIdDependencia_real)
                        logger.warning(f"Dependencia {sIdDependencia_real} (depto: {depto}) no encontrada en CSV después de intentar: {codigos_a_buscar[:3]}, se omite del mapa")
                        continue
                    
                    # Excluir dependencias que no registran movimientos (JZ, AAC, etc.)
                    if not es_punto_control_movimiento(info_csv):
                        logger.debug(f"Dependencia {sIdDependencia_real} omitida del mapa: tipo '{info_csv.get('Tipo')}' no es punto de control")
                        continue

                    # Usar el código encontrado en el CSV
                    sIdDependencia_real = sIdDependencia_final
                    
                    # Obtener coordenadas del CSV (deben existir)
                    coordenadas = info_csv.get('coordenadas')
                    if not coordenadas:
                        logger.warning(f"Dependencia {sIdDependencia_real} en CSV pero sin coordenadas válidas (lon: {info_csv.get('lon')}, lat: {info_csv.get('lat')}), se omite")
                        continue
                    
                    # Usar información del CSV (obligatorio, ya validamos que existe)
                    # Validar que sNombre existe y no está vacío
                    nombre_dependencia = info_csv.get('sNombre', '').strip()
                    if not nombre_dependencia:
                        logger.warning(f"Dependencia {sIdDependencia_real} en CSV pero sin nombre (sNombre vacío), usando código como nombre")
                        nombre_dependencia = f'Dependencia {sIdDependencia_real}'
                    
                    tipo_establecimiento = info_csv.get('Tipo', '').strip() or info_csv.get('cTipoDependencia', '').strip()
                    ciudad = info_csv.get('DescJZ', '').strip() or sIdDependencia_real
                    direccion = info_csv.get('sDireccion', '').strip()
                    
                    # Usar estadísticas ya calculadas con semaforización
                    nivel_1 = datos_depto.get('nivel_1', 0)
                    nivel_2 = datos_depto.get('nivel_2', 0)
                    nivel_3 = datos_depto.get('nivel_3', 0)
                    nivel_4 = datos_depto.get('nivel_4', 0)
                    # Para saftm_series_full_n4 no tenemos n3/n4 separados, usar total
                    total_n3 = 0  # No aplica para series_full
                    total_n4 = total_alertas_depto if total_alertas_depto > 0 else len(alertas_lista)
                    # Usar total calculado o contar detalle
                    total = total_alertas_depto if total_alertas_depto > 0 else len(alertas_lista)
                    
                    # Usar la semaforización calculada en alertas_service
                    nivel_info = datos_depto.get('nivel_info')
                    nivel_riesgo = datos_depto.get('nivel_riesgo', 'Bajo')
                    modelo_usado = datos_depto.get('modelo_usado', '01')
                    indicador_sintetico = datos_depto.get('indicador_sintetico')
                    pf = datos_depto.get('pf')
                    pp = datos_depto.get('pp')
                    accion = datos_depto.get('accion', '')
                    
                    # Determinar max_outlier para compatibilidad
                    if nivel_3 > 0 or nivel_4 > 0:
                        max_outlier = total
                    elif nivel_2 > 0:
                        max_outlier = 2
                    else:
                        max_outlier = 1
                    
                    # sIdDependencia ya está determinado arriba desde el CSV
                    # Determinar estado/ciudad desde CSV
                    estado_final = info_csv.get('DescJZ', ciudad)
                    
                    # Validación final: asegurar que el nombre no esté vacío
                    if not nombre_dependencia or nombre_dependencia.strip() == '':
                        logger.error(f"ERROR CRÍTICO: Dependencia {sIdDependencia_real} sin nombre válido, se omite")
                        continue
                    
                    datos_mapa.append({
                        'id': f'ALERTA_{sIdDependencia_real}',
                        'nombre': nombre_dependencia.strip(),  # Nombre oficial del CSV, sin espacios
                        'codigo': sIdDependencia_real,
                        'tipo': tipo_establecimiento,
                        'sIdDependencia': sIdDependencia_real,  # Campo requerido - del CSV
                        'ciudad': ciudad.strip() if ciudad else '',
                        'estado': estado_final.strip() if estado_final else '',
                        'direccion': direccion.strip() if direccion else '',
                        'telefono': '',
                        'email': '',
                        'coordenadas': coordenadas,
                        'lat': coordenadas[1],
                        'lng': coordenadas[0],
                        'areas_count': 0,
                        'puestos_count': 0,
                        'alertas': {
                            'total': total,
                            'total_n3': total_n3,
                            'total_n4': total_n4,
                            'nivel_1': nivel_1,
                            'nivel_2': nivel_2,
                            'nivel_3': nivel_3,
                            'nivel_4': nivel_4,
                            'alto': nivel_3 + nivel_4,  # Compatibilidad
                            'medio': nivel_2,
                            'bajo': nivel_1,
                            'nivel_riesgo': nivel_riesgo,
                            'max_outlier': max_outlier,
                            'nivel_info': nivel_info,  # Información completa de semaforización
                            'modelo_usado': modelo_usado,
                            'indicador_sintetico': indicador_sintetico,
                            'pf': pf,
                            'pp': pp,
                            'accion': accion,
                            'detalle': [_serialize_alerta(a) for a in alertas_lista]  # Enviar todas las alertas, no solo las primeras 10
                        }
                    })
        
        logger.info(f"Se crearon {len(datos_mapa)} puntos desde alertas agrupadas por departamento")
        if dependencias_no_encontradas:
            deps_no_encontradas_unicas = list(set(dependencias_no_encontradas))[:10]
            logger.warning(f"Dependencias con alertas pero no encontradas en CSV (omitidas): {deps_no_encontradas_unicas}")
        if datos_mapa:
            logger.info(f"Puntos creados desde CSV: {[d['nombre'] for d in datos_mapa[:10]]}")
            
            return JsonResponse({
                'dependencias': datos_mapa,
                'total': len(datos_mapa),
                'debug': {
                    'alertas_encontradas': len(alertas_por_dep),
                    'codigos_alertas': list(codigos_dep_con_alertas)[:10],
                    'dependencias_coincidentes': 0,
                    'puntos_creados_desde_alertas': len(datos_mapa),
                    'tabla_usada': 'saftm_series_full_n4',
                    'fecha_desde': fecha_desde.isoformat(),
                    'fecha_hasta': fecha_hasta.isoformat()
                },
                'filtros_aplicados': {
                    'dependencia': dependencia_id,
                    'estado': estado,
                    'tipo_puesto': tipo_puesto,
                    'fecha_desde': fecha_desde.isoformat() if fecha_desde else None,
                    'fecha_hasta': fecha_hasta.isoformat() if fecha_hasta else None
                }
            })
    except Exception as e:
        logger.error(f"Error en obtener_datos_mapa: {e}")
        logger.error(traceback.format_exc())
        return JsonResponse({
            'dependencias': [],
            'total': 0,
            'error': str(e),
            'debug': {
                'mensaje': 'Error al obtener datos del mapa',
                'tipo_error': type(e).__name__
            },
            'filtros_aplicados': {
                'dependencia': dependencia_id if 'dependencia_id' in locals() else None,
                'estado': estado if 'estado' in locals() else None,
                'tipo_puesto': tipo_puesto if 'tipo_puesto' in locals() else None,
                'nivel_min': nivel_min if 'nivel_min' in locals() else 1,
                'nivel_max': nivel_max if 'nivel_max' in locals() else None
            }
        }, status=500)


def obtener_alertas_api(request):
    """
    API endpoint específico para obtener alertas
    """
    nivel = int(request.GET.get('nivel', 4))
    riesgo = request.GET.get('riesgo')
    codigo_dependencia = request.GET.get('dependencia')
    
    alertas_por_dep = obtener_alertas_por_dependencia(
        codigo_dependencia=codigo_dependencia,
        nivel=nivel,
        riesgo=riesgo
    )
    
    # Convertir a formato plano para el frontend
    alertas_lista = []
    for codigo_dep, alertas in alertas_por_dep.items():
        for alerta in alertas:
            alertas_lista.append({
                'id': alerta.get('id'),
                'dependencia': codigo_dep,
                'riesgo': alerta.get('riesgo'),
                'nivel': alerta.get('nivel'),
                'descripcion': alerta.get('descripcion', ''),
                'fecha': str(alerta.get('fecha', '')) if alerta.get('fecha') else None,
                **{k: v for k, v in alerta.items() if k not in ['id', 'dependencia', 'riesgo', 'nivel', 'descripcion', 'fecha']}
            })
    
    return JsonResponse({
        'alertas': alertas_lista,
        'total': len(alertas_lista),
        'filtros': {
            'nivel': nivel,
            'riesgo': riesgo,
            'dependencia': codigo_dependencia
        }
    })


def servir_departamentos_geojson(request):
    """
    Sirve el archivo GeoJSON de departamentos de Perú unificado en un solo polígono
    para mostrar solo el borde exterior del país
    """
    geojson_path = os.path.join(
        settings.BASE_DIR,
        'templates',
        'webalertas',
        'Departamentos.geojson'
    )
    
    if os.path.exists(geojson_path):
        try:
            with open(geojson_path, 'r', encoding='utf-8') as f:
                geojson_data = json.load(f)
            
            # Si el GeoJSON tiene múltiples features (departamentos), 
            # crear un solo polígono que los una todos
            # Nota: Esto es una simplificación - en producción se debería usar
            # una biblioteca de geometría como Shapely para hacer un "dissolve" real
            # Por ahora, tomamos el primer feature o combinamos todos
            
            # Si hay múltiples features (departamentos), crear un solo polígono unificado
            # Esto eliminará los bordes internos y solo mostrará el borde exterior de Perú
            if geojson_data.get('type') == 'FeatureCollection' and len(geojson_data.get('features', [])) > 1:
                # Recopilar todos los polígonos de los departamentos
                polygons = []
                for feature in geojson_data.get('features', []):
                    geometry = feature.get('geometry', {})
                    if geometry.get('type') == 'Polygon':
                        # Agregar el anillo exterior de cada polígono
                        if geometry.get('coordinates') and len(geometry.get('coordinates', [])) > 0:
                            polygons.append(geometry.get('coordinates', [])[0])  # Solo el anillo exterior
                    elif geometry.get('type') == 'MultiPolygon':
                        # Para MultiPolygon, tomar el anillo exterior de cada polígono
                        for polygon in geometry.get('coordinates', []):
                            if polygon and len(polygon) > 0:
                                polygons.append(polygon[0])  # Solo el anillo exterior
                
                # Crear un MultiPolygon con todos los anillos exteriores
                # Nota: Esto no hace un "dissolve" real, pero ArcGIS puede renderizarlo
                # como un solo polígono si usamos el renderer correcto
                unified_geojson = {
                    "type": "FeatureCollection",
                    "features": [{
                        "type": "Feature",
                        "properties": {
                            "name": "Perú",
                            "dissolved": True
                        },
                        "geometry": {
                            "type": "MultiPolygon",
                            "coordinates": [[poly] for poly in polygons] if polygons else []
                        }
                    }]
                }
                
                response = JsonResponse(unified_geojson)
            else:
                # Si ya es un solo feature o está en otro formato, devolverlo tal cual
                response = JsonResponse(geojson_data)
            
            response['Content-Type'] = 'application/json'
            return response
        except Exception as e:
            return JsonResponse({'error': str(e)}, status=500)
    else:
        return JsonResponse({'error': 'Archivo no encontrado'}, status=404)


@csrf_exempt
@login_required
def enviar_correo_alertas(request):
    """
    Envía correo de notificación de anomalías a los destinatarios configurados
    """
    import logging
    logger = logging.getLogger(__name__)
    
    if request.method != 'POST':
        return JsonResponse({'error': 'Método no permitido'}, status=405)
    
    try:
        logger.info('📧 Iniciando envío de correo de alertas')
        
        data = json.loads(request.body)
        puesto_nombre = data.get('puesto_nombre', 'Puesto de Control Fronterizo')
        puesto_codigo = data.get('puesto_codigo', '')
        anomalias = data.get('anomalias', 0)
        coordenadas = data.get('coordenadas', [])
        # Asegurar que coordenadas sea siempre una lista, nunca None
        if coordenadas is None:
            coordenadas = []
        elif not isinstance(coordenadas, list):
            coordenadas = []
        
        series_riesgo = data.get('series_riesgo')  # Series con riesgo Medio/Alto
        
        # Validar y normalizar series_riesgo ANTES de cualquier uso de len()
        # Si es None o no existe, convertir a lista vacía
        if series_riesgo is None:
            series_riesgo = []
        
        # Validar que sea una lista
        if not isinstance(series_riesgo, list):
            logger.error(f'❌ Error: series_riesgo no es una lista. Tipo recibido: {type(series_riesgo)}')
            return JsonResponse({
                'success': False,
                'error': f'series_riesgo debe ser una lista, se recibió: {type(series_riesgo).__name__}'
            }, status=400)
        
        # Log detallado de los datos recibidos
        logger.info(f'📋 Datos recibidos: puesto={puesto_nombre}, codigo={puesto_codigo}, anomalias={anomalias}, series_riesgo={len(series_riesgo)}')
        logger.info(f'📋 Nombre del puesto (raw): {repr(puesto_nombre)}')
        
        # Log detallado de cada serie recibida
        if series_riesgo and len(series_riesgo) > 0:
            logger.info(f'📊 Detalle de {len(series_riesgo)} series recibidas:')
            for idx, serie in enumerate(series_riesgo):
                logger.info(f'  Serie {idx+1}: Tipo={serie.get("tipoFlujo")}, Nacionalidad={serie.get("nacionalidad")}, '
                          f'Etareo={serie.get("etareo")}, Sexo={serie.get("sexo")}, '
                          f'Riesgo={serie.get("riesgo")}, valoresDias={serie.get("valoresDias", [])}')
        else:
            logger.warning('⚠️ No se recibieron series de riesgo o la lista está vacía')
        
        # Obtener la URL base desde el request para usar la IP real del servidor
        try:
            # Log de información de depuración
            logger.info(f'🔍 META keys disponibles: {list(request.META.keys())}')
            logger.info(f'🔍 HTTP_HOST: {request.META.get("HTTP_HOST", "NO DISPONIBLE")}')
            logger.info(f'🔍 SERVER_NAME: {request.META.get("SERVER_NAME", "NO DISPONIBLE")}')
            logger.info(f'🔍 SERVER_PORT: {request.META.get("SERVER_PORT", "NO DISPONIBLE")}')
            
            # Intentar obtener el host desde varios lugares
            host = None
            
            # 1. Intentar desde HTTP_HOST (más confiable - viene del cliente)
            if 'HTTP_HOST' in request.META:
                host = request.META['HTTP_HOST']
                logger.info(f'✅ Host obtenido desde HTTP_HOST: {host}')
            # 2. Intentar desde get_host()
            elif hasattr(request, 'get_host'):
                host = request.get_host()
                logger.info(f'✅ Host obtenido desde get_host(): {host}')
            # 3. Intentar desde SERVER_NAME y SERVER_PORT
            elif 'SERVER_NAME' in request.META and 'SERVER_PORT' in request.META:
                server_name = request.META['SERVER_NAME']
                server_port = request.META['SERVER_PORT']
                logger.info(f'🔍 SERVER_NAME: {server_name}, SERVER_PORT: {server_port}')
                
                # Si es 0.0.0.0, intentar obtener la IP real
                if server_name == '0.0.0.0' or server_name == '127.0.0.1':
                    import socket
                    # Obtener la IP local
                    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
                    try:
                        s.connect(('8.8.8.8', 80))
                        server_name = s.getsockname()[0]
                        logger.info(f'✅ IP local obtenida: {server_name}')
                    except Exception as e:
                        logger.warning(f'⚠️ No se pudo obtener IP local: {str(e)}')
                    finally:
                        s.close()
                
                host = f"{server_name}:{server_port}" if server_port != '80' and server_port != '443' else server_name
                logger.info(f'✅ Host construido desde SERVER_NAME/PORT: {host}')
            
            if host:
                scheme = 'https' if request.is_secure() else 'http'
                base_url = f"{scheme}://{host}"
                logger.info(f'🌐 URL base obtenida del request: {base_url}')
            else:
                raise ValueError("No se pudo determinar el host")
                
        except Exception as e:
            logger.warning(f'⚠️ No se pudo obtener URL del request: {str(e)}, usando configuración por defecto')
            try:
                from django.conf import settings
                base_url = getattr(settings, 'BASE_URL', None)
                if not base_url:
                    try:
                        from django.contrib.sites.models import Site
                        current_site = Site.objects.get_current()
                        base_url = f"http://{current_site.domain}"
                    except:
                        base_url = 'http://localhost:8000'
            except:
                base_url = 'http://localhost:8000'
        
        # Configuración de correo - Credenciales SRIM desde settings
        from django.conf import settings
        sender_email = settings.EMAIL_USER
        password = settings.EMAIL_PASSWORD
        smtp_server = settings.EMAIL_SMTP_SERVER
        smtp_port = settings.EMAIL_SMTP_PORT
        
        # Destinatarios desde settings
        # Asegurar que sean listas, nunca None
        receiver_emails = getattr(settings, 'EMAIL_DESTINATARIOS', [])
        if receiver_emails is None:
            receiver_emails = []
        elif not isinstance(receiver_emails, list):
            receiver_emails = list(receiver_emails) if receiver_emails else []
        else:
            receiver_emails = receiver_emails.copy()
        
        email_cc = getattr(settings, 'EMAIL_CC', [])
        if email_cc is None:
            email_cc = []
        elif not isinstance(email_cc, list):
            email_cc = list(email_cc) if email_cc else []
        else:
            email_cc = email_cc.copy()
        
        # Validar que la contraseña esté configurada
        if not password:
            logger.error('❌ EMAIL_PASSWORD no está configurada en email_config.py')
            return JsonResponse({
                'success': False,
                'error': 'Configuración de correo incompleta. Contacte al administrador.'
            }, status=500)
        
        # Asunto del correo
        subject = f"Notificación de Anomalías Detectadas - {puesto_nombre}"
        
        # Cuerpo del correo HTML con reporte completo integrado
        lat = coordenadas[1] if len(coordenadas) > 1 else 'N/A'
        lng = coordenadas[0] if len(coordenadas) > 0 else 'N/A'
        
        # Registrar cada serie enviada en SeguimientoAnomalia ANTES de generar el HTML
        # (series_riesgo ya está validado arriba - no es None, es lista, y no está vacía)
        # para poder incluir los links correctos en el correo
        fecha_envio = datetime.now()
        fecha_envio_date = fecha_envio.date()  # Solo la fecha, sin hora, para la búsqueda única
        seguimientos_ids = {}  # Diccionario: llave_serie -> seguimiento_id
        
        logger.info(f'📋 Iniciando registro de series en SeguimientoAnomalia. Total series_riesgo: {len(series_riesgo)}')
        
        # Validar que cada serie tenga los campos requeridos
        for idx, serie in enumerate(series_riesgo):
            if not isinstance(serie, dict):
                logger.error(f'❌ Error: Serie {idx+1} no es un diccionario. Tipo: {type(serie)}')
                return JsonResponse({
                    'success': False,
                    'error': f'La serie {idx+1} no es un diccionario válido.'
                }, status=400)
            
            # Validar campos requeridos
            campos_requeridos = ['tipoFlujo', 'nacionalidad', 'etareo', 'sexo']
            for campo in campos_requeridos:
                if campo not in serie or not serie.get(campo):
                    logger.error(f'❌ Error: Serie {idx+1} no tiene el campo requerido: {campo}')
                    return JsonResponse({
                        'success': False,
                        'error': f'La serie {idx+1} no tiene el campo requerido: {campo}'
                    }, status=400)
        
        # Proceder con el registro de series (todas validadas)
        for idx, serie in enumerate(series_riesgo):
            try:
                # Crear llave única de la serie (campos ya validados, usar acceso directo)
                llave_serie = f"{serie['tipoFlujo']}-{serie['nacionalidad']}-{serie['etareo']}-{serie['sexo']}"
                logger.info(f'📋 Registrando serie {idx+1}/{len(series_riesgo)}: {llave_serie}')
                
                # Normalizar valores para campos con max_length=1 ANTES de buscar
                tipo_flujo_val = str(serie['tipoFlujo'])[:1] if serie.get('tipoFlujo') else 'E'
                etareo_val = str(serie['etareo'])[:1] if serie.get('etareo') else 'A'
                sexo_val = str(serie['sexo'])[:1] if serie.get('sexo') else 'M'
                
                # Validar que los valores sean válidos
                if tipo_flujo_val not in ['E', 'S']:
                    tipo_flujo_val = 'E'  # Valor por defecto
                if etareo_val not in ['N', 'A', 'M']:
                    etareo_val = 'A'  # Valor por defecto
                if sexo_val not in ['F', 'M']:
                    sexo_val = 'M'  # Valor por defecto
                
                # Buscar si ya existe un registro para esta serie en el día actual
                # (un solo registro por día, independientemente de cuántas veces se envíe el correo)
                seguimiento = SeguimientoAnomalia.objects.filter(
                    s_id_dependencia=puesto_codigo,
                    tipo_flujo=tipo_flujo_val,
                    nacionalidad=serie['nacionalidad'],
                    etareo=etareo_val,
                    sexo=sexo_val,
                    fecha_envio_dia=fecha_envio_date  # Buscar por fecha (solo día)
                ).first()
                
                if seguimiento:
                    # Ya existe un registro para esta serie en el día actual
                    # Actualizar la fecha de envío (hora) pero mantener el mismo ID
                    logger.info(f'⚠️ Serie ya existe para hoy, actualizando fecha de envío: {llave_serie} (ID: {seguimiento.id})')
                    seguimiento.fecha_envio_correo = fecha_envio  # Actualizar hora del último envío
                    seguimiento.nombre_dependencia = puesto_nombre
                    seguimiento.tipo_flujo = tipo_flujo_val
                    seguimiento.etareo = etareo_val
                    seguimiento.sexo = sexo_val
                    seguimiento.valores_dias = serie.get('valoresDias', [])
                    seguimiento.frecuencia = serie.get('frecuencia', 0)
                    seguimiento.persistencia = serie.get('persistencia', 0)
                    seguimiento.pf = serie.get('pf', 1)
                    seguimiento.pp = serie.get('pp', 1)
                    seguimiento.pr = serie.get('pr', 1)
                    seguimiento.riesgo = serie.get('riesgo', 'Bajo')
                    seguimiento.save()
                    created = False
                else:
                    # No existe registro para esta serie en el día actual, crear uno nuevo
                    logger.info(f'✨ Creando nuevo registro para serie: {llave_serie}')
                    seguimiento = SeguimientoAnomalia.objects.create(
                        s_id_dependencia=puesto_codigo,
                        nombre_dependencia=puesto_nombre,
                        tipo_flujo=tipo_flujo_val,
                        nacionalidad=serie['nacionalidad'],
                        etareo=etareo_val,
                        sexo=sexo_val,
                        fecha_envio_correo=fecha_envio,  # Hora exacta del envío
                        fecha_envio_dia=fecha_envio_date,  # Fecha del día (sin hora) para restricción única
                        valores_dias=serie.get('valoresDias', []),
                        frecuencia=serie.get('frecuencia', 0),
                        persistencia=serie.get('persistencia', 0),
                        pf=serie.get('pf', 1),
                        pp=serie.get('pp', 1),
                        pr=serie.get('pr', 1),
                        riesgo=serie.get('riesgo', 'Bajo')
                    )
                    created = True
                
                seguimientos_ids[llave_serie] = seguimiento.id
                logger.info(f'✅ Serie registrada en seguimiento: {llave_serie} (ID: {seguimiento.id}, Creado: {created})')
            except Exception as e:
                logger.error(f'❌ Error al registrar serie en seguimiento: {str(e)}', exc_info=True)
                # Si falla el registro de una serie, retornar error
                return JsonResponse({
                    'success': False,
                    'error': f'Error al registrar serie {idx+1} en seguimiento: {str(e)}'
                }, status=500)
        
        logger.info(f'📋 Total de series registradas exitosamente: {len(seguimientos_ids)}/{len(series_riesgo)}')
        
        # Validar que todas las series se hayan registrado correctamente
        if len(seguimientos_ids) != len(series_riesgo):
            logger.error(f'❌ Error crítico: No todas las series se registraron. Esperadas: {len(series_riesgo)}, Registradas: {len(seguimientos_ids)}')
            return JsonResponse({
                'success': False,
                'error': f'Error al registrar todas las series. Esperadas: {len(series_riesgo)}, Registradas: {len(seguimientos_ids)}'
            }, status=500)
        
        # Generar HTML del correo usando el script LIMPIO (SOLO datos de series_riesgo)
        html = ''
        try:
            # Usar el nuevo script limpio que SOLO usa datos de series_riesgo (sin parquet ni fallbacks)
            from .generar_html_correo_limpio import generar_html_correo_limpio
            
            logger.info('📊 Generando HTML del correo con script LIMPIO...')
            logger.info(f'📧 Enviando correo con base_url: {base_url}')
            logger.info(f'📊 Series de riesgo recibidas: {len(series_riesgo)}')
            
            html = generar_html_correo_limpio(
                puesto_codigo=puesto_codigo,
                puesto_nombre=puesto_nombre,
                series_riesgo=series_riesgo,  # Series con riesgo Medio/Alto (datos EXACTOS de la tabla)
                base_url=base_url,
                seguimientos_ids=seguimientos_ids  # IDs de seguimientos para generar links
            )
            if html and html.strip():
                logger.info('✅ HTML del correo generado correctamente')
            else:
                logger.error('❌ El HTML del correo está vacío - esto no debería pasar')
                # Forzar regeneración con datos básicos
                html = None
        except ImportError as e:
            logger.error(f'❌ No se pudo importar módulo de correo: {str(e)}', exc_info=True)
            html = None
        except Exception as e:
            logger.error(f'❌ Error al generar HTML del correo: {str(e)}', exc_info=True)
            html = None
        
        # SIEMPRE usar el nuevo formato - si falla, la función generar_html_correo_alertas 
        # ya retorna HTML con el nuevo formato incluso en caso de error
        if not html or not html.strip():
            logger.error('❌ ERROR CRÍTICO: No se generó HTML del correo. Esto no debería pasar.')
            # La función generar_html_correo_alertas siempre debe retornar HTML válido
            # Si llegamos aquí, hay un problema grave. Forzar regeneración.
            try:
                from .generar_html_correo import generar_html_correo_alertas
                from django.conf import settings
                html = generar_html_correo_alertas(
                    puesto_codigo=puesto_codigo,
                    puesto_nombre=puesto_nombre,
                    anomalias=anomalias,
                    coordenadas=coordenadas,
                    base_dir=Path(settings.BASE_DIR) if hasattr(settings, 'BASE_DIR') else None,
                    base_url=base_url  # Pasar la URL base desde el request
                )
                # Si aún está vacío, hay un problema en la función misma
                if not html or not html.strip():
                    logger.error('❌ La función generar_html_correo_alertas retornó HTML vacío')
                    # Generar HTML básico pero con estructura del nuevo formato
                    fecha_actual = datetime.now()
                    fecha_str = fecha_actual.strftime('%d/%m/%Y %H:%M')
                    fecha_inicio = (fecha_actual - timedelta(days=7)).strftime('%d de %B de %Y')
                    fecha_fin = fecha_actual.strftime('%d de %B de %Y')
                    rango_fechas = f"Del {fecha_inicio} al {fecha_fin}"
                    
                    if anomalias >= 5:
                        nivel_alerta = "Crítico"
                        color_alerta = "#d32f2f"
                    elif anomalias >= 3:
                        nivel_alerta = "Alto"
                        color_alerta = "#f57c00"
                    else:
                        nivel_alerta = "Medio"
                        color_alerta = "#ff9800"
                    
                    # base_url ya está definido arriba desde el request
                    url_formulario = f"{base_url}/formulario-fase2/{puesto_codigo}/"
                    
                    # Generar días básicos
                    html_dias_basico = ''
                    for i in range(6, -1, -1):
                        fecha = fecha_actual - timedelta(days=i)
                        fecha_str_dia = fecha.strftime('%d/%m/%y')
                        es_hoy = i == 0
                        hoy_class = 'hoy' if es_hoy else ''
                        fecha_display = fecha_str_dia
                        if es_hoy:
                            fecha_display += ' (Hoy)'
                        html_dias_basico += f'<div class="dia-container {hoy_class}"><div class="fecha-label">{fecha_display}</div><div class="barra barra-blanca"></div></div>'
                    
                    descripcion_anomalia = f"Se detectó un aumento inusual en las entradas de ciudadanos en los últimos 7 días. Total de anomalías detectadas: {anomalias}"
                    pais_frecuente = "No especificado"
                    
                    # Intentar obtener país desde la base de datos
                    try:
                        from django.db import connections
                        connection = connections['alertas_db']
                        with connection.cursor() as cursor:
                            query = """
                                SELECT "sIdPaisNacionalidad", COUNT(*) as cantidad
                                FROM saftm_tabla_n4
                                WHERE "outliers_arima" >= 1
                                AND "sIdDependencia" = %s
                                GROUP BY "sIdPaisNacionalidad"
                                ORDER BY cantidad DESC
                                LIMIT 1
                            """
                            cursor.execute(query, [str(puesto_codigo)])
                            result = cursor.fetchone()
                            if result:
                                pais_codigo = result[0]
                                from core.tablas_referencia import TABLA_PAISES
                                from core.generar_html_correo import convertir_pais_a_adjetivo_nacional
                                pais_nombre = TABLA_PAISES.get(pais_codigo, {}).get('sPais', pais_codigo)
                                pais_frecuente = convertir_pais_a_adjetivo_nacional(pais_nombre)
                    except:
                        pass
                    
                    # Generar tabla de días
                    from core.generar_html_correo import generar_tabla_dias_html, generar_html_estructura_nueva
                    html_tabla_dias = generar_tabla_dias_html(None, fecha_actual, total_anomalias=anomalias)
                    
                    # Generar HTML con la nueva estructura
                    html = generar_html_estructura_nueva(
                        puesto_codigo=puesto_codigo,
                        puesto_nombre=puesto_nombre,
                        fecha_str=fecha_str,
                        nivel_alerta=nivel_alerta,
                        color_alerta=color_alerta,
                        descripcion_anomalia=descripcion_anomalia,
                        rango_fechas=rango_fechas,
                        pais_frecuente=pais_frecuente,
                        html_tabla_dias=html_tabla_dias,
                        total_anomalias=anomalias,
                        base_url=base_url,
                        url_formulario=url_formulario
                    )
                    
                    # HTML completo con estructura nueva (código antiguo, mantener por compatibilidad)
                    html_old = f'''<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Email de Alerta Detectada</title>
    <style>
        body {{ font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; margin: 0; padding: 20px; background-color: #f5f5f5; }}
        .email-container {{ max-width: 900px; margin: 0 auto; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); overflow: hidden; }}
        .header {{ background: linear-gradient(135deg, #003366 0%, #005a8b 100%); color: white; padding: 20px; text-align: center; }}
        .header h1 {{ margin: 0; font-size: 24px; }}
        .content {{ padding: 30px; }}
        .section {{ margin-bottom: 40px; }}
        .section-title {{ font-size: 20px; font-weight: bold; color: #003366; margin-bottom: 25px; padding-bottom: 10px; border-bottom: 3px solid #003366; }}
        .data-row {{ display: flex; align-items: center; margin-bottom: 20px; padding: 12px; background-color: #f9f9f9; border-radius: 6px; border: 1px solid #e0e0e0; }}
        .data-icon {{ width: 45px; height: 45px; margin-right: 20px; display: flex; align-items: center; justify-content: center; font-size: 24px; flex-shrink: 0; }}
        .data-input {{ flex: 1; padding: 10px 15px; border: 1px solid #ddd; border-radius: 4px; background-color: white; font-size: 15px; font-family: inherit; }}
        .data-textarea {{ flex: 1; padding: 10px 15px; border: 1px solid #ddd; border-radius: 4px; background-color: white; font-size: 14px; min-height: 80px; resize: none; font-family: inherit; }}
        .alert-level-row {{ display: flex; align-items: center; gap: 20px; flex: 1; }}
        .alert-input-wrapper {{ flex: 1; }}
        .alert-icon-large {{ font-size: 56px; color: {color_alerta}; flex-shrink: 0; }}
        .dias-wrapper {{ display: flex; align-items: flex-start; gap: 20px; margin-top: 20px; flex-wrap: wrap; }}
        .dias-container {{ display: flex; gap: 12px; flex: 1; flex-wrap: wrap; }}
        .dia-container {{ display: flex; flex-direction: column; align-items: center; min-width: 70px; }}
        .fecha-label {{ font-size: 13px; color: #666; margin-bottom: 8px; text-align: center; line-height: 1.2; }}
        .dia-container.hoy .fecha-label {{ font-weight: bold; color: #003366; }}
        .barra {{ width: 70px; height: 20px; border: 1px solid #ccc; border-radius: 2px; background-color: #ffffff; }}
        .barra-roja {{ background-color: #d32f2f; border-color: #b71c1c; }}
        .barra-blanca {{ background-color: #ffffff; border-color: #ccc; }}
        .form-link {{ display: inline-block; margin-left: 20px; padding: 12px 24px; background-color: #2196f3; color: white; text-decoration: none; border-radius: 5px; font-weight: bold; font-size: 14px; white-space: nowrap; }}
        .tipo-flujo-section {{ margin-bottom: 30px; padding: 20px; background-color: #fafafa; border-radius: 6px; border: 1px solid #e0e0e0; }}
        .tipo-flujo-section .data-row {{ background-color: white; }}
        .campos-adicionales {{ display: flex; gap: 15px; margin-top: 15px; }}
        .campo-adicional {{ flex: 1; }}
        .campo-adicional label {{ display: block; font-size: 13px; color: #666; margin-bottom: 5px; font-weight: 500; }}
        .campo-adicional .data-input {{ width: 100%; }}
        .footer {{ background-color: #f5f5f5; padding: 25px; text-align: center; color: #666; font-size: 12px; }}
        .geovisor-link {{ display: inline-block; margin-top: 20px; padding: 12px 24px; background-color: #2196f3; color: white; text-decoration: none; border-radius: 5px; font-weight: bold; font-size: 14px; }}
    </style>
</head>
<body>
    <div class="email-container">
        <div class="header">
            <h1>📧 Email de Alerta Detectada</h1>
        </div>
        <div class="content">
            <div class="section">
                <div class="section-title">Datos Generales</div>
                <div class="data-row">
                    <div class="data-icon">🔍</div>
                    <input type="text" class="data-input" value="{puesto_nombre}" readonly>
                </div>
                <div class="data-row">
                    <div class="data-icon">📅</div>
                    <input type="text" class="data-input" value="{fecha_str}" readonly>
                </div>
                <div class="data-row">
                    <div class="data-icon">🚨</div>
                    <div class="alert-level-row">
                        <div class="alert-input-wrapper">
                            <input type="text" class="data-input" value="{nivel_alerta}" readonly>
                        </div>
                        <div class="alert-icon-large">⚠️</div>
                    </div>
                </div>
                <div class="data-row">
                    <div class="data-icon">📝</div>
                    <textarea class="data-textarea" readonly>{descripcion_anomalia}</textarea>
                </div>
                <div class="data-row">
                    <div class="data-icon">📊</div>
                    <input type="text" class="data-input" value="{rango_fechas}" readonly>
                </div>
                <div class="data-row">
                    <div class="data-icon">🏳️</div>
                    <input type="text" class="data-input" value="{pais_frecuente}" readonly>
                </div>
            </div>
            <div class="section">
                <div class="section-title">Detalle de Alertas</div>
                <div class="tipo-flujo-section">
                    <div class="data-row">
                        <div class="data-icon">🔄</div>
                        <input type="text" class="data-input" value="Entradas" readonly>
                    </div>
                    <div class="dias-wrapper">
                        <div class="dias-container">
                            {html_dias_basico}
                        </div>
                        <a href="{url_formulario}" target="_blank" class="form-link">Ir a formulario de incidencias</a>
                    </div>
                </div>
                <div class="tipo-flujo-section">
                    <div class="data-row">
                        <div class="data-icon">🔄</div>
                        <input type="text" class="data-input" value="Salidas" readonly>
                    </div>
                    <div class="campos-adicionales">
                        <div class="campo-adicional">
                            <label>Grupo etáreo</label>
                            <input type="text" class="data-input" value="Adultos (de 18 a 64 años)" readonly>
                        </div>
                        <div class="campo-adicional">
                            <label>Sexo</label>
                            <input type="text" class="data-input" value="Femenino" readonly>
                        </div>
                    </div>
                    <div class="dias-wrapper">
                        <div class="dias-container">
                            {html_dias_basico}
                        </div>
                        <a href="{url_formulario}" target="_blank" class="form-link">Ir a formulario de incidencias</a>
                    </div>
                </div>
            </div>
        </div>
        <div class="footer">
            <p>Subdirección de Registro de Información Migratoria – Dirección de Registro y Control Migratorio</p>
            <p>Sistema de Alertas Migratorias</p>
            <a href="{base_url}" target="_blank" class="geovisor-link">Ir a Geovisor de alertas</a>
        </div>
    </div>
</body>
</html>'''
            except Exception as e2:
                logger.error(f'❌ Error crítico al generar HTML: {str(e2)}', exc_info=True)
                # Generar HTML completo de emergencia con estructura similar a la imagen
                fecha_actual = datetime.now()
                fecha_str = fecha_actual.strftime('%d/%m/%Y %H:%M')
                fecha_inicio = (fecha_actual - timedelta(days=7)).strftime('%d de %B de %Y')
                fecha_fin = fecha_actual.strftime('%d de %B de %Y')
                rango_fechas = f"Del {fecha_inicio} al {fecha_fin}"
                
                if anomalias >= 5:
                    nivel_alerta = "Crítico"
                elif anomalias >= 3:
                    nivel_alerta = "Alto"
                else:
                    nivel_alerta = "Medio"
                
                # base_url ya está definido arriba desde el request
                url_formulario = f"{base_url}/formulario-fase2/{puesto_codigo}/"
                
                # Intentar obtener país desde la base de datos
                pais_frecuente = "No especificado"
                try:
                    from django.db import connections
                    connection = connections['alertas_db']
                    with connection.cursor() as cursor:
                        query = """
                            SELECT "sIdPaisNacionalidad", COUNT(*) as cantidad
                            FROM saftm_tabla_n4
                            WHERE "outliers_arima" >= 1
                            AND "sIdDependencia" = %s
                            GROUP BY "sIdPaisNacionalidad"
                            ORDER BY cantidad DESC
                            LIMIT 1
                        """
                        cursor.execute(query, [str(puesto_codigo)])
                        result = cursor.fetchone()
                        if result:
                            pais_codigo = result[0]
                            from core.tablas_referencia import TABLA_PAISES
                            from core.generar_html_correo import convertir_pais_a_adjetivo_nacional
                            pais_nombre = TABLA_PAISES.get(pais_codigo, {}).get('sPais', pais_codigo)
                            pais_frecuente = convertir_pais_a_adjetivo_nacional(pais_nombre)
                except:
                    pass
                
                descripcion_anomalia = f"Se detectó un aumento inusual en las entradas de ciudadanos en los últimos 7 días. Total de anomalías detectadas: {anomalias}"
                color_alerta = "#d32f2f" if nivel_alerta == "Crítico" else "#f57c00" if nivel_alerta == "Alto" else "#ff9800"
                
                # Generar URL del formulario
                url_formulario = f"{base_url}/formulario-fase2/{puesto_codigo}/"
                
                # Generar tabla de días
                from core.generar_html_correo import generar_tabla_dias_html, generar_html_estructura_nueva
                html_tabla_dias = generar_tabla_dias_html(None, fecha_actual, total_anomalias=anomalias)
                
                # Generar HTML con la nueva estructura
                html = generar_html_estructura_nueva(
                    puesto_codigo=puesto_codigo,
                    puesto_nombre=puesto_nombre,
                    fecha_str=fecha_str,
                    nivel_alerta=nivel_alerta,
                    color_alerta=color_alerta,
                    descripcion_anomalia=descripcion_anomalia,
                    rango_fechas=rango_fechas,
                    pais_frecuente=pais_frecuente,
                    html_tabla_dias=html_tabla_dias,
                    base_url=base_url,
                    total_anomalias=anomalias,
                    url_formulario=url_formulario
                )
        
        # Crear mensaje
        try:
            # Usar MIMEMultipart("alternative") para correos HTML con texto alternativo
            message = MIMEMultipart("alternative")
            message["Subject"] = subject
            message["From"] = sender_email
            message["To"] = ", ".join(receiver_emails)
            message["Cc"] = ", ".join(email_cc)
            
            # Adjuntar HTML (ya incluye el reporte completo integrado)
            if not html or not html.strip():
                logger.error('❌ ERROR CRÍTICO: HTML está vacío antes de adjuntar al mensaje')
                # Generar HTML de emergencia completo con nueva estructura
                fecha_actual = datetime.now()
                fecha_str = fecha_actual.strftime('%d/%m/%Y %H:%M')
                fecha_inicio = (fecha_actual - timedelta(days=7)).strftime('%d de %B de %Y')
                fecha_fin = fecha_actual.strftime('%d de %B de %Y')
                rango_fechas = f"Del {fecha_inicio} al {fecha_fin}"
                
                if anomalias >= 5:
                    nivel_alerta = "Crítico"
                    color_alerta = "#d32f2f"
                elif anomalias >= 3:
                    nivel_alerta = "Alto"
                    color_alerta = "#f57c00"
                else:
                    nivel_alerta = "Medio"
                    color_alerta = "#ff9800"
                
                # base_url ya está definido arriba desde el request
                descripcion_anomalia = f"Se detectó un aumento inusual en las entradas de ciudadanos en los últimos 7 días. Total de anomalías detectadas: {anomalias}"
                pais_frecuente = "No especificado"
                
                # Generar URL del formulario
                url_formulario = f"{base_url}/formulario-fase2/{puesto_codigo}/"
                
                # Generar tabla de días
                from core.generar_html_correo import generar_tabla_dias_html, generar_html_estructura_nueva
                html_tabla_dias = generar_tabla_dias_html(None, fecha_actual, total_anomalias=anomalias)
                
                # Generar HTML con la nueva estructura
                html = generar_html_estructura_nueva(
                    puesto_codigo=puesto_codigo,
                    puesto_nombre=puesto_nombre,
                    fecha_str=fecha_str,
                    nivel_alerta=nivel_alerta,
                    color_alerta=color_alerta,
                    descripcion_anomalia=descripcion_anomalia,
                    rango_fechas=rango_fechas,
                    pais_frecuente=pais_frecuente,
                    html_tabla_dias=html_tabla_dias,
                    base_url=base_url,
                    total_anomalias=anomalias,
                    url_formulario=url_formulario
                )
            
            # Asegurar que html nunca sea None antes de usar len()
            if html is None:
                html = ''
            
            logger.info(f'📄 Adjuntando HTML al mensaje (longitud: {len(html)} caracteres)')
            
            # Crear parte de texto plano (opcional, para clientes que no soportan HTML)
            text_part = MIMEText(f"Email de Alerta Detectada\n\nPuesto: {puesto_nombre}\nAnomalías: {anomalias}\n\nPor favor, revise el sistema para más detalles.", "plain", "utf-8")
            
            # Crear parte HTML
            html_part = MIMEText(html, "html", "utf-8")
            
            # Adjuntar ambas partes (el cliente elegirá cuál mostrar)
            message.attach(text_part)
            message.attach(html_part)
            
            logger.info('✅ HTML del correo con reporte integrado adjuntado')
            
            logger.info('✅ Mensaje creado correctamente')
        except Exception as e:
            logger.error(f'❌ Error al crear mensaje: {str(e)}', exc_info=True)
            return JsonResponse({
                'success': False,
                'error': f'Error al crear mensaje: {str(e)}'
            }, status=500)
        
        # Enviar correo usando servidor SMTP configurado
        logger.info(f'📤 Conectando a servidor SMTP: {smtp_server}:{smtp_port}')
        logger.info(f'📧 Remitente: {sender_email}')
        logger.info(f'📬 Destinatarios: {receiver_emails}')
        logger.info(f'📋 CC: {email_cc}')
        
        context = ssl._create_unverified_context()
        
        # Agregar delay para evitar rate limiting (2 segundos)
        logger.info('⏳ Esperando 2 segundos antes de enviar para evitar rate limiting...')
        time.sleep(2)
        
        try:
            with smtplib.SMTP(smtp_server, smtp_port, timeout=30) as server:
                logger.info('✅ Conexión SMTP establecida')
                server.ehlo()
                logger.info('✅ EHLO enviado')
                server.starttls(context=context)
                logger.info('✅ STARTTLS completado')
                server.ehlo()
                logger.info('✅ Segundo EHLO enviado')
                server.login(sender_email, password)
                logger.info('✅ Login exitoso')
                
                # Incluir destinatarios y copias en el envío
                # Asegurar que ambas sean listas antes de concatenar
                if receiver_emails is None:
                    receiver_emails = []
                if email_cc is None:
                    email_cc = []
                all_recipients = receiver_emails + email_cc
                
                # Validar que haya al menos un destinatario
                if not all_recipients or len(all_recipients) == 0:
                    logger.error('❌ No hay destinatarios configurados para enviar el correo')
                    return JsonResponse({
                        'success': False,
                        'error': 'No hay destinatarios configurados para enviar el correo'
                    }, status=400)
                
                logger.info(f'📤 Enviando correo a {len(all_recipients)} destinatarios: {all_recipients}')
                server.sendmail(sender_email, all_recipients, message.as_string())
                logger.info('✅ Correo enviado exitosamente')
            
            return JsonResponse({
                'success': True,
                'message': f'Correo enviado exitosamente a {len(all_recipients)} destinatarios',
                'destinatarios': all_recipients
            })
            
        except smtplib.SMTPAuthenticationError as e:
            logger.error(f'❌ Error de autenticación SMTP: {str(e)}')
            return JsonResponse({
                'success': False,
                'error': f'Error de autenticación SMTP: {str(e)}'
            }, status=500)
        except smtplib.SMTPException as e:
            error_code = getattr(e, 'smtp_code', None)
            error_msg = str(e)
            
            # Detectar específicamente el error 421 (rate limiting)
            if error_code == 421 or '421' in error_msg or 'rate' in error_msg.lower() or 'limit' in error_msg.lower():
                logger.error(f'❌ Error SMTP - Rate Limiting (421): {error_msg}')
                return JsonResponse({
                    'success': False,
                    'error': 'Se ha excedido el límite de velocidad de envío del servidor de correo. Por favor, espere unos minutos antes de intentar enviar otro correo.',
                    'error_code': 'RATE_LIMIT_EXCEEDED',
                    'retry_after': 300  # Sugerir esperar 5 minutos
                }, status=429)  # HTTP 429 Too Many Requests
            else:
                logger.error(f'❌ Error SMTP: {error_msg}')
                return JsonResponse({
                    'success': False,
                    'error': f'Error SMTP al enviar correo: {error_msg}'
                }, status=500)
        except Exception as e:
            logger.error(f'❌ Error inesperado al enviar correo: {str(e)}', exc_info=True)
            return JsonResponse({
                'success': False,
                'error': f'Error al enviar correo: {str(e)}'
            }, status=500)
        
    except json.JSONDecodeError as e:
        logger.error(f'❌ Error al parsear JSON: {str(e)}')
        return JsonResponse({
            'success': False,
            'error': f'Error al procesar los datos: {str(e)}'
        }, status=400)
    except Exception as e:
        import traceback
        error_traceback = traceback.format_exc()
        logger.error(f'❌ Error general en enviar_correo_alertas: {str(e)}')
        logger.error(f'❌ Traceback completo:\n{error_traceback}')
        
        # Devolver error con información útil pero sin exponer detalles sensibles
        error_message = str(e)
        if 'timeout' in error_message.lower():
            error_message = 'Timeout al conectar con el servidor de correo. Intente nuevamente.'
        elif 'authentication' in error_message.lower() or 'login' in error_message.lower():
            error_message = 'Error de autenticación con el servidor de correo.'
        elif 'connection' in error_message.lower() or 'refused' in error_message.lower():
            error_message = 'No se pudo conectar con el servidor de correo.'
        
        return JsonResponse({
            'success': False,
            'error': error_message
        }, status=500)


def formulario_fase2(request, codigo_puesto=None):
    """
    Vista para mostrar y procesar el formulario Fase 2
    """
    import logging
    logger = logging.getLogger(__name__)
    
    logger.info(f'📋 Formulario Fase 2 - Código puesto recibido: {codigo_puesto}')
    
    # Obtener información del puesto desde la tabla de referencias
    info_puesto = None
    tipo_establecimiento = None
    nombre_puesto = None
    
    if codigo_puesto:
        # Normalizar el código del puesto (eliminar espacios, convertir a string)
        codigo_puesto = str(codigo_puesto).strip()
        logger.info(f'📋 Buscando información del puesto con código: {codigo_puesto}')
        
        info_puesto = TABLA_DEPENDENCIAS.get(codigo_puesto, {})
        
        # Si no se encuentra directamente, buscar por patrones en el código
        if not info_puesto:
            codigo_upper = codigo_puesto.upper()
            
            # Mapeo de códigos comunes que no coinciden directamente
            mapeo_codigos = {
                'MDD001': '44',  # Iñapari
                'UCA001': '40',  # Pucallpa
                'TUM001': '01',  # Tumbes
                'PUN001': '03',  # Puno
                'PIU001': '06',  # Piura
                'ARE001': '51',  # Arequipa
                'CUS001': '48',  # Cusco
                'LIM001': '25',  # Lima
                'CAL001': '26',  # Callao
                'IQU001': '35',  # Iquitos
            }
            
            # Buscar en el mapeo
            if codigo_puesto in mapeo_codigos:
                codigo_mapeado = mapeo_codigos[codigo_puesto]
                info_puesto = TABLA_DEPENDENCIAS.get(codigo_mapeado, {})
                if info_puesto:
                    logger.info(f'📋 Mapeo encontrado: {codigo_puesto} -> {codigo_mapeado} ({info_puesto.get("establecimiento")})')
            
            # Si aún no se encuentra, buscar por prefijos del código
            if not info_puesto:
                # Buscar por prefijos comunes (UCA -> Ucayali, MDD -> Madre de Dios, etc.)
                prefijos_departamento = {
                    'UCA': 'UCAYALI',
                    'MDD': 'MADRE DE DIOS',
                    'TUM': 'TUMBES',
                    'PUN': 'PUNO',
                    'PIU': 'PIURA',
                    'ARE': 'AREQUIPA',
                    'CUS': 'CUSCO',
                    'LIM': 'LIMA',
                    'CAL': 'CALLAO',
                    'IQU': 'LORETO',
                }
                
                for prefijo, depto in prefijos_departamento.items():
                    if prefijo in codigo_upper:
                        # Buscar el primer establecimiento de ese departamento
                        for cod, info in TABLA_DEPENDENCIAS.items():
                            if depto in info.get('dpto', '').upper():
                                # Preferir JZ si existe, sino el primero encontrado
                                establecimiento = info.get('establecimiento', '').upper()
                                if not info_puesto or 'JZ' in establecimiento:
                                    info_puesto = info
                                    logger.info(f'📋 Mapeo por prefijo encontrado: {codigo_puesto} ({prefijo}) -> {cod} ({info.get("establecimiento")})')
                                    if 'JZ' in establecimiento:
                                        break
                        break
        
        nombre_puesto = info_puesto.get('establecimiento', f'Puesto {codigo_puesto}') if info_puesto else f'Puesto {codigo_puesto}'
        
        # Limpiar el nombre del puesto (remover prefijos como PCF -, PCM -, JZ -)
        # pero mantener el nombre completo del establecimiento
        if nombre_puesto and nombre_puesto != f'Puesto {codigo_puesto}':
            # Extraer solo el nombre principal (ej: "JZ - PUCALLPA (Ucayali)" -> "Pucallpa")
            # o "PCF - IÑAPARI (Madre de Dios)" -> "Iñapari"
            nombre_limpio = nombre_puesto
            if ' - ' in nombre_limpio:
                # Separar el prefijo (JZ, PCM, PCF) del nombre
                partes = nombre_limpio.split(' - ', 1)
                if len(partes) > 1:
                    nombre_limpio = partes[1]  # Tomar la parte después del prefijo
            if ' (' in nombre_limpio:
                # Remover el departamento entre paréntesis
                nombre_limpio = nombre_limpio.split(' (', 1)[0]
            # Capitalizar correctamente (primera letra mayúscula, resto minúsculas)
            nombre_limpio = nombre_limpio.strip()
            if nombre_limpio:
                # Asegurar codificación UTF-8 antes de procesar
                if isinstance(nombre_limpio, bytes):
                    nombre_limpio = nombre_limpio.decode('utf-8')
                # Convertir a título preservando caracteres especiales como Ñ
                # Capitalizar solo la primera letra, mantener el resto
                if len(nombre_limpio) > 0:
                    nombre_puesto = nombre_limpio[0].upper() + nombre_limpio[1:]
                else:
                    nombre_puesto = nombre_limpio
            else:
                # Si después de limpiar queda vacío, usar el nombre original
                nombre_puesto = nombre_puesto
        else:
            # Si no se encontró información, mantener el formato "Puesto {codigo}"
            nombre_puesto = f'Puesto {codigo_puesto}'
        
        # Asegurar que nombre_puesto esté en UTF-8 antes de usarlo
        if isinstance(nombre_puesto, bytes):
            nombre_puesto = nombre_puesto.decode('utf-8')
        elif not isinstance(nombre_puesto, str):
            nombre_puesto = str(nombre_puesto)
        
        logger.info(f'📋 Información encontrada para código {codigo_puesto} - Nombre final: {nombre_puesto}, Info: {info_puesto}')
        
        # Determinar tipo de establecimiento basándose en el nombre original (antes de limpiar)
        nombre_original = info_puesto.get('establecimiento', '') if info_puesto else ''
        if nombre_original:
            if nombre_original.startswith('PCM') or 'PCM -' in nombre_original:
                tipo_establecimiento = 'PCM'
            elif nombre_original.startswith('JZ') or 'JZ -' in nombre_original or 'JEFATURA' in nombre_original.upper():
                tipo_establecimiento = 'JZ'
            elif nombre_original.startswith('PCF') or 'PCF -' in nombre_original:
                tipo_establecimiento = 'PCM'  # PCF se trata como PCM para el formulario
            else:
                # Intentar detectar por el código o nombre
                if 'PCM' in nombre_original.upper():
                    tipo_establecimiento = 'PCM'
                elif 'JZ' in nombre_original.upper() or 'JEFATURA' in nombre_original.upper():
                    tipo_establecimiento = 'JZ'
        
        logger.info(f'📋 Tipo de establecimiento detectado: {tipo_establecimiento}')
    
    if request.method == 'POST':
        form = FormularioFase2Form(request.POST, tipo_establecimiento=tipo_establecimiento)
        if form.is_valid():
            formulario = form.save(commit=False)
            formulario.usuario = request.user if request.user.is_authenticated else None
            
            # Establecer fecha_anomalia automáticamente como fecha de registro (fecha actual)
            formulario.fecha_anomalia = date.today()
            logger.info(f'📅 Fecha de registro establecida automáticamente: {formulario.fecha_anomalia}')
            
            # Asegurar que el código del puesto se guarde correctamente desde la URL
            if codigo_puesto:
                formulario.codigo_puesto = str(codigo_puesto).strip()
            else:
                formulario.codigo_puesto = form.cleaned_data.get('codigo_puesto', '').strip()
            
            # Asegurar que el nombre del puesto se guarde correctamente
            if nombre_puesto:
                formulario.nombre_puesto = str(nombre_puesto).strip()
            else:
                formulario.nombre_puesto = form.cleaned_data.get('nombre_puesto', '').strip()
                # Si aún no hay nombre, intentar obtenerlo del código
                if not formulario.nombre_puesto and formulario.codigo_puesto:
                    info_puesto_fallback = TABLA_DEPENDENCIAS.get(str(formulario.codigo_puesto), {})
                    formulario.nombre_puesto = info_puesto_fallback.get('establecimiento', f'Puesto {formulario.codigo_puesto}')
            
            # Asegurar que el tipo de establecimiento se guarde correctamente
            if tipo_establecimiento:
                formulario.tipo_establecimiento = tipo_establecimiento
            else:
                formulario.tipo_establecimiento = form.cleaned_data.get('tipo_establecimiento', '')
                # Si aún no hay tipo, intentar detectarlo del nombre
                if not formulario.tipo_establecimiento and formulario.nombre_puesto:
                    if 'PCM' in formulario.nombre_puesto.upper() or formulario.nombre_puesto.startswith('PCM'):
                        formulario.tipo_establecimiento = 'PCM'
                    elif 'JZ' in formulario.nombre_puesto.upper() or 'JEFATURA' in formulario.nombre_puesto.upper():
                        formulario.tipo_establecimiento = 'JZ'
            
            # Validar que el tipo de establecimiento esté presente (es requerido en el modelo)
            if not formulario.tipo_establecimiento:
                # Si no se puede determinar, usar PCM como predeterminado
                logger.warning(f'⚠️ No se pudo determinar el tipo de establecimiento, usando PCM como predeterminado')
                formulario.tipo_establecimiento = 'PCM'
            
            # Validar que los campos requeridos estén presentes
            if not formulario.codigo_puesto:
                messages.error(request, '❌ Error: El código del puesto es requerido.')
                return render(request, 'core/formulario_fase2.html', {
                    'form': form,
                    'codigo_puesto': codigo_puesto,
                    'nombre_puesto': nombre_puesto,
                    'tipo_establecimiento': tipo_establecimiento,
                    'info_puesto': info_puesto,
                    'formularios_anteriores': formularios_anteriores,
                })
            
            if not formulario.nombre_puesto:
                messages.error(request, '❌ Error: El nombre del puesto es requerido.')
                return render(request, 'core/formulario_fase2.html', {
                    'form': form,
                    'codigo_puesto': codigo_puesto,
                    'nombre_puesto': nombre_puesto,
                    'tipo_establecimiento': tipo_establecimiento,
                    'info_puesto': info_puesto,
                    'formularios_anteriores': formularios_anteriores,
                })
            
            try:
                formulario.save()
                logger.info(f'✅ Formulario Fase 2 guardado exitosamente: codigo_puesto={formulario.codigo_puesto}, nombre_puesto={formulario.nombre_puesto}, id={formulario.id}')
                # Redirigir a la página de éxito
                return redirect('core:formulario_fase2_exito', formulario_id=formulario.id)
            except Exception as e:
                logger.error(f'❌ Error al guardar formulario: {str(e)}', exc_info=True)
                messages.error(request, f'❌ Error al guardar el formulario: {str(e)}')
        else:
            # Log detallado de errores
            logger.error(f'❌ Errores en el formulario: {form.errors}')
            for field, errors in form.errors.items():
                for error in errors:
                    logger.error(f'  - Campo "{field}": {error}')
            # Mostrar errores específicos al usuario
            error_messages = []
            for field, errors in form.errors.items():
                for error in errors:
                    error_messages.append(f'{field}: {error}')
            if error_messages:
                messages.error(request, f'❌ Errores en el formulario: {"; ".join(error_messages)}')
            else:
                messages.error(request, '❌ Por favor, corrija los errores en el formulario.')
    else:
        # Inicializar formulario con datos del puesto
        initial_data = {
            'codigo_puesto': codigo_puesto or '',
            'nombre_puesto': nombre_puesto or '',
            'tipo_establecimiento': tipo_establecimiento or '',
            'fecha_anomalia': date.today(),
        }
        form = FormularioFase2Form(initial=initial_data, tipo_establecimiento=tipo_establecimiento)
    
    # Obtener formularios anteriores para este puesto
    formularios_anteriores = []
    if codigo_puesto:
        codigo_puesto_normalizado = str(codigo_puesto).strip()
        formularios_anteriores = FormularioFase2.objects.filter(
            codigo_puesto=codigo_puesto_normalizado
        ).order_by('-fecha_creacion')[:10]
        logger.info(f'📋 Formularios anteriores encontrados: {formularios_anteriores.count()}')
    
    context = {
        'form': form,
        'codigo_puesto': codigo_puesto,
        'nombre_puesto': nombre_puesto,
        'tipo_establecimiento': tipo_establecimiento,
        'info_puesto': info_puesto,
        'formularios_anteriores': formularios_anteriores,
    }
    
    return render(request, 'core/formulario_fase2.html', context)


def formulario_fase2_exito(request, formulario_id):
    """
    Vista para mostrar la página de éxito después de completar el formulario Fase 2
    """
    from .models import FormularioFase2
    
    try:
        formulario = FormularioFase2.objects.get(id=formulario_id)
    except FormularioFase2.DoesNotExist:
        messages.error(request, '❌ El formulario no fue encontrado.')
        return redirect('core:dashboard_principal')
    
    context = {
        'formulario': formulario,
        'codigo_puesto': formulario.codigo_puesto,
        'nombre_puesto': formulario.nombre_puesto,
    }
    
    return render(request, 'core/formulario_fase2_exito.html', context)


@login_required
@superuser_required
def vista_administrador(request):
    """
    Vista de seguimiento de anomalías para visualizar todas las series enviadas por correo
    con la posibilidad de que el inspector registre comentarios para cada serie
    Solo accesible para superusers (sin puesto_control)
    """
    from django.core.paginator import Paginator
    from django.db.models import Q
    
    # Obtener todos los seguimientos de anomalías
    seguimientos = SeguimientoAnomalia.objects.all().order_by('-fecha_envio_correo', '-fecha_creacion')
    
    # Filtros
    filtro_dependencia = request.GET.get('dependencia', '')
    filtro_tipo_flujo = request.GET.get('tipo_flujo', '')
    filtro_riesgo = request.GET.get('riesgo', '')
    filtro_puesto = request.GET.get('puesto', '')
    filtro_fecha_desde = request.GET.get('fecha_desde', '')
    filtro_fecha_hasta = request.GET.get('fecha_hasta', '')
    filtro_con_comentarios = request.GET.get('con_comentarios', '')
    
    # Aplicar filtros
    if filtro_dependencia:
        seguimientos = seguimientos.filter(
            Q(s_id_dependencia__icontains=filtro_dependencia) |
            Q(nombre_dependencia__icontains=filtro_dependencia)
        )
    
    if filtro_tipo_flujo:
        seguimientos = seguimientos.filter(tipo_flujo=filtro_tipo_flujo)
    
    if filtro_riesgo:
        seguimientos = seguimientos.filter(riesgo=filtro_riesgo)
    
    if filtro_puesto:
        seguimientos = seguimientos.filter(
            Q(nombre_dependencia__icontains=filtro_puesto) | 
            Q(s_id_dependencia__icontains=filtro_puesto)
        )
    
    if filtro_fecha_desde:
        seguimientos = seguimientos.filter(fecha_envio_dia__gte=filtro_fecha_desde)
    
    if filtro_fecha_hasta:
        seguimientos = seguimientos.filter(fecha_envio_dia__lte=filtro_fecha_hasta)
    
    if filtro_con_comentarios == 'si':
        seguimientos = seguimientos.exclude(formulario_fase2__isnull=True)
    elif filtro_con_comentarios == 'no':
        seguimientos = seguimientos.filter(formulario_fase2__isnull=True)
    
    # Obtener lista única de dependencias desde los seguimientos
    dependencias_unicas = {}
    for seguimiento in seguimientos.values('s_id_dependencia', 'nombre_dependencia').distinct():
        codigo = seguimiento['s_id_dependencia']
        nombre = seguimiento['nombre_dependencia']
        if codigo not in dependencias_unicas:
            dependencias_unicas[codigo] = {
                'codigo': codigo,
                'nombre': nombre
            }
    
    dependencias_lista = sorted(dependencias_unicas.values(), key=lambda x: x['nombre'])
    
    # Paginación
    paginator = Paginator(seguimientos, 25)  # 25 seguimientos por página
    page_number = request.GET.get('page')
    page_obj = paginator.get_page(page_number)
    
    # Estadísticas
    total_seguimientos = SeguimientoAnomalia.objects.count()
    total_medio = SeguimientoAnomalia.objects.filter(riesgo='Medio').count()
    total_alto = SeguimientoAnomalia.objects.filter(riesgo='Alto').count()
    total_con_formulario = SeguimientoAnomalia.objects.exclude(formulario_fase2__isnull=True).count()
    total_filtrados = seguimientos.count()
    
    context = {
        'seguimientos': page_obj,
        'dependencias': dependencias_lista,
        'filtro_dependencia': filtro_dependencia,
        'filtro_tipo_flujo': filtro_tipo_flujo,
        'filtro_riesgo': filtro_riesgo,
        'filtro_puesto': filtro_puesto,
        'filtro_fecha_desde': filtro_fecha_desde,
        'filtro_fecha_hasta': filtro_fecha_hasta,
        'filtro_con_comentarios': filtro_con_comentarios,
        'total_seguimientos': total_seguimientos,
        'total_medio': total_medio,
        'total_alto': total_alto,
        'total_con_comentarios': total_con_formulario,  # Mantener nombre para compatibilidad con template
        'total_filtrados': total_filtrados,
    }
    
    return render(request, 'core/vista_administrador.html', context)


@login_required
@superuser_required
def seguimiento_anomalias(request):
    """
    Vista de reporte de anomalías basado en SeguimientoAnomalia
    Muestra:
    - Seguimientos de anomalías enviadas por correo
    - Indicadores de formularios completados
    - Quienes completaron cada formulario
    - Estadísticas de respuestas
    - Datos adicionales relevantes
    Solo accesible para superusers (sin puesto_control)
    """
    from django.core.paginator import Paginator
    from django.db.models import Q, Count, Case, When, IntegerField, Avg
    from django.db.models.functions import TruncDate
    from datetime import date, timedelta, datetime
    from collections import defaultdict
    
    logger = logging.getLogger(__name__)
    
    # Filtros
    filtro_dependencia = request.GET.get('dependencia', '')
    filtro_tipo = request.GET.get('tipo_establecimiento', '')
    filtro_puesto = request.GET.get('puesto', '')
    filtro_fecha_desde = request.GET.get('fecha_desde', '')
    filtro_fecha_hasta = request.GET.get('fecha_hasta', '')
    filtro_estado = request.GET.get('estado', 'todos')  # 'con_formulario', 'sin_formulario', 'todos'
    filtro_riesgo = request.GET.get('riesgo', '')  # 'Bajo', 'Medio', 'Alto'
    
    # Fechas por defecto: últimos 30 días
    if not filtro_fecha_desde:
        filtro_fecha_desde = (date.today() - timedelta(days=30)).strftime('%Y-%m-%d')
    if not filtro_fecha_hasta:
        filtro_fecha_hasta = date.today().strftime('%Y-%m-%d')
    
    # Obtener seguimientos de anomalías desde la base de datos
    seguimientos = SeguimientoAnomalia.objects.all().select_related('formulario_fase2', 'formulario_fase2__usuario')
    
    # Aplicar filtros
    if filtro_fecha_desde:
        fecha_desde = datetime.strptime(filtro_fecha_desde, '%Y-%m-%d').date()
        seguimientos = seguimientos.filter(fecha_envio_dia__gte=fecha_desde)
    
    if filtro_fecha_hasta:
        fecha_hasta = datetime.strptime(filtro_fecha_hasta, '%Y-%m-%d').date()
        seguimientos = seguimientos.filter(fecha_envio_dia__lte=fecha_hasta)
    
    if filtro_dependencia:
        # Buscar códigos de dependencia que coincidan con el departamento
        codigos_dependencia = []
        for codigo, info in TABLA_DEPENDENCIAS.items():
            dpto = info.get('dpto', '').upper()
            if dpto == filtro_dependencia.upper() or codigo == filtro_dependencia:
                codigos_dependencia.append(codigo)
        if codigos_dependencia:
            seguimientos = seguimientos.filter(s_id_dependencia__in=codigos_dependencia)
    
    if filtro_puesto:
        seguimientos = seguimientos.filter(
            Q(nombre_dependencia__icontains=filtro_puesto) |
            Q(s_id_dependencia__icontains=filtro_puesto)
        )
    
    if filtro_riesgo:
        seguimientos = seguimientos.filter(riesgo=filtro_riesgo)
    
    # Filtrar por estado de formulario
    if filtro_estado == 'con_formulario':
        seguimientos = seguimientos.filter(formulario_fase2__isnull=False)
    elif filtro_estado == 'sin_formulario':
        seguimientos = seguimientos.filter(formulario_fase2__isnull=True)
    
    # Ordenar por fecha de envío (más recientes primero)
    seguimientos = seguimientos.order_by('-fecha_envio_correo')
    
    logger.info(f'📊 Total de seguimientos obtenidos: {seguimientos.count()}')
    
    # Preparar datos para el template
    seguimientos_lista = []
    for seguimiento in seguimientos:
        # Obtener información del formulario si existe
        formulario_info = None
        usuario_completo = None
        fecha_completado = None
        tiempo_respuesta = None
        
        if seguimiento.formulario_fase2:
            formulario = seguimiento.formulario_fase2
            formulario_info = {
                'id': formulario.id,
                'fecha_creacion': formulario.fecha_creacion,
                'acciones_operativas': formulario.acciones_operativas[:100] + '...' if len(formulario.acciones_operativas) > 100 else formulario.acciones_operativas,
                'cantidad_derivados': formulario.cantidad_derivados_secundarios or 0,
                'cantidad_inadmitidos': formulario.cantidad_inadmitidos or 0,
                'cantidad_alertas': formulario.cantidad_alertas_migratorias or 0,
            }
            
            if formulario.usuario:
                usuario_completo = {
                    'nombre': formulario.usuario.get_full_name() or formulario.usuario.username,
                    'email': formulario.usuario.email or 'N/A',
                    'dependencia': str(formulario.usuario.dependencia) if formulario.usuario.dependencia else 'N/A',
                }
            
            fecha_completado = formulario.fecha_creacion.date()
            
            # Calcular tiempo de respuesta (días entre envío de correo y completado del formulario)
            if seguimiento.fecha_envio_correo:
                tiempo_respuesta = (formulario.fecha_creacion.date() - seguimiento.fecha_envio_dia).days
        
        # Obtener nombre del país desde código de nacionalidad
        nombre_pais = seguimiento.nacionalidad
        try:
            from .tablas_referencia import TABLA_PAISES
            pais_info = TABLA_PAISES.get(seguimiento.nacionalidad, {})
            nombre_pais = pais_info.get('sPais', seguimiento.nacionalidad)
        except:
            pass
        
        seguimiento_data = {
            'id': seguimiento.id,
            'codigo_puesto': seguimiento.s_id_dependencia,
            'nombre_puesto': seguimiento.nombre_dependencia,
            'tipo_flujo': seguimiento.get_tipo_flujo_display(),
            'nacionalidad': nombre_pais,
            'nacionalidad_codigo': seguimiento.nacionalidad,
            'etareo': seguimiento.etareo,  # N=Niños, A=Adultos, M=Mayores
            'sexo': seguimiento.get_sexo_display(),
            'fecha_envio': seguimiento.fecha_envio_correo,
            'fecha_envio_dia': seguimiento.fecha_envio_dia,
            'valores_dias': seguimiento.valores_dias,
            'frecuencia': seguimiento.frecuencia,
            'persistencia': seguimiento.persistencia,
            'pf': seguimiento.pf,
            'pp': seguimiento.pp,
            'pr': seguimiento.pr,
            'riesgo': seguimiento.riesgo,
            'tiene_formulario': seguimiento.tiene_formulario(),
            'formulario': formulario_info,
            'usuario_completo': usuario_completo,
            'fecha_completado': fecha_completado,
            'tiempo_respuesta': tiempo_respuesta,
        }
        seguimientos_lista.append(seguimiento_data)
    
    # Estadísticas generales
    total_seguimientos = seguimientos.count()
    total_con_formulario = seguimientos.filter(formulario_fase2__isnull=False).count()
    total_sin_formulario = total_seguimientos - total_con_formulario
    porcentaje_completado = (total_con_formulario / total_seguimientos * 100) if total_seguimientos > 0 else 0
    
    # Estadísticas por riesgo
    estadisticas_riesgo = seguimientos.values('riesgo').annotate(
        total=Count('id'),
        con_formulario=Count('id', filter=Q(formulario_fase2__isnull=False)),
        sin_formulario=Count('id', filter=Q(formulario_fase2__isnull=True))
    ).order_by('riesgo')
    
    # Estadísticas por tipo de flujo
    estadisticas_flujo = seguimientos.values('tipo_flujo').annotate(
        total=Count('id'),
        con_formulario=Count('id', filter=Q(formulario_fase2__isnull=False)),
        sin_formulario=Count('id', filter=Q(formulario_fase2__isnull=True))
    ).order_by('tipo_flujo')
    
    # Estadísticas de tiempo de respuesta (solo para los que tienen formulario)
    seguimientos_con_formulario = seguimientos.filter(formulario_fase2__isnull=False)
    tiempos_respuesta = []
    for seg in seguimientos_con_formulario:
        if seg.fecha_envio_correo and seg.formulario_fase2:
            tiempo = (seg.formulario_fase2.fecha_creacion.date() - seg.fecha_envio_dia).days
            if tiempo >= 0:
                tiempos_respuesta.append(tiempo)
    
    tiempo_promedio_respuesta = sum(tiempos_respuesta) / len(tiempos_respuesta) if tiempos_respuesta else 0
    
    # Estadísticas por puesto (top 10 puestos con más seguimientos)
    estadisticas_puestos = seguimientos.values('s_id_dependencia', 'nombre_dependencia').annotate(
        total=Count('id'),
        con_formulario=Count('id', filter=Q(formulario_fase2__isnull=False)),
        sin_formulario=Count('id', filter=Q(formulario_fase2__isnull=True))
    ).order_by('-total')[:10]
    
    # Estadísticas por usuario (quienes completaron más formularios)
    usuarios_completadores = FormularioFase2.objects.filter(
        seguimientos_anomalias__in=seguimientos
    ).values('usuario__username', 'usuario__first_name', 'usuario__last_name').annotate(
        total_completados=Count('id')
    ).order_by('-total_completados')[:10]
    
    # Obtener lista única de dependencias
    dependencias_unicas = {}
    for codigo, info in TABLA_DEPENDENCIAS.items():
        dpto = info.get('dpto', '')
        if dpto:
            if dpto not in dependencias_unicas:
                dependencias_unicas[dpto] = {
                    'codigo': dpto,
                    'nombre': dpto
                }
    
    dependencias_lista = sorted(dependencias_unicas.values(), key=lambda x: x['nombre'])
    
    # Paginación
    paginator = Paginator(seguimientos_lista, 25)
    page_number = request.GET.get('page')
    page_obj = paginator.get_page(page_number)
    
    # Log resumen final
    logger.info('=' * 60)
    logger.info('📊 RESUMEN DE REPORTE DE SEGUIMIENTO DE ANOMALÍAS')
    logger.info('=' * 60)
    logger.info(f'Total de seguimientos: {total_seguimientos}')
    logger.info(f'Seguimientos con formulario: {total_con_formulario}')
    logger.info(f'Seguimientos sin formulario: {total_sin_formulario}')
    logger.info(f'Porcentaje completado: {porcentaje_completado:.1f}%')
    logger.info(f'Tiempo promedio de respuesta: {tiempo_promedio_respuesta:.1f} días')
    logger.info('=' * 60)
    
    context = {
        'seguimientos': page_obj,
        'dependencias': dependencias_lista,
        'filtro_dependencia': filtro_dependencia,
        'filtro_tipo': filtro_tipo,
        'filtro_puesto': filtro_puesto,
        'filtro_fecha_desde': filtro_fecha_desde,
        'filtro_fecha_hasta': filtro_fecha_hasta,
        'filtro_estado': filtro_estado,
        'filtro_riesgo': filtro_riesgo,
        'total_seguimientos': total_seguimientos,
        'total_con_formulario': total_con_formulario,
        'total_sin_formulario': total_sin_formulario,
        'porcentaje_completado': round(porcentaje_completado, 1),
        'tiempo_promedio_respuesta': round(tiempo_promedio_respuesta, 1),
        'estadisticas_riesgo': estadisticas_riesgo,
        'estadisticas_flujo': estadisticas_flujo,
        'estadisticas_puestos': estadisticas_puestos,
        'usuarios_completadores': usuarios_completadores,
    }
    
    return render(request, 'core/seguimiento_anomalias.html', context)


@login_required
def formulario_fase2_desde_seguimiento(request, seguimiento_id):
    """
    Vista para crear o ver el Formulario Fase 2 desde un seguimiento de anomalía
    """
    import logging
    logger = logging.getLogger(__name__)
    
    try:
        seguimiento = SeguimientoAnomalia.objects.get(id=seguimiento_id)
    except SeguimientoAnomalia.DoesNotExist:
        messages.error(request, 'Seguimiento de anomalía no encontrado.')
        return redirect('core:seguimiento_anomalias')
    
    # Si ya tiene formulario, redirigir a ver el formulario
    if seguimiento.formulario_fase2:
        return redirect('core:formulario_fase2_exito', formulario_id=seguimiento.formulario_fase2.id)
    
    # Determinar tipo de establecimiento desde el nombre de la dependencia
    nombre_dep = seguimiento.nombre_dependencia.upper()
    if 'PCM' in nombre_dep or 'PCF' in nombre_dep:
        tipo_establecimiento = 'PCM'
    elif 'JZ' in nombre_dep or 'JEFATURA' in nombre_dep:
        tipo_establecimiento = 'JZ'
    else:
        # Intentar obtener desde TABLA_DEPENDENCIAS
        tipo_establecimiento = 'PCM'  # Por defecto
        for codigo, info in TABLA_DEPENDENCIAS.items():
            if codigo == seguimiento.s_id_dependencia:
                establecimiento = info.get('establecimiento', '').upper()
                if 'JZ' in establecimiento or 'JEFATURA' in establecimiento:
                    tipo_establecimiento = 'JZ'
                break
    
    if request.method == 'POST':
        form = FormularioFase2Form(request.POST, tipo_establecimiento=tipo_establecimiento)
        if form.is_valid():
            try:
                formulario = form.save(commit=False)
                formulario.usuario = request.user
                formulario.codigo_puesto = seguimiento.s_id_dependencia
                formulario.nombre_puesto = seguimiento.nombre_dependencia
                formulario.tipo_establecimiento = tipo_establecimiento
                formulario.fecha_anomalia = date.today()
                formulario.save()
                
                # Vincular el formulario al seguimiento
                seguimiento.formulario_fase2 = formulario
                seguimiento.save()
                
                messages.success(request, 'Formulario Fase 2 registrado exitosamente.')
                return redirect('core:formulario_fase2_exito', formulario_id=formulario.id)
            except Exception as e:
                logger.error(f'❌ Error al guardar formulario: {str(e)}', exc_info=True)
                messages.error(request, f'Error al guardar el formulario: {str(e)}')
        else:
            # Mostrar errores del formulario
            logger.error(f'❌ Formulario inválido. Errores: {form.errors}')
            for field, errors in form.errors.items():
                for error in errors:
                    messages.error(request, f'{field}: {error}')
    else:
        # Prellenar el formulario con datos del seguimiento
        initial_data = {
            'codigo_puesto': seguimiento.s_id_dependencia,
            'nombre_puesto': seguimiento.nombre_dependencia,
            'tipo_establecimiento': tipo_establecimiento,
            'fecha_anomalia': date.today(),
        }
        form = FormularioFase2Form(initial=initial_data, tipo_establecimiento=tipo_establecimiento)
    
    context = {
        'form': form,
        'seguimiento': seguimiento,
        'tipo_establecimiento': tipo_establecimiento,
    }
    
    return render(request, 'core/formulario_fase2_desde_seguimiento.html', context)


@login_required
def cambiar_contraseña(request):
    """
    Vista para cambiar la contraseña del usuario autenticado.
    Recibe: current_password, new_password, confirm_password
    Retorna: JSON con success/error
    """
    if request.method != 'POST':
        return JsonResponse({'success': False, 'error': 'Método no permitido'}, status=405)
    
    try:
        data = json.loads(request.body)
        current_password = data.get('current_password', '')
        new_password = data.get('new_password', '')
        confirm_password = data.get('confirm_password', '')
        
        # Validaciones
        if not current_password or not new_password or not confirm_password:
            return JsonResponse({
                'success': False,
                'error': 'Por favor complete todos los campos'
            }, status=400)
        
        if new_password != confirm_password:
            return JsonResponse({
                'success': False,
                'error': 'Las contraseñas no coinciden'
            }, status=400)
        
        if len(new_password) < 8:
            return JsonResponse({
                'success': False,
                'error': 'La nueva contraseña debe tener al menos 8 caracteres'
            }, status=400)
        
        # Verificar contraseña actual
        user = request.user
        if not check_password(current_password, user.password):
            return JsonResponse({
                'success': False,
                'error': 'La contraseña actual es incorrecta'
            }, status=400)
        
        # Cambiar contraseña
        user.set_password(new_password)
        user.save()
        
        # Actualizar la sesión para que el usuario no tenga que volver a iniciar sesión
        update_session_auth_hash(request, user)
        
        return JsonResponse({
            'success': True,
            'message': 'Contraseña cambiada exitosamente'
        })
        
    except json.JSONDecodeError:
        return JsonResponse({
            'success': False,
            'error': 'Error al procesar los datos'
        }, status=400)
    except Exception as e:
        logging.error(f'Error al cambiar contraseña: {str(e)}')
        return JsonResponse({
            'success': False,
            'error': 'Error interno del servidor'
        }, status=500)

# ==================== API REGISTROS SERIE ====================

DIAS_HISTORICO_MAX = 90  # Ventana máxima y por defecto del histórico de una serie


def obtener_registros_serie(request):
    """
    API endpoint para obtener TODOS los registros de una serie específica
    para los últimos 30 días, sin filtrar por outliers.
    Por defecto devuelve 90 días (histórico del punto de control) y limita el rango a 90 días.
    Esto es necesario para el gráfico de "Cantidad de Registros"
    """
    try:
        # Obtener parámetros
        dependencia = request.GET.get('dependencia')
        serie = request.GET.get('serie')  # Formato: S66BRAMEM
        fecha_desde = request.GET.get('fecha_desde')
        fecha_hasta = request.GET.get('fecha_hasta')
        
        if not dependencia or not serie:
            return JsonResponse({
                'error': 'Se requieren los parámetros dependencia y serie'
            }, status=400)
        
        # Calcular fechas por defecto (últimos 30 días)
        hoy = date.today()
        if not fecha_hasta:
            fecha_hasta = hoy
        else:
            try:
                fecha_hasta = datetime.strptime(fecha_hasta, '%Y-%m-%d').date()
            except:
                fecha_hasta = hoy
        
        if not fecha_desde:
            fecha_desde = fecha_hasta - timedelta(days=DIAS_HISTORICO_MAX - 1)  # 90 días incluyendo hoy
        else:
            try:
                fecha_desde = datetime.strptime(fecha_desde, '%Y-%m-%d').date()
            except:
                fecha_desde = fecha_hasta - timedelta(days=DIAS_HISTORICO_MAX - 1)
        
        # Tope de rango: evita escaneos sin límite sobre saftm_series_full_n4
        if (fecha_hasta - fecha_desde).days > DIAS_HISTORICO_MAX - 1:
            fecha_desde = fecha_hasta - timedelta(days=DIAS_HISTORICO_MAX - 1)
            logger.info(f"Rango de registros-serie limitado a {DIAS_HISTORICO_MAX} días: desde {fecha_desde}")
        
        # Obtener conexión a la base de datos
        connection = connections['alertas_db']
        
        with connection.cursor() as cursor:
            # Construir query para obtener TODOS los registros de la serie
            # sin filtrar por outliers
            # La serie se construye como: sTipo + sIdDependencia + sIdPaisNacionalidad + etareo + sSexo
            # Ejemplo: S66BRAMEM = S + 66 + BRA + ME + M
            # Extraer componentes de la serie (formato: S66BRAMEM)
            sTipo = None
            sIdPaisNacionalidad = None
            etareo = None
            sSexo = None
            
            if serie and len(serie) > 0:
                # Formato esperado: S66BRAMEM o S66RFAAMF
                # sTipo = primer carácter (S o E)
                # sIdDependencia = ya lo tenemos como parámetro
                # sIdPaisNacionalidad = siguiente 3 caracteres después de dependencia (BRA, RFA, etc)
                # etareo = siguiente 2 caracteres (ME, AM, etc)
                # sSexo = último carácter (M o F)
                try:
                    dependencia_str = str(dependencia)
                    sTipo = serie[0]  # Primer carácter siempre es el tipo
                    
                    # Buscar la dependencia en la serie (puede estar en posición 1 o después)
                    idx_dep = serie.find(dependencia_str, 1)  # Buscar desde posición 1
                    
                    if idx_dep >= 1:
                        # El resto después de la dependencia
                        resto = serie[idx_dep + len(dependencia_str):]
                        # El resto debería tener: nacionalidad (3) + etareo (2) + sexo (1) = 6 caracteres mínimo
                        if len(resto) >= 6:
                            sIdPaisNacionalidad = resto[:3]  # Primeros 3 caracteres
                            etareo = resto[3:5]  # Siguientes 2 caracteres
                            sSexo = resto[5]  # Último carácter
                        elif len(resto) >= 4:
                            # Caso alternativo: puede ser que etareo tenga 1 carácter
                            sIdPaisNacionalidad = resto[:3]  # Primeros 3 caracteres
                            if len(resto) >= 5:
                                etareo = resto[3:4]  # Siguiente carácter
                                sSexo = resto[4]  # Último carácter
                            else:
                                sSexo = resto[3]  # Último carácter
                                etareo = None
                    else:
                        # Si no encontramos la dependencia en la posición esperada,
                        # intentar parsear asumiendo que la dependencia está justo después del tipo
                        if len(serie) > len(dependencia_str) + 1:
                            # Saltar el tipo (1) y la dependencia (len(dependencia_str))
                            resto = serie[1 + len(dependencia_str):]
                            if len(resto) >= 6:
                                sIdPaisNacionalidad = resto[:3]
                                etareo = resto[3:5]
                                sSexo = resto[5]
                            elif len(resto) >= 4:
                                sIdPaisNacionalidad = resto[:3]
                                if len(resto) >= 5:
                                    etareo = resto[3:4]
                                    sSexo = resto[4]
                                else:
                                    sSexo = resto[3]
                                    etareo = None
                    
                    logger.info(f"Serie parseada: {serie} -> sTipo={sTipo}, nacionalidad={sIdPaisNacionalidad}, etareo={etareo}, sexo={sSexo}")
                except Exception as e:
                    logger.error(f"Error al parsear la serie {serie}: {e}")
                    logger.error(traceback.format_exc())
            
            # Construir query usando campos individuales (más seguro que usar campo serie)
            # Esto coincide con el query del usuario
            if sTipo and sIdPaisNacionalidad and etareo and sSexo:
                query = """
                    SELECT 
                        "dFechaControl",
                        "registros",
                        "serie",
                        "sTipo",
                        "sIdDependencia",
                        "sIdPaisNacionalidad",
                        "etareo",
                        "sSexo"
                    FROM saftm_series_full_n4
                    WHERE "sTipo" = %s
                        AND "sIdDependencia" = %s
                        AND "sIdPaisNacionalidad" = %s
                        AND "etareo" = %s
                        AND "sSexo" = %s
                        AND "dFechaControl" >= %s
                        AND "dFechaControl" <= %s
                    ORDER BY "dFechaControl" DESC
                """
                params = [sTipo, str(dependencia), sIdPaisNacionalidad, etareo, sSexo, fecha_desde, fecha_hasta]
                logger.info(f"Buscando por campos individuales: sTipo={sTipo}, dependencia={dependencia}, nacionalidad={sIdPaisNacionalidad}, etareo={etareo}, sexo={sSexo}")
            else:
                # Fallback: usar el campo serie directamente
                query = """
                    SELECT 
                        "dFechaControl",
                        "registros",
                        "serie",
                        "sTipo",
                        "sIdDependencia",
                        "sIdPaisNacionalidad",
                        "etareo",
                        "sSexo"
                    FROM saftm_series_full_n4
                    WHERE "sIdDependencia" = %s
                        AND "serie" = %s
                        AND "dFechaControl" >= %s
                        AND "dFechaControl" <= %s
                    ORDER BY "dFechaControl" DESC
                """
                params = [str(dependencia), str(serie), fecha_desde, fecha_hasta]
                logger.info(f"Buscando por campo serie directamente: {serie}")
            
            logger.info(f"Obteniendo registros de serie {serie} para dependencia {dependencia} desde {fecha_desde} hasta {fecha_hasta}")
            cursor.execute(query, params)
            
            # Obtener nombres de columnas
            columns = [col[0] for col in cursor.description]
            
            # Convertir resultados a lista de diccionarios
            registros = []
            for row in cursor.fetchall():
                registro = dict(zip(columns, row))
                # Asegurar que las fechas se serialicen correctamente
                if 'dFechaControl' in registro and registro['dFechaControl']:
                    if isinstance(registro['dFechaControl'], (date, datetime)):
                        registro['dFechaControl'] = registro['dFechaControl'].isoformat()
                    elif isinstance(registro['dFechaControl'], str):
                        # Ya es string, mantenerlo
                        pass
                    else:
                        # Intentar convertir a string
                        registro['dFechaControl'] = str(registro['dFechaControl'])
                
                # Asegurar que registros sea un número
                if 'registros' in registro:
                    if registro['registros'] is None:
                        registro['registros'] = 0
                    else:
                        try:
                            registro['registros'] = int(registro['registros'])
                        except (ValueError, TypeError):
                            registro['registros'] = 0
                
                registros.append(registro)
            
            logger.info(f"Registros obtenidos: {len(registros)}")
            if registros:
                logger.info(f"Muestra de registros: {registros[:3]}")
            
            return JsonResponse({
                'registros': registros,
                'total': len(registros),
                'fecha_desde': fecha_desde.isoformat(),
                'fecha_hasta': fecha_hasta.isoformat(),
                'serie': serie,
                'dependencia': dependencia
            })
            
    except Exception as e:
        error_msg = str(e)
        error_trace = traceback.format_exc()
        logger.error(f"Error al obtener registros de serie: {error_msg}")
        logger.error(error_trace)
        
        # Obtener valores de serie y dependencia de forma segura
        try:
            serie_val = serie
        except:
            serie_val = request.GET.get('serie', None)
        
        try:
            dependencia_val = dependencia
        except:
            dependencia_val = request.GET.get('dependencia', None)
        
        # Devolver error en formato JSON para que el frontend pueda manejarlo
        return JsonResponse({
            'error': error_msg,
            'error_detail': error_trace.split('\n')[-2] if error_trace else None,
            'registros': [],
            'total': 0,
            'serie': serie_val,
            'dependencia': dependencia_val
        }, status=500)


