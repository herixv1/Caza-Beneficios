# Arquitectura de Corevia

Corevia (v2, en desarrollo) y su antecesor en producción, Caza Beneficios
(v1.0), comparten la misma arquitectura base: un sitio estático sin
frameworks ni paso de compilación, con los datos separados de la interfaz en
un único JSON público. No hay backend propio ni cuentas de usuario.

## Flujo general

```mermaid
flowchart TD
    A["Muse / patrullas de búsqueda<br/>(revisión en fuentes oficiales)"] --> B["Validación<br/>allowlist de campos, deduplicación,<br/>guarda de caída, sin datos personales"]
    B -->|"si falla: no se publica,<br/>queda la última versión válida"| B
    B -->|"si pasa"| C["GitHub<br/>herixv1/Caza-Beneficios<br/>public/beneficios.json"]
    C --> D["Cloudflare Pages<br/>output directory: public"]
    D --> E["Navegador del visitante<br/>index.html + app.js hacen fetch<br/>de beneficios.json"]
    E --> F["localStorage del dispositivo<br/>favoritos, canjeados, tema<br/>(perfil futuro, si se aprueba)"]
```

1. **Descubrimiento y verificación.** Las patrullas (asistidas por Muse)
   buscan beneficios y los confirman en la página oficial de cada proveedor.
   Lo que no se puede confirmar se marca «no verificado» o no se publica.
2. **Validación.** Antes de publicar, el JSON candidato pasa las reglas de la
   sección «Reglas de validación». Si algo falla, no se sube nada y el sitio
   sigue sirviendo la última versión válida.
3. **Publicación en GitHub.** El único archivo que cambia en las
   actualizaciones de datos es `public/beneficios.json` en el repositorio
   `herixv1/Caza-Beneficios`.
4. **Despliegue.** Cloudflare Pages detecta el commit y redespliega el sitio
   estático sirviendo la carpeta `public/`.
5. **Navegador.** `app.js` carga `beneficios.json` con `fetch`
   (`cache: 'no-cache'`), renderiza tarjetas, buscador y filtros. Los datos
   personales del visitante nunca salen de su dispositivo.

## Esquema real del JSON público

Verificado contra `site/public/beneficios.json` el 2026-12-28 (producción
v1.0, 229 registros: 164 suscripciones, 35 certificaciones, 30 pasantías,
más el bloque MOOC).

Estructura de nivel superior:

| Clave | Tipo | Descripción |
|---|---|---|
| `actualizado` | string (ISO 8601 con zona) | Fecha/hora de la última actualización publicada |
| `pais` | string | País de referencia del catálogo (`"México"`) |
| `suscripciones` | array | Beneficios de suscripciones/créditos |
| `certificaciones` | array | Certificaciones online |
| `pasantias` | array | Pasantías e internships |
| `mooc` | objeto | Bloque MOOC TecNM: `plataforma`, `url`, `catalogo`, `ayuda`, `reglas`, `aviso`, `contactos`, `cursos`, `proceso` |

Cada registro de las secciones tipo array usa un subconjunto de los 14 campos
permitidos (ver allowlist abajo). En la práctica: en `suscripciones` los 164
registros traen los 13 campos base y 104 incluyen además `limite`; en
`certificaciones` y `pasantias` varios campos opcionales pueden faltar
(p. ej. `valor_usd`, `plazo`, `verificado`, `alertas`, `usos`, `limite` no
están en todos los registros). El front-end debe tolerar campos ausentes.

Ejemplo público breve (registro ilustrativo con la forma real del esquema):

```json
{
  "actualizado": "2026-12-28T00:08:32-08:00",
  "pais": "México",
  "suscripciones": [
    {
      "nombre": "Ejemplo de beneficio",
      "proveedor": "Proveedor",
      "categoria": "Nube",
      "beneficio": "Qué se otorga, cuánto y por cuánto tiempo",
      "valor_usd": 100,
      "plazo": "12 meses",
      "url": "https://ejemplo.com/oferta-oficial",
      "verificado": "2026-12-27",
      "alertas": "Sin tarjeta; requiere verificación de estudiante",
      "nivel": "S",
      "estado": "destacado",
      "slug": "ejemplo-de-beneficio",
      "usos": ["Uso práctico 1", "Uso práctico 2"],
      "limite": "No rinde para: caso en el que no conviene"
    }
  ],
  "certificaciones": [],
  "pasantias": [],
  "mooc": { "plataforma": "MOOC TecNM", "reglas": [], "cursos": [] }
}
```

Valores observados en producción:

- `nivel`: `"S"`, `"A"`, `"B"` o `"C"` (valor real tras condiciones).
- `estado`: `"hoy"`, `"destacado"`, `"por_vencer"` o `"permanente"`.
- `valor_usd`: número, o el texto `"no verificado"` cuando no hay cifra
  confirmada en la fuente oficial.
- `verificado`: fecha `AAAA-MM-DD` de la comprobación en la fuente oficial.
- `slug`: identificador único del registro dentro de su sección.

## Reglas de validación

Ninguna actualización se publica si no pasa todas estas reglas:

1. **Allowlist de 14 campos.** Cada registro solo puede contener estos
   campos, ni uno más:
   `nombre`, `proveedor`, `categoria`, `beneficio`, `valor_usd`, `plazo`,
   `url`, `verificado`, `alertas`, `nivel`, `estado`, `slug`, `usos`,
   `limite`. Cualquier campo fuera de la lista (o cualquier clave de nivel
   superior distinta de `actualizado`, `pais`, `suscripciones`,
   `certificaciones`, `pasantias`, `mooc`) detiene la publicación.
2. **Guarda de caída mayor al 20 %.** Si el número total de registros del
   JSON candidato cae más de un 20 % respecto a la versión publicada, se
   asume un error de generación y no se publica. Esto protege contra
   truncados o patrullas incompletas que borrarían el catálogo.
3. **Deduplicación por `slug`/sección.** No puede haber dos registros con el
   mismo `slug` dentro de la misma sección. Ante un duplicado, se conserva
   el verificado más recientemente y se descarta el otro antes de publicar.
4. **Exclusión de datos personales.** La sección privada de «ya canjeados»
   (qué suscripciones tiene activas una persona, fechas de cobro,
   recordatorios) nunca entra al JSON público, igual que correos personales,
   credenciales, tokens o cualquier dato privado. La allowlist es la barrera
   mecánica; esta regla es la de criterio: aunque un dato cupiera en un campo
   permitido, si es personal no se publica.
5. **Fuente oficial.** Cada `url` debe ser la página oficial del proveedor;
   sin enlaces de afiliado ni de referido.

Si la validación falla, se conserva y se sigue sirviendo la última versión
válida; el fallo se registra en la [bitácora](bitacora.md).

## Datos en el dispositivo

No hay cuentas ni servidor que reciba datos del visitante. Todo lo personal
vive en `localStorage` del navegador (claves reales de la v1.0):

| Clave | Contenido |
|---|---|
| `cbg-favoritos` | Conjunto de `slug` marcados como favoritos |
| `cbg-canjeados` | Conjunto de `slug` marcados como canjeados por el visitante |
| `cbg-tema` | Preferencia de tema claro/oscuro |

En la V2 se planea (fase 2.3, pendiente de aprobación) un **perfil local**
opcional —por ejemplo carrera, intereses y seguimiento de postulaciones—
guardado con el mismo principio: solo en el dispositivo, sin envío a ningún
servidor, y borrable por el propio visitante limpiando los datos del sitio.
Mientras no se apruebe e implemente, no existe tal perfil.

El service worker (`sw.js`) y el manifest (`assets/manifest.webmanifest`)
permiten instalar el sitio como PWA; el `fetch` de `beneficios.json` usa
`cache: 'no-cache'` para recoger datos frescos cuando hay conexión.

## Diagnóstico y recuperación de un despliegue fallido

### Síntoma: el sitio responde 404 tras desplegar

Causa ya vivida en este proyecto (2026-12-27): Cloudflare Pages servía la
raíz del repositorio en vez de la carpeta del sitio. Como `index.html` vive
en `public/`, la raíz no tiene página de entrada y todo responde 404.

Corrección: en el proyecto de Cloudflare Pages, configurar

- Framework preset: **None**
- Build command: *(vacío)*
- **Build output directory: `public`**

y redesplegar. Ver la entrada correspondiente en la [bitacora](bitacora.md).

### Otros diagnósticos rápidos

- **Página carga pero sin tarjetas:** revisar que `public/beneficios.json`
  sea JSON válido y que el `fetch` no devuelva 404 (ruta o output directory
  incorrectos) en la pestaña de red del navegador.
- **Datos viejos tras una actualización:** confirmar que el commit llegó a la
  rama que despliega Cloudflare y que el despliegue terminó; luego recargar
  sin caché. Si el commit no existe, la validación pudo haber detenido la
  publicación (p. ej. guarda de caída >20 %).
- **Despliegue en error en Cloudflare:** abrir el registro del despliegue; al
  no haber paso de compilación, los fallos suelen ser de configuración
  (output directory) o de conexión con el repositorio.

### Recuperación (rollback)

- **En Cloudflare Pages:** en el historial de despliegues del proyecto,
  reactivar («rollback») el último despliegue que funcionaba. Es la vía más
  rápida y no toca el repositorio.
- **En Git:** revertir el commit problemático (`git revert <commit>`) y subir
  la reversión; Cloudflare redesplegará automáticamente la versión anterior.
  Preferir `revert` sobre reescribir historia para conservar el rastro en la
  bitácora.
- **Última versión válida:** por diseño, si una actualización de datos no
  pasa la validación nunca llega a GitHub, así que producción siempre sirve
  la última versión válida conocida. Ante cualquier duda, esa es la versión
  a la que se regresa.
