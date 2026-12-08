# MigrAlert V1 (frontend legado)

Plantillas y recursos estáticos del frontend actual, **servidos por Django** desde `backend/`:

- `templates/core/*.html`: plantillas Django (`TEMPLATES['DIRS']` en `backend/alertas/settings.py`).
- `static/{css,js,images}`: recursos públicos en `/static/...` (`STATICFILES_DIRS`).
- `templates/webalertas/`: prototipos antiguos, ignorados por git (solo copia local).

**Congelado:** no se edita salvo una corrección aprobada expresamente. Depende de Django (etiquetas de plantilla, `csrf_token`, `#userData`, `messages`), por eso no puede separarse del backend. La evolución del frontend se hace en `frontend/v2`.
