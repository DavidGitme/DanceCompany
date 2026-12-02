# Arquitectura de despliegue (lanzamiento)

Complementa `arquitectura.md` (capas del código). Aquí: qué corre dónde en producción y por dónde pasan los datos. Diagrama en Mermaid: GitHub lo dibuja solo al abrir este archivo. No se publicó en ningún servicio externo.

```mermaid
flowchart LR
    U["Visitante / estudiante / instructor / admin<br/>(navegador)"]

    subgraph GH["GitHub · DavidGitme/DanceCompany"]
        DEV["develop"] -->|PR| MAIN["main"]
    end

    subgraph VC["Vercel · equipo DanceCompany"]
        FE["Frontend SPA<br/>React 19 + Vite<br/>dancecompany-psi.vercel.app"]
        API["API FastAPI (Python)<br/>dancecompany-api.vercel.app"]
        WA_A["Web Analytics<br/>(sin cookies)"]
        BLOB[("Vercel Blob<br/>fotos de perfil")]
    end

    NEON[("PostgreSQL<br/>Neon · academia_v2")]
    SMTP["Gmail SMTP<br/>(correos de recuperación<br/>y confirmación)"]
    WA["WhatsApp<br/>wa.me/573043886759"]
    EXT["Google Fonts · Unsplash<br/>Instagram · Facebook · Maps"]

    MAIN -->|despliegue de producción| FE
    MAIN -->|despliegue de producción| API
    DEV -.->|preview| FE

    U -->|HTTPS + HSTS| FE
    FE -->|/api/* reescrito por vercel.json| API
    API -->|SQL| NEON
    API --> SMTP
    API -->|sube fotos| BLOB
    FE -->|muestra fotos| BLOB
    FE -->|/_vercel/insights| WA_A
    U -->|CTA principal| WA
    FE --> EXT
```

## Notas

- **Sesión:** cookie `HttpOnly`, `SameSite=Strict` y `Secure` (según `cookie_segura`) emitida por la API. El frontend la recibe porque `/api/*` es del mismo dominio gracias al rewrite.
- **Encabezados:** `frontend/vercel.json` agrega HSTS, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Content-Type-Options` y una CSP en modo *Report-Only*.
- **404:** solo `/`, `/restablecer`, `/confirmar-preinscripcion`, `/aviso-legal` y `/politica-de-privacidad` van a la SPA; lo demás recibe `public/404.html` con código 404.
- **Imágenes:** `frontend/public` y `frontend/src/recursos` están fuera de Git LFS (`.gitattributes`) porque Vercel no descarga LFS al construir.
- **Encargados de datos** (mencionados en la política de privacidad): Vercel (frontend, API y Blob para fotos) y Neon (base de datos).
- **Seguridad del flujo de trabajo:** Claude Code corre con el guardián `.claude/hooks/guardian.py` y la política de skills de `CLAUDE.md`.
