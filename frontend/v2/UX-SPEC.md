# Especificación de la revisión de experiencia

Fuentes: [contexto del proyecto](../../docs/project-context.md), [trazabilidad de la V1](../../docs/ui-ux/matriz-trazabilidad.md), plantillas y JavaScript activos de `frontend/v1`, e inspección de la V2 en Navegador. El prototipo en ejecución sirvió como referencia visual inicial.

## Hallazgos y criterio de diseño

| Prioridad | Evidencia | Decisión |
|---|---|---|
| P1 · RF-001 / RF-003 | El mapa es inicial y seleccionable. Al abrirlo, el encuadre corta los extremos de Perú y los puntos con pulso se superponen en zonas densas. | Ajustar la vista nacional al espacio disponible. Separar visualmente puntos y anillos; ofrecer un control para volver al país. El mapa conserva el ancho completo hasta elegir un puesto. |
| P1 · RF-002 | El panel se abre al seleccionar. A 1321 px, la tabla original muestra cuatro de los siete días y oculta el riesgo y los registros. El histórico aparece después de la tabla, fuera de la vista en puestos con muchas series. | Reunir los atributos de cada serie en su cabecera de fila y mostrar juntos fecha, riesgo y registros. Abrir el histórico como segundo paso en el mismo panel, con regreso explícito a las series. |
| P1 · RF-004 | La lista rota y abre análisis. En el cierre de una vuelta muestra cinco puestos mientras el pie anuncia un rango más corto. Los puestos fuera de los primeros quince dependen del mapa. | Rotar páginas completas, incluir pausa y navegación manual. Ofrecer búsqueda por nombre, código o zona sobre los puestos visibles para permitir el acceso por teclado. |
| P2 · D-005 / D-007 | El encabezado muestra el título de la ruta anterior. Reporte y seguimiento repiten tarjetas de indicadores, y en el reporte el filtro sin efecto desalineaba la fila. Fase 2 repite el puesto encima y dentro del formulario. | Usar navegación con página activa, indicadores agrupados, acciones de filtros alineadas y un único bloque para identificar el puesto. Mantener temas y acceso por rol. |
| P2 · Accesibilidad | El nombre de algunos botones depende del icono o del texto visible en escritorio. El gráfico comunica el detalle por cursor. | Etiquetar controles, mantener foco visible, recuperar foco entre matriz e histórico y ofrecer una tabla accesible con el detalle diario. |

## Límites funcionales y aceptación

- Parte del producto que cambia: frontend Angular V2 con datos ficticios. Las rutas, los roles, los contratos HTTP y las reglas de riesgo y correo se conservan. La V1 es referencia para la paridad y el consolidado describe las decisiones acordadas.
- Se conservan 7 días para la matriz, 30 para el histórico y los criterios distintos de anomalía que usa cada uno (PD-008 y PD-009). El tamaño del marcador conserva la relación con riesgo y anomalías, con menor diámetro visual. El tono medio sigue siendo ámbar (PD-010).
- La lista utiliza el total de registros anómalos disponible. El porcentaje de variación, los pronósticos y los endpoints de integración requieren datos o trabajo acordados aparte (PR-001, PR-003, PD-012). Se conserva el aviso del filtro «Tipo de establecimiento» del reporte (la V1 lo ignora).
- Criterios en Navegador: abrir mapa sin selección, filtrar riesgo, localizar puestos con ratón y teclado, recorrer lista y pausa, abrir detalle, ver los siete días, abrir/cerrar histórico y confirmación de correo ficticio. Recorrer reporte, seguimiento, Fase 2 y acceso por rol. Revisar escritorio, tableta y móvil, tema claro/oscuro y estados vacíos y de carga cuando el prototipo permita reproducirlos.

## Evidencia de validación

| Comprobación manual en Navegador | Resultado observado |
|---|---|
| Mapa inicial, zoom y selección | Vista nacional sin panel al iniciar. Un marcador y una coincidencia de búsqueda abrieron el análisis de sus respectivos puestos. La selección por búsqueda admitió Enter. |
| Filtros y alertas | Excluir Alto retiró ese nivel de la lista. Quitar los tres niveles mostró un aviso. La búsqueda sin coincidencias indicó el estado. Se verificó la rotación automática de 1–5 a 6–10, la pausa y el avance manual hasta 11–15. |
| Detalle | Siete columnas diarias visibles. El separador respondió a las flechas y el panel se amplió y restauró. El filtro por nacionalidad redujo las filas. El histórico mostró 30 registros diarios y al regresar devolvió el foco a la serie seleccionada. La confirmación de correo permitió cancelar y luego completar un envío simulado. |
| Responsive y temas | Geovisor sin desbordamiento horizontal a 360, 390, 768, 1024 y 1440 px. Matriz a 390 px con 337 px de ancho disponible y de contenido. Hoja móvil ampliable. Se comprobaron los temas predeterminados del geovisor y del reporte y la entrada y salida de modo sala. |
| Administración y roles | Seguimiento conservó la paginación en la URL. Reporte aplicó el estado y abrió el desglose. Se verificó login inválido, acceso de administrador, menú de perfil y contraseña, y redirección de inspector a la pantalla de acceso restringido al abrir seguimiento directamente. |
| Fase 2 | Se mostraron las variantes PCM y JZ. El campo obligatorio recibió foco tras el intento vacío. Un registro JZ ficticio llegó a la confirmación; el acceso «Registrar otro formulario» abrió el formulario del mismo puesto y su historial. |

La validación se ejecutó sobre el servidor de desarrollo existente, con datos ficticios. Quedan pendientes la suite automatizada, la auditoría de accesibilidad, el cambio de preferencia de tema y los escenarios de caída del mapa base, error de API y límite de correo. La conexión con Django sigue registrada en PD-012.
