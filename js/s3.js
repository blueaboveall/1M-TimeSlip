/* =========================================================
   S3 (Windows 11) 화면 — HTML 디자인 그대로
   · 게임 화면 틀(탐색기·알림·단톡·투자하기·작업 표시줄)을 S3일 때만 끼워 넣고, 그 안을 ui.js의 그리기 함수가 채움
   · 색·크기 같은 겉모습은 css/s3.css (HTML에서 옮김)
   ========================================================= */
const S3_MIX = { 현금: '#876bab', 예금: '#4189cb', 적금: '#66a69e', 채권: '#8ba88b', 금: '#d3a64d', 주식: '#2c63a3', '지수 투자': '#7292cb', '빚투·레버리지': '#c0675a' };
const S3_STOCK = ['#005fb8', '#7a54a8', '#b53a2a', '#1f8a70', '#9a6a14'];
const S3_TABS = {
  me: ['내 자산', '<svg width="16" height="16" viewBox="0 0 48 48"><rect x="4" y="8" width="40" height="27" rx="3" fill="#2b88d8"/><rect x="16" y="37" width="16" height="3" rx="1.5" fill="#888"/></svg>'],
  idx: ['', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0f6cbd" stroke-width="2"><path d="M3 17l5-5 4 3 8-8"/></svg>'],
  stk: ['주식 차트', '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#c43e1c" stroke-width="2"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>'],
  gold: ['금', '<svg width="16" height="16" viewBox="0 0 24 24"><path d="M5 18h14l-3-8H8z" fill="#e8a317"/></svg>'],
};
const S3_CAP = '<span class="cap"><i><svg viewBox="0 0 10 10"><path d="M0 5h10"/></svg></i><i><svg viewBox="0 0 10 10"><rect x=".5" y=".5" width="9" height="9" rx="1.5"/></svg></i><i><svg viewBox="0 0 10 10"><path d="M0 0l10 10M10 0 0 10"/></svg></i></span>';
const S3_PETAL = 'M0 0 C -90 -60, -110 -230, 0 -330 C 110 -230, 90 -60, 0 0Z';
const S3_WALL = '<svg id="s3-wallpaper" preserveAspectRatio="xMidYMax slice" aria-hidden="true" width="1280" height="820" viewBox="0 0 1280 820" style="position:absolute;left:0;top:0"><defs>' +
  [['pt0', '#0a2a6b', '#1452c4'], ['pt1', '#1452c4', '#2f7ff0'], ['pt2', '#2f7ff0', '#7cc0ff']].map(([id, a, b]) => `<linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${b}"/><stop offset="1" stop-color="#7cc0ff" stop-opacity=".9"/></linearGradient>`).join('') +
  '</defs>' + [[-70, 0, .92], [-35, 1, .8], [0, 2, .92], [35, 0, .8], [70, 1, .92], [105, 2, .8], [140, 0, .92]].map(([r, p, o]) => `<path transform="translate(560 900) rotate(${r}) scale(1.9)" d="${S3_PETAL}" fill="url(#pt${p})" opacity="${o}"/>`).join('') + '</svg>';

const S3_SHELL = `<div class="s3wf">${S3_WALL}
<div id="s3-window-stage">
<div class="s3-desktop-shortcuts" aria-hidden="true" style="position:absolute;left:10px;top:10px;display:flex;flex-direction:column;gap:14px;color:#fff;font-size:12px;text-shadow:0 1px 2px rgba(0,0,0,.9),0 0 6px rgba(0,0,0,.5)">
<div style="width:72px;display:flex;flex-direction:column;align-items:center;gap:4px"><svg width="38" height="38" viewBox="0 0 48 48"><rect x="4" y="8" width="40" height="27" rx="3" fill="#2b88d8"/><rect x="7" y="11" width="34" height="21" rx="1" fill="#9fd4ff"/><rect x="16" y="37" width="16" height="3" rx="1.5" fill="#bbb"/></svg>내 자산</div>
<div style="width:72px;display:flex;flex-direction:column;align-items:center;gap:4px"><svg width="38" height="38" viewBox="0 0 48 48"><path d="M12 14h24l-2 28H14z" fill="#dfe8f2" stroke="#9fb3c8"/><rect x="9" y="10" width="30" height="5" rx="2" fill="#b9c9da"/></svg>휴지통</div>
</div>
<div class="win" id="s3-main-explorer">
<div style="display:flex;align-items:flex-end;height:40px;flex:none;padding-left:8px;background:#eaeaea">
<div style="height:32px;padding:0 10px;display:flex;align-items:center;gap:8px;background:#f9f9f9;border-radius:8px 8px 0 0;font-size:12.5px;min-width:200px;box-sizing:border-box"><span id="explorer-tab-icon" aria-hidden="true" style="display:inline-flex;flex:none"></span><span id="explorer-tab-title"></span><span style="flex:1"></span><span style="font-size:11px;color:#666">✕</span></div>
<span style="height:32px;width:32px;display:flex;align-items:center;justify-content:center;font-size:16px;color:#444">+</span><span style="flex:1"></span>${S3_CAP}</div>
<div style="display:flex;align-items:center;gap:6px;height:44px;padding:0 10px;background:#f9f9f9;border-bottom:1px solid #e5e5e5;flex:none">
<span style="color:#444;font-size:15px;width:26px;text-align:center">←</span><span style="color:#aaa;font-size:15px;width:26px;text-align:center">→</span><span style="color:#444;font-size:15px;width:26px;text-align:center">↑</span><span style="color:#444;font-size:14px;width:26px;text-align:center">⟳</span>
<div style="flex:1;height:30px;border-radius:4px;background:#fff;border:1px solid #e3e3e3;display:flex;align-items:center;gap:6px;padding:0 10px;font-size:13px"><svg width="14" height="14" viewBox="0 0 48 48"><path d="M4 12a3 3 0 0 1 3-3h11l4 4h19a3 3 0 0 1 3 3v21a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="#f2b92c"/></svg><span>›</span><span id="explorer-path-section"></span><span id="s3-clock-path"></span></div>
</div>
<div style="flex:1;display:flex;min-height:0;background:#f9f9f9">
<div style="width:150px;flex:none;padding:8px 6px;display:flex;flex-direction:column;gap:2px;border-right:1px solid #e5e5e5" id="s3-nav-slot"></div>
<div style="flex:1;background:#fff;padding:14px 18px;display:flex;flex-direction:column;gap:12px;min-width:0">
<section class="s3-balance-summary" id="money" aria-label="자산과 수입 요약">
  <dl class="s3-balance-card"><dt>총자산</dt><dd id="m-total">₩0</dd></dl>
  <dl class="s3-balance-card"><dt>현금</dt><dd id="m-cash">₩0</dd></dl>
  <dl class="s3-balance-changes"><dt>월급</dt><dd id="m-sal"></dd><dt>생활비</dt><dd id="m-liv"></dd><dt id="m-pl-l">투자 손익</dt><dd id="m-pl"></dd></dl>
</section>
<div id="g-graph" style="flex:1;min-height:0;border:1px solid #ebebeb;border-radius:6px;padding:10px 12px;display:flex;flex-direction:column;position:relative">
<div class="s3-graph-head" id="s3-graph-head"></div>
<div class="s3-plot" style="position:relative;flex:1;min-height:0"><svg id="graph" viewBox="0 0 730 200" preserveAspectRatio="none" style="position:absolute;inset:0;width:100%;height:100%"></svg><div class="s3-graph-end-labels" id="s3-gl"></div><div class="s3-graph-tooltip" id="graph-tip" hidden></div></div>
</div>
<section class="s3-allocation" id="g-mix"><strong>현재 보유 자산 구성</strong><div class="s3-allocation-meter" id="mixbar" aria-hidden="true"></div><div class="s3-allocation-legend" id="mixlg"></div></section>
</div>
</div>
<div style="height:24px;flex:none;background:#f9f9f9;border-top:1px solid #e5e5e5;font-size:11.5px;color:#5f5f5f;display:flex;align-items:center;padding:0 12px">내 자산</div>
</div>
<div class="win" id="s3-story-window">
<div class="story-header" style="display:flex;flex-direction:column;background:#eef0f2;border-bottom:1px solid #e1e4e7"><div style="display:flex;justify-content:flex-end">${S3_CAP}</div><div style="display:flex;align-items:center;gap:12px;padding:2px 14px 12px"><div class="story-profiles" role="img" aria-label="준호, 민석, 예진과 기본 프로필" style="display:grid;grid-template-columns:repeat(2,21px);gap:2px;flex:none"><span title="준호" style="display:grid;place-items:center;width:21px;height:21px;border-radius:7px;background:#e1e5f5;font-size:13px;line-height:1">🫣</span><span title="민석" style="display:grid;place-items:center;width:21px;height:21px;border-radius:7px;background:#e1e5f5;font-size:13px;line-height:1">🎰</span><span title="예진" style="display:grid;place-items:center;width:21px;height:21px;border-radius:7px;background:#e1e5f5;font-size:13px;line-height:1">🎢</span><span title="기본 프로필" style="display:grid;place-items:center;width:21px;height:21px;border-radius:7px;background:#cedded"><svg aria-hidden="true" width="13" height="13" viewBox="0 0 16 16" fill="#657e9e"><circle cx="8" cy="5.3" r="2.7"/><path d="M2.8 14v-1a5.2 5.2 0 0 1 10.4 0v1z"/></svg></span></div><h2 style="margin:0;font-family:'Malgun Gothic','맑은 고딕','Segoe UI',sans-serif;font-size:17px;font-weight:400;line-height:24px;letter-spacing:-.3px">주변의 이야기</h2></div></div>
<div id="feed" role="log" aria-label="주변의 이야기 메시지" style="flex:1;min-height:0;background:#fafafa;padding:12px 14px;display:flex;flex-direction:column;gap:12px;overflow:auto"></div>
<form id="story-composer"><div id="story-input" contenteditable="plaintext-only" role="textbox" aria-label="메시지 입력" aria-multiline="true" data-empty="true" spellcheck="false"></div><button type="submit" id="story-send" disabled>전송</button></form>
</div>
<div class="win" id="s3-news-window" style="background:#f3f3f3;padding:12px 14px;box-sizing:border-box;gap:6px">
<div style="display:flex;align-items:center;gap:8px;font-size:12px;color:#5f5f5f"><span style="width:16px;height:16px;border-radius:3px;background:#c43e1c;display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:700">N</span>뉴스<span style="flex:1"></span>⋯ &nbsp;✕</div>
<b id="news-main" style="font-weight:600;font-size:14.5px">—</b>
<span id="news-more" style="font-size:12.5px;line-height:1.5;color:#3b3b3b"></span>
<div style="display:flex;gap:6px;margin-top:auto"><button id="news-open" type="button" class="btn ac" style="flex:1;justify-content:center"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>기사 보기</button><span class="btn" style="flex:1;justify-content:center">닫기</span></div>
</div>
<section class="win" id="dock" aria-label="투자하기">
<div class="s3-investment-title"><span>투자하기</span><span id="s3-stock-result" role="status"></span><span class="s3-investment-controls" aria-hidden="true"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M1 5h8"/></svg><svg width="10" height="10" viewBox="0 0 10 10"><rect x="1" y="1" width="8" height="8" rx="1"/></svg><svg width="10" height="10" viewBox="0 0 10 10"><path d="m1 1 8 8m0-8L1 9"/></svg></span></div>
<div class="s3-folder-grid" id="dock-cards" style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px"></div>
<div id="drawer" class="s3-drawer" hidden></div>
</section>
</div>
<div id="g-timeline" class="s3-taskbar" style="position:absolute;left:0;bottom:0;width:100%;height:48px;background:rgba(243,243,243,.85);backdrop-filter:blur(40px);-webkit-backdrop-filter:blur(40px);border-top:1px solid rgba(0,0,0,.08);display:flex;align-items:center;padding:0 10px;box-sizing:border-box">
<div class="s3-taskbar-launch"><span class="s3-taskbar-icon" role="img" aria-label="시작" title="시작"><svg width="17" height="17" viewBox="0 0 16 16" fill="#0874cf" aria-hidden="true"><path d="M0 0h7v7H0zm9 0h7v7H9zM0 9h7v7H0zm9 0h7v7H9z"/></svg></span><span class="s3-taskbar-icon" role="img" aria-label="검색" title="검색"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.7" cy="10.7" r="5.6"/><path d="m14.8 14.8 4.2 4.2"/></svg></span></div>
<ol class="s3-taskbar-years" id="tl-cells" aria-label="게임 연차"></ol>
<div class="s3-taskbar-status"><button type="button" id="btn-time" class="s3-taskbar-icon" aria-label="시간 멈추기" title="멈춤/재생 (스페이스바)" aria-keyshortcuts="Space"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path id="s3-clock-symbol" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor" stroke="none"/></svg></button><button type="button" class="s3-taskbar-icon" id="btn-menu" aria-label="설정 메뉴" title="설정"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.55" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.8 3h4.4l.6 2.5a7.1 7.1 0 0 1 1.6.9l2.5-.7 2.2 3.8-1.9 1.8a7.4 7.4 0 0 1 0 1.8l1.9 1.8-2.2 3.8-2.5-.7a7.1 7.1 0 0 1-1.6.9l-.6 2.5H9.8l-.6-2.5a7.1 7.1 0 0 1-1.6-.9l-2.5.7-2.2-3.8 1.9-1.8a7.4 7.4 0 0 1 0-1.8L2.9 9.6l2.2-3.8 2.5.7a7.1 7.1 0 0 1 1.6-.9z"/><circle cx="12" cy="12" r="3"/></svg></button><div class="s3-taskbar-date" id="tl-now"></div></div>
</div></div>`;

const s3Saved = document.querySelector('#scr-game .game').innerHTML;   // S3가 아닌 판을 위한 원래 틀
function s3On() { return !!G && G.sc === 'S3' && !guideOnly; }
function s3Mount() {
  const game = document.querySelector('#scr-game .game');
  if (!game || game.dataset.s3) return;
  game.dataset.s3 = '1';
  game.innerHTML = S3_SHELL;
  const nav = $('#gtabs'); nav.className = 'graph-tabs'; $('#s3-nav-slot').appendChild(nav);
  s3Composer();
}
function s3Unmount() {
  const game = document.querySelector('#scr-game .game');
  if (!game || !game.dataset.s3) return;
  const nav = $('#gtabs'); nav.className = 'gtabs'; nav.innerHTML = '';
  game.innerHTML = s3Saved; delete game.dataset.s3;
  $('#scr-game').insertBefore(nav, game);
}
// 단톡 입력칸: 보낸 말은 이 창 안에서만 보임 (게임에는 영향 없음)
function s3Composer() {
  const f = $('#story-composer'), inp = $('#story-input'), btn = $('#story-send'); if (!f) return;
  const sync = () => { const t = inp.textContent.trim(); inp.dataset.empty = t ? 'false' : 'true'; btn.disabled = !t; };
  inp.addEventListener('input', sync);
  inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); f.requestSubmit(); } });
  f.addEventListener('submit', e => {
    e.preventDefault(); const t = inp.textContent.trim(); if (!t) return;
    s3Chat.push({ id: 'me-' + Date.now(), out: true, text: t });
    inp.textContent = ''; sync(); render(); $('#feed').scrollTop = $('#feed').scrollHeight; saveGame(false);
  });
}
// 창 크기에 맞춤: 1280×820이 들어가는 만큼만 줄이고, 남는 쪽은 바탕화면이 채움
function s3Fit(W, H) {
  const st = $('#s3-window-stage'); if (!st) return;
  const k = Math.min(1, W / 1280, H / 820);
  st.style.setProperty('--s3-window-scale', k);
  const full = H / k, clamped = full > 1100;   // 세로가 너무 길면 창 묶음은 1100에서 멈추고 가운데로, 작업 표시줄 위 여백은 10px
  st.style.width = W / k + 'px'; st.style.height = Math.min(full, 1100) + 'px';
  st.style.setProperty('--s3-bottom-space', (clamped ? 10 : Math.max(58, 56 / k)) + 'px');
  const bd = $('#s3-market-pause'); if (bd) bd.style.setProperty('--pause-scale', Math.min(1, (H - 24) / 606.4, (W - 24) / 1006));
}

/* ---------- 그리기 ---------- */
function s3Sep(n) { return Math.round(n).toLocaleString('ko-KR'); }
function s3RenderTime() {
  const yr = Math.floor(G.step.mi / 12), lab = G.label(), sp = lab.indexOf(' ');
  $('#tl-cells').innerHTML = Array.from({ length: 10 }, (_, k) => `<li class="s3-year ${k < yr ? 'past' : k === yr ? 'current' : ''}" ${k === yr ? 'aria-current="date"' : ''} title="${k + 1}년차"><span>${k + 1}년차</span><span class="s3-year-number" aria-hidden="true">${k + 1}</span></li>`).join('');
  $('#tl-now').innerHTML = `<span>${lab.slice(0, sp)}</span><br><span>${lab.slice(sp + 1)}</span>`;
  const p = $('#s3-clock-path'); if (p) p.textContent = '› ' + lab.slice(0, sp) + ' › ' + lab.slice(sp + 1);
  s3Progress();
}
function s3Progress() {   // 지금 연차 칸이 한 해 동안 조금씩 차오름
  const cur = document.querySelector('#tl-cells .s3-year.current'); if (!cur) return;
  const st = G.step, part = Math.min(1, elapsed / SPEED[G.mode]), inMonth = st.nw ? (st.w - 1 + part) / st.nw : part;
  cur.style.setProperty('--s3-year-progress', ((st.mi % 12 + inMonth) / 12 * 100).toFixed(2) + '%');
}
function s3Clock(stopped) {
  const p = $('#s3-clock-symbol'); if (p) p.setAttribute('d', stopped ? 'M8 5.5 18 12 8 18.5Z' : 'M7 5h3.6v14H7zM13.4 5H17v14h-3.6z');
  const b = $('#btn-time'); if (b) { b.title = stopped ? '재생 (스페이스바)' : '멈춤 (스페이스바)'; b.setAttribute('aria-label', stopped ? '재생' : '시간 멈추기'); }
}
function s3RenderTop() {
  const pl = $('#m-pl'); pl.className = pl.className === 'down' ? 's3-balance-loss' : pl.className === 'up' ? 's3-balance-gain' : '';
}
function s3RenderNews(newsMain, more, side) {
  $('#news-main').textContent = newsMain ? newsMain.text : '아직 큰 소식이 없어요';
  let t = '';
  if (newsMain && newsMain.body) t = newsMain.body.split(/\n+/)[0].replace(/\{\{(.+?)\}\}/g, '$1');
  else t = [...more, ...side].map(e => e.text).join(' · ');
  const m = $('#news-more'); m.textContent = t;
  m.style.webkitLineClamp = 'none'; m.style.flexBasis = '0px';   // 남는 높이만큼만 → 그 안에 들어가는 줄 수까지만 보임
  m.style.webkitLineClamp = String(Math.max(1, Math.floor(m.clientHeight / 18.75)));
}
function s3RenderFeed(items) {
  return items.slice(-200).map(e => e.out ? `<div class="story-outgoing">${esc(e.text)}</div>` : `<div style="display:flex;gap:8px;align-items:flex-start"><span style="width:32px;height:32px;border-radius:50%;background:#e8e8f6;display:flex;align-items:center;justify-content:center;font-size:16px;flex:none">${friendEmoji(e.by)}</span><div style="display:flex;flex-direction:column;gap:3px;min-width:0"><span style="font-size:11.5px;color:#616161">${esc(friendName(e.by))}</span><div style="background:#fff;border:1px solid #ebebeb;border-radius:2px 8px 8px 8px;padding:8px 10px;font-size:13px;line-height:1.5">${esc(e.text)}</div></div></div>`).join('');
}
function s3RenderMix() {
  $('#g-mix strong').textContent = '현재 보유 자산 구성';
  const mx = G.mix(), parts = Object.entries(mx).filter(([, x]) => x > 0.5), tot = parts.reduce((a, [, x]) => a + x, 0) || 1;
  $('#mixbar').innerHTML = parts.map(([k, x]) => `<span style="flex:${x};background:${S3_MIX[k]}"></span>`).join('');
  $('#mixlg').innerHTML = parts.map(([k, x]) => `<span><i style="background:${S3_MIX[k]}"></i>${k === '빚투·레버리지' ? '레버리지 및 빚투' : k} ${(x / tot * 100).toFixed(1)}%</span>`).join('');
}
function s3RenderTabs() {
  const nm = { me: '내 자산', idx: idxName(), stk: '주식 차트', gold: '금' };
  $('#gtabs').innerHTML = GMODES.map(m => `<button type="button" class="nav ${m === graphMode ? 'on' : ''}" role="tab" aria-selected="${m === graphMode}" data-gm="${m}">${S3_TABS[m][1]}${nm[m]}</button>`).join('');
  $('#gtabs').querySelectorAll('button').forEach(b => b.onclick = () => { graphMode = b.dataset.gm; renderGraph(); renderMix(); });
  $('#explorer-tab-icon').innerHTML = S3_TABS[graphMode][1]; $('#explorer-tab-title').textContent = nm[graphMode]; $('#explorer-path-section').textContent = nm[graphMode];
}
const S3_FOLD = { 예금: '#f7c948', 적금: '#f7c948', 채권: '#f7c948', 금: '#f7c948', 주식: '#f7c948', '지수 투자': '#f7c948', 빚투: '#f7c948' };
const S3_FOLDER = '<svg class="s3-folder-closed" aria-hidden="true" width="46" height="46" viewBox="0 0 48 48"><path d="M4 12a3 3 0 0 1 3-3h11l4 4h19a3 3 0 0 1 3 3v3H4z" fill="#e8a317"/><path d="M4 17h40v20a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3z" fill="#f7c948"/><path d="M4 17h40v2H4z" fill="#fff" opacity=".35"/></svg>' +
  '<svg class="s3-folder-open" width="46" height="46" viewBox="0 0 48 48" aria-hidden="true"><path d="M4 15v-3a3 3 0 0 1 3-3h11l4 4h18a3 3 0 0 1 3 3v19H4Z" fill="#db9215"/><path d="M9 16h28v17H9z" fill="#fff3ca"/><path d="M11 20h33a2 2 0 0 1 1.9 2.6l-4 15A3 3 0 0 1 39 40H8a4 4 0 0 1-3.8-4.8l3.9-12.6A3 3 0 0 1 11 20Z" fill="#f7c948"/><path d="M9 22h35" stroke="#ffe696" stroke-width="1.6"/></svg>';
function s3Folder(k, val, sub) {
  return `<button type="button" class="fold" data-a="${k}">${S3_FOLDER}<span data-s3-card-name style="font-size:12.5px">${k}</span><span data-s3-card-value style="font-size:11.5px;font-weight:600;white-space:nowrap;letter-spacing:-.3px">${val}</span><span data-s3-card-detail style="font-size:10.5px;color:#6b6b6b;line-height:1.3">${sub}</span></button>`;
}

/* ---------- 그래프 ---------- */
/* 온보딩 가이드용 예시 그래프 (실제 기록·시세가 아님 — 어느 해인지 알려주지 않기 위해) */
let s3Demo = null;   // null | 'me' | 'stk'
function s3DemoHist() {
  const tot = [100, 106, 113, 121, 130, 141, 137, 146, 158, 171, 186, 203], inv = [100, 104, 108, 112, 116, 120, 124, 128, 132, 136, 140, 144];
  return tot.map((t, j) => ({ i: j, mi: j, w: 0, nw: 0, total: t * 10000, invested: inv[j] * 10000, pause: j === 6 }));
}
const S3_DEMO_STK = [[1, 1.05, 1.12, 1.08, 1.2, 1.32, 1.28, 1.4, 1.52, 1.47, 1.6, 1.72], [1, .97, .93, .96, .9, .88, .92, .95, .9, .93, .99, 1.04]];
function s3Graph() {
  const H = s3Demo ? s3DemoHist() : G.history, svg = $('#graph'), gl = $('#s3-gl'), head = $('#s3-graph-head'), tip = $('#graph-tip');
  const span = Math.max(12, Math.ceil(hx(H[H.length - 1])));
  const X = h => 600 * hx(h) / span;
  const mm = arr => { const v = arr.filter(x => x != null && !isNaN(x)); return [Math.min(...v), Math.max(...v)]; };
  const Yf = (v, mn, mx) => mx - mn < 1e-9 ? 100 : 190 - (v - mn) / (mx - mn) * 174;
  const grid = '<g stroke="#f0f0f0"><path d="M0 50H600M0 100H600M0 150H600"/></g>';
  const defs = c => `<defs><linearGradient id="s3ge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".22"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs>`;
  const pct = (x, y) => `left:calc(${(x / 730 * 100).toFixed(3)}% + 8px);top:${(y / 2).toFixed(2)}%`;
  let lab = '', hover, series;
  const nm = { me: '내 자산 흐름', idx: idxName(), stk: '주식 차트', gold: '금' }[graphMode];
  svg.setAttribute('aria-label', nm);
  if (graphMode === 'me') {
    head.innerHTML = '<b id="graph-title">내 자산 흐름</b><span id="s3-graph-legend"><span>총자산</span><span>넣은 돈</span><span>멈춘 곳</span></span>';
    const [mn, mx] = mm([...H.map(h => h.total), ...H.map(h => h.invested)]);
    const P = H.map(h => `${X(h).toFixed(1)},${Yf(h.total, mn, mx).toFixed(1)}`), Q = H.map(h => `${X(h).toFixed(1)},${Yf(h.invested, mn, mx).toFixed(1)}`);
    const last = H[H.length - 1], x1 = X(last), x0 = X(H[0]);
    svg.innerHTML = defs('#005fb8') + grid + `<polygon points="${x0},200 ${P.join(' ')} ${x1},200" fill="url(#s3ge)"/><polyline points="${Q.join(' ')}" fill="none" stroke="#8292a6" stroke-width="2" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/><polyline points="${P.join(' ')}" fill="none" stroke="#005fb8" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    let y1 = Yf(last.total, mn, mx), y2 = Yf(last.invested, mn, mx); if (Math.abs(y1 - y2) < 24) y2 = y1 + 24;
    lab = `<span class="s3-graph-end-label" style="${pct(x1, y1)};color:#005fb8">총자산</span><span class="s3-graph-end-label" style="${pct(x1, y2)};color:#44546a">넣은 돈</span>` +
      H.filter(h => h.pause).map(h => `<i style="position:absolute;left:${(X(h) / 730 * 100).toFixed(3)}%;top:${(Yf(h.total, mn, mx) / 2).toFixed(2)}%;width:10px;height:10px;margin:-5px 0 0 -5px;box-sizing:border-box;border-radius:50%;border:2px solid #005fb8;background:#fff"></i>`).join('');
    hover = (j, sx) => `<div class="s3-tip-header"><strong>${G.label(G.steps[H[j].i])}</strong></div><div class="s3-tip-reading" style="--tip-series:#005fb8"><span>총자산</span><strong>${won(H[j].total)}</strong></div><div class="s3-tip-reading" style="--tip-series:#8292a6"><span>넣은 돈</span><strong>${won(H[j].invested)}</strong></div>` + (H[j].pause && H[j].news ? `<p class="s3-tip-news">${esc(H[j].news)}</p>` : '');
    series = [{ y: H.map(h => Yf(h.total, mn, mx)) }];
  } else if (graphMode === 'idx' || graphMode === 'gold') {
    const gold = graphMode === 'gold', col = gold ? '#b8860b' : '#005fb8';
    const v = H.map(h => gold ? G.months[h.mi].gold_g : G.steps[h.i].px.kospi), [mn, mx] = mm(v);
    head.innerHTML = `<b id="graph-title">${nm}</b><span id="graph-detail" data-market-key style="--s3-market-key:${col}">${gold ? '1g 가격 (국제 금값 × 환율, 그달 평균)' : '지수 (그달 마지막 거래일 종가)'}</span>`;
    const Y = v.map(x => Yf(x, mn, mx)), P = H.map((h, j) => `${X(h).toFixed(1)},${Y[j].toFixed(1)}`);
    svg.innerHTML = defs(col) + grid + `<polygon points="${X(H[0])},200 ${P.join(' ')} ${X(H[H.length - 1])},200" fill="url(#s3ge)"/><polyline points="${P.join(' ')}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
    const lv = v[v.length - 1], chg = Math.round((lv / v[0] - 1) * 100);
    lab = `<span class="s3-graph-end-label" style="${pct(X(H[H.length - 1]), Y[Y.length - 1])};color:${col}">${gold ? won(lv) : lv.toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}<span class="s3-graph-end-change">처음보다 ${chg < 0 ? '−' : '+'}${Math.abs(chg)}%</span></span>`;
    hover = j => `<div class="s3-tip-header"><strong>${G.label(G.steps[H[j].i])}</strong></div><div class="s3-tip-reading" style="--tip-series:${col}"><span>${gold ? '금 1g' : G.steps[H[j].i].ym < '2005-11' ? '종합주가지수' : '코스피'}</span><strong>${gold ? won(v[j]) : v[j].toFixed(2)}</strong></div>`;
    series = [{ y: Y }];
  } else {
    head.innerHTML = '<b id="graph-title">주식 차트</b><span id="graph-detail">처음 가격 = ×1</span>';
    const names = G.stockNames;
    const ser = s3Demo ? names.map((n, k) => k < 2 ? S3_DEMO_STK[k] : H.map(() => null)) : names.map(n => { let b = null; return H.map(h => { const p = G.steps[h.i].px.stocks[n]; if (!p) return null; if (b === null) b = p; return p / b; }); });
    const all = ser.flat().filter(x => x), lmx = Math.log10(Math.max(1.05, ...all)), lmn = Math.log10(Math.min(0.95, ...all));
    const Y = r => lmx - lmn < 1e-9 ? 100 : 190 - (Math.log10(r) - lmn) / (lmx - lmn) * 174;
    let lines = '', labs = [];
    names.forEach((n, k) => {
      const pts = H.map((h, j) => ser[k][j] ? `${X(h).toFixed(1)},${Y(ser[k][j]).toFixed(1)}` : null).filter(Boolean); if (!pts.length) return;
      lines += `<polyline points="${pts.join(' ')}" fill="none" stroke="${S3_STOCK[k % 5]}" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>`;
      const lr = ser[k][ser[k].length - 1]; if (lr) labs.push({ n, y: Y(lr), r: lr, c: S3_STOCK[k % 5] });
    });
    svg.innerHTML = grid + lines;
    labs.sort((a, b) => a.y - b.y); const gap = 15 / (svg.clientHeight || 200) * 200; for (let i = 1; i < labs.length; i++) if (labs[i].y - labs[i - 1].y < gap) labs[i].y = labs[i - 1].y + gap;
    const xr = r => r >= 10 ? Math.round(r) : r.toFixed(1);
    lab = labs.map(l => `<span class="s3-graph-end-label" style="${pct(X(H[H.length - 1]), l.y)};color:${l.c}">${l.n} ×${xr(l.r)}</span>`).join('');
    hover = j => `<div class="s3-tip-header"><strong>${G.label(G.steps[H[j].i])}</strong></div>` + names.map((n, k) => ser[k][j] ? `<div class="s3-tip-reading" style="--tip-series:${S3_STOCK[k % 5]}"><span>${n}</span><strong>×${xr(ser[k][j])}</strong></div>` : '').join('');
    series = [{ y: H.map(() => 100) }];
  }
  gl.innerHTML = lab;
  const plot = svg.parentNode;
  plot.onmousemove = ev => {
    const r = plot.getBoundingClientRect(), fx = (ev.clientX - r.left) / r.width * 730;
    if (fx > 606) { tip.hidden = true; return; }
    let j = 0, bd = 1e9; H.forEach((h, k) => { const d = Math.abs(X(h) - fx); if (d < bd) { bd = d; j = k; } });
    tip.innerHTML = hover(j); tip.hidden = false;
    const px = X(H[j]) / 730 * r.width, w = tip.offsetWidth, hgt = tip.offsetHeight;
    tip.style.left = Math.max(4, Math.min(px + 12, r.width - w - 4)) + 'px';
    tip.style.top = Math.max(4, Math.min(series[0].y[j] / 200 * r.height - hgt / 2, r.height - hgt - 4)) + 'px';
  };
  plot.onmouseleave = () => { tip.hidden = true; };
}

/* ---------- 잠깐, 멈춤! ---------- */
function s3PauseChart(H, mode) {
  const val = h => { const px = G.steps[h.i].px; return mode.k === 'gold' ? G.months[h.mi].gold_g : mode.k === 'stock' ? (px.stocks || {})[mode.name] : px[mode.k]; };
  H = H.filter(h => { const v = val(h); return v != null && !isNaN(v); });
  const V = H.map(val); if (!V.length) return { title: '', q: '', svg: '' };
  const mx = Math.max(...V), mn = Math.min(...V), n = V.length - 1;
  const X = k => 6 + 408 * k / Math.max(n, 1), Y = v => mx - mn < 1e-9 ? 46 : 80 - (v - mn) / (mx - mn) * 62;
  const idx = G.step.ym < '2005-11' ? '종합주가지수' : '코스피';
  const nm = mode.k === 'gold' ? '금 1g 가격' : mode.k === 'stock' ? mode.name + ' 주가' : mode.k === 'kosdaq' ? '코스닥' : idx;
  const q = mode.k === 'gold' || mode.k === 'stock' ? won(V[n]) : V[n].toLocaleString('ko-KR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const from = mode.from === '최고점' ? '최고점부터' : '1년 전부터';
  return { title: `${nm} / ${from}`, q, svg: `<svg viewBox="0 0 420 92" preserveAspectRatio="none" aria-hidden="true"><path d="M6 18H414M6 44H414M6 70H414" fill="none" stroke="#e3e8ee"/><polyline points="${V.map((v, k) => X(k).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}" fill="none" stroke="#005fb8" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>`, cx: X(n), cy: Y(V[n]) };
}
function s3PauseHTML(c, o) {
  const ch = s3PauseChart(c.H, o.mode);
  const dot = ch.svg ? `<i style="position:absolute;left:${(ch.cx / 420 * 100).toFixed(2)}%;top:${(ch.cy / 92 * 100).toFixed(2)}%;width:10px;height:10px;margin:-5px 0 0 -5px;box-sizing:border-box;border-radius:50%;border:2px solid #005fb8;background:#fff"></i>` : '';
  const gain = o.gain, base = o.base, sign = gain > 0 ? '+' : gain < 0 ? '−' : '';
  const lines = o.nmain.filter(e => e !== o.head).map(e => `<p>${esc(e.text)}</p>`).join('') + o.nside.map(e => `<p><b>${e.type === 'alert' ? '경보' : '공시'}</b> ${esc(e.text)}</p>`).join('');
  const act = (k, t, dis, title) => `<button type="button" data-pa="${k}" aria-pressed="${c.decision === k}" ${dis ? 'disabled' : ''} ${title ? `title="${title}"` : ''}>${t}</button>`;
  return `<div id="s3-market-pause" open>
  <header class="s3-pause-header"><h2 id="s3-pause-title">잠깐, 멈춤!</h2><time>${G.label()}</time></header>
  <section class="s3-pause-body">
    <h3 id="s3-pause-lead" class="s3-pause-lead">${c.lead.replace(/<span class="inv">[−+]?([^<]*)<\/span>/, '$1')}</h3>
    <div class="s3-pause-grid">
      <div class="s3-pause-card s3-pause-chart" style="position:relative"><div class="s3-pause-chart-head"><h4>${ch.title}</h4><strong>${ch.q}</strong></div>${ch.svg}</div>
      <div class="s3-pause-card s3-pause-news-card"><header><h4>오늘의 뉴스</h4>${o.head && o.head.body ? `<button id="pm-art" type="button" aria-label="기사 보기" title="기사 보기"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 4 4"/></svg></button>` : ''}</header><strong>${o.head ? esc(o.head.text) : '이번 주에는 큰 소식이 없어요'}</strong><div class="s3-pause-news-lines">${lines}</div></div>
    </div>
    <div class="s3-pause-grid s3-pause-secondary">
      <div class="s3-pause-metrics">
        <div class="s3-pause-card"><h4>투자 손익 (${o.kind === 'drop' ? '지수 최고점부터' : '1년 전부터'})</h4><strong>${gain === 0 ? '' : sign}${won(Math.abs(gain))}</strong><small id="s3-pause-gain-rate">${sign}${Math.abs(gain / base * 100).toFixed(2)}%</small></div>
        <div class="s3-pause-card"><h4>현금</h4><strong>${won(o.cash)}</strong></div>
        <div class="s3-pause-card s3-pause-rule" ${o.rule ? '' : 'hidden'}><h4>내 원칙</h4><p>${o.rule ? '“' + esc(o.rule) + '”' : ''}</p></div>
      </div>
      <div class="s3-pause-card"><h4>주변의 이야기</h4><p id="s3-pause-feed" class="${o.feed.length ? 's3-pause-message' : ''}">${o.feed.length ? o.feed.map(e => esc(e.text)).join('<br>') : '조용해요'}</p></div>
    </div>
    ${o.forced ? '<p class="s3-pause-hint" style="color:#c42b1c">⚠ 빚투 주식이 담보 부족으로 강제로 팔렸어요.</p>' : ''}
    <div class="s3-pause-actions" role="group" aria-label="투자 결정">${act('hold', '그대로', false)}${act('some', '일부 팔기', !o.canSome)}${act('all', '전부 팔기', !o.canAll, '주식, 빚투, 지수 투자를 모두 팔아요')}${act('buy', '더 사기', false)}</div>
    <div class="s3-pause-extra" id="pextra"></div>
  </section></div>`;
}
function s3ConfirmHTML(c, o) {
  return `<div class="s3-pause-confirm">
    <div class="s3-pause-summary"><p>${o.hold ? '아무것도 팔거나 사지 않고 그대로 가요.' : '가진 주식, 빚투, 지수 투자를 지금 가격에 모두 팔아요.'}</p>${o.hold ? '' : `<div class="s3-pause-sale-list"><strong>팔 것</strong><p>${o.list.map((t, k) => `<span>${esc(t)}${k < o.list.length - 1 ? ' /' : ''}</span>`).join(' ')}</p></div>`}</div>
    <div class="s3-stock-group"><label class="s3-stock-field-label">왜? ${c.err ? '<span class="s3-stock-field-error">이유를 고르거나 메모를 적어 주세요.</span>' : ''}</label>
      <div class="s3-pause-reasons"><button type="button" data-w="-1" aria-label="이전 이유">◀</button><output>${c.reason < 0 ? '이유 선택' : o.R[c.reason]}</output><button type="button" data-w="1" aria-label="다음 이유">▶</button></div>
      <input id="p-memo" aria-label="한 줄 메모" placeholder="한 줄 메모 (선택)" maxlength="40" autocomplete="off" value="${esc(c.memo)}">
    </div>
    <button id="p-ok" type="submit">${o.hold ? '그대로' : '전부 팔기'}</button></div>`;
}

/* ---------- 사고팔기 창 (투자하기 창 안 / 멈춤 창 안) ---------- */
// ui.js의 drawDrawer가 만든 칸 내용(c1·c2·why)을 HTML 디자인의 클래스로 바꿔서 끼움
function s3Skin(h) {
  return h
    .replace(/class="dw-lab"/g, 'class="s3-stock-field-label"').replace(/<span class="err">/g, '<span class="s3-stock-field-error">')
    .replace(/<div class="chips( two)?">/g, '<div class="s3-stock-symbols">')
    .replace(/<button data-prod="([^"]*)" class="(on)?"/g, (m, k, on) => `<button type="button" data-prod="${k}" aria-pressed="${!!on}"`)
    .replace(/<div class="dw-info( s1-stock-sale-info)?">([\s\S]*?)<\/div>/g, '<p class="s3-stock-info">$2</p>')
    .replace(/class="pbox"/g, 'class="s3-stock-product"')
    .replace(/(<input class="amt"[^>]*>)/g, '<div class="s3-stock-quantity money">$1</div>')
    .replace(/<div class="adds">/g, '<div class="s3-stock-amount-shortcuts">')
    .replace(/<div class="stepper">/g, '<div class="s3-stock-quantity">').replace(/<span class="u">/g, '<span class="s3-stock-unit">')
    .replace(/<div class="why">/g, '<div class="s3-stock-reason-picker">').replace(/<span class="r [^"]*">([^<]*)<\/span>/g, '<output id="s3-stock-reason">$1</output>')
    .replace(/>◀<\/button>/g, '>‹</button>').replace(/>▶<\/button>/g, '>›</button>').replace('>선택하기<', '>이유 선택<')
    .replace(/<button class="b" /g, '<button type="button" class="b" ').replace(/<button class="max"/g, '<button type="button" class="max"');
}
function s3TradeHTML(d, o) {
  const inPause = d.host !== '#drawer';
  const tabs = d.title ? (d.sw ? d.sw.map(a => `<button type="button" data-asset="${a}" aria-pressed="${a === d.asset}">${a}</button>`).join('') : '') : o.tabs.map((t, k) => `<button type="button" data-tab="${k}" aria-pressed="${k === d.tab}">${t}</button>`).join('');
  const cols = o.span ? `<div class="s3-stock-group span-two">${s3Skin(o.c1)}</div>` : `<div class="s3-stock-group">${s3Skin(o.c1)}</div><div class="s3-stock-group">${s3Skin(o.c2)}</div>`;
  return `<section id="s3-stock-dialog" data-kind="${d.asset === '채권' ? 'bond' : ''}">
    <header class="s3-stock-titlebar"><h2>${d.title || d.asset}</h2><div class="s3-stock-modes" role="group">${tabs}</div>${inPause ? '' : '<button type="button" id="s3-stock-close" class="dw-x" aria-label="거래 창 닫기"><span aria-hidden="true"><svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1"><path d="M0 0l10 10M10 0 0 10"/></svg></span></button>'}</header>
    <form id="s3-stock-order" novalidate onsubmit="return false">
      <div class="s3-stock-fields">${cols}<div class="s3-stock-group">${s3Skin(o.why)}</div>${o.act ? `<button id="dw-go" type="submit">${o.act.replace(' ▶', '')}</button>` : ''}</div>
      <footer class="s3-stock-footer ${o.row ? 'has-info' : ''}"><span id="s3-stock-message" role="status">${o.row || ''}</span><span id="s3-stock-footer-warning" ${o.warn ? '' : 'hidden'}>${(o.warn || '').replace(/^⚠\s*/, '')}</span></footer>
    </form></section>`;
}

/* ---------- 결산 · 올해 돈 계획 ---------- */
function s3Short(n) { return n === '빚투·레버리지' ? '레버리지 및 빚투' : n; }
function s3YearHTML(y, r, win, order, gain, mixOf) {
  const rows = [0, 5, 11].map(k => {
    const mx = mixOf(k), tot = order.reduce((a, n) => a + Math.max(mx[n] || 0, 0), 0) || 1;
    const segs = order.filter(n => (mx[n] || 0) > 0).map(n => { const p = mx[n] / tot * 100; return `<span style="flex:${p};--s3-review-segment-color:${S3_MIX[n]}" title="${s3Short(n)} ${Math.round(p)}%">${p >= 6 ? s3Short(n) + ' ' + Math.round(p) + '%' : ''}</span>`; }).join('');
    return `<div class="s3-review-mix"><b>${k + 1}월</b><div class="s3-review-bar">${segs}</div></div>`;
  }).join('');
  const keys = order.filter(n => n in gain);
  const gains = keys.map(n => `<span><i style="background:${S3_MIX[n]}"></i>${s3Short(n)} <b data-sign="${gain[n] > 0 ? 1 : gain[n] < 0 ? -1 : 0}">${gain[n] < 0 ? '−' : '+'}${won(Math.abs(gain[n]))}</b></span>`).join('') || '<span>현금으로만 가지고 있었어요</span>';
  return `<div id="s3-year-review" class="s3-reflection-window s3-annual-dialog" open>
  <header class="s3-pause-header"><h2 id="s3-year-title">${y}년차 결산</h2><span></span></header>
  <div class="s3-reflection-body">
    <div class="s3-review-summary"><h3>${y}년차가 끝났어요. 내 돈은</h3><output aria-label="총자산">${won(r.end)}</output></div>
    <dl class="s3-review-metrics">
      <div><dt>${y === 1 ? '넣은 돈 (시작 100만원 포함)' : '넣은 돈 (올해 새로)'}</dt><dd>+${won(r.contrib)}</dd></div>
      <div><dt>올해 투자 손익</dt><dd>${r.gain >= 0 ? '+' : '−'}${won(Math.abs(r.gain))}</dd></div>
      <div><dt>올해 물가</dt><dd>${pctTxt(r.infl)}</dd></div>
      <div><dt>물가와 비교</dt><dd data-copy="purchasing">${win ? '물가를 이겼어요' : '물가에 졌어요'}</dd></div>
    </dl>
    <section class="s3-reflection-card">
      <header class="s3-review-head"><h4>올해 내 돈은 어디에 있었나</h4></header>
      <div class="s3-review-mixes">${rows}</div>
      <div class="s3-review-gain-box"><h4>올해 자산별 손익</h4><div class="s3-review-gains">${gains}</div></div>
    </section>
  </div>
  <footer class="s3-reflection-footer"><button type="button" class="s3-primary" id="ye-next">올해 돈 계획</button></footer></div>`;
}
function s3PlanHTML(g, y, sur, d, cash, cashPct, back) {
  const num = (k, name) => `<div class="s3-plan-controls"><div class="s3-plan-number"><label><input data-pi="${k}" type="number" min="0" step="1" value="${d[k] / 10000}" required aria-label="${name} 월 이체액, 만원 단위"> 만원</label><button type="button" data-pk="${k}" data-d="-10000" data-plan-step="-1" aria-label="${name} 줄이기"></button><button type="button" data-pk="${k}" data-d="10000" data-plan-step="1" aria-label="${name} 늘리기"></button></div></div>`;
  return `<div id="s3-money-plan" class="s3-reflection-window s3-annual-dialog" open>
  <header class="s3-pause-header"><h2 id="s3-money-plan-title">올해 돈 계획</h2><span></span></header>
  <form onsubmit="return false">
    <div class="s3-reflection-body">
      <h3>매달 남는 돈 ${won(sur)}, 어디로 보낼까요?</h3>
      <dl class="s3-review-metrics s3-plan-metrics">
        <div><dt>월급 (매달)</dt><dd>+${won(g.month.salary)}</dd></div><div><dt>생활비 (매달)</dt><dd>−${won(g.month.living)}</dd></div><div><dt>남는 돈 (매달)</dt><dd>${won(sur)}</dd></div>
      </dl>
      <section class="s3-reflection-card s3-plan-transfer">
        <h4>매달 자동이체</h4>
        <p class="s3-reflection-note">${g.step.mi === 0 ? '이번 달은 지금 가진 돈에서, 다음 달부터는 월급이 들어오면 저절로 옮겨요.' : '올해 12달 동안 월급이 들어오면 저절로 옮겨요.'}</p>
        <div class="s3-plan-allocations">
          <section><h5>적금</h5>${num('sav', '적금')}<p>매달 <strong>${won(d.sav)}</strong></p><p class="s3-reflection-note">1년 적금에 매달 이만큼 넣어요. 연 ${g.month.sav}%</p></section>
          <section><h5>인덱스 펀드</h5>${num('fund', '인덱스 펀드')}<p>매달 <strong>${won(d.fund)}</strong></p><p class="s3-reflection-note">월급이 들어오는 날 코스피200 인덱스 펀드를 사요.</p></section>
          <section><h5>현금으로 남기기</h5><div class="s3-plan-controls"><output>${cashPct}%</output></div><p>매달 <strong>${won(cash)}</strong></p></section>
        </div>
      </section>
    </div>
    <footer class="s3-reflection-footer">${back ? `<button type="button" id="plan-back">${back}년차 결산</button>` : '<span></span>'}<button type="submit" class="s3-primary" id="plan-ok">이대로 1년</button></footer>
  </form></div>`;
}

/* ---------- 기사 (휴대폰) ---------- */
function s3ArticleHTML(ev, when, H, mode, span) {
  const val = h => { const px = G.steps[h.i].px; return mode.k === 'gold' ? G.months[h.mi].gold_g : mode.k === 'stock' ? (px.stocks || {})[mode.name] : px[mode.k]; };
  const V = H.map(val).filter(v => v != null && !isNaN(v));
  let chart = '';
  if (V.length > 1) {
    const mx = Math.max(...V), mn = Math.min(...V), X = k => 6 + 280 * k / (V.length - 1), Y = v => mx - mn < 1e-9 ? 46 : 79 - (v - mn) / (mx - mn) * 65;
    const nm = mode.k === 'gold' ? '금 1g 가격' : mode.k === 'stock' ? mode.name + ' 주가' : (G.step.ym < '2005-11' ? '종합주가지수' : '코스피');
    chart = `<figure class="s3-phone-chart"><svg role="img" aria-label="${span} ${nm} 추이" width="100%" height="88" viewBox="0 0 292 88" preserveAspectRatio="none"><path d="M6 19H286M6 49H286M6 79H286" fill="none" stroke="#e6ebf1"/><polyline points="${V.map((v, k) => X(k).toFixed(1) + ',' + Y(v).toFixed(1)).join(' ')}" fill="none" stroke="#1768d0" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/><circle cx="286" cy="${Y(V[V.length - 1]).toFixed(1)}" r="3" fill="#fff" stroke="#1768d0" stroke-width="1.7"/></svg><figcaption>${span} ${nm}</figcaption></figure>`;
  }
  const gl = DATA.events.glossary || {};
  const paras = String(ev.body).split(/\n+/).map(t => `<p>${esc(t).replace(/\{\{(.+?)\}\}/g, (m, w) => gl[w] ? `<span class="s3-news-term" tabindex="0" role="button" data-meaning="${esc(gl[w])}">${w}</span>` : w)}</p>`).join('');
  return `<div id="s3-article-reader" open><div class="s3-phone-screen">
    <div class="s3-phone-status"><span id="a-clock">${phoneClock()}</span><span class="s3-phone-island" aria-hidden="true"></span><span class="s3-phone-status-icons" aria-hidden="true"><svg width="33" height="12" viewBox="0 0 33 12"><path d="M1 10V8h2v2zm3 0V6h2v4zm3 0V4h2v6zm3 0V2h2v8z" fill="currentColor"/><rect x="18" y="2.5" width="12" height="7" rx="1.8" fill="none" stroke="currentColor" stroke-opacity=".55"/><rect x="19.6" y="4" width="8.8" height="4" rx=".7" fill="currentColor"/><path d="M31 5v2" stroke="currentColor" stroke-linecap="round"/></svg></span></div>
    <header class="s3-phone-nav"><button id="a-x" type="button" aria-label="기사 닫기"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14.5 6-6 6 6 6"/></svg></button><strong>타임슬립 뉴스</strong><span class="s3-phone-menu" aria-hidden="true">⋯</span></header>
    <article class="s3-phone-article"><h2 id="s3-article-heading">${esc(ev.text)}</h2><div class="s3-phone-game-date">${when}</div>${chart}<div class="s3-phone-copy">${paras}</div></article>
    <div class="s3-phone-effects"><div id="s3-news-glossary" role="tooltip" hidden></div></div><div class="s3-phone-home" aria-hidden="true"></div></div></div>`;
}
function s3BindTerms(root) {
  const tip = root.querySelector('#s3-news-glossary'), scr = root.querySelector('.s3-phone-screen'); if (!tip) return;
  const hide = () => { tip.hidden = true; }, show = t => {
    tip.textContent = t.dataset.meaning; tip.hidden = false; tip.removeAttribute('data-below');
    const S = scr.getBoundingClientRect(), k = S.width / scr.offsetWidth || 1, r = t.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
    const cx = (r.left + r.width / 2 - S.left) / k; let x = Math.max(7, Math.min(cx - w / 2, scr.offsetWidth - w - 7));
    let y = (r.top - S.top) / k - h - 9; if (y < 40) { y = (r.bottom - S.top) / k + 9; tip.setAttribute('data-below', ''); }
    tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.style.setProperty('--s3-tip-arrow', (cx - x) + 'px');
  };
  root.querySelectorAll('.s3-news-term').forEach(t => {
    t.onmouseenter = t.onfocus = () => show(t); t.onmouseleave = t.onblur = hide;
    t.onclick = e => { e.stopPropagation(); if (!tip.hidden && tip.textContent === t.dataset.meaning) hide(); else show(t); };
  });
  const art = root.querySelector('.s3-phone-article'); if (art) art.onscroll = hide;
}

/* ---------- 만기 알림 창 (윈도우 11 ContentDialog: 가운데, 확인을 눌러야 닫힘) ---------- */
function s3Dialog(title, bodyHTML, buttons) {
  // buttons: [[id, label, primary?]] — 왼쪽부터. 기본(강조) 버튼은 오른쪽
  $('#small-box').className = 's3-box';
  $('#small-box').innerHTML = `<div class="s3-cd" role="alertdialog" aria-modal="true" aria-labelledby="s3-cd-t" aria-describedby="s3-cd-b"><div class="s3-cd-body"><h2 id="s3-cd-t">${esc(title)}</h2><div id="s3-cd-b">${bodyHTML}</div></div><div class="s3-cd-cmd">${buttons.map(([id, lab, pri]) => `<button type="button" id="${id}"${pri ? ' class="s3-cd-pri"' : ''}>${esc(lab)}</button>`).join('')}</div></div>`;
  $('#ov-small').hidden = false;
  const def = $('#small-box .s3-cd-pri') || $('#small-box button'); if (def) def.focus();
}
function s3MatureNotice(notice) {
  const end = notice.indexOf('!'), lines = notice.slice(end + 2).split('\n');
  s3Dialog(notice.slice(0, end), lines.map(t => `<p>${esc(t)}</p>`).join(''), [['mt-confirm', '확인', true]]);
}

/* 온보딩 가이드 단계별 그림 (S3) */
function s3GuideDemo(kind, raise) {
  s3Demo = kind === 'me' || kind === 'stk' || kind === 'stkmix' ? (kind === 'me' ? 'me' : 'stk') : null;
  graphMode = s3Demo === 'stk' ? 'stk' : 'me';
  $('#g-graph').classList.toggle('guide-up', kind === 'me' && !!raise);
  renderGTabs(); s3Graph();
  if (kind === 'stkmix') {   // 아래 칸: 예시 주식 구성
    $('#g-mix strong').textContent = '현재 주식 구성';
    const ex = [[G.stockNames[0], 60, S3_STOCK[0]], [G.stockNames[1], 40, S3_STOCK[1]]];
    $('#mixbar').innerHTML = ex.map(([, p, c]) => `<span style="flex:${p};background:${c}"></span>`).join('');
    $('#mixlg').innerHTML = ex.map(([n, p, c]) => `<span><i style="background:${c}"></i>${n} ${p}%</span>`).join('');
  } else s3RenderMix();
}
