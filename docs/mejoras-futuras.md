# Mejoras futuras de Corevia — investigación y hoja de ruta

Fecha: 2026-12-28. Complementa a `auditoria.md`: aquello es lo que hay que arreglar;
esto es hacia dónde crecer. Las plataformas comparadas se verificaron en web ese día y
se citan las fuentes; lo que no se pudo verificar en fuente oficial se marca como
pendiente para patrullas, sin inventar.

## 1. Plataformas similares: qué hacen y qué aprender

| Plataforma | Qué es (verificado) | Qué hace mejor que Corevia hoy | Qué NO copiar |
|---|---|---|---|
| **GitHub Student Developer Pack** | Paquete oficial para estudiantes verificados: GitHub Pro y Copilot Student mientras seas estudiante, más ofertas de socios (Azure $100 sin tarjeta, JetBrains, dominios, Heroku, 1Password 2 años, DataCamp 3 meses…). Las ofertas se presentan también como «Experiences», paquetes curados por objetivo. Fuente: <https://education.github.com/pack> | Curación por objetivo («Experiences») en vez de lista plana; verificación de estudiante una sola vez que desbloquea todo; cada oferta con su condición junto al botón de canje. | Depender de socios: las ofertas cambian sin aviso y el catálogo no es auditable por terceros. Corevia ya enlaza el Pack como un beneficio más; no debe convertirse en un clon. |
| **roadmap.sh** | Mapas de aprendizaje por rol y por habilidad, curados por la comunidad, con nodos clicables que enlazan recursos, seguimiento de progreso con cuenta y roadmaps personalizados. Fuente: <https://roadmap.sh/about> | Convertir una lista en **ruta con progreso**: el usuario sabe qué sigue y cuánto lleva. Es la referencia para las «rutas» de Corevia (fase 2.2). | Su contenido no permite redistribución según su propia página About: enlazar sí, copiar el contenido no. Y exige cuenta para progreso; Corevia puede hacerlo local. |
| **free-for-dev** | Lista comunitaria enorme de servicios con nivel gratuito para desarrolladores (SaaS/PaaS/IaaS), mantenida por PRs en GitHub, con sitio en free-for.dev. Criterio de entrada estricto: nivel gratuito real, no prueba; si es por tiempo, al menos un año. | Escala y criterio de admisión explícito y público; categorías muy granulares de infraestructura. | Es un README gigante sin verificación por fecha, sin contexto de país, sin alertas de tarjeta/renovación y sin valor práctico («qué puedes hacer con esto»). Además el repositorio no declara licencia clara para republicar la lista entera: usarla como fuente de descubrimiento para patrullas, verificando cada alta en la fuente oficial, nunca copiarla. |
| **Student Beans** | Plataforma de descuentos para estudiantes con verificación propia, presente en México (marcas de consumo, comida, tecnología); el estudiante se registra, verifica una vez y canjea códigos o muestra su ID digital. Fuente: <https://www.studentbeans.com/mx/how-it-works> | Verificación reutilizable y presencia en consumo cotidiano en México, no solo dev. Muestra que hay demanda estudiantil MX más allá de APIs. | Modelo comercial de códigos/cupones con marcas: Corevia no tiene acuerdos ni debe prometer códigos; sí puede **catalogar** que una marca da descuento vía Student Beans/UNiDAYS, verificado en la página oficial de la marca. |
| **UNiDAYS** (mencionado en fuentes secundarias MX para tiendas como Samsung) | Red de verificación estudiantil usada por marcas en México. No verificado aquí en fuente oficial propia. | — | Pendiente de verificar en patrulla antes de catalogar nada que dependa de él. |

Patrón común de los que funcionan: **una identidad/verificación reutilizable**
(GitHub, Student Beans), **curación por objetivo** (Experiences, roadmaps) y
**progreso visible** (roadmap.sh). Corevia no puede ni debe pedir cuentas, pero puede
replicar las tres ideas en local: perfil en el navegador, rutas por objetivo y progreso
sin servidor.

## 2. Diferenciadores originales de Corevia (a proteger)

Ninguna de las plataformas anteriores combina esto; es el foso del proyecto y cada
mejora debe reforzarlo, no diluirlo:

1. **México primero.** «Canjeable desde México» comprobado o marcado «México no
   confirmado» (hoy ~44 registros lo advierten). Las listas globales no hacen esto.
2. **Valor real tras condiciones (S/A/B/C)**, no precio de marketing: tarjeta,
   renovación con cobro, verificación y región bajan el nivel.
3. **Alertas honestas junto a la oferta**: tarjeta requerida, renovación automática,
   «no verificado». Student Beans/GitHub muestran la oferta; Corevia muestra la letra
   pequeña.
4. **«Qué puedes hacer con esto» + «No rinde para»** en cada tarjeta: uso práctico y
   límite honesto. Es lo que convierte un catálogo en consejo.
5. **Contexto TecNM Mexicali e ISC**: MOOC con crédito complementario, reglas,
   contactos del campus y pasantías cercanas (Mexicali/Tijuana/remoto). Nadie más
   cataloga para ese estudiante concreto.
6. **Sin cuenta y sin rastreo**: favoritos, canjeados y (futuro) perfil viven en el
   navegador; datos públicos sin datos personales por diseño del publicador.
7. **Abierto y auditable**: JSON público con fecha de verificación por registro y
   enlace oficial; cualquiera puede comprobar una ficha en un clic.

## 3. Hoja de ruta priorizada (fases 2.1–2.4)

Utilidad/dificultad/costo en escala baja-media-alta. «Costo» es dinero y mantenimiento
recurrente, no solo horas de construcción. Todo lo de perfil/progreso se diseña
**local primero** (sin cuentas ni backend) para no romper el diferenciador 6.

### Fase 2.1 — Confianza y datos (antes que funciones nuevas)

| Mejora | Utilidad | Dificultad | Costo | Nota |
|---|---|---|---|---|
| Fecha de vencimiento estructurada (`vence_el` con hora/zona) + retiro/archivo automático de vencidos | Alta | Media | Bajo | Cierra F1 y los 3 vencidos diarios; prerrequisito del calendario 2.2. |
| Campos booleanos de condiciones (`requiere_tarjeta`, `renovacion_automatica`, `solo_estudiantes`, `mexico_confirmado`) y chips/filtros sobre ellos | Alta | Media | Bajo | Sustituye regex frágiles (F7/Q4); es el diferenciador 3 hecho dato. |
| Completar certificaciones y pasantías (`verificado`, `plazo`, `usos`, `limite`) y slugs únicos globales | Alta | Media (patrulla) | Bajo | Cierra Q1 y las colisiones de slug; sin esto «verificado» es eslogan. |
| Categorías normalizadas con lista cerrada | Media | Baja | Bajo | Arregla el filtro (GPU ×3 variantes). |
| Chequeo de enlaces del 100 % con clasificación 200/403-bot/404/genérico + `url_verificada_el` | Alta | Media | Bajo | La muestra de auditoría halló 0×404 pero 4×403 y destinos genéricos. |
| Guardas de publicación ampliadas + `schema_version` + validador público en CI | Media | Media | Bajo | Cierra U2–U4. |
| «Qué cambió hoy» (diff de datos visible) | Media | Baja | Bajo | Da razón para volver a diario; sale gratis del diff del JSON. |

### Fase 2.2 — Personalización local y rutas

| Mejora | Utilidad | Dificultad | Costo | Nota |
|---|---|---|---|---|
| Perfil local (carrera, semestre, intereses, ¿tienes tarjeta?, ¿correo institucional?) que reordena y filtra | Alta | Media | Bajo | La «verificación reutilizable» de GitHub/Student Beans, sin cuenta: responder una vez, ver solo lo canjeable. |
| Calendario de vencimientos: vista por fecha + exportar `.ics` de favoritos/por vencer | Alta | Baja-Media | Bajo | Necesita `vence_el` (2.1). Recordatorio sin servidor: el calendario del usuario avisa. |
| Rutas por objetivo («publica tu primer proyecto», «prepárate para residencia», «IA sin pagar») que encadenan beneficios+certificaciones+MOOC con progreso local | Alta | Media-Alta (contenido) | Bajo | La lección de roadmap.sh/Experiences aplicada al catálogo propio. Empezar con 3 rutas curadas a mano. |
| Comparador lado a lado (2–3 beneficios: valor, condiciones, plazo, nivel) | Media | Baja | Bajo | Útil en categorías repetidas (API IA ×19, bases de datos ×13). |
| Exportar/importar favoritos y canjeados (JSON) | Media | Baja | Bajo | Sin cuentas, el usuario es dueño de su estado y puede cambiar de dispositivo. |

### Fase 2.3 — Contexto ISC Mexicali

| Mejora | Utilidad | Dificultad | Costo | Nota |
|---|---|---|---|---|
| Retícula ISC interactiva: materias por semestre enlazadas a beneficios/MOOC/certificaciones que ayudan en cada una | Alta (para su público) | Alta (contenido + mantenerla al día) | Bajo | Diferenciador 5 en estado puro. Requiere la retícula oficial vigente verificada; ver §4. |
| Calculadora de crédito complementario (horas MOOC → créditos, qué falta de los 5) con progreso local | Alta | Baja | Bajo | Las reglas ya están en datos; falta la herramienta. |
| Radar laboral Mexicali/Tijuana/remoto: pasantías con fecha límite, modalidad y requisitos estructurados, ordenadas por cercanía y cierre | Alta | Media-Alta (patrulla continua) | Medio (mantenimiento) | Hoy las 30 pasantías no tienen plazo: sin fechas, el radar miente. Primero datos, luego vista. |
| Fichas de residencia profesional y modelo dual (requisitos, contactos, calendario) enlazadas desde pasantías | Media-Alta | Media | Bajo | Verificado que existen en el campus (§4); falta curar el contenido. |

### Fase 2.4 — Escala y comunidad (solo si 2.1–2.3 están sólidos)

| Mejora | Utilidad | Dificultad | Costo | Nota |
|---|---|---|---|---|
| Stack builder: «quiero construir X» → combinación gratuita coherente (hosting+BD+auth+IA) con límites sumados | Alta | Alta | Medio | Es la evolución natural del comparador; necesita datos de límites estructurados, no texto. |
| Alertas opt-in sin cuenta (RSS/Atom de novedades y por-vencer; web push solo si hay demanda) | Media | Media | Bajo-Medio | RSS primero: cero infraestructura y cero datos personales. |
| Contribuciones con plantilla (issue/PR con fuente oficial, condiciones, fecha) + validador en CI | Media | Media | Bajo | El modelo free-for-dev, pero con verificación y licencia clara (MIT ya declarada). |
| Otras carreras/campus TecNM (plantilla de retícula y MOOC por carrera) | Media | Alta | Medio | Solo tras probar que la retícula ISC se usa; si no, es contenido que caduca. |
| Cuentas/sincronización entre dispositivos | Media | Alta | Alto (backend, privacidad, soporte) | **No recomendado** salvo demanda probada: rompe el diferenciador 6 y crea obligaciones de datos personales. Export/import (2.2) cubre el 80 %. |

## 4. Oportunidades ISC Mexicali: verificado vs pendiente

**Verificado en fuente oficial del campus (mexicali.tecnm.mx) el 2026-12-28:**

- La carrera de Ingeniería en Sistemas Computacionales tiene página oficial con
  especialidad en **Desarrollo de Aplicaciones Móviles**, ofrecida en modalidad
  presencial y **modalidad dual** (el estudiante concluye insertado en una empresa del
  sector participando en un proyecto real) y plan curricular descargable en PDF:
  <https://mexicali.tecnm.mx/carreras/ingenieria-sistemas-computacionales>
- Existe página oficial de **Residencia Profesional** del campus:
  <https://mexicali.tecnm.mx/departamentos/Residencia/residencias.html>
- El directorio oficial publica los contactos de Coordinación de Ing. Sistemas
  Computacionales y del área de Prácticas y Promoción Profesional:
  <https://mexicali.tecnm.mx/directorio> (los correos ya están en la sección MOOC;
  no se repiten aquí).

**Pendiente para patrullas (no verificado, no publicar como hecho):**

- Convocatorias vigentes con fechas para ISC (dual, residencia, servicio social,
  becas, movilidad) y empresas participantes del modelo dual en Mexicali.
- Bolsa de trabajo oficial del campus Mexicali con vacantes para ISC (la búsqueda solo
  encontró bolsas de otros campus TecNM; no asumir que Mexicali tiene la suya).
- Retícula oficial vigente de ISC en formato reutilizable para la fase 2.3 (confirmar
  versión y especialidad antes de construir sobre ella).
- Lista oficial de cursos MOOC válidos por carrera en Mexicali (el propio aviso de la
  sección MOOC ya dice que no se publica: seguir derivando a Desarrollo Académico /
  Coordinación hasta que exista).
- Descuentos estudiantiles MX vía Student Beans/UNiDAYS relevantes para ISC,
  verificados en la página oficial de cada marca antes de catalogarlos.

## 5. Orden sugerido de ejecución

1. **2.1 completa** — sin datos estructurados, todo lo demás hereda los errores de la
   auditoría (fechas, regex, fichas sin verificar).
2. **Perfil local + calendario** (2.2) — el mayor salto de utilidad por esfuerzo, y
   refuerza los diferenciadores 1, 3 y 6.
3. **Rutas curadas + calculadora de crédito** (2.2/2.3) — contenido propio que nadie
   más tiene para este estudiante.
4. **Radar laboral con fechas** y **retícula** (2.3) cuando la patrulla pueda mantener
   los datos frescos; una retícula o un radar desactualizados dañan más que su ausencia.
5. **Stack builder y comunidad** (2.4) solo con lo anterior estable.
