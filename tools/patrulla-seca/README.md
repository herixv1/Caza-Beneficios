# Patrulla en seco (dry-run, offline)

Herramienta local de Corevia 2.1 que compara dos snapshots del catálogo de
beneficios y resume qué cambió, **sin tocar nada**: no hace peticiones de
red, no publica, no modifica el catálogo y no altera las
tareas/automatizaciones activas. Sirve para ensayar la lógica de patrulla y
revisar cambios antes de decidir cualquier acción real.

## Qué detecta

- **Primera incorporación**: el snapshot anterior estaba vacío (o no existía)
  y el nuevo trae beneficios.
- **Altas y bajas** entre snapshots (clave estable: `slug`, si no `url`, si
  no el nombre normalizado).
- **Cambios de condiciones**: diff de `alertas`, `limite`, `plazo` y
  `beneficio` en beneficios que siguen presentes.
- **Enlaces rotos**: valida la sintaxis de la URL y contrasta contra un
  *mock* de estados HTTP inyectado (`{ url: codigo }`). Sin dato en el mock,
  el enlace queda como «no-comprobado-offline»: nunca se afirma que funcione
  sin evidencia.
- **«Requiere tarjeta»**: se deduce solo del texto (`alertas`/`beneficio`/
  `limite`); «sin tarjeta» gana sobre menciones ambiguas y, si no consta,
  el resultado es `null` (no se supone).
- **Disponibilidad en México**: solo se marca `confirmado` si el dato lo
  indica; en cualquier otro caso es `no-verificado`.
- **Cambio gratis → pago**: según el texto de beneficio/condiciones o un
  precio explícito mayor que cero.
- **Resumen diario** en Markdown (o JSON con `--formato json`).

## Cómo correr

Requiere Node >= 18. Sin dependencias.

```bash
# Con los fixtures de ejemplo incluidos (datos ficticios):
node tools/patrulla-seca/patrulla.js

# Con dos snapshots propios y un mock de estados HTTP:
node tools/patrulla-seca/patrulla.js \
  --antes fixture-a.json --despues fixture-b.json \
  --estados estados-http.json

# Guardar el resumen en un archivo (única escritura posible, explícita):
node tools/patrulla-seca/patrulla.js --salida resumen.md

# Pruebas:
node --test tools/patrulla-seca/patrulla.test.js
```

## Garantías y límites

- `--offline` es el modo predeterminado y el único: `--online` se rechaza
  con error. No hay código de red en este módulo.
- Solo escribe en stdout, salvo `--salida <archivo>` explícito.
- Los fixtures (`fixture-a.json`, `fixture-b.json`, `estados-http.json`) son
  ejemplos ficticios que ejercitan cada caso: alta nueva, baja, cambio de
  condiciones, enlace roto (mock 404), tarjeta añadida, México no verificado
  y gratis → pago.
- La detección por texto es heurística: un resumen de patrulla en seco es un
  aviso para revisar en la fuente oficial, no una verificación.
- Esto **no** sustituye ni modifica la patrulla/automatización activa, ni
  publica nada en el sitio.
