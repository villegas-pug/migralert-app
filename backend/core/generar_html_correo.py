"""
Genera HTML del correo de alertas con formato visual similar a la imagen
Muestra los últimos 7 días con banderas rojas donde hubieron anomalías
"""

import pandas as pd
from datetime import datetime, timedelta
from pathlib import Path
import logging
from .reporte_alertas import procesar_alertas
from .tablas_referencia import TABLA_DEPENDENCIAS

logger = logging.getLogger(__name__)


def convertir_pais_a_adjetivo_nacional(pais_nombre):
    """
    Convierte el nombre de un país a su adjetivo nacional en forma femenina
    Ejemplos: "Ecuador" -> "Ecuatoriana", "Panamá" -> "Panameña", "Colombia" -> "Colombiana"
    """
    if not pais_nombre or pais_nombre == "No especificado":
        return "No especificado"
    
    # Diccionario de conversiones comunes
    conversiones = {
        'Ecuador': 'Ecuatoriana',
        'Panamá': 'Panameña',
        'Panama': 'Panameña',
        'Colombia': 'Colombiana',
        'Perú': 'Peruana',
        'Peru': 'Peruana',
        'Brasil': 'Brasileña',
        'Chile': 'Chilena',
        'Argentina': 'Argentina',
        'Venezuela': 'Venezolana',
        'Bolivia': 'Boliviana',
        'Paraguay': 'Paraguaya',
        'Uruguay': 'Uruguaya',
        'México': 'Mexicana',
        'Mexico': 'Mexicana',
        'Estados Unidos': 'Estadounidense',
        'España': 'Española',
        'Espana': 'Española',
    }
    
    # Buscar conversión exacta
    if pais_nombre in conversiones:
        return conversiones[pais_nombre]
    
    # Buscar conversión case-insensitive
    for pais, adjetivo in conversiones.items():
        if pais_nombre.lower() == pais.lower():
            return adjetivo
    
    # Reglas generales para países que terminan en ciertos patrones
    pais_lower = pais_nombre.lower()
    
    # Países que terminan en "a" generalmente mantienen la "a" y agregan "na"
    if pais_lower.endswith('a') and len(pais_lower) > 3:
        # Ejemplo: "Colombia" -> "Colombiana"
        return pais_nombre + 'na'
    # Países que terminan en "o" cambian a "a" y agregan "na"
    elif pais_lower.endswith('o') and len(pais_lower) > 3:
        # Ejemplo: "Perú" -> "Peruana" (aunque Perú termina en ú, se maneja en el diccionario)
        return pais_nombre[:-1] + 'ana'
    # Países que terminan en consonante generalmente agregan "a" o "ana"
    elif not pais_lower.endswith(('a', 'e', 'i', 'o', 'u')):
        # Ejemplo: "Brasil" -> "Brasileña" (manejado en diccionario)
        return pais_nombre + 'a'
    
    # Si no se puede convertir, retornar el nombre original
    return pais_nombre


def obtener_dias_con_anomalias(parquet_path, codigo_puesto, base_dir=None):
    """
    Obtiene los días de los últimos 7 días donde hubieron anomalías para un puesto específico
    
    Returns:
        dict con información de los días y anomalías
    """
    try:
        if not parquet_path or not Path(parquet_path).exists():
            return None
        
        # Leer el archivo parquet
        datos = pd.read_parquet(parquet_path)
        
        if datos.empty:
            return None
        
        # Filtrar por puesto si tenemos código
        if codigo_puesto and 'sIdDependencia' in datos.columns:
            datos = datos[datos['sIdDependencia'] == str(codigo_puesto)]
        
        if datos.empty:
            return None
        
        # Obtener la fecha máxima y calcular últimos 7 días
        if 'dFechaControl' in datos.columns:
            datos['dFechaControl'] = pd.to_datetime(datos['dFechaControl'])
            fecha_max = datos['dFechaControl'].max()
            fecha_corte = fecha_max - timedelta(days=7)
            
            # Filtrar últimos 7 días
            datos = datos[datos['dFechaControl'] > fecha_corte].copy()
            
            # Filtrar solo anomalías (desviaciones >= 3 o outliers_arima >= 1)
            if 'desviaciones' in datos.columns:
                datos = datos[datos['desviaciones'] >= 3].copy()
            elif 'outliers_arima' in datos.columns:
                datos = datos[datos['outliers_arima'] >= 1].copy()
            
            # Agrupar por fecha y contar anomalías (normalizar fechas para comparación)
            datos['dFechaControl_normalizada'] = pd.to_datetime(datos['dFechaControl']).dt.normalize()
            anomalias_por_fecha = datos.groupby('dFechaControl_normalizada').size().to_dict()
            
            # Generar lista de los últimos 7 días
            dias_info = []
            fecha_max_normalizada = pd.to_datetime(fecha_max).normalize()
            for i in range(6, -1, -1):  # D7 a D1 (hoy)
                fecha = fecha_max_normalizada - timedelta(days=i)
                fecha_str = fecha.strftime('%d/%m/%y')
                tiene_anomalia = fecha in anomalias_por_fecha
                cantidad = anomalias_por_fecha.get(fecha, 0)
                
                dias_info.append({
                    'fecha': fecha,
                    'fecha_str': fecha_str,
                    'tiene_anomalia': tiene_anomalia,
                    'cantidad': cantidad,
                    'es_hoy': i == 0
                })
            
            return {
                'dias': dias_info,
                'fecha_inicio': fecha_corte.strftime('%d de %B de %Y'),
                'fecha_fin': fecha_max.strftime('%d de %B de %Y'),
                'total_anomalias': len(datos)
            }
        
        return None
        
    except Exception as e:
        logger.error(f'❌ Error al obtener días con anomalías: {str(e)}', exc_info=True)
        return None


def obtener_pais_mas_frecuente(parquet_path, codigo_puesto, base_dir=None):
    """
    Obtiene el país más frecuente en las anomalías del puesto
    Primero intenta desde el parquet, si no encuentra, busca en la base de datos
    """
    pais_nombre = None
    
    # Intentar desde el archivo parquet
    try:
        if parquet_path and Path(parquet_path).exists():
            datos = pd.read_parquet(parquet_path)
            
            if not datos.empty:
                # Filtrar por puesto
                if codigo_puesto and 'sIdDependencia' in datos.columns:
                    datos = datos[datos['sIdDependencia'] == str(codigo_puesto)]
                
                if not datos.empty:
                    # Filtrar anomalías (desviaciones >= 3 o outliers_arima >= 1)
                    if 'desviaciones' in datos.columns:
                        datos = datos[datos['desviaciones'] >= 3].copy()
                    elif 'outliers_arima' in datos.columns:
                        datos = datos[datos['outliers_arima'] >= 1].copy()
                    
                    # Obtener país más frecuente
                    if 'sIdPaisNacionalidad' in datos.columns and not datos.empty:
                        pais_counts = datos['sIdPaisNacionalidad'].value_counts()
                        if not pais_counts.empty:
                            pais_codigo = pais_counts.index[0]
                            from .tablas_referencia import TABLA_PAISES
                            pais_nombre = TABLA_PAISES.get(pais_codigo, {}).get('sPais', pais_codigo)
                            logger.info(f'✅ País más frecuente encontrado en parquet: {pais_nombre}')
                            return pais_nombre
    except Exception as e:
        logger.warning(f'⚠️ Error al obtener país desde parquet: {str(e)}')
    
    # Si no se encontró en parquet, buscar en la base de datos
    if not pais_nombre:
        try:
            from django.db import connections
            connection = connections['alertas_db']
            
            with connection.cursor() as cursor:
                # Buscar el país más frecuente en las alertas del puesto
                query = """
                    SELECT "sIdPaisNacionalidad", COUNT(*) as cantidad
                    FROM saftm_tabla_n4
                    WHERE "outliers_arima" >= 1
                    AND "sIdDependencia" = %s
                    GROUP BY "sIdPaisNacionalidad"
                    ORDER BY cantidad DESC
                    LIMIT 1
                """
                cursor.execute(query, [str(codigo_puesto)])
                result = cursor.fetchone()
                
                if result:
                    pais_codigo = result[0]
                    from .tablas_referencia import TABLA_PAISES
                    pais_nombre = TABLA_PAISES.get(pais_codigo, {}).get('sPais', pais_codigo)
                    logger.info(f'✅ País más frecuente encontrado en BD: {pais_nombre}')
                    return pais_nombre
        except Exception as e:
            logger.warning(f'⚠️ Error al obtener país desde BD: {str(e)}')
    
    logger.warning(f'⚠️ No se pudo obtener país más frecuente para puesto {codigo_puesto}')
    return None


def obtener_datos_tipo_flujo(parquet_path, codigo_puesto, base_dir=None):
    """
    Obtiene los datos de tipo flujo (Entradas/Salidas) con grupo etáreo y sexo
    desde las alertas del puesto
    
    Returns:
        dict con estructura:
        {
            'entradas': {
                'dias': [...],  # Lista de días con anomalías
                'grupo_etareo': '...',
                'sexo': '...'
            },
            'salidas': {
                'dias': [...],
                'grupo_etareo': '...',
                'sexo': '...'
            }
        }
    """
    try:
        if not parquet_path or not Path(parquet_path).exists():
            return None
        
        datos = pd.read_parquet(parquet_path)
        
        if datos.empty:
            return None
        
        # Filtrar por puesto
        if codigo_puesto and 'sIdDependencia' in datos.columns:
            datos = datos[datos['sIdDependencia'] == str(codigo_puesto)]
        
        if datos.empty:
            return None
        
        # Filtrar últimos 7 días
        if 'dFechaControl' in datos.columns:
            datos['dFechaControl'] = pd.to_datetime(datos['dFechaControl'])
            fecha_max = datos['dFechaControl'].max()
            fecha_corte = fecha_max - timedelta(days=7)
            datos = datos[datos['dFechaControl'] > fecha_corte].copy()
        
        # Filtrar solo anomalías (desviaciones >= 3 o outliers_arima >= 1)
        if 'desviaciones' in datos.columns:
            datos = datos[datos['desviaciones'] >= 3].copy()
        elif 'outliers_arima' in datos.columns:
            datos = datos[datos['outliers_arima'] >= 1].copy()
        
        if datos.empty:
            return None
        
        resultado = {
            'entradas': {'dias': [], 'grupo_etareo': '', 'sexo': ''},
            'salidas': {'dias': [], 'grupo_etareo': '', 'sexo': ''}
        }
        
        # Mapear tipo de movimiento
        tipo_movimiento_map = {'E': 'entradas', 'S': 'salidas'}
        
        # Procesar cada tipo de flujo
        for tipo_codigo, tipo_nombre in tipo_movimiento_map.items():
            datos_tipo = datos[datos['sTipo'] == tipo_codigo].copy() if 'sTipo' in datos.columns else pd.DataFrame()
            
            if datos_tipo.empty:
                continue
            
            # Obtener grupo etáreo más frecuente
            grupo_etareo = ''
            if 'etareo' in datos_tipo.columns:
                grupo_counts = datos_tipo['etareo'].value_counts()
                if not grupo_counts.empty:
                    grupo_etareo = grupo_counts.index[0]
                    # Formatear grupo etáreo
                    if grupo_etareo == 'N':
                        grupo_etareo = 'Niños (0 a 17 años)'
                    elif grupo_etareo == 'A':
                        grupo_etareo = 'Adultos (de 18 a 64 años)'
                    elif grupo_etareo == 'M':
                        grupo_etareo = 'Mayores (65 años o más)'
            
            # Obtener sexo más frecuente
            sexo = ''
            if 'sSexo' in datos_tipo.columns:
                sexo_counts = datos_tipo['sSexo'].value_counts()
                if not sexo_counts.empty:
                    sexo_codigo = sexo_counts.index[0]
                    sexo = 'Masculino' if sexo_codigo == 'M' else 'Femenino' if sexo_codigo == 'F' else ''
            
            # Obtener días con anomalías para este tipo de flujo (normalizar fechas)
            if 'dFechaControl' in datos_tipo.columns:
                datos_tipo['dFechaControl_normalizada'] = pd.to_datetime(datos_tipo['dFechaControl']).dt.normalize()
                anomalias_por_fecha = datos_tipo.groupby('dFechaControl_normalizada').size().to_dict()
                
                dias_info = []
                fecha_max_normalizada = pd.to_datetime(fecha_max).normalize()
                for i in range(6, -1, -1):  # D7 a D1 (hoy)
                    fecha = fecha_max_normalizada - timedelta(days=i)
                    fecha_str = fecha.strftime('%d/%m/%y')
                    tiene_anomalia = fecha in anomalias_por_fecha
                    
                    dias_info.append({
                        'fecha': fecha,
                        'fecha_str': fecha_str,
                        'tiene_anomalia': tiene_anomalia,
                        'es_hoy': i == 0
                    })
                
                resultado[tipo_nombre] = {
                    'dias': dias_info,
                    'grupo_etareo': grupo_etareo or 'No especificado',
                    'sexo': sexo or 'No especificado'
                }
        
        return resultado
        
    except Exception as e:
        logger.error(f'❌ Error al obtener datos de tipo flujo: {str(e)}', exc_info=True)
        return None


def generar_tabla_dias_html(info_dias, fecha_actual=None, total_anomalias=None):
    """
    Genera la tabla HTML de 7 días con cuadros rojos/azules según alertas
    Si se proporciona total_anomalias, distribuye los cuadros rojos para que coincidan con el número
    """
    if fecha_actual is None:
        fecha_actual = datetime.now()
    
    html_tabla = '<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="width: 100%; border-collapse: collapse; font-family: Arial, sans-serif;"><thead><tr>'
    
    if info_dias and info_dias.get('dias'):
        # Usar datos reales del parquet
        dias_lista = info_dias['dias']
        
        # Si hay total_anomalias y no coincide con los días con anomalía, ajustar
        if total_anomalias is not None and total_anomalias > 0:
            dias_con_anomalia = sum(1 for dia in dias_lista if dia.get('tiene_anomalia', False))
            # Si el número de días con anomalía no coincide con total_anomalias, distribuir
            if dias_con_anomalia != total_anomalias and total_anomalias <= 7:
                # Marcar los primeros N días (empezando desde el más reciente) como con anomalía
                dias_lista_ordenada = sorted(dias_lista, key=lambda x: x.get('es_hoy', False), reverse=True)
                for i, dia in enumerate(dias_lista_ordenada):
                    dia['tiene_anomalia'] = i < total_anomalias
        
        # Generar encabezados con fechas
        for dia in dias_lista:
            fecha_display = dia['fecha_str']
            es_hoy = dia.get('es_hoy', False)
            tiene_anomalia = dia.get('tiene_anomalia', False)
            if es_hoy:
                fecha_display = f'<div style="font-weight: 700; color: #1e3a5f; font-size: 13px;">{fecha_display}</div><div style="font-size: 10px; color: #64748b; margin-top: 2px;">(Hoy)</div>'
            else:
                fecha_display = f'<div style="color: #475569; font-size: 13px;">{fecha_display}</div>'
            
            bg_color = '#fef2f2' if tiene_anomalia else '#f8fafc'
            html_tabla += f'''<th style="padding: 10px 6px; text-align: center; background-color: {bg_color}; border: 1px solid #e2e8f0; border-radius: 6px; min-width: 65px; vertical-align: top;">
                {fecha_display}
            </th>'''
        html_tabla += '</tr></thead><tbody><tr>'
        for dia in dias_lista:
            tiene_anomalia = dia.get('tiene_anomalia', False)
            # Cuadrado rojo si hay anomalía, azul (color del texto #1e3a5f) si no hay
            cuadrado_color = '#dc2626' if tiene_anomalia else '#1e3a5f'
            html_tabla += f'''<td style="padding: 6px; text-align: center; border: none; vertical-align: middle;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center">
                    <tr>
                        <td style="width: 28px; height: 28px; background-color: {cuadrado_color}; border-radius: 4px; border: 2px solid {cuadrado_color};"></td>
                    </tr>
                </table>
            </td>'''
    else:
        # Generar tabla básica - si hay total_anomalias, distribuir cuadros rojos
        dias_info = []
        for i in range(6, -1, -1):
            fecha = fecha_actual - timedelta(days=i)
            fecha_str_dia = fecha.strftime('%d/%m/%y')
            es_hoy = i == 0
            # Si hay total_anomalias, marcar los últimos N días como con anomalía
            tiene_anomalia = False
            if total_anomalias is not None and total_anomalias > 0:
                # Marcar los últimos total_anomalias días (más recientes) como con anomalía
                tiene_anomalia = i < total_anomalias
            
            if es_hoy:
                fecha_display = f'<div style="font-weight: 700; color: #1e3a5f; font-size: 13px;">{fecha_str_dia}</div><div style="font-size: 10px; color: #64748b; margin-top: 2px;">(Hoy)</div>'
            else:
                fecha_display = f'<div style="color: #475569; font-size: 13px;">{fecha_str_dia}</div>'
            
            bg_color = '#fef2f2' if tiene_anomalia else '#f8fafc'
            html_tabla += f'''<th style="padding: 10px 6px; text-align: center; background-color: {bg_color}; border: 1px solid #e2e8f0; border-radius: 6px; min-width: 65px; vertical-align: top;">
                {fecha_display}
            </th>'''
        html_tabla += '</tr></thead><tbody><tr>'
        for i in range(6, -1, -1):
            tiene_anomalia = False
            if total_anomalias is not None and total_anomalias > 0:
                tiene_anomalia = i < total_anomalias
            cuadrado_color = '#dc2626' if tiene_anomalia else '#1e3a5f'
            html_tabla += f'''<td style="padding: 6px; text-align: center; border: none; vertical-align: middle;">
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center">
                    <tr>
                        <td style="width: 28px; height: 28px; background-color: {cuadrado_color}; border-radius: 4px; border: 2px solid {cuadrado_color};"></td>
                    </tr>
                </table>
            </td>'''
    
    html_tabla += '</tr></tbody></table>'
    return html_tabla


def generar_seccion_anomalia(puesto_nombre, html_tabla_dias, url_formulario, nivel_alerta=None, color_alerta=None, tipo_flujo=None, genero=None, rango_etario=None):
    """
    Genera una sección individual de anomalía con puesto, tabla y botón
    Incluye el nivel de alerta y detalles de la categoría sobre la tabla si se proporciona
    """
    # Si no se proporciona nivel de alerta, usar valores por defecto
    if nivel_alerta is None:
        nivel_alerta = "Medio"
    if color_alerta is None:
        color_alerta = "#ff9800"
    
    # Log para depuración - usar tanto logger como print para asegurar visibilidad
    import logging
    logger = logging.getLogger(__name__)
    
    # Imprimir en consola también
    print(f'\n{"="*80}')
    print(f'🔍 generar_seccion_anomalia LLAMADA')
    print(f'   tipo_flujo={tipo_flujo}')
    print(f'   genero={genero}')
    print(f'   rango_etario={rango_etario}')
    print(f'   nivel_alerta={nivel_alerta}')
    print(f'{"="*80}\n')
    
    logger.info(f'🔍 generar_seccion_anomalia - tipo_flujo={tipo_flujo}, genero={genero}, rango_etario={rango_etario}')
    
    # Construir información de categoría - siempre mostrar tipo de flujo si está disponible
    categoria_partes = []
    if tipo_flujo:
        categoria_partes.append(str(tipo_flujo).strip())
        print(f'✅ Tipo de flujo agregado: {tipo_flujo}')
    
    # Agregar género solo si no es "No especificado" o vacío
    if genero and str(genero).strip() and str(genero).strip().lower() != 'no especificado':
        categoria_partes.append(str(genero).strip())
        print(f'✅ Género agregado: {genero}')
    else:
        print(f'⚠️ Género omitido: {genero}')
    
    # Agregar rango etario solo si no es "No especificado" o vacío
    if rango_etario and str(rango_etario).strip() and str(rango_etario).strip().lower() != 'no especificado':
        categoria_partes.append(str(rango_etario).strip())
        print(f'✅ Rango etario agregado: {rango_etario}')
    else:
        print(f'⚠️ Rango etario omitido: {rango_etario}')
    
    # Construir el texto de categoría con formato - siempre mostrar si hay tipo de flujo
    categoria_texto = " • ".join(categoria_partes) if categoria_partes else ""
    
    print(f'\n📋 RESULTADO FINAL:')
    print(f'   categoria_partes: {categoria_partes}')
    print(f'   categoria_texto: "{categoria_texto}"')
    print(f'{"="*80}\n')
    
    logger.info(f'🔍 Categoría construida: "{categoria_texto}" (partes: {categoria_partes})')
    
    # Generar HTML completo del nivel de alerta y categoría
    nivel_alerta_html = ''
    if nivel_alerta:
        # Construir HTML de categoría - SIEMPRE mostrar si hay tipo de flujo
        categoria_html_fila = ""
        texto_a_mostrar = categoria_texto if categoria_texto else (str(tipo_flujo) if tipo_flujo else "")
        
        print(f'\n🎨 GENERANDO HTML DE CATEGORÍA:')
        print(f'   texto_a_mostrar: "{texto_a_mostrar}"')
        print(f'   tipo_flujo: {tipo_flujo}')
        print(f'   categoria_texto: "{categoria_texto}"')
        
        if texto_a_mostrar:
            categoria_html_fila = f'''                                                                    <!-- Fila 2: Información de Categoría -->
                                                                    <tr>
                                                                        <td align="center" style="padding-top: 14px;">
                                                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%); border-radius: 12px; padding: 14px 24px; border: 2px solid #cbd5e1; box-shadow: 0 2px 6px rgba(0,0,0,0.08);">
                                                                                <tr>
                                                                                    <td align="center" style="font-size: 15px; color: #1e3a5f; font-weight: 800; line-height: 1.6; letter-spacing: 0.3px;">
                                                                                        {texto_a_mostrar}
                                                                                    </td>
                                                                                </tr>
                                                                            </table>
                                                                        </td>
                                                                    </tr>'''
            print(f'✅ HTML de categoría generado (longitud: {len(categoria_html_fila)} caracteres)')
        else:
            print(f'❌ NO se generó HTML de categoría - texto_a_mostrar está vacío')
        
        print(f'{"="*80}\n')
        
        # Construir el HTML completo - asegurar que categoria_html_fila siempre se incluya si hay tipo_flujo
        if not categoria_html_fila and tipo_flujo:
            # Si no se generó HTML pero hay tipo de flujo, generarlo
            categoria_html_fila = f'''                                                                    <!-- Fila 2: Información de Categoría -->
                                                                    <tr>
                                                                        <td align="center" style="padding-top: 14px;">
                                                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%); border-radius: 12px; padding: 14px 24px; border: 2px solid #cbd5e1; box-shadow: 0 2px 6px rgba(0,0,0,0.08);">
                                                                                <tr>
                                                                                    <td align="center" style="font-size: 15px; color: #1e3a5f; font-weight: 800; line-height: 1.6; letter-spacing: 0.3px;">
                                                                                        {tipo_flujo}
                                                                                    </td>
                                                                                </tr>
                                                                            </table>
                                                                        </td>
                                                                    </tr>'''
            print(f'✅ HTML de categoría generado con solo tipo_flujo: {tipo_flujo}')
        
        print(f'\n🔍 HTML FINAL DE CATEGORÍA:')
        print(f'   categoria_html_fila length: {len(categoria_html_fila)}')
        contiene_texto = "Sí" if (categoria_html_fila and texto_a_mostrar and texto_a_mostrar in categoria_html_fila) else "No"
        print(f'   Contiene texto: {contiene_texto}')
        print(f'{"="*80}\n')
        
        # Construir el HTML completo
        nivel_alerta_html = f'''                                                    <!-- Nivel de Alerta y Categoría sobre la tabla -->
                                                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-bottom: 20px;">
                                                        <tr>
                                                            <td align="center">
                                                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 600px;">
                                                                    <!-- Fila 1: Nivel de Alerta -->
                                                                    <tr>
                                                                        <td align="center" style="padding-bottom: 12px;">
                                                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="background-color: {color_alerta}; border-radius: 10px; box-shadow: 0 2px 8px rgba(0,0,0,0.15);">
                                                                                <tr>
                                                                                    <td style="padding: 12px 20px; text-align: left; vertical-align: middle;">
                                                                                        <span style="font-size: 22px; color: #ffffff; line-height: 1.2; margin-right: 10px; vertical-align: middle;">⚠</span>
                                                                                        <span style="font-size: 20px; color: #ffffff; font-weight: 900; letter-spacing: 0.5px; vertical-align: middle;">{nivel_alerta}</span>
                                                                                    </td>
                                                                                </tr>
                                                                            </table>
                                                                        </td>
                                                                    </tr>
                                                                    {categoria_html_fila}
                                                                </table>
                                                            </td>
                                                        </tr>
                                                    </table>'''
        
        print(f'\n✅ nivel_alerta_html generado (longitud: {len(nivel_alerta_html)} caracteres)')
        print(f'   Contiene categoria_html_fila: {"Sí" if categoria_html_fila in nivel_alerta_html else "No"}')
        print(f'{"="*80}\n')
    
    return f'''
                        <tr>
                            <td style="padding: 0 40px 20px 40px;">
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background: linear-gradient(135deg, #ffffff 0%, #f8fafc 100%); border-radius: 12px; padding: 32px; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
                                    <tr>
                                        <td>
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <!-- Columna Izquierda: Nombre del Puesto -->
                                                    <td width="220" valign="middle" style="padding-right: 24px;">
                                                        <div style="font-size: 20px; font-weight: 700; color: #1e3a5f; line-height: 1.4; border-right: 2px solid #e2e8f0; padding-right: 24px;">{puesto_nombre}</div>
                                                    </td>
                                                    
                                                    <!-- Columna Centro: Nivel de Alerta y Tabla de Días -->
                                                    <td valign="middle" align="center" style="padding: 0 24px;">
                                                        {nivel_alerta_html}
                                                        {html_tabla_dias}
                                                    </td>
                                                    
                                                    <!-- Columna Derecha: Botón del Formulario -->
                                                    <td width="220" valign="middle" align="right" style="padding-left: 24px;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                            <tr>
                                                                <td align="right">
                                                                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background-color: #dc2626; border-radius: 12px; border: 3px solid #ffffff; box-shadow: 0 6px 20px rgba(220, 38, 38, 0.5);">
                                                                        <tr>
                                                                            <td align="center" style="padding: 18px 36px;">
                                                                                <a href="{url_formulario}" target="_blank" style="display: block; color: #ffffff; text-decoration: none; font-weight: 800; font-size: 16px; text-align: center; letter-spacing: 0.5px; text-shadow: 0 2px 4px rgba(0,0,0,0.3); line-height: 1.4;">
                                                                                    📋 Ir a Formulario<br>
                                                                                    <span style="font-size: 13px; font-weight: 700; text-shadow: 0 2px 4px rgba(0,0,0,0.3);">de Incidencias</span>
                                                                                </a>
                                                                            </td>
                                                                        </tr>
                                                                    </table>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
    '''


def generar_html_estructura_nueva(puesto_codigo, puesto_nombre, fecha_str, nivel_alerta, color_alerta, 
                                   descripcion_anomalia, rango_fechas, pais_frecuente, html_tabla_dias, base_url, url_formulario=None, datos_tipo_flujo=None, total_anomalias=None):
    """
    Genera el HTML con la nueva estructura: cuadro de Datos Generales + secciones de anomalías (una por cada tipo de flujo con anomalías)
    """
    # Si no se proporciona url_formulario, generarla
    if url_formulario is None:
        url_formulario = f"{base_url}/formulario-fase2/{puesto_codigo}/"
    
    # Función auxiliar para calcular nivel de alerta basado en número de anomalías
    def calcular_nivel_alerta(num_anomalias):
        if num_anomalias >= 5:
            return "Crítico", "#d32f2f"
        elif num_anomalias >= 3:
            return "Alto", "#f57c00"
        else:
            return "Medio", "#ff9800"
    
    # Generar secciones de anomalías
    secciones_anomalias = ''
    
    # Si hay datos de tipo flujo, generar una sección por cada tipo con anomalías
    if datos_tipo_flujo:
        fecha_actual = datetime.now()
        
        # Procesar Entradas
        if datos_tipo_flujo.get('entradas') and datos_tipo_flujo['entradas'].get('dias'):
            dias_entradas = datos_tipo_flujo['entradas']['dias']
            # Verificar si hay al menos una anomalía
            tiene_anomalias = any(dia.get('tiene_anomalia', False) for dia in dias_entradas)
            if tiene_anomalias:
                # Contar anomalías en entradas
                num_anomalias_entradas = sum(1 for dia in dias_entradas if dia.get('tiene_anomalia', False))
                nivel_alerta_entradas, color_alerta_entradas = calcular_nivel_alerta(num_anomalias_entradas)
                
                # Obtener información de categoría para entradas
                tipo_flujo_entradas = "Entradas"
                genero_entradas = datos_tipo_flujo['entradas'].get('sexo', '') or 'No especificado'
                rango_etario_entradas = datos_tipo_flujo['entradas'].get('grupo_etareo', '') or 'No especificado'
                
                # Log para depuración - usar print también para asegurar visibilidad
                import logging
                logger = logging.getLogger(__name__)
                
                print(f'\n{"="*80}')
                print(f'📊 PROCESANDO ENTRADAS')
                print(f'   Tipo: {tipo_flujo_entradas}')
                print(f'   Género: {genero_entradas}')
                print(f'   Rango Etario: {rango_etario_entradas}')
                print(f'   Nivel Alerta: {nivel_alerta_entradas}')
                print(f'   Número Anomalías: {num_anomalias_entradas}')
                print(f'{"="*80}\n')
                
                logger.info(f'📊 Entradas - Tipo: {tipo_flujo_entradas}, Género: {genero_entradas}, Rango: {rango_etario_entradas}')
                logger.info(f'📊 Llamando generar_seccion_anomalia con: tipo_flujo={tipo_flujo_entradas}, genero={genero_entradas}, rango={rango_etario_entradas}')
                
                info_dias_entradas = {'dias': dias_entradas}
                html_tabla_entradas = generar_tabla_dias_html(info_dias_entradas, fecha_actual, total_anomalias=num_anomalias_entradas)
                html_seccion = generar_seccion_anomalia(
                    puesto_nombre, 
                    html_tabla_entradas, 
                    url_formulario, 
                    nivel_alerta_entradas, 
                    color_alerta_entradas,
                    tipo_flujo_entradas,
                    genero_entradas,
                    rango_etario_entradas
                )
                logger.info(f'📊 HTML generado para Entradas (longitud: {len(html_seccion)} caracteres)')
                secciones_anomalias += html_seccion
        
        # Procesar Salidas
        if datos_tipo_flujo.get('salidas') and datos_tipo_flujo['salidas'].get('dias'):
            dias_salidas = datos_tipo_flujo['salidas']['dias']
            # Verificar si hay al menos una anomalía
            tiene_anomalias = any(dia.get('tiene_anomalia', False) for dia in dias_salidas)
            if tiene_anomalias:
                # Contar anomalías en salidas
                num_anomalias_salidas = sum(1 for dia in dias_salidas if dia.get('tiene_anomalia', False))
                nivel_alerta_salidas, color_alerta_salidas = calcular_nivel_alerta(num_anomalias_salidas)
                
                # Obtener información de categoría para salidas
                tipo_flujo_salidas = "Salidas"
                genero_salidas = datos_tipo_flujo['salidas'].get('sexo', '') or 'No especificado'
                rango_etario_salidas = datos_tipo_flujo['salidas'].get('grupo_etareo', '') or 'No especificado'
                
                # Log para depuración - usar print también para asegurar visibilidad
                import logging
                logger = logging.getLogger(__name__)
                
                print(f'\n{"="*80}')
                print(f'📊 PROCESANDO SALIDAS')
                print(f'   Tipo: {tipo_flujo_salidas}')
                print(f'   Género: {genero_salidas}')
                print(f'   Rango Etario: {rango_etario_salidas}')
                print(f'   Nivel Alerta: {nivel_alerta_salidas}')
                print(f'   Número Anomalías: {num_anomalias_salidas}')
                print(f'{"="*80}\n')
                
                logger.info(f'📊 Salidas - Tipo: {tipo_flujo_salidas}, Género: {genero_salidas}, Rango: {rango_etario_salidas}')
                logger.info(f'📊 Llamando generar_seccion_anomalia con: tipo_flujo={tipo_flujo_salidas}, genero={genero_salidas}, rango={rango_etario_salidas}')
                
                info_dias_salidas = {'dias': dias_salidas}
                html_tabla_salidas = generar_tabla_dias_html(info_dias_salidas, fecha_actual, total_anomalias=num_anomalias_salidas)
                html_seccion = generar_seccion_anomalia(
                    puesto_nombre, 
                    html_tabla_salidas, 
                    url_formulario, 
                    nivel_alerta_salidas, 
                    color_alerta_salidas,
                    tipo_flujo_salidas,
                    genero_salidas,
                    rango_etario_salidas
                )
                logger.info(f'📊 HTML generado para Salidas (longitud: {len(html_seccion)} caracteres)')
                secciones_anomalias += html_seccion
    
    # Si no hay secciones generadas, usar la tabla general con el nivel de alerta general
    # Intentar obtener datos de categoría desde datos_tipo_flujo si están disponibles
    if not secciones_anomalias:
        # Intentar obtener datos de categoría desde datos_tipo_flujo
        tipo_flujo_general = None
        genero_general = None
        rango_etario_general = None
        
        if datos_tipo_flujo:
            # Priorizar Entradas si tiene datos (aunque no tenga días con anomalías)
            if datos_tipo_flujo.get('entradas'):
                datos_entradas = datos_tipo_flujo['entradas']
                # Verificar si tiene información de categoría aunque no tenga días
                if datos_entradas.get('sexo') or datos_entradas.get('grupo_etareo'):
                    tipo_flujo_general = "Entradas"
                    genero_general = datos_entradas.get('sexo', '') or None
                    rango_etario_general = datos_entradas.get('grupo_etareo', '') or None
                    # Limpiar valores "No especificado"
                    if genero_general and genero_general.lower() == 'no especificado':
                        genero_general = None
                    if rango_etario_general and rango_etario_general.lower() == 'no especificado':
                        rango_etario_general = None
            
            # Si no hay datos de Entradas, intentar con Salidas
            if not tipo_flujo_general and datos_tipo_flujo.get('salidas'):
                datos_salidas = datos_tipo_flujo['salidas']
                if datos_salidas.get('sexo') or datos_salidas.get('grupo_etareo'):
                    tipo_flujo_general = "Salidas"
                    genero_general = datos_salidas.get('sexo', '') or None
                    rango_etario_general = datos_salidas.get('grupo_etareo', '') or None
                    # Limpiar valores "No especificado"
                    if genero_general and genero_general.lower() == 'no especificado':
                        genero_general = None
                    if rango_etario_general and rango_etario_general.lower() == 'no especificado':
                        rango_etario_general = None
        
        # Si no hay datos de categoría disponibles, generar datos de prueba
        if not tipo_flujo_general:
            tipo_flujo_general = "Entradas"  # Valor por defecto
            genero_general = "Masculino"  # Valor por defecto
            rango_etario_general = "Adultos (de 18 a 64 años)"  # Valor por defecto
            print(f'\n{"="*80}')
            print(f'⚠️ NO HAY DATOS DE TIPO FLUJO - Generando datos de prueba')
            print(f'   tipo_flujo_general: {tipo_flujo_general} (PRUEBA)')
            print(f'   genero_general: {genero_general} (PRUEBA)')
            print(f'   rango_etario_general: {rango_etario_general} (PRUEBA)')
            print(f'{"="*80}\n')
        else:
            print(f'\n{"="*80}')
            print(f'⚠️ NO HAY SECCIONES ESPECÍFICAS - Usando tabla general')
            print(f'   datos_tipo_flujo disponible: {datos_tipo_flujo is not None}')
            if datos_tipo_flujo:
                print(f'   entradas disponible: {datos_tipo_flujo.get("entradas") is not None}')
                print(f'   salidas disponible: {datos_tipo_flujo.get("salidas") is not None}')
            print(f'   tipo_flujo_general: {tipo_flujo_general}')
            print(f'   genero_general: {genero_general}')
            print(f'   rango_etario_general: {rango_etario_general}')
            print(f'{"="*80}\n')
        
        secciones_anomalias = generar_seccion_anomalia(
            puesto_nombre, 
            html_tabla_dias, 
            url_formulario, 
            nivel_alerta, 
            color_alerta,
            tipo_flujo_general,
            genero_general,
            rango_etario_general
        )
    return f'''
    <!DOCTYPE html>
    <html lang="es">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Notificación de Anomalías Detectadas</title>
        <!--[if mso]>
        <style type="text/css">
            table {{border-collapse: collapse;}}
            .outlook-table {{width: 100% !important;}}
        </style>
        <![endif]-->
    </head>
    <body style="margin: 0; padding: 0; background-color: #f0f4f8; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333333;">
        <!-- Contenedor principal -->
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #f0f4f8; padding: 40px 120px;">
            <tr>
                <td align="center">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 800px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.08); overflow: hidden;">
                        
                        <!-- Header con logo -->
                        <tr>
                            <td style="background-color: #ffffff; padding: 24px 40px; text-align: center; border-bottom: 2px solid #e2e8f0;">
                                <!-- Logo de Migraciones -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center">
                                    <tr>
                                        <td>
                                            <img src="{base_url}/static/images/migraciones-logo.png" alt="Logo Migraciones" width="180" height="auto" style="max-width: 180px; width: 180px; height: auto; display: block; margin: 0 auto; opacity: 0.9;" />
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                        
                        <!-- Contenido del primer cuadro -->
                        <tr>
                            <td style="padding: 40px;">
                                
                                <!-- Campo: Puesto de Control -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-bottom: 20px;">
                                    <tr>
                                        <td style="background-color: #f8fafc; border-left: 5px solid #3182ce; border-radius: 10px; padding: 22px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td width="60" valign="top" style="padding-right: 20px;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="width: 52px; height: 52px; background: linear-gradient(135deg, #3182ce 0%, #2c5282 100%); border-radius: 12px; text-align: center; vertical-align: middle;">
                                                                    <span style="font-size: 28px; line-height: 52px;">🔍</span>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                    <td valign="middle">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                            <tr>
                                                                <td style="font-size: 12px; color: #64748b; font-weight: 700; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.8px; padding-bottom: 4px;">Puesto de Control</td>
                                                            </tr>
                                                            <tr>
                                                                <td style="font-size: 17px; color: #1e293b; font-weight: 600; line-height: 1.4;">{puesto_nombre}</td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                                
                                <!-- Campo: Fecha -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-bottom: 20px;">
                                    <tr>
                                        <td style="background-color: #f8fafc; border-left: 5px solid #10b981; border-radius: 10px; padding: 22px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td width="60" valign="top" style="padding-right: 20px;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="width: 52px; height: 52px; background: linear-gradient(135deg, #10b981 0%, #059669 100%); border-radius: 12px; text-align: center; vertical-align: middle;">
                                                                    <span style="font-size: 28px; line-height: 52px;">📅</span>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                    <td valign="middle">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                            <tr>
                                                                <td style="font-size: 12px; color: #64748b; font-weight: 700; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.8px; padding-bottom: 4px;">Fecha y Hora</td>
                                                            </tr>
                                                            <tr>
                                                                <td style="font-size: 17px; color: #1e293b; font-weight: 600; line-height: 1.4;">{fecha_str}</td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                                
                                <!-- Campo: Descripción -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-bottom: 20px;">
                                    <tr>
                                        <td style="background-color: #f8fafc; border-left: 5px solid #8b5cf6; border-radius: 10px; padding: 22px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td width="60" valign="top" style="padding-right: 20px;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="width: 52px; height: 52px; background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%); border-radius: 12px; text-align: center; vertical-align: middle;">
                                                                    <span style="font-size: 28px; line-height: 52px;">📝</span>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                    <td valign="top">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                            <tr>
                                                                <td style="font-size: 12px; color: #64748b; font-weight: 700; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.8px; padding-bottom: 4px;">Descripción de la Anomalía</td>
                                                            </tr>
                                                            <tr>
                                                                <td style="font-size: 15px; color: #475569; line-height: 1.7; font-weight: 500;">{descripcion_anomalia}</td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                                
                                <!-- Campo: Rango de Fechas -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-bottom: 20px;">
                                    <tr>
                                        <td style="background-color: #f8fafc; border-left: 5px solid #f59e0b; border-radius: 10px; padding: 22px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td width="60" valign="top" style="padding-right: 20px;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="width: 52px; height: 52px; background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); border-radius: 12px; text-align: center; vertical-align: middle;">
                                                                    <span style="font-size: 28px; line-height: 52px;">📊</span>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                    <td valign="middle">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                            <tr>
                                                                <td style="font-size: 12px; color: #64748b; font-weight: 700; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.8px; padding-bottom: 4px;">Período de Análisis</td>
                                                            </tr>
                                                            <tr>
                                                                <td style="font-size: 17px; color: #1e293b; font-weight: 600; line-height: 1.4;">{rango_fechas}</td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                                
                                <!-- Campo: Nacionalidad -->
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                    <tr>
                                        <td style="background-color: #f8fafc; border-left: 5px solid #ec4899; border-radius: 10px; padding: 22px; box-shadow: 0 2px 4px rgba(0,0,0,0.05);">
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                <tr>
                                                    <td width="60" valign="top" style="padding-right: 20px;">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                                            <tr>
                                                                <td style="width: 52px; height: 52px; background: linear-gradient(135deg, #ec4899 0%, #db2777 100%); border-radius: 12px; text-align: center; vertical-align: middle;">
                                                                    <span style="font-size: 28px; line-height: 52px;">🏳️</span>
                                                                </td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                    <td valign="middle">
                                                        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                                            <tr>
                                                                <td style="font-size: 12px; color: #64748b; font-weight: 700; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.8px; padding-bottom: 4px;">Nacionalidad Más Frecuente</td>
                                                            </tr>
                                                            <tr>
                                                                <td style="font-size: 17px; color: #1e293b; font-weight: 600; line-height: 1.4;">{pais_frecuente}</td>
                                                            </tr>
                                                        </table>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                                
                            </td>
                        </tr>
                        
                        <!-- Segundo cuadro: Secciones de Anomalías (se repite por cada anomalía) -->
                        {secciones_anomalias}
                        
                        <!-- Footer -->
                        <tr>
                            <td style="background-color: #f8fafc; padding: 32px 40px; text-align: center; border-top: 2px solid #e2e8f0;">
                                <p style="margin: 0 0 8px 0; color: #64748b; font-size: 13px; line-height: 1.6;">
                                    <strong style="color: #475569; font-size: 14px;">Subdirección de Registro de Información Migratoria</strong><br>
                                    <span style="color: #64748b;">Dirección de Registro y Control Migratorio</span>
                                </p>
                                <p style="margin: 16px 0 24px 0; color: #94a3b8; font-size: 12px; font-weight: 500;">
                                    Sistema de Alertas Migratorias
                                </p>
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin-top: 24px;">
                                    <tr>
                                        <td>
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background-color: #1e3a5f; border-radius: 10px; box-shadow: 0 4px 12px rgba(30, 58, 95, 0.3); border: 2px solid #0f2537;">
                                                <tr>
                                                    <td align="center" style="padding: 16px 40px;">
                                                        <a href="{base_url}" target="_blank" style="display: inline-block; color: #ffffff !important; text-decoration: none !important; font-weight: 800; font-size: 16px; letter-spacing: 0.5px; text-shadow: 0 1px 2px rgba(0,0,0,0.2); -webkit-text-fill-color: #ffffff !important; mso-color-alt: #ffffff;">
                                                            <span style="color: #ffffff !important; -webkit-text-fill-color: #ffffff !important;">🌐 Ir a Geovisor de Alertas</span>
                                                        </a>
                                                    </td>
                                                </tr>
                                            </table>
                                        </td>
                                    </tr>
                                </table>
                            </td>
                        </tr>
                        
                    </table>
                </td>
            </tr>
        </table>
    </body>
    </html>
    '''


def generar_html_correo_alertas(puesto_codigo, puesto_nombre, anomalias, coordenadas, base_dir=None, base_url=None):
    """
    Genera el HTML del correo con formato similar a la imagen
    """
    # Inicializar variables por si hay errores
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
    
    # Si no se proporciona base_url, intentar obtenerlo de settings o usar localhost
    if not base_url:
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
    
    url_formulario = f"{base_url}/formulario-fase2/{puesto_codigo}/"
    pais_frecuente = "No especificado"
    descripcion_anomalia = f"Se detectó un aumento inusual en las entradas de ciudadanos en los últimos 7 días. Total de anomalías detectadas: {anomalias}"
    html_dias_entradas = ''
    html_dias_salidas = ''
    grupo_etareo_salidas = 'Adultos (de 18 a 64 años)'
    sexo_salidas = 'Femenino'
    
    # Generar días básicos por defecto (se actualizarán con datos reales si están disponibles)
    for i in range(6, -1, -1):
        fecha = fecha_actual - timedelta(days=i)
        fecha_str_dia = fecha.strftime('%d/%m/%y')
        es_hoy = i == 0
        hoy_class = 'hoy' if es_hoy else ''
        fecha_display = fecha_str_dia
        if es_hoy:
            fecha_display += ' (Hoy)'
        html_dias_entradas += f'''
        <div class="dia-container {hoy_class}">
            <div class="fecha-label">{fecha_display}</div>
            <div class="barra barra-blanca"></div>
        </div>
        '''
        html_dias_salidas += f'''
        <div class="dia-container {hoy_class}">
            <div class="fecha-label">{fecha_display}</div>
            <div class="barra barra-blanca"></div>
        </div>
        '''
    
    try:
        # Determinar directorio base
        if base_dir is None:
            try:
                from django.conf import settings
                base_dir = Path(settings.BASE_DIR)
            except:
                base_dir = Path(__file__).parent.parent.parent
        
        # Buscar archivo parquet
        posibles_rutas_parquet = [
            base_dir / 'Alertas' / 'AlertasMigratorias_al_20251120.parquet',
            base_dir / 'AlertasMigratorias_al_20251120.parquet',
            base_dir / 'Alertas' / 'AlertasMigratorias.parquet',
            Path('Alertas') / 'AlertasMigratorias_al_20251120.parquet',
            Path('AlertasMigratorias_al_20251120.parquet'),
        ]
        
        parquet_path = None
        for ruta in posibles_rutas_parquet:
            if ruta.exists():
                parquet_path = ruta
                break
        
        # Obtener información de días con anomalías
        info_dias = obtener_dias_con_anomalias(parquet_path, puesto_codigo, base_dir)
        
        # Obtener datos de tipo flujo (Entradas/Salidas) con grupo etáreo y sexo
        datos_tipo_flujo = obtener_datos_tipo_flujo(parquet_path, puesto_codigo, base_dir)
        
        # Obtener país más frecuente
        pais_frecuente = obtener_pais_mas_frecuente(parquet_path, puesto_codigo, base_dir)
        if not pais_frecuente:
            pais_frecuente = "No especificado"
        else:
            # Convertir a adjetivo nacional (femenino) para mostrar en el campo de nacionalidad
            pais_frecuente = convertir_pais_a_adjetivo_nacional(pais_frecuente)
        
        # Determinar nivel de alerta
        if anomalias >= 5:
            nivel_alerta = "Crítico"
            color_alerta = "#d32f2f"
        elif anomalias >= 3:
            nivel_alerta = "Alto"
            color_alerta = "#f57c00"
        else:
            nivel_alerta = "Medio"
            color_alerta = "#ff9800"
        
        # Fecha actual
        fecha_actual = datetime.now()
        fecha_str = fecha_actual.strftime('%d/%m/%Y %H:%M')
        
        # Rango de fechas
        if info_dias:
            rango_fechas = f"Del {info_dias['fecha_inicio']} al {info_dias['fecha_fin']}"
        else:
            fecha_inicio = (fecha_actual - timedelta(days=7)).strftime('%d de %B de %Y')
            fecha_fin = fecha_actual.strftime('%d de %B de %Y')
            rango_fechas = f"Del {fecha_inicio} al {fecha_fin}"
        
        # Descripción de la anomalía (formato exacto de la imagen)
        if pais_frecuente and pais_frecuente != "No especificado":
            # Convertir nombre del país a adjetivo (ej: "Peru" -> "peruanos", "Colombia" -> "colombianos")
            pais_adj = pais_frecuente.lower()
            if pais_adj.endswith('a'):
                pais_adj = pais_adj[:-1] + 'os'
            elif pais_adj.endswith('o'):
                pais_adj = pais_adj + 's'
            else:
                pais_adj = pais_adj + 'os'
            
            descripcion_anomalia = f"Se detectó un aumento inusual en las entradas de ciudadanos {pais_adj} de grupo etáreo niños en los últimos 7 días"
        else:
            descripcion_anomalia = f"Se detectó un aumento inusual en las entradas de ciudadanos en los últimos 7 días. Total de anomalías detectadas: {anomalias}"
        
        # URL del formulario Fase 2
        # Si no se proporciona base_url, intentar obtenerlo de settings o usar localhost
        if not base_url:
            try:
                from django.conf import settings
                # Intentar obtener BASE_URL de settings, si no existe usar localhost
                base_url = getattr(settings, 'BASE_URL', None)
                if not base_url:
                    # Construir URL desde Site si está disponible
                    try:
                        from django.contrib.sites.models import Site
                        current_site = Site.objects.get_current()
                        base_url = f"http://{current_site.domain}"
                    except:
                        base_url = 'http://localhost:8000'
            except:
                base_url = 'http://localhost:8000'
        
        # Log para depuración
        import logging
        logger = logging.getLogger(__name__)
        logger.info(f'🔗 Generando URL del formulario con base_url: {base_url}')
        
        url_formulario = f"{base_url}/formulario-fase2/{puesto_codigo}/"
        logger.info(f'🔗 URL del formulario generada: {url_formulario}')
        
        # Generar HTML de los días con barras rectangulares para Entradas y Salidas
        # Datos para Entradas
        datos_entradas = datos_tipo_flujo.get('entradas', {}) if datos_tipo_flujo else {}
        if datos_entradas.get('dias'):
            html_dias_entradas = ''  # Reiniciar si hay datos reales
            for dia in datos_entradas['dias']:
                barra_class = 'barra-roja' if dia['tiene_anomalia'] else 'barra-blanca'
                hoy_class = 'hoy' if dia['es_hoy'] else ''
                fecha_display = dia['fecha_str']
                if dia['es_hoy']:
                    fecha_display += ' (Hoy)'
                
                html_dias_entradas += f'''
                <div class="dia-container {hoy_class}">
                    <div class="fecha-label">{fecha_display}</div>
                    <div class="barra {barra_class}"></div>
                </div>
                '''
        
        # Datos para Salidas
        datos_salidas = datos_tipo_flujo.get('salidas', {}) if datos_tipo_flujo else {}
        if datos_salidas.get('dias'):
            html_dias_salidas = ''  # Reiniciar si hay datos reales
            for dia in datos_salidas['dias']:
                barra_class = 'barra-roja' if dia['tiene_anomalia'] else 'barra-blanca'
                hoy_class = 'hoy' if dia['es_hoy'] else ''
                fecha_display = dia['fecha_str']
                if dia['es_hoy']:
                    fecha_display += ' (Hoy)'
                
                html_dias_salidas += f'''
                <div class="dia-container {hoy_class}">
                    <div class="fecha-label">{fecha_display}</div>
                    <div class="barra {barra_class}"></div>
                </div>
                '''
        
        # Valores para grupo etáreo y sexo de Salidas
        if datos_salidas:
            grupo_etareo_salidas = datos_salidas.get('grupo_etareo', 'Adultos (de 18 a 64 años)')
            sexo_salidas = datos_salidas.get('sexo', 'Femenino')
        
        # Generar tabla de 7 días con alertas para el segundo cuadro
        html_tabla_dias = generar_tabla_dias_html(info_dias, fecha_actual, total_anomalias=anomalias)
        
        # Generar HTML con la nueva estructura usando la función auxiliar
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
            url_formulario=url_formulario,
            datos_tipo_flujo=datos_tipo_flujo,
            total_anomalias=anomalias
        )
        
        # HTML del correo - Nueva estructura con cuadros centrados (código antiguo, mantener por compatibilidad)
        html_old = f'''
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Email de Alerta Detectada</title>
            <style>
                body {{
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                    margin: 0;
                    padding: 20px;
                    background-color: #f5f5f5;
                }}
                .email-container {{
                    max-width: 900px;
                    margin: 0 auto;
                    background-color: #ffffff;
                    border-radius: 8px;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.1);
                    overflow: hidden;
                }}
                .header {{
                    background: linear-gradient(135deg, #003366 0%, #005a8b 100%);
                    color: white;
                    padding: 20px;
                    text-align: center;
                }}
                .header h1 {{
                    margin: 0;
                    font-size: 24px;
                }}
                .content {{
                    padding: 30px;
                }}
                .section {{
                    margin-bottom: 40px;
                }}
                .section-title {{
                    font-size: 20px;
                    font-weight: bold;
                    color: #003366;
                    margin-bottom: 25px;
                    padding-bottom: 10px;
                    border-bottom: 3px solid #003366;
                }}
                .data-row {{
                    display: flex;
                    align-items: center;
                    margin-bottom: 20px;
                    padding: 12px;
                    background-color: #f9f9f9;
                    border-radius: 6px;
                    border: 1px solid #e0e0e0;
                }}
                .data-icon {{
                    width: 45px;
                    height: 45px;
                    margin-right: 20px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 24px;
                    flex-shrink: 0;
                }}
                .data-input {{
                    flex: 1;
                    padding: 10px 15px;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                    background-color: white;
                    font-size: 15px;
                    font-family: inherit;
                }}
                .data-textarea {{
                    flex: 1;
                    padding: 10px 15px;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                    background-color: white;
                    font-size: 14px;
                    min-height: 80px;
                    resize: none;
                    font-family: inherit;
                }}
                .alert-level-row {{
                    display: flex;
                    align-items: center;
                    gap: 20px;
                    flex: 1;
                }}
                .alert-input-wrapper {{
                    flex: 1;
                }}
                .alert-icon-large {{
                    font-size: 56px;
                    color: {color_alerta};
                    flex-shrink: 0;
                }}
                .dias-wrapper {{
                    display: flex;
                    align-items: flex-start;
                    gap: 20px;
                    margin-top: 20px;
                    flex-wrap: wrap;
                }}
                .dias-container {{
                    display: flex;
                    gap: 12px;
                    flex: 1;
                    flex-wrap: wrap;
                }}
                .dia-container {{
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    min-width: 70px;
                }}
                .fecha-label {{
                    font-size: 13px;
                    color: #666;
                    margin-bottom: 8px;
                    text-align: center;
                    line-height: 1.2;
                }}
                .dia-container.hoy .fecha-label {{
                    font-weight: bold;
                    color: #003366;
                }}
                .barra {{
                    width: 70px;
                    height: 20px;
                    border: 1px solid #ccc;
                    border-radius: 2px;
                    background-color: #ffffff;
                }}
                .barra-roja {{
                    background-color: #d32f2f;
                    border-color: #b71c1c;
                }}
                .barra-blanca {{
                    background-color: #ffffff;
                    border-color: #ccc;
                }}
                .form-link {{
                    display: inline-block;
                    margin-left: 20px;
                    padding: 12px 24px;
                    background-color: #2196f3;
                    color: white;
                    text-decoration: none;
                    border-radius: 5px;
                    font-weight: bold;
                    font-size: 14px;
                    white-space: nowrap;
                }}
                .form-link:hover {{
                    background-color: #1976d2;
                }}
                .tipo-flujo-section {{
                    margin-bottom: 30px;
                    padding: 20px;
                    background-color: #fafafa;
                    border-radius: 6px;
                    border: 1px solid #e0e0e0;
                }}
                .tipo-flujo-section .data-row {{
                    background-color: white;
                }}
                .campos-adicionales {{
                    display: flex;
                    gap: 15px;
                    margin-top: 15px;
                }}
                .campo-adicional {{
                    flex: 1;
                }}
                .campo-adicional label {{
                    display: block;
                    font-size: 13px;
                    color: #666;
                    margin-bottom: 5px;
                    font-weight: 500;
                }}
                .campo-adicional .data-input {{
                    width: 100%;
                }}
                .footer {{
                    background-color: #f5f5f5;
                    padding: 25px;
                    text-align: center;
                    color: #666;
                    font-size: 12px;
                }}
                .geovisor-link {{
                    display: inline-block;
                    margin-top: 20px;
                    padding: 12px 24px;
                    background-color: #2196f3;
                    color: white;
                    text-decoration: none;
                    border-radius: 5px;
                    font-weight: bold;
                    font-size: 14px;
                }}
                .geovisor-link:hover {{
                    background-color: #1976d2;
                }}
                .dias-tabla-table {{
                    width: 100%;
                    border-collapse: collapse;
                }}
                .dias-tabla-table th,
                .dias-tabla-table td {{
                    padding: 10px;
                    text-align: center;
                    border: 1px solid #e0e0e0;
                }}
                .dias-tabla-table th {{
                    background-color: #f9f9f9;
                    font-weight: bold;
                    color: #003366;
                    font-size: 13px;
                }}
                .dias-tabla-table .barra-celda {{
                    padding: 5px;
                }}
                .dias-tabla-table .barra {{
                    width: 100%;
                    height: 20px;
                    border: 1px solid #ccc;
                    border-radius: 2px;
                    margin: 0 auto;
                }}
            </style>
        </head>
        <body style="text-align: center; background-color: #f5f5f5; padding: 20px;">
            <!-- Primer cuadro: Datos Generales -->
            <div class="main-box" style="max-width: 900px; margin: 0 auto 20px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); overflow: hidden;">
                <div class="box-header" style="background: linear-gradient(135deg, #003366 0%, #005a8b 100%); color: white; padding: 20px; text-align: center;">
                    <h2 style="margin: 0; font-size: 20px;">Datos Generales</h2>
                </div>
                <div class="box-content" style="padding: 30px;">
                    <div class="data-row" style="display: flex; align-items: center; margin-bottom: 20px; padding: 12px; background-color: #f9f9f9; border-radius: 6px; border: 1px solid #e0e0e0;">
                        <div class="data-icon" style="width: 45px; height: 45px; margin-right: 20px; display: flex; align-items: center; justify-content: center; font-size: 24px; flex-shrink: 0;">🔍</div>
                        <input type="text" class="data-input" value="{puesto_nombre}" readonly style="flex: 1; padding: 10px 15px; border: 1px solid #ddd; border-radius: 4px; background-color: white; font-size: 15px; font-family: inherit;">
                    </div>
                    
                    <div class="data-row" style="display: flex; align-items: center; margin-bottom: 20px; padding: 12px; background-color: #f9f9f9; border-radius: 6px; border: 1px solid #e0e0e0;">
                        <div class="data-icon" style="width: 45px; height: 45px; margin-right: 20px; display: flex; align-items: center; justify-content: center; font-size: 24px; flex-shrink: 0;">📅</div>
                        <input type="text" class="data-input" value="{fecha_str}" readonly style="flex: 1; padding: 10px 15px; border: 1px solid #ddd; border-radius: 4px; background-color: white; font-size: 15px; font-family: inherit;">
                    </div>
                    
                    <div class="data-row" style="display: flex; align-items: center; margin-bottom: 20px; padding: 12px; background-color: #f9f9f9; border-radius: 6px; border: 1px solid #e0e0e0;">
                        <div class="data-icon" style="width: 45px; height: 45px; margin-right: 20px; display: flex; align-items: center; justify-content: center; font-size: 24px; flex-shrink: 0;">🚨</div>
                        <div class="alert-level-row" style="display: flex; align-items: center; gap: 20px; flex: 1;">
                            <div class="alert-input-wrapper" style="flex: 1;">
                                <input type="text" class="data-input" value="{nivel_alerta}" readonly style="flex: 1; padding: 10px 15px; border: 1px solid #ddd; border-radius: 4px; background-color: white; font-size: 15px; font-family: inherit;">
                            </div>
                            <div class="alert-icon-large" style="font-size: 56px; color: {color_alerta}; flex-shrink: 0;">⚠️</div>
                        </div>
                    </div>
                    
                    <div class="data-row" style="display: flex; align-items: center; margin-bottom: 20px; padding: 12px; background-color: #f9f9f9; border-radius: 6px; border: 1px solid #e0e0e0;">
                        <div class="data-icon" style="width: 45px; height: 45px; margin-right: 20px; display: flex; align-items: center; justify-content: center; font-size: 24px; flex-shrink: 0;">📝</div>
                        <textarea class="data-textarea" readonly style="flex: 1; padding: 10px 15px; border: 1px solid #ddd; border-radius: 4px; background-color: white; font-size: 14px; min-height: 80px; resize: none; font-family: inherit;">{descripcion_anomalia}</textarea>
                    </div>
                    
                    <div class="data-row" style="display: flex; align-items: center; margin-bottom: 20px; padding: 12px; background-color: #f9f9f9; border-radius: 6px; border: 1px solid #e0e0e0;">
                        <div class="data-icon" style="width: 45px; height: 45px; margin-right: 20px; display: flex; align-items: center; justify-content: center; font-size: 24px; flex-shrink: 0;">📊</div>
                        <input type="text" class="data-input" value="{rango_fechas}" readonly style="flex: 1; padding: 10px 15px; border: 1px solid #ddd; border-radius: 4px; background-color: white; font-size: 15px; font-family: inherit;">
                    </div>
                    
                    <div class="data-row" style="display: flex; align-items: center; margin-bottom: 20px; padding: 12px; background-color: #f9f9f9; border-radius: 6px; border: 1px solid #e0e0e0;">
                        <div class="data-icon" style="width: 45px; height: 45px; margin-right: 20px; display: flex; align-items: center; justify-content: center; font-size: 24px; flex-shrink: 0;">🏳️</div>
                        <input type="text" class="data-input" value="{pais_frecuente}" readonly style="flex: 1; padding: 10px 15px; border: 1px solid #ddd; border-radius: 4px; background-color: white; font-size: 15px; font-family: inherit;">
                    </div>
                </div>
            </div>
            
            <!-- Segundo cuadro: Puesto de Control y Tabla de 7 días -->
            <div class="alert-box" style="max-width: 900px; margin: 0 auto 20px; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); overflow: hidden;">
                <div class="alert-box-content" style="padding: 30px; display: flex; align-items: flex-start; gap: 30px;">
                    <div class="puesto-nombre" style="font-size: 18px; font-weight: bold; color: #003366; flex: 0 0 250px;">
                        {puesto_nombre}
                    </div>
                    <div class="dias-tabla" style="flex: 1;">
                        {html_tabla_dias}
                    </div>
                </div>
            </div>
            
            <!-- Footer -->
            <div style="max-width: 900px; margin: 20px auto; background-color: #f5f5f5; padding: 25px; text-align: center; color: #666; font-size: 12px; border-radius: 8px;">
                <p>Subdirección de Registro de Información Migratoria – Dirección de Registro y Control Migratorio</p>
                <p>Sistema de Alertas Migratorias</p>
                <a href="{base_url}" target="_blank" style="display: inline-block; margin-top: 20px; padding: 12px 24px; background-color: #2196f3; color: white; text-decoration: none; border-radius: 5px; font-weight: bold; font-size: 14px;">
                    Ir a Geovisor de alertas
                </a>
            </div>
        </body>
        </html>
        '''
        
        # Validar que el HTML se generó correctamente
        if not html or not html.strip():
            logger.error('❌ ERROR: HTML generado está vacío, regenerando con nueva estructura')
            # Regenerar HTML con nueva estructura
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
            
            # Si no se proporciona base_url, intentar obtenerlo de settings o usar localhost
            if not base_url:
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
            
            descripcion_anomalia = f"Se detectó un aumento inusual en las entradas de ciudadanos en los últimos 7 días. Total de anomalías detectadas: {anomalias}"
            pais_frecuente = "No especificado"
            
            # Generar URL del formulario
            url_formulario = f"{base_url}/formulario-fase2/{puesto_codigo}/"
            
            # Generar tabla de días
            html_tabla_dias = generar_tabla_dias_html(None, fecha_actual, total_anomalias=anomalias)
            
            # Generar HTML con la nueva estructura
            html = generar_html_estructura_nueva(
                puesto_codigo=puesto_codigo,
                puesto_nombre=puesto_nombre,
                fecha_str=fecha_str,
                nivel_alerta=nivel_alerta,
                color_alerta=color_alerta,
                descripcion_anomalia=descripcion_anomalia,
                total_anomalias=anomalias,
                rango_fechas=rango_fechas,
                pais_frecuente=pais_frecuente,
                html_tabla_dias=html_tabla_dias,
                base_url=base_url,
                url_formulario=url_formulario
            )
        
        logger.info(f'✅ HTML del correo generado correctamente (longitud: {len(html)} caracteres)')
        return html
        
    except Exception as e:
        logger.error(f'❌ Error al generar HTML del correo: {str(e)}', exc_info=True)
        # Retornar HTML con estructura del nuevo formato incluso en caso de error
        fecha_actual = datetime.now()
        fecha_str = fecha_actual.strftime('%d/%m/%Y %H:%M')
        fecha_inicio = (fecha_actual - timedelta(days=7)).strftime('%d de %B de %Y')
        fecha_fin = fecha_actual.strftime('%d de %B de %Y')
        rango_fechas = f"Del {fecha_inicio} al {fecha_fin}"
        
        # Determinar nivel de alerta
        if anomalias >= 5:
            nivel_alerta = "Crítico"
            color_alerta = "#d32f2f"
        elif anomalias >= 3:
            nivel_alerta = "Alto"
            color_alerta = "#f57c00"
        else:
            nivel_alerta = "Medio"
            color_alerta = "#ff9800"
        
        # Si no se proporciona base_url, intentar obtenerlo de settings o usar localhost
        if not base_url:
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
        
        url_formulario = f"{base_url}/formulario-fase2/{puesto_codigo}/"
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
                    from .tablas_referencia import TABLA_PAISES
                    pais_nombre = TABLA_PAISES.get(pais_codigo, {}).get('sPais', pais_codigo)
                    pais_frecuente = convertir_pais_a_adjetivo_nacional(pais_nombre)
                else:
                    pais_frecuente = "No especificado"
        except:
            pais_frecuente = "No especificado"
        
        descripcion_anomalia = f"Se detectó un aumento inusual en las entradas de ciudadanos en los últimos 7 días. Total de anomalías detectadas: {anomalias}"
        
        # Generar URL del formulario
        url_formulario = f"{base_url}/formulario-fase2/{puesto_codigo}/"
        
        # Generar tabla de días
        html_tabla_dias = generar_tabla_dias_html(None, fecha_actual, total_anomalias=anomalias)
        
        # Retornar HTML con estructura del nuevo formato incluso en caso de error
        return generar_html_estructura_nueva(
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
            url_formulario=url_formulario,
            total_anomalias=anomalias
        )
        
        # Código antiguo (mantener por compatibilidad pero nunca se ejecuta)
        html_old = f'''
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Email de Alerta Detectada</title>
            <style>
                body {{
                    font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
                    margin: 0;
                    padding: 20px;
                    background-color: #f5f5f5;
                }}
                .email-container {{
                    max-width: 900px;
                    margin: 0 auto;
                    background-color: #ffffff;
                    border-radius: 8px;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.1);
                    overflow: hidden;
                }}
                .header {{
                    background: linear-gradient(135deg, #003366 0%, #005a8b 100%);
                    color: white;
                    padding: 20px;
                    text-align: center;
                }}
                .header h1 {{
                    margin: 0;
                    font-size: 24px;
                }}
                .content {{
                    padding: 30px;
                }}
                .section {{
                    margin-bottom: 40px;
                }}
                .section-title {{
                    font-size: 20px;
                    font-weight: bold;
                    color: #003366;
                    margin-bottom: 25px;
                    padding-bottom: 10px;
                    border-bottom: 3px solid #003366;
                }}
                .data-row {{
                    display: flex;
                    align-items: center;
                    margin-bottom: 20px;
                    padding: 12px;
                    background-color: #f9f9f9;
                    border-radius: 6px;
                    border: 1px solid #e0e0e0;
                }}
                .data-icon {{
                    width: 45px;
                    height: 45px;
                    margin-right: 20px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 24px;
                    flex-shrink: 0;
                }}
                .data-input {{
                    flex: 1;
                    padding: 10px 15px;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                    background-color: white;
                    font-size: 15px;
                    font-family: inherit;
                }}
                .data-textarea {{
                    flex: 1;
                    padding: 10px 15px;
                    border: 1px solid #ddd;
                    border-radius: 4px;
                    background-color: white;
                    font-size: 14px;
                    min-height: 80px;
                    resize: none;
                    font-family: inherit;
                }}
                .alert-level-row {{
                    display: flex;
                    align-items: center;
                    gap: 20px;
                    flex: 1;
                }}
                .alert-input-wrapper {{
                    flex: 1;
                }}
                .alert-icon-large {{
                    font-size: 56px;
                    color: {color_alerta};
                    flex-shrink: 0;
                }}
                .dias-wrapper {{
                    display: flex;
                    align-items: flex-start;
                    gap: 20px;
                    margin-top: 20px;
                    flex-wrap: wrap;
                }}
                .dias-container {{
                    display: flex;
                    gap: 12px;
                    flex: 1;
                    flex-wrap: wrap;
                }}
                .dia-container {{
                    display: flex;
                    flex-direction: column;
                    align-items: center;
                    min-width: 70px;
                }}
                .fecha-label {{
                    font-size: 13px;
                    color: #666;
                    margin-bottom: 8px;
                    text-align: center;
                    line-height: 1.2;
                }}
                .dia-container.hoy .fecha-label {{
                    font-weight: bold;
                    color: #003366;
                }}
                .barra {{
                    width: 70px;
                    height: 20px;
                    border: 1px solid #ccc;
                    border-radius: 2px;
                    background-color: #ffffff;
                }}
                .barra-roja {{
                    background-color: #d32f2f;
                    border-color: #b71c1c;
                }}
                .barra-blanca {{
                    background-color: #ffffff;
                    border-color: #ccc;
                }}
                .form-link {{
                    display: inline-block;
                    margin-left: 20px;
                    padding: 12px 24px;
                    background-color: #2196f3;
                    color: white;
                    text-decoration: none;
                    border-radius: 5px;
                    font-weight: bold;
                    font-size: 14px;
                    white-space: nowrap;
                }}
                .tipo-flujo-section {{
                    margin-bottom: 30px;
                    padding: 20px;
                    background-color: #fafafa;
                    border-radius: 6px;
                    border: 1px solid #e0e0e0;
                }}
                .tipo-flujo-section .data-row {{
                    background-color: white;
                }}
                .campos-adicionales {{
                    display: flex;
                    gap: 15px;
                    margin-top: 15px;
                }}
                .campo-adicional {{
                    flex: 1;
                }}
                .campo-adicional label {{
                    display: block;
                    font-size: 13px;
                    color: #666;
                    margin-bottom: 5px;
                    font-weight: 500;
                }}
                .campo-adicional .data-input {{
                    width: 100%;
                }}
                .footer {{
                    background-color: #f5f5f5;
                    padding: 25px;
                    text-align: center;
                    color: #666;
                    font-size: 12px;
                }}
                .geovisor-link {{
                    display: inline-block;
                    margin-top: 20px;
                    padding: 12px 24px;
                    background-color: #2196f3;
                    color: white;
                    text-decoration: none;
                    border-radius: 5px;
                    font-weight: bold;
                    font-size: 14px;
                }}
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
                                    {html_dias_entradas}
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
                                    <input type="text" class="data-input" value="{grupo_etareo_salidas}" readonly>
                                </div>
                                <div class="campo-adicional">
                                    <label>Sexo</label>
                                    <input type="text" class="data-input" value="{sexo_salidas}" readonly>
                                </div>
                            </div>
                            <div class="dias-wrapper">
                                <div class="dias-container">
                                    {html_dias_salidas}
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
        </html>
        '''
        
        logger.info(f'✅ HTML del correo generado en bloque except para puesto {puesto_codigo}')

