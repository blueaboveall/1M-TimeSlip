/* 100만원 타임슬립 — 화면 (피그마 와이어프레임 기준) */
'use strict';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };

const SPEED = { normal: 3000, fast: 1500 };          // 한 칸(한 달 또는 멈춤 달의 한 주)
const SC_NAME = { S1: '닷컴 버블', S2: '글로벌 금융위기', S3: '코로나' };
const MIX_COLOR = { 현금: '#b8c2cc', 예금: '#ffffff', 적금: '#dfe8f3', 채권: '#9fb6d6', 금: '#e6c04a', '지수 투자': '#a7d3a0', 주식: '#ffd84a', '빚투·레버리지': '#e57373' };

let DATA = null, G = null;
const opt = { sc: 'S1', mode: 'normal' };
let principle = null, timer = null, running = false, userStop = false, forcedSc = null;
const OPEN_SC = ['S1', 'S2', 'S3'];   // 화면에서 열린 시나리오 (S2·S3를 열면 여기에 추가)
let s3Chat = [];   // S3 단톡방 전체 기록(오래된 것 위): 받은 글 + 내가 보낸 글
let feedItems = [], newsMain = null, newsMore = [], newsSide = [], feedSig = '';
let toastQ = [], toastBusy = false, toastTimer = 0;
let drawer = null;
let queue = [];                    // 차례로 띄울 창 (만기 → 돈 계획 → 멈춤)

// 핀치 줌과 확대 후 이동은 브라우저에 맡기고 키보드 확대 단축키만 제한한다.
document.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && ['+', '=', '-', '_', '0'].includes(e.key)) e.preventDefault(); });   // Ctrl/⌘ + − 0 확대·축소

/* ---------- 시작 ---------- */
async function boot() {
  const get = f => fetch('data/' + f).then(r => r.json());
  const [months, pauses, events] = await Promise.all([get('months.json'), get('pauses.json'), get('events.json')]);
  DATA = { months, pauses, events };
  fit(); window.addEventListener('resize', fit);
  bindTitle();
  const separateResult = readS1ResultWindow();
  if (!separateResult || !restoreGame(separateResult, true)) askResume(store.get(SAVE_KEY));
  document.addEventListener('keydown', e => {
    if (!$('#ov-resume').hidden) { if (e.key === 'Enter') { e.preventDefault(); $('#resume-go').click(); } return; }
    if (!$('#coach').hidden) {   // 가이드: 엔터·→ = 다음, ← = 이전
      if (e.key === 'Enter' || e.code === 'NumpadEnter' || e.key === 'ArrowRight') { const nx = $('#cg-next'); if (nx) { e.preventDefault(); nx.click(); } return; }
      if (e.key === 'ArrowLeft') { e.preventDefault(); if (guideK > 0) { guideK--; drawGuide(); } return; }
      if (e.key === 'Escape') { e.preventDefault(); if (guideK < GUIDE.length - 1) { guideK = GUIDE.length - 1; drawGuide(); } return; }   // Esc = 마지막 단계(잠깐, 멈춤!)로
    }
    if (!$('#ov-article').hidden && (e.key === 'Escape' || e.code === 'Space')) { e.preventDefault(); closeArticle(); return; }   // 기사 창: Esc·스페이스 = 닫기
    if (e.key === 'Escape' && $('#scr-game').classList.contains('on')) {   // 게임 중 Esc: 설정(PAUSE) 메뉴 열기 / 다시 Esc면 게임으로
      e.preventDefault();
      if (!$('#ov-quit').hidden) { $('#quit-no').click(); return; }          // 종료 확인 창 → PAUSE 메뉴로
      if (!$('#ov-menu').hidden) { $('#menu-resume').click(); return; }      // PAUSE 메뉴 → 게임으로
      if ($('#ov-pause').hidden && $('#ov-small').hidden) $('#btn-menu').click();   // 멈춤·돈 계획·결산 창이 떠 있을 때는 열지 않음
      return;
    }
    if (e.code === 'Space' && $('#scr-game').classList.contains('on') && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) {
      e.preventDefault();
      if (!$('#ov-menu').hidden) { $('#menu-resume').click(); return; }   // PAUSE 메뉴가 떠 있으면 스페이스바 = 계속하기
      if (!$('#ov-quit').hidden) return;                                   // 종료 확인 창에서는 아무것도 안 함
      toggleTime();
    }
  });
}
const GTAB_OUT = 22;   // 그래프 탭이 게임 화면 바깥으로 나오는 폭
function fit() {
  // 게임 화면(1280×820)은 그대로. 왼쪽 그래프 탭(바깥 22px) 자리가 없을 때만 그만큼 작게
  const st = $('#stage'), W = window.innerWidth, H = window.innerHeight;
  if (st.dataset.scenario === 'S1') {
    if (document.querySelector('#scr-game.on, #scr-result.on, #scr-principle.on')) {
      // S1 게임·결과·원칙 화면: 창 크기에 꽉 차게. 배율은 1280×820이 들어가는 만큼, 남는 방향은 화면 자체를 넓혀서 배경·창이 채움
      const scale = Math.min(W / 1280, H / 820, 2);
      st.style.width = W / scale + 'px'; st.style.height = H / scale + 'px';
      st.style.transformOrigin = 'top left'; st.style.transform = `scale(${scale})`; st.style.margin = '0';
      if (st._fitK !== scale) { st._fitK = scale; requestAnimationFrame(() => { if (G && $('#scr-game').classList.contains('on')) renderGraph(); }); }
      return;
    }
    const scale = Math.min(W / 1280, H / 820, 1);
    st.style.width = ''; st.style.height = '';
    st.style.transformOrigin = 'top left';
    st.style.transform = `scale(${scale})`;
    st.style.margin = `${(H - 820 * scale) / 2}px 0 0 ${(W - 1280 * scale) / 2}px`;
    return;
  }
  if (st.dataset.scenario === 'S3') {   // S3: 창 크기에 꽉 차게 (HTML과 같은 규칙)
    st.style.width = W + 'px'; st.style.height = H + 'px'; st.style.transform = 'none'; st.style.margin = '0';
    s3Fit(W, H);
    if (st._fitW !== W + 'x' + H) { st._fitW = W + 'x' + H; requestAnimationFrame(() => { if (G && $('#scr-game').classList.contains('on')) renderGraph(); }); }
    return;
  }
  st.style.width = ''; st.style.height = '';
  const k = Math.min(W / (1280 + GTAB_OUT), H / 820);
  st.style.transformOrigin = 'top left';                                   // 화면이 1280보다 좁아도 가운데에 오고 잘리지 않게
  st.style.margin = `0 0 0 ${Math.max(GTAB_OUT * k, (W - 1280 * k) / 2)}px`;   // 가능하면 가운데, 모자라면 탭 자리만큼만 오른쪽으로
  st.style.transform = `scale(${k})`;
}
// Safari의 제스처와 트랙패드 확대는 시나리오 진입 전까지만 제한한다.
function guardPinch(e) {
  if (!document.documentElement.classList.contains('allow-zoom')) e.preventDefault();
}
for (const event of ['gesturestart', 'gesturechange']) document.addEventListener(event, guardPinch, { passive: false });
document.addEventListener('touchmove', e => { if (e.touches.length > 1) guardPinch(e); }, { passive: false });
document.addEventListener('wheel', e => { if (e.ctrlKey) guardPinch(e); }, { passive: false });

function show(id) {
  document.documentElement.classList.toggle('allow-zoom', !guideOnly && id !== 'scr-title' && id !== 'scr-option');
  const themedSc = !guideOnly && G && (G.sc === 'S1' || G.sc === 'S3') && ['scr-game', 'scr-result', 'scr-principle', 'scr-check'].includes(id) ? G.sc : null;
  if (themedSc) $('#stage').dataset.scenario = themedSc;
  else delete $('#stage').dataset.scenario;
  if (id === 'scr-game') { if (themedSc === 'S3') s3Mount(); else s3Unmount(); }
  ['scr-result', 'scr-principle', 'scr-check'].forEach(x => $('#' + x).classList.toggle('s3-end-page', themedSc === 'S3'));
  $('#result').className = themedSc === 'S3' ? 's3-end-content' : 'result'; $('#check').className = themedSc === 'S3' ? 's3-end-content' : 'result'; $('#principle').className = themedSc === 'S3' ? 's3-end-content' : 'principle';
  $$('.screen').forEach(s => s.classList.toggle('on', s.id === id));
  fit();
}

function bindTitle() {
  $$('[data-go]').forEach(b => b.onclick = () => {
    const go = b.dataset.go;
    if (go === 'start') show('scr-option');          // START → 시나리오·모드 고르기 → 시작
    else if (go === 'play') startGame(false);
    else if (go === 'guide') startGame(true);
    else if (go === 'option') show('scr-option');
    else if (go === 'title') show('scr-title');
  });
  segBind('#opt-sc', v => { opt.sc = v; });
  segBind('#opt-mode', v => {
    opt.mode = v;
    $('#opt-hint').textContent = v === 'fast' && !store.get('played') ? '빠른 모드는 두 번째 플레이에서 추천해요.' : '';
  });
}
function segBind(sel, fn) {
  $$(sel + ' button').forEach(b => b.onclick = () => { if (b.disabled) return; $$(sel + ' button').forEach(x => x.classList.toggle('on', x === b)); fn(b.dataset.v); });
}

/* ---------- 새로고침해도 이어 하기: 게임 상태를 브라우저에 저장 ---------- */
const SAVE_KEY = 'save', SAVE_VER = 1;
const G_KEYS = ['i', 'mode', 'principle', 'invested', 'flows', 'history', 'log', 'notices', 'firstWarn', 'forced', 'riskMonthly', 'mixMonthly', 'pauseRecords', 'pendingMaturity', 'plan', 'valMonthly', 'flowMonthly'];
let saveSig = '';
function saveGame(done) {
  if (!G) return;
  const g = {}; G_KEYS.forEach(k => { g[k] = G[k]; });
  g.s = Object.assign({}, G.s, { cash: G.s.cash }); g.cumFlow = G.cumFlow;
  store.set(SAVE_KEY, { v: SAVE_VER, sc: G.sc, done: !!done, g, ui: { feedItems, s3Chat, newsMain, newsMore, newsSide, graphMode, principle, opt } });
}
function clearSave() { saveSig = ''; try { localStorage.removeItem(SAVE_KEY); } catch (e) { } }
// 창(멈춤·계획·결산·카드 창·가이드)이 하나도 없는 '안전한 때'에만, 바뀐 게 있으면 저장. 창이 떠 있을 때 새로고침하면 그 직전 상태로 돌아가 같은 창이 다시 뜸
function autoSave() {
  if (!G || queue.length || drawer || !$('#ov-pause').hidden || !$('#ov-small').hidden || !$('#coach').hidden) return;
  const sig = [G.sc, G.i, G.log.length, G.plan.sav, G.plan.fund, G.pauseRecords.length, graphMode, G.mode].join('|');
  if (sig !== saveSig) { saveSig = sig; saveGame(false); }
}
function askResume(sv) {
  if (!sv || sv.v !== SAVE_VER || !DATA.months[sv.sc]) { if (sv) clearSave(); return; }
  $('#resume-h').textContent = sv.done ? '지난 결과 화면이 남아 있어요' : '하던 시뮬레이션이 있어요';
  $('#resume-t').innerHTML = sv.done ? '지난번 결과 화면을 다시 볼까요?<br>새로 시작하면 지난 기록은 지워져요.' : '지난번에 멈춘 곳에서 이어서 할까요?<br>새로 시작하면 지난 기록은 지워져요.';
  $('#ov-resume').hidden = false;
  $('#resume-go').onclick = () => { $('#ov-resume').hidden = true; restoreGame(sv); };
  $('#resume-new').onclick = () => { $('#ov-resume').hidden = true; clearSave(); };
}
function restoreGame(sv, resultWindow = false) {
  if (!sv || sv.v !== SAVE_VER || !DATA.months[sv.sc]) return false;
  try {
    const u = sv.ui; principle = u.principle; Object.assign(opt, u.opt || {});
    const g = new Game(DATA, sv.sc, { mode: sv.g.mode, principle });
    G_KEYS.forEach(k => { if (k in sv.g) g[k] = sv.g[k]; });
    const cash = sv.g.s.cash; Object.keys(sv.g.s).forEach(k => { if (k !== 'cash') g.s[k] = sv.g.s[k]; });
    g.s.cash = cash; g.cumFlow = sv.g.cumFlow || {};   // 현금 넣을 때 쌓인 기록은 저장해 둔 것으로 되돌림
    G = g;
    if (sv.done) { finish(false, !resultWindow); return true; }
    feedItems = u.feedItems || []; s3Chat = u.s3Chat || feedItems.slice().reverse(); newsMain = u.newsMain; newsMore = u.newsMore || []; newsSide = u.newsSide || []; feedSig = ''; toastQ = []; drawer = null; queue = []; userStop = false; graphMode = u.graphMode || 'me';
    guideOnly = false; s1ClicksOn = G.i > 0;   // 이어 하기: 이미 첫 계획을 지난 판이면 클릭음 켬
    $('#drawer').hidden = true; $('#dock-cards').hidden = false;
    ['#ov-pause', '#ov-menu', '#ov-small', '#ov-quit'].forEach(x => $(x).hidden = true);
    show('scr-game');
    $('#tl-cells').innerHTML = Array.from({ length: 10 }, () => '<span></span>').join('');
    bindGame(); render(); syncTimeUI();
    saveSig = [G.sc, G.i, G.log.length, G.plan.sav, G.plan.fund, G.pauseRecords.length, graphMode, G.mode].join('|');
    run();
    return true;
  } catch (e) { console.warn('저장된 게임을 불러오지 못했어요', e); clearSave(); return false; }
}

let guideOnly = false;
function startGame(forceGuide) {
  clearSave(); s1ClicksOn = false;
  guideOnly = !!forceGuide;
  const sc = forcedSc || (opt.sc === 'random' ? OPEN_SC[Math.floor(Math.random() * OPEN_SC.length)] : opt.sc);   // 한 판 더는 forcedSc
  forcedSc = null;
  G = new Game(DATA, sc, { mode: opt.mode, principle });
  feedItems = []; s3Chat = []; newsMain = null; newsMore = []; newsSide = []; feedSig = ''; toastQ = []; drawer = null; queue = []; userStop = false;
  $('#drawer').hidden = true; $('#dock-cards').hidden = false;
  ['#ov-pause', '#ov-menu', '#ov-small', '#ov-quit'].forEach(s => $(s).hidden = true);
  show('scr-game');
  $('#tl-cells').innerHTML = Array.from({ length: 10 }, () => '<span></span>').join('');
  bindGame();
  step(true);
  if (forceGuide || !store.get('guided')) openGuide(); else { nextInQueue(); run(); }
}

/* ---------- 시간 ---------- */
function blocked() { return userStop || queue.length || !$('#ov-article').hidden || !$('#ov-pause').hidden || !$('#ov-menu').hidden || !$('#ov-quit').hidden || !$('#ov-small').hidden || !$('#coach').hidden || drawer; }
let elapsed = 0, lastT = 0;
function run() { running = true; elapsed = 0; lastT = performance.now(); clearInterval(timer); timer = setInterval(loop, 50); }
function loop() {                    // 멈춘 동안은 시간이 쌓이지 않음 → 다시 가면 남은 시간부터
  const now = performance.now(), dt = now - lastT; lastT = now;
  if (!running) return;
  const b = blocked();
  $('#g-timeline').classList.toggle('stopped', !!b);
  syncTimeUI();
  autoSave();
  if (b) return;
  elapsed += dt;
  if (elapsed >= SPEED[G.mode]) { elapsed = 0; if (G.done) { finish(true); return; } step(); }
  drawFill();
}
function drawFill() {               // 지금 칸이 한 단계(3초) 동안 조금씩 차오름
  if (s3On()) return s3Progress();
  const st = G.step, f = $('#tl-fill'); if (!f) return;
  const part = Math.min(1, elapsed / SPEED[G.mode]);
  const inMonth = st.nw ? (st.w - 1 + part) / st.nw : part;
  f.style.width = ((st.mi % 12 + inMonth) / 12 * 100).toFixed(2) + '%';
}
// 사고팔기 창(노란 창)을 연 동안도 '일시정지'와 같게 보임: ▶ 버튼 + '· 시간 멈춤'
function cardOpen() { return !!(drawer && drawer.host === '#drawer') || !$('#ov-article').hidden; }   // 기사 창도 '시간 멈춤'으로 보임
function syncTimeUI() {
  const st = userStop || cardOpen();
  if (s3On()) s3Clock(st); else $('#btn-time').textContent = st ? '▶' : 'Ⅱ';
  $('#btn-time').classList.toggle('on', st);
  $('#tl-now').classList.toggle('stop', st);
}
function toggleTime() {
  if (userStop || cardOpen()) { userStop = false; if (!$('#ov-article').hidden) closeArticle(); if (cardOpen()) closeDrawer(); }   // ▶(또는 스페이스바): 창을 닫고 다시 흐름
  else userStop = true;
  syncTimeUI();
  // 가이드 중에는 시간은 실제로 흐르지 않지만, Ⅱ/▶ 연습이 되게 회색빛은 일시정지 상태만 따름
  $('#g-timeline').classList.toggle('stopped', !$('#coach').hidden ? userStop : !!blocked());
}

function step(first) {
  G.advance();
  const news = G.newsNow();
  absorbNews(news);
  const h = G.history[G.history.length - 1];
  const hn = news.find(e => e.type === 'news'); h.news = hn ? hn.text : null;
  render();
  const st = G.step;
  if (G.pendingMaturity.length) queue.push(openMature);
  const xpMaturity = t => ((G.sc === 'S1' && !guideOnly) || s3On()) && /^[^\n]+ 만기!/.test(t);
  const isS1ForcedSale = t => G.sc === 'S1' && t.includes('(반대매매)');
  for (const notice of G.notices) {
    if (xpMaturity(notice)) queue.push(() => openS1MaturityNotice(notice));
    else if (isS1ForcedSale(notice)) {
      queue.push(() => openS1Notice('반대매매', notice));
    }
  }
  if (st.first && st.mi % 12 === 0) queue.push(st.mi ? openYearEnd : openPlan);   // 2년차부터: 작년 결산 → 올해 돈 계획
  if (st.pause) {   // 하락 멈춤: 그 주의 실제 하락 보도가 있으면 그 뉴스를, 없으면 '최고점보다 −X%'
    const dn = st.pause.kind === 'drop' && news.find(e => e.drop);
    h.news = dn ? dn.text : pauseHeadline(st.pause); queue.push(() => openPause(st.pause));
  }
  G.notices.filter(t => !xpMaturity(t) && !isS1ForcedSale(t)).forEach(toast);   // 창(결산·계획·멈춤)이 있으면 다 닫은 뒤에 뜸
  if (!first) nextInQueue();
}
function pauseHeadline(p) {
  if (p.kind === 'drop') {
    const pct = (G.kospi / p.peak - 1) * 100, idx = G.step.ym < '2005-11' ? '종합주가지수' : '코스피';
    const ev = G.newsNow().find(e => e.type === 'news');
    return `${idx}가 최고점보다 ${Math.abs(pct).toFixed(1)}% 내려왔어요` + (ev ? ` · ${ev.text}` : '');
  }
  const ev = G.eventById(p.event); return ev ? ev.text : '';
}
function nextInQueue() {
  if (!$('#ov-small').hidden || !$('#ov-pause').hidden || !$('#coach').hidden) return;
  const fn = queue.shift(); if (fn) fn();
}
function doneModal() { setTimeout(() => { nextInQueue(); }, 0); }

/* ---------- 뉴스·피드 ---------- */
function absorbNews(list) {
  const st = G.step; let gotPost = false;
  if (st.first) { newsMore = []; newsSide = []; }
  list.forEach(e => {
    if (e.type === 'news') { if (newsMain && newsMain.date.slice(0, 7) === e.date.slice(0, 7)) newsMore.unshift(newsMain); newsMain = e; }   // 같은 달 뉴스만 아래에
    else if (e.type === 'disclosure' || e.type === 'alert') newsSide.unshift(e);
    else if (e.type === 'friend' || e.type === 'rumor') { feedItems.unshift(e); if (G.sc === 'S3') s3Chat.push(e); gotPost = true; }
  });
  if (gotPost && G.sc === 'S1' && !guideOnly) playS1Bell();
  if (gotPost && s3On()) S3_SND.play('message');
  newsMore = newsMore.slice(0, 2); newsSide = newsSide.slice(0, 2); feedItems = feedItems.slice(0, 8);
}
function friendName(by) { const f = G.friends[by]; return f ? f.name : ''; }
function friendEmoji(by) { const f = G.friends[by]; return f ? f.emoji : '🙂'; }
// 주변의 이야기: S1 PC통신 화면, S3 단톡방, 그 밖은 말풍선. 오래된 것 위, 새것 아래
const PC_SRC = { board: '게시판', comment: '댓글' };
function feedHTML(items) {
  const L = items.slice().reverse(), sc = G.sc;
  if (sc === 'S1' && !guideOnly) return s1FeedRows(items);
  if (sc === 'S1') return `<div class="pc-log">${L.map(e => `<div class="pc-l"><span class="pc-s">[${PC_SRC[e.kind] || '쪽지'}]</span> <span class="pc-w">${esc(friendName(e.by))}&gt;</span> ${esc(e.text)}</div>`).join('')}<div class="pc-l pc-cur">_</div></div>`;
  if (sc === 'S3' && !guideOnly) return s3RenderFeed(items);
  if (sc === 'S3') return `<div class="kt">${L.map(e => `<div class="kt-m"><span class="kt-a">${friendEmoji(e.by)}</span><div class="kt-c"><div class="kt-n">${esc(friendName(e.by))}</div><div class="kt-r"><div class="kt-b">${esc(e.text)}</div><span class="kt-t">${+e.date.slice(5, 7)}/${+e.date.slice(8, 10)}</span></div></div></div>`).join('')}</div>`;
  return items.map(bubble).join('');
}
function bubble(e) { return `<div class="bubble"><div class="who">${esc(friendName(e.by))}</div>${esc(e.text)}</div>`; }
function newsLine(e) {
  if (e.type === 'disclosure') return `<div class="line"><span class="tag">공시</span><span>${esc(e.text)}</span></div>`;
  if (e.type === 'alert') return `<div class="line"><span class="tag alert">경보</span><span>${esc(e.text)}</span></div>`;
  return `<div class="line sub"><span>${esc(e.text)}</span></div>`;
}

// 오늘의 뉴스 칸(높이 고정)에 글이 넘칠 때만 글자를 한 단계씩 줄여 스크롤 없이 다 보이게
const NEWS_FIT = [[20, 14, 10, 6], [18, 13, 8, 5], [17, 12.5, 7, 4], [16, 12, 6, 3], [15, 11.5, 5, 2]];   // 헤드라인 · 아래 줄 · 칸 간격 · 줄 간격(px)
function fitNews() {
  if (s3On()) return;
  const box = $('#g-news'), more = $('#news-more');
  let k = 0;
  const apply = i => { const [h, l, g, lg] = NEWS_FIT[i]; box.style.setProperty('--nh', h + 'px'); box.style.setProperty('--nl', l + 'px'); box.style.setProperty('--ng', g + 'px'); box.style.setProperty('--nlg', lg + 'px'); };
  apply(0);
  while (more.scrollHeight > more.clientHeight + 1 && k < NEWS_FIT.length - 1) apply(++k);
  box.classList.toggle('fit', k > 0);
}
/* ---------- 그리기 ---------- */
function render() {
  const st = G.step, m = G.month, v = G.values();
  G.history[G.history.length - 1].total = v.total;
  const yr = Math.floor(st.mi / 12);
  if (s3On()) s3RenderTime();
  else {
    $$('#tl-cells span').forEach((c, k) => { c.className = k < yr ? 'done' : k === yr ? 'now' : ''; c.innerHTML = k === yr ? '<i id="tl-fill"></i>' : ''; });
    drawFill();
    $('#tl-now').textContent = G.label();
  }
  $('#m-total').textContent = won(v.total);
  $('#m-cash').textContent = won(v.cash);
  $('#m-sal').textContent = st.mi === 0 ? '다음 달부터' : '+' + won(m.salary);
  $('#m-liv').textContent = st.mi === 0 ? '다음 달부터' : '−' + won(m.living);
  // 투자 손익: 지난 칸보다 (월급·생활비 빼고) 늘거나 준 돈
  const H = G.history, a = H[H.length - 1], b = H[H.length - 2];
  const pl = b ? (a.total - a.invested) - (b.total - b.invested) : 0;
  $('#m-pl-l').textContent = st.w ? '지난주 투자 손익' : '지난달 투자 손익';
  $('#m-pl').textContent = (pl >= 0 ? '+' : '−') + won(Math.abs(pl));
  $('#m-pl').className = pl > 0 ? 'up' : pl < 0 ? 'down' : '';
  if (s3On()) s3RenderTop();
  $('#news-open').hidden = !(newsMain && newsMain.body); $('#news-open').onclick = () => openArticle(newsMain);
  if (s3On()) s3RenderNews(newsMain, newsMore, newsSide);
  else {
  $('#news-main').innerHTML = newsMain ? esc(newsMain.text) : '<span class="mut" style="font-size:15px">아직 큰 소식이 없어요</span>';
  $('#news-more').innerHTML = newsMore.map(newsLine).join('') + newsSide.map(newsLine).join('');
  }
  if (s3On()) { }
  else if (G.sc === 'S1' && !guideOnly) renderS1NewsText(newsMain);
  else fitNews();
  // 주변의 이야기: 새 글이 왔을 때만 다시 그리고 맨 아래로. 그 밖에는 스크롤 위치 그대로
  const fd = $('#feed'), sig = G.sc + '|' + (s3On() ? s3Chat : feedItems).map(e => e.id || e.date + e.text).join('|');
  if (sig !== feedSig) {
    feedSig = sig;
    fd.className = 'feed-list sc-' + G.sc;
    fd.innerHTML = s3On() ? (s3Chat.length ? s3RenderFeed(s3Chat) : '<div class="empty">조용한 하루예요.</div>') : feedItems.length ? feedHTML(feedItems) : '<div class="empty">조용한 하루예요.</div>';
    if (s3On()) fd.className = '';
    fd.scrollTop = G.sc === 'S2' ? 0 : fd.scrollHeight;
  }
  renderMix(); renderGraph(); renderDock();
}
const S1_MIX = { '주식': ['주식', '#316ac5'], '예금': ['예금', '#9dbcf0'], '적금': ['적금', '#64a33b'], '현금': ['현금', '#b8b5a6'], '채권': ['채권', '#65a59c'], '지수 투자': ['지수 투자', '#9e8abb'], '금': ['금', '#e7bc47'], '빚투·레버리지': ['레버리지 및 빚투', '#b96c5c'] };
const S1_STOCK_MIX = ['#316ac5', '#e7bc47', '#aaa0bf', '#64a33b', '#b96c5c'];
function renderMixS1() {
  const title = $('#g-mix strong'), stk = typeof graphMode !== 'undefined' && graphMode === 'stk';
  let items = [];
  if (stk) {
    title.textContent = '현재 주식 구성';
    items = G.stockNames.map((n, k) => ({ n, v: (G.s.stocks[n].n + G.s.margin[n].n) * (G.px(n) || 0), c: S1_STOCK_MIX[k % 5] })).filter(o => o.v > 0);
  } else {
    title.textContent = '현재 자산 구성';
    items = Object.entries(G.mix()).filter(([, x]) => x > 0.5).map(([k, x]) => ({ n: (S1_MIX[k] || [k])[0], v: x, c: (S1_MIX[k] || [0, '#b8b5a6'])[1] }));
  }
  const tot = items.reduce((a, o) => a + o.v, 0);
  if (!tot) { $('#mixbar').innerHTML = '<span style="flex:1"></span>'; $('#mixlg').innerHTML = '<span class="mut">' + (stk ? '가진 주식이 없어요' : '아직 자산이 없어요') + '</span>'; return; }
  $('#mixbar').innerHTML = items.map(o => `<span style="flex:${o.v};background:${o.c}"></span>`).join('');
  $('#mixlg').innerHTML = items.map(o => `<span><i style="background:${o.c}"></i>${o.n} ${Math.round(o.v / tot * 100)}%</span>`).join('');
}
function renderMix() {
  if (s3On()) return s3RenderMix();
  if (G.sc === 'S1') return renderMixS1();
  const title = $('#g-mix strong');
  if (typeof graphMode !== 'undefined' && graphMode === 'stk') {   // 주식차트를 켜 둔 동안: 가진 주식(빚투로 산 것 포함)을 종목별 평가액 비율로
    title.textContent = '현재 주식 구성';
    const s = G.s, val = G.stockNames.map((n, k) => ({ n, k, v: (s.stocks[n].n + s.margin[n].n) * (G.px(n) || 0) })).filter(o => o.v > 0);
    const tot = val.reduce((a, o) => a + o.v, 0);
    if (!tot) { $('#mixbar').innerHTML = '<span style="flex:1;background:#eef1f5"></span>'; $('#mixlg').innerHTML = '<span class="mut">가진 주식이 없어요</span>'; return; }
    $('#mixbar').innerHTML = val.map(o => `<span style="flex:${o.v};background:${STOCK_COL[o.k]}"></span>`).join('');
    $('#mixlg').innerHTML = val.map(o => `<span><i style="background:${STOCK_COL[o.k]}"></i>${o.n} ${Math.round(o.v / tot * 100)}%</span>`).join('');
    return;
  }
  title.textContent = '현재 자산 구성';
  const mx = G.mix(); const tot = Object.values(mx).reduce((a, x) => a + Math.max(x, 0), 0) || 1;
  const parts = Object.entries(mx).filter(([, x]) => x > 0.5);
  $('#mixbar').innerHTML = parts.map(([k, x]) => `<span style="flex:${x};background:${MIX_COLOR[k]}"></span>`).join('');
  $('#mixlg').innerHTML = parts.map(([k, x]) => `<span><i style="background:${MIX_COLOR[k]}"></i>${k} ${Math.round(x / tot * 100)}%</span>`).join('');
}
function hx(h) { return h.mi + (h.nw ? h.w / h.nw : 1); }
let graphMode = 'me';
const GMODES = ['me', 'idx', 'stk', 'gold'];
const STOCK_COL = ['#1f2328', '#2a5bd7', '#d33', '#2f9e44', '#8a5a00'];
function idxName() { return G.step && G.step.ym < '2005-11' ? '종합주가지수' : '코스피'; }   // 이름 바뀐 날 2005-11-01
function renderGTabs() {
  const box = $('#gtabs'); if (!box) return;
  if (s3On()) return s3RenderTabs();
  const nm = { me: '내 자산', idx: idxName(), stk: G.sc === 'S1' ? '주식 차트' : '주식차트', gold: '금' };
  box.innerHTML = GMODES.map(m => `<button data-gm="${m}" class="${m === graphMode ? 'on' : ''}">${nm[m]}</button>`).join('');
  box.querySelectorAll('button').forEach(b => b.onclick = () => { graphMode = b.dataset.gm; renderGTabs(); renderGraph(); renderMix(); });
  const g = $('#g-graph'), scr = $('#scr-game');
  box.style.top = (g.getBoundingClientRect().top - scr.getBoundingClientRect().top) / (scr.getBoundingClientRect().height / (scr.offsetHeight || 820)) + 8 + 'px';
}
function graphHead(html) { const h = $('#g-graph .graph-head'); if (h.dataset.m !== graphMode + idxName()) { h.innerHTML = html; h.dataset.m = graphMode + idxName(); } }
function graphTicks(X, X0, X1, VH, span) {
  const lab = mi => `${Math.floor(mi / 12) + 1}년차 ${mi % 12 + 1}월`;
  return [0, Math.floor(span / 2), span - 1].map((mi, k) => `<text x="${k === 0 ? X0 : k === 2 ? X1 : X(mi + 0.5)}" y="${VH - 8}" font-size="12" font-weight="700" text-anchor="${k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}">${lab(mi)}</text>`).join('');
}
// 지수·종목 그래프: 진행한 칸마다 그 칸의 실제 종가(월말, 멈춤 달은 주말)
function renderMarketGraph(svg, H, VW, VH) {
  const X0 = 50, X1 = VW - 110, Y0 = 18, Y1 = VH - 34;
  const span = Math.max(12, Math.ceil(hx(H[H.length - 1])));
  const X = x => X0 + (X1 - X0) * x / span;
  const base = `<line x1="${X0}" y1="${Y1}" x2="${X1}" y2="${Y1}" stroke="#1f2328" stroke-width="3"/>`;
  const tip = $('#graph-tip');
  let hover;
  if (graphMode === 'idx' || graphMode === 'gold') {
    const gold = graphMode === 'gold';
    if (gold) graphHead('<strong>금</strong><span class="lg">— 1g 가격 (국제 금값 × 환율, 그달 평균)</span>');
    else graphHead(`<strong>${idxName()}</strong><span class="lg">— 지수 (그달 마지막 거래일 종가)</span>`);
    const v = H.map(h => gold ? G.months[h.mi].gold_g : G.steps[h.i].px.kospi);
    const LC = gold ? '#b8860b' : '#1d4f91', FC = gold ? '#fbf0c8' : '#e3ecf7', vtxt = x => gold ? won(x) : x.toFixed(2);
    const mx = Math.max(...v) * 1.06, mn = Math.min(...v) * 0.92;
    const Y = x => Y1 - (Y1 - Y0) * (x - mn) / (mx - mn);
    const pts = H.map((h, j) => `${X(hx(h)).toFixed(1)},${Y(v[j]).toFixed(1)}`);
    const step = [50, 100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000].find(st => (mx - mn) / st <= 5) || 20000;
    let gl = ''; for (let g = Math.ceil(mn / step) * step; g < mx; g += step) gl += `<line x1="${X0}" y1="${Y(g)}" x2="${X1}" y2="${Y(g)}" stroke="#dde2e8"/><text x="${X0 - 6}" y="${Y(g) + 4}" font-size="11" text-anchor="end" fill="#6b7480">${fmt(g)}</text>`;
    const last = H[H.length - 1], lv = v[v.length - 1], first = v[0], up = lv >= first;
    svg.innerHTML = gl + `<polygon points="${X(hx(H[0]))},${Y1} ${pts.join(' ')} ${X(hx(last))},${Y1}" fill="${FC}"/>` +
      `<polyline points="${pts.join(' ')}" fill="none" stroke="${LC}" stroke-width="3.5" stroke-linejoin="round"/>` + base +
      `<circle cx="${X(hx(last))}" cy="${Y(lv)}" r="6" fill="${LC}"/><text x="${X(hx(last)) + 10}" y="${Y(lv) + 5}" font-size="14" font-weight="900">${vtxt(lv)}</text>` +
      `<text x="${X(hx(last)) + 10}" y="${Y(lv) + 22}" font-size="12" font-weight="700" fill="${up ? '#d33' : '#2a5bd7'}">처음보다 ${up ? '+' : ''}${Math.round((lv / first - 1) * 100)}%</text>` + graphTicks(X, X0, X1, VH, span);
    hover = j => `<b>${G.label(G.steps[H[j].i])}</b>` + (gold ? `금 1g ${won(v[j])}` : `${G.steps[H[j].i].ym < '2005-11' ? '종합주가지수' : '코스피'} ${v[j].toFixed(2)}`);   // 지수는 그 시점의 이름
  } else {
    graphHead(`<strong>주식차트</strong><span class="lg mut">처음 가격 = ×1</span>`);
    const names = G.stockNames;
    const ser = names.map(n => { let b = null; return H.map(h => { const p = G.steps[h.i].px.stocks[n]; if (!p) return null; if (b === null) b = p; return p / b; }); });
    const all = ser.flat().filter(x => x);
    const lmx = Math.log10(Math.max(1.2, ...all) * 1.25), lmn = Math.log10(Math.min(0.85, ...all) * 0.85);
    const Y = r => Y1 - (Y1 - Y0) * (Math.log10(r) - lmn) / (lmx - lmn);
    const gl = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200].filter(g => Math.log10(g) > lmn && Math.log10(g) < lmx).map(g => `<line x1="${X0}" y1="${Y(g)}" x2="${X1}" y2="${Y(g)}" stroke="${g === 1 ? '#8a94a0' : '#dde2e8'}" ${g === 1 ? 'stroke-dasharray="6 4"' : ''}/><text x="${X0 - 6}" y="${Y(g) + 4}" font-size="11" text-anchor="end" fill="#6b7480">×${g}</text>`).join('');
    let lines = ''; const labs = [];
    const xr = r => r >= 10 ? Math.round(r) : r.toFixed(1);
    names.forEach((n, k) => {
      const pts = H.map((h, j) => ser[k][j] ? `${X(hx(h)).toFixed(1)},${Y(ser[k][j]).toFixed(1)}` : null).filter(Boolean);
      if (!pts.length) return;
      lines += `<polyline points="${pts.join(' ')}" fill="none" stroke="${STOCK_COL[k]}" stroke-width="3" stroke-linejoin="round"/>`;
      const lr = ser[k][ser[k].length - 1]; if (lr) labs.push({ n, y: Y(lr), r: lr, c: STOCK_COL[k] });
    });
    labs.sort((a, b) => a.y - b.y); for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < 16) labs[i].y = labs[i - 1].y + 16;
    const xl = X(hx(H[H.length - 1])) + 8;
    svg.innerHTML = gl + lines + base + labs.map(l => `<text x="${xl}" y="${l.y + 4}" font-size="12" font-weight="900" fill="${l.c}">${l.n} ×${xr(l.r)}</text>`).join('') + graphTicks(X, X0, X1, VH, span);
    hover = j => `<b>${G.label(G.steps[H[j].i])}</b>` + names.map((n, k) => ser[k][j] ? `<span style="color:${STOCK_COL[k]}">${n} ×${xr(ser[k][j])}</span>` : `<span class="mut">${n} 상장 전</span>`).join('<br>');
  }
  svg.style.cursor = '';
  svg.onmousemove = ev => {
    const r = svg.getBoundingClientRect(), sx = (ev.clientX - r.left) / r.width * VW;
    if (sx < X0 - 4 || sx > X(hx(H[H.length - 1])) + 4) { tip.hidden = true; return; }
    let j = 0, bd = 1e9; H.forEach((h, k) => { const d = Math.abs(X(hx(h)) - sx); if (d < bd) { bd = d; j = k; } });
    tip.innerHTML = hover(j); tip.hidden = false;
    tip.style.left = Math.min(X(hx(H[j])) + 12, VW - 200) + 'px'; tip.style.top = '4px';
  };
  svg.onmouseleave = () => { tip.hidden = true; };
}
const S1_LINE = ['#245bbc', '#a17322', '#7b6f94', '#3a733b', '#a17322'];
function s1SkinGraph(svg, VW, VH) {
  let t = svg.innerHTML;
  STOCK_COL.forEach((c, k) => { t = t.split(`stroke="${c}" stroke-width="3" stroke-linejoin`).join(`stroke="${S1_LINE[k]}" stroke-width="2" stroke-linejoin`).split(`fill="${c}">`).join(`fill="${S1_LINE[k]}">`); });
  t = t.replace(/<polygon[^>]*>(<\/polygon>)?/g, '').replace(/r="7" fill="#fff" stroke="#1f2328" stroke-width="3"/g, 'r="4" fill="#fff" stroke="#214982" stroke-width="2"').replace(/r="6" fill="#1f2328"/g, 'r="4" fill="#245bbc"').replace(/stroke="#1f2328" stroke-width="4"/g, 'stroke="#245bbc" stroke-width="2.5"')
    .replace(/stroke="#1f2328" stroke-width="3"/g, 'stroke="#7a7a72" stroke-width="1"').replace(/stroke="#8a94a0" stroke-width="3"/g, 'stroke="#3a733b" stroke-width="1.5"')
    .replace(/stroke="#(c9d1db|dde2e8)"/g, 'stroke="#dddfdf"').replace(/stroke="#1d4f91" stroke-width="3.5"/g, 'stroke="#245bbc" stroke-width="2.5"').replace(/stroke="#b8860b" stroke-width="3.5"/g, 'stroke="#a17322" stroke-width="2.5"')
    .replace(/font-weight="(900|700)"/g, 'font-weight="400"').replace(/fill="#1f2328"/g, 'fill="#245bbc"').replace(/ fill="#(6b7480|4b535d)"/g, ' fill="#323232"');
  svg.innerHTML = '<rect x="0" y="0" width="' + VW + '" height="' + VH + '" fill="#fbfcfd" stroke="#aca899"/>' + t;
}
function renderGraph() {
  if (s3On()) { renderGTabs(); s3Graph(); return; }
  renderGraph0();
  if (G.sc === 'S1') { const svg = $('#graph'); s1SkinGraph(svg, svg.clientWidth || 800, svg.clientHeight || 215); }
}
function renderGraph0() {
  const H = G.history, svg = $('#graph');
  renderGTabs();
  if (graphMode !== 'me') { const VW0 = svg.clientWidth || 800, VH0 = svg.clientHeight || 215; svg.setAttribute('viewBox', `0 0 ${VW0} ${VH0}`); renderMarketGraph(svg, H, VW0, VH0); return; }
  graphHead('<strong>내 자산 흐름</strong><span class="lg">— 총자산</span><span class="lg mut">- - 넣은 돈</span><span class="lg"><i class="l-dot"></i>멈춘 곳</span>');
  const VW = svg.clientWidth || 800, VH = svg.clientHeight || 215;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const X0 = 50, X1 = VW - 90, Y0 = 20, Y1 = VH - 34;
  const span = Math.max(12, Math.ceil(hx(H[H.length - 1])));
  const maxV = Math.max(...H.map(h => Math.max(h.total, h.invested))) * 1.1;
  const X = x => X0 + (X1 - X0) * x / span, Y = v => Y1 - (Y1 - Y0) * v / maxV;
  const pts = H.map(h => `${X(hx(h)).toFixed(1)},${Y(h.total).toFixed(1)}`);
  const inv = H.map(h => `${X(hx(h)).toFixed(1)},${Y(h.invested).toFixed(1)}`);
  const last = H[H.length - 1];
  const grid = [0.33, 0.66, 1].map(f => `<line x1="${X0}" y1="${Y(maxV / 1.1 * f)}" x2="${X1}" y2="${Y(maxV / 1.1 * f)}" stroke="#c9d1db"/>`).join('');
  const area = `<polygon points="${X(hx(H[0]))},${Y1} ${pts.join(' ')} ${X(hx(last))},${Y1}" fill="#fff6cc"/>`;
  const dots = H.filter(h => h.pause).map(h => `<circle cx="${X(hx(h))}" cy="${Y(h.total)}" r="7" fill="#fff" stroke="#1f2328" stroke-width="3"/>`).join('');
  let ly1 = Y(last.total) + 5, ly2 = Y(last.invested) + 5; if (Math.abs(ly1 - ly2) < 22) ly2 = ly1 + 22;
  const lab = mi => `${Math.floor(mi / 12) + 1}년차 ${mi % 12 + 1}월`;
  const ticks = [0, Math.floor(span / 2), span - 1].map((mi, k) => `<text x="${k === 0 ? X0 : k === 2 ? X1 : X(mi + 0.5)}" y="${VH - 8}" font-size="12" font-weight="700" text-anchor="${k === 0 ? 'start' : k === 2 ? 'end' : 'middle'}">${lab(mi)}</text>`).join('');
  svg.innerHTML = grid + area +
    `<polyline points="${inv.join(' ')}" fill="none" stroke="#8a94a0" stroke-width="3" stroke-dasharray="8 5"/>` +
    `<polyline points="${pts.join(' ')}" fill="none" stroke="#1f2328" stroke-width="4" stroke-linejoin="round"/>` +
    `<line x1="${X0}" y1="${Y1}" x2="${X1}" y2="${Y1}" stroke="#1f2328" stroke-width="3"/>` + dots +
    `<circle cx="${X(hx(last))}" cy="${Y(last.total)}" r="6" fill="#1f2328"/>` +
    `<text x="${X(hx(last)) + 10}" y="${ly1}" font-size="13" font-weight="900">총자산</text>` +
    `<text x="${X(hx(last)) + 10}" y="${ly2}" font-size="12" font-weight="700" fill="#4b535d">넣은 돈</text>` + ticks;
  svg.onmousemove = ev => {
    const r = svg.getBoundingClientRect(), sx = (ev.clientX - r.left) / r.width * VW, sy = (ev.clientY - r.top) / r.height * VH;
    let best = null, bd = 1e9;
    H.forEach(h => { if (!h.pause) return; const d = Math.hypot(X(hx(h)) - sx, Y(h.total) - sy); if (d < bd) { bd = d; best = h; } });
    const tip = $('#graph-tip');
    if (!best || bd > 14) { tip.hidden = true; svg.style.cursor = ''; return; }
    svg.style.cursor = 'pointer';
    tip.innerHTML = `<b>${G.label(G.steps[best.i])}</b>${esc(best.news || '')}`;
    tip.hidden = false;
    tip.style.left = Math.min(X(hx(best)) + 12, VW - 270) + 'px';
    tip.style.top = Math.max(Y(best.total) - 56, 0) + 'px';
  };
  svg.onmouseleave = () => { $('#graph-tip').hidden = true; };
}

/* ---------- 자산 카드 ---------- */
function pctTxt(p) { return (p >= 0 ? '▲' : '▼') + Math.abs(p * 100).toFixed(1) + '%'; }
function renderDock() {
  const s = G.s, v = G.values(), m = G.month, pv = G.i > 0 ? G.steps[G.i - 1] : null;
  const S3 = s3On();
  const card = (k, val, sub, cls = '') => S3 ? s3Folder(k, val.replace(/^.* \/ (₩)/, '$1'), sub.replace('인덱스 펀드 · ETF', '인덱스 펀드 / ETF')) : `<button class="acard" data-a="${k}"><b>${k}</b><span class="v">${val}</span><span class="s ${cls}">${sub}</span></button>`;
  const held = G.stockNames.filter(n => s.stocks[n].n);
  let stockSub = `종목 ${G.stockNames.filter(n => G.px(n)).length}개`, stockCls = '';
  if (held.length && pv) {
    const now = held.reduce((a, n) => a + s.stocks[n].n * G.px(n), 0), before = held.reduce((a, n) => a + s.stocks[n].n * (pv.px.stocks[n] || G.px(n)), 0);
    const p = now / before - 1; stockSub = (G.step.w ? '지난주 ' : '이번 달 ') + pctTxt(p); stockCls = p >= 0 ? 'up' : 'down';
  }
  const nStock = held.reduce((a, n) => a + s.stocks[n].n, 0);
  const sav = s.savings.reduce((a, x) => a + x.monthly, 0);
  const loan = G.marginNames.reduce((a, n) => a + s.margin[n].loan, 0);
  $('#dock-cards').innerHTML = [
    card('예금', won(v.dep), `연 ${m.dep}%`),
    card('적금', won(v.sav), sav ? `매달 ${won(sav)}` : `연 ${m.sav}%`),
    card('채권', won(v.bond), `나라채 3년 연 ${m.bond.gov3}%`),
    card('금', `${fmt(s.gold.g)}g / ${won(v.gold)}`, S3 ? `${fmt(s.gold.g)}g | 1g ${won(G.goldPx)}` : `1g ${won(G.goldPx)}`),
    card('주식', `${fmt(nStock)}주 / ${won(v.stock)}`, stockSub, stockCls),
    card('지수 투자', won(v.fund + v.etf + v.lev), G.etfPx ? '인덱스 펀드 · ETF' : '인덱스 펀드'),
    card('빚투', won(v.margin), loan ? `빌린 돈 ${won(loan)}` : `이자 연 ${G.marginRate().toFixed(2)}%`),
  ].join('');
  $$('#dock-cards .acard, #dock-cards .fold').forEach(b => b.onclick = () => openDrawer(b.dataset.a));
}

/* ---------- 서랍 ---------- */
const TABS = { 예금: ['넣기', '빼기'], 적금: ['가입', '해지'], 채권: ['사기', '팔기'], 금: ['사기', '팔기'], 주식: ['사기', '팔기'], '지수 투자': ['사기', '팔기'], 빚투: ['빌려서 사기', '갚기'] };
function reasonSet(asset, tab) {
  if (asset === '예금' || asset === '적금') return tab ? 'cancel' : 'save';
  if (asset === '채권') return tab ? 'bondSell' : 'bondBuy';
  if (asset === '빚투') return tab ? 'marginSell' : 'marginBuy';
  return tab ? 'sell' : 'buy';
}
function openDrawer(asset, tab, host, onDone, title, sw) {
  drawer = { asset, tab: tab || 0, prod: null, qty: 0, reason: -1, memo: '', err: null, host: host || '#drawer', onDone: onDone || null, title, sw: sw || null };
  if (drawer.host === '#drawer') { $('#dock-cards').hidden = true; $('#drawer').hidden = false; }
  drawDrawer(); renderGraph();
}
function closeDrawer() {
  if (!drawer) return;
  if (drawer.host === '#drawer') { $('#drawer').hidden = true; $('#dock-cards').hidden = false; } else $(drawer.host).innerHTML = '';
  drawer = null; render();
}
function errTag(f) { return drawer.err && drawer.err.f === f ? `<span class="err">${esc(drawer.err.m)}</span>` : ''; }
function moneyCol(label) {
  return `<div class="dw-lab">${label}${errTag('qty')}</div><input class="amt" id="dw-amt" inputmode="numeric" value="${drawer.qty ? '₩' + fmt(drawer.qty) : ''}" placeholder="₩0">
  <div class="adds"><button data-add="10000">+1만</button><button data-add="100000">+10만</button><button data-add="500000">+50만</button><button data-add="all">최대</button></div>`;
}
function qtyCol(label, unit) {
  return `<div class="dw-lab">${label}${errTag('qty')}</div><div class="stepper"><button class="b" data-q="-1">−</button><input id="dw-qty" inputmode="numeric" value="${drawer.qty}"><button class="b" data-q="1">+</button><span class="u">${unit}</span><button class="max" data-q="max">최대</button></div>`;
}
function whyCol() {
  const R = REASON_SETS[reasonSet(drawer.asset, drawer.tab)];
  return `<div class="dw-lab">왜?${errTag('why')}</div><div class="why"><button class="b" data-why="-1" aria-label="이전 이유">◀</button><span class="r ${drawer.reason < 0 ? 'none' : ''} ${drawer.reason >= 0 && R[drawer.reason].length > 11 ? 'long' : ''}">${drawer.reason < 0 ? '선택하기' : R[drawer.reason]}</span><button class="b" data-why="1" aria-label="다음 이유">▶</button></div>
  <input class="memo" id="dw-memo" maxlength="40" placeholder="한 줄 메모 (선택)" value="${esc(drawer.memo)}">`;
}
function ymLabel(ym) { const mi = monthsBetween(G.months[0].ym, ym); return `${Math.floor(mi / 12) + 1}년차 ${mi % 12 + 1}월`; }

// 항목 안의 숫자와 단위는 함께 두고, 공간이 부족하면 항목 단위로 줄을 바꾼다.
function s1TradeDetails(rows) {
  return '<div class="dw-info s1-trade-details">' + rows.map(row =>
    '<div>' + row.map(part => '<span>' + esc(part) + '</span>').join('') + '</div>').join('') + '</div>';
}
function drawDrawer() {
  const d = drawer, g = G, s = g.s, m = g.month, A = d.asset, buy = d.tab === 0;
  const s1Drawer = g.sc === 'S1' && !guideOnly && d.host === '#drawer';
  const s1Sale = s1Drawer && !buy;
  const showHoldingsSummary = g.sc !== 'S1';
  let c1 = '', c2 = '', act = '', row = '', warn = '', wkey = 'price';
  d.max = 0; d.span = false;
  if (A === '예금' || A === '적금') {
    const dep = A === '예금', list = dep ? s.deposits : s.savings;
    const byMat = arr => arr.map((x, k) => [x, k]).sort((a, b) => (a[0].maturity < b[0].maturity ? -1 : a[0].maturity > b[0].maturity ? 1 : a[1] - b[1]));
    const holds = byMat(list).map(([x, k]) => `<button class="hold pick ${d.sel === k ? 'on' : ''}" data-pick="${k}">${dep
      ? `${won(x.amt)} · 연 ${x.rate}% · 만기 ${ymLabel(x.maturity)}`
      : `매달 ${won(x.monthly)} · ${x.paid.length}/12회차${x.plan ? ' · 돈 계획' : ''}`}</button>`).join('');
    if (buy) {
      c1 = `<div class="dw-lab">상품</div><div class="pbox">${dep ? '1년 정기예금' : '1년 정기적금'}</div><div class="dw-info">연 ${dep ? m.dep : m.sav}% · ${dep ? '1년 고정' : '12회'}</div>`;
      c2 = moneyCol(dep ? '얼마?' : '매달 얼마?'); act = dep ? '넣기 ▶' : '가입 ▶';
      if (showHoldingsSummary && list.length) row = `<span class="k">가입 중</span><span class="sum">${list.length}개 · ${dep ? `합계 ${won(list.reduce((a, x) => a + x.amt, 0))}` : `매달 합계 ${won(list.reduce((a, x) => a + x.monthly, 0))}`}</span><button class="sum-go" data-totab="1">해지 탭에서 보기 ▶</button>`;
    } else {
      d.span = true;   // 목록은 왼쪽 두 칸을 합쳐서, 많으면 그 안에서 스크롤
      if (d.sel != null && !list[d.sel]) d.sel = null;
      c1 = `<div class="dw-lab">가입 중${list.length ? ` ${list.length}개 · 해지할 것을 골라요` : ''}${errTag('prod')}</div><div class="hgrid">${holds || '<span class="dw-info">가입한 게 없어요</span>'}</div>`;
      row = d.sel != null
        ? `<span class="info">중도 해지하면 ${won(dep ? g.depositCancelValue(d.sel) : g.savingsCancelValue(d.sel))}을 받아요. (약정 이자의 절반, 세금 뺀 값)</span>`
        : `<span class="info">중도 해지하면 약정 이자의 절반만 받아요.</span>`;
      if (list.length) act = '중도 해지 ▶';
    }
  } else if (A === '채권') {
    if (!d.prod || m.bond[d.prod] == null) d.prod = 'gov3';
    const holds = s.bonds.map((x, k) => [x, k]).sort((a, b) => (a[0].maturity < b[0].maturity ? -1 : a[0].maturity > b[0].maturity ? 1 : a[1] - b[1])).map(([b, k]) => `<button class="hold pick ${d.sel === k ? 'on' : ''}" data-pick="${k}">${BOND_TYPES[b.type].name} ${won(b.face)} · 연 ${b.rate}% · 만기 ${ymLabel(b.maturity)}</button>`).join('');
    if (buy) {
      c1 = `<div class="dw-lab">종류${errTag('prod')}</div><div class="chips two">${Object.entries(BOND_TYPES).map(([k, b]) => `<button data-prod="${k}" class="${d.prod === k ? 'on' : ''}" ${m.bond[k] == null ? 'disabled title="2000년 10월부터 있어요"' : ''}>${b.name}<small>${m.bond[k] != null ? '연 ' + m.bond[k] + '%' : '아직 없음'}</small></button>`).join('')}</div><div class="dw-info">산 달 금리로 고정 · 이자 6개월마다</div>`;
      c2 = moneyCol('얼마?'); act = '사기 ▶';
      wkey = d.prod === 'bbb3' ? 'bbb3' : 'bond'; warn = RISK_WARN[wkey];
      if (showHoldingsSummary && s.bonds.length) row = `<span class="k">가진 채권</span><span class="sum">${s.bonds.length}개 · 산 금액 ${won(s.bonds.reduce((a, b) => a + b.face, 0))} · 지금 팔면 ${won(s.bonds.reduce((a, b) => a + g.bondValue(b), 0))}</span><button class="sum-go" data-totab="1">팔기 탭에서 보기 ▶</button>`;
    } else {
      d.span = true;
      if (d.sel != null && !s.bonds[d.sel]) d.sel = null;
      c1 = `<div class="dw-lab">가진 채권${s.bonds.length ? ` ${s.bonds.length}개 · 팔 것을 골라요` : ''}${errTag('prod')}</div><div class="hgrid">${holds || '<span class="dw-info">가진 채권이 없어요</span>'}</div>`;
      row = `<span class="info">${d.sel != null ? `지금 팔면 ${won(g.bondValue(s.bonds[d.sel]))}을 받아요. (지금 시장 금리로 다시 계산한 값)` : '지금 시장 금리로 다시 계산한 값에 팔아요.'}</span><span class="warn">⚠ ${RISK_WARN.bond}</span>`;
      if (s.bonds.length) act = '팔기 ▶';
    }
  } else if (A === '금') {
    const gm = goldMethod(g.step.ym);
    d.max = buy ? g.goldMaxBuy() : s.gold.g;
    c1 = `<div class="dw-lab">상품${errTag('prod')}</div><div class="pbox">${gm.name}</div><div class="dw-info">1g ${won(g.goldPx)} · 보유 ${fmt(s.gold.g)}g${gm.buyFee ? ' · 살 때 금값의 10%를 더 내요' : gm.gainTax ? ' · 팔 때 이익의 15.4% 세금' : ''}</div>`;
    c2 = qtyCol('몇 g?', 'g') + (d.qty ? `<div class="dw-info">${won(d.qty * g.goldPx * (buy ? 1 + gm.buyFee : 1))}</div>` : '');
    act = buy ? '사기 ▶' : '팔기 ▶'; if (buy) warn = RISK_WARN.price;
  } else if (A === '주식' || A === '빚투') {
    const mg = A === '빚투', key = mg ? 'margin' : 'stocks', names = mg ? g.marginNames : g.stockNames, pxOf = n => mg ? g.mpx(n) : g.px(n);
    const list = buy ? names : names.filter(n => s[key][n].n);
    if (!d.prod || !list.includes(d.prod) || !pxOf(d.prod)) d.prod = list.find(n => pxOf(n)) || null;
    const offTip = n => n === MARGIN_ETF && g.etfPx ? '아직 빚투로 살 수 없어요' : '상장 전';
    c1 = `<div class="dw-lab">종목${errTag('prod')}</div><div class="chips">${list.map(n => `<button data-prod="${n}" class="${d.prod === n ? 'on' : ''}" ${pxOf(n) ? '' : `disabled title="${offTip(n)}"`}>${n}</button>`).join('') || '<span class="dw-info">가진 주식이 없어요</span>'}</div>`;
    if (d.prod) {
      const p = pxOf(d.prod), h = s[key][d.prod];
      d.max = buy ? (mg ? g.marginMax(d.prod) : Math.floor(s.cash / p)) : h.n;
      let info = `1주 ${won(p)} · 보유 ${fmt(h.n)}주`;
      if (mg) info += h.loan ? `<br>빌린 돈 ${won(h.loan)} · 담보비율 ${Math.round(g.marginRatio(d.prod) * 100)}% · 이자 연 ${g.marginRate().toFixed(2)}%` : ` · 이자 연 ${g.marginRate().toFixed(2)}%`;
      else if (h.n) info += buy ? ` · 평균단가 ${won(h.cost / h.n)}` : `<br>평균단가 ${won(h.cost / h.n)} · 지금 팔면 ${pctTxt(p / (h.cost / h.n) - 1)}`;
      if (s1Drawer && mg && buy) {
        const rows = [
          [`보유 ${fmt(h.n)}주`, `이자 연 ${g.marginRate().toFixed(2)}%`],
          [`1주 ${won(p)}`, `빌린 돈 ${won(h.loan)}`]
        ];
        if (h.loan) rows.push([`담보비율 ${Math.round(g.marginRatio(d.prod) * 100)}%`]);
        c1 += s1TradeDetails(rows);
      } else if (s1Sale && mg) {
        // marginSell과 같은 거래세·상환액 기준. 이미 현금으로 낸 이자는 제외.
        const equity = p * h.n * (1 - g._mTax(d.prod)) - h.loan;
        c1 += s1TradeDetails([
          [`보유 ${fmt(h.n)}주`, `지금 팔면 ${pctTxt(equity / h.cost - 1)}`],
          [`1주 ${won(p)}`, `빌린 돈 ${won(h.loan)}`],
          [`담보비율 ${Math.round(g.marginRatio(d.prod) * 100)}%`, `이자 연 ${g.marginRate().toFixed(2)}%`]
        ]);
      } else if (s1Sale) {
        const rows = info.split('<br>').map(line => '<div>' + line.split(' · ').map((part, i) =>
          `<span>${i ? '/ ' : ''}${part}</span>`).join(' ') + '</div>');
        c1 += `<div class="dw-info s1-stock-sale-info">${rows.join('')}</div>`;
      } else c1 += `<div class="dw-info">${info}</div>`;
      c2 = qtyCol('몇 주?', '주');
      if (mg && buy) c2 += `<div class="dw-info">내 돈 ${won(d.qty * p * g.marginOwn)} · 빌리는 돈 ${won(d.qty * p * (1 - g.marginOwn))}</div>`;
      else if (d.qty) c2 += `<div class="dw-info">${won(d.qty * p)}${buy || d.prod === MARGIN_ETF ? '' : ' (거래세 0.3% 빠짐)'}</div>`;
    }
    act = buy ? (mg ? '빌려서 사기 ▶' : '사기 ▶') : (mg ? '팔고 갚기 ▶' : '팔기 ▶');
    if (mg) {
      const loans = g.marginNames.filter(n => s.margin[n].n);
      if (showHoldingsSummary && loans.length) row = `<span class="k">빌린 돈</span><span class="sum">${loans.length}종목 · 합계 ${won(loans.reduce((a, n) => a + s.margin[n].loan, 0))} · 가장 낮은 담보비율 ${Math.round(Math.min(...loans.map(n => g.marginRatio(n))) * 100)}%</span>${buy ? '<button class="sum-go" data-totab="1">갚기 탭에서 보기 ▶</button>' : ''}`;
      if (buy) { wkey = 'margin'; warn = RISK_WARN.margin; }
    } else if (buy) warn = RISK_WARN.price;
  } else if (A === '지수 투자') {
    const prods = d.sw ? { fund: '인덱스 펀드', etf: '지수 ETF' } : { fund: '인덱스 펀드', etf: '지수 ETF', lev: '레버리지 ETF' }, avail = { fund: true, etf: !!g.etfPx, lev: !!g.levPx };   // 멈춤 창에서는 레버리지 제외
    if (!d.prod || !avail[d.prod]) d.prod = 'fund';
    c1 = `<div class="dw-lab">종류</div><div class="chips">${Object.entries(prods).map(([k, n]) => `<button data-prod="${k}" class="${d.prod === k ? 'on' : ''}" ${avail[k] ? '' : 'disabled title="아직 상장 전"'}>${n}</button>`).join('')}</div>`;
    if (d.prod === 'fund') {
      if (s1Sale && s.fund.cost > 0) {
        const value = s.fund.units * g.fundPx;
        c1 += s1TradeDetails([
          [`가진 펀드 ${won(value)}`, `지금 팔면 ${pctTxt(value / s.fund.cost - 1)}`],
          [`투자 원금 ${won(s.fund.cost)}`, `보수 연 ${fundFee(g.step.ym)}%`]
        ]);
      } else if (s1Sale) c1 += s1TradeDetails([['가진 펀드 ₩0', `보수 연 ${fundFee(g.step.ym)}%`]]);
      else c1 += `<div class="dw-info">코스피200 지수를 따라가요 · 보수 연 ${fundFee(g.step.ym)}% · 가진 펀드 ${won(s.fund.units * g.fundPx)}</div>`;
      c2 = moneyCol('얼마?');
    } else {
      const p = d.prod === 'lev' ? g.levPx : g.etfPx, h = s[d.prod];
      d.max = buy ? Math.floor(s.cash / p) : h.n;
      const description = d.prod === 'lev' ? '코스피200 하루 움직임의 2배를 따라가요' : '코스피200 지수를 따라가요';
      if (s1Sale && h.n && h.cost > 0) {
        c1 += s1TradeDetails([
          [`보유 ${fmt(h.n)}주`, `지금 팔면 ${pctTxt(p * h.n / h.cost - 1)}`],
          [`1주 ${won(p)}`, `평균단가 ${won(h.cost / h.n)}`]
        ]);
      } else if (s1Sale) c1 += s1TradeDetails([[`보유 ${fmt(h.n)}주`, `1주 ${won(p)}`]]);
      else c1 += `<div class="dw-info">${description} · 1주 ${won(p)} · 보유 ${fmt(h.n)}주</div>`;
      c2 = qtyCol('몇 주?', '주') + (d.qty ? `<div class="dw-info">${won(d.qty * p)}</div>` : '');
    }
    act = buy ? '사기 ▶' : '팔기 ▶';
    if (buy) { wkey = d.prod === 'lev' ? 'margin' : 'price'; warn = RISK_WARN[wkey]; }
  }
  d.wkey = wkey;
  // 창 안의 정보 줄(가격·보유·평균단가, 금리·만기 등)은 가운데점 대신 ' / '로 구분
  [c1, c2, row] = [c1, c2, row].map(x => x.replace(/<div class="dw-info">(.*?)<\/div>/g, (m, t) => {   // 설명 줄이 끊길 땐 덩어리(/ 로 나뉜 것) 단위로만 줄바꿈
    const parts = t.split(' · '); if (parts.length < 2) return m;
    return '<div class="dw-info">' + parts.map((q, i) => `<span class="nb">${q}${i < parts.length - 1 ? ' /' : ''}</span>`).join(' ') + '</div>';
  }).replace(/ · /g, ' / '));
  if (warn && buy && !G.firstWarn[wkey]) row += `<span class="warn">⚠ ${warn}</span>`;
  let topWarn = '';
  if (d.host !== '#drawer') row = '';   // 멈춤 창 안: 아래 줄(가진 것·⚠ 안내) 없이
  const tabs = TABS[A].map((t, k) => `<button data-tab="${k}" class="${k === d.tab ? 'on' : ''}">${t}</button>`).join('');
  const inPause = d.host !== '#drawer';
  if (s3On()) {
    const w = /<span class="warn">([\s\S]*?)<\/span>/.exec(row);
    $(d.host).innerHTML = s3TradeHTML(d, { tabs: TABS[A], span: d.span, c1, c2, why: whyCol(), act, row: row.replace(/<span class="warn">[\s\S]*?<\/span>/g, ''), warn: w ? w[1] : '' });
    bindDrawer($(d.host)); return;
  }
  if (g.sc === 'S1' && !guideOnly && !inPause) {
    const house = $(d.host);
    house.dataset.s1Asset = A;
    house.innerHTML = renderS1TradeWindow(A, tabs, d.span ? [c1, whyCol()] : [c1, c2, whyCol()], act, row);
    bindDrawer(house);
    return;
  }
  $(d.host).innerHTML = `
    <div class="dw-top"><b>${d.title || A}</b>${d.title ? (d.sw ? `<span class="dw-tabs">${d.sw.map(a => `<button data-asset="${a}" class="${a === A ? 'on' : ''}">${a}</button>`).join('')}</span>` : '') : `<span class="dw-tabs">${tabs}</span>`}${topWarn}</div>
    ${inPause ? '' : '<button class="dw-x" aria-label="닫기">✕</button>'}
    <div class="dw-body ${inPause ? 'p' : ''}">${d.span ? `<div class="dw-c span2">${c1}</div>` : `<div class="dw-c">${c1}</div><div class="dw-c">${c2}</div>`}<div class="dw-c">${whyCol()}</div></div>
    ${row ? `<div class="dw-row">${row}</div>` : ''}
    ${act ? `<button class="go ${act.length > 6 ? 'wide' : ''} ${row ? 'up' : ''}" id="dw-go">${act}</button>` : ''}`;
  bindDrawer($(d.host));
}
function bindDrawer(H) {
  const d = drawer, redraw = () => drawDrawer();
  H.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => { d.tab = +b.dataset.tab; d.qty = 0; d.prod = null; d.sel = null; d.hgScroll = 0; d.err = null; d.reason = -1; redraw(); });
  H.querySelectorAll('[data-totab]').forEach(b => b.onclick = () => { d.tab = 1; d.qty = 0; d.prod = null; d.sel = null; d.hgScroll = 0; d.err = null; d.reason = -1; redraw(); });
  H.querySelectorAll('[data-prod]').forEach(b => b.onclick = () => { d.prod = b.dataset.prod; d.qty = 0; d.err = null; redraw(); });
  H.querySelectorAll('[data-asset]').forEach(b => b.onclick = () => { d.asset = b.dataset.asset; d.prod = null; d.qty = 0; d.err = null; d.reason = -1; redraw(); });   // 멈춤 창: 주식 ↔ 지수 투자
  H.querySelectorAll('[data-why]').forEach(b => b.onclick = () => { const k = +b.dataset.why; d.reason = (d.reason + 1 + k + 6) % 6 - 1; if (d.err && d.err.f === 'why') d.err = null; redraw(); });
  const memo = H.querySelector('#dw-memo'); if (memo) memo.oninput = () => { d.memo = memo.value; if (d.err && d.err.f === 'why' && d.memo.trim()) { d.err = null; const e = H.querySelector('.dw-lab .err'); if (e) e.remove(); } };
  const dx = H.querySelector('.dw-x'); if (dx) dx.onclick = () => { const cb = d.onDone; closeDrawer(); if (cb) cb(false); };
  H.querySelectorAll('[data-add]').forEach(b => b.onclick = () => { const a = b.dataset.add; d.qty = a === 'all' ? (d.tab ? Math.ceil(G.s.fund.units * G.fundPx) : Math.floor(G.s.cash / 10000) * 10000) : d.qty + +a; redraw(); });   // 팔 때는 가진 펀드 전부
  const amt = H.querySelector('#dw-amt'); if (amt) { amt.oninput = () => { const dg = amt.value.replace(/[^0-9]/g, ''); amt.value = dg ? '₩' + (+dg).toLocaleString('ko-KR') : ''; d.qty = Math.max(0, Math.floor((+amt.value.replace(/[^0-9]/g, '') || 0) / 10000) * 10000); }; amt.onchange = () => { if (drawer === d) redraw(); }; }
  H.querySelectorAll('[data-q]').forEach(b => b.onclick = () => { const q = b.dataset.q; d.qty = q === 'max' ? d.max : Math.min(Math.max(0, d.qty + +q), d.max); redraw(); });
  const qty = H.querySelector('#dw-qty'); if (qty) { qty.oninput = () => { qty.value = qty.value.replace(/[^0-9]/g, ''); d.qty = Math.min(Math.max(0, +qty.value.replace(/[^0-9]/g, '') || 0), d.max); }; qty.onchange = () => { if (drawer === d) redraw(); }; }
  const hg = H.querySelector('.hgrid'); if (hg) { hg.scrollTop = d.hgScroll || 0; hg.onscroll = () => { d.hgScroll = hg.scrollTop; }; }   // 다시 그려도 스크롤 위치 그대로
  H.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { const k = +b.dataset.pick; d.sel = d.sel === k ? null : k; if (d.err && d.err.f === 'prod') d.err = null; redraw(); });   // 해지·팔 것 고르기 (다시 누르면 취소)
  const go = H.querySelector('#dw-go'); if (go) go.onmousedown = e => { e.preventDefault(); if (G.sc === 'S1') playS1Click(); doTrade(); };   // 입력칸 blur로 다시 그려지기 전에 처리
}
// 이유를 안 골라도 메모를 적었으면 '기타'로 기록 (메모가 곧 이유)
function whyOk(reason, memo) { return reason >= 0 || memo.trim() !== ''; }
function whyNow() { return { reason: drawer.reason < 0 ? '기타' : REASON_SETS[reasonSet(drawer.asset, drawer.tab)][drawer.reason], memo: drawer.memo.trim() }; }
function doTrade() {
  const d = drawer, g = G, buy = d.tab === 0, w = whyNow(), q = d.qty;
  if (!buy && ['예금', '적금', '채권'].includes(d.asset)) {   // 목록에서 고른 것 해지·팔기
    if (d.sel == null) { d.err = { f: 'prod', m: d.asset === '채권' ? '팔 채권을 골라 주세요.' : '해지할 것을 골라 주세요.' }; drawDrawer(); return; }
    if (!whyOk(d.reason, d.memo)) { d.err = { f: 'why', m: '이유를 고르거나 메모를 적어 주세요.' }; drawDrawer(); return; }
    if (d.asset === '예금') g.depositCancel(d.sel, w); else if (d.asset === '적금') g.savingsCancel(d.sel, w); else g.bondSell(d.sel, w);
    finishTrade(); return;
  }
  if (!q) { d.err = { f: 'qty', m: '숫자를 입력해 주세요.' }; drawDrawer(); return; }
  if ((d.asset === '주식' || d.asset === '빚투') && !d.prod) { d.err = { f: 'prod', m: '종목을 골라 주세요.' }; drawDrawer(); return; }
  if (!whyOk(d.reason, d.memo)) { d.err = { f: 'why', m: '이유를 고르거나 메모를 적어 주세요.' }; drawDrawer(); return; }
  let err;
  switch (d.asset) {
    case '예금': err = g.deposit(q, w); break;
    case '적금': err = g.savingsOpen(q, w); break;
    case '채권': err = g.bondBuy(d.prod, q, w); break;
    case '금': err = buy ? g.goldBuy(q, w) : g.goldSell(q, w); break;
    case '주식': err = buy ? g.stockBuy(d.prod, q, w) : g.stockSell(d.prod, q, w); break;
    case '빚투': err = buy ? g.marginBuy(d.prod, q, w) : g.marginSell(d.prod, q, w); break;
    case '지수 투자': err = d.prod === 'fund' ? (buy ? g.fundBuy(q, w) : g.fundSell(q, w)) : (buy ? g.etfBuy(d.prod, q, w) : g.etfSell(d.prod, q, w)); break;
  }
  if (err) { d.err = { f: /금은 그달|상장 전|아직 없는/.test(err) ? 'prod' : 'qty', m: err }; drawDrawer(); return; }
  if (buy && d.wkey) G.firstWarn[d.wkey] = 1;
  finishTrade();
}
function finishTrade() { const cb = drawer.onDone; closeDrawer(); if (cb) cb(true); }

/* ---------- 멈춤 (B2) ---------- */
let pauseCtx = null;
function openPause(p) {
  const g = G, st = g.step;
  pauseCtx = { p, i: g.i, mi: st.mi, riskBefore: g.riskScore(), decision: null, reason: -1, memo: '' };
  let lead, fromIdx;
  if (p.kind === 'drop') {
    const pct = (g.kospi / p.peak - 1) * 100;
    const idx = st.ym < '2005-11' ? '종합주가지수' : '코스피';
    lead = `${idx}가 최고점보다 <span class="inv">${pct < 0 ? '−' : '+'}${Math.abs(pct).toFixed(1)}%</span> 내려왔어요`;
    let pk = st.mi; for (let k = st.mi - 1; k >= 0; k--) if (Math.abs(g.months[k].kospi - p.peak) < 0.01) { pk = k; break; }
    fromIdx = g.history.findIndex(h => h.mi === pk && g.steps[h.i].last);   // 최고점 달이 주 단위로 진행된 달이면 그달 마지막 주(= 월말 종가 = 최고점)부터
    if (fromIdx < 0) fromIdx = g.history.findIndex(h => h.mi >= pk);
  } else {
    const ev = g.eventById(p.event); lead = esc(ev ? ev.text : '');
    fromIdx = g.history.findIndex(h => h.mi >= Math.max(0, st.mi - 12));
  }
  pauseCtx.H = g.history.slice(Math.max(fromIdx, 0));
  pauseCtx.lead = lead;
  drawPause();
  $('#ov-pause').hidden = false;
  playS1PauseCue();
  if (s3On()) S3_SND.play('stop');
}
function drawPause() {
  const g = G, c = pauseCtx, p = c.p, H = c.H;
  const news = g.newsNow();
  const nmain = news.filter(e => e.type === 'news'), nside = news.filter(e => e.type === 'disclosure' || e.type === 'alert');
  const feed = news.filter(e => e.type === 'friend' || e.type === 'rumor');
  const b0 = H[0], now = g.total(), gain = (now - g.invested) - (b0.total - b0.invested), base = Math.max(b0.total, 1);
  const forcedHere = g.forced.some(f => f.i === g.i);
  const head = nmain[0] || newsMain;
  const S = g.s, stocksHeld = g.stockNames.some(n => S.stocks[n].n), idxHeld = S.fund.units > 0 || S.etf.n > 0, risky = stocksHeld || g.marginNames.some(n => S.margin[n].n) || S.fund.units > 0 || S.etf.n || S.lev.n;
  if (s3On()) { $('#pause-box').className = 's3-box'; $('#pause-box').innerHTML = s3PauseHTML(c, { mode: pauseGraphMode(p), kind: p.kind, head, nmain, nside, feed, gain, base, cash: S.cash, rule: principle ? principleLine(2).slice(2) : '', forced: forcedHere, canSome: stocksHeld || idxHeld, canAll: !!risky }); }
  else $('#pause-box').innerHTML = `
    <div class="pm-h"><b>잠깐, 멈춤!</b><span>${g.label()}</span></div>
    <div class="pm-b">
      <div class="pm-lead">${c.lead}</div>
      <div class="pm-r1">
        <div class="pm-graph">${g.sc === 'S1' && !guideOnly ? miniGraphS1(H, pauseGraphMode(p)) : miniGraph(H, pauseGraphMode(p))}</div>
        <div class="pm-news"><span class="l">오늘의 뉴스${head && head.body ? `<button class="nw-open" id="pm-art" title="기사 보기" aria-label="기사 보기">${NW_ICON}</button>` : ''}</span><span class="t">${head ? esc(head.text) : '이번 주에는 큰 소식이 없어요'}</span>${nmain.filter(e => e !== head).map(e => `<span class="d sub">${esc(e.text)}</span>`).join('')}${nside.map(e => `<span class="d"><span class="tag ${e.type === 'alert' ? 'alert' : ''}">${g.sc !== 'S1' && e.type === 'alert' ? '경보' : '공시'}</span>${esc(e.text)}</span>`).join('')}</div>
      </div>
      <div class="pm-r2 ${principle ? '' : 'np'}">
        <div class="pm-box"><span class="l">투자 손익 (${p.kind === 'drop' ? '지수 최고점부터' : '1년 전부터'})</span>${g.sc === 'S1' ? `<span class="v ${gain < 0 ? 'loss' : ''}">${gain >= 0 ? '+' : '−'}${won(Math.abs(gain))} <small>(${pctTxt(gain / base)})</small></span>` : `<span class="v" style="color:${gain >= 0 ? 'var(--up)' : 'var(--down)'}">${pctTxt(gain / base)}</span><span class="s">${gain >= 0 ? '+' : '−'}${won(Math.abs(gain))}</span>`}</div>
        <div class="pm-box"><span class="l">현금</span><span class="v">${won(S.cash)}</span></div>
        ${principle ? `<div class="pm-box y"><span class="l">내 원칙</span><span class="v">"${esc(principleLine(2).slice(2))}"</span></div>` : ''}
        <div class="pm-box f sc-${g.sc}"${g.sc === 'S1' ? ' role="region" tabindex="0" aria-label="주변의 이야기"' : ''}><span class="l">주변의 이야기</span>${feed.length ? (g.sc === 'S2' ? feed.slice().reverse().map(e => `<div class="pm-bub"><b>${esc(friendName(e.by))}</b> ${esc(e.text)}</div>`).join('') : feedHTML(feed.slice().reverse())) : '<span class="s">조용해요</span>'}</div>
      </div>
      ${forcedHere ? '<div class="dw-info" style="color:var(--red);font-size:14px">⚠ 빚투 주식이 담보 부족으로 강제로 팔렸어요.</div>' : ''}
      <div class="pm-acts">
        <button data-pa="hold" class="${c.decision === 'hold' ? 'on' : ''}">그대로</button>
        <button data-pa="some" class="${c.decision === 'some' ? 'on' : ''}" ${stocksHeld || idxHeld ? '' : 'disabled'}>일부 팔기</button>
        <button data-pa="all" class="${c.decision === 'all' ? 'on' : ''}" ${risky ? '' : 'disabled'} title="주식, 빚투, 지수 투자를 모두 팔아요">전부 팔기</button>
        <button data-pa="buy" class="${c.decision === 'buy' ? 'on' : ''}">더 사기</button>
      </div>
      <div id="pextra"><div class="pm-empty">위에서 하나를 고르면 여기에서 이유를 적고 확정해요</div></div>
    </div>`;
  $$('#pause-box [data-pa]').forEach(b => b.onclick = () => pauseAct(b.dataset.pa));
  const pa = $('#pm-art'); if (pa) pa.onclick = () => openArticle(head);
  if (c.decision === 'hold' || c.decision === 'all') drawConfirm();
}
// 멈춤 창 그래프: 멈춘 이유에 맞는 그래프 (내 총자산 대신)
//  하락 멈춤 → 종합주가지수(코스피), 최고점부터 / 종목 사건 → 그 종목 주가, 1년 전부터 / 코스닥 사건 → 코스닥 / 지수·시장 사건 → 종합주가지수(코스피)
function pauseGraphMode(p) {
  if (p.kind === 'drop') return { k: 'kospi', from: '최고점' };
  const ev = G.eventById(p.event) || {};
  if (ev.graph === 'gold') return { k: 'gold', from: '1년 전' };
  if (ev.stock && G.stockNames.includes(ev.stock)) return { k: 'stock', name: ev.stock, from: '1년 전' };
  if (/코스닥/.test(ev.text || '')) return { k: 'kosdaq', from: '1년 전' };
  return { k: 'kospi', from: '1년 전' };
}
function miniGraphS1(H, mode) {
  const idxN = G.step.ym < '2005-11' ? '종합주가지수' : '코스피';
  const val = mode ? (h => { const px = G.steps[h.i].px; return mode.k === 'gold' ? G.months[h.mi].gold_g : mode.k === 'stock' ? (px.stocks || {})[mode.name] : px[mode.k]; }) : (h => h.total);
  H = H.filter(h => { const v = val(h); return v != null && !isNaN(v); });
  const V = H.map(val); if (!V.length) return '';
  const mx = Math.max(...V), mn = Math.min(...V), pad = (mx - mn) * 0.1 || mx * 0.05;
  const X = k => 15 + 530 * k / Math.max(V.length - 1, 1), Y = v => 86 - 76 * (v - mn + pad) / (mx - mn + 2 * pad);
  const n = V.length - 1;
  const title = !mode ? '내 총자산' : mode.k === 'gold' ? '금 1g 가격' : mode.k === 'stock' ? `${mode.name} 주가` : mode.k === 'kosdaq' ? '코스닥' : idxN;
  const f = v => !mode || mode.k === 'stock' || mode.k === 'gold' ? won(v) : v.toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const from = mode && mode.from === '최고점' ? '최고점부터' : '1년 전부터';
  return `<div class="pg-head"><b>${title}</b><strong>${f(V[n])}</strong></div><svg viewBox="0 0 560 100" preserveAspectRatio="none" role="img" aria-label="${title} 시세"><path d="M15 28H545M15 55H545M15 82H545" stroke="#e0e3e6"/><polyline points="${V.map((v, k) => X(k).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}" fill="none" stroke="#275baa" stroke-width="2"/><circle cx="${X(n).toFixed(1)}" cy="${Y(V[n]).toFixed(1)}" r="4" fill="#fff" stroke="#275baa" stroke-width="2"/><text x="15" y="97" fill="#424650">${from}</text></svg>`;
}
function miniGraph(H, mode) {
  const idxName = G.step.ym < '2005-11' ? '종합주가지수' : '코스피';
  const val = mode ? (h => { const px = G.steps[h.i].px; return mode.k === 'gold' ? G.months[h.mi].gold_g : mode.k === 'stock' ? (px.stocks || {})[mode.name] : px[mode.k]; }) : (h => h.total);
  const n0 = H.length; H = H.filter(h => { const v = val(h); return v != null && !isNaN(v); });
  const from = mode && H.length < n0 ? '상장 뒤 첫 값' : mode && mode.from === '1년 전' && H.length && H[0].mi > G.step.mi - 12 ? '1년차 1월' : mode && mode.from;   // 1년 전엔 아직 상장 전이던 종목 / 아직 1년이 안 지났으면 시작 달
  const V = H.map(val);
  const W = 625, Hh = 124, X0 = 12, X1 = W - 14, Y0 = mode ? 32 : 14, Y1 = Hh - 12, TY = 16;
  const mx = Math.max(...V), mn = Math.min(...V), pad = (mx - mn) * 0.1 || mx * 0.05;
  const X = k => X0 + (X1 - X0) * k / Math.max(H.length - 1, 1), Y = v => Y1 - (Y1 - Y0) * (v - mn + pad) / (mx - mn + 2 * pad);
  const pts = V.map((v, k) => `${X(k)},${Y(v)}`).join(' ');
  const title = !mode ? '내 총자산' : mode.k === 'gold' ? '금 1g 가격' : mode.k === 'stock' ? `${mode.name} 주가` : mode.k === 'kosdaq' ? '코스닥' : idxName;
  const n = V.length - 1, col = mode ? '#1f6feb' : '#1f2328';
  const f = v => mode.k === 'stock' || mode.k === 'gold' ? won(v) : v.toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const rise = V.slice(1, Math.max(2, Math.ceil(V.length / 3))).some(v => v > V[0]), sy = rise && Y(V[0]) + 20 <= Hh - 4 ? Y(V[0]) + 20 : Y(V[0]) - 10;   // 처음 값 글자: 선이 올라가면 점 아래, 내려가면 점 위
  const marks = mode ? `<circle cx="${X(0)}" cy="${Y(V[0])}" r="5" fill="${col}"/><text x="${X(0) + 2}" y="${sy}" font-size="12" font-weight="700" fill="#4b535d">${from} ${f(V[0])}</text>` : '';
  return `<svg viewBox="0 0 ${W} ${Hh}"><text x="${mode ? X1 : X0}" y="${TY}" text-anchor="${mode ? 'end' : 'start'}" font-size="12" font-weight="700" fill="#4b535d">${title}${mode ? `<tspan dx="8" font-size="14" font-weight="800" fill="${col}">지금 ${f(V[n])}</tspan>` : ''}</text>${marks}<polyline points="${pts}" fill="none" stroke="${col}" stroke-width="4" stroke-linejoin="round"/><circle cx="${X(n)}" cy="${Y(V[n])}" r="7" fill="#fff" stroke="${col}" stroke-width="3"/></svg>`;
}
function pauseAct(a) {
  const c = pauseCtx;
  if (drawer) { drawer = null; }
  c.decision = a; c.reason = -1; c.err = false;
  drawPause();
  if (a === 'some' || a === 'buy') {
    $('#pextra').innerHTML = s3On() ? '<div id="pdrawer"></div>' : '<div class="drawer" id="pdrawer"></div>';
    const S = G.s, first = a === 'some' && !G.stockNames.some(n => S.stocks[n].n) ? '지수 투자' : '주식';   // 일부 팔기는 가진 쪽부터
    openDrawer(first, a === 'some' ? 1 : 0, '#pdrawer', ok => { if (ok) closePause(); else { c.decision = null; drawPause(); } }, a === 'some' ? '일부 팔기' : '더 사기', ['주식', '지수 투자']);
  }
}
function riskyList() {
  const g = G, s = g.s, out = [];
  g.stockNames.forEach(n => { if (s.stocks[n].n) out.push(`${n} ${fmt(s.stocks[n].n)}주 ${won(s.stocks[n].n * g.px(n))}`); });
  g.marginNames.forEach(n => { if (s.margin[n].n) out.push(`빚투 ${n} ${fmt(s.margin[n].n)}주 (빌린 돈 ${won(s.margin[n].loan)})`); });
  if (s.fund.units > 0) out.push(`인덱스 펀드 ${won(s.fund.units * g.fundPx)}`);
  if (s.etf.n) out.push(`지수 ETF ${fmt(s.etf.n)}주 ${won(s.etf.n * g.etfPx)}`);
  if (s.lev.n) out.push(`레버리지 ETF ${fmt(s.lev.n)}주 ${won(s.lev.n * g.levPx)}`);
  return out;
}
function drawConfirm() {
  const c = pauseCtx, hold = c.decision === 'hold', R = REASON_SETS[hold ? 'hold' : 'sellAll'];
  const list = riskyList();
  const what = hold
    ? `<div class="cf-t">아무것도 팔거나 사지 않고 그대로 가요.</div>`
    : `<div class="cf-t">가진 주식, 빚투, 지수 투자를 지금 가격에 모두 팔아요.</div>
       <div class="dw-lab" style="margin-top:4px">팔 것</div><div class="dw-info">${list.map((t, k) => `<span style="white-space:nowrap">${esc(t)}${k < list.length - 1 ? ' /' : ''}</span>`).join(' ')}</div>`;
  if (s3On()) $('#pextra').innerHTML = s3ConfirmHTML(c, { hold, list, R });
  else $('#pextra').innerHTML = `<div class="drawer">
    <div class="dw-top"><b>${hold ? '그대로 두기' : '전부 팔기'}</b></div>
    <div class="dw-body cf"><div class="dw-c ${hold ? "" : "top"}">${what}</div>
    <div class="dw-c"><div class="dw-lab">왜?${c.err ? '<span class="err">이유를 고르거나 메모를 적어 주세요.</span>' : ''}</div><div class="why"><button class="b" data-w="-1">◀</button><span class="r ${c.reason < 0 ? 'none' : ''} ${c.reason >= 0 && R[c.reason].length > 11 ? 'long' : ''}">${c.reason < 0 ? '선택하기' : R[c.reason]}</span><button class="b" data-w="1">▶</button></div><input class="memo" id="p-memo" maxlength="40" placeholder="한 줄 메모 (선택)" value="${esc(c.memo)}"></div></div>
    <button class="go wide" id="p-ok">${hold ? '그대로 ▶' : '전부 팔기 ▶'}</button></div>`;
  if (!hold && !s3On()) {   // 팔 것이 많아 칸을 넘치면 목록 글자를 한 단계씩 줄임 (창 크기는 고정)
    const box = $('#pextra > .drawer'), info = $('#pextra .dw-info');
    for (const [f, lh] of [[12, 1.5], [11.5, 1.4], [11, 1.35], [10.5, 1.3], [10, 1.25]]) {
      info.style.fontSize = f + 'px'; info.style.lineHeight = lh;
      if (box.scrollHeight <= box.clientHeight + 1) break;
    }
  }
  $$('#pextra [data-w]').forEach(b => b.onclick = () => { const k = +b.dataset.w; c.reason = (c.reason + 1 + k + 6) % 6 - 1; c.err = false; drawConfirm(); });
  if (s3On()) $('#pause-box').classList.add('s3-box');
  $('#p-memo').oninput = e => { c.memo = e.target.value; if (c.err && c.memo.trim()) { c.err = false; const er = $('#pextra .dw-lab .err'); if (er) er.remove(); } };
  $('#p-ok').onclick = () => {
    if (!whyOk(c.reason, c.memo)) { c.err = true; drawConfirm(); return; }
    const w = { reason: c.reason < 0 ? '기타' : R[c.reason], memo: c.memo.trim() };
    if (hold) G.holdDecision(w); else sellAll(w);
    closePause();
  };
}
function sellAll(w) {
  const g = G, s = g.s;
  g.stockNames.forEach(n => { if (s.stocks[n].n) g.stockSell(n, s.stocks[n].n, w); });
  g.marginNames.forEach(n => { if (s.margin[n].n) g.marginSell(n, s.margin[n].n, w); });
  if (s.fund.units > 0) g.fundSell(s.fund.units * g.fundPx, w);
  if (s.etf.n) g.etfSell('etf', s.etf.n, w);
  if (s.lev.n) g.etfSell('lev', s.lev.n, w);
}
function closePause() {
  const c = pauseCtx, g = G;
  g.pauseRecords.push({ i: c.i, mi: c.mi, p: c.p, decision: c.decision, riskBefore: c.riskBefore, riskAfter: g.riskScore(), forced: g.forced.some(f => f.i === c.i), kospi: g.kospi, memo: (g.log.filter(l => l.i === c.i && l.memo).map(l => l.memo)[0]) || c.memo.trim() });
  $('#ov-pause').hidden = true; pauseCtx = null; drawer = null;
  render(); doneModal();
}

/* ---------- 기사 본문 창 ---------- */
const NW_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="6.2" fill="none" stroke="currentColor" stroke-width="2.6"/><line x1="14.6" y1="14.6" x2="20.5" y2="20.5" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';   // 기사 보기 버튼: 돋보기만 (글자 없이, 네모 칸 가운데)
// 실제 기사 내용을 다시 쓴 본문 + 어려운 말 형광펜(마우스를 올리면 풀이). 시나리오마다 그 시절 뉴스 모양.
const PAPER = { S1: '타임슬립일보', S2: '타임슬립 뉴스', S3: '타임슬립 뉴스' };
function articleBody(t) {
  const G2 = DATA.events.glossary || {};
  return esc(t).replace(/\{\{(.+?)\}\}/g, (m, w) => G2[w] ? `<span class="term" tabindex="0" data-tip="${esc(G2[w])}"><i class="hl"></i>${w}<i class="hr"></i></span>` : w);
}
function openArticle(ev) {
  if (!ev || !ev.body) return;
  const g = G, sc = g.sc, when = g.label();
  const H = g.history.slice(-13);
  const mode = ev.graph === 'gold' ? { k: 'gold', from: '1년 전' } : ev.stock && g.stockNames.includes(ev.stock) ? { k: 'stock', name: ev.stock, from: '1년 전' } : { k: 'kospi', from: '1년 전' };
  const span = H.length && H[0].mi > g.step.mi - 12 ? '1년차 1월부터' : '최근 1년';   // 그림만 봐서는 모르는 것(기간, 무엇의 값인지)만 짧게
  const fig = H.length > 1 ? `<figure class="a-fig">${miniGraph(H, mode)}<figcaption>${span} ${mode.k === 'gold' ? '금 1g 가격' : mode.k === 'stock' ? mode.name + ' 주가' : (g.step.ym < '2005-11' ? '종합주가지수' : '코스피')}</figcaption></figure>` : '';
  const body = articleBody(ev.body);
  const head = esc(ev.text);
  const A = $('#art');
  A.className = 'art a-' + sc;
  if (sc === 'S1') { A.classList.add('news-paper'); A.innerHTML = renderS1Newspaper(ev, when, H, mode, span, body); }
  else if (sc === 'S2') A.innerHTML = `<button class="a-x" id="a-x">✕</button>
    <div class="a-top"><b>${PAPER.S2}</b><span>뉴스 홈 &gt; 경제 &gt; 증권</span></div>
    <h2 class="a-h">${head}</h2><div class="a-meta">입력 ${when}</div>${fig}<div class="a-body">${body}</div>`;
  else if (s3On()) { A.className = 's3-box'; A.innerHTML = s3ArticleHTML(ev, when, H, mode, span); s3BindTerms(A); }
  else A.innerHTML = `<div class="a-phone">
    <div class="a-status"><span class="a-clock" id="a-clock">${phoneClock()}</span><span class="a-island"></span><span class="a-ico"><i class="sig"></i><i class="bat"></i></span></div>
    <div class="a-bar"><button class="a-back" id="a-x" title="닫기" aria-label="닫기"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4.5 7.5 12l7.5 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg></button><b>${PAPER.S3}</b><span class="a-more">⋯</span></div>
    <div class="a-scroll"><div class="a-sec">경제</div><h2 class="a-h">${head}</h2><div class="a-meta">${when}</div>${fig}<div class="a-body">${body}</div></div>
    <div class="a-home"></div></div>`;
  $('#a-x').onclick = closeArticle;
  // 풀이 말풍선: 창 밖으로 잘리지 않게 화면 기준(fixed)으로 띄움. 마우스를 올리거나 누르면(터치) 보임
  A.querySelectorAll('.term').forEach(t => {
    t.onmouseenter = t.onfocus = () => showTip(t);
    t.onmouseleave = t.onblur = hideTip;
    t.onclick = e => { e.stopPropagation(); if ($('#art-tip').dataset.for === t.textContent && !$('#art-tip').hidden) hideTip(); else showTip(t); };
  });
  A.onscroll = hideTip; const sc2 = A.querySelector('.a-scroll'); if (sc2) sc2.onscroll = hideTip;
  $('#ov-article').onclick = e => { if (e.target.id === 'ov-article') closeArticle(); };
  clearInterval(clockTimer); clockTimer = sc === 'S3' ? setInterval(() => { const c = $('#a-clock'); if (c) c.textContent = phoneClock(); }, 5000) : null;
  $('#ov-article').hidden = false; playS1PaperSound(true); syncTimeUI();
}
// S3 휴대폰 상태 표시줄 시계: 플레이하는 사람의 지금 시각 (기기 설정이 24시간제면 24시간제)
function phoneClock() {
  const d = new Date(), h24 = (Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions().hourCycle || 'h12').startsWith('h2');
  const h = h24 ? d.getHours() : (d.getHours() % 12 || 12);
  return `${h}:${String(d.getMinutes()).padStart(2, '0')}`;
}
let clockTimer = null;
function closeArticle() {
  if (!$('#ov-article').hidden) playS1PaperSound(false);
  clearInterval(clockTimer); clockTimer = null; hideTip(); $('#ov-article').hidden = true; syncTimeUI();
}
function showTip(t) {
  // 게임 화면(#stage)은 창 크기에 맞춰 scale()로 키우거나 줄임 → 그 안의 position:fixed는 화면이 아니라 #stage 기준이 됨.
  // 그래서 화면 좌표(getBoundingClientRect)를 #stage 안 좌표로 바꿔서 둠 (배율 k로 나눔). 1280 폭에서만 맞던 문제 (12/03)
  const tip = $('#art-tip'), st = $('#stage'), S = st.getBoundingClientRect(), k = S.width / st.offsetWidth || 1, r = t.getBoundingClientRect();
  tip.textContent = t.dataset.tip; tip.dataset.for = t.textContent;
  tip.style.left = '0px'; tip.style.top = '0px'; tip.hidden = false;   // 먼저 왼쪽 위에 두고 재야 줄바꿈이 실제와 같아짐
  const w = tip.offsetWidth, h = tip.offsetHeight;   // #stage 안 크기
  const L = (r.left - S.left) / k, T = (r.top - S.top) / k, B = (r.bottom - S.top) / k, cx = L + r.width / k / 2;
  let x = cx - w / 2; x = Math.max(8, Math.min(x, st.offsetWidth - w - 8));
  let y = T - h - 9, below = false; if (y < 8) { y = B + 9; below = true; }   // 용어 바로 위에, 자리가 없으면 바로 아래에
  tip.classList.toggle('below', below); tip.style.setProperty('--ax', (cx - x) + 'px');   // 꼬리가 용어를 가리키게
  tip.style.left = x + 'px'; tip.style.top = y + 'px';
}
function hideTip() { const tip = $('#art-tip'); if (tip) tip.hidden = true; }

/* ---------- 만기 · 올해 돈 계획 ---------- */
function smallModal(html) { $('#small-box').className = 'sm'; $('#small-box').innerHTML = html; $('#ov-small').hidden = false; }
function closeSmall() { $('#ov-small').hidden = true; render(); doneModal(); }
function showS1Dialog(title, body, actions) {
  smallModal(`<div class="s1-tt"><b>${esc(title)}</b></div>
    <div class="s1-tb">${body}</div><div class="s1-ta">${actions}</div>`);
  const box = $('#small-box');
  box.className = 'toast s1-maturity';
  box.querySelector('button').focus();
  playS1Alert();
}
function openS1MaturityNotice(notice) {
  if (s3On()) { s3MatureNotice(notice); $('#mt-confirm').onclick = closeSmall; return; }
  const end = notice.indexOf('!');
  openS1Notice(notice.slice(0, end + 1), notice.slice(end + 2));
}
function openS1Notice(title, message) {
  showS1Dialog(title, esc(message),
    '<button type="button" class="s1-ok" id="mt-confirm">확인</button>');
  $('#mt-confirm').onclick = closeSmall;
}
function openMature() {
  const g = G, tot = g.pendingMaturity.reduce((a, p) => a + p.amt + p.interest, 0), pr = g.pendingMaturity.reduce((a, p) => a + p.amt, 0);
  if (g.sc === 'S1' && !guideOnly) {
    showS1Dialog('예금 만기!', `원금 ${won(pr)} + 이자 ${won(tot - pr)} (세후) = ${won(tot)}
지금 1년 정기예금 금리는 <b>연 ${g.month.dep}%</b>예요.<br>다시 넣으면 만원 단위만 넣고 나머지는 현금으로 받아요.`,
      '<button type="button" class="s1-ok" id="mt-cash">현금으로 받기</button><button type="button" class="s1-ok" id="mt-renew">다시 1년 예금 ▶</button>');
  } else if (s3On()) {
    s3Dialog('예금 만기', `<p>원금 ${won(pr)} + 이자 ${won(tot - pr)} (세후)</p><p class="s3-cd-sum">${won(tot)}</p><p>지금 1년 정기예금 금리는 연 ${g.month.dep}%예요. 다시 넣으면 만원 단위만 넣고 나머지는 현금으로 받아요.</p>`, [['mt-cash', '현금으로 받기'], ['mt-renew', '다시 1년 예금', true]]);
  } else smallModal(`<div class="sm-h"><b>예금 만기!</b><span>${g.label()}</span></div><div class="sm-b">
    <div class="sm-sum">원금 ${won(pr)} + 이자 ${won(tot - pr)} (세후) = ${won(tot)}</div>
    <div>지금 1년 정기예금 금리는 <b>연 ${g.month.dep}%</b>예요. 다시 넣으면 만원 단위만 넣고 나머지는 현금으로 받아요.</div>
    <div class="sm-acts"><button id="mt-cash">현금으로 받기</button><button class="dark" id="mt-renew">다시 1년 예금 ▶</button></div></div>`);
  $('#mt-cash').onclick = () => { g.settleMaturity(false); closeSmall(); };
  $('#mt-renew').onclick = () => { g.settleMaturity(true); closeSmall(); };
}
let planDraft = null;
function openPlan() {
  const g = G, sur = g.surplus(), cap = Math.floor(sur / 10000) * 10000;
  planDraft = { sav: Math.min(g.plan.sav, cap), fund: Math.min(g.plan.fund, cap - Math.min(g.plan.sav, cap)) };
  if (g.sc === 'S1' && !guideOnly) {
    $('#ov-small').hidden = false;
    drawS1YearPlan(g, planDraft, sur);
    return;
  }
  const draw = () => {
    const cash = sur - planDraft.sav - planDraft.fund, cashPct = Math.round(cash / sur * 100);
    const step = k => `<div class="stepper"><button class="b" data-pk="${k}" data-d="-10000">−</button><label class="manbox"><input class="man" data-pi="${k}" inputmode="numeric" pattern="[0-9]*" maxlength="4" value="${planDraft[k] / 10000}"><span class="u">만원</span></label><button class="b" data-pk="${k}" data-d="10000">+</button></div>`;
    const y = Math.floor(g.step.mi / 12) + 1;
    if (s3On()) { $('#small-box').className = 's3-box'; $('#small-box').innerHTML = s3PlanHTML(g, y, sur, planDraft, cash, cashPct, g.step.mi >= 12 ? Math.floor(g.step.mi / 12) : 0); }
    else {
    $('#small-box').className = 'pm plan';
    $('#small-box').innerHTML = `
      <div class="pm-h dark-h"><b>올해 돈 계획</b><span>${y}년차 1월</span></div>
      <div class="pm-b">
        <div class="pm-lead">매달 남는 돈 <span class="inv">${won(sur)}</span>, 어디로 보낼까요?</div>
        <div class="plan-r1">
          <div class="pm-box"><span class="l">올해 월급 (매달)</span><span class="v">+${won(g.month.salary)}</span></div>
          <div class="pm-box"><span class="l">올해 생활비 (매달)</span><span class="v">−${won(g.month.living)}</span></div>
          <div class="pm-box y"><span class="l">남는 돈 (매달)</span><span class="v" style="font-size:19px">${won(sur)}</span></div>
        </div>
        <div class="drawer plan-d">
          <div class="dw-top"><b>매달 자동이체</b><span class="dw-info" style="font-weight:700">${g.step.mi === 0 ? '이번 달은 지금 가진 돈에서, 다음 달부터는 월급이 들어오면 저절로 옮겨요' : '올해 12달 동안 월급이 들어오면 저절로 옮겨요'}</span></div>
          <div class="dw-body plan-b">
            <div class="dw-c"><div class="dw-lab">적금</div>${step('sav')}<div class="dw-big">매달 ${won(planDraft.sav)}</div>
              <div class="dw-info">지금 1년 적금 하나를 만들어서 12달 동안 매달 이만큼 넣어요. 연 ${g.month.sav}%</div></div>
            <div class="dw-c"><div class="dw-lab">인덱스 펀드</div>${step('fund')}<div class="dw-big">매달 ${won(planDraft.fund)}</div>
              <div class="dw-info">매달 월급이 들어온 날 그 가격으로 코스피200 인덱스 펀드를 사요</div></div>
            <div class="dw-c"><div class="dw-lab">현금으로 남기기</div><div class="pbox" style="width:130px;justify-content:center">${cashPct}%</div><div class="dw-big">매달 ${won(cash)}</div></div>
          </div>
        </div>
        <div class="plan-foot">${g.step.mi >= 12 ? `<button class="back-l" id="plan-back">◀ ${Math.floor(g.step.mi / 12)}년차 결산</button>` : ''}<button class="go-dark" id="plan-ok">이대로 1년 ▶</button></div>
      </div>`; }
    const set = (k, v) => { const o = k === 'sav' ? 'fund' : 'sav'; planDraft[k] = Math.min(Math.max(0, Math.round(v / 10000) * 10000), cap - planDraft[o]); draw(); };
    $$('#small-box [data-pk]').forEach(b => b.onclick = () => set(b.dataset.pk, planDraft[b.dataset.pk] + +b.dataset.d));
    $$('#small-box [data-pi]').forEach(i => { i.oninput = () => { i.value = i.value.replace(/[^0-9]/g, ''); }; i.onchange = () => set(i.dataset.pi, (+i.value || 0) * 10000); i.onkeydown = e => { if (e.key === 'Enter') i.blur(); }; });   // 숫자만
    const bk = $('#plan-back'); if (bk) bk.onclick = () => openYearEnd();
    $('#plan-ok').onmousedown = e => {
      e.preventDefault();
      $$('#small-box [data-pi]').forEach(i => { const k = i.dataset.pi, o = k === 'sav' ? 'fund' : 'sav'; planDraft[k] = Math.min(Math.max(0, (+i.value.replace(/[^0-9]/g, '') || 0) * 10000), cap - planDraft[o]); });
      const first = g.step.mi === 0;
      g.applyPlan(planDraft); closeSmall();
      if (first && s3On()) S3_SND.play('start');   // 첫 '올해 돈 계획'을 닫고 화면이 처음 보일 때 한 번
    };
  };
  $('#ov-small').hidden = false; draw();
}
function yearSummary(y) {           // y년차(1부터) 1~12월 결산: 12월 마지막 진행 단계 기준
  const H = G.history, lastOf = mi => [...H].reverse().find(h => h.mi === mi && (!h.nw || h.w === h.nw));
  const end = lastOf(y * 12 - 1), prev = y > 1 ? lastOf((y - 1) * 12 - 1) : null;
  const startTot = prev ? prev.total : 0, contrib = end.invested - (prev ? prev.invested : 0);
  const gain = end.total - startTot - contrib, basis = startTot + contrib / 2, rate = basis ? gain / basis : 0;
  const cpiA = y > 1 ? G.months[(y - 1) * 12 - 1].cpi : G.months[0].cpi, infl = G.months[y * 12 - 1].cpi / cpiA - 1;
  return { end: end.total, contrib, gain, rate, infl };
}
// 결산: 1월·6월·12월 말에 내 돈이 어디에 있었는지 + 올해 자산별 손익
const YE_ORDER = ['예금', '적금', '채권', '금', '주식', '지수 투자', '빚투·레버리지', '현금'];
function yearAssetGain(y) {
  const e = (y - 1) * 12 + 11, b = (y - 1) * 12 - 1;
  const Ve = G.valMonthly[e], Fe = G.flowMonthly[e], Vb = b >= 0 ? G.valMonthly[b] : {}, Fb = b >= 0 ? G.flowMonthly[b] : {};
  const out = {};
  YE_ORDER.slice(0, 7).forEach(a => {
    let held = false;
    for (let k = Math.max(b, 0); k <= e; k++) if (Math.abs(G.valMonthly[k][a]) >= 1) held = true;
    const g = (Ve[a] || 0) - (Vb[a] || 0) + (Fe[a] || 0) - (Fb[a] || 0);
    if (held || Math.abs(g) >= 1) out[a] = g;
  });
  return out;
}
function yearMixHTML(y) {
  const rows = [0, 5, 11].map(k => {
    const mx = G.mixMonthly[(y - 1) * 12 + k], tot = YE_ORDER.reduce((a, n) => a + Math.max(mx[n] || 0, 0), 0) || 1;
    const segs = YE_ORDER.filter(n => (mx[n] || 0) > 0).map(n => { const p = mx[n] / tot * 100; return `<span style="flex:${p};background:${MIX_COLOR[n]}" title="${n} ${Math.round(p)}%">${p >= 9 ? `${n === '빚투·레버리지' ? '레버리지 및 빚투' : n} ${Math.round(p)}%` : ''}</span>`; }).join('');
    return `<div class="ye-bar"><b>${k + 1}월</b><div class="ye-bars">${segs}</div></div>`;
  }).join('');
  const g = yearAssetGain(y), keys = YE_ORDER.filter(n => n in g);
  const gains = keys.map(n => `<span class="ye-g"><i style="background:${MIX_COLOR[n]}"></i>${n === '빚투·레버리지' ? '레버리지 및 빚투' : n} <em class="${g[n] >= 0 ? 'up' : 'down'}">${g[n] >= 0 ? '+' : '−'}${won(Math.abs(g[n]))}</em></span>`).join('');
  return `<div class="ye-mix"><div class="ye-mh"><b>올해 내 돈은 어디에 있었나</b></div>${rows}
    <div class="ye-gains"><b>올해 자산별 손익</b>${gains || '<span class="dw-info">현금으로만 가지고 있었어요</span>'}</div></div>`;
}
function yearNews(y) {             // 그해 1~12월 실제 뉴스 (근거표), 최대 6개
  const a = G.months[(y - 1) * 12].ym, b = G.months[y * 12 - 1].ym;
  const all = G.events.filter(e => e.type === 'news' && e.date.slice(0, 7) >= a && e.date.slice(0, 7) <= b);
  const pick = all.filter(e => !e.drop).slice(0, 6); all.filter(e => e.drop).forEach(e => { if (pick.length < 6) pick.push(e); });   // 큰 사건 먼저, 남는 자리에 하락 보도
  return pick.sort((x, z) => x.date < z.date ? -1 : 1)
    .map(e => `<div class="ye-n"><span>${+e.date.slice(5, 7)}월</span>${esc(e.text)}${e.note ? '<small>' + esc(e.note) + '</small>' : ''}</div>`).join('');
}
const S1_YE_COL = { '예금': '#fffdf5', '적금': '#dde5f0', '채권': '#adc0dc', '금': '#e6b23c', '주식': '#eee0a7', '지수 투자': '#d8d1e6', '빚투·레버리지': '#e6c8c0', '현금': '#d1d8df' };
function openYearEndS1(y, r, win) {
  const short = n => n === '빚투·레버리지' ? '레버리지 및 빚투' : n;
  const rows = [0, 5, 11].map(k => {
    const mx = G.mixMonthly[(y - 1) * 12 + k], tot = YE_ORDER.reduce((a, n) => a + Math.max(mx[n] || 0, 0), 0) || 1;
    const segs = YE_ORDER.filter(n => (mx[n] || 0) > 0).map(n => { const p = mx[n] / tot * 100; return `<span class="review-segment" style="width:${p}%;background:${S1_YE_COL[n]}" title="${short(n)} ${Math.round(p)}%">${(short(n).length + 5) * 8.5 + 8 <= p * 7.9 ? short(n) + ' ' + Math.round(p) + '%' : ''}</span>`; }).join('');
    return `<div class="review-row"><b>${k + 1}월</b><div class="review-bar">${segs}</div></div>`;
  }).join('');
  const gn = yearAssetGain(y), keys = YE_ORDER.filter(n => n in gn);
  const gains = keys.map(n => `<span><i style="background:${S1_YE_COL[n]}" aria-hidden="true"></i>${short(n)} <b class="${gn[n] < 0 ? 'review-loss' : ''}">${gn[n] < 0 ? '−' : '+'}${won(Math.abs(gn[n]))}</b></span>`).join('') || '<span>현금으로만 가지고 있었어요</span>';
  const box = $('#small-box');
  box.className = 'pm plan ye s1-year-plan';
  box.innerHTML = `<div class="pm-h"><b>${y}년차 결산</b><span>${y}년차 12월 말</span></div>
    <div class="s1-plan-content s1-review">
      <h3>${y}년차가 끝났어요. 내 돈은 ${won(r.end)}</h3>
      <div class="s1-plan-totals review-totals">
        <fieldset class="s1-plan-total"><legend>${y === 1 ? '넣은 돈 (시작 100만원 포함)' : '넣은 돈 (올해 새로)'}</legend><strong>+${won(r.contrib)}</strong></fieldset>
        <fieldset class="s1-plan-total"><legend>올해 투자 손익</legend><strong>${r.gain >= 0 ? '+' : '−'}${won(Math.abs(r.gain))}</strong></fieldset>
        <fieldset class="s1-plan-total"><legend>올해 물가</legend><strong>${pctTxt(r.infl)}</strong></fieldset>
        <fieldset class="s1-plan-total"><legend>물가와 비교</legend><strong>${win ? '물가를 이겼어요' : '물가에 졌어요'}</strong></fieldset>
      </div>
      <section class="review-assets">
        <header><h4>올해 내 돈은 어디에 있었나</h4></header>
        ${rows}
        <div class="review-gains"><b>올해 자산별 손익</b>${gains}</div>
      </section>
      <div class="s1-plan-footer"><button type="button" id="ye-next">올해 돈 계획 ▶</button></div>
    </div>`;
  $('#ov-small').hidden = false;
  $('#ye-next').onclick = () => openPlan();
}
function openYearEnd() {
  const y = Math.floor(G.step.mi / 12), r = yearSummary(y), win = r.rate >= r.infl;
  if (G.sc === 'S1' && !guideOnly) return openYearEndS1(y, r, win);
  if (s3On()) {
    $('#small-box').className = 's3-box';
    $('#small-box').innerHTML = s3YearHTML(y, r, win, YE_ORDER, yearAssetGain(y), k => G.mixMonthly[(y - 1) * 12 + k]);
    $('#ov-small').hidden = false; $('#ye-next').onclick = () => openPlan(); return;
  }
  $('#small-box').className = 'pm plan ye';
  $('#small-box').innerHTML = `
    <div class="pm-h dark-h"><b>${y}년차 결산</b><span>${y}년차 12월 말</span></div>
    <div class="pm-b">
      <div class="pm-lead">${y}년차가 끝났어요. 내 돈은 <span class="inv">${won(r.end)}</span></div>
      <div class="plan-r1 ye-r">
        <div class="pm-box"><span class="l">${y === 1 ? '넣은 돈 (시작 100만원 포함)' : '올해 새로 넣은 돈'}</span><span class="v">+${won(r.contrib)}</span></div>
        <div class="pm-box"><span class="l">올해 투자 손익</span><span class="v ${r.gain >= 0 ? 'up' : 'down'}">${r.gain >= 0 ? '+' : '−'}${won(Math.abs(r.gain))}</span><span class="s">${pctTxt(r.rate)}</span></div>
        <div class="pm-box"><span class="l">올해 물가</span><span class="v">${pctTxt(r.infl)}</span></div>
        <div class="pm-box y"><span class="l">물가와 비교</span><span class="v">${win ? '물가를 이겼어요' : '물가에 졌어요'}</span></div>
      </div>
      ${yearMixHTML(y)}
      <div class="plan-foot"><button class="back-l fwd" id="ye-next">올해 돈 계획 ▶</button></div>
    </div>`;
  $('#ov-small').hidden = false;
  $('#ye-next').onclick = () => openPlan();
}
function toast(t) { toastQ.push(t); if (toastQ.length > 3) toastQ.splice(0, toastQ.length - 3); if (!toastBusy) nextToast(); }
function modalOpen() { return !$('#ov-small').hidden || !$('#ov-pause').hidden || !$('#coach').hidden || queue.length > 0; }
function nextToast() {
  const el = $('#toast');
  // 결산·계획·멈춤 같은 창이 떠 있으면 알림은 기다렸다가 창을 다 닫은 뒤에 보여줌
  if (toastQ.length && modalOpen()) { el.hidden = true; toastBusy = true; setTimeout(nextToast, 300); return; }
  const t = toastQ.shift();
  if (!t) { el.hidden = true; toastBusy = false; return; }
  toastBusy = true; el.hidden = false;
  clearTimeout(toastTimer);
  if (G && G.sc === 'S1') {
    playS1Alert();
    el.innerHTML = '<div class="s1-tt"><svg class="s1-flag" aria-hidden="true" width="16" height="16" viewBox="0 0 32 32"><path fill="#f35325" d="M7 5.4c5-2.7 8-1.2 11.1.4l-2.4 9.1c-3.1-1.6-6.1-3.1-11.1-.4z"/><path fill="#81bc06" d="M20 6.7c3.1 1.6 6 2.9 10.2.6l-2.4 9.1c-4.2 2.3-7.1 1-10.2-.6z"/><path fill="#05a6f0" d="M4.1 16.7c5-2.7 8-1.2 11.1.4l-2.4 9.1c-3.1-1.6-6.1-3.1-11.1-.4z"/><path fill="#ffba08" d="M17.1 18c3.1 1.6 6 2.9 10.2.6l-2.4 9.1c-4.2 2.3-7.1 1-10.2-.6z"/></svg><b>Windows</b><button type="button" class="s1-tx" aria-label="닫기"><svg aria-hidden="true" width="9" height="9" viewBox="0 0 9 9"><path d="M1 1l7 7M8 1 1 8" stroke="#fff" stroke-width="2.3"/></svg></button></div><div class="s1-tb"></div><div class="s1-ta"><button type="button" class="s1-ok">확인</button></div>';
    el.querySelector('.s1-tb').textContent = t;
    const done = () => { clearTimeout(toastTimer); nextToast(); };
    el.querySelector('.s1-tx').onclick = done; el.querySelector('.s1-ok').onclick = done;
  } else if (s3On()) { el.className = 'toast s3-toast'; el.innerHTML = '<div class="s3-ti"><b>N</b>알림</div><div class="s3-tb"></div>'; el.querySelector('.s3-tb').textContent = t; }
  else { el.className = 'toast'; el.textContent = t; }
  toastTimer = setTimeout(nextToast, 3200);
}

/* ---------- 메뉴 (B5) ---------- */
function bindGame() {
  if (!s3On()) bindS1Presentation();
  $('#btn-time').onclick = toggleTime;
  if (s3On()) s3Clock(false); else $('#btn-time').textContent = 'Ⅱ';
  $('#btn-time').classList.remove('on'); $('#tl-now').classList.remove('stop');
  $('#btn-menu').onclick = () => { $('#ov-menu').hidden = false; $$('#menu-mode button').forEach(b => b.classList.toggle('on', b.dataset.v === G.mode)); };
  $('#menu-resume').onclick = () => { $('#ov-menu').hidden = true; };
  segBind('#menu-mode', v => { G.mode = v; opt.mode = v; });
  $('#menu-quit').onclick = () => { $('#ov-menu').hidden = true; $('#ov-quit').hidden = false; };   // 브라우저 확인창 대신 게임 안 확인 창
  $('#quit-no').onclick = () => { $('#ov-quit').hidden = true; $('#ov-menu').hidden = false; };   // 취소 → PAUSE 메뉴로
  $('#quit-yes').onclick = () => { $('#ov-quit').hidden = true; running = false; clearInterval(timer); clearSave(); show('scr-title'); };
}

/* ---------- 가이드 (B0-2) ---------- */
const GUIDE = [
  ['#money', '내 돈', ['총자산은 가진 걸 모두 지금 값으로 더한 돈이에요.', '현금은 지금 바로 넣거나 살 때 쓸 수 있는 돈이에요.', '매달 월급이 들어오고 생활비가 빠져요.']],
  ['#g-timeline', '10년 타임라인', ['한 칸이 1년이에요. 한 달은 3초마다 저절로 지나가요.', 'Ⅱ(또는 스페이스바)를 누르면 화면은 그대로 두고 시간만 멈춰요.', '오른쪽 톱니바퀴는 메뉴(모드 바꾸기, 종료)예요.']],
  ['#g-graph', '내 자산 흐름', ['실선은 총자산, 점선은 넣은 돈(처음 100만원 + 매달 남은 월급)이에요.', '흰 점은 시장이 크게 떨어지거나 큰 사건이 있었던 곳이에요.', '선 위에 마우스를 올리면 그때 뉴스가 보여요.']],
  ['#g-mix', '현재 자산 구성', ['내 돈이 지금 어디에 얼마나 있는지 보여줘요.']],
  ['#gtabs', '그래프 고르기', ['보고 싶은 그래프의 탭을 누르세요.', '내 자산 / 종합주가지수 / 주식차트 / 금 중에서 골라 볼 수 있어요.'], 'stk'],
  ['#g-mix', '현재 주식 구성', ["주식차트를 고르면 아래 칸이 '현재 주식 구성'으로 바뀌어요."], 'stkmix'],
  ['#g-news', '오늘의 뉴스', ['그 시절 실제로 나온 뉴스와 공시예요.', '어느 해인지는 게임이 끝나야 알려줘요.', '돋보기 아이콘을 누르면 뉴스 본문을 볼 수 있어요.']],
  ['#g-feed', '주변의 이야기', ['친구들이 하는 이야기예요.', '믿을지 말지는 내가 정해요.']],
  ['#dock-cards', '자산', ['카드를 누르면 사고팔 수 있어요.', '카드를 열어 둔 동안에는 시간이 멈춰요.', '매년 1월에는 올해 돈 계획을 세우고, 큰 하락이나 큰 사건이 오면 게임이 잠깐 멈춰요.']],
  [null, '잠깐, 멈춤!', ['시장이 크게 떨어지거나 큰 사건이 생기면 게임이 저절로 멈춰요.', '그대로 / 일부 팔기 / 전부 팔기 / 더 사기 중 하나를 고르고, 이유를 적어요.', '이때 한 선택은 10년 뒤 내 투자자 유형과 결정적 순간을 정하는 데 중요하게 쓰여요.']],
];
// 8단계(멈춤) 안내 그림: 실제 멈춤 창의 머리줄과 네 버튼을 작게 보여줌
const PAUSE_MINI = `<div class="cb-mini"><div class="cm-h"><b>잠깐, 멈춤!</b><span>n년차 n월 n주</span></div><div class="cm-b"><span>그대로</span><span>일부 팔기</span><span>전부 팔기</span><span>더 사기</span></div></div>`;
// 가이드 3단계: 직접 해 볼 수 있게 예시 그래프를 잠깐 그림 (실제 기록 아님)
// 가이드 단계별 그림: 'me' = 예시 자산 그래프, 'stk' = 주식차트 탭을 고른 모습, 'stkmix' = + 아래 칸 예시 주식 구성
function guideDemo(kind, raise) {
  if (s3On()) return s3GuideDemo(kind, raise);
  if (kind === 'stk' || kind === 'stkmix') {
    demoGraph(false, true);
    graphMode = 'stk'; renderGTabs();
    graphHead(`<strong>주식차트</strong><span class="lg mut">처음 가격 = ×1</span>`);
    const svg = $('#graph'), VW = svg.clientWidth || 800, VH = svg.clientHeight || 215;
    svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`); svg.onmousemove = null;
    const X0 = 50, X1 = VW - 110, Y0 = 18, Y1 = VH - 34, X = i => X0 + (X1 - X0) * i / 11, Y = r => Y1 - (Y1 - Y0) * (Math.log10(r) + 0.35) / 0.8;
    const a = [1, 1.05, 1.12, 1.08, 1.2, 1.32, 1.28, 1.4, 1.52, 1.47, 1.6, 1.72], b = [1, .97, .93, .96, .9, .88, .92, .95, .9, .93, .99, 1.04];
    const P = v => v.map((r, i) => `${X(i).toFixed(1)},${Y(r).toFixed(1)}`).join(' ');
    svg.innerHTML = [0.5, 1, 2].map(g => `<line x1="${X0}" y1="${Y(g)}" x2="${X1}" y2="${Y(g)}" stroke="${g === 1 ? '#8a94a0' : '#dde2e8'}" ${g === 1 ? 'stroke-dasharray="6 4"' : ''}/><text x="${X0 - 6}" y="${Y(g) + 4}" font-size="11" text-anchor="end" fill="#6b7480">×${g}</text>`).join('') +
      `<polyline points="${P(a)}" fill="none" stroke="${STOCK_COL[0]}" stroke-width="3"/><polyline points="${P(b)}" fill="none" stroke="${STOCK_COL[1]}" stroke-width="3"/>` +
      `<line x1="${X0}" y1="${Y1}" x2="${X1}" y2="${Y1}" stroke="#1f2328" stroke-width="3"/>`;
    if (kind === 'stkmix') {   // 아래 칸: 예시 주식 구성
      $('#g-mix strong').textContent = '현재 주식 구성';
      const ex = [[G.stockNames[0], 60, STOCK_COL[0]], [G.stockNames[1], 40, STOCK_COL[1]]];
      $('#mixbar').innerHTML = ex.map(([, p, c]) => `<span style="flex:${p};background:${c}"></span>`).join('');
      $('#mixlg').innerHTML = ex.map(([n, p, c]) => `<span><i style="background:${c}"></i>${n} ${p}%</span>`).join('');
    } else renderMix();
    return;
  }
  if (graphMode !== 'me') { graphMode = 'me'; renderGTabs(); }
  renderMix(); demoGraph(kind === 'me', false, raise);
}
function demoGraph(on, keep, raise) {
  if (!keep && graphMode !== 'me') { graphMode = 'me'; renderGraph(); renderMix(); }
  const gg = $('#g-graph'), svg = $('#graph'), tip = $('#graph-tip');
  gg.classList.toggle('guide-up', !!(on && raise));   // 그래프 칸을 밝게 띄우는 건 그래프를 설명하는 단계에서만
  if (!on) { tip.hidden = true; renderGraph(); return; }
  const VW = svg.clientWidth || 800, VH = svg.clientHeight || 215;
  svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`);
  const X0 = 50, X1 = VW - 90, Y0 = 20, Y1 = VH - 34;
  const tot = [100, 106, 113, 121, 130, 141, 137, 146, 158, 171, 186, 203], inv = [100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 144];
  const mx = 220, X = i => X0 + (X1 - X0) * i / 11, Y = v => Y1 - (Y1 - Y0) * v / mx;
  const P = a => a.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
  const di = 6;
  svg.innerHTML = `<polygon points="${X(0)},${Y1} ${P(tot)} ${X(11)},${Y1}" fill="#fff6cc"/>` +
    `<polyline points="${P(inv)}" fill="none" stroke="#8a94a0" stroke-width="3" stroke-dasharray="8 5"/>` +
    `<polyline points="${P(tot)}" fill="none" stroke="#1f2328" stroke-width="4" stroke-linejoin="round"/>` +
    `<line x1="${X0}" y1="${Y1}" x2="${X1}" y2="${Y1}" stroke="#1f2328" stroke-width="3"/>` +
    `<circle cx="${X(di)}" cy="${Y(tot[di])}" r="7" fill="#fff" stroke="#1f2328" stroke-width="3"/>` +
    `<circle cx="${X(11)}" cy="${Y(tot[11])}" r="6" fill="#1f2328"/>` +
    `<text x="${X(11) + 10}" y="${Y(tot[11]) + 5}" font-size="13" font-weight="900">총자산</text>` +
    `<text x="${X(11) + 10}" y="${Y(inv[11]) + 5}" font-size="12" font-weight="700" fill="#4b535d">넣은 돈</text>` ;
  svg.onmousemove = ev => {
    const r = svg.getBoundingClientRect(), sx = (ev.clientX - r.left) / r.width * VW, sy = (ev.clientY - r.top) / r.height * VH;
    const near = Math.hypot(X(di) - sx, Y(tot[di]) - sy) < 14;
    svg.style.cursor = near ? 'pointer' : ''; tip.hidden = !near; if (!near) return;
    tip.innerHTML = '<b>예시</b>게임에서는 여기에 그때 실제 뉴스가 보여요.';
    tip.style.left = X(di) + 12 + 'px'; tip.style.top = Math.max(Y(tot[di]) - 56, 0) + 'px';
  };
  svg.onmouseleave = () => { tip.hidden = true; };
}
let guideK = 0;
function openGuide() { guideK = 0; userStop = false; syncTimeUI(); $('#g-timeline').classList.remove('stopped'); const c = $('#coach'); c.classList.add('still'); c.hidden = false; drawGuide(); requestAnimationFrame(() => requestAnimationFrame(() => c.classList.remove('still'))); }
function drawGuide() {
  const [sel, t, body] = GUIDE[guideK];
  const stEl = $('#stage'), stage = stEl.getBoundingClientRect(), SW = stEl.offsetWidth || 1280, SH = stEl.offsetHeight || 820, k = stage.width / SW;
  const box = $('#coach-box'), ar = $('#coach-arrow'), hole = $('#coach-hole');
  let x, y, w, h, below = true, bx, by;
  if (sel) {
    const r = $(s3On() ? ({ '#g-news': '#s3-news-window', '#g-feed': '#s3-story-window' }[sel] || sel) : sel).getBoundingClientRect();
    x = (r.left - stage.left) / k; y = (r.top - stage.top) / k; w = r.width / k; h = r.height / k;
    below = y + h + 200 < SH;
    bx = Math.min(Math.max(x + 19, 20), SW - 510); by = below ? y + h + 24 : y - 200;
    if (sel === '#gtabs') { below = null; bx = x + w + 24; by = y + h - 190; }   // 왼쪽 탭: 안내 창은 탭 오른쪽 아래(위쪽 그래프가 보이게)
  } else { x = 640; y = 410; w = 0; h = 0; bx = (SW - 560) / 2; by = (SH - 360) / 2; }   // 가리킬 곳 없는 단계: 화면 가운데
  hole.classList.toggle('none', !sel);
  box.classList.toggle('hl', !sel);   // 가운데 단계(멈춤): 안내 창에 노란 테두리
  Object.assign(hole.style, { left: x - 6 + 'px', top: y - 6 + 'px', width: w + 12 + 'px', height: h + 12 + 'px' });
  Object.assign(box.style, { left: bx + 'px', top: by + 'px', width: sel ? '' : '560px' });   // 가운데 단계는 조금 넓게
  ar.hidden = !sel; ar.className = 'coach-arrow ' + (below === null ? 'toleft' : below ? 'up' : 'down');
  // 오른쪽 칸(오늘의 뉴스·주변의 이야기)을 가리킬 때는 화살표를 안내 창 오른쪽 끝으로 (왼쪽 자리의 거울 위치)
  const arX = sel && x > bx + 30 ? bx + box.offsetWidth - 30 - 20 : bx + 30;
  if (below === null) Object.assign(ar.style, { left: bx - 16 + 'px', top: by + box.offsetHeight / 2 - 10 + 'px' });   // 왼쪽을 가리키는 화살표
  else Object.assign(ar.style, { left: arX + 'px', top: (below ? by - 14 : by + box.offsetHeight) + 'px' });
  const last = guideK === GUIDE.length - 1;
  const btns = last && guideOnly
    ? `<button class="cb-skip" id="cg-main">메인으로</button><button class="cb-next" id="cg-next">지금 시작 ▶</button>`
    : `<button class="cb-skip" id="cg-skip">건너뛰기</button><button class="cb-next" id="cg-next">${last ? '시작 ▶' : '다음 ▶'}</button>`;
  const prevBtn = guideK > 0 ? '<button class="cb-prev" id="cg-prev">◀ 이전</button>' : '';
  // 메인 그래프·아래 칸은 앞 단계에서 마지막으로 보여 준 모습을 다음 단계에서도 유지 (뒤로 가면 그때 모습으로)
  let gk = null; for (let j = 0; j <= guideK; j++) { const [sj, , , dj] = GUIDE[j]; if (dj) gk = dj; else if (sj === '#g-graph') gk = 'me'; }
  guideDemo(gk, sel === '#g-graph');
  box.innerHTML = `<div class="cb-h"><b>${t}</b><span>${guideK + 1} / ${GUIDE.length}</span></div>${sel ? '' : PAUSE_MINI}<div class="cb-t">${body.map(esc).join('<br>')}</div>
    <div class="cb-f">${GUIDE.map((_, j) => `<i class="${j <= guideK ? 'on' : ''}"></i>`).join('')}${btns.replace('<button class="cb-next"', prevBtn + '<button class="cb-next"')}</div>`;
  const pv = $('#cg-prev'); if (pv) pv.onclick = () => { guideK--; drawGuide(); };
  if (below === false) ar.style.top = by + box.offsetHeight + 'px';
  if (below === null) {   // 왼쪽 탭 단계: 안내 창이 화면 위로 잘리지 않게 안으로 밀어 넣고, 화살표는 탭 높이에 맞춤
    const bh = box.offsetHeight; let ty = Math.min(Math.max(by, 12), SH - bh - 12); box.style.top = ty + 'px';
    const ay = Math.min(Math.max(y + h / 2 - 10, ty + 14), ty + bh - 34); ar.style.top = ay + 'px';
  }
  if (!sel) box.style.top = (SH - box.offsetHeight) / 2 + 'px';
  const sk = $('#cg-skip'); if (sk) sk.onclick = () => { if (guideK < GUIDE.length - 1) { guideK = GUIDE.length - 1; drawGuide(); } else endGuide(); };   // 건너뛰기 = 마지막 단계(잠깐, 멈춤!)로. 마지막 단계에서는 바로 시작
  const mn = $('#cg-main'); if (mn) mn.onclick = () => { guideDemo(null); $('#coach').hidden = true; store.set('guided', 1); running = false; clearTimeout(timer); show('scr-title'); };
  $('#cg-next').onclick = () => {
    if (!last) { guideK++; drawGuide(); return; }
    if (guideOnly) { guideDemo(null); $('#coach').hidden = true; store.set('guided', 1); running = false; clearTimeout(timer); show('scr-option'); }   // 지금 시작 → 시나리오·모드 고르기
    else endGuide();
  };
}
function endGuide() { userStop = false; syncTimeUI(); guideDemo(null); $('#coach').hidden = true; store.set('guided', 1); nextInQueue(); run(); }

/* ---------- 끝 ---------- */
function finish(openSeparate = false, persist = true) {
  running = false; clearInterval(timer); $('#g-timeline').classList.remove('stopped');
  if (persist) {
    store.set('played', 1);
    saveGame(true);   // 결과 화면에서 새로고침해도 결과 화면으로
  }
  const R = analyze(G); window.__lastResult = R;
  renderResult(R); show('scr-result'); $('#scr-result').scrollTop = 0;
  if (openSeparate && G.sc === 'S1') openS1ResultWindow(store.get(SAVE_KEY));
}
installS1Sound();
boot();
