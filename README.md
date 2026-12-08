# MigrAlert · Geovisor de anomalías migratorias

Monorepo del sistema de alertas migratorias de la Superintendencia Nacional de Migraciones (Perú).

```text
migralert-app/
├── backend/       Django 5.2 (proyecto alertas/, app core/). Único backend. Sirve la V1.
├── frontend/
│   ├── v1/        Plantillas y estáticos del frontend actual (congelado, servido por Django)
│   └── v2/        Nuevo frontend Angular 22 (prototipo con datos ficticios)
├── database/      Reservado (scripts de base de datos futuros)
└── docs/          project-context.md, reuniones y documentación UI/UX
```

## Arranque rápido

**Backend + V1** (desde `backend/`, Windows):

```powershell
cd backend
$env:PYTHONCASEOK='1'
& "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe" manage.py runserver
```

Las bases de datos son remotas y compartidas: consulta `AGENTS.md` antes de ejecutar `migrate` o cualquier escritura.

**V2** (desde `frontend/v2/`): `npm ci` y `npm start` → <http://localhost:4200>. Detalles en `frontend/v2/README.md`.

## Documentación

- `AGENTS.md`: convenciones, comandos y estado técnico.
- `docs/project-context.md`: requerimientos y acuerdos (fuente funcional).
- `docs/ui-ux/`: auditoría UI/UX, sistema de diseño, matriz de trazabilidad, plan de pruebas y nota de despliegue.
- `backend/README.md`: README histórico del backend (parcialmente desactualizado).
