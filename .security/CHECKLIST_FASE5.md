# Fase 5 — Estado del checklist de producción

- **Fecha:** 2026-12-02 · **Rama:** `feature/checklist-produccion` (desde `develop` @ `c32abc0`).
- **Verificado aquí:** `pnpm build` sin errores; `tsc --noEmit` sin errores nuevos (los 5 que salen ya estaban en `develop`: `NoticiasScreen`, `MensualidadesScreen`, `MetodosPagoScreen`, `seguridadServicio`); capturas a 360, 390, 768, 1024 y 1280 px sin scroll horizontal; JSON-LD válido.
- **No se pudo verificar aquí** (sin red hacia Vercel ni Google Fonts): Lighthouse, encabezados reales, enlaces externos y el ancho exacto del menú con Barlow Condensed. Se hace en vivo con los agentes de `.claude/agents/` (Fase 8).

| # | Ítem | Estado | Qué se hizo / evidencia | Falta |
|---|---|---|---|---|
| 1 | Aviso legal | PARTIAL | Página `/aviso-legal` (`textosPublicos.ts`, `PaginaPublica.tsx`): titular FNA DANCE FREE, contacto, uso, propiedad intelectual, enlaces, ley aplicable. Enlazada en el pie. | NIT y dirección de notificaciones (`[PENDIENTE]`). Revisión humana: es borrador. |
| 2 | Política de privacidad | PARTIAL | Página `/politica-de-privacidad` con responsable, datos, finalidades, menores, derechos, procedimiento y plazos (10 y 15 días hábiles), SIC, encargados (Vercel, Neon), vigencia. Enlazada en el pie, en preinscripción y en alquiler. | Mismos `[PENDIENTE]`. Revisión humana. `TERMINOS` de la plataforma no se tocó (cambiarlo obliga a re-aceptar). |
| 3 | HTTPS + HSTS | PASS (verificar en vivo) | `frontend/vercel.json`: `Strict-Transport-Security` 2 años, más `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`. CSP en modo **Report-Only** (no bloquea nada todavía). | Revisar la consola en producción y pasar la CSP a obligatoria. |
| 4 | Aviso de cookies | PASS | Sigue informativo (solo cookie técnica; analítica sin cookies). Texto actualizado y versión 2 para que se vuelva a mostrar. | Si algún día se usa GA4, pasar a Aceptar/Rechazar/Configurar. |
| 5 | Títulos y descripciones | PASS | `index.html`: título 49 caracteres, descripción 145, canonical, Open Graph con imagen 1200×630 (`public/og-image.jpg`), Twitter card, `theme-color`. Páginas legales y 404 cambian `document.title`. | — |
| 6 | Datos estructurados | PASS (confirmar datos) | JSON-LD `WebSite` + `DanceSchool` con dos sedes, horarios, teléfono, correo y redes. | Confirmar que las direcciones y horarios de la sección Sedes son reales. |
| 7 | sitemap.xml y robots.txt | PASS | `.figma/make/site.json` → `index: true` (adiós `noindex` y `Disallow: /`). `public/robots.txt` con `Sitemap:`; `public/sitemap.xml` con 3 URL. | Enviar el sitemap en Google Search Console. |
| 8 | Google Business Profile | NEEDS-USER | `docs/google-business-profile.md` listo (datos, descripción de 556 caracteres, fotos). | Crearlo a mano, un perfil por sede. |
| 9 | Favicon | PASS | `favicon.ico` (16/32/48), `favicon-32.png`, `apple-touch-icon.png` 180, `icon-192/512.png`, `icon-maskable-512.png`, `site.webmanifest`. Fondo oscuro de marca porque el logo es plateado. | No hay SVG (el logo solo existe en PNG). |
| 10 | Textos alternativos | PASS | Ya estaban bien. Nuevos: logo de páginas públicas `alt=""` (decorativo junto al nombre), imagen OG con `og:image:alt`. | — |
| 11 | Imágenes comprimidas | PARTIAL | Logo 1,3 MB PNG → 28 KB WebP en navbar, login, sidebar y portales (el PNG original se conserva). Fotos de instructores con `loading="lazy"`, `width/height`. | Fotos propias en lugar de Unsplash (decisión: más adelante). `Dance_Company_2.png` (1,6 MB) no se usa ni se empaqueta; se puede borrar cuando el equipo diga. |
| 12 | Velocidad | PARTIAL (medir) | JS inicial de la landing **723 KB → 419 KB** (−42 %): panel admin y portales en carga diferida. Fuentes: 4 `@import` en CSS → 1 hoja con `preconnect`. | Lighthouse en vivo antes/después. Subir `vite` ≥ 8.1.6 (vulnerabilidades de build). |
| 13 | Contraste | PASS | Sin cambios de tokens (ya cumplían AA). Botones nuevos usan `bg-accent`/`text-on-accent` (7,4:1 y 7,8:1). | — |
| 14 | Móvil | PARTIAL | Sin scroll horizontal de 360 a 1280 px en las capturas. Botón flotante 56 px. | Probar con agent-browser con las fuentes reales, sobre todo el menú entre 1024 y 1536 px. |
| 15 | Página 404 | PASS (verificar en vivo) | `public/404.html` propia; `vercel.json` ya no manda todo a `index.html`, solo las 4 rutas reales, así que Vercel responde **404 de verdad**. La SPA también tiene vista "no encontrada". | `curl -I https://dancecompany-psi.vercel.app/no-existe` debe dar 404. |
| 16 | Enlaces rotos | PASS (verificar en vivo) | Pie de página: 15 enlaces `href="#"` → secciones reales, páginas legales, correo y WhatsApp. Instagram y Facebook reales; TikTok y YouTube quitados. Correo y teléfono falsos del pie reemplazados. | Comprobar externos en vivo. |
| 17 | Formularios anti-spam | PARTIAL | Honeypot (`CampoTrampa`) en preinscripción y alquiler; ya había validación Pydantic y límite por IP. | El límite vive en memoria de cada función serverless. BotID no aplica al backend Python; Turnstile exige crear cuenta en Cloudflare (decisión de David). |
| 18 | Botón de WhatsApp | PASS | `BotonWhatsApp` flotante con `aria-label`, z-index por debajo del aviso de cookies, ícono en pantallas normales y etiqueta "¿Bailamos? Escríbenos" en 2xl. Mensaje creativo en `src/nucleo/contacto.ts`. | — |
| 19 | Analítica | PARTIAL | Vercel Web Analytics (sin cookies) en `index.html` + evento `cta_whatsapp` con el origen del clic. | **Activar Analytics en el panel de Vercel.** Los eventos personalizados solo se ven en plan Pro. |
| 20 | Un solo CTA | PASS | Primario = WhatsApp en hero (claro y oscuro), navbar, menú móvil y botón flotante. Antes: "Inscríbete en una sede" (hero), "Inscríbete" (navbar y flotante). Preinscripción y alquiler conservan su botón de envío dentro de su sección. | — |

**Totales:** PASS 11 · PARTIAL 8 · NEEDS-USER 1.

## Para David

1. NIT y dirección de notificaciones de FNA DANCE FREE.
2. Confirmar direcciones y horarios de las sedes (están en el sitio, el JSON-LD y la guía de Google).
3. Activar Web Analytics en Vercel (proyecto del frontend → Analytics → Enable).
4. Revisar los textos legales con alguien de la academia y, si se puede, un abogado.
5. Fotos propias cuando las tengan.
