import json
import logging
import os
import csv
from django.conf import settings
from django.db import connections
from pathlib import Path

logger = logging.getLogger(__name__)

_coordenadas_cache = None
_dependencias_inei_cache = None
_dependencias_csv_cache = None


def _load_coordenadas():
    global _coordenadas_cache
    if _coordenadas_cache is not None:
        return _coordenadas_cache

    ruta_geojson = os.path.join(
        settings.BASE_DIR,
        'static',
        'templates',
        'webalertas',
        'Sim_PtosControl.geojson'
    )

    coordenadas = {}
    if not os.path.exists(ruta_geojson):
        logger.warning(f"No se encontró el archivo GeoJSON con coordenadas: {ruta_geojson}")
        _coordenadas_cache = coordenadas
        return coordenadas

    try:
        with open(ruta_geojson, encoding='utf-8') as f:
            data = json.load(f)

        for feature in data.get('features', []):
            props = feature.get('properties', {})
            geometry = feature.get('geometry', {})
            coords = geometry.get('coordinates')

            if not coords or len(coords) < 2:
                continue

            codigo = (
                props.get('sIdDependencia') or
                props.get('sIdDependencias') or
                props.get('sSigla')
            )

            if not codigo:
                continue

            codigo = str(codigo).strip().upper()
            coordenadas[codigo] = coords[:2]  # [lon, lat]

        logger.info(f"Coordenadas de dependencias cargadas: {len(coordenadas)} registros")
    except Exception as exc:
        logger.error(f"Error al cargar coordenadas de dependencias: {exc}")
        coordenadas = {}

    _coordenadas_cache = coordenadas
    return coordenadas


def _load_dependencias_inei():
    """
    Carga información de dependencias desde pg_dependencias_inei
    """
    global _dependencias_inei_cache
    if _dependencias_inei_cache is not None:
        return _dependencias_inei_cache
    
    dependencias = {}
    try:
        connection = connections['alertas_db']
        with connection.cursor() as cursor:
            cursor.execute("""
                SELECT 
                    "sIdDependencia",
                    "establecimiento",
                    "tipo_establecimiento",
                    "ubigeo_inei",
                    "dpto_inei",
                    "cod_dpto_inei"
                FROM pg_dependencias_inei
            """)
            
            for row in cursor.fetchall():
                codigo = str(row[0]).strip()
                dependencias[codigo] = {
                    'sIdDependencia': codigo,
                    'establecimiento': row[1],
                    'tipo_establecimiento': row[2],
                    'ubigeo_inei': row[3],
                    'dpto_inei': row[4],
                    'cod_dpto_inei': row[5]
                }
        
        logger.info(f"Información de dependencias INEI cargada: {len(dependencias)} registros")
    except Exception as e:
        logger.error(f"Error al cargar dependencias INEI: {e}")
        dependencias = {}
    
    _dependencias_inei_cache = dependencias
    return dependencias


def obtener_info_dependencia_inei(codigo_dependencia):
    """
    Obtiene información de una dependencia desde pg_dependencias_inei
    
    Args:
        codigo_dependencia: Código de la dependencia (ej: "01", "14", "27", "1", "14")
    
    Returns:
        Diccionario con información de la dependencia o None
    """
    if not codigo_dependencia:
        return None
    
    dependencias = _load_dependencias_inei()
    codigo = str(codigo_dependencia).strip()
    
    # Normalizar código: quitar espacios y convertir a string
    codigo_normalizado = codigo.strip()
    
    # Intentar diferentes formatos
    info = dependencias.get(codigo_normalizado)
    
    if not info and codigo_normalizado.isdigit():
        # Intentar con cero a la izquierda (formato "01", "02", etc.)
        codigo_con_cero = codigo_normalizado.zfill(2)
        info = dependencias.get(codigo_con_cero)
        
        if not info:
            # Intentar sin ceros a la izquierda
            codigo_sin_cero = codigo_normalizado.lstrip('0') or '0'
            info = dependencias.get(codigo_sin_cero)
            
            # Si aún no hay match, intentar con formato de 3 dígitos
            if not info and len(codigo_normalizado) == 1:
                codigo_3_digitos = codigo_normalizado.zfill(3)
                info = dependencias.get(codigo_3_digitos)
    
    # Log para debugging
    if not info:
        logger.debug(f"No se encontró información para dependencia: {codigo_dependencia} (normalizado: {codigo_normalizado})")
    else:
        logger.debug(f"Información encontrada para dependencia {codigo_dependencia}: {info.get('establecimiento', 'N/A')}")
    
    return info


def obtener_coordenadas_dependencia(codigo_dependencia):
    """
    Retorna (lon, lat) para una dependencia específica.
    Prioridad:
    1. dependencias.csv (archivo principal)
    2. GeoJSON (Sim_PtosControl.geojson)
    3. pg_dependencias_inei + coordenadas de departamento
    """
    if not codigo_dependencia:
        return None
    
    # PRIORIDAD 1: Buscar en dependencias.csv
    info_csv = obtener_info_dependencia_csv(codigo_dependencia)
    if info_csv and info_csv.get('coordenadas'):
        coords = info_csv.get('coordenadas')
        logger.info(f"Coordenadas encontradas en CSV para dependencia {codigo_dependencia}: {coords}")
        return coords
    
    # PRIORIDAD 2: Buscar en GeoJSON
    coordenadas = _load_coordenadas()
    codigo = str(codigo_dependencia).strip()
    
    # Intentar diferentes formatos del código
    coords = coordenadas.get(codigo.upper())
    if not coords:
        # Intentar con formato numérico
        if codigo.isdigit():
            codigo_con_cero = codigo.zfill(2)
            coords = coordenadas.get(codigo_con_cero)
            if not coords:
                codigo_sin_cero = codigo.lstrip('0') or '0'
                coords = coordenadas.get(codigo_sin_cero)
    
    if coords:
        logger.info(f"Coordenadas encontradas en GeoJSON para dependencia {codigo_dependencia}: {coords}")
        return coords
    
    # PRIORIDAD 3: Usar coordenadas por defecto del departamento
    info_inei = obtener_info_dependencia_inei(codigo_dependencia)
    if info_inei:
        coords_departamento = _obtener_coordenadas_por_departamento(info_inei.get('cod_dpto_inei'))
        if coords_departamento:
            logger.info(f"Usando coordenadas de departamento para dependencia {codigo_dependencia}")
            return coords_departamento
    
    logger.warning(f"No se encontraron coordenadas para dependencia {codigo_dependencia}")
    return None


def _load_dependencias_csv():
    """
    Carga información de dependencias desde el archivo dependencias.csv
    Función interna, usar obtener_info_dependencia_csv() para obtener información de una dependencia
    """
    global _dependencias_csv_cache
    if _dependencias_csv_cache is not None:
        return _dependencias_csv_cache
    
    dependencias = {}
    # El archivo dependencias.csv está en la raíz del proyecto Alertas/
    csv_path = Path(settings.BASE_DIR) / 'dependencias.csv'
    
    # Si no está en BASE_DIR, intentar en el directorio padre (por si BASE_DIR apunta a Alertas/Alertas/)
    if not csv_path.exists():
        csv_path_alt = Path(settings.BASE_DIR).parent / 'dependencias.csv'
        if csv_path_alt.exists():
            csv_path = csv_path_alt
        else:
            logger.warning(f"No se encontró el archivo dependencias.csv en: {csv_path} ni en {csv_path_alt}")
            _dependencias_csv_cache = dependencias
            return dependencias
    
    try:
        # Intentar leer con UTF-8 primero, si falla intentar con diferentes codificaciones
        encoding = 'utf-8'
        try:
            with open(csv_path, 'r', encoding='utf-8') as f:
                # Leer una línea de prueba para verificar codificación
                f.readline()
        except UnicodeDecodeError:
            # Si falla UTF-8, intentar con Windows-1252 (común en archivos CSV de Windows)
            encoding = 'windows-1252'
            try:
                with open(csv_path, 'r', encoding='windows-1252') as f:
                    f.readline()
            except UnicodeDecodeError:
                # Si también falla, intentar con latin-1
                encoding = 'latin-1'
        
        with open(csv_path, 'r', encoding=encoding) as f:
            reader = csv.DictReader(f)
            for row in reader:
                codigo = str(row.get('sIdDependencia', '')).strip()
                if not codigo:
                    continue
                
                # Obtener coordenadas
                lon_str = row.get('lon', '') or ''
                lat_str = row.get('lat', '') or ''
                lon = str(lon_str).strip() if lon_str else ''
                lat = str(lat_str).strip() if lat_str else ''
                coordenadas = None
                if lon and lat:
                    try:
                        coordenadas = [float(lon), float(lat)]
                    except (ValueError, TypeError):
                        pass
                
                # Validar que sNombre existe
                sNombre = row.get('sNombre', '').strip()
                if not sNombre:
                    logger.warning(f"Fila con código {codigo} en CSV sin nombre (sNombre vacío), se omite")
                    continue
                
                # Corregir caracteres mal codificados comunes del CSV
                # IÃ'APARI -> IÑAPARI, IÃ±aparI -> Iñapari
                sNombre = sNombre.replace('IÃ\'APARI', 'IÑAPARI').replace('IÃ±aparI', 'Iñapari')
                # Corregir otros caracteres comunes mal codificados
                sNombre = sNombre.replace('Ã±', 'ñ').replace('Ã¡', 'á').replace('Ã©', 'é')
                sNombre = sNombre.replace('Ã³', 'ó').replace('Ãº', 'ú').replace('Ã', 'Ñ')
                
                dependencias[codigo] = {
                    'sIdDependencia': codigo,
                    'sNombre': sNombre,  # Nombre oficial del CSV
                    'sDireccion': (row.get('sDireccion') or '').strip(),
                    'Tipo': (row.get('Tipo') or '').strip(),
                    'DescJZ': (row.get('DescJZ') or '').strip(),
                    'JZ': (row.get('JZ') or '').strip(),
                    'nIdTipoDependencia': (row.get('nIdTipoDependencia') or '').strip(),
                    'cTipoDependencia': (row.get('cTipoDependencia') or '').strip(),
                    'sIdUbigeo': (row.get('sIdUbigeo') or '').strip(),
                    'sIdPais': (row.get('sIdPais') or '').strip(),
                    'coordenadas': coordenadas,
                    'lon': float(lon) if lon else None,
                    'lat': float(lat) if lat else None
                }
        
        logger.info(f"Información de dependencias CSV cargada: {len(dependencias)} registros")
    except Exception as e:
        logger.error(f"Error al cargar dependencias.csv: {e}")
        dependencias = {}
    
    _dependencias_csv_cache = dependencias
    return dependencias


# Categorías orientadas al control de entradas y salidas del país (requisito 2 del mapa)
TIPOS_PUNTO_CONTROL = frozenset({'PCM', 'PCF', 'CEBAF', 'PVM'})


def es_punto_control_movimiento(info_csv):
    """True si la dependencia del CSV es PCM, PCF, CEBAF o PVM (excluye JZ y AAC)."""
    return (info_csv.get('Tipo') or '').strip().upper() in TIPOS_PUNTO_CONTROL


def obtener_todas_dependencias_csv():
    """
    Obtiene todas las dependencias del CSV como diccionario
    Útil para validar qué dependencias existen antes de crear puntos
    
    Returns:
        Diccionario con código de dependencia como clave
    """
    return _load_dependencias_csv()


def obtener_info_dependencia_csv(codigo_dependencia):
    """
    Obtiene información de una dependencia desde dependencias.csv
    
    Args:
        codigo_dependencia: Código de la dependencia (ej: "01", "03", "25")
    
    Returns:
        Diccionario con información de la dependencia o None
    """
    if not codigo_dependencia:
        return None
    
    dependencias = _load_dependencias_csv()
    codigo = str(codigo_dependencia).strip()
    
    # Intentar diferentes formatos del código
    info = dependencias.get(codigo)
    
    if not info and codigo.isdigit():
        # Intentar con cero a la izquierda (formato "01", "02", etc.)
        codigo_con_cero = codigo.zfill(2)
        info = dependencias.get(codigo_con_cero)
        
        if not info:
            # Intentar sin ceros a la izquierda
            codigo_sin_cero = codigo.lstrip('0') or '0'
            info = dependencias.get(codigo_sin_cero)
    
    if not info:
        logger.debug(f"No se encontró información en CSV para dependencia: {codigo_dependencia}")
    else:
        logger.debug(f"Información encontrada en CSV para dependencia {codigo_dependencia}: {info.get('sNombre', 'N/A')}")
    
    return info


def _obtener_coordenadas_por_departamento(cod_dpto_inei):
    """
    Retorna coordenadas aproximadas del centro del departamento basado en cod_dpto_inei
    """
    if not cod_dpto_inei:
        return None
    
    # Coordenadas aproximadas de capitales de departamento por código INEI
    coordenadas_departamentos = {
        '01': [-70.0152, -15.4900],  # Amazonas - Chachapoyas
        '02': [-77.0500, -12.0500],  # Ancash - Huaraz
        '03': [-73.3833, -13.1600],  # Apurímac - Abancay
        '04': [-70.2500, -15.6000],  # Arequipa - Arequipa
        '05': [-79.0333, -8.1167],   # Ayacucho - Ayacucho
        '06': [-78.5000, -6.7667],   # Cajamarca - Cajamarca
        '07': [-75.0152, -9.1900],  # Callao - Callao
        '08': [-71.9781, -13.5170], # Cusco - Cusco
        '09': [-76.2167, -9.5333],  # Huancavelica - Huancavelica
        '10': [-75.2500, -9.5333],  # Huánuco - Huánuco
        '11': [-75.7333, -14.0667], # Ica - Ica
        '12': [-75.2167, -11.9500], # Junín - Huancayo
        '13': [-79.0333, -8.1167],  # La Libertad - Trujillo
        '14': [-74.2236, -11.0250], # Lambayeque - Chiclayo
        '15': [-76.8000, -12.0667], # Lima - Lima
        '16': [-73.2500, -3.7500],  # Loreto - Iquitos
        '17': [-70.2500, -12.6000], # Madre de Dios - Puerto Maldonado
        '18': [-70.2500, -5.2000],  # Moquegua - Moquegua
        '19': [-70.2500, -5.2000],  # Pasco - Cerro de Pasco
        '20': [-80.6333, -5.2000],  # Piura - Piura
        '21': [-70.0167, -15.8333], # Puno - Puno
        '22': [-75.7000, -10.7333], # San Martín - Moyobamba
        '23': [-76.2167, -6.4833],  # Tacna - Tacna
        '24': [-80.4500, -3.5667],  # Tumbes - Tumbes
        '25': [-76.2167, -8.3833],  # Ucayali - Pucallpa
    }
    
    codigo = str(cod_dpto_inei).strip()
    return coordenadas_departamentos.get(codigo)

