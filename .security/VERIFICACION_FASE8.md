# Fase 8 — Verificación

- **Fecha:** 2026-12-02 · **Rama base:** `develop` + Fase 7 (`feature/fase-7-animaciones`).
- **Hecho aquí** (entorno en la nube, sin red hacia Vercel ni Google Fonts): build, auditoría de dependencias, pasada de código de los auditores y prueba en Chrome sin interfaz sobre el build local (`vite preview`).
- **Pendiente en tu PC**, con Claude Code y el sitio en vivo: Lighthouse, agent-browser con las fuentes reales, encabezados HTTP reales y envío de formularios contra la API. Pasos en `docs/verificacion-en-vivo.md`.

## Resultados

| Comprobación | Resultado |
|---|---|
| `pnpm build` | OK, sin errores |
| TypeScript (`tsc --noEmit`) | Sin errores nuevos. 5 errores antiguos en `NoticiasScreen`, `MensualidadesScreen`, `MetodosPagoScreen`, `seguridadServicio` (no se tocaron) |
| `pnpm audit --prod` | 0 vulnerabilidades |
| `pnpm audit` (build) | 15 (7 altas) en `vite` ≤ 8.1.5, `postcss`, `nanoid`, `source-map-js`. No llegan al navegador. **Acción:** subir `vite` a ≥ 8.1.6 en un PR aparte |
| Guardián | 27/27 pruebas |
| Skills vs registro | 10 instaladas = 10 aprobadas |
| Scroll horizontal a 360 / 390 / 768 / 1280 px | No hay |
| Orden de foco (Tab) | Saltar al contenido → Ir al inicio → idioma → tema → menú ✓ |
| Enlaces `#` vacíos | 0. Externos: wa.me, Instagram, Facebook, Google Maps |
| `/aviso-legal`, `/politica-de-privacidad`, ruta inexistente | Títulos correctos; la ruta inexistente muestra "Página no encontrada" |
| Honeypot | Presente en el formulario visible |
| Animaciones (Fase 7) | CLS 0; se apagan con reduced-motion; ancho del título constante |

## Objetivos táctiles menores de 44 px (móvil, 390 px)

Todos cumplen el mínimo AA de WCAG 2.2 (24 × 24 px) salvo los enlaces de texto del pie, que son excepción por estar en línea. No llegan a los 44 px que pide el checklist:

| Elemento | Tamaño | Propuesta |
|---|---|---|
| Logo "Ir al inicio" | 40 × 40 | `p-1` → 48 |
| Español / English | 38 × 30 | `min-h-11` en el selector |
| Cambiar tema | 36 × 36 | `h-11 w-11` |
| Menú | 59 × 24 | `py-3` |
| Instagram / Facebook (pie) | 40 × 40 | `h-11 w-11` |
| Privacidad / Aviso legal (pie) | ~60 × 16 | `py-3 inline-block` |
| "Más información" (aviso de cookies) | 113 × 20 | `py-3` |
| "Cómo llegar" (sedes) | 201 × 38 | `py-3` |
| "¿Cómo funciona la preinscripción?" | 284 × 40 | `py-3` |

No los cambié: afectan la barra de navegación y otras piezas de otros módulos (ver `CODEOWNERS`). Es un PR pequeño de clases de Tailwind cuando el equipo lo apruebe.

## Pendiente de verificar en vivo

1. Lighthouse móvil y escritorio en `/`, `/politica-de-privacidad` y `/#sedes` (antes = producción actual en `main`, después = preview de `develop`).
2. Encabezados: `curl -sI` debe mostrar HSTS y los demás; `/no-existe` debe responder **404**.
3. Menú de escritorio entre 1024 y 1536 px con Barlow Condensed real (aquí se veía cortado porque la fuente no cargó).
4. Envío real de preinscripción y alquiler con datos de prueba.
5. Aviso de cookies: no hay cookies de analítica (Web Analytics no usa cookies); revisar en la pestaña Red que `/_vercel/insights/view` responda tras activar Analytics.
6. Botón de WhatsApp en un celular real.
