/* 결과 분석 · 결과 화면 · 보고서 이미지 · 원칙 화면
   기준: 노션 '투자자 유형 (v1)' (🔧 경계선은 플레이테스트 뒤 조정) */
'use strict';

const TYPES = {
  safe:  { p: ['🐢', '꾸준한 저축가', '적금·예금·국채를 정해 두고 그대로 가는 사람이에요.'], r: ['🏃', '피난형 투자자', '무서운 뉴스가 뜨면 현금·예금으로 피하는 사람이에요.'] },
  mid:   { p: ['🧺', '균형 설계자', '채권·금·지수 투자를 섞어 두고 가끔만 손보는 사람이에요.'], r: ['🔄', '갈대형 투자자', '이것저것 옮겨 다니지만 결국 제자리로 오는 사람이에요.'] },
  risky: { p: ['🌳', '뚝심 장기투자자', '주식을 사서 폭락에도 버티는 사람이에요.'], r: ['🔥', '불나방 추격자', '오를 때 사고 떨어질 때 파는 사람이에요.'] },
};
const BADGES = { 현금: '💵 현금', 예금: '🏦 예금', 적금: '🐢 적금', 채권: '📜 채권', 금: '🪙 금', '지수 투자': '📊 지수 투자', 주식: '📈 주식', '빚투·레버리지': '🚀 레버리지' };
const MOMENT = {
  calm:   ['🧊', '무풍지대'], hold: ['🌳', '버티기'], buy: ['🛒', '줍줍'], escape: ['🏃', '탈출'], forced: ['💥', '강제퇴장'],
};

function analyze(g) {
  const M = g.months, cpi0 = M[0].cpi, cpiE = M[M.length - 1].cpi;
  const final = g.total();
  const realFinal = final * cpi0 / cpiE;
  const realIn = g.flows.reduce((a, f) => a + f.amt * cpi0 / M[f.mi].cpi, 0);
  // 위험 수준
  const risk = g.riskMonthly.reduce((a, x) => a + x, 0) / Math.max(g.riskMonthly.length, 1);
  const zone = risk < 1.5 ? 'safe' : risk <= 3.5 ? 'mid' : 'risky';
  // 행동 방식 (3번 기준 중 '옮긴 횟수'는 플레이테스트 뒤 기준이 정해지면 추가)
  const escapes = g.pauseRecords.filter(r => r.p.kind === 'drop' && r.riskAfter <= r.riskBefore - 1).length;
  const chases = g.pauseRecords.filter(r => r.p.kind === 'event' && r.p.dir === 'up' && r.riskAfter >= r.riskBefore + 1).length;
  const crit = (escapes >= 2) + (chases >= 2) + (g.forced.length > 0);
  const style = crit >= 2 ? 'r' : 'p';
  const type = TYPES[zone][style];
  // 주력 자산 배지
  const share = {};
  g.mixMonthly.forEach(mx => { const t = Object.values(mx).reduce((a, x) => a + Math.max(x, 0), 0) || 1; Object.entries(mx).forEach(([k, x]) => { share[k] = (share[k] || 0) + Math.max(x, 0) / t; }); });
  Object.keys(share).forEach(k => share[k] /= Math.max(g.mixMonthly.length, 1));
  const top = Object.entries(share).sort((a, b) => b[1] - a[1])[0];
  const badge = top && top[1] >= 0.4 ? BADGES[top[0]] : '🎲 고루 분산';
  // 결정적 순간: 하락 단계 멈춤 중 하락폭이 가장 큰 순간
  const drops = g.pauseRecords.filter(r => r.p.kind === 'drop');
  let moment = null;
  if (drops.length) {
    const r = drops.reduce((a, b) => (Math.min(...b.p.levels) < Math.min(...a.p.levels) ? b : a));
    const pct = (r.kospi / r.p.peak - 1) * 100;
    let kind;
    if (r.forced) kind = 'forced';
    else if (r.decision === 'buy') kind = 'buy';
    else if (r.decision === 'all' || r.riskAfter <= r.riskBefore - 0.5) kind = 'escape';
    else if (r.riskBefore < 1.5) kind = 'calm';
    else kind = 'hold';
    const mx = g.mixMonthly[r.mi] || g.mix();
    const topNow = Object.entries(mx).sort((a, b) => b[1] - a[1])[0][0];
    const idx = g.sc === 'S1' && M[r.mi].ym < '2005-12' ? '종합주가지수' : '코스피';
    const when = `${g.realYear(r.mi)}년 ${r.mi % 12 + 1}월 ${idx} ${pct.toFixed(0)}%`;
    const tail = { calm: `당신의 돈은 대부분 ${topNow}에 있어 흔들리지 않았어요`, hold: '당신은 팔지 않고 그대로 두었어요', buy: '당신은 더 샀어요', escape: '당신은 팔고 빠져나왔어요', forced: '빚투로 버티다 반대매매를 당했어요' }[kind];
    moment = { r, kind, icon: MOMENT[kind][0], name: MOMENT[kind][1], text: `${when}, ${tail}`, year: Math.floor(r.mi / 12), memo: r.memo, pct };
  }
  // 10년 일기장
  const diary = [];
  for (let y = 0; y < 10; y++) {
    const inY = x => x.mi >= y * 12 && x.mi < y * 12 + 12;
    const pr = g.pauseRecords.filter(inY);
    let ev;
    if (pr.length) {
      const r = pr[0];
      ev = r.p.kind === 'drop' ? `지수 최고점보다 ${Math.abs((r.kospi / r.p.peak - 1) * 100).toFixed(0)}% 하락` : (g.eventById(r.p.event) || {}).text;
    } else {
      const n = g.events.find(e => e.type === 'news' && e.date.slice(0, 4) == g.realYear(y * 12));
      ev = n ? n.text : '큰 사건 없이 지나간 해';
    }
    const trades = g.log.filter(l => inY(l) && !l.auto && l.act !== '그대로').sort((a, b) => (b.amt || 0) - (a.amt || 0));
    const holds = g.log.filter(l => inY(l) && l.act === '그대로');
    let me = '거래 없음';
    if (trades.length) { const t = trades[0]; me = `${t.asset}${t.name ? ' ' + t.name : ''} ${t.act} · "${t.reason}"`; }
    else if (holds.length) me = `그대로 · "${holds[0].reason}"`;
    const endH = [...g.history].reverse().find(h => h.mi <= y * 12 + 11);
    diary.push({ y, year: g.realYear(y * 12), ev, me, end: endH ? endH.total : 0 });
  }
  // 같은 10년, 다른 선택 (물가 반영) — 같은 돈을 매달 넣었을 때 🔧
  const sims = { 나: [], '예금만': [], '지수 투자만': [], '현금만': [] };
  let dep = 0, units = 0, cash = 0;
  const flowBy = {}; g.flows.forEach(f => { flowBy[f.mi] = (flowBy[f.mi] || 0) + f.amt; });
  M.forEach((m, mi) => {
    const f = flowBy[mi] || 0;
    dep = dep * (1 + m.dep / 100 / 12 * (1 - interestTax(m.ym))) + f;   // 그달 예금금리로 매달 이자 🔧
    units += f / m.k200; cash += f;
    const k = cpi0 / m.cpi;
    const me = [...g.history].reverse().find(h => h.mi === mi && (!h.nw || h.w === h.nw));
    sims['나'].push((me ? me.total : 0) * k);
    sims['예금만'].push(dep * k); sims['지수 투자만'].push(units * m.k200 * k); sims['현금만'].push(cash * k);
  });
  // 원칙 화면용
  const buys = g.log.filter(l => !l.auto && /사기/.test(l.act) && (l.asset === '주식' || l.asset === '빚투'));
  const rc = {}; buys.forEach(b => { rc[b.reason] = (rc[b.reason] || 0) + 1; });
  const topReason = Object.entries(rc).sort((a, b) => b[1] - a[1])[0];
  const maxLoan = g.log.filter(l => l.asset === '빚투' && l.act === '빌려서 사기').reduce((a, l) => Math.max(a, l.amt - l.own), 0);
  return { g, final, realFinal, realIn, win: realFinal > realIn, risk, zone, style, type, badge, top, moment, diary, sims, topReason: topReason ? topReason[0] : null, maxLoan, startY: g.start, endY: g.end };
}

function simGraph(sims, w = 1180, h = 240) {
  const keys = Object.keys(sims), col = { 나: '#1f2328', '예금만': '#1565c0', '지수 투자만': '#c58a00', '현금만': '#8a94a0' };
  const all = keys.flatMap(k => sims[k]); const mx = Math.max(...all) * 1.08;
  const X0 = 70, X1 = w - 130, Y0 = 14, Y1 = h - 34;
  const X = i => X0 + (X1 - X0) * i / 119, Y = v => Y1 - (Y1 - Y0) * v / mx;
  let s = '';
  [0.25, 0.5, 0.75, 1].forEach(f => { s += `<line x1="${X0}" x2="${X1}" y1="${Y(mx / 1.08 * f)}" y2="${Y(mx / 1.08 * f)}" stroke="#c9d1db"/><text x="${X0 - 6}" y="${Y(mx / 1.08 * f) + 4}" font-size="11" text-anchor="end">${Math.round(mx / 1.08 * f / 10000).toLocaleString('ko-KR')}만</text>`; });
  const ends = [];
  keys.forEach(k => {
    const pts = sims[k].map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
    s += `<polyline points="${pts}" fill="none" stroke="${col[k]}" stroke-width="${k === '나' ? 4 : 2.5}" ${k === '현금만' ? 'stroke-dasharray="6 4"' : ''}/>`;
    ends.push([k, Y(sims[k][119])]);
  });
  ends.sort((a, b) => a[1] - b[1]); for (let i = 1; i < ends.length; i++) if (ends[i][1] - ends[i - 1][1] < 16) ends[i][1] = ends[i - 1][1] + 16;
  ends.forEach(([k, y]) => { s += `<text x="${X1 + 8}" y="${y + 4}" font-size="13" font-weight="${k === '나' ? 900 : 700}" fill="${col[k]}">${k} ${Math.round(sims[k][119] / 10000).toLocaleString('ko-KR')}만</text>`; });
  s += `<line x1="${X0}" x2="${X1}" y1="${Y1}" y2="${Y1}" stroke="#1f2328" stroke-width="2"/>`;
  [0, 3, 6, 9].forEach(y => { s += `<text x="${X(y * 12)}" y="${Y1 + 18}" font-size="12" font-weight="700">${y + 1}년차</text>`; });
  return `<svg viewBox="0 0 ${w} ${h}">${s}</svg>`;
}

function renderResult(R) {
  const g = R.g, T = R.type;
  $('#result').innerHTML = `
    <div class="r-top">
      <div class="card r-card">
        <div class="r-era">당신의 10년은 <b>${R.startY}~${R.endY}년</b>이었어요 · ${SC_NAME[g.sc]}</div>
        <div class="r-type">${T[0]} ${T[1]}</div>
        <div><span class="r-badge">주력 자산 · ${R.badge}</span></div>
        <div class="r-desc">${T[2]}</div>
        <div class="r-note">위험 수준 평균 ${R.risk.toFixed(1)}점 (0 현금 ~ 6 빚투)</div>
      </div>
      <div class="card r-card">
        <div class="r-nums">
          <div class="r-num"><div class="l">최종 자산</div><div class="v">${won(R.final)}</div></div>
          <div class="r-num"><div class="l">물가 반영 최종 자산</div><div class="v">${won(R.realFinal)}</div></div>
          <div class="r-num"><div class="l">넣은 돈 (물가 반영)</div><div class="v">${won(R.realIn)}</div></div>
          <div class="r-num"><div class="l">물가를 이겼나</div><div class="v r-win" style="color:${R.win ? 'var(--up)' : 'var(--down)'}">${R.win ? '이겼다' : '졌다'}</div></div>
        </div>
        <div class="r-note">물가 반영 = 1년차 1월 돈의 가치로 바꾼 금액. 넣은 돈은 처음 100만원과 매달 남은 월급을 들어온 때부터 물가로 바꿔 더했어요.</div>
      </div>
    </div>
    ${R.moment ? `<div class="card r-moment"><b>★ 결정적 순간 · ${R.moment.icon} ${R.moment.name}</b><br>${esc(R.moment.text)}${R.moment.memo ? ` · "${esc(R.moment.memo)}"` : ''}</div>` : ''}
    <div class="card r-graph"><strong>같은 10년, 다른 선택 (물가 반영)</strong>${simGraph(R.sims)}<div class="r-note">같은 돈을 같은 때 넣었다고 보고 계산했어요. 예금만: 매달 그달 예금금리로 이자가 붙는다고 단순화(세후). 지수 투자만: 코스피200 인덱스 펀드.</div></div>
    <div><strong style="font-size:18px">10년 일기장</strong></div>
    <div class="diary">${R.diary.map(d => {
      const key = R.moment && R.moment.year === d.y;
      return `<div class="dcard ${key ? 'key' : ''}"><div class="y">${d.y + 1}년차 · ${d.year}</div><div class="e">${esc(d.ev)}</div><div class="me">나: ${esc(key ? R.moment.icon + ' ' + R.moment.name + (R.moment.memo ? ' "' + R.moment.memo + '"' : '') : d.me)}</div><div class="end">연말 ${won(d.end)}</div>${key ? '<span class="star">★ 결정적 순간</span>' : ''}</div>`;
    }).join('')}</div>
    <div class="r-acts"><button class="btn" id="r-save">보고서 저장</button><button class="btn primary" id="r-again">한 판 더 ▶</button><button class="btn" id="r-quit">종료</button></div>`;
  $('#r-save').onclick = () => savePNG(R);
  $('#r-again').onclick = () => openPrinciple(R);
  $('#r-quit').onclick = () => show('scr-title');
}

/* ---- 보고서 이미지 (PNG) ---- */
function savePNG(R) {
  const W = 1080, H = 1560, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), F = (w, s) => `${w} ${s}px 'Noto Sans KR', sans-serif`;
  x.fillStyle = '#dfe8f3'; x.fillRect(0, 0, W, H);
  const box = (bx, by, bw, bh, fill = '#fff') => { x.fillStyle = '#1f2328'; x.fillRect(bx + 6, by + 6, bw, bh); x.fillStyle = fill; x.fillRect(bx, by, bw, bh); x.lineWidth = 4; x.strokeStyle = '#1f2328'; x.strokeRect(bx, by, bw, bh); };
  const txt = (t, tx, ty, f, col = '#1f2328', al = 'left') => { x.font = f; x.fillStyle = col; x.textAlign = al; x.fillText(t, tx, ty); };
  const wrap = (t, tx, ty, maxW, lh, f) => { x.font = f; let line = ''; for (const ch of t) { if (x.measureText(line + ch).width > maxW) { x.fillText(line, tx, ty); ty += lh; line = ch; } else line += ch; } x.fillText(line, tx, ty); return ty; };
  txt('100만원 타임슬립 · 나의 10년 보고서', 60, 80, F(900, 34));
  box(60, 110, 960, 250);
  txt(`당신의 10년은 ${R.startY}~${R.endY}년이었어요 · ${SC_NAME[R.g.sc]}`, 90, 160, F(700, 22), '#4b535d');
  txt(`${R.type[0]} ${R.type[1]}`, 90, 225, F(900, 50));
  txt(`주력 자산 · ${R.badge}`, 90, 275, F(700, 24));
  txt(R.type[2], 90, 320, F(400, 22));
  box(60, 390, 960, 170);
  const nums = [['최종 자산', won(R.final)], ['물가 반영 최종 자산', won(R.realFinal)], ['넣은 돈 (물가 반영)', won(R.realIn)], ['물가를 이겼나', R.win ? '이겼다' : '졌다']];
  nums.forEach(([l, v], k) => { const bx = 90 + (k % 2) * 470, by = 430 + Math.floor(k / 2) * 70; txt(l, bx, by, F(700, 18), '#4b535d'); txt(v, bx + 420, by + 30, F(900, 30), k === 3 ? (R.win ? '#b71c1c' : '#1565c0') : '#1f2328', 'right'); });
  let y = 590;
  if (R.moment) { box(60, y, 960, 130, '#fff6cc'); txt(`★ 결정적 순간 · ${R.moment.icon} ${R.moment.name}`, 90, y + 45, F(900, 26)); wrap(R.moment.text + (R.moment.memo ? ` · "${R.moment.memo}"` : ''), 90, y + 90, 900, 30, F(400, 21)); y += 160; }
  box(60, y, 960, H - y - 60);
  txt('10년 일기장', 90, y + 45, F(900, 26)); y += 85;
  R.diary.forEach(d => {
    const key = R.moment && R.moment.year === d.y;
    txt(`${d.y + 1}년차 · ${d.year}${key ? '  ★' : ''}`, 90, y, F(900, 19), key ? '#e53935' : '#1f2328');
    txt(won(d.end), 990, y, F(900, 19), '#1f2328', 'right');
    wrap(d.ev, 90, y + 28, 880, 26, F(700, 17));
    wrap('나: ' + (key ? `${R.moment.icon} ${R.moment.name}` : d.me), 90, y + 54, 880, 26, F(400, 17));
    y += 80;
  });
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = '100만원_타임슬립_보고서.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
}

/* ---- 원칙 화면 ---- */
const P_Q1 = ['뉴스·공시 확인하고', '친구 얘기 듣고', '많이 올랐을 때', '많이 내렸을 때', '주식은 안 산다'];
const P_LV = ['−10%', '−20%', '−30%'], P_ACT = ['그대로 둔다', '일부 판다', '전부 판다', '더 산다'], P_Q3 = ['안 한다', '총자산의 10%까지만', '정하지 않는다'];
let pDraft = null;
function principleLine(n) {
  const p = principle; if (!p) return '';
  if (n === 1) return p.q1 === 4 ? '① 주식은 안 산다.' : `① 주식은 ${P_Q1[p.q1]} 산다.`;
  if (n === 2) return `② ${P_LV[p.lv]} 떨어지면 ${P_ACT[p.act]}.`;
  return `③ 빚투는 ${P_Q3[p.q3]}${p.q3 === 1 ? '' : ''}.`;
}
function openPrinciple(R) {
  pDraft = principle ? Object.assign({}, principle) : { q1: 0, lv: 1, act: 0, q3: 0 };
  const draw = () => {
    const sel = (arr, key) => arr.map((t, k) => `<button class="${pDraft[key] === k ? 'on' : ''}" data-k="${key}" data-v="${k}">${t}</button>`).join('');
    const m = R.moment;
    const save = principle; principle = pDraft;
    const lines = [principleLine(1), principleLine(2), principleLine(3)]; principle = save;
    $('#principle').innerHTML = `
      <h2>다음 판, 나는 이렇게 할래</h2>
      <div class="hint">다음 판은 빠른 모드로 시작해요. 멈출 때마다 내 원칙을 보여줄게요.</div>
      <div class="card q"><div class="qt">1. 주식은 무엇을 보고 살까?</div><div class="past">지난 판의 나 · 산 이유 1위 "${esc(R.topReason || '주식을 사지 않음')}"</div><div class="chips">${sel(P_Q1, 'q1')}</div></div>
      <div class="card q"><div class="qt">2. 가진 주식이 떨어지면?</div><div class="past">지난 판의 나 · ${m ? esc(m.text.split(',')[0]) + '일 때 "' + m.name + '"' : '하락 멈춤 기록 없음'}</div>
        <div class="row"><span class="dw-lab">얼마나</span><div class="chips">${sel(P_LV, 'lv')}</div><span class="dw-lab">그러면</span><div class="chips">${sel(P_ACT, 'act')}</div></div></div>
      <div class="card q"><div class="qt">3. 빚투는?</div><div class="past">지난 판의 나 · 가장 많이 빌린 돈 ${won(R.maxLoan)}</div><div class="chips">${sel(P_Q3, 'q3')}</div></div>
      <div class="card mine"><b>나의 원칙</b>${lines.map(l => `<div>${esc(l)}</div>`).join('')}</div>
      <div class="p-acts"><button class="btn" id="p-back">◀ 결과</button><button class="btn primary" id="p-start">이 원칙으로 시작 ▶</button></div>`;
    $$('#principle .chips button').forEach(b => b.onclick = () => { pDraft[b.dataset.k] = +b.dataset.v; draw(); });
    $('#p-back').onclick = () => show('scr-result');
    $('#p-start').onclick = () => { principle = pDraft; opt.mode = 'fast'; startGame(false); };
  };
  draw(); show('scr-principle'); $('#scr-principle').scrollTop = 0;
}
