'use strict';
/**
 * Cuentas y sincronización opcionales de Corevia — DESACTIVADO.
 * Nada de esta carpeta se carga desde public/ ni corre en producción.
 * El adaptador Supabase se exporta sin activar: instanciarlo sin
 * `habilitado: true` no toca ningún cliente ni la red.
 * Ver README.md para qué haría falta para activarlo.
 */
const auth = require('./auth-provider.js');
const sync = require('./sync.js');
const supabase = require('./supabase-adapter.js');

module.exports = { ...auth, ...sync, ...supabase };
