// Behaviour for every page. Pages work without it: links, text and tables are plain HTML.
const root = document.documentElement;
const one = (s, r = document) => r.querySelector(s);
const all = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)');

function make(tag, props, ...kids) {
  const e = document.createElement(tag);
  for (const k in props) k in e ? (e[k] = props[k]) : e.setAttribute(k, props[k]);
  e.append(...kids);
  return e;
}
const cross = (label, cls = '') => make('button', { type: 'button', className: 'icon ' + cls, ariaLabel: label, innerHTML: '<svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>' });

// Styles for messages and dialogs come on first use, so they never slow down the first view
const addStyles = () => { if (!one('#later')) document.head.append(make('style', { id: 'later', textContent: ".field{flex:1;display:flex;align-items:center;gap:.6rem;min-width:0;height:42px;padding:0 .75rem;border:1px solid var(--line);border-radius:8px;color:var(--soft);cursor:text}.field:focus-within{border-color:var(--accent)}.field svg{font-size:1.25rem;flex:none}.field input{flex:1;min-width:0;height:100%;border:0;outline:0;background:0 0;color:var(--ink);font:inherit;font-size:.875rem}.field input::placeholder{color:var(--soft);opacity:1}kbd{font:500 .75rem/1.5 var(--sans);color:var(--soft);padding:0 .4rem;border:1px solid var(--line);border-radius:6px}.toast{position:fixed;inset:1rem 0 auto;margin:auto;border:0;width:max-content;max-width:calc(100vw - 2rem);z-index:60;padding:.65rem 1rem;border-radius:8px;background:#146c2e;color:#fff;font-size:.875rem;font-weight:500;box-shadow:0 8px 24px -8px var(--shadow)}.toast.bad{background:#ba1a1a}dialog{color:inherit;border:0;padding:0}dialog::backdrop{background:#0a0e165c;backdrop-filter:blur(4px)}.find{width:min(40rem,100vw - 2rem);max-height:min(36rem,80vh);margin:7.5vh auto auto;overflow:hidden;background:var(--raised);border:1px solid var(--line);border-radius:12px;box-shadow:0 18px 40px -18px var(--shadow)}.find[open]{display:flex;flex-direction:column}.find form{display:flex;gap:.6rem;padding:.75rem;border-bottom:1px solid var(--line)}.results{overflow:auto;padding:.6rem .75rem 1rem}.results p{font-size:.75rem;color:var(--soft);padding:.2rem .5rem .5rem}.results h2{display:flex;justify-content:space-between;font:600 .75rem/1.5 var(--sans);letter-spacing:.06em;text-transform:uppercase;color:var(--soft);padding:.9rem .5rem .4rem}.results a{display:block;padding:.45rem .5rem;border-radius:8px;color:var(--ink);font-size:.875rem;font-weight:600;line-height:1.45}.results small{display:block;font-size:.75rem;font-weight:400;color:var(--soft)}.results .on,.results a:hover{background:var(--hover)}.keys{display:flex;gap:1rem;padding:.55rem 1rem;border-top:1px solid var(--line);font-size:.75rem;color:var(--soft)}.sheet{width:100vw;height:100dvh;max-width:none;max-height:none;background:var(--bg)}.sheet[open]{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.3rem;padding:1.5rem}.sheet a{display:block;width:100%;padding:.55rem;border-radius:8px;text-align:center;color:var(--ink);font-size:1.4rem;font-weight:600}.sheet [aria-current]{color:var(--accent);background:rgba(var(--accent-rgb),.08)}.sheet .icon{position:absolute;right:1.25rem;top:1.25rem}.box{width:100vw;height:100dvh;max-width:none;max-height:none;background:#0a0e16f0;color:#fff}.box[open]{display:grid;grid-template:1fr auto/1fr;place-items:center;padding:3.5rem 1rem 1.5rem}.box img{max-width:min(94vw,90rem);max-height:80dvh;background:#fff;border-radius:8px;object-fit:contain}.box p{font-size:.875rem;padding-top:1rem;max-width:60rem;text-align:center}.box .icon{position:absolute;color:#fff}.box .icon:hover{background:#fff2;color:#fff}.box .close{right:1rem;top:1rem}.box .prev{left:1rem;top:50%}.box .next{right:1rem;top:50%}@media(max-width:49.99rem){.keys{display:none}}@media(max-width:30rem){kbd{display:none}}" })); };

let gone;
function toast(text, bad) {
  addStyles();
  one('.toast')?.remove();
  clearTimeout(gone);
  document.body.append(make('div', { className: 'toast' + (bad ? ' bad' : ''), role: 'status', textContent: text }));
  gone = setTimeout(() => one('.toast')?.remove(), 2600);
}

// Theme: follows the system until the visitor chooses
const themeButton = one('[data-theme-button]');
function setTheme(t, keep) {
  root.dataset.theme = t;
  if (keep) try { localStorage.theme = t; } catch {}
  one('meta[name=theme-color]').content = t == 'dark' ? '#20252b' : '#f4f2ed';
  nameTheme();
}
function nameTheme() {
  const other = root.dataset.theme == 'dark' ? 'Light' : 'Dark';
  themeButton.ariaLabel = `Switch to ${other.toLowerCase()} mode`;
  themeButton.dataset.tip = other + ' mode';
}
nameTheme();
themeButton.onclick = () => {
  const next = root.dataset.theme == 'dark' ? 'light' : 'dark';
  if (!document.startViewTransition || calm.matches) return setTheme(next, true);
  const b = themeButton.getBoundingClientRect(), x = b.x + b.width / 2, y = b.y + b.height / 2;
  const far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  root.dataset.switching = '';
  const change = document.startViewTransition(() => setTheme(next, true));
  change.ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 480, easing: 'cubic-bezier(.4,0,.2,1)', pseudoElement: '::view-transition-new(root)' }));
  change.finished.finally(() => delete root.dataset.switching);
};
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', (e) => { if (!localStorage.theme) setTheme(e.matches ? 'dark' : 'light'); });

// More menu
const more = one('.more'), moreButton = one('button', more);
const openMore = (on) => { more.toggleAttribute('data-open', on); moreButton.ariaExpanded = on; };
moreButton.onclick = () => openMore(!more.hasAttribute('data-open'));
addEventListener('click', (e) => { if (!more.contains(e.target)) openMore(false); });
more.addEventListener('focusout', (e) => { if (e.relatedTarget && !more.contains(e.relatedTarget)) openMore(false); });

// Dialogs: small-screen menu, search, picture viewer
function dialog(cls, label, ...kids) {
  addStyles();
  const d = make('dialog', { className: cls, ariaLabel: label }, ...kids);
  d.onclose = () => d.remove();
  d.onclick = (e) => { if (e.target == d) d.close(); };
  document.body.append(d);
  d.showModal();
  return d;
}
one('.burger').onclick = () => {
  const x = cross('Close menu');
  const d = dialog('sheet', 'Menu', x, ...all('.menu a').map((a) => a.cloneNode(true)));
  x.onclick = () => d.close();
};

let index;
async function search() {
  if (one('.find')) return;
  openMore(false);
  const input = make('input', { type: 'search', name: 'q', placeholder: 'Search publications, topics, news', autocomplete: 'off', spellcheck: false, ariaLabel: 'Search this site' });
  const count = make('p', { role: 'status' }), out = make('div', { className: 'results' }, count), x = cross('Close search');
  const form = make('form', {}, make('label', { className: 'field', innerHTML: one('[data-search] svg').outerHTML }, input, make('kbd', { textContent: 'Esc' })), x);
  const keys = make('div', { className: 'keys', innerHTML: '<span><kbd>↑</kbd> <kbd>↓</kbd> to move</span><span><kbd>Enter</kbd> to open</span><span><kbd>Esc</kbd> to close</span>' });
  const d = dialog('find', 'Search', form, out, keys);
  x.onclick = () => d.close();
  const mark = (row) => { one('.on', out)?.classList.remove('on'); row?.classList.add('on'); };
  const draw = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = index.map((r) => {
      const title = r[1].toLowerCase(), text = (r[1] + ' ' + r[2] + ' ' + r[4]).toLowerCase();
      return words.every((w) => text.includes(w)) ? [words.filter((w) => title.includes(w)).length, r] : null;
    }).filter(Boolean).sort((a, b) => b[0] - a[0]).map((h) => h[1]);
    const shown = words.length ? hits.slice(0, 24) : index.filter((r) => r[0] == 'Pages' || r[0] == 'Topics');
    const groups = Object.groupBy ? Object.groupBy(shown, (r) => r[0]) : shown.reduce((g, r) => ((g[r[0]] ??= []).push(r), g), {});
    count.textContent = words.length ? (hits.length ? `Found ${hits.length} result${hits.length == 1 ? '' : 's'}` : 'No results. Try a shorter word.') : 'Go to';
    while (count.nextSibling) count.nextSibling.remove();
    out.append(...Object.entries(groups).flatMap(([name, rows]) => [
      make('h2', {}, make('span', { textContent: name }), make('span', { textContent: rows.length })),
      ...rows.map((r) => make('a', { href: r[3] }, r[1], make('small', { textContent: r[2] }))),
    ]));
    mark(one('a', out));
  };
  // Arrow keys move the real focus through the results; typing goes back to the field
  out.addEventListener('focusin', (e) => mark(e.target));
  d.onkeydown = (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key], rows = all('a', out);
    if (step && rows.length) {
      e.preventDefault();
      rows[(rows.indexOf(one('.on', out)) + step + rows.length) % rows.length].focus();
    } else if ((e.key.length == 1 || e.key == 'Backspace') && !e.ctrlKey && !e.metaKey && !e.altKey && e.target != x) input.focus();
  };
  form.onsubmit = (e) => { e.preventDefault(); one('.on', out)?.click(); };
  try {
    index ??= await (await fetch('/search.json')).json();
    input.oninput = draw;
    draw();
  } catch { out.textContent = 'Search needs a connection.'; }
}
one('[data-search]').onclick = search;

addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() == 'k') { e.preventDefault(); search(); }
  if (e.key == 'Escape') {
    if (more.contains(document.activeElement)) moreButton.focus();
    if (panel?.contains(document.activeElement)) one('.filter>button').focus();
    openMore(false);
    togglePanel(false);
  }
  if (e.key == '/' && filters && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); filters.q.focus(); }
});

// Abstract panels; find-in-page opens them too
for (const b of all('[aria-controls^=abstract]')) {
  const panel = document.getElementById(b.getAttribute('aria-controls'));
  const show = (on) => { b.ariaExpanded = on; on ? panel.removeAttribute('hidden') : panel.setAttribute('hidden', 'until-found'); };
  b.onclick = () => show(panel.hasAttribute('hidden'));
  panel.addEventListener('beforematch', () => show(true));
}

// Copy buttons: BibTeX files, references and DOI links
for (const b of all('[data-bib]')) b.onclick = async () => {
  const text = fetch(b.dataset.bib).then((r) => (r.ok ? r.text() : Promise.reject()));
  try {
    if (window.ClipboardItem) await navigator.clipboard.write([new ClipboardItem({ 'text/plain': text.then((t) => new Blob([t], { type: 'text/plain' })) })]);
    else await navigator.clipboard.writeText(await text);
    toast('BibTeX copied');
  } catch { toast('Could not copy. Opening the file instead.', true); location.href = b.dataset.bib; }
};
for (const b of all('[data-copy]')) b.onclick = async () => {
  const text = b.dataset.copy;
  try {
    await navigator.clipboard.writeText(text);
    toast(text.startsWith('https') ? 'DOI link copied' : 'Reference copied');
  } catch { toast('Could not copy. Please select the text.', true); }
};

// Publications page: search and filter
const filters = one('.filters'), panel = one('.panel');
function togglePanel(on) {
  if (!panel) return;
  panel.hidden = !on;
  one('.filter>button').ariaExpanded = on;
}
if (filters) {
  const cards = all('.pub').map((e) => [e, e.textContent.toLowerCase()]), count = one('.count');
  const run = () => {
    const words = filters.q.value.toLowerCase().split(/\s+/), status = filters.status.value, year = filters.year.value;
    let n = 0;
    for (const [e, text] of cards) {
      const fits = words.every((w) => text.includes(w)) && (!status || e.dataset.status == status) && (!year || e.dataset.year == year);
      e.hidden = !fits;
      n += fits;
    }
    count.textContent = `${n} publication${n == 1 ? '' : 's'}`;
  };
  filters.oninput = run;
  filters.onsubmit = (e) => e.preventDefault();
  filters.onreset = () => setTimeout(run);
  one('.filter>button').onclick = () => togglePanel(panel.hidden);
  addEventListener('click', (e) => { if (!one('.filter').contains(e.target)) togglePanel(false); });
  one('.filter').addEventListener('focusout', (e) => { if (e.relatedTarget && !one('.filter').contains(e.relatedTarget)) togglePanel(false); });
}

// Picture viewer
const shots = all('[data-full]');
shots.forEach((b, i) => { b.onclick = () => view(i); });
function view(i) {
  const img = make('img', {}), text = make('p', {}), x = cross('Close', 'close');
  const arrow = (cls, label, path, step) => make('button', { type: 'button', className: 'icon ' + cls, ariaLabel: label, innerHTML: `<svg viewBox="0 0 24 24"><path d="${path}"/></svg>`, onclick: () => go(step) });
  const go = (step) => {
    i = (i + step + shots.length) % shots.length;
    img.src = shots[i].dataset.full;
    img.alt = one('img', shots[i]).alt;
    text.textContent = `${shots[i].dataset.caption || img.alt}  ${i + 1} / ${shots.length}`;
  };
  const d = dialog('box', 'Pictures', img, text, x, ...(shots.length > 1 ? [arrow('prev', 'Previous picture', 'M15 6l-6 6l6 6', -1), arrow('next', 'Next picture', 'M9 6l6 6l-6 6', 1)] : []));
  x.onclick = () => d.close();
  d.onkeydown = (e) => { const s = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (s) go(s); };
  go(0);
}

// Section dots, back-to-top button
const dots = all('.dots a');
if (dots.length) {
  const seen = new IntersectionObserver((rows) => {
    for (const r of rows) if (r.isIntersecting) dots.forEach((a) => a.classList.toggle('on', a.hash == '#' + r.target.id));
  }, { rootMargin: '-30% 0px -60%' });
  dots.forEach((a) => { const t = one(a.hash); if (t) seen.observe(t); });
}
const up = one('.up');
up.onclick = () => scrollTo({ top: 0, behavior: calm.matches ? 'auto' : 'smooth' });
new IntersectionObserver(([e]) => up.classList.toggle('on', !e.isIntersecting), { rootMargin: '500px 0px 0px' }).observe(one('header'));

// Offline support; pull to refresh when the site is installed as an app
addEventListener('offline', () => toast('You are offline. Saved pages still open.', true));
addEventListener('online', () => toast('Back online'));
if (matchMedia('(display-mode:standalone)').matches) {
  let from = null;
  addEventListener('touchstart', (e) => { from = scrollY > 0 ? null : e.touches[0].clientY; }, { passive: true });
  addEventListener('touchend', (e) => { if (from !== null && scrollY <= 0 && e.changedTouches[0].clientY - from > 140) location.reload(); }, { passive: true });
}
if ('serviceWorker' in navigator && location.protocol == 'https:') addEventListener('load', () => navigator.serviceWorker.register('/sw.js'));
