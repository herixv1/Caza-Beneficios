# Guía de contribuciones

Gracias por querer mejorar el Centro de Beneficios Gratuitos. Este proyecto es
open source bajo licencia MIT.

## Qué puedes aportar

- **Beneficios nuevos** gratuitos verificados en la fuente oficial del
  proveedor (APIs, créditos, nube, GPU, software, licencias de estudiante…).
- **Certificaciones online** gratuitas o con voucher/descuento de estudiante.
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
   pull requests.
4. **Sin afiliados ni spam.** Los enlaces deben ser los oficiales, sin códigos
   de referido.

## Cómo proponer un beneficio

Abre un issue o pull request con:

- Nombre y proveedor.
- Beneficio exacto (qué dan, cuánto, por cuánto tiempo).
- Condiciones de canje y alertas (tarjeta, renovación, estudiante, región).
- Enlace oficial exacto y fecha en que lo verificaste.
- Nivel sugerido S/A/B/C y 2–4 usos prácticos («qué puedes hacer con esto»).

Si editas `public/beneficios.json` directamente, respeta el esquema existente
y la lista de campos permitidos; no agregues campos nuevos sin discutirlo en
un issue.

## Cambios de código

- La web es HTML/CSS/JS vanilla sin compilación; mantén esa simplicidad.
- Prueba en móvil y escritorio, en modo claro y oscuro.
- No incrustes datos del catálogo en el HTML: todo viene de
  `public/beneficios.json` vía `fetch`.
- Los favoritos/canjeados se guardan solo en `localStorage` del visitante.

## Proceso

1. Haz fork del repositorio.
2. Crea una rama descriptiva (`beneficio/nombre`, `fix/descripcion`).
3. Envía el pull request explicando el cambio y la fuente oficial.
4. Los cambios de datos se revisan contra la fuente oficial antes de fusionar.

Al contribuir aceptas que tu aportación se publique bajo la licencia MIT del
proyecto.
