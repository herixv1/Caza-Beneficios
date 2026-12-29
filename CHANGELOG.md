# Changelog

Historial de versiones de Corevia / Caza Beneficios. Las fechas son las de
construcción/publicación registradas en la [bitácora](docs/bitacora.md).

## [2.1.0] — Corevia 2.1 (en desarrollo, redesign-v2)

- Explorador: carrusel S + novedades + próximos a vencer, insignias con
  evidencia, filtros correo institucional/México/ilimitado, vista rápida de
  requisitos, ficha con fuente/verificación, comparador hasta 3 y reporte
  vía issue prellenado sin enviar.
- Para ti con cuestionario local y recomendaciones explicadas; rutas
  (web, IA, ciberseguridad, datos, videojuegos, cloud/DevOps) con progreso;
  herramientas por tipo; bolsa con vacíos honestos; TecNM Mexicali ampliado.
- Mi Stack por proyecto, calculadora de canjeados con monedas separadas,
  alertas internas, historial diario por comparación de catálogo, perfiles
  locales export/import validados y comunidad vía repositorio.
- Fuera de public: `tools/patrulla-seca/` (dry-run offline con pruebas) y
  `opcional/cuentas-sync/` (OIDC/sync desactivado, sin backend).

## [2.0.0] — Corevia (en desarrollo)

Estado: en curso en la rama `redesign-v2`, **pendiente de autorización** para
publicarse. Producción sigue siendo la 1.0. El alcance de cada fase se
confirma antes de implementarla.

### Planeado

- **2.1 — Identidad y rediseño visual:** nuevo nombre Corevia, eslogan
  «Del conocimiento a las oportunidades» y nueva presentación del catálogo,
  conservando el esquema de datos público.
- **2.2 — Experiencia de exploración:** mejoras de búsqueda, filtros y vista
  de detalle de cada beneficio.
- **2.3 — Datos en el dispositivo:** favoritos, canjeados y, si se aprueba,
  perfil local y seguimiento de postulaciones, solo en `localStorage`.
- **2.4 — Pruebas y publicación:** verificación en móvil y escritorio según
  [docs/pruebas.md](docs/pruebas.md) y publicación solo con autorización
  explícita.

### Documentación (2026-12-28)

- README de Corevia con separación producción/desarrollo, instalación local
  y enlaces a la documentación.
- `docs/arquitectura.md`: flujo de datos, esquema real del JSON público,
  reglas de validación y recuperación de despliegues.
- `docs/bitacora.md`: evolución y decisiones desde la construcción inicial,
  con plantilla reutilizable.
- `docs/pruebas.md`: pasos reproducibles con estado de verificación honesto.
- `docs/portafolio.md`: caso de estudio para portafolio ISC.

## [1.0.0] — Caza Beneficios (2026-12-27 / 2026-12-28)

Primera versión en producción: <https://caza-beneficios.pages.dev/>
(repositorio `herixv1/Caza-Beneficios`, licencia MIT).

### 2026-12-27

- Construcción inicial del Centro de Beneficios Gratuitos: sitio estático
  HTML/CSS/JS sin frameworks ni compilación, datos separados en
  `public/beneficios.json` (commit `a47b6d3`).
- Secciones Suscripciones, Certificaciones online, Pasantías y MOOC TecNM
  (crédito complementario), con clasificación S/A/B/C por valor real tras
  condiciones, usos prácticos y límites honestos por tarjeta.
- Buscador en tiempo real, filtros por nivel y categoría, contadores
  dinámicos y beneficios próximos a vencer.
- Favoritos y canjeados en `localStorage` (solo en el dispositivo), tema
  claro/oscuro y PWA instalable.
- Publicación open source bajo licencia MIT, con README y guía de
  contribuciones (commit `ff550b9`).
- Despliegue en Cloudflare Pages; resuelto el 404 inicial configurando
  `public` como carpeta de salida (build output directory).
- Prueba de publicación automática de las 23:45 fallida por timeout de 60 s;
  producción conservó la última versión válida (ver bitácora).

### 2026-12-28

- Prueba de publicación automática exitosa de punta a punta: validación →
  commit en GitHub → redespliegue en Cloudflare Pages, con **229 registros**
  publicados (164 suscripciones, 35 certificaciones, 30 pasantías, más el
  bloque MOOC), commit `493be35ae2cd14d53b43e22f82412a784052ac99`.
- Reglas de validación del JSON público consolidadas: allowlist de 14
  campos, guarda de caída mayor al 20 %, deduplicación por `slug`/sección y
  exclusión de la sección privada de «ya canjeados» y de todo dato personal.
