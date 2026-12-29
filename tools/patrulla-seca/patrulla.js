#!/usr/bin/env node
'use strict';
/**
 * Patrulla en seco (dry-run, offline) de Corevia 2.1.
 *
 * Compara dos snapshots del catálogo y resume qué cambió: altas, bajas,
 * cambios de condiciones, enlaces rotos (solo contra un mock de estados
 * HTTP inyectado), requisito de tarjeta, disponibilidad en México y
 * cambios de gratis a pago.
 *
 * Garantías:
 * - Sin dependencias (solo Node >= 18).
 * - Sin red: nunca hace peticiones reales. El modo --offline es el
 *   predeterminado y --online se rechaza explícitamente.
 * - Sin efectos secundarios: solo escribe en stdout, salvo que se pase
 *   --salida <archivo> de forma explícita.
 * - No toca tareas/automatizaciones activas ni publica nada.
 */

const fs = require('node:fs');
const path = require('node:path');

const CAMPOS_CONDICIONES = ['alertas', 'limite', 'plazo', 'beneficio'];
const SECCIONES = ['suscripciones', 'certificaciones', 'pasantias', 'mooc', 'beneficios', 'items'];

/** Normaliza texto para comparaciones: minúsculas y sin acentos. */
function normalizarTexto(valor) {
  return String(valor == null ? '' : valor)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

/**
 * Acepta el catálogo en sus formas conocidas y devuelve una lista plana:
 * - un arreglo de beneficios,
 * - un objeto con secciones (suscripciones/certificaciones/pasantias/mooc),
 * - null/undefined/objeto vacío => lista vacía.
 * Cada elemento conserva sus campos y gana `seccion` si venía de una.
 */
function normalizarCatalogo(entrada) {
  if (!entrada) return [];
  if (Array.isArray(entrada)) return entrada.filter((x) => x && typeof x === 'object');
  if (typeof entrada !== 'object') return [];
  const salida = [];
  for (const seccion of SECCIONES) {
    const valor = entrada[seccion];
    if (Array.isArray(valor)) {
      for (const item of valor) {
        if (item && typeof item === 'object') salida.push({ seccion, ...item });
      }
    } else if (valor && typeof valor === 'object' && Array.isArray(valor.items)) {
      for (const item of valor.items) {
        if (item && typeof item === 'object') salida.push({ seccion, ...item });
      }
    }
  }
  return salida;
}

/** Clave estable de un beneficio: slug, si no URL, si no nombre normalizado. */
function claveDe(item) {
  if (item && item.slug) return `slug:${normalizarTexto(item.slug)}`;
  if (item && item.url) return `url:${String(item.url).trim().toLowerCase()}`;
  return `nombre:${normalizarTexto(item && item.nombre)}`;
}

function indexar(items) {
  const mapa = new Map();
  for (const item of items) mapa.set(claveDe(item), item);
  return mapa;
}

/**
 * Detecta la primera incorporación: no había catálogo anterior
 * (vacío, nulo o primera vez) y ahora sí hay elementos.
 */
function detectarPrimeraIncorporacion(antes, despues) {
  const listaAntes = normalizarCatalogo(antes);
  const listaDespues = normalizarCatalogo(despues);
  const primera = listaAntes.length === 0 && listaDespues.length > 0;
  return {
    primeraIncorporacion: primera,
    totalAntes: listaAntes.length,
    totalDespues: listaDespues.length,
    incorporados: primera ? listaDespues.length : 0,
  };
}

/** Diff de campos de condiciones entre dos versiones del mismo beneficio. */
function cambiosDeCondiciones(antesItem, despuesItem, campos = CAMPOS_CONDICIONES) {
  const cambios = [];
  for (const campo of campos) {
    const a = antesItem ? antesItem[campo] : undefined;
    const b = despuesItem ? despuesItem[campo] : undefined;
    if (String(a == null ? '' : a) !== String(b == null ? '' : b)) {
      cambios.push({ campo, antes: a == null ? null : a, despues: b == null ? null : b });
    }
  }
  return cambios;
}

/** Valida una URL sin red: solo sintaxis y esquema http/https. */
function validarUrl(url) {
  if (!url || typeof url !== 'string') return { valida: false, motivo: 'sin-url' };
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return { valida: false, motivo: 'url-invalida' };
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { valida: false, motivo: `esquema-no-http:${parsed.protocol}` };
  }
  return { valida: true, motivo: null };
}

/**
 * Enlaces rotos SIN peticiones reales.
 * `estadosHttp` es un mock inyectado: { [url]: codigoHttp }.
 * - URL inválida o sin URL => roto.
 * - Mock con código >= 400 (o 0) => roto.
 * - Sin dato en el mock => «no-comprobado-offline» (no se afirma que funcione).
 */
function detectarEnlacesRotos(items, estadosHttp = {}) {
  const rotos = [];
  const noComprobados = [];
  for (const item of normalizarCatalogo(items)) {
    const url = item.url || null;
    const validacion = validarUrl(url);
    const base = { nombre: item.nombre || null, slug: item.slug || null, url };
    if (!validacion.valida) {
      rotos.push({ ...base, estado: 'roto', motivo: validacion.motivo, codigoHttp: null });
      continue;
    }
    const codigo = estadosHttp ? estadosHttp[url] : undefined;
    if (codigo === undefined) {
      noComprobados.push({ ...base, estado: 'no-comprobado-offline', motivo: 'sin-dato-en-mock', codigoHttp: null });
    } else if (typeof codigo !== 'number' || codigo === 0 || codigo >= 400) {
      rotos.push({ ...base, estado: 'roto', motivo: 'respuesta-http-de-error', codigoHttp: codigo == null ? null : codigo });
    }
    // Código 2xx/3xx en el mock: se considera vivo según el mock, no se reporta.
  }
  return { rotos, noComprobados };
}

const PATRONES_SIN_TARJETA = [
  /sin tarjeta/, /no requiere tarjeta/, /no pide tarjeta/,
  /sin metodo de pago/, /no requiere metodo de pago/, /sin tarjeta de credito/,
];
const PATRONES_CON_TARJETA = [
  /requiere tarjeta/, /pide tarjeta/, /tarjeta de credito/, /tarjeta de debito/,
  /metodo de pago requerido/, /requiere metodo de pago/, /requiere pago/,
  /payment method required/, /credit card required/,
];

/**
 * ¿El beneficio requiere tarjeta? Se deduce solo del texto disponible
 * (alertas/beneficio/limite). Si el texto dice «sin tarjeta», gana eso.
 * Devuelve { requiere: true|false|null, evidencia } — null = no consta.
 */
function requiereTarjeta(item) {
  const texto = normalizarTexto([item && item.alertas, item && item.beneficio, item && item.limite].filter(Boolean).join(' ; '));
  if (!texto) return { requiere: null, evidencia: null };
  for (const patron of PATRONES_SIN_TARJETA) {
    if (patron.test(texto)) return { requiere: false, evidencia: patron.source };
  }
  for (const patron of PATRONES_CON_TARJETA) {
    if (patron.test(texto)) return { requiere: true, evidencia: patron.source };
  }
  if (/tarjeta/.test(texto)) return { requiere: null, evidencia: 'menciona-tarjeta-sin-aclarar' };
  return { requiere: null, evidencia: null };
}

/**
 * Disponibilidad en México: solo se afirma si el dato lo indica.
 * En cualquier otro caso el resultado es «no verificado», nunca se supone.
 */
function disponibilidadMexico(item) {
  const campos = [item && item.pais, item && item.disponibilidad, item && item.mexico,
    item && item.alertas, item && item.beneficio, item && item.limite].filter(Boolean);
  const texto = normalizarTexto(campos.join(' ; '));
  if (/no disponible en mexico|no aplica en mexico|solo (en )?(estados unidos|ee\.? ?uu\.?|usa)\b/.test(texto)) {
    return { estado: 'no-disponible', evidencia: 'el texto lo excluye para México' };
  }
  if (/mexico no (confirmado|verificado)|no confirmado.*mexico|disponibilidad en mexico no/.test(texto)) {
    return { estado: 'no-verificado', evidencia: 'el texto indica que México no está confirmado' };
  }
  if (/disponible en mexico|aplica en mexico|para mexico|en mexico\b/.test(texto) ||
      normalizarTexto(item && item.pais) === 'mexico') {
    return { estado: 'confirmado', evidencia: 'el dato indica disponibilidad en México' };
  }
  return { estado: 'no-verificado', evidencia: null };
}

function textoPrecio(item) {
  return normalizarTexto([item && item.beneficio, item && item.alertas, item && item.plazo,
    item && item.precio, item && item.costo].filter(Boolean).join(' ; '));
}

function pareceGratis(item) {
  const texto = textoPrecio(item);
  return /\bgratis\b|gratuito|\$ ?0\b|sin costo|free\b/.test(texto);
}

function parecePago(item) {
  const texto = textoPrecio(item);
  if (/ya no es gratis|dejo de ser gratis|ahora (es )?de pago|pasa a ser de pago|suscripcion pagada|plan de pago/.test(texto)) return true;
  // Precio explícito mayor que cero en un campo de precio.
  const precio = item && (item.precio_usd != null ? item.precio_usd : item.precio_mxn);
  if (typeof precio === 'number' && precio > 0) return true;
  return /\$\s?\d+(\.\d+)?\s?(usd|mxn)?\s?(\/|por)\s?(mes|ano)/.test(texto) && !/\bgratis\b/.test(texto);
}

/**
 * Cambio gratis → pago entre dos versiones del mismo beneficio,
 * según valor/condiciones declarados. Sin evidencia, no se afirma.
 */
function cambioGratisAPago(antesItem, despuesItem) {
  if (!antesItem || !despuesItem) return { cambio: false, evidencia: null };
  const eraGratis = pareceGratis(antesItem) && !parecePago(antesItem);
  const ahoraPago = parecePago(despuesItem);
  if (eraGratis && ahoraPago) {
    return {
      cambio: true,
      evidencia: `antes: «${antesItem.beneficio || ''}» → ahora: «${despuesItem.beneficio || ''}»`,
    };
  }
  return { cambio: false, evidencia: null };
}

/**
 * Historial entre dos snapshots: altas, bajas y cambios por beneficio,
 * incluyendo tarjeta añadida, gratis→pago y México no verificado.
 */
function historial(antes, despues, opciones = {}) {
  const listaAntes = normalizarCatalogo(antes);
  const listaDespues = normalizarCatalogo(despues);
  const mapaAntes = indexar(listaAntes);
  const mapaDespues = indexar(listaDespues);

  const altas = [];
  const bajas = [];
  const cambios = [];

  for (const [clave, item] of mapaDespues) {
    if (!mapaAntes.has(clave)) {
      altas.push({
        clave, nombre: item.nombre || null, slug: item.slug || null,
        url: item.url || null, seccion: item.seccion || null,
        requiereTarjeta: requiereTarjeta(item),
        mexico: disponibilidadMexico(item),
      });
    }
  }
  for (const [clave, item] of mapaAntes) {
    if (!mapaDespues.has(clave)) {
      bajas.push({ clave, nombre: item.nombre || null, slug: item.slug || null, url: item.url || null });
    }
  }
  for (const [clave, despuesItem] of mapaDespues) {
    const antesItem = mapaAntes.get(clave);
    if (!antesItem) continue;
    const campos = cambiosDeCondiciones(antesItem, despuesItem);
    const tarjetaAntes = requiereTarjeta(antesItem);
    const tarjetaDespues = requiereTarjeta(despuesItem);
    const tarjetaAnadida = tarjetaAntes.requiere !== true && tarjetaDespues.requiere === true;
    const gratisAPago = cambioGratisAPago(antesItem, despuesItem);
    const mexico = disponibilidadMexico(despuesItem);
    if (campos.length || tarjetaAnadida || gratisAPago.cambio) {
      cambios.push({
        clave, nombre: despuesItem.nombre || null, slug: despuesItem.slug || null,
        campos, tarjetaAnadida, gratisAPago, mexico,
      });
    }
  }

  const enlaces = detectarEnlacesRotos(listaDespues, opciones.estadosHttp || {});
  return {
    primeraIncorporacion: detectarPrimeraIncorporacion(antes, despues),
    totales: { antes: listaAntes.length, despues: listaDespues.length },
    altas, bajas, cambios,
    enlacesRotos: enlaces.rotos,
    enlacesNoComprobados: enlaces.noComprobados,
    mexicoNoVerificado: listaDespues
      .filter((item) => disponibilidadMexico(item).estado === 'no-verificado')
      .map((item) => ({ nombre: item.nombre || null, slug: item.slug || null })),
    conTarjeta: listaDespues
      .filter((item) => requiereTarjeta(item).requiere === true)
      .map((item) => ({ nombre: item.nombre || null, slug: item.slug || null })),
  };
}

/** Resumen diario en Markdown a partir del historial. Función pura. */
function resumenDiario(antes, despues, opciones = {}) {
  const h = historial(antes, despues, opciones);
  const fecha = opciones.fecha || new Date().toISOString().slice(0, 10);
  const lineas = [];
  lineas.push(`# Resumen de patrulla en seco — ${fecha}`);
  lineas.push('');
  lineas.push('> Dry-run offline: sin peticiones reales, sin publicar nada. Los enlaces solo se contrastan contra el mock inyectado.');
  lineas.push('');
  if (h.primeraIncorporacion.primeraIncorporacion) {
    lineas.push(`- Primera incorporación: el catálogo pasa de vacío a ${h.totales.despues} beneficio(s).`);
  }
  lineas.push(`- Totales: ${h.totales.antes} → ${h.totales.despues} (altas: ${h.altas.length}, bajas: ${h.bajas.length}, cambios: ${h.cambios.length}).`);
  lineas.push('');

  lineas.push('## Altas');
  if (!h.altas.length) lineas.push('- Sin altas.');
  for (const alta of h.altas) {
    const tarjeta = alta.requiereTarjeta.requiere === true ? ' · requiere tarjeta' : '';
    const mexico = alta.mexico.estado === 'no-verificado' ? ' · México no verificado' : ` · México: ${alta.mexico.estado}`;
    lineas.push(`- ${alta.nombre || alta.clave}${tarjeta}${mexico}`);
  }
  lineas.push('');

  lineas.push('## Bajas');
  if (!h.bajas.length) lineas.push('- Sin bajas.');
  for (const baja of h.bajas) lineas.push(`- ${baja.nombre || baja.clave}`);
  lineas.push('');

  lineas.push('## Cambios de condiciones');
  if (!h.cambios.length) lineas.push('- Sin cambios.');
  for (const cambio of h.cambios) {
    lineas.push(`- ${cambio.nombre || cambio.clave}:`);
    for (const campo of cambio.campos) {
      lineas.push(`  - ${campo.campo}: «${campo.antes == null ? '—' : campo.antes}» → «${campo.despues == null ? '—' : campo.despues}»`);
    }
    if (cambio.tarjetaAnadida) lineas.push('  - ⚠️ Ahora requiere tarjeta (antes no constaba).');
    if (cambio.gratisAPago.cambio) lineas.push(`  - ⚠️ Pasó de gratis a pago. ${cambio.gratisAPago.evidencia || ''}`);
  }
  lineas.push('');

  lineas.push('## Enlaces rotos (según mock offline)');
  if (!h.enlacesRotos.length) lineas.push('- Ninguno detectado en el mock.');
  for (const enlace of h.enlacesRotos) {
    lineas.push(`- ${enlace.nombre || enlace.url || 'sin nombre'}: ${enlace.url || 'sin URL'} (${enlace.motivo}${enlace.codigoHttp ? `, HTTP ${enlace.codigoHttp}` : ''})`);
  }
  lineas.push(`- No comprobados offline (sin dato en el mock): ${h.enlacesNoComprobados.length}.`);
  lineas.push('');

  lineas.push('## Avisos');
  lineas.push(`- Requieren tarjeta según el texto: ${h.conTarjeta.length}.`);
  lineas.push(`- México no verificado: ${h.mexicoNoVerificado.length}.`);
  lineas.push('');
  return lineas.join('\n');
}

/** Análisis completo (objeto) reutilizable por la CLI y las pruebas. */
function analizar(antes, despues, opciones = {}) {
  return historial(antes, despues, opciones);
}

// ---------------------------------------------------------------- CLI ---

function leerJson(ruta) {
  return JSON.parse(fs.readFileSync(ruta, 'utf8'));
}

function parsearArgs(argv) {
  const args = { offline: true, formato: 'md' };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--antes') args.antes = argv[++i];
    else if (arg === '--despues') args.despues = argv[++i];
    else if (arg === '--estados') args.estados = argv[++i];
    else if (arg === '--salida') args.salida = argv[++i];
    else if (arg === '--formato') args.formato = argv[++i];
    else if (arg === '--offline') args.offline = true;
    else if (arg === '--online') args.online = true;
    else if (arg === '--ayuda' || arg === '-h' || arg === '--help') args.ayuda = true;
    else throw new Error(`Argumento no reconocido: ${arg} (usa --ayuda)`);
  }
  return args;
}

const AYUDA = `Patrulla en seco de Corevia (dry-run, offline, sin dependencias)

Uso:
  node tools/patrulla-seca/patrulla.js [--antes a.json] [--despues b.json]
      [--estados estados-http.json] [--formato md|json] [--offline]
      [--salida resumen.md]

Sin argumentos usa los fixtures de ejemplo incluidos.
Nunca hace peticiones de red ni escribe archivos salvo con --salida explícito.
`;

function main(argv = process.argv.slice(2)) {
  const args = parsearArgs(argv);
  if (args.ayuda) {
    process.stdout.write(AYUDA);
    return 0;
  }
  if (args.online) {
    process.stderr.write('Error: --online está desactivado. Esta patrulla es solo dry-run/offline y no hace peticiones reales.\n');
    return 2;
  }
  const dir = __dirname;
  const antes = leerJson(args.antes ? path.resolve(args.antes) : path.join(dir, 'fixture-a.json'));
  const despues = leerJson(args.despues ? path.resolve(args.despues) : path.join(dir, 'fixture-b.json'));
  const estadosHttp = args.estados
    ? leerJson(path.resolve(args.estados))
    : (args.antes || args.despues ? {} : leerJson(path.join(dir, 'estados-http.json')));

  const salida = args.formato === 'json'
    ? `${JSON.stringify(analizar(antes, despues, { estadosHttp }), null, 2)}\n`
    : resumenDiario(antes, despues, { estadosHttp });

  if (args.salida) {
    fs.writeFileSync(path.resolve(args.salida), salida, 'utf8');
    process.stdout.write(`Resumen escrito en ${args.salida} (dry-run, sin publicar nada).\n`);
  } else {
    process.stdout.write(salida.endsWith('\n') ? salida : `${salida}\n`);
  }
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main();
  } catch (error) {
    process.stderr.write(`Error: ${error.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = {
  CAMPOS_CONDICIONES,
  normalizarTexto,
  normalizarCatalogo,
  claveDe,
  detectarPrimeraIncorporacion,
  cambiosDeCondiciones,
  validarUrl,
  detectarEnlacesRotos,
  requiereTarjeta,
  disponibilidadMexico,
  cambioGratisAPago,
  historial,
  analizar,
  resumenDiario,
  parsearArgs,
  main,
};
