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

// WM-Bench: moving picture, replay of a memory, memory size, two instructions, list length, walk-through

// ---- the policies ----
// A memory is a list of entries, newest first; in a full memory the last one leaves. frames: [[seconds, name, name, ...], ...].
// fifo: every name becomes a new entry. lru: a name that is held already moves to the front. first: lru that lets in the first name of each frame.
// Returns for each frame the memory after each of its names.
function replay(frames, rule, size) {
  let held = [], next = 0;
  return frames.map(([, ...names]) => names.map((name, place) => {
    if (rule != 'first' || !place) {
      const old = rule != 'fifo' && held.find((e) => e.name == name);
      held = [{ name, id: old ? old.id : next++ }, ...held.filter((e) => e != old)].slice(0, size);
    }
    return held;
  }));
}
const ends = (frames, rule, size) => replay(frames, rule, size).map((steps) => steps.at(-1));
// The memory at one moment: before and after the latest frame, and how far that change is
const moment = (frames, after, now) => { const g = frames.findLastIndex((f) => f[0] <= now); return { g, names: frames[g].slice(1), before: after[g - 1] || [], after: after[g], u: ease((now - frames[g][0]) / 0.2) }; };

// First seconds of the video in Figure 1 of the paper: names from Qwen3-VL, and the three frames of that figure
const BAG = [[0, 'phone', 'toy', 'cloth', 'book', 'chair', 'sofa'], [0.25, 'table', 'box', 'remote control'], [0.5, 'shoe', 'couch', 'trash can'], [1, 'hand'], [1.25, 'container', 'watch', 'sock'], [1.5, 'bottle', 'cup', 'trash bin', 'leg', 'foot'], [2, 'floor', 'shoes', 'pants', 'hands'], [2.25, 'small container', 'wooden table', 'refrigerator', 'jeans', 'chair leg'], [2.5, 'bin', 'door handle'], [2.75, 'bag', 'chair', 'wall'], [3, 'sweater'], [3.25, 'trash can', 'plastic bag', 'shirt sleeve', 'shoe', 'arm'], [3.5, 'bucket', 'lid', 'cabinet'], [3.75, 'plastic container', 'watch', 'trash bin'], [4, 'hand', 'box', 'table', 'book'], [4.25, 'suitcase', 'handle'], [5, 'tray', 'hands', 'chair']];
const HELD = { fifo: ends(BAG, 'fifo', 7), lru: ends(BAG, 'lru', 7), first: ends(BAG, 'first', 7) };
const FILM = [[2, '/data/wm-bench/frame-200.a1a14892.webp'], [2.75, '/data/wm-bench/frame-275.3eb3a3cb.webp'], [5.18, '/data/wm-bench/frame-518.ce018cf1.webp']].map(([at, src]) => ({ at, img: make('img', { src }) }));
Promise.allSettled(FILM.map((f) => f.img.decode())).then(() => themed.forEach((f) => f()));

// ---- pieces of the drawings ----
const long6 = (color) => (color.length == 4 ? `#${[...color.slice(1)].map((s) => s + s).join('')}` : color), tone = (a, b, u) => blend(long6(a), long6(b), u);   // blend() for #fff, too
const clock = (s) => (s < 60 ? `${s.toFixed(2)} s` : `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`);
function digits(c, words, x, y, size, options) {          // cells of the same width, so that a running clock stands still
  for (const s of words) { const w = size * (/\d/.test(s) ? 0.6 : /\w/.test(s) ? 0.52 : 0.27); text(c, s, x + w / 2, y, size, { ...options, align: 'center' }); x += w; }
}
function short(c, words, wide, size, weight = 500) {      // cuts a long name so that it fits
  c.font = `${weight} ${size}px DM,DM-fallback,sans-serif`;
  if (c.measureText(words).width <= wide) return words;
  while (words.length > 2 && c.measureText(words + '…').width > wide) words = words.slice(0, -1);
  return words.trimEnd() + '…';
}
function wrap(c, words, x, y, wide, size, options = {}) { // text in lines; returns the y of the line after it
  let line = '';
  c.font = `${options.weight || 400} ${size}px DM,DM-fallback,sans-serif`;
  const all = words.split(' ').reduce((rows, w) => { if (line && c.measureText(`${line} ${w}`).width > wide) { rows.push(line); line = w; } else line = line ? `${line} ${w}` : w; return rows; }, []);
  for (const row of [...all, line]) { text(c, row, x, y, size, options); y += size * 1.3; }
  return y;
}
function chip(c, words, x, y, w, h, size, { fill = ink.panel, color = ink.ink, stroke, dash, weight = 500, alpha = 1, middle } = {}) {
  c.save();
  c.globalAlpha *= alpha;
  box(c, x, y, w, h, Math.min(10, h * 0.28), { fill, stroke, dash, width: 2 });
  if (words) text(c, short(c, words, w - size, size, weight), middle ? x + w / 2 : x + size * 0.55, y + h / 2 + size * 0.35, size, { weight, color, align: middle ? 'center' : 'left' });
  c.restore();
}
function photo(c, k, x, y, w) {
  const { img } = FILM[k], h = (w * 9) / 16;
  c.save(); c.beginPath(); c.roundRect(x, y, w, h, 14); c.clip();
  if (img.naturalWidth) c.drawImage(img, x, y, w, h); else { c.fillStyle = ink.panel; c.fillRect(x, y, w, h); }
  c.restore();
}
function stamp(c, words, x, y, size = 19) {               // light text on a dark plate, for pictures
  c.font = `600 ${size}px DM,DM-fallback,sans-serif`;
  const w = c.measureText(words).width + size * 1.2;
  box(c, x, y, w, size * 1.75, 8, { fill: 'rgba(8,10,12,.78)' });
  text(c, words, x + size * 0.6, y + size * 1.22, size, { weight: 600, color: '#fff' });
}
// Memory m as a column of slots, newest name on top: {x, y, w, h, gap, size, rows, font}. A name that is needed is coloured, from(entry, place) says where a new name starts.
function memory(c, m, { before, after, u }, need, from = (e, [x, y]) => [x - 60, y]) {
  const { x, y, w, h, gap, size, font, rows = size } = m, cols = Math.ceil(size / rows);
  const at = (i) => { const col = Math.min(cols - 1, Math.floor(i / rows)); return [x + col * (w + gap), y + (i - col * rows) * (h + gap)]; };
  const draw = (e, [px, py], alpha, lost) => { const on = need.includes(e.name); chip(c, e.name, px, py, w, h, font, { alpha, fill: on ? (lost ? ink.c2 : ink.pop) : ink.panel, color: on ? ink.bg : ink.ink, weight: on ? 700 : 500 }); };
  for (let i = 0; i < size; i++) box(c, ...at(i), w, h, Math.min(10, h * 0.28), { stroke: ink.line, dash: [5, 6] });
  const old = (e) => before.findIndex((b) => b.id == e.id), fresh = after.filter((e) => old(e) < 0).length;
  before.forEach((e, i) => { if (!after.some((a) => a.id == e.id)) { const now = mix(i, Math.min(i + fresh, size + 0.7), u); draw(e, at(now % 1 ? i : now).map((v, k) => (k ? v + (now - i) * (h + gap) * (now % 1 ? 1 : 0) : v)), (1 - part(now, size - 0.6, size + 0.6)) * (1 - part(u, 0.6, 1)), true); } });
  for (let i = after.length - 1; i >= 0; i--) { const j = old(after[i]), b = at(i), a = j < 0 ? from(after[i], b) : at(j); draw(after[i], [mix(a[0], b[0], u), mix(a[1], b[1], u)], j < 0 ? u : 1); }
}
const CELL = { held: ['pop', 1], dropped: ['c2', 0.3], never: ['dim', 0.09] };       // colour and height of a check in the lanes
function lanes(c, clip, x, y, w, pitch, now) {
  const X = (t) => x + (w * (t - clip.from)) / (clip.to + 1 - clip.from), high = pitch * 0.74;
  clip.checks.forEach(([t], i) => {
    const a = X(t), b = X(clip.checks[i + 1]?.[0] ?? clip.to + 1);
    for (const [name, state] of clip.cells[i]) {
      const [color, share] = CELL[state], tall = Math.max(2, high * share);
      c.globalAlpha = t <= now ? 1 : 0.3;
      c.fillStyle = ink[color];
      c.fillRect(a, y + clip.objects.indexOf(name) * pitch + (high - tall) / 2, Math.max(2, b - a - (w > 300 ? 2 : 1)), tall);
    }
  });
  c.globalAlpha = 1;
  return X;
}

// ---- moving picture beside the title ----
const FATES = [[67.6, 'c2', 1], [12.3, 'pop', 1], [11, 'base', 1], [9.1, 'base', 0.45]];
const pieces = FATES.flatMap(([n, color, alpha], k) => Array.from({ length: Math.ceil(n) }, (_, i) => ({ k, i, wide: Math.min(1, +(n - i).toFixed(1)), color, alpha })));
let whole = 0, split = 0;                                 // 99 whole squares, and one that is made of the three rests
for (const p of pieces) { if (p.wide == 1) p.start = whole++; else { p.start = 99; p.shift = split; split += p.wide; } }
teaser((c, time, small) => {
  const t = time % 17.6, W = small ? 720 : 1200, left = small ? 24 : 60;
  label(c, 'WM', '-Bench', 'arXiv 2026', left, small ? 48 : 54);
  const head = (a, b) => { fit(c, a, W / 2, small ? 106 : 120, small ? 37 : 50, W - 80, { weight: 700, align: 'center', space: -0.02 }); fit(c, b, W / 2, small ? 141 : 164, small ? 22 : 26, W - 80, { color: ink.dim, align: 'center' }); };
  // 1. the bag falls out of a small memory
  let a = fade(t, 0, 7.6, 0.5);
  if (a) {
    c.globalAlpha = a;
    head('A small memory drops the bag before it is needed', 'First-in, first-out memory of seven object names');
    const now = 2 + 3.32 * part(t, 0.5, 6.4), m = moment(BAG, HELD.fifo, now), k = FILM.findLastIndex((f) => f.at <= now), wide = small ? 344 : 610, y = small ? 172 : 196;
    photo(c, k, left, y, wide);
    stamp(c, `${FILM[k].at.toFixed(2)} s`, left + 12, y + 12, small ? 20 : 21);
    stamp(c, short(c, m.names.join(', '), wide - 60, small ? 20 : 23, 600), left + 12, y + (wide * 9) / 16 - (small ? 47 : 53), small ? 20 : 23);
    memory(c, { x: small ? 396 : 740, y, w: small ? 300 : 400, h: small ? 40 : 42, gap: small ? 7 : 8, size: 7, font: small ? 23 : 24 }, m, ['bag'], (e, b) => [b[0] - 150, b[1]]);
    const line = small ? 556 : 606, X = (s) => mix(left, W - left, (s - 2) / 3.4);
    box(c, X(2), line, X(5.4) - X(2), 8, 4, { fill: ink.line });
    for (const [from, to, color] of [[2, 2.75, ink.base], [2.75, 3.25, ink.pop], [3.25, 5.4, ink.c2]]) if (now > from) box(c, X(from), line, X(Math.min(now, to)) - X(from), 8, 4, { fill: color });
    c.beginPath(); c.arc(X(now), line + 4, 10, 0, 7); c.fillStyle = ink.ink; c.fill();
    for (const [s, words, color, align] of [[2, 'bag not named yet', ink.dim, 'left'], [2.75, 'held', ink.pop, 'left'], [3.25, 'dropped at 3.25 s', ink.c2, 'left'], [5.18, small ? 'needed soon' : '5.18 s: needed soon, not held', ink.c2, 'right']]) text(c, words, align == 'right' ? W - left : X(s), line + 40, small ? 20 : 23, { color, align, weight: 600, alpha: ease(part(now, s, s + 0.12)) * (s == 2 ? 1 - ease(part(now, 2.6, 2.75)) : 1) });
    c.globalAlpha = 1;
  }
  // 2. a hundred squares show where needed objects are lost
  a = fade(t, 7.6, 12.6, 0.5);
  if (a) {
    c.globalAlpha = a;
    head('67.6% of needed objects were named, then dropped', small ? 'All needed objects, memory of seven names' : 'Each square is 1% of the needed objects, in the same kind of memory');
    const cell = small ? 23 : 35, gap = small ? 4 : 6, step = cell + gap, rows = small ? 10 : 8, foot = small ? 452 : 520, col = small ? [24, 288, 432, 580] : [60, 540, 760, 970];
    for (const p of pieces) {
      const go = ease(part(t, 8.5 + p.k * 0.12 + p.i * 0.012, 9.5 + p.k * 0.12 + p.i * 0.012));
      const x0 = W / 2 - 10 * step + (p.start % 20) * step + (p.shift || 0) * cell, y0 = (small ? 230 : 270) + Math.floor(p.start / 20) * step;
      c.globalAlpha = a * mix(1, p.alpha, go);
      box(c, mix(x0, col[p.k] + Math.floor(p.i / rows) * step, go), mix(y0, foot - ((p.i % rows) + 1) * step, go), cell * p.wide, cell, p.wide < 0.5 ? 1 : 4, { fill: tone(tone(ink.raised, ink.base, 0.45), ink[p.color], go) });
    }
    [['67.6%', 'named, then dropped'], ['12.3%', 'still held'], ['11.0%', 'never named, used before'], ['9.1%', 'never named, first use']].forEach(([n, words], k) => {
      c.globalAlpha = a * ease(part(t, 9.5 + k * 0.12, 10 + k * 0.12));
      const color = k == 0 ? ink.c2 : k == 1 ? ink.pop : ink.base, big = k ? (small ? 32 : 42) : small ? 50 : 72;
      text(c, n, col[k], foot + (small ? 46 : 62), big, { weight: 700, color, space: -0.03 });
      wrap(c, words, col[k], foot + (small ? 78 : 98), k || small ? 140 : 400, small ? 20 : 22, { weight: 500 });
    });
    c.globalAlpha = 1;
  }
  // 3. a stricter entrance
  a = fade(t, 12.6, 17.6, 0.5);
  if (a) {
    c.globalAlpha = a;
    head('Admitting one name per frame raises retention', small ? 'Share of named, needed objects still held' : 'Retention of an LRU memory of seven names');
    const shut = ease(part(t, 13.6, 14.5)), h = small ? 38 : 46, w = small ? 162 : 176;
    BAG.slice(8, small ? 12 : 13).forEach(([, ...names], i) => names.slice(0, 3).forEach((n, j) => {
      chip(c, n, left + j * (w + 12), (small ? 174 : 220) + i * (h + (small ? 9 : 20)), w, h, small ? 20 : 22, { alpha: j ? 1 - 0.8 * shut : 1, fill: j ? ink.panel : tone(ink.panel, ink.pop, shut), color: j ? ink.ink : tone(ink.ink, ink.bg, shut), weight: j ? 500 : 650 });
    }));
    if (!small) { text(c, 'first name', left, 204, 20, { color: ink.pop, weight: 600 }); text(c, 'other names', left + w + 12, 204, 20, { color: ink.dim, weight: 500 }); }
    [['Every name enters', 0.21, ink.base, 12.9], ['Only the first name enters', 0.369, ink.pop, 14.1]].forEach(([words, v, color, at], i) => {
      const go = ease(part(t, at, at + 0.9)), x = small ? 24 : 680, y = small ? 398 + i * 104 : 226 + i * 158, long = (small ? 470 : 300) / 0.369, thick = i ? (small ? 50 : 66) : small ? 34 : 44, size = i ? (small ? 56 : 66) : small ? 38 : 46;
      text(c, words, x, y + 12, small ? 23 : 25, { weight: 600 });
      box(c, x, y + 26, Math.max(1, long * v * go), thick, 10, { fill: color });
      text(c, v.toFixed(3), x + long * v * go + 14, y + 26 + thick / 2 + size * 0.36, size, { weight: 700, color, space: -0.03, alpha: ease(go * 2) });
    });
    if (!small) text(c, 'Share of the named, needed objects still held (LRU, seven names)', 1140, 590, 21, { color: ink.dim, align: 'right' });
    c.globalAlpha = 1;
  }
}, { still: 11.6, from: 0.5, narrow: [720, 640] });

// ---- replay of a recording ----
const TITLES = { bag: 'The bag', peach: 'Peach, knife', potato: 'Potato, pan', lettuce: 'Lettuce', salt: 'Salt, spoon', yoghurt: 'Yoghurt' };
const RULES = { fifo: 'FIFO', lru: 'LRU', first: 'LRU with first-listed admission' };
let WORDS = [], clips = [], clip, rule = 'fifo', size = 7;
// Fate of every needed object at every check. "last" is the time when an object was named last.
function score(clip, rule, size) {
  const after = ends(clip.frames, rule, size), last = { ...clip.before };
  let g = 0;
  const cells = clip.checks.map(([t, ...need]) => {
    while (clip.frames[g]?.[0] <= t) { for (const n of clip.frames[g].slice(1)) last[n] = clip.frames[g][0]; g++; }
    return need.map((n) => [n, after[g - 1].some((e) => e.name == n) ? 'held' : n in last ? 'dropped' : 'never']);
  });
  const count = (state) => cells.flat().filter((x) => x[1] == state).length;
  return { after, cells, held: count('held'), named: count('held') + count('dropped'), never: count('never') };
}
const kitchen = stage($('#kitchen'), (c, t, small) => {
  if (!clip) return;
  const now = Math.min(clip.to, clip.from + t / 2), m = moment(clip.frames, clip.after, now), k = clip.checks.findLastIndex(([s]) => s <= now), need = clip.checks[k].slice(1);
  const head = (words, x, y = 34) => text(c, words, x, y, 18, { color: ink.dim, weight: 500 });
  // names of the latest frame
  const x = small ? 20 : 30, top = small ? 118 : 118, line = small ? 30 : 38, most = 7;
  head('Qwen3-VL reports', x);
  digits(c, clock(now), x - 2, small ? 82 : 84, small ? 38 : 42, { weight: 700 });
  const shut = rule == 'first', all = m.names;
  if (small) wrap(c, all.slice(0, 7).join(', ') + (all.length > 7 ? ` and ${all.length - 7} more` : ''), 236, 34, 306, 20, { weight: 500, alpha: 0.4 + 0.6 * m.u });
  else {
    all.slice(0, most).forEach((n, i) => {
      const y = top + i * line, on = need.includes(n), out = shut && i;
      text(c, `${i + 1}`, x + 18, y + 24, 17, { color: ink.dim, align: 'right', alpha: out ? 0.45 : 1 });
      chip(c, n, x + 30, y, 262, 34, 21, { fill: on ? ink.pop : 'transparent', color: on ? ink.bg : ink.ink, weight: on ? 700 : 500, alpha: (out ? 0.45 : 1) * (0.3 + 0.7 * m.u) });
      if (out) { c.font = '500 21px DM,DM-fallback,sans-serif'; c.fillStyle = ink.dim; c.fillRect(x + 38, y + 17, Math.min(236, c.measureText(n).width + 8), 2); }
    });
    if (all.length > most) text(c, `and ${all.length - most} more`, x + 42, top + most * line + 20, 18, { color: ink.dim, alpha: shut ? 0.45 : 1 });
    const rows = Math.min(all.length, most), mid = top + 17, low = top + (rows - 1) * line + 17;
    c.strokeStyle = shut ? ink.pop : ink.dim; c.lineWidth = shut ? 5 : 2.5; c.lineCap = 'round';
    if (rows > 1) { c.beginPath(); c.moveTo(332, shut ? mid + 26 : mid); c.lineTo(332, low + (shut ? 12 : 0)); c.stroke(); }
    arrow(c, shut ? 326 : 332, mid, 376, mid, { color: shut ? ink.pop : ink.dim, width: 2.5 });
  }
  // the memory
  const M = small ? { x: 20, y: 152, w: 256, ...(size == 7 ? { h: 57, gap: 8, font: 25 } : { h: 20, gap: 3, font: 17 }) } : size == 7 ? { x: 390, y: 50, w: 310, h: 44, gap: 7, font: 23 } : { x: 390, y: 50, w: 200, h: 29, gap: 6.5, font: 18, rows: 10 };
  const edge = small ? 276 : size == 7 ? 700 : 797;
  head(small ? 'Memory, newest first' : `Memory, ${size} names, newest first`, M.x, small ? 138 : 34);
  memory(c, { ...M, size }, m, need, small ? undefined : (e) => [60, top + Math.min(most, Math.max(0, all.indexOf(e.name))) * line]);
  // the objects of the coming actions
  const nx = small ? 306 : 836, step = small ? 92 : Math.min(92, 350 / need.length), ny = (small ? 372 : 214) - ((need.length - 1) * step) / 2;
  head('Needed soon', nx, small ? 138 : 34);
  need.forEach((n, i) => {
    const i0 = m.after.findIndex((e) => e.name == n), y = ny + i * step, last = clip.frames.slice(0, m.g + 1).findLast((f) => f.includes(n))?.[0] ?? clip.before[n], state = i0 >= 0 ? 'held' : last == null ? 'never' : 'dropped', color = ink[CELL[state][0]];
    if (state == 'held') {
      const col = Math.min(size > 7 && !small ? 1 : 0, Math.floor(i0 / 10)), sx = M.x + col * (M.w + M.gap) + M.w, sy = M.y + (i0 - col * 10) * (M.h + M.gap) + M.h / 2;
      c.globalAlpha = m.u; c.beginPath(); c.moveTo(sx, sy); c.bezierCurveTo(edge + (nx - edge) * 0.55, sy, edge + (nx - edge) * 0.45, y, nx - 2, y); c.strokeStyle = see(ink.pop, 0.55); c.lineWidth = 3.5; c.stroke(); c.globalAlpha = 1;
    }
    c.beginPath(); c.arc(nx + 13, y, 14, 0, 7); c.lineWidth = 3; c.strokeStyle = color; c.setLineDash(state == 'never' ? [5, 5] : []);
    if (state == 'held') { c.fillStyle = color; c.fill(); } else { c.fillStyle = ink.raised; c.fill(); c.stroke(); }
    c.setLineDash([]); c.strokeStyle = state == 'held' ? ink.bg : color; c.beginPath();
    if (state == 'held') { c.moveTo(nx + 6.5, y); c.lineTo(nx + 11, y + 5); c.lineTo(nx + 19.5, y - 5); } else if (state == 'dropped') for (const s of [-1, 1]) { c.moveTo(nx + 8, y - 5 * s); c.lineTo(nx + 18, y + 5 * s); }
    c.stroke();
    text(c, n, nx + 38, y + 9, small ? 27 : 29, { weight: 700, color: state == 'never' ? ink.dim : ink.ink });
    text(c, state == 'held' ? 'held' : state == 'never' ? 'not named yet' : `${small ? '' : 'dropped, '}named ${(now - last).toFixed(now - last < 10 ? 1 : 0)} s ago`, nx + 38, y + 35, 18, { color, weight: 600 });
  });
  // all checks of the stretch
  const lx = small ? 128 : 190, ly = small ? 668 : 448, lw = (small ? 540 : 1090) - lx, pitch = Math.min(54, 116 / clip.objects.length);
  const X = lanes(c, clip, lx, ly, lw, pitch, now), foot = ly + clip.objects.length * pitch;
  clip.objects.forEach((n, i) => text(c, n, x, ly + i * pitch + pitch * 0.37 + 7, 19, { weight: 600, color: need.includes(n) ? ink.ink : ink.dim }));
  c.fillStyle = ink.ink; c.fillRect(X(now) - 1.25, ly - 12, 2.5, foot - ly + 12); c.beginPath(); c.arc(X(now), ly - 14, 6, 0, 7); c.fill();
  text(c, clock(clip.from).replace(/\.00/, ''), lx, foot + 24, 17, { color: ink.dim });
  text(c, clock(clip.to).replace(/\.00/, ''), lx + lw, foot + 24, 17, { color: ink.dim, align: 'right' });
  // play bar
  $('#k-at').value = (1000 * (now - clip.from)) / (clip.to - clip.from);
  $('#k-at').style.setProperty('--p', $('#k-at').value / 10 + '%');
  if (now >= clip.to && kitchen?.on) { kitchen.on = false; sign(); }
}, { auto: false, narrow: [560, 830] });
const sign = () => { $('#k-play').innerHTML = kitchen.on ? PAUSE : PLAY; $('#k-play').ariaLabel = kitchen.on ? 'Pause' : 'Play'; };
$('#k-play').onclick = () => { if (!kitchen.on && kitchen.t >= 2 * (clip.to - clip.from)) kitchen.t = 0; kitchen.on = !kitchen.on; sign(); };
$('#k-at').oninput = (e) => { const at = e.target.value / 1000; kitchen.on = false; kitchen.t = at * 2 * (clip.to - clip.from); sign(); };
function judge() {                                        // counts for all three policies, for the chosen stretch and size
  for (const p of clips) Object.assign(p, score(p, rule, size));
  for (const r in RULES) { const s = score(clip, r, size), e = $('#k-' + r); e.classList.toggle('base', r != rule); meter(e, s.held, { max: s.named, digits: 0, unit: ` of ${s.named}` }); }
  $('#k-read').innerHTML = `The model had named the needed object in ${clip.named} of ${clip.named + clip.never} checks. ${RULES[rule]} with <b>${size} names</b> held it in <b>${clip.held}</b> of them.`;
  themed.forEach((f) => f());
}
let file;
const names = async () => { WORDS = (await (file ??= load('/data/wm-bench/kitchens.b5a3e6e2.json'))).words; return file; };
async function begin() {
  const all = await names(), named = ([t, ...list]) => [t, ...list.map((i) => all.words[i])];
  clips = Object.entries(all.parts).map(([key, p]) => ({ label: TITLES[key], from: p.from, to: p.to, frames: p.frames.map(named), checks: p.checks.map(named), before: Object.fromEntries(Object.entries(p.before).map(([i, t]) => [WORDS[i], t])) }));
  for (const p of clips) { p.objects = [...new Set(p.checks.flatMap((r) => r.slice(1)))]; Object.assign(p, score(p, rule, size)); p.high = 84; p.draw = (c, w, h) => lanes(c, p, 14, 16, w - 28, (h - 26) / p.objects.length, 1e9); }
  clip = clips[0];
  strip($('#k-list'), clips, (i) => { clip = clips[i]; judge(); kitchen.t = 0; kitchen.on = !calm.matches; sign(); });
  seg($('#k-rule'), (v) => { rule = v; judge(); });
  seg($('#k-size'), (v) => { size = +v; judge(); });
  judge();
  if (calm.matches) kitchen.t = 10.36;
  else new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); kitchen.on = true; sign(); } }, { threshold: 0.5 }).observe($('#kitchen'));
}
const near = (box, start) => new IntersectionObserver(([e], me) => { if (e.isIntersecting) { me.disconnect(); start(); } }, { rootMargin: '900px' }).observe(box);
near($('#kitchen'), begin);
sign();

// ---- memory size ----
// Retention after Delivery at 7, 20, 64, 192 and 448 names, as plotted in the capacity figure of the paper
const KEPT = {
  real: { fifo: [0.210, 0.500, 0.718, 0.858, 0.928], lru: [0.210, 0.515, 0.805, 0.982, 0.999], first: [0.369, 0.600, 0.785, 0.846, 0.850], best: [0.315, 0.609, 0.849, 0.985, 0.999], future: [0.957, 0.991, 0.999, 1, 1], low: [0.052, 0.156, 0.269, 0.260, 0.258], high: [0.273, 0.563, 0.842, 0.984, 0.998] },
  matched: { fifo: [0.297, 0.581, 0.768, 0.876, 0.932], lru: [0.299, 0.595, 0.844, 0.968, 0.997], first: [0.449, 0.701, 0.893, 0.954, 0.961], best: [0.452, 0.718, 0.904, 0.979, 0.998], future: [0.935, 0.987, 0.997, 1, 1], low: [0.085, 0.202, 0.323, 0.309, 0.302], high: [0.448, 0.710, 0.902, 0.976, 0.995] },
};
const SIZES = [7, 20, 64, 192, 448], FOUR = [['first', 'LRU, first-listed', 'pop'], ['lru', 'LRU', 'c1'], ['fifo', 'FIFO', 'base'], ['best', 'Strongest cache', 'c3']];
let stream = 'real', slot = 0;
const filled = FOUR.map(([k]) => KEPT.real[k][0]);
const squares = stage($('#squares'), (c) => {
  FOUR.forEach(([k, name, color], i) => {
    const goal = KEPT[stream][k][slot], x = 4 + (i % 2) * 290, y = Math.floor(i / 2) * 290;
    filled[i] = calm.matches || Math.abs(goal - filled[i]) < 4e-4 ? goal : filled[i] + (goal - filled[i]) * 0.13;
    text(c, filled[i].toFixed(3), x, y + 38, 44, { weight: 700, color: ink[color], space: -0.03 });
    text(c, name, x + 116, y + 36, 18, { weight: 600, color: ink.dim });
    for (let n = 0; n < 100; n++) {
      const px = x + (n % 10) * 25, py = y + 52 + (9 - Math.floor(n / 10)) * 21.6, v = clamp(filled[i] * 100 - n);
      box(c, px, py, 21, 17.6, 3, { fill: see(ink.base, 0.2) });
      if (v > 0) box(c, px, py, 21 * v, 17.6, 3, { fill: ink[color] });
    }
  });
});
let point;
const curves = () => {
  const v = KEPT[stream], at = SIZES.map(Math.log2), line = (key, color, more) => ({ name: '', color: ink[color], values: v[key], ...more });
  point = lines($('#curves'), { x: { at, labels: SIZES }, y: [0, 1, 0.25], digits: 2, yName: 'retention', xName: 'names the memory holds', left: 44, right: 6, inset: 20,
    bands: [{ color: ink.base, low: v.low, high: v.high, opacity: 0.15 }],
    lines: [line('future', 'dim', { dash: true, dots: false, width: 2 }), line('best', 'c3'), line('fifo', 'base'), line('lru', 'c1'), line('first', 'pop', { width: 4.5 })] });
  point(slot);
};
curves();
themed.push(curves);
stops($('#names'), (i) => { slot = i; point(i); tell(); });
seg($('#stream'), (v) => { stream = v; curves(); tell(); });
function tell() {
  const [first, lru, , best] = FOUR.map(([k]) => KEPT[stream][k][slot].toFixed(3)), more = first > lru;
  $('#c-read').innerHTML = `With <b>${SIZES[slot]} names</b>, LRU that admits only the first-listed name retains <b>${first}</b>, ${more ? 'more' : 'less'} than plain LRU with <b>${lru}</b>. ${slot > 2 ? 'First-listed admission helps a small memory and costs retention in a large one.' : `The strongest cache retains ${best}.`}`;
  if (calm.matches) squares.paint();
}

// ---- two instructions ----
let rate = 8.77, seenRate = 8.77;
const belt = stage($('#belt'), (c, t, small) => {
  const W = small ? 560 : 1120, span = small ? 2 : 4;
  seenRate = calm.matches ? rate : seenRate + (rate - seenRate) * 0.08;
  digits(c, seenRate.toFixed(2), 0, 34, 38, { weight: 700, color: ink.accent });
  text(c, 'names per second', 98, 33, 20, { color: ink.dim, weight: 500 });
  const gap = W / span / seenRate, off = (t * W / span) % gap, reach = Math.min(W, 7 * gap);
  for (let i = 0; off + i * gap < W; i++) box(c, off + i * gap - 20, 62, 20, 44, 6, { fill: i < 7 ? ink.pop : see(ink.base, 0.3) });
  c.fillStyle = ink.pop; c.fillRect(0, 118, reach, 3);
  text(c, small && rate > 5 ? 'seven names' : 'seven names in memory', 0, 144, 19, { color: ink.pop, weight: 650 });
  text(c, `${span} seconds ago`, W, 144, 19, { color: ink.dim, align: 'right', alpha: reach > W - 180 ? 0 : 1 });
}, { narrow: [560, 152] });
seg($('#ask'), (v) => {
  const use = v == 'use', [cover, keep, have] = use ? [0.639, 0.45, 0.297] : [0.696, 0.205, 0.149];
  rate = use ? 2.13 : 8.77;
  meter($('#a-cover'), cover); meter($('#a-keep'), keep); meter($('#a-have'), have);
  $('#a-read').innerHTML = use ? 'Asked for <b>objects in use</b>, the model names 2.13 objects per second. The memory of seven names then holds <b>0.297</b> of the needed objects.' : 'Asked for <b>every object one could touch</b>, the model names 8.77 objects per second. The memory of seven names holds <b>0.149</b> of the needed objects.';
  if (calm.matches) belt.paint();
});

// ---- length of the list ----
const LONG = [7, 20, 64, 192], HIT = [0.388, 0.248, 0.136, 0.085], RIGHT = 'kettle';
let long = 0, cloud = [];
function spread() {                                       // the right name and a growing number of other names from the recordings
  const hash = (w) => [...w].reduce((h, s) => (h * 33 + s.charCodeAt(0)) % 9973, 7);
  const plain = ['fork', 'towel', 'lid', 'sponge', 'pan', 'bowl'];
  cloud = [...plain, ...WORDS.filter((w) => /^[a-z]+( [a-z]+)?$/.test(w) && w.length < 13 && !/kettle|item|of$/.test(w) && !plain.includes(w)).sort((a, b) => hash(a) - hash(b))].slice(0, 191).map((name) => ({ name }));
  cloud.splice(4, 0, { name: RIGHT });
  sheet.paint();
}
const sheet = stage($('#sheet'), (c, t, small) => {
  if (!cloud.length) return;
  const W = small ? 560 : 1120, H = small ? 800 : 440, font = (small ? [44, 36, 25, 17.5] : [46, 36, 25, 17])[long], n = LONG[long], rows = [[]];
  c.font = `500 ${font}px DM,DM-fallback,sans-serif`;
  let x = 0;
  for (const w of cloud.slice(0, n)) { const wide = c.measureText(w.name).width + font * 0.95; if (x + wide > W - 30) { rows.push([]); x = 0; } rows.at(-1).push([w, x, wide]); x += wide; }
  rows.forEach((row, i) => { const wide = row.at(-1)[1] + row.at(-1)[2] - font * 0.95, y = H / 2 + (i - (rows.length - 1) / 2) * font * (long == 3 ? 1.42 : 1.7); for (const [w, a] of row) w.goal = [(W - wide) / 2 + a, y, font, 1]; });
  cloud.forEach((w, i) => { if (i >= n) w.goal = [...(w.now || w.goal || [W / 2, H / 2, 17]).slice(0, 3), 0]; });
  for (const w of cloud) {
    w.now = !w.now || calm.matches ? [...w.goal] : w.now.map((v, i) => v + (w.goal[i] - v) * 0.13);
    const [px, y, s, alpha] = w.now;
    if (alpha < 0.02) continue;
    if (w.name == RIGHT) { c.font = `700 ${s}px DM,DM-fallback,sans-serif`; box(c, px - s * 0.4, y - s * 0.72, c.measureText(RIGHT).width + s * 0.8, s * 1.36, s * 0.4, { fill: ink.pop }); }
    text(c, w.name, px, y + s * 0.34, s, { weight: w.name == RIGHT ? 700 : 500, color: w.name == RIGHT ? ink.bg : ink.dim, alpha });
  }
}, { narrow: [560, 800] });
near($('#sheet'), () => names().then(spread));
stops($('#length'), (i) => {
  long = i;
  meter($('#h-this'), HIT[i], { max: 0.4 });
  $('#h-read').innerHTML = `With the right name among <b>${LONG[i]} names</b>, one of three guesses is right in <b>${HIT[i].toFixed(3)}</b> of the moments. ${i == 3 ? 'Without any list, it is 0.111.' : i ? 'The added names are irrelevant, and the right one is still there.' : 'Without any list, it is 0.111.'}`;
  if (calm.matches) sheet.paint();
});

// ---- the walk-through ----
player($('#walk'), (c, k, u, t, small) => {
  const W = small ? 600 : 1120;
  const model = (x, y, w, h) => { box(c, x, y, w, h, 16, { fill: ink.tint, stroke: ink.pop, width: 3 }); text(c, 'Qwen3-VL', x + w / 2, y + h / 2 + 9, 27, { weight: 700, align: 'center' }); };
  const flow = (names, x, y, w, size, low, look) => { let px = x; for (const n of names) { c.font = `500 ${size}px DM,DM-fallback,sans-serif`; const wide = Math.min(w, c.measureText(n).width + size * 1.15); if (px + wide > x + w) { px = x; y += size * 2; } if (y > low) return; chip(c, n, px, y, wide, size * 1.65, size, n == 'bag' ? { fill: ink.pop, color: ink.bg, weight: 700 } : look); px += wide + 8; } };
  if (k == 0) {                                           // frames on a timeline
    const now = 2 + 3.4 * part(t, 0.3, 4.4), y = small ? 440 : 356, a = small ? 30 : 50, X = (s) => mix(a, W - a, (s - 2) / 3.5);
    FILM.forEach((f, i) => {
      const w = small ? 540 : 326, x = small ? 30 : 40 + i * 357, on = ease(part(now, f.at, f.at + 0.2));
      if (!small) { box(c, x, 74, w, (w * 9) / 16, 14, { fill: ink.panel }); c.globalAlpha = on; c.beginPath(); c.moveTo(X(f.at), y - 16); c.bezierCurveTo(X(f.at), y - 56, x + w / 2, y - 50, x + w / 2, 262); c.strokeStyle = see(ink.pop, 0.5); c.lineWidth = 2.5; c.stroke(); }
      c.globalAlpha = on;
      photo(c, i, x, small ? 40 : 74, w); stamp(c, `${f.at.toFixed(2)} s`, x + 12, small ? 52 : 86, 21);
      c.globalAlpha = 1;
    });
    for (let s = 2; s <= 5.5; s += 0.25) box(c, X(s) - 3, y - 13, 6, 26, 3, { fill: s <= now ? ink.pop : ink.line });
    for (let s = 2; s < 6; s++) text(c, `${s} s`, X(s), y + 44, 20, { color: ink.dim, align: 'center' });
    text(c, 'four frames per second', W - a, y + (small ? 90 : 78), 21, { weight: 600, color: ink.accent, align: 'right' });
  }
  if (k == 1) {                                           // names of one frame, in the order of the model
    const x = small ? 60 : 40, w = small ? 480 : 590;
    photo(c, 1, x, small ? 20 : 60, w); stamp(c, '2.75 s', x + 12, small ? 32 : 72, 21);
    if (small) { arrow(c, 300, 302, 300, 340, { width: 4, head: 12 }); model(200, 348, 200, 66); arrow(c, 300, 424, 300, 462, { width: 4, head: 12 }); } else { arrow(c, 646, 226, 694, 226, { width: 4, head: 12 }); model(708, 184, 176, 84); arrow(c, 898, 226, 940, 226, { width: 4, head: 12 }); }
    ['bag', 'chair', 'wall'].forEach((n, i) => { const on = ease(part(t, 1.2 + i * 0.6, 1.6 + i * 0.6)); chip(c, `${i + 1}  ${n}`, small ? 24 + i * 188 : 954, small ? 476 : 128 + i * 70, small ? 176 : 130, 56, 24, { alpha: on, fill: i ? ink.panel : ink.pop, color: i ? ink.ink : ink.bg, weight: 650 }); });
  }
  if (k == 2) {                                           // three policies read the same names
    const now = 2 + 2.9 * part(t, 0.4, 7);
    digits(c, clock(now), small ? 20 : 50, 40, 30, { weight: 700 });
    [['fifo', 'FIFO'], ['lru', 'LRU'], ['first', 'LRU, first-listed']].filter(([r]) => !small || r != 'lru').forEach(([r, name], i) => {
      const x = small ? 20 + i * 290 : 50 + i * 350, w = small ? 270 : 320;
      text(c, name, x, 86, 24, { weight: 700, color: r == 'first' ? ink.pop : ink.ink });
      memory(c, { x, y: 104, w, h: small ? 56 : 42, gap: 8, size: 7, font: small ? 25 : 22 }, moment(BAG, HELD[r], now), ['bag']);
    });
  }
  if (k == 3) {                                           // names that leave go to the archive and can come back
    const now = 2.75 + 1.6 * part(t, 0.4, 3.4), m = moment(BAG, HELD.fifo, now), back = ease(part(t, 3.8, 4.6)), ax = small ? 344 : 590, aw = small ? 240 : 490, mx = small ? 16 : 50, mw = small ? 196 : 250, a = mx + mw + 14, b = ax - 14, mid = (a + b) / 2;
    text(c, 'Memory', mx, 52, 24, { weight: 700 }); text(c, 'Long-term memory', ax, 52, 24, { weight: 700, color: ink.pop });
    memory(c, { x: mx, y: 72, w: mw, h: small ? 58 : 44, gap: 8, size: 7, font: 22 }, m, ['bag']);
    box(c, ax, 72, aw, small ? 454 : 356, 16, { fill: see(ink.pop, 0.06), stroke: see(ink.pop, 0.6), width: 2.5 });
    const inside = m.after.map((e) => e.name), gone = [...new Set(BAG.filter((f) => f[0] <= now).flatMap((f) => f.slice(1)))].filter((n) => !inside.includes(n)).reverse();
    flow(gone, ax + 16, 90, aw - 32, 19, small ? 470 : 380, { fill: ink.raised });
    const words = small ? ['evicted', 'cues', 'up to 7'] : ['evicted names', 'held names as cues', 'up to 7 older names'];
    [[132, a, b, ink.c2, 1], [236, a, b, ink.dim, back], [340, b, a, ink.pop, back]].forEach(([y, x0, x1, color, on], i) => { c.globalAlpha = on; text(c, words[i], mid, y - 16, small ? 19 : 21, { align: 'center', weight: 600, color }); arrow(c, x0, y, x1, y, { color, width: 4, head: 12 }); });
    const s = small ? 12 : 24;
    for (let i = 0; i < 7; i++) { const on = ease(part(t, 4.2 + i * 0.1, 5 + i * 0.1)); c.globalAlpha = on; box(c, mix(ax, mid - 3.5 * (s + 5), on) + i * (s + 5), 358, s, s, 5, { fill: ink.pop }); }
    c.globalAlpha = 1;
  }
  if (k == 4) {                                           // frame and list go to the reader
    const px = small ? 100 : 40, held = HELD.fifo.at(-1).map((e) => e.name);
    photo(c, 2, px, small ? 14 : 50, 400); stamp(c, '5.18 s', px + 12, small ? 26 : 62, 21);
    text(c, 'and the names at hand', px, small ? 272 : 312, 20, { weight: 600, color: ink.dim });
    flow(held, px, small ? 288 : 330, 410, 20, 420, {});
    if (small) { arrow(c, 300, 376, 300, 406, { width: 4, head: 12 }); model(200, 414, 200, 62); arrow(c, 300, 484, 300, 514, { width: 4, head: 12 }); } else { arrow(c, 474, 232, 536, 232, { width: 4, head: 12 }); model(552, 190, 196, 84); arrow(c, 764, 232, 822, 232, { width: 4, head: 12 }); }
    ['guess 1', 'guess 2', 'guess 3'].forEach((n, i) => chip(c, n, small ? 24 + i * 188 : 840, small ? 524 : 134 + i * 70, small ? 176 : 220, 56, 24, { alpha: ease(part(t, 1.2 + i * 0.4, 1.7 + i * 0.4)), stroke: ink.pop, fill: ink.raised, weight: 650, middle: true }));
    if (!small) text(c, 'for the object of the next action', 950, 372, 20, { align: 'center', color: ink.dim });
  }
  if (k == 5) {                                           // one score per stage
    const w = small ? 278 : 252, h = small ? 180 : 178, bar = small ? 440 : 306;
    [['Perception', 'Delivery Coverage', 'needed objects that were named'], ['Working memory', 'Retention', 'named objects that are still held'], ['Long-term memory', 'Availability', 'needed objects held or brought back'], ['Reader', 'hit@3', 'next object among three guesses']].forEach(([name, score, words], i) => {
      const x = small ? 14 + (i % 2) * 294 : 38 + i * 264, y = small ? 14 + Math.floor(i / 2) * 198 : 46, on = ease(part(t, 0.3 + i * 0.5, 0.9 + i * 0.5));
      box(c, x, y, w, h, 16, { fill: tone(ink.panel, ink.tint, on), stroke: tone(ink.line, ink.pop, on), width: 2.5 });
      text(c, name, x + 18, y + 38, 23, { weight: 700 });
      c.globalAlpha = on; text(c, score, x + 18, y + 78, 24, { weight: 700, color: ink.pop }); wrap(c, words, x + 18, y + 114, w - 36, 20, { color: ink.dim }); c.globalAlpha = 1;
      if (!small) { c.globalAlpha = on; arrow(c, x + w / 2, bar - 4, x + w / 2, y + h + 12, { color: ink.pop, width: 4, head: 12 }); c.globalAlpha = 1; }
    });
    box(c, small ? 14 : 38, bar, small ? 572 : 1044, small ? 130 : 108, 16, { fill: ink.panel });
    text(c, 'Independent scorer', small ? 34 : 62, bar + 44, 28, { weight: 700 });
    wrap(c, 'compares each stage with the objects of the next five actions', small ? 34 : 62, bar + 80, small ? 520 : 960, 21, { color: ink.dim });
  }
}, { narrow: [600, 640] });
