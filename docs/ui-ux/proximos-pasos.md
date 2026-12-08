# Próximos pasos priorizados

| # | Paso | Requiere | Referencia |
|---|---|---|---|
| 1 | Prueba manual del prototipo V2 en navegador (geovisor completo, formularios, administración, temas) | Autorización para ejecutar `ng serve` | `plan-pruebas.md` §Pendientes 1 |
| 2 | Pruebas E2E con Playwright y auditoría de accesibilidad con axe; capturas por punto de corte | Autorización | `plan-pruebas.md` §Pendientes 2–6 |
| 3 | Validar con usuarios: proporción mapa/panel, tono del riesgo Medio, modo sala, agrupación, nombre oficial, ejemplo del dashboard del dengue | Reunión con Rolando y Fernando | PD-010, PD-011, AC-002 |
| 4 | Recibir la regla exacta de color (AC-001) y decidir si el Modelo 02 se mantiene | Fernando | PD-001 |
| 5 | Diseñar y aprobar los endpoints JSON de clase B y la estrategia de sesión/CSRF para integrar la V2 con Django | Aprobación aparte; trabajo de backend | PD-012 |
| 6 | Corregir los defectos de backend reportados (etareo truncado, pf/pp nulos, `return` faltante, `?next=`, filtro sin aplicar, `Alertas` vs `alertas`) | Aprobación aparte | `auditoria.md` §4 |
| 7 | Mejorar la plantilla del correo (cabeceras legibles, leyenda coherente) | Aprobación aparte; backend | `auditoria.md` §2 |
| 8 | Campo calculado para "+30 %" en RF-004 y pronósticos | Trabajo de BD/backend | PR-001, PR-003 |
