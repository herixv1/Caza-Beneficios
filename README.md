# Centro de Beneficios Gratuitos — versión web pública

Sitio estático (HTML/CSS/JS vanilla, sin build) con beneficios gratuitos
verificados en fuente oficial y canjeables desde México:

- **Suscripciones**: créditos y tiers gratuitos de IA, nube, GPU, bases de
  datos, hosting, software de estudiante, juegos y más.
- **Certificaciones online**: exámenes gratis o con descuento verificable.
- **Pasantías**: prácticas e internships accesibles desde México.
- **MOOC TecNM**: cursos del Tecnológico Nacional de México y reglas del
  crédito complementario.

Cada tarjeta clasifica el beneficio en nivel **S/A/B/C** según su valor real
tras condiciones, e incluye usos prácticos («Qué puedes hacer con esto»),
límites honestos, alertas (tarjeta, renovación automática, región) y enlace
oficial. Lo no confirmado se marca «no verificado».

## Estructura

```
public/
  index.html            Interfaz (sin datos incrustados)
  styles.css            Estilos, modo claro/oscuro, responsive
  app.js                Lógica: fetch, buscador, filtros, favoritos
  beneficios.json       Datos públicos (único archivo que se actualiza)
  sw.js                 Service worker (PWA)
  assets/
    icon.svg
    manifest.webmanifest
README.md
```

## Despliegue en Cloudflare Pages

1. Conecta el repositorio en Cloudflare Pages.
2. Framework preset: **None**. Build command: vacío.
3. **Build output directory: `public`**.
4. Cada commit a `main` redespliega automáticamente; los despliegues
   anteriores quedan disponibles para revertir.

## Actualización de datos

Las patrullas de investigación actualizan el catálogo y regeneran
`public/beneficios.json` con una lista explícita de campos públicos
(nombre, proveedor, categoría, beneficio, valor, plazo, enlace oficial,
verificación, alertas, nivel, estado, usos y límite). Solo se modifica ese
archivo; HTML, CSS y JS no cambian en el ciclo diario. Si la validación
falla o el catálogo pierde más del 20% de registros, no se publica y se
conserva la última versión válida.

## Privacidad

La versión pública es independiente de cualquier cuenta personal: no
contiene datos personales, suscripciones contratadas, fechas de cobro,
credenciales ni registros privados. Favoritos y canjeados se guardan solo
en el `localStorage` del navegador de cada visitante.
