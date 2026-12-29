# Cuentas y sincronización en nube (opcional, DESACTIVADO)

Función preparada pero **inactiva** para una posible futura cuenta con
perfil, progreso y favoritos sincronizados entre dispositivos. **Nada de
esta carpeta corre en producción ni en la PWA actual**: `public/` no la
carga, no hay proyecto Supabase creado, no hay credenciales, no se ha
ejecutado SQL alguno y no hay endpoints reales activos.

## Qué hay aquí

- `supabase-adapter.js` — Adaptador funcional para Supabase JS v2 con el
  cliente **inyectado** (`new AdaptadorSupabase({ cliente, habilitado })`).
  No importa ningún CDN ni paquete y no contiene URL ni claves. Con
  `habilitado` omitido o `false` (el defecto), toda operación lanza
  `ErrorDesactivado` sin tocar el cliente. Ofrece:
  - `iniciarSesion({ email, password })` (`signInWithPassword`),
    `iniciarSesionOAuth({ provider, redirectTo })` (`signInWithOAuth`) y
    `cerrarSesion()` (`signOut`). Alias: `login` / `logout`.
  - `obtenerSesionVerificada()`: userId verificado con
    `cliente.auth.getUser()` —que valida el token contra el servidor de
    Auth— o `null` si no hay sesión; si la verificación falla, lanza
    `ErrorAutenticacion` (`codigo: 'verificacion_sesion'`). No se confía
    solo en `getSession()`, que lee almacenamiento local.
  - `cargarEstado()` / `guardarEstado(estado, { versionBase })` /
    `borrarEstado()` sobre una fila por usuario en `corevia_estado`
    (`user_id`, `perfil` jsonb, `progreso` jsonb, `favoritos` jsonb,
    `version` int, `actualizado_en`).
  - **Aislamiento**: el `user_id` siempre se deriva de `getUser()` y toda
    consulta filtra por él. Ningún método acepta un userId del llamador;
    si el estado a guardar trae uno, se ignora.
  - **Control de versión atómico** (concurrencia optimista): la primera
    escritura (`versionBase: 0`) inserta con `version = 1`; si la fila ya
    existe (conflicto de clave primaria), lanza `ErrorConflictoVersion`
    (`codigo: 'conflicto_version'`) sin sobrescribir ni reintentar a
    ciegas — el llamador debe cargar, fusionar si procede y reintentar con
    la versión leída. Las siguientes actualizan con
    `.eq('user_id', id).eq('version', versionBase)`, `version + 1` y
    `.select()`: 0 filas afectadas = otro dispositivo escribió antes =
    `ErrorConflictoVersion`. Nunca hay sobrescritura silenciosa.
- `esquema.sql` — Definición **no ejecutada** de la tabla
  `public.corevia_estado` con Row Level Security activado y políticas de
  select/insert/update/delete solo para el propietario
  (`auth.uid() = user_id`, con `with check` en insert/update), sin acceso
  para el rol anónimo. Pensado para usarse solo con la clave pública
  «anon» + RLS; ninguna clave privilegiada de servidor debe llegar al
  navegador (esas claves saltan RLS).
- `auth-provider.js` — Contrato OIDC/OAuth2 (`ProveedorAuth`) y adaptador
  stub (`ProveedorOIDCStub`) que lanza «desactivado»: alternativa genérica
  si algún día no se usa Supabase. Los secretos (`client_secret`) se
  rechazan en el cliente.
- `sync.js` — Lógica pura: bandera `COREVIA_SYNC_ENABLED` (**false por
  defecto**; solo el valor exacto `"true"` la enciende), aislamiento por
  namespace de claves, fusión de conjuntos de favoritos y resolución de
  conflictos (last-write-wins / fusión), y `AlmacenMemoria` para pruebas.
  La fusión de `sync.js` es la que usaría el llamador al recibir un
  `ErrorConflictoVersion` del adaptador.
- `index.js` — Reexporta todo lo anterior **sin activar nada**.
- Pruebas offline (`node --test`, sin red ni claves):
  - `cuentas-sync.test.js` — bandera, aislamiento, conflictos y guardas
    de desactivación del stub OIDC y de `sync.js`.
  - `supabase-adapter.test.js` — adaptador con cliente mock inyectado que
    emula las cadenas `from().select().eq()`,
    `insert().select()`, `update().eq().eq().select()`,
    `delete().eq().select()` y la RLS de propietario: desactivado no toca
    el cliente, login/logout, `getUser` verificado, primera escritura,
    guardar/cargar perfil+progreso+favoritos, conflicto de versión
    (0 filas y primera escritura duplicada) y aislamiento entre usuarios.

```bash
node --test opcional/cuentas-sync/*.test.js
```

## Cómo se activaría (paso a paso, NO hecho)

1. **Crear el proyecto** en Supabase (cuenta y proyecto nuevos, región y
   plan a decidir) y configurar Auth: proveedores (email/contraseña u
   OAuth), URLs de redirección del sitio, plantillas de correo y límites
   de registro. Nada de esto existe hoy.
2. **Ejecutar `esquema.sql` manualmente** en el editor SQL del proyecto,
   tras revisarlo. Hasta ese momento la tabla no existe en ningún sitio.
3. **Obtener la URL del proyecto y la clave pública «anon»** (Settings →
   API). La clave «anon» es pública por diseño: la protección real son
   las políticas RLS de `esquema.sql`. La clave privilegiada de servidor
   nunca va en el cliente ni en este repositorio.
4. **Inyectar el cliente** creado con `@supabase/supabase-js` v2 en el
   punto de arranque de la app (fuera de esta carpeta), por ejemplo:

   ```js
   import { createClient } from '@supabase/supabase-js';
   import { AdaptadorSupabase, syncHabilitado } from './opcional/cuentas-sync/index.js';

   const cliente = createClient(
     'https://TU-PROYECTO.supabase.co', // placeholder: URL real del proyecto
     'TU_ANON_KEY_PUBLICA',             // placeholder: clave pública «anon»
   );
   const cuentas = new AdaptadorSupabase({
     cliente,
     habilitado: syncHabilitado(), // COREVIA_SYNC_ENABLED === 'true'
   });
   ```

   Los valores de arriba son placeholders de documentación, no
   credenciales. Añadir la dependencia `@supabase/supabase-js` y cablear
   la interfaz (login, estados de sesión, manejo de
   `ErrorConflictoVersion` con fusión y reintento) es trabajo aparte, no
   hecho.
5. **Encender la bandera** `COREVIA_SYNC_ENABLED=true` solo cuando lo
   anterior exista, esté probado contra el proyecto real (incluida la
   RLS con dos usuarios) y la revisión de privacidad esté hecha. Hoy
   encender la bandera no conecta con nada: `public/` ni siquiera carga
   esta carpeta.

## Qué sigue inactivo

- Sin proyecto Supabase, sin tabla, sin usuarios, sin claves reales.
- `public/` y la PWA no cargan esta carpeta; el sitio publicado no cambia.
- El stub OIDC de `auth-provider.js` sigue sin implementación real.
- No hay interfaz de login/registro, ni recuperación de contraseña, ni
  borrado de cuenta de Auth implementados.

## Privacidad y borrado

- Solo se guardaría lo que la persona sincronice explícitamente: perfil,
  progreso y favoritos (IDs) en su única fila. Nada de analítica ni datos
  de terceros en esta tabla.
- Cada quien solo puede leer/escribir su fila (filtro por `user_id`
  verificado en el adaptador **y** políticas RLS en el servidor; el
  filtro del cliente por sí solo no es la barrera de seguridad).
- `borrarEstado()` elimina la fila de estado del usuario verificado.
  Borrar también la cuenta de Auth requiere un flujo aparte (panel de
  Supabase o una función de servidor con privilegios, nunca desde el
  navegador con clave privilegiada); al borrar el usuario de Auth, su
  fila cae en cascada (`on delete cascade` en `esquema.sql`).
- Antes de activar haría falta: aviso claro en la interfaz de qué se
  guarda y para qué, tiempo de conservación, y un camino visible de
  borrado de datos y de cuenta para la persona usuaria.
