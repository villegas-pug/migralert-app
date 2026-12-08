"""
Módulo para generar reporte de alertas migratorias
Replica la funcionalidad del script R Genera_Reporte_Alertas2.r
"""

import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from pathlib import Path
import logging

logger = logging.getLogger(__name__)


def max_persistencia(serie):
    """
    Calcula la máxima persistencia de valores 1 en una serie
    Replica la función max_persistencia del script R
    """
    if not isinstance(serie, (list, pd.Series, np.ndarray)):
        return 0
    
    valores = list(serie) if isinstance(serie, (pd.Series, np.ndarray)) else serie
    
    if not any(v == 1 for v in valores if pd.notna(v)):
        return 0
    
    max_rachas = 0
    racha_actual = 0
    
    for valor in valores:
        if pd.isna(valor):
            continue
        if valor == 1:
            racha_actual += 1
            max_rachas = max(max_rachas, racha_actual)
        else:
            racha_actual = 0
    
    return max_rachas


def procesar_alertas(parquet_path, fecha_referencia=None):
    """
    Procesa alertas migratorias desde un archivo parquet
    Replica la función ALERTAS del script R
    
    Args:
        parquet_path: Ruta al archivo parquet con las alertas
        fecha_referencia: Fecha de referencia (default: hoy)
    
    Returns:
        DataFrame con las alertas procesadas
    """
    if fecha_referencia is None:
        fecha_referencia = datetime.now()
    
    try:
        # Leer el archivo parquet
        logger.info(f'📖 Leyendo archivo parquet: {parquet_path}')
        if not Path(parquet_path).exists():
            logger.error(f'❌ El archivo parquet no existe: {parquet_path}')
            return pd.DataFrame()
        
        datos = pd.read_parquet(parquet_path)
        
        if datos.empty:
            logger.warning('⚠️ El archivo parquet está vacío')
            return pd.DataFrame()
        
        logger.info(f'📊 Archivo leído: {len(datos)} filas, {len(datos.columns)} columnas')
        
        # Eliminar filas con valores nulos en columnas críticas
        columnas_criticas = ['nivel', 'serie', 'dFechaControl', 'desviaciones']
        columnas_existentes = [col for col in columnas_criticas if col in datos.columns]
        if columnas_existentes:
            datos = datos.dropna(subset=columnas_existentes)
        else:
            logger.warning('⚠️ No se encontraron columnas críticas en el archivo')
            return pd.DataFrame()
        
        if datos.empty:
            logger.warning('⚠️ No quedaron datos después de eliminar valores nulos')
            return pd.DataFrame()
        
        # Obtener la fecha máxima y calcular fecha de corte (últimos 7 días)
        if 'dFechaControl' in datos.columns:
            fecha_max = pd.to_datetime(datos['dFechaControl']).max()
            fecha_corte = fecha_max - timedelta(days=7)
            
            # Filtrar últimos 7 días
            datos['dFechaControl'] = pd.to_datetime(datos['dFechaControl'])
            datos = datos[datos['dFechaControl'] > fecha_corte].copy()
        else:
            logger.warning('⚠️ No se encontró la columna dFechaControl')
            return pd.DataFrame()
        
        # Convertir desviaciones >= 3 a 1, resto a 0
        if 'desviaciones' in datos.columns:
            datos['desviaciones'] = (datos['desviaciones'] >= 3).astype(int)
        else:
            logger.warning('⚠️ No se encontró la columna desviaciones')
            return pd.DataFrame()
        
        # Seleccionar columnas necesarias
        columnas_necesarias = ['nivel', 'serie', 'dFechaControl', 'desviaciones']
        columnas_faltantes = [col for col in columnas_necesarias if col not in datos.columns]
        
        if columnas_faltantes:
            logger.warning(f'⚠️ Columnas faltantes: {columnas_faltantes}')
            return pd.DataFrame()
        
        datos = datos[columnas_necesarias].copy()
        
        # Pivotar para tener columnas D7 a D1 (últimos 7 días)
        datos_pivot = datos.pivot_table(
            index=['nivel', 'serie'],
            columns='dFechaControl',
            values='desviaciones',
            aggfunc='first'
        ).fillna(0)
        
        # Renombrar columnas a D7, D6, D5, D4, D3, D2, D1
        num_dias = len(datos_pivot.columns)
        if num_dias > 0:
            # Ordenar columnas por fecha (más reciente primero)
            datos_pivot = datos_pivot.sort_index(axis=1, ascending=False)
            # Renombrar a D7, D6, ..., D1
            nuevos_nombres = {col: f'D{7-i}' for i, col in enumerate(datos_pivot.columns[:7])}
            datos_pivot = datos_pivot.rename(columns=nuevos_nombres)
            # Asegurar que tenemos D7 a D1
            for i in range(1, 8):
                col_name = f'D{i}'
                if col_name not in datos_pivot.columns:
                    datos_pivot[col_name] = 0
        
        # Resetear índice
        datos_pivot = datos_pivot.reset_index()
        
        # Calcular FRECUENCIA (suma de D7 a D1)
        columnas_dias = [f'D{i}' for i in range(7, 0, -1) if f'D{i}' in datos_pivot.columns]
        datos_pivot['FRECUENCIA'] = datos_pivot[columnas_dias].sum(axis=1)
        
        # Agregar fecha de control
        datos_pivot['dFechaControl'] = fecha_referencia
        
        # Reemplazar NaN con 0
        datos_pivot = datos_pivot.fillna(0)
        
        # Calcular PERSISTENCIA
        datos_pivot['PERSISTENCIA'] = datos_pivot[columnas_dias].apply(
            lambda row: max_persistencia(row.values), axis=1
        )
        
        # Calcular puntuación de frecuencia (PF)
        def calcular_pf(frecuencia):
            if 0 <= frecuencia <= 2:
                return 1
            elif 3 <= frecuencia <= 4:
                return 2
            elif 5 <= frecuencia <= 7:
                return 3
            return 1
        
        datos_pivot['PF'] = datos_pivot['FRECUENCIA'].apply(calcular_pf)
        
        # Calcular puntuación de persistencia (PP)
        def calcular_pp(persistencia):
            if 0 <= persistencia <= 1:
                return 1
            elif 2 <= persistencia <= 3:
                return 2
            elif 4 <= persistencia <= 7:
                return 3
            return 1
        
        datos_pivot['PP'] = datos_pivot['PERSISTENCIA'].apply(calcular_pp)
        
        # Calcular puntaje de riesgo (PR = PF * PP)
        datos_pivot['PR'] = datos_pivot['PF'] * datos_pivot['PP']
        
        # Determinar nivel de riesgo
        def calcular_riesgo(pr):
            if 1 <= pr <= 2:
                return '1 Bajo'
            elif 3 <= pr <= 4:
                return '2 Medio'
            elif 6 <= pr <= 9:
                return '3 Alto'
            return '1 Bajo'
        
        datos_pivot['RIESGO'] = datos_pivot['PR'].apply(calcular_riesgo)
        
        # Extraer información de la serie
        datos_pivot['sTipo'] = datos_pivot['serie'].str[0] if 'serie' in datos_pivot.columns else ''
        
        # Extraer sIdPaisNacionalidad según nivel
        def extraer_pais(row):
            nivel = row.get('nivel', 0)
            serie = str(row.get('serie', ''))
            if nivel in [1, 2]:
                return serie[1:4] if len(serie) >= 4 else ''
            elif nivel == 3:
                return serie[-3:] if len(serie) >= 3 else ''
            elif nivel == 4:
                return serie[-6:-3] if len(serie) >= 6 else ''
            return ''
        
        datos_pivot['sIdPaisNacionalidad'] = datos_pivot.apply(extraer_pais, axis=1)
        
        # Extraer dpto_inei (solo nivel 2)
        def extraer_dpto(row):
            nivel = row.get('nivel', 0)
            serie = str(row.get('serie', ''))
            if nivel == 2:
                return serie[-2:] if len(serie) >= 2 else ''
            return ''
        
        datos_pivot['dpto_inei'] = datos_pivot.apply(extraer_dpto, axis=1)
        
        # Extraer sIdDependencia
        def extraer_dependencia(row):
            nivel = row.get('nivel', 0)
            serie = str(row.get('serie', ''))
            if nivel == 3:
                return serie[1:-4] if len(serie) >= 5 else ''
            elif nivel == 4:
                return serie[1:-6] if len(serie) >= 7 else ''
            return ''
        
        datos_pivot['sIdDependencia'] = datos_pivot.apply(extraer_dependencia, axis=1)
        
        # Extraer etareo (solo nivel 4)
        def extraer_etareo(row):
            nivel = row.get('nivel', 0)
            serie = str(row.get('serie', ''))
            if nivel == 4:
                return serie[-3:-1] if len(serie) >= 3 else ''
            return ''
        
        datos_pivot['etareo'] = datos_pivot.apply(extraer_etareo, axis=1)
        
        # Extraer sSexo (solo nivel 4)
        def extraer_sexo(row):
            nivel = row.get('nivel', 0)
            serie = str(row.get('serie', ''))
            if nivel == 4:
                return serie[-1:] if len(serie) >= 1 else ''
            return ''
        
        datos_pivot['sSexo'] = datos_pivot.apply(extraer_sexo, axis=1)
        
        # Filtrar solo alertas de riesgo Medio y Alto
        datos_pivot = datos_pivot[
            datos_pivot['RIESGO'].isin(['3 Alto', '2 Medio'])
        ].copy()
        
        # Ordenar
        datos_pivot = datos_pivot.sort_values(
            by=['dFechaControl', 'sTipo', 'nivel', 'RIESGO', 'sIdPaisNacionalidad', 
                'dpto_inei', 'sIdDependencia', 'etareo', 'sSexo'],
            ascending=[True, True, True, False, True, True, True, True, True]
        )
        
        logger.info(f'✅ Procesadas {len(datos_pivot)} alertas de riesgo Medio/Alto')
        
        if datos_pivot.empty:
            logger.warning('⚠️ No se encontraron alertas de riesgo Medio o Alto')
        
        return datos_pivot
        
    except FileNotFoundError as e:
        logger.error(f'❌ Archivo no encontrado: {str(e)}')
        return pd.DataFrame()
    except pd.errors.EmptyDataError as e:
        logger.error(f'❌ El archivo parquet está vacío: {str(e)}')
        return pd.DataFrame()
    except KeyError as e:
        logger.error(f'❌ Columna faltante en el archivo: {str(e)}')
        return pd.DataFrame()
    except Exception as e:
        logger.error(f'❌ Error al procesar alertas: {str(e)}', exc_info=True)
        return pd.DataFrame()


def generar_reporte_excel(df_alertas, output_path=None):
    """
    Genera un reporte en Excel a partir de las alertas procesadas
    
    Args:
        df_alertas: DataFrame con las alertas procesadas
        output_path: Ruta donde guardar el archivo Excel
    
    Returns:
        Ruta del archivo generado
    """
    if df_alertas.empty:
        logger.warning('⚠️ No hay alertas para generar el reporte')
        return None
    
    if output_path is None:
        fecha_actual = datetime.now().strftime('%Y%m%d')
        output_path = Path('Alertas') / f'Reporte_AlertasMigratorias_{fecha_actual}.xlsx'
    
    try:
        # Crear el directorio si no existe
        output_path = Path(output_path)
        output_path.parent.mkdir(parents=True, exist_ok=True)
        
        # Guardar en Excel
        df_alertas.to_excel(output_path, index=False, engine='openpyxl')
        logger.info(f'✅ Reporte Excel generado: {output_path}')
        
        return str(output_path)
        
    except Exception as e:
        logger.error(f'❌ Error al generar reporte Excel: {str(e)}', exc_info=True)
        return None


def generar_reporte_para_correo(puesto_codigo, puesto_nombre, anomalias, coordenadas, base_dir=None):
    """
    Genera un reporte simplificado para adjuntar al correo
    
    Args:
        puesto_codigo: Código del puesto de control
        puesto_nombre: Nombre del puesto de control
        anomalias: Número de anomalías detectadas
        coordenadas: Coordenadas [lng, lat]
        base_dir: Directorio base del proyecto (opcional)
    
    Returns:
        Ruta del archivo Excel generado o None
    """
    try:
        # Determinar directorio base
        if base_dir is None:
            # Intentar obtener desde settings de Django
            try:
                from django.conf import settings
                base_dir = Path(settings.BASE_DIR)
            except:
                # Si no está disponible, usar el directorio actual
                base_dir = Path(__file__).parent.parent.parent
        
        # Buscar el archivo parquet en varias ubicaciones posibles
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
                logger.info(f'✅ Archivo parquet encontrado: {parquet_path}')
                break
        
        if not parquet_path:
            logger.warning('⚠️ No se encontró el archivo parquet, generando reporte mínimo')
            parquet_path = None
        
        # Procesar alertas si existe el archivo parquet
        if parquet_path:
            df_alertas = procesar_alertas(parquet_path)
            
            # Filtrar por puesto si es posible
            if not df_alertas.empty and 'sIdDependencia' in df_alertas.columns and puesto_codigo:
                df_alertas = df_alertas[df_alertas['sIdDependencia'] == puesto_codigo]
        else:
            df_alertas = pd.DataFrame()
        
        # Si no hay alertas, crear un reporte mínimo con la información del puesto
        if df_alertas.empty:
            logger.info('📋 Generando reporte mínimo con información del puesto')
            df_alertas = pd.DataFrame({
                'Puesto de Control': [puesto_nombre],
                'Código': [puesto_codigo],
                'Anomalías Detectadas (Últimos 7 días)': [anomalias],
                'Latitud': [coordenadas[1] if len(coordenadas) > 1 else 'N/A'],
                'Longitud': [coordenadas[0] if len(coordenadas) > 0 else 'N/A'],
                'Fecha de Reporte': [datetime.now().strftime('%Y-%m-%d %H:%M:%S')],
                'Observaciones': ['Reporte generado desde el sistema de alertas migratorias']
            })
        
        # Generar Excel en un directorio temporal
        fecha_actual = datetime.now().strftime('%Y%m%d_%H%M%S')
        output_dir = base_dir / 'Alertas' / 'reportes_temp'
        output_dir.mkdir(parents=True, exist_ok=True)
        output_path = output_dir / f'Reporte_Alertas_{puesto_codigo}_{fecha_actual}.xlsx'
        
        return generar_reporte_excel(df_alertas, output_path)
        
    except Exception as e:
        logger.error(f'❌ Error al generar reporte para correo: {str(e)}', exc_info=True)
        return None

