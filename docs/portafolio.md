# Corevia — caso de estudio de portafolio

**Autor:** Hery (herixv1), estudiante de Ingeniería en Sistemas
Computacionales.
**Producto:** Corevia — «Del conocimiento a las oportunidades» (v2 en
desarrollo); producción actual v1.0 «Caza Beneficios»:
<https://caza-beneficios.pages.dev/> · Código open source (MIT):
<https://github.com/herixv1/Caza-Beneficios>

## El problema

Los beneficios gratuitos para estudiantes y desarrolladores —créditos de
nube, APIs de IA, software, certificaciones, pasantías, cursos con crédito
complementario— están dispersos, caducan sin aviso y suelen anunciarse con
marketing que oculta las condiciones: tarjeta requerida, renovación con
cobro, verificación de estudiante, restricciones de región. No había un
catálogo único, verificado en fuentes oficiales y pensado para México, que
dijera con honestidad qué vale cada beneficio y para qué no rinde.

## La solución

Un sitio web estático, sin frameworks ni paso de compilación, con los datos
separados de la interfaz en un JSON público (`public/beneficios.json`):

- Cuatro secciones: Suscripciones, Certificaciones online, Pasantías y MOOC
  TecNM (crédito complementario).
- Clasificación **S/A/B/C por valor real tras condiciones**, con usos
  prácticos («qué puedes hacer con esto»), límite honesto («No rinde
  para:») y alertas por tarjeta.
- Buscador, filtros, tema claro/oscuro, PWA instalable y favoritos/canjeados
  guardados solo en el navegador del visitante (`localStorage`): sin
  cuentas y sin servidor que reciba datos personales.
- Flujo de publicación con validación automática: allowlist de 14 campos,
  guarda contra caídas de registros mayores al 20 %, deduplicación por
  `slug`/sección y exclusión de todo dato personal antes de subir a GitHub y
  desplegar en Cloudflare Pages. Si la validación falla, producción conserva
  la última versión válida.

## Decisiones de Hery

- Definió el producto y su alcance: qué categorías entran, que todo se
  verifique en la fuente oficial, que lo no confirmado se marque «no
  verificado» y que la clasificación refleje el valor real, no el marketing.
- Fijó la frontera de privacidad y autorización: sin su autorización
  explícita no se inicia sesión, no se registra, no se paga, no se suscribe,
  no se canjea ni se envían sus datos a nadie; su información personal
  (p. ej. sus suscripciones ya canjeadas y fechas de cobro) nunca se publica.
- Decidió hacerlo open source bajo licencia MIT y desplegarlo como sitio
  público independiente (GitHub + Cloudflare Pages), con actualizaciones
  automáticas que no dependan de su computadora encendida.
- Dirigió la evolución a la V2 «Corevia» con su eslogan, en una rama
  separada (`redesign-v2`), y retuvo la autorización de publicación: el
  rediseño no llega a producción hasta que él lo apruebe.
- Aportó el contexto de dominio: estudiante de Ingeniería en Sistemas
  Computacionales, reglas del crédito complementario del TecNM y qué
  beneficios son realmente aprovechables desde México.

## Trabajo asistido por IA (Muse)

El desarrollo fue asistido por Muse, el asistente de IA de Hery, trabajando
bajo sus decisiones y límites:

- Búsqueda y verificación de beneficios en fuentes oficiales (patrullas),
  clasificación S/A/B/C y redacción de usos y límites por tarjeta.
- Construcción del sitio estático (HTML/CSS/JS vanilla), el esquema del JSON
  público y las reglas de validación.
- Automatización de la publicación (validación → commit → despliegue) y
  diagnóstico de incidentes, documentados en la [bitácora](bitacora.md).
- Documentación técnica: arquitectura, bitácora, pruebas y este caso de
  estudio.

La IA no actúa por su cuenta en lo sensible: no inicia sesión, no se
registra, no paga ni canjea nada, y cada automatización requiere la
autorización explícita de Hery para esa tarea concreta.

## Resultados verificables

Solo hechos comprobables en el repositorio o en producción; sin métricas de
usuarios ni de impacto inventadas:

- **Sitio en producción** desde el 2026-12-27 en
  <https://caza-beneficios.pages.dev/>, desplegado automáticamente desde
  GitHub en Cloudflare Pages.
- **Construcción inicial** registrada en el commit `a47b6d3` y **apertura
  open source MIT** en el commit `ff550b9` (2026-12-27).
- **Incidente real resuelto:** 404 inicial en Cloudflare Pages por carpeta de
  salida incorrecta; corregido configurando `public` como build output
  directory.
- **Publicación automática probada de punta a punta** el 2026-12-28 con
  **229 registros** publicados (164 suscripciones, 35 certificaciones, 30
  pasantías, más el bloque MOOC), commit
  `493be35ae2cd14d53b43e22f82412a784052ac99`. La primera prueba (2026-12-27
  23:45) había fallado por un timeout de 60 s sin afectar producción.
- **Privacidad por diseño verificable en el código:** el JSON público solo
  admite 14 campos permitidos y los datos del visitante viven en
  `localStorage` (`cbg-favoritos`, `cbg-canjeados`, `cbg-tema`).

## Qué demuestra este proyecto (para entrevistas ISC)

- **Ingeniería de software:** separación datos/interfaz, esquema con
  validación (allowlist, guardas, deduplicación), despliegue continuo en
  Cloudflare Pages y estrategia de rollback con «última versión válida».
- **Criterio de producto:** clasificar por valor real tras condiciones y
  declarar límites honestos en vez de repetir el marketing del proveedor.
- **Privacidad y seguridad aplicadas:** minimización de datos, nada personal
  en el artefacto público, autorizaciones explícitas y acotadas por tarea.
- **Proceso:** bitácora con decisiones e incidentes, pruebas reproducibles
  con estado honesto (lo no ejecutado se marca pendiente) y versionado con
  changelog.
- **Colaboración humano–IA:** dirección, límites y decisiones del autor;
  ejecución asistida y verificable, con la IA sin permisos para acciones
  sensibles.

## Estado y siguiente paso

La V2 Corevia está en desarrollo en la rama `redesign-v2` (fases planeadas
2.1–2.4 en el [README](../README.md)), pendiente de pruebas en móvil y
escritorio según [pruebas.md](pruebas.md) y de la autorización de Hery para
publicarse. Hasta entonces, producción sigue siendo la v1.0.
