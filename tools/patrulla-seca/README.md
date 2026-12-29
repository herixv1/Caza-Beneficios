# Patrulla en seco (dry-run, offline por defecto)

Herramienta local de Corevia 2.1 que compara dos snapshots del catálogo de
beneficios y resume qué cambió, **sin tocar nada**: por defecto no hace
peticiones de red, no publica, no modifica el catálogo y no altera las
tareas/automatizaciones activas. Sirve para ensayar la lógica de patrulla y
revisar cambios antes de decidir cualquier acción real. La única excepción
es la comprobación de enlaces en red, que exige el flag explícito
`--comprobar-enlaces` (ver abajo).

## Qué detecta

- **Primera incorporación**: el snapshot anterior estaba vacío (o no existía)
  y el nuevo trae beneficios.
- **Altas y bajas** entre snapshots (clave estable: `slug`, si no `url`, si
  no el nombre normalizado).
- **Cambios de condiciones**: diff de `alertas`, `limite`, `plazo` y
  `beneficio` en beneficios que siguen presentes.
- **Enlaces rotos (offline)**: valida la sintaxis de la URL y contrasta
  contra un *mock* de estados HTTP inyectado (`{ url: codigo }`). Sin dato
  en el mock, el enlace queda como «no-comprobado-offline»: nunca se afirma
  que funcione sin evidencia.
- **Comprobación de enlaces en red (opcional, `--comprobar-enlaces`)**:
  verificación HTTP real con límites estrictos (ver «Decisiones»).
- **«Requiere tarjeta»**: se deduce solo del texto (`alertas`/`beneficio`/
  `limite`); «sin tarjeta» gana sobre menciones ambiguas y, si no consta,
  el resultado es `null` (no se supone).
- **Disponibilidad en México**: mismo criterio que la UI (`esMexico` en
  `public/app.js`): evidencia afirmativa **por cláusula** en
  nombre/proveedor/categoría (mención de lugar/oferta) o en
  beneficio/alertas (patrón afirmativo tipo «disponible en México»). Las
  dudas y negaciones («México no confirmado», «Confirmar México»,
  «verificar…», «depende», «sin vacante») excluyen la cláusula, el `plazo`
  nunca es evidencia (una hora «09:00 Mexicali» no afirma disponibilidad) y
  «No verificado» en el título manda. Estados: `confirmado`,
  `no-verificado` o `no-disponible` (solo si el texto excluye
  explícitamente), siempre con evidencia.
- **Cambio gratis → pago**: según el texto de beneficio/condiciones o un
  precio explícito mayor que cero.
- **Resumen diario** en Markdown (o JSON con `--formato json`), guardable
  con `--salida`, e **historial por día** con `--historial`.

## Cómo correr

Requiere Node >= 18. Sin dependencias.

```bash
# Con los fixtures de ejemplo incluidos (datos ficticios):
node tools/patrulla-seca/patrulla.js

# Con dos snapshots propios y un mock de estados HTTP:
node tools/patrulla-seca/patrulla.js \
  --antes fixture-a.json --despues fixture-b.json \
  --estados estados-http.json

# Guardar el resumen y registrar el día en el historial local:
node tools/patrulla-seca/patrulla.js \
  --salida resumen.md --historial historial.json [--fecha 2026-12-29]

# Comprobación real de enlaces (único modo con red, explícito):
node tools/patrulla-seca/patrulla.js --comprobar-enlaces \
  [--dominios dominios.txt] [--timeout-ms 8000] [--concurrencia 3]

# Pruebas (offline; la comprobación se prueba con fetch mock inyectado):
node --test tools/patrulla-seca/patrulla.test.js
```

## Decisiones de la comprobación en red

- **Nunca por defecto**: sin `--comprobar-enlaces` no hay red. `--online`
  se rechaza siempre (también junto a `--comprobar-enlaces`): no es alias.
- **Solo HTTPS**: una URL `http:` (u otro esquema, inválida o sin URL) no se
  consulta; queda `no-comprobado` con su motivo.
- **Lista cerrada de dominios**: los hostnames de las URLs del propio
  catálogo analizado. `--dominios <archivo>` (arreglo JSON o un host por
  línea, `#` comenta) solo puede **restringirla más** (intersección),
  nunca ampliarla. Un host fuera de la lista no se consulta.
- **Redirects no seguidos** (`redirect: 'manual'`): un 3xx se reporta como
  `incierto` con su destino (`Location`) sin visitarlo, porque el destino
  podría salir de la lista cerrada. Es la opción segura; seguirlo exigiría
  revalidar esquema y dominio en cada salto.
- **Sin cookies**: no se envía cabecera `Cookie` (fetch de Node no las
  envía por defecto) y se pasa `credentials: 'omit'` y
  `referrerPolicy: 'no-referrer'`.
- **HEAD con fallback GET**: primero `HEAD`; si responde 405/501, un único
  `GET` cuyo cuerpo se cancela sin leerlo. Así se evita descargar páginas
  enteras y se cubren servidores que no soportan HEAD.
- **Timeout y concurrencia**: timeout por petición con `AbortController`
  (defecto 8 s; `--timeout-ms` acotado a 100..30000) y concurrencia baja
  (defecto 3; `--concurrencia` acotado a 1..5).
- **Clasificación prudente**: 2xx = `vivo`; 404/410 = `roto`;
  401/403/429/5xx/otro 4xx, 3xx, timeout o error de red = `incierto`
  (bloqueo o duda: nunca se afirma roto); no consultado = `no-comprobado`.
  Se distingue igual en el JSON (`enlacesComprobacion`) y en el resumen.
- **Probable offline**: `comprobarEnlaces(items, { fetchImpl, dominios,
  timeoutMs, concurrencia })` acepta un fetch inyectado; las pruebas usan
  mock y nunca tocan la red.

## Salida local e historial

- `--salida <ruta>` escribe el resumen (md o json). Si ya existe, **no se
  sobrescribe** sin `--sobrescribir` (escritura con flag `wx`).
- `--historial <ruta>` guarda un JSON `{version, dias: [...]}` con una
  entrada por día: `{fecha, primeraIncorporacion, totales, altas, bajas,
  cambios, …}` (y el resumen de la comprobación si la hubo). Día nuevo =
  append ordenado por fecha; mismo día ya registrado = error sin tocar el
  archivo, salvo `--sobrescribir`, que reemplaza solo ese día.
- `--fecha YYYY-MM-DD` fija el día (defecto: hoy en UTC).
- Ni `--salida` ni `--historial` pueden coincidir con `--antes`/`--despues`
  (ni entre sí): la patrulla nunca escribe sobre el catálogo ni sus
  snapshots. Las validaciones corren antes de cualquier comprobación en red.

## Garantías y límites

- `--offline` es el modo predeterminado; el único código de red es
  `comprobarEnlaces`, invocado solo con `--comprobar-enlaces`.
- Solo escribe en stdout, salvo `--salida`/`--historial` explícitos.
- Los fixtures (`fixture-a.json`, `fixture-b.json`, `estados-http.json`) son
  ejemplos ficticios que ejercitan cada caso: alta nueva, baja, cambio de
  condiciones, enlace roto (mock 404), tarjeta añadida, México no verificado
  y gratis → pago.
- La detección por texto es heurística y la comprobación en red es una foto
  del momento (un 403 puede ser un bot-block, no un enlace muerto; por eso
  es `incierto`): un resumen de patrulla es un aviso para revisar en la
  fuente oficial, no una verificación definitiva.
- Esto **no** sustituye ni modifica la patrulla/automatización activa, ni
  publica nada en el sitio.
