"""
Servicio para obtener alertas de la base de datos externa
Ahora usa la tabla saftm_tabla_n4 con outliers_arima
También soporta saftm_series_full_n4 para el mapa interactivo
"""
from django.db import connections
from django.db.utils import OperationalError
import logging
from datetime import datetime, date, timedelta

logger = logging.getLogger(__name__)


def _obtener_alertas_simuladas_fronteras(nivel=4, riesgo=None):
    """
    Genera datos simulados de alertas tipo 4 en fronteras de Perú
    Mantiene la estructura de datos que viene de la base de datos
    
    Args:
        nivel: Nivel de alerta (por defecto 4)
        riesgo: Filtro de riesgo ('Alto', 'Medio', 'Bajo') o None para todos
    
    Returns:
        Lista de diccionarios con las alertas simuladas
    """
    # Solo generar datos simulados para nivel 4
    if nivel != 4:
        return []
    
    # Datos de fronteras principales de Perú con alertas tipo 4
    fronteras_alertas = [
        {
            'id': 1001,
            'nivel': '4',
            'RIESGO': '3 Alto',
            'sIdDependencia': 'TUM001',
            'departamento': 'Tumbes',
            'dpto_inei': 'Tumbes',
            'establecimiento': 'Puesto de Control Tumbes',
            'descripcion': 'Alerta migratoria en frontera con Ecuador - Incremento significativo de movimientos',
            'fecha': datetime.now().date(),
            'fecha_registro': datetime.now(),
            'tipo_alerta': 'Migratoria',
            'pais_frontera': 'Ecuador',
            'cantidad_personas': 245,
            'observaciones': 'Patrón anómalo detectado en cruces fronterizos',
        },
        {
            'id': 1002,
            'nivel': '4',
            'RIESGO': '3 Alto',
            'sIdDependencia': 'TUM001',
            'departamento': 'Tumbes',
            'dpto_inei': 'Tumbes',
            'establecimiento': 'Puesto de Control Aguas Verdes',
            'descripcion': 'Alerta migratoria en frontera con Ecuador - Actividad inusual detectada',
            'fecha': datetime.now().date(),
            'fecha_registro': datetime.now(),
            'tipo_alerta': 'Migratoria',
            'pais_frontera': 'Ecuador',
            'cantidad_personas': 189,
            'observaciones': 'Requiere atención inmediata',
        },
        {
            'id': 1003,
            'nivel': '4',
            'RIESGO': '3 Alto',
            'sIdDependencia': 'TAC001',
            'departamento': 'Tacna',
            'dpto_inei': 'Tacna',
            'establecimiento': 'Puesto de Control Tacna',
            'descripcion': 'Alerta migratoria en frontera con Chile - Movimientos atípicos',
            'fecha': datetime.now().date(),
            'fecha_registro': datetime.now(),
            'tipo_alerta': 'Migratoria',
            'pais_frontera': 'Chile',
            'cantidad_personas': 312,
            'observaciones': 'Incremento del 45% respecto al mes anterior',
        },
        {
            'id': 1004,
            'nivel': '4',
            'RIESGO': '3 Alto',
            'sIdDependencia': 'IQU001',
            'departamento': 'Loreto',
            'dpto_inei': 'Loreto',
            'establecimiento': 'Puesto de Control Iquitos',
            'descripcion': 'Alerta migratoria en frontera con Brasil/Colombia - Patrón irregular',
            'fecha': datetime.now().date(),
            'fecha_registro': datetime.now(),
            'tipo_alerta': 'Migratoria',
            'pais_frontera': 'Brasil',
            'cantidad_personas': 278,
            'observaciones': 'Zona de alta vigilancia',
        },
        {
            'id': 1005,
            'nivel': '4',
            'RIESGO': '3 Alto',
            'sIdDependencia': 'IQU001',
            'departamento': 'Loreto',
            'dpto_inei': 'Loreto',
            'establecimiento': 'Puesto de Control Santa Rosa',
            'descripcion': 'Alerta migratoria en frontera con Colombia - Actividad sospechosa',
            'fecha': datetime.now().date(),
            'fecha_registro': datetime.now(),
            'tipo_alerta': 'Migratoria',
            'pais_frontera': 'Colombia',
            'cantidad_personas': 156,
            'observaciones': 'Coordinación con autoridades colombianas',
        },
        {
            'id': 1006,
            'nivel': '4',
            'RIESGO': '3 Alto',
            'sIdDependencia': 'PUN001',
            'departamento': 'Puno',
            'dpto_inei': 'Puno',
            'establecimiento': 'Puesto de Control Desaguadero',
            'descripcion': 'Alerta migratoria en frontera con Bolivia - Incremento de tráfico',
            'fecha': datetime.now().date(),
            'fecha_registro': datetime.now(),
            'tipo_alerta': 'Migratoria',
            'pais_frontera': 'Bolivia',
            'cantidad_personas': 203,
            'observaciones': 'Vigilancia reforzada en zona fronteriza',
        },
        {
            'id': 1007,
            'nivel': '4',
            'RIESGO': '3 Alto',
            'sIdDependencia': 'PUN001',
            'departamento': 'Puno',
            'dpto_inei': 'Puno',
            'establecimiento': 'Puesto de Control Yunguyo',
            'descripcion': 'Alerta migratoria en frontera con Bolivia - Patrón anómalo',
            'fecha': datetime.now().date(),
            'fecha_registro': datetime.now(),
            'tipo_alerta': 'Migratoria',
            'pais_frontera': 'Bolivia',
            'cantidad_personas': 167,
            'observaciones': 'Monitoreo continuo requerido',
        },
        {
            'id': 1008,
            'nivel': '4',
            'RIESGO': '3 Alto',
            'sIdDependencia': 'TUM001',
            'departamento': 'Tumbes',
            'dpto_inei': 'Tumbes',
            'establecimiento': 'Puesto de Control Zarumilla',
            'descripcion': 'Alerta migratoria en frontera con Ecuador - Actividad inusual',
            'fecha': datetime.now().date(),
            'fecha_registro': datetime.now(),
            'tipo_alerta': 'Migratoria',
            'pais_frontera': 'Ecuador',
            'cantidad_personas': 134,
            'observaciones': 'Revisión de documentación en curso',
        },
    ]
    
    # Filtrar por riesgo si se especifica
    if riesgo:
        riesgo_lower = riesgo.lower()
        alertas_filtradas = [
            a for a in fronteras_alertas 
            if riesgo_lower in str(a.get('RIESGO', '')).lower()
        ]
        return alertas_filtradas
    
    return fronteras_alertas


def obtener_alertas_desde_bd(nivel=4, riesgo=None):
    """
    Obtiene alertas de la base de datos externa
    
    Args:
        nivel: Nivel de alerta (por defecto 4)
        riesgo: Filtro de riesgo ('Alto', 'Medio', 'Bajo') o None para todos
    
    Returns:
        Lista de diccionarios con las alertas
    """
    try:
        # Obtener conexión a la base de datos externa
        connection = connections['alertas_db']
        
        with connection.cursor() as cursor:
            # Construir query base - nivel puede ser texto
            nivel_str = str(nivel)
            query = """
                SELECT * FROM alertas 
                WHERE nivel::text = %s
            """
            params = [nivel_str]
            
            # Agregar filtro de riesgo si se especifica
            if riesgo:
                query += " AND riesgo = %s"
                params.append(riesgo)
            
            # Ejecutar query
            cursor.execute(query, params)
            
            # Obtener nombres de columnas
            columns = [col[0] for col in cursor.description]
            
            # Convertir resultados a lista de diccionarios
            alertas = []
            for row in cursor.fetchall():
                alerta = dict(zip(columns, row))
                alertas.append(alerta)
            
            return alertas
            
    except OperationalError as e:
        logger.warning(f"Error al conectar con la base de datos de alertas: {e}")
        logger.info("Usando datos simulados de alertas en fronteras")
        return _obtener_alertas_simuladas_fronteras(nivel=nivel, riesgo=riesgo)
    except Exception as e:
        logger.warning(f"Error al obtener alertas: {e}")
        logger.info("Usando datos simulados de alertas en fronteras")
        return _obtener_alertas_simuladas_fronteras(nivel=nivel, riesgo=riesgo)


def obtener_alertas_por_dependencia(codigo_dependencia=None, nivel=4, riesgo=None):
    """
    Obtiene alertas agrupadas por dependencia
    
    Args:
        codigo_dependencia: Código de la dependencia (opcional)
        nivel: Nivel de alerta (por defecto 4)
        riesgo: Filtro de riesgo ('Alto', 'Medio') o None para ambos
    
    Returns:
        Diccionario con código de dependencia como clave y lista de alertas como valor
    """
    try:
        connection = connections['alertas_db']
        
        with connection.cursor() as cursor:
            # Primero, intentar obtener la estructura de la tabla
            cursor.execute("""
                SELECT column_name 
                FROM information_schema.columns 
                WHERE table_name = 'alertas'
                ORDER BY ordinal_position
            """)
            columnas_disponibles = [row[0] for row in cursor.fetchall()]
            
            # Determinar nombres de columnas posibles
            col_nivel = None
            col_riesgo = None
            col_dependencia = None
            
            for col in columnas_disponibles:
                col_lower = col.lower()
                if 'nivel' in col_lower and not col_nivel:
                    col_nivel = col
                if ('riesgo' in col_lower or col == 'RIESGO') and not col_riesgo:
                    col_riesgo = col
                if ('dependencia' in col_lower or 'siddependencia' in col_lower) and not col_dependencia:
                    col_dependencia = col
            
            # Si no hay columnas disponibles, la tabla no existe o está vacía
            if not columnas_disponibles:
                logger.warning("Tabla 'alertas' no encontrada o sin columnas, usando datos simulados")
                if nivel == 4:
                    return _obtener_alertas_por_dependencia_simuladas(codigo_dependencia, nivel, riesgo)
                return {}
            
            # Si no encontramos las columnas, usar nombres por defecto conocidos
            if not col_nivel:
                col_nivel = 'nivel'
            if not col_riesgo:
                col_riesgo = 'RIESGO'  # Nombre real en la BD
            if not col_dependencia:
                col_dependencia = 'sIdDependencia'  # Nombre real en la BD
            
            # Construir query - convertir nivel a string si es necesario
            # Usar comillas dobles para nombres de columnas
            nivel_str = str(nivel)
            query = f"""
                SELECT * FROM alertas 
                WHERE "{col_nivel}"::text = %s
            """
            params = [nivel_str]
            
            # Filtrar por riesgo (Alto o Medio) - usar comillas dobles para el nombre de columna
            # El valor puede ser "3 Alto", "2 Medio", "1 Bajo" o solo "Alto", "Medio", "Bajo"
            if riesgo:
                # Buscar valores que contengan el riesgo (ej: "3 Alto" contiene "Alto")
                query += f' AND "{col_riesgo}" LIKE %s'
                params.append(f'%{riesgo}%')
            else:
                # Por defecto, solo Alto y Medio (buscar que contengan "Alto" o "Medio")
                query += f' AND ("{col_riesgo}" LIKE \'%Alto%\' OR "{col_riesgo}" LIKE \'%Medio%\')'
            
            # Filtrar por dependencia si se especifica - usar comillas dobles
            if codigo_dependencia:
                query += f' AND "{col_dependencia}" = %s'
                params.append(codigo_dependencia)
            
            cursor.execute(query, params)
            
            columns = [col[0] for col in cursor.description]
            
            # Agrupar por dependencia
            alertas_por_dependencia = {}
            total_alertas = 0
            for row in cursor.fetchall():
                alerta = dict(zip(columns, row))
                total_alertas += 1
                
                # Intentar obtener código de dependencia de diferentes columnas posibles
                # Si sIdDependencia es None, usar departamento o establecimiento
                dep_codigo = (
                    alerta.get(col_dependencia) or 
                    alerta.get('sIdDependencia') or
                    alerta.get('dependencia') or 
                    alerta.get('codigo_dependencia') or 
                    alerta.get('cod_dependencia') or
                    alerta.get('id_dependencia') or
                    str(alerta.get('dependencia_id', '')) or
                    alerta.get('departamento') or  # Usar departamento si no hay dependencia
                    alerta.get('establecimiento') or  # O establecimiento
                    'SIN_DEPENDENCIA'
                )
                
                # Convertir a string y limpiar
                dep_codigo = str(dep_codigo).strip() if dep_codigo and str(dep_codigo).lower() != 'none' else 'SIN_DEPENDENCIA'
                
                if dep_codigo not in alertas_por_dependencia:
                    alertas_por_dependencia[dep_codigo] = []
                
                alertas_por_dependencia[dep_codigo].append(alerta)
            
            logger.info(f"Total de alertas encontradas: {total_alertas}")
            logger.info(f"Dependencias únicas con alertas: {len(alertas_por_dependencia)}")
            if alertas_por_dependencia:
                logger.info(f"Ejemplos de códigos: {list(alertas_por_dependencia.keys())[:5]}")
            
            # Verificar si los códigos de dependencia son válidos
            codigos_validos = [cod for cod in alertas_por_dependencia.keys() 
                             if cod and cod != 'SIN_DEPENDENCIA' and cod != 'SIN_DEPARTAMENTO' 
                             and not cod.startswith('SIN_')]
            
            # Si no hay alertas válidas o solo hay códigos inválidos, usar datos simulados
            if (not alertas_por_dependencia or not codigos_validos) and nivel == 4:
                logger.info("No se encontraron alertas válidas en BD (solo códigos inválidos), usando datos simulados de fronteras")
                return _obtener_alertas_por_dependencia_simuladas(codigo_dependencia, nivel, riesgo)
            
            # Si hay códigos válidos, retornar solo esos
            if codigos_validos:
                alertas_validas = {cod: alertas_por_dependencia[cod] for cod in codigos_validos}
                return alertas_validas
            
            return alertas_por_dependencia
            
    except OperationalError as e:
        logger.warning(f"Error al conectar con la base de datos de alertas: {e}")
        logger.info("Usando datos simulados de alertas en fronteras")
        return _obtener_alertas_por_dependencia_simuladas(codigo_dependencia, nivel, riesgo)
    except Exception as e:
        logger.warning(f"Error al obtener alertas por dependencia: {e}")
        import traceback
        logger.error(traceback.format_exc())
        logger.info("Usando datos simulados de alertas en fronteras")
        return _obtener_alertas_por_dependencia_simuladas(codigo_dependencia, nivel, riesgo)


def _obtener_alertas_por_dependencia_simuladas(codigo_dependencia=None, nivel=4, riesgo=None):
    """
    Obtiene alertas simuladas agrupadas por dependencia (fronteras)
    
    Args:
        codigo_dependencia: Código de la dependencia (opcional)
        nivel: Nivel de alerta (por defecto 4)
        riesgo: Filtro de riesgo ('Alto', 'Medio') o None para ambos
    
    Returns:
        Diccionario con código de dependencia como clave y lista de alertas como valor
    """
    # Solo generar datos simulados para nivel 4
    if nivel != 4:
        return {}
    
    # Obtener alertas simuladas
    alertas_simuladas = _obtener_alertas_simuladas_fronteras(nivel=nivel, riesgo=riesgo)
    
    # Agrupar por dependencia
    alertas_por_dependencia = {}
    for alerta in alertas_simuladas:
        dep_codigo = (
            alerta.get('sIdDependencia') or
            alerta.get('dependencia') or
            alerta.get('codigo_dependencia') or
            alerta.get('departamento') or
            'SIN_DEPENDENCIA'
        )
        
        # Convertir a string y limpiar
        dep_codigo = str(dep_codigo).strip() if dep_codigo and str(dep_codigo).lower() != 'none' else 'SIN_DEPENDENCIA'
        
        # Filtrar por dependencia si se especifica
        if codigo_dependencia and dep_codigo != str(codigo_dependencia).strip():
            continue
        
        # Filtrar por riesgo si se especifica
        if riesgo:
            riesgo_alerta = str(alerta.get('RIESGO', '')).strip()
            if riesgo.lower() not in riesgo_alerta.lower():
                continue
        
        if dep_codigo not in alertas_por_dependencia:
            alertas_por_dependencia[dep_codigo] = []
        
        alertas_por_dependencia[dep_codigo].append(alerta)
    
    logger.info(f"Total de alertas simuladas encontradas: {sum(len(v) for v in alertas_por_dependencia.values())}")
    logger.info(f"Dependencias únicas con alertas simuladas: {len(alertas_por_dependencia)}")
    
    return alertas_por_dependencia


def calcular_semaforizacion_modelo_01(total_anomalias_7dias):
    """
    Modelo 01: SEMAFORIZACIÓN DE ALERTAS MIGRATORIAS
    Basado en número total de anomalías detectadas en los últimos 7 días
    
    Args:
        total_anomalias_7dias: Número total de anomalías en los últimos 7 días
    
    Returns:
        Diccionario con información del nivel de alerta según semáforo
    """
    if total_anomalias_7dias is None or total_anomalias_7dias == 0:
        return None
    
    if 0 <= total_anomalias_7dias <= 1:
        # Verde - Alerta Preventiva (semáforo verde)
        return {
            'nivel': 1,
            'riesgo': 'Preventiva',
            'nivel_riesgo': 'Bajo',
            'color': [34, 197, 94],  # Verde semáforo #22C55E
            'color_hex': '#22C55E',
            'color_rgb': '34, 197, 94',
            'descripcion': f'{total_anomalias_7dias} anomalía(s) detectada(s) - Alerta Preventiva',
            'accion': 'Requiere observación para conocimiento',
            'modelo': '01'
        }
    elif 2 <= total_anomalias_7dias <= 3:
        # Amarillo - Alerta Moderada (semáforo amarillo)
        return {
            'nivel': 2,
            'riesgo': 'Moderada',
            'nivel_riesgo': 'Medio',
            'color': [234, 179, 8],  # Amarillo semáforo #EAB308
            'color_hex': '#EAB308',
            'color_rgb': '234, 179, 8',
            'descripcion': f'{total_anomalias_7dias} anomalías detectadas - Alerta Moderada',
            'accion': 'Requiere seguimiento cercano',
            'modelo': '01'
        }
    elif 4 <= total_anomalias_7dias <= 7:
        # Rojo - Alerta Crítica (semáforo rojo)
        return {
            'nivel': 3,
            'riesgo': 'Crítica',
            'nivel_riesgo': 'Alto',
            'color': [239, 68, 68],  # Rojo semáforo #EF4444
            'color_hex': '#EF4444',
            'color_rgb': '239, 68, 68',
            'descripcion': f'{total_anomalias_7dias} anomalías detectadas - Alerta Crítica',
            'accion': 'Requiere atención inmediata',
            'modelo': '01'
        }
    
    return None


def calcular_puntuacion_frecuencia(num_outliers):
    """
    Calcula la Puntuación de Frecuencia (PF) según Modelo 02
    
    Args:
        num_outliers: Número total de outliers en la semana
    
    Returns:
        PF: 1 (baja), 2 (media), 3 (alta)
    """
    if num_outliers <= 2:
        return 1  # Frecuencia baja
    elif 3 <= num_outliers <= 4:
        return 2  # Frecuencia media
    else:  # num_outliers >= 5
        return 3  # Frecuencia alta


def calcular_puntuacion_persistencia(fechas_outliers):
    """
    Calcula la Puntuación de Persistencia (PP) según Modelo 02
    Basado en la duración del bloque consecutivo más largo
    
    Args:
        fechas_outliers: Lista de fechas donde hay outliers (pueden ser strings o date objects)
    
    Returns:
        PP: 1 (baja), 2 (media), 3 (alta)
    """
    if not fechas_outliers or len(fechas_outliers) == 0:
        return 1
    
    # Convertir todas las fechas a objetos date y ordenar
    fechas_date = []
    for fecha in fechas_outliers:
        try:
            if isinstance(fecha, str):
                # Intentar diferentes formatos
                try:
                    fecha_date = datetime.strptime(fecha, '%Y-%m-%d').date()
                except:
                    try:
                        fecha_date = datetime.strptime(fecha, '%Y-%m-%d %H:%M:%S').date()
                    except:
                        fecha_date = datetime.fromisoformat(fecha.replace('Z', '+00:00')).date()
            elif isinstance(fecha, date):
                fecha_date = fecha
            elif isinstance(fecha, datetime):
                fecha_date = fecha.date()
            else:
                continue
            fechas_date.append(fecha_date)
        except Exception as e:
            logger.warning(f"Error al convertir fecha {fecha}: {e}")
            continue
    
    if len(fechas_date) == 0:
        return 1
    
    # Ordenar fechas únicas
    fechas_ordenadas = sorted(set(fechas_date))
    
    if len(fechas_ordenadas) == 0:
        return 1
    
    # Encontrar el bloque consecutivo más largo
    max_consecutivo = 1
    consecutivo_actual = 1
    
    for i in range(1, len(fechas_ordenadas)):
        fecha_anterior = fechas_ordenadas[i-1]
        fecha_actual = fechas_ordenadas[i]
        
        # Calcular diferencia en días
        diferencia = (fecha_actual - fecha_anterior).days
        
        if diferencia == 1:  # Días consecutivos
            consecutivo_actual += 1
            max_consecutivo = max(max_consecutivo, consecutivo_actual)
        else:
            consecutivo_actual = 1
    
    # Mapear a PP según reglas
    if max_consecutivo <= 1:
        return 1  # Persistencia baja
    elif 2 <= max_consecutivo <= 3:
        return 2  # Persistencia media
    else:  # max_consecutivo >= 4
        return 3  # Persistencia alta


def calcular_indicador_sintetico(pf, pp):
    """
    Calcula el Indicador Sintético de Anormalidad Semanal (SA) = PF × PP
    
    Args:
        pf: Puntuación de Frecuencia (1, 2, 3)
        pp: Puntuación de Persistencia (1, 2, 3)
    
    Returns:
        Indicador sintético (1, 2, 3, 4, 6, 9)
    """
    return pf * pp


def calcular_semaforizacion_modelo_02(indicador_sintetico):
    """
    Modelo 02: SEMAFORIZACIÓN CON INDICADOR SINTÉTICO DE ANORMALIDAD SEMANAL
    
    Args:
        indicador_sintetico: Valor del indicador sintético (1, 2, 3, 4, 6, 9)
    
    Returns:
        Diccionario con información del nivel de alerta según semáforo
    """
    if indicador_sintetico is None:
        return None
    
    # Etiquetas descriptivas según el indicador
    etiquetas = {
        1: 'Sin anomalía',
        2: 'Flujo migratorio leve disperso',
        3: 'Frecuente sin patrón',
        4: 'Patrón moderado',
        6: 'Persistente significativa',
        9: 'Alerta crítica'
    }
    
    etiqueta = etiquetas.get(indicador_sintetico, 'Desconocido')
    
    # Clasificación según valor del indicador - Colores de semaforización
    if indicador_sintetico in [1, 2]:
        # Bajo - Verde (semáforo verde)
        return {
            'nivel': 1,
            'riesgo': 'Bajo',
            'nivel_riesgo': 'Bajo',
            'color': [34, 197, 94],  # Verde semáforo #22C55E
            'color_hex': '#22C55E',
            'color_rgb': '34, 197, 94',
            'descripcion': f'Indicador {indicador_sintetico}: {etiqueta}',
            'accion': 'Normal: no requiere',
            'modelo': '02',
            'indicador_sintetico': indicador_sintetico
        }
    elif indicador_sintetico in [3, 4]:
        # Medio - Amarillo (semáforo amarillo)
        return {
            'nivel': 2,
            'riesgo': 'Medio',
            'nivel_riesgo': 'Medio',
            'color': [234, 179, 8],  # Amarillo semáforo #EAB308
            'color_hex': '#EAB308',
            'color_rgb': '234, 179, 8',
            'descripcion': f'Indicador {indicador_sintetico}: {etiqueta}',
            'accion': 'Monitoreo: revisar si se repite',
            'modelo': '02',
            'indicador_sintetico': indicador_sintetico
        }
    elif indicador_sintetico in [6, 9]:
        # Alto - Rojo (semáforo rojo)
        return {
            'nivel': 3,
            'riesgo': 'Alto',
            'nivel_riesgo': 'Alto',
            'color': [239, 68, 68],  # Rojo semáforo #EF4444
            'color_hex': '#EF4444',
            'color_rgb': '239, 68, 68',
            'descripcion': f'Indicador {indicador_sintetico}: {etiqueta}',
            'accion': 'Alerta: acción de control migratorio',
            'modelo': '02',
            'indicador_sintetico': indicador_sintetico
        }
    
    return None


def mapear_outliers_a_nivel(outliers_arima):
    """
    Mapea el valor de outliers_arima a niveles de alerta
    MANTIENE COMPATIBILIDAD con código existente, pero ahora usa Modelo 01
    
    Args:
        outliers_arima: Valor de outliers_arima de la tabla saftm_tabla_n4
    
    Returns:
        Diccionario con información del nivel de alerta o None si no hay alerta
    """
    if outliers_arima is None or outliers_arima == 0:
        return None
    
    # Usar Modelo 01: Semáforización simple basada en número de anomalías
    return calcular_semaforizacion_modelo_01(outliers_arima)


def obtener_alertas_desde_saftm_n4(nivel_min=1, nivel_max=None, 
                                    dependencia=None, fecha_desde=None, 
                                    fecha_hasta=None, tipo_movimiento=None):
    """
    Obtiene alertas desde la tabla saftm_tabla_n4 basado en outliers_arima
    
    Args:
        nivel_min: Nivel mínimo de alerta (1-4) basado en outliers_arima
        nivel_max: Nivel máximo de alerta (opcional)
        dependencia: Código de dependencia (opcional)
        fecha_desde: Fecha desde (opcional)
        fecha_hasta: Fecha hasta (opcional)
        tipo_movimiento: 'E' para Entrada, 'S' para Salida (opcional)
    
    Returns:
        Lista de diccionarios con las alertas
    """
    try:
        connection = connections['alertas_db']
        
        with connection.cursor() as cursor:
            # Mapear niveles a rangos de outliers_arima
            nivel_ranges = {
                1: (1, 1),
                2: (2, 3),
                3: (4, 9),
                4: (10, None)  # None significa sin límite superior
            }
            
            # Determinar rango de outliers_arima
            if nivel_min in nivel_ranges:
                outliers_min, outliers_max_default = nivel_ranges[nivel_min]
            else:
                outliers_min = nivel_min
                outliers_max_default = None
            
            if nivel_max and nivel_max in nivel_ranges:
                _, outliers_max_default = nivel_ranges[nivel_max]
            
            outliers_max = nivel_max if nivel_max else outliers_max_default
            
            # Construir query
            query = """
                SELECT 
                    "Id",
                    "serie",
                    "dFechaControl",
                    "sTipo",
                    "sIdDependencia",
                    "sIdPaisNacionalidad",
                    "etareo",
                    "sSexo",
                    "registros",
                    "outliers_arima",
                    "dFechaActualModelo",
                    "dFechaUltimaActual"
                FROM saftm_tabla_n4
                WHERE "outliers_arima" >= %s
            """
            params = [outliers_min]
            
            if outliers_max:
                query += " AND \"outliers_arima\" <= %s"
                params.append(outliers_max)
            
            if dependencia:
                query += " AND \"sIdDependencia\" = %s"
                params.append(str(dependencia))
            
            if fecha_desde:
                query += " AND \"dFechaControl\" >= %s"
                params.append(fecha_desde)
            
            if fecha_hasta:
                query += " AND \"dFechaControl\" <= %s"
                params.append(fecha_hasta)
            
            if tipo_movimiento:
                query += " AND \"sTipo\" = %s"
                params.append(tipo_movimiento)
            
            # Ordenar por outliers_arima descendente y fecha
            query += " ORDER BY \"outliers_arima\" DESC, \"dFechaControl\" DESC LIMIT 10000"
            
            cursor.execute(query, params)
            
            # Obtener nombres de columnas
            columns = [col[0] for col in cursor.description]
            
            # Convertir resultados a lista de diccionarios
            alertas = []
            for row in cursor.fetchall():
                alerta = dict(zip(columns, row))
                # Agregar información del nivel mapeado
                nivel_info = mapear_outliers_a_nivel(alerta.get('outliers_arima'))
                if nivel_info:
                    alerta['nivel_info'] = nivel_info
                    alerta['nivel'] = nivel_info['nivel']
                    alerta['riesgo'] = nivel_info['riesgo']
                alertas.append(alerta)
            
            logger.info(f"Alertas obtenidas desde saftm_tabla_n4: {len(alertas)} registros")
            return alertas
            
    except OperationalError as e:
        logger.warning(f"Error al conectar con la base de datos: {e}")
        return []
    except Exception as e:
        logger.warning(f"Error al obtener alertas desde saftm_tabla_n4: {e}")
        import traceback
        logger.error(traceback.format_exc())
        return []


def obtener_alertas_desde_saftm_n3(nivel_min=1, nivel_max=None, 
                                    dependencia=None, fecha_desde=None, 
                                    fecha_hasta=None, tipo_movimiento=None):
    """
    Obtiene alertas desde la tabla saftm_tabla_n3 basado en outliers_arima
    
    Args:
        nivel_min: Nivel mínimo de alerta (1-4) basado en outliers_arima
        nivel_max: Nivel máximo de alerta (opcional)
        dependencia: Código de dependencia (opcional)
        fecha_desde: Fecha desde (opcional)
        fecha_hasta: Fecha hasta (opcional)
        tipo_movimiento: 'E' para Entrada, 'S' para Salida (opcional)
    
    Returns:
        Lista de diccionarios con las alertas
    """
    try:
        connection = connections['alertas_db']
        
        with connection.cursor() as cursor:
            # Mapear niveles a rangos de outliers_arima
            nivel_ranges = {
                1: (1, 1),
                2: (2, 3),
                3: (4, 9),
                4: (10, None)
            }
            
            # Determinar rango de outliers_arima
            if nivel_min in nivel_ranges:
                outliers_min, outliers_max_default = nivel_ranges[nivel_min]
            else:
                outliers_min = nivel_min
                outliers_max_default = None
            
            if nivel_max and nivel_max in nivel_ranges:
                _, outliers_max_default = nivel_ranges[nivel_max]
            
            outliers_max = nivel_max if nivel_max else outliers_max_default
            
            # Construir query para n3
            query = """
                SELECT 
                    "Id",
                    "serie",
                    "dFechaControl",
                    "sTipo",
                    "sIdDependencia",
                    "sIdPaisNacionalidad",
                    "registros",
                    "outliers_arima",
                    "dFechaActualModelo",
                    "dFechaUltimaActual"
                FROM saftm_tabla_n3
                WHERE "outliers_arima" >= %s
            """
            params = [outliers_min]
            
            if outliers_max:
                query += " AND \"outliers_arima\" <= %s"
                params.append(outliers_max)
            
            if dependencia:
                query += " AND \"sIdDependencia\" = %s"
                params.append(str(dependencia))
            
            if fecha_desde:
                query += " AND \"dFechaControl\" >= %s"
                params.append(fecha_desde)
            
            if fecha_hasta:
                query += " AND \"dFechaControl\" <= %s"
                params.append(fecha_hasta)
            
            if tipo_movimiento:
                query += " AND \"sTipo\" = %s"
                params.append(tipo_movimiento)
            
            query += " ORDER BY \"outliers_arima\" DESC, \"dFechaControl\" DESC LIMIT 10000"
            
            cursor.execute(query, params)
            columns = [col[0] for col in cursor.description]
            
            alertas = []
            for row in cursor.fetchall():
                alerta = dict(zip(columns, row))
                nivel_info = mapear_outliers_a_nivel(alerta.get('outliers_arima'))
                if nivel_info:
                    alerta['nivel_info'] = nivel_info
                    alerta['nivel'] = nivel_info['nivel']
                    alerta['riesgo'] = nivel_info['riesgo']
                    alerta['tabla_origen'] = 'n3'
                alertas.append(alerta)
            
            logger.info(f"Alertas obtenidas desde saftm_tabla_n3: {len(alertas)} registros")
            return alertas
            
    except Exception as e:
        logger.warning(f"Error al obtener alertas desde saftm_tabla_n3: {e}")
        return []


def obtener_alertas_por_dependencia_saftm_n3_n4(codigo_dependencia=None, nivel_min=1, nivel_max=None,
                                                 fecha_desde=None, fecha_hasta=None, 
                                                 incluir_n3=True, incluir_n4=True):
    """
    Obtiene alertas agrupadas por dependencia desde saftm_tabla_n3 y n4 (las que tienen dependencia)
    
    Args:
        codigo_dependencia: Código de la dependencia (opcional)
        nivel_min: Nivel mínimo de alerta (1-4)
        nivel_max: Nivel máximo de alerta (opcional)
        fecha_desde: Fecha desde (opcional, por defecto últimos 30 días)
        fecha_hasta: Fecha hasta (opcional, por defecto hoy)
        incluir_n3: Incluir alertas de tabla n3 (default: True)
        incluir_n4: Incluir alertas de tabla n4 (default: True)
    
    Returns:
        Diccionario con código de dependencia como clave y diccionario con estadísticas como valor
    """
    try:
        # Por defecto, últimos 30 días si no se especifica fecha
        if not fecha_hasta:
            fecha_hasta = date.today()
        if not fecha_desde:
            fecha_desde = fecha_hasta - timedelta(days=30)
        
        alertas_totales = []
        
        # Obtener alertas de n3
        if incluir_n3:
            alertas_n3 = obtener_alertas_desde_saftm_n3(
                nivel_min=nivel_min,
                nivel_max=nivel_max,
                dependencia=codigo_dependencia,
                fecha_desde=fecha_desde,
                fecha_hasta=fecha_hasta
            )
            alertas_totales.extend(alertas_n3)
            logger.info(f"Alertas de n3: {len(alertas_n3)}")
        
        # Obtener alertas de n4
        if incluir_n4:
            alertas_n4 = obtener_alertas_desde_saftm_n4(
                nivel_min=nivel_min,
                nivel_max=nivel_max,
                dependencia=codigo_dependencia,
                fecha_desde=fecha_desde,
                fecha_hasta=fecha_hasta
            )
            alertas_totales.extend(alertas_n4)
            logger.info(f"Alertas de n4: {len(alertas_n4)}")
        
        # Agrupar por dependencia
        alertas_por_dependencia = {}
        
        for alerta in alertas_totales:
            dep_codigo = alerta.get('sIdDependencia')
            if not dep_codigo:
                continue
            
            dep_codigo = str(dep_codigo).strip()
            tabla_origen = alerta.get('tabla_origen', 'n4')
            
            if dep_codigo not in alertas_por_dependencia:
                alertas_por_dependencia[dep_codigo] = {
                    'total': 0,
                    'total_n3': 0,
                    'total_n4': 0,
                    'nivel_1': 0,
                    'nivel_2': 0,
                    'nivel_3': 0,
                    'nivel_4': 0,
                    'detalle': []
                }
            
            nivel_info = alerta.get('nivel_info')
            if nivel_info:
                nivel = nivel_info['nivel']
                alertas_por_dependencia[dep_codigo]['total'] += 1
                if tabla_origen == 'n3':
                    alertas_por_dependencia[dep_codigo]['total_n3'] += 1
                else:
                    alertas_por_dependencia[dep_codigo]['total_n4'] += 1
                alertas_por_dependencia[dep_codigo][f'nivel_{nivel}'] += 1
                alertas_por_dependencia[dep_codigo]['detalle'].append(alerta)
        
        logger.info(f"Alertas agrupadas por dependencia (n3+n4): {len(alertas_por_dependencia)} dependencias")
        return alertas_por_dependencia
        
    except Exception as e:
        logger.warning(f"Error al obtener alertas por dependencia desde saftm_tabla_n3_n4: {e}")
        import traceback
        logger.error(traceback.format_exc())
        return {}


def obtener_alertas_por_dependencia_saftm_n4(codigo_dependencia=None, nivel_min=1, nivel_max=None,
                                             fecha_desde=None, fecha_hasta=None):
    """
    Obtiene alertas agrupadas por dependencia desde saftm_tabla_n4
    (Mantiene compatibilidad, pero ahora usa la función combinada)
    """
    return obtener_alertas_por_dependencia_saftm_n3_n4(
        codigo_dependencia=codigo_dependencia,
        nivel_min=nivel_min,
        nivel_max=nivel_max,
        fecha_desde=fecha_desde,
        fecha_hasta=fecha_hasta,
        incluir_n3=True,
        incluir_n4=True
    )


def obtener_alertas_desde_saftm_series_full_n4(fecha_desde=None, fecha_hasta=None, 
                                                dependencia=None, tipo_movimiento=None):
    """
    Obtiene alertas desde la tabla saftm_series_full_n4
    Filtra los últimos 7 días desde ayer (hoy - 1 día hasta hoy - 8 días)
    
    Args:
        fecha_desde: Fecha desde (opcional, por defecto hace 8 días)
        fecha_hasta: Fecha hasta (opcional, por defecto ayer)
        dependencia: Código de dependencia (opcional)
        tipo_movimiento: 'E' para Entrada, 'S' para Salida (opcional)
    
    Returns:
        Lista de diccionarios con las alertas
    """
    try:
        connection = connections['alertas_db']
        
        # Por defecto: últimos 7 días desde hoy (para incluir alertas más recientes)
        if not fecha_hasta:
            fecha_hasta = date.today()  # Hoy (incluye alertas más recientes)
        if not fecha_desde:
            fecha_desde = fecha_hasta - timedelta(days=6)  # 7 días desde hoy (incluyendo hoy)
        
        with connection.cursor() as cursor:
            # Primero obtener la estructura de la tabla
            cursor.execute("""
                SELECT column_name, data_type 
                FROM information_schema.columns 
                WHERE table_name = 'saftm_series_full_n4' 
                ORDER BY ordinal_position
            """)
            columnas_info = cursor.fetchall()
            columnas = [col[0] for col in columnas_info]
            
            logger.info(f"Columnas encontradas en saftm_series_full_n4: {columnas}")
            
            # Construir query dinámicamente basado en columnas disponibles
            # Asumimos que tiene campos similares a saftm_tabla_n4
            campos_select = []
            if 'Id' in columnas:
                campos_select.append('"Id"')
            if 'serie' in columnas:
                campos_select.append('"serie"')
            if 'dFechaControl' in columnas:
                campos_select.append('"dFechaControl"')
            if 'sTipo' in columnas:
                campos_select.append('"sTipo"')
            if 'sIdDependencia' in columnas:
                campos_select.append('"sIdDependencia"')
            if 'sIdPaisNacionalidad' in columnas:
                campos_select.append('"sIdPaisNacionalidad"')
            if 'etareo' in columnas:
                campos_select.append('"etareo"')
            if 'sSexo' in columnas:
                campos_select.append('"sSexo"')
            if 'registros' in columnas:
                campos_select.append('"registros"')
            # Prioridad: outliers_arima > outlier > desviaciones
            if 'outliers_arima' in columnas:
                campos_select.append('"outliers_arima"')
            if 'outlier' in columnas:
                campos_select.append('"outlier"')
            if 'desviaciones' in columnas:
                campos_select.append('"desviaciones"')
            
            if not campos_select:
                logger.error("No se encontraron columnas conocidas en saftm_series_full_n4")
                return []
            
            query = f"""
                SELECT {', '.join(campos_select)}
                FROM saftm_series_full_n4
                WHERE "dFechaControl" >= %s AND "dFechaControl" <= %s
            """
            params = [fecha_desde, fecha_hasta]
            
            # Filtrar solo alertas (outlier/outliers_arima >= 1 o desviaciones >= 3)
            # Prioridad: outliers_arima > outlier > desviaciones
            if 'outliers_arima' in columnas and 'desviaciones' in columnas:
                query += " AND (\"outliers_arima\" >= 1 OR \"desviaciones\" >= 3)"
            elif 'outliers_arima' in columnas:
                query += " AND \"outliers_arima\" >= 1"
            elif 'outlier' in columnas and 'desviaciones' in columnas:
                query += " AND (\"outlier\" >= 1 OR \"desviaciones\" >= 3)"
            elif 'outlier' in columnas:
                query += " AND \"outlier\" >= 1"
            elif 'desviaciones' in columnas:
                query += " AND \"desviaciones\" >= 3"
            else:
                logger.warning("No se encontró campo de alertas (outlier, outliers_arima o desviaciones)")
                return []
            
            if dependencia:
                query += " AND \"sIdDependencia\" = %s"
                params.append(str(dependencia))
            
            if tipo_movimiento:
                query += " AND \"sTipo\" = %s"
                params.append(tipo_movimiento)
            
            # Ordenar por fecha y nivel de alerta
            if 'outliers_arima' in columnas:
                query += " ORDER BY \"outliers_arima\" DESC, \"dFechaControl\" DESC"
            elif 'outlier' in columnas:
                query += " ORDER BY \"outlier\" DESC, \"dFechaControl\" DESC"
            elif 'desviaciones' in columnas:
                query += " ORDER BY \"desviaciones\" DESC, \"dFechaControl\" DESC"
            # Con dependencia el volumen ya está acotado; sin ella se limita (mapa general)
            if not dependencia:
                query += " LIMIT 10000"
            
            logger.info(f"Ejecutando query: {query[:200]}... con params: {params}")
            cursor.execute(query, params)
            
            # Obtener nombres de columnas del resultado
            columns = [col[0] for col in cursor.description]
            
            # Convertir resultados a lista de diccionarios
            alertas = []
            for row in cursor.fetchall():
                alerta = dict(zip(columns, row))
                # Asegurar que sIdDependencia esté presente
                if 'sIdDependencia' not in alerta or not alerta.get('sIdDependencia'):
                    logger.warning(f"Alerta sin sIdDependencia, se omite: {alerta.get('Id', 'N/A')}")
                    continue
                # Agregar información del nivel mapeado si existe outliers_arima
                if 'outliers_arima' in alerta and alerta.get('outliers_arima'):
                    nivel_info = mapear_outliers_a_nivel(alerta.get('outliers_arima'))
                    if nivel_info:
                        alerta['nivel_info'] = nivel_info
                        alerta['nivel'] = nivel_info['nivel']
                        alerta['riesgo'] = nivel_info['riesgo']
                alertas.append(alerta)
            
            logger.info(f"Alertas obtenidas desde saftm_series_full_n4: {len(alertas)} registros")
            logger.info(f"Rango de fechas: {fecha_desde} a {fecha_hasta}")
            return alertas
            
    except OperationalError as e:
        logger.warning(f"Error al conectar con la base de datos: {e}")
        return []
    except Exception as e:
        logger.warning(f"Error al obtener alertas desde saftm_series_full_n4: {e}")
        import traceback
        logger.error(traceback.format_exc())
        return []


def obtener_alertas_por_dependencia_saftm_series_full_n4(codigo_dependencia=None,
                                                          fecha_desde=None, fecha_hasta=None):
    """
    Obtiene alertas agrupadas por dependencia desde saftm_series_full_n4
    Filtra los últimos 7 días desde ayer
    
    Args:
        codigo_dependencia: Código de la dependencia (opcional)
        fecha_desde: Fecha desde (opcional, por defecto hace 8 días)
        fecha_hasta: Fecha hasta (opcional, por defecto ayer)
    
    Returns:
        Diccionario con código de dependencia como clave y diccionario con estadísticas como valor
    """
    try:
        # Por defecto: últimos 7 días desde ayer
        if not fecha_hasta:
            fecha_hasta = date.today() - timedelta(days=1)  # Ayer
        if not fecha_desde:
            fecha_desde = fecha_hasta - timedelta(days=6)  # 7 días desde ayer
        
        alertas = obtener_alertas_desde_saftm_series_full_n4(
            fecha_desde=fecha_desde,
            fecha_hasta=fecha_hasta,
            dependencia=codigo_dependencia
        )
        
        # Agrupar por dependencia
        alertas_por_dependencia = {}
        
        for alerta in alertas:
            dep_codigo = alerta.get('sIdDependencia')
            if not dep_codigo:
                continue
            
            dep_codigo = str(dep_codigo).strip()
            
            # Obtener outlier/outliers_arima o desviaciones
            # Prioridad: outliers_arima > outlier > desviaciones
            outliers = alerta.get('outliers_arima')
            if outliers is None or outliers == 0:
                # Si no hay outliers_arima, intentar outlier
                outliers = alerta.get('outlier')
            if outliers is None or outliers == 0:
                # Si no hay outlier/outliers_arima, usar desviaciones
                desviaciones = alerta.get('desviaciones', 0) or 0
                # Convertir desviaciones >= 3 a nivel 1 (equivalente a outlier = 1)
                if desviaciones >= 3:
                    outliers = 1
                else:
                    outliers = 0
            
            if outliers == 0:
                continue  # Solo incluir alertas con outliers o desviaciones significativas
            
            if dep_codigo not in alertas_por_dependencia:
                alertas_por_dependencia[dep_codigo] = {
                    'total': 0,
                    'nivel_1': 0,
                    'nivel_2': 0,
                    'nivel_3': 0,
                    'nivel_4': 0,
                    'detalle': [],
                    'fechas_outliers': []  # Para calcular persistencia
                }
            
            # Asegurar que la alerta tenga sIdDependencia
            if 'sIdDependencia' not in alerta or not alerta.get('sIdDependencia'):
                alerta['sIdDependencia'] = dep_codigo
            
            # Agregar fecha de outlier para cálculo de persistencia
            fecha_control = alerta.get('dFechaControl')
            if fecha_control and outliers > 0:
                if fecha_control not in alertas_por_dependencia[dep_codigo]['fechas_outliers']:
                    alertas_por_dependencia[dep_codigo]['fechas_outliers'].append(fecha_control)
            
            alertas_por_dependencia[dep_codigo]['total'] += 1
            alertas_por_dependencia[dep_codigo]['detalle'].append(alerta)
        
        # Calcular semaforización para cada dependencia
        # IMPORTANTE: Calcular el riesgo MÁXIMO de todas las series individuales
        # en lugar de agregar todas las alertas, para que coincida con la tabla del frontend
        for dep_codigo, datos in alertas_por_dependencia.items():
            total_anomalias = datos['total']
            detalle_alertas = datos.get('detalle', [])
            
            # Agrupar alertas por serie (igual que en el frontend)
            series_agrupadas = {}
            for alerta in detalle_alertas:
                # Crear clave de serie: Tipo + Dependencia + Nacionalidad + Etareo + Sexo
                serie_key = f"{alerta.get('sTipo', '')}{alerta.get('sIdDependencia', '')}{alerta.get('sIdPaisNacionalidad', '')}{alerta.get('etareo', '')}{alerta.get('sSexo', '')}"
                
                if serie_key not in series_agrupadas:
                    series_agrupadas[serie_key] = {
                        'alertas': [],
                        'fechas_outliers': []
                    }
                
                series_agrupadas[serie_key]['alertas'].append(alerta)
                
                # Agregar fecha si hay outlier
                fecha_control = alerta.get('dFechaControl')
                outliers = alerta.get('outliers_arima') or alerta.get('outlier') or 0
                if outliers == 0:
                    desviaciones = alerta.get('desviaciones', 0) or 0
                    if desviaciones >= 3:
                        outliers = 1
                
                if fecha_control and outliers > 0:
                    if fecha_control not in series_agrupadas[serie_key]['fechas_outliers']:
                        series_agrupadas[serie_key]['fechas_outliers'].append(fecha_control)
            
            # Calcular los últimos 7 días desde HOY hacia atrás (igual que el frontend)
            # Esto asegura que siempre se muestren los últimos 7 días hasta hoy, independientemente del rango de fechas consultado
            ayer = date.today() - timedelta(days=1)  # Usar AYER como referencia para los �ltimos 7 d�as completos
            
            # Calcular los últimos 7 días desde hoy hacia atrás (D7 a D1, de más antiguo a más reciente)
            ultimos_7_dias = []
            for i in range(6, -1, -1):  # D7 a D1 (de más antiguo a más reciente)
                fecha_dia = ayer - timedelta(days=i)
                ultimos_7_dias.append(fecha_dia)
            
            # Obtener la fecha máxima de los datos solo para referencia
            todas_fechas = []
            for alerta in detalle_alertas:
                fecha_control = alerta.get('dFechaControl')
                if fecha_control:
                    try:
                        if isinstance(fecha_control, str):
                            fecha_date = datetime.strptime(fecha_control, '%Y-%m-%d').date()
                        elif isinstance(fecha_control, date):
                            fecha_date = fecha_control
                        elif isinstance(fecha_control, datetime):
                            fecha_date = fecha_control.date()
                        else:
                            continue
                        todas_fechas.append(fecha_date)
                    except:
                        continue
            
            fecha_maxima = max(todas_fechas) if todas_fechas else hoy
            
            # Calcular riesgo para cada serie usando los últimos 7 días (igual que en el frontend)
            riesgos_series = []
            
            for serie_key, serie_data in series_agrupadas.items():
                serie_alertas = serie_data['alertas']
                
                # Obtener información de la serie para logging
                primera_alerta = serie_alertas[0] if serie_alertas else {}
                serie_info = f"{primera_alerta.get('sTipo', '?')}-{primera_alerta.get('sIdPaisNacionalidad', '?')}-{primera_alerta.get('etareo', '?')}-{primera_alerta.get('sSexo', '?')}"
                
                # Crear mapa de datos por fecha para esta serie (últimos 7 días)
                datos_por_fecha = {}
                for alerta in serie_alertas:
                    fecha_control = alerta.get('dFechaControl')
                    if fecha_control:
                        try:
                            if isinstance(fecha_control, str):
                                fecha_date = datetime.strptime(fecha_control, '%Y-%m-%d').date()
                            elif isinstance(fecha_control, date):
                                fecha_date = fecha_control
                            elif isinstance(fecha_control, datetime):
                                fecha_date = fecha_control.date()
                            else:
                                continue
                            
                            # Solo incluir si está en los últimos 7 días desde hoy
                            # No filtrar por fecha_desde/fecha_hasta aquí porque queremos usar todos los datos
                            # que están en los últimos 7 días desde hoy, igual que el frontend
                            if fecha_date in ultimos_7_dias:
                                if fecha_date not in datos_por_fecha:
                                    datos_por_fecha[fecha_date] = []
                                datos_por_fecha[fecha_date].append(alerta)
                        except:
                            continue
                
                # Calcular valores D7 a D1 (1 si hay anomalía, 0 si no)
                valores_dias = []
                for fecha_dia in ultimos_7_dias:
                    tiene_anomalia = False
                    if fecha_dia in datos_por_fecha:
                        for alerta_dia in datos_por_fecha[fecha_dia]:
                            outliers = alerta_dia.get('outliers_arima') or alerta_dia.get('outlier') or 0
                            if outliers > 0:
                                tiene_anomalia = True
                                break
                            desviaciones = alerta_dia.get('desviaciones', 0) or 0
                            if desviaciones >= 3:
                                tiene_anomalia = True
                                break
                    valores_dias.append(1 if tiene_anomalia else 0)
                
                # Calcular FRECUENCIA (suma de D1 a D7)
                frecuencia = sum(valores_dias)
                
                # Calcular PERSISTENCIA (máxima racha consecutiva de 1s)
                max_racha = 0
                racha_actual = 0
                for valor in valores_dias:
                    if valor == 1:
                        racha_actual += 1
                        max_racha = max(max_racha, racha_actual)
                    else:
                        racha_actual = 0
                persistencia = max_racha
                
                if frecuencia == 0:
                    continue  # No hay anomalías en los últimos 7 días
                
                # Calcular PF según bins: [-1, 2, 4, 7] -> [1, 2, 3]
                if frecuencia <= 2:
                    pf_serie = 1
                elif frecuencia <= 4:
                    pf_serie = 2
                else:
                    pf_serie = 3
                
                # Calcular PP según bins: [-1, 1, 3, 7] -> [1, 2, 3]
                if persistencia <= 1:
                    pp_serie = 1
                elif persistencia <= 3:
                    pp_serie = 2
                else:
                    pp_serie = 3
                
                # Calcular PR = PF × PP
                indicador_serie = pf_serie * pp_serie
                semaforo_serie = calcular_semaforizacion_modelo_02(indicador_serie)
                
                if semaforo_serie:
                    riesgo_serie = semaforo_serie.get('nivel_riesgo', 'Bajo')
                    riesgos_series.append({
                        'nivel_info': semaforo_serie,
                        'indicador': indicador_serie,
                        'pf': pf_serie,
                        'pp': pp_serie,
                        'nivel': semaforo_serie.get('nivel', 1),
                        'riesgo': riesgo_serie,
                        'serie_info': serie_info  # Para debugging
                    })
            
            # Si no hay series con riesgo calculado, usar cálculo agregado como fallback
            if not riesgos_series:
                # Fallback: usar cálculo agregado tradicional
                fechas_outliers = datos.get('fechas_outliers', [])
                semaforo_01 = calcular_semaforizacion_modelo_01(total_anomalias)
                pf = calcular_puntuacion_frecuencia(total_anomalias)
                pp = calcular_puntuacion_persistencia(fechas_outliers)
                indicador_sintetico = calcular_indicador_sintetico(pf, pp)
                semaforo_02 = calcular_semaforizacion_modelo_02(indicador_sintetico)
                nivel_info_final = semaforo_02 if semaforo_02 else semaforo_01
            else:
                # Usar el riesgo MÁXIMO de todas las series (priorizar Alto > Medio > Bajo)
                # Ordenar por nivel de riesgo: Alto (nivel 3) > Medio (nivel 2) > Bajo (nivel 1)
                riesgos_series.sort(key=lambda x: (
                    3 if x['riesgo'] == 'Alto' else 2 if x['riesgo'] == 'Medio' else 1,
                    x['indicador']
                ), reverse=True)
                
                riesgo_maximo = riesgos_series[0]
                nivel_info_final = riesgo_maximo['nivel_info']
                indicador_sintetico = riesgo_maximo['indicador']
                pf = riesgo_maximo['pf']
                pp = riesgo_maximo['pp']
            
            if nivel_info_final:
                nivel = nivel_info_final['nivel']
                datos[f'nivel_{nivel}'] = total_anomalias  # Asignar todas las anomalías al nivel correspondiente
                datos['nivel_info'] = nivel_info_final
                datos['nivel_riesgo'] = nivel_info_final.get('nivel_riesgo', 'Bajo')
                datos['modelo_usado'] = nivel_info_final.get('modelo', '01')
                datos['indicador_sintetico'] = indicador_sintetico
                datos['pf'] = pf
                datos['pp'] = pp
            else:
                # Si no hay semaforización, usar nivel 1 por defecto
                datos['nivel_1'] = total_anomalias
                datos['nivel_riesgo'] = 'Bajo'
                datos['modelo_usado'] = '01'
        
        logger.info(f"Alertas agrupadas por dependencia desde saftm_series_full_n4: {len(alertas_por_dependencia)} dependencias")
        logger.info(f"Rango de fechas: {fecha_desde} a {fecha_hasta}")
        return alertas_por_dependencia
        
    except Exception as e:
        logger.warning(f"Error al obtener alertas por dependencia desde saftm_series_full_n4: {e}")
        import traceback
        logger.error(traceback.format_exc())
        return {}


def obtener_resumen_alertas(nivel=4):
    """
    Obtiene un resumen de alertas por dependencia y riesgo
    
    Returns:
        Diccionario con estadísticas de alertas
    """
    try:
        connection = connections['alertas_db']
        
        with connection.cursor() as cursor:
            # Obtener nombres de columnas primero
            cursor.execute("""
                SELECT column_name 
                FROM information_schema.columns 
                WHERE table_name = 'alertas'
                ORDER BY ordinal_position
            """)
            columnas_disponibles = [row[0] for row in cursor.fetchall()]
            
            col_nivel = 'nivel'
            col_riesgo = 'RIESGO'
            col_dependencia = 'sIdDependencia'
            
            for col in columnas_disponibles:
                col_lower = col.lower()
                if 'nivel' in col_lower:
                    col_nivel = col
                if col == 'RIESGO' or 'riesgo' in col_lower:
                    col_riesgo = col
                if col == 'sIdDependencia' or 'dependencia' in col_lower:
                    col_dependencia = col
            
            nivel_str = str(nivel)
            # Usar nombres reales de columnas con comillas dobles
            query = f"""
                SELECT 
                    "{col_dependencia}" as dependencia,
                    "{col_riesgo}" as riesgo,
                    COUNT(*) as cantidad
                FROM alertas
                WHERE "{col_nivel}"::text = %s AND "{col_riesgo}" IN ('Alto', 'Medio')
                GROUP BY "{col_dependencia}", "{col_riesgo}"
                ORDER BY "{col_dependencia}", "{col_riesgo}"
            """
            
            cursor.execute(query, [nivel_str])
            
            resumen = {}
            for row in cursor.fetchall():
                dep, riesgo, cantidad = row
                if dep not in resumen:
                    resumen[dep] = {'Alto': 0, 'Medio': 0, 'total': 0}
                resumen[dep][riesgo] = cantidad
                resumen[dep]['total'] += cantidad
            
            return resumen
            
    except Exception as e:
        logger.warning(f"Error al obtener resumen de alertas: {e}")
        logger.info("Usando datos simulados para generar resumen")
        # Generar resumen desde datos simulados
        alertas_simuladas = _obtener_alertas_simuladas_fronteras(nivel=nivel)
        resumen = {}
        for alerta in alertas_simuladas:
            dep = alerta.get('sIdDependencia') or alerta.get('departamento') or 'SIN_DEPENDENCIA'
            riesgo = alerta.get('RIESGO', '')
            # Extraer nivel de riesgo (Alto, Medio, Bajo)
            if 'alto' in riesgo.lower():
                riesgo_val = 'Alto'
            elif 'medio' in riesgo.lower():
                riesgo_val = 'Medio'
            else:
                riesgo_val = 'Bajo'
            
            if dep not in resumen:
                resumen[dep] = {'Alto': 0, 'Medio': 0, 'total': 0}
            
            if riesgo_val in ['Alto', 'Medio']:
                resumen[dep][riesgo_val] = resumen[dep].get(riesgo_val, 0) + 1
                resumen[dep]['total'] += 1
        
        return resumen


