# Mockups (V2)

Esquemas de referencia aprobados en el plan. El prototipo `frontend/v2` es su versión navegable (pendiente de revisión en navegador, ver `plan-pruebas.md`).

## Geovisor sin selección (escritorio, tema oscuro)

```text
┌[logo] MigrAlert │ Geovisor de anomalías        [Geovisor][Reporte][Seguimiento] ☀ 👤▾┐
├ 📅 30/11/2026 – 06/12/2026 │ ☑●Alto 3 ☑●Medio 8 ☑●Bajo 41 │ ⓘ Tamaño = riesgo │ [Modo sala]┤
│┌ 📡 Alertas en curso (15) ⏸ ▴┐                                          [+][−][⛶]│
││▲ALTO  Tacna · 12 registros   │        ◎)))  ← anillos RF-003                    │
││●MEDIO Cusco · 5 registros    │              ●      ◎)))                         │
││ …   1–5 de 15                │                                                  │
│└──────────────────────────────┘                                    escala · © OSM│
└──────────────────────────────────────────────────────────────────────────────────┘
```

## Punto seleccionado

```text
├──────── mapa ≈ 55 % ────────┬║┬──────── panel ≈ 45 %: Aeropuerto Jorge Chávez ▲ALTO [⤢][✕] ─┤
│        ◎)))  (seleccionado) │║│ Código 27 · Lima · Periodo 30/11 – 06/12                    │
│                             │║│ [3 Alto] [5 Medio] [5 de 12 Bajo]   Nacionalidad [Todas ▾]  │
│                             │║│ ⓘ ¿Cómo se calcula el riesgo?                               │
│                             │║│ Tipo  Nac.  Etario Sexo  D7 … D1  Registros  Riesgo         │
│                             │║│ ✈E   Venezuela Adulto F   □■■■■□■   1.204   ▲Alto          │
│                             │║│ Histórico 30 días  [zoom] ▁▂▃█▂▁ (7 días sombreados)        │
│                             │║│ ─────────────────────────────── [✉ Enviar alerta por correo]│
```

## Móvil

```text
┌ MigrAlert        ☀ ☰ 👤┐
│ 📅 30/11 – 06/12 ☑Alto… │
│┌Alertas en curso ▾┐     │
│   mapa a pantalla       │
│   completa   ◎)))       │
├──────── ▬▬ ─────────────┤  ← hoja inferior 25 / 60 / 100 %
│ Jorge Chávez  ▲ALTO  ✕  │
│ [3][5][5 de 12]         │
│ tabla con scroll lateral│
└─────────────────────────┘
```

## Administración (tema claro)

```text
┌ Seguimiento de anomalías                               [← Volver al geovisor]┐
│ [Total 70] [Medio 40] [Alto 30] [Con formulario 38] [Filtrados 70]           │
│ ┌ Filtros: Dependencia ▾ · Flujo ▾ · Riesgo ▾ · Formulario ▾ · Puesto ·      │
│ │          Desde · Hasta              [Filtrar] [Limpiar]                    │
│ Fecha │ Dependencia │ Serie │ Flujo │ Nac. │ Etario │ Sexo │ Riesgo │ Form. │ ⋯│
│                    « Primera ‹ Anterior  Página 1 de 3  Siguiente › Última » │
```

## Login

```text
┌──────────── fondo institucional ────────────┐
│        ┌────────────────────────┐           │
│        │ [logo Migraciones]     │           │
│        │ MigrAlert              │           │
│        │ Usuario [__________]   │           │
│        │ Contraseña [______] 👁 │           │
│        │ [ Iniciar sesión ]     │           │
│        └────────────────────────┘           │
```
