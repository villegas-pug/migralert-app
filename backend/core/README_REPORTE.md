# Módulo de Generación de Reportes de Alertas

## Descripción

Este módulo (`reporte_alertas.py`) replica la funcionalidad del script R `Genera_Reporte_Alertas2.r` para generar reportes de alertas migratorias en formato Excel que se adjuntan automáticamente a los correos electrónicos.

## Funcionalidades

1. **Procesamiento de Alertas**: Lee archivos parquet con datos de alertas migratorias
2. **Cálculo de Métricas**: Calcula frecuencia, persistencia y nivel de riesgo
3. **Generación de Reportes**: Crea archivos Excel con las alertas procesadas
4. **Integración con Correo**: Los reportes se adjuntan automáticamente a los correos enviados

## Dependencias Requeridas

```bash
pip install pandas pyarrow openpyxl
```

## Uso

El módulo se integra automáticamente con la función `enviar_correo_alertas` en `views.py`. Cuando se envía un correo desde el dashboard:

1. Se genera automáticamente un reporte Excel con las alertas del puesto
2. El reporte se adjunta al correo electrónico
3. El archivo se guarda temporalmente en `Alertas/Reporte_Alertas_*.xlsx`

## Archivos Necesarios

- `Alertas/AlertasMigratorias_al_20251120.parquet` - Archivo parquet con los datos de alertas

## Estructura del Reporte

El reporte incluye:
- Información del puesto de control
- Anomalías detectadas
- Frecuencia de alertas
- Persistencia
- Nivel de riesgo (Bajo, Medio, Alto)
- Detalles de nacionalidad, departamento, dependencia, etc.

## Notas

- Si el archivo parquet no se encuentra, se genera un reporte mínimo con la información del puesto
- Los reportes se filtran para mostrar solo alertas de riesgo Medio y Alto
- Los archivos generados se pueden limpiar periódicamente para ahorrar espacio

