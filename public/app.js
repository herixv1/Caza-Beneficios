'use strict';
/* Corevia V2.0 — datos solo vía fetch('beneficios.json').
   Claves localStorage: se conservan las del sitio anterior para no perder datos:
   cbg-favoritos, cbg-canjeados (arrays de claves compuestas seccion:slug;
   las claves viejas solo-slug se migran sin perderse), cbg-tema ('claro'|'oscuro').
   Nuevas: corevia-pasantias (objeto pasantias:slug->estado), corevia-recientes,
   corevia-vista, corevia-sidebar. */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

const store = {
  getSet(key) { try { return new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch { return new Set(); } },
  setSet(key, set) { try { localStorage.setItem(key, JSON.stringify([...set])); } catch {} },
  getJSON(key, fb) { try { return JSON.parse(localStorage.getItem(key)) ?? fb; } catch { return fb; } },
  setJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch {} },
};
const favoritos = store.getSet('cbg-favoritos');
const canjeados = store.getSet('cbg-canjeados');
const seguimiento = store.getJSON('corevia-pasantias', {}); // slug -> estado
let recientes = store.getJSON('corevia-recientes', []);
let vista = localStorage.getItem('corevia-vista') === 'cuadricula' ? 'cuadricula' : 'lista';

const ICONS = {
  inicio: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  explorar: '<circle cx="12" cy="12" r="10"/><path d="m16.24 7.76-2.12 6.36-6.36 2.12 2.12-6.36z"/>',
  aprender: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  carrera: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  universidad: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-3.5"/><path d="M22 10v6"/>',
  espacio: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-6 8-6s8 2 8 6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  star: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z"/>',
  panel: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M9 3v18"/><path d="m16 15-3-3 3-3"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01"/>',
  ext: '<path d="M15 3h6v6"/><path d="M10 14 21 3"/><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3z"/><path d="M12 9v4m0 4h.01"/>',
  spark: '<path d="M12 3v3m0 12v3M5.6 5.6l2.2 2.2m8.4 8.4 2.2 2.2M3 12h3m12 0h3M5.6 18.4l2.2-2.2m8.4-8.4 2.2-2.2"/><circle cx="12" cy="12" r="3"/>',
  award: '<circle cx="12" cy="8" r="6"/><path d="M15.5 13 17 22l-5-3-5 3 1.5-9"/>',
  trash: '<path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m3 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m17 8-5-5-5 5M12 3v12"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/>',
  bookmark: '<path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3"/><path d="M2 14h4M10 8h4M18 16h4"/>',
  layers: '<path d="m12 2 9 5-9 5-9-5z"/><path d="m3 12 9 5 9-5"/><path d="m3 17 9 5 9-5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  more: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  sparkle: '<path d="M12 2c.7 5.8 3.5 8.6 9.3 9.3-5.8.7-8.6 3.5-9.3 9.3-.7-5.8-3.5-8.6-9.3-9.3C8.5 10.6 11.3 7.8 12 2z" fill="currentColor" stroke="none"/>',
  grad: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12.5V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-3.5"/><path d="M22 10v6"/>',
  db: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  cloud: '<path d="M17.5 19a4.5 4.5 0 0 0 .4-9A7 7 0 0 0 4.3 12 3.5 3.5 0 0 0 6 19z"/>',
  key: '<circle cx="8" cy="16" r="5"/><path d="m11.5 12.5 9-9M17 7l3 3M14 10l2 2"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15 15 0 0 1 0 20 15 15 0 0 1 0-20z"/>',
  palette: '<circle cx="12" cy="12" r="10"/><circle cx="8" cy="10" r=".8" fill="currentColor"/><circle cx="12" cy="7" r=".8" fill="currentColor"/><circle cx="16" cy="10" r=".8" fill="currentColor"/><path d="M12 22a2.5 2.5 0 0 1 0-5h2a4 4 0 0 0 4-4"/>',
  game: '<path d="M6 12h4M8 10v4M15 13h.01M18 11h.01"/><path d="M17.3 5H6.7a4.7 4.7 0 0 0-4.6 5.6l1 5A3 3 0 0 0 8 17.6l1.6-1.6h4.8L16 17.6a3 3 0 0 0 4.9-2l1-5A4.7 4.7 0 0 0 17.3 5z"/>',
  cpu: '<rect x="5" y="5" width="14" height="14" rx="2"/><rect x="10" y="10" width="4" height="4"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
  code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4"/>',
  code2: '<path d="m8 6-6 6 6 6M16 6l6 6-6 6M13.5 4l-3 16"/>',
  wave: '<path d="M3 10v4M7.5 7v10M12 4v16M16.5 7v10M21 10v4"/>',
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10a7 7 0 0 0 14 0M12 19v3"/>',
  sparkles: '<path d="M11 4c.5 4.2 2.3 6 6.5 6.5-4.2.5-6 2.3-6.5 6.5-.5-4.2-2.3-6-6.5-6.5C8.7 10 10.5 8.2 11 4z"/><path d="M19 15c.25 2 1.1 2.85 3 3.1-1.9.25-2.75 1.1-3 3.1-.25-2-1.1-2.85-3-3.1 1.9-.25 2.75-1.1 3-3.1z"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  play: '<circle cx="12" cy="12" r="10"/><path d="m10 8 6 4-6 4z"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>',
  chevR: '<path d="m9 18 6-6-6-6"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
};
const ic = (n) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

const SECCIONES = [
  { id: 'inicio', label: 'Inicio', icon: 'inicio' },
  { id: 'explorar', label: 'Explorar', icon: 'explorar' },
  { id: 'aprender', label: 'Aprender', icon: 'aprender' },
  { id: 'carrera', label: 'Carrera', icon: 'carrera' },
  { id: 'universidad', label: 'Mi Universidad', icon: 'universidad' },
  { id: 'espacio', label: 'Mi Espacio', icon: 'espacio' },
];
/* Mapeo de categorías reales del JSON a categorías normalizadas (puede ser múltiple). */
const MAPA_CATEGORIAS = {
  'Estudiante': ['Software estudiantil'],
  'API IA': ['IA', 'APIs'], 'API búsqueda IA': ['IA', 'APIs'], 'API de voz': ['IA', 'APIs'],
  'IA imagen/video': ['IA'],
  'Base de datos': ['Bases de datos'],
  'Hosting': ['Hosting/servidores'], 'Nube': ['Hosting/servidores'],
  'Backend/hosting': ['Hosting/servidores'], 'Hosting/nube': ['Hosting/servidores'],
  'GPU/cómputo': ['Hosting/servidores', 'IA'], 'GPU / cómputo': ['Hosting/servidores', 'IA'],
  'GPU / Cómputo': ['Hosting/servidores', 'IA'], 'Almacenamiento': ['Hosting/servidores'],
  'Dominios': ['Dominios'],
  'Software': ['Herramientas dev'], 'Software gratis': ['Herramientas dev'], 'VPN': ['Herramientas dev'],
  'Diseño': ['Productividad'], 'Diseño/video': ['Productividad'], 'Cursos': ['Productividad'],
  'Juegos': ['Entretenimiento'], 'Música': ['Entretenimiento'], 'Video': ['Entretenimiento'],
  'Cupones': ['Entretenimiento'],
};
const CATEGORIAS = ['Suscripciones', 'Software estudiantil', 'IA', 'APIs', 'Hosting/servidores',
  'Bases de datos', 'Dominios', 'Herramientas dev', 'Productividad', 'Entretenimiento'];
const ESTADOS_PASANTIA = ['Guardada', 'Postulado', 'Entrevista', 'Oferta', 'Rechazado', 'Cerrado'];
const ORDEN_NIVEL = { S: 0, A: 1, B: 2, C: 3 };

let datos = null;
let seccion = 'inicio';
const filtros = { categoria: 'Todas', nivel: 'Todos', sinTarjeta: false, sinRenovacion: false,
  permanente: false, estudiantil: false, porVencer: false, correoInstitucional: false,
  mexico: false, ilimitado: false, orden: 'nivel', texto: '' };
let tabAprender = 'certificaciones';
let tabEspacio = 'favoritos';
let vistaCarrera = 'lista';
let tabExplorar = 'suscripciones';
let filtrosAbiertos = false;

/* Solo una fecha ISO explícita en el plazo cuenta como fecha límite;
   texto libre sin fecha no inventa vencimiento. Días de calendario en
   America/Tijuana (Mexicali), no horas transcurridas. */
const fechaEnPlazo = (plazo) => {
  const texto = String(plazo || '');
  const fechas = [...texto.matchAll(/(\d{4})-(\d{2})-(\d{2})/g)]
    .filter((m) => !/(abre|apertura|desde|inicia|inicio|comienza)\s*$/i
      .test(texto.slice(Math.max(0, m.index - 14), m.index).trimEnd() + ' ')
      && !/(abre|apertura|desde|inicia|inicio|comienza)[^0-9]{0,12}$/i
        .test(texto.slice(Math.max(0, m.index - 20), m.index)));
  if (!fechas.length) return null;
  const m = fechas[fechas.length - 1]; /* en rangos, el cierre es la última */
  const f = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return isNaN(f) ? null : f;
};
const hoyMexicali = () => {
  const [y, m, d] = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Tijuana',
    year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date()).split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const diasParaVencer = (item) => {
  const f = fechaEnPlazo(item.plazo);
  return f ? Math.round((f - hoyMexicali()) / 864e5) : null;
};
const textoItem = (i) => norm(`${i.nombre} ${i.proveedor} ${i.categoria} ${i.beneficio} ${i.alertas || ''} ${i.plazo || ''}`);
const esEstudiantil = (i) => /estudiante|institucional|sheerid|student|universitario/.test(textoItem(i));
const sinTarjeta = (i) => /sin tarjeta|no requiere tarjeta|no pide tarjeta|sin necesidad de tarjeta/.test(
  norm(`${i.beneficio || ''} ${i.alertas || ''} ${i.plazo || ''}`));
const sinRenovacion = (i) => /sin renovaci|no renueva|sin auto|sin renovacion automatica/.test(textoItem(i));
const esPermanente = (i) => i.estado === 'permanente'
  || /permanente|sin expiracion|always free|free forever|siempre gratis|sin fecha de (fin|vencimiento)/.test(
    norm(`${i.plazo || ''} ${i.alertas || ''} ${i.beneficio || ''}`));
/* Por vencer SOLO con fecha real en el plazo (0-14 días); el estado
   'por_vencer' sin fecha no basta como evidencia. */
const porVencer = (i) => {
  const d = diasParaVencer(i);
  return d !== null && d >= 0 && d <= 14;
};
const categoriasDe = (i) => ['Suscripciones', ...(MAPA_CATEGORIAS[i.categoria] || ['Productividad'])];
/* valor_usd puede venir como número o como texto numérico ("100");
   'no verificado'/null/0 no cuentan como valor comprobado. */
const valorNum = (i) => {
  const v = i ? i.valor_usd : null;
  if (typeof v === 'number') return v > 0 && isFinite(v) ? v : 0;
  if (typeof v === 'string' && /^\d+(\.\d+)?$/.test(v.trim())) {
    const n = Number(v.trim());
    return n > 0 ? n : 0;
  }
  return 0;
};
const todosItems = () => datos ? [
  ...datos.suscripciones.map((i) => ({ ...i, _tipo: 'Beneficio', _seccion: 'suscripciones', _key: `suscripciones:${i.slug}` })),
  ...datos.certificaciones.map((i) => ({ ...i, _tipo: 'Certificación', _seccion: 'certificaciones', _key: `certificaciones:${i.slug}` })),
  ...datos.pasantias.map((i) => ({ ...i, _tipo: 'Pasantía', _seccion: 'pasantias', _key: `pasantias:${i.slug}` })),
] : [];
const buscarItem = (key) => todosItems().find((i) => i._key === key);
/* Migración: claves viejas solo-slug -> compuestas. Un slug compartido entre
   secciones se expande a todas sus secciones para no perder el dato; el
   usuario puede desmarcar la que no era. Idempotente. */
function migrarClaves() {
  const items = todosItems();
  for (const set of [favoritos, canjeados]) {
    for (const k of [...set]) {
      if (k.includes(':')) continue;
      set.delete(k);
      items.filter((i) => i.slug === k).forEach((i) => set.add(i._key));
    }
  }
  for (const k of Object.keys(seguimiento)) {
    if (!k.includes(':')) { seguimiento[`pasantias:${k}`] = seguimiento[k]; delete seguimiento[k]; }
  }
  store.setSet('cbg-favoritos', favoritos);
  store.setSet('cbg-canjeados', canjeados);
  store.setJSON('corevia-pasantias', seguimiento);
}

function toast(msg, error = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (error ? ' error' : '');
  el.innerHTML = `${ic(error ? 'alert' : 'check')}<span>${esc(msg)}</span>`;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 3400);
}

/* ---------- Tarjetas ---------- */
function chips(item) {
  const d = diasParaVencer(item);
  const out = [];
  if (item.categoria) out.push(`<span class="chip">${esc(item.categoria)}</span>`);
  if (valorNum(item)) out.push(`<span class="chip value">$${valorNum(item)} USD</span>`);
  if (esNueva(item)) out.push('<span class="chip nueva">Nueva</span>');
  if (porVencer(item)) out.push(`<span class="chip warn">${ic('clock')}${d === 0 ? 'Vence hoy' : `Por vencer · ${d} d`}</span>`);
  else if (esPermanente(item)) out.push(`<span class="chip">${ic('check')}Permanente</span>`);
  if (sinTarjeta(item)) out.push('<span class="chip">Sin tarjeta</span>');
  if (esExclusiva(item)) out.push('<span class="chip exclusiva">Exclusiva</span>');
  if (esEstudiantil(item)) out.push('<span class="chip">Estudiantil</span>');
  if (esNoVerificado(item)) out.push('<span class="chip warn">No verificado</span>');
  return out.join('');
}
/* Insignias compactas para filas (misma evidencia que chips()). */
function insigniasFila(item, enDestacada = false) {
  const d = diasParaVencer(item);
  const out = [];
  if (!enDestacada && esNueva(item)) out.push('<span class="badge-mini nueva">Nueva</span>');
  if (!enDestacada && porVencer(item)) out.push(`<span class="badge-mini warn">Por vencer${d !== null ? ` · ${d} d` : ''}</span>`);
  else if (esPermanente(item)) out.push('<span class="badge-mini">Permanente</span>');
  if (sinTarjeta(item)) out.push('<span class="badge-mini">Sin tarjeta</span>');
  if (esExclusiva(item)) out.push('<span class="badge-mini">Exclusiva</span>');
  if (esNoVerificado(item)) out.push('<span class="badge-mini warn">No verificado</span>');
  return out.length ? `<span class="row-badges">${out.join('')}</span>` : '';
}
function tarjeta(item, opts = {}) {
  const fav = favoritos.has(item._key), canj = canjeados.has(item._key);
  const seguimientoHtml = opts.seguimiento ? `
    <label class="muted" style="font-size:12.5px">Seguimiento
      <select class="status-select" data-seguimiento="${esc(item._key)}" aria-label="Estado de seguimiento de ${esc(item.nombre)}">
        <option value="">Sin seguimiento</option>
        ${ESTADOS_PASANTIA.map((e) => `<option value="${e}" ${seguimiento[item._key] === e ? 'selected' : ''}>${e}</option>`).join('')}
      </select></label>` : '';
  return `<article class="card">
    <button type="button" class="card-top" data-detalle="${esc(item._key)}" style="text-align:left;padding:0"
      aria-label="Ver detalle de ${esc(item.nombre)}">
      ${logoTile(item)}
      <span class="card-head"><span class="title-line"><h3>${esc(item.nombre)}</h3>${nivelBadge(item)}</span><span class="provider">${esc(item.proveedor || '')}</span></span>
    </button>
    <p class="benefit">${esc(item.beneficio || '')}</p>
    <div class="card-meta">${chips(item)}</div>
    ${seguimientoHtml}
    <div class="card-actions">
      <button type="button" class="act-btn ${fav ? 'on' : ''}" data-fav="${esc(item._key)}" aria-pressed="${fav}">${ic('star')}Favorito</button>
      <button type="button" class="act-btn ${canj ? 'on' : ''}" data-canj="${esc(item._key)}" aria-pressed="${canj}">${ic('check')}Canjeado</button>
      <button type="button" class="act-btn" data-accion="requisitos" data-valor="${esc(item._key)}"
        aria-expanded="false" aria-label="Vista rápida de requisitos de ${esc(item.nombre)}">Requisitos</button>
      <button type="button" class="act-btn" data-detalle="${esc(item._key)}">Detalle</button>
    </div>
  </article>`;
}
const gridHtml = (items, opts) => items.length
  ? `<div class="grid ${vista === 'lista' ? 'list' : ''}">${items.map((i) => tarjeta(i, opts)).join('')}</div>`
  : '';
const vacio = (titulo, texto) => `<div class="empty">${ic('inbox')}<b>${esc(titulo)}</b>${esc(texto)}</div>`;
const proximamente = (titulo, texto) => `<div class="soon">${ic('clock')}<div><b>${esc(titulo)} — Próximamente</b><p>${esc(texto)}</p></div></div>`;
const ordenar = (items) => [...items].sort((a, b) => {
  switch (filtros.orden) {
    case 'valor': return valorNum(b) - valorNum(a);
    case 'nombre': return a.nombre.localeCompare(b.nombre, 'es');
    case 'vencimiento': return (fechaEnPlazo(a.plazo) || Infinity) - (fechaEnPlazo(b.plazo) || Infinity);
    case 'recientes': return String(b.verificado || '').localeCompare(String(a.verificado || ''));
    default: return (ORDEN_NIVEL[a.nivel] ?? 9) - (ORDEN_NIVEL[b.nivel] ?? 9) || valorNum(b) - valorNum(a);
  }
});
const toolbarVista = () => `<div class="view-toggle" role="group" aria-label="Vista">
  <button type="button" data-vista="cuadricula" aria-pressed="${vista === 'cuadricula'}" aria-label="Vista en cuadrícula">${ic('grid')}</button>
  <button type="button" data-vista="lista" aria-pressed="${vista === 'lista'}" aria-label="Vista en lista">${ic('list')}</button></div>`;
const selectOrden = () => `<label class="muted" style="font-size:13px">Ordenar
  <select class="select" id="ordenSel" aria-label="Ordenar resultados">
    ${[['nivel', 'Nivel (S primero)'], ['valor', 'Mayor valor'], ['vencimiento', 'Por vencer antes'],
       ['recientes', 'Verificado reciente'], ['nombre', 'Nombre A–Z']]
      .map(([v, l]) => `<option value="${v}" ${filtros.orden === v ? 'selected' : ''}>${l}</option>`).join('')}
  </select></label>`;

/* ---------- Secciones ---------- */

/* Opción 6 «Iconos y nivel»: un icono lineal de categoría por recurso,
   clasificado por proveedor exacto, sección y categoría real. Sin iniciales. */
const iconoCategoria = (item) => {
  const prov = norm(item.proveedor || ''), nombre = norm(item.nombre || '');
  const cat = norm(item.categoria || '');
  if (prov.includes('heroku')) return ['code2', '#bf9aff'];
  if (prov.includes('deepgram')) return ['wave', '#53dac1'];
  if (prov.includes('speechmatics')) return ['mic', '#ff9a6d'];
  if (prov.includes('azure') || nombre.includes('azure')) return ['cloud', '#70b4ff'];
  if (item._seccion === 'certificaciones' || cat.includes('certif')) return ['award', '#f5c86b'];
  if (item._seccion === 'pasantias' || cat.includes('pasantia') || cat.includes('empleo')) return ['carrera', '#7dd3a8'];
  if (/juego|entretenimiento|cupon/.test(cat)) return ['game', '#ff8fb2'];
  if (/vpn|seguridad/.test(cat) || /seguridad|vpn/.test(nombre)) return ['shield', '#6ee7a0'];
  if (/diseno/.test(cat)) return ['palette', '#f0a6ff'];
  if (/musica/.test(cat)) return ['music', '#8be0c8'];
  if (/video/.test(cat)) return ['play', '#ff9a6d'];
  if (/api de voz|voz|audio|transcrip/.test(cat + ' ' + nombre)) return ['mic', '#ff9a6d'];
  if (/\bia\b|inteligencia|modelo|llm/.test(cat)) return ['sparkles', '#ff92c8'];
  if (/base de datos/.test(cat)) return ['db', '#6fc3ff'];
  if (/dominio/.test(cat)) return ['globe', '#7dd3fc'];
  if (/gpu|computo/.test(cat)) return ['cpu', '#a5b4fc'];
  if (/nube|hosting|almacenamiento|servidor|backend/.test(cat)) return ['cloud', '#70b4ff'];
  if (/api/.test(cat)) return ['key', '#ffd479'];
  if (/estudiante|curso|educacion/.test(cat)) return ['grad', '#c1f86b'];
  if (/software/.test(cat)) return ['code2', '#bf9aff'];
  return ['layers', '#9fb3c8'];
};
const logoTile = (item) => {
  const [icono, color] = iconoCategoria(item);
  return `<span class="logo-tile" aria-hidden="true" style="--tile:${color}">${ic(icono)}</span>`;
};
const nivelBadge = (item) => ['S', 'A', 'B', 'C'].includes(item.nivel)
  ? `<span class="nivel-badge nivel-${item.nivel}" title="Nivel de valor">Nivel ${item.nivel}</span>` : '';
const vigenciaTxt = (item) => {
  const d = diasParaVencer(item);
  if (d !== null && d >= 0 && d <= 60) {
    const f = fechaEnPlazo(item.plazo);
    return { txt: `Vence el ${f.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', timeZone: 'UTC' })}`, warn: d <= 14 };
  }
  return { txt: item.plazo || 'Consultar', warn: false };
};
const saveBtn = (item, clase = 'save-btn') => {
  const fav = favoritos.has(item._key);
  return `<button type="button" class="${clase}" data-save="${esc(item._key)}" aria-pressed="${fav}"
    aria-label="${fav ? 'Quitar de guardados' : 'Guardar'} ${esc(item.nombre)}">${ic('bookmark')}</button>`;
};
function fila(item) {
  const v = vigenciaTxt(item);
  return `<div class="row" role="button" tabindex="0" data-detalle="${esc(item._key)}"
      aria-label="Ver detalle de ${esc(item.nombre)}">
    <span class="row-main">${logoTile(item)}<span class="row-text">
      <span class="title-line"><span class="row-name">${esc(item.nombre)}</span>${nivelBadge(item)}</span>
      <span class="row-sub">${esc(item.categoria || item._tipo)} · ${esc(v.txt)}</span>${insigniasFila(item)}</span></span>
    <span class="row-cat">${esc(item.categoria || item._tipo)}</span>
    <span class="row-vig ${v.warn ? 'warn' : ''}">${ic('clock')}${esc(v.txt)}</span>
    <button type="button" class="req-btn" data-accion="requisitos" data-valor="${esc(item._key)}"
      aria-expanded="false" aria-label="Vista rápida de requisitos de ${esc(item.nombre)}"
      title="Requisitos">${ic('sliders')}</button>
    ${saveBtn(item)}
  </div>`;
}
/* Arte de destacados embebido: el conector de GitHub guardó los PNG como
   texto base64 literal; estos data URI WebP decodifican de verdad. */
const ARTE_DESTACADOS = {
  github: 'data:image/webp;base64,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',
  google: 'data:image/webp;base64,UklGRqYTAABXRUJQVlA4IJoTAABwZgCdASqQAc4APm00l0ekIyUjpXPK4KANiU3ap8KeA9RGs7VkYjrse/h/2r9cvFfEJ4T+9/sj0FPAPgv5Ks8T4rmP/i/4X8uvl7/uPU1+p/YU/V3/OeQB7y/Mz/Sf8x+1nvd/5H1Wf3f/UewB/af8p1mHoH/s/6bH7ufDB/XP+H+1HtSeoB//7ggQt2uZ4vu2A4OTouXmn+aNTSIW+ifI5LlSZMeNFiQ4cOHDhw4cM0pudnNko0o+YsX2f8B8gZiIkAlPREqpBbtWpoladW1wSNZ8op6Mh8Zx+WvBWuUM94D3k9q18/GjTqAtYHrnKcF6Glob/hkZ9ExSAgz0o4MZ0b4VWdWxvjBJWDeHBVctT4PKJ2cf8lSD+MTn6s9JrmeBUysLN1MsZCoPZyYQIg+cXAOeZ5VRxOU/C4br7YyC9E/za/gKQMaZ721NCWdQtaxdEOMsZGwBDnWHkCE94K6TOoDrs9Bm0zlq+CFAXqUvs99wDMIKG+naYIkZ5plY5gdN8EBSQ9QIS6khHHMoLAGnmedB/0akN0twn5zZjOYSdfK1P64Ub7714s3uQSn3H3guNfjrkikYnAJpJffCWzCf7sXVz9QRstC+TvY7Z+0SfF3gYYwFnwgVtVJWT4CRDoWt6QoEAtwox18hsKQQxtoGP8WXi4ZB6vDM7TLM7kRL/Mxa/mgwwZAXTNEkGovbztBNduQfOEJojpbzwZ9tzpfDwr739BAEl2WLV1IaWRZDo9fRloqiDpOZbWO3wrYAHQcKxSe4cIXnz0QPX8Eltvxs6K9+VO1jk9ptq6DhE7RkrrPmv48DIHGXusLxdYFtnqK7vMtTQNPtdp45ki4kAw0VXnOdI9DWyB/mVadKUEOxkbVqzhPIGagaYOrYZsv5QfyPOayFI/JNyww7+W2igtsMnjAHj/v6pDkWEI24VFU33nA/RNowBlUUvYigeqsmQ0psdE6F87TogzgPokNCVUxNN6Dc0HReWc7WtT+aG+KUqh1K0W2EQxOJWxCdXetgTh0fL6qYHI7L7ftBHC6Z+siGbWjGX/yLBQ2ncp4SQ7kTWv6mbn92GpRm2hSwKQmeozKEGY91DofaxJpon4AA/u+tR/4d2rf36W0oQqr6b+fu2Z0vdnvesH1WRB1QLb7EUDCD9juoS/U5AqwBhYdDDs+GlCsBS6HnAtDhgslE9kKsYnthrc28u7TqW6DdJkDRD3JKsvGK2Vys+kemGgslHxgzrJaRBzM92IT+22qXEsC1z9qnVFKO6baIWxsmXJgO+U+YXvmJ0ffxGksSqHgP71FhRq7Za8QekUbQgaYujOvcbKv9Ogr/z05Lab5SpuJwfqjCsmsWKCjfo9av1Ft0mkXgWE3hKhlGT9SHq8BQMkyUyS6d7PnK7kSEB6FO/KPO5nyNAm8LcOZ30qcCB0n4b5621y19h9iSqiHq+NW4vKgDcPKNWb/Ly+qf1kzP++9k2zjQDBgbcEsfPnL/+Gv8eNMmqFuKrt3LS15t55f/5JWROD2pyHFmcmN3URrC1sfuRo84ZRTCkRwDzLrkw6pumqkk2Fm8lwIuF6WMpyYbAfMMRbSEhG13C7CUUt4BM+d2INXZNmX2BmWhsP2etUEEJjhFcOe5VQ1srt7mwhnHNiAH4FjWk7hqraVDZuKxImZN0cltJqnEybDViq+orRqPJ55rpDk0TpezsOHSlxUjCyo/bPA3CD8HdoruGv3PTtKsup9tf0iA7s7NBMEl7OHT58MxwMTAbw1bb6Yb+DmzmRQLfL5nBsZI04ZmK4hSu15qaDqHO1qPCTe8rNU64zqqJX7rpUlrcD0Es1tacv+bIwI713ym8fcFWlvEba5BM0vRjJk4LEG4tRazU3yZULPVrcfEgW3nQlecFQdYIOCtNdaTLxpRmeJsZRTR+UKAW6RWj6+TSSYdQBJoM0OF8k/8Sz/EP50bL3gp9rAb4kLAL1/JoWb1qNedcd/du7D39qvuGvmaDCx/qIanm1Ii6ypu0PLzUMKe0uBzZfmsgtA7sk/FFHM/1+bcRX30dNoQIess5QWdqtsTg6Pay9uCe4olvc1hyU5umbH/8dKKSWQaUr3XOmo2Q0O4sb4ubR6C8pBkJL1fGYWsFJxAyhw3y7z4NfIHNpbBhFJVD5JvsZKJ/fKDhAzWIuiEi1S/nHIputocgZBODjFm8pPvA8Zt1Ch364xN9b+u7ECK+I4Dzb/MA/mReUiRnnnfR+HCIbT0yRy6nbXmgA5prjfld0thilEkLEFhA0FgjL8LNNVsL2vFJqvLOI5Fk8RstdJw7+T6is/z3LxumIrvmVAe+KKqC/dXRYPopDknUMMNkUKQfyxUL+nr6yXOItWEW3o9FZEitTZQxHyHLXZKeGQJ5BcBiFSYw6n9YM+pLmw18UHbotpG2AJGyre5cm+w2Br7ac6G3gjCn3Z4yB76LdSd8KWpHMsVN/EOwX2K/EeyD/G+UxJpm+xgNJDh56H6zRXECn0LfrdDf0Ewhh6CIE5g9Qq8CjFj8ckdARnZbKYU0WV6GVOGairtJ2gvMG930ForV2LSe1MpI6HrJ/QKgN5HmUi3hBYrgS5s/MQhpRxYV/3kP+DknFuvu1IwXd0QleAxvlY/Gqu+dtcxB21ar2XA6OjCtFMkQIb0IQ59cVv7r6Dvqut7wY7jR97WzKakjmPbYn+4liNE/UzCfUCXx70Jbhc84B2M+9Jfxaq5pjPjf3B63nF3mf9hkCqRp1+L+Gz5pXXWtNnQjAeBd4sZ1idkf2nSYQ/W404a/Q9XoE6+85Zlmf2bT4AWThCqccl3VwFkFCNes7sHa9Rr7/t3fMrCMew82l7hb6xeMySdl0BMA1I+uVCg2Ena5AcpXljZC9S5kOKienlhTJ76+7ZgafLZ6Kad8bdbf7hpG3o1VYCI8JFl0s7I2F17IpTz3vxKLfVVsv3XlFb2VUpahLDPMCR1r3wuVc5/RfTQ3gon2jV+Ah3ti8+EcbJ+xVoJj7GocBbLIK2m6tERwOnrPcC4+sjnVhFJn+upf8th6iDx1IuyBZpayjnyoIneCjHPsBvQj6HhTjeg79my/LzeqxtjF/VWfW5C26RhfV/49aB438W901++gxx2nG2sWmXzfF3BwO+xGQbyucdWjSh3KIutCPZfGhFvac0zVRkOa0WLPGsv5O6M4ofyBb/dgPw+T6SUHRR0lGoD4QtzsxhjxGCrNH0OvEp4hNhrzDuhGYPeBfEuM4huRammkiEy10DGeLPn1OqljDIvdlOhIupPi5bDxM6GQdW+dfhHhYT8JfHiGuQfy7Wx+rp71F/p/qRGwM5sf9VueQ2tPkpGfb39ED7UhOLsihDlMy2Z6/rjNJI34UYCkgnHDqGy0+wzREgJFFpXBYEK2NqetWGwpOLWfbExqOA7L+Anwmv/F361Refj4xgzq+3OloVIwWLgBOMrvGF+S9zItwZD/ZOcUIU/seAsXJjHZCpb4jpsQS31AyKlaw/S9P58EGzQ/lBEMmIT16z/80ZU8r71TBy0Yjcug7uahOn3219OrnXmmmqygvQtayiYi6T2CEU5pjl6A7Rimq/ZcIt+wSdyeAbs6fEjWjbU/qWe7Yx8FtUGySH+svzZhkMpOrCMXvDdaIaXsid4isRD+60EYYi3ABsLduORKiu0gmEm+qKuoZFAc6znOnR+RWjepG60bGXfneOZHxq5Q6Y5ZGnnDeG5Oi3Bb9dJHhIBl1l4pdmboDWKDG45sIq8cqb9AvapNiMaXB6+VNQnYMkju/EyijEL4itbXpNB2etBuF4tHIuSMkk6WXxUv411JJxsHWoWbzz+HQ2bx4AByDHVPmNT7dsSFu2h0sZGMTQG03R3Lh7InJbhNWAMphq+4YGR9si2TvkR2bgQ3TPy/RmbC8AYy9mEcwyb7G/XWdBB7zwjIwkdJTb6NG/SMKGKv+/FcyFWbwmhnHkQzyq69fHAb6U1L21thhhf/5ZBIXtGnn3+HUDNs4V75KeH2iBWbhIf22TnTN/Q99urpQpaC+K3Eb5ufVh/8ZdDbcEq5z3IWPuNlFunpjKsDC5lMMMx3RH0o9MCUNTy94byT0oEHgWiEton7ifyBnxqjsn8VXMdmddvf7eEiZ9qRThggf9kHV+bot+i5UKYWjlvHULbaO9uwVbbnzIb0Y0ELmRH7QhzLOLbDNvukZcu37dap6B9dG/G48mSVIUVzvnIcmMC6CiSfmHySOEgFc/0QvRFpnk6uyjGFRc9jTx4/mVT8aq5LuKoddj735Y9z07DmnYMsFrOkw3nwDsh59/C048JIercGxr0HOZRF7GFL8eH3FSpT5H3bLrJiL7eQmc/6zWlh3SLWDDFACAnUk89TJ6hb/zwHELUFP6nsgJmbfhYB6lf9Np4yu7oSYcWv87RjkzWtpqTgoymA0b9ldmHakyjFXsHkfT/ArDk1Ks4V9e/sGuHleNkLOA0zyVgrMIChubK+7u9RHHPvm3OI7dfBKf1J0he5/0o1nZQPMHb4+HLDkeNcmSpueyLdmgsu8I97Qs1QISnFPIIcxx5YIYnIXWzSSDv/3s5d8hLWUt2DmTcf0/CxmZK+bhmfu8uDudrivgqNLZUFtb5XW2brfymLmhcgsT4TYi8VdtOiLysQ1/sp0rY1XkVBM0wcqUsh5vRrc9xxo7mZLJD2G71lTz0MIAZTLzq/SSrM7slk9ZKpFvg5Z7QLdyQbOYdDOUwIhVAQhKPO7YZTCesafq8SGxHc9E2YhVw+u59tqSpWL6tWQ9SCbV1z9HMWimiShYbIbiDua3ffVips/1YqQ96woKkLSpVmQVvVVd6NhgL7njTQoWXRMeeuAXlIeMH1RHXqv1LRx/x1Wk1z7cHldAe0fiJJMxXia77f/vt2cFdA9tvLPwXmUlOlcSR0cwd7VnEJ82heMweGR3vcFxNN1yq7FPY8+qF+xrUUvleBDBvkS/qbp/qtBGSu84ZxhctOUDk06cH2Yyg4NYYgqxn2L9f3NpceeLnrOS5JYhydj346j6isJvp5kzSN1nZUOkBMMAKzSDvvA0tL8pgEdlF4vynguURII1BCEfIKBCziJEDjb4LflT4FFn5tAsaWPdzmrPMWg0sa25Eh9o8fFH2tlRPcmjXrtNrpliwIwxUNkWqKiOxO3Ed87xVOm/zXZH5tLCUvkpKAA1MEIAQFbHvTOPgDoAe6/JToMaNay5O9+q8KKLoSYqBGlDb4cqm1kNbME9aCO05j5m65itIyOoHLLYqN9XpbMj9atMJvjg9EdYjR8gBq0GSb718lcaHhfnyVHtEjkZYpli6pWj8yY2TSJg3/P1pOC6+PhpJbE5M5hLKCpYF16vSStmzBVNA7lDZZNHs7cSZy3coDVjltnZU9w3FiLarccG11AbMyiVSTFtzaFlEWWGrZ25j7fH4AkYEx/Ryub4MUW6R2/aBA9fasYGRR1jDpMBVeERtnc2CUs6FcVdl3yEiNyeHtPEbAmaTGlpyHE6mxMhzgQUjUQTz+iNyolJfhNju4cfx1t5IQekPG6P/TfdwyUxrVCMUF0+BsuV3MQeWcRJ4ETrcU1pyVrWd7upuF9+fMQWgXawvJ3g5k6blPoIeTN21IBtThh/m0LJYu3OQUDyQHnne1N/GveZDd3gMDEyetpyQu0d6zBiiNddbRfNi2Ev6u9y1FFLpIyK7WcqQDCBQcFGmlNha7k5ogeh2Y3mpB/MdLbnBeSvtyP4VIGCCjw3u1tFG1pP+fUBzTUuFvqr2PKqlshQ0IGYX4giHCCYx+Ucw2qdrDXRvPZNeXoGphNY2o05KHIzzubRYmgnIoGbLuwJOQzcDTikkMzriPa/F6Ve7FvZ2tQ7TZYTxA5ck9jmYlbmdc0X5UME5Boilx2pIRSdhF9r4RjEuj3DbRLxNlitzv5OPOGGaE3Z77vSljQrCUHTltlVB+OPPwgwID2VbUO3TAIYeQJcpaLSR9pmmuI5jsQAr1tidd6ce60g5mXsVuUEKqeNH7PhhrLtp6xhj0e5stewt+6CIX9jl5lQNHRroe4XPcTsbg0QThfcolWwWIG09KX5b106PMGNwkwH2HAp7HVEo8P9aqxG0Q7A0SPOl55e6bxZE37Pn2KTrcxFZ9YPN/mzZGlyMicEjLhenQaiCCxRxdqoJZKqbGt+G1PGiGZW7A2SwKK+XrX1rS9TihOTVv/yKZKS05RP/orHXD8uHGmuEtXW/kDLu9uXqG25Hn90SkmoFsArt/Bw+c28OvxqLXg/2aTaGDNHGh7uLUJjXvxLe4oGYvEj8lS1Yrh9AceBRMXpQglu+RF1cxKhl6RxF7DVFIsm9YuPVgyMNm1axFvBZaDQDHec/PvOIqWoTnxlqurOiY0q7yQFnm9r6h0L1HDwD59DUSkMixtaZ3W4cP2RmpEbbA8S8gaHfYfOiygUeUd/25JYCYOM0u9tOrKS5CmDNPvRfdxO9F77opb9eEv6CdQkVG8cr2E6SqWGxcKLT6XtC0YsxbsnYQjlMIiTA8U14rHqE8XppK98PgbzQShBCabIUPea6/+oA5pOfl2/8awzDJtmmvuKPTqNDCtqSGCgP6G1FOyYO6WdEOZi7oENEOpp+Zqpq6B4eLwu/4wuRuLF4F7XjaZcBqoFf36xQ0CrbssATjU67ypMxqG8o9xMq9PAKx61/hyRNIKm18JlRE8WF4sXY70T67J+G9eoBIsAAAA==',
  jetbrains: 'data:image/webp;base64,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'
};
const ARTE_POR_SLUG = {
  'github-student-developer-pack': ARTE_DESTACADOS.github,
  'google-ai-plus-estudiantes': ARTE_DESTACADOS.google,
  'jetbrains-student-pack': ARTE_DESTACADOS.jetbrains,
};

/* DESTACADOS-LOGIC-START
   Selección pura (probable con datos simulados): nuevas vigentes primero
   (más reciente primero) y después todas las S vigentes en orden rotado
   cada día. «Nueva» sale de una fecha real de publicación/alta si el JSON
   la trae algún día; si no, de la detección local guardada en el navegador.
   Nunca se usa verificado/actualizado/estado como fecha de alta. */
const fechaAperturaEnPlazo = (plazo) => {
  const texto = String(plazo || '');
  for (const m of texto.matchAll(/(\d{4})-(\d{2})-(\d{2})/g)) {
    const antes = texto.slice(Math.max(0, m.index - 24), m.index);
    if (/(abre|apertura|desde|inicia|inicio|comienza)[^0-9]{0,16}$/i.test(antes)) {
      const f = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
      if (!isNaN(f)) return f;
    }
  }
  return null;
};
/* Instante UTC de una fecha+hora de pared en America/Tijuana (Mexicali). */
const instanteMexicali = (y, mo, d, hh, mm) => {
  let utc = Date.UTC(y, mo - 1, d, hh, mm);
  for (let i = 0; i < 2; i++) {
    const partes = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Tijuana',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
      .formatToParts(new Date(utc));
    const v = {};
    for (const parte of partes) v[parte.type] = +parte.value;
    const comoUtc = Date.UTC(v.year, v.month - 1, v.day, v.hour % 24, v.minute, v.second);
    utc += Date.UTC(y, mo - 1, d, hh, mm) - comoUtc;
  }
  return utc;
};
/* Hora explícita junto a una fecha del plazo, solo si dice Mexicali/PST:
   «2026-12-29 08:00 PST (Mexicali)». Sin esa marca no se asume zona. */
const horaMexicaliEnPlazo = (plazo, esApertura) => {
  const texto = String(plazo || '');
  for (const m of texto.matchAll(/(\d{4})-(\d{2})-(\d{2})/g)) {
    const antes = texto.slice(Math.max(0, m.index - 24), m.index);
    const apertura = /(abre|apertura|desde|inicia|inicio|comienza)[^0-9]{0,16}$/i.test(antes);
    if (apertura !== esApertura) continue;
    const despues = texto.slice(m.index, m.index + 48);
    const h = despues.match(/(\d{1,2}):(\d{2})\s*(?:h\s*)?(?:PST|PDT|Mexicali)/i)
      || despues.match(/(\d{1,2}):(\d{2})[^0-9]{0,24}Mexicali/i);
    if (h) return instanteMexicali(+m[1], +m[2], +m[3], +h[1], +h[2]);
  }
  return null;
};
const destacadoVigente = (item, hoyMs, ahoraMs) => {
  const estado = norm(item.estado || '');
  if (/archiv|vencid|caduc|expir|no disponible|no_disponible/.test(estado)) return false;
  const ahora = typeof ahoraMs === 'number' ? ahoraMs : null;
  /* Cierre con hora de Mexicali: caduca a esa hora, no al fin del día. */
  const cierreHora = horaMexicaliEnPlazo(item.plazo, false);
  if (cierreHora !== null && ahora !== null && ahora >= cierreHora) return false;
  const limite = fechaEnPlazo(item.plazo);
  if (limite && limite.getTime() < hoyMs) return false;
  const aperturaHora = horaMexicaliEnPlazo(item.plazo, true);
  if (aperturaHora !== null && ahora !== null && ahora < aperturaHora) return false;
  const apertura = fechaAperturaEnPlazo(item.plazo);
  if (apertura && apertura.getTime() > hoyMs) return false;
  return true;
};
const fechaAltaReal = (item, hoyMs) => {
  for (const campo of ['publicado', 'publicado_en', 'fecha_publicacion',
                       'alta', 'fecha_alta', 'publicado_el']) {
    const v = item[campo];
    if (!v) continue;
    const m = String(v).match(/(\d{4})-(\d{2})-(\d{2})/);
    if (!m) continue;
    const f = Date.UTC(+m[1], +m[2] - 1, +m[3]);
    if (f > hoyMs) return null; /* fecha futura: se descarta */
    return f;
  }
  return null;
};
const isoDia = (ms) => new Date(ms).toISOString().slice(0, 10);
const parseDia = (v) => {
  const m = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : null;
};
const dentroDe7Dias = (fechaMs, hoyMs) =>
  fechaMs !== null && fechaMs <= hoyMs && (hoyMs - fechaMs) / 864e5 < 7;
/* Rotación diaria determinista de las S: semilla = fecha de Mexicali. */
const rotarDiario = (items, hoyMs) => {
  const orden = [...items].sort((a, b) => String(a.slug).localeCompare(String(b.slug)));
  let semilla = 0;
  for (const c of isoDia(hoyMs)) semilla = (semilla * 31 + c.charCodeAt(0)) >>> 0;
  const rnd = () => { semilla = (semilla * 1664525 + 1013904223) >>> 0; return semilla / 4294967296; };
  for (let i = orden.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [orden[i], orden[j]] = [orden[j], orden[i]];
  }
  return orden;
};
/* storage: {get(): string|null|undefined, set(v): boolean}
   undefined = sin almacenamiento -> solo S. null = primera visita. */
function seleccionarDestacados(items, hoyMs, storage, ahoraMs) {
  const porSlug = new Map();
  for (const i of items) if (i.slug && !porSlug.has(i.slug)) porSlug.set(i.slug, i);
  const unicos = [...porSlug.values()];
  const vigentes = unicos.filter((i) => destacadoVigente(i, hoyMs, ahoraMs));
  const hoy = isoDia(hoyMs);

  let registro = null, hayStorage = false, primeraVisita = false;
  if (storage) {
    const crudo = storage.get();
    if (crudo !== undefined) {
      hayStorage = true;
      if (crudo === null) primeraVisita = true;
      else {
        try {
          const d = JSON.parse(crudo);
          if (d && typeof d === 'object' && d.vistas && typeof d.vistas === 'object') registro = d;
          else primeraVisita = true;
        } catch { primeraVisita = true; }
      }
    }
  }
  if (hayStorage && primeraVisita) {
    /* Base: todo lo que ya existe queda visto, sin novedades falsas. */
    registro = { v: 1, base: hoy, vistas: {}, nuevas: {} };
    for (const i of unicos) registro.vistas[i._key] = hoy;
    if (!storage.set(JSON.stringify(registro))) hayStorage = false;
  }

  const nuevas = [];
  if (hayStorage && registro) {
    let cambio = false;
    for (const i of vigentes) {
      if (!(i._key in registro.vistas)) {
        /* Alta posterior detectada hoy (solo cuando ya está vigente);
           una vez vista no vuelve a ser nueva aunque reaparezca. */
        registro.vistas[i._key] = hoy;
        registro.nuevas[i._key] = hoy;
        cambio = true;
      }
    }
    if (cambio && !storage.set(JSON.stringify(registro))) hayStorage = false;
  }
  if (hayStorage && registro) {
    for (const i of vigentes) {
      const alta = fechaAltaReal(i, hoyMs);
      const deteccion = parseDia(registro.nuevas[i._key]);
      if (dentroDe7Dias(alta, hoyMs)) nuevas.push({ item: i, etiqueta: 'Nueva', fecha: alta });
      else if (dentroDe7Dias(deteccion, hoyMs)) nuevas.push({ item: i, etiqueta: 'Nueva para ti', fecha: deteccion });
    }
    nuevas.sort((a, b) => b.fecha - a.fecha
      || (ORDEN_NIVEL[a.item.nivel] ?? 9) - (ORDEN_NIVEL[b.item.nivel] ?? 9)
      || String(a.item.nombre).localeCompare(String(b.item.nombre), 'es'));
  }

  const slugsNuevas = new Set(nuevas.map((n) => n.item.slug));
  /* Próximos a vencer: fecha real en el plazo, 0-14 días, vigentes,
     sin repetir los que ya entran como novedad. */
  const porVencerDest = vigentes
    .filter((i) => !slugsNuevas.has(i.slug))
    .map((item) => {
      const f = fechaEnPlazo(item.plazo);
      return { item, dias: f ? Math.round((f.getTime() - hoyMs) / 864e5) : null };
    })
    .filter((x) => x.dias !== null && x.dias >= 0 && x.dias <= 14)
    .sort((a, b) => a.dias - b.dias
      || (ORDEN_NIVEL[a.item.nivel] ?? 9) - (ORDEN_NIVEL[b.item.nivel] ?? 9)
      || String(a.item.nombre).localeCompare(String(b.item.nombre), 'es'))
    .map((x) => ({ item: x.item, etiqueta: 'Por vencer', fecha: null }));
  const slugsIncluidos = new Set([...slugsNuevas, ...porVencerDest.map((x) => x.item.slug)]);
  const restoS = rotarDiario(
    vigentes.filter((i) => i.nivel === 'S' && !slugsIncluidos.has(i.slug)), hoyMs);
  return [...nuevas, ...porVencerDest,
    ...restoS.map((item) => ({ item, etiqueta: null, fecha: null }))];
}
/* Carrusel: el índice es el inicio de la ventana visible; el último inicio
   válido es total - visibles (16 con 3 visibles -> 14 en 1-based). */
const destMaxInicio = (total, visibles) => Math.max(0, total - Math.max(1, visibles));
const destClampIndice = (idx, total, visibles) =>
  Math.min(Math.max(0, idx), destMaxInicio(total, visibles));
const destSiguiente = (idx, total, visibles) =>
  idx >= destMaxInicio(total, visibles) ? 0 : idx + 1;
const destAnterior = (idx, total, visibles) =>
  idx <= 0 ? destMaxInicio(total, visibles) : Math.min(idx - 1, destMaxInicio(total, visibles));
const destContador = (idx, total, visibles) => {
  if (!total) return '0 / 0';
  const i = destClampIndice(idx, total, visibles);
  return visibles <= 1 ? `${i + 1} / ${total}`
    : `${i + 1}–${Math.min(total, i + visibles)} / ${total}`;
};
/* Reduced-motion: rotación apagada de inicio; el usuario puede iniciarla. */
const destRotacionInicial = (reducido) => !reducido;
/* DESTACADOS-LOGIC-END */

const CLAVE_DESTACADOS_VISTAS = 'corevia-destacados-vistas';
const storageDestacados = {
  get() { try { return localStorage.getItem(CLAVE_DESTACADOS_VISTAS); } catch { return undefined; } },
  set(v) {
    try {
      localStorage.setItem(CLAVE_DESTACADOS_VISTAS, v);
      return localStorage.getItem(CLAVE_DESTACADOS_VISTAS) === v;
    } catch { return false; }
  },
};
let destacadosCache = null;
function destacados() {
  const hoyMs = hoyMexicali();
  const ahoraMs = Date.now();
  const minuto = Math.floor(ahoraMs / 60000);
  if (destacadosCache && destacadosCache.datos === datos
      && destacadosCache.hoyMs === hoyMs && destacadosCache.minuto === minuto) {
    return destacadosCache.lista;
  }
  const items = todosItems().filter((i) => i._seccion === 'suscripciones');
  const lista = seleccionarDestacados(items, hoyMs, storageDestacados, ahoraMs);
  destacadosCache = { datos, hoyMs, minuto, lista };
  return lista;
}

/* ================= Corevia 2.1 =================
   Funciones nuevas sobre el catálogo real. Todo el estado personal vive
   en localStorage con claves corevia-* (sin tocar cbg-*). Sin peticiones,
   imágenes ni librerías nuevas. */

/* V21-LOGIC-START
   Lógica pura (probable con Node extrayendo este bloque junto a norm,
   fechaEnPlazo, destacadoVigente, valorNum, ORDEN_NIVEL y
   ESTADOS_PASANTIA). No toca DOM ni localStorage. */
const REPO_URL = 'https://github.com/herixv1/Caza-Beneficios';
/* Sin limite/usos: «no rinde para…» no debe clasificar como coincidencia. */
const textoCompleto = (i) => norm(`${i.nombre || ''} ${i.proveedor || ''} ${i.categoria || ''} `
  + `${i.beneficio || ''} ${i.alertas || ''} ${i.plazo || ''}`);
const coincideKw = (texto, kw) => {
  const k = norm(kw);
  if (!k) return false;
  if (k.length <= 3) return new RegExp(`\\b${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(texto);
  return texto.includes(k);
};
const coincideAlguno = (texto, kws) => (kws || []).some((kw) => coincideKw(texto, kw));
const esEstudiantilDato = (i) => coincideAlguno(textoCompleto(i),
  ['estudiante', 'estudiantil', 'institucional', 'sheerid', 'student', 'universitario']);
/* Filtros con evidencia textual en campos reales del registro. */
const esCorreoInstitucional = (i) => /correo institucional|email institucional|cuenta institucional|correo universitario/.test(
  norm(`${i.alertas || ''} ${i.beneficio || ''} ${i.categoria || ''} ${i.plazo || ''} ${i.limite || ''}`));
/* México solo con evidencia afirmativa. No cuentan negaciones ni dudas
   («México no confirmado», «Confirmar México», «verificar en México»),
   ni meras menciones de hora («09:00 Mexicali», «centro de México» en el
   plazo): el plazo nunca es evidencia de disponibilidad. */
const DUDA_MEXICO = /no confirmad|sin confirmar|confirmar|por verificar|verificar[^;]*\b(mexico|mexicali)\b|no verificad|no disponible|no aplica|excepto|excluid|fuera de mexico|no valido|sin vacante|no excluido|depende/;
const AFIRMA_MEXICO = /mexico confirmado|confirmado en mexico|mexico si aplica|si aplica[^;.]*mexico|disponible en mexico|canjeable (en|desde) mexico|valido (en|desde) mexico|aplica en mexico|incluye mexico|en mexico|desde mexico|para mexico|solo mexico|pagina (oficial )?mexico|tienda mexico|remoto[^;.]*mexico|presencial mexicali|^mexicali\b|mexico:|gratis mexico/;
const esNoVerificado = (i) => /\bno verificado\b/.test(norm(i.nombre || ''));
const esMexico = (i) => {
  if (esNoVerificado(i)) return false;
  /* Nombre/proveedor/categoría: la mención es de lugar o de la oferta
     (p. ej. «Practicante … Mexicali», «Movistar México»), salvo duda. */
  const identidad = norm([i.nombre, i.proveedor, i.categoria].map((v) => v || '').join('; '));
  if (identidad.split(/[;.\n]/).some((c) => /\b(mexico|mexicali)\b/.test(c) && !DUDA_MEXICO.test(c))) return true;
  /* Beneficio/alertas: se exige patrón afirmativo por cláusula. */
  const texto = norm([i.beneficio, i.alertas].map((v) => v || '').join('; '));
  return texto.split(/[;.\n]/).some((c) => /\b(mexico|mexicali)\b/.test(c)
    && !DUDA_MEXICO.test(c) && AFIRMA_MEXICO.test(c.trim()));
};
/* «No verificado» explícito en el título prevalece sobre la fecha de
   revisión: el estado mostrado es no verificado aunque haya fecha. */
const estadoVerificacion = (i) => esNoVerificado(i)
  ? 'No verificado'
  : (i.verificado ? `Verificado el ${i.verificado}` : 'Sin fecha de verificación');
const esIlimitado = (i) => /ilimitad|sin limite/.test(norm(`${i.beneficio || ''} ${i.limite || ''}`));
const esExclusiva = (i) => {
  const texto = norm(`${i.nombre || ''} ${i.beneficio || ''} ${i.alertas || ''}`);
  return /exclusiv/.test(texto) && !/no exclusiv|sin exclusiv/.test(texto);
};
const vigenteCatalogo = (i, hoyMs) => destacadoVigente(i, hoyMs, null);

const INTERESES = [
  { id: 'web', label: 'Web', kw: ['web', 'frontend', 'backend', 'html', 'css', 'javascript', 'react', 'hosting', 'dominio'] },
  { id: 'ia', label: 'IA', kw: ['ia', 'inteligencia artificial', 'llm', 'modelo', 'machine learning', 'gpu', 'chatbot', 'tokens'] },
  { id: 'datos', label: 'Datos', kw: ['datos', 'base de datos', 'sql', 'analytics', 'estadistica', 'excel', 'dashboard'] },
  { id: 'ciberseguridad', label: 'Ciberseguridad', kw: ['seguridad', 'ciberseguridad', 'vpn', 'pentest', 'firewall', 'soc'] },
  { id: 'cloud', label: 'Cloud / DevOps', kw: ['nube', 'cloud', 'hosting', 'servidor', 'devops', 'kubernetes', 'docker', 'azure', 'aws'] },
  { id: 'videojuegos', label: 'Videojuegos', kw: ['juego', 'videojuego', 'steam', 'game', 'unity', 'unreal', 'epic'] },
  { id: 'diseno', label: 'Diseño / video', kw: ['diseno', 'figma', 'canva', 'video', 'imagen', '3d', 'blender'] },
  { id: 'movil', label: 'Móvil', kw: ['movil', 'android', 'ios', 'flutter', 'react native'] },
  { id: 'certificaciones', label: 'Certificaciones', kw: ['certificacion', 'certificado', 'voucher', 'examen'] },
  { id: 'pasantias', label: 'Pasantías', kw: ['pasantia', 'intern', 'practicante', 'becario', 'residencia profesional', 'servicio social'] },
  { id: 'estudiantil', label: 'Estudiantil', kw: ['estudiante', 'estudiantil', 'institucional', 'sheerid', 'student', 'universidad', 'educacion'] },
];
const interesPorId = (id) => INTERESES.find((x) => x.id === id);

const RUTAS = [
  { id: 'web', label: 'Desarrollo web', kw: ['web', 'frontend', 'backend', 'html', 'css', 'javascript', 'react', 'hosting', 'dominio', 'fullstack', 'bootstrap'] },
  { id: 'ia', label: 'Inteligencia artificial', kw: ['ia', 'inteligencia artificial', 'llm', 'modelo', 'machine learning', 'gpu', 'chatbot', 'tokens', 'copilot'] },
  { id: 'ciberseguridad', label: 'Ciberseguridad', kw: ['seguridad', 'ciberseguridad', 'vpn', 'pentest', 'firewall', 'soc', 'networking', 'redes'] },
  { id: 'datos', label: 'Ciencia de datos', kw: ['datos', 'base de datos', 'sql', 'analytics', 'estadistica', 'excel', 'dashboard', 'power bi', 'tableau'] },
  { id: 'videojuegos', label: 'Videojuegos', kw: ['videojuego', 'unity', 'unreal', 'godot', 'game dev', 'desarrollo de juegos', 'motor de juego'] },
  { id: 'cloud', label: 'Cloud / DevOps', kw: ['nube', 'cloud', 'hosting', 'servidor', 'devops', 'kubernetes', 'docker', 'azure', 'aws', 'terraform'] },
];
/* Nivel de ruta por palabras del propio dato; sin marca de nivel se ubica
   en principiante como recurso de entrada (se explica en la interfaz). */
const nivelRuta = (i) => {
  const t = norm(`${i.nombre || ''} ${i.categoria || ''} ${i.beneficio || ''}`);
  if (coincideAlguno(t, ['avanzado', 'advanced', 'professional', 'profesional', 'architect', 'arquitecto', 'experto', 'expert'])) return 'avanzado';
  if (coincideAlguno(t, ['intermedio', 'intermediate', 'associate', 'developer', 'practitioner'])) return 'intermedio';
  return 'principiante';
};
/* Complemento de ruta solo pertinente: fuera juegos regalados/cupones
   (no son recurso formativo), electrónica/CAD en web y expirados.
   Se clasifica por nombre/categoría/beneficio, no por alertas: el
   «dominio TecNM por confirmar» de Altium no lo hace recurso web. */
const esJuegoRegalado = (i) => /juego|cupon/.test(norm(i.categoria || ''))
  || /gratis en (epic|steam|gog|itch)|juego completo gratis|dlc .*gratis/.test(norm(`${i.nombre || ''} ${i.beneficio || ''}`));
const esElectronicaCad = (i) => /altium|orcad|solidworks|ansys|keysight|labview|pspice|cad 3d|diseno pcb/.test(
  norm(`${i.nombre || ''} ${i.proveedor || ''} ${i.beneficio || ''}`));
/* Ofimática genérica (Office/Microsoft 365): no es recurso de desarrollo
   web aunque mencione «PowerPoint web». Se juzga por identidad. */
const esOfimatica = (i) => /\boffice\b|microsoft 365|\bword\b|powerpoint|outlook/.test(
  norm(`${i.nombre || ''} ${i.proveedor || ''} ${i.categoria || ''}`));
/* Coincidencia de interés. Para Web se usa el mismo criterio que la ruta:
   nombre/proveedor/categoría/beneficio (nunca alertas: el «dominio TecNM
   por confirmar» de Altium no lo hace web) y fuera electrónica/CAD y
   ofimática genérica. */
const coincideInteres = (i, interes) => {
  if (!interes) return false;
  if (interes.id === 'web') {
    if (esElectronicaCad(i) || esOfimatica(i)) return false;
    const textoWeb = norm(`${i.nombre || ''} ${i.proveedor || ''} ${i.categoria || ''} ${i.beneficio || ''}`);
    return coincideAlguno(textoWeb, interes.kw);
  }
  return coincideAlguno(textoCompleto(i), interes.kw);
};
function clasificarRuta(items, rutaId, hoyMs) {
  const ruta = RUTAS.find((r) => r.id === rutaId) || RUTAS[0];
  const out = { principiante: [], intermedio: [], avanzado: [], total: 0 };
  for (const i of items) {
    if (i._seccion === 'pasantias') continue;
    if (esJuegoRegalado(i)) continue;
    if (ruta.id === 'web' && esElectronicaCad(i)) continue;
    if (typeof hoyMs === 'number' && !vigenteCatalogo(i, hoyMs)) continue;
    const textoRuta = norm(`${i.nombre || ''} ${i.proveedor || ''} ${i.categoria || ''} ${i.beneficio || ''}`);
    /* Palabra completa para motores: «Community» no es Unity. */
    const coincideRuta = ruta.kw.some((kw) => ['unity', 'unreal', 'godot'].includes(kw)
      ? new RegExp(`\\b${kw}\\b`).test(textoRuta) : coincideKw(textoRuta, kw));
    if (!coincideRuta) continue;
    out[nivelRuta(i)].push(i);
    out.total += 1;
  }
  for (const n of ['principiante', 'intermedio', 'avanzado']) {
    out[n].sort((a, b) => (ORDEN_NIVEL[a.nivel] ?? 9) - (ORDEN_NIVEL[b.nivel] ?? 9)
      || String(a.nombre).localeCompare(String(b.nombre), 'es'));
  }
  return out;
}

const HERRAMIENTAS_TIPOS = [
  { id: 'editores', label: 'Editores', kw: ['editor', 'ide', 'jetbrains', 'zed', 'figma', 'canva', 'blender', 'davinci', 'affinity', 'bootstrap studio', 'notion'] },
  { id: 'simuladores', label: 'Simuladores', kw: ['simulador', 'simulacion', 'onshape', 'solidworks', 'ansys', 'abaqus', 'matlab', 'labview', 'pspice', 'cad', 'fea'] },
  { id: 'calculadoras', label: 'Calculadoras', kw: ['calculadora', 'wolfram', 'geogebra', 'desmos', 'symbolab', 'calculo simbolico'] },
  { id: 'ia', label: 'IA', kw: ['ia', 'llm', 'modelo', 'tokens', 'gpu', 'chatbot'] },
  { id: 'documentacion', label: 'Documentación', kw: ['documentacion', 'docs', 'guia de referencia', 'referencia tecnica', 'manual tecnico'] },
  { id: 'hosting', label: 'Hosting', kw: ['hosting', 'nube', 'servidor', 'deploy', 'backend'] },
  { id: 'bd', label: 'Bases de datos', kw: ['base de datos', 'sql', 'postgres', 'mysql', 'redis', 'mongodb', 'database'] },
];
function clasificarHerramientas(items) {
  const base = items.filter((i) => !i._seccion || i._seccion === 'suscripciones');
  return HERRAMIENTAS_TIPOS.map((tipo) => ({
    ...tipo,
    items: base.filter((i) => !(tipo.id === 'simuladores' && norm(i.categoria || '').includes('juego'))
      && coincideAlguno(textoCompleto(i), tipo.kw))
      .sort((a, b) => (ORDEN_NIVEL[a.nivel] ?? 9) - (ORDEN_NIVEL[b.nivel] ?? 9)
        || String(a.nombre).localeCompare(String(b.nombre), 'es')),
  }));
}

const BOLSA_TIPOS = [
  { id: 'hackatones', label: 'Hackatones', kw: ['hackathon', 'hackaton'] },
  { id: 'becas', label: 'Becas', kw: ['beca'] },
  { id: 'concursos', label: 'Concursos', kw: ['concurso', 'competencia', 'challenge', 'torneo'] },
  { id: 'eventos', label: 'Eventos', kw: ['evento', 'conferencia', 'webinar', 'meetup', 'summit'] },
  { id: 'embajadores', label: 'Embajadores', kw: ['embajador', 'ambassador', 'campus expert'] },
];
function clasificarBolsa(items) {
  return BOLSA_TIPOS.map((tipo) => ({
    ...tipo,
    /* Becas solo con evidencia real de beca: «becario/becarios» es un
       puesto laboral (KPMG Becarios, Nu Becarios), no una beca. */
    items: items.filter((i) => tipo.id === 'becas'
      ? /\bbecas?\b/.test(textoCompleto(i))
      : coincideAlguno(textoCompleto(i), tipo.kw)),
  }));
}

/* Fuentes consultables curadas (enlaces directos, sin fechas inventadas),
   separadas de las convocatorias abiertas del catálogo. */
const FUENTES_BOLSA = {
  hackatones: [
    { nombre: 'MLH — Eventos 2027', url: 'https://www.mlh.com/seasons/2027/events', desc: 'Calendario oficial de hackatones de Major League Hacking.' },
    { nombre: 'HackerEarth — Hackathons', url: 'https://www.hackerearth.com/challenges/hackathon/', desc: 'Listado de hackatones abiertos en HackerEarth.' },
  ],
  concursos: [
    { nombre: 'Microsoft Imagine Cup', url: 'https://imaginecup.microsoft.com/', desc: 'Concurso global de innovación para estudiantes de Microsoft.' },
  ],
  eventos: [
    { nombre: 'Google Developer Groups', url: 'https://gdg.community.dev/', desc: 'Comunidades y eventos GDG para buscar capítulos y sesiones.' },
  ],
  embajadores: [
    { nombre: 'GitHub Campus Experts', url: 'https://github.com/education/students', desc: 'Programa de estudiantes embajadores de GitHub en su campus.' },
  ],
  becas: [
    { nombre: 'Santander Open Academy — Becas', url: 'https://www.santanderopenacademy.com/es/scholarships.html', desc: 'Becas y cursos de Santander Open Academy.' },
    { nombre: 'TecNM Mexicali — Becas', url: 'https://mexicali.tecnm.mx/departamentos/becas/', desc: 'Departamento de becas del campus Mexicali.' },
  ],
};
const FUENTES_TECNM = [
  { nombre: 'Residencias profesionales', url: 'https://mexicali.tecnm.mx/departamentos/Residencia/residencias.html', desc: 'Información oficial de residencias del campus.' },
  { nombre: 'Servicio social', url: 'https://mexicali.tecnm.mx/departamentos/ss/ss.html', desc: 'Información oficial de servicio social del campus.' },
  { nombre: 'Correo institucional', url: 'https://mexicali.tecnm.mx/departamentos/ccomputo/correo/', desc: 'Centro de cómputo: correo institucional del campus.' },
  { nombre: 'División de Estudios Profesionales', url: 'https://mexicali.tecnm.mx/departamentos/dep/', desc: 'Trámites y avisos de la división.' },
  { nombre: 'Avisos del campus', url: 'https://mexicali.tecnm.mx/', desc: 'Página principal y avisos de TecNM Mexicali.' },
  { nombre: 'Becas del campus', url: 'https://mexicali.tecnm.mx/departamentos/becas/', desc: 'Departamento de becas de TecNM Mexicali.' },
];
const FUENTES_HERRAMIENTAS = {
  calculadoras: [
    { nombre: 'Desmos — Calculadora científica', url: 'https://www.desmos.com/scientific', desc: 'Calculadora científica en línea de Desmos.' },
    { nombre: 'GeoGebra — Calculadora científica', url: 'https://www.geogebra.org/scientific', desc: 'Calculadora científica de GeoGebra.' },
  ],
  editores: [
    { nombre: 'Visual Studio Code', url: 'https://code.visualstudio.com/', desc: 'Editor de código de Microsoft, descarga oficial.' },
  ],
  simuladores: [
    { nombre: 'Wokwi', url: 'https://wokwi.com/', desc: 'Simulador en línea de Arduino, ESP32 y electrónica.' },
  ],
  documentacion: [
    { nombre: 'MDN Web Docs', url: 'https://developer.mozilla.org/es/', desc: 'Documentación web de Mozilla en español.' },
  ],
};

/* Itinerario formativo curado por ruta: 3 etapas con acción, resultado,
   enlace oficial de aprendizaje y check persistente propio. */
const ITINERARIOS = {
  web: [
    { etapa: 'Fundamentos', accion: 'Completa la guía de HTML, CSS y JavaScript de MDN y recrea una página estática accesible.', resultado: 'Una página publicada con HTML semántico y CSS responsive.', enlace: 'https://developer.mozilla.org/es/docs/Learn', fuente: 'MDN Learn' },
    { etapa: 'Práctica', accion: 'Sigue el aprendizaje de desarrollo web de Microsoft Learn y añade interactividad con fetch a una API pública.', resultado: 'Una app web que consume datos reales y maneja errores.', enlace: 'https://learn.microsoft.com/es-es/training/paths/build-web-apps-with-blazor/', fuente: 'Microsoft Learn' },
    { etapa: 'Proyecto', accion: 'Construye y despliega tu portafolio con un proyecto completo (formulario, datos y despliegue).', resultado: 'Portafolio en línea enlazable en tu CV.', enlace: 'https://developer.mozilla.org/es/docs/Learn/Getting_started_with_the_web', fuente: 'MDN' },
  ],
  ia: [
    { etapa: 'Fundamentos', accion: 'Haz el curso de intro a machine learning de Kaggle Learn y repasa Python aplicado a datos.', resultado: 'Un modelo básico entrenado y evaluado por ti.', enlace: 'https://www.kaggle.com/learn/intro-to-machine-learning', fuente: 'Kaggle Learn' },
    { etapa: 'Práctica', accion: 'Completa la ruta de IA de Microsoft Learn y prueba una API de modelos con un caso real acotado.', resultado: 'Un prototipo que usa un modelo vía API con límites claros.', enlace: 'https://learn.microsoft.com/es-es/training/paths/get-started-with-artificial-intelligence-on-azure/', fuente: 'Microsoft Learn' },
    { etapa: 'Proyecto', accion: 'Publica un proyecto de IA con datos, evaluación y explicación de limitaciones (sin datos sensibles).', resultado: 'Repositorio con demo, métricas y limitaciones documentadas.', enlace: 'https://www.kaggle.com/learn', fuente: 'Kaggle Learn' },
  ],
  ciberseguridad: [
    { etapa: 'Fundamentos', accion: 'Estudia fundamentos de seguridad y redes en Microsoft Learn (conceptos, identidad y amenazas).', resultado: 'Mapa propio de amenazas y controles básicos.', enlace: 'https://learn.microsoft.com/es-es/training/paths/describe-concepts-of-cybersecurity/', fuente: 'Microsoft Learn' },
    { etapa: 'Práctica', accion: 'Practica en laboratorios guiados y documenta hallazgos con evidencia y mitigación.', resultado: 'Bitácora de laboratorio con hallazgos reproducibles.', enlace: 'https://learn.microsoft.com/es-es/training/browse/?products=azure&roles=security-engineer', fuente: 'Microsoft Learn' },
    { etapa: 'Proyecto', accion: 'Endurece un proyecto propio: autenticación, secretos fuera del repo, dependencias y registro de eventos.', resultado: 'Checklist de seguridad aplicada y verificable en tu repo.', enlace: 'https://cheatsheetseries.owasp.org/', fuente: 'OWASP Cheat Sheets' },
  ],
  datos: [
    { etapa: 'Fundamentos', accion: 'Completa Pandas y visualización en Kaggle Learn con un dataset público.', resultado: 'Análisis exploratorio con gráficos y conclusiones.', enlace: 'https://www.kaggle.com/learn/pandas', fuente: 'Kaggle Learn' },
    { etapa: 'Práctica', accion: 'Aprende SQL en Kaggle Learn y responde preguntas reales sobre una base de datos.', resultado: 'Consultas SQL documentadas con resultados.', enlace: 'https://www.kaggle.com/learn/intro-to-sql', fuente: 'Kaggle Learn' },
    { etapa: 'Proyecto', accion: 'Publica un tablero o informe de datos de tu entorno (campus o ciudad) con fuentes citadas.', resultado: 'Informe reproducible con datos, método y límites.', enlace: 'https://www.kaggle.com/learn/data-visualization', fuente: 'Kaggle Learn' },
  ],
  videojuegos: [
    { etapa: 'Fundamentos', accion: 'Sigue «Primeros pasos» de la documentación de Godot y crea tu primera escena jugable.', resultado: 'Un prototipo 2D que se mueve y colisiona.', enlace: 'https://docs.godotengine.org/es/4.x/getting_started/step_by_step/index.html', fuente: 'Godot docs' },
    { etapa: 'Práctica', accion: 'Completa el tutorial «Tu primer juego 2D» de Godot y añade puntuación y pantallas.', resultado: 'Un minijuego completo con inicio, juego y fin.', enlace: 'https://docs.godotengine.org/es/4.x/getting_started/first_2d_game/index.html', fuente: 'Godot docs' },
    { etapa: 'Proyecto', accion: 'Publica tu juego con página, controles y créditos; recoge retroalimentación de jugadores.', resultado: 'Juego publicado y enlazable en tu portafolio.', enlace: 'https://docs.godotengine.org/es/4.x/tutorials/export/index.html', fuente: 'Godot docs' },
  ],
  cloud: [
    { etapa: 'Fundamentos', accion: 'Completa los fundamentos de Azure en Microsoft Learn (nube, servicios y costos).', resultado: 'Mapa de servicios y estimación de costos de un despliegue.', enlace: 'https://learn.microsoft.com/es-es/training/paths/microsoft-azure-fundamentals-describe-cloud-concepts/', fuente: 'Microsoft Learn' },
    { etapa: 'Práctica', accion: 'Despliega una app con base de datos y variables de entorno en un servicio del catálogo.', resultado: 'App en línea con despliegue repetible documentado.', enlace: 'https://learn.microsoft.com/es-es/training/paths/azure-fundamentals-describe-azure-architecture-services/', fuente: 'Microsoft Learn' },
    { etapa: 'Proyecto', accion: 'Automatiza despliegue con CI, monitoreo básico y alertas de costo en un proyecto propio.', resultado: 'Pipeline funcionando y bitácora de operación.', enlace: 'https://learn.microsoft.com/es-es/training/paths/introduction-to-devops/', fuente: 'Microsoft Learn' },
  ],
};

/* «Para ti»: recomendaciones con explicación por coincidencia real. */
function recomendar(items, perfil, hoyMs, limite = 12) {
  const intereses = (perfil && Array.isArray(perfil.intereses) ? perfil.intereses : [])
    .map(interesPorId).filter(Boolean);
  const semestre = parseInt(perfil && perfil.semestre, 10);
  const hayPerfil = intereses.length > 0 || !!(perfil && (perfil.carrera || perfil.semestre));
  if (!hayPerfil) return [];
  const out = [];
  for (const i of items) {
    if (!vigenteCatalogo(i, hoyMs)) continue;
    const t = textoCompleto(i);
    const motivos = [];
    let score = 0;
    for (const interes of intereses) {
      if (coincideInteres(i, interes)) {
        score += 3;
        motivos.push(`Coincide con tu interés en ${interes.label}`);
      }
    }
    if (intereses.length && !motivos.length) continue;
    if (!intereses.length) {
      const estudiantil = esEstudiantilDato(i);
      const pasantia = i._seccion === 'pasantias';
      if (!estudiantil && !(pasantia && semestre >= 4)) continue;
      if (estudiantil) { score += 2; motivos.push('Pensado para estudiantes'); }
      if (pasantia && semestre >= 4) { score += 2; motivos.push(`Pasantía relevante en semestre ${semestre}`); }
    } else {
      if (esEstudiantilDato(i) && (perfil.carrera || perfil.semestre)) {
        score += 1;
        motivos.push('Pensado para estudiantes');
      }
      if (i._seccion === 'pasantias' && semestre >= 4) {
        score += 1;
        motivos.push(`Pasantía relevante en semestre ${semestre}`);
      }
    }
    if (i.nivel === 'S') { score += 2; motivos.push('Nivel S en el catálogo'); }
    else if (i.nivel === 'A') { score += 1; motivos.push('Nivel A en el catálogo'); }
    if (motivos.length) out.push({ item: i, score, motivos });
  }
  return out.sort((a, b) => b.score - a.score
    || (ORDEN_NIVEL[a.item.nivel] ?? 9) - (ORDEN_NIVEL[b.item.nivel] ?? 9)
    || valorNum(b.item) - valorNum(a.item)
    || String(a.item.nombre).localeCompare(String(b.item.nombre), 'es')).slice(0, limite);
}

/* Alertas internas (sin push): coincidencias por interés y vencimientos. */
function alertasCoincidencias(items, cfg, hoyMs) {
  const intereses = (cfg && Array.isArray(cfg.intereses) ? cfg.intereses : [])
    .map(interesPorId).filter(Boolean);
  const dias = Math.min(90, Math.max(1, parseInt(cfg && cfg.dias, 10) || 14));
  const coincidencias = [];
  const vencimientos = [];
  for (const i of items) {
    if (!vigenteCatalogo(i, hoyMs)) continue;
    const t = textoCompleto(i);
    const motivos = intereses.filter((x) => coincideInteres(i, x)).map((x) => x.label);
    if (motivos.length) coincidencias.push({ item: i, motivos });
    const f = fechaEnPlazo(i.plazo);
    if (f) {
      const d = Math.round((f.getTime() - hoyMs) / 864e5);
      if (d >= 0 && d <= dias) vencimientos.push({ item: i, dias: d });
    }
  }
  coincidencias.sort((a, b) => (ORDEN_NIVEL[a.item.nivel] ?? 9) - (ORDEN_NIVEL[b.item.nivel] ?? 9));
  vencimientos.sort((a, b) => a.dias - b.dias);
  return { coincidencias, vencimientos, dias };
}

const STACK_ROLES = [
  { id: 'web', label: 'Web', slots: [
    ['Hosting', ['hosting', 'nube', 'deploy', 'servidor']],
    ['Dominio', ['dominio', 'subdominio']],
    ['Base de datos', ['base de datos', 'sql', 'postgres']],
    ['Autenticación', ['auth', 'autenticacion', 'firebase', 'appwrite', 'supabase']],
    ['Almacenamiento', ['almacenamiento', 'storage', 'bucket', 'r2']],
    ['IA', ['api ia', 'llm', 'modelo', 'tokens']],
  ] },
  { id: 'ia-datos', label: 'IA / datos', slots: [
    ['IA / API', ['api ia', 'llm', 'modelo', 'tokens']],
    ['GPU / cómputo', ['gpu', 'computo', 'colab', 'kaggle']],
    ['Base de datos', ['base de datos', 'sql', 'postgres']],
    ['Almacenamiento', ['almacenamiento', 'storage', 'bucket']],
    ['Hosting', ['hosting', 'nube', 'deploy']],
    ['Aprendizaje', ['curso', 'certificacion', 'academy']],
  ] },
  { id: 'movil', label: 'Móvil', slots: [
    ['Backend / hosting', ['backend', 'hosting', 'nube', 'firebase', 'appwrite']],
    ['Base de datos', ['base de datos', 'sql', 'postgres']],
    ['Autenticación', ['auth', 'autenticacion', 'firebase', 'appwrite', 'supabase']],
    ['Almacenamiento', ['almacenamiento', 'storage', 'bucket']],
    ['IA', ['api ia', 'llm', 'modelo', 'tokens']],
    ['Diseño', ['figma', 'canva', 'diseno']],
  ] },
  { id: 'videojuegos', label: 'Videojuegos', slots: [
    ['Motor / herramientas', ['unity', 'unreal', 'game', 'blender']],
    ['Hosting / servidores', ['hosting', 'servidor', 'nube']],
    ['Base de datos', ['base de datos', 'sql', 'postgres']],
    ['Almacenamiento', ['almacenamiento', 'storage', 'bucket']],
    ['IA', ['api ia', 'llm', 'modelo', 'tokens']],
    ['Diseño / 3D', ['blender', '3d', 'diseno']],
  ] },
];
function sugerirStack(rolId, items, hoyMs) {
  const rol = STACK_ROLES.find((r) => r.id === rolId) || STACK_ROLES[0];
  const base = items.filter((i) => (!i._seccion || i._seccion === 'suscripciones')
    && vigenteCatalogo(i, hoyMs));
  const usados = new Set();
  return rol.slots.map(([slot, kw]) => {
    const candidatos = base.filter((i) => !usados.has(i._key || i.slug)
      && coincideAlguno(textoCompleto(i), kw))
      .sort((a, b) => {
        /* La primera palabra clave del slot es la más específica. */
        const idxKw = (i) => {
          const t = textoCompleto(i);
          const idx = kw.findIndex((k) => coincideKw(t, k));
          return idx === -1 ? 99 : idx;
        };
        const catA = coincideAlguno(norm(a.categoria || ''), kw) ? 0 : 1;
        const catB = coincideAlguno(norm(b.categoria || ''), kw) ? 0 : 1;
        return idxKw(a) - idxKw(b) || catA - catB
          || (ORDEN_NIVEL[a.nivel] ?? 9) - (ORDEN_NIVEL[b.nivel] ?? 9)
          || valorNum(b) - valorNum(a);
      });
    const item = candidatos[0] || null;
    if (item) usados.add(item._key || item.slug);
    return { slot, item };
  });
}
/* Función de cada recurso del stack (hosting/dominio/BD/auth/…): se
   persiste junto al proyecto al sugerir/añadir para que la etiqueta siga
   visible al recargar; en proyectos guardados antes de esta función se
   deriva del rol y del propio recurso al renderizar. */
const derivarFuncionStack = (rolId, item) => {
  const rol = STACK_ROLES.find((r) => r.id === rolId) || STACK_ROLES[0];
  const slot = rol.slots.find(([, kw]) => coincideAlguno(textoCompleto(item), kw));
  return slot ? slot[0] : null;
};
const funcionStack = (proyecto, item) => {
  const guardada = proyecto && proyecto.funciones && typeof proyecto.funciones === 'object'
    ? proyecto.funciones[item._key] : null;
  return (typeof guardada === 'string' && guardada)
    || derivarFuncionStack(proyecto && proyecto.rol, item);
};

/* Calculadora: ahorro confirmado solo con precio comprobado. Créditos,
   techos de uso («hasta $X») y precios comparables son valor de
   referencia y se suman aparte, nunca como ahorro confirmado. */
const esValorReferencia = (i) => {
  const t = norm(`${i.nombre || ''} ${i.beneficio || ''} ${i.limite || ''}`);
  if (/credito|hasta \$|comparable|valorada|valor \$|precio esperado|de uso|uso mensual|incluido|recursos|tokens|techo/.test(t)) return true;
  /* Sin precio explícito comprobable, el valor_usd es referencia. */
  return !/(precio|antes|normal|cuesta|habitual)[^;.]*\$|-100%|\(\$\d/.test(t);
};
function calcularAhorro(itemsCanjeados, manual) {
  const estimaciones = manual && typeof manual === 'object' ? manual : {};
  let comprobadoUSD = 0;
  let referenciaUSD = 0;
  let manualUSD = 0;
  const sinMoneda = [];
  const sinValor = [];
  const detalle = [];
  for (const i of itemsCanjeados) {
    const valor = valorNum(i);
    const mencionaMXN = /\bmxn\b/.test(norm(i.beneficio || ''));
    let tipo = 'sin-valor';
    if (valor > 0 && esValorReferencia(i)) { tipo = 'referencia'; referenciaUSD += valor; }
    else if (valor > 0 && mencionaMXN) { tipo = 'sin-moneda'; sinMoneda.push({ item: i, valor }); }
    else if (valor > 0) { tipo = 'comprobado'; comprobadoUSD += valor; }
    else sinValor.push(i);
    const m = Number(estimaciones[i._key]);
    const manualItem = isFinite(m) && m > 0 ? m : 0;
    manualUSD += manualItem;
    detalle.push({ item: i, valor, tipo, manual: manualItem });
  }
  const redondea = (n) => Math.round(n * 100) / 100;
  return { comprobadoUSD: redondea(comprobadoUSD), referenciaUSD: redondea(referenciaUSD), manualUSD: redondea(manualUSD),
    sinMoneda, sinValor, detalle };
}

/* Comparador: máximo 3, sin repetidos. */
function agregarComparador(lista, key) {
  const actual = Array.isArray(lista) ? [...lista] : [];
  if (actual.includes(key)) return { lista: actual, ok: false, motivo: 'ya-esta' };
  if (actual.length >= 3) return { lista: actual, ok: false, motivo: 'maximo' };
  actual.push(key);
  return { lista: actual, ok: true, motivo: null };
}
const quitarComparador = (lista, key) => (Array.isArray(lista) ? lista : []).filter((k) => k !== key);

function urlReporte(item) {
  const titulo = `[Corevia] Revisar: ${item.nombre} (${item._key || item.slug || ''})`;
  const cuerpo = [
    '## Recurso', `- Nombre: ${item.nombre}`,
    `- Clave: ${item._key || item.slug || ''}`,
    `- Proveedor: ${item.proveedor || 'sin dato'}`,
    `- Fuente oficial: ${item.url || 'sin url en el catálogo'}`,
    `- Verificación: ${estadoVerificacion(item)}`,
    '', '## Qué hay que revisar',
    'Describe aquí el dato incorrecto o desactualizado y, si puedes, enlaza la fuente oficial.',
  ].join('\n');
  return `${REPO_URL}/issues/new?title=${encodeURIComponent(titulo)}&body=${encodeURIComponent(cuerpo)}`;
}

/* Historial diario: snapshot de claves+hash; primera visita = base. */
const hashTexto = (s) => {
  let h = 0x811c9dc5;
  const txt = String(s);
  for (let i = 0; i < txt.length; i++) {
    h ^= txt.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
};
function snapshotCatalogo(items) {
  const claves = {};
  for (const i of items) {
    const key = i._key || `${i._seccion || ''}:${i.slug}`;
    claves[key] = hashTexto([i.nombre, i.proveedor, i.categoria, i.beneficio,
      i.valor_usd, i.plazo, i.url, i.verificado, i.alertas, i.nivel, i.estado, i.limite]
      .map((v) => String(v ?? '')).join('|'));
  }
  return claves;
}
function procesarHistorial(estadoPrevio, items, fechaIso) {
  const claves = snapshotCatalogo(items);
  const previoValido = estadoPrevio && typeof estadoPrevio === 'object'
    && estadoPrevio.ultimo && typeof estadoPrevio.ultimo === 'object'
    && estadoPrevio.ultimo.claves && typeof estadoPrevio.ultimo.claves === 'object'
    && Array.isArray(estadoPrevio.resumenes);
  if (!previoValido) {
    const resumen = { fecha: fechaIso, primera: true, altas: [], cambios: [], bajas: [] };
    return { primera: true, resumen,
      estado: { ultimo: { fecha: fechaIso, claves }, resumenes: [resumen] } };
  }
  const antes = estadoPrevio.ultimo.claves;
  const altas = Object.keys(claves).filter((k) => !(k in antes));
  const bajas = Object.keys(antes).filter((k) => !(k in claves));
  const cambios = Object.keys(claves).filter((k) => k in antes && antes[k] !== claves[k]);
  const hayCambios = altas.length || bajas.length || cambios.length;
  const resumenes = [...estadoPrevio.resumenes];
  let resumen;
  if (hayCambios) {
    resumen = { fecha: fechaIso, primera: false, altas, cambios, bajas };
    resumenes.push(resumen);
  } else {
    const ultimoResumen = resumenes[resumenes.length - 1];
    resumen = ultimoResumen && ultimoResumen.fecha === fechaIso && !ultimoResumen.primera
      ? ultimoResumen
      : { fecha: fechaIso, primera: false, altas: [], cambios: [], bajas: [], sinCambios: true,
          desde: estadoPrevio.ultimo.fecha };
  }
  return { primera: false, resumen,
    estado: { ultimo: { fecha: fechaIso, claves }, resumenes: resumenes.slice(-30) } };
}

/* Importación de perfil: esquema con claves conocidas y tipos validados. */
function validarImportacion(d) {
  const error = (msg) => ({ ok: false, error: msg });
  if (!d || typeof d !== 'object' || Array.isArray(d)) return error('El archivo no contiene un objeto JSON.');
  const conocidas = ['app', 'version', 'exportado', 'favoritos', 'canjeados', 'seguimiento',
    'recientes', 'tema', 'vista', 'perfil', 'progresoRutas', 'stack', 'manual',
    'alertas', 'comparador', 'historial'];
  for (const k of Object.keys(d)) {
    if (!conocidas.includes(k)) return error(`Clave no reconocida en la exportación: «${k}».`);
  }
  if ('app' in d && d.app !== 'corevia') return error('El archivo no es una exportación de Corevia.');
  if ('version' in d && typeof d.version !== 'number') return error('«version» debe ser un número.');
  const datosClaves = conocidas.filter((k) => !['app', 'version', 'exportado'].includes(k));
  if (!datosClaves.some((k) => k in d)) return error('La exportación no contiene datos que importar.');
  const esStrings = (v) => Array.isArray(v) && v.every((x) => typeof x === 'string');
  const esObjeto = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  if ('favoritos' in d && !esStrings(d.favoritos)) return error('«favoritos» debe ser una lista de textos.');
  if ('canjeados' in d && !esStrings(d.canjeados)) return error('«canjeados» debe ser una lista de textos.');
  if ('recientes' in d && !esStrings(d.recientes)) return error('«recientes» debe ser una lista de textos.');
  if ('seguimiento' in d) {
    if (!esObjeto(d.seguimiento)) return error('«seguimiento» debe ser un objeto.');
    for (const [k, v] of Object.entries(d.seguimiento)) {
      if (typeof k !== 'string' || !ESTADOS_PASANTIA.includes(v)) {
        return error('«seguimiento» contiene un estado de pasantía no válido.');
      }
    }
  }
  if ('tema' in d && !['claro', 'oscuro'].includes(d.tema)) return error('«tema» debe ser «claro» u «oscuro».');
  if ('vista' in d && !['lista', 'cuadricula'].includes(d.vista)) return error('«vista» debe ser «lista» o «cuadricula».');
  if ('perfil' in d) {
    if (!esObjeto(d.perfil)) return error('«perfil» debe ser un objeto.');
    if ('carrera' in d.perfil && typeof d.perfil.carrera !== 'string') return error('«perfil.carrera» debe ser texto.');
    if ('semestre' in d.perfil && !['string', 'number'].includes(typeof d.perfil.semestre)) return error('«perfil.semestre» debe ser texto o número.');
    if ('intereses' in d.perfil && !esStrings(d.perfil.intereses)) return error('«perfil.intereses» debe ser una lista de textos.');
  }
  if ('progresoRutas' in d) {
    if (!esObjeto(d.progresoRutas)) return error('«progresoRutas» debe ser un objeto.');
    if (!Object.values(d.progresoRutas).every((v) => typeof v === 'boolean')) return error('«progresoRutas» solo admite valores verdadero/falso.');
  }
  if ('stack' in d) {
    if (!Array.isArray(d.stack)) return error('«stack» debe ser una lista de proyectos.');
    for (const proyecto of d.stack) {
      if (!esObjeto(proyecto) || typeof proyecto.id !== 'string'
        || typeof proyecto.nombre !== 'string'
        || !STACK_ROLES.some((r) => r.id === proyecto.rol)
        || !esStrings(proyecto.items)) return error('«stack» contiene un proyecto con formato no válido.');
      if ('funciones' in proyecto && (!esObjeto(proyecto.funciones)
        || !Object.values(proyecto.funciones).every((v) => typeof v === 'string' && v.length <= 60)))
        return error('«stack» contiene funciones con formato no válido.');
    }
  }
  if ('manual' in d) {
    if (!esObjeto(d.manual)) return error('«manual» debe ser un objeto.');
    for (const v of Object.values(d.manual)) {
      if (typeof v !== 'number' || !isFinite(v) || v < 0 || v > 10000000) return error('«manual» contiene una estimación no válida.');
    }
  }
  if ('alertas' in d) {
    if (!esObjeto(d.alertas)) return error('«alertas» debe ser un objeto.');
    if ('intereses' in d.alertas && !esStrings(d.alertas.intereses)) return error('«alertas.intereses» debe ser una lista de textos.');
    if ('dias' in d.alertas && (!Number.isInteger(d.alertas.dias) || d.alertas.dias < 1 || d.alertas.dias > 90)) return error('«alertas.dias» debe ser un entero entre 1 y 90.');
  }
  if ('comparador' in d) {
    if (!esStrings(d.comparador) || d.comparador.length > 3
      || new Set(d.comparador).size !== d.comparador.length) return error('«comparador» debe ser una lista de hasta 3 claves sin repetir.');
  }
  if ('historial' in d) {
    const h = d.historial;
    if (!esObjeto(h) || !esObjeto(h.ultimo) || typeof h.ultimo.fecha !== 'string'
      || !esObjeto(h.ultimo.claves) || !Array.isArray(h.resumenes)
      || !Object.values(h.ultimo.claves).every((v) => typeof v === 'string')) {
      return error('«historial» tiene un formato no válido.');
    }
    for (const r of h.resumenes) {
      if (!esObjeto(r) || typeof r.fecha !== 'string' || !esStrings(r.altas || [])
        || !esStrings(r.cambios || []) || !esStrings(r.bajas || [])) {
        return error('«historial» contiene un resumen no válido.');
      }
    }
  }
  return { ok: true, error: null, datos: d };
}
/* V21-LOGIC-END */


/* ---- Estado local 2.1 (claves corevia-*) ---- */
const CLAVES_V21 = ['corevia-perfil', 'corevia-rutas-progreso', 'corevia-stack',
  'corevia-calculadora-manual', 'corevia-alertas', 'corevia-comparador', 'corevia-historial'];
let perfil = store.getJSON('corevia-perfil', { carrera: '', semestre: '', intereses: [] });
if (!perfil || typeof perfil !== 'object' || Array.isArray(perfil)) perfil = { carrera: '', semestre: '', intereses: [] };
if (!Array.isArray(perfil.intereses)) perfil.intereses = [];
let progresoRutas = store.getJSON('corevia-rutas-progreso', {});
if (!progresoRutas || typeof progresoRutas !== 'object' || Array.isArray(progresoRutas)) progresoRutas = {};
let stackProyectos = store.getJSON('corevia-stack', []);
if (!Array.isArray(stackProyectos)) stackProyectos = [];
let manualCalc = store.getJSON('corevia-calculadora-manual', {});
if (!manualCalc || typeof manualCalc !== 'object' || Array.isArray(manualCalc)) manualCalc = {};
let alertasCfg = store.getJSON('corevia-alertas', { intereses: [], dias: 14 });
if (!alertasCfg || typeof alertasCfg !== 'object' || Array.isArray(alertasCfg)) alertasCfg = { intereses: [], dias: 14 };
if (!Array.isArray(alertasCfg.intereses)) alertasCfg.intereses = [];
let comparador = store.getJSON('corevia-comparador', []);
if (!Array.isArray(comparador)) comparador = [];
comparador = [...new Set(comparador.filter((k) => typeof k === 'string'))].slice(0, 3);
let historialEstado = store.getJSON('corevia-historial', null);
let historialResumen = null;
let historialPrimera = false;
let bannerHistorialVisible = true;
let rutaActiva = 'web';
const guardarPerfil = () => store.setJSON('corevia-perfil', perfil);
const guardarAlertas = () => store.setJSON('corevia-alertas', alertasCfg);
const guardarComparador = () => store.setJSON('corevia-comparador', comparador);
const guardarStack = () => store.setJSON('corevia-stack', stackProyectos);
function reiniciarEstadoV21() {
  perfil = { carrera: '', semestre: '', intereses: [] };
  progresoRutas = {}; stackProyectos = []; manualCalc = {};
  alertasCfg = { intereses: [], dias: 14 }; comparador = [];
  historialEstado = null; historialResumen = null; historialPrimera = false;
  actualizarBarraComparador();
}
const esNueva = (item) => {
  if (!datos || !item) return false;
  if (historialResumen && !historialResumen.primera
    && Array.isArray(historialResumen.altas)
    && historialResumen.altas.includes(item._key)) return true;
  try {
    return destacados().some((d) => d.etiqueta
      && (d.etiqueta === 'Nueva' || d.etiqueta === 'Nueva para ti')
      && d.item._key === item._key);
  } catch { return false; }
};
function renderYEnfocar(selector) {
  render();
  if (selector) {
    const el = document.querySelector(selector);
    if (el) el.focus();
  }
}
const chipsIntereses = (seleccionados, accion) => `<div class="filter-chips" role="group" aria-label="Intereses">
  ${INTERESES.map((x) => `<button type="button" class="fchip" data-accion="${accion}" data-valor="${x.id}"
    aria-pressed="${seleccionados.includes(x.id)}">${esc(x.label)}</button>`).join('')}</div>`;

/* ---- Banner de historial diario (Explorar) ---- */
function bannerHistorial() {
  if (!historialResumen || !bannerHistorialVisible) return '';
  const r = historialResumen;
  let texto;
  if (r.primera) texto = 'Primera visita: el catálogo de hoy quedó guardado como base, sin novedades falsas.';
  else if (r.sinCambios) texto = `Sin cambios en el catálogo desde tu última visita${r.desde ? ` (${esc(r.desde)})` : ''}.`;
  else texto = `Desde tu última visita: <b>${r.altas.length}</b> altas, <b>${r.cambios.length}</b> cambios y <b>${r.bajas.length}</b> bajas en el catálogo.`;
  return `<div class="panel historial-banner" role="status">
    <span class="grow">${ic('clock')}<span>${texto}</span></span>
    <button type="button" class="btn" data-ir="historial">Ver historial</button>
    <button type="button" class="icon-btn" data-accion="banner-historial-cerrar" aria-label="Ocultar resumen de cambios">${ic('x')}</button>
  </div>`;
}

/* ---- Para ti ---- */
function secParaTi() {
  const hayPerfil = perfil.intereses.length || perfil.carrera || perfil.semestre;
  const recs = hayPerfil ? recomendar(todosItems(), perfil, hoyMexicali()) : [];
  const cuerpo = !hayPerfil
    ? vacio('Aún no hay recomendaciones para ti',
        'Completa el cuestionario opcional de arriba (carrera, semestre e intereses) y Corevia buscará coincidencias reales en el catálogo. Todo se guarda solo en este dispositivo.')
    : recs.length
      ? `<div class="grid">${recs.map(({ item, motivos }) => `
          <article class="card">
            <button type="button" class="card-top" data-detalle="${esc(item._key)}" style="text-align:left;padding:0"
              aria-label="Ver detalle de ${esc(item.nombre)}">
              ${logoTile(item)}
              <span class="card-head"><span class="title-line"><h3>${esc(item.nombre)}</h3>${nivelBadge(item)}</span>
              <span class="provider">${esc(item.proveedor || '')} · ${esc(item._tipo)}</span></span>
            </button>
            <p class="benefit">${esc(item.beneficio || '')}</p>
            <ul class="motivos">${motivos.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
            <div class="card-meta">${chips(item)}</div>
            <div class="card-actions">
              <button type="button" class="act-btn" data-accion="requisitos" data-valor="${esc(item._key)}"
                aria-expanded="false" aria-label="Vista rápida de requisitos de ${esc(item.nombre)}">Requisitos</button>
              <button type="button" class="act-btn" data-detalle="${esc(item._key)}">Detalle</button>
            </div>
          </article>`).join('')}</div>`
      : vacio('Sin coincidencias con tu perfil',
          'Ningún recurso vigente del catálogo coincide con esos intereses. Prueba añadiendo otro interés.');
  return `<h1>Para ti</h1>
    <p class="lede">Cuestionario opcional y local: tus respuestas no salen de este dispositivo y puedes editarlas o borrarlas cuando quieras.</p>
    <div class="panel">
      <h3>Tu perfil local</h3>
      <div class="form-grid">
        <label>Carrera
          <input class="text-input" id="paraTiCarrera" type="text" maxlength="120"
            placeholder="Ej. Ingeniería en Sistemas Computacionales" value="${esc(perfil.carrera || '')}">
        </label>
        <label>Semestre
          <select class="select" id="paraTiSemestre" aria-label="Semestre">
            <option value="">Sin indicar</option>
            ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) =>
              `<option value="${n}" ${String(perfil.semestre) === String(n) ? 'selected' : ''}>${n}.º</option>`).join('')}
            <option value="egresado" ${perfil.semestre === 'egresado' ? 'selected' : ''}>Egresado/a</option>
          </select>
        </label>
      </div>
      <p class="muted" style="margin:14px 0 8px">Intereses</p>
      ${chipsIntereses(perfil.intereses, 'interes-perfil')}
      <div class="toolbar" style="margin-top:6px">
        <button type="button" class="btn primary" data-accion="perfil-guardar">Guardar perfil</button>
        <button type="button" class="btn danger" data-accion="perfil-borrar">Borrar perfil</button>
      </div>
    </div>
    <h2>${ic('sparkle')}Recomendaciones del catálogo${hayPerfil ? ` (${recs.length})` : ''}</h2>
    ${cuerpo}`;
}

/* Tarjetas compactas de fuentes curadas (enlaces directos). */
const tarjetaFuente = (f) => `<a class="fuente-card" href="${esc(f.url)}" target="_blank" rel="noopener noreferrer">
    <span class="fuente-nombre">${esc(f.nombre)} ${ic('ext')}</span>
    <span class="fuente-desc">${esc(f.desc)}</span></a>`;
const bloqueFuentes = (titulo, fuentes) => fuentes && fuentes.length
  ? `<div class="panel"><h3>${esc(titulo)}</h3><div class="fuentes-grid">${fuentes.map(tarjetaFuente).join('')}</div></div>` : '';

/* ---- Rutas y Herramientas (Aprender) ---- */
function bloqueRutas() {
  const items = todosItems();
  const hoy = hoyMexicali();
  const conteos = RUTAS.map((r) => ({ ruta: r, datos: clasificarRuta(items, r.id, hoy) }));
  const actual = conteos.find((c) => c.ruta.id === rutaActiva) || conteos[0];
  const niveles = [['principiante', 'Principiante'], ['intermedio', 'Intermedio'], ['avanzado', 'Avanzado']];
  const itinerario = ITINERARIOS[actual.ruta.id] || [];
  const etapasHechas = itinerario.filter((_, idx) => progresoRutas[`etapa:${actual.ruta.id}:${idx}`]).length;
  return `<p class="muted">Itinerario formativo en 3 etapas con recursos del catálogo como complemento. Marca tu avance: se guarda en este dispositivo.</p>
    <div class="filter-chips" role="group" aria-label="Rutas de aprendizaje">
      ${conteos.map(({ ruta, datos: d }) => `<button type="button" class="fchip" data-accion="ruta" data-valor="${ruta.id}"
        aria-pressed="${rutaActiva === ruta.id}">${esc(ruta.label)} <span class="n">${d.total}</span></button>`).join('')}
    </div>
    <div class="panel"><h3>Itinerario · ${esc(actual.ruta.label)} <span class="muted">(${etapasHechas}/${itinerario.length} etapas)</span></h3>
      <ol class="itinerario">${itinerario.map((e, idx) => `
        <li class="etapa">
          <label class="ruta-check">
            <input type="checkbox" data-ruta-progreso="etapa:${esc(actual.ruta.id)}:${idx}"
              ${progresoRutas[`etapa:${actual.ruta.id}:${idx}`] ? 'checked' : ''}
              aria-label="Marcar etapa ${esc(e.etapa)} de ${esc(actual.ruta.label)} como hecha">
          </label>
          <div class="etapa-cuerpo">
            <b>${idx + 1}. ${esc(e.etapa)}</b>
            <p>${esc(e.accion)}</p>
            <p class="muted"><b>Resultado:</b> ${esc(e.resultado)}</p>
            <a href="${esc(e.enlace)}" target="_blank" rel="noopener noreferrer">${esc(e.fuente)} ${ic('ext')}</a>
          </div>
        </li>`).join('')}</ol>
    </div>
    <p class="results-count"><b>${actual.datos.total}</b> recursos del catálogo para ${esc(actual.ruta.label)}</p>
    ${niveles.map(([nivel, label]) => {
      const lista = actual.datos[nivel];
      if (!lista.length) return '';
      const hechosNivel = lista.filter((i) => progresoRutas[`${actual.ruta.id}:${i._key}`]).length;
      return `<details class="panel ruta-nivel" ${nivel === 'principiante' ? 'open' : ''}>
        <summary><b>${label}</b> <span class="muted">(${lista.length} recursos · ${hechosNivel} hechos)</span></summary>
        <div class="ruta-lista">${lista.map((i) => `
          <div class="ruta-row">
            <label class="ruta-check">
              <input type="checkbox" data-ruta-progreso="${esc(actual.ruta.id)}:${esc(i._key)}"
                ${progresoRutas[`${actual.ruta.id}:${i._key}`] ? 'checked' : ''}
                aria-label="Marcar como hecho: ${esc(i.nombre)}">
            </label>
            <button type="button" class="ruta-nombre" data-detalle="${esc(i._key)}">
              ${logoTile(i)}
              <span class="row-text"><span class="title-line"><span class="row-name">${esc(i.nombre)}</span>${nivelBadge(i)}</span>
              <span class="row-sub" style="display:block">${esc(i._tipo)} · ${esc(i.categoria || '')}</span></span>
            </button>
          </div>`).join('')}</div>
      </details>`;
    }).join('')}`;
}
function bloqueHerramientas() {
  const tipos = clasificarHerramientas(todosItems());
  return `<p class="muted">Herramientas del catálogo por tipo, con fuentes directas para consultar.</p>
    ${tipos.map((tipo) => `<details class="panel ruta-nivel" ${tipo.items.length ? '' : 'open'}>
        <summary><b>${esc(tipo.label)}</b> <span class="muted">(${tipo.items.length} en el catálogo)</span></summary>
        ${tipo.items.length ? `<div class="rows">${tipo.items.map(fila).join('')}</div>` : ''}
        ${FUENTES_HERRAMIENTAS[tipo.id] ? `<h4 class="fuentes-titulo">Fuentes directas</h4>
          <div class="fuentes-grid">${FUENTES_HERRAMIENTAS[tipo.id].map(tarjetaFuente).join('')}</div>` : ''}
        ${!tipo.items.length && !FUENTES_HERRAMIENTAS[tipo.id]
          ? '<p class="muted" style="margin:8px 0 0">Sin recursos de este tipo todavía.</p>' : ''}
      </details>`).join('')}`;
}
/* ---- Bolsa (Carrera) ---- */
function bloqueBolsa() {
  const items = todosItems();
  const pasantias = items.filter((i) => i._seccion === 'pasantias');
  const tipos = clasificarBolsa(items);
  return `<p class="muted">Convocatorias abiertas del catálogo y fuentes para consultar por tu cuenta, separadas.</p>
    <div class="panel"><h3>Pasantías (${pasantias.length})</h3>
      <p class="muted">Están en la vista de lista de Carrera, con seguimiento local por estado.</p>
      <button type="button" class="btn" data-accion="bolsa-pasantias">Ver pasantías</button></div>
    ${tipos.map((tipo) => `<details class="panel ruta-nivel" open>
        <summary><b>${esc(tipo.label)}</b> <span class="muted">(${tipo.items.length} abiertas en el catálogo)</span></summary>
        ${tipo.items.length ? `<div class="rows">${tipo.items.map(fila).join('')}</div>`
          : '<p class="muted" style="margin:8px 0 0">Sin convocatorias abiertas registradas.</p>'}
        ${FUENTES_BOLSA[tipo.id] ? `<h4 class="fuentes-titulo">Fuentes para consultar</h4>
          <div class="fuentes-grid">${FUENTES_BOLSA[tipo.id].map(tarjetaFuente).join('')}</div>` : ''}
      </details>`).join('')}`;
}
/* ---- TecNM Mexicali ampliado (Mi Universidad) ---- */
function bloqueUniversidadExtra() {
  const items = todosItems();
  const m = datos.mooc || {};
  const buscar = (kw) => items.filter((i) => coincideAlguno(textoCompleto(i), kw));
  const convocatorias = buscar(['convocatoria']);
  const residencias = items.filter((i) => /residencia profesional/.test(textoCompleto(i)));
  const servicio = items.filter((i) => /servicio social/.test(textoCompleto(i)));
  const listaO = (lista, vacioTxt) => lista.length
    ? `<div class="rows">${lista.map(fila).join('')}</div>`
    : `<p class="muted" style="margin:0">${esc(vacioTxt)}</p>`;
  return `<h2>${ic('universidad')}TecNM Mexicali: convocatorias, residencias y servicio social</h2>
    ${bloqueFuentes('Enlaces oficiales del campus', FUENTES_TECNM)}
    <div class="panel"><h3>Convocatorias</h3>
      ${listaO(convocatorias, 'Sin convocatoria registrada en el catálogo.')}</div>
    <div class="panel"><h3>Residencias profesionales</h3>
      ${listaO(residencias, 'Sin residencias registradas en el catálogo.')}</div>
    <div class="panel"><h3>Servicio social</h3>
      ${listaO(servicio, 'Sin servicio social registrado en el catálogo.')}</div>
    <div class="panel"><h3>Correo institucional</h3>
      <p class="muted" style="margin-top:0">${esc(m.aviso || 'Regístrate en la plataforma MOOC con tu correo institucional.')}</p>
      <ul>
        ${(m.contactos || []).map((c) => `<li>${esc(c.area)} — <a href="mailto:${esc(c.correo)}">${esc(c.correo)}</a></li>`).join('')}
        ${m.ayuda ? `<li>Ayuda MOOC — <a href="mailto:${esc(m.ayuda)}">${esc(m.ayuda)}</a></li>` : ''}
      </ul>
      <p class="muted" style="font-size:13px">Tu correo institucional no se guarda en Corevia ni se envía a ningún sitio desde aquí.</p>
    </div>`;
}

/* ---- Mi Stack ---- */
function bloqueStack() {
  const items = todosItems();
  const opciones = items.filter((i) => i._seccion !== 'pasantias')
    .sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es'));
  const proyectoHtml = (p) => {
    const rol = STACK_ROLES.find((r) => r.id === p.rol);
    const elegidos = (p.items || []).map(buscarItem).filter(Boolean);
    return `<div class="panel stack-proyecto">
      <div class="form-grid">
        <label>Nombre del proyecto
          <input class="text-input" type="text" maxlength="80" value="${esc(p.nombre)}"
            data-stack-nombre="${esc(p.id)}" aria-label="Nombre del proyecto">
        </label>
        <label>Rol
          <select class="select" data-stack-rol="${esc(p.id)}" aria-label="Rol del proyecto">
            ${STACK_ROLES.map((r) => `<option value="${r.id}" ${p.rol === r.id ? 'selected' : ''}>${esc(r.label)}</option>`).join('')}
          </select>
        </label>
      </div>
      <p class="muted" style="font-size:13px">Rol actual: ${esc(rol ? rol.label : p.rol)} · ${elegidos.length} recurso(s) en tu stack.</p>
      ${elegidos.length ? `<ul class="stack-items">${elegidos.map((i) => `
        <li>${logoTile(i)}
          <button type="button" class="stack-nombre" data-detalle="${esc(i._key)}">${esc(i.nombre)}</button>
          ${funcionStack(p, i) ? `<span class="chip stack-funcion">${esc(funcionStack(p, i))}</span>` : ''}
          ${nivelBadge(i)}
          <button type="button" class="act-btn" data-accion="stack-quitar" data-valor="${esc(p.id)}" data-item="${esc(i._key)}"
            aria-label="Quitar ${esc(i.nombre)} del proyecto">Quitar</button>
        </li>`).join('')}</ul>`
        : '<p class="muted">Stack vacío. Pide una sugerencia por rol o añade recursos del catálogo.</p>'}
      <div class="toolbar">
        <button type="button" class="btn" data-accion="stack-sugerir" data-valor="${esc(p.id)}">Sugerir según rol</button>
        <button type="button" class="btn danger" data-accion="stack-borrar" data-valor="${esc(p.id)}">Eliminar proyecto</button>
      </div>
      <div class="toolbar" style="margin-top:10px">
        <label class="grow-label">Añadir desde el catálogo
          <select class="select stack-add" data-stack-add="${esc(p.id)}" aria-label="Recurso del catálogo para añadir">
            <option value="">Elige un recurso…</option>
            ${opciones.map((i) => `<option value="${esc(i._key)}">${esc(i.nombre)} (${esc(i.categoria || i._tipo)})</option>`).join('')}
          </select>
        </label>
        <button type="button" class="btn" data-accion="stack-anadir" data-valor="${esc(p.id)}">Añadir</button>
      </div>
    </div>`;
  };
  return `<p class="muted">Proyectos locales con recursos reales del catálogo. La sugerencia por rol elige, para cada pieza
      (hosting, dominio, base de datos, autenticación, almacenamiento, IA…), el mejor recurso vigente que el catálogo
      realmente contiene; si una pieza no existe en el catálogo, se dice y no se inventa.</p>
    <div class="panel">
      <h3>Nuevo proyecto</h3>
      <div class="form-grid">
        <label>Nombre
          <input class="text-input" id="stackNombre" type="text" maxlength="80" placeholder="Ej. Mi portafolio">
        </label>
        <label>Rol
          <select class="select" id="stackRol" aria-label="Rol del nuevo proyecto">
            ${STACK_ROLES.map((r) => `<option value="${r.id}">${esc(r.label)}</option>`).join('')}
          </select>
        </label>
      </div>
      <div class="toolbar" style="margin-top:10px">
        <button type="button" class="btn primary" data-accion="stack-crear">Crear proyecto</button>
      </div>
    </div>
    ${stackProyectos.length ? stackProyectos.map(proyectoHtml).join('')
      : vacio('Aún no tienes proyectos', 'Crea tu primer proyecto y arma tu stack con recursos del catálogo.')}`;
}

/* ---- Calculadora ---- */
function bloqueCalculadora() {
  const items = ordenar(todosItems().filter((i) => canjeados.has(i._key)));
  if (!items.length) {
    return vacio('Sin canjeados todavía',
      'Marca recursos como canjeados y aquí separaremos ahorro confirmado, valor de referencia y estimaciones manuales.');
  }
  const calc = calcularAhorro(items, manualCalc);
  const etiquetaTipo = {
    comprobado: (d) => `$${d.valor} USD de ahorro confirmado (precio comprobado)`,
    referencia: (d) => `$${d.valor} USD de valor de referencia (créditos, techo de uso o precio comparable; no es ahorro confirmado)`, 
    'sin-moneda': (d) => `$${d.valor} sin moneda verificada (el beneficio menciona MXN; no se mezcla con USD)`,
    'sin-valor': () => 'Sin valor comprobado en el catálogo',
  };
  return `<div class="stats">
      <div class="stat"><b>$${calc.comprobadoUSD} USD</b><span>Ahorro confirmado (precio comprobado)</span></div>
      <div class="stat"><b>$${calc.referenciaUSD} USD</b><span>Valor de referencia (créditos/techos/comparables, aparte)</span></div>
      <div class="stat"><b>$${calc.manualUSD} USD</b><span>Estimaciones manuales tuyas (aparte, nunca mezcladas)</span></div>
      <div class="stat"><b>${calc.sinMoneda.length}</b><span>Sin moneda verificada (beneficio en MXN)</span></div>
      <div class="stat"><b>${calc.sinValor.length}</b><span>Canjeados sin valor comprobado</span></div>
    </div>
    <p class="muted">Solo suma como <b>ahorro confirmado</b> un precio comprobado. Los créditos, techos de uso
      («hasta $X») y precios comparables se etiquetan <b>valor de referencia</b> y se suman aparte.
      Si el beneficio menciona MXN, ese importe queda como «sin moneda verificada».
      Tus estimaciones se marcan «manual» y se suman por separado.</p>
    <div class="panel">
      ${calc.detalle.map((d) => `<div class="setting-row">
        <div class="grow"><b>${esc(d.item.nombre)}</b>
          <p>${esc(etiquetaTipo[d.tipo](d))}${d.manual ? ` · estimación manual: $${d.manual} USD` : ''}</p></div>
        <label class="manual-label">Estimación manual (USD)
          <input class="text-input manual-input" type="number" min="0" step="0.01" inputmode="decimal"
            data-manual="${esc(d.item._key)}" value="${d.manual || ''}" placeholder="0"
            aria-label="Estimación manual en USD para ${esc(d.item.nombre)}">
        </label>
        <button type="button" class="btn" data-accion="manual-guardar" data-valor="${esc(d.item._key)}">Guardar</button>
        ${d.manual ? `<button type="button" class="btn danger" data-accion="manual-borrar" data-valor="${esc(d.item._key)}">Quitar manual</button>` : ''}
      </div>`).join('')}
    </div>`;
}

/* ---- Alertas internas ---- */
function bloqueAlertas() {
  const res = alertasCoincidencias(todosItems(), alertasCfg, hoyMexicali());
  return `<p class="muted">Alertas internas sin notificaciones push: al abrir Corevia verás aquí las coincidencias
      con tus intereses y los vencimientos con fecha real dentro de tu ventana de anticipación.</p>
    <div class="panel">
      <h3>Configuración</h3>
      <p class="muted" style="margin:0 0 8px">Intereses a vigilar</p>
      ${chipsIntereses(alertasCfg.intereses, 'interes-alerta')}
      <label style="display:block;margin-top:8px">Días de anticipación de vencimiento
        <select class="select" id="alertasDias" aria-label="Días de anticipación">
          ${[3, 7, 14, 30, 60].map((n) => `<option value="${n}" ${alertasCfg.dias === n ? 'selected' : ''}>${n} días</option>`).join('')}
        </select>
      </label>
    </div>
    <div class="panel"><h3>Coincidencias con tus intereses (${res.coincidencias.length})</h3>
      ${alertasCfg.intereses.length
        ? (res.coincidencias.length
          ? `<div class="rows">${res.coincidencias.slice(0, 30).map(({ item }) => fila(item)).join('')}</div>
             ${res.coincidencias.length > 30 ? `<p class="muted">Y ${res.coincidencias.length - 30} más en Explorar.</p>` : ''}`
          : '<p class="muted" style="margin:0">Ningún recurso vigente coincide con esos intereses.</p>')
        : '<p class="muted" style="margin:0">Elige al menos un interés para ver coincidencias.</p>'}
    </div>
    <div class="panel"><h3>Por vencer en ${res.dias} días (${res.vencimientos.length})</h3>
      ${res.vencimientos.length
        ? `<div class="rows">${res.vencimientos.map(({ item }) => fila(item)).join('')}</div>`
        : '<p class="muted" style="margin:0">Nada con fecha límite real vence en esa ventana.</p>'}
    </div>`;
}

/* ---- Historial ---- */
function bloqueHistorial() {
  const nombreDe = (key) => {
    const item = buscarItem(key);
    return item ? item.nombre : key.split(':').slice(1).join(':') || key;
  };
  const resumenHtml = (r) => {
    if (r.primera) return `<p class="muted" style="margin:0">Primera visita (${esc(r.fecha)}): base guardada, sin novedades falsas.</p>`;
    if (r.sinCambios) return `<p class="muted" style="margin:0">Sin cambios${r.desde ? ` desde ${esc(r.desde)}` : ''}.</p>`;
    const grupo = (titulo, claves) => claves.length
      ? `<p style="margin:8px 0 2px"><b>${titulo} (${claves.length})</b></p>
         <ul class="motivos">${claves.slice(0, 20).map((k) => `<li>${esc(nombreDe(k))}</li>`).join('')}
         ${claves.length > 20 ? `<li>…y ${claves.length - 20} más</li>` : ''}</ul>` : '';
    return `${grupo('Altas', r.altas || [])}${grupo('Cambios', r.cambios || [])}${grupo('Bajas', r.bajas || [])}`;
  };
  const resumenes = historialEstado && Array.isArray(historialEstado.resumenes)
    ? [...historialEstado.resumenes].reverse() : [];
  return `<p class="muted">Cada día se guarda localmente una foto del catálogo (claves y huella de cada registro).
      Al volver, Corevia compara y resume altas, cambios y bajas. La primera visita solo guarda la base.</p>
    <div class="panel"><h3>Última comparación${historialResumen ? ` · ${esc(historialResumen.fecha)}` : ''}</h3>
      ${historialResumen ? resumenHtml(historialResumen)
        : '<p class="muted" style="margin:0">Aún no hay comparación registrada.</p>'}</div>
    <div class="panel"><h3>Historial de resúmenes (${resumenes.length})</h3>
      ${resumenes.length ? resumenes.map((r) => `
        <details class="ruta-nivel">
          <summary><b>${esc(r.fecha)}</b> <span class="muted">${r.primera ? 'base inicial'
            : `${(r.altas || []).length} altas · ${(r.cambios || []).length} cambios · ${(r.bajas || []).length} bajas`}</span></summary>
          ${resumenHtml(r)}
        </details>`).join('')
        : '<p class="muted" style="margin:0">Sin resúmenes guardados todavía.</p>'}
    </div>`;
}

/* ---- Comunidad ---- */
function bloqueComunidad() {
  return `<div class="panel">
    <h3>Corevia es open source</h3>
    <p class="muted" style="margin-top:0">El catálogo y el código viven en GitHub. Puedes proponer un beneficio,
      corregir un dato o reportar un error con un issue. Corevia solo prepara enlaces: nada se envía sin que tú lo confirmes en GitHub.</p>
    <div class="drawer-cta" style="margin-top:8px">
      <a class="btn primary" href="${REPO_URL}" target="_blank" rel="noopener noreferrer">Repositorio ${ic('ext')}</a>
      <a class="btn" href="${REPO_URL}/issues" target="_blank" rel="noopener noreferrer">Issues ${ic('ext')}</a>
      <a class="btn" href="${REPO_URL}/issues/new" target="_blank" rel="noopener noreferrer">Preparar un issue nuevo ${ic('ext')}</a>
    </div>
    <p class="muted" style="font-size:13px">En la ficha de cada recurso, «Reportar» prepara un issue con sus datos ya rellenados, sin enviarlo.</p>
  </div>`;
}

/* ---- Vista rápida de requisitos (popover) ---- */
let reqFocoRetorno = null;
function cerrarRequisitos() {
  const pop = $('#reqPopover');
  if (pop) pop.remove();
  $$('[data-accion="requisitos"]').forEach((b) => b.setAttribute('aria-expanded', 'false'));
  if (reqFocoRetorno && document.contains(reqFocoRetorno)) reqFocoRetorno.focus();
  reqFocoRetorno = null;
}
function abrirRequisitos(key, boton) {
  const item = buscarItem(key);
  if (!item) return;
  const yaAbierto = $('#reqPopover');
  cerrarRequisitos();
  if (yaAbierto && yaAbierto.dataset.key === key) return;
  reqFocoRetorno = boton || document.activeElement;
  const partes = [
    ['Condiciones y alertas', item.alertas],
    ['Límite / no rinde para', item.limite],
    ['Plazo', item.plazo],
  ].filter(([, v]) => v);
  const pop = document.createElement('div');
  pop.id = 'reqPopover';
  pop.className = 'req-popover';
  pop.dataset.key = key;
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-label', `Requisitos de ${item.nombre}`);
  pop.innerHTML = `<div class="req-head"><b>Requisitos · ${esc(item.nombre)}</b>
      <button type="button" class="icon-btn" data-accion="requisitos-cerrar" aria-label="Cerrar requisitos">${ic('x')}</button></div>
    ${partes.length
      ? partes.map(([t, v]) => `<p class="req-parte"><b>${esc(t)}:</b> ${esc(v)}</p>`).join('')
      : '<p class="muted">Sin requisitos registrados en el catálogo para este recurso.</p>'}
    <button type="button" class="btn" data-detalle="${esc(key)}">Ver ficha completa</button>`;
  document.body.appendChild(pop);
  $$(`[data-accion="requisitos"][data-valor="${CSS.escape(key)}"]`)
    .forEach((b) => b.setAttribute('aria-expanded', 'true'));
  const cerrar = pop.querySelector('[data-accion="requisitos-cerrar"]');
  if (cerrar) cerrar.focus();
}

/* ---- Comparador (barra + modal) ---- */
function actualizarBarraComparador() {
  let barra = $('#comparadorBar');
  if (!comparador.length) { if (barra) barra.remove(); return; }
  if (!barra) {
    barra = document.createElement('div');
    barra.id = 'comparadorBar';
    barra.className = 'comparador-bar';
    barra.setAttribute('role', 'region');
    barra.setAttribute('aria-label', 'Comparador de recursos');
    document.body.appendChild(barra);
  }
  barra.innerHTML = `<span><b>Comparador</b> · ${comparador.length}/3</span>
    <button type="button" class="btn primary" data-accion="comparador-ver">Ver comparación</button>
    <button type="button" class="btn" data-accion="comparador-limpiar">Limpiar</button>`;
}
function sincronizarBotonComparar() {
  $$('[data-accion="comparar"]').forEach((b) => {
    const dentro = comparador.includes(b.dataset.valor);
    b.classList.toggle('on', dentro);
    b.setAttribute('aria-pressed', String(dentro));
    b.innerHTML = `${ic('layers')}Comparar (${comparador.length}/3)`;
  });
}
function alternarComparador(key) {
  if (comparador.includes(key)) {
    comparador = quitarComparador(comparador, key);
    guardarComparador(); actualizarBarraComparador(); sincronizarBotonComparar();
    toast('Quitado del comparador.');
    return;
  }
  const res = agregarComparador(comparador, key);
  if (!res.ok) {
    toast(res.motivo === 'maximo'
      ? 'El comparador admite máximo 3 recursos. Quita uno para añadir otro.'
      : 'Ese recurso ya está en el comparador.', true);
    return;
  }
  comparador = res.lista;
  guardarComparador(); actualizarBarraComparador(); sincronizarBotonComparar();
  toast(`Añadido al comparador (${comparador.length}/3).`);
}
let comparadorFocoRetorno = null;
function cerrarComparador() {
  const modal = $('#comparadorModal');
  if (modal) modal.remove();
  if ($('#drawer').hidden && $('#masSheet').hidden && $('#paletteBackdrop').hidden) ponerInert(false);
  if (comparadorFocoRetorno && document.contains(comparadorFocoRetorno)) comparadorFocoRetorno.focus();
  comparadorFocoRetorno = null;
}
function abrirComparador() {
  const items = comparador.map(buscarItem).filter(Boolean);
  if (!items.length) { toast('El comparador está vacío.', true); return; }
  cerrarComparador();
  comparadorFocoRetorno = document.activeElement;
  const filas = [
    ['Beneficio', (i) => i.beneficio || 'Sin dato'],
    ['Valor', (i) => valorNum(i) ? `$${valorNum(i)} USD` : (i.valor_usd === 'no verificado' ? 'No verificado' : 'Sin valor comprobado')],
    ['Plazo', (i) => i.plazo || 'Sin dato'],
    ['Condiciones / alertas', (i) => i.alertas || 'Sin dato'],
    ['Límite', (i) => i.limite || 'Sin dato'],
    ['Nivel', (i) => i.nivel ? `Nivel ${i.nivel}` : 'Sin dato'],
    ['Categoría', (i) => i.categoria || 'Sin dato'],
    ['Verificación', (i) => estadoVerificacion(i)],
  ];
  const modal = document.createElement('div');
  modal.id = 'comparadorModal';
  modal.className = 'comparador-backdrop';
  modal.innerHTML = `<div class="comparador-modal" role="dialog" aria-modal="true" aria-label="Comparación de recursos">
    <div class="req-head"><b>Comparación (${items.length}/3)</b>
      <button type="button" class="icon-btn" data-accion="comparador-cerrar" aria-label="Cerrar comparación">${ic('x')}</button></div>
    <div class="tabla-wrap"><table class="comparador-tabla">
      <thead><tr><th scope="col">Campo</th>${items.map((i) => `<th scope="col">${esc(i.nombre)}
        <button type="button" class="act-btn" data-accion="comparador-quitar" data-valor="${esc(i._key)}"
          aria-label="Quitar ${esc(i.nombre)} de la comparación">Quitar</button></th>`).join('')}</tr></thead>
      <tbody>${filas.map(([campo, fn]) => `<tr><th scope="row">${esc(campo)}</th>
        ${items.map((i) => `<td>${esc(fn(i))}</td>`).join('')}</tr>`).join('')}</tbody>
    </table></div>
    <div class="toolbar" style="margin-top:12px">
      <button type="button" class="btn danger" data-accion="comparador-limpiar">Limpiar comparador</button>
      <button type="button" class="btn" data-accion="comparador-cerrar">Cerrar</button>
    </div>
  </div>`;
  document.body.appendChild(modal);
  ponerInert(true);
  const cerrar = modal.querySelector('[data-accion="comparador-cerrar"]');
  if (cerrar) cerrar.focus();
}

/* inert para el fondo cuando hay diálogo modal abierto */
function ponerInert(activo) {
  ['.shell', '#bottomNav'].forEach((sel) => {
    const el = document.querySelector(sel);
    if (el && 'inert' in el) el.inert = activo;
  });
}

const resumirBeneficio = (item) => {
  const txt = String(item.beneficio || '').trim();
  if (txt.length <= 96) return txt;
  const corte = txt.slice(0, 96);
  return corte.slice(0, corte.lastIndexOf(' ')).trimEnd() + '…';
};
function tarjetaDestacada({ item, etiqueta }, idx, total) {
  const v = vigenciaTxt(item);
  const [icono, color] = iconoCategoria(item);
  const variante = [...String(item.slug || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 4;
  const img = ARTE_POR_SLUG[item.slug];
  const arte = img
    ? `<img src="${img}" alt="" loading="lazy">`
    : `<span class="art-css art-v${variante}" style="--cover:${color}" aria-hidden="true">${ic(icono)}</span>`;
  const chipVigencia = `<span class="dest-chip${v.warn ? ' warn' : ''}">${ic('clock')}${esc(v.txt)}</span>`;
  return `<article class="dest-card" data-detalle="${esc(item._key)}" role="button" tabindex="0"
      aria-label="Ver detalle de ${esc(item.nombre)} (${idx + 1} de ${total})">
    <span class="dest-art">${arte}${saveBtn(item, 'dest-save')}</span>
    <span class="dest-body">
      <span class="title-line"><b>${esc(item.nombre)}</b>${nivelBadge(item)}${etiqueta ? `<span class="nueva-badge">${esc(etiqueta)}</span>` : ''}</span>
      <span class="sub">${esc(resumirBeneficio(item))}</span>${insigniasFila(item, true)}${chipVigencia}</span>
  </article>`;
}
function seccionDestacados(dest) {
  if (!dest.length) return '';
  return `<section class="dest-sec" id="destSec" aria-roledescription="carrusel" aria-label="Destacados de hoy">
    <div class="dest-head">${ic('sparkle')}<span class="dest-title">Destacados de hoy</span>
      <span class="dest-controls" id="destControls" hidden>
        <button type="button" class="dest-btn" data-dest-prev aria-label="Destacados anteriores">${ic('chevL')}</button>
        <span class="dest-count" id="destCount">1 / ${dest.length}</span>
        <button type="button" class="dest-btn" data-dest-pause aria-pressed="false" aria-label="Pausar rotación automática">${ic('pause')}</button>
        <button type="button" class="dest-btn" data-dest-next aria-label="Destacados siguientes">${ic('chevR')}</button>
      </span>
    </div>
    <div class="carousel" id="destCarousel">${dest.map((d, i) => tarjetaDestacada(d, i, dest.length)).join('')}</div>
  </section>`;
}

/* Carrusel: ventana visible con maxInicio = total - visibles.
   Avance 14->1 y retroceso 1->14 (16 tarjetas, 3 visibles), igual en
   flechas y temporizador. Solo las tarjetas a la vista reciben foco. */
let destTimer = null, destIndice = 0;
let destRotacionActiva = null; /* null = según reduced-motion */
let destHover = false, destFoco = false;
let destScrollProgramatico = false, destScrollTimer = null;
const destPorVista = () => window.innerWidth >= 1024 ? 3 : window.innerWidth >= 768 ? 2 : 1;
const destReducido = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const destRotando = () => destRotacionActiva === null
  ? destRotacionInicial(destReducido()) : destRotacionActiva;
function destPintarContador(total) {
  const contador = $('#destCount');
  if (contador) contador.textContent = destContador(destIndice, total, destPorVista());
}
function destAplicarFoco(car) {
  const visibles = destPorVista();
  [...car.children].forEach((tarjeta, i) => {
    const aLaVista = i >= destIndice && i < destIndice + visibles;
    if ('inert' in tarjeta) tarjeta.inert = !aLaVista;
    if (aLaVista) {
      tarjeta.removeAttribute('aria-hidden');
      tarjeta.tabIndex = 0;
    } else {
      tarjeta.setAttribute('aria-hidden', 'true');
      tarjeta.tabIndex = -1;
    }
    tarjeta.querySelectorAll('button, a, [tabindex]').forEach((el) => {
      if (aLaVista) el.removeAttribute('tabindex');
      else el.tabIndex = -1;
    });
  });
}
function destIrA(idx, suave = true) {
  const car = $('#destCarousel');
  if (!car || !car.children.length) return;
  const total = car.children.length;
  destIndice = destClampIndice(idx, total, destPorVista());
  const tarjeta = car.children[destIndice];
  const animar = suave && (!destReducido() || destRotacionActiva === true);
  /* Bandera: los eventos del desplazamiento suave no pisan el índice. */
  destScrollProgramatico = true;
  clearTimeout(destScrollTimer);
  destScrollTimer = setTimeout(() => { destScrollProgramatico = false; }, animar ? 900 : 80);
  car.scrollTo({ left: tarjeta.offsetLeft - car.offsetLeft, behavior: animar ? 'smooth' : 'auto' });
  destPintarContador(total);
  destAplicarFoco(car);
}
const destAvanzar = () => {
  const car = $('#destCarousel');
  if (car) destIrA(destSiguiente(destIndice, car.children.length, destPorVista()));
};
const destRetroceder = () => {
  const car = $('#destCarousel');
  if (car) destIrA(destAnterior(destIndice, car.children.length, destPorVista()));
};
function destPintarBotonPausa(btn) {
  if (!btn) return;
  const activa = destRotando();
  btn.hidden = false; /* con reduced-motion sigue visible: play a voluntad */
  btn.setAttribute('aria-pressed', String(!activa));
  btn.setAttribute('aria-label', activa
    ? 'Pausar rotación automática' : 'Iniciar rotación automática');
  btn.innerHTML = ic(activa ? 'pause' : 'play');
}
function destAsegurarTimer() {
  if (destTimer) return;
  destTimer = setInterval(() => {
    const car = $('#destCarousel');
    if (!car || !document.contains(car)) {
      clearInterval(destTimer); destTimer = null; return;
    }
    if (!destRotando() || destHover || destFoco || document.hidden) return;
    if (car.children.length <= destPorVista()) return;
    const drawer = $('#drawer');
    if (drawer && !drawer.hidden) return;
    destAvanzar();
  }, 7000);
}
function iniciarCarruselDestacados() {
  clearInterval(destTimer); destTimer = null;
  destHover = false; destFoco = false;
  const sec = $('#destSec'), car = $('#destCarousel');
  if (!sec || !car) return;
  const total = car.children.length;
  const controles = $('#destControls');
  const actualizarControles = () => {
    const cabeTodo = total <= destPorVista() || car.scrollWidth <= car.clientWidth + 1;
    if (controles) controles.hidden = cabeTodo;
    return cabeTodo;
  };
  sec.addEventListener('mouseenter', () => { destHover = true; });
  sec.addEventListener('mouseleave', () => { destHover = false; });
  sec.addEventListener('focusin', (e) => {
    destFoco = true;
    const tarjeta = e.target.closest && e.target.closest('.dest-card');
    if (tarjeta) { /* solo mover si el foco cayó fuera de la ventana visible;
                      guardar en una tarjeta visible nunca mueve el carrusel */
      const idx = [...car.children].indexOf(tarjeta);
      const visibles = destPorVista();
      if (idx >= 0 && (idx < destIndice || idx >= destIndice + visibles)) {
        destIrA(destClampIndice(idx, total, visibles), false);
      }
    }
  });
  sec.addEventListener('focusout', (e) => { if (!sec.contains(e.relatedTarget)) destFoco = false; });
  /* Interrupción manual del desplazamiento programático. */
  ['pointerdown', 'touchstart', 'wheel'].forEach((ev) =>
    car.addEventListener(ev, () => { destScrollProgramatico = false; }, { passive: true }));
  let scrollPendiente = false;
  car.addEventListener('scroll', () => {
    if (destScrollProgramatico) {
      /* Reprograma el fin: se asienta cuando dejan de llegar eventos. */
      clearTimeout(destScrollTimer);
      destScrollTimer = setTimeout(() => { destScrollProgramatico = false; }, 160);
      return;
    }
    if (scrollPendiente) return;
    scrollPendiente = true;
    requestAnimationFrame(() => {
      scrollPendiente = false;
      if (destScrollProgramatico) return;
      let mejor = 0, dist = Infinity;
      [...car.children].forEach((t, i) => {
        const d = Math.abs((t.offsetLeft - car.offsetLeft) - car.scrollLeft);
        if (d < dist) { dist = d; mejor = i; }
      });
      destIndice = destClampIndice(mejor, total, destPorVista());
      destPintarContador(total);
      destAplicarFoco(car);
    });
  }, { passive: true });
  car.addEventListener('scrollend', () => { destScrollProgramatico = false; });

  const cabeTodo = actualizarControles();
  destIndice = destClampIndice(destIndice, total, destPorVista());
  destIrA(destIndice, false); /* conserva posición entre renders, sin animar */
  destPintarBotonPausa(sec.querySelector('[data-dest-pause]'));
  if (!cabeTodo) destAsegurarTimer();
}
window.addEventListener('resize', () => {
  const car = $('#destCarousel'), controles = $('#destControls');
  if (!car) return;
  const total = car.children.length;
  const cabeTodo = total <= destPorVista() || car.scrollWidth <= car.clientWidth + 1;
  if (controles) controles.hidden = cabeTodo;
  /* Recalcula visibles/maxInicio y ajusta índice, contador y foco. */
  destIrA(destClampIndice(destIndice, total, destPorVista()), false);
  if (!cabeTodo) destAsegurarTimer();
});
function aplicarFiltros(items) {
  const q = norm(filtros.texto.trim());
  return ordenar(items.filter((i) =>
    (filtros.categoria === 'Todas' || categoriasDe(i).includes(filtros.categoria)) &&
    (filtros.nivel === 'Todos' || i.nivel === filtros.nivel) &&
    (!filtros.sinTarjeta || sinTarjeta(i)) &&
    (!filtros.sinRenovacion || sinRenovacion(i)) &&
    (!filtros.permanente || esPermanente(i)) &&
    (!filtros.estudiantil || esEstudiantil(i)) &&
    (!filtros.porVencer || porVencer(i)) &&
    (!filtros.correoInstitucional || esCorreoInstitucional(i)) &&
    (!filtros.mexico || esMexico(i)) &&
    (!filtros.ilimitado || esIlimitado(i)) &&
    (!q || q.split(/\s+/).every((w) => textoItem(i).includes(w)))));
}
function secExplorar() {
  const total = datos.suscripciones.length + datos.certificaciones.length + datos.pasantias.length;
  const dest = destacados();
  const tabs = [['suscripciones', 'Beneficios', datos.suscripciones.length],
    ['certificaciones', 'Certificaciones', datos.certificaciones.length],
    ['pasantias', 'Pasantías', datos.pasantias.length]];
  const base = todosItems().filter((i) => i._seccion === tabExplorar);
  const filtrados = aplicarFiltros(base);
  const conteo = (cat) => cat === 'Todas' ? base.length
    : base.filter((i) => categoriasDe(i).includes(cat)).length;
  const toggles = [['sinTarjeta', 'Sin tarjeta'], ['correoInstitucional', 'Correo institucional'],
    ['mexico', 'México'], ['ilimitado', 'Ilimitado'], ['permanente', 'Gratis permanente'],
    ['sinRenovacion', 'Sin renovación'], ['estudiantil', 'Estudiantil'], ['porVencer', 'Por vencer']];
  const panelFiltros = filtrosAbiertos ? `<div class="filters-panel" id="filtersPanel">
      <div class="filter-chips" role="group" aria-label="Categorías">
        ${['Todas', ...CATEGORIAS].map((cat) => `<button type="button" class="fchip" data-categoria="${esc(cat)}"
          aria-pressed="${filtros.categoria === cat}">${esc(cat)} <span class="n">${conteo(cat)}</span></button>`).join('')}
      </div>
      <div class="filter-chips" role="group" aria-label="Condiciones">
        ${toggles.map(([k, l]) => `<button type="button" class="fchip" data-toggle="${k}" aria-pressed="${filtros[k]}">${l}</button>`).join('')}
      </div>
      <div class="toolbar">
        <input class="text-input" id="filtroTexto" type="search" placeholder="Filtrar por texto…" value="${esc(filtros.texto)}" aria-label="Filtrar por texto">
        <label class="muted" style="font-size:13px">Nivel
          <select class="select" id="nivelSel" aria-label="Filtrar por nivel">
            ${['Todos', 'S', 'A', 'B', 'C'].map((n) => `<option ${filtros.nivel === n ? 'selected' : ''}>${n}</option>`).join('')}
          </select></label>
        ${selectOrden()}
        <span class="spacer"></span>
        <button type="button" class="btn" id="limpiarFiltros">${ic('x')}Limpiar filtros</button>
      </div>
    </div>` : '';
  const cuerpo = !filtrados.length
    ? vacio('Sin resultados', 'Nada cumple esos filtros. Prueba limpiándolos.')
    : vista === 'lista'
      ? `<div class="list-head" aria-hidden="true"><span>Recurso</span><span>Categoría</span><span>Vigencia</span><span></span><span></span></div>
         <div class="rows">${filtrados.map(fila).join('')}</div>`
      : gridHtml(filtrados);
  const hayFiltros = filtros.texto || filtros.categoria !== 'Todas' || filtros.nivel !== 'Todos'
    || filtros.sinTarjeta || filtros.sinRenovacion || filtros.permanente || filtros.estudiantil
    || filtros.porVencer || filtros.correoInstitucional || filtros.mexico || filtros.ilimitado;
  return `<div class="explore-head"><h1>Explorar</h1><span class="total">${total} oportunidades</span></div>
    ${bannerHistorial()}
    ${seccionDestacados(dest)}
    <div class="tabs-row">
      <div class="tabs" role="tablist" aria-label="Tipo de oportunidad">
        ${tabs.map(([id, l, n]) => `<button type="button" role="tab" data-tab-explorar="${id}"
          aria-selected="${tabExplorar === id}">${l}<span class="n">${n}</span></button>`).join('')}
      </div>
      <button type="button" class="filtros-btn" id="filtrosBtn" aria-expanded="${filtrosAbiertos}"
        aria-controls="filtersPanel" aria-label="Filtros">${ic('sliders')}<span class="btn-label">Filtros</span></button>
      ${toolbarVista()}
    </div>
    ${panelFiltros}
    ${hayFiltros ? `<p class="results-count"><b>${filtrados.length}</b> de ${base.length}</p>` : ''}
    ${cuerpo}`;
}
function secInicio() { return secExplorar(); }
function secCalendario() {
  const conFecha = todosItems()
    .map((i) => ({ i, f: fechaEnPlazo(i.plazo), d: diasParaVencer(i) }))
    .filter((x) => x.f && x.d >= 0)
    .sort((a, b) => a.f - b.f);
  if (!conFecha.length) return `<h1>Calendario</h1>${vacio('Sin vencimientos con fecha', 'Ningún beneficio del catálogo tiene fecha límite explícita próxima.')}`;
  let mesActual = '';
  const filas = conFecha.map(({ i, f, d }) => {
    const mes = f.toLocaleDateString('es-MX', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const head = mes !== mesActual ? `<h3>${esc(mes.charAt(0).toUpperCase() + mes.slice(1))}</h3>` : '';
    mesActual = mes;
    return `${head}<button type="button" class="cal-row" data-detalle="${esc(i._key)}">
      <span class="cal-date"><b>${f.getUTCDate()}</b><span>${f.toLocaleDateString('es-MX', { month: 'short', timeZone: 'UTC' })}</span></span>
      <span style="flex:1;min-width:0"><b>${esc(i.nombre)}</b><br>
      <span class="muted" style="font-size:13px">${esc(i._tipo)} · ${esc(i.proveedor || '')}</span></span>
      <span class="${d <= 14 ? '' : 'muted'}" style="${d <= 14 ? 'color:var(--warn);font-weight:650' : ''}">${d === 0 ? 'Vence hoy' : `en ${d} d`}</span>
    </button>`;
  }).join('');
  return `<h1>Calendario</h1>
    <p class="lede">Vencimientos reales del catálogo con fecha límite explícita, en días de calendario de Mexicali.</p>
    <div class="cal-group">${filas}</div>`;
}

function secAprender() {
  const tabs = [['certificaciones', `Certificaciones (${datos.certificaciones.length})`],
    ['mooc', 'MOOC TecNM'], ['rutas', 'Rutas de aprendizaje'], ['herramientas', 'Herramientas por tipo']];
  let cuerpo = '';
  if (tabAprender === 'certificaciones') {
    cuerpo = `<div class="toolbar">${selectOrden()}<span class="spacer"></span>${toolbarVista()}</div>
      <p class="results-count"><b>${datos.certificaciones.length}</b> certificaciones gratuitas verificadas</p>
      ${gridHtml(ordenar(todosItems().filter((i) => i._seccion === 'certificaciones')))}`;
  } else if (tabAprender === 'mooc') cuerpo = bloqueMooc();
  else if (tabAprender === 'rutas') cuerpo = bloqueRutas();
  else cuerpo = bloqueHerramientas();
  return `<h1>Aprender</h1>
    <p class="lede">Certificaciones gratuitas y cursos MOOC del TecNM para crédito complementario.</p>
    <div class="tabs tabs-flex" role="tablist" aria-label="Aprender">
      ${tabs.map(([id, l]) => `<button type="button" role="tab" data-tab-aprender="${id}"
        aria-selected="${tabAprender === id}">${l}</button>`).join('')}
    </div>${cuerpo}`;
}

function bloqueMooc() {
  const m = datos.mooc;
  if (!m) return vacio('Sin datos MOOC', 'El archivo de datos no incluye información MOOC.');
  return `<div class="panel"><h3>${esc(m.plataforma)}</h3>
      <p class="muted" style="margin-top:0">${esc(m.aviso || '')}</p>
      <div class="drawer-cta" style="margin-top:8px">
        <a class="btn primary" href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">Ir a MOOC TecNM ${ic('ext')}</a>
        <a class="btn" href="${esc(m.catalogo)}" target="_blank" rel="noopener noreferrer">Catálogo de cursos ${ic('ext')}</a>
      </div></div>
    <div class="panel"><h3>Reglas del crédito complementario</h3>
      <ul>${(m.reglas || []).map((r) => `<li>${esc(r)}</li>`).join('')}</ul></div>
    <div class="panel"><h3>Cursos de ejemplo (catálogo MOOC)</h3>
      <table class="course-table"><thead><tr><th>Curso</th><th>Horas</th></tr></thead>
      <tbody>${(m.cursos || []).map((c) => `<tr><td>${esc(c.nombre)}</td><td class="mono">${esc(c.horas)} h</td></tr>`).join('')}</tbody></table>
      <p class="muted" style="font-size:13px">1 crédito = 20 horas verificables. Confirma en tu campus qué cursos aceptan antes de cursarlos.</p></div>
    <div class="panel"><h3>Proceso</h3><ol>${(m.proceso || []).map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
      <h3 style="margin-top:18px">Contactos</h3>
      <ul>${(m.contactos || []).map((c) => `<li>${esc(c.area)} — <a href="mailto:${esc(c.correo)}">${esc(c.correo)}</a></li>`).join('')}
      ${m.ayuda ? `<li>Ayuda MOOC — <a href="mailto:${esc(m.ayuda)}">${esc(m.ayuda)}</a></li>` : ''}</ul></div>`;
}

function secCarrera() {
  const items = ordenar(todosItems().filter((i) => i._seccion === 'pasantias'));
  const enSeguimiento = items.filter((i) => seguimiento[i._key]).length;
  let cuerpo;
  if (vistaCarrera === 'bolsa') {
    cuerpo = bloqueBolsa();
  } else if (vistaCarrera === 'kanban') {
    cuerpo = `<div class="kanban">${ESTADOS_PASANTIA.map((e) => {
      const col = items.filter((i) => seguimiento[i._key] === e);
      return `<section class="kanban-col" aria-label="Columna ${e}"><h3>${e}<span class="mono">${col.length}</span></h3>
        ${col.length ? col.map((i) => tarjeta(i, { seguimiento: true })).join('')
          : '<p class="muted" style="font-size:13px">Nada aquí todavía.</p>'}</section>`;
    }).join('')}</div>
    <p class="muted" style="font-size:13px">El kanban muestra solo pasantías con seguimiento. Asigna un estado en la vista de lista para verlas aquí.</p>`;
  } else {
    cuerpo = `<p class="results-count"><b>${items.length}</b> pasantías · ${enSeguimiento} en seguimiento</p>
      ${gridHtml(items, { seguimiento: true })}`;
  }
  return `<h1>Carrera</h1>
    <p class="lede">Pasantías verificadas y tu seguimiento personal (se guarda solo en este dispositivo).</p>
    <div class="toolbar">
      <div class="seg" role="group" aria-label="Vista de pasantías">
        <button type="button" data-vista-carrera="lista" aria-pressed="${vistaCarrera === 'lista'}">Lista</button>
        <button type="button" data-vista-carrera="kanban" aria-pressed="${vistaCarrera === 'kanban'}">Kanban</button>
        <button type="button" data-vista-carrera="bolsa" aria-pressed="${vistaCarrera === 'bolsa'}">Bolsa</button>
      </div>
      ${vistaCarrera !== 'bolsa' ? selectOrden() : ''}<span class="spacer"></span>${vistaCarrera === 'lista' ? toolbarVista() : ''}
    </div>${cuerpo}`;
}

function secUniversidad() {
  return `<h1>Mi Universidad</h1>
    <p class="lede">Crédito complementario y MOOC del TecNM con la información verificada disponible.</p>
    ${bloqueMooc()}
    ${bloqueUniversidadExtra()}
    <h2>${ic('universidad')}Retícula y avance</h2>
    ${proximamente('Retícula de tu carrera',
      'Aquí irá tu retícula y avance por semestre. No mostramos materias inventadas: se activará cuando exista una fuente oficial cargada.')}`;
}

function secEspacio() {
  const tabs = [['favoritos', `Favoritos (${favoritos.size})`], ['canjeados', `Canjeados (${canjeados.size})`],
    ['stack', `Mi Stack (${stackProyectos.length})`], ['calculadora', 'Calculadora'],
    ['alertas', 'Alertas'], ['historial', 'Historial'], ['comunidad', 'Comunidad'],
    ['configuracion', 'Configuración']];
  let cuerpo = '';
  if (tabEspacio === 'stack') cuerpo = bloqueStack();
  else if (tabEspacio === 'calculadora') cuerpo = bloqueCalculadora();
  else if (tabEspacio === 'alertas') cuerpo = bloqueAlertas();
  else if (tabEspacio === 'historial') cuerpo = bloqueHistorial();
  else if (tabEspacio === 'comunidad') cuerpo = bloqueComunidad();
  else if (tabEspacio === 'configuracion') {
    const tema = document.documentElement.dataset.theme;
    cuerpo = `<div class="panel">
      <div class="setting-row"><div class="grow"><b>Tema</b><p>Claro u oscuro. Se recuerda en este dispositivo.</p></div>
        <div class="seg" role="group" aria-label="Tema">
          <button type="button" data-tema="oscuro" aria-pressed="${tema !== 'light'}">Oscuro</button>
          <button type="button" data-tema="claro" aria-pressed="${tema === 'light'}">Claro</button>
        </div></div>
      <div class="setting-row"><div class="grow"><b>Exportar mis datos</b>
        <p>Descarga tu perfil local completo (favoritos, canjeados, seguimiento, Para ti, rutas, Mi Stack, calculadora, alertas, comparador e historial) en un archivo JSON validado.</p></div>
        <button type="button" class="btn" id="exportarBtn">${ic('download')}Exportar</button></div>
      <div class="setting-row"><div class="grow"><b>Importar datos</b>
        <p>Restaura un archivo exportado antes. Se valida el formato y se pide confirmación antes de sobrescribir.</p></div>
        <label class="btn" for="importarInput" style="cursor:pointer">${ic('upload')}Importar</label>
        <input type="file" id="importarInput" accept="application/json" hidden></div>
      <div class="setting-row"><div class="grow"><b>Borrar datos locales</b>
        <p>Elimina favoritos, canjeados, seguimiento, perfil, rutas, stack, calculadora, alertas, comparador, historial, búsquedas recientes y preferencias de este dispositivo.</p></div>
        <button type="button" class="btn danger" id="borrarBtn">${ic('trash')}Borrar todo</button></div>
    </div>`;
  } else {
    const set = tabEspacio === 'favoritos' ? favoritos : canjeados;
    const items = ordenar(todosItems().filter((i) => set.has(i._key)));
    cuerpo = items.length ? `<div class="toolbar"><span class="spacer"></span>${toolbarVista()}</div>${gridHtml(items)}`
      : vacio(tabEspacio === 'favoritos' ? 'Aún no tienes favoritos' : 'Aún no marcas canjeados',
          'Usa los botones de cada tarjeta y aparecerán aquí.');
  }
  return `<h1>Mi Espacio</h1>
    <p class="lede">Tu progreso personal. Todo vive en este dispositivo, sin cuenta.</p>
    <div class="tabs tabs-flex" role="tablist" aria-label="Mi Espacio">
      ${tabs.map(([id, l]) => `<button type="button" role="tab" data-tab-espacio="${id}"
        aria-selected="${tabEspacio === id}">${l}</button>`).join('')}
    </div>${cuerpo}`;
}

const RENDER = { inicio: secExplorar, explorar: secExplorar, aprender: secAprender,
  carrera: secCarrera, universidad: secUniversidad, espacio: secEspacio, calendario: secCalendario,
  'para-ti': secParaTi };

const NAV_SIDE = [
  { grupo: 'MENÚ', items: [
    { id: 'explorar', label: 'Explorar', icon: 'explorar' },
    { id: 'para-ti', label: 'Para ti', icon: 'sparkle' },
    { id: 'certificaciones', label: 'Certificaciones', icon: 'award' },
    { id: 'pasantias', label: 'Pasantías', icon: 'carrera' },
    { id: 'bolsa', label: 'Bolsa', icon: 'inbox' },
    { id: 'universidad', label: 'TecNM', icon: 'layers' },
  ]},
  { grupo: 'MI ESPACIO', items: [
    { id: 'guardados', label: 'Guardados', icon: 'bookmark' },
    { id: 'stack', label: 'Mi Stack', icon: 'layers' },
    { id: 'calculadora', label: 'Calculadora', icon: 'grid' },
    { id: 'postulaciones', label: 'Postulaciones', icon: 'inbox' },
    { id: 'calendario', label: 'Calendario', icon: 'calendar' },
  ]},
];
const NAV_BOTTOM = [
  { id: 'explorar', label: 'Explorar', icon: 'explorar' },
  { id: 'aprender', label: 'Aprender', icon: 'aprender' },
  { id: 'carrera', label: 'Carrera', icon: 'carrera' },
  { id: 'guardados', label: 'Guardados', icon: 'bookmark' },
  { id: 'mas', label: 'Más', icon: 'more' },
];
const NAV_TODAS = [
  { id: 'explorar', label: 'Explorar', icon: 'explorar' },
  { id: 'para-ti', label: 'Para ti', icon: 'sparkle' },
  { id: 'certificaciones', label: 'Certificaciones', icon: 'award' },
  { id: 'rutas', label: 'Rutas de aprendizaje', icon: 'aprender' },
  { id: 'herramientas', label: 'Herramientas por tipo', icon: 'sliders' },
  { id: 'pasantias', label: 'Pasantías', icon: 'carrera' },
  { id: 'bolsa', label: 'Bolsa de oportunidades', icon: 'inbox' },
  { id: 'aprender', label: 'Aprender', icon: 'aprender' },
  { id: 'carrera', label: 'Carrera', icon: 'carrera' },
  { id: 'universidad', label: 'TecNM / Mi Universidad', icon: 'layers' },
  { id: 'guardados', label: 'Guardados', icon: 'bookmark' },
  { id: 'stack', label: 'Mi Stack', icon: 'layers' },
  { id: 'calculadora', label: 'Calculadora de ahorro', icon: 'grid' },
  { id: 'alertas', label: 'Alertas internas', icon: 'alert' },
  { id: 'historial', label: 'Historial diario', icon: 'clock' },
  { id: 'comunidad', label: 'Comunidad', icon: 'github' },
  { id: 'postulaciones', label: 'Postulaciones', icon: 'inbox' },
  { id: 'calendario', label: 'Calendario', icon: 'calendar' },
  { id: 'espacio', label: 'Mi Espacio', icon: 'espacio' },
  { id: 'configuracion', label: 'Configuración', icon: 'settings' },
];
function navActiva(id) {
  if (id === 'explorar') return seccion === 'explorar' || seccion === 'inicio';
  if (id === 'certificaciones') return seccion === 'aprender' && tabAprender === 'certificaciones';
  if (id === 'pasantias') return seccion === 'carrera' && vistaCarrera === 'lista';
  if (id === 'postulaciones') return seccion === 'carrera' && vistaCarrera === 'kanban';
  if (id === 'guardados') return seccion === 'espacio' && tabEspacio === 'favoritos';
  if (id === 'configuracion') return seccion === 'espacio' && tabEspacio === 'configuracion';
  if (id === 'rutas') return seccion === 'aprender' && tabAprender === 'rutas';
  if (id === 'herramientas') return seccion === 'aprender' && tabAprender === 'herramientas';
  if (id === 'bolsa') return seccion === 'carrera' && vistaCarrera === 'bolsa';
  if (['stack', 'calculadora', 'alertas', 'historial', 'comunidad'].includes(id)) {
    return seccion === 'espacio' && tabEspacio === id;
  }
  return seccion === id;
}
function renderNav() {
  $('#sideNav').innerHTML = NAV_SIDE.map((g) => `<div class="side-group"><h4>${g.grupo}</h4>
    ${g.items.map((n) => `<button type="button" data-ir="${n.id}"
      aria-current="${navActiva(n.id) ? 'page' : 'false'}" title="${n.label}">${ic(n.icon)}
      <span class="nav-label">${n.label}</span></button>`).join('')}</div>`).join('');
  $('#bottomNav').innerHTML = NAV_BOTTOM.map((n) => `<button type="button" data-ir="${n.id}"
    aria-current="${navActiva(n.id) ? 'page' : 'false'}">${ic(n.icon)}<span>${n.label}</span></button>`).join('');
  $('#sheetNav').innerHTML = NAV_TODAS.map((n) => `<button type="button" data-ir="${n.id}"
    aria-current="${navActiva(n.id) ? 'page' : 'false'}">${ic(n.icon)}<span>${n.label}</span></button>`).join('');
}
function render(focoTexto = false) {
  renderNav();
  $('#main').innerHTML = datos ? RENDER[seccion]()
    : `<div class="grid">${'<div class="skel"><div style="height:20px;width:55%"></div><div style="height:14px"></div><div style="height:14px;width:75%"></div><div style="height:34px;width:45%"></div></div>'.repeat(6)}</div>`;
  iniciarCarruselDestacados();
  actualizarBarraComparador();
  if (focoTexto) { const el = $('#filtroTexto'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
}
function resolverNav(id) {
  if (id === 'inicio') id = 'explorar';
  if (id === 'certificaciones') { seccion = 'aprender'; tabAprender = 'certificaciones'; }
  else if (id === 'rutas') { seccion = 'aprender'; tabAprender = 'rutas'; }
  else if (id === 'herramientas') { seccion = 'aprender'; tabAprender = 'herramientas'; }
  else if (id === 'pasantias') { seccion = 'carrera'; vistaCarrera = 'lista'; }
  else if (id === 'bolsa') { seccion = 'carrera'; vistaCarrera = 'bolsa'; }
  else if (id === 'postulaciones') { seccion = 'carrera'; vistaCarrera = 'kanban'; }
  else if (id === 'guardados') { seccion = 'espacio'; tabEspacio = 'favoritos'; }
  else if (id === 'configuracion') { seccion = 'espacio'; tabEspacio = 'configuracion'; }
  else if (['stack', 'calculadora', 'alertas', 'historial', 'comunidad'].includes(id)) {
    seccion = 'espacio'; tabEspacio = id;
  }
  else if (RENDER[id]) seccion = id;
  else return false;
  return true;
}
function irA(id) {
  cerrarSheet();
  cerrarRequisitos();
  if (id === 'mas') return abrirSheet();
  if (!resolverNav(id)) return;
  history.replaceState(null, '', `#${id === 'inicio' ? 'explorar' : id}`);
  render();
  $('#main').focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
}
function abrirSheet() {
  $('#sheetBackdrop').hidden = false;
  $('#masSheet').hidden = false;
  ponerInert(true);
  $('#sheetClose').focus();
}
function cerrarSheet() {
  const estabaAbierto = !$('#masSheet').hidden;
  $('#sheetBackdrop').hidden = true;
  $('#masSheet').hidden = true;
  if (estabaAbierto && $('#drawer').hidden && !$('#comparadorModal')) ponerInert(false);
}

/* ---------- Drawer detalle ---------- */
let ultimoFoco = null;
function abrirDetalle(key, focoRetorno) {
  const item = buscarItem(key);
  if (!item) return;
  ultimoFoco = focoRetorno || document.activeElement;
  const fav = favoritos.has(key), canj = canjeados.has(key);
  const d = diasParaVencer(item);
  const kv = [
    ['Tipo', item._tipo], ['Proveedor', item.proveedor], ['Categoría', item.categoria],
    ['Nivel', item.nivel ? `Nivel ${item.nivel}` : null],
    ['Valor', valorNum(item) ? `$${valorNum(item)} USD` : (item.valor_usd === 'no verificado' ? 'No verificado' : null)],
    ['Plazo', item.plazo], ['Estado', item.estado],
    ['Verificación', estadoVerificacion(item)],
    ['Vencimiento', d !== null ? (d >= 0 ? `En ${d} día(s)` : `Venció hace ${-d} día(s)`) : null],
  ].filter(([, v]) => v);
  $('#drawerBody').innerHTML = `
    <div class="card-meta">${chips(item)}</div>
    <h2 id="drawerTitle">${esc(item.nombre)}</h2>
    <p class="provider">${esc(item.proveedor || '')}</p>
    <p class="benefit">${esc(item.beneficio || '')}</p>
    ${item.alertas ? `<div class="detail-sec"><div class="alert-box">${ic('alert')}
      <div><b>Condiciones y alertas</b><br>${esc(item.alertas)}</div></div></div>` : ''}
    ${Array.isArray(item.usos) && item.usos.length ? `<div class="detail-sec">
      <h3>Qué puedes hacer con esto</h3><ul>${item.usos.map((u) => `<li>${esc(u)}</li>`).join('')}</ul></div>` : ''}
    ${item.limite ? `<div class="detail-sec"><h3>No rinde para</h3><p style="margin:0">${esc(item.limite)}</p></div>` : ''}
    <div class="detail-sec"><h3>Datos</h3>
      <dl class="kv">${kv.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>
    ${item._tipo === 'Pasantía' ? `<div class="detail-sec"><h3>Seguimiento</h3>
      <select class="status-select" data-seguimiento="${esc(key)}" aria-label="Estado de seguimiento">
        <option value="">Sin seguimiento</option>
        ${ESTADOS_PASANTIA.map((e) => `<option value="${e}" ${seguimiento[key] === e ? 'selected' : ''}>${e}</option>`).join('')}
      </select></div>` : ''}
    <div class="detail-sec"><h3>Fuente y verificación</h3>
      <dl class="kv">
        <dt>Fuente oficial</dt><dd>${item.url
          ? `<a href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">${esc(item.url)}</a>`
          : 'Sin url en el catálogo'}</dd>
        <dt>Verificación</dt><dd>${esc(estadoVerificacion(item))}</dd>
        <dt>Estado</dt><dd>${esc(item.estado || 'Sin dato')}</dd>
      </dl></div>
    <div class="drawer-cta">
      <button type="button" class="act-btn ${fav ? 'on' : ''}" data-fav="${esc(key)}" aria-pressed="${fav}">${ic('star')}Favorito</button>
      <button type="button" class="act-btn ${canj ? 'on' : ''}" data-canj="${esc(key)}" aria-pressed="${canj}">${ic('check')}Canjeado</button>
      <button type="button" class="act-btn ${comparador.includes(key) ? 'on' : ''}" data-accion="comparar"
        data-valor="${esc(key)}" aria-pressed="${comparador.includes(key)}"
        aria-label="${comparador.includes(key) ? 'Quitar de' : 'Añadir a'} comparar ${esc(item.nombre)}">${ic('layers')}Comparar (${comparador.length}/3)</button>
      <a class="act-btn" href="${esc(urlReporte(item))}" target="_blank" rel="noopener noreferrer"
        aria-label="Reportar un dato de ${esc(item.nombre)} preparando un issue en GitHub, sin enviarlo">${ic('alert')}Reportar</a>
    </div>
    ${item.url ? `<div class="drawer-cta"><a class="btn primary" href="${esc(item.url)}"
      target="_blank" rel="noopener noreferrer">Fuente oficial ${ic('ext')}</a></div>` : ''}
    <p class="muted" style="font-size:12.5px;margin-top:16px">Verifica siempre las condiciones vigentes en la fuente oficial antes de registrarte o pagar algo.</p>`;
  cerrarRequisitos();
  $('#drawerBackdrop').hidden = false;
  $('#drawer').hidden = false;
  ponerInert(true);
  $('#drawerClose').focus();
}
function cerrarDetalle() {
  const estabaAbierto = !$('#drawer').hidden;
  $('#drawerBackdrop').hidden = true;
  $('#drawer').hidden = true;
  if (estabaAbierto && $('#masSheet').hidden && !$('#comparadorModal')) ponerInert(false);
  if (ultimoFoco && document.contains(ultimoFoco)) ultimoFoco.focus();
}

/* ---------- Buscador Ctrl+K ---------- */
let paletaActiva = 0, paletaItems = [];
function resultadosPaleta(q) {
  const nq = norm(q.trim());
  if (!nq) return [];
  const palabras = nq.split(/\s+/);
  return todosItems()
    .filter((i) => palabras.every((w) => textoItem(i).includes(w)))
    .sort((a, b) => (ORDEN_NIVEL[a.nivel] ?? 9) - (ORDEN_NIVEL[b.nivel] ?? 9))
    .slice(0, 12);
}
function pintarPaleta() {
  const q = $('#paletteInput').value;
  const cont = $('#paletteResults');
  if (!q.trim()) {
    paletaItems = [];
    cont.innerHTML = recientes.length
      ? `<div class="palette-head">Búsquedas recientes</div>` + recientes.map((r) =>
          `<button type="button" class="palette-item" data-reciente="${esc(r)}">${ic('clock')}
            <span class="t"><b>${esc(r)}</b></span></button>`).join('')
      : `<div class="palette-head">Escribe para buscar en beneficios, certificaciones y pasantías</div>`;
    return;
  }
  paletaItems = resultadosPaleta(q);
  paletaActiva = 0;
  cont.innerHTML = paletaItems.length ? paletaItems.map((i, idx) =>
    `<button type="button" class="palette-item ${idx === 0 ? 'active' : ''}" role="option"
       aria-selected="${idx === 0}" data-paleta="${esc(i._key)}">
       ${logoTile(i)}
       <span class="t"><b>${esc(i.nombre)}</b><span>${esc(i._tipo)} · ${esc(i.proveedor || '')} · Nivel ${esc(i.nivel || '—')}</span></span>
       ${ic('arrow')}</button>`).join('')
    : `<div class="palette-head">Sin resultados para «${esc(q)}»</div>`;
}
function abrirPaleta() {
  focoPaleta = document.activeElement;
  $('#paletteBackdrop').hidden = false;
  ponerInert(true);
  $('#paletteInput').value = '';
  pintarPaleta();
  $('#paletteInput').focus();
}
let focoPaleta = null;
function cerrarPaleta(restaurarFoco = true) {
  const estabaAbierta = !$('#paletteBackdrop').hidden;
  $('#paletteBackdrop').hidden = true;
  if (estabaAbierta && $('#drawer').hidden && $('#masSheet').hidden && !$('#comparadorModal')) ponerInert(false);
  if (restaurarFoco && focoPaleta && document.contains(focoPaleta)) focoPaleta.focus();
}
function elegirPaleta(key) {
  const q = $('#paletteInput').value.trim();
  if (q) {
    recientes = [q, ...recientes.filter((r) => norm(r) !== norm(q))].slice(0, 6);
    store.setJSON('corevia-recientes', recientes);
  }
  cerrarPaleta(false); // solo queda el detalle; foco va al panel
  abrirDetalle(key, $('#searchTrigger'));
}

/* ---------- Tema, exportar/importar/borrar ---------- */
function aplicarTema(tema) { // 'claro' | 'oscuro' (mismo formato que el sitio anterior)
  document.documentElement.dataset.theme = tema === 'claro' ? 'light' : 'dark';
  try { localStorage.setItem('cbg-tema', tema); } catch {}
  $('#themeBtn').innerHTML = ic(tema === 'claro' ? 'moon' : 'sun');
  $('#themeBtn').setAttribute('aria-label', tema === 'claro' ? 'Cambiar a tema oscuro' : 'Cambiar a tema claro');
}
function exportarDatos() {
  const payload = { app: 'corevia', version: 3, exportado: new Date().toISOString(),
    favoritos: [...favoritos], canjeados: [...canjeados], seguimiento, recientes,
    tema: document.documentElement.dataset.theme === 'light' ? 'claro' : 'oscuro',
    vista, perfil, progresoRutas, stack: stackProyectos, manual: manualCalc,
    alertas: alertasCfg, comparador,
    ...(historialEstado ? { historial: historialEstado } : {}) };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
  a.download = 'corevia-mis-datos.json';
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Datos exportados.');
}
function importarDatos(file) {
  file.text().then((txt) => {
    let d;
    try { d = JSON.parse(txt); } catch {
      toast('Ese archivo no contiene JSON válido.', true);
      return;
    }
    const validacion = validarImportacion(d);
    if (!validacion.ok) {
      toast(`Importación rechazada: ${validacion.error}`, true);
      return;
    }
    if (!confirm('El archivo es válido. ¿Sobrescribir tus datos locales actuales con los del archivo? '
      + 'Solo se reemplazan las secciones que el archivo contiene.')) {
      toast('Importación cancelada; tus datos no cambiaron.');
      return;
    }
    if ('favoritos' in d) { favoritos.clear(); d.favoritos.forEach((x) => favoritos.add(x)); }
    if ('canjeados' in d) { canjeados.clear(); d.canjeados.forEach((x) => canjeados.add(x)); }
    if ('seguimiento' in d) {
      Object.keys(seguimiento).forEach((k) => delete seguimiento[k]);
      Object.assign(seguimiento, d.seguimiento);
    }
    if ('recientes' in d) recientes = d.recientes.slice(0, 6);
    if ('perfil' in d) perfil = { carrera: '', semestre: '', intereses: [], ...d.perfil };
    if ('progresoRutas' in d) progresoRutas = { ...d.progresoRutas };
    if ('stack' in d) stackProyectos = d.stack;
    if ('manual' in d) manualCalc = { ...d.manual };
    if ('alertas' in d) alertasCfg = { intereses: [], dias: 14, ...d.alertas };
    if ('comparador' in d) comparador = [...d.comparador];
    if ('historial' in d) historialEstado = d.historial;
    if ('vista' in d) vista = d.vista;
    store.setSet('cbg-favoritos', favoritos);
    store.setSet('cbg-canjeados', canjeados);
    store.setJSON('corevia-pasantias', seguimiento);
    store.setJSON('corevia-recientes', recientes);
    guardarPerfil();
    store.setJSON('corevia-rutas-progreso', progresoRutas);
    guardarStack();
    store.setJSON('corevia-calculadora-manual', manualCalc);
    guardarAlertas(); guardarComparador();
    if (historialEstado) store.setJSON('corevia-historial', historialEstado);
    try { localStorage.setItem('corevia-vista', vista); } catch {}
    if ('tema' in d) aplicarTema(d.tema);
    if (datos) migrarClaves();
    if (datos && 'historial' in d) {
      const procesado = procesarHistorial(historialEstado, todosItems(),
        new Date(hoyMexicali()).toISOString().slice(0, 10));
      historialEstado = procesado.estado;
      historialResumen = procesado.resumen;
      historialPrimera = procesado.primera;
      store.setJSON('corevia-historial', historialEstado);
    }
    render();
    toast('Datos importados correctamente.');
  }).catch(() => toast('No se pudo leer ese archivo.', true));
}
function borrarDatos() {
  if (!confirm('¿Borrar todos tus datos locales de Corevia en este dispositivo? No se puede deshacer.')) return;
  ['cbg-favoritos', 'cbg-canjeados', 'cbg-tema', 'corevia-pasantias',
   'corevia-recientes', 'corevia-vista', 'corevia-sidebar', CLAVE_DESTACADOS_VISTAS,
   ...CLAVES_V21].forEach((k) => localStorage.removeItem(k));
  reiniciarEstadoV21();
  favoritos.clear(); canjeados.clear();
  Object.keys(seguimiento).forEach((k) => delete seguimiento[k]);
  recientes = []; vista = 'cuadricula'; destacadosCache = null; destIndice = 0;
  aplicarTema('oscuro');
  render();
  toast('Datos locales borrados.');
}

/* Sincroniza TODOS los marcadores del mismo recurso (destacado, lista,
   cuadrícula y ficha) sin re-renderizar: conserva scroll y foco. */
const sincronizarGuardado = (key) => {
  const fav = favoritos.has(key);
  document.querySelectorAll(`[data-save="${CSS.escape(key)}"],[data-fav="${CSS.escape(key)}"]`)
    .forEach((b) => {
      b.setAttribute('aria-pressed', String(fav));
      b.classList.toggle('on', fav);
      if (b.dataset.save) {
        const nombre = (b.getAttribute('aria-label') || '')
          .replace(/^(Quitar de guardados|Guardar)\s+/, '');
        b.setAttribute('aria-label', `${fav ? 'Quitar de guardados' : 'Guardar'} ${nombre}`);
      }
    });
};
const alternarGuardado = (key) => {
  favoritos.has(key) ? favoritos.delete(key) : favoritos.add(key);
  store.setSet('cbg-favoritos', favoritos);
  sincronizarGuardado(key);
  toast(favoritos.has(key) ? 'Guardado.' : 'Quitado de guardados.');
  if (seccion === 'espacio' && tabEspacio === 'favoritos') {
    const y = window.scrollY; render(); window.scrollTo(0, y);
  }
};


/* ---------- Acciones Corevia 2.1 ---------- */
function manejarAccion(t) {
  const accion = t.dataset.accion;
  const valor = t.dataset.valor;
  switch (accion) {
    case 'requisitos': abrirRequisitos(valor, t); return true;
    case 'requisitos-cerrar': cerrarRequisitos(); return true;
    case 'comparar': alternarComparador(valor); return true;
    case 'comparador-ver': abrirComparador(); return true;
    case 'comparador-cerrar': cerrarComparador(); return true;
    case 'comparador-limpiar':
      comparador = []; guardarComparador(); actualizarBarraComparador();
      sincronizarBotonComparar(); cerrarComparador();
      toast('Comparador limpio.'); return true;
    case 'comparador-quitar': {
      comparador = quitarComparador(comparador, valor);
      guardarComparador(); actualizarBarraComparador(); sincronizarBotonComparar();
      if (comparador.length) abrirComparador(); else cerrarComparador();
      toast('Quitado de la comparación.'); return true;
    }
    case 'banner-historial-cerrar':
      bannerHistorialVisible = false; render(); return true;
    case 'interes-perfil': {
      perfil.intereses = perfil.intereses.includes(valor)
        ? perfil.intereses.filter((x) => x !== valor) : [...perfil.intereses, valor];
      const carrera = $('#paraTiCarrera'), semestre = $('#paraTiSemestre');
      if (carrera) perfil.carrera = carrera.value.trim();
      if (semestre) perfil.semestre = semestre.value;
      guardarPerfil();
      renderYEnfocar(`[data-accion="interes-perfil"][data-valor="${valor}"]`);
      return true;
    }
    case 'interes-alerta': {
      alertasCfg.intereses = alertasCfg.intereses.includes(valor)
        ? alertasCfg.intereses.filter((x) => x !== valor) : [...alertasCfg.intereses, valor];
      guardarAlertas();
      renderYEnfocar(`[data-accion="interes-alerta"][data-valor="${valor}"]`);
      return true;
    }
    case 'perfil-guardar': {
      perfil.carrera = ($('#paraTiCarrera') || {}).value?.trim() || '';
      perfil.semestre = ($('#paraTiSemestre') || {}).value || '';
      guardarPerfil(); render();
      toast('Perfil local guardado.'); return true;
    }
    case 'perfil-borrar': {
      if (!confirm('¿Borrar tu perfil local de «Para ti»?')) return true;
      perfil = { carrera: '', semestre: '', intereses: [] };
      guardarPerfil(); render();
      toast('Perfil borrado.'); return true;
    }
    case 'ruta':
      rutaActiva = valor;
      renderYEnfocar(`[data-accion="ruta"][data-valor="${valor}"]`);
      return true;
    case 'bolsa-pasantias':
      vistaCarrera = 'lista'; render(); return true;
    case 'stack-crear': {
      const nombre = (($('#stackNombre') || {}).value || '').trim()
        || `Proyecto ${stackProyectos.length + 1}`;
      const rol = ($('#stackRol') || {}).value || 'web';
      const proyecto = { id: `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`,
        nombre, rol, items: [], funciones: {} };
      stackProyectos = [...stackProyectos, proyecto];
      guardarStack();
      renderYEnfocar(`[data-stack-nombre="${proyecto.id}"]`);
      toast('Proyecto creado.'); return true;
    }
    case 'stack-sugerir': {
      const proyecto = stackProyectos.find((x) => x.id === valor);
      if (!proyecto) return true;
      const sugerencia = sugerirStack(proyecto.rol, todosItems(), hoyMexicali());
      const sinRecurso = sugerencia.filter((x) => !x.item).map((x) => x.slot);
      let anadidos = 0;
      if (!proyecto.funciones || typeof proyecto.funciones !== 'object') proyecto.funciones = {};
      for (const { slot, item } of sugerencia) {
        if (!item) continue;
        /* La función se persiste aunque el recurso ya estuviera: así la
           etiqueta se ve también al recargar. */
        proyecto.funciones[item._key] = slot;
        if (!proyecto.items.includes(item._key)) {
          proyecto.items.push(item._key); anadidos += 1;
        }
      }
      guardarStack();
      renderYEnfocar(`[data-accion="stack-sugerir"][data-valor="${valor}"]`);
      toast(anadidos ? `Sugerencia añadida: ${anadidos} recurso(s) del catálogo.`
        : 'La sugerencia ya estaba en tu stack.');
      if (sinRecurso.length) {
        toast(`Sin recurso en el catálogo para: ${sinRecurso.join(', ')}.`, true);
      }
      return true;
    }
    case 'stack-borrar': {
      const proyecto = stackProyectos.find((x) => x.id === valor);
      if (!confirm(`¿Eliminar el proyecto «${proyecto ? proyecto.nombre : ''}» de Mi Stack?`)) return true;
      stackProyectos = stackProyectos.filter((x) => x.id !== valor);
      guardarStack(); render();
      toast('Proyecto eliminado.'); return true;
    }
    case 'stack-quitar': {
      const proyecto = stackProyectos.find((x) => x.id === valor);
      if (proyecto) {
        proyecto.items = proyecto.items.filter((k) => k !== t.dataset.item);
        if (proyecto.funciones) delete proyecto.funciones[t.dataset.item];
        guardarStack(); render();
        toast('Recurso quitado del stack.');
      }
      return true;
    }
    case 'stack-anadir': {
      const proyecto = stackProyectos.find((x) => x.id === valor);
      const select = document.querySelector(`[data-stack-add="${CSS.escape(valor)}"]`);
      const key = select ? select.value : '';
      if (!proyecto || !key) { toast('Elige primero un recurso del catálogo.', true); return true; }
      if (proyecto.items.includes(key)) { toast('Ese recurso ya está en el proyecto.', true); return true; }
      proyecto.items.push(key);
      const itemAnadido = buscarItem(key);
      const funcionAnadido = itemAnadido ? derivarFuncionStack(proyecto.rol, itemAnadido) : null;
      if (funcionAnadido) {
        if (!proyecto.funciones || typeof proyecto.funciones !== 'object') proyecto.funciones = {};
        proyecto.funciones[key] = funcionAnadido;
      }
      guardarStack();
      renderYEnfocar(`[data-stack-add="${CSS.escape(valor)}"]`);
      toast('Recurso añadido al stack.'); return true;
    }
    case 'manual-guardar': {
      const input = document.querySelector(`[data-manual="${CSS.escape(valor)}"]`);
      const n = input ? Number(input.value) : NaN;
      if (!isFinite(n) || n < 0) { toast('Escribe una estimación válida (0 o más).', true); return true; }
      if (n === 0) delete manualCalc[valor]; else manualCalc[valor] = Math.round(n * 100) / 100;
      store.setJSON('corevia-calculadora-manual', manualCalc);
      renderYEnfocar(`[data-manual="${CSS.escape(valor)}"]`);
      toast(n === 0 ? 'Estimación manual eliminada.' : 'Estimación manual guardada (se suma aparte).');
      return true;
    }
    case 'manual-borrar':
      delete manualCalc[valor];
      store.setJSON('corevia-calculadora-manual', manualCalc);
      render();
      toast('Estimación manual eliminada.'); return true;
    default: return false;
  }
}

/* ---------- Eventos globales ---------- */
document.addEventListener('click', (e) => {
  const pop = $('#reqPopover');
  if (pop && !pop.contains(e.target) && !e.target.closest('[data-accion="requisitos"]')) {
    cerrarRequisitos();
  }
  const t = e.target.closest('[data-accion],[data-ir],[data-fav],[data-canj],[data-detalle],[data-categoria],' +
    '[data-toggle],[data-vista],[data-tab-aprender],[data-tab-espacio],[data-vista-carrera],[data-tema],' +
    '[data-paleta],[data-reciente],[data-save],[data-tab-explorar],[data-dest-prev],[data-dest-next],[data-dest-pause],#limpiarFiltros,#exportarBtn,#borrarBtn,#filtrosBtn');
  if (!t) return;
  if (t.dataset.accion && manejarAccion(t)) return;
  if (t.dataset.ir) return irA(t.dataset.ir);
  if ('destPrev' in t.dataset) return destRetroceder();
  if ('destNext' in t.dataset) return destAvanzar();
  if ('destPause' in t.dataset) {
    destRotacionActiva = !destRotando();
    destPintarBotonPausa(t);
    if (destRotacionActiva) destAsegurarTimer();
    return;
  }
  if (t.dataset.save) return alternarGuardado(t.dataset.save);
  if (t.dataset.tabExplorar) { tabExplorar = t.dataset.tabExplorar; return render(); }
  if (t.id === 'filtrosBtn') { filtrosAbiertos = !filtrosAbiertos; return render(); }
  if (t.dataset.fav) return alternarGuardado(t.dataset.fav);
  if (t.dataset.canj) {
    const s = t.dataset.canj;
    canjeados.has(s) ? canjeados.delete(s) : canjeados.add(s);
    store.setSet('cbg-canjeados', canjeados);
    toast(canjeados.has(s) ? 'Marcado como canjeado.' : 'Canje desmarcado.');
    render(); if (!$('#drawer').hidden) abrirDetalle(s);
    return;
  }
  if (t.dataset.detalle) return abrirDetalle(t.dataset.detalle);
  if (t.dataset.categoria) { filtros.categoria = t.dataset.categoria; return render(); }
  if (t.dataset.toggle) { filtros[t.dataset.toggle] = !filtros[t.dataset.toggle]; return render(); }
  if (t.dataset.vista) {
    vista = t.dataset.vista;
    try { localStorage.setItem('corevia-vista', vista); } catch {}
    return render();
  }
  if (t.dataset.tabAprender) { tabAprender = t.dataset.tabAprender; return render(); }
  if (t.dataset.tabEspacio) { tabEspacio = t.dataset.tabEspacio; return render(); }
  if (t.dataset.vistaCarrera) { vistaCarrera = t.dataset.vistaCarrera; return render(); }
  if (t.dataset.tema) { aplicarTema(t.dataset.tema); return render(); }
  if (t.dataset.paleta) return elegirPaleta(t.dataset.paleta);
  if (t.dataset.reciente) { $('#paletteInput').value = t.dataset.reciente; return pintarPaleta(); }
  if (t.id === 'limpiarFiltros') {
    Object.assign(filtros, { categoria: 'Todas', nivel: 'Todos', sinTarjeta: false,
      sinRenovacion: false, permanente: false, estudiantil: false, porVencer: false,
      correoInstitucional: false, mexico: false, ilimitado: false, texto: '' });
    return render();
  }
  if (t.id === 'exportarBtn') return exportarDatos();
  if (t.id === 'borrarBtn') return borrarDatos();
});
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.id === 'ordenSel') { filtros.orden = t.value; render(); }
  else if (t.id === 'nivelSel') { filtros.nivel = t.value; render(); }
  else if (t.id === 'importarInput' && t.files[0]) importarDatos(t.files[0]);
  else if (t.id === 'paraTiSemestre') {
    perfil.semestre = t.value;
    const carrera = $('#paraTiCarrera');
    if (carrera) perfil.carrera = carrera.value.trim();
    guardarPerfil();
    renderYEnfocar('#paraTiSemestre');
  }
  else if (t.id === 'alertasDias') {
    alertasCfg.dias = parseInt(t.value, 10) || 14;
    guardarAlertas();
    renderYEnfocar('#alertasDias');
  }
  else if (t.dataset && t.dataset.rutaProgreso) {
    const clave = t.dataset.rutaProgreso;
    if (t.checked) progresoRutas[clave] = true; else delete progresoRutas[clave];
    store.setJSON('corevia-rutas-progreso', progresoRutas);
    const detalle = t.closest('details');
    if (detalle) {
      const total = detalle.querySelectorAll('[data-ruta-progreso]').length;
      const hechos = detalle.querySelectorAll('[data-ruta-progreso]:checked').length;
      const resumen = detalle.querySelector('summary .muted');
      if (resumen) resumen.textContent = `(${total} recursos · ${hechos} hechos)`;
    }
  }
  else if (t.dataset && t.dataset.stackNombre) {
    const proyecto = stackProyectos.find((x) => x.id === t.dataset.stackNombre);
    if (proyecto) {
      proyecto.nombre = t.value.trim() || proyecto.nombre;
      t.value = proyecto.nombre;
      guardarStack();
      toast('Nombre del proyecto guardado.');
    }
  }
  else if (t.dataset && t.dataset.stackRol) {
    const proyecto = stackProyectos.find((x) => x.id === t.dataset.stackRol);
    if (proyecto) {
      proyecto.rol = t.value;
      guardarStack();
      renderYEnfocar(`[data-stack-rol="${CSS.escape(proyecto.id)}"]`);
    }
  }
  else if (t.dataset && t.dataset.seguimiento) {
    const slug = t.dataset.seguimiento;
    if (t.value) seguimiento[slug] = t.value; else delete seguimiento[slug];
    store.setJSON('corevia-pasantias', seguimiento);
    toast(t.value ? `Seguimiento: ${t.value}.` : 'Seguimiento eliminado.');
    if (seccion === 'carrera') render();
  }
});
document.addEventListener('input', (e) => {
  if (e.target.id === 'filtroTexto') { filtros.texto = e.target.value; render(true); }
  if (e.target.id === 'paletteInput') pintarPaleta();
});
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    $('#paletteBackdrop').hidden ? abrirPaleta() : cerrarPaleta();
    return;
  }
  if (e.key === 'Escape') {
    if ($('#comparadorModal')) cerrarComparador();
    else if ($('#reqPopover')) cerrarRequisitos();
    else if (!$('#paletteBackdrop').hidden) cerrarPaleta();
    else if (!$('#drawer').hidden) cerrarDetalle();
    else if (!$('#masSheet').hidden) cerrarSheet();
    return;
  }
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches &&
      e.target.matches('.row[data-detalle],.dest-card[data-detalle]')) {
    e.preventDefault();
    abrirDetalle(e.target.dataset.detalle, e.target);
    return;
  }
  if (!$('#paletteBackdrop').hidden && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Enter')) {
    if (e.key === 'Enter') {
      const item = paletaItems[paletaActiva];
      if (item) { e.preventDefault(); elegirPaleta(item._key); }
      return;
    }
    e.preventDefault();
    paletaActiva = Math.min(Math.max(paletaActiva + (e.key === 'ArrowDown' ? 1 : -1), 0),
      Math.max(paletaItems.length - 1, 0));
    $$('.palette-item[data-paleta]').forEach((el, i) => {
      el.classList.toggle('active', i === paletaActiva);
      el.setAttribute('aria-selected', i === paletaActiva);
      if (i === paletaActiva) el.scrollIntoView({ block: 'nearest' });
    });
  }
});
$('#searchTrigger').addEventListener('click', abrirPaleta);
$('#profileBtn').addEventListener('click', () => irA('espacio'));
$('#configBtn').innerHTML = ic('settings');
$('#configBtn').addEventListener('click', () => irA('configuracion'));
$('#sheetClose').innerHTML = ic('x');
$('#sheetClose').addEventListener('click', cerrarSheet);
$('#sheetBackdrop').addEventListener('click', cerrarSheet);
$('#paletteBackdrop').addEventListener('click', (e) => { if (e.target.id === 'paletteBackdrop') cerrarPaleta(); });
$('#drawerClose').addEventListener('click', cerrarDetalle);
$('#drawerBackdrop').addEventListener('click', cerrarDetalle);
$('#themeBtn').addEventListener('click', () => {
  aplicarTema(document.documentElement.dataset.theme === 'light' ? 'oscuro' : 'claro');
  if (seccion === 'espacio') render();
});

/* ---------- Arranque ---------- */
$('.search-ico', $('#searchTrigger')).innerHTML = ic('search');
$$('.palette-input-row .search-ico').forEach((el) => { el.innerHTML = ic('search'); });
$('#drawerClose').innerHTML = ic('x');
aplicarTema(localStorage.getItem('cbg-tema') === 'claro' ? 'claro' : 'oscuro');
const hashInicial = location.hash.replace('#', '');
if (hashInicial) resolverNav(hashInicial);
render(); // skeleton mientras llega el JSON

fetch('beneficios.json', { cache: 'no-cache' })
  .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
  .then((d) => {
    datos = d;
    migrarClaves();
    const procesado = procesarHistorial(historialEstado, todosItems(),
      new Date(hoyMexicali()).toISOString().slice(0, 10));
    historialEstado = procesado.estado;
    historialResumen = procesado.resumen;
    historialPrimera = procesado.primera;
    store.setJSON('corevia-historial', historialEstado);
    comparador = comparador.filter((k) => buscarItem(k));
    guardarComparador();
    const act = new Date(d.actualizado);
    if (!isNaN(act)) {
      const dias = Math.round((hoyMexicali() - Date.UTC(act.getFullYear(), act.getMonth(), act.getDate())) / 864e5);
      $('#sideUpdated').textContent = dias <= 0 ? 'Actualizado hoy'
        : dias === 1 ? 'Actualizado ayer'
        : `Actualizado ${act.toLocaleDateString('es-MX', { dateStyle: 'medium' })}`;
    }
    render();
  })
  .catch(() => {
    $('#main').innerHTML = `<div class="empty">${ic('alert')}<b>No se pudieron cargar los datos</b>
      Revisa tu conexión e inténtalo de nuevo.<br><br>
      <button type="button" class="btn primary" onclick="location.reload()">Reintentar</button></div>`;
    toast('Error al cargar beneficios.json.', true);
  });

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
