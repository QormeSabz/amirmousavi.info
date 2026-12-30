// Shared by all project pages. The build puts this file in front of the script of one page (design/project/pages/<slug>.js).
// Without scripts a page still shows its text, tables, figures and reference.
const root = document.documentElement;
const calm = matchMedia('(prefers-reduced-motion:reduce)');
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const NS = 'http://www.w3.org/2000/svg';

function make(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in props) k in e ? (e[k] = props[k]) : e.setAttribute(k, props[k]);
  e.append(...kids);
  return e;
}
const PLAY = '<svg viewBox="0 0 10 12" aria-hidden="true"><path d="M1 0l9 6-9 6z"/></svg>';
const PAUSE = '<svg viewBox="0 0 10 12" aria-hidden="true"><path d="M0 0h3.6v12H0zM6.4 0H10v12H6.4z"/></svg>';

// ---- numbers ----
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, u) => a + (b - a) * u;
const ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
const part = (t, a, b) => clamp((t - a) / (b - a));               // progress of t from a to b, 0 to 1
const fade = (t, a, b, d = 0.4) => ease(part(t, a, a + d)) * (1 - ease(part(t, b - d, b)));   // in at a, out at b
const load = async (address, kind = 'json') => (await fetch(address))[kind]();

// ---- colours of the theme, for drawings ----
const ink = {};
const themed = [];
function readInk() {
  const s = getComputedStyle(root);
  for (const n of ['ink', 'dim', 'line', 'bg', 'panel', 'raised', 'accent', 'pop', 'pill', 'on-pill', 'base', 'tint', 'c1', 'c2', 'c3']) ink[n.replace('-p', 'P')] = s.getPropertyValue('--' + n).trim().replace(/^#(.)(.)(.)$/, '#$1$1$2$2$3$3');   // #fff becomes #ffffff for blend()
}
readInk();
$('.theme').onclick = () => {
  const t = root.dataset.theme == 'dark' ? 'light' : 'dark';
  root.dataset.theme = t;
  try { localStorage.theme = t; } catch {}
  const m = $('meta[name=theme-color]');
  m.content = m.dataset[t];
  readInk();
  themed.forEach((f) => f());
};

// ---- a drawing that runs while it is on screen ----
// box holds <canvas width height>; draw(c, t, small) uses those units, t is in seconds. With reduced motion only the time "still" is shown.
// narrow: [width, height] are the units on a phone, where small is true.
function stage(box, draw, { still = 0, auto = true, from = 0, narrow } = {}) {
  const canvas = $('canvas', box), full = [canvas.width, canvas.height], c = canvas.getContext('2d');
  let [W, H] = full, t = calm.matches ? still : from, last = 0, frame = 0, seen = false, on = auto && !calm.matches, scale = 0, small = false;
  canvas.style.aspectRatio = `${W}/${H}`;
  const paint = () => { if (!scale) return; c.setTransform(scale, 0, 0, scale, 0, 0); c.clearRect(0, 0, W, H); draw(c, t, small); };
  const size = () => {
    const seen = canvas.clientWidth, wide = seen * Math.min(devicePixelRatio || 1, 2);
    small = !!narrow && seen < 560;
    [W, H] = small ? narrow : full;
    if (!wide || Math.abs(wide / W - scale) < 1e-3) return;
    canvas.style.aspectRatio = `${W}/${H}`;
    scale = wide / W;
    canvas.width = Math.round(W * scale);
    canvas.height = Math.round(H * scale);
    paint();
  };
  const tick = (now) => { frame = 0; t += clamp((now - last) / 1000, 0, 0.1); last = now; paint(); run(); };
  const run = () => { if (on && seen && !document.hidden && !frame) frame = requestAnimationFrame(tick); };
  const wake = () => { last = performance.now(); run(); };
  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake(); }, { rootMargin: '80px' }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  document.fonts?.ready.then(paint);
  themed.push(paint);
  size();
  return { paint, get t() { return t; }, set t(v) { t = v; paint(); }, get on() { return on; }, set on(v) { on = v; wake(); } };
}
// The moving picture beside the title, with a pause button
function teaser(draw, options) {
  const box = $('.screen'), s = stage(box, draw, options);
  const b = make('button', { type: 'button', className: 'hold' });
  const show = () => { b.innerHTML = s.on ? PAUSE : PLAY; b.ariaLabel = s.on ? 'Pause the animation' : 'Play the animation'; b.ariaPressed = !s.on; };
  b.onclick = () => { s.on = !s.on; show(); };
  box.append(b);
  show();
  return s;
}
// Text in a drawing. size in drawing units; options: weight, color, align, base, space (letter spacing in em)
function text(c, words, x, y, size, { weight = 400, color = ink.ink, align = 'left', base = 'alphabetic', space = 0, alpha = 1 } = {}) {
  c.save();
  c.globalAlpha *= alpha;
  c.font = `${weight} ${size}px DM,DM-fallback,sans-serif`;
  c.letterSpacing = `${space * size}px`;
  c.textAlign = align;
  c.textBaseline = base;
  c.fillStyle = color;
  c.fillText(words, x, y);
  const wide = c.measureText(words).width;
  c.restore();
  return wide;
}
// Text that shrinks until it fits into "most" units
function fit(c, words, x, y, size, most, options = {}) {
  c.save();
  c.font = `${options.weight || 400} ${size}px DM,DM-fallback,sans-serif`;
  c.letterSpacing = `${(options.space || 0) * size}px`;
  const wide = c.measureText(words).width;
  c.restore();
  return text(c, words, x, y, size * Math.min(1, most / wide), options);
}
function box(c, x, y, w, h, r = 8, { fill, stroke, width = 1.5, dash } = {}) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  if (fill) { c.fillStyle = fill; c.fill(); }
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = width; c.setLineDash(dash || []); c.stroke(); c.setLineDash([]); }
}
function arrow(c, x0, y0, x1, y1, { color = ink.dim, width = 2.5, head = 9 } = {}) {
  const a = Math.atan2(y1 - y0, x1 - x0);
  c.strokeStyle = c.fillStyle = color;
  c.lineWidth = width;
  c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1 - Math.cos(a) * head, y1 - Math.sin(a) * head); c.stroke();
  c.beginPath(); c.moveTo(x1, y1);
  for (const s of [-1, 1]) c.lineTo(x1 - Math.cos(a) * head * 1.5 + Math.sin(a) * head * 0.75 * s, y1 - Math.sin(a) * head * 1.5 - Math.cos(a) * head * 0.75 * s);
  c.fill();
}
// Name of the project and the venue in the corner of a moving picture
function label(c, strong, rest, venue, x = 40, y = 54) {
  x += text(c, strong, x, y, 25, { weight: 700, color: ink.pop });
  x += text(c, rest, x, y, 25, { weight: 700 });
  text(c, venue, x + 12, y, 21, { color: ink.dim });
}
const bits = (color) => [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
const see = (color, alpha) => (/^#\w{6}$/.test(color) ? `rgba(${bits(color)},${alpha})` : `color-mix(in srgb,${color} ${alpha * 100}%,transparent)`);   // color with this opacity
const blend = (a, b, u) => `#${bits(a).map((v, i) => Math.round(mix(v, bits(b)[i], clamp(u))).toString(16).padStart(2, '0')).join('')}`;                    // colour between a and b

// ---- controls ----
// Group of buttons of which one is chosen: <div class="seg"><button data-v="a" aria-pressed="true">
function seg(group, choose) {
  const all = $$('button', group);
  const pick = (b, quiet) => { all.forEach((o) => { o.ariaPressed = o == b; }); if (!quiet) choose(b.dataset.v, all.indexOf(b)); };
  all.forEach((b, i) => {
    b.type = 'button';
    b.onclick = () => pick(b);
    b.onkeydown = (e) => { const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (s) { const n = all[(i + s + all.length) % all.length]; n.focus(); pick(n); } };
  });
  return { set: (v) => pick(all.find((b) => b.dataset.v == v)) };
}
// Slider with named stops: <div class="stops" data-stops="7|20|64" data-at="0"><label>Memory size</label></div>
function stops(line, choose, out = (name) => name) {
  const names = line.dataset.stops.split('|'), last = names.length - 1, label = $('label', line);
  const input = make('input', { type: 'range', min: 0, max: last, step: 1, value: line.dataset.at || 0, id: 'stop' + Math.random().toString(36).slice(2, 7) });
  label.htmlFor = input.id;
  const ticks = make('div', { className: 'ticks' }, ...names.map((n, i) => make('button', { type: 'button', textContent: n, tabIndex: -1, onclick: () => { input.value = i; go(); } })));
  const big = make('output', { htmlFor: input.id });
  line.append(make('div', {}, input, ticks), big);
  const go = (quiet) => {
    const i = +input.value;
    input.style.setProperty('--p', (100 * i) / last + '%');
    input.setAttribute('aria-valuetext', names[i]);
    [...ticks.children].forEach((b, k) => { b.ariaCurrent = k == i; });
    big.textContent = out(names[i], i);
    if (quiet !== true) choose(i, names[i]);
  };
  input.oninput = () => go();
  go(true);
  return { set: (i) => { input.value = i; go(); }, get at() { return +input.value; } };
}
// Tabs: <div data-tabs><div class="tabs" role="tablist"><button role="tab" aria-controls="a">...</div><div role="tabpanel" id="a">
for (const group of $$('[data-tabs]')) {
  const tabs = $$('[role=tab]', group);
  const pick = (b) => tabs.forEach((t) => { const on = t == b; t.ariaSelected = on; t.tabIndex = on ? 0 : -1; document.getElementById(t.getAttribute('aria-controls')).hidden = !on; });
  tabs.forEach((b, i) => {
    b.type = 'button';
    b.onclick = () => pick(b);
    b.onkeydown = (e) => { const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (s) { const n = tabs[(i + s + tabs.length) % tabs.length]; pick(n); n.focus(); } };
  });
  pick(tabs.find((t) => t.ariaSelected == 'true') || tabs[0]);
}
// Row of examples with arrows and a count: strip(<div class="strip">, [{label, draw(canvas) or src}], choose)
function strip(row, items, choose) {
  const list = make('div', { role: 'group', ariaLabel: row.getAttribute('aria-label') || 'Examples' }), count = make('span', { ariaHidden: 'true' });
  const move = (name, path, step) => make('button', { type: 'button', ariaLabel: name, innerHTML: `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`, onclick: () => pick((at + step + items.length) % items.length) });
  let at = 0;
  const all = items.map((item, i) => {
    const b = make('button', { type: 'button', onclick: () => pick(i) });
    if (item.src) b.append(make('img', { src: item.src, alt: '', loading: 'lazy', width: item.w || 160, height: item.h || 120 }));
    if (item.draw) { const v = make('canvas', { width: 212, height: item.high || 110 }); b.append(v); const paint = () => { const c = v.getContext('2d'); c.clearRect(0, 0, v.width, v.height); item.draw(c, v.width, v.height); }; paint(); themed.push(paint); }
    b.append(make('span', { textContent: item.label }));
    list.append(b);
    return b;
  });
  const pick = (i, quiet) => {
    at = i;
    all.forEach((b, k) => { b.ariaPressed = k == i; });
    count.textContent = `${i + 1} / ${items.length}`;
    if (quiet) return;
    const b = all[i];
    list.scrollTo({ left: b.offsetLeft - (list.clientWidth - b.offsetWidth) / 2, behavior: calm.matches ? 'auto' : 'smooth' });
    choose(i, items[i]);
  };
  row.append(move('Previous example', 'M15 5l-7 7 7 7', -1), list, move('Next example', 'M9 5l7 7-7 7', 1), count);
  pick(0, true);
  return { pick, get at() { return at; } };
}
// Two layers with a bar between them; the bar follows the pointer
for (const w of $$('.wipe')) {
  const set = (x) => w.style.setProperty('--x', clamp(x, 0, 100) + '%');
  w.onpointerdown = w.onpointermove = (e) => { if (e.type == 'pointerdown' || e.buttons || e.pointerType == 'mouse') { const r = w.getBoundingClientRect(); set(((e.clientX - r.left) / r.width) * 100); } };
}
// Clips: <div class="clip"><video data-loop muted loop playsinline preload="none" width height poster src aria-label></video></div> run while on screen
for (const v of $$('video[data-loop]')) {
  v.muted = true;
  if (calm.matches) { v.controls = true; continue; }
  new IntersectionObserver(([e]) => { if (e.isIntersecting) v.play().catch(() => { v.controls = true; }); else v.pause(); }, { threshold: 0.2 }).observe(v);
  v.onclick = () => (v.paused ? v.play() : v.pause());
}
// Player for a method: <div class="player"><div class="view"><canvas></div><ol class="steps"><li data-s="4"><b>Name</b> <span>Text</span> <small>Source</small>
// draw(c, k, u, t, small): k is the step, u its progress from 0 to 1, t the seconds since the step began
function player(box, draw, options = {}) {
  const list = $('.steps', box), items = $$('li', list);
  const steps = items.map((li) => ({ name: $('b', li).textContent, text: $('span', li).textContent, note: $('small', li)?.textContent, s: +li.dataset.s || 4 }));
  const from = steps.map((_, i) => steps.slice(0, i).reduce((a, s) => a + s.s, 0)), total = from.at(-1) + steps.at(-1).s;
  const say = make('p', { className: 'say' }), play = make('button', { type: 'button', className: 'play' });
  const range = make('input', { type: 'range', className: 'range', min: 0, max: 1000, value: 0, ariaLabel: 'Position in the walk-through' });
  $('.view', box).append(say);
  list.before(make('div', { className: 'play-bar' }, play, range));
  let now = -1, s;
  const buttons = items.map((li, i) => { const b = make('button', { type: 'button', textContent: steps[i].name, onclick: () => { s.t = from[i] + (s.on ? 0 : steps[i].s * 0.9); } }); li.append(b); return b; });
  s = stage(box, (c, t, small) => {
    t = Math.min(t, total - 0.001);
    const k = from.findLastIndex((f) => t >= f);
    draw(c, k, (t - from[k]) / steps[k].s, t - from[k], small);
    range.style.setProperty('--p', (100 * t) / total + '%');
    range.value = (1000 * t) / total;
    if (k != now) {
      now = k;
      say.replaceChildren(steps[k].text, ...(steps[k].note ? [make('small', { textContent: steps[k].note })] : []));
      buttons.forEach((b, i) => { b.ariaCurrent = i == k; });
    }
    if (t >= total - 0.01 && s?.on) { s.on = false; show(); }
  }, { ...options, auto: false, still: steps[0].s * 0.9 });
  const show = () => { play.innerHTML = s.on ? PAUSE : PLAY; play.ariaLabel = s.on ? 'Pause' : 'Play'; };
  play.onclick = () => { if (!s.on && s.t >= total - 0.05) s.t = 0; s.on = !s.on; show(); };
  range.oninput = () => { s.on = false; s.t = (range.value / 1000) * total; show(); };
  box.classList.add('ready');
  show();
  s.t = s.t;
  if (!calm.matches) new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); s.t = 0; s.on = true; show(); } }, { threshold: 0.55 }).observe($('.view', box));
  return s;
}
// Number that runs to its new value
function run(e, to, digits = 3, unit = '') {
  const start = parseFloat(e.textContent) || 0, begin = performance.now();
  cancelAnimationFrame(e.run);
  if (calm.matches) { e.textContent = to.toFixed(digits) + unit; return; }
  const step = (now) => { const u = part(now - begin, 0, 450); e.textContent = mix(start, to, ease(u)).toFixed(digits) + unit; if (u < 1) e.run = requestAnimationFrame(step); };
  step(begin);
}
// <div class="meter" data-m="name"><span>Label</span><b>0.6</b><i></i></div>: meter(e, 0.6, {max: 1, digits: 3, unit: ''})
function meter(e, value, { max = 1, digits = 3, unit = '' } = {}) {
  run($('b', e), value, digits, unit);
  $('i', e)?.style.setProperty('--v', clamp(value / max));
}

// ---- charts ----
function svg(tag, props = {}, ...kids) {
  const e = document.createElementNS(NS, tag);
  for (const k in props) e.setAttribute(k, props[k]);
  e.append(...kids);
  return e;
}
/* Lines with their names at the end. spec: {x: [labels] or {at: [numbers], labels: []}, y: [low, high, step], yName, xName, digits, left, right,
   lines: [{name, color: css colour, values: [], dash, dots, dx, dy, side}], bands: [{color, low: [], high: []}]}. Returns mark(i), which points at one x. */
function lines(e, spec) {
  const [W, H] = e.getAttribute('viewBox').split(' ').slice(2).map(Number), L = spec.left ?? 46, R = W - (spec.right ?? 12), T = 34, B = H - (spec.xName ? 62 : 36);
  const at = spec.x.at || spec.x.map((_, i) => i), names = spec.x.labels || spec.x, [low, high, step] = spec.y, d = spec.digits ?? 1;
  const inset = spec.inset ?? 18, X = (v) => mix(L + inset, R - inset, (v - at[0]) / (at.at(-1) - at[0])), Y = (v) => mix(B, T, (v - low) / (high - low));
  const g = [];
  for (let v = low; v <= high + 1e-9; v += step) g.push(svg('path', { d: `M${L} ${Y(v)}H${R}`, class: v == low ? 'axis' : 'grid' }), Object.assign(svg('text', { x: L - 9, y: Y(v) + 5, 'text-anchor': 'end' }), { textContent: v.toFixed(d) }));
  if (spec.yName) g.push(Object.assign(svg('text', { x: 2, y: 14 }), { textContent: spec.yName }));
  at.forEach((v, i) => names[i] !== '' && g.push(Object.assign(svg('text', { x: X(v), y: B + 23, 'text-anchor': 'middle' }), { textContent: names[i] })));
  if (spec.xName) g.push(Object.assign(svg('text', { x: R, y: B + 47, 'text-anchor': 'end' }), { textContent: spec.xName }));
  const path = (values) => values.map((v, i) => (v == null ? '' : `${i && values[i - 1] != null ? 'L' : 'M'}${X(at[i]).toFixed(1)} ${Y(v).toFixed(1)}`)).join('');
  const points = (values) => values.map((v, i) => `${X(at[i])} ${Y(v)}`);
  for (const b of spec.bands || []) g.push(svg('path', { d: `M${[...points(b.high), ...points(b.low).reverse()].join('L')}Z`, fill: b.color, opacity: b.opacity ?? 0.16 }));
  const pointer = svg('path', { class: 'grid', d: '' });
  g.push(pointer);
  const dots = spec.lines.map((l) => {
    g.push(svg('path', { d: path(l.values), class: 'line', stroke: l.color, ...(l.dash && { 'stroke-dasharray': '7 6' }), ...(l.width && { 'stroke-width': l.width }) }));
    const own = l.dots === false ? [] : l.values.map((v, i) => (v == null ? null : svg('circle', { cx: X(at[i]), cy: Y(v), r: 5, fill: l.color })));
    g.push(...own.filter(Boolean));
    const k = l.at ?? l.values.length - 1;
    g.push(Object.assign(svg('text', { x: X(at[k]) + (l.dx ?? 0), y: Y(l.values[k]) + (l.dy ?? -13), 'text-anchor': l.side || 'end', class: 'end', style: `fill:${l.color}` }), { textContent: l.name }));
    return own;
  });
  e.replaceChildren(...g);
  return (i) => {
    pointer.setAttribute('d', `M${X(at[i])} ${T}V${B}`);
    dots.forEach((own) => own.forEach((c, k) => c?.setAttribute('r', k == i ? 8.5 : 5)));
  };
}

// ---- copy buttons, messages, offline copy ----
let gone;
function toast(words) {
  $('.toast')?.remove();
  clearTimeout(gone);
  document.body.append(make('div', { className: 'toast', role: 'status', textContent: words }));
  gone = setTimeout(() => $('.toast')?.remove(), 2400);
}
for (const b of $$('[data-copy]')) b.onclick = async () => {
  const words = b.dataset.copy == 'bibtex' ? $('#bibtex-text').textContent : b.dataset.copy;
  try { await navigator.clipboard.writeText(words); toast(b.dataset.copy == 'bibtex' ? 'BibTeX copied' : words.startsWith('https') ? 'DOI link copied' : 'Reference copied'); } catch { toast('Could not copy. Please select the text.'); }
};
if ('serviceWorker' in navigator && location.protocol == 'https:') addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));

// ---- the script of this page follows ----

// CogAdapt: moving picture, 12-lead monitor, encoder slider, walk-through
const LEADS = ['I', 'II', 'III', 'aVR', 'aVL', 'aVF', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
const RATE = 200;
const GIVEN = new Set([0, 1, 6]);

// A file holds I, II, V1, then other leads in rows of the same length. Leads III to aVF follow from I and II.
function twelve(rows, chest) {
  const [I, II, V1] = rows, by = (f) => Float32Array.from(I, (a, i) => f(a, II[i]));
  return [I, II, by((a, b) => b - a), by((a, b) => -(a + b) / 2), by((a, b) => a - b / 2), by((a, b) => b - a / 2), V1, ...chest];
}
async function rows(address, n) {
  const all = new Int16Array(await load(address, 'arrayBuffer')), long = all.length / n;
  return Array.from({ length: n }, (_, k) => Float32Array.from(all.subarray(k * long, (k + 1) * long), (v) => v / 1000));
}
// One trace from sample a to b in the width w; y is the zero line, tall the pixels per unit
function trace(c, s, a, b, x, y, w, tall, color, width = 2) {
  c.beginPath();
  for (let i = Math.max(0, Math.floor(a)); i <= Math.min(s.length - 1, b); i++) c.lineTo(x + ((i - a) / (b - a)) * w, y - s[i] * tall);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.lineJoin = 'round';
  c.stroke();
}
// The paper of an ECG printout: small squares of 1 mm, large squares of 5 mm
function grid(c, x, y, w, h, mm) {
  for (const [step, alpha] of [[mm, 0.1], [mm * 5, 0.24]]) {
    c.beginPath();
    for (let i = 0; i <= w + 0.5; i += step) { c.moveTo(x + i, y); c.lineTo(x + i, y + h); }
    for (let j = 0; j <= h + 0.5; j += step) { c.moveTo(x, y + j); c.lineTo(x + w, y + j); }
    c.strokeStyle = see(ink.pop, alpha);
    c.lineWidth = 1;
    c.stroke();
  }
}

// ---- moving picture beside the title ----
rows('/data/cogadapt/clare.c58ddabc.bin', 8).then((r) => {
  const all = twelve(r, r.slice(3)), LONG = r[0].length, END = 15;
  const heading = (c, a, b, s) => { const w1 = 0; fit(c, a, 600, 118, 50, 1110, { weight: 700, align: 'center', space: -0.02, alpha: s }); if (b) fit(c, b, 600, 164, 26, 1110, { color: ink.dim, align: 'center', alpha: s }); return w1; };
  const wave = (c, s, t, x, y, w, tall, color, width) => {          // endless signal with a head that moves
    const seen = 1.9 * RATE, end = (t * RATE) % LONG, a = end - seen;
    for (const shift of [0, -LONG]) { c.save(); c.beginPath(); c.rect(x, y - 90, w, 180); c.clip(); trace(c, s, a - shift, end - shift, x, y, w, tall, color, width); c.restore(); }
    const i = Math.floor(end);
    c.beginPath(); c.arc(x + w, y - s[i] * tall, 5, 0, 7); c.fillStyle = color; c.fill();
  };
  teaser((c, time) => {
    const t = time % END;
    label(c, 'Cog', 'Adapt', 'BHI 2026');
    // 1. three leads become twelve
    let a = fade(t, 0, 5.6, 0.5);
    if (a) {
      c.globalAlpha = a;
      heading(c, 'A wearable records 3 ECG leads, the model needs 12', 'LeadBridge computes 4 of the missing leads and predicts 5', 1);
      [0, 1, 6].forEach((k, i) => { const y = 290 + i * 125; wave(c, all[k], time, 86, y, 270, 11, ink.c1, 3); text(c, LEADS[k], 40, y + 7, 22, { weight: 700, color: ink.c1 }); });
      const grow = ease(part(t, 0.7, 1.7));
      box(c, 432, 345, 178, 140, 20, { fill: ink.tint, stroke: ink.pop, width: 3 });
      text(c, 'Lead', 521, 408, 34, { weight: 700, color: ink.pop, align: 'center' }); text(c, 'Bridge', 521, 444, 34, { weight: 700, align: 'center' });
      for (let i = 0; i < 3; i++) { const y = 290 + i * 125; c.beginPath(); c.moveTo(374, y); c.bezierCurveTo(404, y, 402, 415, 430, 415); c.strokeStyle = see(ink.c1, 0.6); c.lineWidth = 3; c.stroke(); }
      for (let k = 0; k < 12; k++) {
        const col = Math.floor(k / 6), row = k % 6, x = 704 + col * 250, y = 238 + row * 76, on = ease(part(t, 0.9 + k * 0.11, 1.5 + k * 0.11));
        const color = GIVEN.has(k) ? ink.c1 : k > 6 ? ink.pop : ink.ink;
        if (!on) continue;
        c.globalAlpha = a * on;
        wave(c, all[k], time, x + 40, y, 160, 5.2, color, 2.2);
        text(c, LEADS[k], x - 6, y + 6, 17, { weight: 600, color });
      }
      c.globalAlpha = a * grow;
      arrow(c, 618, 415, 676, 415, { color: ink.pop, width: 4, head: 13 });
      c.globalAlpha = 1;
    }
    // 2. layers begin to learn
    a = fade(t, 5.6, 10.4, 0.5);
    if (a) {
      c.globalAlpha = a;
      heading(c, 'ProFine fine-tunes the pretrained encoder in stages', 'Macro-F1 on new people in driving (CL-Drive)', 1);
      const n = 2 * ease(part(t, 6.6, 7.4)) + 10 * ease(part(t, 8, 9.2)), score = 0.578 + (0.704 - 0.578) * ease(part(t, 6.6, 7.4)) + (0.768 - 0.704) * ease(part(t, 8, 9.2));
      for (let k = 0; k < 12; k++) {
        const y = 600 - k * 33, on = clamp(n - (11 - k));
        box(c, 96, y - 24, 420, 25, 8, { fill: mixColor(on, k) });
        if (on > 0.5) { const u = (time * 0.5 + k * 0.083) % 1; c.fillStyle = see(ink.bg, 0.75); c.beginPath(); c.arc(110 + u * 392, y - 11.5, 4, 0, 7); c.fill(); }
      }
      text(c, score.toFixed(3), 660, 440, 150, { weight: 700, color: ink.pop, space: -0.04 });
      text(c, n < 0.5 ? 'encoder frozen' : n < 2.5 ? 'top 2 of 12 layers learn' : 'all 12 layers learn', 668, 500, 30, { weight: 500 });
      c.globalAlpha = 1;
    }
    // 3. against training from scratch
    a = fade(t, 10.4, END, 0.5);
    if (a) {
      c.globalAlpha = a;
      heading(c, 'Higher macro-F1 than training from scratch', 'Tested on people who were not in the training data', 1);
      [['Driving', 0.607, 0.768], ['Multitasking', 0.514, 0.626]].forEach(([name, low, high], i) => {
        const y = 250 + i * 200, u = ease(part(t, 10.9 + i * 0.3, 12 + i * 0.3)), W = 760;
        text(c, name, 60, y + 62, 30, { weight: 600 });
        box(c, 300, y, W * low * u, 48, 10, { fill: ink.base }); text(c, `${low}`, 300 + W * low * u + 16, y + 35, 30, { weight: 600, color: ink.base }); text(c, 'best model from scratch', 318, y + 32, 21, { color: ink.bg, alpha: ease(part(t, 11.8, 12.2)) });
        box(c, 300, y + 60, W * high * u, 66, 12, { fill: ink.pop }); text(c, `${high}`, 300 + W * high * u + 16, y + 107, 42, { weight: 700, color: ink.pop }); text(c, 'CogAdapt', 318, y + 102, 26, { weight: 700, color: ink.bg, alpha: ease(part(t, 11.8, 12.2)) });
      });
      c.globalAlpha = 1;
    }
  }, { still: 3.4, from: 0.6 });
});
// Colour of layer k (0 is the lowest): grey while frozen, stronger where the learning rate is higher
const mixColor = (on, k) => blend(blend(ink.raised, ink.base, 0.26), ink.pop, on * [0.42, 0.66, 1][Math.floor(k / 4)]);

// ---- the monitor ----
const PEOPLE = [
  { file: '/data/cogadapt/ptbxl-1166.758eb396.bin', label: 'Woman, 50' }, { file: '/data/cogadapt/ptbxl-8254.34a3cada.bin', label: 'Woman, 60' }, { file: '/data/cogadapt/ptbxl-5395.b42268ed.bin', label: 'Man, 58' },
  { file: '/data/cogadapt/ptbxl-13349.1dfb490a.bin', label: 'Woman, 34' }, { file: '/data/cogadapt/ptbxl-17661.5568e624.bin', label: 'Man, 19' }, { file: '/data/cogadapt/ptbxl-687.48b8162b.bin', label: 'Woman, 77' }];
let person = null, bridge = true;
const monitor = stage($('#monitor'), (c, t, small) => {
  const CW = 280, CH = small ? 150 : 196, mm = 5.6, SPAN = 2.5 * RATE, page = Math.floor(t / 2.5), head = (t % 2.5) / 2.5, down = small ? 6 : 3, W = small ? 560 : 1120, H = CH * down;
  grid(c, 0, 0, W, H, mm);
  if (!person) return;
  for (let k = 0; k < 12; k++) {
    const x = Math.floor(k / down) * CW, y = (k % down) * CH, zero = y + CH * 0.57, kind = GIVEN.has(k) ? 'given' : k > 6 ? 'predicted' : 'computed', color = kind == 'given' ? ink.c1 : kind == 'predicted' ? ink.pop : ink.ink;
    c.save();
    c.beginPath(); c.rect(x + 1, y + 1, CW - 2, CH - 2); c.clip();
    // Like on a hospital screen, the new sweep writes over the last one
    for (const [n, from, to] of [[page, 0, head], [page - 1, head + 0.035, 1]]) {
      if (to <= from || n < 0) continue;
      const a = ((n % 4) + 4) % 4 * SPAN;
      c.save();
      c.beginPath(); c.rect(x + from * CW, y, (to - from) * CW, CH); c.clip();
      const fits = Math.min(1, CH * 0.44 / person.high[k]);
      if (k > 6) trace(c, person.real[k], a, a + SPAN, x, zero, CW, 50 * fits, ink.dim, 1.7);
      if (kind == 'given' || bridge) trace(c, person.made[k], a, a + SPAN, x, zero, CW, 50 * fits, color, 2.1);
      else { c.beginPath(); c.moveTo(x, zero); c.lineTo(x + CW, zero); c.strokeStyle = color; c.lineWidth = 2.1; c.stroke(); if (k < 7) trace(c, person.real[k], a, a + SPAN, x, zero, CW, 50 * fits, ink.dim, 1.7); }
      c.restore();
    }
    c.restore();
    const wide = text(c, LEADS[k], x + 12, y + 26, 18, { weight: 700, color });
    text(c, bridge || kind == 'given' ? kind : 'zeros', x + 18 + wide, y + 26, 14.5, { color: ink.dim });
  }
  c.strokeStyle = ink.line; c.lineWidth = 1.5; c.beginPath();
  for (let i = 1; i < W / CW; i++) { c.moveTo(i * CW, 0); c.lineTo(i * CW, H); }
  for (let j = 1; j < down; j++) { c.moveTo(0, j * CH); c.lineTo(W, j * CH); }
  c.stroke();
}, { still: 2.49, from: 2.5, narrow: [560, 900] });
async function show(i) {
  const r = await rows(PEOPLE[i].file, 13), real = twelve(r, r.slice(3, 8)), made = twelve(r, r.slice(8, 13));
  person = { real, made, high: real.map((s, k) => 50 * Math.max(...s.map(Math.abs), ...made[k].map(Math.abs))) };
  monitor.paint();
}
const LOOKS = [[0.9, 0.22, 0.24], [0.6, 0.16, 0.18], [0.5, 0.2, 0.17], [1.1, 0.14, 0.15], [1.3, 0.25, 0.15], [0.55, 0.2, 0.17]];
strip($('#people'), PEOPLE.map((p, i) => ({
  label: p.label, high: 96,
  draw(c, w, h) {                 // small drawing of a heartbeat; the real trace is in the monitor
    c.beginPath();
    for (let x = 0; x <= w; x++) {
      const [peak, wave, beat] = LOOKS[i], u = ((x / w) * (beat * 16)) % 1, bump = (m, s) => Math.exp(-(((u - m) / s) ** 2));
      c.lineTo(x, h * 0.68 - h * (0.42 * peak * bump(0.4, 0.018) - 0.1 * bump(0.44, 0.016) + wave * bump(0.66, 0.06) + 0.05 * bump(0.27, 0.03)));
    }
    c.strokeStyle = ink.pop; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
  },
})), show);
new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); show(0); } }, { rootMargin: '400px' }).observe($('#monitor'));
seg($('#bridge'), (v) => {
  bridge = v == 'on';
  const [clare, drive] = bridge ? [0.527, 0.578] : [0.38, 0.519];
  meter($('#b-clare'), clare); meter($('#b-drive'), drive);
  $('#b-read').innerHTML = bridge ? 'With LeadBridge in front of the frozen encoder, macro-F1 on new people is <b>0.527</b> in multitasking and <b>0.578</b> in driving.' : 'With zeros in place of the missing leads, macro-F1 falls to <b>0.380</b> in multitasking and <b>0.519</b> in driving.';
  monitor.paint();
});

// ---- the encoder ----
let depth = 2, level = 12;
const DEPTH = [0, 2, 12];
const encoder = stage($('#stack'), (c, t) => {
  level += (DEPTH[depth] - level) * (calm.matches ? 1 : 0.12);
  text(c, 'Answer', 170, 20, 16, { weight: 600, align: 'center' });
  for (let k = 0; k < 12; k++) {
    const y = 356 - k * 27.4, on = clamp(level - (11 - k));
    box(c, 40, y - 21, 260, 22, 7, { fill: mixColor(on, k) });
    if (on > 0.5) { const u = (t * 0.45 + k * 0.09) % 1; c.fillStyle = see(ink.bg, 0.8); c.beginPath(); c.arc(50 + u * 240, y - 10, 3.2, 0, 7); c.fill(); }
    if (on < 0.5) text(c, 'frozen', 170, y - 5, 12.5, { align: 'center', color: ink.dim, alpha: 1 - 2 * on });
  }
  text(c, '12 leads', 170, 388, 16, { weight: 600, align: 'center' });
});
const climb = () => lines($('#climb'), {
  x: { at: [0, 1, 2], labels: ['None', 'Top 2', 'All 12'] }, y: [0.5, 0.8, 0.1], digits: 1, yName: 'macro-F1, new people', xName: 'layers that learn', left: 40, inset: 34, right: 6,
  lines: [{ name: 'Driving', color: ink.pop, values: [0.578, 0.704, 0.768], dx: 24, dy: -15 }, { name: 'Multitasking', color: ink.accent, values: [0.527, 0.557, 0.626], dx: 24, dy: 52 }],
});
let point = climb();
point(2);
themed.push(() => { point = climb(); point(depth); });
const SCORES = [[0.527, 0.578], [0.557, 0.704], [0.626, 0.768]];
stops($('#depth'), (i) => {
  depth = i;
  point(i);
  const [clare, drive] = SCORES[i].map((v) => v.toFixed(3));
  meter($('#p-clare'), +clare); meter($('#p-drive'), +drive);
  const who = ['With a <b>frozen</b> encoder', 'With the <b>top 2 layers</b> learning', 'With <b>all 12 layers</b> learning'][i];
  const end = i ? 'ECG-LightCNN, the best model trained from scratch, has 0.514 and 0.607.' : 'In driving, that is below the 0.607 of ECG-LightCNN, the best model trained from scratch.';
  $('#p-read').innerHTML = `${who}, macro-F1 on new people is <b>${clare}</b> in multitasking and <b>${drive}</b> in driving. ${end}`;
  if (calm.matches) encoder.paint();
});

// ---- the walk-through ----
rows('/data/cogadapt/clare.c58ddabc.bin', 8).then((r) => {
  const all = twelve(r, r.slice(3)), LONG = r[0].length, three = [0, 1, 6];
  const TOP = [150, 270, 390];
  const spots = [[258, 150], [402, 150], [262, 404], [352, 262]];
  player($('#walk'), (c, k, u, t) => {
    if (k == 0) {                                     // chest with electrodes, traces that run out of it
      const half = (s) => { const x = (v) => 330 + s * v; c.lineTo(x(34), 30); c.bezierCurveTo(x(34), 84, x(60), 86, x(112), 102); c.bezierCurveTo(x(172), 118, x(184), 150, x(190), 212); c.bezierCurveTo(x(196), 290, x(206), 370, x(212), 452); c.lineTo(x(156), 452); c.bezierCurveTo(x(150), 380, x(142), 300, x(132), 236); c.bezierCurveTo(x(124), 320, x(112), 380, x(116), 452); };
      c.lineJoin = 'round'; c.lineWidth = 3;
      for (const s of [-1, 1]) { c.beginPath(); c.moveTo(330, 30); half(s); c.lineTo(330, 452); c.closePath(); c.fillStyle = ink.panel; c.fill(); c.beginPath(); half(s); c.strokeStyle = ink.dim; c.stroke(); }
      const beat = 1 + 0.12 * Math.exp(-((((t % 0.95) - 0.12) / 0.09) ** 2));
      c.save(); c.translate(346, 214); c.scale(beat, beat); c.beginPath(); c.moveTo(0, 30); c.bezierCurveTo(-46, -4, -30, -40, 0, -18); c.bezierCurveTo(30, -40, 46, -4, 0, 30); c.fillStyle = ink.pop; c.fill(); c.restore();
      spots.forEach(([x, y], i) => { const on = ease(part(t, 0.2 + i * 0.2, 0.6 + i * 0.2)); c.globalAlpha = on; c.beginPath(); c.arc(x, y, 13, 0, 7); c.fillStyle = ink.raised; c.fill(); c.strokeStyle = ink.c1; c.lineWidth = 5; c.stroke(); c.globalAlpha = 1; });
      three.forEach((l, i) => {
        const y = TOP[i], shown = clamp((t - 0.9 - i * 0.15) / 3);
        text(c, LEADS[l], 598, y + 7, 22, { weight: 700, color: ink.c1 });
        c.save(); c.beginPath(); c.rect(640, y - 80, 430 * shown, 160); c.clip(); trace(c, all[l], 0, LONG, 640, y, 430, 11, ink.c1, 2.4); c.restore();
      });
    }
    if (k == 1) {                                     // a window slides over the signal
      const slide = 90 + 560 * ease(part(t, 0.8, 3.6));
      three.forEach((l, i) => { const y = TOP[i]; text(c, LEADS[l], 44, y + 7, 22, { weight: 700, color: ink.c1 }); for (const n of [0, 1]) trace(c, all[l], 0, LONG, 90 + n * 490, y, 490, 11, see(ink.c1, 0.4), 2); });
      box(c, slide, 66, 380, 396, 14, { fill: see(ink.pop, 0.07), stroke: ink.pop, width: 3 });
      text(c, '5 seconds', slide + 190, 56, 20, { weight: 700, color: ink.pop, align: 'center' });
      c.save(); c.beginPath(); c.rect(slide, 66, 380, 396); c.clip(); three.forEach((l, i) => { for (const n of [0, 1]) trace(c, all[l], 0, LONG, 90 + n * 490, TOP[i], 490, 11, ink.c1, 2.8); }); c.restore();
    }
    if (k == 2) {                                     // three leads into twelve
      three.forEach((l, i) => { const y = TOP[i]; text(c, LEADS[l], 40, y + 7, 22, { weight: 700, color: ink.c1 }); trace(c, all[l], 0, LONG * 0.55, 84, y, 230, 9, ink.c1, 2.4); c.beginPath(); c.moveTo(326, y); c.bezierCurveTo(360, y, 356, 270, 384, 270); c.strokeStyle = see(ink.c1, 0.6); c.lineWidth = 3; c.stroke(); });
      box(c, 386, 206, 164, 128, 18, { fill: ink.tint, stroke: ink.pop, width: 3 });
      text(c, 'Lead', 468, 262, 30, { weight: 700, color: ink.pop, align: 'center' }); text(c, 'Bridge', 468, 296, 30, { weight: 700, align: 'center' });
      arrow(c, 558, 270, 606, 270, { color: ink.pop, width: 4, head: 12 });
      for (let l = 0; l < 12; l++) {
        const x = 636 + Math.floor(l / 6) * 236, y = 66 + (l % 6) * 74, on = ease(part(t, 0.4 + l * 0.26, 0.9 + l * 0.26)), color = GIVEN.has(l) ? ink.c1 : l > 6 ? ink.pop : ink.ink;
        c.globalAlpha = on;
        text(c, LEADS[l], x, y + 6, 17, { weight: 600, color });
        trace(c, all[l], 0, LONG * 0.42 * on, x + 42, y, 158 * on, 4.6, color, 2);
        c.globalAlpha = 1;
      }
    }
    if (k == 3) {                                     // twelve leads go up through twelve layers
      for (let l = 0; l < 12; l++) trace(c, all[l], 0, LONG * 0.4, 60, 52 + l * 34, 220, 3.4, GIVEN.has(l) ? ink.c1 : l > 6 ? ink.pop : ink.ink, 1.7);
      arrow(c, 300, 240, 352, 240, { width: 4, head: 12 });
      for (let l = 0; l < 12; l++) { const x = 380 + l * 44, on = ease(part(t, 0.4 + l * 0.3, 0.8 + l * 0.3)); box(c, x, 92, 32, 300, 9, { fill: mixColor(on, l) }); }
      text(c, 'ECG-FM encoder, 12 layers', 380, 72, 20, { weight: 700 });
      const done = ease(part(t, 4, 4.8));
      c.globalAlpha = done; arrow(c, 918, 240, 966, 240, { width: 4, head: 12 });
      for (let i = 0; i < 9; i++) box(c, 988, 104 + i * 31, 60, 22, 5, { fill: see(ink.pop, 0.25 + 0.7 * Math.abs(Math.sin(i * 2.3))) });
      text(c, 'features', 1018, 408, 18, { align: 'center', color: ink.dim }); c.globalAlpha = 1;
    }
    if (k == 4) {                                     // two answers
      for (let i = 0; i < 9; i++) box(c, 130, 104 + i * 31, 60, 22, 5, { fill: see(ink.pop, 0.25 + 0.7 * Math.abs(Math.sin(i * 2.3))) });
      text(c, 'features', 160, 408, 18, { align: 'center', color: ink.dim });
      arrow(c, 222, 240, 300, 240, { width: 4, head: 12 });
      box(c, 326, 182, 220, 116, 16, { fill: ink.tint, stroke: ink.pop, width: 3 }); text(c, 'Classifier', 436, 249, 28, { weight: 700, align: 'center' });
      const on = ease(part(t, 0.7, 1.3));
      c.globalAlpha = on; arrow(c, 560, 222, 668, 150, { width: 4, head: 12 }); arrow(c, 560, 258, 668, 330, { width: 4, head: 12 });
      for (const [y, name, note, main] of [[84, 'Low load', 'rated 1 to 4', false], [268, 'High load', 'rated 5 to 9', true]]) {
        box(c, 692, y, 316, 124, 20, { fill: main ? ink.pop : ink.raised, stroke: main ? ink.pop : ink.dim, width: 2.5 });
        text(c, name, 850, y + 60, 34, { weight: 700, align: 'center', color: main ? ink.bg : ink.ink }); text(c, note, 850, y + 93, 20, { align: 'center', color: main ? ink.bg : ink.dim });
      }
      c.globalAlpha = 1;
    }
  });
});
