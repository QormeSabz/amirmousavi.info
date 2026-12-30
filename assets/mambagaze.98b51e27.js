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

// MambaGaze: moving picture, recorded windows with their channels, boards, walk-through, ten models
const RATE = 50, LONG = 500;
const full = () => { for (const n in ink) ink[n] = ink[n].replace(/^#(\w)(\w)(\w)$/, '#$1$1$2$2$3$3'); };       // #fff becomes #ffffff, as blend() needs it
full();
themed.unshift(full);
const night = () => bits(ink.bg)[0] < 128, dark = () => (night() ? ink.bg : ink.ink), white = () => (night() ? ink.ink : ink.bg);
const pen = (c, color, width, cap = 'round') => { c.strokeStyle = color; c.lineWidth = width; c.lineCap = cap; c.lineJoin = 'round'; };

// ---- data ----
// XMD of one feature: X holds the last value in a gap, M is 1 for a measured step, D counts the seconds since the last measured step
function encode(values, none = 0) {
  let last = values[0], age = 0;
  const X = [], M = [], D = [];
  for (const v of values) { if (v == none) age += 1 / RATE; else { last = v; age = 0; } X.push(last); M.push(v == none ? 0 : 1); D.push(age); }
  return { X, M, D };
}
const holes = (M) => M.reduce((out, m, i) => { if (!m) (i && !M[i - 1] ? out.at(-1)[1]++ : out.push([i, 1])); return out; }, []);
const recorded = load('/data/mambagaze/windows.5aa47c9c.json').then(({ windows }) => windows.map((w) => {
  const c = encode(w.pupil), seen = w.pupil.filter(Boolean), g = [...w.x, ...w.y].filter((v) => v > 1);
  return { ...w, ...c, holes: holes(c.M), lost: Math.round(100 * (1 - seen.length / LONG)), mm: [Math.min(...seen) - 5, Math.max(...seen) + 5], px: [Math.min(...g) - 30, Math.max(...g) + 30], top: Math.max(...c.D, 0.2) };
}));
const level = (rating) => (rating < 5 ? 'low load' : 'high load');

// ---- parts of the drawings; [a, b] are the first and last step, [x, y, w, h] a box ----
const spot = (i, [a, b], [x, , w]) => x + ((i - a) / (b - a)) * w;
function curve(c, v, part, at, [low, high], color, { width = 2.5, skip = (i) => !v[i], to = part[1], dash = [] } = {}) {
  let down = false;
  c.beginPath();
  for (let i = part[0]; i <= Math.min(to, part[1], v.length - 1); i++) {
    if (skip(i)) { down = false; continue; }
    c[down ? 'lineTo' : 'moveTo'](spot(i, part, at), at[1] + at[3] - ((v[i] - low) / (high - low)) * at[3]);
    down = true;
  }
  pen(c, color, width);
  c.setLineDash(dash); c.stroke(); c.setLineDash([]);
}
function bands(c, gaps, part, at, color, to = part[1]) {
  c.fillStyle = color;
  for (const [i, k] of gaps) { const l = Math.max(i - 0.5, part[0]), r = Math.min(i + k - 0.5, part[1], to); if (r > l) c.fillRect(spot(l, part, at), at[1], spot(r, part, at) - spot(l, part, at), at[3]); }
}
const ones = (M) => holes(M.map((m) => 1 - m));
function ramps(c, D, part, at, top, color, to = part[1]) {
  const base = at[1] + at[3], y = (i) => base - (D[i] / top) * at[3], end = Math.floor(Math.min(to, part[1]));
  c.beginPath(); c.moveTo(spot(part[0], part, at), base);
  for (let i = part[0]; i <= end; i++) { if (!D[i] && D[i - 1]) c.lineTo(spot(i, part, at), y(i - 1)); c.lineTo(spot(i, part, at), y(i)); }
  c.lineTo(spot(end, part, at), base);
  c.fillStyle = see(color, 0.26); c.fill();
  pen(c, color, 2.5); c.stroke();
}
const disc = (c, x, y, r, fill) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill(); };

// An eye, w wide. open: 0 to 1; it looks to lx, ly (-1 to 1); size: pupil as a share of the iris; ring: how clearly the tracker's ring shows
function eye(c, x, y, w, { open = 1, lx = 0, ly = 0, size = 0.42, ring = 0 }) {
  const half = w / 2, high = w * 0.35, low = w * 0.24, lid = mix(-low * 0.97, high, open);
  const upper = (top, wide = half) => { c.moveTo(x - wide, y); c.bezierCurveTo(x - wide * 0.46, y - top, x + wide * 0.46, y - top, x + wide, y); };
  const under = () => c.bezierCurveTo(x + half * 0.5, y + low, x - half * 0.5, y + low, x - half, y);
  const shape = (top) => { c.beginPath(); upper(top); under(); c.closePath(); };
  shape(high); c.fillStyle = blend(ink.raised, ink.pop, night() ? 0.3 : 0.22); c.fill();
  c.save(); shape(lid); c.clip();
  c.fillStyle = white(); c.fillRect(x - half, y - high, w, high + low);
  const r = w * 0.17, cx = x + lx * w * 0.15, cy = y - w * 0.02 + ly * w * 0.05, p = r * size;
  disc(c, cx, cy, r, blend(ink.pop, dark(), 0.42));
  disc(c, cx, cy, r * 0.9, ink.pop);
  c.beginPath();
  for (let k = 0; k < 28; k++) { const a = (k / 28) * 6.283, to = 0.68 + 0.16 * ((k * 7) % 3) / 2; c.moveTo(cx + Math.cos(a) * p, cy + Math.sin(a) * p); c.lineTo(cx + Math.cos(a) * r * to, cy + Math.sin(a) * r * to); }
  pen(c, see(white(), 0.34), w * 0.007); c.stroke();
  disc(c, cx, cy, p, dark());
  disc(c, cx - r * 0.36, cy - r * 0.42, r * 0.17, white());
  if (ring) { c.beginPath(); c.arc(cx, cy, p + w * 0.022, 0, 7); pen(c, see(night() ? '#ffb26b' : '#ff9d3b', ring), w * 0.016); c.stroke(); }
  c.beginPath(); upper(lid); pen(c, see(dark(), 0.15), w * 0.075); c.stroke();
  c.restore();
  pen(c, ink.ink, 1);
  c.beginPath(); upper(lid); c.lineWidth = w * 0.024; c.stroke();
  c.beginPath(); c.moveTo(x + half, y); under(); c.lineWidth = w * 0.011; c.stroke();
  c.save(); c.globalAlpha *= 0.45; c.translate(0, -w * 0.055); c.beginPath(); upper(high, half * 0.94); c.lineWidth = w * 0.009; c.stroke(); c.restore();
}
// Eye, gaze and gap of window w at a step (with fractions). Only gaps that CLARE marks as a blink close the lids.
function moment(w, at) {
  const i = clamp(Math.floor(at), 0, LONG - 1), gap = w.gaps.find(([a, k]) => i >= a && i < a + k);
  let open = 1, seen = 1, last = i;
  for (const [a, k, blink] of w.gaps) {
    if (blink) open = Math.min(open, at < a ? 1 - ease(part(at, a - 6, a)) : ease(part(at, a + k - 1, a + k + 7)));
    else seen = Math.min(seen, at < a ? 1 : at < a + k ? 1 - ease(part(at, a, a + 7)) : ease(part(at, a + k, a + k + 7)));
  }
  while (last && !w.x[last]) last--;
  return { i, gap, open, seen, x: w.x[last], y: w.y[last], look: { open, lx: clamp((w.x[last] - 960) / 460, -1, 1), ly: clamp((w.y[last] - 560) / 420, -1, 1), size: mix(0.3, 0.6, (w.X[i] - w.mm[0]) / (w.mm[1] - w.mm[0])), ring: gap ? 0 : 1 } };
}
function camera(c, [x, y, w, h], m, size) {
  box(c, x, y, w, h, 12, { fill: ink.panel });
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, 12); c.clip();
  c.globalAlpha *= mix(0.12, 1, m.seen);
  eye(c, x + w / 2, y + h * 0.54, Math.min(w * 0.76, h * 1.32), m.look);
  c.restore();
  if (m.seen < 1) text(c, 'eye lost', x + w / 2, y + h / 2 + size * 0.36, size * 1.25, { weight: 700, align: 'center', color: ink.accent, alpha: 1 - m.seen });
}
function sight(c, [x, y, w, h], win, m) {
  const put = (i) => [x + (win.x[i] / 1920) * w, y + (win.y[i] / 1080) * h];
  box(c, x, y, w, h, 12, { fill: ink.panel });
  c.beginPath();
  for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const px = mix(x + 14, x + w - 14, a), py = mix(y + 14, y + h - 14, b), s = 13; c.moveTo(px, py + (b ? -s : s)); c.lineTo(px, py); c.lineTo(px + (a ? -s : s), py); }
  pen(c, ink.dim, 2, 'butt'); c.stroke();
  c.lineCap = 'round'; c.lineWidth = 3;
  for (let i = Math.max(1, m.i - 75); i <= m.i; i++) if (win.x[i] && win.x[i - 1]) { c.beginPath(); c.moveTo(...put(i - 1)); c.lineTo(...put(i)); c.strokeStyle = see(ink.pop, 0.75 * (1 - (m.i - i) / 76)); c.stroke(); }
  if (win.x[m.i]) { const [px, py] = put(m.i); disc(c, px, py, 15, see(ink.pop, 0.24)); disc(c, px, py, 7, ink.pop); }
}
// Row of cells that a reader fills; done from 0 to 1, back: from the right
function cells(c, x, y, w, h, n, done, back) {
  const step = w / n;
  for (let k = 0; k < n; k++) {
    const on = clamp(done * n - (back ? n - 1 - k : k)), shade = 0.45 + 0.55 * Math.abs(Math.sin(k * 1.9 + (back ? 2 : 0)));
    box(c, x + k * step + 1.5, y, step - 3, h, 4, { fill: on ? blend(blend(ink.bg, ink.dim, 0.14), ink.pop, on * shade) : see(ink.dim, 0.14) });
  }
}
function reader(c, x, y, h, down) { pen(c, ink.ink, 3.5); c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + h); c.stroke(); disc(c, x, down ? y : y + h, 9, ink.ink); }

// ---- moving picture beside the title ----
recorded.then((windows) => {
  const w = windows[1], ZOOM = [45, 265], [from, long] = w.gaps[0], END = 18;
  teaser((c, time, small) => {
    const t = time % END, W = small ? 720 : 1200, mid = W / 2, head = small ? 42 : 50, note = small ? 25 : 26, left = small ? 172 : 330, wide = small ? 516 : 806;
    const say = (a, b) => { fit(c, a, mid, small ? 122 : 118, head, mid * 2 - (small ? 40 : 90), { weight: 700, align: 'center', space: -0.02 }); fit(c, b, mid, 164, note, mid * 2 - (small ? 40 : 90), { color: ink.dim, align: 'center' }); };
    const scene = (a, b, draw) => { const on = fade(t, a, b, 0.45); if (on) { c.globalAlpha = on; draw(t - a, on); c.globalAlpha = 1; } };
    label(c, 'Mamba', 'Gaze', 'arXiv 2026');
    scene(0, 4.6, (s) => {                                     // a blink breaks the curve off, at real speed
      say('Blinks leave gaps in eye-tracking data', 'Pupil size from eye-tracking glasses');
      const at = Math.min(45 + s * RATE, 264), m = moment(w, at), box4 = small ? [100, 442, 580, 150] : [640, 262, 500, 300];
      if (small) eye(c, 360, 302, 300, m.look); else eye(c, 292, 414, 430, m.look);
      for (const v of [350, 400]) { const y = box4[1] + box4[3] - ((v - w.mm[0]) / (w.mm[1] - w.mm[0])) * box4[3]; c.beginPath(); c.moveTo(box4[0], y); c.lineTo(box4[0] + box4[2], y); pen(c, ink.line, 2); c.stroke(); text(c, `${v / 100} mm`, box4[0] - 12, y + 7, 21, { align: 'right', color: ink.dim }); }
      const tall = [box4[0], box4[1] - 14, box4[2], box4[3] + 28];
      bands(c, w.gaps, ZOOM, tall, see(ink.dim, 0.17), at);
      curve(c, w.pupil, ZOOM, box4, w.mm, ink.pop, { width: 6, to: at });
      if (at >= from + 4) text(c, `no data for ${(long / RATE).toFixed(2)} s`, spot(from + long / 2, ZOOM, box4), tall[1] + tall[3] + 32, 25, { weight: 600, align: 'center' });
      if (!m.gap) disc(c, spot(at, ZOOM, box4), box4[1] + box4[3] - ((w.X[m.i] - w.mm[0]) / (w.mm[1] - w.mm[0])) * box4[3], 10, ink.pop);
    });
    const letter = (l, word, y, h, color, on) => { c.save(); c.globalAlpha *= on; if (small) { text(c, l, 34, y + h / 2 + 8, 46, { weight: 700, color }); text(c, word, 34, y + h / 2 + 36, 22, { color: ink.dim }); } else { text(c, l, 58, y + h / 2 + 19, 56, { weight: 700, color }); text(c, word, 118, y + h / 2 + 15, 27); } c.restore(); };
    const rows = (y, on, line = 4) => {                         // the three rows of XMD for this piece
      const X = [left, y[0], wide, y[1]], M = [left, y[2], wide, y[3]], D = [left, y[4], wide, y[5]];
      c.save();
      c.save(); c.globalAlpha *= on[1]; bands(c, w.gaps, ZOOM, [left, y[0] - 10, wide, y[4] + y[5] - y[0] + 10], see(ink.dim, 0.15)); c.restore();
      curve(c, w.pupil, ZOOM, X, w.mm, ink.c1, { width: line });
      curve(c, w.X, ZOOM, X, w.mm, ink.c1, { width: line, skip: (i) => i < from - 1 || i > from + long, to: from - 1 + (long + 1) * on[0] });
      c.globalAlpha *= on[1]; bands(c, ones(w.M), ZOOM, M, ink.c2);
      c.globalAlpha *= on[2]; ramps(c, w.D, ZOOM, D, w.top, ink.pop, mix(from - 2, 265, on[3]));
      c.restore();
      return { X, M, D, mid: spot(from + long / 2 - 0.5, ZOOM, X), end: spot(from + long, ZOOM, X) };
    };
    scene(4.6, 10.2, (s) => {                                  // value, mask and time gap
      say('XMD marks filled samples and their age', 'Value, mask and time since the last measurement');
      const on = [ease(part(s, 0.7, 1.3)), ease(part(s, 1.6, 2.1)), ease(part(s, 2.5, 2.9)), part(s, 2.6, 3.7)], y = [214, 150, 404, 56, 506, 112];
      const p = rows(y, on);
      letter('X', 'value', y[0], y[1], ink.c1, 1); letter('M', 'measured?', y[2], y[3], ink.c2, on[1]); letter('D', 'time gap', y[4], y[5], ink.pop, on[2]);
      text(c, 'the last value fills the gap', p.mid, y[0] + y[1] - 6, 24, { weight: 600, align: 'center', color: ink.c1, alpha: on[0] });
      c.save(); c.globalAlpha *= on[1]; text(c, '1', left + wide * 0.14, y[2] + 39, 30, { weight: 700, align: 'center', color: ink.bg }); text(c, '0', p.mid, y[2] + 39, 30, { weight: 700, align: 'center', color: ink.c2 }); text(c, '1', left + wide * 0.7, y[2] + 39, 30, { weight: 700, align: 'center', color: ink.bg }); c.restore();
      text(c, `${(long / RATE).toFixed(2)} s`, p.end + 16, y[4] + 24, 30, { weight: 700, color: ink.pop, alpha: ease(part(s, 3.1, 3.5)) });
    });
    scene(10.2, 13.6, (s) => {                                 // two readers
      say('Mamba-2 reads the window in both directions', 'Two separate stacks, one from each end');
      const go = ease(part(s, 0.5, 2.7)), y = [318, 80, 414, 30, 460, 50], n = small ? 26 : 40, x0 = left, x1 = left + wide;
      c.fillStyle = see(ink.pop, 0.09); c.fillRect(x0, y[0] - 14, wide * go, 214); c.fillRect(x1 - wide * go, y[0] - 14, wide * go, 214);
      rows(y, [1, 1, 1, 1], 3);
      [['X', 0, ink.c1], ['M', 2, ink.c2], ['D', 4, ink.pop]].forEach(([l, k, color]) => text(c, l, x0 - 34, y[k] + y[k + 1] / 2 + 14, 40, { weight: 700, align: 'right', color }));
      cells(c, x0, 236, wide, 40, n, go); cells(c, x0, 540, wide, 40, n, go, true);
      reader(c, x0 + wide * go, 256, 266, true); reader(c, x1 - wide * go, 298, 262, false);
      text(c, 'forward', x0, 222, 25, { weight: 700 }); arrow(c, x0 + 106, 214, x0 + 166, 214, { color: ink.ink, width: 3.5, head: 11 });
      text(c, 'backward', x1, 614, 25, { weight: 700, align: 'right' }); arrow(c, x1 - 130, 606, x1 - 190, 606, { color: ink.ink, width: 3.5, head: 11 });
    });
    scene(13.6, END, (s) => {                                  // the result
      say('Higher macro-F1 on new people', 'Low against high cognitive load, CLARE');
      const x = small ? 40 : 90, unit = small ? 7.4 : 13.6, u = [ease(part(s, 0.4, 1.4)), ease(part(s, 0.9, 2.1))];
      text(c, 'Filled values only', x, 252, 29, { weight: 600, color: ink.dim }); box(c, x, 270, 44.7 * unit * u[0], 62, 10, { fill: ink.base });
      text(c, '44.7%', x + 44.7 * unit + 20, 318, 50, { weight: 700, color: ink.base, alpha: ease(part(s, 1.1, 1.5)) });
      text(c, 'Values, masks and time gaps', x, 416, 29, { weight: 600 }); box(c, x, 434, 59.2 * unit * u[1], 104, 14, { fill: ink.pop });
      text(c, '59.2%', x + 59.2 * unit + 22, 516, small ? 66 : 88, { weight: 700, color: ink.pop, space: -0.03, alpha: ease(part(s, 1.8, 2.2)) });
      c.save(); c.globalAlpha *= ease(part(s, 2.2, 2.7));
      const from = x + 44.7 * unit, to = x + 59.2 * unit;
      pen(c, ink.pop, 4); c.beginPath(); for (const q of [from, to]) { c.moveTo(q, 566); c.lineTo(q, 590); } c.moveTo(from, 578); c.lineTo(to, 578); c.stroke();
      text(c, '+14.5 points', (from + to) / 2, 626, 30, { weight: 700, align: 'center', color: ink.pop });
      c.restore();
    });
  }, { still: 9.4, from: 0.5, narrow: [720, 660] });
});

// ---- the window and what the network gets ----
const INPUT = {
  x: [56.8, 44.7, 47.9, (v) => `In the longest gap, ${v} mm repeats and looks like a measurement. With filled values only, macro-F1 is <b>44.7%</b>, and the AUC of 47.9% is below guessing.`],
  m: [52.6, 39.8, 48.3, () => 'The masks tell when the eye was lost. Alone, they give the lowest macro-F1 of the four inputs, <b>39.8%</b>.'],
  d: [67.3, 54.2, 60.8, () => 'The time since the last measurement is the strongest single input. Without any pupil size or gaze position, macro-F1 is <b>54.2%</b>.'],
  xmd: [77.1, 59.2, 62.0, () => 'With values, masks and time gaps, macro-F1 on new people is <b>59.2%</b>. That is 14.5 points more than with the filled values alone.'],
};
let win = null, gets = 'xmd', follow = () => {};
const PLAN = (small) => (small ? { W: 560, cam: [20, 48, 250, 142], sight: [290, 48, 250, 142], x: 20, w: 350, num: 386, y: { pupil: [268, 84], gaze: [366, 64], X: [500, 84], M: [606, 40], D: [668, 76] }, a: 24, b: 28, top: 240, low: 474, axis: 776 }
  : { W: 1120, cam: [24, 50, 268, 166], sight: [24, 262, 268, 151], x: 334, w: 590, num: 946, y: { pupil: [52, 104], gaze: [174, 74], X: [312, 88], M: [418, 38], D: [474, 66] }, a: 18, b: 25, top: 38, low: 294, axis: 566 });
const SHOW = 10.8, ALL = [0, LONG - 1];
const tracker = stage($('#tracker'), (c, t, small) => {
  if (!win) return;
  const p = PLAN(small), at = Math.min((t % SHOW) * RATE, LONG - 1), m = moment(win, at), i = m.i, has = (l) => gets.includes(l), row = (n) => [p.x, p.y[n][0], p.w, p.y[n][1]], now = spot(at, ALL, row('X'));
  follow(Math.min(t % SHOW, 10));
  const mm = `${(win.X[i] / 100).toFixed(2)} mm`, soft = 0.3;
  // left: the eye and what it looks at
  text(c, 'Eye camera', p.cam[0], p.cam[1] - 12, p.a, { weight: 600 }); camera(c, p.cam, m, p.a);
  text(c, 'View of the glasses', p.sight[0], p.sight[1] - 12, p.a, { weight: 600 }); sight(c, p.sight, win, m);
  if (small) text(c, `rated ${win.rating} of 9: ${level(win.rating)}`, p.x + 520, p.top, p.a, { align: 'right', color: ink.dim });
  else { text(c, 'The person rated the load', 24, 462, 18, { color: ink.dim }); const wide = text(c, `${win.rating} of 9`, 24, 502, 34, { weight: 700, space: -0.02 }); text(c, level(win.rating), 24 + wide + 12, 502, 20, { weight: 600, color: ink.dim }); }
  // right, above: the recording
  text(c, 'Recorded', p.x, p.top, p.a, { weight: 700 });
  const up = [p.x, p.y.pupil[0], p.w, p.y.gaze[0] + p.y.gaze[1] - p.y.pupil[0]], down = [p.x, p.y.X[0], p.w, p.y.D[0] + p.y.D[1] - p.y.X[0]];
  bands(c, win.holes, ALL, up, see(ink.dim, 0.17));
  for (const [v, r, range, color] of [[win.pupil, 'pupil', win.mm, ink.ink], [win.x, 'gaze', win.px, ink.ink], [win.y, 'gaze', win.px, ink.dim]]) { curve(c, v, ALL, row(r), range, see(color, soft), { width: 2.2 }); curve(c, v, ALL, row(r), range, color, { width: 2.6, to: at }); }
  const beside = (n, name, value, on = true) => { const y = p.y[n][0] + p.y[n][1] / 2; text(c, name, p.num, y - 6, p.a, { color: ink.dim }); text(c, value, p.num, y + (small ? 24 : 21), p.b, { weight: 700, color: on ? ink.ink : ink.accent }); };
  beside('pupil', 'pupil size', win.M[i] ? mm : 'no data', win.M[i]);
  beside('gaze', small ? 'gaze' : 'gaze across, down', win.x[i] ? '' : 'no data', win.x[i]);
  if (win.x[i]) { const y = p.y.gaze[0] + p.y.gaze[1] / 2 + (small ? 24 : 21); text(c, `${win.y[i]}`, p.num + 14 + text(c, `${win.x[i]}`, p.num, y, p.b, { weight: 700 }), y, p.b, { weight: 700, color: ink.dim }); }
  // right, below: the channels
  text(c, 'The network gets', p.x, p.low, p.a, { weight: 700 });
  if (gets != 'x') bands(c, win.holes, ALL, gets == 'xmd' ? down : row(gets.toUpperCase()), see(ink.dim, 0.17));
  const lane = (l, n, color, word, value, draw) => {
    const r = row(n), on = has(l), y = r[1] + r[3] / 2;
    if (on) draw(r); else { box(c, ...r, 8, { stroke: ink.line, width: 2, dash: [7, 7] }); text(c, 'the network does not get this', r[0] + r[2] / 2, y + p.a * 0.35, p.a, { align: 'center', color: ink.dim }); }
    text(c, n, p.num, y + (n == 'M' ? 2 : 3), p.b + 6, { weight: 700, color: on ? color : ink.dim, alpha: on ? 1 : 0.5 });
    if (on) { text(c, value, p.num + 34, y + (n == 'M' ? 1 : 2), p.b, { weight: 700 }); text(c, word, p.num, y + (small ? 28 : 25), p.a, { color: ink.dim }); }
  };
  lane('x', 'X', ink.c1, has('m') && !win.M[i] ? 'filled' : 'value', mm, (r) => {
    const marks = gets == 'xmd', o = (to) => ({ width: 2.8, to, skip: marks ? (k) => !win.M[k] : () => false });
    curve(c, win.X, ALL, r, win.mm, see(ink.c1, soft), o()); curve(c, win.X, ALL, r, win.mm, ink.c1, o(at));
    if (marks) for (const [a, k] of win.holes) if (k > 2) curve(c, win.X, ALL, r, win.mm, see(ink.c1, a <= at ? 0.95 : soft), { width: 2.4, dash: [3, 6], skip: (q) => q < a - 1 || q >= a + k });
  });
  lane('m', 'M', ink.c2, win.M[i] ? 'measured' : 'not measured', `${win.M[i]}`, (r) => { bands(c, ones(win.M), ALL, r, see(ink.c2, soft)); bands(c, ones(win.M), ALL, r, ink.c2, at); });
  lane('d', 'D', ink.pop, 'time gap', `${win.D[i].toFixed(2)} s`, (r) => { c.save(); c.globalAlpha *= soft; ramps(c, win.D, ALL, r, win.top, ink.pop); c.restore(); ramps(c, win.D, ALL, r, win.top, ink.pop, at); });
  // time
  for (let s = 0; s <= 10; s += 2) text(c, s == 10 ? '10 s' : `${s}`, p.x + (p.w * s) / 10, p.axis, small ? 22 : 17, { align: s ? (s == 10 ? 'right' : 'center') : 'left', color: ink.dim });
  c.beginPath(); c.moveTo(now, up[1] - 8); c.lineTo(now, down[1] + down[3] + 4); pen(c, ink.ink, 2); c.globalAlpha = 0.75; c.stroke(); c.globalAlpha = 1;
  disc(c, now, up[1] - 8, small ? 8 : 6, ink.ink);
}, { still: 6.4, from: 1.4, narrow: [560, 794] });
// Pause button and time bar below the drawing; a drag on the curves moves the time as well
{
  const bar = $('#seek'), play = make('button', { type: 'button', className: 'play' }), range = make('input', { type: 'range', className: 'range', min: 0, max: 100, value: 0, ariaLabel: 'Position in the ten seconds' }), canvas = $('#tracker canvas');
  const show = () => { play.innerHTML = tracker.on ? PAUSE : PLAY; play.ariaLabel = tracker.on ? 'Pause' : 'Play'; };
  const go = (s) => { tracker.on = false; tracker.t = clamp(s, 0, 9.98); show(); };
  play.onclick = () => { tracker.on = !tracker.on; show(); };
  range.oninput = () => go(range.value / 10);
  follow = (s) => { range.value = s * 10; range.style.setProperty('--p', s * 10 + '%'); };
  canvas.onpointerdown = canvas.onpointermove = (e) => {
    const r = canvas.getBoundingClientRect(), p = PLAN(r.width < 560), x = ((e.clientX - r.left) / r.width) * p.W;
    if ((e.type == 'pointerdown' || e.buttons) && x > p.x - 12 && x < p.x + p.w + 12) go((10 * (x - p.x)) / p.w);
  };
  bar.append(play, range);
  show();
}
const longest = (w) => w.holes.reduce((a, b) => (b[1] > a[1] ? b : a));
const tell = () => {
  const [accuracy, f1, auc, words] = INPUT[gets], [e1, e2, e3] = $$('#scores .meter');
  [[e1, accuracy], [e2, f1], [e3, auc]].forEach(([e, v]) => meter(e, v, { max: 100, digits: 1, unit: '%' }));
  $('#input-read').innerHTML = words(win ? (win.X[longest(win)[0]] / 100).toFixed(2) : '');
  tracker.paint();
};
seg($('#input'), (v) => { gets = v; tell(); });
recorded.then((windows) => {
  const row = strip($('#windows'), windows.map((w) => ({
    label: `${w.lost}% lost`, high: 92,
    draw(c, W, H) { bands(c, w.holes, ALL, [0, 0, W, H], see(ink.dim, 0.24)); curve(c, w.pupil, ALL, [6, 16, W - 12, H - 32], w.mm, ink.pop, { width: 3 }); },
  })), (i) => { win = windows[i]; const wide = longest(win); tracker.t = calm.matches ? (wide[0] + wide[1] / 2) / RATE : Math.max(0, win.holes.find(([, k]) => k > 1)[0] / RATE - 0.7); if (gets == 'x') tell(); });
  win = windows[2];
  row.pick(2);
});

// ---- the boards: ms per window, windows per second, watts, windows per joule for one-way and two-way (Figure 5, read by scripts/demo_data/mambagaze.py) ----
const BOARDS = {
  nano: ['Orin Nano', { s4: [[20.3, 49.4, 13.37, 3.7], [37.8, 26.5, 15, 1.8]], s4d: [[10.9, 91.8, 8.54, 10.7], [21.2, 47.3, 9.8, 4.8]], mamba: [[15.2, 66, 4.95, 13.5], [30.3, 33, 4.97, 6.7]] }],
  nx: ['Orin NX', { s4: [[48.8, 20.5, 9.72, 2.1], [93.8, 10.7, 10.15, 1.1]], s4d: [[11.9, 84.2, 9.53, 8.8], [22.5, 44.4, 10.87, 4.1]], mamba: [[18.2, 54.9, 6.32, 8.7], [36.5, 27.4, 6.56, 4.2]] }],
  agx: ['AGX Orin', { s4: [[26, 38.4, 7.37, 5.2], [50.5, 19.8, 7.6, 2.6]], s4d: [[9.5, 105.1, 6.26, 16.8], [18.4, 54.5, 6.7, 8.1]], mamba: [[14.1, 71, 4.51, 15.8], [28.2, 35.5, 4.75, 7.5]] }],
};
const KIND = { s4: ['S4', [52.8, 54.3], 'c1'], s4d: ['S4D', [53.1, 53], 'c2'], mamba: ['Mamba-2', [52.7, 55.3], 'pop'] };
const pick = { board: 'nano', kernel: 'mamba', way: 1 }, chosen = () => BOARDS[pick.board][1][pick.kernel][pick.way];
const PLOT = { L: 62, R: 598, T: 54, B: 404 }, costX = (ms) => mix(PLOT.L, PLOT.R, ms / 100), costY = (watts) => mix(PLOT.B, PLOT.T, watts / 16);
const dots = Object.fromEntries(Object.keys(KIND).map((k) => [k, BOARDS.nano[1][k].map((v) => [v[0], v[2]])]));
const cost = stage($('#cost'), (c, t, small) => {
  const s = small ? 23 : 17;
  if (t > 2.5 && cost.on) cost.on = false;
  for (const k in dots) dots[k].forEach((d, i) => [0, 2].forEach((n, j) => { d[j] += (BOARDS[pick.board][1][k][i][n] - d[j]) * (calm.matches ? 1 : 0.13); }));
  for (let w = 0; w <= 16; w += 4) { c.beginPath(); c.moveTo(PLOT.L, costY(w)); c.lineTo(PLOT.R, costY(w)); pen(c, w ? ink.line : ink.dim, 1.5); c.stroke(); text(c, `${w}`, PLOT.L - 12, costY(w) + 6, s, { align: 'right', color: ink.dim }); }
  for (let m = 0; m <= 100; m += small ? 50 : 25) text(c, `${m}`, costX(m), PLOT.B + 26, s, { align: 'center', color: ink.dim });
  text(c, 'Board power (W)', 16, 28, s, { weight: 600 }); text(c, 'Time per window (ms)', PLOT.R, PLOT.B + 54, s, { weight: 600, align: 'right' });
  text(c, 'lower left is better', PLOT.R, PLOT.B - 14, s, { color: ink.dim, align: 'right' });
  for (const k in dots) {
    const [name, , tone] = KIND[k], color = ink[tone], [a, b] = dots[k].map(([ms, w]) => [costX(ms), costY(w)]), ours = k == 'mamba';
    c.beginPath(); c.moveTo(...a); c.lineTo(...b); pen(c, see(color, 0.45), 4); c.stroke();
    [a, b].forEach(([x, y], i) => {
      if (k == pick.kernel && i == pick.way) disc(c, x, y, 23, see(color, 0.22));
      disc(c, x, y, i && ours ? 13 : 10, color);
      if (!i) disc(c, x, y, 5.5, ink.raised);
    });
    text(c, ours ? 'MambaGaze' : name, ours ? b[0] + 30 : Math.min(b[0], PLOT.R - 14), b[1] + (ours ? 8 : -24), s + 2, { weight: 700, color, align: ours ? 'left' : 'center' });
  }
}, { still: 1.4, narrow: [620, 470] });
const tiles = stage($('#second'), (c, t, small) => {
  if (t > 1.5 && tiles.on) tiles.on = false;
  const [, n] = chosen(), u = clamp(t), color = ink[KIND[pick.kernel][2]], done = n * u, s = small ? 24 : 18;
  text(c, 'One second of work, at real speed', 20, 34, s, { weight: 600 });
  text(c, Math.min(n, done).toFixed(done < n ? 0 : 1), 500, 38, 34, { weight: 700, align: 'right', color, space: -0.02 });
  for (let k = 0; k < 105; k++) { const x = 20 + (k % 15) * 32.3, y = 60 + Math.floor(k / 15) * 32, on = clamp(done - k); box(c, x, y, 26, 24, 5, { fill: see(ink.dim, 0.13) }); if (on > 0) box(c, x, y, 26 * on, 24, 5 * on, { fill: color }); }
}, { still: 1.4, narrow: [520, 292] });
function costs() {
  const [ms, , watts, joule] = chosen(), [name, score] = KIND[pick.kernel], ours = pick.kernel == 'mamba' && pick.way, [board, table] = BOARDS[pick.board], mine = table.mamba[1], [e1, e2, e3, e4] = $$('#costs .meter');
  meter(e1, ms, { max: 100, digits: 1, unit: ' ms' }); meter(e2, watts, { max: 16, digits: 2, unit: ' W' }); meter(e3, joule, { max: 17, digits: 1 }); meter(e4, score[pick.way], { max: 100, digits: 1, unit: '%' });
  $('#cost-read').innerHTML = ours ? `On the ${board}, MambaGaze answers for ten seconds of gaze data in <b>${ms.toFixed(1)} ms</b> and draws <b>${watts.toFixed(2)} W</b>. Its average macro-F1 of 55.3% is the highest of the six.`
    : `On the ${board}, the ${pick.way ? 'two-way' : 'one-way'} ${name} needs <b>${ms.toFixed(1)} ms</b> and draws <b>${watts.toFixed(2)} W</b>. MambaGaze needs ${mine[0].toFixed(1)} ms and ${mine[2].toFixed(2)} W, with an average macro-F1 of 55.3% against ${score[pick.way].toFixed(1)}%.`;
  for (const s of [tiles, cost]) { s.t = calm.matches ? 1.4 : 0; s.on = !calm.matches; }
}
seg($('#board'), (v) => { pick.board = v; costs(); });
const kernels = seg($('#kernel'), (v) => { pick.kernel = v; costs(); }), ways = seg($('#ways'), (v) => { pick.way = +v; costs(); });
$('#cost canvas').onclick = (e) => {
  const r = e.target.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 620, y = ((e.clientY - r.top) / r.height) * 470;
  const near = Object.entries(dots).flatMap(([k, d]) => d.map(([ms, w], i) => [Math.hypot(costX(ms) - x, costY(w) - y), k, i])).sort((a, b) => a[0] - b[0])[0];
  if (near[0] < 40) { kernels.set(near[1]); ways.set(near[2]); }
};

// ---- the walk-through ----
// Ten rows of 500 steps as a small picture that is drawn large
function plate(rows, color, alpha) {
  const v = make('canvas', { width: LONG, height: rows.length }), c = v.getContext('2d'), p = c.createImageData(LONG, rows.length);
  rows.forEach((row, y) => row.forEach((a, x) => p.data.set([...bits(color), 255 * alpha(a)], 4 * (y * LONG + x))));
  c.putImageData(p, 0, 0);
  return v;
}
Promise.all([recorded, load('/data/mambagaze/channels.5c5d5655.json')]).then(([windows, { rows, pupil, ratings }]) => {
  const w = windows[2], coded = rows.map((r) => encode(r, -1)), top = Math.log1p(Math.max(...coded.flatMap((r) => r.D))), seen = pupil.filter(Boolean), range = [Math.min(...seen) - 5, Math.max(...seen) + 5];
  let plates;
  const paint = () => { plates = [plate(coded.map((r) => r.X), ink.c1, (v) => 0.06 + 0.92 * (v / 99)), plate(coded.map((r) => r.M), ink.c2, (v) => 0.85 * v), plate(coded.map((r) => r.D), ink.pop, (v) => (v ? 0.25 + 0.75 * (Math.log1p(v) / top) : 0.05))]; };
  paint();
  themed.push(paint);
  const NAMES = [['X', 'c1', '10 values'], ['M', 'c2', '10 masks'], ['D', 'pop', '10 time gaps']];
  const sheet = (c, k, x, y, wide, high, to = 1) => { c.imageSmoothingEnabled = false; if (to > 0) c.drawImage(plates[k], 0, 0, LONG * to, 10, x, y, wide * to, high); };
  const read = (c, small, go, back) => {                       // the 30 rows between the two readers
    const x = small ? 30 : 110, wide = small ? 500 : 900, y = small ? 190 : 150, high = 60, n = small ? 24 : 44, ends = x + wide;
    c.fillStyle = see(ink.pop, 0.1);
    if (back) c.fillRect(ends - wide * back, y - 10, wide * back, 3 * high + 20); else c.fillRect(x, y - 10, wide * go, 3 * high + 20);
    for (let k = 0; k < 3; k++) { sheet(c, k, x, y + k * high, wide, high - 4); if (!small) text(c, NAMES[k][0], x - 22, y + k * high + 38, 26, { weight: 700, align: 'right', color: ink[NAMES[k][1]] }); }
    cells(c, x, y - 78, wide, 40, n, go); cells(c, x, y + 3 * high + 34, wide, 40, n, back, true);
    const s = small ? 26 : 21;
    text(c, 'forward', x, y - 92, s, { weight: 700, alpha: go ? 1 : 0.4 }); text(c, 'backward', ends, y + 3 * high + 104, s, { weight: 700, align: 'right', alpha: back ? 1 : 0.4 });
    if (go && go < 1) reader(c, x + wide * go, y - 58, 3 * high + 62, true);
    if (back && back < 1) reader(c, ends - wide * back, y - 10, 3 * high + 64, false);
  };
  player($('#walk'), (c, k, u, t, small) => {
    const s = small ? 24 : 18;
    if (k == 0) {                                              // eye, view and three curves
      const at = clamp(t / 5) * (LONG - 1), m = moment(w, at), x = small ? 24 : 430, wide = small ? 512 : 640, y = small ? [268, 392, 500] : [66, 208, 330], h = small ? 74 : 92;
      camera(c, small ? [24, 24, 246, 142] : [50, 40, 300, 186], m, s); sight(c, small ? [290, 24, 246, 142] : [50, 246, 300, 169], w, m);
      text(c, 'eye camera', small ? 147 : 200, small ? 196 : 213, s, { align: 'center', color: ink.dim }); text(c, 'view of the glasses', small ? 413 : 200, small ? 196 : 274, s, { align: 'center', color: ink.dim });
      [['pupil size', w.pupil, w.mm], ['gaze, left to right', w.x, w.px], ['gaze, up and down', w.y, w.px]].forEach(([name, v, r], n) => { const at4 = [x, y[n], wide, h]; bands(c, w.gaps, ALL, at4, see(ink.dim, 0.17), at); curve(c, v, ALL, at4, r, ink.ink, { width: 2.8, to: at }); text(c, name, x, y[n] - 12, s, { color: ink.dim }); });
    }
    if (k == 1) {                                              // four windows with their ratings
      const x = small ? 20 : 60, wide = small ? 520 : 1000, y = small ? 170 : 130, h = small ? 150 : 170, one = wide / 4, over = [0, pupil.length - 1], lost = holes(pupil.map((v) => (v ? 1 : 0)));
      bands(c, lost, over, [x, y - 12, wide, h + 24], see(ink.dim, 0.17));
      curve(c, pupil, over, [x, y, wide, h], range, ink.ink, { width: small ? 2 : 2.6, to: over[1] * ease(part(t, 0, 1.4)) });
      ratings.forEach((r, n) => {
        const on = ease(part(t, 1.3 + n * 0.45, 1.8 + n * 0.45)), high = r > 4, l = x + n * one;
        c.globalAlpha = on;
        box(c, l + 5, y - 26, one - 10, h + 52, 14, { stroke: high ? ink.pop : ink.dim, width: 3 });
        text(c, '10 s', l + one / 2, y - 42, s + 2, { align: 'center', color: ink.dim });
        text(c, `${r}`, l + one / 2, y + h + 82, small ? 50 : 52, { weight: 700, align: 'center', color: high ? ink.pop : ink.ink });
        text(c, high ? 'high load' : 'low load', l + one / 2, y + h + 116, s + 1, { weight: 600, align: 'center', color: high ? ink.pop : ink.dim });
        c.globalAlpha = 1;
      });
    }
    if (k == 2) {                                              // 30 rows appear
      const x = small ? 30 : 270, wide = small ? 500 : 800, h = small ? 126 : 116, y = small ? 60 : 44, pitch = small ? 176 : 136;
      NAMES.forEach(([l, tone, words], n) => {
        const to = ease(part(t, 0.2 + n * 1.3, 1.5 + n * 1.3)), py = y + n * pitch;
        c.globalAlpha = clamp(to * 4);
        if (small) { const a = text(c, l, x, py - 12, 32, { weight: 700, color: ink[tone] }); text(c, words, x + a + 12, py - 12, 25); }
        else { text(c, l, 60, py + 74, 50, { weight: 700, color: ink[tone] }); text(c, words, 112, py + 68, 22); }
        c.globalAlpha = 1;
        sheet(c, n, x, py, wide, h, to);
      });
    }
    if (k == 3) read(c, small, ease(part(u, 0.08, 0.86)), 0);
    if (k == 4) read(c, small, 1, Math.max(ease(part(u, 0.08, 0.86)), 1e-4));
    if (k == 5) {                                              // weights, one layer, answer
      const x = small ? 30 : 70, wide = small ? 500 : 520, n = 26, y = small ? [110, 250] : [150, 330], on = ease(part(t, 0.4, 1.6)), out = ease(part(t, 1.9, 2.6)), last = ease(part(t, 2.9, 3.6));
      const weight = (i, b) => 8 + 58 * (Math.exp(-(((i - (b ? 17 : 8)) / 2.4) ** 2)) + 0.45 * Math.exp(-(((i - (b ? 5 : 20)) / 1.8) ** 2)));
      y.forEach((py, b) => {
        text(c, b ? 'backward' : 'forward', x, py - 78, s, { weight: 700 });
        cells(c, x, py, wide, 34, n, 1, !!b);
        for (let i = 0; i < n; i++) { const h = weight(i, b) * on; box(c, x + (i * wide) / n + 3, py - 8 - h, wide / n - 6, h, 4, { fill: ink.ink }); }
      });
      const bx = small ? 190 : 690, by = small ? 340 : 186, bw = 180, bh = small ? 86 : 116;
      c.globalAlpha = out;
      if (small) arrow(c, 280, 292, 280, 332, { width: 4, head: 12 }); else { arrow(c, 604, 167, 682, 220, { width: 4, head: 12 }); arrow(c, 604, 347, 682, 270, { width: 4, head: 12 }); }
      box(c, bx, by, bw, bh, 16, { fill: ink.tint, stroke: ink.pop, width: 3 }); text(c, 'Linear layer', bx + bw / 2, by + bh / 2 + 9, small ? 27 : 25, { weight: 700, align: 'center' });
      c.globalAlpha = last;
      const ends = small ? [[30, 484], [290, 484]] : [[930, 88], [930, 288]], aw = small ? 240 : 150, ah = small ? 100 : 112;
      if (small) { arrow(c, 250, 432, 170, 476, { width: 4, head: 12 }); arrow(c, 310, 432, 390, 476, { width: 4, head: 12 }); } else { arrow(c, 878, 222, 922, 164, { width: 4, head: 12 }); arrow(c, 878, 266, 922, 324, { width: 4, head: 12 }); }
      [['Low', 'rated 1 to 4'], ['High', 'rated 5 to 9']].forEach(([name, note], i) => { const [ax, ay] = ends[i]; box(c, ax, ay, aw, ah, 16, { fill: ink.pop }); text(c, name, ax + aw / 2, ay + ah / 2 + 4, 34, { weight: 700, align: 'center', color: ink.bg }); text(c, note, ax + aw / 2, ay + ah / 2 + 34, small ? 24 : 18, { align: 'center', color: ink.bg }); });
      c.globalAlpha = 1;
    }
  }, { narrow: [560, 620] });
});

// ---- ten models by their two scores; the thin lines join points with the same average ----
const MODELS = [['CNN', 47.4, 54.6, 14, 5], ['Transformer', 49.3, 53.2, -14, 5, 'end'], ['ResNet', 50.1, 52.6, 14, 14], ['VGG', 49.8, 53.7, 14, 2], ['S4 one-way, S4D', 56.4, 49.3, -14, -4, 'end'], ['', 56.4, 49.9], ['', 56.4, 49.6], ['S4 two-way', 56.7, 51.9, -14, 5, 'end'], ['Mamba-2 one-way', 58.3, 47, -14, 5, 'end'], ['MambaGaze', 59.2, 51.5, 0, -18, 'middle']];
{
  const X = (v) => 44 + (v - 45) * 31.5, Y = (v) => 372 - (v - 46) * 32, put = (words, x, y, more = {}) => Object.assign(svg('text', { x, y, ...more }), { textContent: words }), g = [];
  for (const average of [51, 53, 55]) { const s = 2 * average, a = Math.max(45, s - 56), b = Math.min(61, s - 46); g.push(svg('path', { d: `M${X(a)} ${Y(s - a)}L${X(b)} ${Y(s - b)}`, class: 'grid', 'stroke-dasharray': '5 6' }), put(average == 51 ? 'average 51%' : `${average}%`, X(a) + 6, 46)); }
  for (const v of [46, 50, 54]) g.push(put(v, 34, Y(v) + 5, { 'text-anchor': 'end' }));
  for (const v of [46, 50, 54, 58]) g.push(put(v, X(v), 394, { 'text-anchor': 'middle' }));
  g.push(svg('path', { d: 'M44 46V372H548', class: 'axis', fill: 'none' }), put('Macro-F1 in CLARE (%)', 548, 420, { 'text-anchor': 'end' }), put('Macro-F1 in CL-Drive (%)', 2, 16));
  MODELS.forEach(([name, x, y, dx, dy, side], i) => { const ours = i == 9, color = ours ? 'var(--pop)' : i > 3 ? 'var(--c1)' : 'var(--base)'; g.push(svg('circle', { cx: X(x), cy: Y(y), r: ours ? 10 : 6.5, style: `fill:${color}` })); if (name) g.push(put(name, X(x) + dx, Y(y) + dy, { 'text-anchor': side || 'start', class: ours ? 'end' : '', style: `fill:${color}` })); });
  $('#field').replaceChildren(...g);
}
