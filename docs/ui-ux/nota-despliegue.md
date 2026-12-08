# Nota de despliegue: reorganización en monorepo

Destinatario: responsable del despliegue (RC-002). **El despliegue actual no se ha tocado**; esta nota describe qué cambia cuando se despliegue una versión del repositorio posterior a la reorganización.

## Qué cambió

- El código Django pasó de la raíz a `backend/` (`manage.py`, `alertas/`, `core/`, `dependencias.csv`, GeoJSON de datos y scripts).
- Las plantillas y los estáticos de la V1 pasaron a `frontend/v1/templates` y `frontend/v1/static`.
- `backend/alertas/settings.py` cambia solo dos rutas: `TEMPLATES['DIRS']` → `frontend/v1/templates`; `STATICFILES_DIRS` → `backend/static` + `frontend/v1/static`.
- No cambian las URL públicas (`/`, `/api/...`, `/static/...`), el módulo WSGI (`Alertas.wsgi.application`), las bases de datos ni el correo.

## Pasos al desplegar

1. Directorio de trabajo del servicio: `backend/` (donde está `manage.py`).
2. `STATIC_ROOT` queda en `backend/staticfiles` (deriva de `BASE_DIR`); ajusta el alias de nginx u otro servidor si apunta a la ruta antigua.
3. Ejecuta `collectstatic` de nuevo.
4. Mantén `PYTHONCASEOK=1` en Windows (en Linux el módulo `Alertas` no se resuelve: defecto previo reportado).
5. Comprueba `/login/`, `/static/images/migraciones-logo.png` (lo usan los correos) y `/api/geojson/departamentos/`.

## V2

`frontend/v2` es un prototipo con datos ficticios: **no se despliega** todavía. Su integración requiere endpoints nuevos y una estrategia de sesión/CSRF (PD-012).
