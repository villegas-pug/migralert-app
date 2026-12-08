# Matriz de requerimientos y trazabilidad

**Origen:** (U) usuarios en [R1] · (A) recomendación del agente. **Estado V2:** implementado en el prototipo con datos ficticios; no está integrado con Django ni probado en navegador (ver `plan-pruebas.md`).

## Requerimientos

| ID | Requerimiento | Origen | Solución en la V2 | Estado V2 |
|---|---|---|---|---|
| RF-001 | El mapa es la vista inicial; el panel vacío hasta el clic | U | El mapa ocupa todo; el panel aparece solo al seleccionar | Implementado |
| RF-002 | Detalle relevante y legible; el panel no debe superar al mapa | U | Panel al 45 %, redimensionable, ampliable; KPIs; ayuda "¿Cómo se calcula?"; hoja inferior en móvil | Implementado (proporción por validar, PD-011) |
| RF-003 | Alertas tipo sismo seleccionables | U | 3 anillos animados en Medio/Alto; clic abre el análisis | Implementado |
| RF-004 | Lista flotante rotativa; clic lleva al punto | U | `alerts-feed`: 15 máx., 5 visibles, pausa, `flyTo` + panel | Implementado sin "+30 %" (requiere PR-001) |
| RNF-001 / D-001 | No modificar el flujo de negocio | U | Ports literales de la V1 + 312 casos de paridad | Verificado por pruebas unitarias |
| RN-002/003 | 7 días; fila = serie; rojo/blanco | U | Cabeceras D7…D1 con fecha, celdas con texto alternativo | Implementado |
| RN-003 (histórico) | "Último año" | U | Se mantienen 30 días con zoom (PD-008) | Discrepancia registrada |
| RN-004 / PD-001 | Color por conteo de días | U | Se conserva el Modelo 02; la ayuda explica PF × PP | Sin cambio de regla |
| RN-005 / PD-002 | Tamaño por volumen | U | Sin dato de volumen; tamaño como la V1 y leyenda aclaratoria | Discrepancia registrada (PD-010) |
| PR-002 | Estilo actual tipo dashboard | U | Tema oscuro con tokens institucionales | Implementado (AC-002 pendiente) |
| PD-006 | Tipo de anomalía en el tooltip | U | Tooltip con fecha, flujo E/S, registros y estado | Parcial: "mayor/menor" pendiente |
| A-01 | Modo sala | A | Botón en la barra del geovisor | Implementado (por validar) |
| A-02 | Resumen nacional | A | Periodo y conteo de puestos por riesgo, con filtros | Implementado |
| A-03 | Agrupación de puntos | A | No implementada | Pendiente de validación |
| A-04 | Accesibilidad AA | A | Ver `sistema-diseno.md` | Implementado; auditoría con axe pendiente |
| A-05 | Nombre, logo y favicon únicos | A | "MigrAlert", logo local, favicon SVG | Implementado (nombre por validar) |
| A-06 | Estadísticas del reporte | A | 5 KPIs y 4 bloques de estadísticas | Implementado |
| A-07 | Correo legible | A | Recomendación de backend | No aplicable a la V2 |

## Paridad funcional V1 → V2

| Área | Funciones de la V1 replicadas | Mejora en la V2 |
|---|---|---|
| Login | Usuario/contraseña, error, espera | Errores con estilo y `aria-live`, conserva el usuario, ver/ocultar contraseña, `?next=` seguro (A) |
| Header y menú | Logo, título, usuario, perfil, cambiar contraseña (validación de 8 caracteres y coincidencia), cerrar sesión con confirmación, enlaces de administración según rol | Accesible por teclado, tema, navegación móvil (A) |
| Mapa | Basemap, departamentos, marcadores por riesgo y tamaño, popup (nombre, código, ciudad, estado), 3 filtros por nivel, zoom, escala, pantalla completa, refresco 30 s, clic → panel | MapLibre, RF-003, respaldo sin red, aviso sin WebGL |
| Panel | Petición de datos-mapa de 7 días, tabla D7…D1, filtro de nacionalidad (oculta el gráfico), columna Registros (registros-serie por fila), máx. 5 series Bajo, ancho en `localStorage`, cerrar | KPIs, periodo, ayuda, ampliar, hoja inferior (U/A) |
| Gráfico | 30 días: barras sin/con anomalía, puntos "Outliers detectados", línea de registros, sombra de 7 días, tooltip, ficha de la serie | ECharts con zoom y tooltip con flujo (PD-006) |
| Correo | Botón solo con series Medio/Alto, mismo payload, estados enviando/éxito/error, botón desactivado | Confirmación previa, estado real, mensaje de límite de envíos (A) |
| Formulario Fase 2 | 3 rutas, puesto de solo lectura, aviso de puesto incompleto, PCM (justificación + 3 cantidades) / JZ (país limítrofe), notas, historial de 10 con detalle, volver, éxito con "registrar otro" | Signal Forms, obligatorios marcados, sin doble envío (A) |
| Seguimiento | 5 KPIs, 7 filtros, 10 columnas, registrado/pendiente, ver/registrar formulario, paginación de 25 | Filtros en la URL, tabla en tarjetas en móvil, nombres en vez de códigos (A) |
| Reporte | 7 filtros (últimos 30 días por defecto), 11 columnas, paginación de 25 | KPIs y estadísticas visibles (A-06); aviso de que el servidor no aplica "tipo de establecimiento" |
| Acceso denegado | Mensaje y acciones | Rol real (A) |
