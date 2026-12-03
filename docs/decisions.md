# Decisiones del lanzamiento

Registro de las decisiones que solo podía tomar David (Fase 6 del plan). Fecha: 2026-12-02.

| # | Tema | Decisión | Por qué / consecuencia |
|---|---|---|---|
| 1 | Responsable de los datos (Ley 1581) | **FNA DANCE FREE**, como empresa. Marca comercial: F&A Dance Company. | El NIT y la dirección de notificaciones quedan como `[PENDIENTE]` en `textosPublicos.ts` hasta que David los dé. |
| 2 | Canal de contacto y de datos personales | Correo `fnadancecompanyoficial@gmail.com` y WhatsApp +57 304 388 6759. | Mismo canal en aviso legal, política, pie de página y JSON-LD (`src/nucleo/contacto.ts`). |
| 3 | URL del sitio | `https://dancecompany-psi.vercel.app` por ahora. | Canonical, Open Graph, sitemap, robots y JSON-LD usan esta URL; cambiarla en `index.html`, `public/robots.txt` y `public/sitemap.xml` cuando haya dominio. |
| 4 | Llamada a la acción principal | **Escríbenos por WhatsApp.** | Primaria en el hero, la barra de navegación y el botón flotante. La preinscripción y el alquiler quedan como acciones de su propia sección. |
| 5 | Mensaje por defecto de WhatsApp | "¡Hola, F&A Dance Company! 🎶 Quiero ponerle ritmo a mi semana: ¿me cuentan horarios, planes y cómo empiezo a bailar con ustedes?" | Texto propuesto por Claude a pedido de David ("copy creativo"). |
| 6 | Redes sociales | Instagram `fna_dance_company` y Facebook. Se quitan TikTok y YouTube. | No hay cuentas oficiales en esas redes. |
| 7 | Analítica | **Vercel Web Analytics** (sin cookies). | No obliga a pedir consentimiento: el aviso de cookies sigue siendo informativo. Hay que activarla en el panel de Vercel. El evento `cta_whatsapp` solo se ve en planes Pro/Enterprise. |
| 8 | Imágenes | Se mantienen las fotos de Unsplash mientras la academia consigue fotos propias. | Ninguna skill del proyecto genera fotos. Reemplazarlas es prioridad (lo pide `danceflow-diseno`). |
| 9 | Datos de los formularios | No cambian: preinscripción y alquiler piden lo mismo que antes. | Se agregó un campo trampa (honeypot) y el enlace a la política junto a cada formulario. |
| 10 | Rendimiento | Separar el panel de administración y los portales en archivos aparte (carga diferida) y fuentes en una sola hoja. | La landing descarga 42 % menos JavaScript. |
| 11 | ECC | No se instala. | Ver `.security/ECC_ANALISIS.md`. |
| 12 | Skills | Se aprobaron las recomendaciones de Claude (5 instaladas, 5 descartadas por puntaje 100). | Ver `.security/SKILL_REGISTRY.md`. |
| 13 | Animaciones (Fase 7) | Tres efectos, uno por lugar: `ScrambleText` en "instructores", `MaskText` (degradado que se barre con el scroll) en "sedes" y `ParallaxLayer` en la foto del hero oscuro. Sin librerías nuevas. | La landing ya tenía `MaskLine` en todos los títulos y las letras animadas del hero claro; más efectos serían espectáculo. Se apagan con reduced-motion, en móvil (parallax) y en equipos de ≤ 2 núcleos o ≤ 2 GB. CLS medido: 0. |
| 14 | Scroll de la landing | Pantallas apiladas en escritorio (cada sección tapa a la anterior) y «Nuestros estilos» como carrusel horizontal anclado. Horarios por sede pasa a su propia pantalla. Formularios con scroll normal. En móvil, scroll normal y Estilos como carrusel que se desliza. Sin librerías. | David asume el diseño de toda la landing (2026-12-02). Se recortó texto en vez de quitar secciones. Se quitaron afirmaciones sin respaldo: "única academia en Antioquia/Colombia", "cortisol baja hasta 40 %" y el sello "(40%)", y el botón "Descubre cómo" de Bienestar, que llevaba a Alquiler. |
