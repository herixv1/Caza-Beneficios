# Guía de contribuciones

Gracias por querer mejorar Corevia (antes Centro de Beneficios Gratuitos /
Caza Beneficios). Este proyecto es open source bajo licencia MIT.

> La producción actual es la v1.0 «Caza Beneficios» en
> <https://caza-beneficios.pages.dev/>. Corevia V2 está en desarrollo en la
> rama `redesign-v2` y no se publica sin autorización explícita del
> mantenedor. Indica en tu propuesta si el cambio apunta a producción o a V2.

## Qué puedes aportar

- **Beneficios nuevos** gratuitos verificados en la fuente oficial del
  proveedor (APIs, créditos, nube, GPU, software, licencias de estudiante…).
- **Certificaciones online** gratuitas o con voucher o descuento de estudiante.
- **Pasantías** accesibles desde México o remotas.
- Correcciones: enlaces caídos, beneficios vencidos, condiciones que cambiaron.
- Mejoras de interfaz, accesibilidad o rendimiento.

## Reglas de oro

1. **Solo fuentes oficiales.** Cada beneficio debe enlazar a la página oficial
   del proveedor donde se confirma. Nada de blogs, capturas o rumores sin
   verificar; si no se puede confirmar, se marca «no verificado» o no se
   publica.
2. **Valor real, no marketing.** La clasificación S/A/B/C refleja el valor
   después de condiciones: tarjeta requerida, renovación automática con
   cobro, verificación de identidad/estudiante, restricción de región y
   límites reales de uso.
3. **Sin datos personales.** Nunca incluyas correos personales, credenciales,
   tokens, fechas de cobro ni información privada en código, datos, issues o
   pull requests. El JSON público solo admite los 14 campos permitidos
   descritos en [docs/arquitectura.md](docs/arquitectura.md); la sección
   privada de «ya canjeados» de cualquier persona nunca se publica.
4. **Sin afiliados ni spam.** Los enlaces deben ser los oficiales, sin códigos
   de referido.
5. **Sin registros por terceros.** Nadie inicia sesión, se registra, paga, se
   suscribe ni canjea beneficios en nombre de otra persona como parte de una
   contribución.

## Cómo proponer un beneficio

Abre un issue o pull request con:

- Nombre y proveedor.
- Beneficio exacto (qué dan, cuánto, por cuánto tiempo).
- Condiciones de canje y alertas (tarjeta, renovación, estudiante, región).
- Enlace oficial exacto y fecha en que lo verificaste.
- Nivel sugerido S/A/B/C y 2–4 usos prácticos («qué puedes hacer con esto»),
  más un límite honesto («No rinde para:»).

Si editas `public/beneficios.json` directamente, respeta el esquema existente
y la lista de campos permitidos; no agregues campos nuevos sin discutirlo en
un issue. Ten en cuenta las guardas de validación: sin duplicados por
`slug`/sección y sin caídas bruscas del número de registros (ver
[docs/arquitectura.md](docs/arquitectura.md)).

## Cambios de código

- La web es HTML/CSS/JS vanilla sin compilación; mantén esa simplicidad.
- Prueba en móvil y escritorio, en modo claro y oscuro, siguiendo
  [docs/pruebas.md](docs/pruebas.md); marca como «pendiente» lo que no hayas
  ejecutado, no inventes resultados.
- No incrustes datos del catálogo en el HTML: todo viene de
  `public/beneficios.json` vía `fetch`.
- Los favoritos/canjeados (y cualquier perfil futuro) se guardan solo en
  `localStorage` del visitante; nunca se envían a un servidor.
- Documenta decisiones relevantes en [docs/bitacora.md](docs/bitacora.md)
  usando la plantilla al final de ese archivo.

## Proceso

1. Haz fork del repositorio.
2. Crea una rama descriptiva (`beneficio/nombre`, `fix/descripcion`).
3. Envía el pull request explicando el cambio y la fuente oficial.
4. Los cambios de datos se revisan contra la fuente oficial antes de fusionar.
5. La publicación en producción requiere autorización del mantenedor; un
   merge a una rama de desarrollo no equivale a publicar.

Al contribuir aceptas que tu aportación se publique bajo la licencia MIT del
proyecto.
