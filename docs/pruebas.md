# Pruebas de Corevia / Caza Beneficios

Pasos reproducibles para verificar el sitio en **móvil** y **escritorio**,
con resultado esperado y estado de verificación.

**Regla de honestidad:** solo se marca «verificado» lo que realmente se
ejecutó o se comprobó contra el código/datos reales, indicando cómo. Todo lo
demás queda «pendiente», aunque la funcionalidad exista en el código. No se
inventan resultados.

**Entornos:**

- Producción v1.0: <https://caza-beneficios.pages.dev/>
- Local: `python3 -m http.server 8000 --directory public` y abrir
  <http://localhost:8000> (abrir el HTML como archivo falla por CORS al
  hacer `fetch` de `beneficios.json`).
- Capturas de pantalla: se generan en un proceso aparte y viven en
  `docs/capturas/`; este documento no las sustituye ni afirma su contenido.

**Estado general al 2026-12-28:** la V2 Corevia está en desarrollo
(rama `redesign-v2`, pendiente de autorización), así que las pruebas de
interfaz de la V2 están pendientes de ejecutar. De la v1.0 en producción se
verificó por inspección el esquema de datos y las claves de `localStorage`
(ver notas); la ejecución manual en navegador de cada caso sigue pendiente
salvo indicación contraria.

---

## 1. Búsqueda

- **Pasos:** abrir el sitio → escribir en el buscador un término presente en
  el catálogo (p. ej. «Azure») → borrar el texto → escribir un término sin
  resultados (p. ej. «zzzz»).
- **Esperado:** las tarjetas se filtran en tiempo real sin recargar; al
  borrar, vuelve el listado completo de la sección; sin resultados se muestra
  un estado vacío claro, no una página en blanco ni un error.
- **Móvil:** pendiente de ejecutar.
- **Escritorio:** pendiente de ejecutar.

## 2. Filtros

- **Pasos:** en Suscripciones, filtrar por nivel S → luego por una categoría
  → combinar nivel + categoría → volver a «todos» → cambiar de sección
  (Certificaciones, Pasantías, MOOC TecNM) y repetir un filtro.
- **Esperado:** solo se muestran registros que cumplen los filtros activos;
  los contadores coinciden con lo visible; cambiar de sección no arrastra
  filtros incompatibles ni rompe el listado.
- **Móvil:** pendiente de ejecutar.
- **Escritorio:** pendiente de ejecutar.

## 3. Favoritos y canjeados

- **Pasos:** marcar un beneficio como favorito y otro como canjeado →
  recargar la página → cerrar y reabrir el navegador → desmarcar ambos →
  recargar de nuevo. Opcional: inspeccionar `localStorage` y confirmar las
  claves `cbg-favoritos` y `cbg-canjeados`.
- **Esperado:** las marcas persisten entre recargas y sesiones en el mismo
  navegador/dispositivo; al desmarcar desaparecen; no se envía nada a ningún
  servidor (sin cuentas). En otro navegador/dispositivo no aparecen, porque
  viven solo en el dispositivo.
- **Verificado por inspección (2026-12-28):** el código de la v1.0 lee y
  escribe exactamente las claves `cbg-favoritos` y `cbg-canjeados` en
  `localStorage`.
- **Móvil:** pendiente de ejecutar.
- **Escritorio:** pendiente de ejecutar.

## 4. PWA (instalación y uso)

- **Pasos:** en móvil, abrir el sitio en el navegador → usar «Añadir a
  pantalla de inicio» / «Instalar aplicación» → abrir desde el icono →
  navegar entre secciones. En escritorio, usar la opción de instalar de la
  barra de direcciones si el navegador la ofrece.
- **Esperado:** el sitio se instala con su icono y nombre, abre sin barra del
  navegador y muestra el catálogo; el service worker (`sw.js`) está
  registrado.
- **Verificado por inspección (2026-12-28):** `index.html` enlaza
  `assets/manifest.webmanifest` y `app.js` registra `sw.js` si el navegador
  soporta service workers.
- **Móvil:** pendiente de ejecutar (instalación real en dispositivo).
- **Escritorio:** pendiente de ejecutar.
- **Sin conexión:** pendiente de verificar qué contenido queda disponible
  offline; no se afirma funcionamiento offline completo sin probarlo.

## 5. Actualización de datos

- **Pasos:** anotar la fecha `actualizado` y el total de registros visibles →
  publicar un `public/beneficios.json` válido nuevo (commit a la rama que
  despliega) → esperar el redespliegue de Cloudflare Pages → recargar el
  sitio. Caso negativo: intentar publicar un JSON con un campo fuera de la
  allowlist, un `slug` duplicado en una sección o una caída de registros
  mayor al 20 %.
- **Esperado:** tras el redespliegue, el sitio muestra los datos nuevos sin
  tocar HTML/CSS/JS (el `fetch` usa `cache: 'no-cache'`). En el caso
  negativo, la validación detiene la publicación y producción sigue sirviendo
  la última versión válida.
- **Verificado (2026-12-28):** publicación automática real de punta a punta
  con 229 registros, commit
  `493be35ae2cd14d53b43e22f82412a784052ac99`; el JSON en producción contiene
  164 suscripciones, 35 certificaciones y 30 pasantías. Ver
  [bitacora.md](bitacora.md).
- **Pendiente:** ejecutar a propósito los casos negativos (campo fuera de
  allowlist, duplicado, caída >20 %) y registrar el rechazo; no se afirma
  que ya se probaron.

## 6. Tema claro/oscuro

- **Pasos:** alternar el tema con el control del sitio → recargar → cerrar y
  reabrir. Repetir en cada sección y con el buscador/filtros en uso.
- **Esperado:** el tema cambia de inmediato, todo el texto sigue legible en
  ambos temas (tarjetas, alertas, enlaces) y la preferencia persiste entre
  sesiones en el mismo dispositivo.
- **Verificado por inspección (2026-12-28):** la preferencia se guarda en
  `localStorage` bajo la clave `cbg-tema`.
- **Móvil:** pendiente de ejecutar.
- **Escritorio:** pendiente de ejecutar.

## 7. Detalle de un beneficio

- **Pasos:** abrir el detalle de un beneficio con todos los campos y de otro
  con campos opcionales ausentes (p. ej. sin `limite` o sin `valor_usd`) →
  revisar beneficio, alertas, usos, límite y enlace oficial → volver al
  listado conservando búsqueda/filtros si la interfaz lo promete.
- **Esperado:** se muestra la información completa sin campos vacíos rotos ni
  «undefined»; el enlace oficial abre la página del proveedor; los campos
  ausentes simplemente no se muestran.
- **Móvil:** pendiente de ejecutar (la vista de detalle forma parte del
  rediseño V2 en curso).
- **Escritorio:** pendiente de ejecutar.

## 8. Postulaciones (planeado, fase 2.3)

- **Estado:** funcionalidad **planeada**, aún no implementada ni aprobada en
  su alcance final: seguimiento local de postulaciones a pasantías, guardado
  solo en el dispositivo.
- **Pasos a ejecutar cuando exista:** marcar una pasantía como «postulado» →
  cambiar su estado (en revisión, entrevista, cerrada) → recargar y reabrir
  el navegador → eliminar el seguimiento.
- **Esperado (a confirmar al implementarla):** los estados persisten en
  `localStorage`, no se envía nada a un servidor y borrar los datos del sitio
  elimina el seguimiento.
- **Móvil:** pendiente — no existe todavía.
- **Escritorio:** pendiente — no existe todavía.

---

## Resumen de estado

| Caso | Móvil | Escritorio | Nota |
|---|---|---|---|
| Búsqueda | Pendiente | Pendiente | — |
| Filtros | Pendiente | Pendiente | — |
| Favoritos/canjeados | Pendiente | Pendiente | Claves `localStorage` verificadas por inspección |
| PWA | Pendiente | Pendiente | Manifest y registro de `sw.js` verificados por inspección |
| Actualización de datos | — | Verificado el caso positivo | 229 registros, commit `493be35…`; casos negativos pendientes |
| Tema | Pendiente | Pendiente | Clave `cbg-tema` verificada por inspección |
| Detalle | Pendiente | Pendiente | Parte del rediseño V2 |
| Postulaciones | Pendiente | Pendiente | Planeado (fase 2.3), no implementado |

Al ejecutar cada caso, actualizar esta tabla con fecha, dispositivo/navegador
y resultado observado real, y enlazar la captura correspondiente de
`docs/capturas/` si existe.

## Verificación automática de integración (2026-12-28, madrugada)

- `node --check public/app.js` y `node --check public/sw.js`: sin errores.
- Servidor local sobre `public/`: `/`, `styles.css`, `app.js`, `sw.js`,
  `beneficios.json`, `assets/logo.svg`, `assets/manifest.webmanifest` y
  `assets/icon-192.png` respondieron HTTP 200.
- `beneficios.json` servido: 164 suscripciones, 35 certificaciones,
  30 pasantías, `actualizado 2026-12-28T00:08:32-08:00`.
- Grep de privacidad sobre `site-v2/`: sin correos personales, tokens ni
  sección `ya_canjeados` (solo menciones documentales de esos términos).
- Capturas reales: **pendiente** — el entorno de construcción no tenía
  navegador headless disponible; no se generaron capturas simuladas.
- Revisión visual en navegador real (móvil/escritorio, claro/oscuro):
  **pendiente** de la vista previa.

## Corrección buscador/detalle y datos (2026-12-28, mediodía)

Pruebas reales ejecutadas localmente (sin navegador; ver pendientes):

- `node --check public/app.js` y `node --check public/sw.js`: sin errores.
- Servidor local sobre `public/`: `/`, `app.js`, `styles.css`, `sw.js`,
  `beneficios.json`, `assets/manifest.webmanifest` → HTTP 200.
- `beneficios.json` sincronizado desde `main` sin editar contenido:
  168 suscripciones, 35 certificaciones, 30 pasantías (233),
  `actualizado 2026-12-28T09:10:59-08:00`.
- Lógica de vencimientos probada en Node con las funciones exactas:
  hoy en Mexicali 2026-12-28; «Canje hasta 2026-12-31» → 3 días;
  fecha 2026-12-28 → 0 («Vence hoy»); plazo de texto libre y plazo vacío
  → sin vencimiento (null), no se inventa fecha.
- Migración de claves probada en Node: un favorito viejo `freecodecamp`
  se expande a `suscripciones:freecodecamp` y
  `certificaciones:freecodecamp` sin perderse; las claves ya compuestas
  no se tocan.
- Causa raíz del bug buscador/detalle identificada por código:
  `.palette-backdrop{display:flex}` anulaba el atributo `hidden`, así que
  el buscador nunca se ocultaba visualmente sobre la ficha. Corrección:
  regla global `[hidden]{display:none!important}`, cierre del buscador al
  elegir por clic o Enter, foco al panel de detalle, retorno de foco al
  buscador al cerrar, y Escape cierra primero la capa superior (buscador
  si está abierto; si no, el detalle).
- Sin fecha `verificado` (29/35 certificaciones, 30/30 pasantías) el
  detalle muestra «Sin fecha de verificación», nunca «verificado hoy».
- Service worker: caché `corevia-v2-shell-2`, network-first para JSON y
  para el shell (sin UI obsoleta; caché solo offline).
- Grep de privacidad en `public/`: limpio.

Pendiente honesto: prueba visual en navegador real del flujo
Ctrl+K → «GitHub» → clic/Enter en «GitHub Foundations/Copilot voucher» →
solo detalle visible → Escape cierra detalle y devuelve el foco; y
actualización PWA en dispositivo con la versión anterior instalada.

- 2026-12-28 (segunda corrección): `.palette-backdrop[hidden]{display:none!important}` explícito; kbd Ctrl K oculto ≤380px para que se lea «Buscar»; caché PWA `corevia-v2-shell-3`. Fechas verificadas en Node: Evoland 2 «Abre 2026-12-30» → sin vencimiento (apertura, no cierre); Movistar «del 2026-11-13 al 2027-01-15» → cierre 2027-01-15. Pendiente: prueba visual en navegador real a 320px y escritorio.

## Rediseño según maqueta (2026-12-28, pendiente de subir)
- Ilustraciones de destacados recortadas del arte de la maqueta del usuario (sin texto ni botón; zona del bookmark recuperada por interpolación de fondo) en `public/assets/destacado-*.png`.
- Pruebas reales: `node --check` app.js/sw.js OK; servidor local 14 rutas HTTP 200 (incl. 3 ilustraciones); conteos 168+35+30=233; `beneficios.json` idéntico a producción (`cmp`); grep de privacidad limpio en código.
- Lógica probada en Node con DOM mínimo y datos reales: destacados = GitHub Student Developer Pack, Google AI Plus («Vence el 31 dic»), JetBrains; sustitución automática al quitar Google → Heroku for GitHub Students; Explorar renderiza 233 oportunidades y 168 filas; Calendario 17 vencimientos con fecha (incluye Alien, excluye Evoland por ser apertura).
- Caché PWA `corevia-v2-shell-4`.
- Pendiente visual honesto: comparación pixel a pixel con la maqueta en navegador real (escritorio y 320–767px), carrusel táctil/dots, tema claro, flujo Ctrl+K→ficha→Escape tras el rediseño.

## Corevia 2.1 (2026-12-29, redesign-v2, caché corevia-v2-shell-14)
- node --check public/app.js y public/sw.js: OK. Servidor local: /, index, app.js, styles.css, sw.js, beneficios.json, icon.svg, manifest → 200.
- Catálogo intacto: 193+35+30=258 registros, md5 beneficios.json 05aa3bee2ba3bcbf32ae4b7e207faad4 (antes y después).
- Lógica pura extraída de app.js en Node: 13 pruebas OK (comparador máx. 3, calculadora separa comprobado/manual/sin-moneda, historial primera visita sin falsos + diff, import inválido rechazado, recomendaciones explicadas, filtros México/ilimitado solo con evidencia, carrusel sin repetidos/vencidos, conteos rutas/herramientas/bolsa, stack, alertas, URL de reporte).
- Smoke DOM con stub ejecutando app.js real: todas las secciones renderizan sin undefined/NaN; ficha, comparador, requisitos y stack funcionan.
- Patrulla en seco: `node --test tools/patrulla-seca/patrulla.test.js` 12 pass / 0 fail; CLI con fixtures exit 0; `--online` rechazado exit 2.
- Cuentas/sync opcional desactivado: `node --test opcional/cuentas-sync/cuentas-sync.test.js` 9 pass / 0 fail.
- Pendiente honesto: revisión visual en Chromium real (320px, temas, carrusel de 32 tarjetas al 2026-12-29) tras desplegar la vista previa; sin navegador en el entorno de construcción.
