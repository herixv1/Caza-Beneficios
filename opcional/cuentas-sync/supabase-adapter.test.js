'use strict';
/**
 * Pruebas offline del adaptador Supabase con cliente mock inyectado.
 * No hay red, ni proyecto real, ni claves: el mock emula la superficie
 * de Supabase JS v2 que usa el adaptador:
 *   cliente.auth.signInWithPassword / signInWithOAuth / signOut / getUser
 *   cliente.from('corevia_estado').select().eq()
 *   cliente.from('corevia_estado').insert().select()
 *   cliente.from('corevia_estado').update().eq().eq().select()
 *   cliente.from('corevia_estado').delete().eq().select()
 * y respeta los filtros .eq() además de emular RLS de propietario
 * (solo se ven/tocan filas cuyo user_id es el usuario de la sesión),
 * como harían las políticas de esquema.sql.
 * Ejecutar: node --test opcional/cuentas-sync/supabase-adapter.test.js
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const {
  AdaptadorSupabase, ErrorConflictoVersion, ErrorAutenticacion, ErrorDesactivado,
} = require('./index.js');

/** Consulta encadenable y «thenable», como el query builder de PostgREST. */
class ConsultaMock {
  constructor(cliente, tabla) {
    this.cliente = cliente;
    this.tabla = tabla;
    this.operacion = null; // 'select' | 'insert' | 'update' | 'delete'
    this.carga = null; // fila a insertar o cambios a aplicar
    this.filtros = []; // [columna, valor] de cada .eq()
    this.devolverFilas = false; // .select() tras insert/update/delete
  }

  select() {
    if (!this.operacion) this.operacion = 'select';
    else this.devolverFilas = true;
    return this;
  }

  insert(fila) { this.operacion = 'insert'; this.carga = fila; return this; }
  update(cambios) { this.operacion = 'update'; this.carga = cambios; return this; }
  delete() { this.operacion = 'delete'; return this; }
  eq(columna, valor) { this.filtros.push([columna, valor]); return this; }

  then(alCumplir, alRechazar) {
    return Promise.resolve().then(() => this.ejecutar()).then(alCumplir, alRechazar);
  }

  /** Filas que cumplen todos los .eq() y la RLS de propietario emulada. */
  filasVisibles() {
    const sesion = this.cliente.usuarioActual;
    return [...this.cliente.filas.values()].filter((fila) =>
      sesion !== null &&
      fila.user_id === sesion.id && // RLS: auth.uid() = user_id
      this.filtros.every(([columna, valor]) => fila[columna] === valor));
  }

  ejecutar() {
    const cliente = this.cliente;
    cliente.registro.push({
      tabla: this.tabla, operacion: this.operacion, filtros: [...this.filtros],
    });
    if (this.tabla !== 'corevia_estado') {
      return { data: null, error: { code: '42P01', message: `relation "${this.tabla}" does not exist` } };
    }
    const sesion = cliente.usuarioActual;

    if (this.operacion === 'select') {
      return { data: this.filasVisibles().map((f) => structuredClone(f)), error: null };
    }
    if (this.operacion === 'insert') {
      // RLS with check: no se puede insertar fila de otra persona.
      if (!sesion || this.carga.user_id !== sesion.id) {
        return { data: null, error: { code: '42501', message: 'new row violates row-level security policy' } };
      }
      if (cliente.filas.has(this.carga.user_id)) {
        return { data: null, error: { code: '23505', message: 'duplicate key value violates unique constraint' } };
      }
      const fila = structuredClone(this.carga);
      cliente.filas.set(fila.user_id, fila);
      return { data: this.devolverFilas ? [structuredClone(fila)] : null, error: null };
    }
    if (this.operacion === 'update') {
      const tocadas = this.filasVisibles();
      for (const fila of tocadas) Object.assign(fila, structuredClone(this.carga));
      return { data: this.devolverFilas ? tocadas.map((f) => structuredClone(f)) : null, error: null };
    }
    if (this.operacion === 'delete') {
      const tocadas = this.filasVisibles();
      for (const fila of tocadas) cliente.filas.delete(fila.user_id);
      return { data: this.devolverFilas ? tocadas.map((f) => structuredClone(f)) : null, error: null };
    }
    return { data: null, error: { message: 'consulta sin operación' } };
  }
}

class ClienteSupabaseMock {
  constructor() {
    this.filas = new Map(); // user_id -> fila de corevia_estado
    this.usuarios = new Map(); // email -> { id, email, password }
    this.usuarioActual = null;
    this.registro = []; // consultas ejecutadas (tabla, operación, filtros)
    this.llamadasAuth = [];
    this.errorGetUser = null; // para forzar fallo de verificación

    this.auth = {
      signInWithPassword: async ({ email, password }) => {
        this.llamadasAuth.push(['signInWithPassword', email]);
        const usuario = this.usuarios.get(email);
        if (!usuario || usuario.password !== password) {
          return { data: { user: null, session: null }, error: { message: 'Invalid login credentials', status: 400 } };
        }
        this.usuarioActual = usuario;
        return {
          data: { user: { id: usuario.id, email }, session: { access_token: 'token-de-prueba' } },
          error: null,
        };
      },
      signInWithOAuth: async ({ provider }) => {
        this.llamadasAuth.push(['signInWithOAuth', provider]);
        return { data: { provider, url: 'https://oauth.example.test/authorize' }, error: null };
      },
      signOut: async () => {
        this.llamadasAuth.push(['signOut']);
        this.usuarioActual = null;
        return { error: null };
      },
      getUser: async () => {
        this.llamadasAuth.push(['getUser']);
        if (this.errorGetUser) return { data: { user: null }, error: this.errorGetUser };
        if (!this.usuarioActual) {
          // Como Supabase v2 sin sesión: error de sesión ausente.
          return {
            data: { user: null },
            error: { name: 'AuthSessionMissingError', message: 'Auth session missing!' },
          };
        }
        const { id, email } = this.usuarioActual;
        return { data: { user: { id, email } }, error: null };
      },
    };
  }

  registrarUsuario(id, email, password) {
    this.usuarios.set(email, { id, email, password });
  }

  from(tabla) {
    return new ConsultaMock(this, tabla);
  }
}

const AHORA = '2026-12-29T12:00:00.000Z';
function adaptadorHabilitado(cliente) {
  return new AdaptadorSupabase({ cliente, habilitado: true, ahora: () => AHORA });
}
function clienteConDosUsuarios() {
  const cliente = new ClienteSupabaseMock();
  cliente.registrarUsuario('usuario-a', 'a@example.test', 'clave-a');
  cliente.registrarUsuario('usuario-b', 'b@example.test', 'clave-b');
  return cliente;
}

test('desactivado por defecto: lanza ErrorDesactivado sin tocar el cliente', async () => {
  // Proxy que explota si alguien lee cualquier propiedad del cliente.
  const clienteIntocable = new Proxy({}, {
    get() { throw new Error('el cliente no debía tocarse'); },
  });
  for (const adaptador of [
    new AdaptadorSupabase({ cliente: clienteIntocable }), // habilitado omitido = false
    new AdaptadorSupabase({ cliente: clienteIntocable, habilitado: false }),
  ]) {
    await assert.rejects(() => adaptador.iniciarSesion({ email: 'a@example.test', password: 'x' }), ErrorDesactivado);
    await assert.rejects(() => adaptador.iniciarSesionOAuth({ provider: 'google' }), ErrorDesactivado);
    await assert.rejects(() => adaptador.cerrarSesion(), ErrorDesactivado);
    await assert.rejects(() => adaptador.obtenerSesionVerificada(), ErrorDesactivado);
    await assert.rejects(() => adaptador.cargarEstado(), ErrorDesactivado);
    await assert.rejects(
      () => adaptador.guardarEstado({ favoritos: [] }, { versionBase: 0 }),
      ErrorDesactivado,
    );
    await assert.rejects(() => adaptador.borrarEstado(), ErrorDesactivado);
  }
});

test('login/logout y sesión verificada con getUser', async () => {
  const cliente = clienteConDosUsuarios();
  const adaptador = adaptadorHabilitado(cliente);

  // Sin sesión: getUser devuelve null (no lanza por sesión ausente)…
  assert.equal(await adaptador.obtenerSesionVerificada(), null);
  // …pero cargar/guardar sin sesión es error tipado.
  await assert.rejects(
    () => adaptador.cargarEstado(),
    (e) => e instanceof ErrorAutenticacion && e.codigo === 'sin_sesion',
  );

  // Credenciales malas: error tipado, sin sesión.
  await assert.rejects(
    () => adaptador.iniciarSesion({ email: 'a@example.test', password: 'mal' }),
    (e) => e instanceof ErrorAutenticacion && e.codigo === 'login_fallido',
  );
  assert.equal(await adaptador.obtenerSesionVerificada(), null);

  const { userId } = await adaptador.iniciarSesion({ email: 'a@example.test', password: 'clave-a' });
  assert.equal(userId, 'usuario-a');
  assert.equal(await adaptador.obtenerSesionVerificada(), 'usuario-a');

  // Si la verificación con getUser falla de verdad, error tipado.
  cliente.errorGetUser = { message: 'network unreachable', status: 0 };
  await assert.rejects(
    () => adaptador.obtenerSesionVerificada(),
    (e) => e instanceof ErrorAutenticacion && e.codigo === 'verificacion_sesion',
  );
  cliente.errorGetUser = null;

  await adaptador.cerrarSesion();
  assert.equal(await adaptador.obtenerSesionVerificada(), null);
  assert.ok(cliente.llamadasAuth.some(([m]) => m === 'signOut'));
});

test('OAuth: delega en signInWithOAuth del cliente inyectado', async () => {
  const cliente = clienteConDosUsuarios();
  const adaptador = adaptadorHabilitado(cliente);
  const datos = await adaptador.iniciarSesionOAuth({ provider: 'google' });
  assert.equal(datos.provider, 'google');
  assert.deepEqual(cliente.llamadasAuth, [['signInWithOAuth', 'google']]);
});

test('primera escritura (insert v1), cargar y actualizar (v2) perfil+progreso+favoritos', async () => {
  const cliente = clienteConDosUsuarios();
  const adaptador = adaptadorHabilitado(cliente);
  await adaptador.iniciarSesion({ email: 'a@example.test', password: 'clave-a' });

  assert.equal(await adaptador.cargarEstado(), null); // aún sin fila

  const guardado = await adaptador.guardarEstado(
    {
      perfil: { nombre: 'A', carrera: 'Sistemas' },
      progreso: { modulo: 2, lecciones: ['l1'] },
      favoritos: ['beca-x', 'curso-y', 'beca-x'],
    },
    { versionBase: 0 },
  );
  assert.equal(guardado.version, 1);
  assert.equal(guardado.actualizadoEn, AHORA);
  assert.deepEqual(guardado.favoritos, ['beca-x', 'curso-y']); // sin duplicados

  const cargado = await adaptador.cargarEstado();
  assert.deepEqual(cargado.perfil, { nombre: 'A', carrera: 'Sistemas' });
  assert.deepEqual(cargado.progreso, { modulo: 2, lecciones: ['l1'] });
  assert.deepEqual(cargado.favoritos, ['beca-x', 'curso-y']);
  assert.equal(cargado.version, 1);

  const actualizado = await adaptador.guardarEstado(
    { perfil: { nombre: 'A' }, progreso: { modulo: 3 }, favoritos: ['beca-x'] },
    { versionBase: cargado.version },
  );
  assert.equal(actualizado.version, 2);
  assert.deepEqual((await adaptador.cargarEstado()).progreso, { modulo: 3 });

  // La carga siempre filtró por el user_id verificado.
  const selects = cliente.registro.filter((r) => r.operacion === 'select');
  assert.ok(selects.length > 0);
  assert.ok(selects.every((r) => r.filtros.some(([c, v]) => c === 'user_id' && v === 'usuario-a')));
});

test('conflicto de versión: update con versión vieja afecta 0 filas y no sobrescribe', async () => {
  const cliente = clienteConDosUsuarios();
  const adaptador = adaptadorHabilitado(cliente);
  await adaptador.iniciarSesion({ email: 'a@example.test', password: 'clave-a' });
  await adaptador.guardarEstado({ favoritos: ['uno'] }, { versionBase: 0 });
  await adaptador.guardarEstado({ favoritos: ['uno', 'dos'] }, { versionBase: 1 }); // v2

  // Otro dispositivo con la versión 1 ya leída intenta guardar: conflicto.
  await assert.rejects(
    () => adaptador.guardarEstado({ favoritos: ['pisado'] }, { versionBase: 1 }),
    (e) => e instanceof ErrorConflictoVersion && e.codigo === 'conflicto_version' && e.versionBase === 1,
  );
  const estado = await adaptador.cargarEstado();
  assert.equal(estado.version, 2);
  assert.deepEqual(estado.favoritos, ['dos', 'uno']); // intacto
});

test('primera escritura duplicada: conflicto explícito, sin sobrescribir', async () => {
  const cliente = clienteConDosUsuarios();
  const adaptador = adaptadorHabilitado(cliente);
  await adaptador.iniciarSesion({ email: 'a@example.test', password: 'clave-a' });
  await adaptador.guardarEstado({ favoritos: ['original'] }, { versionBase: 0 });

  await assert.rejects(
    () => adaptador.guardarEstado({ favoritos: ['duplicado'] }, { versionBase: 0 }),
    (e) => e instanceof ErrorConflictoVersion && e.codigo === 'conflicto_version',
  );
  assert.deepEqual((await adaptador.cargarEstado()).favoritos, ['original']);
});

test('aislamiento: B no lee ni escribe la fila de A; userId del llamador se ignora', async () => {
  const cliente = clienteConDosUsuarios();
  const adaptador = adaptadorHabilitado(cliente);

  await adaptador.iniciarSesion({ email: 'a@example.test', password: 'clave-a' });
  await adaptador.guardarEstado(
    { perfil: { nombre: 'A' }, favoritos: ['de-a'] },
    { versionBase: 0 },
  );
  await adaptador.cerrarSesion();

  await adaptador.iniciarSesion({ email: 'b@example.test', password: 'clave-b' });
  assert.equal(await adaptador.cargarEstado(), null); // no ve la fila de A

  // Aunque B conozca la versión de A (1), su update filtra por su propio
  // user_id: 0 filas = conflicto, y la fila de A queda intacta.
  await assert.rejects(
    () => adaptador.guardarEstado({ favoritos: ['robado'] }, { versionBase: 1 }),
    ErrorConflictoVersion,
  );

  // Un userId arbitrario dentro del estado se ignora: se escribe en B.
  const deB = await adaptador.guardarEstado(
    { userId: 'usuario-a', user_id: 'usuario-a', favoritos: ['de-b'] },
    { versionBase: 0 },
  );
  assert.equal(deB.version, 1);
  assert.deepEqual((await adaptador.cargarEstado()).favoritos, ['de-b']);
  await adaptador.cerrarSesion();

  await adaptador.iniciarSesion({ email: 'a@example.test', password: 'clave-a' });
  const deA = await adaptador.cargarEstado();
  assert.deepEqual(deA.favoritos, ['de-a']);
  assert.deepEqual(deA.perfil, { nombre: 'A' });
  assert.equal(deA.version, 1);
});

test('borrarEstado borra solo la fila propia', async () => {
  const cliente = clienteConDosUsuarios();
  const adaptador = adaptadorHabilitado(cliente);
  await adaptador.iniciarSesion({ email: 'a@example.test', password: 'clave-a' });
  await adaptador.guardarEstado({ favoritos: ['de-a'] }, { versionBase: 0 });
  await adaptador.cerrarSesion();
  await adaptador.iniciarSesion({ email: 'b@example.test', password: 'clave-b' });
  await adaptador.guardarEstado({ favoritos: ['de-b'] }, { versionBase: 0 });

  assert.equal(await adaptador.borrarEstado(), true);
  assert.equal(await adaptador.cargarEstado(), null);
  assert.equal(await adaptador.borrarEstado(), false); // ya no había fila
  await adaptador.cerrarSesion();

  await adaptador.iniciarSesion({ email: 'a@example.test', password: 'clave-a' });
  assert.deepEqual((await adaptador.cargarEstado()).favoritos, ['de-a']); // A intacta
});

test('validaciones: versionBase obligatoria y tipos de estado', async () => {
  const cliente = clienteConDosUsuarios();
  const adaptador = adaptadorHabilitado(cliente);
  await adaptador.iniciarSesion({ email: 'a@example.test', password: 'clave-a' });
  await assert.rejects(() => adaptador.guardarEstado({ favoritos: [] }, {}), /versionBase/);
  await assert.rejects(() => adaptador.guardarEstado({ favoritos: [] }, { versionBase: -1 }), /versionBase/);
  await assert.rejects(() => adaptador.guardarEstado({ favoritos: 'no-array' }, { versionBase: 0 }), /favoritos/);
  await assert.rejects(() => adaptador.guardarEstado({ perfil: [] }, { versionBase: 0 }), /perfil/);
  assert.equal(cliente.filas.size, 0); // nada se escribió
});
