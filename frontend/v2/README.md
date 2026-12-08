# MigrAlert V2 (frontend Angular)

Prototipo funcional del nuevo frontend de MigrAlert, desarrollado en **Angular 22** con **datos ficticios**. Replica todas las pantallas y funciones de la V1 (`frontend/v1`, servida por Django) y está preparado para conectarse después al backend real **sin tocar los componentes**.

> Estado: prototipo. Ningún dato mostrado es real salvo la ubicación de los puestos (tomada de `backend/dependencias.csv`). El envío de correo **no envía nada**.

## Requisitos

- Node `^22.22.3 || ^24.15 || >=26` (probado con Node 26.14).
- `npm ci` dentro de `frontend/v2`.

## Comandos

```bash
npm start            # ng serve → http://localhost:4200 (datos ficticios)
npx ng test --watch=false   # pruebas unitarias (Vitest)
npx ng build         # compilación de producción en dist/migralert-v2
```

Usuarios ficticios: `admin / admin123` (administrador, sin puesto de control) e `inspector / inspector123` (inspector con puesto).

## Arquitectura

```text
src/app/
├── core/
│   ├── models/      api.models.ts (clase A: contratos EXISTENTES de Django) · proposed.models.ts (clase B: PROPUESTOS)
│   ├── api/         endpoints.ts, servicios HTTP (mismas URL que la V1)
│   ├── mocks/       mock-api.interceptor.ts, mock-data.ts (generador con semilla), mock-admin.ts, fixtures/
│   ├── domain/      risk.ts y email-payload.ts (port literal de la V1), fechas, catálogos, tabla de países
│   ├── auth/        SessionService, authGuard, adminGuard (solo UX: la autorización real es de Django)
│   └── ui/          tema (oscuro/claro, modo sala) y avisos
├── layout/          app-shell (header, navegación por rol, perfil, contraseña, cierre de sesión)
├── shared/ui/       dialog (<dialog> nativo), risk-badge, paginator
└── features/        login, acceso-denegado, dashboard (mapa, lista RF-004, panel, gráfico),
                     formulario-fase2 (3 rutas + éxito), seguimiento, reporte
```

- **Rutas:** idénticas a la V1 (`/`, `/login`, `/formulario-fase2[/:codigo]`, `/formulario-fase2-exito/:id`, `/seguimiento/:id/formulario`, `/seguimiento-anomalias`, `/reporte-anomalias`, `/acceso-denegado`).
- **Librerías** (todas open source): MapLibre GL JS (BSD-3), Apache ECharts (Apache-2.0), Angular CDK (MIT), Font Awesome Free (CC-BY/OFL/MIT). Basemap: OpenFreeMap (datos OSM); si no responde, se dibuja la silueta local del Perú.
- **Reglas de negocio:** `core/domain/risk.ts` y `email-payload.ts` son ports literales de la V1. `paridad-v1.spec.ts` los compara con una transcripción del código de la V1 (312 casos). Cambiarlos altera reglas visibles: requiere aprobación.

## Datos ficticios y sustitución por el backend real

- `environment.useMocks = true` activa `mockApiInterceptor`, que responde en las **mismas URL** que Django.
- **Clase A** (existen en Django): `/api/datos-mapa/`, `/api/registros-serie/`, `/api/enviar-correo/`, `/api/cambiar-contraseña/`, `/api/geojson/departamentos/`. Los mocks replican sus rarezas (p. ej. `nivel_info` del detalle como texto, `pf`/`pp` nulos).
- **Clase B** (`/api/v2/...`, NO existen): sesión, seguimiento, reporte, puestos y formularios Fase 2. Hoy esas pantallas de la V1 se renderizan en el servidor; integrarlas exige crear endpoints en el backend (fuera de alcance, requiere aprobación).
- Integración: `useMocks = false` y `ng serve --proxy-config proxy.conf.json` (proxy `/api` → `http://localhost:8000`). Falta resolver sesión/CSRF en el mismo origen.
- ⚠️ **Riesgo:** sin mocks, "Enviar alerta por correo" llama a Django, que **envía SMTP real** y **escribe en la BD compartida**. No lo hagas contra un backend con correo real sin autorización.
- Escenarios de error del mock (consola del navegador): `localStorage.setItem('ma.mock.escenario', 'sin-alertas' | 'error-500' | 'rate-limit')` y recargar.

## Diferencias deliberadas con la V1

Correcciones de UI aprobadas (no cambian reglas de negocio): payload de correo con `coordenadas` reales (antes `null`), estado real de la respuesta del correo, panel abierto una sola vez por clic, refresco sin recrear capas, popup sin HTML sin escapar, `?next=` validado, tooltips y rótulos explicativos, accesibilidad AA y diseño responsive. Ver `docs/ui-ux/`.
