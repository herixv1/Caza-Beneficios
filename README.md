# Corevia

**«Del conocimiento a las oportunidades»**

Corevia es la evolución (versión 2, en desarrollo) del Centro de Beneficios
Gratuitos: un catálogo público y open source de beneficios gratuitos
verificados en fuentes oficiales, pensado para estudiantes y desarrolladores
en México. Reúne suscripciones y créditos gratuitos, certificaciones online,
pasantías y cursos MOOC del TecNM con crédito complementario.

Cada beneficio se clasifica por valor real tras condiciones (**S / A / B / C**),
indica qué puedes hacer con él, sus límites honestos, alertas (tarjeta,
renovación automática, verificación de estudiante, región) y enlace oficial.

> **Estado:** la producción actual es la versión 1.0, «Caza Beneficios».
> Corevia V2 está en desarrollo en la rama `redesign-v2`, pendiente de
> autorización para publicarse. Nada de lo descrito como «planeado» en este
> documento está en producción todavía.

## Demo en producción (v1.0)

- Sitio: <https://caza-beneficios.pages.dev/>
- Repositorio: <https://github.com/herixv1/Caza-Beneficios>

La demo anterior corresponde a Caza Beneficios (v1.0), no a Corevia V2.

## Secciones del catálogo

- **Suscripciones** — APIs y tokens de IA gratis, créditos, GPU/cómputo,
  nube, bases de datos, dominios, hosting, software y licencias de estudiante.
- **Certificaciones online** — certificaciones gratuitas o con voucher o
  descuento de estudiante.
- **Pasantías** — prácticas e internships accesibles desde México, remotos y
  open source.
- **MOOC TecNM** — reglas del crédito complementario y cursos afines a
  Ingeniería en Sistemas Computacionales.

## Funcionalidades (producción v1.0)

- Buscador en tiempo real y filtros por nivel y categoría.
- Contadores dinámicos y beneficios próximos a vencer.
- Favoritos y canjeados guardados solo en tu navegador (`localStorage`).
- Modo claro y oscuro, diseño responsive móvil primero.
- PWA instalable en celulares.
- Datos separados de la interfaz en `public/beneficios.json`, cargados con
  `fetch`. Sin frameworks ni paso de compilación.

## Producción vs. desarrollo V2

| | Producción (v1.0) | Desarrollo (V2 Corevia) |
|---|---|---|
| Nombre | Caza Beneficios | Corevia |
| Estado | Publicado en Cloudflare Pages | En curso, rama `redesign-v2`, pendiente de autorización |
| Datos | `public/beneficios.json` en `main` | Mismo esquema público; sin datos personales |
| Publicación | Automática tras cada commit válido a `main` | No se publica hasta autorizarlo |

### Fases planeadas de la V2 (no implementadas salvo indicación contraria)

El alcance exacto de cada fase se confirma antes de implementarla; esta lista
es una propuesta de orden de trabajo, no un compromiso de fechas:

- **2.1 — Identidad y rediseño visual:** nombre Corevia, eslogan y nueva
  presentación del catálogo, conservando el esquema de datos público.
- **2.2 — Experiencia de exploración:** mejoras de búsqueda, filtros y vista
  de detalle de cada beneficio.
- **2.3 — Datos en el dispositivo:** favoritos, canjeados y, si se aprueba,
  un perfil local y seguimiento de postulaciones, siempre solo en el
  navegador del visitante.
- **2.4 — Pruebas y publicación:** verificación en móvil y escritorio según
  [docs/pruebas.md](docs/pruebas.md) y publicación solo con autorización
  explícita.

## Instalación y desarrollo local

No requiere dependencias ni compilación. Solo necesitas servir la carpeta
`public/` con cualquier servidor estático:

```bash
git clone https://github.com/herixv1/Caza-Beneficios.git
cd Caza-Beneficios
python3 -m http.server 8000 --directory public
# Abre http://localhost:8000
```

> Abrir `index.html` directamente como archivo no funciona porque el
> navegador bloquea el `fetch` de `beneficios.json` por CORS; usa el servidor
> local de arriba.

## Uso

1. Abre el sitio (demo en producción o servidor local).
2. Elige una sección: Suscripciones, Certificaciones, Pasantías o MOOC TecNM.
3. Busca por texto o filtra por nivel (S/A/B/C) y categoría.
4. Revisa en cada tarjeta el beneficio, las alertas y el límite honesto
   («No rinde para:») antes de canjear.
5. Abre el enlace oficial del proveedor para canjear; el sitio nunca pide
   credenciales ni registra cuentas por ti.
6. Marca favoritos o canjeados: quedan guardados solo en tu navegador.

## Pruebas

Los pasos reproducibles de verificación (búsqueda, filtros, favoritos, PWA,
actualización de datos, tema, detalle y postulaciones) están en
[docs/pruebas.md](docs/pruebas.md), con resultado esperado y estado de
verificación honesto: lo no ejecutado se marca «pendiente».

## Actualización de datos

El catálogo se actualiza tras verificar cada beneficio en la fuente oficial
del proveedor. Solo se modifica `public/beneficios.json`; el HTML, CSS y
JavaScript no cambian en las actualizaciones de datos. Si una actualización
falla la validación, se conserva la última versión válida publicada. El
detalle de reglas está en [docs/arquitectura.md](docs/arquitectura.md).

El JSON público se genera con una lista explícita de campos permitidos y no
contiene datos personales, credenciales ni información privada de ningún
usuario. Los favoritos y canjeados de cada visitante viven únicamente en su
navegador.

## Estructura

```
public/
  index.html              Interfaz (sin datos incrustados)
  styles.css              Estilos, temas claro/oscuro
  app.js                  Lógica: fetch, filtros, buscador, favoritos
  beneficios.json         Datos públicos (único archivo que se actualiza)
  sw.js                   Service worker (PWA)
  assets/
    icon.svg
    manifest.webmanifest
docs/
  arquitectura.md         Flujo de datos, esquema y validación
  bitacora.md             Decisiones y evolución del proyecto
  pruebas.md              Pasos reproducibles de verificación
  portafolio.md           Caso de estudio para portafolio ISC
  capturas/               Capturas de pantalla (generadas por otro proceso)
README.md
CONTRIBUTING.md
CHANGELOG.md
LICENSE
```

## Documentación

- [Arquitectura](docs/arquitectura.md) — flujo Muse/patrullas → validación →
  GitHub → Cloudflare Pages → navegador, esquema del JSON y recuperación.
- [Bitácora](docs/bitacora.md) — evolución, decisiones, errores y aprendizajes.
- [Pruebas](docs/pruebas.md) — verificación reproducible en móvil y escritorio.
- [Portafolio](docs/portafolio.md) — caso de estudio breve para entrevistas.
- [Contribuir](CONTRIBUTING.md) — cómo proponer beneficios y cambios.
- [Changelog](CHANGELOG.md) — historial de versiones.

## Contribuir

¿Conoces un beneficio gratuito verificado o detectaste un enlace vencido?
Revisa la [guía de contribuciones](CONTRIBUTING.md).

## Licencia

[MIT](LICENSE) © 2026 herixv1
