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

// TARIPlay: moving picture, recordings with areas and taps, gestures, walk-through, correlations
const TALL = 2316 / 1080, WHITE = '#ffffff', NIGHT = '#14161a';       // height of the phone screen in widths; colours on top of a recording
const all = load('/data/tariplay/areas.2ca4b92c.json');
const plain = () => { for (const k in ink) ink[k] = ink[k].replace(/^#(\w)(\w)(\w)$/, '#$1$1$2$2$3$3'); };     // blend() needs six digits
plain();
themed.unshift(plain);
const video = () => make('video', { muted: true, playsInline: true, loop: true, preload: 'auto' });

// ---- areas and taps ----
// Rectangle of an area at second t as shares of the screen: left, top, right, bottom
function rect(a, t) {
  const last = a.r.length / 4 - 1, k = clamp((t - a.a) * 10, 0, last), i = Math.floor(k), j = Math.min(last, i + 1);
  return [0, 1, 2, 3].map((m) => mix(a.r[4 * i + m], a.r[4 * j + m], k - i) / (m % 2 ? 2316 : 1080));
}
const live = (areas, t) => areas.filter((a) => t >= a.a && t <= a.b);
const share = (r) => Math.max(0, r[2] - r[0]) * Math.max(0, r[3] - r[1]);
const holds = (r, [x, y]) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
const within = (r, [u, v]) => [mix(r[0], r[2], 0.04 + 0.92 * u), mix(r[1], r[3], 0.04 + 0.92 * v)];
const common = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];

// A phone whose screen is w wide; show(x, y, w, h) draws on the screen
function phone(c, x, y, w, show) {
  const h = w * TALL, e = w * 0.034, r = w * 0.1;
  box(c, x - e, y - e, w + 2 * e, h + 2 * e, r + e, { fill: blend(ink.ink, ink.bg, 0.08) });
  c.save();
  c.beginPath(); c.roundRect(x, y, w, h, r); c.clip();
  c.fillStyle = '#000000'; c.fillRect(x, y, w, h);
  show(x, y, w, h);
  c.restore();
}
const film = (c, v, x, y, w, h) => { if (v.readyState > 1 || (v.complete && v.naturalWidth)) c.drawImage(v, x, y, w, h); };
// An area on the screen with its number, or only its outline
function mark(c, r, n, x, y, w, h, { ghost, alpha = 1, color = ink.pop } = {}) {
  const at = [x + r[0] * w, y + r[1] * h, (r[2] - r[0]) * w, (r[3] - r[1]) * h], s = w / 232;
  c.save();
  c.globalAlpha *= alpha;
  box(c, ...at, 5 * s, ghost ? { stroke: WHITE, width: 2.2 * s, dash: [8 * s, 6 * s] } : { fill: see(color, 0.3), stroke: color, width: 3.5 * s });
  if (n) { box(c, at[0], at[1], 27 * s, 27 * s, 5 * s, { fill: color }); text(c, `${n}`, at[0] + 13.5 * s, at[1] + 20 * s, 18 * s, { weight: 700, align: 'center', color: ink.bg }); }
  c.restore();
}
// A tap: a ring that grows around a dot; a cross in the dot says that it fell beside the open areas
function touch(c, x, y, age, hit, { color = WHITE, s = 1, stay } = {}) {
  if (age < 0 || (age > 1.5 && !stay)) return;
  const u = part(age, 0, 0.7), d = 5 * s;
  c.save();
  c.globalAlpha *= stay ? 1 : 1 - ease(part(age, 1, 1.5));
  c.beginPath(); c.arc(x, y, (11 + 24 * ease(u)) * s, 0, 7); c.strokeStyle = see(color, 1 - u); c.lineWidth = 4 * s; c.stroke();
  c.beginPath(); c.arc(x, y, 11 * s, 0, 7); c.fillStyle = color; c.fill(); c.strokeStyle = color == WHITE ? NIGHT : WHITE; c.lineWidth = 2.5 * s; c.stroke();
  if (!hit) { c.beginPath(); c.moveTo(x - d, y - d); c.lineTo(x + d, y + d); c.moveTo(x + d, y - d); c.lineTo(x - d, y + d); c.strokeStyle = NIGHT; c.stroke(); }
  c.restore();
}
// Areas over time: a band is thicker where its area covers more of the screen and is filled up to second t
function bands(c, areas, long, t, x, y, w, h, size = 16) {
  const X = (s) => x + (clamp(s, 0, long) / long) * w, row = Math.min(h / areas.length, 84);
  areas.forEach((a, i) => {
    const mid = y + row * (i + 0.5), from = Math.max(0, a.a), to = Math.min(long, a.b), on = t >= a.a && t <= a.b;
    const half = (s) => Math.max(2.5, (0.6 * row * [-0.3, -0.15, 0, 0.15, 0.3].reduce((sum, d) => sum + share(rect(a, s + d)), 0)) / 5);
    const s = Array.from({ length: 61 }, (_, k) => mix(from, to, k / 60)), edge = s.map(half);
    c.save();
    c.beginPath();
    s.forEach((v, k) => c.lineTo(X(v), mid - edge[k]));
    for (let k = 60; k >= 0; k--) c.lineTo(X(s[k]), mid + edge[k]);
    c.closePath();
    c.fillStyle = see(ink.pop, 0.28); c.fill();
    c.clip();
    c.fillStyle = ink.pop; c.fillRect(x, mid - row, X(t) - x, 2 * row);
    c.restore();
    text(c, `${i + 1}`, X(from) - 9, mid + size * 0.36, size, { weight: 700, align: 'right', color: on ? ink.pop : ink.dim });
  });
}
const dots = (c, taps, t, X, y, color, r = 4.6) => taps.forEach((k) => {
  if (k.t > t) return;
  c.beginPath(); c.arc(X(k.t), y, r, 0, 7);
  if (k.hit) { c.fillStyle = color; c.fill(); } else { c.strokeStyle = color; c.lineWidth = 1.8; c.stroke(); }
});
const rows = (c, lines, x, y, size, step, options) => lines.forEach((l, i) => text(c, l, x, y + i * step, size, options));

// ---- moving picture beside the title ----
all.then((places) => {
  const clip = video(), still = make('img', { src: '/data/tariplay/teaser.2abba61f.webp', alt: '' }), END = 16.5, TURN = 5.2, RESULT = 10.9;
  // The clip starts one second into the recording of the table
  const areas = places.table.areas.slice(0, 3).map((a) => ({ ...a, a: a.a - 1, b: a.b - 1 }));
  const wild = [[0.2, 0.2], [0.74, 0.6], [0.42, 0.31], [0.84, 0.93], [0.52, 0.5], [0.13, 0.74], [0.68, 0.16], [0.3, 0.6], [0.88, 0.3], [0.16, 0.95], [0.6, 0.8], [0.1, 0.4]]
    .map((p, i) => ({ t: 0.5 + i * 0.36, p })).map((k) => ({ ...k, hit: live(areas, k.t).some((a) => holds(rect(a, k.t), k.p)) }));
  const ours = [[0.7, 0.2], [0.25, 0.6], [0.55, 0.45], [0.85, 0.75], [0.4, 0.25], [0.65, 0.85], [0.2, 0.3], [0.8, 0.5], [0.45, 0.7], [0.3, 0.45], [0.6, 0.6]].map((p, i) => {
    const t = TURN + 0.5 + i * 0.46, r = live(areas, t).at(-1);
    return { t, hit: true, p: within(rect(r, t), p) };
  });
  let drawn = 0, blocked = false;
  const begin = () => { clip.src = '/data/tariplay/teaser.f2888b69.mp4'; };
  if (!calm.matches) document.readyState == 'complete' ? begin() : addEventListener('load', begin);
  clip.ontimeupdate = () => { if (performance.now() - drawn > 400) clip.pause(); };
  const show = teaser((c, time, small) => {
    const t = time % END, ready = clip.readyState > 1;
    drawn = performance.now();
    if (ready && t < RESULT) {                                         // the clip follows the time of the drawing
      if (clip.paused && !blocked) clip.play().catch((e) => { blocked = e.name == 'NotAllowedError'; });
      if (Math.abs(clip.currentTime - t) > (blocked ? 0.15 : 0.5) && !clip.seeking) clip.currentTime = t;
    } else if (ready) clip.pause();
    const now = ready ? clip.currentTime : 4.2 + 2 * calm.matches;     // second of the still picture in the clip
    let x = small ? 36 : 40;
    const top = small ? 58 : 54;
    x += text(c, 'T', x, top, 25, { weight: 700 }); x += text(c, 'AR', x, top, 25, { weight: 700, color: ink.pop }); x += text(c, 'IPlay', x, top, 25, { weight: 700 });
    text(c, 'ICSE 2026', x + 12, top, 21, { color: ink.dim });
    const [L, big, low, W] = small ? [36, 54, 29, 262] : [48, 80, 29, 340], [px, py] = small ? [462, 40] : [804, 44];
    let a = Math.min(1, fade(t, -0.6, RESULT, 0.5));
    if (a) {
      const second = ease(part(t, TURN - 0.25, TURN + 0.35));
      c.globalAlpha = a;
      phone(c, px, py, W, (x, y, w, h) => {
        film(c, still, x, y, w, h); if (ready) film(c, clip, x, y, w, h);
        c.globalAlpha = a * second;
        live(areas, now).forEach((k) => mark(c, rect(k, now), areas.indexOf(k) + 1, x, y, w, h));
        c.globalAlpha = a * (1 - second);
        for (const k of wild) touch(c, x + k.p[0] * w, y + k.p[1] * h, t - k.t, k.hit, { stay: true, s: 1.15 });
        c.globalAlpha = a;
        for (const k of ours) touch(c, x + k.p[0] * w, y + k.p[1] * h, t - k.t, true, { color: ink.pop, s: 1.15 });
      });
      const y = small ? 224 : 246;
      c.globalAlpha = a * (1 - second);
      rows(c, ['Random input', 'misses surfaces'], L, y, big, big * 1.12, { weight: 700, space: -0.03 });
      rows(c, small ? ['Monkey, Android\'s tool', 'for random input, does', 'not know where the', 'table is'] : ['Monkey, Android\'s tool for random input,', 'does not know where the table is'], L, y + big * 1.12 + 56, low, low * 1.36, { color: ink.dim });
      c.globalAlpha = a * second;
      rows(c, ['TARIPlay taps', 'stable surfaces'], L, y, big, big * 1.12, { weight: 700, space: -0.03, color: ink.ink });
      rows(c, small ? ['It finds where and', 'when each surface', 'can be touched.'] : ['It finds where and when each surface', 'can be touched.'], L, y + big * 1.12 + 56, low, low * 1.36, { color: ink.dim });
      const g = small ? [66, 660, 640, 84] : [78, 486, 640, 118], X = (s) => g[0] + (s / RESULT) * g[2];
      bands(c, areas, RESULT, now, ...g, 20);
      dots(c, ours, now, X, g[1] + g[3] + 22, ink.pop, 6);
      box(c, X(now) - 1.5, g[1] - 8, 3, g[3] + 44, 1.5, { fill: ink.ink });
    }
    a = fade(t, RESULT, END, 0.5);
    if (a) {
      c.globalAlpha = a;
      const wide = small ? 500 : 830, k = small ? 0.72 : 1, y = small ? 170 : 178;
      if (small) rows(c, ['Higher branch', 'coverage of AR code'], L, y, 58, 64, { weight: 700, space: -0.03 }); else text(c, 'Higher branch coverage of AR code', L, y, 62, { weight: 700, space: -0.03 });
      text(c, 'Mean over four apps and nine recordings', L, y + (small ? 116 : 48), 28, { color: ink.dim });
      [['Enhanced Monkey', 41.98, 74, 27, 42, ink.base], ['TARIPlay', 55.8, 112, 38, 78, ink.pop]].forEach(([name, value, high, own, number, color], i) => {
        const u = ease(part(t, RESULT + 0.5 + i * 0.35, RESULT + 1.7 + i * 0.35)), top = (small ? 350 : 286) + i * 96, long = (wide * value * u) / 60;
        box(c, L, top, long, high, 14, { fill: color });
        c.save(); c.beginPath(); c.rect(L, top, long, high); c.clip(); text(c, name, L + 24, top + high / 2 + own * 0.35, own, { weight: 700, color: ink.bg }); c.restore();
        text(c, `${(value * u).toFixed(2)}%`, L + long + 20, top + high / 2 + number * k * 0.36, number * k, { weight: 700, color, space: -0.03 });
      });
      const last = ease(part(t, RESULT + 2.1, RESULT + 2.7)), y2 = small ? 640 : 580;
      c.globalAlpha = a * last;
      const w = text(c, '198 input events', L, y2, 32, { weight: 700 });
      text(c, 'per run instead of 2,182', L + w + 12, y2, 32, { color: ink.dim });
    }
    c.globalAlpha = 1;
  }, { still: 8.1, from: 0.4, narrow: [760, 800] });
  still.decode().then(() => show.paint()).catch(() => {});
});

// ---- the recordings ----
const PLACES = [['table', '/data/tariplay/table.ed32b47f.mp4', '/data/tariplay/table.ea71d619.webp'], ['corner', '/data/tariplay/corner.87f47f6c.mp4', '/data/tariplay/corner.138e31e2.webp'], ['lounge', '/data/tariplay/lounge.778b0477.mp4', '/data/tariplay/lounge.9f509c86.webp'],
  ['hallway', '/data/tariplay/hallway.74aa88b3.mp4', '/data/tariplay/hallway.728733a3.webp'], ['terrace', '/data/tariplay/terrace.2b52b3d6.mp4', '/data/tariplay/terrace.31c3fa9e.webp'], ['garden', '/data/tariplay/garden.43b6a89b.mp4', '/data/tariplay/garden.97285c76.webp']];
const NAMES = ['Study table', 'Corner', 'Lounge', 'Hallway', 'Terrace', 'Garden'], PHONES = [14, 274], WIDE = 232, EDGE = 9;
const reel = video(), go = $('#go'), at = $('#at');
let place = null, taps = { wild: [], ours: [], mine: [] }, who = 'wild', before = 0, wanted = !calm.matches, near = false, finger = null, told = '';
// Random taps over the whole screen, and as many moments for TARIPlay, which taps only while an area is open
function draw() {
  const wild = [], ours = [], dice = () => [Math.random(), Math.random()];
  for (let t = 0.6; t < place.long; t += 0.45) {
    const open = live(place.areas, t).map((a) => rect(a, t)), p = dice();
    wild.push({ t, p, hit: open.some((r) => holds(r, p)) });
    if (!open.length) continue;
    const q = within(open[Math.floor(Math.random() * open.length)], dice());
    ours.push({ t, p: q, hit: open.some((r) => holds(r, q)) });
  }
  taps = { wild, ours, mine: [] };
}
function tell(t) {
  const left = taps[who].filter((k) => k.t <= t), hits = left.filter((k) => k.hit).length, right = taps.ours.filter((k) => k.t <= t), good = right.filter((k) => k.hit).length, open = live(place.areas, t).length;
  const now = [place.label, who, left.length, hits, right.length, !open].join();
  if (now == told) return;
  told = now;
  const rate = (a, b) => (b ? (100 * a) / b : 0), wait = open ? '' : ' No area is open at this moment, so TARIPlay waits.';
  $('#m-wild span').textContent = who == 'wild' ? 'Random taps in an open area' : 'Your taps in an open area';
  meter($('#m-wild'), rate(hits, left.length), { max: 100, digits: 0, unit: '%' });
  meter($('#m-ours'), rate(good, right.length), { max: 100, digits: 0, unit: '%' });
  $('#said').innerHTML = (who == 'mine' && !left.length ? 'Tap the left phone where you see a surface.' : `<b>${hits} of ${left.length}</b> ${who == 'wild' ? 'random taps' : 'of your taps'} landed in an open area. TARIPlay sent <b>${right.length}</b>${right.length ? `, and ${good == right.length ? 'all' : good} landed in one` : ''}.`) + wait;
}
const pair = stage($('#pair'), (c) => {
  const t = reel.currentTime;
  if (place && t < before - 0.6) draw();                               // the recording starts again, with new taps
  before = t;
  PHONES.forEach((left, k) => phone(c, left, EDGE, WIDE, (x, y, w, h) => {
    film(c, reel, x, y, w, h);
    if (!place) return;
    if (k || who == 'wild') for (const a of live(place.areas, t)) mark(c, rect(a, t), k && place.areas.indexOf(a) + 1, x, y, w, h, { ghost: !k });
    for (const p of taps[k ? 'ours' : who]) touch(c, x + p.p[0] * w, y + p.p[1] * h, t - p.t, p.hit, { color: k ? ink.pop : WHITE });
    if (k || who == 'wild') return;
    if (!taps.mine.length) { box(c, x + 34, y + h - 58, w - 68, 38, 19, { fill: see(NIGHT, 0.82) }); text(c, 'Tap a surface', x + w / 2, y + h - 33, 19, { weight: 600, align: 'center', color: WHITE }); }
    if (finger) { const [a, b] = [x + finger[0] * w, y + finger[1] * h]; c.strokeStyle = WHITE; c.lineWidth = 3; c.beginPath(); c.arc(a, b, 15, 0, 7); c.moveTo(a - 24, b); c.lineTo(a + 24, b); c.moveTo(a, b - 24); c.lineTo(a, b + 24); c.stroke(); }
  }));
  if (place) tell(t);
});
const LEFT = 32, TIGHT = matchMedia('(max-width:40rem)').matches, UNITS = TIGHT ? [340, 440] : [560, 500];
const chart = stage($('#chart'), (c) => {
  if (!place) return;
  const [W, H] = UNITS, t = reel.currentTime, w = W - LEFT - 16, X = (s) => LEFT + (s / place.long) * w, low = H - 158;
  for (let s = 0; s <= place.long; s += 5) { box(c, X(s) - 0.6, 36, 1.2, H - 66, 0, { fill: ink.line }); text(c, s ? `${s}` : '0 s', X(s), H - 8, 15, { align: s ? 'center' : 'left', color: ink.dim }); }
  bands(c, place.areas, place.long, t, LEFT, 42, w, low - 56);
  box(c, 0, low, W, 1.4, 0, { fill: ink.line });
  [[who == 'wild' ? 'Random taps' : 'Your taps', taps[who], ink.base], ['TARIPlay', taps.ours, ink.pop]].forEach(([name, list, color], i) => {
    text(c, name, LEFT, low + 27 + i * 56, 15, { weight: 600, color });
    dots(c, list, t, X, low + 45 + i * 56, color, TIGHT ? 3.4 : 4.6);
  });
  box(c, X(t) - 1.25, 26, 2.5, H - 56, 1, { fill: ink.ink });
  const pill = clamp(X(t), 32, W - 32);
  box(c, pill - 32, 2, 64, 26, 13, { fill: ink.ink }); text(c, `${t.toFixed(1)} s`, pill, 20.5, 15, { weight: 600, align: 'center', color: ink.bg });
  at.value = (1000 * t) / place.long;
  at.style.setProperty('--p', at.value / 10 + '%');
}, { narrow: UNITS });
const paint = () => { pair.paint(); chart.paint(); };
const drive = () => {
  go.innerHTML = wanted ? PAUSE : PLAY; go.ariaLabel = wanted ? 'Pause' : 'Play';
  pair.on = chart.on = wanted;
  if (wanted && near) reel.play().catch((e) => { if (e.name == 'NotAllowedError') { wanted = false; drive(); } }); else reel.pause();
};
const seek = (s) => { if (place) { before = reel.currentTime = clamp(s, 0, place.long - 0.1); paint(); } };
reel.onseeked = reel.onloadeddata = paint;
go.onclick = () => { wanted = !wanted; drive(); };
at.oninput = () => seek((at.value / 1000) * place.long);
$('#chart').onpointerdown = $('#chart').onpointermove = (e) => {
  if (e.type == 'pointerdown') e.currentTarget.setPointerCapture(e.pointerId); else if (!e.buttons) return;
  const r = e.currentTarget.getBoundingClientRect(), W = UNITS[0];
  if (place) seek(((((e.clientX - r.left) / r.width) * W - LEFT) / (W - LEFT - 16)) * place.long);
};
// Taps of the visitor on the left phone
const mine = (p) => {
  if (!place || p.some((v) => v < 0 || v > 1)) return;
  if (who != 'mine') chosen.set('mine');
  const t = reel.currentTime;
  taps.mine.push({ t, p, hit: live(place.areas, t).some((a) => holds(rect(a, t), p)) });
  paint();
};
const chosen = seg($('#who'), (v) => { who = v; finger = null; if (place) paint(); });
$('#pair').onpointerdown = (e) => { const r = $('#pair canvas').getBoundingClientRect(), s = 520 / r.width; finger = null; mine([((e.clientX - r.left) * s - PHONES[0]) / WIDE, ((e.clientY - r.top) * s - EDGE) / (WIDE * TALL)]); };
$('#pair').onkeydown = (e) => {
  const step = { ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] }[e.key];
  if (!step && e.key != 'Enter') return;
  e.preventDefault();
  if (who != 'mine') chosen.set('mine');
  finger ||= [0.5, 0.6];
  if (step) finger = finger.map((v, i) => clamp(v + step[i], 0.02, 0.98)); else mine([...finger]);
  paint();
};
async function visit(i) {
  place = (await all)[PLACES[i][0]];
  reel.src = PLACES[i][1];
  before = 0;
  draw();
  const say = (n, one) => `${n} ${one}${n > 1 ? 's' : ''}`;
  $('#where').innerHTML = `<b>${place.label}</b>: ${place.size}, ${place.place}, ${place.light} light. <b>${say(place.areas.length, 'area')}</b> in ${Math.round(place.long)} s`;
  if (calm.matches) reel.onloadedmetadata = () => seek(place.long * 0.6);
  drive();
}
strip($('#places'), PLACES.map(([, , src], i) => ({ label: NAMES[i], src, w: 212, h: 159 })), visit);
new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); visit(0); } }, { rootMargin: '500px' }).observe($('#tape'));
new IntersectionObserver(([e]) => { near = e.isIntersecting; if (place) drive(); }).observe($('#tape'));
drive();

// ---- gestures ----
const APPS = ['AR Builder', 'AR Ecommerce', 'AR Simulator', 'HelloAR'];
const RATES = { tap: [[96, 100], [98, 100], [99, 100], [97, 100]], drag: [[41, 95], [45, 92], [48, 96], [42, 94]], turn: [[32, 91], [39, 88], null, [35, 86]], scale: [[28, 93], [34, 89], null, [29, 92]] };
const SAY = {
  tap: 'Taps hardly differ, because one touch anywhere on a surface is enough. <b>100%</b> succeed with TARIPlay and 96% to 99% with Monkey.',
  drag: 'With TARIPlay, <b>92% to 96%</b> of the drags move the object. With Monkey, 41% to 48% do.',
  turn: 'Two fingers turn around the object. <b>86% to 91%</b> of the rotations succeed with TARIPlay and 32% to 39% with Monkey.',
  scale: 'Two fingers spread on the object. <b>89% to 93%</b> of the scalings succeed with TARIPlay and 28% to 34% with Monkey.' };
// Attempts of Monkey in the drawing: how many one round has, and which of them start beside the object
const ROUND = { tap: [1], drag: [5, 0, 2, 3], turn: [3, 0, 1], scale: [3, 0, 2] };
const DONE = { tap: 'An object appears', drag: 'The object moves', turn: 'The object turns', scale: 'The object grows' };
let gesture = 'drag';
const pairs = APPS.map((name) => make('li', {}, make('span', { textContent: name }), make('div', {}, make('i'), make('b', {}, make('em')), make('b', {}, make('em')))));
$('#duel').append(...pairs);
function score() {
  pairs.forEach((li, i) => {
    const r = RATES[gesture][i];
    li.hidden = !r;
    if (r) ['--a', '--b'].forEach((name, k) => { li.lastChild.style.setProperty(name, r[k]); $$('em', li)[k].innerHTML = `<span class="sr">${k ? 'TARIPlay' : 'Monkey'} </span>${r[k]}%`; });
  });
}
score();
// A camera 1.35 above the floor that looks down: place X (right), Y (up), Z (away) on the screen x, y, w, h
const DOWN = 0.62;
function spot(X, Y, Z, [x, y, w, h]) {
  const v = Y - 1.35, far = Z * Math.cos(DOWN) - v * Math.sin(DOWN), lens = 1.5 * w;
  return [x + w / 2 + (lens * X) / far, y + h * 0.52 - (lens * (v * Math.cos(DOWN) + Z * Math.sin(DOWN))) / far, far];
}
const shape = (c, points, fill) => { c.beginPath(); points.forEach((p) => c.lineTo(p[0], p[1])); c.closePath(); c.fillStyle = c.strokeStyle = fill; c.lineWidth = 1; c.fill(); c.stroke(); };
function room(c, view) {
  const [x, y, w, h] = view, edge = spot(0, 0, 3.1, view)[1], ground = (u) => blend(ink.raised, ink.base, u);
  c.fillStyle = ground(0.12); c.fillRect(x, y, w, h);
  c.fillStyle = ground(0.42); c.fillRect(x, edge, w, h);
  c.fillStyle = ground(0.7); c.fillRect(x, edge - 5, w, 5);
  c.beginPath();
  const line = (a, p, b, q) => { const [u, v] = [spot(a, 0, p, view), spot(b, 0, q, view)]; c.moveTo(u[0], u[1]); c.lineTo(v[0], v[1]); };
  for (let j = 0; j < 8; j++) for (let i = -5; i < 6; i++) { const X = i * 0.28 + (j % 2) * 0.14, Z = 0.85 + j * 0.27; line(X, Z, X + 0.28, Z); if (j < 7) { line(X, Z, X + 0.14, Z + 0.27); line(X, Z, X - 0.14, Z + 0.27); } }
  c.strokeStyle = see(WHITE, 0.55); c.lineWidth = 1.4; c.stroke();
}
function cube(c, { X, Z, s, turn }, view) {
  if (s < 0.02) return;
  const corner = (k, Y, r = Math.SQRT2 * s) => spot(X + r * Math.cos(turn + (k + 0.5) * Math.PI / 2), Y, Z + r * Math.sin(turn + (k + 0.5) * Math.PI / 2), view);
  shape(c, [0, 1, 2, 3].map((k) => corner(k, 0, 1.72 * s)), see(NIGHT, 0.2));
  const sides = [0, 1, 2, 3].map((k) => ({ p: [corner(k, 0), corner(k + 1, 0), corner(k + 1, 2 * s), corner(k, 2 * s)], light: 0.5 + 0.5 * Math.cos(turn + (k + 1) * Math.PI / 2 - 3.6) }));
  sides.sort((a, b) => b.p[0][2] + b.p[1][2] - a.p[0][2] - a.p[1][2]);
  for (const q of sides.slice(2)) shape(c, q.p, blend(ink.c1, NIGHT, 0.5 - 0.42 * q.light));
  shape(c, [0, 1, 2, 3].map((k) => corner(k, 2 * s)), blend(ink.c1, WHITE, 0.32));
}
// The object and the paths of the fingers in attempt n, of which the share u is done; pop is the size of an object that appears
function act(n, u, pop, hit, side, view) {
  const turned = n % 2 ? -1 : 1, thing = { X: 0, Z: 1.6, s: 0.2, turn: 0.35 }, [, , w] = view;
  if (gesture == 'tap') {
    const [X, Z] = [[[-0.28, 1.95], [0.22, 1.5]], [[0.3, 1.45], [-0.2, 1.75]], [[0.05, 2.1], [0.26, 1.95]]][n % 3][side];
    return [{ ...thing, X, Z, s: 0.2 * pop }, [() => spot(X, 0, Z, view)]];
  }
  if (gesture == 'drag') {
    const way = (p) => [mix(-0.24, 0.24, p) * turned, mix(1.9, 1.45, p)], [X, Z] = way(hit ? u : 0);
    return [{ ...thing, X, Z }, [(p) => { const [a, b] = way(p); return hit ? spot(a, 0.2, b, view) : spot(-a, 0, b - 0.5, view); }]];
  }
  const [mx, my] = hit ? spot(0, 0.2, 1.6, view) : spot(0.2 * turned, 0, 1.02, view), big = gesture == 'scale';
  const finger = (sign) => (p) => { const a = big ? -0.75 : 0.5 + 1.7 * p, r = w * (big ? mix(0.07, 0.27, p) : 0.2); return [mx + sign * r * Math.cos(a), my + sign * r * Math.sin(a)]; };
  if (big) thing.s = mix(0.13, 0.27, hit ? u : 0); else thing.turn = 0.35 - (hit ? 1.7 * u : 0);
  return [thing, [finger(1), finger(-1)]];
}
const LAP = 3;
const hands = stage($('#hands'), (c, t) => {
  const n = Math.floor(t / LAP), v = (t % LAP) / LAP, u = ease(part(v, 0.24, 0.68)), press = fade(v, 0.12, 0.84, 0.07);
  PHONES.forEach((left, side) => phone(c, left, EDGE, WIDE, (...view) => {
    const [x, y, w, h] = view, [long, ...missed] = ROUND[gesture], hit = side == 1 || !missed.includes(n % long), color = side ? ink.pop : ink.base;
    room(c, view);
    const q = part(v, 0.3, 0.46), [thing, paths] = act(n, u, q < 1 ? 1.12 * ease(q * 1.25) - 0.12 * ease(q * 5 - 4) : 1, hit, side, view);
    c.globalAlpha = fade(v, 0, 1, 0.05);
    cube(c, thing, view);
    c.globalAlpha = press;
    for (const path of paths) {
      c.beginPath();
      for (let k = 0; k <= 16; k++) { const p = path((u * k) / 16); c.lineTo(p[0], p[1]); }
      c.lineCap = 'round'; c.lineJoin = 'round'; c.lineWidth = 9; c.strokeStyle = see(color, 0.55); c.stroke();
      const p = path(u);
      c.beginPath(); c.arc(p[0], p[1], 16, 0, 7); c.fillStyle = WHITE; c.fill(); c.lineWidth = 6; c.strokeStyle = color; c.stroke();
    }
    c.globalAlpha = fade(v, 0.5, 1, 0.06);
    box(c, x + 20, y + h - 58, w - 40, 38, 19, { fill: hit ? (side ? ink.pop : ink.ink) : blend(ink.raised, ink.base, 0.12) });
    text(c, hit ? DONE[gesture] : 'Nothing happens', x + w / 2, y + h - 33, 19, { weight: 600, align: 'center', color: hit ? ink.bg : ink.dim });
    c.globalAlpha = 1;
  }));
}, { still: 0.64 * LAP });
seg($('#kind'), (v) => { gesture = v; hands.t = calm.matches ? 0.64 * LAP : 0; score(); $('#g-read').innerHTML = SAY[v]; });

// ---- the walk-through, on six frames of the terrace ----
all.then(({ terrace: { areas } }) => {
  const TIMES = [3.2, 4.2, 5.2, 6.2, 7.2, 8.2, 9], frames = make('img', { alt: '' }), first = areas[0];
  const shot = (c, i, ...at) => { if (frames.naturalWidth) c.drawImage(frames, 260 * i, 0, 260, 557, ...at); };
  const core = [];                                                     // the area that all boxes so far have in common
  for (let t = first.a, r = [0, 0, 1, 1]; t <= first.b; t += 0.1) { r = common(r, rect(first, t)); core.push([t - first.a, r]); }
  const hatch = (c, x, y, w, h, step = 13) => { c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.beginPath(); for (let i = -h; i < w; i += step) { c.moveTo(x + i, y + h); c.lineTo(x + i + h, y); } c.strokeStyle = ink.pop; c.lineWidth = 3; c.stroke(); c.restore(); };
  const outline = (c, points, x, y) => { c.beginPath(); points.forEach(([a, b]) => c.lineTo(x + a, y + b)); c.closePath(); };
  const GROUND = [[-52, 176], [74, 118], [236, 158], [262, 300], [96, 424], [-66, 352]], NEAR = [[104, 262], [176, 236], [232, 270], [232, 404], [112, 404]];
  const steps = [
    (c, t) => {                                                       // frames leave the phone one by one
      phone(c, 64, 26, 184, (...at) => shot(c, clamp(Math.floor(t / 0.62), 0, 5), ...at));
      for (let j = 0; j < 6; j++) {
        const on = ease(part(t, 0.2 + j * 0.62, 0.8 + j * 0.62)), w = mix(184, 120, on), x = mix(64, 320 + j * 128, on), y = mix(26, 58, on);
        if (!on) continue;
        c.save(); c.beginPath(); c.roundRect(x, y, w, w * TALL, 10); c.clip(); shot(c, j, x, y, w, w * TALL); c.restore();
        text(c, `${TIMES[j]} s`, 380 + j * 128, 344, 19, { align: 'center', color: ink.dim, alpha: ease(part(t, 0.7 + j * 0.62, 1 + j * 0.62)) });
      }
      text(c, 'Every tenth frame of the terrace recording', 320, 398, 21, { weight: 600, alpha: ease(part(t, 0.9, 1.4)) });
    },
    (c, t) => {                                                       // the planes in one frame, and the rule for their side
      const on = ease(part(t, 0.2, 0.9)), x = 320, y = 26, w = 420, h = 370;
      phone(c, 64, 26, 184, (...at) => { shot(c, 3, ...at); box(c, at[0] + 2, at[1] + 0.56 * at[3], at[2] - 4, 0.409 * at[3], 4, { stroke: ink.pop, width: 3 }); });
      c.globalAlpha = on;
      c.beginPath(); c.moveTo(250, 26 + 0.56 * 395); c.lineTo(x, y); c.moveTo(250, 26 + 0.969 * 395); c.lineTo(x, y + h); c.strokeStyle = ink.pop; c.lineWidth = 2; c.stroke();
      c.save(); c.beginPath(); c.roundRect(x, y, w, h, 12); c.clip(); if (frames.naturalWidth) c.drawImage(frames, 780, 312, 260, 229, x, y, w, h); c.restore();
      box(c, x, y, w, h, 12, { stroke: ink.pop, width: 3 });
      text(c, 'White triangles mark a plane', x, 432, 21, { weight: 600 });
      [['Faces the camera', 'kept', true], ['Faces away', 'dropped', false]].forEach(([name, end, keep], i) => {
        const top = 26 + i * 194, u = ease(part(t, 1.2 + i * 0.7, 1.8 + i * 0.7)), color = keep ? ink.pop : ink.dim;
        c.globalAlpha = u;
        box(c, 786, top, 278, 176, 14, { fill: ink.panel });
        box(c, 812, top + 22, 26, 48, 6, { stroke: ink.ink, width: 3 });
        c.beginPath(); c.moveTo(866, top + 92); c.lineTo(930, top + 60); c.lineTo(996, top + 78); c.lineTo(934, top + 114); c.closePath(); c.fillStyle = see(color, 0.3); c.fill(); c.strokeStyle = color; c.lineWidth = 3; c.setLineDash(keep ? [] : [7, 6]); c.stroke(); c.setLineDash([]);
        if (keep) arrow(c, 924, top + 84, 852, top + 50, { color, width: 3.5 }); else arrow(c, 936, top + 92, 1018, top + 118, { color, width: 3.5 });
        const wide = text(c, name, 812, top + 154, 20, { weight: 600 }); text(c, end, 822 + wide, top + 154, 20, { color: keep ? ink.accent : ink.dim, weight: keep ? 700 : 400 });
      });
      c.globalAlpha = 1;
    },
    (c, t) => {                                                       // project, cut, fit a box
      ['Project the planes', 'Cut the hidden parts', 'Fit a box'].forEach((name, i) => {
        const x = 130 + i * 340, y = 24, w = 180, h = 380, on = ease(part(t, i * 1.6 - 0.4, i * 1.6 + 0.3));
        if (!on) return;
        c.globalAlpha = on;
        if (i) arrow(c, x - 126, 214, x - 78, 214, { width: 4, head: 12 });
        box(c, x, y, w, h, 20, { fill: ink.raised });
        c.save();
        if (i) { c.beginPath(); c.roundRect(x, y, w, h, 20); c.clip(); }
        const fall = i ? 1 : ease(part(t, 0.3, 1.1));
        c.globalAlpha = on * fall;
        if (!i) { c.beginPath(); c.rect(x - 130, 0, w + 210, y + h + 12); c.clip(); }                 // the caption below stays free
        outline(c, GROUND, x, y); c.fillStyle = see(ink.pop, i == 2 ? 0.14 : 0.24); c.fill();
        c.save(); c.clip(); c.beginPath(); for (let k = -12; k < 16; k++) { c.moveTo(x + k * 26, y + 90); c.lineTo(x + k * 26 + 190, y + 430); c.moveTo(x + k * 26, y + 90); c.lineTo(x + k * 26 - 190, y + 430); if (k > -1) { c.moveTo(x - 80, y + 98 + k * 23.3); c.lineTo(x + 270, y + 98 + k * 23.3); } } c.strokeStyle = see(ink.pop, 0.28); c.lineWidth = 1.4; c.stroke(); c.restore();
        outline(c, GROUND, x, y); c.strokeStyle = ink.pop; c.lineWidth = 3; c.stroke();
        outline(c, NEAR, x, y); c.fillStyle = blend(ink.raised, ink.c1, 0.4); c.fill(); c.strokeStyle = ink.c1; c.lineWidth = 3; c.stroke();
        c.restore();
        c.globalAlpha = on;
        box(c, x, y, w, h, 20, { stroke: ink.ink, width: 4 });
        if (i == 2) {
          const u = ease(part(t, 3.5, 4.4)), v = ease(part(t, 4.4, 5)), gone = ease(part(t, 5.2, 5.7));
          const grow = (a, b, p, q, s, look) => box(c, x + mix((a + p) / 2, a, s), y + mix((b + q) / 2, b, s), (p - a) * s, (q - b) * s, 4, look);
          if (u) grow(9, 154, 171, 236, u, { fill: see(ink.pop, 0.35), stroke: ink.pop, width: 4 });
          if (v) grow(118, 262, 174, 362, v, { stroke: gone > 0.5 ? ink.dim : ink.c1, width: 3.5, dash: [8, 6] });
          c.globalAlpha = on * gone;
          arrow(c, 1034, 342, 994, 322, { width: 3 }); rows(c, ['under 10%,', 'removed'], 1000, 372, 19, 25, { color: ink.dim });
          c.globalAlpha = on;
        }
        text(c, name, x + w / 2, 440, 21, { weight: 600, align: 'center' });
      });
      c.globalAlpha = 1;
    },
    (c, t) => {                                                       // three boxes of one plane and what they have in common
      const picks = [1, 3, 5], X = 566, Y = 28, W = 176, H = W * TALL, move = (j) => ease(part(t, 1.7 + j * 0.4, 2.6 + j * 0.4));
      box(c, X, Y, W, H, 17, { fill: ink.panel });
      const three = picks.reduce((r, i) => common(r, rect(first, TIMES[i])), [0, 0, 1, 1]), u = ease(part(t, 3.7, 4.3)), in4 = [X + three[0] * W, Y + three[1] * H, (three[2] - three[0]) * W, (three[3] - three[1]) * H];
      if (u) { c.globalAlpha = u; box(c, ...in4, 3, { fill: see(ink.pop, 0.2) }); hatch(c, ...in4); c.globalAlpha = 1; }
      picks.forEach((i, j) => {
        const on = ease(part(t, 0.1 + j * 0.35, 0.6 + j * 0.35)), r = rect(first, TIMES[i]), x = 44 + j * 164, y = 58, w = 142, h = w * TALL, m = move(j);
        c.globalAlpha = on;
        phone(c, x, y, w, (...at) => { shot(c, i, ...at); mark(c, r, j + 1, ...at); });
        text(c, `${TIMES[i]} s`, x + w / 2, y + h + 34, 19, { align: 'center', color: ink.dim });
        if (m) box(c, mix(x + r[0] * w, X + r[0] * W, m), mix(y + r[1] * h, Y + r[1] * H, m), (r[2] - r[0]) * mix(w, W, m), (r[3] - r[1]) * mix(h, H, m), 3, { stroke: ink.ink, width: 2.6, dash: [9, 6] });
        if (m > 0.9) text(c, `${j + 1}`, X + r[0] * W + 8, Y + r[1] * H + 22, 18, { weight: 700, alpha: part(m, 0.9, 1) });
        c.globalAlpha = 1;
      });
      if (u) box(c, ...in4, 3, { stroke: ink.pop, width: 4 });
      box(c, X, Y, W, H, 17, { stroke: ink.ink, width: 4 });
      text(c, 'Common area', X + W / 2, 440, 21, { weight: 600, align: 'center', color: ink.accent, alpha: u });
      const v = part(t, 4.6, 7.4), x0 = 838, y0 = 372, wide = 232, tall = 290, px = (s) => x0 + (s / 7) * wide, py = (s) => y0 - (s / 0.5) * tall;
      c.globalAlpha = ease(part(t, 4.2, 4.7));
      text(c, 'Common area, share of the screen', 798, 46, 19, { weight: 600 });
      for (const s of [0, 0.25, 0.5]) { text(c, `${100 * s}%`, x0 - 10, py(s) + 6, 17, { align: 'right', color: ink.dim }); box(c, x0, py(s) - 0.7, wide, 1.4, 0, { fill: ink.line }); }
      for (const s of [0, 2, 4, 6]) text(c, s ? `${s}` : '0 s', px(s), y0 + 27, 17, { align: 'center', color: ink.dim });
      c.beginPath(); c.moveTo(x0, py(0.1)); c.lineTo(x0 + wide, py(0.1)); c.moveTo(px(2), y0); c.lineTo(px(2), py(0.5)); c.setLineDash([7, 6]); c.strokeStyle = ink.dim; c.lineWidth = 2; c.stroke(); c.setLineDash([]);
      text(c, '10%', x0 - 10, py(0.1) + 6, 17, { align: 'right', weight: 700 });
      const n = Math.max(1, Math.round(v * (core.length - 1))), tip = core[n];
      c.beginPath(); core.slice(0, n + 1).forEach(([s, r]) => c.lineTo(px(s), py(share(r)))); c.strokeStyle = ink.pop; c.lineWidth = 5; c.lineJoin = 'round'; c.stroke();
      c.beginPath(); c.arc(px(tip[0]), py(share(tip[1])), 8, 0, 7); c.fillStyle = ink.pop; c.fill();
      text(c, `Life span: ${core.at(-1)[0].toFixed(1)} s`, x0 + wide / 2, 440, 21, { weight: 600, align: 'center', color: ink.accent, alpha: ease(part(t, 7.4, 7.8)) });
      c.globalAlpha = 1;
    },
    (c, t, u) => {                                                    // touches only inside open areas
      const now = mix(2.4, 9.8, u), i = Math.max(0, TIMES.findLastIndex((s) => s <= now)), LONG = 10, at4 = [364, 60, 700, 250], X = (s) => at4[0] + (s / LONG) * at4[2], some = areas.slice(0, 4);
      const list = Array.from({ length: 14 }, (_, j) => { const s = 3.3 + j * 0.45, k = TIMES[TIMES.findLastIndex((v) => v <= s)], open = live(some, k), a = open[j % open.length]; return { t: s, hit: true, p: within(rect(a, k), [(j * 0.618) % 1, (0.3 + j * 0.382) % 1]) }; });
      phone(c, 64, 26, 184, (x, y, w, h) => {
        shot(c, i, x, y, w, h);
        if (now >= TIMES[0]) live(some, TIMES[i]).forEach((a) => mark(c, rect(a, TIMES[i]), some.indexOf(a) + 1, x, y, w, h));
        for (const k of list) touch(c, x + k.p[0] * w, y + k.p[1] * h, now - k.t, true, { color: ink.pop, s: 0.9 });
      });
      text(c, 'Areas over time', at4[0] - 26, 44, 21, { weight: 600 });
      for (let s = 0; s <= LONG; s += 2) { box(c, X(s) - 0.7, 62, 1.4, 320, 0, { fill: ink.line }); text(c, s ? `${s}` : '0 s', X(s), 410, 18, { align: 'center', color: ink.dim }); }
      bands(c, some, LONG, now, ...at4, 20);
      text(c, 'Touches', at4[0] - 26, 344, 21, { weight: 600 });
      dots(c, list, now, X, 366, ink.pop, 7);
      box(c, X(now) - 1.5, 58, 3, 326, 1.5, { fill: ink.ink });
    }];
  const walk = player($('#walk'), (c, k, u, t) => steps[k](c, t, u));
  frames.onload = () => walk.paint();
  new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); frames.src = '/data/tariplay/frames.a25ef14d.webp'; } }, { rootMargin: '700px' }).observe($('#walk'));
});

// ---- what makes a good recording ----
const TRAITS = ['How long areas last', 'Agreement of three analyses', 'Overlap of three analyses', 'Brighter light', 'Variance of the number of areas', 'Variance of how long areas last', 'Outdoors', 'Larger place'];
const RHO = {                                                          // Spearman's rho and p for each trait, from Figure 7 of the paper
  branch: [0.72, 0.028, 0.38, 0.316, 0.38, 0.31, 0.1, 0.796, -0.09, 0.82, -0.27, 0.486, -0.71, 0.032, -0.82, 0.007], method: [0.71, 0.031, 0.41, 0.278, 0.39, 0.299, 0.12, 0.768, -0.24, 0.532, -0.35, 0.356, -0.6, 0.089, -0.77, 0.016],
  line: [0.7, 0.035, 0.39, 0.298, 0.37, 0.323, 0.16, 0.687, -0.27, 0.487, -0.36, 0.34, -0.58, 0.103, -0.74, 0.023], step: [0.69, 0.038, 0.39, 0.294, 0.37, 0.324, 0.19, 0.626, -0.3, 0.434, -0.38, 0.316, -0.56, 0.12, -0.73, 0.026] };
const bars = TRAITS.map((name) => make('li', {}, make('span', { textContent: name }), make('div', {}, make('i'), make('b'))));
$('#lean').append(...bars);
const relate = (what) => bars.forEach((li, i) => {
  const [r, p] = RHO[what].slice(2 * i, 2 * i + 2), d = li.lastChild;
  d.style.setProperty('--l', 50 + Math.min(0, r) * 40 + '%');
  d.style.setProperty('--w', Math.abs(r) * 40 + '%');
  d.className = `${r < 0 ? 'down' : ''} ${p < 0.05 ? '' : 'weak'}`;
  d.lastChild.textContent = r.toFixed(2).replace('-', '−');
});
relate('branch');
seg($('#cover'), (v) => {
  relate(v);
  const name = { branch: 'Branch', method: 'Method', line: 'Line', step: 'Instruction' }[v];
  $('#r-read').innerHTML = `${name} coverage is higher where areas <b>last longer</b> and lower in <b>large</b>${v == 'branch' ? ' and <b>outdoor</b>' : ''} places. Light matters little.`;
});
