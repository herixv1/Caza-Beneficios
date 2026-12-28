# Centro de Beneficios Gratuitos

Catálogo público y open source de beneficios gratuitos verificados en fuentes
oficiales, pensado para estudiantes y desarrolladores en México: suscripciones
y créditos gratuitos, certificaciones online, pasantías y cursos MOOC del
TecNM con crédito complementario.

Cada beneficio se clasifica por valor real tras condiciones (**S / A / B / C**),
indica qué puedes hacer con él, sus límites honestos, alertas (tarjeta,
renovación automática, verificación de estudiante, región) y enlace oficial.

## Secciones

- **Suscripciones** — APIs y tokens de IA gratis, créditos, GPU/cómputo,
  nube, bases de datos, dominios, hosting, software y licencias de estudiante.
- **Certificaciones online** — certificaciones gratuitas o con voucher/descuento
  de estudiante (AWS, Oracle, MongoDB, Cisco, Microsoft, GitHub…).
- **Pasantías** — prácticas e internships accesibles desde México, remotos y
  open source pagados.
- **MOOC TecNM** — reglas del crédito complementario y cursos afines a
  Ingeniería en Sistemas Computacionales.

## Funcionalidades

- Buscador en tiempo real y filtros por nivel y categoría.
- Contadores dinámicos y beneficios próximos a vencer.
- Favoritos y canjeados guardados solo en tu navegador (`localStorage`).
- Modo claro y oscuro, diseño responsive móvil primero.
- PWA instalable en celulares.
- Datos separados de la interfaz en `public/beneficios.json`, cargados con
  `fetch`. Sin frameworks ni paso de compilación.

## Estructura

```
public/
  index.html              Interfaz (sin datos incrustados)
  styles.css              Estilos, temas claro/oscuro
  app.js                  Lógica: fetch, filtros, buscador, favoritos
  beneficios.json         Datos públicos (único archivo que se actualiza a diario)
  sw.js                   Service worker (PWA)
  assets/
    icon.svg
    manifest.webmanifest
README.md
CONTRIBUTING.md
LICENSE
```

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

## Despliegue en Cloudflare Pages

1. En Cloudflare Pages, crea un proyecto conectado a este repositorio.
2. Framework preset: **None**.
3. Build command: *(vacío)*.
4. Build output directory: **`public`**.
5. Cada commit a `main` redespliega automáticamente.

También funciona en cualquier hosting estático (GitHub Pages, Netlify, Vercel)
sirviendo la carpeta `public/`.

## Actualización de datos

El catálogo se actualiza a diario tras verificar cada beneficio en la fuente
oficial del proveedor. Solo se modifica `public/beneficios.json`; el HTML, CSS
y JavaScript no cambian en las actualizaciones diarias. Si una actualización
falla la validación, se conserva la última versión válida publicada.

El JSON público se genera con una lista explícita de campos permitidos y no
contiene datos personales, credenciales ni información privada de ningún
usuario. Los favoritos y canjeados de cada visitante viven únicamente en su
navegador.

## Contribuir

¿Conoces un beneficio gratuito verificado o detectaste un enlace vencido?
Revisa la [guía de contribuciones](CONTRIBUTING.md).

## Licencia

[MIT](LICENSE) © 2026 herixv1
