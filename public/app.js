'use strict';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const store = {
  get(key) { try { return new Set(JSON.parse(localStorage.getItem(key) || '[]')); } catch { return new Set(); } },
  set(key, set) { localStorage.setItem(key, JSON.stringify([...set])); },
};
const favoritos = store.get('cbg-favoritos');
const canjeados = store.get('cbg-canjeados');

let datos = null;
let seccion = 'suscripciones';
let subfiltro = 'todos';

const ORDEN_NIVEL = { S: 0, A: 1, B: 2, C: 3 };

function fechaEnPlazo(plazo) {
  if (!plazo) return null;
  const m = String(plazo).match(/(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(`${m[1]}-${m[2]}-${m[3]}T23:59:59`);
}

function esEstudiante(item) {
  const texto = `${item.categoria || ''} ${item.alertas || ''} ${item.nombre || ''}`.toLowerCase();
  return /estudiante|institucional|sheerid|student/.test(texto);
}

function pasaSubfiltro(item) {
  switch (subfiltro) {
    case 'todos': return true;
    case 'hoy': return item.estado === 'hoy' || item.estado === 'destacado';
    case 'destacado': return item.nivel === 'S' || item.estado === 'destacado';
    case 'estudiante': return esEstudiante(item);
    case 'por_vencer': {
      if (item.estado === 'por_vencer') return true;
      const f = fechaEnPlazo(item.plazo);
      return f && f - Date.now() < 14 * 864e5 && f > Date.now() - 864e5;
    }
    case 'permanente': return item.estado === 'permanente' ||
      /permanente|sin expiración|recurrente/i.test(item.plazo || '');
    case 'favoritos': return favoritos.has(item.slug);
    case 'canjeados': return canjeados.has(item.slug);
    default: return true;
  }
}

function tarjeta(item) {
  const f = fechaEnPlazo(item.plazo);
  const dias = f ? Math.ceil((f - Date.now()) / 864e5) : null;
  const vence = dias !== null && dias >= 0 && dias <= 14;
  const valor = typeof item.valor_usd === 'number' && item.valor_usd > 0
    ? `<span class="valor">$${item.valor_usd} USD</span> · ` : '';
  const usos = Array.isArray(item.usos) && item.usos.length
    ? `<p class="usos-titulo">Qué puedes hacer con esto</p>
       <ul class="usos">${item.usos.map((u) => `<li>${esc(u)}</li>`).join('')}</ul>` : '';
  return `<article class="card">
    <div class="cab"><h2>${esc(item.nombre)}</h2>
      ${item.nivel ? `<span class="nivel ${esc(item.nivel)}" title="Nivel ${esc(item.nivel)}">${esc(item.nivel)}</span>` : ''}
    </div>
    <p class="meta">${esc(item.proveedor || '')}${item.categoria ? ' · ' + esc(item.categoria) : ''}</p>
    <p class="beneficio">${valor}${esc(item.beneficio || '')}</p>
    ${usos}
    ${item.limite ? `<p class="limite"><strong>No rinde para:</strong> ${esc(item.limite)}</p>` : ''}
    ${item.alertas ? `<p class="alertas">⚠️ ${esc(item.alertas)}</p>` : ''}
    ${item.plazo ? `<p class="plazo ${vence ? 'vence' : ''}">⏳ ${esc(item.plazo)}${vence ? ` (en ${dias} día${dias === 1 ? '' : 's'})` : ''}</p>` : ''}
    ${item.verificado ? `<p class="meta">Verificado: ${esc(item.verificado)}</p>` : ''}
    <div class="acciones">
      ${item.url ? `<a class="oficial" href="${esc(item.url)}" target="_blank" rel="noopener noreferrer">Enlace oficial</a>` : ''}
      <button type="button" data-fav="${esc(item.slug)}" class="${favoritos.has(item.slug) ? 'on' : ''}"
        aria-pressed="${favoritos.has(item.slug)}">⭐ Favorito</button>
      <button type="button" data-canj="${esc(item.slug)}" class="${canjeados.has(item.slug) ? 'on' : ''}"
        aria-pressed="${canjeados.has(item.slug)}">✅ Canjeado</button>
    </div>
  </article>`;
}

function render() {
  if (!datos) return;
  const esMooc = seccion === 'mooc';
  $('#panel-lista').hidden = esMooc;
  $('#panel-mooc').hidden = !esMooc;
  document.querySelectorAll('.secciones button').forEach((b) =>
    b.classList.toggle('activa', b.dataset.sec === seccion));
  if (esMooc) { renderMooc(); return; }

  const items = datos[seccion] || [];
  const q = $('#buscador').value.trim().toLowerCase();
  const nivel = $('#filtro-nivel').value;
  const categoria = $('#filtro-categoria').value;
  const filtrados = items.filter((item) => {
    if (seccion === 'suscripciones' && !pasaSubfiltro(item)) return false;
    if (seccion !== 'suscripciones' && (subfiltro === 'favoritos' || subfiltro === 'canjeados')
        && !pasaSubfiltro(item)) return false;
    if (nivel && item.nivel !== nivel) return false;
    if (categoria && item.categoria !== categoria) return false;
    if (q) {
      const texto = `${item.nombre} ${item.proveedor} ${item.categoria} ${item.beneficio}`.toLowerCase();
      if (!texto.includes(q)) return false;
    }
    return true;
  }).sort((a, b) => (ORDEN_NIVEL[a.nivel] ?? 9) - (ORDEN_NIVEL[b.nivel] ?? 9));

  $('#resumen').textContent = `${filtrados.length} de ${items.length} · ⭐ ${favoritos.size} favoritos · ✅ ${canjeados.size} canjeados`;
  $('#grid').innerHTML = filtrados.map(tarjeta).join('');
  $('#vacio').hidden = filtrados.length > 0;
}

function renderCategorias() {
  const sel = $('#filtro-categoria');
  const cats = [...new Set((datos[seccion] || []).map((i) => i.categoria).filter(Boolean))].sort();
  sel.innerHTML = '<option value="">Categoría: todas</option>' +
    cats.map((c) => `<option>${esc(c)}</option>`).join('');
}

function renderMooc() {
  const m = datos.mooc || {};
  $('#mooc-contenido').innerHTML = `
    <div class="mooc-card">
      <h2>🎓 ${esc(m.plataforma || 'MOOC TecNM')} — crédito complementario</h2>
      <p>Cursos gratuitos y autogestivos del TecNM. Catálogo:
        <a href="${esc(m.catalogo)}" target="_blank" rel="noopener noreferrer">${esc(m.catalogo)}</a> ·
        Plataforma: <a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">${esc(m.url)}</a> ·
        Ayuda: ${esc(m.ayuda || '')}</p>
      <h3>Reglas del crédito complementario</h3>
      <ul>${(m.reglas || []).map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
      <p class="aviso">⚠️ ${esc(m.aviso || '')}</p>
      <h3>Contactos del campus Mexicali</h3>
      <ul>${(m.contactos || []).map((c) =>
        `<li>${esc(c.area)}: <a href="mailto:${esc(c.correo)}">${esc(c.correo)}</a></li>`).join('')}</ul>
    </div>
    <div class="mooc-card">
      <h2>Cursos afines a Sistemas Computacionales</h2>
      <table class="cursos"><thead><tr><th>Curso</th><th>Horas</th><th>Crédito aprox.</th></tr></thead>
      <tbody>${(m.cursos || []).map((c) =>
        `<tr><td>${esc(c.nombre)}</td><td>${esc(c.horas)} h</td>
         <td>${c.horas >= 40 ? '2' : c.horas >= 20 ? '1' : '—'}</td></tr>`).join('')}
      </tbody></table>
      <h3>Proceso</h3>
      <ol>${(m.proceso || []).map((p) => `<li>${esc(p)}</li>`).join('')}</ol>
    </div>`;
}

async function init() {
  try {
    const r = await fetch('beneficios.json', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    datos = await r.json();
  } catch (e) {
    $('#resumen').textContent = 'No se pudo cargar beneficios.json. Recarga la página.';
    return;
  }
  const f = new Date(datos.actualizado);
  $('#actualizado').textContent = 'actualizado ' + f.toLocaleString('es-MX',
    { dateStyle: 'medium', timeStyle: 'short' });
  for (const sec of ['suscripciones', 'certificaciones', 'pasantias']) {
    const el = document.getElementById('count-' + sec);
    if (el) el.textContent = `(${(datos[sec] || []).length})`;
  }
  renderCategorias();
  render();
}

document.querySelectorAll('.secciones button').forEach((b) =>
  b.addEventListener('click', () => {
    seccion = b.dataset.sec;
    $('#subfiltros').style.display = seccion === 'suscripciones' ? '' : 'none';
    if (seccion !== 'mooc') renderCategorias();
    render();
  }));

document.querySelectorAll('#subfiltros button').forEach((b) =>
  b.addEventListener('click', () => {
    subfiltro = b.dataset.sub;
    document.querySelectorAll('#subfiltros button').forEach((x) =>
      x.classList.toggle('activa', x === b));
    render();
  }));

for (const id of ['buscador', 'filtro-nivel', 'filtro-categoria']) {
  document.getElementById(id).addEventListener('input', render);
}

$('#grid').addEventListener('click', (e) => {
  const fav = e.target.closest('[data-fav]');
  const canj = e.target.closest('[data-canj]');
  if (fav) {
    const slug = fav.dataset.fav;
    favoritos.has(slug) ? favoritos.delete(slug) : favoritos.add(slug);
    store.set('cbg-favoritos', favoritos); render();
  }
  if (canj) {
    const slug = canj.dataset.canj;
    canjeados.has(slug) ? canjeados.delete(slug) : canjeados.add(slug);
    store.set('cbg-canjeados', canjeados); render();
  }
});

$('#tema').addEventListener('click', () => {
  const oscuro = document.documentElement.dataset.theme === 'dark' ||
    (!document.documentElement.dataset.theme &&
     matchMedia('(prefers-color-scheme: dark)').matches);
  const nuevo = oscuro ? 'light' : 'dark';
  document.documentElement.dataset.theme = nuevo;
  localStorage.setItem('cbg-tema', nuevo);
});

if ('serviceWorker' in navigator) {
  addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

init();
