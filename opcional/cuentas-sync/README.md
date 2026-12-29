# Cuentas y sincronización en nube (opcional, DESACTIVADO)

Código preparatorio para una posible función futura de cuentas con
favoritos sincronizados entre dispositivos. **Nada de esta carpeta corre en
producción ni en la PWA actual**: `public/` no la carga, no hay backend
desplegado, no hay credenciales y no hay endpoints reales activos.

## Qué hay aquí

- `auth-provider.js` — Contrato de proveedor de autenticación estándar
  OIDC/OAuth2 (`ProveedorAuth`: iniciar/cerrar sesión, obtener sesión,
  verificar token) y un adaptador stub (`ProveedorOIDCStub`) que lanza
  «desactivado» si se usa sin configuración. Ni siquiera con configuración
  de ejemplo finge una sesión: sin backend no hay autenticación real.
  Los secretos (`client_secret`) se rechazan en el cliente.
- `sync.js` — Lógica pura y comprobable:
  - Bandera de activación `COREVIA_SYNC_ENABLED`, **false por defecto**
    (solo el valor exacto `"true"` la enciende) y guardas que lanzan
    `ErrorDesactivado` ante cualquier uso accidental.
  - **Aislamiento por usuario**: toda operación exige `userId` y las claves
    llevan namespace (`usuario:<userId>:<recurso>`); los `userId` con
    separadores (`:`, `/`, `.`) se rechazan para impedir escapes de
    namespace hacia datos de otra persona.
  - **Manejo de conflictos** en favoritos: last-write-wins con versión y
    fecha cuando una sola copia avanzó; si dos dispositivos cambiaron desde
    la misma versión base con contenido distinto, se detecta el conflicto y
    se aplica **fusión de conjuntos** (unión), para no perder favoritos.
  - `AlmacenMemoria`: almacén mock en memoria para las pruebas. No
    persiste ni sale del proceso.
- `cuentas-sync.test.js` — Pruebas con `node --test` del aislamiento, los
  conflictos y las guardas de desactivación (con el mock en memoria).

```bash
node --test opcional/cuentas-sync/cuentas-sync.test.js
```

## Qué haría falta para activarlo (no hecho)

1. Elegir un proveedor OIDC y registrar la aplicación (Authorization Code
   con PKCE en el cliente; nunca secretos en el navegador).
2. Desplegar un backend que valide los ID tokens, autorice cada operación
   por `userId` en el servidor (el namespacing del cliente no basta como
   seguridad) y almacene los favoritos con su versión.
3. Revisión de privacidad antes de guardar cualquier dato de personas:
   qué se guarda (solo IDs de favoritos), cuánto tiempo, cómo se borra la
   cuenta y sus datos, y aviso claro en la interfaz.
4. Activar `COREVIA_SYNC_ENABLED=true` solo cuando todo lo anterior exista
   y esté probado; hoy encender la bandera no conecta con nada.

Hasta entonces esto es solo el contrato y la lógica de conflictos,
verificados con pruebas locales y sin tocar el sitio publicado.
