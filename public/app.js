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
let vista = localStorage.getItem('corevia-vista') === 'lista' ? 'lista' : 'cuadricula';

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
  permanente: false, estudiantil: false, porVencer: false, orden: 'nivel', texto: '' };
let tabAprender = 'certificaciones';
let tabEspacio = 'favoritos';
let vistaCarrera = 'lista';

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
const sinTarjeta = (i) => /sin tarjeta/.test(textoItem(i));
const sinRenovacion = (i) => /sin renovaci|no renueva|sin auto|sin renovacion automatica/.test(textoItem(i));
const esPermanente = (i) => i.estado === 'permanente' || /permanente|sin expiracion|recurrente|always free/.test(norm(i.plazo));
const porVencer = (i) => {
  if (i.estado === 'por_vencer') return true;
  const d = diasParaVencer(i);
  return d !== null && d >= 0 && d <= 14;
};
const categoriasDe = (i) => ['Suscripciones', ...(MAPA_CATEGORIAS[i.categoria] || ['Productividad'])];
const valorNum = (i) => (typeof i.valor_usd === 'number' && i.valor_usd > 0 ? i.valor_usd : 0);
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
  const out = [`<span class="chip level-${esc(item.nivel || 'C')}" title="Nivel de valor">Nivel ${esc(item.nivel || '—')}</span>`];
  if (item.categoria) out.push(`<span class="chip">${esc(item.categoria)}</span>`);
  if (valorNum(item)) out.push(`<span class="chip value">$${item.valor_usd} USD</span>`);
  if (porVencer(item)) out.push(`<span class="chip warn">${ic('clock')}${d !== null && d >= 0 ? d === 0 ? 'Vence hoy' : `Vence en ${d} d` : 'Por vencer'}</span>`);
  else if (esPermanente(item)) out.push(`<span class="chip">${ic('check')}Permanente</span>`);
  if (sinTarjeta(item)) out.push('<span class="chip">Sin tarjeta</span>');
  if (esEstudiantil(item)) out.push('<span class="chip">Estudiantil</span>');
  return out.join('');
}
function tarjeta(item, opts = {}) {
  const fav = favoritos.has(item._key), canj = canjeados.has(item._key);
  const inicial = esc((item.proveedor || item.nombre || '?').trim().charAt(0).toUpperCase());
  const seguimientoHtml = opts.seguimiento ? `
    <label class="muted" style="font-size:12.5px">Seguimiento
      <select class="status-select" data-seguimiento="${esc(item._key)}" aria-label="Estado de seguimiento de ${esc(item.nombre)}">
        <option value="">Sin seguimiento</option>
        ${ESTADOS_PASANTIA.map((e) => `<option value="${e}" ${seguimiento[item._key] === e ? 'selected' : ''}>${e}</option>`).join('')}
      </select></label>` : '';
  return `<article class="card">
    <button type="button" class="card-top" data-detalle="${esc(item._key)}" style="text-align:left;padding:0"
      aria-label="Ver detalle de ${esc(item.nombre)}">
      <span class="avatar" aria-hidden="true">${inicial}</span>
      <span><h3>${esc(item.nombre)}</h3><span class="provider">${esc(item.proveedor || '')}</span></span>
    </button>
    <p class="benefit">${esc(item.beneficio || '')}</p>
    <div class="card-meta">${chips(item)}</div>
    ${seguimientoHtml}
    <div class="card-actions">
      <button type="button" class="act-btn ${fav ? 'on' : ''}" data-fav="${esc(item._key)}" aria-pressed="${fav}">${ic('star')}Favorito</button>
      <button type="button" class="act-btn ${canj ? 'on' : ''}" data-canj="${esc(item._key)}" aria-pressed="${canj}">${ic('check')}Canjeado</button>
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
function secInicio() {
  const s = datos.suscripciones, c = datos.certificaciones, p = datos.pasantias;
  const novedades = ordenar(s.filter((i) => i.estado === 'hoy' || i.estado === 'destacado')).slice(0, 6);
  const vencen = ordenar([...s, ...c].filter(porVencer)).slice(0, 6);
  const nivelS = ordenar(s.filter((i) => i.nivel === 'S')).slice(0, 6);
  const certs = ordenar(c).slice(0, 3);
  const act = new Date(datos.actualizado);
  const actTxt = isNaN(act) ? datos.actualizado
    : act.toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
  const bloque = (titulo, icono, items, destino) => items.length ? `
    <div class="section-head"><h2>${ic(icono)}${titulo}</h2>
      <button type="button" class="link-btn" data-ir="${destino}">Ver todo ${ic('arrow')}</button></div>
    ${gridHtml(items)}` : '';
  return `<section class="hero">
      <p class="slogan">Del conocimiento a las oportunidades</p>
      <h1>Beneficios gratuitos, verificados.</h1>
      <p class="lede">Suscripciones, software estudiantil, IA, hosting, certificaciones y pasantías
        confirmados en la fuente oficial. Sin registro para explorar; tu progreso se guarda solo en este dispositivo.</p>
      <div class="stats">
        <div class="stat"><b>${s.length}</b><span>Beneficios y suscripciones</span></div>
        <div class="stat"><b>${c.length}</b><span>Certificaciones gratuitas</span></div>
        <div class="stat"><b>${p.length}</b><span>Pasantías</span></div>
        <div class="stat"><b>${s.filter((i) => i.nivel === 'S').length + c.filter((i) => i.nivel === 'S').length}</b><span>Nivel S (máximo valor)</span></div>
      </div>
      <p class="muted" style="margin:16px 0 0;font-size:13px">${ic('shield')} Última actualización:
        <span class="mono">${esc(actTxt)}</span> · País: ${esc(datos.pais || 'México')} ·
        ${favoritos.size} favoritos · ${canjeados.size} canjeados</p>
    </section>
    ${bloque('Por vencer pronto', 'clock', vencen, 'explorar')}
    ${bloque('Destacadas nivel S', 'spark', nivelS, 'explorar')}
    ${bloque('Novedades', 'star', novedades, 'explorar')}
    ${bloque('Certificaciones destacadas', 'award', certs, 'aprender')}`;
}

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
    (!q || q.split(/\s+/).every((w) => textoItem(i).includes(w)))));
}
function secExplorar() {
  const items = datos.suscripciones;
  const conteo = (cat) => cat === 'Todas' ? items.length
    : items.filter((i) => categoriasDe(i).includes(cat)).length;
  const filtrados = aplicarFiltros(items);
  const toggles = [['sinTarjeta', 'Sin tarjeta'], ['sinRenovacion', 'Sin renovación'],
    ['permanente', 'Gratis permanente'], ['estudiantil', 'Estudiantil'], ['porVencer', 'Por vencer']];
  return `<h1>Explorar</h1>
    <p class="lede">Todos los beneficios y suscripciones gratuitas verificadas. Combina categoría, nivel y condiciones.</p>
    <div class="filter-chips" role="group" aria-label="Categorías">
      ${['Todas', ...CATEGORIAS].map((cat) => `<button type="button" class="fchip" data-categoria="${esc(cat)}"
        aria-pressed="${filtros.categoria === cat}">${esc(cat)} <span class="n">${conteo(cat)}</span></button>`).join('')}
    </div>
    <div class="toolbar">
      <input class="text-input" id="filtroTexto" type="search" placeholder="Filtrar por texto…" value="${esc(filtros.texto)}" aria-label="Filtrar por texto">
      <label class="muted" style="font-size:13px">Nivel
        <select class="select" id="nivelSel" aria-label="Filtrar por nivel">
          ${['Todos', 'S', 'A', 'B', 'C'].map((n) => `<option ${filtros.nivel === n ? 'selected' : ''}>${n}</option>`).join('')}
        </select></label>
      ${selectOrden()}
      <span class="spacer"></span>
      <button type="button" class="btn" id="limpiarFiltros" style="height:36px">${ic('x')}Limpiar filtros</button>
      ${toolbarVista()}
    </div>
    <div class="filter-chips" role="group" aria-label="Condiciones">
      ${toggles.map(([k, l]) => `<button type="button" class="fchip" data-toggle="${k}" aria-pressed="${filtros[k]}">${l}</button>`).join('')}
    </div>
    <p class="results-count"><b>${filtrados.length}</b> de ${items.length} beneficios</p>
    ${filtrados.length ? gridHtml(filtrados)
      : vacio('Sin resultados', 'Ningún beneficio cumple esos filtros. Prueba limpiándolos.')}`;
}

function secAprender() {
  const tabs = [['certificaciones', `Certificaciones (${datos.certificaciones.length})`],
    ['mooc', 'MOOC TecNM'], ['rutas', 'Rutas de aprendizaje'], ['recursos', 'Recursos']];
  let cuerpo = '';
  if (tabAprender === 'certificaciones') {
    cuerpo = `<div class="toolbar">${selectOrden()}<span class="spacer"></span>${toolbarVista()}</div>
      <p class="results-count"><b>${datos.certificaciones.length}</b> certificaciones gratuitas verificadas</p>
      ${gridHtml(ordenar(datos.certificaciones))}`;
  } else if (tabAprender === 'mooc') cuerpo = bloqueMooc();
  else if (tabAprender === 'rutas') cuerpo = proximamente('Rutas de aprendizaje',
    'Itinerarios guiados por área (desarrollo, datos, nube) usando las certificaciones y MOOC ya verificados.');
  else cuerpo = proximamente('Recursos', 'Guías y material de estudio curado. Mientras tanto, las certificaciones y MOOC de arriba ya están disponibles.');
  return `<h1>Aprender</h1>
    <p class="lede">Certificaciones gratuitas y cursos MOOC del TecNM para crédito complementario.</p>
    <div class="tabs" role="tablist" aria-label="Aprender">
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
  const items = ordenar(datos.pasantias);
  const enSeguimiento = items.filter((i) => seguimiento[i._key]).length;
  let cuerpo;
  if (vistaCarrera === 'kanban') {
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
      </div>
      ${selectOrden()}<span class="spacer"></span>${vistaCarrera === 'lista' ? toolbarVista() : ''}
    </div>${cuerpo}`;
}

function secUniversidad() {
  return `<h1>Mi Universidad</h1>
    <p class="lede">Crédito complementario y MOOC del TecNM con la información verificada disponible.</p>
    ${bloqueMooc()}
    <h2>${ic('universidad')}Retícula y avance</h2>
    ${proximamente('Retícula de tu carrera',
      'Aquí irá tu retícula y avance por semestre. No mostramos materias inventadas: se activará cuando exista una fuente oficial cargada.')}`;
}

function secEspacio() {
  const tabs = [['favoritos', `Favoritos (${favoritos.size})`], ['canjeados', `Canjeados (${canjeados.size})`],
    ['configuracion', 'Configuración']];
  let cuerpo = '';
  if (tabEspacio === 'configuracion') {
    const tema = document.documentElement.dataset.theme;
    cuerpo = `<div class="panel">
      <div class="setting-row"><div class="grow"><b>Tema</b><p>Claro u oscuro. Se recuerda en este dispositivo.</p></div>
        <div class="seg" role="group" aria-label="Tema">
          <button type="button" data-tema="oscuro" aria-pressed="${tema !== 'light'}">Oscuro</button>
          <button type="button" data-tema="claro" aria-pressed="${tema === 'light'}">Claro</button>
        </div></div>
      <div class="setting-row"><div class="grow"><b>Exportar mis datos</b>
        <p>Descarga favoritos, canjeados y seguimiento de pasantías en un archivo JSON.</p></div>
        <button type="button" class="btn" id="exportarBtn">${ic('download')}Exportar</button></div>
      <div class="setting-row"><div class="grow"><b>Importar datos</b>
        <p>Restaura un archivo exportado antes. Reemplaza tus datos locales actuales.</p></div>
        <label class="btn" for="importarInput" style="cursor:pointer">${ic('upload')}Importar</label>
        <input type="file" id="importarInput" accept="application/json" hidden></div>
      <div class="setting-row"><div class="grow"><b>Borrar datos locales</b>
        <p>Elimina favoritos, canjeados, seguimiento, búsquedas recientes y preferencias de este dispositivo.</p></div>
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
    <div class="tabs" role="tablist" aria-label="Mi Espacio">
      ${tabs.map(([id, l]) => `<button type="button" role="tab" data-tab-espacio="${id}"
        aria-selected="${tabEspacio === id}">${l}</button>`).join('')}
    </div>${cuerpo}`;
}

const RENDER = { inicio: secInicio, explorar: secExplorar, aprender: secAprender,
  carrera: secCarrera, universidad: secUniversidad, espacio: secEspacio };

function renderNav() {
  const conteos = datos ? { explorar: datos.suscripciones.length, aprender: datos.certificaciones.length,
    carrera: datos.pasantias.length, espacio: favoritos.size + canjeados.size } : {};
  $('#sideNav').innerHTML = SECCIONES.map((s) => `<button type="button" data-ir="${s.id}"
    aria-current="${seccion === s.id ? 'page' : 'false'}" title="${s.label}">${ic(s.icon)}
    <span class="nav-label">${s.label}</span>
    ${conteos[s.id] ? `<span class="nav-count">${conteos[s.id]}</span>` : ''}</button>`).join('');
  $('#bottomNav').innerHTML = SECCIONES.map((s) => `<button type="button" data-ir="${s.id}"
    aria-current="${seccion === s.id ? 'page' : 'false'}">${ic(s.icon)}<span>${s.label.replace('Mi ', '')}</span></button>`).join('');
}
function render(focoTexto = false) {
  renderNav();
  $('#main').innerHTML = datos ? RENDER[seccion]()
    : `<div class="grid">${'<div class="skel"><div style="height:20px;width:55%"></div><div style="height:14px"></div><div style="height:14px;width:75%"></div><div style="height:34px;width:45%"></div></div>'.repeat(6)}</div>`;
  if (focoTexto) { const el = $('#filtroTexto'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
}
function irA(id) {
  seccion = id;
  history.replaceState(null, '', `#${id}`);
  render();
  $('#main').focus({ preventScroll: true });
  window.scrollTo({ top: 0 });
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
    ['Valor', valorNum(item) ? `$${item.valor_usd} USD` : (item.valor_usd === 'no verificado' ? 'No verificado' : null)],
    ['Plazo', item.plazo], ['Estado', item.estado],
    ['Verificado', item.verificado || 'Sin fecha de verificación'],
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
    <div class="drawer-cta">
      <button type="button" class="act-btn ${fav ? 'on' : ''}" data-fav="${esc(key)}" aria-pressed="${fav}">${ic('star')}Favorito</button>
      <button type="button" class="act-btn ${canj ? 'on' : ''}" data-canj="${esc(key)}" aria-pressed="${canj}">${ic('check')}Canjeado</button>
    </div>
    ${item.url ? `<div class="drawer-cta"><a class="btn primary" href="${esc(item.url)}"
      target="_blank" rel="noopener noreferrer">Fuente oficial ${ic('ext')}</a></div>` : ''}
    <p class="muted" style="font-size:12.5px;margin-top:16px">Verifica siempre las condiciones vigentes en la fuente oficial antes de registrarte o pagar algo.</p>`;
  $('#drawerBackdrop').hidden = false;
  $('#drawer').hidden = false;
  $('#drawerClose').focus();
}
function cerrarDetalle() {
  $('#drawerBackdrop').hidden = true;
  $('#drawer').hidden = true;
  if (ultimoFoco) ultimoFoco.focus();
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
       <span class="avatar" aria-hidden="true">${esc((i.proveedor || i.nombre || '?').charAt(0).toUpperCase())}</span>
       <span class="t"><b>${esc(i.nombre)}</b><span>${esc(i._tipo)} · ${esc(i.proveedor || '')} · Nivel ${esc(i.nivel || '—')}</span></span>
       ${ic('arrow')}</button>`).join('')
    : `<div class="palette-head">Sin resultados para «${esc(q)}»</div>`;
}
function abrirPaleta() {
  focoPaleta = document.activeElement;
  $('#paletteBackdrop').hidden = false;
  $('#paletteInput').value = '';
  pintarPaleta();
  $('#paletteInput').focus();
}
let focoPaleta = null;
function cerrarPaleta(restaurarFoco = true) {
  $('#paletteBackdrop').hidden = true;
  if (restaurarFoco && focoPaleta) focoPaleta.focus();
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
  const payload = { app: 'corevia', version: 2, exportado: new Date().toISOString(),
    favoritos: [...favoritos], canjeados: [...canjeados], seguimiento, recientes };
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
  a.download = 'corevia-mis-datos.json';
  a.click();
  URL.revokeObjectURL(a.href);
  toast('Datos exportados.');
}
function importarDatos(file) {
  file.text().then((txt) => {
    const d = JSON.parse(txt);
    if (!Array.isArray(d.favoritos) || !Array.isArray(d.canjeados)) throw new Error('formato');
    favoritos.clear(); d.favoritos.forEach((s) => favoritos.add(s));
    canjeados.clear(); d.canjeados.forEach((s) => canjeados.add(s));
    Object.keys(seguimiento).forEach((k) => delete seguimiento[k]);
    if (d.seguimiento && typeof d.seguimiento === 'object') Object.assign(seguimiento, d.seguimiento);
    recientes = Array.isArray(d.recientes) ? d.recientes.slice(0, 6) : [];
    store.setSet('cbg-favoritos', favoritos);
    store.setSet('cbg-canjeados', canjeados);
    store.setJSON('corevia-pasantias', seguimiento);
    store.setJSON('corevia-recientes', recientes);
    if (datos) migrarClaves();
    render();
    toast('Datos importados correctamente.');
  }).catch(() => toast('Ese archivo no es una exportación válida de Corevia.', true));
}
function borrarDatos() {
  if (!confirm('¿Borrar todos tus datos locales de Corevia en este dispositivo? No se puede deshacer.')) return;
  ['cbg-favoritos', 'cbg-canjeados', 'cbg-tema', 'corevia-pasantias',
   'corevia-recientes', 'corevia-vista', 'corevia-sidebar'].forEach((k) => localStorage.removeItem(k));
  favoritos.clear(); canjeados.clear();
  Object.keys(seguimiento).forEach((k) => delete seguimiento[k]);
  recientes = []; vista = 'cuadricula';
  aplicarTema('oscuro');
  render();
  toast('Datos locales borrados.');
}

/* ---------- Eventos globales ---------- */
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-ir],[data-fav],[data-canj],[data-detalle],[data-categoria],' +
    '[data-toggle],[data-vista],[data-tab-aprender],[data-tab-espacio],[data-vista-carrera],[data-tema],' +
    '[data-paleta],[data-reciente],#limpiarFiltros,#exportarBtn,#borrarBtn');
  if (!t) return;
  if (t.dataset.ir) return irA(t.dataset.ir);
  if (t.dataset.fav) {
    const s = t.dataset.fav;
    favoritos.has(s) ? favoritos.delete(s) : favoritos.add(s);
    store.setSet('cbg-favoritos', favoritos);
    toast(favoritos.has(s) ? 'Añadido a favoritos.' : 'Quitado de favoritos.');
    render(); if (!$('#drawer').hidden) abrirDetalle(s);
    return;
  }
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
      sinRenovacion: false, permanente: false, estudiantil: false, porVencer: false, texto: '' });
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
    if (!$('#paletteBackdrop').hidden) cerrarPaleta();
    else if (!$('#drawer').hidden) cerrarDetalle();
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
$('#paletteBackdrop').addEventListener('click', (e) => { if (e.target.id === 'paletteBackdrop') cerrarPaleta(); });
$('#drawerClose').addEventListener('click', cerrarDetalle);
$('#drawerBackdrop').addEventListener('click', cerrarDetalle);
$('#themeBtn').addEventListener('click', () => {
  aplicarTema(document.documentElement.dataset.theme === 'light' ? 'oscuro' : 'claro');
  if (seccion === 'espacio') render();
});
$('#collapseBtn').addEventListener('click', () => {
  const sb = $('#sidebar');
  sb.classList.toggle('collapsed');
  const colapsada = sb.classList.contains('collapsed');
  $('#collapseBtn').setAttribute('aria-expanded', !colapsada);
  try { localStorage.setItem('corevia-sidebar', colapsada ? 'plegada' : 'abierta'); } catch {}
});

/* ---------- Arranque ---------- */
$('.search-ico', $('#searchTrigger')).innerHTML = ic('search');
$$('.palette-input-row .search-ico').forEach((el) => { el.innerHTML = ic('search'); });
$('#drawerClose').innerHTML = ic('x');
$('#collapseBtn').innerHTML = ic('panel');
if (localStorage.getItem('corevia-sidebar') === 'plegada') {
  $('#sidebar').classList.add('collapsed');
  $('#collapseBtn').setAttribute('aria-expanded', 'false');
}
aplicarTema(localStorage.getItem('cbg-tema') === 'claro' ? 'claro' : 'oscuro');
const hashInicial = location.hash.replace('#', '');
if (RENDER[hashInicial]) seccion = hashInicial;
render(); // skeleton mientras llega el JSON

fetch('beneficios.json', { cache: 'no-cache' })
  .then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); })
  .then((d) => {
    datos = d;
    migrarClaves();
    const act = new Date(d.actualizado);
    $('#sideUpdated').textContent = isNaN(act) ? '' :
      `Actualizado ${act.toLocaleDateString('es-MX', { dateStyle: 'medium' })}`;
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
