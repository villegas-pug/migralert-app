"""
Genera HTML del reporte completo de alertas para integrar en el correo
Replica toda la funcionalidad del script R Genera_Reporte_Alertas2.r
"""

import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from pathlib import Path
import logging
from .reporte_alertas import procesar_alertas, max_persistencia
from .tablas_referencia import TABLA_PAISES, TABLA_DEPENDENCIAS

logger = logging.getLogger(__name__)


def enriquecer_alertas_con_referencias(df_alertas):
    """
    Enriquece las alertas con información de países y dependencias
    Replica los left_join del script R
    """
    if df_alertas.empty:
        return df_alertas
    
    try:
        # Join con tabla de países
        df_alertas['sPais'] = df_alertas['sIdPaisNacionalidad'].map(
            lambda x: TABLA_PAISES.get(x, {}).get('sPais', '') if pd.notna(x) else ''
        )
        df_alertas['sContinente'] = df_alertas['sIdPaisNacionalidad'].map(
            lambda x: TABLA_PAISES.get(x, {}).get('sContinente', '') if pd.notna(x) else ''
        )
        
        # Join con tabla de dependencias
        df_alertas['establecimiento'] = df_alertas['sIdDependencia'].map(
            lambda x: TABLA_DEPENDENCIAS.get(str(x), {}).get('establecimiento', '') if pd.notna(x) else ''
        )
        df_alertas['cod_dpto'] = df_alertas['sIdDependencia'].map(
            lambda x: TABLA_DEPENDENCIAS.get(str(x), {}).get('cod_dpto', '') if pd.notna(x) else ''
        )
        df_alertas['dpto'] = df_alertas['sIdDependencia'].map(
            lambda x: TABLA_DEPENDENCIAS.get(str(x), {}).get('dpto', '') if pd.notna(x) else ''
        )
        
        # Completar dpto_inei en nivel 3 y 4 si está vacío
        mask = (df_alertas['nivel'].isin([3, 4])) & (df_alertas['dpto_inei'].isna() | (df_alertas['dpto_inei'] == ''))
        df_alertas.loc[mask, 'dpto_inei'] = df_alertas.loc[mask, 'cod_dpto']
        
        # Convertir tipos de datos
        df_alertas['nivel'] = df_alertas['nivel'].astype(str)
        df_alertas['sTipo'] = df_alertas['sTipo'].astype(str)
        
        # Agregar año, mes, día
        if 'dFechaControl' in df_alertas.columns:
            df_alertas['dFechaControl'] = pd.to_datetime(df_alertas['dFechaControl'])
            df_alertas['anio'] = df_alertas['dFechaControl'].dt.year.astype(str)
            df_alertas['mes'] = df_alertas['dFechaControl'].dt.month.astype(str)
            df_alertas['dia'] = df_alertas['dFechaControl'].dt.day.astype(str)
        
        # Convertir sSexo y etareo
        df_alertas['sSexo'] = df_alertas['sSexo'].map({'M': 'Masculino', 'F': 'Femenino'}).fillna(df_alertas['sSexo'])
        df_alertas['etareo'] = df_alertas['etareo'].map({
            'ME': '1 Menor Edad', 
            'AD': '2 Adulto', 
            'AM': '3 Adulto Mayor'
        }).fillna(df_alertas['etareo'])
        
        # Eliminar cod_dpto (como en el script R)
        if 'cod_dpto' in df_alertas.columns:
            df_alertas = df_alertas.drop(columns=['cod_dpto'])
        
        logger.info(f'✅ Alertas enriquecidas: {len(df_alertas)} registros')
        return df_alertas
        
    except Exception as e:
        logger.error(f'❌ Error al enriquecer alertas: {str(e)}', exc_info=True)
        return df_alertas


def generar_tabla_html_alertas(df_alertas, puesto_codigo=None):
    """
    Genera una tabla HTML con las alertas procesadas
    """
    if df_alertas.empty:
        return '<p style="color: #666; font-style: italic;">No se encontraron alertas para mostrar.</p>'
    
    # Filtrar por puesto si se especifica
    if puesto_codigo and 'sIdDependencia' in df_alertas.columns:
        df_filtrado = df_alertas[df_alertas['sIdDependencia'] == puesto_codigo].copy()
        if df_filtrado.empty:
            df_filtrado = df_alertas.copy()  # Si no hay coincidencias, mostrar todas
    else:
        df_filtrado = df_alertas.copy()
    
    # Limitar a las primeras 50 alertas para no hacer el correo muy largo
    df_filtrado = df_filtrado.head(50)
    
    # Definir columnas a mostrar
    columnas_mostrar = []
    if 'nivel' in df_filtrado.columns:
        columnas_mostrar.append(('Nivel', 'nivel'))
    if 'sTipo' in df_filtrado.columns:
        columnas_mostrar.append(('Tipo', 'sTipo'))
    if 'sPais' in df_filtrado.columns:
        columnas_mostrar.append(('País', 'sPais'))
    if 'sContinente' in df_filtrado.columns:
        columnas_mostrar.append(('Continente', 'sContinente'))
    if 'dpto' in df_filtrado.columns:
        columnas_mostrar.append(('Departamento', 'dpto'))
    if 'establecimiento' in df_filtrado.columns:
        columnas_mostrar.append(('Establecimiento', 'establecimiento'))
    if 'FRECUENCIA' in df_filtrado.columns:
        columnas_mostrar.append(('Frecuencia', 'FRECUENCIA'))
    if 'PERSISTENCIA' in df_filtrado.columns:
        columnas_mostrar.append(('Persistencia', 'PERSISTENCIA'))
    if 'RIESGO' in df_filtrado.columns:
        columnas_mostrar.append(('Riesgo', 'RIESGO'))
    if 'dFechaControl' in df_filtrado.columns:
        columnas_mostrar.append(('Fecha Control', 'dFechaControl'))
    
    # Generar HTML de la tabla
    html_tabla = '''
    <div style="margin: 20px 0; overflow-x: auto;">
        <table style="width: 100%; border-collapse: collapse; font-size: 12px; background-color: #fff;">
            <thead>
                <tr style="background: linear-gradient(135deg, #003366 0%, #005a8b 100%); color: white;">
    '''
    
    # Encabezados
    for nombre_col, _ in columnas_mostrar:
        html_tabla += f'<th style="padding: 12px 8px; text-align: left; border: 1px solid #ddd; font-weight: 600;">{nombre_col}</th>'
    
    html_tabla += '''
                </tr>
            </thead>
            <tbody>
    '''
    
    # Filas de datos
    for idx, row in df_filtrado.iterrows():
        # Determinar color de fondo según riesgo
        riesgo = str(row.get('RIESGO', '')).upper()
        bg_color = '#fff'
        if 'ALTO' in riesgo or '3' in riesgo:
            bg_color = '#ffebee'  # Rojo claro
        elif 'MEDIO' in riesgo or '2' in riesgo:
            bg_color = '#fff3e0'  # Naranja claro
        
        html_tabla += f'<tr style="background-color: {bg_color};">'
        
        for nombre_col, col_name in columnas_mostrar:
            valor = row.get(col_name, '')
            
            # Formatear valores
            if pd.isna(valor) or valor == '':
                valor = '-'
            elif isinstance(valor, (pd.Timestamp, datetime)):
                valor = valor.strftime('%d/%m/%Y')
            elif isinstance(valor, (int, float)) and pd.notna(valor):
                if col_name == 'FRECUENCIA' or col_name == 'PERSISTENCIA':
                    valor = int(valor)
                else:
                    valor = str(valor)
            else:
                valor = str(valor)
            
            # Resaltar riesgo
            if col_name == 'RIESGO':
                if 'ALTO' in str(valor).upper() or '3' in str(valor):
                    valor = f'<strong style="color: #d32f2f;">{valor}</strong>'
                elif 'MEDIO' in str(valor).upper() or '2' in str(valor):
                    valor = f'<strong style="color: #f57c00;">{valor}</strong>'
            
            html_tabla += f'<td style="padding: 10px 8px; border: 1px solid #ddd;">{valor}</td>'
        
        html_tabla += '</tr>'
    
    html_tabla += '''
            </tbody>
        </table>
        <p style="margin-top: 10px; font-size: 11px; color: #666;">
            <em>Mostrando {num_mostradas} de {num_total} alertas. {mensaje_limite}</em>
        </p>
    </div>
    '''.format(
        num_mostradas=len(df_filtrado),
        num_total=len(df_alertas),
        mensaje_limite='(Limitado a 50 para visualización)' if len(df_alertas) > 50 else ''
    )
    
    return html_tabla


def generar_html_reporte_completo(puesto_codigo, puesto_nombre, anomalias, coordenadas, base_dir=None):
    """
    Genera el HTML completo del reporte para integrar en el correo
    Incluye toda la información del script R
    """
    try:
        # Determinar directorio base
        if base_dir is None:
            try:
                from django.conf import settings
                base_dir = Path(settings.BASE_DIR)
            except:
                base_dir = Path(__file__).parent.parent.parent
        
        # Buscar archivo parquet en múltiples ubicaciones
        posibles_rutas_parquet = [
            base_dir / 'Alertas' / 'AlertasMigratorias_al_20251120.parquet',
            base_dir / 'AlertasMigratorias_al_20251120.parquet',
            base_dir / 'Alertas' / 'AlertasMigratorias.parquet',
            base_dir / 'Alertas' / 'series_historicas' / 'Series_Alertas_DIA.parquet',  # Formato del script R
            Path('Alertas') / 'AlertasMigratorias_al_20251120.parquet',
            Path('AlertasMigratorias_al_20251120.parquet'),
            Path('Alertas') / 'AlertasMigratorias.parquet',
        ]
        
        parquet_path = None
        for ruta in posibles_rutas_parquet:
            ruta_abs = ruta.resolve() if ruta.is_absolute() or ruta.exists() else ruta
            if ruta_abs.exists() and ruta_abs.is_file():
                parquet_path = ruta_abs
                logger.info(f'✅ Archivo parquet encontrado: {parquet_path}')
                break
        
        if not parquet_path:
            logger.warning('⚠️ No se encontró el archivo parquet en ninguna de las ubicaciones esperadas')
            logger.info('📁 Ubicaciones buscadas:')
            for ruta in posibles_rutas_parquet:
                logger.info(f'   - {ruta}')
        
        # Procesar alertas
        df_alertas = pd.DataFrame()
        if parquet_path:
            try:
                logger.info(f'📊 Procesando alertas desde: {parquet_path}')
                df_alertas = procesar_alertas(parquet_path)
                if not df_alertas.empty:
                    logger.info(f'✅ Se procesaron {len(df_alertas)} alertas')
                    df_alertas = enriquecer_alertas_con_referencias(df_alertas)
                    logger.info(f'✅ Alertas enriquecidas: {len(df_alertas)} registros')
                else:
                    logger.warning('⚠️ No se encontraron alertas después del procesamiento')
            except Exception as e:
                logger.error(f'❌ Error al procesar alertas: {str(e)}', exc_info=True)
                df_alertas = pd.DataFrame()
        else:
            logger.warning('⚠️ Archivo parquet no encontrado, generando reporte básico')
        
        # Generar HTML del reporte
        lat = coordenadas[1] if len(coordenadas) > 1 else 'N/A'
        lng = coordenadas[0] if len(coordenadas) > 0 else 'N/A'
        fecha_reporte = datetime.now().strftime('%d/%m/%Y %H:%M:%S')
        
        # HTML del reporte
        html_reporte = f'''
        <div style="margin: 20px 0; padding: 20px; background-color: #f9f9f9; border-radius: 8px; border: 1px solid #ddd;">
            <h3 style="color: #003366; margin-top: 0; border-bottom: 2px solid #003366; padding-bottom: 10px;">
                📊 Reporte Detallado de Alertas Migratorias
            </h3>
            
            <div style="background-color: #fff; padding: 15px; border-radius: 5px; margin-bottom: 20px;">
                <h4 style="color: #005a8b; margin-top: 0;">Información del Puesto de Control</h4>
                <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                        <td style="padding: 8px; font-weight: 600; width: 200px;">Puesto de Control:</td>
                        <td style="padding: 8px;">{puesto_nombre}</td>
                    </tr>
                    <tr style="background-color: #f5f5f5;">
                        <td style="padding: 8px; font-weight: 600;">Código:</td>
                        <td style="padding: 8px;">{puesto_codigo}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px; font-weight: 600;">Anomalías Detectadas:</td>
                        <td style="padding: 8px;"><strong style="color: #f57c00; font-size: 16px;">{anomalias}</strong> (Últimos 7 días)</td>
                    </tr>
                    <tr style="background-color: #f5f5f5;">
                        <td style="padding: 8px; font-weight: 600;">Coordenadas:</td>
                        <td style="padding: 8px;">Lat: {lat}, Lng: {lng}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px; font-weight: 600;">Fecha de Reporte:</td>
                        <td style="padding: 8px;">{fecha_reporte}</td>
                    </tr>
                </table>
            </div>
        '''
        
        # Agregar tabla de alertas si hay datos
        if not df_alertas.empty:
            try:
                html_reporte += '''
                <div style="background-color: #fff; padding: 15px; border-radius: 5px; margin-bottom: 20px;">
                    <h4 style="color: #005a8b; margin-top: 0;">📋 Detalle de Alertas por Nivel de Riesgo</h4>
                '''
                html_reporte += generar_tabla_html_alertas(df_alertas, puesto_codigo)
                html_reporte += '</div>'
                
                # Resumen estadístico
                try:
                    total_alertas = len(df_alertas)
                    # Filtrar por riesgo de forma segura
                    riesgo_col = df_alertas.get('RIESGO', pd.Series(dtype=str))
                    alto_riesgo = len(df_alertas[riesgo_col.astype(str).str.contains('Alto|3', case=False, na=False, regex=True)])
                    medio_riesgo = len(df_alertas[riesgo_col.astype(str).str.contains('Medio|2', case=False, na=False, regex=True)])
                    
                    html_reporte += f'''
                    <div style="background-color: #fff; padding: 15px; border-radius: 5px; margin-bottom: 20px;">
                        <h4 style="color: #005a8b; margin-top: 0;">📈 Resumen Estadístico</h4>
                        <table style="width: 100%; border-collapse: collapse;">
                            <tr style="background-color: #f5f5f5;">
                                <td style="padding: 10px; font-weight: 600;">Total de Alertas:</td>
                                <td style="padding: 10px;"><strong>{total_alertas}</strong></td>
                            </tr>
                            <tr>
                                <td style="padding: 10px; font-weight: 600;">Riesgo Alto:</td>
                                <td style="padding: 10px;"><strong style="color: #d32f2f;">{alto_riesgo}</strong></td>
                            </tr>
                            <tr style="background-color: #f5f5f5;">
                                <td style="padding: 10px; font-weight: 600;">Riesgo Medio:</td>
                                <td style="padding: 10px;"><strong style="color: #f57c00;">{medio_riesgo}</strong></td>
                            </tr>
                        </table>
                    </div>
                    '''
                except Exception as e:
                    logger.warning(f'⚠️ Error al generar resumen estadístico: {str(e)}')
                    html_reporte += f'''
                    <div style="background-color: #fff; padding: 15px; border-radius: 5px; margin-bottom: 20px;">
                        <p style="color: #666;">Total de Alertas: <strong>{len(df_alertas)}</strong></p>
                    </div>
                    '''
            except Exception as e:
                logger.error(f'❌ Error al generar tabla de alertas: {str(e)}', exc_info=True)
                html_reporte += f'''
                <div style="background-color: #fff; padding: 15px; border-radius: 5px; margin-bottom: 20px;">
                    <p style="color: #d32f2f;">Error al generar tabla de alertas: {str(e)}</p>
                </div>
                '''
        else:
            html_reporte += '''
            <div style="background-color: #fff; padding: 15px; border-radius: 5px; margin-bottom: 20px;">
                <p style="color: #666; font-style: italic;">
                    No se encontraron alertas detalladas en el archivo parquet. 
                    El reporte muestra la información básica del puesto de control.
                </p>
                <p style="color: #999; font-size: 12px; margin-top: 10px;">
                    <em>Nota: Si esperaba ver alertas, verifique que el archivo parquet esté en la ubicación correcta 
                    y contenga datos de los últimos 7 días.</em>
                </p>
            </div>
            '''
        
        html_reporte += '</div>'
        
        logger.info('✅ HTML del reporte generado correctamente')
        return html_reporte
        
    except Exception as e:
        logger.error(f'❌ Error al generar HTML del reporte: {str(e)}', exc_info=True)
        # Retornar HTML básico en caso de error - asegurar que siempre retorne algo
        try:
            lat = coordenadas[1] if len(coordenadas) > 1 else 'N/A'
            lng = coordenadas[0] if len(coordenadas) > 0 else 'N/A'
            fecha_reporte = datetime.now().strftime('%d/%m/%Y %H:%M:%S')
            
            return f'''
            <div style="margin: 20px 0; padding: 20px; background-color: #fff3cd; border: 1px solid #ffc107; border-radius: 5px;">
                <h3 style="color: #856404; margin-top: 0;">⚠️ Reporte Básico</h3>
                <table style="width: 100%; border-collapse: collapse;">
                    <tr>
                        <td style="padding: 8px; font-weight: 600; width: 200px;">Puesto de Control:</td>
                        <td style="padding: 8px;">{puesto_nombre}</td>
                    </tr>
                    <tr style="background-color: #fff;">
                        <td style="padding: 8px; font-weight: 600;">Código:</td>
                        <td style="padding: 8px;">{puesto_codigo}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px; font-weight: 600;">Anomalías Detectadas:</td>
                        <td style="padding: 8px;"><strong>{anomalias}</strong> (Últimos 7 días)</td>
                    </tr>
                    <tr style="background-color: #fff;">
                        <td style="padding: 8px; font-weight: 600;">Coordenadas:</td>
                        <td style="padding: 8px;">Lat: {lat}, Lng: {lng}</td>
                    </tr>
                    <tr>
                        <td style="padding: 8px; font-weight: 600;">Fecha de Reporte:</td>
                        <td style="padding: 8px;">{fecha_reporte}</td>
                    </tr>
                </table>
                <p style="color: #856404; font-size: 12px; margin-top: 15px; padding: 10px; background-color: #fff; border-radius: 4px;">
                    <strong>Nota:</strong> No se pudo generar el reporte detallado. Error: {str(e)}<br>
                    <em>El sistema continuó con el envío del correo con la información básica disponible.</em>
                </p>
            </div>
            '''
        except Exception as e2:
            # Si incluso el HTML básico falla, retornar un mensaje mínimo
            logger.error(f'❌ Error crítico al generar HTML básico: {str(e2)}', exc_info=True)
            return f'''
            <div style="margin: 20px 0; padding: 20px; background-color: #ffebee; border: 1px solid #f44336; border-radius: 5px;">
                <p><strong>Puesto de Control:</strong> {puesto_nombre}</p>
                <p><strong>Código:</strong> {puesto_codigo}</p>
                <p><strong>Anomalías Detectadas:</strong> {anomalias} (Últimos 7 días)</p>
                <p style="color: #c62828; font-size: 11px; margin-top: 10px;">
                    Error al generar reporte: {str(e)} | Error secundario: {str(e2)}
                </p>
            </div>
            '''

