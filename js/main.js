// Rohan & Kavya: scroll film + wedding details. Original code written for this site.
// All guest-facing words are in index.html (page text and the <script id="site-data"> block); none are here.
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
const data = JSON.parse($('#site-data').textContent);
const root = document.documentElement;

/* ============================== the film ============================== */
// The film is still frames packed 8 to a WebP "sheet" (4 across, 2 down), listed in film/manifest.json, in two cuts:
// "desktop" (landscape, the whole picture) and "mobile" (a portrait crop that follows the couple).
async function fetchRetry(url, tries = 3) {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`${url}: ${response.status}`);
      return response;
    } catch (error) {
      if (attempt >= tries) throw error;
      await new Promise((r) => setTimeout(r, 400 * attempt));
    }
  }
}
async function toBitmap(blob) {
  if ('createImageBitmap' in window) return createImageBitmap(blob);
  const url = URL.createObjectURL(blob);
  const img = new Image();
  img.src = url;
  try { await img.decode(); } finally { URL.revokeObjectURL(url); }
  img.close = () => { img.src = ''; };
  return img;
}

class Film {
  constructor(canvas, base) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.base = base;
    this.blobs = new Map();     // sheet -> compressed WebP (kept: small)
    this.fetches = new Map();   // sheet -> download in progress
    this.bitmaps = new Map();   // sheet -> decoded picture (big: only a few around the current frame)
    this.decodes = new Map();
    this.want = new Set();
    this.generation = 0;
    this.drawn = -1;
    this.failures = 0;
  }
  async load(variant) {
    this.generation++;
    for (const bitmap of this.bitmaps.values()) bitmap.close?.();
    this.bitmaps.clear(); this.blobs.clear(); this.fetches.clear(); this.decodes.clear();
    this.drawn = -1;
    if (!this.manifest) this.manifest = await (await fetchRetry(`${this.base}/manifest.json`)).json();
    const m = this.manifest;
    this.variant = variant;
    this.info = m.variants[variant];
    this.fps = m.fps;
    this.columns = m.columns;
    this.perSheet = m.columns * m.rows;
    this.count = this.info.count;
    this.sheets = this.info.sheets;
    this.duration = (this.count - 1) / this.fps;
    this.resize();
  }
  url(sheet) { return `${this.base}/${this.variant}/${String(sheet).padStart(3, '0')}.webp`; }
  blob(sheet) {
    if (this.blobs.has(sheet)) return Promise.resolve(this.blobs.get(sheet));
    if (!this.fetches.has(sheet)) {
      const gen = this.generation;
      const job = fetchRetry(this.url(sheet)).then((r) => r.blob()).then((b) => {
        if (gen === this.generation) this.blobs.set(sheet, b);
        return b;
      }).finally(() => { if (gen === this.generation) this.fetches.delete(sheet); });
      this.fetches.set(sheet, job);
    }
    return this.fetches.get(sheet);
  }
  decode(sheet) {
    if (this.bitmaps.has(sheet) || this.decodes.has(sheet)) return this.decodes.get(sheet);
    const gen = this.generation;
    const job = this.blob(sheet).then(toBitmap).then((bitmap) => {
      if (gen !== this.generation || !this.want.has(sheet)) { bitmap.close?.(); return; }
      this.bitmaps.set(sheet, bitmap);
      this.failures = 0;
      this.onSheet?.(sheet);
    }).catch((error) => {
      if (gen !== this.generation) return;
      this.failures++;
      this.onError?.(error, this.failures);
    }).finally(() => { if (gen === this.generation) this.decodes.delete(sheet); });
    this.decodes.set(sheet, job);
    return job;
  }
  // keep the sheet on screen plus a few ahead in the scroll direction; let go of the rest
  focus(sheet, direction = 1) {
    const ahead = 3;
    const lo = clamp(direction < 0 ? sheet - ahead : sheet - 1, 0, this.sheets - 1);
    const hi = clamp(direction < 0 ? sheet + 1 : sheet + ahead, 0, this.sheets - 1);
    const want = new Set();
    for (let s = lo; s <= hi; s++) want.add(s);
    this.want = want;
    for (const [s, bitmap] of this.bitmaps) if (!want.has(s)) { bitmap.close?.(); this.bitmaps.delete(s); }
    [...want].sort((a, b) => Math.abs(a - sheet) - Math.abs(b - sheet)).forEach((s) => {
      if (this.decodes.size < 3 || s === sheet) this.decode(s);
    });
  }
  sheetOf(index) { return Math.floor(index / this.perSheet); }
  // nearest frame that can be shown right now (while the exact one is still loading)
  nearest(index) {
    let best = -1, bestDistance = Infinity;
    for (const s of this.bitmaps.keys()) {
      const first = s * this.perSheet, last = Math.min(this.count - 1, first + this.perSheet - 1);
      const candidate = clamp(index, first, last);
      if (Math.abs(candidate - index) < bestDistance) { best = candidate; bestDistance = Math.abs(candidate - index); }
    }
    return best;
  }
  draw(index, force = false) {
    if (!force && index === this.drawn) return true;
    const bitmap = this.bitmaps.get(this.sheetOf(index));
    if (!bitmap) return false;
    const cell = index % this.perSheet, w = this.info.width, h = this.info.height;
    const scale = Math.max(this.cssWidth / w, this.cssHeight / h);
    const dw = w * scale, dh = h * scale;
    this.ctx.drawImage(bitmap, (cell % this.columns) * w, Math.floor(cell / this.columns) * h, w, h,
      (this.cssWidth - dw) / 2, (this.cssHeight - dh) / 2, dw, dh);
    this.drawn = index;
    return true;
  }
  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.cssWidth = Math.max(1, rect.width);
    this.cssHeight = Math.max(1, rect.height);
    let ratio = Math.min(window.devicePixelRatio || 1, 2);
    if (this.info) {
      // no point drawing finer than the frames themselves
      const scale = Math.max(this.cssWidth / this.info.width, this.cssHeight / this.info.height);
      ratio = clamp(1 / scale, 1, ratio);
    }
    this.canvas.width = Math.round(this.cssWidth * ratio);
    this.canvas.height = Math.round(this.cssHeight * ratio);
    this.ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'high';
    if (this.drawn >= 0) this.draw(this.drawn, true);
  }
}

/* ============================== page + film wiring ============================== */
const filmSection = $('#top');
const stage = $('#film-stage');
const canvas = $('#film-canvas');
const loader = $('#loader');
const hint = $('#scroll-hint');
const statusLine = $('#film-status');
const progressBar = $('#film-progress');
const topbar = $('.topbar');
const chapters = $$('.chapter').map((el) => ({
  el, from: Number(el.dataset.from), to: Number(el.dataset.to), opening: el.classList.contains('is-opening'), alpha: -1,
}));

const film = new Film(canvas, data.film.base);
let current = 0, target = 0, direction = 1, raf = 0, lastTick = 0, waitTimer = 0, ready = false, staticMode = false;
const variantFor = () => (innerHeight > innerWidth ? 'mobile' : 'desktop');

function setLoader(ratio, label) {
  $('#loader-fill').style.transform = `scaleX(${ratio})`;
  $('#loader-pct').textContent = `${Math.round(ratio * 100)}%`;
  if (label) $('#loader-label').textContent = label;
}
function hideLoader() {
  loader.classList.add('is-done');
  root.classList.remove('is-loading');
}

function goStatic(message) {
  staticMode = true;
  root.classList.add('static');
  cancelAnimationFrame(raf);
  chapters.forEach((c) => { c.el.style.opacity = ''; c.el.style.transform = ''; c.el.inert = !c.opening; });
  $('.scroll-hint-text', hint).textContent = data.film.static_hint;
  hint.classList.remove('is-hidden');
  hint.style.cursor = 'pointer';
  hint.addEventListener('click', () => $('#details').scrollIntoView());
  statusLine.textContent = message || '';
  hideLoader();
}

function filmProgress() {
  const total = filmSection.offsetHeight - stage.offsetHeight;
  return total > 0 ? clamp(-filmSection.getBoundingClientRect().top / total, 0, 1) : 0;
}

function updateChapters(time) {
  const fade = 0.45;
  for (const c of chapters) {
    let a = 0;
    if (time >= c.from && time < c.to) {
      a = Math.min(1, (c.to - time) / fade);
      if (!c.opening) a = Math.min(a, (time - c.from) / fade);
    }
    a = clamp(a, 0, 1);
    if (Math.abs(a - c.alpha) < 0.004) continue;
    c.alpha = a;
    const eased = a * a * (3 - 2 * a);
    c.el.style.opacity = eased.toFixed(3);
    c.el.style.transform = `translateY(${((1 - eased) * 14).toFixed(1)}px)`;
    c.el.classList.toggle('is-visible', a > 0);
    c.el.inert = a < 0.6;
  }
}

function tick(now) {
  raf = 0;
  if (staticMode || !ready) return;
  const dt = lastTick ? Math.min((now - lastTick) / 1000, 0.1) : 1 / 60;
  lastTick = now;
  const gap = target - current;
  if (Math.abs(gap) > 0.0005) {
    direction = Math.sign(gap);
    current += gap * (1 - Math.exp(-dt * 9));
    if (Math.abs(target - current) < 0.01) current = target;
  }
  const index = clamp(Math.round(current * film.fps), 0, film.count - 1);
  film.focus(film.sheetOf(index), direction);
  let shown = film.draw(index);
  if (!shown) {
    const near = film.nearest(index);
    if (near >= 0) film.draw(near);
    if (!waitTimer) waitTimer = setTimeout(() => { statusLine.textContent = data.film.waiting; }, 450);
  } else if (waitTimer || statusLine.textContent) {
    clearTimeout(waitTimer); waitTimer = 0; statusLine.textContent = '';
  }
  if (film.drawn >= 0) {
    canvas.classList.add('is-ready');
    const time = film.drawn / film.fps;
    updateChapters(time);
    progressBar.style.transform = `scaleX(${(time / film.duration).toFixed(4)})`;
  }
  hint.classList.toggle('is-hidden', current > 0.25);
  if (Math.abs(target - current) > 0.0005) kick();
  else lastTick = 0;
}
function kick() { if (!raf && !staticMode) raf = requestAnimationFrame(tick); }

function onScroll() {
  topbar.classList.toggle('on-paper', filmSection.getBoundingClientRect().bottom <= 60);
  if (!ready || staticMode) return;
  target = filmProgress() * film.duration;
  kick();
}

function sizeFilmSection() {
  // scroll length follows the film's length: screens_per_second screen heights for each second, plus the last screen
  if (film.duration) filmSection.style.setProperty('--film-screens', (film.duration * data.film.screens_per_second + 1).toFixed(2));
}

let resizeTimer = 0;
function onResize() {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(async () => {
    if (staticMode || !film.info) return;
    if (variantFor() !== film.variant) {
      const sheet = film.sheetOf(Math.round(current * film.fps));
      ready = false;
      await film.load(variantFor());
      film.focus(sheet, 1);
      await film.decode(sheet);
      ready = true;
      warmRest();
    } else {
      film.resize();
    }
    onScroll();
    kick();
  }, 150);
}

async function startFilm() {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const saveData = navigator.connection && navigator.connection.saveData;
  if (reduceMotion || saveData) { goStatic(); return; }
  root.classList.add('is-loading');
  setLoader(0, data.film.loading);
  film.onSheet = () => kick();
  film.onError = (error, count) => { console.warn('film sheet', error); if (count >= 4 && !ready) goStatic(data.film.failed); };
  try {
    await film.load(variantFor());
    sizeFilmSection();
    // 1. download the opening (about ten seconds of film) before the page opens
    const opening = Math.min(film.sheets, 16);
    let done = 0;
    const queue = Array.from({ length: opening }, (_, i) => i);
    await Promise.all(Array.from({ length: 4 }, async () => {
      while (queue.length) {
        await film.blob(queue.shift());
        setLoader((++done / opening) * 0.92);
      }
    }));
    // 2. decode where the page is (a reload can restore a scroll position) and draw it
    target = current = filmProgress() * film.duration;
    const index = Math.round(current * film.fps);
    film.focus(film.sheetOf(index), 1);
    await film.decode(film.sheetOf(index));
    if (!film.bitmaps.has(film.sheetOf(index))) throw new Error('first frames could not be decoded');
    setLoader(1);
    ready = true;
    kick();
    setTimeout(hideLoader, 250);
    warmRest();
  } catch (error) {
    console.warn('film', error);
    goStatic(data.film.failed);
  }
}

// 3. fetch the rest quietly in film order, so scrolling ahead never waits long
async function warmRest() {
  const variant = film.variant;
  const rest = Array.from({ length: film.sheets }, (_, i) => i).filter((i) => !film.blobs.has(i));
  await Promise.all(Array.from({ length: 2 }, async () => {
    while (rest.length && film.variant === variant && !staticMode) {
      try { await film.blob(rest.shift()); } catch { /* the sheet is fetched again when it is needed */ }
    }
  }));
}

addEventListener('scroll', onScroll, { passive: true });
addEventListener('resize', onResize);
onScroll();
startFilm();

/* ============================== countdown ============================== */
(() => {
  const box = $('#countdown');
  const targetTime = new Date(box.dataset.target).getTime();
  const units = Object.fromEntries($$('[data-unit]', box).map((el) => [el.dataset.unit, el]));
  const two = (n) => String(n).padStart(2, '0');
  const update = () => {
    let left = Math.max(0, Math.floor((targetTime - Date.now()) / 1000));
    if (!left) { box.hidden = true; $('#countdown-done').hidden = false; return false; }
    units.days.textContent = Math.floor(left / 86400); left %= 86400;
    units.hours.textContent = two(Math.floor(left / 3600)); left %= 3600;
    units.minutes.textContent = two(Math.floor(left / 60));
    units.seconds.textContent = two(left % 60);
    return true;
  };
  if (update()) { const timer = setInterval(() => { if (!update()) clearInterval(timer); }, 1000); }
})();

/* ============================== calendar ============================== */
(() => {
  const utc = (iso) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const pageUrl = location.href.split('#')[0];
  const details = `${data.calendar_details} ${pageUrl}`;
  const events = $$('.event[data-start]').map((el) => ({
    el, title: el.dataset.title, place: el.dataset.place, start: utc(el.dataset.start), end: utc(el.dataset.end),
  }));
  for (const e of events) {
    const q = new URLSearchParams({ action: 'TEMPLATE', text: e.title, dates: `${e.start}/${e.end}`, location: e.place, details, ctz: 'Asia/Kolkata' });
    const link = $('[data-calendar]', e.el);
    link.href = `https://calendar.google.com/calendar/render?${q}`;
    link.target = '_blank';
    link.rel = 'noopener';
  }
  const esc = (s) => s.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');
  const stamp = utc(new Date().toISOString());
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Wedding invitation//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  events.forEach((e, i) => lines.push('BEGIN:VEVENT', `UID:${e.start}-${i + 1}@wedding-invitation`, `DTSTAMP:${stamp}`,
    `DTSTART:${e.start}`, `DTEND:${e.end}`, `SUMMARY:${esc(e.title)}`, `LOCATION:${esc(e.place)}`, `DESCRIPTION:${esc(details)}`, 'END:VEVENT'));
  lines.push('END:VCALENDAR');
  $('#ics-all').href = URL.createObjectURL(new Blob([lines.join('\r\n') + '\r\n'], { type: 'text/calendar' }));
})();

/* ============================== RSVP on WhatsApp ============================== */
(() => {
  const form = $('#rsvp-form');
  const fields = form.elements;
  const error = $('#rsvp-error');
  const thanks = $('#rsvp-thanks');
  const attendingBlock = $('.if-attending', form);
  const words = data.rsvp_message;
  const syncAttending = () => { attendingBlock.hidden = fields.attending.value !== 'yes'; };
  form.addEventListener('change', syncAttending);
  syncAttending();
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = fields.name.value.trim();
    const yes = fields.attending.value === 'yes';
    const picked = $$('input[name="events"]:checked', form).map((i) => i.value);
    let problem = '';
    if (!name) problem = data.rsvp_errors.name;
    else if (yes && !picked.length) problem = data.rsvp_errors.events;
    error.hidden = !problem;
    error.textContent = problem;
    if (problem) { (name ? $('input[name="events"]', form) : fields.name).focus(); return; }
    const lines = [words.intro, `${words.name}: ${name}`, yes ? words.yes : words.no];
    if (yes) lines.push(`${words.guests}: ${fields.guests.value}`, `${words.events}: ${picked.join(', ')}`);
    const note = fields.note.value.trim();
    if (note) lines.push(`${words.note}: ${note}`);
    const url = `https://wa.me/${data.whatsapp_number}?text=${encodeURIComponent(lines.join('\n'))}`;
    const opened = window.open(url, '_blank', 'noopener');
    if (!opened) location.href = url;
    form.hidden = true;
    thanks.hidden = false;
    thanks.focus();
  });
  $('#rsvp-again').addEventListener('click', () => { thanks.hidden = true; form.hidden = false; fields.name.focus(); });
})();

/* ============================== share ============================== */
(() => {
  const toast = $('#toast');
  let toastTimer = 0;
  const show = (text) => {
    toast.textContent = text;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, 3200);
  };
  $('#share-btn').addEventListener('click', async () => {
    const url = location.href.split('#')[0];
    const { title, text, copied } = data.share;
    if (navigator.share) {
      try { await navigator.share({ title, text, url }); return; } catch (error) { if (error.name === 'AbortError') return; }
    }
    try { await navigator.clipboard.writeText(`${text} ${url}`); show(copied); } catch { show(url); }
  });
})();
