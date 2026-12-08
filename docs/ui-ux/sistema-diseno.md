# Sistema de diseño (V2)

Implementado en `frontend/v2/src/styles.scss` (tokens y componentes globales) y `frontend/v2/src/app/shared/ui/`.

## Tokens

| Grupo | Valores |
|---|---|
| Marca (logo de Migraciones) | navy `#1A4594`, teal `#1C9BC2`, verde `#4E9A4F`, lima `#A5C76B` |
| Riesgo (paleta única) | Alto `#DC2626` (texto blanco), Medio `#F59E0B` (texto oscuro), Bajo `#16A34A` (texto blanco); día anómalo `#EF4444` |
| Superficies oscuras | `#0B1220` fondo, `#111A2E`, `#1B2640`, `#24314F`; borde `#2A3752` |
| Superficies claras | `#F5F7FB` fondo, `#FFFFFF`, `#F0F3F9`, `#E5EAF3`; borde `#D9E1EC` |
| Espaciado | múltiplos de 4 px (4–32) |
| Radios | 6 / 10 / 16 px |
| Tipografía | Inter Variable; 12 / 14 / 16 / 20 / 24 / 32 px |
| Foco | anillo teal de 3 px en `:focus-visible` |

El tono de Medio (ámbar frente al amarillo de la V1) está pendiente de validación (PD-010).

## Temas

- `[data-theme="dark"]`: por defecto en el geovisor (centro de monitoreo, PR-002).
- `[data-theme="light"]`: por defecto en login, formularios y pantallas administrativas.
- La preferencia del usuario (botón sol/luna) prevalece y se guarda en `localStorage` (`ma.tema`).
- **Modo sala (A-01):** oculta el header, pide pantalla completa y escala la tipografía al 125 %.

## Componentes

| Componente | Uso | Accesibilidad |
|---|---|---|
| `risk-badge` | Riesgo en tablas, panel y lista | Color + icono + texto |
| `kpi` | Indicadores | Valor con números tabulares y rótulo |
| `dialog` | Perfil, contraseña, cierre de sesión, confirmación de correo, historial | `<dialog>` nativo: foco atrapado, Esc, devolución del foco |
| `paginator` | Seguimiento y reporte | `nav` con `aria-current` |
| Avisos (toast) | Reemplazan a `alert()`/`confirm()` | `aria-live="polite"` |
| Tablas | `.table` / `.table--stack` | Encabezados `scope`; en móvil se convierten en tarjetas con rótulos |
| Formularios | `.field`, `.input`, `.select`, `.textarea` | `label` asociado, obligatorios marcados, errores con `aria-describedby` |

## Geovisor

- Marcadores: color por nivel de riesgo y tamaño `min(base + total × 0,5, 30)` como la V1. La leyenda aclara "Tamaño = riesgo, no volumen" (RC-004).
- RF-003: 3 anillos desfasados que crecen de 1× a 2,5× y se desvanecen, solo en Medio y Alto. Con `prefers-reduced-motion` queda un halo estático.
- RF-004: lista "Alertas en curso" (máximo 15, 5 visibles) que rota cada 5 s; se pausa con un botón, al pasar el ratón o al enfocarla.
- Panel de detalle: 45 % por defecto, redimensionable con ratón o flechas (ancho guardado en `alertPanelWidth`, la misma clave que la V1), ampliable y colapsable. En móvil es una hoja inferior con alturas de 25 / 60 / 100 %.
- El mapa no se ofrece a lectores de pantalla como interactivo: la lista de alertas es la alternativa por teclado.

## Responsive

Puntos de corte: < 768 (móvil), 768–1023 (tableta), ≥ 1024 (escritorio). Controles táctiles de 44 px con `pointer: coarse`. En móvil se ocultan el logo y el nombre del usuario en el header, y la navegación pasa a un menú desplegable.
