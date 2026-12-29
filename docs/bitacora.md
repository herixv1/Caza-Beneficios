# Bitácora de Corevia / Caza Beneficios

Registro de evolución del proyecto: cada entrada documenta fecha, problema,
decisión, motivo, cambio, prueba, resultado, aprendizaje y commit cuando
aplica. Sirve como memoria técnica y como evidencia de proceso para el
portafolio. Sin datos personales ni credenciales.

---

## 2026-12-27 — Construcción inicial del Centro de Beneficios Gratuitos

- **Problema:** no existía un lugar único y confiable para consultar
  beneficios gratuitos (APIs, créditos, nube, software, certificaciones,
  pasantías, MOOC) verificados en fuentes oficiales y utilizables desde
  México, con sus condiciones reales a la vista.
- **Decisión:** construir un sitio estático sin frameworks ni compilación,
  con los datos separados de la interfaz en `public/beneficios.json`, y
  clasificar cada beneficio S/A/B/C por valor real tras condiciones.
- **Motivo:** simplicidad de mantenimiento y de despliegue; actualizar datos
  no debe tocar el código, y un sitio estático es gratis de alojar y fácil
  de auditar.
- **Cambio:** primera versión completa con secciones Suscripciones,
  Certificaciones online, Pasantías y MOOC TecNM; buscador, filtros,
  favoritos/canjeados en `localStorage`, tema claro/oscuro y PWA.
- **Prueba:** revisión del sitio generado y de su estructura
  (`public/index.html`, `styles.css`, `app.js`, `beneficios.json`, `sw.js`).
- **Resultado:** versión inicial construida y lista para publicar.
- **Aprendizaje:** separar datos de interfaz desde el día uno hace que las
  actualizaciones diarias sean cambios de un solo archivo, revisables y
  reversibles.
- **Commit:** `a47b6d3`

## 2026-12-27 — Publicación como open source con licencia MIT

- **Problema:** el proyecto era útil más allá de su autor, pero sin licencia
  nadie podía reutilizarlo legalmente ni contribuir con claridad.
- **Decisión:** publicar el repositorio como open source bajo licencia MIT,
  con README y guía de contribuciones.
- **Motivo:** MIT es permisiva y simple; las reglas de contribución (solo
  fuentes oficiales, sin datos personales, sin afiliados) protegen la
  calidad del catálogo sin cerrar la puerta a aportes.
- **Cambio:** se agregan `LICENSE` (MIT), `README.md` y `CONTRIBUTING.md`.
- **Prueba:** lectura de los archivos publicados y de las reglas escritas.
- **Resultado:** repositorio público `herixv1/Caza-Beneficios` bajo MIT.
- **Aprendizaje:** la licencia y las reglas de contribución son parte del
  producto: definen qué entra al catálogo y qué nunca debe entrar (datos
  personales, enlaces de afiliado).
- **Commit:** `ff550b9`

## 2026-12-27 — Error 404 en Cloudflare Pages

- **Problema:** tras conectar el repositorio a Cloudflare Pages, el sitio
  respondía 404 en vez de mostrar el catálogo.
- **Decisión:** configurar la carpeta de salida del despliegue como `public`.
- **Motivo:** `index.html` vive en `public/`, no en la raíz del repositorio;
  Cloudflare servía la raíz, donde no hay página de entrada.
- **Cambio:** en el proyecto de Cloudflare Pages: framework preset «None»,
  build command vacío y **build output directory: `public`**.
- **Prueba:** redespliegue y carga del sitio en
  <https://caza-beneficios.pages.dev/>.
- **Resultado:** sitio en producción funcionando; cada commit a `main`
  redespliega automáticamente.
- **Aprendizaje:** en sitios estáticos, el 404 total casi siempre es
  configuración de carpeta de salida, no código. Queda documentado en
  [arquitectura.md](arquitectura.md#diagnóstico-y-recuperación-de-un-despliegue-fallido).
- **Commit:** — (cambio de configuración en Cloudflare, sin commit)

## 2026-12-27 23:45 — Prueba de publicación automática fallida (timeout de 60 s)

- **Problema:** la primera prueba de publicación automática de datos no
  completó: la espera observada superó el límite de 60 segundos y la
  operación se dio por fallida por timeout.
- **Decisión:** no forzar la publicación ni reintentar a ciegas; diagnosticar
  antes de repetir.
- **Motivo:** un timeout dice que algo tardó más de lo esperado, pero no dice
  qué. Publicar sin entender la causa arriesga datos a medias o permisos mal
  otorgados.
- **Cambio:** ninguno en producción; se mantuvo la última versión válida
  publicada.
- **Prueba:** la propia prueba de publicación de las 23:45, que expiró a los
  60 s sin confirmar la subida.
- **Resultado:** publicación no realizada; producción intacta.
- **Aprendizaje:** distinguir la **espera observada** (60 s, hecho) de las
  **causas posibles**: entre ellas, que el sistema estuviera esperando una
  aprobación del usuario para ejecutar la acción. No se afirma una causa
  única porque no quedó evidencia que la confirme; la hipótesis de la espera
  de aprobación se comprobó en la prueba siguiente.
- **Commit:** — (no se generó commit)

## 2026-12-28 — Prueba de publicación automática exitosa (229 registros)

- **Problema:** quedaba por demostrar que el flujo completo —validación →
  commit en GitHub → despliegue en Cloudflare— funcionaba de punta a punta
  sin intervención manual en cada paso.
- **Decisión:** repetir la prueba de publicación atendiendo la aprobación
  cuando el sistema la pidiera.
- **Motivo:** verificar la hipótesis del timeout anterior y dejar el flujo
  probado con un commit real.
- **Cambio:** publicación de `public/beneficios.json` actualizado con
  **229 registros** (164 suscripciones, 35 certificaciones, 30 pasantías,
  más el bloque MOOC).
- **Prueba:** commit publicado y sitio en producción sirviendo los datos
  nuevos tras el redespliegue automático.
- **Resultado:** flujo de publicación automática verificado de punta a punta.
- **Aprendizaje:** el éxito de esta prueba **no** equivale a una autorización
  permanente. El permiso concedido («Allowed for this scheduled task») quedó
  atado a esa tarea de prueba en concreto; una patrulla nocturna programada
  es otra tarea y puede pedir su propio permiso. Cada automatización se
  autoriza por separado y de forma explícita.
- **Commit:** `493be35ae2cd14d53b43e22f82412a784052ac99`

## 2026-12-28 — Rediseño Corevia V2 en curso (pendiente de autorización)

- **Problema:** la v1.0 cumple, pero su identidad («Caza Beneficios») y su
  presentación no reflejan la ambición del proyecto como herramienta de
  orientación: del conocimiento a las oportunidades.
- **Decisión:** desarrollar la V2 «Corevia» en una rama separada
  (`redesign-v2`), sin tocar producción, y publicarla solo con autorización
  explícita.
- **Motivo:** producción debe seguir estable y actualizándose mientras se
  rediseña; separar ramas permite revisar el rediseño completo antes de que
  cualquier visitante lo vea.
- **Cambio:** documentación V2 (README, arquitectura, bitácora, pruebas,
  portafolio, changelog) y trabajo de rediseño en curso en `redesign-v2`.
- **Prueba:** pendiente — se ejecutará según [pruebas.md](pruebas.md) antes
  de pedir autorización de publicación.
- **Resultado:** en curso; producción sigue siendo la v1.0.
- **Aprendizaje:** (se completará al cerrar la fase) documentar mientras se
  construye evita reconstruir decisiones de memoria semanas después.
- **Commit:** — (rama `redesign-v2`, sin publicar)

---

## 2026-12-28 — Bug buscador sobre la ficha y sincronización de datos

- **Problema:** al buscar «GitHub» en el buscador global y elegir
  «GitHub Foundations/Copilot voucher», el buscador quedaba encima de la
  ficha de detalle y Escape cerraba primero la ficha. Además la vista
  previa tenía 164 suscripciones frente a 168 en producción.
- **Decisión:** corregir la causa raíz en CSS/JS y sincronizar
  `public/beneficios.json` desde `main` sin editar su contenido; de paso,
  claves compuestas sección+slug, vencimientos por días de calendario de
  Mexicali, «Sin fecha de verificación» cuando falta el campo y subida de
  versión de caché PWA.
- **Motivo:** `.palette-backdrop{display:flex}` anulaba el atributo
  `hidden`; el buscador nunca se ocultaba visualmente. Los slugs
  compartidos entre secciones mezclaban favoritos/canjeados.
- **Cambio:** `public/styles.css` (regla `[hidden]`), `public/app.js`
  (foco/Escape por capas, migración de claves locales, fechas),
  `public/sw.js` (caché v2, network-first), `public/beneficios.json`
  (copia exacta de producción: 168+35+30).
- **Prueba:** ver `docs/pruebas.md` (2026-12-28 mediodía): sintaxis,
  servidor local, conteos, lógica de fechas y migración en Node.
  Prueba visual en navegador real: pendiente.
- **Resultado:** correcciones listas en local; pendiente de subir a
  `redesign-v2` con aprobación.
- **Aprendizaje:** un `display` en clase anula el `hidden` del navegador;
  toda capa con `hidden` necesita la regla global que lo respete.
- **Commit:** — (pendiente de subir)

## Plantilla para nuevas entradas

Copia este bloque, complétalo con hechos verificables y no afirmes causas que
no puedas evidenciar. Sin datos personales ni credenciales.

```markdown
## AAAA-MM-DD — Título breve del cambio o incidente

- **Problema:** qué fallaba o qué necesidad existía.
- **Decisión:** qué se decidió hacer (y qué se descartó, si aplica).
- **Motivo:** por qué esa decisión y no otra.
- **Cambio:** qué se modificó exactamente (archivos, configuración, datos).
- **Prueba:** cómo se verificó; pasos reproducibles o referencia a pruebas.md.
- **Resultado:** qué pasó en realidad, con cifras solo si son verificables.
- **Aprendizaje:** qué se sabe ahora que no se sabía antes; distingue hechos
  observados de hipótesis.
- **Commit:** `hash` o «—» si no hubo commit, indicando por qué.
```

## 2026-12-28 — Rediseño según maqueta de Hery (pendiente de subir, sin hash)
- Problema: la V2.0 no coincidía con la maqueta aprobada (sidebar por grupos, destacados horizontales, lista compacta, lima #C1F86B sobre #0C0F14).
- Decisión: reescribir presentación (index/styles y render de Explorar/nav) conservando comportamiento V2, datos y claves locales; ilustraciones recortadas del arte de la maqueta recuperando el fondo bajo el botón.
- Prueba: node --check, servidor local 14×200, lógica de destacados/sustitución/calendario en Node con datos reales, JSON intacto.
- Resultado: listo para subir solo a redesign-v2 y revisar en vista previa. Aprendizaje: separar presentación de comportamiento permite rediseñar sin romper datos locales.

## 2026-12-29 — Corevia 2.1 (interfaz + código opcional, redesign-v2)
- Problema: la 2.0 era catálogo con destacados; faltaban personalización, rutas, stack, calculadora, historial y herramientas de patrulla verificables.
- Decisión: implementar todo en cliente con datos reales del catálogo y localStorage (claves corevia-* nuevas, cbg-* intactas), sin servicios ni costos; secciones sin datos reales quedan con estado vacío honesto (calculadoras 0, hackatones/concursos/eventos/embajadores 0). Código de patrulla en seco y cuentas/sync fuera de public/, este último desactivado por defecto.
- Cambio: public/app.js, public/styles.css, public/sw.js (shell-14); nuevos tools/patrulla-seca/ y opcional/cuentas-sync/ con README y pruebas. beneficios.json sin tocar (258 registros, md5 05aa3bee…).
- Prueba: ver docs/pruebas.md, sección Corevia 2.1 (13 lógica + smoke DOM + 12 patrulla + 9 sync).
- Resultado: listo para subir solo a redesign-v2; producción y main intactos. Aprendizaje: clasificar por palabras clave es heurística transparente, no curaduría; se declara en la UI.
- Commit: pendiente de subida por el conector (interfaz primero, código opcional después).
