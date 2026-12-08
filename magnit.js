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
    '<div class="mg-stage" id="mgSt"><div class="mg-core" id="mgCore"><b></b><small></small></div></div>' +
    '<div class="mg-leg"><span><i class="a"></i>1-е место - вплотную</span><span><i class="b"></i>2-3 место - ближе</span><span><i class="c"></i>ниже - дальше</span><span><i class="d"></i>не летал - далеко</span></div>' +
    '<div class="mg-hint">Нажмите на фигуру - перейдёте к ученику, который на этой трассе первый.</div></div>';
  var st = host.querySelector('#mgSt'), core = host.querySelector('#mgCore'), chips = host.querySelector('#mgPl');
  var n = C.TS.length, els = [];
  C.TS.forEach(function (t, i) {
    var a = -Math.PI / 2 + i * 2 * Math.PI / n;
    var ln = document.createElement('i'); ln.className = 'mg-ln';
    var nd = document.createElement('button'); nd.type = 'button'; nd.className = 'mg-nd';
    nd.style.borderRadius = SH[i % SH.length];
    nd.innerHTML = '<b>' + esc(t) + '</b><small></small>';
    nd.onclick = function () { var L = lead[t]; if (L) pick(L.name); };
    st.appendChild(ln); st.appendChild(nd);
    els.push({ t: t, a: a, i: i, ln: ln, nd: nd, sm: nd.querySelector('small') });
  });
  var W = 0, H = 0, first = true;
  function e0w() { return els[0].nd.offsetWidth || 90; }
  function layout(anim) {
    var k = normName(UC.pilot), me = C.cell[k] || {};
    W = st.clientWidth; H = st.clientHeight;
    var rx = W / 2 - e0w() / 2 - 6, ry = H / 2 - 36;
    var cx = W / 2, cy = H / 2;
    core.style.transform = 'translate(' + cx + 'px,' + cy + 'px) translate(-50%,-50%)';
    core.querySelector('b').textContent = pnm(UC.pilot);
    var got = C.TS.filter(function (t) { return me[t]; }).length, gold = C.TS.filter(function (t) { return lead[t] && lead[t].k === k; }).length;
    core.querySelector('small').textContent = got ? 'первых мест ' + gold + ' · трасс ' + got + ' из ' + n : 'пока не летал';
    els.forEach(function (e) {
      var x = me[e.t], pl = x ? C.place(k, e.t) : 0, tot = C.total(e.t), d = dist(pl, tot);
      /* полоса дистанции: от ядра до края; небольшой сдвиг по номеру, чтобы соседи не слипались */
      var rmax = 1 / Math.sqrt(Math.pow(Math.cos(e.a) / rx, 2) + Math.pow(Math.sin(e.a) / ry, 2));
      var rmin = Math.min(rmax * 0.8, core.offsetWidth / 2 + e.nd.offsetWidth * 0.55 + 6);
      var j = ((e.i % 3) - 1) * 0.04 * (d > 0 && d < 1 ? 1 : 0.3);
      var r = rmin + (rmax - rmin) * Math.max(0, Math.min(1, d + j));
      var px = Math.cos(e.a) * r, py = Math.sin(e.a) * r;
      if (st.classList.contains('init')) { px = py = 0; }
      var len = Math.sqrt(px * px + py * py), ang = Math.atan2(py, px);
      var tier = !x ? 'd' : pl === 1 ? 'a' : pl <= 3 ? 'b' : 'c';
      e.nd.className = 'mg-nd mg-t' + tier; e.ln.className = 'mg-ln mg-t' + tier;
      e.nd.style.transitionDelay = e.ln.style.transitionDelay = anim ? (e.i * 28) + 'ms' : '0ms';
      e.nd.style.transform = 'translate(' + (cx + px) + 'px,' + (cy + py) + 'px) translate(-50%,-50%)';
      e.ln.style.transform = 'translate(' + cx + 'px,' + cy + 'px) rotate(' + ang + 'rad) scaleX(' + len + ')';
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
    '<div class="mg-stage" id="mgSt"><div class="mg-core mg-c2" id="mgCore"><b></b><small></small></div></div>' +
    '<div class="mg-leg"><span><i class="a"></i>1-е место - вплотную к центру</span><span><i class="b"></i>2-3 место</span><span><i class="c"></i>дальше</span><span><i class="d"></i>нет данных</span></div>' +
    '<div class="mg-hint" id="mgHn"></div></div>';
  var st = host.querySelector('#mgSt'), core = host.querySelector('#mgCore'), cr = host.querySelector('#mgCr');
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
    var W = st.clientWidth, H = st.clientHeight, cx = W / 2, cy = H / 2, init = st.classList.contains('init');
    var rx = W / 2 - 40, ry = H / 2 - 40;
    var R = M.slice().sort(function (a, b) { return val(b) - val(a) || String(a.p.name).localeCompare(String(b.p.name), 'ru'); });
    var rank = {}, last = null, rk = 0;
    R.forEach(function (m, i) { var v = val(m); if (last === null || v !== last) { rk = i + 1; last = v; } rank[m.p.k] = rk; });
    var has = function (m) { return CRIT !== 'prog' || m.prog !== null; };
    var ranked = R.filter(has), maxRank = Math.max(1, rank[ranked[ranked.length - 1].p.k] - 1);
    if (!ranked.length) maxRank = 1;
    core.querySelector('b').textContent = CRITS.filter(function (c) { return c[0] === CRIT; })[0][1];
    core.querySelector('small').textContent = ranked.length ? 'лидер: ' + pnm(ranked[0].p.name) : 'пока нет данных';
    core.style.transform = 'translate(' + cx + 'px,' + cy + 'px) translate(-50%,-50%)';
    [].forEach.call(cr.children, function (b) { b.classList.toggle('on', b.dataset.c === CRIT); });
    host.querySelector('#mgHn').textContent = CRITS.filter(function (c) { return c[0] === CRIT; })[0][2] + '. Чем ближе к центру, тем выше место. Нажмите на ученика - откроются его трассы.';
    R.forEach(function (m, idx) {
      var e = els[m.p.k], ok = has(m), r0 = rank[m.p.k];
      var d = ok ? (r0 - 1) / maxRank : 1;
      var rmax = 1 / Math.sqrt(Math.pow(Math.cos(e.a) / rx, 2) + Math.pow(Math.sin(e.a) / ry, 2));
      var rmin = Math.min(rmax * 0.75, core.offsetWidth / 2 + e.nd.offsetWidth / 2 + 2);
      var r = ok && r0 === 1 ? rmin : rmin + (rmax - rmin) * (0.12 + 0.88 * d);
      var px = init ? 0 : Math.cos(e.a) * r, py = init ? 0 : Math.sin(e.a) * r;
      var len = Math.sqrt(px * px + py * py), ang = Math.atan2(py, px);
      var tier = !ok ? 'd' : r0 === 1 ? 'a' : r0 <= 3 ? 'b' : 'c';
      e.nd.className = 'mg-nd mg-pl mg-t' + tier; e.ln.className = 'mg-ln mg-t' + tier;
      e.nd.style.transitionDelay = e.ln.style.transitionDelay = anim ? (idx * 24) + 'ms' : '0ms';
      e.nd.style.transform = 'translate(' + (cx + px) + 'px,' + (cy + py) + 'px) translate(-50%,-50%)';
      e.ln.style.transform = 'translate(' + cx + 'px,' + cy + 'px) rotate(' + ang + 'rad) scaleX(' + len + ')';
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
