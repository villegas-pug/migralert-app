# Plan de pruebas

Estado al 2026-12-07. **Realizado** = ejecutado con resultado conocido. **Pendiente** = no ejecutado todavía.

## Realizadas

| Prueba | Resultado |
|---|---|
| Reorganización: `git diff --cached -M --name-status` | Solo renombrados, más `.gitignore`, `settings.py` y `database/.gitkeep` |
| Reorganización: `git check-ignore -v` | `Departamentos.geojson` sigue versionado; prototipos, parquet, `node_modules/` y `dist/` ignorados; fixtures y `package-lock.json` de la V2 versionados |
| V1 tras mover: prueba de humo con `runserver --noreload` | `/login/`, `/acceso-denegado/`, `/formulario-fase2/`, `/api/geojson/departamentos/`, `/api/datos-mapa/` y estáticos → 200; `/` → 302 a login. Sin envío de correo ni escrituras |
| V2: `ng test` (Vitest) | 327 pruebas OK: paridad de riesgo y payload con una transcripción de la V1 (150 casos aleatorios × 3 filtros + casos de la tabla de Fernando), marcador, interceptor (el correo nunca sale; contratos clase A; escenarios de error; determinismo), guards y `?next=` |
| V2: `ng build` | Compila sin avisos; carga inicial ≈ 492 kB (≈ 118 kB comprimido); MapLibre y ECharts en *chunks* diferidos |

## Pendientes (requieren autorización para ejecutar el servidor de desarrollo o un navegador)

1. **Prueba manual en navegador del geovisor V2:** mapa, basemap y respaldo, anillos, filtros, popup, lista rotativa, panel (redimensionar, ampliar, hoja inferior), gráfico, correo simulado y cambio de tema.
2. **E2E con Playwright:** matriz de paridad de `matriz-trazabilidad.md` (cada control, evento y resultado), rutas, roles admin/inspector.
3. **Accesibilidad:** axe-core, recorrido completo con teclado, contraste AA, lector de pantalla en panel y modales, `prefers-reduced-motion`, pausa de RF-004.
4. **Visuales y responsive:** capturas en 360, 768, 1024, 1366, 1920 y 3840 px con ambos temas; sin scroll horizontal; objetivos táctiles de 44 px.
5. **Rendimiento:** 10 refrescos sin crecimiento de memoria ni de *listeners*; una sola petición por apertura del panel; > 55 fps con ~120 puntos.
6. **Resiliencia:** sin red al basemap (silueta), sin WebGL (aviso), escenarios `sin-alertas`, `error-500` y `rate-limit`.
7. **Integración futura con Django:** solo con aprobación (ver PD-012). Nunca contra un backend con SMTP real.
