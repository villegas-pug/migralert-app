# AGENTS.md

## Contexto

- Monorepo del sistema de alertas migratorias (Perú). Repositorio git en la raíz (rama por defecto con historial desde el commit base).
  - `backend/`: aplicación Django 5.2 (proyecto `alertas/`, una sola app `core`). Es el **único backend** y sirve la V1.
  - `frontend/v1/`: plantillas y estáticos del frontend actual (ArcGIS), servidos por Django. **Congelado.**
  - `frontend/v2/`: nuevo frontend Angular 22 (MapLibre, ECharts) con **datos ficticios**; aún no integrado con Django.
  - `database/`: reservado. `docs/`: base de conocimiento.
- La UI, los nombres de dominio y las funciones están en español; mantén esa convención.
- No hay `requirements.txt`, `pyproject.toml`, CI ni linter de Python. Dependencias reales del backend: `django`, `psycopg2-binary` y `pandas` + `numpy` (importados a nivel de módulo en `core/generar_html_correo.py` y `core/reporte_alertas.py`). `pyarrow` y `openpyxl` solo para el flujo parquet/Excel.
- `.gitignore` cubre grabaciones de `docs/meetings/`, prototipos `webalertas`, `node_modules/`, `dist/` y `.angular/`. `backend/alertas/email_config.py` NO está ignorado y ya está en el historial de git (se advirtió en el plan aprobado; si el repositorio se sube a un remoto, conviene rotar la contraseña y sacarlo del índice: decisión del usuario).
- `backend/README.md` describe el dashboard antiguo y variables de entorno que el código no implementa: úsalo solo para el setup básico. El `README.md` de la raíz describe el monorepo.

## Base de conocimiento (docs/)

```text
docs/
├── project-context.md              # consolidado vivo (fuente central)
├── ui-ux/                          # auditoría UI/UX, sistema de diseño, trazabilidad, pruebas, despliegue
└── meetings/YYYY-MM-DD-tema/       # grabación (.mp4/.mp3, ignorada por git) + resumen y transcripción de Meet (.txt o .docx)
```

Los originales conservan el nombre y formato que entrega Meet.

- **Antes de responder, analizar, planificar o implementar, lee `docs/project-context.md`.** Es la fuente central de conocimiento funcional y técnico acordado; `AGENTS.md` solo cubre convenciones y estado técnico del código. No dupliques contenido entre ambos y señala cualquier discrepancia con el código en lugar de resolverla en silencio.
- El contenido de `docs/` (reuniones, propuestas, acuerdos) es planificación: no está implementado ni describe el comportamiento actual salvo que el código lo confirme. Ante conflicto, el código es la fuente de verdad para lo implementado; `project-context.md` indica qué se pretende.
- Consulta los archivos de `docs/meetings/` solo para ampliar, verificar o aclarar un punto concreto; nunca los releas todos. La sección 10 del consolidado indica qué reunión es la fuente.
- **Actualización incremental:** procesa únicamente las reuniones no listadas en la sección 10. Integra su contenido en las secciones correspondientes sin duplicar, distingue propuesta de acuerdo aprobado, marca como `Reemplazado` lo superado (sin borrarlo), registra el cambio en la sección 9 y añade la reunión a la sección 10. Las convenciones (IDs, estados, fuentes) están en la cabecera del documento.
- No inventes información. No modifiques ni renombres los originales (grabación, resumen y transcripción de Meet); `transcript.md` es derivado y solo se genera si no existe transcripción textual, con la herramienta que autorice el usuario.
- No registres credenciales ni datos personales en `docs/`.

## Comandos (backend: ejecutar desde `backend/`)

- Verificación estática: `python manage.py check`.
- Setup: `pip install "django>=5.2,<5.3" psycopg2-binary pandas numpy` (ver Gotchas: `PYTHONCASEOK=1` y ruta de Python en Windows), `python manage.py migrate`, `python manage.py crear_datos_ejemplo`, `python manage.py runserver`.
- `migrate` requiere que la BD `alertas_migra_db` ya exista en el servidor PostgreSQL remoto (ver "Bases de datos"); Django no la crea.
- `crear_datos_ejemplo` crea dependencias/áreas/puestos de ejemplo y los usuarios `admin/admin123` y `test/test123` (con `numero_empleado` `EMP001`/`EMP002`).
- `UsuarioInstitucional.numero_empleado` es `null=True` y `save()` lo autogenera (`INS-`/`ADM-` + fecha + sufijo; migración `0002`). Por eso `createsuperuser` y `crear_usuario_admin` ya no fallan por NOT NULL, siempre que `0002` esté aplicada. Ojo: el admin creado así no tiene `puesto_control`.
- Tras cambiar modelos: `python manage.py makemigrations core` y `python manage.py migrate`. Solo afecta la BD `default`; nunca migres `alertas_db`.
- Diagnóstico de datos: `python manage.py test_alertas_db` y `python manage.py debug_alertas_mapa`. Hay más comandos `analizar_*`, `debug_alertas`, `verificar_riesgo`, `test_alertas_simuladas` y `crear_formularios_fase2_prueba` en `backend/core/management/commands/`.
- `core/tests.py` solo contiene la plantilla de Django; no hay suite de pruebas real. Los `test_*.py`, `verificar_*.py`, `check_alertas.py`, `analizar_saftm_series_full_n4.py` y `temp_query.py` de `backend/` son scripts ad hoc que consultan la BD remota (hacen `django.setup()` con `Alertas.settings`); no son tests ni forman parte de la app.

## Comandos (V2: ejecutar desde `frontend/v2/`)

- Node `^22.22.3 || ^24.15 || >=26`. `npm ci`; `npx ng test --watch=false` (Vitest); `npx ng build`; `npm start` (servidor de desarrollo en el puerto 4200).
- Las dependencias se fijan con `--save-exact`. npm bloquea los *install scripts* (esbuild, lmdb, msgpackr-extract) y el build funciona igualmente.

## Bases de datos (crítico)

- Ambas conexiones apuntan hoy al mismo servidor remoto `172.27.251.20:5433` (usuario `postgres`):
  - `default` = BD `alertas_migra_db`: auth/admin y modelos de `core` (`Dependencia`, `Area`, `PuestoControl`, `UsuarioInstitucional`, `FormularioFase2`, `SeguimientoAnomalia`).
  - `alertas_db` = BD `proyectos_srim`: datos analíticos. Se consulta con SQL crudo vía `connections['alertas_db']`; sus tablas no son modelos Django y no llevan migraciones.
- `migrate`, `crear_datos_ejemplo` y cualquier escritura de `default` afectan el servidor compartido. Confirma antes de ejecutarlos.
- `backend/db.sqlite3` no está configurado; es obsoleto, no lo uses.
- `settings.py` no lee variables de entorno para BD/`SECRET_KEY`: credenciales, `SECRET_KEY`, `DEBUG=True` y `ALLOWED_HOSTS=['*']` están hardcodeados.
- Correo: `settings.py` importa `backend/alertas/email_config.py` (SMTP `owa.migraciones.gob.pe:587` + STARTTLS, destinatarios y CC). Solo si ese archivo no existe cae a `os.getenv`. Plantilla: `alertas/email_config.example.py`. Contiene credenciales: no lo leas, imprimas ni copies. Las rutas `Alertas/Alertas/...` de `alertas/README_EMAIL_CONFIG.md` están desactualizadas.

## Rutas del monorepo (acoplamientos con Django)

- `BASE_DIR` = `backend/`. `settings.py` tiene solo 2 rutas hacia el frontend: `TEMPLATES['DIRS'] = [BASE_DIR.parent/'frontend'/'v1'/'templates']` y `STATICFILES_DIRS = [BASE_DIR/'static', BASE_DIR.parent/'frontend'/'v1'/'static']`. Las URL `/static/...` no cambiaron.
- Lo que Python lee por ruta relativa se quedó en `backend/`: `dependencias.csv`, `templates/webalertas/Departamentos.geojson` (API de departamentos), `static/templates/webalertas/*.geojson` (coordenadas), el parquet y los scripts.
- Despliegue (David, RC-002): el directorio de trabajo pasa a `backend/` y hay que volver a ejecutar `collectstatic`. Ver `docs/ui-ux/nota-despliegue.md`. No toques el despliegue.

## Flujo del mapa (V1)

- Dashboard activo: `frontend/v1/templates/core/dashboard_webalertas.html` → `base_webalertas.html` → `frontend/v1/static/js/graficos_series.js` + `dashboard_webalertas.js`.
- El mapa llama `GET /api/datos-mapa/` (`obtener_datos_mapa`), que usa `obtener_alertas_por_dependencia_saftm_series_full_n4` (`core/alertas_service.py`) sobre la tabla `saftm_series_full_n4`. Ventana por defecto: 7 días terminando ayer; acepta `fecha_desde`, `fecha_hasta`, `dependencia`, `nivel_min`, `nivel_max`, `tipo_movimiento`. Agrupa por `sIdDependencia`.
- Las funciones `*_saftm_n3`, `*_saftm_n4` y `*_saftm_n3_n4` siguen en el servicio, pero el mapa ya no las usa. `enviar_correo_alertas` aún consulta `saftm_tabla_n4`.
- Nivel/riesgo: `outliers_arima` (o `outlier`, o `desviaciones >= 3` → 1) marca cada día anómalo. Por serie (`sTipo+sIdDependencia+sIdPaisNacionalidad+etareo+sSexo`) se calcula PF × PP → `calcular_semaforizacion_modelo_02` (1–2 Bajo, 3–4 Medio, mayores Alto). La dependencia toma el riesgo máximo de sus series. Modelo 01 queda como fallback. No existe columna `nivel` en estas tablas.
- `GET /api/alertas/` es legacy (tabla `alertas`, con fallback a datos simulados). Si `alertas_db` falla, el mapa principal queda vacío.
- Otras APIs: `/api/registros-serie/` (90 días por defecto y tope de 90, `DIAS_HISTORICO_MAX`), `/api/geojson/departamentos/` (sirve `backend/templates/webalertas/Departamentos.geojson`), `/api/enviar-correo/`, `/api/cambiar-contraseña/`.
- El mapa solo pinta dependencias cuyo `Tipo` en `dependencias.csv` sea `PCM`, `PCF`, `CEBAF` o `PVM` (`es_punto_control_movimiento` en `core/dependencias_geo.py`, aplicado en `obtener_datos_mapa`); JZ y AAC se omiten. Cada punto expone `tipo`.
- Coordenadas (`core/dependencias_geo.py`), por prioridad: `backend/dependencias.csv` (UTF-8 con fallback windows-1252; algunas filas con mojibake) → `backend/static/templates/webalertas/Sim_PtosControl.geojson` → `pg_dependencias_inei` + centroide del departamento. Se cachean en memoria: reinicia el servidor si cambian.
- `core/tablas_referencia.py` (`TABLA_PAISES`, `TABLA_DEPENDENCIAS`) replica las tablas del script R; el formulario Fase 2 y los correos dependen de ella.

## Autenticación y exposición

- Con `@login_required`: dashboard, `enviar_correo_alertas`, `formulario_fase2_desde_seguimiento`, `cambiar_contraseña`. `vista_administrador` y `seguimiento_anomalias` además usan `@superuser_required`, que solo exige `puesto_control is None` (no comprueba `is_superuser`).
- Sin autenticación: `/api/datos-mapa/`, `/api/alertas/`, `/api/registros-serie/`, `/api/geojson/departamentos/`, `/formulario-fase2/[<codigo_puesto>/]` y `/formulario-fase2-exito/<id>/`. Es intencional para los enlaces de los correos, pero señálalo al tocar esas vistas.
- `enviar_correo_alertas` está `@csrf_exempt` y envía SMTP real; no la invoques en pruebas.

## Correo, seguimiento y formularios (Fase 2)

- `POST /api/enviar-correo/` genera el HTML con `core/generar_html_correo_limpio.py` (usa solo `series_riesgo` del frontend), con `core/generar_html_correo.py` como fallback, envía por SMTP y registra cada serie en `SeguimientoAnomalia` (sin pf/pp/pr: guarda los valores por defecto).
- `FormularioFase2` (form: `core/forms.py`) recoge acciones operativas por puesto; `/seguimiento-anomalias/` (admin) lista el seguimiento y `/reporte-anomalias/` es la vista `seguimiento_anomalias`. Los nombres de URL y de vista están cruzados (`seguimiento_anomalias` → `vista_administrador`, `reporte_anomalias` → `seguimiento_anomalias`); respétalos.
- `core/reporte_alertas.py`, `core/generar_html_reporte.py` y `core/README_REPORTE.md` replican `backend/Genera_Reporte_Alertas2.r` leyendo `backend/AlertasMigratorias_al_20251120.parquet`. El flujo principal ya no depende del parquet.

## Frontend V1 (congelado)

- No edites `frontend/v1/` salvo corrección aprobada expresamente. Depende de Django (etiquetas de plantilla, `csrf_token`, `#userData`, `messages`).
- `base_webalertas.html` contiene todo el CSS inline. Depende de CDNs: ArcGIS JS 4.28, Chart.js 3.8, PapaParse y FontAwesome 6.0.
- `base.html` + `static/css/dashboard.css` + `static/js/dashboard.js` los usan `formulario_fase2*.html`, `seguimiento_anomalias.html` y `vista_administrador.html` (Bootstrap 5.3).
- Legado sin ruta: `templates/core/dashboard.html`, `static/js/webalertas_map.js`, `static/js/webalertas_complete.js`.
- `frontend/v1/templates/webalertas/` (~780 MB, ignorado) son prototipos. Evita lecturas, búsquedas y copias recursivas ahí y en `backend/templates/webalertas/`.
- Artefactos pesados en `backend/`: `Alertas.rar`, `AlertasMigratorias_al_20251120.parquet`, `api_response.json`. No los incluyas en búsquedas masivas.

## Frontend V2 (Angular)

- Detalle en `frontend/v2/README.md`. Rutas idénticas a la V1; guards `authGuard`/`adminGuard` son solo UX.
- **Datos ficticios centralizados** en `src/app/core/mocks/` (generador con semilla); `environment.useMocks = true` activa `mockApiInterceptor`, que responde en las mismas URL que Django. Escenarios de error: `localStorage['ma.mock.escenario']` = `sin-alertas` | `error-500` | `rate-limit`.
- Contratos: **clase A** (`core/models/api.models.ts`) = endpoints existentes de Django, replicados con sus rarezas; **clase B** (`proposed.models.ts`, rutas `/api/v2/...`) = propuestos, no existen en Django.
- `core/domain/risk.ts` y `email-payload.ts` son ports literales de la V1; `paridad-v1.spec.ts` los compara con una transcripción de la V1. No cambies reglas de riesgo ni el payload sin aprobación.
- **Riesgo de integración:** con `useMocks = false` y `proxy.conf.json`, "Enviar alerta por correo" llama a Django, que envía SMTP real y escribe en la BD compartida. No desactives los mocks contra un backend con correo real sin autorización explícita.
- No añadas librerías de pago ni con licencia restrictiva.

## Gotchas

- `ROOT_URLCONF='Alertas.urls'`, `WSGI_APPLICATION='Alertas.wsgi.application'` y `DJANGO_SETTINGS_MODULE='Alertas.settings'` (también en los scripts) apuntan al paquete real `alertas/` (minúscula). En Windows con Python 3.12 falla con `ModuleNotFoundError: No module named 'Alertas'`. Se arranca con `PYTHONCASEOK=1` (PowerShell: `$env:PYTHONCASEOK='1'`). Fallaría igual en Linux.
- En esta máquina `python` del PATH es solo el alias de la Microsoft Store y `py` no existe. Usa `$env:LOCALAPPDATA\Programs\Python\Python312\python.exe` (3.12.10).
- Instala `django>=5.2,<5.3`: un `pip install django` sin versión trae Django 6.x.
- Arranque verificado tras la reorganización (desde `backend/`): `$env:PYTHONCASEOK='1'; python manage.py runserver 8000 --noreload` → `/login/` 200 y estáticos 200.
- `TIME_ZONE='America/Mexico_City'` y `LANGUAGE_CODE='es-es'`; no es la zona horaria de Perú. Las ventanas "últimos 7 días desde ayer" usan `date.today()` del servidor (la V1 y la V2 usan la fecha del navegador).
- `SESSION_COOKIE_AGE=3600`, `SESSION_COOKIE_SECURE=False`; `core` loguea a DEBUG por consola.
- Varios archivos tienen emojis y comentarios con codificación dañada (`�`) en `views.py`/`alertas_service.py`; `views.py` no es UTF-8 válido. No "arregles" la codificación de forma masiva.
- `core/views.py` (~2400 líneas) y `core/generar_html_correo.py` (~2000 líneas) son monolitos: haz ediciones acotadas y localiza por nombre de función.
- `backend/core/management/commands/__pycache__/setup_institucion.cpython-313.pyc` es un residuo sin fuente: no existe el comando `setup_institucion`.
