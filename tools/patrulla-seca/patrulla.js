#!/usr/bin/env node
'use strict';
/**
 * Patrulla en seco (dry-run) de Corevia 2.1.
 *
 * Compara dos snapshots del catálogo y resume qué cambió: altas, bajas,
 * cambios de condiciones, enlaces rotos, requisito de tarjeta,
 * disponibilidad en México y cambios de gratis a pago.
 *
 * Garantías:
 * - Sin dependencias (solo Node >= 18).
 * - Offline por defecto: nunca hace peticiones reales salvo que se pase
 *   explícitamente --comprobar-enlaces (ver comprobarEnlaces). --online se
 *   rechaza siempre, también junto a --comprobar-enlaces: el único modo con
 *   red es ese flag, con sus límites (solo HTTPS, lista cerrada de dominios
 *   del propio catálogo, sin redirects seguidos, sin cookies, timeout y
 *   concurrencia baja).
 * - Sin efectos secundarios: solo escribe en stdout, salvo --salida y/o
 *   --historial explícitos. Nunca sobrescribe una salida existente ni la
 *   entrada del mismo día del historial sin --sobrescribir, y nunca escribe
 *   sobre las rutas de --antes/--despues.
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

// ------------------------------------------------- Comprobación real -----
/**
 * Comprobación HTTP real OPCIONAL. Solo se ejecuta si alguien la invoca
 * (la CLI exige --comprobar-enlaces); el modo por defecto sigue offline.
 *
 * Decisiones de seguridad (documentadas también en README):
 * - Solo HTTPS: una URL http (u otro esquema, inválida o sin URL) NO se
 *   consulta; queda «no-comprobado» con su motivo.
 * - Lista cerrada de dominios: los hostnames de las URLs del propio
 *   catálogo analizado. `opciones.dominios` (lista explícita, p. ej. de
 *   --dominios) solo puede restringirla más (intersección), nunca ampliarla:
 *   un host fuera de la lista cerrada NO se consulta.
 * - Redirects NO se siguen: fetch con redirect:'manual'. Un 3xx se reporta
 *   como «incierto» con su destino (Location) sin visitarlo, porque el
 *   destino podría salir de la lista cerrada.
 * - Sin cookies: no se envía cabecera Cookie (fetch de Node no las envía por
 *   defecto) y además se pasa credentials:'omit' y referrerPolicy
 *   'no-referrer'.
 * - Método HEAD primero; si el servidor responde 405/501 (HEAD no
 *   soportado), un único fallback GET cuyo cuerpo se cancela sin leerlo.
 * - Timeout por petición con AbortController (defecto 8000 ms; la CLI lo
 *   acota a 100..30000) y concurrencia baja (defecto 3, acotada a 1..5).
 * - Clasificación prudente: 2xx => «vivo»; 404/410 => «roto»;
 *   401/403/429/5xx/otro 4xx, 3xx, timeout o error de red => «incierto»
 *   (bloqueo o duda: nunca se afirma roto); no consultado => «no-comprobado».
 * - `fetchImpl` inyectable para pruebas offline con mock: las pruebas nunca
 *   usan red real.
 */
const TIMEOUT_DEFECTO_MS = 8000;
const CONCURRENCIA_DEFECTO = 3;

function acotarEntero(valor, defecto, minimo, maximo) {
  const n = Number(valor);
  if (!Number.isFinite(n)) return defecto;
  return Math.min(maximo, Math.max(minimo, Math.trunc(n)));
}

/** Hostnames (minúsculas) de las URLs https del catálogo. */
function dominiosDelCatalogo(items) {
  const dominios = new Set();
  for (const item of normalizarCatalogo(items)) {
    try {
      const parsed = new URL(item.url);
      if (parsed.protocol === 'https:') dominios.add(parsed.hostname.toLowerCase());
    } catch { /* URL inválida: no aporta dominio */ }
  }
  return dominios;
}

/**
 * Lista cerrada efectiva: dominios del catálogo, restringidos por la lista
 * explícita si se pasa (intersección; nunca se amplía).
 */
function dominiosPermitidos(items, restriccion) {
  const delCatalogo = dominiosDelCatalogo(items);
  if (restriccion == null) return delCatalogo;
  const explicitos = new Set([...restriccion].map((d) => String(d).trim().toLowerCase()).filter(Boolean));
  return new Set([...delCatalogo].filter((d) => explicitos.has(d)));
}

function cabecera(respuesta, nombre) {
  const headers = respuesta && respuesta.headers;
  if (!headers) return null;
  if (typeof headers.get === 'function') return headers.get(nombre);
  return headers[nombre] || headers[nombre.toLowerCase()] || null;
}

async function cancelarCuerpo(respuesta) {
  try {
    if (respuesta && respuesta.body && typeof respuesta.body.cancel === 'function') {
      await respuesta.body.cancel();
    }
  } catch { /* cancelar es best-effort */ }
}

/** Una petición con timeout propio. Devuelve la respuesta o lanza. */
async function pedir(fetchImpl, url, metodo, timeoutMs) {
  const control = new AbortController();
  const temporizador = setTimeout(() => control.abort(), timeoutMs);
  try {
    return await fetchImpl(url, {
      method: metodo,
      redirect: 'manual', // nunca seguir redirects (ver decisiones arriba)
      credentials: 'omit', // sin cookies; tampoco se envía cabecera Cookie
      referrerPolicy: 'no-referrer',
      headers: { accept: '*/*' },
      signal: control.signal,
    });
  } finally {
    clearTimeout(temporizador);
  }
}

function clasificarCodigo(codigo) {
  if (codigo >= 200 && codigo < 300) return { estado: 'vivo', motivo: 'respuesta-2xx' };
  if (codigo === 404 || codigo === 410) return { estado: 'roto', motivo: 'respuesta-404-410' };
  if (codigo >= 300 && codigo < 400) return { estado: 'incierto', motivo: 'redireccion-no-seguida' };
  if (codigo === 401 || codigo === 403 || codigo === 429) return { estado: 'incierto', motivo: 'bloqueo-o-limite' };
  if (codigo >= 500) return { estado: 'incierto', motivo: 'error-del-servidor' };
  return { estado: 'incierto', motivo: 'respuesta-no-concluyente' };
}

async function comprobarUno(item, { fetchImpl, permitidos, timeoutMs }) {
  const url = item.url || null;
  const base = { nombre: item.nombre || null, slug: item.slug || null, url };
  const noComprobado = (motivo) => ({ ...base, estado: 'no-comprobado', motivo, codigoHttp: null, redireccionA: null, metodo: null });

  if (!url || typeof url !== 'string') return noComprobado('sin-url');
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    return noComprobado('url-invalida');
  }
  if (parsed.protocol !== 'https:') return noComprobado(`esquema-no-https:${parsed.protocol}`);
  if (!permitidos.has(parsed.hostname.toLowerCase())) return noComprobado('host-fuera-de-lista-cerrada');

  let metodo = 'HEAD';
  try {
    let respuesta = await pedir(fetchImpl, url, metodo, timeoutMs);
    if (respuesta.status === 405 || respuesta.status === 501) {
      // HEAD no soportado: único fallback GET, cuerpo cancelado sin leer.
      await cancelarCuerpo(respuesta);
      metodo = 'GET';
      respuesta = await pedir(fetchImpl, url, metodo, timeoutMs);
    }
    const codigo = respuesta.status;
    const redireccionA = codigo >= 300 && codigo < 400 ? cabecera(respuesta, 'location') : null;
    await cancelarCuerpo(respuesta);
    const { estado, motivo } = clasificarCodigo(codigo);
    return { ...base, estado, motivo, codigoHttp: codigo, redireccionA: redireccionA || null, metodo };
  } catch (error) {
    const esTimeout = error && (error.name === 'AbortError' || error.name === 'TimeoutError');
    return {
      ...base,
      estado: 'incierto',
      motivo: esTimeout ? 'timeout' : 'error-de-red',
      codigoHttp: null, redireccionA: null, metodo,
    };
  }
}

/**
 * Comprueba los enlaces del catálogo (ver decisiones arriba).
 * opciones: { fetchImpl, dominios, timeoutMs, concurrencia }.
 * Devuelve { resultados (en orden del catálogo), resumen, dominios }.
 */
async function comprobarEnlaces(items, opciones = {}) {
  const lista = normalizarCatalogo(items);
  const fetchImpl = opciones.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== 'function') throw new Error('No hay fetch disponible (se requiere Node >= 18)');
  const permitidos = dominiosPermitidos(lista, opciones.dominios);
  const timeoutMs = acotarEntero(opciones.timeoutMs, TIMEOUT_DEFECTO_MS, 10, 30000);
  const concurrencia = acotarEntero(opciones.concurrencia, CONCURRENCIA_DEFECTO, 1, 5);

  const resultados = new Array(lista.length);
  let siguiente = 0;
  async function trabajador() {
    while (siguiente < lista.length) {
      const indice = siguiente;
      siguiente += 1;
      resultados[indice] = await comprobarUno(lista[indice], { fetchImpl, permitidos, timeoutMs });
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrencia, lista.length) }, () => trabajador()));

  const resumen = { total: resultados.length, vivos: 0, rotos: 0, inciertos: 0, noComprobados: 0 };
  for (const r of resultados) {
    if (r.estado === 'vivo') resumen.vivos += 1;
    else if (r.estado === 'roto') resumen.rotos += 1;
    else if (r.estado === 'incierto') resumen.inciertos += 1;
    else resumen.noComprobados += 1;
  }
  return { resultados, resumen, dominios: [...permitidos].sort() };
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
 * Disponibilidad en México, con el MISMO criterio que la UI
 * (esMexico en public/app.js): evidencia afirmativa por cláusula.
 * - Nombre/proveedor/categoría: la mención de México/Mexicali es de lugar o
 *   de la oferta, salvo que la cláusula exprese duda/negación.
 * - Beneficio/alertas: se exige patrón afirmativo en la cláusula
 *   («disponible en México», «aplica en México»…), sin duda en esa cláusula.
 * - El plazo NUNCA es evidencia (una hora «09:00 Mexicali» no afirma nada),
 *   y tampoco cuentan limite ni otros campos.
 * - «No verificado» en el título manda: estado no-verificado aunque otra
 *   cláusula afirme.
 * Estados: confirmado | no-verificado | no-disponible, con evidencia.
 * Sin afirmación, «no-disponible» solo si el texto excluye explícitamente
 * («no disponible en México», «solo en Estados Unidos», «sin vacante en
 * México»…); las meras dudas («Confirmar México», «verificar», «depende»)
 * quedan no-verificado. Nunca se supone disponibilidad.
 */
const DUDA_MEXICO = /no confirmad|sin confirmar|confirmar|por verificar|verificar[^;]*\b(mexico|mexicali)\b|no verificad|no disponible|no aplica|excepto|excluid|fuera de mexico|no valido|sin vacante|no excluido|depende/;
const AFIRMA_MEXICO = /mexico confirmado|confirmado en mexico|mexico si aplica|si aplica[^;.]*mexico|disponible en mexico|canjeable (en|desde) mexico|valido (en|desde) mexico|aplica en mexico|incluye mexico|en mexico|desde mexico|para mexico|solo mexico|pagina (oficial )?mexico|tienda mexico|remoto[^;.]*mexico|presencial mexicali|^mexicali\b|mexico:|gratis mexico/;
const EXCLUYE_MEXICO = /no disponible en mexico|no aplica en mexico|no valido en mexico|fuera de mexico|mexico excluido|excluido[^;.]*\bmexico\b|sin vacante[^;.]*\b(mexico|mexicali)\b|solo (en )?(estados unidos|ee\.? ?uu\.?|usa)\b/;

function clausulasDe(campos) {
  const clausulas = [];
  for (const [campo, valor] of campos) {
    if (!valor) continue;
    for (const clausula of normalizarTexto(valor).split(/[;.\n]/)) {
      const texto = clausula.trim();
      if (texto) clausulas.push({ campo, texto });
    }
  }
  return clausulas;
}

function disponibilidadMexico(item) {
  if (/\bno verificado\b/.test(normalizarTexto(item && item.nombre))) {
    return { estado: 'no-verificado', evidencia: 'el título indica «no verificado»' };
  }
  const identidad = clausulasDe([
    ['nombre', item && item.nombre], ['proveedor', item && item.proveedor], ['categoria', item && item.categoria],
  ]);
  for (const { campo, texto } of identidad) {
    if (/\b(mexico|mexicali)\b/.test(texto) && !DUDA_MEXICO.test(texto)) {
      return { estado: 'confirmado', evidencia: `mención de lugar/oferta en ${campo}: «${texto}»` };
    }
  }
  const textoLibre = clausulasDe([['beneficio', item && item.beneficio], ['alertas', item && item.alertas]]);
  for (const { campo, texto } of textoLibre) {
    if (/\b(mexico|mexicali)\b/.test(texto) && !DUDA_MEXICO.test(texto) && AFIRMA_MEXICO.test(texto)) {
      return { estado: 'confirmado', evidencia: `cláusula afirmativa en ${campo}: «${texto}»` };
    }
  }
  for (const { campo, texto } of [...identidad, ...textoLibre]) {
    if (EXCLUYE_MEXICO.test(texto)) {
      return { estado: 'no-disponible', evidencia: `el texto lo excluye para México en ${campo}: «${texto}»` };
    }
  }
  const conDuda = [...identidad, ...textoLibre].find(({ texto }) => /\b(mexico|mexicali)\b/.test(texto) && DUDA_MEXICO.test(texto));
  if (conDuda) {
    return { estado: 'no-verificado', evidencia: `duda o negación en ${conDuda.campo}: «${conDuda.texto}»` };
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
 * opciones.estadosHttp: mock offline. opciones.enlacesComprobacion:
 * resultado de comprobarEnlaces (solo si se pidió la comprobación real).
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
  const resultado = {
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
  if (opciones.enlacesComprobacion) resultado.enlacesComprobacion = opciones.enlacesComprobacion;
  return resultado;
}

/** Resumen diario en Markdown a partir del historial. Función pura. */
function resumenDiario(antes, despues, opciones = {}) {
  const h = historial(antes, despues, opciones);
  const fecha = opciones.fecha || new Date().toISOString().slice(0, 10);
  const comprobacion = h.enlacesComprobacion || null;
  const lineas = [];
  lineas.push(`# Resumen de patrulla en seco — ${fecha}`);
  lineas.push('');
  lineas.push(comprobacion
    ? '> Dry-run: sin publicar nada. Enlaces comprobados en red solo porque se pidió --comprobar-enlaces (HTTPS, lista cerrada de dominios del catálogo, sin seguir redirects).'
    : '> Dry-run offline: sin peticiones reales, sin publicar nada. Los enlaces solo se contrastan contra el mock inyectado.');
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

  if (comprobacion) {
    const r = comprobacion.resumen;
    lineas.push('## Comprobación de enlaces en red (--comprobar-enlaces)');
    lineas.push(`- Vivos: ${r.vivos} · Rotos (404/410): ${r.rotos} · Inciertos/bloqueo: ${r.inciertos} · No comprobados: ${r.noComprobados} (de ${r.total}).`);
    for (const enlace of comprobacion.resultados.filter((x) => x.estado === 'roto')) {
      lineas.push(`- Roto: ${enlace.nombre || enlace.url}: ${enlace.url} (HTTP ${enlace.codigoHttp})`);
    }
    for (const enlace of comprobacion.resultados.filter((x) => x.estado === 'incierto')) {
      const destino = enlace.redireccionA ? ` → ${enlace.redireccionA} (no seguido)` : '';
      lineas.push(`- Incierto: ${enlace.nombre || enlace.url}: ${enlace.url} (${enlace.motivo}${enlace.codigoHttp ? `, HTTP ${enlace.codigoHttp}` : ''})${destino}`);
    }
    for (const enlace of comprobacion.resultados.filter((x) => x.estado === 'no-comprobado')) {
      lineas.push(`- No comprobado: ${enlace.nombre || enlace.url || 'sin nombre'}: ${enlace.url || 'sin URL'} (${enlace.motivo})`);
    }
    lineas.push('');
  }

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

// ------------------------------------------- Salida local e historial ----
/**
 * Entrada de historial de un día, derivada del análisis. Compacta y sin
 * datos personales: fecha, primera incorporación, totales, altas, bajas y
 * cambios (nombres/slugs), conteos de avisos y, si hubo comprobación en
 * red, su resumen.
 */
function entradaHistorial(antes, despues, opciones = {}) {
  const h = historial(antes, despues, opciones);
  const fecha = opciones.fecha || new Date().toISOString().slice(0, 10);
  const entrada = {
    fecha,
    primeraIncorporacion: h.primeraIncorporacion.primeraIncorporacion,
    totales: h.totales,
    altas: h.altas.map((x) => ({ nombre: x.nombre, slug: x.slug, url: x.url })),
    bajas: h.bajas.map((x) => ({ nombre: x.nombre, slug: x.slug, url: x.url })),
    cambios: h.cambios.map((x) => ({
      nombre: x.nombre, slug: x.slug,
      campos: x.campos.map((c) => c.campo),
      tarjetaAnadida: x.tarjetaAnadida,
      gratisAPago: x.gratisAPago.cambio,
    })),
    enlacesRotosMock: h.enlacesRotos.length,
    mexicoNoVerificado: h.mexicoNoVerificado.length,
    conTarjeta: h.conTarjeta.length,
  };
  if (h.enlacesComprobacion) entrada.enlacesComprobacion = h.enlacesComprobacion.resumen;
  return entrada;
}

/** Ruta canónica para comparar: realpath si existe, si no la resuelta. */
function rutaCanonica(ruta) {
  const resuelta = path.resolve(ruta);
  try {
    return fs.realpathSync(resuelta);
  } catch {
    return resuelta;
  }
}

/**
 * Rechaza escribir sobre una ruta protegida (los snapshots --antes/
 * --despues y cualquier otra entrada): la patrulla nunca pisa el catálogo.
 */
function validarRutaEscritura(ruta, protegidas = [], etiqueta = 'salida') {
  const destino = rutaCanonica(ruta);
  for (const protegida of protegidas) {
    if (protegida && rutaCanonica(protegida) === destino) {
      throw new Error(`--${etiqueta} coincide con una ruta de entrada (${protegida}); no se escribe sobre el catálogo ni sus snapshots.`);
    }
  }
  return destino;
}

/**
 * Escribe la salida sin pisar un archivo existente salvo --sobrescribir.
 * Usa flag 'wx' (falla si existe) cuando no se permite sobrescribir.
 */
function escribirSalida(ruta, contenido, opciones = {}) {
  validarRutaEscritura(ruta, opciones.protegidas || [], 'salida');
  try {
    fs.writeFileSync(path.resolve(ruta), contenido, { encoding: 'utf8', flag: opciones.sobrescribir ? 'w' : 'wx' });
  } catch (error) {
    if (error.code === 'EEXIST') {
      throw new Error(`La salida ${ruta} ya existe; no se sobrescribe sin --sobrescribir.`);
    }
    throw error;
  }
}

/** Lee el historial existente: {version, dias:[...]} o un arreglo de días. */
function leerHistorial(ruta) {
  if (!fs.existsSync(ruta)) return { version: 1, dias: [] };
  const datos = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  const dias = Array.isArray(datos) ? datos : datos && datos.dias;
  if (!Array.isArray(dias)) throw new Error(`El historial ${ruta} no tiene el formato esperado ({dias:[...]}).`);
  return { version: 1, dias };
}

/**
 * Añade la entrada de un día al historial JSON sin pisar nada:
 * - Día nuevo: se añade (append por fecha, ordenado por fecha).
 * - Mismo día ya presente: error sin tocar el archivo, salvo
 *   --sobrescribir, que reemplaza solo la entrada de ese día.
 * - Nunca escribe sobre rutas protegidas (--antes/--despues).
 */
function guardarHistorial(ruta, entrada, opciones = {}) {
  validarRutaEscritura(ruta, opciones.protegidas || [], 'historial');
  const historialArchivo = leerHistorial(path.resolve(ruta));
  const indice = historialArchivo.dias.findIndex((d) => d && d.fecha === entrada.fecha);
  let accion;
  if (indice >= 0) {
    if (!opciones.sobrescribir) {
      throw new Error(`El historial ya tiene una entrada para ${entrada.fecha}; no se pisa sin --sobrescribir.`);
    }
    historialArchivo.dias[indice] = entrada;
    accion = 'reemplazado';
  } else {
    historialArchivo.dias.push(entrada);
    accion = fs.existsSync(ruta) ? 'anadido' : 'creado';
  }
  historialArchivo.dias.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)));
  fs.writeFileSync(path.resolve(ruta), `${JSON.stringify(historialArchivo, null, 2)}\n`, 'utf8');
  return { accion, dias: historialArchivo.dias.length };
}

// ---------------------------------------------------------------- CLI ---

function leerJson(ruta) {
  return JSON.parse(fs.readFileSync(ruta, 'utf8'));
}

/** Lista explícita de dominios: JSON (arreglo) o texto, un host por línea. */
function leerDominios(ruta) {
  const contenido = fs.readFileSync(ruta, 'utf8').trim();
  if (contenido.startsWith('[')) {
    const datos = JSON.parse(contenido);
    if (!Array.isArray(datos)) throw new Error('--dominios: se espera un arreglo JSON de hostnames o texto con un host por línea.');
    return datos.map((d) => String(d).trim().toLowerCase()).filter(Boolean);
  }
  return contenido.split(/\r?\n/).map((l) => l.replace(/#.*$/, '').trim().toLowerCase()).filter(Boolean);
}

function enteroAcotadoCli(valor, flag, minimo, maximo) {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < minimo || n > maximo) {
    throw new Error(`${flag} debe ser un entero entre ${minimo} y ${maximo} (recibido: ${valor}).`);
  }
  return n;
}

function parsearArgs(argv) {
  const args = { offline: true, formato: 'md', comprobarEnlaces: false, sobrescribir: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--antes') args.antes = argv[++i];
    else if (arg === '--despues') args.despues = argv[++i];
    else if (arg === '--estados') args.estados = argv[++i];
    else if (arg === '--salida') args.salida = argv[++i];
    else if (arg === '--historial') args.historial = argv[++i];
    else if (arg === '--fecha') args.fecha = argv[++i];
    else if (arg === '--formato') args.formato = argv[++i];
    else if (arg === '--dominios') args.dominios = argv[++i];
    else if (arg === '--timeout-ms') args.timeoutMs = enteroAcotadoCli(argv[++i], '--timeout-ms', 100, 30000);
    else if (arg === '--concurrencia') args.concurrencia = enteroAcotadoCli(argv[++i], '--concurrencia', 1, 5);
    else if (arg === '--comprobar-enlaces') args.comprobarEnlaces = true;
    else if (arg === '--sobrescribir') args.sobrescribir = true;
    else if (arg === '--offline') args.offline = true;
    else if (arg === '--online') args.online = true;
    else if (arg === '--ayuda' || arg === '-h' || arg === '--help') args.ayuda = true;
    else throw new Error(`Argumento no reconocido: ${arg} (usa --ayuda)`);
  }
  if (args.fecha && !/^\d{4}-\d{2}-\d{2}$/.test(args.fecha)) {
    throw new Error(`--fecha debe ser YYYY-MM-DD (recibido: ${args.fecha}).`);
  }
  return args;
}

const AYUDA = `Patrulla en seco de Corevia (dry-run, offline por defecto, sin dependencias)

Uso:
  node tools/patrulla-seca/patrulla.js [--antes a.json] [--despues b.json]
      [--estados estados-http.json] [--formato md|json] [--offline]
      [--salida resumen.md] [--historial historial.json] [--fecha YYYY-MM-DD]
      [--sobrescribir]
      [--comprobar-enlaces [--dominios dominios.txt]
                           [--timeout-ms 8000] [--concurrencia 3]]

Sin argumentos usa los fixtures de ejemplo incluidos.
Por defecto no hace peticiones de red ni escribe archivos: solo stdout.
--online se rechaza siempre; el único modo con red es --comprobar-enlaces:
  solo HTTPS, solo hostnames presentes en el catálogo analizado (lista
  cerrada; --dominios solo la restringe más), redirects no seguidos (3xx se
  reporta como incierto con su destino), sin cookies, HEAD con fallback GET
  si 405/501, timeout por petición (100..30000 ms) y concurrencia 1..5.
  2xx vivo; 404/410 roto; 401/403/429/5xx/3xx/timeout/error = incierto.
--salida escribe el resumen y --historial añade la entrada del día
  (append por fecha). Ninguna sobrescribe lo existente sin --sobrescribir,
  y ninguna puede coincidir con --antes/--despues.
`;

async function main(argv = process.argv.slice(2)) {
  const args = parsearArgs(argv);
  if (args.ayuda) {
    process.stdout.write(AYUDA);
    return 0;
  }
  if (args.online) {
    process.stderr.write('Error: --online está desactivado. La patrulla es offline por defecto; el único modo con red es --comprobar-enlaces, con sus límites.\n');
    return 2;
  }
  const dir = __dirname;
  const rutaAntes = args.antes ? path.resolve(args.antes) : path.join(dir, 'fixture-a.json');
  const rutaDespues = args.despues ? path.resolve(args.despues) : path.join(dir, 'fixture-b.json');
  const protegidas = [rutaAntes, rutaDespues];
  const fecha = args.fecha || new Date().toISOString().slice(0, 10);

  // Validaciones de escritura ANTES de leer/comprobar: nunca pisar el
  // catálogo, ni una salida existente, ni el día ya registrado.
  if (args.salida && args.historial && rutaCanonica(args.salida) === rutaCanonica(args.historial)) {
    throw new Error('--salida y --historial no pueden ser el mismo archivo.');
  }
  if (args.salida) {
    validarRutaEscritura(args.salida, protegidas, 'salida');
    if (!args.sobrescribir && fs.existsSync(path.resolve(args.salida))) {
      throw new Error(`La salida ${args.salida} ya existe; no se sobrescribe sin --sobrescribir.`);
    }
  }
  if (args.historial) {
    validarRutaEscritura(args.historial, protegidas, 'historial');
    const existente = leerHistorial(path.resolve(args.historial));
    if (!args.sobrescribir && existente.dias.some((d) => d && d.fecha === fecha)) {
      throw new Error(`El historial ya tiene una entrada para ${fecha}; no se pisa sin --sobrescribir.`);
    }
  }

  const antes = leerJson(rutaAntes);
  const despues = leerJson(rutaDespues);
  const estadosHttp = args.estados
    ? leerJson(path.resolve(args.estados))
    : (args.antes || args.despues ? {} : leerJson(path.join(dir, 'estados-http.json')));

  const opciones = { estadosHttp, fecha };
  if (args.comprobarEnlaces) {
    opciones.enlacesComprobacion = await comprobarEnlaces(despues, {
      dominios: args.dominios ? leerDominios(path.resolve(args.dominios)) : undefined,
      timeoutMs: args.timeoutMs,
      concurrencia: args.concurrencia,
    });
  }

  const salida = args.formato === 'json'
    ? `${JSON.stringify(analizar(antes, despues, opciones), null, 2)}\n`
    : resumenDiario(antes, despues, opciones);

  if (args.salida) {
    escribirSalida(args.salida, salida, { sobrescribir: args.sobrescribir, protegidas });
    process.stdout.write(`Resumen escrito en ${args.salida} (dry-run, sin publicar nada).\n`);
  } else {
    process.stdout.write(salida.endsWith('\n') ? salida : `${salida}\n`);
  }
  if (args.historial) {
    const { accion, dias } = guardarHistorial(
      args.historial, entradaHistorial(antes, despues, opciones),
      { sobrescribir: args.sobrescribir, protegidas },
    );
    process.stdout.write(`Historial ${accion} en ${args.historial} (${dias} día(s) registrado(s)).\n`);
  }
  return 0;
}

if (require.main === module) {
  main().then(
    (codigo) => { process.exitCode = codigo; },
    (error) => {
      process.stderr.write(`Error: ${error.message}\n`);
      process.exitCode = 1;
    },
  );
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
  comprobarEnlaces,
  dominiosDelCatalogo,
  dominiosPermitidos,
  requiereTarjeta,
  disponibilidadMexico,
  cambioGratisAPago,
  historial,
  analizar,
  resumenDiario,
  entradaHistorial,
  escribirSalida,
  leerHistorial,
  guardarHistorial,
  leerDominios,
  parsearArgs,
  main,
};
