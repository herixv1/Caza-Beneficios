# Auditoría de Corevia (v1 en producción) — base para la V2

- **Fecha:** 2026-12-28
- **Alcance:** código y datos actuales en `site/public/` (`index.html`, `styles.css`,
  `app.js`, `beneficios.json`, `sw.js`, `assets/manifest.webmanifest`, `assets/icon.svg`),
  más `site/README.md` y `site/CONTRIBUTING.md` para el sistema de actualización.
  No se modificó `site/` ni `hidden_files/`; no se subió nada a GitHub.
- **Método:** lectura completa del código, análisis programático del JSON (conteos,
  duplicados, fechas, campos, grep de datos personales/credenciales), cálculo local de
  tamaños y de ratios de contraste WCAG a partir de los colores CSS, y verificación de
  una muestra de enlaces con peticiones HEAD (GET de respaldo ante 403/405/timeout).
  **Sin Lighthouse ni métricas de laboratorio inventadas**: todo número de este documento
  se midió localmente o se observó en la muestra de enlaces.
- **Columna «V2»:** la V2 estaba en desarrollo en paralelo al momento de auditar; se hizo
  una comprobación superficial de `site-v2/public/` para marcar si cada hallazgo ya se
  corrige ahí o queda pendiente. Su `beneficios.json` era idéntico al de producción, así
  que **todos los hallazgos de datos quedan pendientes** hasta que cambie el pipeline de
  datos. Marcar «V2 lo corrige» no sustituye probarlo (ver `pruebas.md`).

## Resumen ejecutivo

El sitio v1 es sólido en lo esencial: estático, sin frameworks, datos separados de la
interfaz, escapado HTML correcto, favoritos/canjeados solo en `localStorage`, tema
claro/oscuro y contraste de texto que cumple AA en casi todos los pares. Los problemas
reales están en tres frentes:

1. **Datos que prometen más de lo que prueban.** El encabezado dice «Verificado en
   fuente oficial», pero 29/35 certificaciones y 30/30 pasantías no tienen campo
   `verificado`, ni `plazo`, ni `usos`/`limite`. Sin fecha de vencimiento en pasantías,
   las vacantes caducan en silencio.
2. **Fechas interpretadas desde texto libre.** `fechaEnPlazo()` toma la primera fecha
   ISO que encuentra en `plazo`: confunde fechas de inicio/apertura con vencimiento e
   ignora la hora, así que un beneficio que vence hoy a las 06:00 se anuncia «en 1 día».
3. **Filtros que engañan.** «Hoy» muestra 128 de 164 suscripciones (el estado `hoy`
   está puesto en 122), «Gratis permanente» ~64 mezclando recurrentes mensuales, y el
   subfiltro de favoritos/canjeados sigue aplicado —invisible— al cambiar de sección.

Ningún dato personal ni credencial apareció en el código/datos públicos (ver §7).

## 1. Rendimiento medible localmente

| Archivo | Bytes | Gzip (local) | Líneas |
|---|---:|---:|---:|
| `index.html` | 4 049 | 1 573 | 88 |
| `styles.css` | 5 406 | 1 625 | 108 |
| `app.js` | 9 213 | 3 319 | 215 |
| `sw.js` | 1 118 | — | 31 |
| `beneficios.json` | **149 337** | 37 501 | 4 011 |
| `assets/` (icon.svg + manifest) | 678 | — | — |
| **Total `public/`** | **169 801** | — | — |

Registros: **229** (164 suscripciones, 35 certificaciones, 30 pasantías) + bloque MOOC
(10 cursos, 5 reglas, 5 pasos, 2 contactos). `actualizado: 2026-12-28T00:08:32-08:00`,
`pais: México`.

El JSON es el 88 % del peso. Aun así, ~44 KB gzip totales es ligero; el coste real no
es la red sino el render: `render()` pinta **todas** las tarjetas filtradas con
`innerHTML` en cada tecla del buscador (164 tarjetas con listas de usos en la vista por
defecto), sin paginación ni debounce. En un móvil modesto eso es trabajo de DOM
repetido; no se midió con dispositivos reales, así que no se afirma un tiempo concreto.

| ID | Severidad | Hallazgo (evidencia) | Recomendación | V2 |
|---|---|---|---|---|
| R1 | Media | Render completo sin paginación/virtualización; `input` → `render()` directo (`app.js`, listeners de `buscador/filtro-*`). | Paginar o «mostrar más» (p. ej. 24–48), debounce ~120 ms en búsqueda. | Parcial: la V2 recorta algunas vistas (`slice`), verificar la lista completa. |
| R2 | Baja | `fetch('beneficios.json', {cache:'no-cache'})` + SW network-first: doble revalidación; correcto para frescura, pero sin ETag propio depende del hosting. | Mantener; documentar cabeceras de caché del hosting. | Pendiente de documentar. |
| R3 | Media | SW cache-first del shell con `CACHE='cbg-v1'` fijo: si cambia `app.js`/`styles.css` sin subir la versión de caché, los visitantes con SW quedan con el shell viejo indefinidamente. | Versionar la caché en cada despliegue de shell o stale-while-revalidate para CSS/JS. | Parcial: renombrada a `corevia-v2-shell-1`, sigue siendo manual. |
| R4 | Baja | El SW guarda en caché la respuesta de `beneficios.json` sin comprobar `r.ok`; un 500 podría cachearse y servirse offline. Si no hay caché, `caches.match` puede resolver `undefined` y el fetch rechaza. | Solo cachear respuestas `ok`; fallback explícito. | Pendiente de verificar. |
| R5 | Baja | Manifest con un solo icono SVG `sizes:any`, sin PNG 192/512 ni `maskable`: la instalabilidad PWA varía por navegador. | Añadir PNG 192/512 + maskable. | **V2 lo corrige** (existen `icon-192.png`/`icon-512.png`). |
| R6 | Baja | `canonical` relativo (`./`) y Open Graph sin `og:url` ni imagen: al compartir, la vista previa es pobre y el canonical no es absoluto. | Canonical/OG absolutos + imagen social. | Pendiente de verificar. |

## 2. Errores de funcionamiento

| ID | Severidad | Hallazgo (evidencia) | Recomendación | V2 |
|---|---|---|---|---|
| F1 | **Alta** | Fechas desde texto libre: `fechaEnPlazo()` (`app.js`) toma la primera fecha ISO de `plazo` y la pone a las 23:59. Casos reales: `movistar-navegacion-prepago` «Recargas del 2026-11-13 al 2027-01-15» se parsea como vencido el 2026-11-13; `evoland-2-lenovo-steam` «Abre 2026-12-30…» se anuncia como que vence en 2 días; `memoria-gog-gratis` vence 2026-12-28 06:00 y la tarjeta dice «en 1 día». | Campo estructurado `vence_el` (ISO con hora y zona) separado del texto `plazo`; el front solo calcula sobre ese campo. | Pendiente: la V2 sigue usando `fechaEnPlazo(plazo)`. |
| F2 | **Alta** | Subfiltro invisible entre secciones: si en Suscripciones eliges Favoritos/Canjeados y cambias a Certificaciones/Pasantías, el filtro sigue aplicado pero la barra de subfiltros se oculta (`display:none`), sin forma visible de quitarlo ni indicación de por qué faltan tarjetas. | Mostrar el subfiltro activo en todas las secciones o resetearlo al cambiar, con aviso. | Pendiente de verificar. |
| F3 | Media | «Hoy» no es hoy: `estado:'hoy'` en 122/164 suscripciones y 30/30 pasantías; el filtro Hoy devuelve 128. «Destacados S» devuelve 16 (nivel S o estado destacado). «Gratis permanente» devuelve ~64 porque el regex acepta «recurrente» (mensual recurrente ≠ permanente). | Redefinir estados con semántica estricta o renombrar filtros («Recientes», «Sin fecha de fin conocida»); no mezclar recurrente con permanente. | Pendiente (datos idénticos). |
| F4 | Media | Buscador sin normalizar acentos y de alcance corto: buscar «musica» da 0 y «música» da 4; «diseno» 0 vs «diseño» 6 (medido sobre los datos). Solo busca en nombre/proveedor/categoría/beneficio: no en `usos`, `alertas` ni `slug`. | Normalizar con NFD y buscar también en usos/alertas. | **V2 lo corrige** (existe `norm()` con NFD; verificar alcance). |
| F5 | Media | Sin estado en la URL: sección/filtros/búsqueda no se pueden compartir ni restaurar con Atrás; recargar vuelve a Suscripciones/Todos. | Reflejar sección y filtros en el hash/query. | Parcial: la V2 usa hash para vistas; verificar filtros. |
| F6 | Media | Orden único por nivel S→C, sin desempate: «Por vencer» no ordena por fecha y dentro de un nivel el orden es el del JSON. | Selector de orden: nivel, vencimiento, valor, nombre. | **V2 lo corrige** (hay ordenar por nivel/valor/vencimiento). |
| F7 | Baja | `esEstudiante()` es una heurística por regex sobre texto: devuelve 57 suscripciones frente a 49 con categoría «Estudiante»; puede dar falsos positivos/negativos al cambiar la redacción de `alertas`. Igual riesgo si se añaden «sin tarjeta»/«sin renovación» por regex. | Campos booleanos estructurados (`requiere_tarjeta`, `renovacion_automatica`, `solo_estudiantes`, `verificacion`) generados en el pipeline. | Pendiente: la V2 añade chips por regex (`sinTarjeta`, `sinRenovacion`), mismo riesgo. |
| F8 | Baja | Al marcar favorito/canjeado, `render()` destruye el botón pulsado y el foco cae al `body` (molesto con teclado/lector). | Actualizar la tarjeta en sitio o restaurar el foco al botón equivalente. | Pendiente de verificar. |
| F9 | Baja | Sin `<noscript>`, sin estado de carga en la rejilla (solo «cargando…» en el subtítulo) y error de carga sin botón de reintento: si falla `beneficios.json`, la página queda vacía con un texto en `#resumen`. | Skeleton/estado vacío con reintento. | Pendiente de verificar. |
| F10 | Baja | `esc()` escapa comillas pero no valida el esquema de `item.url`: un `javascript:` en datos pasaría al `href`. Hoy las 229 URL son `https:` (verificado), pero la defensa debe estar en código y en validación. | Allowlist de esquemas `https:` (y `mailto:` solo en contactos MOOC). | Pendiente. |
| F11 | Baja | `localStorage` sin red de seguridad en escritura (`store.set`) ni en el script de tema del `<head>`: en contextos donde el almacenamiento lanza (modo privado antiguo, cookies bloqueadas), el script de tema puede fallar antes del pintado. | `try/catch` en lectura/escritura de tema y favoritos. | Pendiente de verificar. |
| F12 | Baja | La categoría se resetea en silencio al cambiar de sección (`renderCategorias` reconstruye el `<select>`), mientras nivel y búsqueda persisten: comportamiento inconsistente. | Política única y visible de persistencia de filtros. | Pendiente de verificar. |

## 3. Diseño y móvil

Lo que está bien: rejilla responsive (`auto-fill, minmax(300px,1fr)`, 1 columna bajo
560 px), controles que envuelven (`flex-wrap`), navegación con scroll horizontal,
tipografía del sistema, tema oscuro que respeta `prefers-color-scheme` y elección manual
sin destello inicial.

| ID | Severidad | Hallazgo (evidencia) | Recomendación | V2 |
|---|---|---|---|---|
| D1 | Media | Cabecera `sticky` alta (marca + subtítulo + navegación) que en móvil consume una fracción grande del viewport en todo momento; no se compacta al hacer scroll. | Compactar/ocultar subtítulo al bajar, o sticky solo de la navegación. | Pendiente de verificar. |
| D2 | Media | Objetivos táctiles pequeños: subfiltros ~30 px de alto (padding 6 px, fuente .88 rem), acciones de tarjeta ~36 px, botón de tema 40 px; por debajo de los 44 px recomendados. | Mínimo 44 px de alto en controles táctiles. | Pendiente de verificar. |
| D3 | Baja | Scroll horizontal de secciones/subfiltros sin affordance (scrollbar oculta con `scrollbar-width:none`): en móvil no se intuye que hay más filtros a la derecha. | Degradado en el borde o flechas; no ocultar del todo el indicador. | Pendiente. |
| D4 | Baja | Tarjetas muy largas y homogéneas: beneficio + 2–4 usos + límite + alertas + plazo + verificado + 3 botones en las 164; escanear la lista es pesado y todas pesan visualmente igual salvo la insignia de nivel. | Vista compacta/lista, detalle expandible, jerarquía por nivel. | Parcial: la V2 tiene vista lista y drawer de detalle. |
| D5 | Baja | Emojis como iconografía principal (🌗 🎓 ⏰ ⭐ ✅ ⚠️ ⏳): render inconsistente entre plataformas y tono menos «producto». | Iconos SVG propios con `aria-hidden`. | Parcial: la V2 añade logo/iconos SVG. |
| D6 | Baja | Tabla de cursos MOOC sin contenedor con scroll: en pantallas estrechas puede apretar columnas (curso/horas/crédito). | Wrapper `overflow-x:auto`. | Pendiente de verificar. |
| D7 | Baja | `theme-color` fijo `#0f766e` también en modo oscuro; la barra del navegador no acompaña al tema. | Dos `theme-color` con `media` claro/oscuro. | Pendiente. |

## 4. Accesibilidad (revisión de código, sin lector de pantalla)

Contraste calculado desde los colores CSS (ratios WCAG): texto principal y `muted`
cumplen AA en claro (5.48:1 sobre superficie; 5.12:1 sobre fondo) y oscuro (6.64:1;
texto 14.41:1). Acento con texto blanco 5.47:1; aviso 6.88:1 claro / 9.92:1 oscuro.
Insignias de nivel claras: S 4.51:1, A 4.57:1, B 5.49:1, C 6.15:1 — cumplen AA para
texto normal, pero S y A van justas. El borde de tarjetas/controles (#dde3e8 sobre
blanco, 1.29:1) es decorativo; en controles el límite visible es débil para quien
necesita percibir el campo (WCAG 1.4.11 pide 3:1 para componentes de interfaz).

| ID | Severidad | Hallazgo (evidencia) | Recomendación | V2 |
|---|---|---|---|---|
| A1 | Media | Sin estilos `:focus-visible` en todo el CSS: el foco depende del outline por defecto del navegador, fácil de perder sobre píldoras y tarjetas. | Foco visible propio (2–3 px, contraste ≥3:1) en todo interactivo. | **V2 lo corrige** (existe `:focus-visible`; verificar cobertura). |
| A2 | Media | Semántica de pestañas a medias: `#subfiltros` es `role="tablist"` pero sus botones no tienen `role="tab"` ni `aria-selected`; la navegación de secciones no marca la activa para AT (solo clase `.activa`). | O patrón tabs completo (tab/tabpanel/teclado) o botones con `aria-pressed`/`aria-current`. | Parcial: la V2 usa `aria-selected`/`aria-current`; verificar patrón completo. |
| A3 | Media | `#resumen` con `role="status"` se actualiza en cada tecla: un lector de pantalla puede anunciar el conteo continuamente mientras se escribe. | Anunciar con debounce o solo al terminar de filtrar. | Pendiente de verificar. |
| A4 | Baja | 164 `<h2>` de tarjeta seguidos: el esquema de encabezados es una lista plana enorme; «Qué puedes hacer con esto» es un `<p>`, no encabezado. Sin enlace «saltar al contenido». | `h2` de sección + `h3` de tarjeta, skip-link. | Pendiente de verificar. |
| A5 | Baja | Enlaces «Enlace oficial» idénticos ×229 y `target="_blank"` sin aviso: en lista de enlaces de un lector no se distingue destino ni que abre pestaña nueva. `rel="noopener noreferrer"` correcto. | `aria-label` con el nombre del beneficio + «(se abre en pestaña nueva)». | Pendiente de verificar. |
| A6 | Baja | Sin `prefers-reduced-motion` (hoy casi no hay animación, así que el impacto es bajo) y sin `aria-live` para el error de carga. | Añadir media query y anunciar errores. | Parcial: la V2 tiene `aria-live`. |
| A7 | Baja | Tabla MOOC sin `<caption>` ni `scope` en `<th>`. | Añadir caption/scope. | Pendiente. |
| A8 | Info | Bien: `lang="es"`, etiquetas `aria-label` en buscador/selects/tema, `aria-pressed` en favorito/canjeado, insignia de nivel con texto (no solo color), `alt=""` decorativo en el logo. | Mantener en la V2. | — |

## 5. Enlaces: muestra verificada (no el total)

Muestra estratificada de **36 URL** (18 suscripciones —incl. destacados y por vencer—,
8 certificaciones, 8 pasantías, 2 MOOC), HEAD con GET de respaldo, el 2026-12-28.
Resultado: **31 con 200, 4 con 403, 1 timeout, 0 con 404**. No se afirma nada del resto
de las 229 URL.

- **403 (probable protección anti-bot, no enlace muerto demostrado):**
  `autodesk-education-plan`, `adobe-express-premium-prueba`,
  `deezer-premium-1-mes-mexico`, `oracle-oci-certificaciones-gratis` (blog de Oracle).
  Requieren comprobación en navegador real antes de marcarlos caídos.
- **Timeout:** `github-student-developer-pack` (`education.github.com/pack`) no respondió
  en 12 s ni a HEAD ni a GET desde este entorno; inconcluso, reintentar.
- **200 pero destino genérico o desviado** (resuelve, pero no es la oferta concreta):
  `honeywell-practicante-mexicali` cae en la página general de carreras;
  `oracle-intern-swe` redirige al buscador general de empleo (la vacante concreta ya no
  está); `lfx-cncf-mentorship` apunta a la página de estipendios, no a la convocatoria;
  `google-ai-plus-estudiantes` exige inicio de sesión (esperable, pero el visitante sin
  sesión no ve condiciones); `pinecone-starter` y `tidb-cloud-starter` aterrizan en
  páginas de docs/FAQ en vez de la página de la oferta.
- El catálogo MOOC se enlaza como `http://` en datos y el servidor redirige a `https://`
  (200 final): corregir el dato a https.

Recomendación: chequeo de enlaces programado sobre el 100 % con clasificación
(200 / 403-bot / 404 / redirección a genérico) y revisión humana de los 403; guardar
`url_verificada_el` por registro. **Pendiente** (no es trabajo de front; es de patrulla).

## 6. Datos: duplicados, vencidos y calidad

### Duplicados

- **Dentro de cada sección: ningún slug duplicado** (164/35/30 únicos) y ningún nombre
  duplicado normalizado. Bien.
- **Entre secciones: 3 slugs colisionan** — `freecodecamp`, `ibm-skillsbuild`,
  `microsoft-applied-skills` existen en Suscripciones y en Certificaciones. Como
  favoritos/canjeados se guardan por slug sin sección, marcar uno marca el otro y los
  conteos del resumen mezclan secciones.
- **URL repetidas:** `education.github.com/pack` ×2 en Suscripciones (pack y dominios
  del pack: sub-beneficio legítimo, pero indistinguible para deduplicar),
  `exa.ai/pricing` ×2 (`exa-education`, `exa-starter`),
  `skillsbuild.org/about` ×2 entre secciones, FAQ de AWS Academy ×2 entre secciones,
  `builder.aws.com/student-rewards` ×2 en Certificaciones.
- **Categorías fragmentadas:** 25 categorías en Suscripciones con variantes que rompen
  el filtro: «GPU/cómputo» (6) vs «GPU / cómputo» (2) vs «GPU / Cómputo» (1);
  «Diseño» vs «Diseño/video»; «Hosting» vs «Backend/hosting» vs «Hosting/nube»;
  «Software» vs «Software gratis». Certificaciones y Pasantías usan una sola categoría
  («Certificación» 33/35, «Pasantía» 30/30), así que su filtro de categoría no aporta.

### Vencidos y por vencer (según `plazo`, a 2026-12-28)

Solo 16/164 suscripciones y 1/35 certificaciones traen fecha ISO en `plazo`; el resto es
texto («12 meses», «permanente», «Mensual recurrente» ×17, «Sin vencimiento publicado»…)
y **las 30 pasantías no tienen `plazo`**. Por tanto, «vencidos según datos» solo puede
afirmarse sobre ese subconjunto:

- **Vencen hoy 2026-12-28 por la mañana** (aún vigentes a la hora de auditar, caducados
  al publicarse cualquier actualización posterior): `memoria-gog-gratis` (06:00),
  `monument-valley-3-epic-gratis` (08:00), `tagah-dlc-steam-gratis` (09:00, requiere
  juego base). Deben salir o archivarse en la siguiente publicación.
- **Por vencer en ≤14 días:** `cyberarena-steam-gratis` (2026-12-29),
  `evoland-2-lenovo-steam` (abre 2026-12-30, no vence: ver F1),
  `spotify-premium-mx`, `google-ai-plus-estudiantes`, `telnor-netflix-hbomax-6-meses`,
  `totalpass-primer-mes-cero` y `sap-joule-studio-certificacion-gratis` (2026-12-31),
  `xeno-pulse-itchio-gratis` (2027-01-01), `train-simulator-holiday-steam` (2027-01-04).
- **Falso vencido por parseo:** `movistar-navegacion-prepago` (ver F1).
- El estado `por_vencer` solo está en 7 registros y no coincide exactamente con el
  cálculo por fecha: dos fuentes de verdad para lo mismo.

### Calidad de campos

| ID | Severidad | Hallazgo (evidencia) | Recomendación | V2 |
|---|---|---|---|---|
| Q1 | **Alta** | «Verificado en fuente oficial» sin respaldo en 2 secciones: `verificado` presente en 164/164 suscripciones (todas 2026-12-27) pero solo 6/35 certificaciones y 0/30 pasantías. Igual con `usos`/`limite`/`alertas`/`plazo`: 29 certificaciones y 30 pasantías son fichas mínimas (nombre, beneficio corto, URL, nivel). | Completar campos o rebajar el texto del encabezado por sección; mostrar «sin fecha de verificación» donde falte. | Pendiente (datos). |
| Q2 | Media | `valor_usd` inconsistente: en Suscripciones 32 valores >0, 52 ceros y 80 veces el string `"no verificado"`; en Certificaciones 1 número, 5 strings, 29 ausentes. El front solo muestra >0, así que 0 y «no verificado» se ven igual (nada), pero cualquier suma/orden por valor es imposible sin limpiar. | `valor_usd: number \| null` + campo aparte de estado de verificación. | Pendiente (datos). |
| Q3 | Media | 60/164 suscripciones sin `limite` («No rinde para»): la seña de honestidad del catálogo falta en el 37 %. | Completar en patrullas; mientras, no prometerlo en todas las tarjetas. | Pendiente (datos). |
| Q4 | Media | En `alertas`/`plazo` de Suscripciones: «no verificado» aparece en 134/164 registros y «México no confirmado» en ~44. Es honesto, pero contradice el titular «canjeables desde México» si no se distingue visualmente lo confirmado de lo no confirmado. | Chip visible «México no confirmado» / «no verificado» y filtro para excluirlos. | Parcial: la V2 añade chips por regex; falta el campo estructurado. |
| Q5 | Baja | `estado` con semántica débil (ver F3) y `nivel` sin C en Certificaciones (S6/A15/B14): la escala no se aplica igual entre secciones. | Definir criterios S/A/B/C por sección y estado derivado de fechas, no manual. | Pendiente (datos). |
| Q6 | Baja | MOOC: catálogo enlazado por `http://`; cursos con horas pero sin URL por curso ni fecha de verificación del bloque. | https, enlace por curso si existe, fecha de revisión. | Pendiente (datos). |

## 7. Datos personales y credenciales

Grep sobre todo `site/public/` buscando correos personales (gmail/outlook/hotmail,
dominio institucional de estudiante), `ya_canjeados`, patrones de token/clave
(`ghp_`, `github_pat_`, `sk-…`, `Bearer`) y el identificador de estudiante conocido:

- **Sin coincidencias reales.** La única alerta fue un falso positivo (`sk-` dentro de
  un slug de Autodesk). Las menciones a «token»/«password» son contenido del catálogo
  (tokens de IA, 1Password), no credenciales.
- Los únicos correos en el JSON son **3 contactos institucionales públicos** (ayuda MOOC
  TecNM y dos áreas del campus Mexicali), publicados a propósito en la sección MOOC.
- No hay sección `ya_canjeados` ni favoritos en los datos públicos: viven solo en el
  `localStorage` del visitante, como dice el pie de página. Correcto.
- Riesgo residual: el README enlaza el repositorio con el usuario de GitHub del autor;
  es información pública elegida por él, no una filtración, pero conviene que sea una
  decisión consciente antes de difundir el sitio.

## 8. Sistema de actualización

Según el encargo y el README: el publicador solo puede tocar
`public/beneficios.json`; el JSON se genera con lista explícita de campos permitidos
(allowlist); si la validación falla se conserva la última versión válida; y existe una
guarda del 20 % (bloquea publicar si el catálogo cae más de ese porcentaje). El código
del publicador no está en `site/public/`, así que esta parte se evalúa por diseño
declarado, no por inspección.

| ID | Severidad | Hallazgo | Recomendación | V2 |
|---|---|---|---|---|
| U1 | Info | Bien: un solo archivo de datos, allowlist de campos, «si falla, queda la última válida» y guarda anti-caída. Es la razón de que no haya datos personales en producción. | Mantener y documentar en el repo. | Se mantiene. |
| U2 | Media | La guarda del 20 % no atrapa erosión gradual (caídas del 5 % repetidas), ni pérdida de campos dentro de registros que siguen existiendo, ni duplicados entre secciones, ni vencidos que nadie retira (los 3 de hoy). | Guardas adicionales: conteo por sección, % de registros con `verificado`/`plazo`, slugs únicos globales, cero vencidos con fecha pasada, diff resumido antes de publicar. | Pendiente. |
| U3 | Media | Sin versión de esquema en el JSON (`schema_version`): un cambio de campos rompería fronts viejos cacheados por el SW sin forma de detectarlo. | Añadir `schema_version` y que el front degrade con aviso si no la conoce. | Pendiente. |
| U4 | Baja | La validación no es visible en el repo público (no hay CI ni script en `site/`): un contribuidor que edite el JSON por PR no puede comprobarla localmente; CONTRIBUTING pide respetar el esquema «a ojo». | Publicar el validador (o un JSON Schema) y correrlo en CI sobre PRs de datos. | Pendiente. |
| U5 | Baja | `actualizado` cambia en cada publicación aunque el contenido sea idéntico, y no hay historial de cambios visible para el visitante («qué entró/salió hoy»). | Solo actualizar fecha si cambia el contenido; changelog de datos derivado del diff. | Pendiente. |

## 9. Qué debería cerrar la V2 y qué queda pendiente

**Criterios de aceptación mínimos de la V2** (de esta auditoría): foco visible (A1),
semántica de pestañas/secciones (A2), búsqueda sin acentos (F4), orden por vencimiento
(F6), iconos PWA (R5), subfiltro no invisible (F2), objetivos táctiles ≥44 px (D2),
cabecera móvil compacta (D1) y render acotado (R1).

**Pendientes que la V2 de front no puede cerrar sola** (pipeline/datos): fecha de
vencimiento estructurada (F1), campos booleanos de condiciones (F7/Q4), completar
`verificado`/`usos`/`limite`/`plazo` en certificaciones y pasantías (Q1/Q3), slugs
únicos globales (colisiones §6), categorías normalizadas (§6), `valor_usd` numérico o
nulo (Q2), retiro de vencidos y chequeo total de enlaces (§5–6), guardas de publicación
y `schema_version` (U2/U3). Esos son el trabajo de patrullas y del publicador, y están
priorizados en `mejoras-futuras.md`.
