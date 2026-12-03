/* 100만원 타임슬립 — 게임 규칙 엔진
   규칙 출처: 노션 '자산별 게임 규칙', '데이터 빈 곳 처리 / 세후 월급 / 멈춤 기준', '투자자 유형 (v1)'
   🔧 표시는 게임을 위한 단순화(기획서 '모델링 가정') */
'use strict';

const START_CASH = 1000000;
/* 결정 이유: 자산·행동마다 다른 5가지 */
const REASON_SETS = {
  buy:        ['더 오를 것 같아서', '많이 떨어져서 싸 보여서', '뉴스를 보고', '주변 이야기를 듣고', '그냥 감으로'],
  sell:       ['더 떨어질 것 같아서', '이익을 챙기려고', '손해를 더 보기 싫어서', '뉴스를 보고', '주변 이야기를 듣고'],
  marginBuy:  ['더 크게 벌고 싶어서', '꼭 오를 것 같아서', '뉴스를 보고', '주변 이야기를 듣고', '그냥 감으로'],
  marginSell: ['강제로 팔릴까 봐', '이자가 부담돼서', '이익을 챙기려고', '손해를 더 보기 싫어서', '주변 이야기를 듣고'],
  save:       ['안전하게 모으려고', '금리가 괜찮아서', '투자가 불안해서', '주변 이야기를 듣고', '그냥 감으로'],
  cancel:     ['다른 데 투자하려고', '금리가 더 좋은 데로 옮기려고', '현금으로 갖고 있으려고', '주변 이야기를 듣고', '그냥 감으로'],
  bondBuy:    ['정해진 이자를 받으려고', '금리가 높아서', '주식이 불안해서', '뉴스를 보고', '주변 이야기를 듣고'],
  bondSell:   ['값이 올라 이익을 챙기려고', '금리가 올라 값이 더 떨어질까 봐', '다른 데 투자하려고', '뉴스를 보고', '그냥 감으로'],
  hold:       ['원래 계획대로', '곧 다시 오를 것 같아서', '팔면 손해가 확정돼서', '뭘 해야 할지 몰라서', '주변 이야기를 듣고'],
  sellAll:    ['더 떨어질 것 같아서', '손해를 더 보기 싫어서', '무서워서', '뉴스를 보고', '주변 이야기를 듣고'],
};
const BOND_TYPES = {
  gov3:  { name: '나라채 3년',     years: 3,  risk: 2 },
  gov10: { name: '나라채 10년',    years: 10, risk: 2 },
  aa3:   { name: '우량회사채 3년', years: 3,  risk: 2 },
  bbb3:  { name: '위험회사채 3년', years: 3,  risk: 3 },
};
const BLUE_CHIPS = { S1: ['A반도체', 'B자동차'], S2: ['A반도체', 'B자동차'], S3: ['A반도체', 'G플랫폼'] };   // 시나리오별 우량주 (위험 점수 4), 나머지는 테마주 (5)
/* 빚투 보증금률 (내 돈 비율)
   ~1999.12 법으로 40% 고정, 1999.12.10부터 증권사 자율 (한국경제 1999-12-02, 자본시장연구원 2022)
   2007년 대우증권 164종목 30%→40% (한국일보 2007-06-22), 2008년부터 법정 최저 40% (한국일보 2007-12-03)
   S1(1998~2007)은 40% 🔧 (2000~2006 실제 증권사 비율은 못 찾음).
   2008년부터 45% 🔧: 법정 최저 40%·담보유지비율 140%, 증권사 약관은 대개 45%·140% (삼성증권·한국투자증권 신용거래 안내) */
function marginOwnAt(ym) { return ym < '2008-01' ? 0.40 : 0.45; }
const MARGIN_ETF = '지수 ETF';                    // 빚투로 살 수 있는 ETF
const ETF_MARGIN_FROM = '2002-12-23';             // ETF 신용거래 시작 (대우증권, 한국일보 2002-12)
const MARGIN_KEEP = 1.40;                         // 담보비율 140%
const RISK_WARN = {
  bond: '중간에 팔면 금리에 따라 원금보다 적게 받을 수 있어요.',
  bbb3: '회사가 어려워지면 원금을 잃을 수 있어요.',
  price: '가격이 떨어지면 원금보다 적어질 수 있어요.',
  margin: '떨어지면 손실이 커지고, 강제로 팔릴 수 있어요.',
};

/* 이자소득세 (주민세 포함, 지급 시점 기준)
   1998.1~9 22% · 1998.10~1999 24.2% (서울신문 1998-10-12, 1999-03-15)
   2000 22% (소득세 20%, 매일신문 1999-08-17) · 2001~2004 16.5% (서울신문 2001-02-05)
   2005~ 15.4% (소득세 14%, 매일신문 2004-12-27) */
function interestTax(ym) {
  if (ym < '1998-10') return 0.22;
  if (ym < '2000-01') return 0.242;
  if (ym < '2001-01') return 0.22;
  if (ym < '2005-01') return 0.165;
  return 0.154;
}
/* 증권거래세 (코스피는 농특세 0.15% 포함, 코스닥은 거래세만. 두 시장 합계가 같음)
   ~2019.5 0.3% → 2019.6 0.25% → 2021 0.23% → 2023 0.20% → 2024 0.18% → 2025 0.15% (노컷뉴스·머니투데이 2025-07-31) */
// 인덱스 펀드 총보수 (연 %, 펀드 값에서 매달 1/12씩 빠짐) 🔧 모델링 가정: 시기별 대표값
//  ~2007: 1.5% (인덱스펀드 평균 보수 연 1.5%, 이투데이 2006·2007, 펀드닥터 2000년 이후 평균)
//  2008~2015: 1.0% (인덱스펀드 총보수 1% 내외, 한국일보 2012-05)
//  2016~: 0.7% (코스피200 인덱스 펀드 C클래스 총보수 예: IBK 0.70%, 펀드이티에프)
function fundFee(ym) { return ym < '2008-01' ? 1.5 : ym < '2016-01' ? 1.0 : 0.7; }
// mi번째 달의 '보수 뺀 값' 비율 (1에서 시작해 매달 1 − 보수/12씩 곱함)
function fundFactors(months) { const f = [1]; for (let i = 1; i < months.length; i++) f.push(f[i - 1] * (1 - fundFee(months[i - 1].ym) / 100 / 12)); return f; }
function stockTax(ym) {
  if (ym < '2019-06') return 0.003;
  if (ym < '2021-01') return 0.0025;
  if (ym < '2023-01') return 0.0023;
  if (ym < '2024-01') return 0.002;
  if (ym < '2025-01') return 0.0018;
  return 0.0015;
}
/* 금: ~2003.6 골드바(살 때 +10%), 2003.7~2014.2 금통장(2010.12부터 판 이익의 15.4%), 2014.3~ KRX 금계좌 */
function goldMethod(ym) {
  if (ym < '2003-07') return { name: '골드바', buyFee: 0.10, gainTax: 0 };
  if (ym < '2014-03') return { name: '금통장', buyFee: 0, gainTax: ym >= '2010-12' ? 0.154 : 0 };
  return { name: 'KRX 금계좌', buyFee: 0, gainTax: 0 };
}
function addMonths(ym, n) {
  let [y, m] = ym.split('-').map(Number);
  m += n; y += Math.floor((m - 1) / 12); m = ((m - 1) % 12 + 12) % 12 + 1;
  return `${y}-${String(m).padStart(2, '0')}`;
}
function monthsBetween(a, b) { const [y1, m1] = a.split('-').map(Number), [y2, m2] = b.split('-').map(Number); return (y2 - y1) * 12 + (m2 - m1); }

/* 채권 가격: 남은 이자와 원금을 지금의 같은 종류 채권 금리로 할인 (6개월마다 이자) 🔧 */
function bondPrice(face, coupon, monthsLeft, monthsToCoupon, y) {
  if (monthsLeft <= 0) return face;
  const r = y / 100 / 2, c = face * coupon / 100 / 2;
  let pv = 0, t = monthsToCoupon;
  while (t <= monthsLeft + 1e-9) { pv += c / Math.pow(1 + r, t / 6); t += 6; }
  pv += face / Math.pow(1 + r, monthsLeft / 6);
  return pv;
}

class Game {
  constructor(data, sc, opts = {}) {
    this.D = data; this.sc = sc;
    this.mode = opts.mode || 'normal';
    this.principle = opts.principle || null;
    const M = data.months[sc], P = data.pauses[sc];
    this.months = M.months; this.fundF = fundFactors(M.months); this.stockNames = Object.keys(M.stocks); this.marginNames = [...this.stockNames, MARGIN_ETF];
    this.start = M.start; this.end = M.end;
    this.events = data.events.events[sc] || [];
    this.friends = data.events.friends;
    // 진행 단계: 멈춤 달만 주 단위
    const pauseBy = {}; P.pauses.forEach(p => { pauseBy[p.ym] = p; });
    this.steps = [];
    this.months.forEach((m, mi) => {
      const p = pauseBy[m.ym];
      if (p && P.weekly[m.ym]) {
        const wk = P.weekly[m.ym];
        wk.forEach((w, wi) => this.steps.push({ mi, ym: m.ym, w: w.w, nw: wk.length, date: w.date, px: w, first: wi === 0, last: wi === wk.length - 1, pause: w.w === p.week ? p : null }));
      } else {
        this.steps.push({ mi, ym: m.ym, w: 0, nw: 0, date: m.date, px: m, first: true, last: true, pause: null });
      }
    });
    this.i = -1;
    this.s = {
      debt: 0,
      deposits: [], savings: [], bonds: [],
      gold: { g: 0, cost: 0 },
      stocks: {}, margin: {},
      fund: { units: 0, cost: 0 }, etf: { n: 0, cost: 0 }, lev: { n: 0, cost: 0 },
    };
    this.stockNames.forEach(n => { this.s.stocks[n] = { n: 0, cost: 0 }; });
    this.marginNames.forEach(n => { this.s.margin[n] = { n: 0, cost: 0, loan: 0 }; });
    // 자산별 손익 계산용: 현금이 어느 자산 때문에 들고 났는지 누적 (결산 화면)
    this.cumFlow = {}; this._tag = null; this.valMonthly = []; this.flowMonthly = [];
    let cash = START_CASH;
    Object.defineProperty(this.s, 'cash', { enumerable: true, get: () => cash, set: v => { const d = v - cash; if (d) { const t = this._tag || '?'; this.cumFlow[t] = (this.cumFlow[t] || 0) + d; } cash = v; } });
    this.invested = START_CASH;          // 넣은 돈 (시작 100만원 + 매달 월급 − 생활비)
    this.flows = [{ mi: 0, amt: START_CASH }];
    this.history = [];                   // 단계별 총자산
    this.log = [];                       // 거래·결정 기록
    this.notices = [];                   // 이번 단계 알림 (만기 등)
    this.firstWarn = {};
    this.forced = [];                    // 반대매매 기록
    this.riskMonthly = [];               // 매달 위험 점수
    this.mixMonthly = [];                // 매달 자산군 비중
    this.pauseRecords = [];
    this.pendingMaturity = [];
    this.plan = { sav: 0, fund: 0 };   // 올해 돈 계획: 매달 적금·인덱스 펀드로 보낼 금액(원, 만원 단위)
  }

  get step() { return this.steps[this.i]; }
  get month() { return this.months[this.step.mi]; }
  get done() { return this.i >= this.steps.length - 1; }

  /* ---- 시간 표시 (연도는 숨김) ---- */
  label(st = this.step, withWeek = true) {
    const y = Math.floor(st.mi / 12) + 1, m = st.mi % 12 + 1;
    return `${y}년차 ${m}월` + (withWeek && st.w ? ` ${st.w}주` : '');
  }
  realYear(mi) { return this.start + Math.floor(mi / 12); }

  /* ---- 가격 ---- */
  px(name) { return this.step.px.stocks[name]; }
  mpx(name) { return name === MARGIN_ETF ? (this.step.date >= ETF_MARGIN_FROM ? this.etfPx : null) : this.px(name); }   // 빚투 가격 (지수 ETF는 2002-12-23부터)
  get marginOwn() { return marginOwnAt(this.step.ym); }
  _mTax(name) { return name === MARGIN_ETF ? 0 : stockTax(this.step.ym); }   // 국내주식형 ETF 거래세 면제
  get kospi() { return this.step.px.kospi; }
  get fundPx() { return this.step.px.k200 * this.fundF[this.step.mi]; }   // 인덱스 펀드 값 = 코스피200 × 그동안 빠진 보수
  get etfPx() { return this.step.px.kodex200; }
  get levPx() { return this.step.px.lev; }
  get goldPx() { return this.month.gold_g; }
  get goldOpen() { return true; }       // 금값은 월평균 하나뿐 → 주 단위 달에도 아무 주에나 그달 가격으로 거래 🔧
  bondYield(t) { return this.month.bond[t]; }
  marginRate() { return this.month.loan + 3; }    // 가계대출 + 3%p 🔧

  /* ---- 평가 ---- */
  bondValue(b) {
    const y = this.bondYield(b.type);
    const left = monthsBetween(this.step.ym, b.maturity);
    if (y == null) return b.face;
    const toC = monthsBetween(this.step.ym, b.nextCoupon);
    return bondPrice(b.face, b.rate, left, Math.max(toC, 0.0001), y);
  }
  values() {
    const s = this.s, v = {};
    v.cash = s.cash;
    v.dep = s.deposits.reduce((a, d) => a + d.amt, 0) + this.pendingMaturity.reduce((a, p) => a + p.amt + p.interest, 0);   // 만기됐지만 아직 받기 전인 예금 포함
    v.sav = s.savings.reduce((a, d) => a + d.paid.length * d.monthly, 0);
    v.bond = s.bonds.reduce((a, b) => a + this.bondValue(b), 0);
    v.gold = s.gold.g * this.goldPx;
    v.stock = this.stockNames.reduce((a, n) => a + s.stocks[n].n * (this.px(n) || 0), 0);
    v.margin = this.marginNames.reduce((a, n) => a + s.margin[n].n * (this.mpx(n) || 0) - s.margin[n].loan, 0);
    v.fund = s.fund.units * this.fundPx;
    v.etf = s.etf.n * (this.etfPx || 0);
    v.lev = s.lev.n * (this.levPx || 0);
    v.debt = -s.debt;
    v.total = Object.values(v).reduce((a, x) => a + x, 0);
    return v;
  }
  total() { return this.values().total; }
  /* 위험 점수 (투자자 유형 v1 2번 표) */
  riskScore() {
    const s = this.s; let w = 0, sum = 0;
    const add = (val, sc) => { if (val > 0) { w += val; sum += val * sc; } };
    add(s.cash, 0);
    add(s.deposits.reduce((a, d) => a + d.amt, 0) + s.savings.reduce((a, d) => a + d.paid.length * d.monthly, 0), 1);
    s.bonds.forEach(b => add(this.bondValue(b), BOND_TYPES[b.type].risk));
    add(s.gold.g * this.goldPx, 3);
    add(s.fund.units * this.fundPx + s.etf.n * (this.etfPx || 0), 3);
    this.stockNames.forEach(n => add(s.stocks[n].n * (this.px(n) || 0), (BLUE_CHIPS[this.sc] || []).includes(n) ? 4 : 5));
    this.marginNames.forEach(n => add(s.margin[n].n * (this.mpx(n) || 0), 6));
    add(s.lev.n * (this.levPx || 0), 6);
    return w ? sum / w : 0;
  }
  assetVals() {        // 결산의 자산별 손익용 (빚은 빚투에 포함)
    const v = this.values();
    return { 예금: v.dep, 적금: v.sav, 채권: v.bond, 금: v.gold, 주식: v.stock, '지수 투자': v.fund + v.etf, '빚투·레버리지': v.margin + v.lev + v.debt };
  }
  _with(tag, fn) { const p = this._tag; this._tag = tag; try { return fn(); } finally { this._tag = p; } }
  mix() {
    const v = this.values();
    const g = { 현금: v.cash, 예금: v.dep, 적금: v.sav, 채권: v.bond, 금: v.gold, '지수 투자': v.fund + v.etf, 주식: v.stock, '빚투·레버리지': Math.max(v.margin, 0) + v.lev };
    return g;
  }

  /* ---- 진행 ---- */
  advance() {
    if (this.done) return false;
    this.i++;
    const st = this.step, m = this.month, s = this.s;
    this.notices = [];
    if (st.first && st.mi > 0) {
      // 월급 → 현금, 생활비 빠짐
      this._with('월급', () => { s.cash += m.salary - m.living; });
      this.invested += m.salary - m.living;
      this.flows.push({ mi: st.mi, amt: m.salary - m.living });
      // 남은 빚(반대매매 뒤) 월급으로 갚기
      if (s.debt > 0) { const pay = Math.min(s.debt, Math.max(s.cash, 0)); s.debt -= pay; this._with('빚투·레버리지', () => { s.cash -= pay; }); if (pay) this.notices.push(`남은 빚 ₩${fmt(pay)}을 월급에서 갚았어요.`); }
      // 빚투 이자 (월 단위)
      this.marginNames.forEach(n => {
        const mg = s.margin[n]; if (!mg.loan) return;
        const it = mg.loan * this.marginRate() / 100 / 12;
        const pay = Math.min(it, Math.max(s.cash, 0));
        this._with('빚투·레버리지', () => { s.cash -= pay; }); mg.loan += it - pay;            // 현금이 모자라면 빌린 돈에 더해짐 🔧
      });
      this._maturities();
      this._savingsPay();
      this._coupons();
      if (st.mi % 12 !== 0) this._planFund();
    }   // 첫 달은 처음 100만원만. 월급·생활비는 2개월째부터
    this._marginCheck();
    const tot = this.total();
    this.history.push({ i: this.i, mi: st.mi, w: st.w, nw: st.nw, date: st.date, total: tot, invested: this.invested, pause: !!st.pause });
    if (st.last) { this.riskMonthly.push(this.riskScore()); this.mixMonthly.push(this.mix()); this.valMonthly.push(this.assetVals()); this.flowMonthly.push({ ...this.cumFlow }); }
    return true;
  }
  _maturities() {
    const s = this.s, ym = this.step.ym, tax = interestTax(ym);
    const keep = [];
    s.deposits.forEach(d => {
      if (d.maturity <= ym) {
        const interest = d.amt * d.rate / 100 * (1 - tax);
        this.pendingMaturity.push({ kind: 'dep', amt: d.amt, interest, rate: d.rate });
      } else keep.push(d);
    });
    s.deposits = keep;
    const keepS = [];
    s.savings.forEach(sv => {
      if (sv.maturity <= ym) {
        const pr = sv.paid.length * sv.monthly;
        const gross = sv.paid.reduce((a, k) => a + sv.monthly * sv.rate / 100 * (12 - k) / 12, 0);
        const interest = gross * (1 - tax);
        this._with('적금', () => { s.cash += pr + interest; });
        this.notices.push(`적금 만기! 원금 ₩${fmt(pr)} + 이자 ₩${fmt(interest)}(세후)가 현금으로 들어왔어요.\n연 ${sv.rate}%였지만 받은 이자는 원금의 ${(interest / Math.max(pr, 1) * 100).toFixed(1)}%예요.`);
        this.log.push({ i: this.i, mi: this.step.mi, asset: '적금', act: '만기', amt: pr + interest, auto: true });
      } else keepS.push(sv);
    });
    s.savings = keepS;
    const keepB = [];
    s.bonds.forEach(b => {
      if (b.maturity <= ym) {
        this._with('채권', () => { s.cash += b.face; });
        this.notices.push(`${BOND_TYPES[b.type].name} 만기! 원금 ₩${fmt(b.face)}이 돌아왔어요.`);
        this.log.push({ i: this.i, mi: this.step.mi, asset: '채권', act: '만기', amt: b.face, auto: true });
      } else keepB.push(b);
    });
    s.bonds = keepB;
  }
  settleMaturity(renew) {
    const s = this.s;
    this.pendingMaturity.forEach(p => {
      const total = p.amt + p.interest;
      if (renew) {
        const amt = Math.floor(total / 10000) * 10000;
        s.cash += total - amt;
        s.deposits.push({ amt, rate: this.month.dep, start: this.step.ym, maturity: addMonths(this.step.ym, 12) });
        this.log.push({ i: this.i, mi: this.step.mi, asset: '예금', act: '다시 1년', amt, auto: true });
      } else {
        s.cash += total;
        this.log.push({ i: this.i, mi: this.step.mi, asset: '예금', act: '만기 받기', amt: total, auto: true });
      }
    });
    this.pendingMaturity = [];
  }
  surplus() { return this.month.salary - this.month.living; }
  /* 올해 돈 계획 (매년 1월) — 남는 돈의 일부를 1년 적금과 인덱스 펀드 적립으로 자동이체 */
  applyPlan(plan) {
    this.plan = { sav: plan.sav, fund: plan.fund };
    const sav = plan.sav;
    if (sav > 0 && this.s.cash >= sav) {
      this._with('적금', () => { this.s.cash -= sav; });
      this.s.savings.push({ monthly: sav, rate: this.month.sav, start: this.step.ym, maturity: addMonths(this.step.ym, 12), paid: [0], plan: true });
      this._rec({ asset: '적금', act: '가입', amt: sav, reason: '올해 돈 계획', memo: '', auto: true });
    }
    this._planFund();
    this._rec({ asset: '-', act: '돈 계획', reason: '올해 돈 계획', memo: '', auto: true, plan: { ...this.plan } });
  }
  _planFund() {
    const amt = this.plan.fund;
    if (amt <= 0 || this.s.cash < amt) return;
    this.s.cash -= amt; this.s.fund.units += amt / this.fundPx; this.s.fund.cost += amt;
    this._rec({ asset: '지수 투자', act: '사기', name: '인덱스 펀드', amt, reason: '올해 돈 계획', memo: '', auto: true });
  }
  _savingsPay() {
    const s = this.s;
    s.savings.forEach(sv => {
      const k = monthsBetween(sv.start, this.step.ym);       // 0..11
      if (k <= 0 || k > 11) return;
      if (s.cash >= sv.monthly) { s.cash -= sv.monthly; sv.paid.push(k); }
      else this.notices.push(`현금이 부족해서 이번 달 적금 ₩${fmt(sv.monthly)}을 못 넣었어요.`);
    });
  }
  _coupons() {
    const s = this.s, ym = this.step.ym, tax = interestTax(ym);
    s.bonds.forEach(b => {
      while (b.nextCoupon <= ym && b.nextCoupon <= b.maturity) {
        const c = b.face * b.rate / 100 / 2 * (1 - tax);
        s.cash += c; b.nextCoupon = addMonths(b.nextCoupon, 6);
      }
    });
  }
  _marginCheck() {
    // 담보비율 140% 아래면 반대매매. 🔧 실제는 2영업일 뒤 → 게임은 그 단계 종가로 정리
    const s = this.s;
    this.marginNames.forEach(n => {
      const mg = s.margin[n]; const p = this.mpx(n);
      if (!mg.n || !p) return;
      const ratio = mg.n * p / mg.loan;
      if (ratio < MARGIN_KEEP) {
        const proceeds = mg.n * p * (1 - this._mTax(n));
        const left = proceeds - mg.loan;
        if (left >= 0) s.cash += left; else s.debt += -left;
        this.forced.push({ i: this.i, mi: this.step.mi, name: n, n: mg.n, price: p, loss: mg.cost - left });
        this.notices.push(`⚠️ ${n} 빚투의 담보비율이 ${Math.round(ratio * 100)}%로 140% 아래라 ${mg.n}주가 강제로 팔렸어요(반대매매).` + (left < 0 ? ` 남은 빚 ₩${fmt(-left)}은 다음 월급부터 갚아요.` : ''));
        this.log.push({ i: this.i, mi: this.step.mi, asset: '빚투', act: '반대매매', name: n, amt: proceeds, auto: true });
        s.margin[n] = { n: 0, cost: 0, loan: 0 };
      }
    });
  }

  /* ---- 거래 ---- */
  _rec(o) { this.log.push(Object.assign({ i: this.i, mi: this.step.mi, w: this.step.w, pause: !!this.step.pause }, o)); }
  warnOnce(key) { if (this.firstWarn[key]) return null; this.firstWarn[key] = 1; return RISK_WARN[key] || RISK_WARN.price; }

  deposit(amt, why) {
    if (amt <= 0 || amt > this.s.cash) return '현금이 부족해요.';
    this.s.cash -= amt;
    this.s.deposits.push({ amt, rate: this.month.dep, start: this.step.ym, maturity: addMonths(this.step.ym, 12) });
    this._rec({ asset: '예금', act: '넣기', amt, ...why });
  }
  depositCancelValue(idx) {
    const d = this.s.deposits[idx]; if (!d) return 0;
    const held = monthsBetween(d.start, this.step.ym);
    return d.amt + d.amt * d.rate / 100 * held / 12 * 0.5 * (1 - interestTax(this.step.ym)); // 약정 이자의 절반 🔧
  }
  depositCancel(idx, why) {
    const d = this.s.deposits[idx]; if (!d) return;
    const interest = this.depositCancelValue(idx) - d.amt;
    this.s.cash += d.amt + interest; this.s.deposits.splice(idx, 1);
    this._rec({ asset: '예금', act: '중도 해지', amt: d.amt + interest, ...why });
  }
  savingsOpen(monthly, why) {
    if (monthly <= 0 || monthly > this.s.cash) return '현금이 부족해요.';
    this.s.cash -= monthly;
    this.s.savings.push({ monthly, rate: this.month.sav, start: this.step.ym, maturity: addMonths(this.step.ym, 12), paid: [0] });
    this._rec({ asset: '적금', act: '가입', amt: monthly, ...why });
  }
  savingsCancelValue(idx) {
    const sv = this.s.savings[idx]; if (!sv) return 0;
    const now = monthsBetween(sv.start, this.step.ym);
    const gross = sv.paid.reduce((a, k) => a + sv.monthly * sv.rate / 100 * Math.max(now - k, 0) / 12, 0);
    return sv.paid.length * sv.monthly + gross * 0.5 * (1 - interestTax(this.step.ym));
  }
  savingsCancel(idx, why) {
    const sv = this.s.savings[idx]; if (!sv) return;
    const pr = sv.paid.length * sv.monthly;
    const interest = this.savingsCancelValue(idx) - pr;
    this.s.cash += pr + interest; this.s.savings.splice(idx, 1);
    this._rec({ asset: '적금', act: '중도 해지', amt: pr + interest, ...why });
  }
  bondBuy(type, amt, why) {
    if (this.bondYield(type) == null) return '아직 없는 채권이에요.';
    if (amt <= 0 || amt > this.s.cash) return '현금이 부족해요.';
    const ym = this.step.ym;
    this.s.cash -= amt;
    this.s.bonds.push({ type, face: amt, rate: this.bondYield(type), start: ym, maturity: addMonths(ym, BOND_TYPES[type].years * 12), nextCoupon: addMonths(ym, 6) });
    this._rec({ asset: '채권', act: '사기', name: BOND_TYPES[type].name, amt, ...why });
  }
  bondSell(idx, why) {
    const b = this.s.bonds[idx]; if (!b) return;
    const v = this.bondValue(b);                       // 매매차익 비과세
    this.s.cash += v; this.s.bonds.splice(idx, 1);
    this._rec({ asset: '채권', act: '팔기', name: BOND_TYPES[b.type].name, amt: v, ...why });
  }
  goldBuy(g, why) {
    if (!this.goldOpen) return '금은 그달 마지막 주에만 사고팔 수 있어요.';
    const gm = goldMethod(this.step.ym), cost = g * this.goldPx * (1 + gm.buyFee);
    if (g <= 0 || cost > this.s.cash) return '현금이 부족해요.';
    this.s.cash -= cost; this.s.gold.g += g; this.s.gold.cost += cost;
    this._rec({ asset: '금', act: '사기', n: g, amt: cost, ...why });
  }
  goldMaxBuy() { const gm = goldMethod(this.step.ym); return Math.floor(this.s.cash / (this.goldPx * (1 + gm.buyFee))); }
  goldSell(g, why) {
    if (!this.goldOpen) return '금은 그달 마지막 주에만 사고팔 수 있어요.';
    const G = this.s.gold; if (g <= 0 || g > G.g) return '가진 금보다 많아요.';
    const avg = G.cost / G.g, gross = g * this.goldPx, gain = gross - avg * g;
    const tax = gain > 0 ? gain * goldMethod(this.step.ym).gainTax : 0;
    this.s.cash += gross - tax; G.cost -= avg * g; G.g -= g;
    this._rec({ asset: '금', act: '팔기', n: g, amt: gross - tax, ...why });
  }
  stockBuy(name, n, why) {
    const p = this.px(name); if (!p) return '아직 상장 전이에요.';
    if (n <= 0 || n * p > this.s.cash) return '현금이 부족해요.';
    const h = this.s.stocks[name]; this.s.cash -= n * p; h.n += n; h.cost += n * p;
    this._rec({ asset: '주식', act: '사기', name, n, price: p, amt: n * p, ...why });
  }
  stockSell(name, n, why) {
    const p = this.px(name), h = this.s.stocks[name]; if (n <= 0 || n > h.n) return '가진 주식보다 많아요.';
    const gross = n * p, net = gross * (1 - stockTax(this.step.ym)), avg = h.cost / h.n;
    this.s.cash += net; h.cost -= avg * n; h.n -= n;
    this._rec({ asset: '주식', act: '팔기', name, n, price: p, amt: net, ...why });
  }
  fundBuy(amt, why) {
    if (amt <= 0 || amt > this.s.cash) return '현금이 부족해요.';
    this.s.cash -= amt; this.s.fund.units += amt / this.fundPx; this.s.fund.cost += amt;
    this._rec({ asset: '지수 투자', act: '사기', name: '인덱스 펀드', amt, ...why });
  }
  fundSell(amt, why) {
    const F = this.s.fund, val = F.units * this.fundPx;
    if (amt <= 0 || amt > val + 1) return '가진 펀드보다 많아요.';
    const u = Math.min(F.units, amt / this.fundPx), frac = u / F.units;
    this.s.cash += u * this.fundPx; F.cost -= F.cost * frac; F.units -= u;
    if (F.units < 1e-9) { F.units = 0; F.cost = 0; }
    this._rec({ asset: '지수 투자', act: '팔기', name: '인덱스 펀드', amt: u * this.fundPx, ...why });
  }
  etfBuy(kind, n, why) {
    const p = kind === 'lev' ? this.levPx : this.etfPx; if (!p) return '아직 상장 전이에요.';
    if (n <= 0 || n * p > this.s.cash) return '현금이 부족해요.';
    const h = this.s[kind]; this.s.cash -= n * p; h.n += n; h.cost += n * p;
    this._rec({ asset: '지수 투자', act: '사기', name: kind === 'lev' ? '레버리지 ETF' : '지수 ETF', n, price: p, amt: n * p, ...why });
  }
  etfSell(kind, n, why) {
    const p = kind === 'lev' ? this.levPx : this.etfPx, h = this.s[kind];
    if (n <= 0 || n > h.n) return '가진 수량보다 많아요.';
    const avg = h.cost / h.n; this.s.cash += n * p; h.cost -= avg * n; h.n -= n;   // 국내주식형 ETF 비과세·거래세 면제, 레버리지 세금 없음 🔧
    this._rec({ asset: '지수 투자', act: '팔기', name: kind === 'lev' ? '레버리지 ETF' : '지수 ETF', n, price: p, amt: n * p, ...why });
  }
  marginMax(name) { const p = this.mpx(name); return p ? Math.floor(this.s.cash / (p * this.marginOwn)) : 0; }
  marginBuy(name, n, why) {
    const p = this.mpx(name); if (!p) return name === MARGIN_ETF && this.etfPx ? '아직 빚투로 살 수 없어요.' : '아직 상장 전이에요.';
    const cost = n * p, own = cost * this.marginOwn;
    if (n <= 0 || own > this.s.cash) return '현금이 부족해요.';
    const mg = this.s.margin[name]; this.s.cash -= own; mg.n += n; mg.cost += own; mg.loan += cost - own;
    const tot = this.total(), mv = this.marginNames.reduce((a, k) => a + this.s.margin[k].n * (this.mpx(k) || 0), 0);
    this._rec({ asset: '빚투', act: '빌려서 사기', name, n, price: p, amt: cost, own, share: tot > 0 ? mv / tot : 0, ...why });   // share: 산 직후 빚투 주식 값 / 총자산 (원칙 ③ 판정)
  }
  marginSell(name, n, why) {
    const p = this.mpx(name), mg = this.s.margin[name]; if (n <= 0 || n > mg.n) return '가진 수량보다 많아요.';
    const frac = n / mg.n, net = n * p * (1 - this._mTax(name)), repay = mg.loan * frac;
    const left = net - repay;                          // 판 돈으로 빌린 돈부터 갚음
    if (left >= 0) this.s.cash += left; else this.s.debt += -left;
    mg.loan -= repay; mg.cost -= mg.cost * frac; mg.n -= n;
    this._rec({ asset: '빚투', act: '팔고 갚기', name, n, price: p, amt: net, ...why });
  }
  marginRatio(name) { const mg = this.s.margin[name], p = this.mpx(name); return mg.loan ? mg.n * p / mg.loan : null; }
  holdDecision(why) { this._rec({ asset: '-', act: '그대로', ...why }); }

  /* ---- 이번 단계 소식 ---- */
  newsNow() {
    const st = this.step, prev = this.i > 0 ? this.steps[this.i - 1].date : '0000';
    return this.events.filter(e => e.date > prev && e.date <= st.date);
  }
  newsUpTo(date) { return this.events.filter(e => e.date <= date); }
  eventById(id) { return this.events.find(e => e.id === id); }
}

function fmt(n) { return Math.round(n).toLocaleString('ko-KR'); }
function won(n) { return (n < 0 ? '−₩' : '₩') + fmt(Math.abs(n)); }

// 거래·자동 처리 때 현금이 움직이면 어느 자산 몫인지 표시 (결산의 자산별 손익)
[['deposit','예금'],['depositCancel','예금'],['settleMaturity','예금'],['savingsOpen','적금'],['savingsCancel','적금'],['_savingsPay','적금'],
 ['bondBuy','채권'],['bondSell','채권'],['_coupons','채권'],['goldBuy','금'],['goldSell','금'],['stockBuy','주식'],['stockSell','주식'],
 ['fundBuy','지수 투자'],['fundSell','지수 투자'],['_planFund','지수 투자'],['marginBuy','빚투·레버리지'],['marginSell','빚투·레버리지'],['_marginCheck','빚투·레버리지']
].forEach(([m, tag]) => { const f = Game.prototype[m]; Game.prototype[m] = function (...a) { return this._with(tag, () => f.apply(this, a)); }; });
['etfBuy', 'etfSell'].forEach(m => { const f = Game.prototype[m]; Game.prototype[m] = function (kind, ...a) { return this._with(kind === 'lev' ? '빚투·레버리지' : '지수 투자', () => f.call(this, kind, ...a)); }; });
