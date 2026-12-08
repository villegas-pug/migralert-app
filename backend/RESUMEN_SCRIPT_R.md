# Resumen del Script R: Genera_Reporte_Alertas2.r

## 📋 Descripción General

El script R `Genera_Reporte_Alertas2.r` procesa datos históricos de alertas migratorias desde archivos parquet, calcula métricas de frecuencia y persistencia, determina niveles de riesgo, y genera reportes en formato parquet y Excel.

---

## 🔄 Proceso de Procesamiento

### 1. **Lectura de Datos Históricos**

- Lee archivos parquet desde la carpeta `series_historicas/`
- Formato de archivos: `Series_Alertas_DIA.parquet` donde `DIA` es una fecha en formato `YYYYMMDD`
- Procesa múltiples días en un rango de fechas (desde `2025-06-01` hasta `2025-10-30`)

### 2. **Función Principal: `ALERTAS(DIA)`**

Para cada día procesado, la función realiza:

#### a) **Filtrado Temporal**
- Filtra los últimos 7 días anteriores a la fecha máxima del archivo
- Solo considera datos donde `dFechaControl > (fecha_max - 7 días)`

#### b) **Transformación de Desviaciones**
- Convierte desviaciones a binario:
  - `desviaciones >= 3` → `1` (alerta)
  - `desviaciones < 3` → `0` (sin alerta)

#### c) **Pivotado de Datos**
- Transforma los datos de formato largo a formato ancho
- Crea columnas `D7, D6, D5, D4, D3, D2, D1` representando los últimos 7 días
- Cada columna contiene `1` (alerta) o `0` (sin alerta) para ese día

#### d) **Cálculo de Métricas**

**FRECUENCIA:**
- Suma de alertas en los últimos 7 días
- `FRECUENCIA = D7 + D6 + D5 + D4 + D3 + D2 + D1`
- Rango: 0 a 7

**PERSISTENCIA:**
- Calcula la máxima racha consecutiva de días con alertas (valor = 1)
- Función `max_persistencia()` identifica la secuencia más larga de `1` consecutivos
- Rango: 0 a 7

**Puntuación de Frecuencia (PF):**
- `PF = 1` si FRECUENCIA ∈ [0, 2] → **Bajo**
- `PF = 2` si FRECUENCIA ∈ [3, 4] → **Medio**
- `PF = 3` si FRECUENCIA ∈ [5, 7] → **Alto**

**Puntuación de Persistencia (PP):**
- `PP = 1` si PERSISTENCIA ∈ [0, 1] → **Bajo**
- `PP = 2` si PERSISTENCIA ∈ [2, 3] → **Medio**
- `PP = 3` si PERSISTENCIA ∈ [4, 7] → **Alto**

**Puntaje de Riesgo (PR):**
- `PR = PF × PP`
- Rango: 1 a 9

**Nivel de Riesgo (RIESGO):**
- `RIESGO = "1 Bajo"` si PR ∈ [1, 2]
- `RIESGO = "2 Medio"` si PR ∈ [3, 4]
- `RIESGO = "3 Alto"` si PR ∈ [6, 9]

#### e) **Extracción de Atributos desde la Columna `serie`**

La columna `serie` contiene información codificada que se extrae según el `nivel`:

**Nivel 1:**
- `sTipo` = primer carácter de `serie`
- `sIdPaisNacionalidad` = caracteres 2-4 de `serie`

**Nivel 2:**
- `sTipo` = primer carácter de `serie`
- `sIdPaisNacionalidad` = caracteres 2-4 de `serie`
- `dpto_inei` = últimos 2 caracteres de `serie`

**Nivel 3:**
- `sTipo` = primer carácter de `serie`
- `sIdPaisNacionalidad` = últimos 3 caracteres de `serie`
- `sIdDependencia` = caracteres 2 hasta -4 de `serie`

**Nivel 4:**
- `sTipo` = primer carácter de `serie`
- `sIdPaisNacionalidad` = caracteres -6 a -4 de `serie`
- `sIdDependencia` = caracteres 2 hasta -6 de `serie`
- `etareo` = caracteres -3 a -2 de `serie` (ME, AD, AM)
- `sSexo` = último carácter de `serie` (M, F)

#### f) **Filtrado Final**
- Solo mantiene alertas con `RIESGO` = `"3 Alto"` o `"2 Medio"`
- Elimina alertas de riesgo bajo

#### g) **Ordenamiento**
Ordena por:
1. `dFechaControl` (ascendente)
2. `sTipo` (ascendente)
3. `nivel` (ascendente)
4. `RIESGO` (descendente - Alto primero)
5. `sIdPaisNacionalidad` (ascendente)
6. `dpto_inei` (ascendente)
7. `sIdDependencia` (ascendente)
8. `etareo` (ascendente)
9. `sSexo` (ascendente)

---

## 🔗 Enriquecimiento de Datos

### 3. **Join con Tabla de Países**

Agrega información de países mediante `left_join`:
- `sPais`: Nombre completo del país
- `sContinente`: Continente al que pertenece el país

**Ejemplos:**
- `PER` → `Peru` / `América del Sur`
- `BRA` → `Brasil` / `América del Sur`
- `COL` → `Colombia` / `América del Sur`
- `USA` → `Ee.uu` / `América del Norte`

### 4. **Join con Tabla de Dependencias**

Agrega información de establecimientos mediante `left_join`:
- `establecimiento`: Nombre completo del puesto/establecimiento
- `cod_dpto`: Código del departamento
- `dpto`: Nombre del departamento

**Ejemplos:**
- `44` → `PCF - IÑAPARI (Madre de Dios)` / `17` / `MADRE DE DIOS`
- `43` → `JZ - PUERTO MALDONADO (Madre de Dios)` / `17` / `MADRE DE DIOS`
- `104` → `PCF - ANGAMOS (Loreto)` / `16` / `LORETO`

### 5. **Completar Información de Departamento**

- Si `nivel` es 3 o 4 y `dpto_inei` está vacío, completa con `cod_dpto` de la tabla de dependencias

### 6. **Conversión de Tipos y Factores**

- `nivel`: Convertido a factor
- `sTipo`: Convertido a factor
- `sSexo`: Convertido a factor con etiquetas:
  - `M` → `Masculino`
  - `F` → `Femenino`
- `etareo`: Convertido a factor con etiquetas:
  - `ME` → `1 Menor Edad`
  - `AD` → `2 Adulto`
  - `AM` → `3 Adulto Mayor`
- `anio`, `mes`, `dia`: Extraídos de `dFechaControl` y convertidos a factores

---

## 📊 Estructura del Reporte Final

### Columnas del DataFrame Resultante

1. **Identificadores:**
   - `nivel`: Nivel de agregación (1, 2, 3, 4)
   - `serie`: Código completo de la serie
   - `dFechaControl`: Fecha de control

2. **Métricas de Días:**
   - `D7, D6, D5, D4, D3, D2, D1`: Presencia de alerta por día (1 o 0)

3. **Métricas Calculadas:**
   - `FRECUENCIA`: Número de días con alerta (0-7)
   - `PERSISTENCIA`: Máxima racha consecutiva de alertas (0-7)
   - `PF`: Puntuación de Frecuencia (1, 2, 3)
   - `PP`: Puntuación de Persistencia (1, 2, 3)
   - `PR`: Puntaje de Riesgo (1-9)
   - `RIESGO`: Nivel de Riesgo (`"1 Bajo"`, `"2 Medio"`, `"3 Alto"`)

4. **Atributos Extraídos:**
   - `sTipo`: Tipo de alerta
   - `sIdPaisNacionalidad`: Código del país
   - `dpto_inei`: Código del departamento (INEI)
   - `sIdDependencia`: Código de la dependencia
   - `etareo`: Grupo etáreo (solo nivel 4)
   - `sSexo`: Sexo (solo nivel 4)

5. **Información Enriquecida:**
   - `sPais`: Nombre del país
   - `sContinente`: Continente
   - `establecimiento`: Nombre del establecimiento
   - `dpto`: Nombre del departamento
   - `anio`, `mes`, `dia`: Componentes de fecha

---

## 💾 Archivos Generados

### 1. **AlertasMigratorias.parquet**
- Contiene todas las alertas procesadas de todos los días
- Formato: Parquet (eficiente para almacenamiento)
- Incluye solo alertas de riesgo **Medio** y **Alto**

### 2. **AlertasMigratorias_YYYYMMDD.zip**
- Archivo comprimido con el parquet
- Fecha en el nombre corresponde a la fecha de generación

### 3. **Reporte_AlertasMigratorias.parquet**
- Reporte final enriquecido con información de países y dependencias
- Incluye todas las transformaciones y joins

### 4. **Reporte_AlertasMigratorias.xlsx**
- Mismo contenido que el parquet pero en formato Excel
- Facilita la visualización y análisis en Excel
- Incluye todas las columnas del reporte

### 5. **Reporte_AlertasMigratorias_YYYYMMDD.zip**
- Archivo comprimido con el parquet del reporte
- Fecha en el nombre corresponde a la fecha de generación

---

## 📈 Interpretación de los Resultados

### Ejemplo de una Fila del Reporte

```
nivel: 4
serie: "PCOL17ADM"
dFechaControl: "2025-10-30"
D7: 1, D6: 1, D5: 0, D4: 1, D3: 1, D2: 0, D1: 1
FRECUENCIA: 5
PERSISTENCIA: 2 (racha máxima: D7-D6)
PF: 3 (Alto - frecuencia 5)
PP: 2 (Medio - persistencia 2)
PR: 6
RIESGO: "3 Alto"
sTipo: "P"
sIdPaisNacionalidad: "COL"
sPais: "Colombia"
sContinente: "América del Sur"
sIdDependencia: "17"
establecimiento: "MADRE DE DIOS"
dpto: "MADRE DE DIOS"
etareo: "2 Adulto"
sSexo: "Masculino"
```

**Interpretación:**
- Un adulto masculino de nacionalidad colombiana
- Presentó alertas en 5 de los últimos 7 días
- Con una racha máxima de 2 días consecutivos
- Nivel de riesgo: **Alto** (PR = 6)
- En el departamento de Madre de Dios

---

## 🎯 Uso del Reporte

El reporte generado permite:

1. **Identificar Patrones:**
   - Países con mayor frecuencia de alertas
   - Departamentos con más incidencias
   - Tipos de alertas más comunes

2. **Priorizar Acciones:**
   - Enfocar recursos en alertas de riesgo **Alto**
   - Monitorear alertas de riesgo **Medio**

3. **Análisis Temporal:**
   - Seguimiento de tendencias por fecha
   - Identificación de períodos críticos

4. **Análisis Demográfico:**
   - Distribución por sexo y grupo etáreo (nivel 4)
   - Patrones por nacionalidad

---

## ⚙️ Configuración y Parámetros

### Rangos de Fechas
- **Procesamiento inicial:** `2025-06-01` a `2025-10-30`
- **Ventana de análisis:** Últimos 7 días desde la fecha máxima

### Umbrales de Riesgo
- **Riesgo Bajo:** PR = 1-2 (eliminado del reporte)
- **Riesgo Medio:** PR = 3-4 (incluido)
- **Riesgo Alto:** PR = 6-9 (incluido)

### Transformaciones
- **Desviaciones:** `>= 3` → Alerta (1), `< 3` → Sin alerta (0)
- **Frecuencia:** Suma de días con alerta (0-7)
- **Persistencia:** Máxima racha consecutiva (0-7)

---

## 📝 Notas Técnicas

- El script utiliza las librerías `tidyverse` y `arrow` para procesamiento de datos
- Los archivos parquet son más eficientes que CSV para grandes volúmenes de datos
- El procesamiento se realiza día por día y luego se combinan todos los resultados
- El tiempo de ejecución se registra al final del script

---

## 🔄 Integración con Python

Este script R ha sido replicado en Python en el módulo:
- `Alertas/core/reporte_alertas.py`: Procesamiento de alertas
- `Alertas/core/generar_html_correo.py`: Generación de HTML para correos electrónicos (archivo activo)
- `Alertas/core/tablas_referencia.py`: Tablas de países y dependencias

El reporte se integra automáticamente en los correos electrónicos enviados desde el sistema Django.

