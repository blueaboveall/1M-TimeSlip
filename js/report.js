/* 결과 분석 · 결과 화면 · 보고서 이미지 · 원칙 화면
   기준: 노션 '투자자 유형 (v1)' (🔧 경계선은 플레이테스트 뒤 조정) */
'use strict';

const TYPES = {
  safe:  { p: ['🐢', '꾸준한 저축가', '적금 / 예금 / 국채를 정해 두고 그대로 가는 사람이에요.'], r: ['🏃', '피난형 투자자', '무서운 뉴스가 뜨면 현금 / 예금으로 피하는 사람이에요.'] },
  mid:   { p: ['🧺', '균형 설계자', '채권 / 금 / 지수 투자를 섞어 두고 가끔만 손보는 사람이에요.'], r: ['🔄', '갈대형 투자자', '이것저것 옮겨 다니지만 결국 제자리로 오는 사람이에요.'] },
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
    const idx = M[r.mi].ym < '2005-11' ? '종합주가지수' : '코스피';   // 2005-11-01 이름 바뀜
    const when = `${g.realYear(r.mi)}년 ${r.mi % 12 + 1}월 ${idx} ${pct < 0 ? '−' : '+'}${Math.abs(pct).toFixed(0)}%`;
    const tail = { calm: `당신의 돈은 대부분 ${topNow}에 있어 흔들리지 않았어요`, hold: '당신은 팔지 않고 그대로 두었어요', buy: '당신은 더 샀어요', escape: '당신은 팔고 빠져나왔어요', forced: '빚투로 버티다 반대매매를 당했어요' }[kind];
    const desc = { calm: `돈이 대부분 ${topNow}에 있어 하락에 흔들리지 않았어요.`, hold: '떨어져도 팔지 않고 그대로 두었어요.', buy: '떨어졌을 때 오히려 더 샀어요.', escape: '떨어지자 팔고 빠져나왔어요.', forced: '빚투로 버티다 강제로 팔렸어요(반대매매).' }[kind];   // 일기장 노란 카드의 짧은 설명
    moment = { r, kind, icon: MOMENT[kind][0], name: MOMENT[kind][1], text: `${when}, ${tail}`, desc, year: Math.floor(r.mi / 12), memo: r.memo, pct };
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
    const why = l => l.reason === '기타' && l.memo ? l.memo : l.reason;   // 메모만 쓴 경우는 메모가 이유
    let did = '거래 없음', reason = '';
    if (trades.length) { const t = trades[0]; did = `${t.asset}${t.name ? ' ' + t.name : ''} ${t.act}`; reason = why(t); }
    else if (holds.length) { did = '그대로'; reason = why(holds[0]); }
    const me = reason ? `${did} / "${reason}"` : did;
    const endH = [...g.history].reverse().find(h => h.mi <= y * 12 + 11);
    diary.push({ y, year: g.realYear(y * 12), ev, me, did, reason, end: endH ? endH.total : 0 });
  }
  if (moment) diary[moment.year].ev = `지수 최고점보다 ${Math.abs(moment.pct).toFixed(0)}% 하락`;
  // 같은 10년, 다른 선택 (물가 반영) — 같은 돈을 매달 넣었을 때 🔧
  const sims = { 나: [], '예금만': [], '지수 투자만': [], '현금만': [] };
  let dep = 0, units = 0, cash = 0; const FF = fundFactors(M);   // '지수 투자만'도 인덱스 펀드라 보수 반영
  const flowBy = {}; g.flows.forEach(f => { flowBy[f.mi] = (flowBy[f.mi] || 0) + f.amt; });
  M.forEach((m, mi) => {
    const f = flowBy[mi] || 0;
    dep = dep * (1 + m.dep / 100 / 12 * (1 - interestTax(m.ym))) + f;   // 그달 예금금리로 매달 이자 🔧
    units += f / (m.k200 * FF[mi]); cash += f;
    const k = cpi0 / m.cpi;
    const me = [...g.history].reverse().find(h => h.mi === mi && (!h.nw || h.w === h.nw));
    sims['나'].push((me ? me.total : 0) * k);
    sims['예금만'].push(dep * k); sims['지수 투자만'].push(units * m.k200 * FF[mi] * k); sims['현금만'].push(cash * k);
  });
  // 원칙 화면용
  const buys = g.log.filter(l => !l.auto && /사기/.test(l.act) && (l.asset === '주식' || l.asset === '빚투'));
  const rc = {}; buys.forEach(b => { if (b.reason !== '기타') rc[b.reason] = (rc[b.reason] || 0) + 1; });   // 메모만 쓴 '기타'는 1위 이유에서 뺌
  const topReason = Object.entries(rc).sort((a, b) => b[1] - a[1])[0];
  const maxLoan = g.log.filter(l => l.asset === '빚투' && l.act === '빌려서 사기').reduce((a, l) => Math.max(a, l.amt - l.own), 0);
  return { g, final, realFinal, realIn, win: realFinal > realIn, risk, zone, style, type, badge, top, moment, diary, sims, topReason: topReason ? topReason[0] : null, maxLoan, startY: g.start, endY: g.end };
}

function simGraph(sims, w = 660, h = 222) {
  const keys = Object.keys(sims), col = { 나: '#1f2328', '예금만': '#1565c0', '지수 투자만': '#c58a00', '현금만': '#8a94a0' };
  const all = keys.flatMap(k => sims[k]); const mx = Math.max(...all) * 1.08;
  const X0 = 52, X1 = w - 118, Y0 = 12, Y1 = h - 26;
  const X = i => X0 + (X1 - X0) * i / 119, Y = v => Y1 - (Y1 - Y0) * v / mx;
  let s = '';
  [0.33, 0.66, 1].forEach(f => { const v = mx / 1.08 * f; s += `<line x1="${X0}" x2="${X1}" y1="${Y(v)}" y2="${Y(v)}" stroke="#c9d1db"/><text x="${X0 - 6}" y="${Y(v) + 4}" font-size="10" text-anchor="end" fill="#4b535d">${Math.round(v / 10000).toLocaleString('ko-KR')}만</text>`; });
  const ends = [];
  keys.forEach(k => {
    const pts = sims[k].map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
    s += `<polyline points="${pts}" fill="none" stroke="${col[k]}" stroke-width="${k === '나' ? 4 : 2.5}" ${k === '현금만' ? 'stroke-dasharray="6 4"' : ''}/>`;
    ends.push([k, Y(sims[k][119])]);
  });
  ends.sort((a, b) => a[1] - b[1]); for (let i = 1; i < ends.length; i++) if (ends[i][1] - ends[i - 1][1] < 15) ends[i][1] = ends[i - 1][1] + 15;
  ends.forEach(([k, y]) => { s += `<text x="${X1 + 6}" y="${y + 4}" font-size="12" font-weight="${k === '나' ? 900 : 700}" fill="${col[k]}">${k} ${Math.round(sims[k][119] / 10000).toLocaleString('ko-KR')}만</text>`; });
  s += `<line x1="${X0}" x2="${X1}" y1="${Y1}" y2="${Y1}" stroke="#1f2328" stroke-width="2"/>`;
  [0, 3, 6, 9].forEach(y => { s += `<text x="${X(y * 12)}" y="${Y1 + 16}" font-size="11" font-weight="700">${y + 1}년차</text>`; });
  return `<svg viewBox="0 0 ${w} ${h}">${s}</svg>`;
}

// 이모지는 글꼴마다 그림이 글자칸 안에서 치우쳐 있음 → 캔버스에 그려 실제 그림의 가운데를 상자 가운데에 맞춤
function centerEmoji(box, ch) {
  if (!box) return;
  const S = 50, dpr = window.devicePixelRatio || 1, n = Math.round(S * dpr), c = document.createElement('canvas');
  c.width = n; c.height = n; c.style.width = c.style.height = S + 'px';
  const x = c.getContext('2d'), fs = Math.round(n * 0.62);
  x.font = `${fs}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(ch, n / 2, n / 2);
  const d = x.getImageData(0, 0, n, n).data; let x0 = n, y0 = n, x1 = -1, y1 = -1;
  for (let yy = 0; yy < n; yy++) for (let xx = 0; xx < n; xx++) if (d[(yy * n + xx) * 4 + 3] > 20) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
  if (x1 < 0) return;   // 그리지 못하면 원래 글자 그대로
  x.clearRect(0, 0, n, n); x.fillText(ch, n / 2 + (n / 2 - (x0 + x1) / 2), n / 2 + (n / 2 - (y0 + y1) / 2));
  box.innerHTML = ''; box.appendChild(c);
}
function renderResult(R) {
  const g = R.g, T = R.type, M = R.moment;
  $('#result').innerHTML = `
    ${g.sc === 'S1' ? '<div class="s1-window-caption">10년 결과</div>' : ''}
    <div class="bar"><h1>당신의 10년은 ${R.startY}~${R.endY}년이었어요</h1><span class="chip">${SC_NAME[g.sc]}</span></div>
    <div class="r-top">
      <div class="card r-me">
        <div class="r-head"><div class="r-char"><span>${T[0]}</span></div><div class="r-type">${T[1]}</div></div>
        <div class="r-badge">주력 자산 <span class="sep">|</span> ${R.badge}</div>
        <div class="r-desc">${T[2]}</div>
        <div class="r-nums"><div><div class="l">물가 반영 최종 자산</div><div class="v">${won(R.realFinal)}</div></div>
          <div><div class="l">물가를 이겼나</div><div class="v" style="color:${R.win ? 'var(--up)' : 'var(--down)'}">${R.win ? '이겼다' : '졌다'}</div></div></div>
      </div>
      <div class="card r-graph"><h3>같은 10년, 다른 선택</h3><div class="r-gbox">${simGraph(R.sims, 672, 152)}</div></div>
    </div>
    <div class="card r-diary"><h3>10년 일기장</h3>
      <div class="diary">${R.diary.map(d => {
        const key = M && M.year === d.y;
        const tag = (lb, v, cls = '') => `<div class="dl ${cls}"><span class="lb">${lb}</span><span class="v">${v}</span></div>`;   // 작은 이름표 + 내용
        if (key) return `<div class="dcard key"><div class="y">${d.y + 1}년차 (${d.year})</div><div>지수 ${M.pct < 0 ? '−' : '+'}${Math.abs(M.pct).toFixed(0)}%</div>${tag('그때 나', `${M.icon} ${M.name}`)}<div class="mdesc">${esc(M.desc)}</div>${M.memo ? tag('메모', `"${esc(M.memo)}"`) : ''}<span class="star">★ 결정적 순간</span></div>`;
        return `<div class="dcard"><div class="y">${d.y + 1}년차 (${d.year})</div><div class="e">${esc(d.ev)}</div>${tag('한 일', esc(d.did))}${d.reason ? tag('이유', `"${esc(d.reason)}"`) : ''}<div class="end">연말 ${won(d.end)}</div></div>`;
      }).join('')}</div></div>
    <div class="r-acts">${g.principle ? '<button class="dark" id="r-check">내 원칙, 지켰나? ▶</button>' : '<button id="r-save">보고서 저장</button><button class="dark" id="r-again">한 판 더 ▶</button><button id="r-quit">종료</button>'}</div>`;
  centerEmoji($('#result .r-char'), T[0]);
  if (g.principle) { $('#r-check').onclick = () => openCheck(R); return; }
  $('#r-save').onclick = () => savePNG(R);
  $('#r-again').onclick = () => openPrinciple(R);
  $('#r-quit').onclick = () => { clearSave(); show('scr-title'); };
}

/* ---- 두 번째 판: 내 원칙, 지켰나? (12/03 확정) ----
   ① 주식(빚투 포함, 개별 종목) 살 때 고른 이유·가격으로 판정
      뉴스·공시 → 이유 '뉴스를 보고' / 친구 → '주변 이야기를 듣고' / 많이 올랐을 때·내렸을 때 → 산 값이 3달 전 달말 값보다 10% 넘게 높은지·낮은지 🔧
   ② 하락 멈춤(같은 고점에서 시작한 하락마다)에서 고른 하락폭에 처음 닿은 멈춤의 선택을 원칙과 비교
   ③ 빚투: 안 한다 → 빚투로 산 적 있는지 / 10%까지만 → 빚투로 산 직후 빚투 주식 값이 총자산의 10%를 넘었는지
   ④ 직접 쓴 한 줄은 판정하지 않음 (스스로 돌아봐요)
   모두 지킴 ✅, 절반 이상 △, 절반 미만 ❌, 판정할 일이 없으면 '－' */
const PJ_ICON = { ok: '✅', mid: '△', no: '❌', self: '✍', none: '－' };
const PJ_TAG = { ok: '지켰어요', mid: '대체로 지켰어요', no: '못 지켰어요', self: '스스로 돌아봐요', none: '판정할 일이 없었어요' };
const PJ_ACT = ['hold', 'some', 'all', 'buy'];
const eul = w => { const c = w.charCodeAt(w.length - 1); return w + (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28 ? '을' : '를'); };   // 받침 따라 을/를
function judgePrinciple(g) {
  const P = g.principle; if (!P) return null;
  const save = principle; principle = P;
  const lines = [principleLine(1), principleLine(2), principleLine(3)]; principle = save;
  const lab = mi => `${Math.floor(mi / 12) + 1}년차 ${mi % 12 + 1}월`;
  const rate = (k, n) => k === n ? 'ok' : k * 2 >= n ? 'mid' : 'no';
  const out = [];
  // ①
  const buys = g.log.filter(l => (l.asset === '주식' && l.act === '사기') || (l.asset === '빚투' && l.act === '빌려서 사기' && g.stockNames.includes(l.name)));
  let r1;
  if (P.q1 === 4) r1 = buys.length ? { v: 'no', ev: `${lab(buys[0].mi)}에 ${buys[0].asset === '빚투' ? '빚투로 ' : ''}${eul(buys[0].name)} 샀어요. 모두 ${buys.length}번 샀어요.` } : { v: 'ok', ev: '10년 동안 주식을 한 번도 사지 않았어요.' };
  else if (!buys.length) r1 = { v: 'none', ev: '이번 10년에는 주식을 사지 않았어요.' };
  else if (P.q1 <= 1) {
    const want = P.q1 === 0 ? '뉴스를 보고' : '주변 이야기를 듣고', k = buys.filter(l => l.reason === want).length;
    r1 = { v: rate(k, buys.length), ev: `주식을 ${buys.length}번 샀고, 그중 ${k}번은 이유가 '${want}'였어요.` };
  } else {
    const up = P.q1 === 2;
    const k = buys.filter(l => { const m0 = g.months[l.mi - 3], b = m0 && m0.stocks[l.name]; if (!b) return false; const ch = l.price / b - 1; return up ? ch > 0.1 : ch < -0.1; }).length;
    r1 = { v: rate(k, buys.length), ev: `주식을 ${buys.length}번 샀고, 그중 ${k}번은 3달 전보다 10% 넘게 ${up ? '오른' : '내린'} 값에 샀어요.` };
  }
  out.push({ line: lines[0], ...r1 });
  // ②
  const target = [-10, -20, -30][P.lv];
  const seen = new Set(), hits = [];
  g.pauseRecords.filter(r => r.p.kind === 'drop').forEach(r => { if (seen.has(r.p.peak) || Math.min(...r.p.levels) > target) return; seen.add(r.p.peak); hits.push(r); });
  const DEC = { hold: '그대로', some: '일부 팔기', all: '전부 팔기', buy: '더 사기' };
  let r2;
  if (!hits.length) r2 = { v: 'none', ev: `고점보다 ${-target}% 넘게 떨어진 멈춤이 없었어요.` };
  else {
    const k = hits.filter(r => r.decision === PJ_ACT[P.act]).length;
    const nm = r => (g.months[r.mi].ym < '2005-11' ? '종합주가지수' : '코스피');
    const one = r => `${lab(r.mi)} ${nm(r)} −${-Math.min(...r.p.levels)}% 멈춤에서 '${DEC[r.decision] || '선택 없음'}'${eul(DEC[r.decision] || '선택 없음').slice(-1)} 골랐어요.`;
    const want = DEC[PJ_ACT[P.act]];
    r2 = { v: rate(k, hits.length), ev: hits.length === 1 ? one(hits[0]) : `−${-target}% 넘게 떨어진 하락 ${hits.length}번 중 ${k}번 '${want}'${eul(want).slice(-1)} 골랐어요. (처음: ${lab(hits[0].mi)} ${nm(hits[0])} −${-Math.min(...hits[0].p.levels)}% 멈춤, '${DEC[hits[0].decision] || '선택 없음'}')` };
  }
  out.push({ line: lines[1], ...r2 });
  // ③
  const mb = g.log.filter(l => l.asset === '빚투' && l.act === '빌려서 사기');
  let r3;
  if (P.q3 === 2) r3 = { v: 'none', ev: '정하지 않은 원칙이라 판정하지 않아요.' + (mb.length ? ` (빚투로 ${mb.length}번 샀어요)` : '') };
  else if (!mb.length) r3 = { v: 'ok', ev: '10년 동안 빚투를 하지 않았어요.' };
  else if (P.q3 === 0) r3 = { v: 'no', ev: `${lab(mb[0].mi)}에 빚투로 ${eul(mb[0].name)} 샀어요.${mb.length > 1 ? ` 모두 ${mb.length}번 샀어요.` : ''}` };
  else {
    const over = mb.filter(l => l.share > 0.1);
    r3 = over.length ? { v: rate(mb.length - over.length, mb.length), ev: `${lab(over[0].mi)}에 빚투 주식이 총자산의 ${Math.round(over[0].share * 100)}%까지 늘었어요.` } : { v: 'ok', ev: `빚투로 ${mb.length}번 샀고, 늘 총자산의 10% 안이었어요.` };
  }
  out.push({ line: lines[2], ...r3 });
  if (P.memo) out.push({ line: `④ ${P.memo}`, v: 'self', ev: '직접 쓴 원칙은 시뮬레이션이 판정하지 않아요.' });
  const cnt = v => out.filter(o => o.v === v).length;
  return { rows: out, sum: `지킴 ${cnt('ok')} | 대체로 ${cnt('mid')} | 못 지킴 ${cnt('no')}` };
}
function openCheck(R) {
  const J = R.judge || (R.judge = judgePrinciple(R.g));
  $('#check').innerHTML = `
    <div class="bar"><h1>내 원칙, 지켰나?</h1><span class="chip">${J.sum}</span></div>
    <div class="card pj-card"><div class="pj-intro">시뮬레이션을 시작할 때 세운 원칙을, 이번 10년 동안 실제로 한 선택과 비교했어요.</div>
      <div class="pj">${J.rows.map(p => `<div class="pj-row ${p.v}"><div class="pj-l">${esc(p.line)}</div><div class="pj-b ${p.v}">${PJ_ICON[p.v]} ${PJ_TAG[p.v]}</div><div class="pj-e">${esc(p.ev)}</div></div>`).join('')}</div></div>
    <div class="r-acts"><button id="c-save">보고서 저장</button><button id="c-quit">종료</button></div>`;
  $('#c-save').onclick = () => savePNG(R);
  $('#c-quit').onclick = () => { clearSave(); show('scr-title'); };
  show('scr-check'); $('#scr-check').scrollTop = 0;
}

/* ---- 보고서 이미지 (PNG) ---- */
const REPORT_PRINCIPLE = true;   // 두 번째 판(원칙 모드) 보고서에 '나의 원칙' 상자 (12/01 확정)
async function savePNG(R) {
  try { await Promise.all(['400 20px', '700 20px', '900 20px'].map(f => document.fonts.load(`${f} 'Noto Sans KR'`))); } catch (e) {}   // 글꼴을 다 받은 뒤 그려야 굵기가 맞게 나옴
  const P = REPORT_PRINCIPLE && R.g.principle;
  const J = P ? (R.judge || (R.judge = judgePrinciple(R.g))) : null;
  const PH = P ? 92 + J.rows.length * 62 + 20 : 0;   // 원칙 상자 높이 = 제목 + 줄마다 (원칙 + 근거) (+ 아래 여백)
  const TOP = 44;   // 맨 위 가운데 '100만원 타임슬립' 줄만큼 아래로 내림
  const xp = R.g.sc === 'S1';
  const W = 1080, H = (R.moment ? 1340 : 1180) + PH, c = document.createElement('canvas');
  c.width = W + (xp ? 120 : 0);
  c.height = H + TOP + (xp ? 116 : 0);
  const x = c.getContext('2d'), F = (w, s) => `${w} ${s}px 'Noto Sans KR', sans-serif`;
  if (xp) {
    const wallpaper = new Image();
    wallpaper.src = 'img/s1/wallpaper.jpg';
    x.fillStyle = '#4077be';
    x.fillRect(0, 0, c.width, c.height);
    try {
      await wallpaper.decode();
      const scale = Math.max(c.width / wallpaper.width, c.height / wallpaper.height);
      const w = wallpaper.width * scale, h = wallpaper.height * scale;
      x.drawImage(wallpaper, (c.width - w) / 2, (c.height - h) / 2, w, h);
    } catch (e) {} // Keep a blue desktop if the wallpaper cannot load.
    x.save();
    x.shadowColor = 'rgba(0,0,0,.36)';
    x.shadowOffsetX = 4;
    x.shadowOffsetY = 5;
    x.shadowBlur = 6;
    x.fillStyle = '#0055d9';
    x.beginPath();
    x.roundRect(58, 42, W + 4, H + TOP + 38, 7);
    x.fill();
    x.restore();
    const luna = x.createLinearGradient(0, 44, 0, 76);
    [[0,'#68a5ff'],[.1,'#247aff'],[.3,'#0057f0'],[.78,'#0759d8'],[1,'#00338d']]
      .forEach(([stop, color]) => luna.addColorStop(stop, color));
    x.fillStyle = luna;
    x.beginPath();
    x.roundRect(60, 44, W, 32, [5, 5, 0, 0]);
    x.fill();
    x.font = 'bold 15px Tahoma, "Noto Sans KR", sans-serif';
    x.fillStyle = '#fff';
    x.fillText('나의 10년 보고서', 70, 63);
    x.translate(60, 76);
  }
  x.fillStyle = xp ? '#ece9d8' : '#dfe8f3';
  x.fillRect(0, 0, W, H + TOP);
  const box = (bx, by, bw, bh, fill = '#fff') => {
    if (xp) {
      x.fillStyle = fill === '#fff6cc' ? '#fff2bf' : fill === '#fff' ? '#f8f7ef' : fill;
      x.fillRect(bx, by, bw, bh);
      x.lineWidth = 1;
      x.strokeStyle = '#aca899';
      x.strokeRect(bx + .5, by + .5, bw - 1, bh - 1);
      x.strokeStyle = '#fffdf4';
      x.strokeRect(bx + 1.5, by + 1.5, bw - 3, bh - 3);
      return;
    }
    x.fillStyle = '#1f2328'; x.fillRect(bx + 6, by + 6, bw, bh);
    x.fillStyle = fill; x.fillRect(bx, by, bw, bh);
    x.lineWidth = 4; x.strokeStyle = '#1f2328'; x.strokeRect(bx, by, bw, bh);
  };
  const txt = (t, tx, ty, f, col = '#1f2328', al = 'left') => { x.font = f; x.fillStyle = col; x.textAlign = al; x.fillText(t, tx, ty); };
  const wrap = (t, tx, ty, maxW, lh, f) => { x.font = f; x.fillStyle = '#1f2328'; x.textAlign = 'left'; let line = ''; for (const ch of t) { if (x.measureText(line + ch).width > maxW) { x.fillText(line, tx, ty); ty += lh; line = ch; } else line += ch; } x.fillText(line, tx, ty); return ty; };
  // 맨 위 가운데: 게임 이름 / 그 아래 왼쪽: 보고서 제목 + (상자 밖) 몇 년이었는지
  txt('100만원 타임슬립', W / 2, 58, F(900, 28), '#1f2328', 'center');
  x.translate(0, TOP);
  txt('나의 10년 보고서', 60, 80, F(900, 34));
  txt(`당신의 10년은 ${R.startY}~${R.endY}년이었어요 | ${SC_NAME[R.g.sc]}`, 60, 124, F(700, 22));
  // 유형
  box(60, 154, 960, 200);
  txt(`${R.type[0]} ${R.type[1]}`, 90, 225, F(900, 50));
  txt(`주력 자산 | ${R.badge}`, 90, 278, F(700, 24));
  txt(R.type[2], 90, 322, F(400, 22));
  // 숫자: 이름과 값을 한 줄에
  box(60, 384, 960, 150);
  const nums = [['최종 자산', won(R.final)], ['물가 반영 최종 자산', won(R.realFinal)], ['넣은 돈 (물가 반영)', won(R.realIn)], ['물가를 이겼나', R.win ? '이겼다' : '졌다']];
  x.textBaseline = 'middle';   // 이름과 값을 같은 줄 가운데에 맞춤
  nums.forEach(([l, v], k) => { const bx = 90 + (k % 2) * 470, by = 430 + Math.floor(k / 2) * 60; txt(l, bx, by, F(700, 19), '#4b535d'); txt(v, bx + 420, by, F(900, 28), k === 3 ? (R.win ? '#b71c1c' : '#1565c0') : '#1f2328', 'right'); });
  x.textBaseline = 'alphabetic';
  let y = 564;
  if (R.moment) { box(60, y, 960, 130, '#fff6cc'); txt(`★ 결정적 순간 | ${R.moment.icon} ${R.moment.name}`, 90, y + 45, F(900, 26)); wrap(R.moment.text + (R.moment.memo ? ` / "${R.moment.memo}"` : ''), 90, y + 90, 900, 30, F(400, 21)); y += 160; }
  if (P) {   // 이번 판에 세운 원칙
    box(60, y, 960, PH - 30, '#ffd84a'); txt('나의 원칙, 지켰나?', 90, y + 45, F(900, 26)); txt(J.sum, 990, y + 45, F(700, 20), '#1f2328', 'right');
    const BC = { ok: '#b71c1c', mid: '#8a5a00', no: '#1565c0', self: '#4b535d', none: '#4b535d' };
    const cut = (t, f, w) => { x.font = f; if (x.measureText(t).width <= w) return t; while (t.length && x.measureText(t + '…').width > w) t = t.slice(0, -1); return t + '…'; };
    J.rows.forEach((p, k) => { const yy = y + 92 + k * 62; txt(cut(p.line, F(700, 21), 640), 90, yy, F(700, 21)); txt(`${PJ_ICON[p.v]} ${PJ_TAG[p.v]}`, 990, yy, F(900, 21), BC[p.v], 'right'); txt(cut(p.ev, F(400, 18), 870), 116, yy + 28, F(400, 18), '#4b535d'); });
    y += PH;
  }
  // 같은 10년, 다른 선택 (물가 반영)
  const gh = H - y - 60; box(60, y, 960, gh, xp ? '#fcfcf9' : '#fff');
  txt('같은 10년, 다른 선택', 90, y + 50, F(900, 26));
  txt('같은 돈을 매달 넣었을 때 | 1년차 1월 돈 가치로 계산', 90, y + 84, F(400, 18), '#4b535d');
  const col = { 나: '#1f2328', '예금만': '#1565c0', '지수 투자만': '#c58a00', '현금만': '#8a94a0' }, keys = Object.keys(R.sims);
  const mx = Math.max(...keys.flatMap(k => R.sims[k])) * 1.08;
  const X0 = 150, X1 = 800, Y0 = y + 120, Y1 = y + gh - 70;
  const X = i => X0 + (X1 - X0) * i / 119, Y = v => Y1 - (Y1 - Y0) * v / mx;
  x.lineWidth = 1; x.strokeStyle = '#c9d1db';
  [0.33, 0.66, 1].forEach(f => { const v = mx / 1.08 * f; x.beginPath(); x.moveTo(X0, Y(v)); x.lineTo(X1, Y(v)); x.stroke(); txt(`${Math.round(v / 10000).toLocaleString('ko-KR')}만`, X0 - 10, Y(v) + 6, F(400, 16), '#4b535d', 'right'); });
  keys.forEach(k => {
    x.beginPath(); R.sims[k].forEach((v, i) => i ? x.lineTo(X(i), Y(v)) : x.moveTo(X(i), Y(v)));
    x.strokeStyle = col[k]; x.lineWidth = k === '나' ? 6 : 3.5; x.setLineDash(k === '현금만' ? [10, 7] : []); x.stroke();
  });
  x.setLineDash([]);
  const ends = keys.map(k => [k, Y(R.sims[k][119])]).sort((a, b) => a[1] - b[1]);
  for (let i = 1; i < ends.length; i++) if (ends[i][1] - ends[i - 1][1] < 26) ends[i][1] = ends[i - 1][1] + 26;
  ends.forEach(([k, ey]) => txt(`${k} ${Math.round(R.sims[k][119] / 10000).toLocaleString('ko-KR')}만`, X1 + 14, ey + 7, F(k === '나' ? 900 : 700, 20), col[k]));
  x.lineWidth = 3; x.strokeStyle = '#1f2328'; x.beginPath(); x.moveTo(X0, Y1); x.lineTo(X1, Y1); x.stroke();
  [0, 3, 6, 9].forEach(t => txt(`${t + 1}년차`, X(t * 12), Y1 + 30, F(700, 17)));
  c.toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = '100만원_타임슬립_보고서.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); });
}

/* ---- 원칙 화면 ---- */
const P_Q1 = ['뉴스, 공시 확인하고', '친구 얘기 듣고', '많이 올랐을 때', '많이 내렸을 때', '주식은 안 산다'];
const P_ACT_BTN = ['그대로', '일부 팔기', '전부 팔기', '더 사기'];
const P_LV = ['−10%', '−20%', '−30%'], P_ACT = ['그대로 둔다', '일부 판다', '전부 판다', '더 산다'], P_Q3 = ['안 한다', '총자산의 10%까지만', '정하지 않는다'];
let pDraft = null;
function principleLine(n) {
  const p = principle; if (!p) return '';
  if (n === 1) return p.q1 === 4 ? '① 주식은 안 산다.' : `① 주식은 ${P_Q1[p.q1]} 산다.`;
  if (n === 2) return `② ${P_LV[p.lv]} 떨어지면 ${P_ACT[p.act]}.`;
  if (n === 3) return `③ 빚투는 ${P_Q3[p.q3]}.`;
  return p.memo ? `“${p.memo}”` : '';
}
// 한 판 더: 방금 한 시나리오를 뺀 나머지 중 열린 것에서 랜덤. 열린 게 없으면 같은 시나리오
function pickNextSc(cur) {
  const others = ['S1', 'S2', 'S3'].filter(s => s !== cur && OPEN_SC.includes(s));
  return others.length ? others[Math.floor(Math.random() * others.length)] : cur;
}
function openPrinciple(R) {
  if (!R.nextSc) R.nextSc = pickNextSc(R.g.sc);
  const same = R.nextSc === R.g.sc;
  const chip = same ? `다음 판 | 같은 10년 (${R.g.sc} ${SC_NAME[R.g.sc]}) | 빠른 모드` : '다음 판 | 다른 10년 | 빠른 모드';
  pDraft = principle ? Object.assign({}, principle) : { q1: 0, lv: 1, act: 0, q3: 0, memo: '' };
  const draw = () => {
    const sel = (arr, key) => arr.map((t, k) => `<button class="${pDraft[key] === k ? 'on' : ''}" data-k="${key}" data-v="${k}">${t}</button>`).join('');
    const save = principle; principle = pDraft;
    const lines = [principleLine(1), principleLine(2), principleLine(3)]; principle = save;
    const m = R.moment;
    const s3 = R.g.sc === 'S3' && !guideOnly;
    const radios = (arr, key, nm) => arr.map((t, k) => `<label><input type="radio" name="${nm}" value="${k}" data-k="${key}" ${pDraft[key] === k ? 'checked' : ''}>${t}</label>`).join('');
    if (s3) {
      const pastQ1 = esc(R.topReason || '주식을 사지 않음');
      $('#principle').innerHTML = `
      <p class="s3-page-caption">원칙 정하기</p>
      <header class="bar"><h1 id="s3-principle-title" tabindex="-1">다음 판, 나는 이렇게 할래</h1><span class="chip">${chip}</span></header>
      <section class="card q"><span class="no" aria-hidden="true">1</span><div><h2>주식은 무엇을 보고 살까?</h2><p class="past">지난 판의 나 | 산 이유 1위 "${pastQ1}"</p></div><div class="opts"><fieldset class="s3-rule-options"><legend>매수 기준</legend><div>${radios(P_Q1, 'q1', 'purchase')}</div></fieldset></div></section>
      <section class="card q"><span class="no" aria-hidden="true">2</span><div><h2>가진 주식이 떨어지면?</h2><p class="past">지난 판의 나 | ${m ? esc(m.text.split(',')[0]) + '일 때 "' + m.name + '"' : '하락 멈춤 기록 없음'}</p></div><div class="opts"><fieldset class="s3-rule-options"><legend>얼마나</legend><div>${radios(P_LV, 'lv', 'level')}</div></fieldset><fieldset class="s3-rule-options"><legend>그러면</legend><div>${radios(P_ACT_BTN, 'act', 'drop')}</div></fieldset></div></section>
      <section class="card q"><span class="no" aria-hidden="true">3</span><div><h2>빚투는?</h2><p class="past">지난 판의 나 | 가장 많이 빌린 돈 ${won(R.maxLoan)}</p></div><div class="opts"><fieldset class="s3-rule-options"><legend>빚투 기준</legend><div>${radios(P_Q3, 'q3', 'debt')}</div></fieldset></div></section>
      <section class="card mine"><h2>나의 원칙</h2><div class="s3-rule-finish"><div class="s3-rule-fields"><ol class="s3-principle-lines" aria-live="polite">${lines.map(l => `<li>${esc(l.slice(2))}</li>`).join('')}</ol><input id="p-memo" maxlength="60" placeholder="한 줄 더 쓰고 싶으면 (선택)" aria-label="한 줄 더 쓰고 싶으면 (선택)" autocomplete="off" value="${esc(pDraft.memo || '')}"></div>
        <div class="r-acts"><button type="button" id="p-back">◀ 결과</button><button type="button" class="dark" id="p-start">이 원칙으로 시작 ▶</button></div></div></section>`;
      $$('#principle input[type=radio]').forEach(b => b.onchange = () => { pDraft[b.dataset.k] = +b.value; draw(); });
    } else
    $('#principle').innerHTML = `
      ${R.g.sc === 'S1' ? '<div class="s1-window-caption">원칙 정하기</div>' : ''}
      <div class="bar"><h1>다음 판, 나는 이렇게 할래</h1><span class="chip">${chip}</span></div>
      <div class="card q"><div class="no">1</div><div><div class="qt">주식은 무엇을 보고 살까?</div><span class="past">지난 판의 나 | 산 이유 1위 "${esc(R.topReason || '주식을 사지 않음')}"</span></div><div class="opts"><div class="row">${sel(P_Q1, 'q1')}</div></div></div>
      <div class="card q"><div class="no">2</div><div><div class="qt">가진 주식이 떨어지면?</div><span class="past">지난 판의 나 | ${m ? esc(m.text.split(',')[0]) + '일 때 "' + m.name + '"' : '하락 멈춤 기록 없음'}</span></div>
        <div class="opts"><div class="row"><span class="k">얼마나</span>${sel(P_LV, 'lv')}</div><div class="row"><span class="k">그러면</span>${sel(P_ACT_BTN, 'act')}</div></div></div>
      <div class="card q"><div class="no">3</div><div><div class="qt">빚투는?</div><span class="past">지난 판의 나 | 가장 많이 빌린 돈 ${won(R.maxLoan)}</span></div><div class="opts"><div class="row">${sel(P_Q3, 'q3')}</div></div></div>
      <div class="mine"><h3>나의 원칙</h3><div class="list">${lines.map(l => `<div>${esc(l)}</div>`).join('')}</div>
        <div class="acts"><button id="p-back">◀ 결과</button><button class="dark" id="p-start">이 원칙으로 시작 ▶</button></div>
        <input id="p-memo" maxlength="60" placeholder="한 줄 더 쓰고 싶으면 (선택)" value="${esc(pDraft.memo || '')}"></div>`;
    if (!s3) $$('#principle .opts button').forEach(b => b.onclick = () => { pDraft[b.dataset.k] = +b.dataset.v; draw(); });
    $('#p-memo').oninput = e => { pDraft.memo = e.target.value; };
    $('#p-back').onclick = () => show('scr-result');
    $('#p-start').onclick = () => { principle = pDraft; opt.mode = 'fast'; forcedSc = R.nextSc; startGame(false); };
  };
  draw(); show('scr-principle'); $('#scr-principle').scrollTop = 0;
}
