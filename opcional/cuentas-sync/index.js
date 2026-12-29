'use strict';
/**
 * Cuentas y sincronización opcionales de Corevia — DESACTIVADO.
 * Nada de esta carpeta se carga desde public/ ni corre en producción.
 * Ver README.md para qué haría falta para activarlo.
 */
const auth = require('./auth-provider.js');
const sync = require('./sync.js');

module.exports = { ...auth, ...sync };
