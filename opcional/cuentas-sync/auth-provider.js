'use strict';
/**
 * Interfaz de proveedor de autenticación OIDC/OAuth2 — DESACTIVADA.
 *
 * Esto es solo el contrato y un adaptador stub: no hay credenciales, no hay
 * endpoints reales activos, no hay backend desplegado y nada de esto corre
 * en producción ni en la PWA actual.
 *
 * Para activarlo haría falta (ver README.md): elegir un proveedor OIDC,
 * desplegar un backend que valide tokens, y una revisión de privacidad.
 * Hasta entonces, cualquier uso lanza un error «desactivado».
 */

class ErrorDesactivado extends Error {
  constructor(mensaje) {
    super(mensaje || 'Cuentas/sync está desactivado (COREVIA_SYNC_ENABLED=false).');
    this.name = 'ErrorDesactivado';
    this.codigo = 'desactivado';
  }
}

/**
 * Contrato que debe cumplir cualquier proveedor de autenticación.
 * Una implementación real hablaría OIDC/OAuth2 (Authorization Code + PKCE
 * en el cliente; validación de ID token en el backend). Aquí cada método
 * lanza: la clase base no autentica a nadie.
 */
class ProveedorAuth {
  /** Inicia sesión y devuelve la sesión { userId, expiraEn }. */
  async iniciarSesion() { throw new ErrorDesactivado('iniciarSesion: desactivado, sin proveedor OIDC configurado.'); }
  /** Cierra la sesión actual. */
  async cerrarSesion() { throw new ErrorDesactivado('cerrarSesion: desactivado.'); }
  /** Devuelve la sesión actual o null si no hay. */
  async obtenerSesion() { throw new ErrorDesactivado('obtenerSesion: desactivado.'); }
  /** Valida un token en el backend y devuelve { userId } si es válido. */
  async verificarToken() { throw new ErrorDesactivado('verificarToken: desactivado, requiere backend.'); }
}

/**
 * Adaptador stub OIDC. Sin configuración (o con la bandera apagada) lanza
 * «desactivado» en cuanto se intenta usar. Incluso con configuración de
 * ejemplo no contacta ningún endpoint: no existe implementación real.
 */
class ProveedorOIDCStub extends ProveedorAuth {
  /**
   * @param {object} [config]
   * @param {boolean} [config.habilitado=false] Bandera de activación.
   * @param {string} [config.issuer] Emisor OIDC (p. ej. https://…), sin secretos.
   * @param {string} [config.clientId] ID público de cliente, sin secretos.
   */
  constructor(config = {}) {
    super();
    this.habilitado = config.habilitado === true;
    this.issuer = config.issuer || null;
    this.clientId = config.clientId || null;
    // Nunca se aceptan ni guardan secretos en el cliente.
    if (config.clientSecret || config.secreto) {
      throw new Error('No se aceptan secretos en el cliente: un client_secret solo viviría en un backend.');
    }
  }

  exigirConfiguracion() {
    if (!this.habilitado) {
      throw new ErrorDesactivado('Proveedor OIDC desactivado: la bandera de activación está apagada.');
    }
    if (!this.issuer || !this.clientId) {
      throw new ErrorDesactivado('Proveedor OIDC desactivado: falta configuración (issuer/clientId).');
    }
    // Con bandera y configuración seguiría sin haber implementación real:
    // se deja constancia explícita en vez de fingir una sesión.
    throw new ErrorDesactivado('Proveedor OIDC sin implementar: requiere backend y revisión de privacidad antes de activarse.');
  }

  async iniciarSesion() { this.exigirConfiguracion(); }
  async cerrarSesion() { this.exigirConfiguracion(); }
  async obtenerSesion() { this.exigirConfiguracion(); }
  async verificarToken() { this.exigirConfiguracion(); }
}

module.exports = { ErrorDesactivado, ProveedorAuth, ProveedorOIDCStub };
