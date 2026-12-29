'use strict';
/** Pruebas del módulo opcional desactivado. Ejecutar: node --test opcional/cuentas-sync/cuentas-sync.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');

const {
  ErrorDesactivado, ProveedorOIDCStub, syncHabilitado, claveUsuario,
  AlmacenMemoria, fusionarFavoritos, detectarConflicto, resolverConflicto,
  ServicioSyncFavoritos,
} = require('./index.js');

test('bandera por defecto OFF: solo "true" exacto la enciende', () => {
  assert.equal(syncHabilitado({}), false);
  assert.equal(syncHabilitado({ COREVIA_SYNC_ENABLED: 'false' }), false);
  assert.equal(syncHabilitado({ COREVIA_SYNC_ENABLED: '1' }), false);
  assert.equal(syncHabilitado({ COREVIA_SYNC_ENABLED: 'true' }), true);
});

test('servicio desactivado por defecto: toda operación lanza «desactivado»', () => {
  const servicio = new ServicioSyncFavoritos({ almacen: new AlmacenMemoria(), habilitado: false });
  assert.throws(() => servicio.obtenerFavoritos('usuaria-1'), ErrorDesactivado);
  assert.throws(() => servicio.guardarFavoritos('usuaria-1', ['a']), /desactivado/);
});

test('adaptador OIDC stub sin configuración lanza «desactivado»', async () => {
  const proveedor = new ProveedorOIDCStub();
  await assert.rejects(() => proveedor.iniciarSesion(), /desactivado/);
  await assert.rejects(() => proveedor.obtenerSesion(), ErrorDesactivado);
  // Ni con configuración de ejemplo finge una sesión: no hay backend.
  const conConfig = new ProveedorOIDCStub({ habilitado: true, issuer: 'https://example.com', clientId: 'ejemplo' });
  await assert.rejects(() => conConfig.iniciarSesion(), /sin implementar/);
  // Los secretos no se aceptan en el cliente.
  assert.throws(() => new ProveedorOIDCStub({ clientSecret: 'no' }), /secretos/);
});

test('aislamiento por usuario: nadie ve ni toca datos de otro', () => {
  const almacen = new AlmacenMemoria();
  almacen.guardar('usuaria-1', 'favoritos', { favoritos: ['a'] });
  almacen.guardar('usuario-2', 'favoritos', { favoritos: ['b'] });
  assert.deepEqual(almacen.obtener('usuaria-1', 'favoritos'), { favoritos: ['a'] });
  assert.deepEqual(almacen.listar('usuaria-1'), ['favoritos']);
  almacen.borrar('usuaria-1', 'favoritos');
  assert.equal(almacen.obtener('usuaria-1', 'favoritos'), null);
  assert.deepEqual(almacen.obtener('usuario-2', 'favoritos'), { favoritos: ['b'] });
});

test('aislamiento: userId con separadores se rechaza (sin escape de namespace)', () => {
  assert.throws(() => claveUsuario('otro:favoritos', 'favoritos'), /userId inválido/);
  assert.throws(() => claveUsuario('../otro', 'favoritos'), /userId inválido/);
  assert.throws(() => claveUsuario('', 'favoritos'), /userId inválido/);
  assert.throws(() => claveUsuario(null, 'favoritos'), /userId inválido/);
  assert.equal(claveUsuario('usuaria-1', 'favoritos'), 'usuario:usuaria-1:favoritos');
});

test('fusión de conjuntos de favoritos: unión sin duplicados', () => {
  assert.deepEqual(fusionarFavoritos(['b', 'a'], ['c', 'a']), ['a', 'b', 'c']);
  assert.deepEqual(fusionarFavoritos([], []), []);
  assert.deepEqual(fusionarFavoritos(['a', '', null], undefined), ['a']);
});

test('conflicto: ambas copias avanzaron desde la base con contenido distinto', () => {
  const local = { favoritos: ['a', 'x'], version: 3, actualizadoEn: '2026-12-29T10:00:00Z' };
  const remoto = { favoritos: ['a', 'y'], version: 3, actualizadoEn: '2026-12-29T11:00:00Z' };
  assert.equal(detectarConflicto(local, remoto, 2), true);
  const resuelto = resolverConflicto(local, remoto, 2);
  assert.equal(resuelto.conflicto, true);
  assert.equal(resuelto.estrategia, 'fusion-de-conjuntos');
  assert.deepEqual(resuelto.favoritos, ['a', 'x', 'y']); // no se pierde ninguno
  assert.equal(resuelto.version, 4);
});

test('sin conflicto: last-write-wins por fecha y versión', () => {
  const viejo = { favoritos: ['a'], version: 2, actualizadoEn: '2026-12-29T09:00:00Z' };
  const nuevo = { favoritos: ['a', 'b'], version: 3, actualizadoEn: '2026-12-29T10:00:00Z' };
  // El remoto no avanzó desde la base (versión 2 = base): gana el nuevo.
  const resuelto = resolverConflicto(nuevo, viejo, 2);
  assert.equal(resuelto.conflicto, false);
  assert.equal(resuelto.estrategia, 'last-write-wins');
  assert.deepEqual(resuelto.favoritos, ['a', 'b']);
  assert.equal(resolverConflicto(null, null).estrategia, 'vacio');
});

test('servicio (mock en memoria): guardar, conflicto entre dispositivos y aislamiento', () => {
  const almacen = new AlmacenMemoria();
  // Solo en pruebas se instancia habilitado con almacén en memoria:
  // no hay red, backend ni producción involucrados.
  const servicio = new ServicioSyncFavoritos({ almacen, habilitado: true });

  const primero = servicio.guardarFavoritos('usuaria-1', ['a'], { versionBase: 0, actualizadoEn: '2026-12-29T09:00:00Z' });
  assert.equal(primero.version, 1);

  // Segundo dispositivo, partiendo de la misma base 0, añade otro favorito.
  const segundo = servicio.guardarFavoritos('usuaria-1', ['b'], { versionBase: 0, actualizadoEn: '2026-12-29T10:00:00Z' });
  assert.equal(segundo.conflicto, true);
  assert.deepEqual(segundo.favoritos, ['a', 'b']);

  // Otra usuaria no ve nada de la primera.
  assert.deepEqual(servicio.obtenerFavoritos('usuaria-2').favoritos, []);
  assert.deepEqual(servicio.obtenerFavoritos('usuaria-1').favoritos, ['a', 'b']);
});
