/* Взлёт: страница "Рейтинг пилотов" (таблицы и трассы) (адрес ...?ucheniki=1).
   Отдельная страница на тех же данных рейтинга: кто что летал, сколько раз, какое лучшее время.
   Четыре вида: Таблица, Карточки, Трассы, Ученик. Сравнение с другими включается и выключается.
   Время вносится и правится прямо здесь (по PIN; педагог и помощник - только на своей площадке).
   Очков нет: только время на трассе и классе дрона. Файл свой, внешних подключений нет. */
(function () {
'use strict';
const ON = /[?&]ucheniki(=|&|$)/.test(location.search) || location.hash === '#ucheniki';
const g = id => document.getElementById(id);
const pageUrl = on => { const u = selUrl(); u.hash = ''; u.searchParams.delete('rating'); if (on) u.searchParams.set('ucheniki', '1'); else u.searchParams.delete('ucheniki'); return u.toString(); };

/* ---------- ссылки на основном сайте ---------- */
function addLinks() {
  const mn = g('mnMenuList');
  if (mn && !g('ucLink')) mn.insertAdjacentHTML('afterend', '<a class="mn-row" id="ucLink" href="' + pageUrl(1) + '">Рейтинг пилотов: таблицы и трассы</a>');
  const box = g('sr');
  if (box && !box.querySelector('.uc-open')) box.insertAdjacentHTML('afterbegin', '<a class="uc-open" href="' + pageUrl(1) + '">Рейтинг пилотов: таблицы и трассы<small>кто что летал, лучшее время, вписать и поправить время</small></a>');
}
addLinks();
(function () { const pod = g('plPod'); if (!pod || !window.MutationObserver) return; let busy = 0; new MutationObserver(() => { if (busy) return; busy = 1; try { addLinks(); } catch (e) {} busy = 0; }).observe(pod, { childList: true, subtree: true }); })();
if (!ON) return;

/* ---------- состояние ---------- */
const LSK = 'vzlet_uc2';
const VIEWS = [['roll', 'Ученики'], ['table', 'Таблица'], ['cards', 'Карточки'], ['tracks', 'Трассы'], ['pilot', 'Ученик']];
const SORTS = [['name', 'По алфавиту'], ['done', 'Больше трасс пройдено'], ['runs', 'Больше заездов'], ['avg', 'Лучшее время (в среднем к лучшим)'], ['gold', 'Больше 1-х мест'], ['podium', 'Больше призовых мест (1-3)'], ['rate', 'Общий рейтинг по всем трассам'], ['recent', 'По свежести']];
const SORTCOL = { name: 'Пройдено', done: 'Пройдено', recent: 'Пройдено', runs: 'Заездов', avg: 'Результат', gold: '1-х мест', podium: 'Призовых', rate: 'Рейтинг' };
const pct = v => Math.round(v * 100) + '%';
const metric = (p, n) => { const m = { runs: p.runs, avg: p.runs ? pct(p.avg) : '-', gold: p.gold, podium: p.podium, rate: pct(p.rate) }[UC.sort]; return m !== undefined ? m : '<b>' + p.done + '</b>/' + n; };
const UC = { sim: '', d: '', view: 'pilot', foldOpen: 0, cmp: 1, sort: 'name', q: '', pilot: '', back: '', open: '', pkOpen: 0 };
try { const sv = JSON.parse(localStorage.getItem(LSK) || '{}'); ['sim', 'd', 'view', 'cmp', 'sort'].forEach(k => { if (sv[k] !== undefined) UC[k] = sv[k]; }); } catch (e) {}
let GO = 0; try { GO = sessionStorage.getItem('vzlet_uc_go'); sessionStorage.removeItem('vzlet_uc_go'); } catch (e) {}
if (!GO) { UC.view = 'start'; UC.back = ''; } else UC.back = 'start';
if (!UC.sim) UC.sim = (window.SRX && window.SRX.SR.sim) || '';
if (!UC.d) UC.d = (window.SRX && window.SRX.SR.d) || '';
const save = () => { try { localStorage.setItem(LSK, JSON.stringify({ sim: UC.sim, d: UC.d, view: (UC.view === 'start' ? 'table' : UC.view), cmp: UC.cmp, sort: UC.sort })); } catch (e) {} };
const E = { open: 0, pilot: '', track: '', crash: 0, msg: '', busy: 0 };
let CALC = null;

const sims = () => window.SRX.srSims();
const tracksOf = s => window.SRX.srTracks(s);
const canWrite = () => !!ROLE;
const isToday = l => dkey(l.date) === dkey(todayStr());
function fmt(sec) { sec = Math.round(sec * 100 + 1e-6) / 100; const m = Math.floor(sec / 60), r = sec - m * 60; return m ? m + ':' + r.toFixed(2).padStart(5, '0') : r.toFixed(2); }
const dd = n => (n > 0 ? '+' : '') + n.toFixed(2);
const nm = n => esc(pnm(n));
function none(t, s) { return '<div class="uc-none"><b>' + t + '</b><span>' + (s || '') + '</span></div>'; }
function heat(r) { return r >= 0.999 ? 'h5' : r >= 0.94 ? 'h4' : r >= 0.88 ? 'h3' : r >= 0.8 ? 'h2' : 'h1'; }
const when = l => parseDate(l.date) || 0;

/* ---------- расчёт: один раз на перерисовку ---------- */
function calc() {
  const S = sims(); if (!S.includes(UC.sim)) UC.sim = S[0];
  if (!DTYPES.includes(UC.d)) UC.d = DTYPES[0];
  const TS = tracksOf(UC.sim);
  const L = laps().filter(l => l.drone === UC.d && simOf(l.track) === UC.sim);
  const cell = {}, best = {}, nRuns = {};
  L.forEach(l => {
    const k = normName(l.pilot), c = (cell[k] = cell[k] || {}), x = (c[l.track] = c[l.track] || { runs: [], best: Infinity });
    x.runs.push(l); if (l.sec < x.best) x.best = l.sec;
    if (!(l.track in best) || l.sec < best[l.track]) best[l.track] = l.sec;
    nRuns[l.track] = (nRuns[l.track] || 0) + 1;
  });
  Object.keys(cell).forEach(k => Object.keys(cell[k]).forEach(t => cell[k][t].runs.sort((a, b) => when(a) - when(b) || a._i - b._i)));
  const place = (k, t) => { const me = cell[k] && cell[k][t]; if (!me) return 0; let n = 1; Object.keys(cell).forEach(o => { if (o !== k && cell[o][t] && cell[o][t].best < me.best) n++; }); return n; };
  const total = t => Object.keys(cell).filter(k => cell[k][t]).length;
  const q = normName(UC.q);
  let P = allPilots().map(p => ({ name: p['Пилот'], k: normName(p['Пилот']) })).filter(p => p.k && (!q || p.k.includes(q)));
  P.forEach(p => {
    const c = cell[p.k] || {}; p.done = TS.filter(t => c[t]).length; p.runs = TS.reduce((a, t) => a + (c[t] ? c[t].runs.length : 0), 0);
    p.last = Math.max(0, ...TS.filter(t => c[t]).map(t => when(c[t].runs[c[t].runs.length - 1]))); p.gold = TS.filter(t => c[t] && c[t].best === best[t]).length;
    p.podium = TS.filter(t => c[t] && place(p.k, t) <= 3).length;
    const rs = TS.filter(t => c[t]).map(t => best[t] / c[t].best); p.avg = rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : 0; p.rate = TS.length ? rs.reduce((a, b) => a + b, 0) / TS.length : 0;
  });
  const ru = (a, b) => String(a.name).localeCompare(String(b.name), 'ru');
  const by = f => P.sort((a, b) => f(b) - f(a) || b.runs - a.runs || ru(a, b));
  if (UC.sort === 'done') by(x => x.done); else if (UC.sort === 'runs') by(x => x.runs); else if (UC.sort === 'avg') by(x => x.avg); else if (UC.sort === 'gold') by(x => x.gold * 100 + x.podium); else if (UC.sort === 'podium') by(x => x.podium * 100 + x.gold); else if (UC.sort === 'rate') by(x => x.rate); else if (UC.sort === 'recent') P.sort((a, b) => b.last - a.last || ru(a, b)); else P.sort(ru);
  CALC = { TS, L, cell, best, nRuns, place, total, P };
  return CALC;
}
const cellOf = (k, t) => (CALC.cell[k] && CALC.cell[k][t]) || null;

/* ---------- каркас ---------- */
const root = document.createElement('div'); root.id = 'ucScreen'; root.className = 'br'; root.setAttribute('role', 'main');
root.innerHTML = '<div class="uc-top" id="ucTop"></div><div class="uc-ctl" id="ucCtl"></div><div class="uc-main" id="ucMain"><div class="uc-opt" id="ucOpt"></div><div id="ucBody"></div></div><div class="uc-sheet" id="ucSheet" hidden></div>';
document.body.appendChild(root);

const backBtn = () => (UC.back || UC.view !== 'start') ? '<button type="button" class="uc-back" id="ucBack"><span>Назад</span></button>' : '<a class="uc-back" id="ucBack" href="' + pageUrl(0) + '"><span>Назад</span></a>';
function topDraw() {
  const vil = VIEW === 'all' ? 'все площадки' : (VIEW === 'irtysh' ? 'с. Иртыш' : seloName(VIEW));
  const sel = (SELA && SELA.length > 1) ? '<select id="ucVil" aria-label="Площадка">' + SELA.map(s => '<option value="' + esc(s.id) + '"' + (s.id === VIEW ? ' selected' : '') + '>' + esc(s.name) + '</option>').join('') + '<option value="all"' + (VIEW === 'all' ? ' selected' : '') + '>Все площадки</option></select>' : '';
  const role = ROLE ? '<button type="button" class="uc-b" id="ucPin">Выйти<span class="uc-rl"> · ' + (ROLE === 'admin' ? 'Тренер' : ROLE === 'teacher' ? 'Педагог' : 'Помощник') + '</span></button>' : '<button type="button" class="uc-b" id="ucPin">Войти</button>';
  g('ucTop').innerHTML = '<div class="uc-ttl"><b>Рейтинг пилотов</b><small>' + (UC.view === 'start' ? 'клуб "Взлёт" · выбор' : '<button type="button" class="uc-crumb" id="ucCrumb">' + esc(vil.replace('с. ', '')) + ' · ' + esc(simLbl(UC.sim)) + (UC.sim === 'Квадросим' ? '' : ' · ' + esc(UC.d)) + '</button>') + '</small></div><div class="uc-tools">' + sel + role + '' + backBtn() + '</div>';
  const v = g('ucVil'); if (v) v.onchange = () => { const u = selUrl(); u.hash = ''; u.searchParams.delete('rating'); u.searchParams.set('selo', v.value); u.searchParams.set('ucheniki', '1'); location.href = u.toString(); };
  const bk = g('ucBack'); if (bk && bk.tagName === 'BUTTON') bk.onclick = () => { const to = UC.back || 'start'; UC.view = to; if (to === 'start' || !UC.back) UC.back = ''; else UC.back = (to === 'pilot' || to === 'roll' || to === 'table' || to === 'tracks' || to === 'cards') ? 'start' : ''; save(); all(true); };
  const cr = g('ucCrumb'); if (cr) cr.onclick = () => { UC.view = 'start'; UC.back = ''; all(true); };
  g('ucPin').onclick = () => { if (ROLE) logout(); else openLogin(); };
}

function ctlDraw() {
  if (UC.view === 'start') { g('ucOpt').innerHTML = ''; g('ucCtl').innerHTML = ''; return; }
  const C = CALC, S = sims();
  const nD = d => new Set(laps().filter(l => l.drone === d && simOf(l.track) === UC.sim).map(l => normName(l.pilot))).size;
  g('ucOpt').innerHTML =
    '<div class="uc-row"><div class="uc-seg" id="ucSim">' + S.map(m => '<button type="button" class="' + (m === UC.sim ? 'on' : '') + '" data-m="' + esc(m) + '">' + esc(simLbl(m)) + '</button>').join('') + '</div>' +
    '<div class="uc-seg" id="ucDr">' + DTYPES.map(d => '<button type="button" class="' + (d === UC.d ? 'on' : '') + '" data-d="' + esc(d) + '">' + esc(d) + '<small>' + nD(d) + '</small></button>').join('') + '</div></div>' +
    '<div class="uc-row uc-opts"><span class="uc-qw"><input id="ucQ" type="search" class="uc-q" autocomplete="off" placeholder="Найти ученика" value="' + esc(UC.q) + '"><div class="uc-ac" id="ucAc" hidden></div></span>' +
    (UC.view === 'roll' || UC.view === 'table' || UC.view === 'cards' || UC.view === 'pilot' ? '<select id="ucSort" aria-label="Порядок">' + SORTS.map(s => '<option value="' + s[0] + '"' + (s[0] === UC.sort ? ' selected' : '') + '>' + s[1] + '</option>').join('') + '</select>' : '') +
    '<button type="button" class="uc-sw' + (UC.cmp ? ' on' : '') + '" id="ucCmp" role="switch" aria-checked="' + !!UC.cmp + '" title="Показывать места и отставание от лучших"><i></i>Сравнение с другими</button></div>';
  g('ucCtl').innerHTML = '<div class="uc-tabs" id="ucTabs" role="tablist">' + VIEWS.map(v => '<button type="button" role="tab" aria-selected="' + (v[0] === UC.view) + '" class="' + (v[0] === UC.view ? 'on' : '') + '" data-v="' + v[0] + '">' + v[1] + '</button>').join('') + '</div>';
  g('ucSim').onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.m === UC.sim) return; UC.sim = b.dataset.m; save(); all(true); };
  g('ucDr').onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.d === UC.d) return; UC.d = b.dataset.d; save(); all(true); };
  g('ucTabs').onclick = e => { const b = e.target.closest('button'); if (!b || b.dataset.v === UC.view) return; UC.view = b.dataset.v; UC.back = ''; save(); all(true); };
  g('ucCmp').onclick = () => { UC.cmp = UC.cmp ? 0 : 1; save(); all(false); };
  const so = g('ucSort'); if (so) so.onchange = () => { UC.sort = so.value; save(); mainDraw(true); };
  const qi = g('ucQ');
  const acBox = g('ucAc');
  const acHide = () => { acBox.hidden = true; acBox.innerHTML = ''; };
  const acPick = k => { const p = CALC.P.find(x => x.k === k) || (allPilots().map(x => ({ name: x['Пилот'], k: normName(x['Пилот']) })).find(x => x.k === k)); acHide(); UC.q = ''; qi.value = p ? pnm(p.name) : ''; UC.view = 'roll'; UC.oA = ''; UC.oTA = ''; save(); all(false);
    setTimeout(() => { const col = document.querySelector('.tc[data-key="' + k + '"]'); if (col && !col.classList.contains('open')) colToggle(col.querySelector('.th')); }, 250); };
  const acDraw = () => { const q = normName(qi.value); if (!q) { acHide(); return; }
    const all0 = allPilots().map(x => ({ name: x['Пилот'], k: normName(x['Пилот']) })).filter(x => x.k && x.k.includes(q)).sort((a, b) => (b.k.startsWith(q) ? 1 : 0) - (a.k.startsWith(q) ? 1 : 0) || String(a.name).localeCompare(String(b.name), 'ru')).slice(0, 8);
    if (!all0.length) { acBox.innerHTML = '<p>Такого ученика нет в списке</p>'; acBox.hidden = false; return; }
    acBox.innerHTML = all0.map(x => '<button type="button" data-k="' + esc(x.k) + '">' + nm(x.name) + '</button>').join(''); acBox.hidden = false; };
  qi.oninput = () => { UC.q = qi.value; calc(); mainDraw(false); acDraw(); };
  qi.onkeydown = e => { if (e.key === 'Enter') { const b = acBox.querySelector('button'); if (b) { e.preventDefault(); acPick(b.dataset.k); } } else if (e.key === 'Escape') acHide(); };
  qi.onblur = () => setTimeout(acHide, 200);
  acBox.onmousedown = e => e.preventDefault();
  acBox.onclick = e => { const b = e.target.closest('button'); if (b) acPick(b.dataset.k); };
}

/* ---------- общий верх страницы: сводка ---------- */
function summary() {
  const C = CALC, withRuns = C.P.filter(p => p.runs).length, wait = C.P.length - withRuns, tr = C.TS.filter(t => C.nRuns[t]).length;
  return '<div class="uc-sum"><div><b>' + withRuns + '</b><span>летали</span></div><div><b>' + C.L.length + '</b><span>заездов</span></div><div><b>' + tr + ' из ' + C.TS.length + '</b><span>трасс с заездами</span></div><div class="' + (wait ? 'warn' : '') + '"><b>' + wait + '</b><span>ещё без заездов</span></div></div>';
}
const legend = () => UC.cmp ? '<div class="uc-leg"><span class="h5">лучшее на трассе</span><span class="h4">почти</span><span class="h3">близко</span><span class="h2">позади</span><span class="h1">далеко</span></div>' : '';

/* ---------- виды ---------- */
function viewTable() {
  const C = CALC; if (!C.TS.length) return none('Трасс у этого симулятора пока нет', 'Тренер добавит трассы на сайте.');
  if (!C.P.length) return none('Ученики не найдены', '');
  let h = summary() + legend() + '<div class="uc-hint">Нажмите на время - откроются все заезды ученика на этой трассе. Нажмите на название трассы в шапке - скопируется полное название для симулятора.</div><div class="uc-tbw"><table class="uc-tb"><thead><tr><th class="s">Ученик</th><th class="n">' + (SORTCOL[UC.sort] || 'Пройдено') + '</th>' + C.TS.map(t => '<th class="cph" data-cp="' + esc(trkFull(t) || t) + '" title="Нажмите - скопируется полное название: ' + esc(trkFull(t) || t) + '"><span>' + esc(t) + '</span></th>').join('') + '</tr></thead><tbody>';
  C.P.forEach(p => {
    h += '<tr><td class="s"><button type="button" class="uc-nm" data-p="' + esc(p.name) + '">' + (UC.sort !== 'name' ? '<i class="rk">' + (C.P.indexOf(p) + 1) + '</i>' : '') + nm(p.name) + '</button></td><td class="n">' + metric(p, C.TS.length) + '</td>';
    C.TS.forEach(t => {
      const c = cellOf(p.k, t);
      if (!c) { h += '<td class="x"><button type="button" class="uc-add" data-p="' + esc(p.name) + '" data-t="' + esc(t) + '" aria-label="Нет времени, вписать">' + (canWrite() ? '+' : '-') + '</button></td>'; return; }
      const r = C.best[t] / c.best;
      h += '<td class="' + (UC.cmp ? heat(r) : 'h0') + '"><button type="button" class="uc-cell" data-p="' + esc(p.name) + '" data-t="' + esc(t) + '"><b>' + fmt(c.best) + '</b>' + (UC.cmp ? '<small>' + (r >= 0.999 ? 'лучшее' : dd(c.best - C.best[t])) + '</small>' : '') + (c.runs.length > 1 ? '<i>×' + c.runs.length + '</i>' : '') + '</button></td>';
    });
    h += '</tr>';
  });
  return h + '</tbody></table></div>';
}
function viewCards() {
  const C = CALC; if (!C.TS.length) return none('Трасс у этого симулятора пока нет', '');
  if (!C.P.length) return none('Ученики не найдены', '');
  return summary() + legend() + '<div class="uc-cards">' + C.P.map((p, i) => {
    const pc = C.TS.length ? Math.round(p.done / C.TS.length * 100) : 0, c = C.cell[p.k] || {};
    const bt = C.TS.filter(t => c[t]).sort((a, b) => c[a].best - c[b].best)[0];
    return '<button type="button" class="uc-card' + (p.runs ? '' : ' empty') + '" data-p="' + esc(p.name) + '" style="--i:' + Math.min(i, 14) + '"><h3>' + nm(p.name) + '</h3>' +
      '<div class="uc-pb"><i style="width:' + pc + '%"></i></div><div class="uc-cm"><b>' + p.done + ' из ' + C.TS.length + '</b> трасс · заездов ' + p.runs + (UC.cmp && p.gold ? ' · лучших ' + p.gold : '') + '</div>' +
      '<div class="uc-dots">' + C.TS.map(t => { const x = c[t]; return '<s class="' + (x ? (UC.cmp ? heat(C.best[t] / x.best) : 'h0 on') : '') + '" title="' + esc(t) + (x ? ': ' + fmt(x.best) : ': не летал') + '"></s>'; }).join('') + '</div>' +
      '<div class="uc-cm2">' + (p.runs ? 'Лучшее: ' + esc(bt) + ' - <b>' + fmt(c[bt].best) + '</b>' : 'Пока не летал на этом классе') + '</div></button>';
  }).join('') + '</div>';
}
/* ---------- раскатка по образцу "меню одной линией с косой" ----------
   Колонка (ученик или трасса) -> пункты выкатываются справа по стволу с косыми ветками ->
   пункт раскрывается, заезды выкатываются слева. Закрытие - тот же путь назад.
   Высоты для косых меряются скриптом (treeGeo). Только transform/opacity и grid-template-rows. */
const lapHtml = (l, p, t, best) => '<button type="button" class="lp" data-p="' + esc(p) + '" data-t="' + esc(t) + '" data-e="1"><span class="d">' + esc(l.date || '') + '</span><b>' + fmt(l.sec) + '</b><small>' + (l.crash ? 'аварий ' + l.crash : 'без аварий') + '</small>' + (l.sec === best ? '<i>лучшее</i>' : '<i></i>') + '</button>';
function treeItem(it, j, n) {
  const laps = (it.runs || []).slice().reverse();
  return '<li class="hs' + (UC['oT' + it.id] === it.key ? ' sopen' : '') + '" data-key="' + esc(it.key) + '" style="--k:' + j + ';--rk:' + (n - j - 1) + '"><button type="button" class="tw ' + it.cls + '" aria-expanded="false"><span class="t"><b>' + it.title + '</b><small>' + it.sub + '</small></span>' + (it.spark || '') + '<em>' + it.val + '</em><u>' + (it.cmp || '') + '</u></button><i class="thl"></i>' +
    '<div class="tsb"><ul>' + (it.info ? '<li class="inf" style="--k:0;--rk:' + (laps.length + 1) + '">' + it.info + '</li>' : '') + laps.map((l, q) => '<li style="--k:' + (q + 1) + ';--rk:' + (laps.length - q) + '">' + lapHtml(l, it.p, it.t, it.best) + '</li>').join('') +
    (canWrite() ? (!writeCheck() ? '<li class="acx qxk" style="--k:' + (laps.length + 1) + ';--rk:0"><div class="qxr"><input class="qxt" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" maxlength="12" placeholder="Новое время: 49.35" aria-label="Новое время" data-p="' + esc(it.p) + '" data-t="' + esc(it.t) + '"><span class="qxc"><button type="button" class="qxm" aria-label="Меньше аварий">-</button><b>0</b><button type="button" class="qxp" aria-label="Больше аварий">+</button><small>аварий</small></span><button type="button" class="qxs">Записать</button></div></li>' : '<li class="acx" style="--k:' + (laps.length + 1) + ';--rk:0"><button type="button" class="uc-plus u" data-p="' + esc(it.p) + '" data-t="' + esc(it.t) + '">Вписать время</button></li>') : '') + '</ul></div></li>';
}
function treeHtml(id, cols) {
  const open = UC['o' + id];
  return '<div class="tre" id="tr" data-id="' + id + '"><i class="tr-rule"></i>' + cols.map((c, i) => {
    const n = c.items.length + 1, on = open === c.key;
    return '<div class="tc' + (on ? ' open' : '') + (c.empty ? ' empty' : '') + '" data-key="' + esc(c.key) + '" style="--k:' + i + ';--kk:' + Math.min(i, 14) + ';--n:' + n + '"><button type="button" class="th" aria-expanded="' + on + '"><span class="t">' + c.title + '</span>' + (c.meta ? '<span class="m">' + c.meta + '</span>' : '') + (c.sum ? '<span class="sm">' + c.sum.map(x => '<span><b>' + x[0] + '</b><small>' + x[1] + '</small></span>').join('') + '</span>' : '') + '<span class="pl" aria-hidden="true"></span><i class="dvd a"></i><i class="dvd b"></i></button>' +
      '<div class="tl"><ul>' + (c.items.length ? c.items.map((it, j) => it.raw ? it.raw(j, c.items.length) : treeItem(Object.assign({ id: id }, it), j, c.items.length)).join('') : '<li class="no"><p>' + (c.none || 'Пока нет заездов.') + '</p></li>') + '</ul>' + (c.foot || '') + '</div></div>';
  }).join('') + '</div>';
}
function treeGeo() {
  const tr = g('tr'); if (!tr) return;
  tr.querySelectorAll('.tc').forEach(c => { const h = c.querySelector('.th').offsetHeight; if (h) c.style.setProperty('--chh', h + 'px'); });
  tr.querySelectorAll('li.hs').forEach(li => { const h = li.querySelector('.tw').offsetHeight; if (h) li.style.setProperty('--rh', h + 'px'); });
  tr.querySelectorAll('.tsb li').forEach(li => { const b = li.querySelector('button'); const h = b && b.offsetHeight; if (h) li.style.setProperty('--rh', h + 'px'); });
}
let TW = 0;
window.addEventListener('resize', () => { if (innerWidth !== TW) { TW = innerWidth; treeGeo(); } });
function treeStart() {
  const tr = g('tr'); if (!tr) return; TW = innerWidth;
  treeGeo(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(treeGeo);
  if (RM() || !FRESH) { tr.classList.add('inst', 'go'); return; }
  requestAnimationFrame(() => requestAnimationFrame(() => tr.classList.add('go')));
}
let FRESH = 1;
function setCol(c, on) { c.classList.toggle('open', on); c.querySelector('.th').setAttribute('aria-expanded', String(on)); }
function colToggle(b) {
  const tr = g('tr'), col = b.closest('.tc'), id = tr.dataset.id, was = col.classList.contains('open');
  if (was) { setCol(col, false); UC['o' + id] = ''; return; }
  UC['o' + id] = col.dataset.key;
  const old = tr.querySelector('.tc.open');
  const go = () => { setCol(col, true); setTimeout(() => { try { const m = g('ucMain'), r = col.getBoundingClientRect(), mr = m.getBoundingClientRect(); if (r.top < mr.top + 4) m.scrollTo({ top: m.scrollTop + r.top - mr.top - 8, behavior: RM() ? 'auto' : 'smooth' }); } catch (e) {} }, 80); };
  if (!old || RM()) { if (old) setCol(old, false); go(); return; }
  setCol(old, false);
  const n = +old.style.getPropertyValue('--n') || 4;
  clearTimeout(colToggle._t); colToggle._t = setTimeout(go, n * 100 + 620);
}
function subToggle(b) {
  const li = b.closest('li.hs'), tr = g('tr'), id = tr.dataset.id, was = li.classList.contains('sopen');
  li.parentNode.querySelectorAll(':scope>li.sopen').forEach(x => { x.classList.remove('sopen'); x.querySelector('.tw').setAttribute('aria-expanded', 'false'); });
  UC['oT' + id] = '';
  if (!was) { li.classList.add('sopen'); b.setAttribute('aria-expanded', 'true'); UC['oT' + id] = li.dataset.key; }
}
const cmpTxt = (C, k, t, x) => { const pl = C.place(k, t), tot = C.total(t); return pl > 1 ? pl + '-е из ' + tot + '<br>' + dd(x.best - C.best[t]) + ' с' : 'лучшее<br>из ' + tot; };
function viewTracks() {
  const C = CALC; if (!C.TS.length) return none('Трасс у этого симулятора пока нет', '');
  const T = C.TS.slice().sort((a, b) => (C.nRuns[b] ? 1 : 0) - (C.nRuns[a] ? 1 : 0));
  return summary() + legend() + '<div class="rl-hint">Нажмите на трассу - раскатаются ученики, которые её прошли. Нажмите на ученика - его заезды и правка времени.</div>' + treeHtml('B', T.map(t => {
    const rows = Object.keys(C.cell).filter(k => C.cell[k][t]).map(k => ({ k, c: C.cell[k][t], name: C.cell[k][t].runs[0].pilot })).sort((a, b) => a.c.best - b.c.best), top = C.best[t];
    return { key: t, title: esc(t), empty: !rows.length, none: 'Пока никто не летал на этой трассе.',
      sum: [[rows.length, plural(rows.length, 'ученик', 'ученика', 'учеников')], [C.nRuns[t] || 0, 'заездов']],
      foot: (trkFull(t) ? '<p class="uc-full">' + esc(trkFull(t)) + '</p>' : '') + '<div class="tfo"><button type="button" class="cpy u" data-c="' + esc(trkFull(t) || t) + '">Копировать название</button>' + (canWrite() ? '<button type="button" class="uc-plus u" data-t="' + esc(t) + '">Вписать время</button>' : '') + '</div>',
      items: rows.map((r, i) => ({ key: r.k, p: r.name, t: t, runs: r.c.runs, best: r.c.best, cls: UC.cmp ? heat(top / r.c.best) : 'h0', title: nm(r.name), sub: r.c.runs.length > 1 ? 'заездов ' + r.c.runs.length : 'один заезд', val: fmt(r.c.best), spark: spark(r.c.runs), cmp: UC.cmp ? (i ? dd(r.c.best - top) + ' с' : 'лидер') : '' })) };
  }));
}
const infoHtml = (C, k, t, x) => { const last = x.runs[x.runs.length - 1], pl = C.place(k, t), tot = C.total(t);
  return '<div class="ib"><span><b>' + x.runs.length + '</b><small>заездов</small></span><span><b>' + fmt(x.best) + '</b><small>лучшее</small></span><span><b>' + fmt(last.sec) + '</b><small>последнее</small></span>' + (UC.cmp ? '<span><b>' + pl + '-е из ' + tot + '</b><small>' + (pl > 1 ? dd(x.best - C.best[t]) + ' с' : 'лучшее на трассе') + '</small></span>' : '') + spark(x.runs) + '<button type="button" class="cpy u" data-c="' + esc(trkFull(t) || t) + '">Копировать название</button></div>'; };
/* ---------- шаг 0: ветвление "село -> симулятор -> класс дрона" ---------- */
const simHasClasses = m => m !== 'Квадросим';
function wizClassFor(m) { let best = DTYPES[0], n = -1; DTYPES.forEach(d => { const k = laps().filter(l => l.drone === d && simOf(l.track) === m).length; if (k > n) { n = k; best = d; } }); return best; }
function viewStart() {
  const V = (SELA && SELA.length ? SELA : [{ id: 'irtysh', name: 'Иртыш' }]).map(x => ({ id: x.id, name: x.name })).concat((SELA && SELA.length > 1) ? [{ id: 'all', name: 'Все площадки' }] : []);
  if (!UC.oW) UC.oW = VIEW;
  const S = sims();
  const cols = V.map(v => ({ key: v.id, title: esc(v.name), meta: v.id === VIEW ? 'выбрано сейчас' : (v.id === 'all' ? 'сводка по всем' : 'село'), sum: null, foot: '',
    items: S.map(m => ({ key: m, raw: (j, n) => {
      const st = ' style="--k:' + j + ';--rk:' + (n - j - 1) + '"', ds = simHasClasses(m);
      const nD = d => new Set(laps().filter(l => l.drone === d && simOf(l.track) === m).map(l => normName(l.pilot))).size;
      const head = '<button type="button" class="tw h0"' + (ds ? ' aria-expanded="false"' : ' data-wz="' + esc(v.id) + '|' + esc(m) + '|' + esc(wizClassFor(m)) + '"') + '><span class="t"><b>' + esc(simLbl(m)) + '</b><small>' + (ds ? 'дальше - класс дрона' : 'сразу трассы и таблица') + '</small></span><em>' + (ds ? '' : '›') + '</em></button><i class="thl"></i>';
      const sub = ds ? '<div class="tsb"><ul>' + DTYPES.map((d, q) => '<li style="--k:' + q + ';--rk:' + (DTYPES.length - q) + '"><button type="button" class="lp wz" data-wz="' + esc(v.id) + '|' + esc(m) + '|' + esc(d) + '"><span class="d">' + esc(d) + '</span><b></b><small>' + (v.id === VIEW ? nD(d) + ' ' + plural(nD(d), 'ученик', 'ученика', 'учеников') : '') + '</small><i>открыть ›</i></button></li>').join('') + '</ul></div>' : '';
      return '<li class="hs' + (UC.oTW === m + '@' + v.id ? ' sopen' : '') + '" data-key="' + esc(m + '@' + v.id) + '"' + st + '>' + head + sub + '</li>'; } })) }));
  return '<div class="rl-hint">Выберите село, потом симулятор и класс дрона - откроются трассы, ученики и таблица с рейтингами. Стрелка "Назад" всегда возвращает на шаг.</div>' + treeHtml('W', cols);
}
function wizGo(str) {
  const [selo, sim, d] = str.split('|');
  UC.sim = sim; UC.d = d; UC.view = 'table'; UC.back = 'start'; save();
  if (selo !== VIEW) { try { sessionStorage.setItem('vzlet_uc_go', '1'); } catch (e) {} const u = selUrl(); u.hash = ''; u.searchParams.delete('rating'); u.searchParams.set('selo', selo); u.searchParams.set('ucheniki', '1'); location.href = u.toString(); return; }
  all(true);
}
function viewRoll() {
  const C = CALC; if (!C.TS.length) return none('Трасс у этого симулятора пока нет', 'Тренер добавит трассы на сайте.');
  if (!C.P.length) return none('Ученики не найдены', '');
  return summary() + legend() + '<div class="rl-hint">Найдите ученика в поле поиска или нажмите на имя: раскатаются все трассы (лучшие сверху, непройденные внизу). Нажмите на трассу - подробности и заезды.</div>' + treeHtml('A', C.P.map(p => {
    const c = C.cell[p.k] || {};
    const order = C.TS.slice().sort((a, b) => (c[b] ? C.best[b] / c[b].best : -1) - (c[a] ? C.best[a] / c[a].best : -1));
    return { key: p.k, title: nm(p.name), empty: !p.runs,
      sum: [[p.runs, 'заездов'], [p.done + ' из ' + C.TS.length, 'трасс']],
      foot: '<div class="tfo"><button type="button" class="rl-all u" data-p="' + esc(p.name) + '">Страница ученика</button>' + (canWrite() ? '<button type="button" class="uc-plus u" data-p="' + esc(p.name) + '">Вписать время</button>' : '') + '</div>',
      items: order.map(t => { const x = c[t];
        if (!x) return { key: t, p: p.name, t: t, runs: [], best: 0, cls: 'h0 todo', title: esc(t), val: '-', sub: 'ещё не летал', cmp: '', info: '<p class="ib0">Ещё не летал на этой трассе.</p>' };
        const last = x.runs[x.runs.length - 1], gain = x.runs[0].sec - x.best;
        return { key: t, p: p.name, t: t, runs: x.runs, best: x.best, cls: UC.cmp ? heat(C.best[t] / x.best) : 'h0', title: esc(t), val: fmt(x.best), spark: '', cmp: UC.cmp ? cmpTxt(C, p.k, t, x) : '', info: infoHtml(C, p.k, t, x),
          sub: 'заездов ' + x.runs.length + (last.sec !== x.best ? ' · последний ' + fmt(last.sec) : '') + (gain > 0.004 ? ' · лучше на ' + gain.toFixed(2) + ' с' : '') }; }) };
  }));
}
function spark(runs) {
  if (runs.length < 2) return '';
  const v = runs.map(l => l.sec), mn = Math.min(...v), mx = Math.max(...v), W = 84, H = 26, st = W / (v.length - 1);
  const y = s => mx === mn ? H / 2 : 3 + (H - 6) * (s - mn) / (mx - mn);
  return '<svg class="uc-sp" viewBox="0 0 ' + W + ' ' + H + '" aria-hidden="true"><polyline points="' + v.map((s, i) => (i * st).toFixed(1) + ',' + y(s).toFixed(1)).join(' ') + '"/><circle cx="' + ((v.indexOf(mn)) * st).toFixed(1) + '" cy="' + y(mn).toFixed(1) + '" r="2.6"/></svg>';
}
/* ---------- варианты вида "Ученик": А список с полосами, Б таблица-лента, В список с живой линией-разделителем ---------- */
function pvData(C, k, c, t) {
  const x = c[t]; if (!x) return null;
  const r = C.best[t] / x.best, last = x.runs[x.runs.length - 1], first = x.runs[0];
  return { x, r, last, pl: C.place(k, t), tot: C.total(t), gain: x.runs.length > 1 ? first.sec - x.best : 0 };
}
function pvRowA(C, k, c, t, i, dv) {
  const d = pvData(C, k, c, t), p = UC.pilot, at = ' data-p="' + esc(p) + '" data-t="' + esc(t) + '" data-e="1"';
  const sty = ' style="--i:' + Math.min(i, 14) + (dv ? ';--k:' + i : '') + '"', cl = dv ? ' dvi' : '';
  if (!d) return '<button type="button" class="pa-r todo' + cl + '"' + at + sty + '><span class="pa-n"><b>' + esc(t) + '</b><small>ещё не летал</small></span><span class="pa-add">' + (canWrite() ? 'вписать' : '-') + '</span></button>';
  const sub = 'заездов ' + d.x.runs.length + (d.last.sec !== d.x.best ? ' · последний ' + fmt(d.last.sec) : '') + (d.gain > 0.004 ? ' · с первого раза быстрее на ' + d.gain.toFixed(2) : '');
  return '<button type="button" class="pa-r ' + (UC.cmp ? heat(d.r) : 'h0') + cl + '"' + at + sty + '><span class="pa-n"><b>' + esc(t) + '</b><small>' + sub + '</small></span>' +
    '<span class="pa-bar" aria-hidden="true"><i style="--w:' + (UC.cmp ? (100 * d.r).toFixed(0) : 100) + '%"></i></span>' + spark(d.x.runs) + '<em>' + fmt(d.x.best) + '</em>' +
    (UC.cmp ? '<u>' + (d.pl > 1 ? d.pl + '-е из ' + d.tot + '<br>' + dd(d.x.best - C.best[t]) + ' с' : 'лучшее<br>из ' + d.tot) + '</u>' : '') + '</button>';
}
function pvSplit(C, c) {
  const done = C.TS.filter(t => c[t]).sort((a, b) => c[a].best / C.best[a] - c[b].best / C.best[b] || 0);
  /* пройденные: сначала самые сильные относительно лучшего на трассе; непройденные - в порядке трасс */
  return { done: UC.cmp ? done : C.TS.filter(t => c[t]), todo: C.TS.filter(t => !c[t]) };
}
function pvA(C, k, c) {
  const S = pvSplit(C, c), fo = UC.foldOpen;
  return '<div class="pv pv-a"><div class="pa-h"><b>Пройденные</b><span>' + S.done.length + ' из ' + C.TS.length + (UC.cmp ? ' · полоса - насколько близко к лучшему на трассе' : '') + '</span></div>' +
    '<div class="pa-l">' + (S.done.length ? S.done.map((t, i) => pvRowA(C, k, c, t, i)).join('') : '<p class="pa-none">Пока нет пройденных трасс на этом классе.</p>') + '</div>' +
    (S.todo.length ? '<div class="pa-f' + (fo ? ' open' : '') + '"><button type="button" class="pa-fold" aria-expanded="' + !!fo + '"><span>Ещё не летал</span><i>' + S.todo.length + '</i><s aria-hidden="true"></s></button><div class="pa-fb"><div class="pa-l">' + S.todo.map((t, i) => pvRowA(C, k, c, t, i)).join('') + '</div></div></div>' : '') + '</div>';
}
/* общая раскладка: блоки на живой линии (ствол, косая, светящиеся шарики, подчёркивание с искрой) */
function dvPage(blocks) {
  return '<div class="dvw"><i class="dvr"><i></i></i>' + blocks.map((b, n) => '<section class="dvb"><div class="dvh"><h2>' + b.t + '</h2><small>' + (b.s || '') + '</small><i class="dvs"></i><i class="dvd a"></i><i class="dvd b"></i></div><div class="dvbb"><div class="dvi" style="--k:' + n + '">' + b.h + '</div></div></section>').join('') + '</div>';
}
function pilotList(C, k, c, st) {
  const S = pvSplit(C, c), fo = UC.foldOpen, nTod = S.todo.length;
  return dvPage([
    { t: 'Сводка', s: esc(UC.d), h: st },
    { t: 'Пройденные', s: S.done.length + ' из ' + C.TS.length + (UC.cmp ? ' · полоса - близость к лучшему на трассе' : ''), h: '<div class="pa-l">' + (S.done.length ? S.done.map((t, i) => pvRowA(C, k, c, t, i)).join('') : '<p class="pa-none">Пока нет пройденных трасс на этом классе.</p>') + '</div>' },
    nTod ? { t: 'Ещё не летал', s: nTod + ' ' + plural(nTod, 'трасса', 'трассы', 'трасс'), h: '<div class="pa-f' + (fo ? ' open' : '') + '"><button type="button" class="pa-fold" aria-expanded="' + !!fo + '"><span>Показать трассы</span><s aria-hidden="true"></s></button><div class="pa-fb"><div class="pa-l">' + S.todo.map((t, i) => pvRowA(C, k, c, t, i)).join('') + '</div></div></div>' } : null
  ].filter(Boolean));
}
/* линия-разделитель: блоки рисуются по очереди, каждый - когда виден; при перерисовке без анимации сразу готово */
function dvStart() {
  const w = document.querySelector('.dvw'); if (!w) return;
  const blks = [].slice.call(w.querySelectorAll('.dvb')), geo = () => blks.forEach(b => { const h = b.querySelector('.dvh').offsetHeight; if (h) b.style.setProperty('--bhh', h + 'px'); });
  const R = RM() || !FRESH; if (R) w.classList.add('inst');
  const go = () => { geo(); w.classList.add('go'); if (R) { blks.forEach(b => b.classList.add('on')); return; }
    const q = []; let busy = 0; const pump = () => { if (busy || !q.length) return; busy = 1; q.shift().classList.add('on'); setTimeout(() => { busy = 0; pump(); }, 1300); };
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !e.target._s) { e.target._s = 1; q.push(e.target); q.sort((a, b) => blks.indexOf(a) - blks.indexOf(b)); pump(); } }), { root: g('ucMain'), rootMargin: '0px 0px -6% 0px' });
    setTimeout(() => blks.forEach(b => io.observe(b)), 400); };
  let gw = innerWidth; window.addEventListener('resize', () => { if (innerWidth !== gw) { gw = innerWidth; geo(); } });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(go); else go();
}
function viewPilot() {
  const C = CALC;
  const PL = C.P; if (!PL.length) return none('Ученики не найдены', '');
  if (!UC.pilot || !PL.some(p => p.k === normName(UC.pilot))) UC.pilot = (PL.slice().sort((a, b) => b.runs - a.runs)[0] || PL[0]).name;
  const k = normName(UC.pilot), p = PL.find(x => x.k === k), c = C.cell[k] || {};
  const chips = '<div class="pk' + (UC.pkOpen ? ' open' : '') + '" id="pk"><button type="button" class="pk-b" aria-expanded="' + !!UC.pkOpen + '"><span class="pk-t">' + nm(p.name) + '</span><span class="pk-m">' + p.done + ' из ' + C.TS.length + ' трасс · заездов ' + p.runs + '</span><span class="pl" aria-hidden="true"></span></button><div class="pk-l"><div><ul>' + PL.map((x, i) => '<li style="--k:' + Math.min(i, 12) + '"><button type="button" class="' + (x.k === k ? 'on' : '') + (x.runs ? '' : ' no') + '" data-n="' + esc(x.name) + '"><span>' + nm(x.name) + '</span><small>' + x.done + ' из ' + C.TS.length + ' · заездов ' + x.runs + '</small></button></li>').join('') + '</ul></div></div></div>';
  const mine = C.TS.filter(t => c[t]), crash = mine.reduce((a, t) => a + c[t].runs.reduce((s, l) => s + l.crash, 0), 0);
  const bt = mine.sort((a, b) => c[a].best - c[b].best)[0];
  let h = chips + '<div class="uc-pc"><div class="uc-pch"><h2>' + nm(UC.pilot) + '</h2><span class="uc-dtag">' + esc(UC.d) + '</span>' + (canWrite() ? '<button type="button" class="uc-plus" data-p="' + esc(UC.pilot) + '">+ время</button>' : '') + '</div>' +
    '<div class="uc-st"><div><b>' + p.done + ' из ' + C.TS.length + '</b><span>трасс пройдено</span></div><div><b>' + p.runs + '</b><span>заездов</span></div><div><b>' + (bt ? fmt(c[bt].best) : '-') + '</b><span>' + (bt ? 'лучшее: ' + esc(bt) : 'лучшее время') + '</span></div><div><b>' + crash + '</b><span>аварий всего</span></div>' + (UC.cmp ? '<div><b>' + p.gold + '</b><span>лучших на трассах</span></div>' : '') + '</div>' + legend();
  const iSt = h.indexOf('<div class="uc-st">'), st = h.slice(iSt); h = h.slice(0, iSt);
  h += pilotList(C, k, c, st) + '</div>';
  return h;
}
let DRAWTOK = 0, FIRST = 1;
const RM = () => { try { return matchMedia('(prefers-reduced-motion:reduce)').matches; } catch (e) { return false; } };
function mainDraw(anim) {
  const old = g('ucBody').firstElementChild;
  if (anim && !FIRST && old && !RM()) { /* обратная сборка: старое уезжает, потом выкатывается новое */
    const tok = ++DRAWTOK; old.classList.add('out');
    setTimeout(() => { if (tok === DRAWTOK) mainDraw2(anim); }, 260); return;
  }
  DRAWTOK++; mainDraw2(anim);
}
function mainDraw2(anim) {
  const m = g('ucMain'), b0 = g('ucBody'), top = m.scrollTop;
  FIRST = 0;
  calc();
  let h = ({ start: viewStart, roll: viewRoll, table: viewTable, cards: viewCards, tracks: viewTracks, pilot: viewPilot }[UC.view] || viewTable)();
  if (UC.view === 'table' || UC.view === 'cards') {
    const mk = UC.view === 'table' ? '<div class="uc-hint">' : '<div class="uc-cards">', i = h.indexOf(mk);
    if (i > 0) h = dvPage([{ t: 'Сводка', s: esc(UC.d), h: h.slice(0, i) }, { t: UC.view === 'table' ? 'Таблица' : 'Карточки', s: UC.view === 'table' ? 'ученики и трассы' : 'по ученикам', h: h.slice(i) }]);
  }
  if (typeof source !== 'undefined' && source === 'sample' && !laps().length) { b0.innerHTML = none('Загружаю данные…', 'Если долго - проверьте интернет.'); return; }
  b0.innerHTML = '<div class="uc-in' + (anim ? ' an' : '') + '">' + h + '</div>';
  m.scrollTop = anim ? 0 : top;
  FRESH = anim ? 1 : 0; treeStart(); dvStart();
  b0.onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.classList.contains('uc-nm') || b.classList.contains('uc-card')) { UC.back = UC.view; UC.view = 'pilot'; UC.pilot = b.dataset.p; save(); all(true); return; }
    if (b.classList.contains('pa-fold')) { UC.foldOpen = UC.foldOpen ? 0 : 1; b.setAttribute('aria-expanded', String(!!UC.foldOpen)); b.parentNode.classList.toggle('open', !!UC.foldOpen); return; }
    if (b.classList.contains('qxm') || b.classList.contains('qxp')) { const n = b.parentNode.querySelector('b'); n.textContent = Math.max(0, (+n.textContent || 0) + (b.classList.contains('qxp') ? 1 : -1)); return; }
    if (b.classList.contains('qxs')) { quickSave(b.closest('.qxr')); return; }
    if (b.dataset.wz) { wizGo(b.dataset.wz); return; }
    if (b.classList.contains('th')) { colToggle(b); return; }
    if (b.classList.contains('tw')) { subToggle(b); return; }
    if (b.classList.contains('rl-all')) { UC.back = 'roll'; UC.view = 'pilot'; UC.pilot = b.dataset.p; save(); all(true); return; }
    if (b.classList.contains('pk-b')) { UC.pkOpen = UC.pkOpen ? 0 : 1; const pk = g('pk'); pk.classList.toggle('open', !!UC.pkOpen); b.setAttribute('aria-expanded', String(!!UC.pkOpen)); return; }
    if (b.dataset.n) { UC.pilot = b.dataset.n; UC.pkOpen = 0; mainDraw(true); return; }
    if (b.classList.contains('uc-plus')) { openSheet(b.dataset.p || (UC.view === 'pilot' ? UC.pilot : ''), b.dataset.t || ''); return; }
    if (b.dataset.p !== undefined && (b.dataset.t || b.classList.contains('uc-add'))) { openSheet(b.dataset.p, b.dataset.t || ''); return; }
  };
}
function all(anim) { calc(); ctlDraw(); topDraw(); mainDraw(anim !== false); }

/* быстрая запись времени прямо в раскрытой трассе (без окна) */
async function quickSave(row) {
  if (!row || row._busy) return;
  const inp = row.querySelector('.qxt'), raw = (inp.value || '').trim().replace(',', '.'), name = inp.dataset.p, t = inp.dataset.t;
  if (!lapSec(raw)) { inp.classList.add('bad'); toast('Проверьте время - пример 49.35 или 1:05.32', 'bad'); return; }
  const wc = writeCheck(); if (wc) { toast(wc, 'bad'); return; }
  const cr = +row.querySelector('.qc b').textContent || 0, known = allPilots().find(x => normName(x['Пилот']) === normName(name)), pn = known ? known['Пилот'] : name;
  const btn = row.querySelector('.qxs'); row._busy = 1; btn.disabled = true; btn.textContent = 'Записываю…';
  try { await addLap({ 'Пилот': pn, 'Трасса': t, 'Время круга': lapStore(raw), 'Формат': trackFmt(t) || UC.sim, 'Аварии': String(cr), 'Дрон': dStore(UC.d, '') });
    curTrack = t; renderAll(); toast('Записано: ' + pnm(pn) + ' - ' + fmt(lapSec(raw)), 'ok'); }
  catch (e) { toast('Не записалось: ' + e.message, 'bad'); row._busy = 0; btn.disabled = false; btn.textContent = 'Записать'; }
}
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList && e.target.classList.contains('qxt')) { e.preventDefault(); quickSave(e.target.closest('.qxr')); } });
document.addEventListener('input', e => { if (e.target.classList && e.target.classList.contains('qxt')) e.target.classList.remove('bad'); });

/* копирование названия трассы (чтобы вставить в симуляторе) */
function copyText(t) {
  const done = () => toast('Скопировано: ' + t, 'ok');
  const fb = () => { try { const a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;left:-999px;top:0;opacity:0'; document.body.appendChild(a); a.focus(); a.select(); document.execCommand('copy'); a.remove(); done(); } catch (e) { toast('Не удалось скопировать', 'bad'); } };
  try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(done, fb); return; } } catch (e) {}
  fb();
}
document.addEventListener('click', e => { const b = e.target.closest && e.target.closest('.cpy,[data-cp]'); if (!b) return; e.stopPropagation(); copyText(b.dataset.cp || (b.dataset.cSel ? (trkFull(E.track) || E.track) : b.dataset.c)); }, true);

/* ---------- запись и правка времени ---------- */
const mineRows = () => (data['Заезды'] || []).filter(l => dkey(l['Дата']) === dkey(todayStr())).map(l => ({ 'Пилот': l['Пилот'], 'Трасса': l['Трасса'], 'Время круга': l['Время круга'], 'Формат': l['Формат'], 'Аварии': l['Аварии'], 'Дрон': l['Дрон'] }));
async function helperPush(out) {
  const r = await api({ op: 'todayLaps', key: ss_.get(PIN_KEY), selo: VIEW, laps: out });
  if (!r.ok) { if (/Неверный PIN/i.test(r.error || '')) logout(true); throw new Error(r.error || 'ошибка'); }
  RAW['Заезды'] = r.laps; RAW['Пилоты'] = [].concat(RAW['Пилоты'] || [], r.pilots || []); data['Трассы'] = [].concat(data['Трассы'] || [], r.tracks || []);
  applySelo(); ls.set(CACHE_KEY, JSON.stringify({ t: Date.now(), id: sheetId(), data: RAW, sela: SELA }));
}
const rawOf = l => { const z = (data['Заезды'] || [])[l._i] || {}; return { 'Пилот': z['Пилот'], 'Трасса': l.track, 'Время круга': z['Время круга'], 'Дрон': l.droneRaw, 'Аварии': String(l.crash) }; };
const sameRow = (a, b) => ['Пилот', 'Трасса', 'Время круга', 'Дрон', 'Аварии'].every(k => String(a[k] || '') === String(b[k] || ''));
function writeCheck() {
  if (!canWrite()) return 'Чтобы вписывать время, войдите по PIN (кнопка "Войти" вверху).';
  if (VIEW === 'all') return 'Выберите свою площадку вверху страницы.';
  if (selRO() || (MY_SELO && VIEW !== MY_SELO && ROLE !== 'admin')) return 'Записывать можно только на своей площадке: ' + seloName(MY_SELO) + '.';
  return '';
}
const canEditLap = l => !writeCheck() && (ROLE !== 'helper' || isToday(l));
async function addLap(row) {
  if (ROLE === 'helper') await helperPush(mineRows().concat([row]));
  else await postSheet('Заезды', (data['Заезды'] || []).concat([Object.assign({ 'Дата': todayStr() }, row)]));
}
async function editLap(l, sec, crash) {
  const patch = { 'Время круга': lapStore(sec), 'Аварии': String(crash) };
  if (ROLE === 'helper') { const m = mineRows(), old = rawOf(l); let j = -1; m.forEach((x, k) => { if (sameRow(x, old)) j = k; }); if (j < 0) throw new Error('запись уже не найдена'); m[j] = Object.assign({}, m[j], patch); await helperPush(m); }
  else { const Z = (data['Заезды'] || []).slice(); if (!Z[l._i]) throw new Error('запись уже не найдена'); Z[l._i] = Object.assign({}, Z[l._i], patch); await postSheet('Заезды', Z); }
}
async function delLap(l) {
  if (ROLE === 'helper') { const m = mineRows(), old = rawOf(l); let j = -1; m.forEach((x, k) => { if (sameRow(x, old)) j = k; }); if (j < 0) throw new Error('запись уже не найдена'); m.splice(j, 1); await helperPush(m); }
  else { const Z = (data['Заезды'] || []).slice(); if (!Z[l._i]) throw new Error('запись уже не найдена'); Z.splice(l._i, 1); await postSheet('Заезды', Z); }
}

/* ---------- окно "заезды ученика на трассе" ---------- */
function openSheet(pilot, track) {
  E.open = 1; E.pilot = pilot || ''; E.track = track || (CALC.TS.includes(UC.lastT) ? UC.lastT : (CALC.TS[0] || '')); E.crash = 0; E.msg = '';
  const el = g('ucSheet'); el.hidden = false; document.body.classList.add('uc-lock'); sheetDraw(true);
  requestAnimationFrame(() => el.classList.add('in'));
}
function closeSheet() { E.open = 0; const el = g('ucSheet'); el.classList.remove('in'); el.hidden = true; el.innerHTML = ''; document.body.classList.remove('uc-lock'); all(false); }
function sheetDraw(first) {
  const el = g('ucSheet'), C = calc(), k = normName(E.pilot), c = cellOf(k, E.track), runs = c ? c.runs.slice().reverse() : [], wc = writeCheck();
  const old = { name: g('usN') && g('usN').value, time: g('usT') && g('usT').value };
  el.innerHTML = '<div class="us-bg" id="usBg"></div><div class="us-card" role="dialog" aria-modal="true" aria-label="Заезды ученика"><div class="us-h"><b>Заезды и время</b><button type="button" class="uc-b on" id="usX">Готово</button></div><div class="us-body">' +
    '<label class="us-l">Ученик (имя и класс)<input id="usN" list="usPl" autocomplete="off" maxlength="60" placeholder="Например: Иван (7 класс)" value="' + esc(old.name != null ? old.name : E.pilot) + '"></label><datalist id="usPl">' + allPilots().map(p => '<option value="' + esc(p['Пилот']) + '">').join('') + '</datalist>' +
    '<div class="us-l">Трасса <button type="button" class="cpy u" data-c-sel="1">Копировать название</button></div><div class="uc-chips wrap" id="usTr">' + (C.TS.length ? C.TS.map(t => '<button type="button" class="' + (t === E.track ? 'on' : '') + '" data-t="' + esc(t) + '">' + esc(t) + '</button>').join('') : '<span class="uc-dim">Трасс нет - добавьте на сайте</span>') + '</div>' +
    '<label class="us-l">Новая трасса - вставьте название из симулятора<input id="usNT" maxlength="90" autocomplete="off" placeholder="Вставьте сюда (Ctrl+V)" value="' + esc(E.track && !C.TS.includes(E.track) ? E.track : '') + '"></label>' + (E.track && !C.TS.includes(E.track) ? '<p class="us-ok">Новая трасса: ' + esc(E.track) + ' - появится в списке после записи</p>' : '') +
    '<div class="us-ctx">' + esc(simLbl(UC.sim)) + ' · класс дрона: <button type="button" class="us-dr" id="usDr">' + esc(UC.d) + ' ⇄</button></div>' +
    '<div class="us-l">Заезды на этой трассе' + (runs.length ? ' (' + runs.length + ')' : '') + '</div>' +
    (runs.length ? '<div class="us-runs">' + runs.map(l => { const ok = canEditLap(l), isB = c && l.sec === c.best;
      return '<div class="us-run' + (isB ? ' best' : '') + '" data-i="' + l._i + '"><span class="d">' + esc(l.date || 'без даты') + (isB ? '<i>лучшее</i>' : '') + '</span>' + (ok ? '<input class="rt" inputmode="text" value="' + esc(fmt(l.sec)) + '" aria-label="Время"><span class="cr"><button type="button" data-a="cm">−</button><b>' + l.crash + '</b><button type="button" data-a="cp">+</button></span><button type="button" class="sv" data-a="sv" disabled aria-label="Сохранить">✓</button><button type="button" class="dl" data-a="dl" aria-label="Удалить заезд">✕</button>' : '<em>' + fmt(l.sec) + '</em><span class="cr ro">аварий: ' + l.crash + '</span>') + '</div>'; }).join('') + '</div>' : '<p class="uc-dim us-emp">' + (E.pilot ? 'На этой трассе заездов у ученика пока нет.' : 'Выберите ученика.') + '</p>') +
    '<div class="us-add"><div class="us-l">' + (wc ? 'Новый заезд' : 'Вписать новый заезд') + '</div>' +
    (wc ? '<p class="us-warn">' + esc(wc) + '</p>' + (ROLE ? '' : '<button type="button" class="uc-b on" id="usLogin">Войти по PIN</button>') :
    '<input id="usT" class="us-time" type="text" inputmode="text" enterkeyhint="done" autocomplete="off" placeholder="49.35 или 1:05.32" value="' + esc(old.time || '') + '" aria-label="Время круга"><div class="us-pre" id="usPre"></div>' +
    '<div class="us-cr"><span>Аварии</span><button type="button" id="usCm" aria-label="Меньше">−</button><b id="usCn">' + E.crash + '</b><button type="button" id="usCp" aria-label="Больше">+</button></div>' +
    '<details class="us-md"><summary>Модель дрона (по желанию)</summary><input id="usM" maxlength="30" placeholder="-"></details>' +
    '<button type="button" class="us-save" id="usS">Записать</button>') +
    (E.msg ? '<div class="us-ok">' + esc(E.msg) + '</div>' : '') + '</div></div></div>';
  if (first) { g('usBg').onclick = closeSheet; }
  g('usBg').onclick = closeSheet; g('usX').onclick = closeSheet;
  const nameIn = g('usN'); nameIn.oninput = () => { E.pilot = nameIn.value; preview(); };
  nameIn.onchange = () => { E.pilot = nameIn.value; E.msg = ''; sheetDraw(); };
  g('usNT').onchange = () => { const v = g('usNT').value.trim().replace(/\s+/g, ' '); if (v) { const ex = C.TS.find(x => x === v || trkFull(x) === v); E.track = ex || v; UC.lastT = E.track; E.msg = ''; sheetDraw(); } };
  g('usTr').onclick = e => { const b = e.target.closest('button'); if (!b) return; E.track = b.dataset.t; UC.lastT = E.track; E.msg = ''; sheetDraw(); };
  g('usDr').onclick = () => { UC.d = DTYPES[(DTYPES.indexOf(UC.d) + 1) % DTYPES.length]; save(); E.msg = ''; sheetDraw(); };
  const lg = g('usLogin'); if (lg) lg.onclick = () => { closeSheet(); openLogin(); };
  el.querySelectorAll('.us-run').forEach(row => {
    const l = laps().filter(x => x._i === +row.dataset.i)[0]; if (!l) return;
    const inp = row.querySelector('.rt'), sv = row.querySelector('.sv'); if (!inp) return;
    let cr = l.crash; const dirty = () => { const s = lapSec(inp.value.trim().replace(',', '.')); sv.disabled = !(s && (Math.abs(s - l.sec) > 0.0001 || cr !== l.crash)); inp.classList.toggle('bad', !s); };
    inp.oninput = dirty;
    row.querySelector('[data-a=cm]').onclick = () => { cr = Math.max(0, cr - 1); row.querySelector('.cr b').textContent = cr; dirty(); };
    row.querySelector('[data-a=cp]').onclick = () => { cr++; row.querySelector('.cr b').textContent = cr; dirty(); };
    sv.onclick = async () => { const s = lapSec(inp.value.trim().replace(',', '.')); if (!s) return; sv.disabled = true;
      try { await editLap(l, inp.value.trim().replace(',', '.'), cr); E.msg = 'Время исправлено: ' + fmt(s); renderAll(); sheetDraw(); toast('Исправлено', 'ok'); } catch (e) { toast('Не сохранилось: ' + e.message, 'bad'); sv.disabled = false; } };
    row.querySelector('[data-a=dl]').onclick = async () => { if (!confirm('Удалить заезд: ' + pnm(l.pilot) + ' - ' + fmt(l.sec) + '?')) return;
      try { await delLap(l); E.msg = 'Заезд удалён'; renderAll(); sheetDraw(); toast('Заезд удалён', 'ok'); } catch (e) { toast('Не удалилось: ' + e.message, 'bad'); } };
  });
  if (!wc) {
    const T = g('usT'); T.oninput = preview; T.onkeydown = ev => { if (ev.key === 'Enter') { ev.preventDefault(); doSave(); } };
    g('usCm').onclick = () => { E.crash = Math.max(0, E.crash - 1); g('usCn').textContent = E.crash; };
    g('usCp').onclick = () => { E.crash++; g('usCn').textContent = E.crash; };
    g('usS').onclick = doSave; preview();
    if (first && E.pilot && !/Mobi|Android|iPhone/i.test(navigator.userAgent)) setTimeout(() => { try { T.focus(); } catch (e) {} }, 80);
  }
}
function preview() {
  const p = g('usPre'), T = g('usT'); if (!p || !T) return;
  const v = T.value.trim().replace(',', '.'); if (!v) { p.textContent = 'Например 49.35 или 1:05.32'; p.className = 'us-pre'; return; }
  const s = lapSec(v); if (!s) { p.textContent = 'Не похоже на время. Пример: 49.35 или 1:05.32'; p.className = 'us-pre bad'; return; }
  const k = normName(E.pilot), c = cellOf(k, E.track); let txt = fmt(s);
  if (UC.cmp && E.track) { let n = 1, tot = 1; Object.keys(CALC.cell).forEach(o => { if (o === k || !CALC.cell[o][E.track]) return; tot++; if (CALC.cell[o][E.track].best < Math.min(s, c ? c.best : Infinity)) n++; }); txt += ' - будет ' + n + '-е место из ' + tot; }
  if (c) txt += s < c.best ? ' · лучше прежнего на ' + (c.best - s).toFixed(2) + ' с' : ' · не лучше прежнего (' + fmt(c.best) + '), в таблице останется лучшее';
  p.textContent = txt; p.className = 'us-pre ok';
}
async function doSave() {
  if (E.busy) return;
  const name = (g('usN').value || '').trim().replace(/\s+/g, ' '), t = E.track, raw = (g('usT').value || '').trim().replace(',', '.');
  if (!name) return toast('Впишите ученика (имя и класс)', 'bad');
  if (!t) return toast('Выберите трассу', 'bad');
  if (!lapSec(raw)) return toast('Проверьте время - пример 49.35 или 1:05.32', 'bad');
  const known = allPilots().find(p => normName(p['Пилот']) === normName(name)), pn = known ? known['Пилот'] : name;
  const md = (g('usM') ? g('usM').value : '').trim().replace(/\s+/g, ' ').replace(/\//g, ' ');
  const row = { 'Пилот': pn, 'Трасса': t, 'Время круга': lapStore(raw), 'Формат': trackFmt(t) || UC.sim, 'Аварии': String(E.crash), 'Дрон': dStore(UC.d, md) };
  const btn = g('usS'); E.busy = 1; btn.disabled = true; btn.textContent = 'Записываю…';
  try { if (ROLE !== 'helper' && !(data['Трассы'] || []).some(x => String(x['Название']).trim() === t) && !tracksOf(UC.sim).includes(t)) await postSheet('Трассы', (data['Трассы'] || []).concat([{ 'Название': t, 'Формат': UC.sim, 'Описание': '' }]));
    await addLap(row); curTrack = t; const prev = cellOf(normName(pn), t); E.pilot = pn; E.crash = 0; renderAll(); calc();
    const c = cellOf(normName(pn), t); E.msg = 'Записано: ' + pnm(pn) + ' - ' + fmt(lapSec(raw)) + (c && c.runs.length > 1 && lapSec(raw) <= c.best ? ' (лучшее время на трассе у ученика)' : ''); toast('Записано', 'ok'); sheetDraw(); }
  catch (e) { toast('Не записалось: ' + e.message, 'bad'); const b = g('usS'); if (b) { b.disabled = false; b.textContent = 'Записать'; } }
  E.busy = 0;
}

/* ---------- управление ---------- */
document.addEventListener('keydown', e => { if (e.key === 'Escape' && E.open) closeSheet(); });
const _ra = renderAll;
renderAll = function () { _ra.apply(this, arguments); try { if (E.open) { if (!E.busy && !(document.activeElement && /INPUT/.test(document.activeElement.tagName) && g('ucSheet').contains(document.activeElement))) sheetDraw(); } else { calc(); ctlDraw(); topDraw(); mainDraw(false); } } catch (e) {} };
document.documentElement.classList.add('uc');
document.title = 'Рейтинг пилотов - клуб «Взлёт»';
if (typeof data !== 'undefined' && data) all(true); else g('ucTop').innerHTML = '<div class="uc-ttl"><b>Рейтинг пилотов</b><small>загружаю…</small></div>';
})();
