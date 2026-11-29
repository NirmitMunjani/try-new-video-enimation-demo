/* wedding-link.js - the same file in every demo site of "customer send url project".
 *
 * Shows a couple's names and wedding date taken from the page address, so one copy of a site can be sent as a
 * personal demo to anyone:
 *     .../udaipur/?groom=Rahul&bride=Priya&date=2027-03-14
 * Short forms: g=, b=, d=.  Date: YYYY-MM-DD or DD-MM-YYYY (also with / or .).  Any value can be left out.
 * With none of them in the address the page stays exactly as it was.
 *
 * What to change on each site is in its wedding-link.config.js (window.WL_CONFIG):
 *   wedding : the template's main wedding day, YYYY-MM-DD. A new date moves every date on the page by the same
 *             number of days, so a three-day wedding stays three days and the weekdays are worked out again.
 *   groom / bride : the template's first names (every whole-word use is replaced; CAPITALS and lower-case too).
 *   rules   : other texts, ["old text", "new text with {tokens}"] or {find, to, cross, sel, exact}.
 *             cross = the text to use when the dates in it fall in different months.
 *             sel   = only inside elements matching this CSS selector.  exact = the whole text must be this.
 *   title   : browser-tab title (a text or a list; the first one whose values are all given is used).
 *   hydrate : true for React pages that arrive pre-rendered (each text is changed only after React took it over).
 *   css     : extra CSS (a text or a list, with tokens) added only when all its values are given - e.g. to cover
 *             initials painted into a picture with live text.
 * Tokens: {groom} {bride} {GROOM} {BRIDE} {g} {b} (initials) {groomTag} {brideTag} (no spaces, for #hashtags)
 *         {groomSlug} {brideSlug} (lower-case-with-dashes); date: {D} {DD} {Do} 9th {DO} 9TH {Dwords} ninth
 *         {M} {MM} {Mon} {MON} {Month} {MONTH} {YY} {YYYY} {YYYYwords} {Dy} {DY} {Day} {DAY}.
 *         A day offset goes in front: {-2:D} = the day two days before the wedding.
 * Site code can use window.WL.d("2027-02-09T19:00") to move a date and WL.t("Aarav & Ishani") to change a text. */
(function () {
  'use strict';
  var C = window.WL_CONFIG || {};
  var DAY = 864e5;
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
    'November', 'December'];
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
    'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
  var TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  var ORD = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth',
    'eleventh', 'twelfth', 'thirteenth', 'fourteenth', 'fifteenth', 'sixteenth', 'seventeenth', 'eighteenth',
    'nineteenth', 'twentieth', 'twenty-first', 'twenty-second', 'twenty-third', 'twenty-fourth', 'twenty-fifth',
    'twenty-sixth', 'twenty-seventh', 'twenty-eighth', 'twenty-ninth', 'thirtieth', 'thirty-first'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }

  function param(names) {
    try {
      var q = new URLSearchParams(location.search);
      for (var i = 0; i < names.length; i++) { var v = q.get(names[i]); if (v) return v; }
    } catch (e) { /* very old browser: no values */ }
    return '';
  }

  // A name as typed, made safe: no markup or quote characters, single spaces, each word starting with a capital.
  function cleanName(s) {
    s = String(s || '').replace(/[<>"\\{}`\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40);
    return s.replace(/(^|[\s\-])([a-z\u00e0-\u00fe])/g, function (m, a, b) { return a + b.toUpperCase(); });
  }

  // YYYY-MM-DD or DD-MM-YYYY (- / .) -> milliseconds of that day at 00:00 UTC, or null.
  function parseDay(s) {
    s = String(s || '');
    var m = /^\s*(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})/.exec(s), y, mo, d;
    if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; } else {
      m = /^\s*(\d{1,2})[-\/.](\d{1,2})[-\/.](\d{4})\s*$/.exec(s);
      if (!m) return null;
      d = +m[1]; mo = +m[2]; y = +m[3];
    }
    var t = Date.UTC(y, mo - 1, d), x = new Date(t);
    if (y < 1900 || x.getUTCFullYear() !== y || x.getUTCMonth() !== mo - 1 || x.getUTCDate() !== d) return null;
    return t;
  }

  var V = { groom: cleanName(param(['groom', 'g'])), bride: cleanName(param(['bride', 'b'])) };
  var day = parseDay(param(['date', 'd'])), base = parseDay(C.wedding);
  var hasDate = day !== null && base !== null;
  var shift = hasDate ? Math.round((day - base) / DAY) : 0;
  var active = !!(V.groom || V.bride || hasDate);

  // Moves the date part of "2027-02-09...", or of "20270209T..." (calendar style), by the chosen number of days.
  function moveDate(s) {
    if (!shift || typeof s !== 'string') return s;
    var m = /^(\s*)(\d{4})(-?)(\d{2})\3(\d{2})(?=$|[T\s])/.exec(s);
    if (!m) return s;
    var x = new Date(Date.UTC(+m[2], +m[4] - 1, +m[5]) + shift * DAY);
    return m[1] + x.getUTCFullYear() + m[3] + pad(x.getUTCMonth() + 1) + m[3] + pad(x.getUTCDate()) +
      s.slice(m[0].length);
  }

  function words(n) { return n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : ''); }
  function yearWords(y) {
    if (y >= 2000 && y < 2100) return 'two thousand' + (y % 100 ? ' ' + words(y % 100) : '');
    return String(y);
  }
  function suffix(d) {
    if (d % 100 >= 11 && d % 100 <= 13) return 'th';
    return ['th', 'st', 'nd', 'rd'][d % 10] || 'th';
  }
  function first(s) { var a = Array.from ? Array.from(s) : s.split(''); return (a[0] || '').toUpperCase(); }
  function tag(s) {
    return s.split(/[\s\-.'\u2019&]+/).map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join('');
  }
  function slug(s) { return s.toLowerCase().replace(/[\s.'\u2019&]+/g, '-').replace(/-+/g, '-'); }

  function dateToken(name, off) {
    if (!hasDate) return null;
    var x = new Date(day + off * DAY);
    var D = x.getUTCDate(), M = x.getUTCMonth(), Y = x.getUTCFullYear(), W = x.getUTCDay();
    switch (name) {
      case 'D': return String(D);
      case 'DD': return pad(D);
      case 'Do': return D + suffix(D);
      case 'DO': return (D + suffix(D)).toUpperCase();
      case 'Dwords': return ORD[D];
      case 'M': return String(M + 1);
      case 'MM': return pad(M + 1);
      case 'Mon': return MONTHS[M].slice(0, 3);
      case 'MON': return MONTHS[M].slice(0, 3).toUpperCase();
      case 'Month': return MONTHS[M];
      case 'MONTH': return MONTHS[M].toUpperCase();
      case 'YY': return String(Y).slice(2);
      case 'YYYY': return String(Y);
      case 'YYYYwords': return yearWords(Y);
      case 'Dy': return DAYS[W].slice(0, 3);
      case 'DY': return DAYS[W].slice(0, 3).toUpperCase();
      case 'Day': return DAYS[W];
      case 'DAY': return DAYS[W].toUpperCase();
    }
    return null;
  }

  function token(name, off) {
    var who = /^(groom|bride)/i.exec(name);
    if (who) {
      var v = V[who[1].toLowerCase()];
      if (!v) return null;
      switch (name) {
        case 'groom': case 'bride': return v;
        case 'GROOM': case 'BRIDE': return v.toUpperCase();
        case 'groomTag': case 'brideTag': return tag(v);
        case 'groomSlug': case 'brideSlug': return slug(v);
      }
      return null;
    }
    if (name === 'g') return V.groom ? first(V.groom) : null;
    if (name === 'b') return V.bride ? first(V.bride) : null;
    return dateToken(name, off);
  }

  var TOKEN = /\{([+-]?\d+):?([A-Za-z]+)\}|\{([A-Za-z]+)\}/g;
  // Fills a template; null when one of its values was not given.
  function fill(tpl) {
    var ok = true;
    var out = String(tpl).replace(TOKEN, function (m, off, name1, name2) {
      var v = token(name2 || name1, off ? parseInt(off, 10) : 0);
      if (v === null || v === '') { ok = false; return m; }
      return v;
    });
    return ok ? out : null;
  }
  // True when the dates a template uses are not all in the same month.
  function spansMonths(tpl) {
    if (!hasDate) return false;
    var seen = {}, n = 0, m;
    TOKEN.lastIndex = 0;
    while ((m = TOKEN.exec(tpl))) {
      var x = new Date(day + (m[1] ? parseInt(m[1], 10) : 0) * DAY);
      var k = x.getUTCFullYear() * 12 + x.getUTCMonth();
      if (!seen[k]) { seen[k] = 1; n++; }
    }
    return n > 1;
  }

  // ---------- the rules ----------
  var rules = [];
  function addRule(r) {
    var tpl = r.cross && spansMonths(r.to) ? r.cross : r.to;
    var value = fill(tpl);
    if (value === null || !r.find) return;
    rules.push({ id: rules.length, find: r.find, value: value, sel: r.sel || '', exact: !!r.exact,
      word: r.word !== false });
  }
  if (active) {
    (C.rules || []).forEach(function (r) {
      addRule(Array.isArray(r) ? { find: r[0], to: r[1], cross: r[2] } : r);
    });
    ['groom', 'bride'].forEach(function (who) {
      (C[who] || []).forEach(function (n) {
        addRule({ find: n, to: '{' + who + '}' });
        if (n.toUpperCase() !== n) addRule({ find: n.toUpperCase(), to: '{' + who.toUpperCase() + '}' });
        if (n.toLowerCase() !== n) addRule({ find: n.toLowerCase(), to: '{' + who + 'Slug}' });
      });
    });
  }
  var exactRules = rules.filter(function (r) { return r.exact; });
  var looseAll = rules.filter(function (r) { return !r.exact && !r.sel; });
  var looseScoped = rules.filter(function (r) { return !r.exact && r.sel; });
  var LETTER = /[A-Za-z0-9\u00C0-\u024F]/;

  function compile(list) {
    if (!list.length) return null;
    var map = {};
    list.forEach(function (r) { if (!(r.find in map)) map[r.find] = r; });
    var finds = Object.keys(map).sort(function (a, b) { return b.length - a.length; });
    var rx = new RegExp(finds.map(function (f) { return f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|'), 'g');
    return { rx: rx, map: map };
  }
  var baseRe = compile(looseAll), reCache = {};

  function within(el, sel) {
    try { return !!(el && el.closest && el.closest(sel)); } catch (e) { return false; }
  }

  // Applies the rules to one text. el = the element the text belongs to (for sel rules), or null.
  function apply(s, el) {
    if (!s || !rules.length || !/\S/.test(s)) return s;
    var trimmed = s.trim(), i, r;
    for (i = 0; i < exactRules.length; i++) {
      r = exactRules[i];
      if (r.find === trimmed && (!r.sel || within(el, r.sel))) {
        return s.replace(trimmed, function () { return r.value; });
      }
    }
    var re = baseRe;
    if (el && looseScoped.length) {
      var extra = looseScoped.filter(function (x) { return within(el, x.sel); });
      if (extra.length) {
        var key = extra.map(function (x) { return x.id; }).join(',');
        re = reCache[key] || (reCache[key] = compile(extra.concat(looseAll)));
      }
    }
    if (!re) return s;
    re.rx.lastIndex = 0;
    return s.replace(re.rx, function (m, at, whole) {
      var rule = re.map[m];
      if (rule.word && ((LETTER.test(m.charAt(0)) && at > 0 && LETTER.test(whole.charAt(at - 1))) ||
          (LETTER.test(m.charAt(m.length - 1)) && LETTER.test(whole.charAt(at + m.length) || '')))) return m;
      return rule.value;
    });
  }

  window.WL = {
    active: active, groom: V.groom, bride: V.bride, shift: shift,
    date: hasDate ? new Date(day).toISOString().slice(0, 10) : '',
    d: function (s) { return moveDate(s); },
    t: function (s) { return active ? apply(String(s), null) : s; }
  };
  if (!active) return;

  // ---------- the page ----------
  var ATTRS = C.attrs || ['alt', 'aria-label', 'title', 'placeholder', 'download', 'data-title', 'data-copy',
    'data-label'];
  var DATE_ATTRS = shift ? (C.dateAttrs || ['data-target', 'data-start', 'data-end', 'datetime']) : [];
  var SKIP = { STYLE: 1, NOSCRIPT: 1, TEXTAREA: 1 };
  var titles = [].concat(C.title || []), wantTitle = null;
  for (var ti = 0; ti < titles.length && wantTitle === null; ti++) wantTitle = fill(titles[ti]);

  var css = [].concat(C.css || []).map(fill).filter(function (x) { return x !== null; }).join('\n');
  if (css) {
    var style = document.createElement('style');
    style.setAttribute('data-wedding-link', '');
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  }

  var doneText = new WeakMap(), doneAttr = new WeakMap(), waiting = new Set(), timer = 0, forced = !C.hydrate;

  function reactOwns(n) {
    var k = Object.keys(n);
    for (var i = 0; i < k.length; i++) if (k[i].indexOf('__reactFiber$') === 0) return true;
    return false;
  }
  function ready(n) {
    return forced || reactOwns(n) || (n.nodeType === 3 && !!n.parentNode && reactOwns(n.parentNode));
  }
  function later(n) { waiting.add(n); if (!timer) timer = setTimeout(tick, 80); }

  function doText(n) {
    var p = n.parentNode;
    if (!p || p.nodeType !== 1) return;
    if (p.nodeName === 'SCRIPT' ? !/json/i.test(p.type) : SKIP[p.nodeName]) return;
    if (doneText.get(n) === n.data) return;
    var out = apply(n.data, p);
    if (out === n.data) { doneText.set(n, out); return; }
    if (!ready(n)) { later(n); return; }
    n.data = out;
    doneText.set(n, out);
  }

  function doAttrs(el) {
    if (!el.attributes || !el.attributes.length) return;
    var memo = doneAttr.get(el) || {}, changes = [], i, name, v, out;
    for (i = 0; i < ATTRS.length + DATE_ATTRS.length; i++) {
      name = i < ATTRS.length ? ATTRS[i] : DATE_ATTRS[i - ATTRS.length];
      v = el.getAttribute(name);
      if (v === null || memo[name] === v) continue;
      out = i < ATTRS.length ? apply(v, el) : moveDate(v);
      if (out === v) memo[name] = v; else changes.push([name, out]);
    }
    doneAttr.set(el, memo);
    if (!changes.length) return;
    if (!ready(el)) { later(el); return; }
    for (i = 0; i < changes.length; i++) { memo[changes[i][0]] = changes[i][1]; el.setAttribute(changes[i][0], changes[i][1]); }
  }

  function walk(root) {
    if (root.nodeType === 3) { doText(root); return; }
    if (root.nodeType !== 1) return;
    doAttrs(root);
    var w = document.createTreeWalker(root, 5 /* elements + text */), n;
    while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doAttrs(n); }
  }

  function fixTitle() {
    if (wantTitle === null) return true;
    var el = document.querySelector('title');
    if (!el) return document.readyState === 'complete';
    if (el.textContent === wantTitle) return true;
    var t = el.firstChild;
    if (!ready(t && t.nodeType === 3 ? t : el)) return false;
    if (t && t.nodeType === 3 && el.childNodes.length === 1) t.data = wantTitle; else el.textContent = wantTitle;
    doneText.set(el.firstChild, wantTitle);
    return true;
  }

  function tick() {
    timer = 0;
    waiting.forEach(function (n) {
      if (!n.isConnected) { waiting.delete(n); return; }
      if (ready(n)) { waiting.delete(n); if (n.nodeType === 3) doText(n); else doAttrs(n); }
    });
    var titleDone = fixTitle();
    if (waiting.size || !titleDone) timer = setTimeout(tick, 80);
  }

  new MutationObserver(function (list) {
    for (var i = 0; i < list.length; i++) {
      var r = list[i];
      if (r.type === 'characterData') doText(r.target);
      else if (r.type === 'attributes') doAttrs(r.target);
      else for (var j = 0; j < r.addedNodes.length; j++) walk(r.addedNodes[j]);
    }
    if (!fixTitle() && !timer) timer = setTimeout(tick, 80);
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true,
    attributeFilter: ATTRS.concat(DATE_ATTRS) });

  walk(document.documentElement);
  // Before the page's own deferred scripts run, everything parsed so far is done once more (cheap: done texts are skipped).
  document.addEventListener('readystatechange', function () {
    if (document.readyState !== 'loading') { walk(document.documentElement); tick(); }
  });
  function force() { forced = true; tick(); }
  // React pages: anything React has not taken over 3 s after the page finished loading is changed anyway.
  if (C.hydrate) {
    window.addEventListener('load', function () { setTimeout(force, 3000); });
    setTimeout(force, 20000);
  }
  tick();
})();
