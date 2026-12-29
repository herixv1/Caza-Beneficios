'use strict';
/** Pruebas de la patrulla en seco. Ejecutar: node --test tools/patrulla-seca/patrulla.test.js */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const p = require('./patrulla.js');
const leer = (f) => JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8'));
const A = leer('fixture-a.json');
const B = leer('fixture-b.json');
const ESTADOS = leer('estados-http.json');

test('primera incorporación: vacío/null -> catálogo nuevo', () => {
  assert.equal(p.detectarPrimeraIncorporacion(null, B).primeraIncorporacion, true);
  assert.equal(p.detectarPrimeraIncorporacion({ suscripciones: [] }, B).primeraIncorporacion, true);
  assert.equal(p.detectarPrimeraIncorporacion(A, B).primeraIncorporacion, false);
  assert.equal(p.detectarPrimeraIncorporacion(null, null).primeraIncorporacion, false);
});

test('normalizarCatalogo aplana secciones y acepta arreglos', () => {
  assert.equal(p.normalizarCatalogo(A).length, 4);
  assert.equal(p.normalizarCatalogo([{ nombre: 'X' }]).length, 1);
  assert.deepEqual(p.normalizarCatalogo(null), []);
  assert.equal(p.normalizarCatalogo(A)[0].seccion, 'suscripciones');
});

test('cambios de condiciones: diff de alertas/limite/plazo/beneficio', () => {
  const antes = p.normalizarCatalogo(A).find((x) => x.slug === 'ejemplo-ia');
  const despues = p.normalizarCatalogo(B).find((x) => x.slug === 'ejemplo-ia');
  const campos = p.cambiosDeCondiciones(antes, despues).map((c) => c.campo);
  assert.deepEqual(campos.sort(), ['alertas', 'limite', 'plazo']);
  assert.deepEqual(p.cambiosDeCondiciones(antes, antes), []);
});

test('enlaces rotos: mock 404 y URL inválida, sin red', () => {
  const { rotos, noComprobados } = p.detectarEnlacesRotos(B, ESTADOS);
  assert.equal(rotos.length, 1);
  assert.equal(rotos[0].slug, 'ejemplo-ia');
  assert.equal(rotos[0].codigoHttp, 404);
  assert.equal(noComprobados.length, 0);

  const r2 = p.detectarEnlacesRotos(
    [{ nombre: 'Malo', slug: 'malo', url: 'no-es-url' }, { nombre: 'SinDato', slug: 'sd', url: 'https://example.com/x' }],
    {},
  );
  assert.equal(r2.rotos.length, 1);
  assert.equal(r2.rotos[0].motivo, 'url-invalida');
  // Sin dato en el mock NO se afirma que el enlace funcione.
  assert.equal(r2.noComprobados.length, 1);
  assert.equal(r2.noComprobados[0].estado, 'no-comprobado-offline');
});

test('requiere tarjeta: positivo, negativo y no consta', () => {
  assert.equal(p.requiereTarjeta({ alertas: 'Requiere tarjeta de crédito' }).requiere, true);
  assert.equal(p.requiereTarjeta({ alertas: 'Sin tarjeta; correo institucional' }).requiere, false);
  assert.equal(p.requiereTarjeta({ alertas: 'Requiere correo institucional' }).requiere, null);
  assert.equal(p.requiereTarjeta({}).requiere, null);
});

test('disponibilidad México: solo si el dato lo indica', () => {
  assert.equal(p.disponibilidadMexico({ alertas: 'Disponible en México' }).estado, 'confirmado');
  assert.equal(p.disponibilidadMexico({ alertas: 'México no confirmado explícitamente' }).estado, 'no-verificado');
  assert.equal(p.disponibilidadMexico({ alertas: 'Solo en Estados Unidos' }).estado, 'no-disponible');
  assert.equal(p.disponibilidadMexico({ alertas: 'Requiere correo institucional' }).estado, 'no-verificado');
  assert.equal(p.disponibilidadMexico({}).estado, 'no-verificado');
});

test('cambio gratis -> pago', () => {
  const antes = p.normalizarCatalogo(A).find((x) => x.slug === 'ejemplo-curso');
  const despues = p.normalizarCatalogo(B).find((x) => x.slug === 'ejemplo-curso');
  assert.equal(p.cambioGratisAPago(antes, despues).cambio, true);
  assert.equal(p.cambioGratisAPago(antes, antes).cambio, false);
  assert.equal(p.cambioGratisAPago(null, despues).cambio, false);
});

test('historial: alta, baja, tarjeta añadida y México no verificado', () => {
  const h = p.historial(A, B, { estadosHttp: ESTADOS });
  assert.deepEqual(h.altas.map((x) => x.slug), ['ejemplo-nuevo']);
  assert.deepEqual(h.bajas.map((x) => x.slug), ['ejemplo-viejo']);
  const ia = h.cambios.find((x) => x.slug === 'ejemplo-ia');
  assert.equal(ia.tarjetaAnadida, true);
  const curso = h.cambios.find((x) => x.slug === 'ejemplo-curso');
  assert.equal(curso.gratisAPago.cambio, true);
  assert.ok(h.mexicoNoVerificado.some((x) => x.slug === 'ejemplo-nuevo'));
  assert.ok(h.mexicoNoVerificado.some((x) => x.slug === 'ejemplo-curso'));
  assert.equal(h.enlacesRotos.length, 1);
});

test('resumen diario en Markdown menciona los casos clave', () => {
  const md = p.resumenDiario(A, B, { estadosHttp: ESTADOS, fecha: '2026-12-29' });
  assert.match(md, /Resumen de patrulla en seco — 2026-12-29/);
  assert.match(md, /Ejemplo Nuevo/);
  assert.match(md, /Ejemplo Viejo/);
  assert.match(md, /requiere tarjeta/i);
  assert.match(md, /gratis a pago/i);
  assert.match(md, /HTTP 404/);
  assert.match(md, /México no verificado/);
});

test('CLI sin argumentos usa fixtures y solo imprime en stdout', () => {
  const salida = execFileSync(process.execPath, [path.join(__dirname, 'patrulla.js')], { encoding: 'utf8' });
  assert.match(salida, /Resumen de patrulla en seco/);
  assert.match(salida, /Ejemplo Nuevo/);
});

test('CLI --antes/--despues con fixtures explícitos', () => {
  const salida = execFileSync(process.execPath, [
    path.join(__dirname, 'patrulla.js'),
    '--antes', path.join(__dirname, 'fixture-a.json'),
    '--despues', path.join(__dirname, 'fixture-b.json'),
    '--estados', path.join(__dirname, 'estados-http.json'),
  ], { encoding: 'utf8' });
  assert.match(salida, /HTTP 404/);
});

test('CLI --online se rechaza: nunca hay peticiones reales', () => {
  assert.throws(
    () => execFileSync(process.execPath, [path.join(__dirname, 'patrulla.js'), '--online'], { encoding: 'utf8', stdio: 'pipe' }),
    (error) => error.status === 2 && /desactivado/.test(String(error.stderr)),
  );
});

// ---------------------------------------------------------------------
// México con el criterio de la UI (esMexico en public/app.js): evidencia
// afirmativa por cláusula; dudas/negaciones y la hora no afirman.
// ---------------------------------------------------------------------

test('México UI: dudas tipo Sybil/SOLIDWORKS y hora Mexicali quedan fuera', () => {
  // Sybil-like: «Confirmar México» es duda, no afirmación.
  const sybil = p.disponibilidadMexico({ nombre: 'Sybil ejemplo', alertas: 'Confirmar México antes de canjear' });
  assert.equal(sybil.estado, 'no-verificado');
  assert.match(sybil.evidencia, /duda/);
  // SOLIDWORKS-like: «sin vacante» excluye; verificar/depende también dudan.
  const solid = p.disponibilidadMexico({ nombre: 'SOLIDWORKS ejemplo', alertas: 'Sin vacante en México; verificar disponibilidad' });
  assert.notEqual(solid.estado, 'confirmado');
  assert.equal(solid.estado, 'no-disponible');
  assert.equal(p.disponibilidadMexico({ alertas: 'Disponible en México, depende de la región' }).estado, 'no-verificado');
  assert.equal(p.disponibilidadMexico({ beneficio: 'Verificar en México si aplica' }).estado, 'no-verificado');
  // Mera hora: el plazo nunca es evidencia y «09:00 Mexicali» no afirma.
  assert.equal(p.disponibilidadMexico({ plazo: 'Cierra 09:00 Mexicali', alertas: 'Sin tarjeta' }).estado, 'no-verificado');
  assert.equal(p.disponibilidadMexico({ alertas: 'Cierra a las 09:00 Mexicali' }).estado, 'no-verificado');
  assert.equal(p.disponibilidadMexico({ limite: 'Solo México' }).estado, 'no-verificado');
});

test('México UI: afirmativo por cláusula e identidad dentro; título manda', () => {
  assert.equal(p.disponibilidadMexico({ beneficio: 'Gratis; disponible en México' }).estado, 'confirmado');
  assert.equal(p.disponibilidadMexico({ alertas: 'Sin tarjeta; aplica en México' }).estado, 'confirmado');
  // Identidad: mención de lugar/oferta sin duda (como «Movistar México»).
  assert.equal(p.disponibilidadMexico({ proveedor: 'Movistar México' }).estado, 'confirmado');
  assert.equal(p.disponibilidadMexico({ nombre: 'Practicante de sistemas Mexicali' }).estado, 'confirmado');
  // Duda en otra cláusula no borra la afirmativa (paridad con la UI).
  assert.equal(p.disponibilidadMexico({ alertas: 'Disponible en México; confirmar fecha de cierre' }).estado, 'confirmado');
  // «No verificado» en el título prevalece sobre la afirmación.
  const titulo = p.disponibilidadMexico({ nombre: 'Ejemplo No verificado', alertas: 'Disponible en México' });
  assert.equal(titulo.estado, 'no-verificado');
  assert.match(titulo.evidencia, /título/);
  // Exclusión explícita sin afirmación: no-disponible con evidencia.
  const excluido = p.disponibilidadMexico({ alertas: 'No disponible en México' });
  assert.equal(excluido.estado, 'no-disponible');
  assert.ok(excluido.evidencia);
});

// ---------------------------------------------------------------------
// Comprobación de enlaces con fetch mock inyectado: NUNCA red real.
// ---------------------------------------------------------------------

function fetchMock(respuestas, llamadas = []) {
  return async (url, opciones) => {
    llamadas.push({ url, metodo: opciones.method, opciones });
    const r = respuestas[url];
    if (r instanceof Error) throw r;
    if (typeof r === 'function') return r(url, opciones);
    const codigo = typeof r === 'number' ? r : r.codigo;
    const cabeceras = (r && r.cabeceras) || {};
    return { status: codigo, headers: { get: (n) => cabeceras[n.toLowerCase()] || null }, body: { cancel: async () => {} } };
  };
}
const item = (slug, url) => ({ nombre: slug, slug, url });

test('comprobarEnlaces: clasificación 2xx/404/410/401/403/429/5xx con mock', async () => {
  const items = [200, 404, 410, 401, 403, 429, 500].map((c) => item(`c${c}`, `https://example.com/${c}`));
  const respuestas = Object.fromEntries(items.map((i) => [i.url, Number(i.slug.slice(1))]));
  const llamadas = [];
  const { resultados, resumen } = await p.comprobarEnlaces(items, { fetchImpl: fetchMock(respuestas, llamadas) });
  const porSlug = Object.fromEntries(resultados.map((r) => [r.slug, r]));
  assert.equal(porSlug.c200.estado, 'vivo');
  assert.equal(porSlug.c404.estado, 'roto');
  assert.equal(porSlug.c410.estado, 'roto');
  for (const c of [401, 403, 429, 500]) assert.equal(porSlug[`c${c}`].estado, 'incierto', `HTTP ${c} no afirma roto`);
  assert.deepEqual(resumen, { total: 7, vivos: 1, rotos: 2, inciertos: 4, noComprobados: 0 });
  // HEAD, redirect manual, sin cookies.
  assert.ok(llamadas.every((l) => l.metodo === 'HEAD'));
  assert.ok(llamadas.every((l) => l.opciones.redirect === 'manual' && l.opciones.credentials === 'omit'));
  assert.ok(llamadas.every((l) => !('cookie' in Object.fromEntries(Object.keys(l.opciones.headers).map((k) => [k.toLowerCase(), 1])))));
});

test('comprobarEnlaces: redirect manual no se sigue y reporta destino', async () => {
  const llamadas = [];
  const { resultados } = await p.comprobarEnlaces(
    [item('redir', 'https://example.com/viejo')],
    { fetchImpl: fetchMock({ 'https://example.com/viejo': { codigo: 301, cabeceras: { location: 'https://otro.example/nuevo' } } }, llamadas) },
  );
  assert.equal(resultados[0].estado, 'incierto');
  assert.equal(resultados[0].motivo, 'redireccion-no-seguida');
  assert.equal(resultados[0].redireccionA, 'https://otro.example/nuevo');
  assert.equal(llamadas.length, 1); // el destino nunca se visita
});

test('comprobarEnlaces: HEAD 405 cae a GET; timeout y error de red = incierto', async () => {
  const llamadas = [];
  const fetchImpl = async (url, opciones) => {
    llamadas.push({ url, metodo: opciones.method });
    if (url.endsWith('/sin-head')) return { status: opciones.method === 'HEAD' ? 405 : 200, headers: { get: () => null }, body: { cancel: async () => {} } };
    if (url.endsWith('/lento')) {
      return new Promise((_, rechazar) => {
        opciones.signal.addEventListener('abort', () => {
          const e = new Error('abortado'); e.name = 'AbortError'; rechazar(e);
        });
      });
    }
    throw new Error('ECONNRESET simulado');
  };
  const { resultados } = await p.comprobarEnlaces(
    [item('a', 'https://example.com/sin-head'), item('b', 'https://example.com/lento'), item('c', 'https://example.com/caido')],
    { fetchImpl, timeoutMs: 50 },
  );
  assert.equal(resultados[0].estado, 'vivo');
  assert.equal(resultados[0].metodo, 'GET');
  assert.deepEqual(llamadas.filter((l) => l.url.endsWith('/sin-head')).map((l) => l.metodo), ['HEAD', 'GET']);
  assert.equal(resultados[1].estado, 'incierto');
  assert.equal(resultados[1].motivo, 'timeout');
  assert.equal(resultados[2].estado, 'incierto');
  assert.equal(resultados[2].motivo, 'error-de-red');
});

test('comprobarEnlaces: http y host fuera de la lista cerrada no se consultan', async () => {
  const llamadas = [];
  const items = [
    item('http', 'http://example.com/x'),
    item('fuera', 'https://fuera.example/x'),
    item('dentro', 'https://example.com/x'),
    item('sin-url', null),
  ];
  const { resultados, dominios } = await p.comprobarEnlaces(items, {
    fetchImpl: fetchMock({ 'https://example.com/x': 200, 'https://fuera.example/x': 200 }, llamadas),
    dominios: ['example.com'], // restringe la lista derivada del catálogo
  });
  assert.deepEqual(dominios, ['example.com']);
  assert.equal(resultados[0].estado, 'no-comprobado');
  assert.match(resultados[0].motivo, /esquema-no-https/);
  assert.equal(resultados[1].estado, 'no-comprobado');
  assert.equal(resultados[1].motivo, 'host-fuera-de-lista-cerrada');
  assert.equal(resultados[2].estado, 'vivo');
  assert.equal(resultados[3].motivo, 'sin-url');
  assert.deepEqual(llamadas.map((l) => l.url), ['https://example.com/x']);
  // La lista explícita nunca amplía: un host ajeno al catálogo no entra.
  assert.deepEqual([...p.dominiosPermitidos(items, ['ajeno.example'])], []);
});

test('comprobarEnlaces: concurrencia acotada y orden preservado', async () => {
  let activas = 0;
  let maxActivas = 0;
  const fetchImpl = async () => {
    activas += 1;
    maxActivas = Math.max(maxActivas, activas);
    await new Promise((r) => setTimeout(r, 15));
    activas -= 1;
    return { status: 200, headers: { get: () => null }, body: { cancel: async () => {} } };
  };
  const items = Array.from({ length: 9 }, (_, i) => item(`i${i}`, `https://example.com/${i}`));
  const { resultados } = await p.comprobarEnlaces(items, { fetchImpl, concurrencia: 2 });
  assert.ok(maxActivas <= 2, `máximo en vuelo ${maxActivas} <= 2`);
  assert.deepEqual(resultados.map((r) => r.slug), items.map((i) => i.slug));
});

test('CLI --online junto a --comprobar-enlaces también se rechaza', () => {
  assert.throws(
    () => execFileSync(process.execPath, [path.join(__dirname, 'patrulla.js'), '--online', '--comprobar-enlaces'], { encoding: 'utf8', stdio: 'pipe' }),
    (error) => error.status === 2 && /--comprobar-enlaces/.test(String(error.stderr)),
  );
  // Flags acotados: fuera de rango es error, sin red.
  assert.throws(() => p.parsearArgs(['--concurrencia', '9']), /entre 1 y 5/);
  assert.throws(() => p.parsearArgs(['--timeout-ms', '50']), /entre 100 y 30000/);
});

// ---------------------------------------------------------------------
// Salida local e historial por día (en directorio temporal).
// ---------------------------------------------------------------------

const os = require('node:os');
function dirTemporal(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'patrulla-seca-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('escribirSalida: no pisa sin --sobrescribir ni rutas protegidas', (t) => {
  const dir = dirTemporal(t);
  const salida = path.join(dir, 'resumen.md');
  p.escribirSalida(salida, 'uno');
  assert.throws(() => p.escribirSalida(salida, 'dos'), /ya existe/);
  assert.equal(fs.readFileSync(salida, 'utf8'), 'uno');
  p.escribirSalida(salida, 'dos', { sobrescribir: true });
  assert.equal(fs.readFileSync(salida, 'utf8'), 'dos');
  const snapshot = path.join(dir, 'despues.json');
  fs.writeFileSync(snapshot, '{}');
  assert.throws(
    () => p.escribirSalida(snapshot, 'x', { sobrescribir: true, protegidas: [snapshot] }),
    /no se escribe sobre el catálogo/,
  );
  assert.equal(fs.readFileSync(snapshot, 'utf8'), '{}');
});

test('guardarHistorial: append por día, mismo día no se pisa sin flag', (t) => {
  const dir = dirTemporal(t);
  const ruta = path.join(dir, 'historial.json');
  const dia1 = p.entradaHistorial(A, B, { estadosHttp: ESTADOS, fecha: '2026-12-29' });
  assert.equal(dia1.primeraIncorporacion, false);
  assert.deepEqual(dia1.totales, { antes: 4, despues: 4 });
  assert.deepEqual(dia1.altas.map((x) => x.slug), ['ejemplo-nuevo']);
  assert.deepEqual(dia1.bajas.map((x) => x.slug), ['ejemplo-viejo']);
  assert.ok(dia1.cambios.length >= 2);

  assert.equal(p.guardarHistorial(ruta, dia1).accion, 'creado');
  const dia2 = { ...dia1, fecha: '2026-12-30' };
  assert.equal(p.guardarHistorial(ruta, dia2).accion, 'anadido');
  // Mismo día sin flag: error y archivo intacto.
  const antes = fs.readFileSync(ruta, 'utf8');
  assert.throws(() => p.guardarHistorial(ruta, { ...dia1, totales: { antes: 0, despues: 9 } }), /ya tiene una entrada/);
  assert.equal(fs.readFileSync(ruta, 'utf8'), antes);
  // Con flag reemplaza solo ese día; el otro queda igual.
  assert.equal(p.guardarHistorial(ruta, { ...dia1, totales: { antes: 0, despues: 9 } }, { sobrescribir: true }).accion, 'reemplazado');
  const dias = p.leerHistorial(ruta).dias;
  assert.deepEqual(dias.map((d) => d.fecha), ['2026-12-29', '2026-12-30']);
  assert.deepEqual(dias[0].totales, { antes: 0, despues: 9 });
  assert.deepEqual(dias[1].totales, { antes: 4, despues: 4 });
  // Primera incorporación queda registrada como tal.
  assert.equal(p.entradaHistorial(null, B, { fecha: '2026-12-28' }).primeraIncorporacion, true);
});

test('CLI --salida/--historial en temporal; salida sobre snapshot rechazada', (t) => {
  const dir = dirTemporal(t);
  const salida = path.join(dir, 'resumen.md');
  const historialRuta = path.join(dir, 'historial.json');
  const base = [
    path.join(__dirname, 'patrulla.js'),
    '--antes', path.join(__dirname, 'fixture-a.json'),
    '--despues', path.join(__dirname, 'fixture-b.json'),
    '--estados', path.join(__dirname, 'estados-http.json'),
    '--fecha', '2026-12-29',
  ];
  const out = execFileSync(process.execPath, [...base, '--salida', salida, '--historial', historialRuta], { encoding: 'utf8' });
  assert.match(out, /Resumen escrito/);
  assert.match(fs.readFileSync(salida, 'utf8'), /Ejemplo Nuevo/);
  assert.equal(p.leerHistorial(historialRuta).dias.length, 1);
  // Repetir el mismo día sin --sobrescribir: error, sin pisar.
  assert.throws(
    () => execFileSync(process.execPath, [...base, '--salida', salida, '--historial', historialRuta], { encoding: 'utf8', stdio: 'pipe' }),
    (error) => error.status === 1 && /ya existe|ya tiene/.test(String(error.stderr)),
  );
  assert.equal(p.leerHistorial(historialRuta).dias.length, 1);
  // Con --sobrescribir sí, y sigue habiendo un solo día.
  execFileSync(process.execPath, [...base, '--salida', salida, '--historial', historialRuta, '--sobrescribir'], { encoding: 'utf8' });
  assert.equal(p.leerHistorial(historialRuta).dias.length, 1);
  // --salida coincidiendo con --despues (copia temporal): rechazado.
  const copia = path.join(dir, 'despues.json');
  fs.copyFileSync(path.join(__dirname, 'fixture-b.json'), copia);
  const contenidoCopia = fs.readFileSync(copia, 'utf8');
  assert.throws(
    () => execFileSync(process.execPath, [path.join(__dirname, 'patrulla.js'), '--despues', copia, '--salida', copia, '--sobrescribir'], { encoding: 'utf8', stdio: 'pipe' }),
    (error) => error.status === 1 && /no se escribe sobre el catálogo/.test(String(error.stderr)),
  );
  assert.equal(fs.readFileSync(copia, 'utf8'), contenidoCopia);
});

test('resumen con comprobación inyectada distingue vivo/roto/incierto', async () => {
  const comprobacion = await p.comprobarEnlaces(B, {
    fetchImpl: fetchMock({
      'https://example.com/nube': 200,
      'https://example.com/ia': 404,
      'https://example.com/curso': 403,
      'https://example.com/nuevo': { codigo: 302, cabeceras: { location: 'https://example.com/otro' } },
    }),
  });
  const md = p.resumenDiario(A, B, { estadosHttp: ESTADOS, fecha: '2026-12-29', enlacesComprobacion: comprobacion });
  assert.match(md, /Comprobación de enlaces en red/);
  assert.match(md, /Vivos: 1 · Rotos \(404\/410\): 1 · Inciertos\/bloqueo: 2 · No comprobados: 0/);
  assert.match(md, /Incierto: Ejemplo Curso.*bloqueo-o-limite, HTTP 403/);
  assert.match(md, /https:\/\/example\.com\/otro \(no seguido\)/);
  // JSON también lo distingue.
  const json = p.analizar(A, B, { estadosHttp: ESTADOS, enlacesComprobacion: comprobacion });
  assert.equal(json.enlacesComprobacion.resumen.rotos, 1);
});
