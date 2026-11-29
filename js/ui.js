/* 100만원 타임슬립 — 화면 */
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };

const SPEED = { normal: { month: 3000, week: 1000 }, fast: { month: 1500, week: 500 } };   // 한 달 3초 (노션 '멈춤 기준')
const SC_NAME = { S1: '닷컴 버블', S2: '글로벌 금융위기', S3: '코로나' };
const MIX_COLOR = { 현금: '#b8c2cc', 예금: '#ffffff', 적금: '#dfe8f3', 채권: '#9fb6d6', 금: '#e6c04a', '지수 투자': '#a7d3a0', 주식: '#ffd84a', '빚투·레버리지': '#e57373' };
const KIND_NAME = { board: '게시판', comment: '댓글', sms: '문자', messenger: '메신저', chat: '단톡방', story: '스토리' };

let DATA = null, G = null;
const opt = { sc: 'S1', mode: 'normal' };
let principle = null, timer = null, nextAt = 0, running = false;
let feedItems = [], newsMain = null, newsMore = [];
let toastQ = [], toastBusy = false;
let drawer = null;                // 열린 서랍 상태

/* ---------- 시작 ---------- */
async function boot() {
  const get = f => fetch('data/' + f).then(r => r.json());
  const [months, pauses, events] = await Promise.all([get('months.json'), get('pauses.json'), get('events.json')]);
  DATA = { months, pauses, events };
  fit(); window.addEventListener('resize', fit);
  bindTitle();
}
function fit() {
  const k = Math.min(window.innerWidth / 1280, window.innerHeight / 820, 1.4);
  $('#stage').style.transform = `scale(${k})`;
  document.body.style.height = 820 * k + 'px';
}
function show(id) { $$('.screen').forEach(s => s.classList.toggle('on', s.id === id)); }

function bindTitle() {
  $$('[data-go]').forEach(b => b.onclick = () => {
    const go = b.dataset.go;
    if (go === 'start') startGame(false);
    else if (go === 'guide') startGame(true);
    else if (go === 'option') show('scr-option');
    else if (go === 'title') show('scr-title');
  });
  segBind('#opt-sc', v => { opt.sc = v; });
  segBind('#opt-mode', v => { opt.mode = v; $('#opt-fast-hint').hidden = !(v === 'fast' && !store.get('played')); });
}
function segBind(sel, fn) {
  $$(sel + ' button').forEach(b => b.onclick = () => { if (b.disabled) return; $$(sel + ' button').forEach(x => x.classList.toggle('on', x === b)); fn(b.dataset.v); });
}

function startGame(forceGuide) {
  const sc = opt.sc === 'random' ? 'S1' : opt.sc;      // 시제품은 S1만
  G = new Game(DATA, sc, { mode: opt.mode, principle });
  feedItems = []; newsMain = null; newsMore = []; toastQ = []; drawer = null;
  $('#drawer').hidden = true; $('#ov-pause').hidden = true; $('#ov-menu').hidden = true; $('#ov-mature').hidden = true;
  show('scr-game');
  buildTimeline(); bindGame();
  step();
  if (forceGuide || !store.get('guided')) openGuide(); else run();
}

/* ---------- 시간 ---------- */
function blocked() { return !$('#ov-pause').hidden || !$('#ov-menu').hidden || !$('#ov-mature').hidden || !$('#coach').hidden || drawer; }
function run() { running = true; schedule(); }
function schedule() {
  clearTimeout(timer);
  if (!running) return;
  const sp = SPEED[G.mode][G.step && G.step.w ? 'week' : 'month'];
  timer = setTimeout(tick, sp);
}
function tick() {
  if (blocked()) { timer = setTimeout(tick, 200); return; }
  if (G.done) { finish(); return; }
  step();
  schedule();
}
function step() {
  G.advance();
  const news = G.newsNow();
  absorbNews(news);
  const h = G.history[G.history.length - 1];
  const hn = news.find(e => e.type === 'news');
  h.news = hn ? hn.text : null;
  render();
  G.notices.forEach(t => toast(t));
  const st = G.step;
  if (st.last && st.mi % 12 === 11) yearToast(st.mi);
  if (G.pendingMaturity.length) openMature();
  if (st.pause) openPause(st.pause);
}

/* ---------- 뉴스·피드 ---------- */
function absorbNews(list) {
  const st = G.step;
  if (st.first && !st.w) newsMore = [];
  if (st.first && st.w === 1) newsMore = [];
  list.forEach(e => {
    if (e.type === 'news') {
      if (newsMain) newsMore.unshift({ type: 'news', text: newsMain.text });
      newsMain = e;
    } else if (e.type === 'disclosure' || e.type === 'alert') newsMore.unshift(e);
    else if (e.type === 'friend' || e.type === 'rumor') feedItems.unshift(e);
  });
  newsMore = newsMore.slice(0, 3); feedItems = feedItems.slice(0, 8);
}
function friendName(by) { const f = G.friends[by]; return f ? `${f.emoji} ${f.name}` : ''; }
function bubble(e) {
  const kind = e.type === 'rumor' ? '소문' : (KIND_NAME[e.kind] || '');
  const txt = e.type === 'rumor' ? `"${e.text}"` : e.text;
  return `<div class="bubble"><div class="who">${esc(friendName(e.by))}<span class="kind">${kind}</span></div>${esc(txt)}</div>`;
}
function newsLine(e) {
  if (e.type === 'disclosure') return `<div class="line"><span class="tag">공시</span>${esc(e.text)}</div>`;
  if (e.type === 'alert') return `<div class="line"><span class="tag alert">경보</span>${esc(e.text)}</div>`;
  return `<div class="line">${esc(e.text)}</div>`;
}

/* ---------- 그리기 ---------- */
function buildTimeline() { $('#tl-cells').innerHTML = Array.from({ length: 10 }, () => '<span></span>').join(''); }
function render() {
  const st = G.step, m = G.month, v = G.values();
  G.history[G.history.length - 1].total = v.total;      // 거래 뒤 바로 반영
  const yr = Math.floor(st.mi / 12);
  $$('#tl-cells span').forEach((c, k) => { c.className = k < yr ? 'done' : k === yr ? 'now' : ''; c.style.background = k === yr ? '#b8c2cc' : ''; });
  $('#tl-now').textContent = G.label();
  $('#m-total').textContent = won(v.total);
  $('#m-cash').textContent = won(v.cash);
  $('#m-sal').textContent = '+' + won(m.salary);
  $('#m-liv').textContent = '−' + won(m.living);
  $('#news-main').innerHTML = newsMain ? esc(newsMain.text) + (newsMain.note ? `<span class="note">${esc(newsMain.note)}</span>` : '') : '<span class="muted" style="font-size:15px">아직 큰 소식이 없어요</span>';
  $('#news-more').innerHTML = newsMore.map(newsLine).join('');
  $('#feed').innerHTML = feedItems.map(bubble).join('') || '<div class="muted" style="font-size:13px">조용한 하루예요.</div>';
  renderMix(); renderGraph(); renderDock();
}
function renderMix() {
  const mx = G.mix(); const tot = Object.values(mx).reduce((a, x) => a + Math.max(x, 0), 0) || 1;
  const parts = Object.entries(mx).filter(([, x]) => x > 0.5);
  $('#mixbar').innerHTML = parts.map(([k, x]) => `<span style="flex:${x};background:${MIX_COLOR[k]}"></span>`).join('');
  $('#mixlg').innerHTML = parts.map(([k, x]) => `<span><i style="background:${MIX_COLOR[k]}"></i>${k} ${Math.round(x / tot * 100)}%</span>`).join('');
}
function hx(h) { return h.mi + (h.nw ? h.w / h.nw : 1); }
function renderGraph() {
  const H = G.history, svg = $('#graph');
  const VW = svg.clientWidth || 800, VH = svg.clientHeight || 215;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const X0 = 50, X1 = VW - 90, Y0 = 20, Y1 = VH - 32;
  const span = Math.max(12, Math.ceil(hx(H[H.length - 1])));
  const maxV = Math.max(...H.map(h => Math.max(h.total, h.invested))) * 1.1;
  const X = x => X0 + (X1 - X0) * x / span, Y = v => Y1 - (Y1 - Y0) * v / maxV;
  const pts = H.map(h => `${X(hx(h)).toFixed(1)},${Y(h.total).toFixed(1)}`);
  const inv = H.map(h => `${X(hx(h)).toFixed(1)},${Y(h.invested).toFixed(1)}`);
  const last = H[H.length - 1];
  const grid = [0.25, 0.5, 0.75, 1].map(f => `<line x1="${X0}" y1="${Y(maxV / 1.1 * f)}" x2="${X1}" y2="${Y(maxV / 1.1 * f)}" stroke="#c9d1db"/>`).join('');
  const area = `<polygon points="${X(hx(H[0]))},${Y1} ${pts.join(' ')} ${X(hx(last))},${Y1}" fill="#fff6cc"/>`;
  const dots = H.filter(h => h.pause).map(h => `<circle cx="${X(hx(h))}" cy="${Y(h.total)}" r="6" fill="#fff" stroke="#1f2328" stroke-width="3"/>`).join('');
  let ly1 = Y(last.total) + 5, ly2 = Y(last.invested) + 5; if (Math.abs(ly1 - ly2) < 20) ly2 = ly1 + 20;
  const lab = (mi) => { const y = Math.floor(mi / 12) + 1, m = mi % 12 + 1; return `${y}년차 ${m}월`; };
  const ticks = [0, Math.floor(span / 2), span - 1].map((mi, k) => `<text x="${X(mi + 0.5)}" y="${VH - 8}" font-size="12" font-weight="700" text-anchor="${k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}">${lab(mi)}</text>`).join('');
  svg.innerHTML = grid + area +
    `<polyline points="${inv.join(' ')}" fill="none" stroke="#8a94a0" stroke-width="3" stroke-dasharray="8 5"/>` +
    `<polyline points="${pts.join(' ')}" fill="none" stroke="#1f2328" stroke-width="4" stroke-linejoin="round"/>` +
    `<line x1="${X0}" y1="${Y1}" x2="${X1}" y2="${Y1}" stroke="#1f2328" stroke-width="3"/>` + dots +
    `<circle cx="${X(hx(last))}" cy="${Y(last.total)}" r="6" fill="#1f2328"/>` +
    `<text x="${X(hx(last)) + 10}" y="${ly1}" font-size="13" font-weight="900">총자산</text>` +
    `<text x="${X(hx(last)) + 10}" y="${ly2}" font-size="12" font-weight="700" fill="#4b535d">넣은 돈</text>` + ticks +
    `<line id="g-hover" x1="0" x2="0" y1="${Y0}" y2="${Y1}" stroke="#1f2328" stroke-width="1" visibility="hidden"/>`;
  svg.onmousemove = ev => {
    const r = svg.getBoundingClientRect(); const sx = (ev.clientX - r.left) / r.width * VW;
    let best = null, bd = 1e9; H.forEach(h => { const d = Math.abs(X(hx(h)) - sx); if (d < bd) { bd = d; best = h; } });
    if (!best || bd > 30) { $('#graph-tip').hidden = true; return; }
    const st = G.steps[best.i];
    const tip = $('#graph-tip');
    tip.innerHTML = `<b>${G.label(st)}</b>${won(best.total)}${best.news ? '<br>' + esc(best.news) : ''}`;
    tip.hidden = false;
    const px = X(hx(best)) / VW * r.width, py = Y(best.total) / VH * r.height;
    tip.style.left = Math.min(px + 12, r.width - 250) + 'px'; tip.style.top = Math.max(py - 50, 0) + 'px';
    const hl = $('#g-hover'); hl.setAttribute('x1', X(hx(best))); hl.setAttribute('x2', X(hx(best))); hl.setAttribute('visibility', 'visible');
  };
  svg.onmouseleave = () => { $('#graph-tip').hidden = true; const hl = $('#g-hover'); if (hl) hl.setAttribute('visibility', 'hidden'); };
}

/* ---------- 자산 카드 ---------- */
const ASSETS = ['예금', '적금', '채권', '금', '주식', '지수 투자', '빚투'];
function prevStep() { return G.i > 0 ? G.steps[G.i - 1] : null; }
function pctTxt(p) { return (p >= 0 ? '▲' : '▼') + Math.abs(p * 100).toFixed(1) + '%'; }
function renderDock() {
  const s = G.s, v = G.values(), m = G.month, pv = prevStep();
  const card = (k, val, sub, cls = '') => `<button class="acard" data-a="${k}"><b>${k}</b><span class="v">${val}</span><span class="s ${cls}">${sub}</span></button>`;
  let stockSub = '종목 ' + G.stockNames.filter(n => G.px(n)).length + '개', stockCls = '';
  const held = G.stockNames.filter(n => s.stocks[n].n);
  if (held.length && pv) {
    const now = held.reduce((a, n) => a + s.stocks[n].n * G.px(n), 0), before = held.reduce((a, n) => a + s.stocks[n].n * (pv.px.stocks[n] || G.px(n)), 0);
    const p = now / before - 1; stockSub = (G.step.w ? '지난주 ' : '지난달 ') + pctTxt(p); stockCls = p >= 0 ? 'up' : 'down';
  }
  const nStock = held.reduce((a, n) => a + s.stocks[n].n, 0);
  const sav = s.savings.reduce((a, x) => a + x.monthly, 0);
  const mgLoan = G.stockNames.reduce((a, n) => a + s.margin[n].loan, 0);
  $('#dock-cards').innerHTML = [
    card('예금', won(v.dep), `연 ${m.dep}%`),
    card('적금', won(v.sav), sav ? `매달 ${won(sav)}` : `연 ${m.sav}%`),
    card('채권', won(v.bond), `나라채 3년 연 ${m.bond.gov3}%`),
    card('금', `${fmt(s.gold.g)}g · ${won(v.gold)}`, `1g ${won(G.goldPx)}`),
    card('주식', `${fmt(nStock)}주 · ${won(v.stock)}`, stockSub, stockCls),
    card('지수 투자', won(v.fund + v.etf + v.lev), G.etfPx ? '펀드 · ETF' : '인덱스 펀드'),
    card('빚투', won(v.margin), mgLoan ? `빌린 돈 ${won(mgLoan)}` : `이자 연 ${G.marginRate().toFixed(2)}%`),
  ].join('');
  $$('#dock-cards .acard').forEach(b => b.onclick = () => openDrawer(b.dataset.a));
}

/* ---------- 서랍 (자산 사고팔기) ---------- */
function newDrawer(asset, tab, host) {
  return { asset, tab: tab || 0, prod: null, qty: 0, reason: 0, memo: '', msg: '', host: host || '#drawer', onDone: null };
}
function openDrawer(asset, tab, host, onDone) {
  drawer = newDrawer(asset, tab, host); drawer.onDone = onDone || null;
  const H = $(drawer.host); H.hidden = false; drawDrawer();
}
function closeDrawer() { if (!drawer) return; const H = $(drawer.host); if (drawer.host === '#drawer') H.hidden = true; else H.innerHTML = ''; drawer = null; render(); }
const TABS = { 예금: ['넣기', '빼기'], 적금: ['가입', '해지'], 채권: ['사기', '팔기'], 금: ['사기', '팔기'], 주식: ['사기', '팔기'], '지수 투자': ['사기', '팔기'], 빚투: ['빌려서 사기', '갚기'] };
function whyHTML() {
  return `<div class="dw-lab">왜?</div><div class="why"><button data-why="-1" aria-label="이전 이유">◀</button><span class="r">${REASONS[drawer.reason]}</span><button data-why="1" aria-label="다음 이유">▶</button></div>
  <input class="why-memo" id="dw-memo" maxlength="40" placeholder="한 줄 메모 (안 써도 돼요)" value="${esc(drawer.memo)}">`;
}
function moneyInput(max) {
  return `<div class="stepper"><input id="dw-amt" inputmode="numeric" value="${fmt(drawer.qty)}"><span class="unit">원</span></div>
  <div class="addbtns"><button data-add="10000">+1만</button><button data-add="100000">+10만</button><button data-add="500000">+50만</button><button data-add="all">현금 전부</button><button data-add="0">지우기</button></div>`;
}
function qtyInput(unit, max) {
  return `<div class="stepper"><button data-q="-1">−</button><input id="dw-qty" inputmode="numeric" value="${drawer.qty}"><button data-q="1">+</button><span class="unit">${unit}</span><button class="max" data-q="max">최대 ${fmt(max)}${unit}</button></div>`;
}
function drawDrawer() {
  const d = drawer, g = G, s = g.s, m = g.month, A = d.asset, buy = d.tab === 0;
  const tabs = TABS[A].map((t, k) => `<button data-tab="${k}" class="${k === d.tab ? 'on' : ''}">${t}</button>`).join('');
  let c1 = '', c2 = '', c3 = '', act = '', max = 0, warn = '', unit = '';
  const why = () => whyHTML();
  if (A === '예금') {
    if (buy) {
      c1 = `<div class="dw-lab">상품</div><div class="info">1년 정기예금<br>연 ${m.dep}% · 1년 고정</div><div class="hint">만기 때 다시 1년 넣을지 고를 수 있어요.</div>`;
      c2 = `<div class="dw-lab">얼마?</div>${moneyInput()}`; c3 = why(); act = '넣기 ▶'; d.money = true;
    } else {
      c2 = `<div class="dw-lab">가입 중</div><div class="holdlist">${s.deposits.map((x, k) => `<div><span>${won(x.amt)} · 연 ${x.rate}% · 만기 ${ymLabel(x.maturity)}</span><button data-cancel="${k}">중도 해지</button></div>`).join('') || '<span class="muted">가입한 예금이 없어요</span>'}</div><div class="hint">중도 해지하면 약정 이자의 절반만 받아요.</div>`;
      c3 = why();
    }
  } else if (A === '적금') {
    if (buy) {
      c1 = `<div class="dw-lab">상품</div><div class="info">1년 정기적금<br>연 ${m.sav}% · 12회</div><div class="hint">매달 월급이 들어온 뒤 현금에서 자동으로 넣어요.</div>`;
      c2 = `<div class="dw-lab">매달 얼마?</div>${moneyInput()}`; c3 = why(); act = '가입 ▶'; d.money = true;
    } else {
      c2 = `<div class="dw-lab">가입 중</div><div class="holdlist">${s.savings.map((x, k) => `<div><span>매달 ${won(x.monthly)} · ${x.paid.length}/12회차 · 연 ${x.rate}%</span><button data-cancel="${k}">중도 해지</button></div>`).join('') || '<span class="muted">가입한 적금이 없어요</span>'}</div><div class="hint">중도 해지하면 약정 이자의 절반만 받아요.</div>`;
      c3 = why();
    }
  } else if (A === '채권') {
    if (buy) {
      if (!d.prod) d.prod = 'gov3';
      c1 = `<div class="dw-lab">종류</div><div class="chips grid2">${Object.entries(BOND_TYPES).map(([k, b]) => `<button data-prod="${k}" class="${d.prod === k ? 'on' : ''}" ${m.bond[k] == null ? 'disabled title="아직 없어요"' : ''}>${b.name}${m.bond[k] != null ? ' 연 ' + m.bond[k] + '%' : ''}</button>`).join('')}</div><div class="hint">산 달 금리로 고정 · 이자는 6개월마다</div>`;
      c2 = `<div class="dw-lab">얼마?</div>${moneyInput()}`; c3 = why(); act = '사기 ▶'; d.money = true;
      warn = d.prod === 'bbb3' ? RISK_WARN.bbb3 : RISK_WARN.bond;
    } else {
      c2 = `<div class="dw-lab">가진 채권</div><div class="holdlist">${s.bonds.map((b, k) => `<div><span>${BOND_TYPES[b.type].name} ${won(b.face)} · 연 ${b.rate}% · 만기 ${ymLabel(b.maturity)}</span><button data-cancel="${k}">팔기 ${won(g.bondValue(b))}</button></div>`).join('') || '<span class="muted">가진 채권이 없어요</span>'}</div><div class="warn">⚠ 중간에 팔면 금리에 따라 원금보다 적게 받을 수 있어요.</div>`;
      c3 = why();
    }
  } else if (A === '금') {
    const gm = goldMethod(g.step.ym); unit = 'g';
    max = buy ? g.goldMaxBuy() : s.gold.g;
    c1 = `<div class="dw-lab">상품</div><div class="info">${gm.name}<br>1g ${won(g.goldPx)} · 보유 ${fmt(s.gold.g)}g</div><div class="hint">${gm.buyFee ? '살 때 금값의 10%를 더 내요 (부가가치세).' : gm.gainTax ? '팔 때 이익의 15.4%를 세금으로 내요.' : '사고팔 때 세금이 없어요.'}${g.goldOpen ? '' : '<br><b>금은 그달 마지막 주에만 사고팔 수 있어요.</b>'}</div>`;
    c2 = `<div class="dw-lab">몇 g?</div>${qtyInput('g', max)}` + (buy ? `<div class="info">${won(d.qty * g.goldPx * (1 + gm.buyFee))}</div>` : ''); c3 = why();
    act = buy ? '사기 ▶' : '팔기 ▶'; if (buy) warn = RISK_WARN.price;
  } else if (A === '주식' || A === '빚투') {
    const names = g.stockNames;
    const mg = A === '빚투';
    const holdKey = mg ? 'margin' : 'stocks';
    const list = buy ? names : names.filter(n => s[holdKey][n].n);
    if (!d.prod || !list.includes(d.prod)) d.prod = list.find(n => g.px(n)) || null;
    c1 = `<div class="dw-lab">종목</div><div class="chips grid2">${(buy ? names : list).map(n => `<button data-prod="${n}" class="${d.prod === n ? 'on' : ''}" ${g.px(n) ? '' : 'disabled title="상장 전"'}>${n}</button>`).join('') || '<span class="muted">가진 주식이 없어요</span>'}</div>${buy && names.some(n => !g.px(n)) ? '<div class="hint">흐린 종목은 아직 상장 전이에요.</div>' : ''}`;
    if (d.prod) {
      const p = g.px(d.prod), h = s[holdKey][d.prod]; unit = '주';
      max = buy ? (mg ? g.marginMax(d.prod) : Math.floor(s.cash / p)) : h.n;
      let line = `1주 ${won(p)} · 보유 ${fmt(h.n)}주`;
      if (!mg && h.n) line += ` · 평균단가 ${won(h.cost / h.n)}` + (buy ? '' : ` · 지금 팔면 ${pctTxt(p / (h.cost / h.n) - 1)}`);
      if (mg) line += ` · 이자 연 ${g.marginRate().toFixed(2)}%`;
      c2 = `<div class="info">${line}</div><div class="dw-lab">몇 주?</div>${qtyInput('주', max)}`;
      if (mg && buy) c2 += `<div class="info">내 돈 ${won(d.qty * p * MARGIN_OWN)} · 빌리는 돈 ${won(d.qty * p * (1 - MARGIN_OWN))}</div>`;
      else if (mg && h.n) { const r = g.marginRatio(d.prod); c2 += `<div class="info">빌린 돈 ${won(h.loan)} · 담보비율 ${Math.round(r * 100)}% (140% 아래면 강제로 팔려요)</div>`; }
      else c2 += `<div class="info">${won(d.qty * p)}${buy ? '' : ' (거래세 0.3% 빠짐)'}</div>`;
    }
    c3 = why(); act = buy ? (mg ? '빌려서 사기 ▶' : '사기 ▶') : (mg ? '팔고 갚기 ▶' : '팔기 ▶');
    if (buy) warn = mg ? RISK_WARN.margin : RISK_WARN.price;
  } else if (A === '지수 투자') {
    const prods = { fund: '인덱스 펀드', etf: '지수 ETF', lev: '레버리지 ETF' };
    const avail = { fund: true, etf: !!g.etfPx, lev: !!g.levPx };
    if (!d.prod) d.prod = 'fund';
    c1 = `<div class="dw-lab">종류</div><div class="chips">${Object.entries(prods).map(([k, n]) => `<button data-prod="${k}" class="${d.prod === k ? 'on' : ''}" ${avail[k] ? '' : 'disabled title="아직 상장 전"'}>${n}</button>`).join('')}</div>`;
    if (d.prod === 'fund') {
      const val = s.fund.units * g.fundPx;
      c1 += `<div class="hint">코스피200 지수를 따라가요 · 가진 펀드 ${won(val)}</div>`;
      c2 = `<div class="dw-lab">얼마?</div>${moneyInput()}`; d.money = true;
    } else {
      const p = d.prod === 'lev' ? g.levPx : g.etfPx, h = s[d.prod]; unit = '주';
      max = buy ? Math.floor(s.cash / p) : h.n;
      c1 += `<div class="hint">${d.prod === 'lev' ? '코스피200 하루 움직임의 2배를 따라가요' : '코스피200 지수를 따라가요'} · 1주 ${won(p)} · 보유 ${fmt(h.n)}주</div>`;
      c2 = `<div class="dw-lab">몇 주?</div>${qtyInput('주', max)}<div class="info">${won(d.qty * p)}</div>`; d.money = false;
    }
    c3 = why(); act = buy ? '사기 ▶' : '팔기 ▶'; if (buy) warn = d.prod === 'lev' ? RISK_WARN.margin : RISK_WARN.price;
  }
  d.max = max;
  const wkey = A === '채권' ? (d.prod === 'bbb3' ? 'bbb3' : 'bond') : (A === '빚투' || d.prod === 'lev') ? 'margin' : 'price';
  const showWarn = warn && buy && !G.firstWarn[wkey];
  const H = $(d.host), narrow = d.host !== '#drawer';
  H.innerHTML = `
    <div class="dw-col" style="width:${narrow ? 200 : 230}px"><div class="dw-head"><b>${A}</b><span class="dw-tabs">${tabs}</span></div>${c1}</div>
    <div class="dw-col" style="flex:1">${c2}${showWarn ? `<div class="warn">⚠ ${warn}</div>` : ''}</div>
    <div class="dw-col" style="width:${narrow ? 230 : 290}px">${c3}</div>
    <div class="dw-col" style="width:${narrow ? 100 : 140}px;align-items:flex-end"><button class="dw-close" aria-label="닫기">✕</button><div class="dw-msg">${esc(d.msg)}</div>
      <div class="dw-foot">${act ? `<button class="btn primary" id="dw-go">${act}</button>` : ''}</div></div>`;
  d.wkey = wkey;
  bindDrawer(H);
}
function ymLabel(ym) { const mi = monthsBetween(G.months[0].ym, ym); return `${Math.floor(mi / 12) + 1}년차 ${mi % 12 + 1}월`; }
function bindDrawer(H) {
  const d = drawer;
  H.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { d.tab = +b.dataset.tab; d.qty = 0; d.prod = null; d.msg = ''; drawDrawer(); });
  H.querySelectorAll('[data-prod]').forEach(b => b.onclick = () => { d.prod = b.dataset.prod; d.qty = 0; d.msg = ''; drawDrawer(); });
  H.querySelectorAll('[data-why]').forEach(b => b.onclick = () => { d.reason = (d.reason + +b.dataset.why + REASONS.length) % REASONS.length; drawDrawer(); });
  const memo = H.querySelector('#dw-memo'); if (memo) memo.oninput = () => { d.memo = memo.value; };
  H.querySelector('.dw-close').onclick = () => { const cb = drawer.onDone; closeDrawer(); if (cb) cb(false); };
  H.querySelectorAll('[data-add]').forEach(b => b.onclick = () => {
    const a = b.dataset.add;
    if (a === 'all') d.qty = Math.floor(G.s.cash / 10000) * 10000; else if (a === '0') d.qty = 0; else d.qty += +a;
    drawDrawer();
  });
  const amt = H.querySelector('#dw-amt'); if (amt) amt.onchange = () => { d.qty = Math.max(0, Math.floor((+amt.value.replace(/[^0-9]/g, '') || 0) / 10000) * 10000); drawDrawer(); };
  H.querySelectorAll('[data-q]').forEach(b => b.onclick = () => {
    const q = b.dataset.q; if (q === 'max') d.qty = d.max; else d.qty = Math.min(Math.max(0, d.qty + +q), d.max); drawDrawer();
  });
  const qty = H.querySelector('#dw-qty'); if (qty) qty.onchange = () => { d.qty = Math.min(Math.max(0, +qty.value.replace(/[^0-9]/g, '') || 0), d.max); drawDrawer(); };
  H.querySelectorAll('[data-cancel]').forEach(b => b.onclick = () => {
    const k = +b.dataset.cancel, w = why();
    if (d.asset === '예금') G.depositCancel(k, w); else if (d.asset === '적금') G.savingsCancel(k, w); else if (d.asset === '채권') G.bondSell(k, w);
    afterTrade();
  });
  const go = H.querySelector('#dw-go'); if (go) go.onclick = doTrade;
}
function why() { return { reason: REASONS[drawer.reason], memo: drawer.memo.trim() }; }
function doTrade() {
  const d = drawer, g = G, buy = d.tab === 0, w = why(), q = d.qty;
  if (!q) { d.msg = '얼마나 할지 정해 주세요.'; drawDrawer(); return; }
  let err;
  switch (d.asset) {
    case '예금': err = g.deposit(q, w); break;
    case '적금': err = g.savingsOpen(q, w); break;
    case '채권': err = g.bondBuy(d.prod, q, w); break;
    case '금': err = buy ? g.goldBuy(q, w) : g.goldSell(q, w); break;
    case '주식': err = buy ? g.stockBuy(d.prod, q, w) : g.stockSell(d.prod, q, w); break;
    case '빚투': err = buy ? g.marginBuy(d.prod, q, w) : g.marginSell(d.prod, q, w); break;
    case '지수 투자':
      if (d.prod === 'fund') err = buy ? g.fundBuy(q, w) : g.fundSell(q, w);
      else err = buy ? g.etfBuy(d.prod, q, w) : g.etfSell(d.prod, q, w); break;
  }
  if (err) { d.msg = err; drawDrawer(); return; }
  if (buy && d.wkey) G.firstWarn[d.wkey] = 1;
  const cb = d.onDone; closeDrawer(); if (cb) cb(true);
}
function afterTrade() { const cb = drawer.onDone; closeDrawer(); if (cb) cb(true); }

/* ---------- 멈춤 ---------- */
let pauseCtx = null;
function openPause(p) {
  const g = G, st = g.step, box = $('#pause-box');
  pauseCtx = { p, i: g.i, mi: st.mi, riskBefore: g.riskScore(), totalBefore: g.total(), decision: null, reason: 0, memo: '' };
  const forcedHere = g.forced.some(f => f.i === g.i);
  let lead, fromIdx;
  if (p.kind === 'drop') {
    const pct = (g.kospi / p.peak - 1) * 100;
    lead = `${st.ym < '2005-12' && g.sc === 'S1' ? '종합주가지수' : '코스피'}가 최고점보다 ${Math.abs(pct).toFixed(1)}% 내려왔어요`;
    let pk = st.mi; for (let k = st.mi - 1; k >= 0; k--) if (Math.abs(g.months[k].kospi - p.peak) < 0.01) { pk = k; break; }
    fromIdx = g.history.findIndex(h => h.mi >= pk);
  } else {
    const ev = g.eventById(p.event); lead = (p.dir === 'down' ? '📉 ' : p.dir === 'up' ? '📈 ' : '') + (ev ? ev.text : '');
    fromIdx = g.history.findIndex(h => h.mi >= Math.max(0, st.mi - 12));
  }
  const H = g.history.slice(Math.max(fromIdx, 0));
  const base = H[0].total, now = g.total();
  const news = g.newsNow();
  const nmain = news.filter(e => e.type === 'news'), nside = news.filter(e => e.type === 'disclosure' || e.type === 'alert');
  const feed = news.filter(e => e.type === 'friend' || e.type === 'rumor');
  const b0 = H[0], gain = (now - g.invested) - (b0.total - b0.invested);
  box.innerHTML = `
    <h2>잠깐, 멈춤! <small>${g.label()}</small></h2>
    <div class="lead">${esc(lead)}</div>
    <div class="pgrid">
      <div class="pgraph">${miniGraph(H)}</div>
      <div style="display:flex;flex-direction:column;gap:8px">
        <div class="pnews"><span style="font-size:12px">오늘의 뉴스</span>${nmain.map(e => `<div>${esc(e.text)}${e.note ? `<span class="note">${esc(e.note)}</span>` : ''}</div>`).join('') || `<div>${esc(newsMain ? newsMain.text : '—')}</div>`}${nside.map(e => `<div style="font-weight:400"><span class="tag ${e.type === 'alert' ? 'alert' : ''}">${e.type === 'alert' ? '경보' : '공시'}</span>${esc(e.text)}</div>`).join('')}</div>
        <div class="pstats"><div class="pstat"><div class="l">투자로 번 돈 (${p.kind === 'drop' ? '지수 최고점 때부터' : '1년 전부터'})</div><div class="v" style="color:${gain >= 0 ? 'var(--up)' : 'var(--down)'}">${gain >= 0 ? '+' : ''}${won(gain)}</div></div><div class="pstat"><div class="l">현금</div><div class="v">${won(g.s.cash)}</div></div></div>
        ${principle ? `<div class="pprin">내 원칙 · ${esc(principleLine(2))}</div>` : ''}
      </div>
    </div>
    ${forcedHere ? `<div class="warn" style="font-size:14px;font-weight:700">⚠ 빚투 주식이 담보 부족으로 강제로 팔렸어요.</div>` : ''}
    ${feed.length ? `<div><div class="dw-lab">주변의 이야기</div><div class="pfeed">${feed.map(bubble).join('')}</div></div>` : ''}
    <div class="pacts" id="pacts">
      <button class="btn" data-pa="hold">그대로</button>
      <button class="btn" data-pa="some">일부 팔기</button>
      <button class="btn" data-pa="all">전부 팔기</button>
      <button class="btn" data-pa="buy">더 사기</button>
    </div>
    <div id="pextra"></div>`;
  $('#ov-pause').hidden = false;
  const hasRisky = riskyHeld();
  box.querySelector('[data-pa="some"]').disabled = !G.stockNames.some(n => G.s.stocks[n].n);
  box.querySelector('[data-pa="all"]').disabled = !hasRisky;
  box.querySelectorAll('[data-pa]').forEach(b => b.onclick = () => pauseAct(b.dataset.pa));
}
function riskyHeld() { const s = G.s; return G.stockNames.some(n => s.stocks[n].n || s.margin[n].n) || s.fund.units > 0 || s.etf.n || s.lev.n; }
function miniGraph(H) {
  const X0 = 10, X1 = 590, Y0 = 10, Y1 = 150;
  const mx = Math.max(...H.map(h => h.total)) * 1.05, mn = Math.min(...H.map(h => h.total)) * 0.95;
  const X = k => X0 + (X1 - X0) * k / Math.max(H.length - 1, 1), Y = v => Y1 - (Y1 - Y0) * (v - mn) / Math.max(mx - mn, 1);
  const pts = H.map((h, k) => `${X(k)},${Y(h.total)}`).join(' ');
  return `<svg viewBox="0 0 600 160" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="#1f2328" stroke-width="4"/><circle cx="${X(H.length - 1)}" cy="${Y(H[H.length - 1].total)}" r="6" fill="#fff" stroke="#1f2328" stroke-width="3"/><text x="${X0}" y="${Y0 + 10}" font-size="12" font-weight="700">내 총자산</text></svg>`;
}
function pauseAct(a) {
  const ex = $('#pextra');
  $$('#pacts button').forEach(b => b.classList.toggle('primary', b.dataset.pa === a));
  if (a === 'hold' || a === 'all') {
    drawer = null;
    pauseCtx.decision = a;
    const render2 = () => {
      ex.innerHTML = `<div class="pconfirm"><span class="dw-lab">왜?</span><div class="why"><button data-w="-1">◀</button><span class="r">${REASONS[pauseCtx.reason]}</span><button data-w="1">▶</button></div><input class="why-memo" id="p-memo" style="width:220px" maxlength="40" placeholder="한 줄 메모 (안 써도 돼요)" value="${esc(pauseCtx.memo)}"><button class="btn primary" id="p-ok">${a === 'hold' ? '그대로 두기 ▶' : '전부 팔기 ▶'}</button></div>` +
        (a === 'all' ? '<div class="hint" style="text-align:right">주식·빚투·지수 투자를 모두 팔아요.</div>' : '');
      ex.querySelectorAll('[data-w]').forEach(b => b.onclick = () => { pauseCtx.reason = (pauseCtx.reason + +b.dataset.w + REASONS.length) % REASONS.length; render2(); });
      ex.querySelector('#p-memo').oninput = e => { pauseCtx.memo = e.target.value; };
      ex.querySelector('#p-ok').onclick = () => {
        const w = { reason: REASONS[pauseCtx.reason], memo: pauseCtx.memo.trim() };
        if (a === 'hold') G.holdDecision(w); else sellAll(w);
        closePause();
      };
    };
    render2();
  } else {
    pauseCtx.decision = a;
    ex.innerHTML = '<div class="pdrawer" id="pdrawer"></div>';
    openDrawer('주식', a === 'some' ? 1 : 0, '#pdrawer', ok => { if (ok) closePause(); });
  }
}
function sellAll(w) {
  const g = G, s = g.s;
  g.stockNames.forEach(n => { if (s.stocks[n].n) g.stockSell(n, s.stocks[n].n, w); if (s.margin[n].n) g.marginSell(n, s.margin[n].n, w); });
  if (s.fund.units > 0) g.fundSell(s.fund.units * g.fundPx, w);
  if (s.etf.n) g.etfSell('etf', s.etf.n, w);
  if (s.lev.n) g.etfSell('lev', s.lev.n, w);
}
function closePause() {
  const c = pauseCtx, g = G;
  g.pauseRecords.push({ i: c.i, mi: c.mi, p: c.p, decision: c.decision, riskBefore: c.riskBefore, riskAfter: g.riskScore(), forced: g.forced.some(f => f.i === c.i), kospi: g.kospi, memo: (g.log.filter(l => l.i === c.i && l.memo).map(l => l.memo)[0]) || c.memo.trim() });
  $('#ov-pause').hidden = true; pauseCtx = null; drawer = null;
  const h = g.history[g.history.length - 1]; h.total = g.total();
  render();
}

/* ---------- 만기·결산·알림 ---------- */
function openMature() {
  const g = G, tot = g.pendingMaturity.reduce((a, p) => a + p.amt + p.interest, 0), pr = g.pendingMaturity.reduce((a, p) => a + p.amt, 0);
  $('#mature-box').innerHTML = `<h2 style="margin:0;font-size:22px;font-weight:900">예금 만기!</h2>
    <div class="info">원금 ${won(pr)} + 이자 ${won(tot - pr)} (세후) = ${won(tot)}</div>
    <div class="hint">지금 1년 정기예금 금리는 연 ${g.month.dep}%예요. 다시 넣으면 만원 단위만 넣고 나머지는 현금으로 받아요.</div>
    <div class="pacts"><button class="btn" id="mt-cash">현금으로 받기</button><button class="btn primary" id="mt-renew">다시 1년 예금 ▶</button></div>`;
  $('#ov-mature').hidden = false;
  $('#mt-cash').onclick = () => { g.settleMaturity(false); $('#ov-mature').hidden = true; render(); };
  $('#mt-renew').onclick = () => { g.settleMaturity(true); $('#ov-mature').hidden = true; render(); };
}
function yearToast(mi) {
  const H = G.history, end = H[H.length - 1];
  const prevEnd = [...H].reverse().find(h => h.mi === mi - 12 && (!h.nw || h.w === h.nw));
  const startTot = prevEnd ? prevEnd.total : 0, contrib = end.invested - (prevEnd ? prevEnd.invested : 0);
  const gain = end.total - startTot - contrib, basis = startTot + contrib / 2;
  const cpiA = G.months[mi - 12] ? G.months[mi - 12].cpi : G.months[0].cpi, cpiB = G.months[mi].cpi;
  const y = Math.floor(mi / 12) + 1;
  toast(`📅 ${y}년차 결산 · 올해 투자 수익 ${won(gain)} (${pctTxt(basis ? gain / basis : 0)}) · 물가 ${pctTxt(cpiB / cpiA - 1)}`);
}
function toast(t) { toastQ.push(t); if (toastQ.length > 3) toastQ.splice(0, toastQ.length - 3); if (!toastBusy) nextToast(); }
function nextToast() {
  const el = $('#toast'); const t = toastQ.shift();
  if (!t) { el.hidden = true; toastBusy = false; return; }
  toastBusy = true; el.textContent = t; el.hidden = false;
  setTimeout(nextToast, 3000);
}

/* ---------- 메뉴 ---------- */
function bindGame() {
  $('#btn-pause').onclick = () => { $('#ov-menu').hidden = false; $$('#menu-mode button').forEach(b => b.classList.toggle('on', b.dataset.v === G.mode)); };
  $('#menu-resume').onclick = () => { $('#ov-menu').hidden = true; };
  segBind('#menu-mode', v => { G.mode = v; opt.mode = v; });
  $('#menu-quit').onclick = () => { if (confirmQuit()) { running = false; clearTimeout(timer); $('#ov-menu').hidden = true; show('scr-title'); } };
}
function confirmQuit() { return window.confirm('게임을 끝내고 처음 화면으로 갈까요? 이번 판 기록은 남지 않아요.'); }

/* ---------- 가이드 ---------- */
const GUIDE = [
  ['#money', '내 돈', '총자산은 가진 걸 모두 지금 값으로 더한 돈이에요. 현금은 지금 바로 넣거나 살 때 쓸 수 있는 돈이에요. 매달 월급이 현금으로 들어오고 생활비가 빠져요.'],
  ['#g-timeline', '10년 타임라인', '한 칸이 1년이에요. 한 달은 3초마다 저절로 지나가요(빠른 모드는 1.5초). Ⅱ를 누르면 멈출 수 있어요.'],
  ['#g-graph', '내 돈의 흐름', '━ 총자산, ╍ 넣은 돈(처음 100만원 + 매달 남은 월급). 흰 점은 멈춘 곳이에요. 선 위에 마우스를 올리면 그때 뉴스가 보여요.'],
  ['#g-mix', '현재 자산 구성', '내 돈이 지금 어디에 얼마나 있는지 보여줘요.'],
  ['#g-news .news', '오늘의 뉴스', '그 시절 실제로 나온 뉴스와 공시예요. 어느 해인지는 게임이 끝나야 알려줘요.'],
  ['#g-feed', '주변의 이야기', '친구들이 하는 이야기예요. 믿을지 말지는 내가 정해요.'],
  ['#dock-cards', '자산', '카드를 누르면 사고팔 수 있어요. 카드를 열어 둔 동안에는 시간이 멈춰요. 큰 하락이나 큰 사건이 오면 게임이 잠깐 멈춰요.'],
];
let guideK = 0;
function openGuide() { guideK = 0; $('#coach').hidden = false; drawGuide(); }
function drawGuide() {
  const [sel, t, body] = GUIDE[guideK];
  const stage = $('#stage').getBoundingClientRect(), k = stage.width / 1280;
  const r = $(sel).getBoundingClientRect();
  const x = (r.left - stage.left) / k, y = (r.top - stage.top) / k, w = r.width / k, h = r.height / k;
  Object.assign($('#coach-hole').style, { left: x - 6 + 'px', top: y - 6 + 'px', width: w + 12 + 'px', height: h + 12 + 'px' });
  const bx = Math.min(Math.max(x, 20), 1280 - 380), by = y + h + 20 + 170 < 820 ? y + h + 20 : Math.max(y - 190, 20);
  const box = $('#coach-box');
  Object.assign(box.style, { left: bx + 'px', top: by + 'px' });
  box.innerHTML = `<div class="t">${t} <span class="n">${guideK + 1} / ${GUIDE.length}</span></div><div>${body}</div>
    <div class="row"><button class="btn" id="cg-skip" style="font-size:13px;padding:4px 10px">건너뛰기</button><button class="btn primary" id="cg-next">${guideK === GUIDE.length - 1 ? '시작 ▶' : '다음 ▶'}</button></div>`;
  $('#cg-skip').onclick = endGuide;
  $('#cg-next').onclick = () => { if (guideK === GUIDE.length - 1) endGuide(); else { guideK++; drawGuide(); } };
}
function endGuide() { $('#coach').hidden = true; store.set('guided', 1); run(); }

/* ---------- 끝 ---------- */
function finish() {
  running = false; clearTimeout(timer);
  store.set('played', 1);
  const R = analyze(G);
  window.__lastResult = R;
  renderResult(R);
  show('scr-result');
  $('#scr-result').scrollTop = 0;
}
boot();
