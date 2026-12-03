# Verificación en vivo (Fase 8) — para correr en tu PC

Abre PowerShell en `Desktop\DanceCompany`, actualiza y entra a Claude Code:

```powershell
git checkout develop
git pull origin develop
claude
```

Busca la URL del *preview* de `develop` en Vercel → proyecto del frontend → Deployments (la de la rama `develop`). En los pasos, `PREVIEW` es esa URL y `PROD` es `https://dancecompany-psi.vercel.app`.

## 1. Pídele a Claude Code (copia y pega)

> Usa los agentes de `.claude/agents/` en modo solo lectura contra PREVIEW y compara con PROD:
> 1. `seo-auditor`, `security-auditor`, `a11y-performance-auditor` y `legal-compliance-auditor` sobre el sitio en vivo; `skill-gatekeeper` sobre el repo.
> 2. Lighthouse móvil y escritorio en `/`, `/politica-de-privacidad` y `/#sedes`, antes (PROD) y después (PREVIEW). Tabla con Performance, Accesibilidad, Buenas prácticas, SEO, LCP y CLS.
> 3. Con agent-browser a 360, 390, 768, 1280 y 1536 px: capturas en `.security/qa/`, sin scroll horizontal, y que el menú de escritorio no se corte.
> 4. `curl -sI PREVIEW/` (encabezados) y `curl -sI PREVIEW/no-existe` (debe dar 404).
> 5. Prueba el aviso de cookies y el botón de WhatsApp. No envíes formularios: eso lo hago yo.
> No edites archivos, no instales paquetes sin pasar por la política de `CLAUDE.md`, y guarda el reporte en `.security/VERIFICACION_EN_VIVO.md`.

Antes, si no los tienes, el guardián te va a pedir instalar Lighthouse y agent-browser pasando por la política (`npx lighthouse` descarga el paquete: revísalo y apruébalo como dice `CLAUDE.md`; agent-browser ya está aprobado: `npm i -g agent-browser@0.45.0` y `agent-browser install`).

## 2. Lo que haces tú a mano

- Enviar una preinscripción y una solicitud de alquiler de prueba desde PREVIEW (y borrarlas luego del panel).
- Abrir el sitio en tu celular y tocar el botón de WhatsApp.
- En Vercel: Analytics → Enable en el proyecto del frontend.

## 3. Cuando todo esté bien

Fusiona el PR #67 (`develop` → `main`) para publicar en producción, y envía `https://dancecompany-psi.vercel.app/sitemap.xml` en Google Search Console.
