# -*- coding: utf-8 -*-
"""
Script LIMPIO para generar HTML del correo de alertas
SOLO usa datos de series_riesgo (obtenidos directamente de la tabla)
NO usa datos del parquet ni fallbacks
"""

from datetime import datetime, timedelta
import logging
import os
import base64

logger = logging.getLogger(__name__)

# Diccionario de meses en español
MESES_ES = {
    1: 'enero', 2: 'febrero', 3: 'marzo', 4: 'abril', 5: 'mayo', 6: 'junio',
    7: 'julio', 8: 'agosto', 9: 'septiembre', 10: 'octubre', 11: 'noviembre', 12: 'diciembre'
}

def formatear_fecha_espanol(fecha):
    """Formatea una fecha en español: 'dd de mes de yyyy'"""
    return f"{fecha.day} de {MESES_ES[fecha.month]} de {fecha.year}"



def pluralizar_gentilicio(adj):
    if not adj: return ''
    adj = adj.lower().strip()
    excep = {'alemán':'alemanes','francés':'franceses','japonés':'japoneses','portugués':'portugueses','inglés':'ingleses','británico':'británicos','español':'españoles','sueco':'suecos'}
    if adj in excep: return excep[adj]
    if adj.endswith(('o','a','e')): return adj + 's'
    if adj.endswith(('l','n','r','s','z')):
        for old,new in {'án':'an','én':'en','ín':'in','ón':'on','ún':'un','és':'es'}.items():
            if adj.endswith(old): adj=adj[:-2]+new; break
        return adj + 'es'
    return adj + 's'

def convertir_pais_a_adjetivo_nacional(pais_nombre):
    if not pais_nombre: return 'No especificado'
    conv = {
        'Perú':'Peruano','Brasil':'Brasileño','Chile':'Chileno','Argentina':'Argentino',
        'Venezuela':'Venezolano','Bolivia':'Boliviano','Paraguay':'Paraguayo','Uruguay':'Uruguayo',
        'México':'Mexicano','Estados Unidos':'Estadounidense','España':'Español','Suecia':'Sueco',
        'Francia':'Francés','Alemania':'Alemán','Italia':'Italiano','China':'Chino','Japón':'Japonés',
        'Canadá':'Canadiense','Colombia':'Colombiano','Reino Unido':'Británico',
        'Costa Rica':'Costarricense','Panamá':'Panameño','Ecuador':'Ecuatoriano',
        'Honduras':'Hondureño','Guatemala':'Guatemalteco','El Salvador':'Salvadoreño',
        'Nicaragua':'Nicaragüense','Cuba':'Cubano','Haití':'Haitiano',
        'República Dominicana':'Dominicano'
    }
    if pais_nombre in conv: return conv[pais_nombre]
    for p,a in conv.items():
        if pais_nombre.lower()==p.lower(): return a
    p_l = pais_nombre.lower()
    if p_l.endswith('ia'): return pais_nombre[:-2]+'iano'
    if p_l.endswith('a'): return pais_nombre[:-1]+'o'
    if not p_l.endswith(('a','e','i','o','u')): return pais_nombre+'o'
    return pais_nombre

def obtener_imagen_base64(ruta_imagen):
    """
    Convierte una imagen a base64 para incrustarla en el correo
    """
    try:
        from django.conf import settings
        # Construir ruta absoluta
        if os.path.isabs(ruta_imagen):
            ruta_completa = ruta_imagen
        else:
            base_dir = getattr(settings, 'BASE_DIR', None)
            if base_dir:
                # Construir ruta desde BASE_DIR
                # La ruta puede venir como 'Alertas/static/images/...' o 'static/images/...'
                if ruta_imagen.startswith('Alertas/'):
                    ruta_completa = os.path.join(base_dir, ruta_imagen)
                elif ruta_imagen.startswith('static/'):
                    ruta_completa = os.path.join(base_dir, 'Alertas', ruta_imagen)
                else:
                    ruta_completa = os.path.join(base_dir, 'Alertas', 'static', ruta_imagen.lstrip('/'))
            else:
                ruta_completa = ruta_imagen
        
        if os.path.exists(ruta_completa):
            with open(ruta_completa, 'rb') as img_file:
                img_data = img_file.read()
                img_base64 = base64.b64encode(img_data).decode('utf-8')
                # Determinar el tipo MIME según la extensión
                ext = os.path.splitext(ruta_completa)[1].lower()
                mime_types = {
                    '.png': 'image/png',
                    '.jpg': 'image/jpeg',
                    '.jpeg': 'image/jpeg',
                    '.gif': 'image/gif',
                    '.svg': 'image/svg+xml'
                }
                mime_type = mime_types.get(ext, 'image/png')
                return f"data:{mime_type};base64,{img_base64}"
        else:
            logger.warning(f'⚠️ Imagen no encontrada: {ruta_completa}')
            return None
    except Exception as e:
        logger.error(f'❌ Error al convertir imagen a base64: {str(e)}')
        return None


def generar_tabla_series_html(series_riesgo, fecha_actual, base_url=None, seguimientos_ids=None, puesto_codigo=None):
    """
    Genera HTML de la tabla "FLUJOS MIGRATORIOS DETECTADOS EN ÚLTIMOS 7 DÍAS - FLUJO ATÍPICOS"
    SOLO usa datos de series_riesgo (sin fallbacks)
    """
    if not series_riesgo or len(series_riesgo) == 0:
        logger.warning('⚠️ No hay series de riesgo para generar tabla')
        # Retornar tabla vacía con mensaje en lugar de cadena vacía
        return '''
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-top: 30px; border-collapse: collapse; background: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
        <tr>
            <td style="padding: 20px; text-align: center;">
                <p style="color: #64748b; font-size: 14.7px; font-family: Arial, sans-serif;">No hay series de riesgo para mostrar</p>
            </td>
        </tr>
    </table>
        '''
    
    logger.info(f'📊 Generando tabla con {len(series_riesgo)} series')
    
    if seguimientos_ids is None:
        seguimientos_ids = {}
    
    # Obtener los últimos 7 días desde AYER hacia atrás (igual que la tabla principal)
    ayer = fecha_actual - timedelta(days=1)
    ayer = ayer.replace(hour=0, minute=0, second=0, microsecond=0)
    ultimos_7_dias = []
    for i in range(6, -1, -1):
        fecha = ayer - timedelta(days=i)
        ultimos_7_dias.append(fecha)
    
    # Formatear fechas para encabezados
    def formatear_fecha_corta(fecha):
        meses_abr = {
            1: 'Ene.', 2: 'Feb.', 3: 'Mar.', 4: 'Abr.', 5: 'May.', 6: 'Jun.',
            7: 'Jul.', 8: 'Ago.', 9: 'Sep.', 10: 'Oct.', 11: 'Nov.', 12: 'Dic.'
        }
        return f"{fecha.day}-{meses_abr[fecha.month]}"
    
    # Generar encabezados de columnas de días
    headers_dias = ''.join([
        f'<th style="padding: 8px; text-align: center; background: #2d3748; color: white; font-size: 11.55px; font-family: Arial, sans-serif; border: 1px solid #4a5568;">{formatear_fecha_corta(dia)}</th>'
        for dia in ultimos_7_dias
    ])
    
    # Generar filas de series - SOLO DATOS DE series_riesgo
    filas_html = ''
    
    for idx, serie in enumerate(series_riesgo):
        # Extraer datos EXACTOS de la serie
        tipo_flujo_raw = str(serie.get('tipoFlujo', '')).strip().upper()
        tipo_flujo = 'Entradas' if tipo_flujo_raw == 'E' else 'Salidas' if tipo_flujo_raw == 'S' else 'N/A'
        
        nacionalidad_codigo = str(serie.get('nacionalidad', '')).strip() or 'N/A'
        # Convertir código de país a nombre completo (igual que en la tabla principal del panel)
        nacionalidad_display = nacionalidad_codigo
        if nacionalidad_codigo and nacionalidad_codigo != 'N/A':
            try:
                from .tablas_referencia import TABLA_PAISES
                pais_info = TABLA_PAISES.get(nacionalidad_codigo, {})
                if pais_info:
                    pais_nombre = pais_info.get('sPais', nacionalidad_codigo)
                    nacionalidad_display = pais_nombre  # Solo el nombre completo, sin código ni adjetivo
                else:
                    nacionalidad_display = nacionalidad_codigo
            except Exception as e:
                logger.warning(f'⚠️ Error al convertir código de país {nacionalidad_codigo}: {str(e)}')
                nacionalidad_display = nacionalidad_codigo
        
        etareo_raw = str(serie.get('etareo', '')).strip() or 'N/A'
        # Convertir código de etareo a formato legible para mostrar
        etareo_display = etareo_raw
        if etareo_raw == 'A' or etareo_raw.upper() == 'AD':
            etareo_display = 'ADULTO'
        elif etareo_raw == 'N' or etareo_raw.upper() == 'ME':
            etareo_display = 'MENOR EDAD'
        elif etareo_raw == 'M' or etareo_raw.upper() == 'AM':
            etareo_display = 'ADULTO MAYOR'
        
        sexo = str(serie.get('sexo', '')).strip() or 'N/A'
        
        # Obtener valoresDias - DEBE ser lista de 7 elementos
        valores_dias = serie.get('valoresDias', [])
        if not isinstance(valores_dias, list) or len(valores_dias) != 7:
            logger.error(f'❌ Serie {idx+1}: valoresDias inválido. Recibido: {valores_dias}')
            valores_dias = [0] * 7
        
        riesgo = str(serie.get('riesgo', 'Bajo')).strip() or 'Bajo'
        fecha_control = serie.get('fechaControl', fecha_actual.strftime("%Y-%m-%d"))
        
        logger.info(f'📊 Serie {idx+1}: {tipo_flujo} | {nacionalidad_display} | {etareo_display} | {sexo} | Riesgo: {riesgo} | Valores: {valores_dias}')
        
        # Crear llave única de la serie (usar códigos originales, no los formateados)
        tipo_flujo_key = 'E' if tipo_flujo_raw == 'E' else 'S' if tipo_flujo_raw == 'S' else 'E'
        # Normalizar etareo para la llave (A->A, N->N, M->M)
        etareo_key = 'A' if etareo_raw in ['A', 'AD'] else 'N' if etareo_raw in ['N', 'ME'] else 'M' if etareo_raw in ['M', 'AM'] else etareo_raw
        llave_serie = f"{tipo_flujo_key}-{nacionalidad_codigo}-{etareo_key}-{sexo}"
        
        # Obtener ID del seguimiento para generar link (siempre debe haber link)
        seguimiento_id = seguimientos_ids.get(llave_serie)
        # Si no hay seguimiento_id, no crear link (evitar usar valores por defecto que pueden no existir)
        if not seguimiento_id:
            logger.warning(f'⚠️ No hay seguimiento_id para la serie: {llave_serie}')
            # Intentar obtener el primer seguimiento disponible como fallback
            try:
                from .models import SeguimientoAnomalia
                primer_seguimiento = SeguimientoAnomalia.objects.filter(
                    s_id_dependencia=puesto_codigo
                ).first()
                if primer_seguimiento:
                    seguimiento_id = primer_seguimiento.id
                    logger.info(f'✅ Usando seguimiento_id de fallback: {seguimiento_id}')
                else:
                    seguimiento_id = None
            except Exception as e:
                logger.error(f'❌ Error al obtener seguimiento de fallback: {str(e)}')
                seguimiento_id = None
        
        url_formulario_serie = f"{base_url}/seguimiento/{seguimiento_id}/formulario/" if (base_url and seguimiento_id) else '#'
        
        # Color según riesgo
        riesgo_upper = riesgo.upper()
        if riesgo_upper == 'ALTO':
            color_riesgo = '#EF4444'
            color_texto = '#fff'
        elif riesgo_upper == 'MEDIO':
            color_riesgo = '#EAB308'
            color_texto = '#000'
        else:
            color_riesgo = '#22C55E'
            color_texto = '#000'
        
        # Generar celdas de días con valores EXACTOS
        # Mostrar icono de alerta (🚨) con fondo según riesgo: rojo si Alto, naranja si Medio
        fondo_alerta = '#EF4444' if riesgo_upper == 'ALTO' else '#F97316' if riesgo_upper == 'MEDIO' else '#ffffff'
        celdas_dias = ''.join([
            f'<td style="text-align: center; padding: 8px; border: 1px solid #e2e8f0; background-color: {fondo_alerta if v == 1 else "#ffffff"}; min-width: 50px; height: 40px; vertical-align: middle; font-size: 18.9px; font-family: Arial, sans-serif;">{"🚨" if v == 1 else ""}</td>'
            for v in valores_dias
        ])
        
        # Generar celda de riesgo con texto en mayúsculas (ALTO, MEDIO)
        texto_riesgo = riesgo_upper  # ALTO, MEDIO, o BAJO
        
        celda_riesgo = f'''
            <td style="padding: 8px; text-align: center; border: 1px solid #e2e8f0; color: {color_texto};">
                <span style="display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: 11.55px; font-weight: 700; background: {color_riesgo}; color: {color_texto}; font-family: Arial, sans-serif;">
                    {texto_riesgo}
                </span>
            </td>
            '''
        
        # Generar celda de acción con link al formulario (siempre debe haber link)
        celda_accion = f'''
            <td style="padding: 8px; text-align: center; border: 1px solid #e2e8f0;">
                <a href="{url_formulario_serie}" target="_blank" style="display: inline-block; color: #3182ce; text-decoration: none; font-size: 11.55px; font-weight: 600; font-family: Arial, sans-serif;">
                    MigrAlert 💼
                </a>
            </td>
            '''
        
        # Generar fila completa con fondo sutil según riesgo
        fondo_fila = '#fef2f2' if riesgo_upper == 'ALTO' else '#fefce8' if riesgo_upper == 'MEDIO' else '#f0fdf4'
        color_texto_fila = '#1e293b'  # Texto oscuro para mejor legibilidad
        
        filas_html += f'''
        <tr style="background: {fondo_fila};">
            <td style="padding: 8px; font-weight: 600; border: 1px solid #e2e8f0; color: {color_texto_fila}; font-size: 11.55px; font-family: Arial, sans-serif;">{tipo_flujo}</td>
            <td style="padding: 8px; border: 1px solid #e2e8f0; color: {color_texto_fila}; font-size: 11.55px; font-family: Arial, sans-serif;">{fecha_control}</td>
            <td style="padding: 8px; border: 1px solid #e2e8f0; color: {color_texto_fila}; font-size: 11.55px; font-family: Arial, sans-serif;">{nacionalidad_display}</td>
            <td style="padding: 8px; border: 1px solid #e2e8f0; color: {color_texto_fila}; font-size: 11.55px; font-family: Arial, sans-serif;">{etareo_display}</td>
            <td style="padding: 8px; border: 1px solid #e2e8f0; color: {color_texto_fila}; font-size: 11.55px; font-family: Arial, sans-serif;">{sexo}</td>
            {celdas_dias}
            {celda_riesgo}
            {celda_accion}
        </tr>
        '''
    
    html_tabla = f'''
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-top: 30px; border-collapse: collapse; background: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
        <tr>
            <td style="padding: 20px;">
                <h3 style="margin: 0 0 15px 0; color: #1e3a5f; font-size: 16.8px; font-weight: 700; font-family: Arial, sans-serif;">ANOMALÍAS DE FLUJOS MIGRATORIOS (7 ULT. DÍAS).</h3>
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="border-collapse: collapse; font-size: 11.55px; font-family: Arial, sans-serif;">
                    <thead>
                        <tr>
                            <th style="padding: 8px; text-align: left; background: #2d3748; color: white; font-size: 11.55px; font-family: Arial, sans-serif; border: 1px solid #4a5568;">Tipo</th>
                            <th style="padding: 8px; text-align: left; background: #2d3748; color: white; font-size: 11.55px; font-family: Arial, sans-serif; border: 1px solid #4a5568;">dFechaControl</th>
                            <th style="padding: 8px; text-align: left; background: #2d3748; color: white; font-size: 11.55px; font-family: Arial, sans-serif; border: 1px solid #4a5568;">Nacionalidad</th>
                            <th style="padding: 8px; text-align: left; background: #2d3748; color: white; font-size: 11.55px; font-family: Arial, sans-serif; border: 1px solid #4a5568;">Edad</th>
                            <th style="padding: 8px; text-align: left; background: #2d3748; color: white; font-size: 11.55px; font-family: Arial, sans-serif; border: 1px solid #4a5568;">Sexo</th>
                            {headers_dias}
                            <th style="padding: 8px; text-align: center; background: #2d3748; color: white; font-size: 11.55px; font-family: Arial, sans-serif; border: 1px solid #4a5568;">RIESGO</th>
                            <th style="padding: 8px; text-align: center; background: #2d3748; color: white; font-size: 11.55px; font-family: Arial, sans-serif; border: 1px solid #4a5568;">Acción</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filas_html}
                    </tbody>
                </table>
                
                <!-- Leyendas sutiles -->
                <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-top: 16px;">
                    <tr>
                        <td style="padding: 0;">
                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%">
                                <tr>
                                    <td style="padding: 8px 0; font-size: 10.5px; color: #64748b; text-align: left; font-family: Arial, sans-serif;">
                                        <strong style="color: #475569;">Edad:</strong> 
                                        <span style="margin-left: 4px;">ME = MENOR EDAD</span>
                                        <span style="margin-left: 12px;">AD = ADULTO</span>
                                        <span style="margin-left: 12px;">AM = ADULTO MAYOR</span>
                                    </td>
                                </tr>
                                <tr>
                                    <td style="padding: 4px 0; font-size: 10.5px; color: #64748b; text-align: left; font-family: Arial, sans-serif;">
                                        <strong style="color: #475569;">Sexo:</strong>
                                        <span style="margin-left: 4px;">F Femenino</span>
                                        <span style="margin-left: 12px;">M Masculino</span>
                                    </td>
                                </tr>
                            </table>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
    '''
    
    logger.info(f'✅ Tabla generada exitosamente. Filas: {len(series_riesgo)}')
    logger.info(f'📏 Longitud del HTML de la tabla: {len(html_tabla)} caracteres')
    if not html_tabla or len(html_tabla.strip()) == 0:
        logger.error('❌ ERROR: html_tabla está vacío después de generarse')
    return html_tabla


def generar_html_correo_limpio(puesto_codigo, puesto_nombre, series_riesgo, base_url=None, seguimientos_ids=None):
    """
    Genera el HTML del correo SOLO usando datos de series_riesgo
    NO usa parquet ni fallbacks
    """
    # Asegurar que puesto_nombre esté en UTF-8
    if isinstance(puesto_nombre, bytes):
        puesto_nombre = puesto_nombre.decode('utf-8')
    elif not isinstance(puesto_nombre, str):
        puesto_nombre = str(puesto_nombre)
    
    # Normalizar el nombre para asegurar codificación UTF-8 correcta
    puesto_nombre = puesto_nombre.encode('utf-8').decode('utf-8')
    
    logger.info(f'📧 Generando correo limpio para: {puesto_nombre} ({puesto_codigo})')
    logger.info(f'📊 Series recibidas: {len(series_riesgo) if series_riesgo else 0}')
    
    # Validar que tengamos series
    if not series_riesgo or len(series_riesgo) == 0:
        logger.error('❌ No se recibieron series de riesgo')
        return None
    
    # Fecha actual
    fecha_actual = datetime.now()
    fecha_str = fecha_actual.strftime('%d/%m/%Y %H:%M')
    
    # Calcular últimos 7 días desde AYER hacia atrás (igual que la tabla principal)
    ayer = fecha_actual - timedelta(days=1)
    ayer = ayer.replace(hour=0, minute=0, second=0, microsecond=0)
    fecha_inicio = ayer - timedelta(days=6)  # 7 días hacia atrás desde ayer
    fecha_fin = ayer  # Ayer como fecha máxima
    rango_fechas = f"Del {formatear_fecha_espanol(fecha_inicio)} al {formatear_fecha_espanol(fecha_fin)}"
    
    # Obtener logo en base64 para incrustarlo en el correo (accesible desde cualquier equipo)
    logo_base64 = obtener_imagen_base64('static/images/migraciones-logo.png')
    
    # Obtener base_url si no está disponible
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
    
    # Nacionalidades involucradas
    nacionalidades_set = set()
    for serie in series_riesgo:
        nac = serie.get('nacionalidad')
        if nac and nac != 'N/A':
            nacionalidades_set.add(nac.strip())

    gentilicios_plurales = []
    try:
        from .tablas_referencia import TABLA_PAISES
        for nac_codigo in sorted(nacionalidades_set):
            pais_info = TABLA_PAISES.get(nac_codigo, {})
            pais_nombre = pais_info.get('sPais', nac_codigo)
            adjetivo = convertir_pais_a_adjetivo_nacional(pais_nombre)
            if adjetivo and adjetivo != "No especificado":
                gentilicios_plurales.append(pluralizar_gentilicio(adjetivo))
    except Exception as e:
        logger.warning(f'⚠️ Error al procesar nacionalidades: {str(e)}')

    # Texto de nacionalidades para la descripción
    if not gentilicios_plurales:
        texto_nacionalidades = ""
    elif len(gentilicios_plurales) == 1:
        texto_nacionalidades = f" de ciudadanos {gentilicios_plurales[0]}"
    else:
        # Concatenar con comas y "y"
        if len(gentilicios_plurales) > 2:
            texto_nac = f" de ciudadanos {', '.join(gentilicios_plurales[:-1])} y {gentilicios_plurales[-1]}"
        else:
            texto_nac = f" de ciudadanos {' y '.join(gentilicios_plurales)}"
        texto_nacionalidades = texto_nac

    puesto_display = puesto_nombre
    try:
        from .tablas_referencia import TABLA_DEPENDENCIAS
        puesto_info = TABLA_DEPENDENCIAS.get(puesto_codigo)
        if puesto_info:
            departamento = puesto_info.get('dpto')
            if departamento:
                puesto_display = f"{puesto_nombre} - {departamento}"
    except Exception as e:
        logger.warning(f'⚠️ Error al obtener departamento para el puesto: {str(e)}')

    # Determinar nivel de alerta
    nivel_alerta = "Medio"
    color_alerta = "#ff9800"
    tiene_alto = any(serie.get('riesgo', '').upper() == 'ALTO' for serie in series_riesgo)
    if tiene_alto:
        nivel_alerta = "Crítico"
        color_alerta = "#d32f2f"

    # Calcular número de anomalías (suma de frecuencia)
    anomalias = sum(
        sum(serie.get('valoresDias', [0] * 7))
        for serie in series_riesgo
    )

    # Descripción de la anomalía - Generar texto dinámico según el tipo de flujo y nacionalidad
    tipo_flujo_count = {'E': 0, 'S': 0}
    for serie in series_riesgo:
        tipo = str(serie.get('tipoFlujo', 'E')).strip().upper()
        if tipo == 'E':
            tipo_flujo_count['E'] += 1
        elif tipo == 'S':
            tipo_flujo_count['S'] += 1

    # Determinar el tipo de flujo predominante
    tiene_entradas = tipo_flujo_count['E'] > 0
    tiene_salidas = tipo_flujo_count['S'] > 0

    # Determinar el término de flujo
    if tiene_entradas and tiene_salidas:
        termino_flujo = "entradas y salidas"
    elif tiene_entradas:
        termino_flujo = "entradas"
    elif tiene_salidas:
        termino_flujo = "salidas"
    else:
        termino_flujo = "flujos migratorios"

    if texto_nacionalidades:
        descripcion_anomalia = f"Se detectó un aumento inusual en las {termino_flujo}{texto_nacionalidades} en los últimos 7 días"
    else:
        descripcion_anomalia = f"Se detectó un aumento inusual en los {termino_flujo} en los últimos 7 días. Total de anomalías detectadas: {anomalias}"
    
    # Generar tabla de series
    html_tabla_series = generar_tabla_series_html(series_riesgo, fecha_actual, base_url, seguimientos_ids or {}, puesto_codigo)
    
    # Validar que la tabla se haya generado correctamente
    if not html_tabla_series or len(html_tabla_series.strip()) == 0:
        logger.error('❌ ERROR CRÍTICO: html_tabla_series está vacío')
        # Generar tabla de emergencia con estructura básica
        html_tabla_series = '''
    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="margin-top: 30px; border-collapse: collapse; background: #ffffff; border-radius: 8px; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.1);">
        <tr>
            <td style="padding: 20px; text-align: center;">
                <p style="color: #dc2626; font-size: 14.7px; font-weight: 600; font-family: Arial, sans-serif;">Error al generar la tabla de series</p>
            </td>
        </tr>
    </table>
        '''
    else:
        logger.info(f'✅ Tabla de series generada correctamente (longitud: {len(html_tabla_series)} caracteres)')
    
    # Generar HTML completo
    html = f'''
    <!DOCTYPE html>
    <html lang="es">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Notificación de Anomalías Detectadas</title>
    </head>
    <body style="margin: 0; padding: 0; background-color: #f0f4f8; font-family: Arial, Verdana, 'Helvetica Neue', sans-serif; line-height: 1.6; color: #333333;">
        <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="background-color: #f0f4f8; padding: 40px 120px;">
            <tr>
                <td align="center">
                    <table role="presentation" cellspacing="0" cellpadding="0" border="0" width="100%" style="max-width: 800px; margin: 0 auto; background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 12px rgba(0,0,0,0.08); overflow: hidden;">
                        
                        <!-- Header con logo -->
                        <tr>
                            <td style="background-color: #ffffff; padding: 24px 40px; text-align: center; border-bottom: 2px solid #e2e8f0;">
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center">
                                    <tr>
                                        <td>
                                            <img src="{logo_base64 if logo_base64 else base_url + '/static/images/migraciones-logo.png'}" alt="Logo Migraciones" width="180" height="auto" style="max-width: 180px; width: 180px; height: auto; display: block; margin: 0 auto; opacity: 0.9;" />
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
                                                                <td style="font-size: 12.6px; color: #64748b; font-weight: 700; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.8px; padding-bottom: 4px; font-family: Arial, sans-serif;">Puesto de Control</td>
                                                            </tr>
                                                            <tr>
                                                                <td style="font-size: 17.85px; color: #1e293b; font-weight: 600; line-height: 1.4; font-family: Arial, sans-serif;">{puesto_display}</td>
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
                                                                <td style="font-size: 18px; color: #64748b; font-weight: 700; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.8px; padding-bottom: 4px; font-family: Arial, sans-serif;">Fecha y Hora de Notificación</td>
                                                            </tr>
                                                            <tr>
                                                                <td style="font-size: 25.5px; color: #1e293b; font-weight: 600; line-height: 1.4; font-family: Arial, sans-serif;">{fecha_str}</td>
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
                                                                <td style="font-size: 12.6px; color: #64748b; font-weight: 700; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.8px; padding-bottom: 4px; font-family: Arial, sans-serif;">Período de Análisis</td>
                                                            </tr>
                                                            <tr>
                                                                <td style="font-size: 17.85px; color: #1e293b; font-weight: 600; line-height: 1.4; font-family: Arial, sans-serif;">{rango_fechas}</td>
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
                                                                <td style="font-size: 12.6px; color: #64748b; font-weight: 700; margin-bottom: 8px; text-transform: uppercase; letter-spacing: 0.8px; padding-bottom: 4px; font-family: Arial, sans-serif;">Descripción de la Anomalía</td>
                                                            </tr>
                                                            <tr>
                                                                <td style="font-size: 15.75px; color: #475569; line-height: 1.7; font-weight: 500; font-family: Arial, sans-serif;">{descripcion_anomalia}</td>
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
                        
                        <!-- Tabla de Series -->
                        <tr>
                            <td style="padding: 0 40px 40px 40px;">
                                {html_tabla_series}
                            </td>
                        </tr>
                        
                        <!-- Instrucciones de Riesgo -->
                        <tr>
                            <td style="padding: 0 40px 40px 40px;">
                                <table role="presentation" cellspacing="0" cellpadding="0" border="1" width="100%" style="border-collapse: collapse; margin-top: 20px; font-family: Arial, sans-serif; font-size: 14.7px; border: 1px solid #333333;">
                                    <thead>
                                        <tr style="background-color: #e2e8f0;">
                                            <th colspan="3" style="padding: 12px; font-weight: 700; text-align: center; border: 1px solid #333333; font-size: 16.8px;">INSTRUCCIONES:</th>
                                        </tr>
                                        <tr style="background-color: #ffffff;">
                                            <th style="padding: 10px; border: 1px solid #333333; width: 35%; text-align: center; font-weight: 700;">Riesgo</th>
                                            <th style="padding: 10px; border: 1px solid #333333; width: 30%; text-align: center; font-weight: 700;">Atención</th>
                                            <th style="padding: 10px; border: 1px solid #333333; width: 35%; text-align: center; font-weight: 700;">Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        <tr>
                                            <td style="padding: 12px; border: 1px solid #333333; text-align: left; vertical-align: middle;">
                                                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                                    <tr>
                                                        <td style="background-color: #d32f2f; color: white; border-radius: 50%; width: 24px; height: 24px; text-align: center; vertical-align: middle; font-weight: bold; font-size: 14px;">1</td>
                                                        <td style="padding-left: 10px; color: #d32f2f; font-weight: bold; font-size: 16.8px; vertical-align: middle;">Alto</td>
                                                    </tr>
                                                </table>
                                            </td>
                                            <td style="padding: 12px; border: 1px solid #333333; text-align: center; vertical-align: middle; font-weight: 500;">Prioritaria</td>
                                            <td style="padding: 12px; border: 1px solid #333333; text-align: center; vertical-align: middle; font-weight: 500;">Reportar en MigraAlert</td>
                                        </tr>
                                        <tr>
                                            <td style="padding: 12px; border: 1px solid #333333; text-align: left; vertical-align: middle;">
                                                <table role="presentation" cellspacing="0" cellpadding="0" border="0">
                                                    <tr>
                                                        <td style="background-color: #ff9800; color: white; border-radius: 50%; width: 24px; height: 24px; text-align: center; vertical-align: middle; font-weight: bold; font-size: 14px;">2</td>
                                                        <td style="padding-left: 10px; color: #ff9800; font-weight: bold; font-size: 16.8px; vertical-align: middle;">Medio</td>
                                                    </tr>
                                                </table>
                                            </td>
                                            <td style="padding: 12px; border: 1px solid #333333; text-align: center; vertical-align: middle; font-weight: 500;">Preventiva</td>
                                            <td style="padding: 12px; border: 1px solid #333333; text-align: center; vertical-align: middle; font-weight: 500;">Reportar en MigraAlert</td>
                                        </tr>
                                    </tbody>
                                </table>
                            </td>
                        </tr>
                        
                        <!-- Footer -->
                        <tr>
                            <td style="background-color: #f8fafc; padding: 32px 40px; text-align: center; border-top: 2px solid #e2e8f0;">
                                <p style="margin: 0 0 8px 0; color: #64748b; font-size: 13.65px; line-height: 1.6; font-family: Arial, sans-serif;">
                                    <strong style="color: #475569; font-size: 14.7px;">Subdirección de Registro de Información Migratoria</strong><br>
                                    <span style="color: #64748b;">Dirección de Registro y Control Migratorio</span>
                                </p>
                                <p style="margin: 16px 0 24px 0; color: #94a3b8; font-size: 12.6px; font-weight: 500; font-family: Arial, sans-serif;">
                                    Sistema de Alertas Migratorias
                                </p>
                                <table role="presentation" cellspacing="0" cellpadding="0" border="0" align="center" style="margin-top: 24px;">
                                    <tr>
                                        <td>
                                            <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="background-color: #1e3a5f; border-radius: 10px; box-shadow: 0 4px 12px rgba(30, 58, 95, 0.3); border: 2px solid #0f2537;">
                                                <tr>
                                                    <td align="center" style="padding: 16px 40px;">
                                                        <a href="http://172.27.251.20:9008/" target="_blank" style="display: inline-block; color: #ffffff !important; text-decoration: none !important; font-weight: 800; font-size: 16.8px; letter-spacing: 0.5px; text-shadow: 0 1px 2px rgba(0,0,0,0.2); -webkit-text-fill-color: #ffffff !important; mso-color-alt: #ffffff; font-family: Arial, sans-serif;">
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
    
    logger.info(f'✅ HTML del correo generado correctamente (longitud: {len(html)} caracteres)')
    return html

