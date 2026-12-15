import { geoOrthographic, geoPath, geoGraticule10, geoDistance, geoInterpolate } from 'd3-geo';
import { feature } from 'topojson-client';
import contacts from './contacts.json';
import world from './world.json';
import './style.css';

const icons = {
  phone: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.9a2 2 0 0 1-.5 2.1L8 10a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.5c.9.4 1.9.6 2.9.7a2 2 0 0 1 1.7 2Z"/>',
  arrow: '<path d="M19 12H5m7-7-7 7 7 7"/>',
  external: '<path d="M15 3h6v6m0-6L10 14"/><path d="M10 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-5"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  list: '<path d="M8 5h13M8 12h13M8 19h13M3 5h.01M3 12h.01M3 19h.01"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/>',
  globe: '<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  move: '<path d="M12 3v18M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4m10-8 4 4-4 4"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  play: '<path d="m8 5 11 7-11 7Z"/>',
  reset: '<path d="M3 4v6h6"/><path d="M3 10a9 9 0 1 1 2 8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  close: '<path d="m6 6 12 12M6 18 18 6"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v1M12 21v1M2 12h1m18 0h1M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  moon: '<path d="M20.9 13A9 9 0 0 1 11 3.1 9 9 0 1 0 20.9 13Z"/>',
  headphones: '<path d="M3 14v-3a9 9 0 0 1 18 0v3"/><rect x="3" y="12" width="4" height="9" rx="2"/><rect x="17" y="12" width="4" height="9" rx="2"/>',
};
const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${icons[name]}</svg>`;
const escape = (text) => String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const $ = (selector) => document.querySelector(selector);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const sorted = [...contacts].sort((a, b) => Number(b.day) - Number(a.day) || a.country.localeCompare(b.country, 'he'));
const byId = new Map(contacts.map((contact) => [contact.id, contact]));
const state = { day: 'all', search: '', view: 'grid', selected: null, rotating: !reducedMotion.matches, zoom: 1 };
let visible = sorted;

$('#app').innerHTML = `
  <header class="topbar">
    <a class="brand" href="#" aria-label="לפיד על הקו — ראש העמוד">
      <span class="brand-mark">${icon('phone')}</span>
      <span>לפיד על הקו<span class="mono" dir="ltr">THE DIPLOMATIC DIAL</span></span>
    </a>
    <nav class="top-nav" aria-label="ניווט ראשי">
      <a href="#calls">יומן השיחות</a>
      <span class="snapshot">תמונת מצב · 14.12.2026</span>
      <button id="theme-button" class="icon-btn" aria-label="החלפת מצב בהיר וכהה"></button>
    </nav>
  </header>
  <main>
    <section class="hero" aria-labelledby="hero-title">
      <div class="hero-copy">
        <div class="eyebrow">דיפלומטיה, בלי לצאת מהבית</div>
        <h1 id="hero-title">כל העולם.<br> <em>על הקו.</em></h1>
        <p class="intro">מאז השבעת הממשלה, הטלפון של יאיר לפיד לא מפסיק לצלצל. מיפינו את השיחות, כדי שאתם לא תצטרכו לגלול.</p>
        <p class="aside-joke">${icon('headphones')} מקווים שיש לו חבילת שיחות לחו״ל.</p>
        <div class="stats" aria-label="סיכום הנתונים">
          <div class="stat"><strong class="mono">26</strong><span>שיחות שאותרו</span></div>
          <div class="stat"><strong class="mono">25</strong><span>מדינות על הקו</span></div>
          <div class="stat"><strong class="mono">05</strong><span>ימים של דיפלומטיה</span></div>
        </div>
        <div class="period">${icon('calendar')} 10–14 בדצמבר 2026 <span>·</span> לפי נתוני העמוד המקורי</div>
      </div>
      <div class="globe-area">
        <div class="globe-wrap">
          <div class="globe-topline mono"><span>CONNECTIONS WITHOUT BORDERS</span><span id="coordinates">32° N / 35° E</span></div>
          <svg id="globe" viewBox="0 0 680 680" tabindex="0" role="group" aria-label="גלובוס אינטראקטיבי. גררו לסיבוב, צבטו בשתי אצבעות להגדלה, השתמשו בחצים או בחרו מדינה. מקשי פלוס ומינוס לשינוי גודל.">
            <defs>
              <radialGradient id="ocean" cx="32%" cy="28%" r="80%">
                <stop offset="0%" style="stop-color:var(--cp-surface)"/>
                <stop offset="75%" style="stop-color:var(--cp-bg)"/>
                <stop offset="100%" style="stop-color:var(--cp-border)"/>
              </radialGradient>
              <radialGradient id="shade" cx="32%" cy="28%" r="74%">
                <stop offset="55%" style="stop-color:var(--cp-text);stop-opacity:0"/>
                <stop offset="100%" style="stop-color:var(--cp-text);stop-opacity:.13"/>
              </radialGradient>
              <clipPath id="sphere-clip"><circle id="clip-circle" cx="340" cy="315" r="252"/></clipPath>
            </defs>
            <ellipse class="orbit" cx="340" cy="315" rx="310" ry="104" transform="rotate(-27 340 315)"/>
            <path class="globe-sphere"/>
            <g clip-path="url(#sphere-clip)">
              <path class="graticule"/>
              <g id="countries"></g>
              <g id="connections"></g>
              <path class="globe-shading"/>
            </g>
            <g id="markers"></g>
            <g class="origin"><circle r="6"/><text dx="13" dy="4">ישראל</text></g>
          </svg>
          <div class="globe-bottom">
            <div class="globe-controls" aria-label="בקרת גלובוס">
              <button id="zoom-out" class="icon-btn" aria-label="הקטנת הגלובוס">${icon('minus')}</button>
              <button id="zoom-in" class="icon-btn" aria-label="הגדלת הגלובוס">${icon('plus')}</button>
              <span class="control-divider"></span>
              <button id="rotation-button" class="icon-btn" aria-label="עצירת סיבוב אוטומטי"></button>
              <button id="reset-globe" class="icon-btn" aria-label="איפוס הגלובוס">${icon('reset')}</button>
            </div>
            <div class="globe-instruction">${icon('move')} גררו לסיבוב · צבטו להגדלה · לחצו לגלות</div>
          </div>
          <div id="map-tooltip" class="map-tooltip" hidden></div>
        </div>
      </div>
    </section>
    <div class="ticker" aria-label="קיצורי דרך למדינות">
      <span class="ticker-label">${icon('globe')} על הקו, בין היתר</span>
      <div class="ticker-items">${['840', '826', '276', '356', '036', '784', '250', '380'].map((id) => {
        const c = byId.get(id);
        return `<button class="ticker-item" data-contact="${id}"><span>${c.flag}</span>${c.country}</button>`;
      }).join('')}</div>
    </div>
    <section id="calls" class="directory" aria-labelledby="calls-title">
      <div class="section-heading">
        <div><h2 id="calls-title">אז עם מי הוא דיבר?</h2><p>כל שיחה, האנשים שמאחוריה, והפוסט שממנו הכול התחיל.</p></div>
        <div class="view-toggle" aria-label="תצוגת שיחות">
          <button data-view="grid" aria-pressed="true" aria-label="תצוגת כרטיסים">${icon('grid')}<span>כרטיסים</span></button>
          <button data-view="list" aria-pressed="false" aria-label="תצוגת רשימה">${icon('list')}<span>רשימה</span></button>
        </div>
      </div>
      <div class="filterbar">
        <div class="days" role="group" aria-label="סינון לפי תאריך">
          <button class="day" data-day="all" aria-pressed="true">כל הימים</button>
          ${[10, 11, 12, 13, 14].map((day) => `<button class="day" data-day="${day}" aria-pressed="false">${day} בדצמ׳</button>`).join('')}
        </div>
        <label class="search">${icon('search')}<input id="search" type="search" placeholder="חפשו מדינה או שם..." aria-label="חיפוש מדינה או שר" autocomplete="off"></label>
      </div>
      <div class="results-meta"><span id="results-count" role="status" aria-live="polite"></span><button id="clear-filters" hidden>ניקוי סינון ×</button><span id="sort-label">מהשיחה האחרונה לראשונה ↓</span></div>
      <div id="cards" class="cards"></div>
    </section>
    <footer class="footer">
      <span class="footer-brand">לפיד על הקו. <span style="font-weight:400">אנחנו רק עונים.</span></span>
      <span>מיזם עצמאי, לא אתר רשמי. 25 רשומות עם פוסט של לפיד ורשומה אחת המבוססת על דיווח תקשורתי.<br>תמונת מצב מה<a href="https://files.instinct.com/t77mc7qd7o90" target="_blank" rel="noopener noreferrer">עמוד המקורי</a> · גאוגרפיה: Natural Earth / World Atlas</span>
      <span class="mono" dir="ltr">LESS SCROLLING.<br>MORE WORLD.</span>
    </footer>
  </main>
  <dialog id="detail-dialog" aria-labelledby="detail-title"></dialog>
`;

function renderCards() {
  const search = state.search.trim().toLocaleLowerCase();
  visible = sorted.filter((c) => (state.day === 'all' || c.day === state.day) &&
    `${c.country} ${c.name} ${c.latin} ${c.role}`.toLocaleLowerCase().includes(search));
  $('#cards').className = `cards${state.view === 'list' ? ' list' : ''}`;
  $('#cards').innerHTML = visible.length ? visible.map((c) => `
    <button class="call-card${state.selected === c.id ? ' selected' : ''}" data-contact="${c.id}" aria-label="${escape(c.country)}, ${escape(c.name)}, ${c.day} בדצמבר">
      <div class="card-top"><span class="card-flag" aria-hidden="true">${c.flag}</span><span class="card-date mono" dir="ltr">${c.day}.12.26</span></div>
      <h3>${escape(c.country)}</h3><p class="card-name">${escape(c.name)}</p>
      <div class="card-foot"><span class="source-status">${c.tier === 'post' ? 'מתוך הפוסט של לפיד' : 'לפי דיווח תקשורתי'}</span>${icon('arrow')}</div>
    </button>`).join('') : `<div class="empty"><strong>המספר שחיפשתם אינו מחובר.</strong>לא נמצאו שיחות שמתאימות לחיפוש.<br><button data-clear>חזרה לכל השיחות</button></div>`;
  $('#results-count').textContent = `${visible.length} מתוך ${contacts.length} שיחות${state.day !== 'all' ? ` · ${state.day} בדצמבר` : ''}`;
  const filtered = state.day !== 'all' || !!state.search;
  $('#clear-filters').hidden = !filtered;
  $('#sort-label').hidden = filtered;
  document.querySelectorAll('[data-day]').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.day === state.day)));
  document.querySelectorAll('[data-view]').forEach((el) => el.setAttribute('aria-pressed', String(el.dataset.view === state.view)));
  if (typeof redraw === 'function') redraw();
}

function clearFilters() {
  state.day = 'all';
  state.search = '';
  $('#search').value = '';
  renderCards();
}

function showContact(id) {
  const c = byId.get(id);
  if (!c) return;
  state.selected = id;
  setRotating(false);
  focusGlobe(c.location);
  const dialog = $('#detail-dialog');
  const index = visible.findIndex((entry) => entry.id === id);
  dialog.innerHTML = `
    <div class="dialog-head"><span class="flag" aria-hidden="true">${c.flag}</span><button class="icon-btn close-dialog" aria-label="סגירה">${icon('close')}</button></div>
    <h2 id="detail-title">${escape(c.country)}</h2>
    <p class="dialog-name">${escape(c.name)}</p>
    <div class="dialog-role">${escape(c.role)}<br><span dir="ltr">${escape(c.latin)}</span></div>
    <div class="detail-badges"><span class="badge">${escape(c.dateLabel || 'תאריך הפרסום')} · ${c.day} בדצמבר 2026</span><span class="badge">${c.tier === 'post' ? 'מקור: פוסט של לפיד' : 'מקור: דיווח תקשורתי'}</span></div>
    <p class="detail-summary">${escape(c.summary)}</p>
    ${c.quote ? `<blockquote>״${escape(c.quote)}״</blockquote>` : ''}
    <p class="bio"><b>מי בצד השני?</b><br>${escape(c.bio)}</p>
    <div class="source-links">${c.sources.map(([label, url], i) => `<a class="source-link${i === 0 ? ' primary' : ''}" href="${escape(url)}" target="_blank" rel="noopener noreferrer">${escape(label)}${icon('external')}</a>`).join('')}</div>
    <div class="detail-nav"><button data-next="-1" ${index <= 0 ? 'disabled' : ''}>→ השיחה הקודמת</button><button data-next="1" ${index < 0 || index >= visible.length - 1 ? 'disabled' : ''}>השיחה הבאה ←</button></div>`;
  if (!dialog.open) dialog.showModal();
  renderCards();
}

const svg = $('#globe');
const projection = geoOrthographic().translate([340, 315]).scale(252).rotate([-25, -20]).clipAngle(90);
const path = geoPath(projection);
const origin = [35.2, 31.8];
const graticule = geoGraticule10();
const countries = feature(world, world.objects.countries).features;
const NS = 'http://www.w3.org/2000/svg';
function svgElement(tag, attributes = {}) {
  const node = document.createElementNS(NS, tag);
  Object.entries(attributes).forEach(([name, value]) => node.setAttribute(name, value));
  return node;
}
const countryNodes = countries.map((country) => {
  const node = svgElement('path', { class: 'land', 'data-country': country.id });
  $('#countries').append(node);
  return { node, country };
});
const connections = contacts.map((c) => {
  const interpolate = geoInterpolate(origin, c.location);
  const line = { type: 'LineString', coordinates: Array.from({ length: 60 }, (_, i) => interpolate(i / 59)) };
  const node = svgElement('path', { class: 'connection' });
  $('#connections').append(node);
  return { node, line, c };
});
const markerNodes = contacts.map((c) => {
  const node = svgElement('g', {
    class: 'marker', 'data-contact': c.id, role: 'button',
    'aria-label': `${c.country}, ${c.name}`, tabindex: '0',
  });
  node.append(svgElement('circle', { r: 10, class: 'halo' }), svgElement('circle', { r: 3.4 }));
  $('#markers').append(node);
  return { node, c };
});
let animation = null;
let focusAnimation = null;
let lastFrame = 0;
let drag = null;
let dragged = false;
let focusVersion = 0;
const pointers = new Map();
let pinch = null;

function redraw() {
  if (!projection) return;
  const active = new Set(visible.map((c) => c.id));
  const center = projection.invert([340, 315]);
  const sphere = path({ type: 'Sphere' });
  $('.globe-sphere').setAttribute('d', sphere);
  $('.globe-shading').setAttribute('d', sphere);
  $('.graticule').setAttribute('d', path(graticule));
  $('#clip-circle').setAttribute('r', projection.scale());
  countryNodes.forEach(({ node, country }) => {
    node.setAttribute('d', path(country) || '');
    node.setAttribute('class', `land${active.has(country.id) ? ' contacted' : ''}${state.selected === country.id && active.has(country.id) ? ' selected' : ''}`);
  });
  connections.forEach(({ node, line, c }) => {
    node.setAttribute('d', path(line) || '');
    node.style.display = active.has(c.id) ? '' : 'none';
    node.setAttribute('class', `connection${state.selected === c.id ? ' active' : ''}`);
  });
  markerNodes.forEach(({ node, c }) => {
    const shown = active.has(c.id) && geoDistance(c.location, center) < Math.PI / 2 - .025;
    node.style.display = shown ? '' : 'none';
    node.setAttribute('tabindex', shown ? '0' : '-1');
    const position = projection(c.location);
    node.setAttribute('transform', `translate(${position})`);
  });
  const originPosition = projection(origin);
  $('.origin').setAttribute('transform', `translate(${originPosition})`);
  $('.origin').style.display = geoDistance(origin, center) < Math.PI / 2 ? '' : 'none';
  $('#coordinates').textContent = `${Math.abs(center[1]).toFixed(0)}° ${center[1] >= 0 ? 'N' : 'S'} / ${Math.abs(center[0]).toFixed(0)}° ${center[0] >= 0 ? 'E' : 'W'}`;
  $('#zoom-in').disabled = state.zoom >= 1.6;
  $('#zoom-out').disabled = state.zoom <= .75;
}

function rotateFrame(time) {
  if (!state.rotating) return;
  if (!lastFrame || time - lastFrame > 40) {
    const elapsed = lastFrame ? Math.min(time - lastFrame, 100) : 0;
    const rotation = projection.rotate();
    projection.rotate([rotation[0] - elapsed * .0018, rotation[1], 0]);
    lastFrame = time;
    redraw();
  }
  animation = requestAnimationFrame(rotateFrame);
}

function setRotating(value) {
  state.rotating = value;
  $('#rotation-button').innerHTML = icon(value ? 'pause' : 'play');
  $('#rotation-button').setAttribute('aria-label', value ? 'עצירת סיבוב אוטומטי' : 'הפעלת סיבוב אוטומטי');
  $('#rotation-button').setAttribute('aria-pressed', String(value));
  cancelAnimationFrame(animation);
  lastFrame = 0;
  if (value) animation = requestAnimationFrame(rotateFrame);
}

function cancelFocus() {
  focusVersion++;
  cancelAnimationFrame(focusAnimation);
}

function focusGlobe(location) {
  cancelFocus();
  const version = focusVersion;
  const start = projection.rotate();
  const target = [-location[0], -location[1], 0];
  const delta = ((target[0] - start[0] + 540) % 360) - 180;
  if (reducedMotion.matches) {
    projection.rotate(target);
    redraw();
    return;
  }
  const started = performance.now();
  const step = (now) => {
    if (version !== focusVersion) return;
    const t = Math.min(1, (now - started) / 800);
    const ease = 1 - (1 - t) ** 3;
    projection.rotate([start[0] + delta * ease, start[1] + (target[1] - start[1]) * ease, 0]);
    redraw();
    if (t < 1) focusAnimation = requestAnimationFrame(step);
  };
  focusAnimation = requestAnimationFrame(step);
}

function setZoom(value) {
  state.zoom = Math.max(.75, Math.min(1.6, value));
  projection.scale(252 * state.zoom);
  redraw();
}

function zoomBy(amount) {
  setZoom(Math.round((state.zoom + amount) * 100) / 100);
}

function pointerDistance() {
  const [first, second] = [...pointers.values()];
  return Math.hypot(first.x - second.x, first.y - second.y);
}

function rebaseGesture() {
  drag = null;
  pinch = null;
  if (pointers.size >= 2) {
    pinch = { distance: Math.max(1, pointerDistance()), zoom: state.zoom };
  } else if (pointers.size === 1) {
    const [pointer, point] = pointers.entries().next().value;
    drag = { ...point, pointer, rotation: projection.rotate() };
  }
  svg.classList.toggle('dragging', pointers.size > 0);
}

svg.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  setRotating(false);
  cancelFocus();
  if (!pointers.size) dragged = false;
  pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, target: event.target });
  if (pointers.size > 1) dragged = true;
  rebaseGesture();
  svg.setPointerCapture(event.pointerId);
  $('#map-tooltip').hidden = true;
});
svg.addEventListener('pointermove', (event) => {
  const pointer = pointers.get(event.pointerId);
  if (pointer) {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    if (pinch) {
      setZoom(pinch.zoom * pointerDistance() / pinch.distance);
      return;
    }
  }
  if (drag && drag.pointer === event.pointerId) {
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) > 4) dragged = true;
    const ratio = 680 / svg.getBoundingClientRect().width;
    projection.rotate([drag.rotation[0] + dx * ratio * .23 / state.zoom, Math.max(-85, Math.min(85, drag.rotation[1] - dy * ratio * .23 / state.zoom)), 0]);
    $('#map-tooltip').hidden = true;
    redraw();
    return;
  }
  const target = event.target.closest('[data-contact], [data-country]');
  const id = target?.dataset.contact || target?.dataset.country;
  const c = byId.get(id);
  const tooltip = $('#map-tooltip');
  if (!c || !visible.some((entry) => entry.id === c.id)) { tooltip.hidden = true; return; }
  tooltip.textContent = `${c.flag} ${c.country} · ${c.day} בדצמבר`;
  const bounds = $('.globe-wrap').getBoundingClientRect();
  tooltip.style.left = `${Math.max(4, Math.min(event.clientX - bounds.left + 12, bounds.width - 200))}px`;
  tooltip.style.top = `${event.clientY - bounds.top - 44}px`;
  tooltip.hidden = false;
});
function endPointer(event, cancelled = false) {
  if (!pointers.has(event.pointerId)) return;
  const target = drag?.target.closest('[data-contact], [data-country]');
  const id = target?.dataset.contact || target?.dataset.country;
  const activate = !cancelled && !dragged && pointers.size === 1 && visible.some((c) => c.id === id);
  pointers.delete(event.pointerId);
  rebaseGesture();
  if (svg.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId);
  if (activate) showContact(id);
}
svg.addEventListener('pointerup', (event) => endPointer(event));
svg.addEventListener('pointercancel', (event) => endPointer(event, true));
svg.addEventListener('lostpointercapture', (event) => endPointer(event, true));
svg.addEventListener('pointerleave', () => { $('#map-tooltip').hidden = true; });
svg.addEventListener('keydown', (event) => {
  if (['Enter', ' '].includes(event.key) && event.target.dataset.contact) {
    event.preventDefault();
    showContact(event.target.dataset.contact);
    return;
  }
  const shifts = { ArrowLeft: [-12, 0], ArrowRight: [12, 0], ArrowUp: [0, -12], ArrowDown: [0, 12] };
  if (shifts[event.key]) {
    event.preventDefault();
    setRotating(false);
    cancelFocus();
    const rotation = projection.rotate();
    const shift = shifts[event.key];
    projection.rotate([rotation[0] + shift[0], Math.max(-85, Math.min(85, rotation[1] + shift[1])), 0]);
    redraw();
  }
  if (['+', '=', '-'].includes(event.key)) { event.preventDefault(); zoomBy(event.key === '-' ? -.15 : .15); }
  if (event.key === 'Home') { event.preventDefault(); resetGlobe(); }
});

function resetGlobe() {
  state.selected = null;
  state.zoom = 1;
  projection.scale(252);
  focusGlobe([25, 20]);
  setRotating(false);
  renderCards();
}

document.addEventListener('click', (event) => {
  const contact = event.target.closest('[data-contact]');
  if (contact && !svg.contains(contact)) showContact(contact.dataset.contact);
  const day = event.target.closest('[data-day]');
  if (day) { state.day = day.dataset.day; renderCards(); }
  const view = event.target.closest('[data-view]');
  if (view) { state.view = view.dataset.view; renderCards(); }
  if (event.target.closest('.close-dialog')) event.target.closest('dialog').close();
  if (event.target.closest('[data-clear]')) clearFilters();
  const next = event.target.closest('[data-next]');
  if (next && !next.disabled) {
    const index = visible.findIndex((entry) => entry.id === state.selected);
    const c = visible[index + Number(next.dataset.next)];
    if (c) showContact(c.id);
  }
});
$('#search').addEventListener('input', (event) => { state.search = event.target.value; renderCards(); });
$('#clear-filters').addEventListener('click', clearFilters);
$('#rotation-button').addEventListener('click', () => { cancelFocus(); setRotating(!state.rotating); });
$('#zoom-in').addEventListener('click', () => zoomBy(.15));
$('#zoom-out').addEventListener('click', () => zoomBy(-.15));
$('#reset-globe').addEventListener('click', resetGlobe);
document.querySelectorAll('dialog').forEach((dialog) => {
  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
});
function updateThemeButton() {
  const dark = document.documentElement.dataset.theme === 'dark';
  $('#theme-button').innerHTML = icon(dark ? 'sun' : 'moon');
  $('#theme-button').setAttribute('aria-label', dark ? 'מעבר למצב בהיר' : 'מעבר למצב כהה');
}
$('#theme-button').addEventListener('click', () => {
  document.documentElement.dataset.theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  updateThemeButton();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) cancelAnimationFrame(animation);
  else if (state.rotating) { lastFrame = 0; animation = requestAnimationFrame(rotateFrame); }
});
reducedMotion.addEventListener('change', (event) => { if (event.matches) setRotating(false); });
renderCards();
setRotating(state.rotating);
updateThemeButton();
