# Auditoría UI/UX de la V1

Fuentes: `docs/project-context.md`, la reunión [R1] (resumen y transcripción) y la lectura estática del código de la V1 (plantillas, JS/CSS, `views.py`, `alertas_service.py`, `dependencias_geo.py`, `forms.py`, generadores de correo). Lo no verificado en navegador se marca **[confirmar en navegador]**.

## 1. Inventario de pantallas (V1)

| Ruta | Plantilla | Acceso | Función |
|---|---|---|---|
| `/login/` | `login.html` | Pública | Inicio de sesión |
| `/` | `dashboard_webalertas.html` + `base_webalertas.html` | Sesión | Mapa ArcGIS, panel de detalle, tabla de 7 días, gráfico de 30 días, correo |
| `/formulario-fase2/[<codigo>/]` | `formulario_fase2.html` | Pública (enlace del correo) | Acciones operativas PCM/JZ e historial |
| `/seguimiento/<id>/formulario/` | `formulario_fase2_desde_seguimiento.html` | Sesión | Formulario ligado a una serie notificada |
| `/formulario-fase2-exito/<id>/` | `formulario_fase2_exito.html` | Pública | Confirmación |
| `/seguimiento-anomalias/` | `vista_administrador.html` | Administrador | 5 KPIs, 7 filtros, tabla, paginación de 25 |
| `/reporte-anomalias/` | `seguimiento_anomalias.html` | Administrador | Filtros, tabla de cumplimiento, paginación de 25 |
| `/acceso-denegado/` | `acceso_denegado.html` | Sesión | Aviso de permisos |

## 2. Diagnóstico

**Geovisor (`base_webalertas.html` 2.706 líneas, `dashboard_webalertas.js` 5.253, `graficos_series.js` 898)**

- El panel derecho ocupa el 50 % con `min-width: 400px`: en pantallas pequeñas es mayor que el mapa (observado en [R1]).
- No hay diseño responsive: `overflow: hidden` global y un popup fijado en `left: 950px`.
- Tabla de 14 columnas a 11 px; gráfico de 300 px fijos; sin KPIs; el tooltip no explica la anomalía (PD-006).
- Los anillos de "pulso" no crecen: el marcador y los anillos comparten el tope de 30 px, así que RF-003 no se cumple.
- Más de la mitad del JS es código muerto o comentado (5 gráficos ocultos, ~520 líneas comentadas, un `eval`). PapaParse se carga y no se usa.
- El refresco de 30 s borra y recrea todas las capas; el clic en un punto abre el panel hasta 3 veces; el payload del correo se extrae del DOM; el popup inserta HTML sin escapar.
- El payload del correo envía `coordenadas: null` (lee `window.dependenciasData`, que no existe) y el estado "Correo enviado correctamente" se muestra por temporizador, no según la respuesta.

**Accesibilidad e identidad**

- Sin ARIA; el menú de usuario solo funciona con *hover*; la información se comunica solo con color.
- Contraste insuficiente (blanco sobre #EAB308 ≈ 1,9:1).
- 6 paletas de riesgo distintas; azul de Esri (#0079c1) en vez del institucional; el producto aparece con 7 nombres; sin favicon.

**Pantallas secundarias (Bootstrap 5.3)**

- `dashboard.js` falla al cargar y deja el menú de usuario sin funcionar [confirmar en navegador].
- CSS del header duplicado con `!important`; mensajes con la clase `alert-error`, que Bootstrap no tiene.
- A los inspectores se les muestran enlaces de administración que terminan en "acceso denegado".
- El reporte calcula estadísticas (por riesgo, flujo, puesto, usuarios) que nunca muestra.
- Tablas no responsive; *badges* sin contraste AA.

**Correos:** cabeceras técnicas (`dFechaControl`), leyendas incoherentes y padding de 120 px. Se dejan como recomendación de backend (no se tocan).

## 3. Defectos de UI corregidos en la V2 (no se replican)

Payload con coordenadas reales · estado real del envío · una sola petición por apertura del panel · refresco con `setData` sin recrear capas · popup construido con `textContent` · `?next=` validado contra redirecciones abiertas · menú accesible por teclado · enlaces de administración solo para administradores · mensajes de error con estilo y `aria-live` · rol real en "acceso denegado" · estadísticas del reporte visibles · rótulos "Total registros/anomalías" corregidos a lo que miden realmente.

## 4. Defectos de backend reportados (no se tocan)

| Ubicación | Defecto |
|---|---|
| `views.py:777` | `etareo` se trunca a un carácter al registrar el seguimiento |
| `views.py:221-267` | `pf`, `pp` e `indicador_sintetico` siempre nulos en datos-mapa |
| `views.py:427` | Falta un `return`: posible error 500 |
| `views.py` (formulario Fase 2) | `formularios_anteriores` se usa antes de asignarse |
| `login_view` | Ignora `?next=` |
| `seguimiento_anomalias` | Lee `tipo_establecimiento` pero no lo aplica como filtro |
| `alertas_service.py:1295` | `hoy` no definido |
| `obtener_datos_mapa` | Ignora varios parámetros declarados |
| `settings.py` | `ROOT_URLCONF='Alertas.urls'` depende de `PYTHONCASEOK` en Windows y fallaría en Linux |
| `enviar_correo_alertas` | Guarda pf/pp/pr por defecto (1) en `SeguimientoAnomalia` |
| Varias APIs | Rutas públicas sin autenticación (intencional por los enlaces de correo, pero conviene revisarlo) |

## 5. Comparativa de librerías

| V1 (se conserva) | V2 | Licencia | Motivo |
|---|---|---|---|
| ArcGIS JS 4.28 + basemap de Esri (propietario) | MapLibre GL JS 6 + OpenFreeMap; silueta local de respaldo | BSD-3 (datos OSM con atribución) | Open source, capas guiadas por datos para RF-003 y filtros |
| Chart.js 3.8 | Apache ECharts 6 (importación modular) | Apache-2.0 | `dataZoom`, `markArea` y tooltip completos nativos |
| Bootstrap 5.3, PapaParse | — | MIT | No hacen falta |
| Font Awesome 6.0/6.4 | Font Awesome Free 7 (solid), autoalojado | CC-BY-4.0 / OFL / MIT | Una sola versión, sin CDN |
| — | Inter Variable (`@fontsource-variable/inter`) | OFL-1.1 | Tipografía legible y autoalojada |
| — | Angular CDK | MIT | Disponible para superposiciones y accesibilidad |
| (plan B) | Leaflet | BSD-2 | Si algún equipo no tiene WebGL |
