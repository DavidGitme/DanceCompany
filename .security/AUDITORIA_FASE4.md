# Fase 4 — Reporte de brechas (primera pasada)

- **Fecha:** 2026-12-02. **Rama:** `develop` @ `549e455`.
- **Método:** auditoría del **código** siguiendo los cinco agentes de `.claude/agents/`. Desde el entorno donde se hizo no se pudo abrir el sitio publicado (sin red hacia Vercel), así que lo que necesita el sitio en vivo (Lighthouse, encabezados reales, capturas en móvil, enlaces externos) queda **NEEDS-USER**: se corre con los mismos agentes desde Claude Code en tu PC.
- **No es asesoría legal.** Los textos legales los revisa una persona responsable de la academia.

## Resumen por ítem del checklist (Fase 5)

| # | Ítem | Estado | Evidencia | Qué falta | Severidad |
|---|---|---|---|---|---|
| 1 | Aviso legal | FAIL | No hay página pública. `textosLegales.ts` solo tiene términos de uso de la plataforma, sin titular, NIT ni domicilio. | Página `/aviso-legal` con datos del titular. **Necesito:** razón social o responsable, NIT/cédula, dirección, correo, teléfono. | alta |
| 2 | Política de privacidad | PARTIAL | `textosLegales.ts:11-60` cita Ley 1581/Decreto 1377, lista datos, finalidades, menores y derechos. `ES_BORRADOR = true`. Se muestra en `AceptarTerminos` y en `Preinscripcion.tsx`. | Falta: responsable identificado, canal de contacto (hoy dice "comunícate con la sede"), procedimiento y plazos de consultas/reclamos, derecho a quejarse ante la SIC, fecha de vigencia. Página pública `/politica-de-privacidad` enlazada en el pie y junto al formulario de alquiler. | alta |
| 3 | Forzar HTTPS + HSTS | PARTIAL | Vercel redirige a HTTPS por defecto, pero `frontend/vercel.json` no tiene `headers`; no hay `Strict-Transport-Security`. Sin `http://` en `frontend/src`. | Agregar HSTS en `vercel.json`; comprobar con `curl -sI` en vivo. | media |
| 4 | Aviso de cookies | PASS (hoy) | `AvisoCookies.tsx`: solo cookie técnica de sesión, aviso informativo con "Más información", recuerda la decisión. Correcto mientras no haya analítica. | Si se agrega analítica (#19) hay que cambiarlo a Aceptar / Rechazar / Configurar. | — |
| 5 | Títulos y descripciones | FAIL | `index.html`: `<title>DanceCompany</title>`; descripción de 70 caracteres. Sin `og:*`, sin Twitter card, sin `canonical`. `.figma/make/site.json` inyecta una segunda descripción genérica en inglés. | Título y descripción reales, OG con imagen, canonical. SPA de una sola URL pública: basta con uno bien hecho. **Necesito el dominio.** | alta |
| 6 | Datos estructurados | FAIL | No hay JSON-LD. | `DanceSchool`/`LocalBusiness` por sede (Bello, Copacabana) + `WebSite`. **Necesito** direcciones, teléfono y horarios exactos. | media |
| 7 | sitemap.xml y robots.txt | **FAIL** | `.figma/make/site.json` tiene `robots.index: false` → el build mete `<meta name="robots" content="noindex, nofollow">` y genera `robots.txt` con `Disallow: /`. **Hoy Google tiene prohibido indexar el sitio.** No hay `frontend/public/`. | Poner `index: true` (o quitar la clave), crear `public/robots.txt` y `public/sitemap.xml`. | **alta** |
| 8 | Google Business Profile | NEEDS-USER | No se hace desde código. | Preparo `docs/google-business-profile.md` con los datos que me des. | media |
| 9 | Favicon | FAIL | `index.html` usa `logo-fna.png` (1,3 MB) como favicon y apple-touch-icon. Sin `.ico`, SVG, 192/512 ni `site.webmanifest`. | Set completo generado del logo. | media |
| 10 | Textos alternativos | PASS | 30 imágenes revisadas: decorativas con `alt=""` (10), el resto con texto descriptivo traducido (`Bienestar.tsx:22`, `HeroOscuro.tsx:68`, `Sedes.tsx:80`, `HeroClaro.tsx:223`...). | Solo revisar que `inst.name` sea suficiente en `Instructores.tsx:97`. | baja |
| 11 | Imágenes comprimidas | PARTIAL | El hero ya es WebP (106 KB) con `width/height` y `fetchPriority="high"`. Pero: `logo-fna.png` 1,3 MB se carga en navbar, login y portales; `Dance_Company_2.png` 1,6 MB está en `recursos/` sin uso; 10 fotos vienen de `images.unsplash.com` (6 archivos) y solo 4 `<img>` tienen `loading="lazy"`. | Logo a WebP/SVG pequeño, quitar el PNG sin uso, `lazy` bajo el pliegue. Las fotos de Unsplash deberían ser fotos propias (lo dice `danceflow-diseno`). **Necesito fotos reales** o confirmar que se quedan las de Unsplash por ahora. | alta |
| 12 | Velocidad de carga | NEEDS-USER (código: PARTIAL) | 4 `@import` de Google Fonts al inicio de `index.css` (bloquean el render; Inter con 6 pesos), y otro `<link>` en `EstadoCuenta.tsx:76`. Lighthouse no se pudo correr. | Preconnect + un solo enlace de fuentes con los pesos usados, o fuentes propias. Medir antes/después con Lighthouse en vivo. | media |
| 13 | Contraste de color | PASS | Tokens calculados: claro — texto 16:1, `text-soft` ≥ 6,6:1, `text-muted` ≥ 4,75:1, acento 7,4:1; oscuro — `text-muted` ≥ 5,9:1, acento ≥ 6,9:1. Todos ≥ AA. | 52 colores hex sueltos en `.tsx` (sobre todo `EstadoCuenta.tsx` 18 y `HeroOscuro.tsx` 12): revisar que no rompan contraste en modo oscuro. | baja |
| 14 | Adaptado a móvil | NEEDS-USER | Sin navegador en este entorno. | Correr `a11y-performance-auditor` con agent-browser a 360/390/768/1280 px. | media |
| 15 | Página 404 | FAIL | No existe vista de "no encontrado"; `frontend/vercel.json` reescribe **toda** ruta a `index.html` (siempre 200). | Vista 404 en la SPA y que el rewrite solo cubra rutas reales para que lo demás devuelva 404 de verdad. | media |
| 16 | Enlaces rotos | FAIL | `Footer.tsx:18,27,45`: Instagram, TikTok y Facebook apuntan a la portada genérica (`https://instagram.com`...). Enlaces externos sin comprobar en vivo. | **Necesito las cuentas reales** (o quitar los íconos). | media |
| 17 | Formularios con anti-spam | PARTIAL | Validación de servidor con Pydantic (`sitio_publico_dto.py`) y límite de intentos en preinscripción, alquiler, login y recuperar clave (`limite_intentos.py`). Pero el límite vive en memoria de cada instancia serverless (se pierde y no se comparte) y no hay honeypot ni Turnstile/BotID. | Honeypot + Vercel BotID en preinscripción y alquiler. | media |
| 18 | Botón de WhatsApp | FAIL | No existe (solo el texto "Solicitar aula por WhatsApp" en el brief). | Botón flotante accesible. **Necesito el número y el mensaje.** | media |
| 19 | Analítica | FAIL (no instalada) | No hay `gtag`, Plausible ni `@vercel/analytics`. | Decidir herramienta (Fase 6). Vercel Web Analytics no usa cookies, así que no obligaría a cambiar el aviso. | media |
| 20 | Un solo CTA | PARTIAL | Botones con estilo primario (`bg-accent`) en 7 secciones de la landing: `Preinscripcion` 11, `Alquiler` 3, `HorariosPorSede` 2, `Navbar`, `Planes`, `Bienestar`, `Sedes`. | Definir el CTA principal (Fase 6) y bajar el resto a secundario. | media |

**Totales:** PASS 3 · PARTIAL 5 · FAIL 9 · NEEDS-USER 3 (y las comprobaciones en vivo de #3, #16).

## Fuera del checklist

| Auditor | Ítem | Estado | Evidencia | Propuesta | Severidad |
|---|---|---|---|---|---|
| security | Encabezados de seguridad | FAIL | Ni el frontend ni la API envían CSP, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options`. | Bloque `headers` en `frontend/vercel.json` y middleware en FastAPI. CSP con cuidado: Google Fonts, Unsplash, Vercel Blob. | media |
| security | Secretos | PASS | `git ls-files` sin `.env` (solo `.env.example`); sin llaves pegadas en `frontend/src` ni `backend/app`. | — | — |
| security | Cookie de sesión | PASS | `auth.py:31-37`: `httponly=True`, `samesite="strict"`, `secure` según configuración. | Confirmar `cookie_segura=true` en producción (variable de Vercel). | baja |
| security | Dependencias JS | PARTIAL | `pnpm audit --prod`: 0. `pnpm audit` (build): 15 (7 altas) en `vite` ≤ 8.1.5, `postcss`, `nanoid`, `source-map-js`. No llegan al navegador, pero sí al build. | Subir `vite` a ≥ 8.1.6. | media |
| security | Dependencias Python | NEEDS-USER | `pip-audit` no está instalado y la política exige escanear antes de instalar. | Escanear y aprobar `pip-audit`, o revisar las versiones fijadas de `requirements.txt` a mano. | media |
| skill-gatekeeper | Skills instaladas vs registro | PASS | Re-escaneo: las 10 coinciden con el registro (agent-browser 0, danceflow-diseno 0, find-skills 12, grill-me 0, grilling 8, impeccable-design-polish 21, karpathy-guidelines 0, redesign-existing-projects 0, web-design-guidelines 7, web-design 43). Guardián 27/27. | — | — |
| a11y | Saltar al contenido | FAIL | `site.json` → `addBypassLinks: false`; no hay enlace propio. | Activarlo o agregar uno con `tr()`. | baja |

## Datos que necesito de ti para la Fase 5

1. Razón social o persona responsable, NIT/cédula, dirección, correo y teléfono (#1, #2, #6, #8).
2. Dominio definitivo (o el `.vercel.app` actual) (#5, #7, #15).
3. Número de WhatsApp y mensaje por defecto (#18).
4. Cuentas reales de Instagram / TikTok / Facebook (#16).
5. Herramienta de analítica (#19) y CTA principal (#20): se deciden en la Fase 6 con `grill-me`.
6. ¿Hay fotos propias de las sedes e instructores para reemplazar Unsplash? (#11)
