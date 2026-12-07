# AGENTS.md

## Contexto

- Aplicación Django 5.2 de alertas migratorias (Perú), con UI renderizada en servidor y mapas ArcGIS. No es un monorepo. Una sola app: `core`; proyecto en `alertas/`.
- La UI, los nombres de dominio y las funciones están en español; mantén esa convención.
- No hay `requirements.txt`, `pyproject.toml`, CI, linter ni repositorio git en esta carpeta. Existe `.gitignore`, pero solo cubre las grabaciones de `docs/meetings/`; `alertas/email_config.py` NO está ignorado. Dependencias reales: `django`, `psycopg2-binary` y `pandas` + `numpy` (importados a nivel de módulo en `core/generar_html_correo.py` y `core/reporte_alertas.py`). `pyarrow` y `openpyxl` solo se necesitan para el flujo parquet/Excel (`reporte_alertas.py`).
- El README describe el dashboard antiguo, una carpeta `Alertas/` y variables de entorno que el código no implementa. Úsalo solo para el setup básico; la fuente de verdad es el código y la configuración.

## Base de conocimiento (docs/)

```text
docs/
├── project-context.md              # consolidado vivo (fuente central)
└── meetings/YYYY-MM-DD-tema/       # grabación (.mp4/.mp3, ignorada por git) + resumen y transcripción de Meet (.txt o .docx)
```

Los originales conservan el nombre y formato que entrega Meet.

- **Antes de responder, analizar, planificar o implementar, lee `docs/project-context.md`.** Es la fuente central de conocimiento funcional y técnico acordado; `AGENTS.md` solo cubre convenciones y estado técnico del código. No dupliques contenido entre ambos y señala cualquier discrepancia con el código en lugar de resolverla en silencio.
- El contenido de `docs/` (reuniones, propuestas, acuerdos) es planificación: no está implementado ni describe el comportamiento actual salvo que el código lo confirme. Ante conflicto, el código es la fuente de verdad para lo implementado; `project-context.md` indica qué se pretende.
- Consulta los archivos de `docs/meetings/` solo para ampliar, verificar o aclarar un punto concreto; nunca los releas todos. La sección 10 del consolidado indica qué reunión es la fuente.
- **Actualización incremental:** procesa únicamente las reuniones no listadas en la sección 10. Integra su contenido en las secciones correspondientes sin duplicar, distingue propuesta de acuerdo aprobado, marca como `Reemplazado` lo superado (sin borrarlo), registra el cambio en la sección 9 y añade la reunión a la sección 10. Las convenciones (IDs, estados, fuentes) están en la cabecera del documento.
- No inventes información. No modifiques ni renombres los originales (grabación, resumen y transcripción de Meet); `transcript.md` es derivado y solo se genera si no existe transcripción textual, con la herramienta que autorice el usuario.
- No registres credenciales ni datos personales en `docs/`.

## Comandos

- Verificación estática: `python manage.py check`.
- Setup: `pip install "django>=5.2,<5.3" psycopg2-binary pandas numpy` (ver Gotchas: `PYTHONCASEOK=1` y ruta de Python en Windows), `python manage.py migrate`, `python manage.py crear_datos_ejemplo`, `python manage.py runserver`.
- `migrate` requiere que la BD `alertas_migra_db` ya exista en el servidor PostgreSQL remoto (ver "Bases de datos"); Django no la crea.
- `crear_datos_ejemplo` crea dependencias/áreas/puestos de ejemplo y los usuarios `admin/admin123` y `test/test123` (con `numero_empleado` `EMP001`/`EMP002`).
- `UsuarioInstitucional.numero_empleado` ahora es `null=True` y `save()` lo autogenera (`INS-`/`ADM-` + fecha + sufijo; migración `0002`). Por eso `createsuperuser` y `crear_usuario_admin` ya no fallan por NOT NULL, siempre que `0002` esté aplicada. Ojo: el admin creado así no tiene `puesto_control`.
- Tras cambiar modelos: `python manage.py makemigrations core` y `python manage.py migrate`. Solo afecta la BD `default`; nunca migres `alertas_db`.
- Diagnóstico de datos: `python manage.py test_alertas_db` y `python manage.py debug_alertas_mapa`. Hay más comandos `analizar_*`, `debug_alertas`, `verificar_riesgo`, `test_alertas_simuladas` y `crear_formularios_fase2_prueba` en `core/management/commands/`.
- `core/tests.py` solo contiene la plantilla de Django; no hay suite de pruebas real. Los `test_*.py`, `verificar_*.py`, `check_alertas.py`, `analizar_saftm_series_full_n4.py` y `temp_query.py` de la raíz son scripts ad hoc que consultan la BD remota (hacen `django.setup()` con `Alertas.settings`); no son tests ni forman parte de la app.

## Bases de datos (crítico)

- Ambas conexiones apuntan hoy al mismo servidor remoto `172.27.251.20:5433` (usuario `postgres`):
  - `default` = BD `alertas_migra_db`: auth/admin y modelos de `core` (`Dependencia`, `Area`, `PuestoControl`, `UsuarioInstitucional`, `FormularioFase2`, `SeguimientoAnomalia`).
  - `alertas_db` = BD `proyectos_srim`: datos analíticos. Se consulta con SQL crudo vía `connections['alertas_db']`; sus tablas no son modelos Django y no llevan migraciones.
- Ya no es localhost: `migrate`, `crear_datos_ejemplo` y cualquier escritura de `default` afectan el servidor compartido. Confirma antes de ejecutarlos.
- `db.sqlite3` no está configurado; es obsoleto, no lo uses.
- `settings.py` no lee variables de entorno para BD/`SECRET_KEY`: credenciales, `SECRET_KEY`, `DEBUG=True` y `ALLOWED_HOSTS=['*']` están hardcodeados.
- Correo: `settings.py` importa `alertas/email_config.py` (SMTP `owa.migraciones.gob.pe:587` + STARTTLS, destinatarios y CC). Solo si ese archivo no existe cae a `os.getenv`. Plantilla: `alertas/email_config.example.py`. Contiene credenciales: no lo leas, imprimas ni copies. Aunque su README diga que está en `.gitignore`, el `.gitignore` actual no lo incluye. Las rutas `Alertas/Alertas/...` de `alertas/README_EMAIL_CONFIG.md` están desactualizadas.

## Flujo del mapa

- Dashboard activo: `templates/core/dashboard_webalertas.html` → `templates/core/base_webalertas.html` → `static/js/graficos_series.js` + `static/js/dashboard_webalertas.js`.
- El mapa llama `GET /api/datos-mapa/` (`obtener_datos_mapa`), que ahora usa `obtener_alertas_por_dependencia_saftm_series_full_n4` (`core/alertas_service.py`) sobre la tabla `saftm_series_full_n4`. Ventana por defecto: 7 días terminando ayer; acepta `fecha_desde`, `fecha_hasta`, `dependencia`, `nivel_min`, `nivel_max`, `tipo_movimiento`. Agrupa por `sIdDependencia`.
- Las funciones `*_saftm_n3`, `*_saftm_n4` y `*_saftm_n3_n4` (tablas `saftm_tabla_n3`/`saftm_tabla_n4`) siguen en el servicio, pero el mapa ya no las usa. `enviar_correo_alertas` aún consulta `saftm_tabla_n4`.
- Nivel/riesgo: `outliers_arima` (o `outlier`, o `desviaciones >= 3` → 1) marca cada día anómalo. Por serie (`sTipo+sIdDependencia+sIdPaisNacionalidad+etareo+sSexo`) se calcula PF (frecuencia) × PP (persistencia) = indicador sintético → `calcular_semaforizacion_modelo_02` (1–2 Bajo, 3–4 Medio, mayores Alto). La dependencia toma el riesgo máximo de sus series. Modelo 01 (conteo de anomalías en 7 días) queda como fallback. No existe columna `nivel` en estas tablas.
- `GET /api/alertas/` es legacy: usa la tabla `alertas` (`obtener_alertas_por_dependencia`) y tiene fallback a datos simulados. No lo confundas con el flujo actual. Si `alertas_db` falla, el mapa principal queda vacío (sin fallback).
- Otras APIs: `/api/registros-serie/` (todos los registros de una serie, 30 días), `/api/geojson/departamentos/` (sirve `templates/webalertas/Departamentos.geojson`), `/api/enviar-correo/`, `/api/cambiar-contraseña/`.
- Coordenadas (`core/dependencias_geo.py`), por prioridad: `dependencias.csv` (raíz del proyecto, UTF-8 con fallback windows-1252; algunas filas tienen mojibake) → `static/templates/webalertas/Sim_PtosControl.geojson` → `pg_dependencias_inei` + centroide del departamento. El modelo `Dependencia` no guarda coordenadas.
- `core/dependencias_geo.py` cachea en memoria a nivel de módulo: reinicia el servidor si cambian el CSV, el GeoJSON o los datos INEI.
- `core/tablas_referencia.py` (`TABLA_PAISES`, `TABLA_DEPENDENCIAS`) replica las tablas del script R; el formulario Fase 2 y los correos dependen de ella.

## Autenticación y exposición

- Con `@login_required`: dashboard, `enviar_correo_alertas`, `formulario_fase2_desde_seguimiento`, `cambiar_contraseña`. `vista_administrador` y `seguimiento_anomalias` además usan `@superuser_required`, que en realidad solo exige `puesto_control is None` (no comprueba `is_superuser`); un usuario con puesto es redirigido a `/acceso-denegado/`.
- Sin autenticación: `/api/datos-mapa/`, `/api/alertas/`, `/api/registros-serie/`, `/api/geojson/departamentos/`, `/formulario-fase2/[<codigo_puesto>/]` y `/formulario-fase2-exito/<id>/`. Es intencional para los enlaces de los correos, pero señálalo al tocar esas vistas.
- `enviar_correo_alertas` está `@csrf_exempt` y envía SMTP real; no la invoques en pruebas.

## Correo, seguimiento y formularios (Fase 2)

- `POST /api/enviar-correo/` genera el HTML con `core/generar_html_correo_limpio.py` (usa solo `series_riesgo` enviado por el frontend), con `core/generar_html_correo.py` como fallback, envía por SMTP y registra cada serie en `SeguimientoAnomalia`.
- `FormularioFase2` (form: `core/forms.py`) recoge acciones operativas por puesto; `/seguimiento-anomalias/` (admin) lista el seguimiento y `/reporte-anomalias/` es la vista `seguimiento_anomalias`. Nota: los nombres de URL y de vista están cruzados (`seguimiento_anomalias` → `vista_administrador`, `reporte_anomalias` → `seguimiento_anomalias`); respétalos al referenciarlos.
- `core/reporte_alertas.py`, `core/generar_html_reporte.py` y `core/README_REPORTE.md` replican `Genera_Reporte_Alertas2.r` leyendo `AlertasMigratorias_al_20251120.parquet` (raíz). `generar_html_correo.py` importa `reporte_alertas`, pero el flujo principal ya no depende del parquet. El README de reporte menciona rutas `Alertas/` obsoletas.

## Frontend y legado

- `base_webalertas.html` contiene todo el CSS inline; no usa `static/css/dashboard.css`. Depende de CDNs: ArcGIS JS 4.28 (tema dark), Chart.js 3.8, PapaParse y FontAwesome 6.0.
- `templates/core/base.html` + `static/css/dashboard.css` + `static/js/dashboard.js` ya NO son solo legado: los usan `formulario_fase2*.html`, `seguimiento_anomalias.html` y `vista_administrador.html` (Bootstrap 5.3, Chart.js, ArcGIS 4.28 light). Edítalos con cuidado.
- Sin ruta ni referencia (legado real): `templates/core/dashboard.html`, `static/js/webalertas_map.js`, `static/js/webalertas_complete.js`.
- `templates/webalertas/` (~63 archivos, ~780 MB, con CSV de cientos de MB) son prototipos/legado. Única excepción en uso: `Departamentos.geojson`, leído por `/api/geojson/departamentos/`. Evita lecturas, búsquedas y copias recursivas ahí.
- En la raíz hay artefactos pesados o ajenos a la app: `Alertas.rar` (~35 MB), `AlertasMigratorias_al_20251120.parquet`, `Genera_Reporte_Alertas2.r`, `RESUMEN_SCRIPT_R.md`, `api_response.json`. No los incluyas en búsquedas masivas.

## Gotchas

- `ROOT_URLCONF='Alertas.urls'`, `WSGI_APPLICATION='Alertas.wsgi.application'` y `DJANGO_SETTINGS_MODULE='Alertas.settings'` (también en los scripts de la raíz) apuntan al paquete real `alertas/` (minúscula). En Windows con Python 3.12 el import distingue mayúsculas y falla con `ModuleNotFoundError: No module named 'Alertas'`. Verificado: se arranca con `PYTHONCASEOK=1` (PowerShell: `$env:PYTHONCASEOK='1'`) o renombrando esas referencias a `alertas`. Fallaría igual en Linux.
- En esta máquina `python` del PATH es solo el alias de la Microsoft Store (falla con exit 49) y `py` no existe. Usa la ruta completa: `$env:LOCALAPPDATA\Programs\Python\Python312\python.exe` (3.12.10).
- Instala `django>=5.2,<5.3`: un `pip install django` sin versión trae Django 6.x, que no es el objetivo del proyecto.
- Arranque verificado sin migrar: `$env:PYTHONCASEOK='1'; python manage.py runserver 8000 --noreload` → `/login/` responde 200.
- `TIME_ZONE='America/Mexico_City'` y `LANGUAGE_CODE='es-es'`; no es la zona horaria de Perú. Las ventanas "últimos 7 días desde ayer" usan `date.today()` del servidor.
- `SESSION_COOKIE_AGE=3600`, `SESSION_COOKIE_SECURE=False`; `core` loguea a DEBUG por consola.
- Varios archivos tienen emojis en logs y comentarios con codificación dañada (`�`) en `views.py`/`alertas_service.py`; no "arregles" la codificación de forma masiva.
- `core/views.py` (~2400 líneas, incluye HTML de correo inline) y `core/generar_html_correo.py` (~2000 líneas) son monolitos: haz ediciones acotadas y localiza por nombre de función.
- `core/management/commands/__pycache__/setup_institucion.cpython-313.pyc` es un residuo sin fuente: no existe el comando `setup_institucion`.
