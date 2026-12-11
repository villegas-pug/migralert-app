# Project Context

Base de conocimiento viva y consolidada del proyecto. Es la fuente central de conocimiento funcional y técnico acordado; se actualiza de forma incremental a partir de las reuniones en `docs/meetings/`. Las reglas operativas para agentes están en `AGENTS.md`.

> **Aviso:** este documento consolida reuniones, propuestas y acuerdos. Describe **planificación y conocimiento declarado, no funcionalidad implementada**. Para el comportamiento actual del sistema manda el código y `AGENTS.md`.

**Última actualización:** 2026-12-07 (reunión `2026-12-04-mejoras_ui_migralert` y decisiones del usuario [U1])

## Convenciones

- **ID estable por ítem:** `RF-` requerimiento funcional, `RNF-` no funcional, `RN-` regla de negocio, `PR-` propuesta, `D-` decisión, `AC-` acuerdo, `RC-` restricción, `PD-` pendiente (numeración correlativa: `RF-001`, `RF-002`…).
- **Estado:** `Propuesta` · `Aprobado` · `Reemplazado por <ID>` · `Descartado`. Solo los ítems `Aprobado` son vinculantes; las propuestas no se tratan como acuerdos.
- **Fuente:** carpeta de la reunión, p. ej. `[2026-01-15-tema]`. Todo ítem debe poder rastrearse a su fuente.
- **Contradicciones:** prevalece la decisión aprobada más reciente; la anterior pasa a `Reemplazado por <ID>` (no se borra) y el cambio se registra en la sección 9.
- **Sin duplicados:** antes de añadir un ítem, buscar uno equivalente y actualizarlo en lugar de crear otro.
- **Planificación vs. implementación:** `RF`, `RNF`, `PR`, `D` y `AC` son planificación pendiente de implementar (`Aprobado` = acordado, no implementado). `Contexto` y `RN` recogen lo declarado por los participantes sobre el sistema actual y deben verificarse contra el código antes de apoyarse en ellos. Un ítem se considerará implementado solo con evidencia en el código, y se anotará en la sección 9.
- No registrar credenciales ni datos personales en este documento.

Abreviaturas de fuente en las tablas: **[R1]** = `2026-12-04-mejoras_ui_migralert`; **[U1]** = decisiones del usuario (Rooy Guevara) al aprobar el plan de auditoría UI/UX el 2026-12-07 (no es una reunión; detalle en `docs/ui-ux/`)); **[U2]** = requisito 2 "Depurar los puntos de control mostrados en el mapa" y **[U3]** = requisito 3 "Ampliar el periodo de consulta del histórico de alertas", aportados por el usuario el 2026-12-11 (no son reuniones).

## 1. Contexto, objetivos y alcance

Contexto técnico del código: ver `AGENTS.md`.

**Sistema (fuente [R1], descrito por Fernando De la Torre):**
- MigrAlert muestra en un mapa los puntos de control migratorio del Perú y las anomalías en el flujo de personas.
- Se construyó inicialmente con la API de JavaScript (ArcGIS) y luego se pasó a Django + JavaScript con ayuda de David.
- Hay una base PostgreSQL resumen. El **modelo núcleo está en R** y corre todos los días mediante un pipeline con algo de Python, cuando hay datos disponibles (≈50 min). Escribe los resultados en PostgreSQL; **la aplicación solo lee esos resultados**.
- Hay ≈120 puntos de control migratorio. Tienen distinta infraestructura; algunos son itinerantes. Mayor flujo: aeropuerto Jorge Chávez, Cusco, Tacna, Puno (y Ecuador). Menor flujo: fronteras terrestres y zonas de selva (unidades o decenas por día frente a miles en el aeropuerto).
- Una **serie** combina nacionalidad × rango etario × sexo, para entradas y para salidas (≈1.200 combinaciones).
- La aplicación está desplegada como servicio en uno de los nodos, con usuario y contraseña. David se encarga del despliegue.

**Objetivo:** preparar una propuesta de mejoras de la interfaz para que la información sea comprensible, sin alterar la lógica de negocio.

**Alcance actual:** solo interfaz (ver D-001). El modelo se revisará por separado (PR-004).

**Participantes ([R1]):** Rolando F. Ichpas Tapia (conduce), Fernando De la Torre (creó la herramienta), Rooy Cristopher Guevara Villegas (desarrollará las mejoras de UI). Se menciona a David (despliegue), que no participó.

## 2. Requerimientos funcionales y no funcionales

| ID | Descripción | Estado | Fuente |
|----|-------------|--------|--------|
| RF-001 | El mapa es la vista inicial y el punto de entrada del aplicativo. El panel derecho permanece vacío hasta seleccionar un punto. | Aprobado | [R1] |
| RF-002 | Al seleccionar un punto de control, el detalle y las estadísticas deben ganar relevancia y ser legibles: revisar el tamaño del panel (hoy mayor que el mapa) y que los gráficos y tablas se entiendan. | Aprobado | [R1] |
| RF-003 | Alertas animadas en el mapa estilo sismo: 3–4 círculos concéntricos que crecen y se apagan; las alertas son seleccionables. (En la transcripción nace como idea de Fernando; el resumen de Meet la da por definida; el usuario la confirmó como aprobada.) | Aprobado | [R1] |
| RF-004 | Lista/pop-up flotante de alertas en una esquina del mapa, rotativa (ej. 30 alertas con 15 visibles), con textos tipo "Alerta en Loreto: flujo +30 %". Cada alerta se retira sola cuando pasa; al hacer clic lleva al punto y abre su análisis. Debe poder usarse como visor sin clics (directivos, sala operativa). (Misma nota de origen que RF-003.) | Aprobado | [R1] |
| RF-005 | El mapa muestra solo los puntos de control de entrada y salida del país: tipos PCM, PCF, CEBAF y PVM (decisión del usuario de incluir PVM, que no figuraba en el requisito). Se excluyen JZ y AAC (sedes de trámites). Implementado en `obtener_datos_mapa` con `Tipo` de `backend/dependencias.csv` y replicado en los mocks de la V2. | Aprobado | [U2] |
| RF-006 | El histórico de cada punto de control se amplía de 30 a 90 días, ventana fija (decisión del usuario: sin selector 60/90; se mantienen las llamadas a `datos-mapa` y `registros-serie`). `/api/registros-serie/` usa 90 días por defecto y limita el rango a 90; la V2 consulta 90 días en el gráfico histórico. | Aprobado | [U3] |
| RNF-001 | Mejorar la interfaz sin modificar el flujo de negocio. | Aprobado | [R1] |

## 3. Reglas de negocio

| ID | Descripción | Estado | Fuente |
|----|-------------|--------|--------|
| RN-001 | Una **anomalía** es un flujo diario de entrada o de salida de una serie en un punto que se aparta del rango habitual, por exceso o por defecto (ej.: normalmente 100 por día y ese día 150), detectado por el modelo. Hoy la app solo identifica la anomalía por cantidad de personas. | Aprobado | [R1] |
| RN-002 | Ventana de análisis de 7 días. Si la anomalía continúa al día siguiente, se sigue mostrando. | Aprobado | [R1] |
| RN-003 | Cada fila de la tabla de 7 días es **una serie** (combinación nacionalidad/edad/sexo, entrada o salida), no una persona. Rojo = anomalía; blanco = sin anomalía. Al seleccionar una serie, su histórico se extiende hasta el último año. | Aprobado | [R1] |
| RN-004 | Color del punto según los días con anomalía en los últimos 7: 1 → verde (aceptable); 2–3 → naranja (medio); 4 o más → rojo. **Regla aproximada**, la exacta está pendiente (PD-001). | Propuesta | [R1] |
| RN-005 | El tamaño de la burbuja refleja el volumen de flujo, con una escala logarítmica (posiblemente doble) aplicada por David para equilibrar extremos. No confirmado. No se comparan volúmenes entre puntos (miles diarios vs. unidades). | Propuesta | [R1] |

## 4. Propuestas y mejoras

| ID | Descripción | Estado | Fuente |
|----|-------------|--------|--------|
| PR-001 | Campo calculado en PostgreSQL para alimentar las alertas flotantes (RF-004) sin cargar más al modelo. | Propuesta | [R1] |
| PR-002 | Estilo visual más actual, tipo dashboard del dengue (Rooy buscará un ejemplo; Fernando lo mencionó como "monstruo", término poco claro en la transcripción). | Propuesta | [R1] |
| PR-003 | Pronósticos en el tablero. Requiere trabajo de back; fase posterior ("sobre la marcha"). | Propuesta | [R1] |
| PR-004 | Modificar el modelo actual (Rolando considera que no está bien) y, probablemente, guardar sus resultados en una tabla que la aplicación consuma. Se prevé incorporar a una persona nueva. | Propuesta | [R1] |

## 5. Decisiones funcionales y técnicas

| ID | Decisión | Estado | Fuente |
|----|----------|--------|--------|
| D-001 | Esta fase se limita a la interfaz; no se toca el flujo de negocio. | Aprobado | [R1] |
| D-002 | Rooy levanta la aplicación en local (o sobre la desplegada) a partir del código fuente y trabaja ahí las mejoras. | Aprobado | [R1] |
| D-003 | El modelo no es responsabilidad de Rooy; se modifica aparte (PR-004). | Aprobado | [R1] |
| D-004 | Reorganizar el repositorio como monorepo (`backend/`, `frontend/v1` legado congelado, `frontend/v2`, `database/`, `docs/`) sin cambiar el comportamiento del backend; único cambio de configuración: rutas de plantillas y estáticos en `settings.py`. | Aprobado | [U1] |
| D-005 | Desarrollar una V2 del frontend en Angular 22, primero como prototipo con datos ficticios y paridad funcional completa con la V1, preparada para integrarse después con Django. | Aprobado | [U1] |
| D-006 | Librerías de la V2 solo open source y sin pago: MapLibre GL JS + OpenFreeMap (sustituye a ArcGIS), Apache ECharts (sustituye a Chart.js). La V1 conserva ArcGIS. | Aprobado | [U1] |
| D-007 | Tema oscuro y claro mediante tokens; los defectos de UI se corrigen en la V2 y los de backend solo se reportan. | Aprobado | [U1] |

## 6. Acuerdos y compromisos

| ID | Compromiso | Responsable | Fecha límite | Estado | Fuente |
|----|------------|-------------|--------------|--------|--------|
| AC-001 | Compartir la regla exacta y el cálculo numérico que asignan los colores de las alertas. | Fernando De la Torre | No definida | Aprobado | [R1] |
| AC-002 | Buscar un ejemplo del dashboard del dengue para orientar la mejora visual. | Rooy Guevara | No definida | Aprobado | [R1] |
| AC-003 | Levantar la aplicación (local o desplegada) y trabajar la interfaz sin modificar el flujo de negocio. | Rooy Guevara | No definida | Aprobado | [R1] |
| AC-004 | Coordinar con David y entregar a Rooy el código fuente y los elementos necesarios para levantar el proyecto en desarrollo. | Fernando De la Torre | No definida | Aprobado | [R1] |
| AC-005 | Pasar a Rooy lo que ha pedido. | Rolando Ichpas | No definida | Aprobado | [R1] |
| AC-006 | Atender dudas de Rooy por escrito o por conexión. | Fernando De la Torre | Continuo | Aprobado | [R1] |

## 7. Restricciones y consideraciones

| ID | Descripción | Estado | Fuente |
|----|-------------|--------|--------|
| RC-001 | No modificar el flujo de negocio ni el modelo desde el trabajo de interfaz. | Aprobado | [R1] |
| RC-002 | El despliegue lo gestiona David; Rooy depende de recibir el código fuente y los elementos para levantar el proyecto. | Aprobado | [R1] |
| RC-003 | La app solo lee los resultados de PostgreSQL: cualquier dato nuevo (campo calculado, pronósticos) requiere trabajo de BD/back. | Aprobado | [R1] |
| RC-004 | Los volúmenes entre puntos son muy dispares; el diseño no debe inducir comparaciones directas. | Aprobado | [R1] |
| RC-005 | La transcripción de Meet es automática y contiene errores de reconocimiento (p. ej. "Migraler", "Pogres"); no citarla de forma literal sin verificar. Si hay duda, consultar el video. | Aprobado | [R1] |

## 8. Pendientes de definición

| ID | Pendiente | Fuente |
|----|-----------|--------|
| PD-001 | Regla exacta de color y umbrales (AC-001). **Posible discrepancia con el código:** `AGENTS.md` describe como principal el Modelo 02 (PF × PP) y el conteo de anomalías en 7 días solo como fallback, mientras Fernando describe un conteo de días. Verificar al recibir la regla. | [R1] |
| PD-002 | Escala definitiva del tamaño de las burbujas (¿logarítmica? ¿doble?). | [R1] |
| PD-003 | Qué mide exactamente cada gráfico y serie para orientar el diseño; la explicación de Fernando quedó incompleta. | [R1] |
| PD-004 | Modelo nuevo: persona que se incorpora, fecha, y esquema de la tabla de resultados. | [R1] |
| PD-005 | Fechas límite de los compromisos AC-001 a AC-005. | [R1] |
| PD-006 | Si el tooltip del histórico debe indicar el tipo de anomalía (entrada o salida, mayor o menor); hoy solo muestra cantidad y registros detectados. | [R1] |
| PD-007 | Alcance y plazo de los pronósticos (PR-003). | [R1] |
| PD-008 | **Discrepancia RN-003 con el código:** el histórico de una serie cubre 30 días en la V1, no el último año. La V2 mantiene 30 días con zoom preparado para ampliarlo. | [R1] |
| PD-009 | **Discrepancia de criterio en la V1:** la tabla marca día anómalo con `desviaciones >= 3` u `outliers_arima > 0`; los puntos del gráfico solo con `outliers_arima > 0`. La V2 replica ambos sin unificarlos. | [U1] |
| PD-010 | **Discrepancia RN-004/RN-005 con el código:** el riesgo usa el Modelo 02 (PF × PP) y el tamaño del punto depende del nivel y del número de anomalías, no del volumen de flujo; el color Medio de la V1 es amarillo (#EAB308) y en [R1] se dijo naranja (la V2 usa ámbar #F59E0B, por validar). | [R1] |
| PD-011 | Validaciones de diseño de la V2: proporción mapa/panel (hoy 55/45), modo sala, agrupación de puntos, nombre oficial del producto y ejemplo del dashboard del dengue (AC-002). | [U1] |
| PD-012 | Integración V2 ↔ Django: endpoints JSON para las pantallas que hoy se renderizan en el servidor (sesión, seguimiento, reporte, formularios), y estrategia de sesión y CSRF. Requiere trabajo de backend y aprobación aparte. | [U1] |

## 9. Historial de cambios y decisiones

| Fecha | Cambio | Ítems afectados | Fuente |
|-------|--------|-----------------|--------|
| 2026-12-07 | Alta inicial del consolidado a partir de la primera reunión. RF-003 y RF-004 quedan como Aprobado por indicación del usuario (el resumen de Meet los da por definidos; la transcripción los presenta como idea de Fernando). | Todos | [R1] |
| 2026-12-07 | Auditoría UI/UX y nueva arquitectura aprobadas por el usuario: monorepo y V2 Angular con datos ficticios. Se registran las discrepancias con el código detectadas en la auditoría. RF-001 a RF-004 tienen implementación de prototipo en `frontend/v2` (datos ficticios, sin integrar con Django); la V1 sigue sin ellos. | D-004 a D-007, PD-008 a PD-012, RF-001 a RF-004 | [U1] |
| 2026-12-11 | RF-005 implementado: el mapa filtra por `Tipo` ∈ {PCM, PCF, CEBAF, PVM}. Se corrigieron en `backend/dependencias.csv` la errata CEVAF→CEBAF (fila 81) y las comillas rotas de las filas 08 (TALARA) y 30 (PCM Arequipa AIARB), que antes no aparecían en el mapa por perder coordenadas. | RF-005 | [U2] |
| 2026-12-11 | RF-006 implementado: histórico de 90 días (`DIAS_HISTORICO` en la V2; `DIAS_HISTORICO_MAX` en `views.py`). El `LIMIT 10000` de `obtener_alertas_desde_saftm_series_full_n4` solo se aplica sin filtro de dependencia. Pendiente comprobar que `saftm_series_full_n4` conserva ≥ 90 días. | RF-006 | [U3] |

## 10. Reuniones procesadas y fuentes

Índice para no reprocesar: solo se leen las reuniones de `docs/meetings/` que no figuren aquí.

| Carpeta | Fecha | Tema | Archivos presentes | Procesada el |
|---------|-------|------|--------------------|--------------|
| `2026-12-04-mejoras_ui_migralert` | 2026-12-04 | Mejoras de interfaz de MigrAlert | `reunion_sobre_migralert.mp4` (ignorado por git), `reunion_sobre_migra_resumen.txt`, `reunion_sobre_migra_resumen_transcripción.txt` | 2026-12-07 |
