'use strict';
/**
 * Sincronización opcional en nube — DESACTIVADA por defecto.
 *
 * Contiene solo la lógica pura y comprobable que haría falta si algún día
 * se activan cuentas: aislamiento por usuario (namespacing de claves),
 * manejo de conflictos (last-write-wins con versión + fusión de conjuntos
 * para favoritos) y un almacén en memoria de mentira para las pruebas.
 *
 * No hay credenciales, ni endpoints reales, ni backend, ni red. La bandera
 * COREVIA_SYNC_ENABLED vale false salvo que se ponga explícitamente
 * "true", y aun así no existe transporte: ver README.md.
 */

const { ErrorDesactivado } = require('./auth-provider.js');

/** La sincronización solo se considera habilitada con el valor exacto "true". */
function syncHabilitado(env = process.env) {
  return Boolean(env) && env.COREVIA_SYNC_ENABLED === 'true';
}

function exigirSyncHabilitado(habilitado) {
  if (habilitado !== true) {
    throw new ErrorDesactivado('Sync desactivado (COREVIA_SYNC_ENABLED=false). No se leyó ni escribió nada.');
  }
}

/**
 * Valida el userId. Se rechazan separadores para que nadie pueda escapar
 * de su namespace con claves como "otro-usuario:recurso" o "../".
 */
function validarUserId(userId) {
  if (typeof userId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(userId)) {
    throw new Error('userId inválido: se requiere un identificador no vacío sin separadores (: / . espacios).');
  }
  return userId;
}

/** Clave con namespace por usuario: la base del aislamiento. */
function claveUsuario(userId, recurso) {
  validarUserId(userId);
  if (typeof recurso !== 'string' || !/^[A-Za-z0-9_-]{1,64}$/.test(recurso)) {
    throw new Error('recurso inválido.');
  }
  return `usuario:${userId}:${recurso}`;
}

/**
 * Almacén en memoria (mock para pruebas). No persiste, no sale del proceso.
 * Todas las operaciones exigen userId y solo tocan su namespace.
 */
class AlmacenMemoria {
  constructor() { this.datos = new Map(); }

  obtener(userId, recurso) {
    const clave = claveUsuario(userId, recurso);
    return this.datos.has(clave) ? structuredClone(this.datos.get(clave)) : null;
  }

  guardar(userId, recurso, valor) {
    this.datos.set(claveUsuario(userId, recurso), structuredClone(valor));
  }

  borrar(userId, recurso) {
    this.datos.delete(claveUsuario(userId, recurso));
  }

  /** Lista solo los recursos del propio usuario, nunca los de otros. */
  listar(userId) {
    validarUserId(userId);
    const prefijo = `usuario:${userId}:`;
    return [...this.datos.keys()]
      .filter((clave) => clave.startsWith(prefijo))
      .map((clave) => clave.slice(prefijo.length));
  }
}

/** Fusión de conjuntos de favoritos: unión ordenada y sin duplicados. */
function fusionarFavoritos(a = [], b = []) {
  return [...new Set([...a, ...b].filter((x) => typeof x === 'string' && x))].sort();
}

/**
 * Detecta conflicto: ambas copias partieron de `versionBase` y avanzaron
 * con contenido distinto. Si una no cambió desde la base, no hay conflicto.
 */
function detectarConflicto(local, remoto, versionBase) {
  if (!local || !remoto) return false;
  const localCambio = local.version > versionBase;
  const remotoCambio = remoto.version > versionBase;
  const mismoContenido = JSON.stringify(fusionarFavoritos(local.favoritos)) ===
    JSON.stringify(fusionarFavoritos(remoto.favoritos));
  return localCambio && remotoCambio && !mismoContenido;
}

/**
 * Resuelve un conflicto de favoritos.
 * - Sin conflicto: last-write-wins por `actualizadoEn` (desempate: versión
 *   mayor; si todo empata y el contenido difiere, se fusiona).
 * - Con conflicto real: fusión de conjuntos (unión), para no perder
 *   favoritos de ningún dispositivo, y versión nueva = max + 1.
 * Devuelve { favoritos, version, actualizadoEn, conflicto, estrategia }.
 */
function resolverConflicto(local, remoto, versionBase = 0) {
  if (!local && !remoto) {
    return { favoritos: [], version: 0, actualizadoEn: null, conflicto: false, estrategia: 'vacio' };
  }
  if (!local || !remoto) {
    const unico = local || remoto;
    return {
      favoritos: fusionarFavoritos(unico.favoritos), version: unico.version,
      actualizadoEn: unico.actualizadoEn || null, conflicto: false, estrategia: 'una-sola-copia',
    };
  }
  if (detectarConflicto(local, remoto, versionBase)) {
    return {
      favoritos: fusionarFavoritos(local.favoritos, remoto.favoritos),
      version: Math.max(local.version, remoto.version) + 1,
      actualizadoEn: [local.actualizadoEn, remoto.actualizadoEn].filter(Boolean).sort().pop() || null,
      conflicto: true, estrategia: 'fusion-de-conjuntos',
    };
  }
  const ganaLocal = String(local.actualizadoEn || '') > String(remoto.actualizadoEn || '') ||
    (String(local.actualizadoEn || '') === String(remoto.actualizadoEn || '') && local.version >= remoto.version);
  const ganador = ganaLocal ? local : remoto;
  return {
    favoritos: fusionarFavoritos(ganador.favoritos), version: ganador.version,
    actualizadoEn: ganador.actualizadoEn || null, conflicto: false, estrategia: 'last-write-wins',
  };
}

/**
 * Servicio de sync de favoritos. Por defecto está desactivado y toda
 * operación lanza ErrorDesactivado. Las pruebas pueden instanciarlo con
 * `habilitado: true` y un AlmacenMemoria para ejercitar la lógica; eso no
 * activa nada en producción (no hay transporte ni backend que llamar).
 */
class ServicioSyncFavoritos {
  constructor({ almacen = new AlmacenMemoria(), habilitado = syncHabilitado() } = {}) {
    this.almacen = almacen;
    this.habilitado = habilitado === true;
  }

  obtenerFavoritos(userId) {
    exigirSyncHabilitado(this.habilitado);
    return this.almacen.obtener(userId, 'favoritos') ||
      { favoritos: [], version: 0, actualizadoEn: null };
  }

  /**
   * Guarda favoritos aplicando la resolución de conflictos contra lo ya
   * almacenado. `versionBase` es la versión que el cliente conocía.
   */
  guardarFavoritos(userId, favoritos, { versionBase = 0, actualizadoEn = new Date().toISOString() } = {}) {
    exigirSyncHabilitado(this.habilitado);
    validarUserId(userId);
    const remoto = this.almacen.obtener(userId, 'favoritos');
    const local = { favoritos: fusionarFavoritos(favoritos), version: versionBase + 1, actualizadoEn };
    const resultado = remoto
      ? resolverConflicto(local, remoto, versionBase)
      : { ...local, conflicto: false, estrategia: 'primera-escritura' };
    const guardado = {
      favoritos: resultado.favoritos, version: resultado.version,
      actualizadoEn: resultado.actualizadoEn,
    };
    this.almacen.guardar(userId, 'favoritos', guardado);
    return { ...guardado, conflicto: resultado.conflicto, estrategia: resultado.estrategia };
  }
}

module.exports = {
  syncHabilitado,
  exigirSyncHabilitado,
  validarUserId,
  claveUsuario,
  AlmacenMemoria,
  fusionarFavoritos,
  detectarConflicto,
  resolverConflicto,
  ServicioSyncFavoritos,
};
