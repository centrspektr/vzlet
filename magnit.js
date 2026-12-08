/* Взлёт: вид "Магнит" на странице "Ученики и трассы" (new.html?ucheniki=1).
   Выбираете ученика - он в центре. Трассы - фигуры: где он на 1-м месте, прижаты к нему, 2-3 место - ближе,
   дальше - дальше, где не летал - далеко. На фигуре подпись, кто на 1-м месте. Смена ученика - трассы плавно переезжают.
   Данные те же, что в "Ученики и трассы" (CALC: класс дрона, симулятор, площадка). Очков нет. Файл свой, внешних подключений нет. */
(function () {
'use strict';
var SH = ['50%', '22px', '50% 50% 50% 10px', '36% 64% 58% 42% / 46% 40% 60% 54%'];
var RM = function () { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) { return false; } };
/* расстояние 0..1 по месту: 1-е = 0, 2-3 = близко, дальше - больше, не летал = 1 */
function dist(pl, tot) {
  if (!pl) return 1;
  if (pl === 1) return 0;
  if (pl <= 3) return 0.2 + 0.1 * (pl - 2);
  var span = Math.max(1, tot - 3);
  return 0.45 + 0.3 * Math.min(1, (pl - 3) / span);
}

/* Раскладка кирпичиками в одну сторону: центр у края (слева на ПК, сверху на телефоне), от него полосами:
   1-е место, 2-3 место, ниже, не летал. Внутри полосы - ровные кирпичики рядами поперёк оси.
   items: [{b: номер полосы, d: порядок внутри, nd: элемент}]; ctx: {ax, bands[], labs[], names[]} */
function oneWay(st, core, items, init, ctx) {
  var W = st.clientWidth, H = st.clientHeight, vert = W < 700, pad = 12, lh = 22, gap = 12;
  var nw = items[0].nd.offsetWidth || 100, nh = items[0].nd.offsetHeight || 54, cs = core.offsetWidth;
  var cross = vert ? W : H, step = (vert ? nw : nh) + 8, rowStep = (vert ? nh : nw) + 8;
  var cTop = vert ? pad : pad + lh, L = Math.max(1, Math.floor(((vert ? W : H - lh) - 2 * pad) / step));
  var core0 = vert ? { x: W / 2, y: pad + cs / 2 } : { x: pad + cs / 2, y: H / 2 };
  var cursor = pad + cs + 18, B = ctx.names.length, bi = [], pos = [];
  for (var q = 0; q < B; q++) bi[q] = [];
  items.forEach(function (it, i) { bi[it.b].push(i); });
  var crossMid = vert ? W / 2 : cTop + (H - cTop - pad) / 2;
  for (q = 0; q < B; q++) {
    var g = bi[q].sort(function (x, y) { return items[x].d - items[y].d || x - y; }), cnt = g.length;
    var band = ctx.bands[q], lab = ctx.labs[q];
    if (!cnt) { band.style.opacity = 0; lab.style.opacity = 0; continue; }
    var rows = Math.ceil(cnt / L), size = rows * rowStep - 8 + (vert ? lh : 0), start = cursor;
    g.forEach(function (i, k) {
      var row = Math.floor(k / L), lane = k % L, c = Math.min(L, cnt - row * L);
      var along = start + (vert ? lh : 0) + row * rowStep + (vert ? nh : nw) / 2, off = (lane - (c - 1) / 2) * step;
      var x = vert ? crossMid + off : along, y = vert ? along : crossMid + off;
      if (init) { x = core0.x; y = core0.y; }
      pos[i] = { x: x, y: y };
    });
    band.style.opacity = 1; lab.style.opacity = 1; lab.textContent = ctx.names[q] + ' · ' + cnt;
    if (vert) { band.style.cssText += ';left:6px;right:6px;width:auto;top:' + (start - 6) + 'px;height:' + (size + 12) + 'px'; lab.style.left = '14px'; lab.style.top = (start - 1) + 'px'; }
    else { band.style.cssText += ';top:' + pad + 'px;bottom:' + pad + 'px;height:auto;left:' + (start - 6) + 'px;width:' + (size + 12) + 'px'; lab.style.left = (start + 2) + 'px'; lab.style.top = (pad + 4) + 'px'; }
    cursor = start + size + gap;
  }
  if (vert) st.style.height = Math.max(430, cursor + pad) + 'px'; else st.style.height = '';
  core.style.transform = 'translate(' + core0.x + 'px,' + core0.y + 'px) translate(-50%,-50%)';
  var ax = ctx.ax;
  ax.className = 'mg-ax' + (vert ? ' v' : '');
  ax.style.cssText = vert ? 'left:' + core0.x + 'px;top:' + (pad + cs) + 'px;height:' + Math.max(0, cursor - pad - cs - gap) + 'px' : 'top:' + core0.y + 'px;left:' + (pad + cs) + 'px;width:' + Math.max(0, cursor - pad - cs - gap) + 'px';
  return pos;
}
function mkCtx(st, ax, names) {
  var bands = [], labs = [];
  names.forEach(function (nm, i) {
    var b = document.createElement('div'); b.className = 'mg-band mg-b' + i; st.insertBefore(b, st.firstChild);
    var l = document.createElement('div'); l.className = 'mg-bl mg-b' + i; st.insertBefore(l, st.firstChild);
    bands.push(b); labs.push(l);
  });
  return { ax: ax, bands: bands, labs: labs, names: names };
}
function mountPilot(host, X) {
  var C = X.C, UC = X.UC, esc = X.esc;
  if (!C.TS.length) { host.innerHTML = X.none('Трасс у этого симулятора пока нет', 'Тренер добавит трассы на сайте.'); return; }
  if (!C.P.length) { host.innerHTML = X.none('Ученики не найдены', ''); return; }
  var P = C.P.slice().sort(function (a, b) { return (b.runs ? 1 : 0) - (a.runs ? 1 : 0); });
  if (!UC.pilot || !P.some(function (p) { return p.k === normName(UC.pilot); })) UC.pilot = P[0].name;
  /* лидеры трасс */
  var lead = {};
  C.TS.forEach(function (t) {
    var bk = '', bv = Infinity;
    Object.keys(C.cell).forEach(function (k) { var c = C.cell[k][t]; if (c && c.best < bv) { bv = c.best; bk = k; } });
    lead[t] = bk ? { k: bk, name: C.cell[bk][t].runs[0].pilot } : null;
  });
  host.innerHTML = '<div class="mg"><div class="mg-chips" id="mgPl" role="tablist">' + P.map(function (p) { return '<button type="button" data-n="' + esc(p.name) + '" class="' + (p.runs ? '' : 'no') + '">' + X.nm(p.name) + '</button>'; }).join('') + '</div>' +
    '<div class="mg-stage" id="mgSt"><div class="mg-core" id="mgCore"><b></b><small></small></div><div class="mg-ax" id="mgAx"><span>1-е место</span><span>не летал</span></div></div>' +
    '<div class="mg-leg"><span><i class="a"></i>1-е место - ближе всех</span><span><i class="b"></i>2-3 место - ближе</span><span><i class="c"></i>ниже - дальше от центра</span><span><i class="d"></i>не летал - далеко</span></div>' +
    '<div class="mg-hint">Нажмите на фигуру - перейдёте к ученику, который на этой трассе первый.</div></div>';
  var st = host.querySelector('#mgSt'), ax = host.querySelector('#mgAx'), core = host.querySelector('#mgCore'), chips = host.querySelector('#mgPl');
  var n = C.TS.length, els = [];
  var ctx = mkCtx(st, ax, ['1-е место', '2-3 место', 'ниже', 'не летал']);
  C.TS.forEach(function (t, i) {
    var a = -Math.PI / 2 + i * 2 * Math.PI / n;
    var ln = document.createElement('i'); ln.className = 'mg-ln';
    var nd = document.createElement('button'); nd.type = 'button'; nd.className = 'mg-nd';
    nd.innerHTML = '<b>' + esc(t) + '</b><small></small>';
    nd.onclick = function () { var L = lead[t]; if (L) pick(L.name); };
    st.appendChild(ln); st.appendChild(nd);
    els.push({ t: t, a: a, i: i, ln: ln, nd: nd, sm: nd.querySelector('small') });
  });
  var W = 0, H = 0, first = true;
  function e0w() { return els[0].nd.offsetWidth || 90; }
  function layout(anim) {
    var k = normName(UC.pilot), me = C.cell[k] || {};
    var init = st.classList.contains('init');
    core.querySelector('b').textContent = pnm(UC.pilot);
    var got = C.TS.filter(function (t) { return me[t]; }).length, gold = C.TS.filter(function (t) { return lead[t] && lead[t].k === k; }).length;
    core.querySelector('small').textContent = got ? 'первых мест ' + gold + ' · трасс ' + got + ' из ' + n : 'пока не летал';
    var items = els.map(function (e) { var x = me[e.t], pl = x ? C.place(k, e.t) : 0; e.pl = pl; return { b: !x ? 3 : pl === 1 ? 0 : pl <= 3 ? 1 : 2, d: dist(pl, C.total(e.t)), nd: e.nd }; });
    var pos = oneWay(st, core, items, init, ctx);
    els.forEach(function (e, i) {
      var x = me[e.t], pl = e.pl, tot = C.total(e.t), q = pos[i];
      var tier = !x ? 'd' : pl === 1 ? 'a' : pl <= 3 ? 'b' : 'c';
      e.nd.className = 'mg-nd mg-t' + tier; e.ln.className = 'mg-ln mg-t' + tier;
      e.nd.style.transitionDelay = e.ln.style.transitionDelay = anim ? (e.i * 28) + 'ms' : '0ms';
      e.nd.style.transform = 'translate(' + q.x + 'px,' + q.y + 'px) translate(-50%,-50%)';
            var L = lead[e.t];
      e.sm.textContent = !L ? 'никто не летал' : (L.k === k ? '1-е: он сам' : '1-е: ' + pnm(L.name));
      e.nd.title = e.t + (x ? ': ' + X.fmt(x.best) + ', ' + pl + '-е из ' + tot : ': не летал') ;
      e.nd.setAttribute('aria-label', e.nd.title + (L ? '; первый: ' + pnm(L.name) : ''));
    });
    [].forEach.call(chips.children, function (b) { b.classList.toggle('on', normName(b.dataset.n) === k); });
  }
  function pick(name) {
    if (normName(name) === normName(UC.pilot)) return;
    UC.pilot = name; X.onPick(name); layout(true);
    var on = chips.querySelector('.on'); if (on && on.scrollIntoView) { try { chips.scrollTo({ left: on.offsetLeft - chips.clientWidth / 2 + on.clientWidth / 2, behavior: RM() ? 'auto' : 'smooth' }); } catch (e) {} }
  }
  chips.onclick = function (e) { var b = e.target.closest('button'); if (b) pick(b.dataset.n); };
  /* появление: фигуры вылетают из центра */
  st.classList.add('init'); layout(false);
  els.forEach(function (e) { e.nd.getBoundingClientRect(); });
  requestAnimationFrame(function () { requestAnimationFrame(function () { st.classList.remove('init'); layout(true); first = false; }); });
  if (window.ResizeObserver) { var lw = W, ro = new ResizeObserver(function () { if (!st.isConnected) { ro.disconnect(); return; } if (st.clientWidth !== lw) { lw = st.clientWidth; st.classList.add('noanim'); layout(false); void st.offsetWidth; st.classList.remove('noanim'); } }); ro.observe(st); }
}
/* ---------- сравнение всех: в центре критерий, ученики притягиваются по месту ---------- */
var CRITS = [
  ['runs', 'Заезды', 'кто больше заездов'],
  ['best', 'Лучшее время', 'у кого больше лучших времён на трассах'],
  ['tracks', 'Трассы', 'у кого больше пройденных трасс'],
  ['prog', 'Прогресс', 'у кого время стало лучше с первого заезда']
];
var CRIT = 'runs';
function metrics(C) {
  var best = {};
  C.TS.forEach(function (t) { var b = Infinity; Object.keys(C.cell).forEach(function (k) { var c = C.cell[k][t]; if (c && c.best < b) b = c.best; }); best[t] = b; });
  return C.P.filter(function (p) { return p.runs; }).map(function (p) {
    var c = C.cell[p.k] || {}, gold = 0, rs = 0, rn = 0, pg = 0, pn = 0;
    C.TS.forEach(function (t) {
      var x = c[t]; if (!x) return;
      if (x.best === best[t]) gold++;
      rs += best[t] / x.best; rn++;
      if (x.runs.length > 1 && x.runs[0].sec > 0) { pg += Math.max(0, (x.runs[0].sec - x.best) / x.runs[0].sec * 100); pn++; }
    });
    return { p: p, runs: p.runs, tracks: p.done, gold: gold, close: rn ? rs / rn : 0, prog: pn ? pg / pn : null, pn: pn };
  });
}
function mountAll(host, X) {
  var C = X.C, esc = X.esc, M = metrics(C), els = {};
  if (!M.length) { host.innerHTML = X.none('Пока никто не летал', 'Когда появятся заезды, ученики выстроятся по критериям.'); return; }
  host.innerHTML = '<div class="mg"><div class="mg-chips mg-crit" id="mgCr">' + CRITS.map(function (c) { return '<button type="button" data-c="' + c[0] + '">' + c[1] + '</button>'; }).join('') + '</div>' +
    '<div class="mg-stage" id="mgSt"><div class="mg-core mg-c2" id="mgCore"><b></b><small></small></div><div class="mg-ax" id="mgAx"><span>1-е место</span><span>последние</span></div></div>' +
    '<div class="mg-leg"><span><i class="a"></i>1-е место - ближе всех к центру</span><span><i class="b"></i>2-3 место</span><span><i class="c"></i>дальше</span><span><i class="d"></i>нет данных</span></div>' +
    '<div class="mg-hint" id="mgHn"></div></div>';
  var st = host.querySelector('#mgSt'), ax = host.querySelector('#mgAx'), core = host.querySelector('#mgCore'), cr = host.querySelector('#mgCr');
  var ctx = mkCtx(st, ax, ['1-е место', '2-3 место', 'ниже', 'нет данных']);
  M.forEach(function (m, i) {
    var ln = document.createElement('i'), nd = document.createElement('button'); nd.type = 'button';
    nd.innerHTML = '<b></b><small></small>';
    nd.onclick = function () { UCSET(X, m.p.name); };
    st.appendChild(ln); st.appendChild(nd);
    els[m.p.k] = { m: m, ln: ln, nd: nd, a: i * 2.399963, i: i };
  });
  function val(m) {
    if (CRIT === 'runs') return m.runs;
    if (CRIT === 'tracks') return m.tracks;
    if (CRIT === 'best') return m.gold + m.close / 10; /* лучших времён, при равенстве - ближе к лучшим */
    return m.prog === null ? -1 : m.prog;
  }
  function txt(m) {
    if (CRIT === 'runs') return m.runs + ' заездов';
    if (CRIT === 'tracks') return m.tracks + ' из ' + C.TS.length;
    if (CRIT === 'best') return m.gold + ' лучших';
    return m.prog === null ? 'мало заездов' : m.prog.toFixed(1) + '% быстрее';
  }
  function layout(anim) {
    var init = st.classList.contains('init');
    var R = M.slice().sort(function (a, b) { return val(b) - val(a) || String(a.p.name).localeCompare(String(b.p.name), 'ru'); });
    var rank = {}, last = null, rk = 0;
    R.forEach(function (m, i) { var v = val(m); if (last === null || v !== last) { rk = i + 1; last = v; } rank[m.p.k] = rk; });
    var has = function (m) { return CRIT !== 'prog' || m.prog !== null; };
    var ranked = R.filter(has), maxRank = Math.max(1, rank[ranked[ranked.length - 1].p.k] - 1);
    if (!ranked.length) maxRank = 1;
    core.querySelector('b').textContent = CRITS.filter(function (c) { return c[0] === CRIT; })[0][1];
    core.querySelector('small').textContent = ranked.length ? 'лидер: ' + pnm(ranked[0].p.name) : 'пока нет данных';
    [].forEach.call(cr.children, function (b) { b.classList.toggle('on', b.dataset.c === CRIT); });
    host.querySelector('#mgHn').textContent = CRITS.filter(function (c) { return c[0] === CRIT; })[0][2] + '. Чем ближе к центру, тем выше место. Нажмите на ученика - откроются его трассы.';
    var items = M.map(function (m) { var ok = has(m), r0 = rank[m.p.k]; return { b: !ok ? 3 : r0 === 1 ? 0 : r0 <= 3 ? 1 : 2, d: r0, nd: els[m.p.k].nd }; });
    var pos = oneWay(st, core, items, init, ctx), pi = {};
    M.forEach(function (m, i) { pi[m.p.k] = pos[i]; });
    R.forEach(function (m, idx) {
      var e = els[m.p.k], ok = has(m), r0 = rank[m.p.k], q = pi[m.p.k];
      var tier = !ok ? 'd' : r0 === 1 ? 'a' : r0 <= 3 ? 'b' : 'c';
      e.nd.className = 'mg-nd mg-pl mg-t' + tier; e.ln.className = 'mg-ln mg-t' + tier;
      e.nd.style.transitionDelay = e.ln.style.transitionDelay = anim ? (idx * 24) + 'ms' : '0ms';
      e.nd.style.transform = 'translate(' + q.x + 'px,' + q.y + 'px) translate(-50%,-50%)';
            e.nd.style.zIndex = 2 + (ok ? Math.max(0, 40 - r0) : 0);
      e.nd.querySelector('b').textContent = (ok && r0 <= 3 ? r0 + '. ' : '') + pnm(m.p.name).split(' ')[0];
      e.nd.querySelector('small').textContent = ok ? txt(m) : 'нет данных';
      e.nd.title = pnm(m.p.name) + ': ' + (ok ? r0 + '-е место, ' + txt(m) : 'нет данных');
      e.nd.setAttribute('aria-label', e.nd.title);
    });
  }
  cr.onclick = function (e) { var b = e.target.closest('button'); if (!b || b.dataset.c === CRIT) return; CRIT = b.dataset.c; layout(true); };
  st.classList.add('init'); layout(false);
  requestAnimationFrame(function () { requestAnimationFrame(function () { st.classList.remove('init'); layout(true); }); });
  if (window.ResizeObserver) { var lw = st.clientWidth, ro = new ResizeObserver(function () { if (!st.isConnected) { ro.disconnect(); return; } if (st.clientWidth !== lw) { lw = st.clientWidth; st.classList.add('noanim'); layout(false); void st.offsetWidth; st.classList.remove('noanim'); } }); ro.observe(st); }
}
function UCSET(X, name) { X.UC.pilot = name; X.onPick(name); MODE = 'pilot'; X.rebuild && X.rebuild(); }

/* ---------- оболочка: переключатель режимов ---------- */
var MODE = 'pilot';
function mount(host, X) {
  X.rebuild = function () { draw(true); };
  function draw(fade) {
    host.innerHTML = '<div class="mg-modes" id="mgMd"><button type="button" data-m="pilot">Ученик в центре</button><button type="button" data-m="all">Сравнить всех</button></div><div id="mgSub" class="mg-sub' + (fade && !RM() ? ' fade' : '') + '"></div>';
    [].forEach.call(host.querySelectorAll('#mgMd button'), function (b) { b.classList.toggle('on', b.dataset.m === MODE); b.onclick = function () { if (b.dataset.m === MODE) return; MODE = b.dataset.m; draw(true); }; });
    (MODE === 'all' ? mountAll : mountPilot)(host.querySelector('#mgSub'), X);
  }
  draw(false);
}
window.MAGNIT = { mount: mount };
})();
