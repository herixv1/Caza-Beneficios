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
