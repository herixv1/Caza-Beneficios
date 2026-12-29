'use strict';
/**
 * Adaptador Supabase (JS v2) para cuentas/sync — INACTIVO por defecto.
 *
 * Es una implementación funcional, pero nada la activa: no se carga desde
 * public/, no importa ningún CDN ni paquete, no contiene URL ni claves
 * (ni siquiera de ejemplo) y el cliente se INYECTA desde fuera. Sin
 * `habilitado: true` explícito, toda operación lanza ErrorDesactivado
 * sin tocar el cliente inyectado.
 *
 * Si algún día se activa (ver README.md), quien lo instancie creará el
 * cliente con createClient de @supabase/supabase-js v2 usando solo la
 * clave pública «anon» del proyecto; la seguridad de los datos la da
 * Row Level Security (ver esquema.sql), nunca una clave privilegiada
 * de servidor en el navegador.
 *
 * Modelo: una fila por usuario en la tabla `corevia_estado`
 * (user_id, perfil jsonb, progreso jsonb, favoritos jsonb,
 *  version int, actualizado_en timestamptz).
 *
 * Aislamiento: el user_id SIEMPRE se deriva de la sesión verificada con
 * cliente.auth.getUser() (que valida el token contra el servidor de
 * Auth; no se confía solo en getSession(), que lee almacenamiento
 * local). Ningún método acepta un userId del llamador: cualquier
 * userId que venga dentro del estado a guardar se ignora.
 *
 * Control de versión atómico (concurrencia optimista):
 * - Primera escritura (versionBase = 0): INSERT con version = 1. Si la
 *   fila ya existe (conflicto de clave primaria, código 23505), se
 *   lanza ErrorConflictoVersion: NO se sobrescribe ni se reintenta a
 *   ciegas. El llamador debe cargar el estado actual, fusionar si
 *   procede (p. ej. fusionarFavoritos de sync.js) y reintentar con la
 *   versión leída como versionBase.
 * - Escrituras siguientes: UPDATE condicionado por
 *   .eq('user_id', id).eq('version', versionBase) con
 *   version = versionBase + 1 y .select() para ver las filas tocadas.
 *   Si afecta 0 filas, otro dispositivo escribió antes: se lanza
 *   ErrorConflictoVersion. Nunca hay sobrescritura silenciosa.
 */

const { ErrorDesactivado } = require('./auth-provider.js');
const { fusionarFavoritos } = require('./sync.js');

const TABLA = 'corevia_estado';
const COLUMNAS = 'user_id, perfil, progreso, favoritos, version, actualizado_en';

/** Conflicto de versión: otro dispositivo escribió antes. Nunca se sobrescribe. */
class ErrorConflictoVersion extends Error {
  constructor(mensaje, detalle = {}) {
    super(mensaje || 'Conflicto de versión: el estado cambió en otro dispositivo. Carga de nuevo y reintenta.');
    this.name = 'ErrorConflictoVersion';
    this.codigo = 'conflicto_version';
    this.versionBase = detalle.versionBase ?? null;
  }
}

/** Fallo de autenticación/sesión (credenciales, sin sesión, verificación). */
class ErrorAutenticacion extends Error {
  constructor(mensaje, codigo = 'auth', causa = null) {
    super(mensaje);
    this.name = 'ErrorAutenticacion';
    this.codigo = codigo;
    if (causa) this.cause = causa;
  }
}

/** Fallo de una operación de datos contra Supabase (PostgREST). */
class ErrorOperacionSupabase extends Error {
  constructor(mensaje, causa = null) {
    super(mensaje);
    this.name = 'ErrorOperacionSupabase';
    this.codigo = 'operacion_supabase';
    if (causa) {
      this.cause = causa;
      this.codigoSupabase = causa.code || null;
    }
  }
}

function esObjetoPlano(valor) {
  return valor !== null && typeof valor === 'object' && !Array.isArray(valor);
}

/** Normaliza una fila de corevia_estado al estado que usa la app. */
function filaAEstado(fila) {
  if (!fila) return null;
  return {
    perfil: esObjetoPlano(fila.perfil) ? fila.perfil : {},
    progreso: esObjetoPlano(fila.progreso) ? fila.progreso : {},
    favoritos: fusionarFavoritos(Array.isArray(fila.favoritos) ? fila.favoritos : []),
    version: fila.version,
    actualizadoEn: fila.actualizado_en || null,
  };
}

class AdaptadorSupabase {
  /**
   * @param {object} config
   * @param {object} config.cliente Cliente Supabase JS v2 ya creado fuera
   *   (createClient con la clave pública «anon»). Aquí no se crea ni se
   *   importa nada; el constructor ni siquiera lee sus propiedades.
   * @param {boolean} [config.habilitado=false] Bandera de activación.
   *   Por defecto false: toda operación lanza ErrorDesactivado sin
   *   tocar el cliente.
   * @param {function} [config.ahora] Reloj inyectable (pruebas); devuelve
   *   el instante ISO que se guarda en actualizado_en.
   */
  constructor({ cliente = null, habilitado = false, ahora = () => new Date().toISOString() } = {}) {
    this.cliente = cliente;
    this.habilitado = habilitado === true;
    this.ahora = ahora;
  }

  /** Guarda de activación: se evalúa antes de tocar el cliente. */
  exigirHabilitado() {
    if (!this.habilitado) {
      throw new ErrorDesactivado('Adaptador Supabase desactivado: habilitado=false. No se tocó el cliente ni la red.');
    }
    if (!this.cliente || !this.cliente.auth || typeof this.cliente.from !== 'function') {
      throw new ErrorDesactivado('Adaptador Supabase sin cliente inyectado válido (se espera un cliente Supabase JS v2).');
    }
  }

  /**
   * Inicia sesión con email y contraseña.
   * Devuelve { userId }. La contraseña no se guarda en ningún sitio.
   */
  async iniciarSesion({ email, password } = {}) {
    this.exigirHabilitado();
    if (!email || !password) {
      throw new ErrorAutenticacion('iniciarSesion requiere email y password.', 'credenciales_incompletas');
    }
    const { data, error } = await this.cliente.auth.signInWithPassword({ email, password });
    if (error) {
      throw new ErrorAutenticacion(`No se pudo iniciar sesión: ${error.message || 'error de autenticación'}`, 'login_fallido', error);
    }
    const userId = (data && data.user && data.user.id) || (await this.obtenerSesionVerificada());
    if (!userId) {
      throw new ErrorAutenticacion('Inicio de sesión sin usuario verificable.', 'login_sin_usuario');
    }
    return { userId };
  }

  /**
   * Inicia sesión con un proveedor OAuth (p. ej. 'google'). En el
   * navegador esto redirige; devuelve los datos de Supabase ({ url, … }).
   */
  async iniciarSesionOAuth({ provider, redirectTo } = {}) {
    this.exigirHabilitado();
    if (!provider || typeof provider !== 'string') {
      throw new ErrorAutenticacion('iniciarSesionOAuth requiere un provider.', 'provider_incompleto');
    }
    const opciones = redirectTo ? { options: { redirectTo } } : {};
    const { data, error } = await this.cliente.auth.signInWithOAuth({ provider, ...opciones });
    if (error) {
      throw new ErrorAutenticacion(`No se pudo iniciar sesión OAuth: ${error.message || 'error de autenticación'}`, 'login_fallido', error);
    }
    return data;
  }

  /** Cierra la sesión actual. */
  async cerrarSesion() {
    this.exigirHabilitado();
    const { error } = await this.cliente.auth.signOut();
    if (error) {
      throw new ErrorAutenticacion(`No se pudo cerrar sesión: ${error.message || 'error de autenticación'}`, 'logout_fallido', error);
    }
  }

  /**
   * Sesión verificada: pregunta a Supabase Auth quién es el usuario del
   * token actual (getUser valida contra el servidor; no se usa
   * getSession como única fuente). Devuelve el userId o null si no hay
   * sesión. Si la verificación falla por otra causa, lanza
   * ErrorAutenticacion con codigo 'verificacion_sesion'.
   */
  async obtenerSesionVerificada() {
    this.exigirHabilitado();
    const { data, error } = await this.cliente.auth.getUser();
    if (error) {
      const sinSesion = error.name === 'AuthSessionMissingError' ||
        /auth session missing/i.test(error.message || '');
      if (sinSesion) return null;
      throw new ErrorAutenticacion(
        `No se pudo verificar la sesión: ${error.message || 'error de autenticación'}`,
        'verificacion_sesion',
        error,
      );
    }
    const user = data && data.user;
    return user && typeof user.id === 'string' && user.id ? user.id : null;
  }

  /** Como obtenerSesionVerificada, pero exige que haya sesión. */
  async exigirUserIdVerificado() {
    const userId = await this.obtenerSesionVerificada();
    if (!userId) {
      throw new ErrorAutenticacion('No hay sesión verificada: inicia sesión antes de sincronizar.', 'sin_sesion');
    }
    return userId;
  }

  /**
   * Carga el estado del usuario verificado.
   * Devuelve { perfil, progreso, favoritos, version, actualizadoEn }
   * o null si aún no tiene fila (primera vez).
   */
  async cargarEstado() {
    this.exigirHabilitado();
    const userId = await this.exigirUserIdVerificado();
    const { data, error } = await this.cliente
      .from(TABLA)
      .select(COLUMNAS)
      .eq('user_id', userId);
    if (error) {
      throw new ErrorOperacionSupabase(`No se pudo cargar el estado: ${error.message || 'error de datos'}`, error);
    }
    const filas = Array.isArray(data) ? data : [];
    return filas.length ? filaAEstado(filas[0]) : null;
  }

  /**
   * Guarda perfil/progreso/favoritos del usuario verificado con control
   * de versión atómico (ver cabecera del archivo).
   *
   * @param {object} estado { perfil?, progreso?, favoritos? }.
   *   Cualquier userId dentro de `estado` se ignora a propósito.
   * @param {object} opciones
   * @param {number} opciones.versionBase Versión que el llamador leyó
   *   (0 si aún no existe fila). Obligatoria: sin ella no se puede
   *   garantizar que no se pisa el trabajo de otro dispositivo.
   * @returns El estado guardado, con su nueva version y actualizadoEn.
   * @throws ErrorConflictoVersion si la fila ya existía (primera
   *   escritura) o si la versión ya no es versionBase (0 filas).
   */
  async guardarEstado(estado = {}, { versionBase } = {}) {
    this.exigirHabilitado();
    if (!Number.isInteger(versionBase) || versionBase < 0) {
      throw new Error('guardarEstado requiere versionBase entera >= 0 (0 = primera escritura).');
    }
    const perfil = estado.perfil ?? {};
    const progreso = estado.progreso ?? {};
    const favoritos = estado.favoritos ?? [];
    if (!esObjetoPlano(perfil)) throw new Error('perfil debe ser un objeto.');
    if (!esObjetoPlano(progreso)) throw new Error('progreso debe ser un objeto.');
    if (!Array.isArray(favoritos)) throw new Error('favoritos debe ser un array de IDs.');

    const userId = await this.exigirUserIdVerificado();
    const actualizadoEn = this.ahora();
    const campos = {
      perfil,
      progreso,
      favoritos: fusionarFavoritos(favoritos),
      actualizado_en: actualizadoEn,
    };

    if (versionBase === 0) {
      // Primera escritura: INSERT con version=1. Si la fila ya existe,
      // conflicto explícito (nada de upsert que pise datos ajenos de
      // otro dispositivo sin avisar).
      const { data, error } = await this.cliente
        .from(TABLA)
        .insert({ user_id: userId, ...campos, version: 1 })
        .select(COLUMNAS);
      if (error) {
        if (error.code === '23505') { // unique_violation: la fila ya existe
          throw new ErrorConflictoVersion(
            'Ya existe estado guardado para este usuario (primera escritura duplicada). Carga el estado actual y reintenta con su versión.',
            { versionBase },
          );
        }
        throw new ErrorOperacionSupabase(`No se pudo guardar el estado: ${error.message || 'error de datos'}`, error);
      }
      const filas = Array.isArray(data) ? data : [];
      return filas.length
        ? filaAEstado(filas[0])
        : { perfil, progreso, favoritos: campos.favoritos, version: 1, actualizadoEn };
    }

    // UPDATE atómico condicionado a la versión leída. .select() permite
    // distinguir «actualizado» de «0 filas = conflicto».
    const { data, error } = await this.cliente
      .from(TABLA)
      .update({ ...campos, version: versionBase + 1 })
      .eq('user_id', userId)
      .eq('version', versionBase)
      .select(COLUMNAS);
    if (error) {
      throw new ErrorOperacionSupabase(`No se pudo guardar el estado: ${error.message || 'error de datos'}`, error);
    }
    const filas = Array.isArray(data) ? data : [];
    if (filas.length === 0) {
      throw new ErrorConflictoVersion(
        `La versión ${versionBase} ya no es la actual (otro dispositivo escribió antes o la fila no existe). Carga de nuevo, fusiona y reintenta.`,
        { versionBase },
      );
    }
    return filaAEstado(filas[0]);
  }

  /**
   * Borra la fila de estado del usuario verificado (privacidad /
   * derecho de supresión de los datos sincronizados). No borra la
   * cuenta de Auth: eso requiere un flujo aparte (ver README.md).
   * Devuelve true si había fila y se borró.
   */
  async borrarEstado() {
    this.exigirHabilitado();
    const userId = await this.exigirUserIdVerificado();
    const { data, error } = await this.cliente
      .from(TABLA)
      .delete()
      .eq('user_id', userId)
      .select(COLUMNAS);
    if (error) {
      throw new ErrorOperacionSupabase(`No se pudo borrar el estado: ${error.message || 'error de datos'}`, error);
    }
    return Array.isArray(data) && data.length > 0;
  }
}

// Alias cortos habituales; la API principal es la de nombres en español.
AdaptadorSupabase.prototype.login = AdaptadorSupabase.prototype.iniciarSesion;
AdaptadorSupabase.prototype.logout = AdaptadorSupabase.prototype.cerrarSesion;

module.exports = {
  AdaptadorSupabase,
  ErrorConflictoVersion,
  ErrorAutenticacion,
  ErrorOperacionSupabase,
};
