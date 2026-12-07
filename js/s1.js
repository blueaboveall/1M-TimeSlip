/* Presentation and local bulletin-board input for the S1 season. */
const s1KoreanFilter = /(?:씨[ \t·._-]*[발빨]|시[ \t·._-]*[발벌]|ㅆ[ \t·._-]*ㅂ|ㅅ[ \t·._-]*ㅂ|개[ \t·._-]*(?:새끼|같네|같은|같다|같아)|병[ \t·._-]*신|ㅂ[ \t·._-]*ㅅ|좆(?:같[은아다네])?|존[ \t·._-]*나|ㅈ[ \t·._-]*ㄴ|지[ \t·._-]*랄|꺼[ \t·._-]*져|닥[ \t·._-]*쳐|미친[ \t·._-]*(?:놈|년|새끼)|새[ \t·._-]*끼|씨[ \t·._-]*팔)/gi;
const s1EnglishFilter = /\b(?:fucks?|fuck(?:ing|in|ed|ers?)|fuck(?:heads?|faces?|wits?)|mother[ -]?fuck(?:ers?|ing|ed)?|shit(?:s|ty|ting|ted|head(?:s)?)?|bull[ -]?shit(?:s|ting|ted)?|dip[ -]?shits?|bitch(?:es|y|ing|ed)?|ass[ -]?holes?|jackasses|jackass|dumbasses|dumbass|bastards?|cunts?|dickheads?|pricks?|twats?|wankers?|arseholes?|cock[ -]?suckers?|piss(?:ed|ing)?|god[ -]?damn(?:ed|it)?|damn(?:ed|it)?|wtf|stfu)\b/gi;
const filterS1Title = value => {
  const mask = word => '*'.repeat(Array.from(word).length);
  return value.normalize('NFC').replace(/[\u200b-\u200d\u2060\ufeff]/g, '').trim()
    .replace(s1KoreanFilter, mask).replace(s1EnglishFilter, mask);
};

const S1_RESULT_WINDOW_KEY = 's1-result-window';

function readS1ResultWindow() {
  if (new URLSearchParams(location.search).get('screen') !== 's1-result') return null;
  try {
    const save = JSON.parse(sessionStorage.getItem(S1_RESULT_WINDOW_KEY));
    return save?.sc === 'S1' && save.done ? save : null;
  } catch { return null; }
}

function openS1ResultWindow(save) {
  if (save?.sc !== 'S1' || !save.done) return false;
  const url = new URL(location.href);
  url.searchParams.set('screen', 's1-result');
  try {
    // A new same-origin window receives a copy of the session storage.
    sessionStorage.setItem(S1_RESULT_WINDOW_KEY, JSON.stringify(save));
    const popup = window.open(url.href, '_blank', 'popup,width=1280,height=820');
    if (!popup) return false;
    popup.opener = null;
    return true;
  } catch { return false; }
  finally {
    try { sessionStorage.removeItem(S1_RESULT_WINDOW_KEY); } catch { /* Storage can be disabled. */ }
  }
}

let s1TypingAudio;
let s1TypingIndex = 0;
let s1LastTyped = -Infinity;
let s1PauseAudio;
let s1PaperOpenAudio;
let s1PaperCloseAudio;

function playS1Audio(audio) {
  audio.currentTime = 0;
  audio.play().catch(() => {});
}

function installS1Sound() {
  s1InitClick();
  $('#stage').addEventListener('click', event => {
    if (G?.sc !== 'S1' || $('#stage').dataset.scenario !== 'S1') return;
    const control = event.target.closest('button:not(:disabled),a[href],[role="button"],input[type="checkbox"]');
    if (!control || control.closest('[aria-disabled="true"]')) return;
    if (control.matches('#news-open,#pm-art,#a-x')) return;
    if (event.detail === 0) return;   // 키보드(Enter·Space)로 누른 건 소리 없음. 마우스·터치로 누른 클릭만
    playS1Click();
  }, { capture: true });
}

// 마우스 클릭음 "철컥": 눌리는 '철' + 약간 뒤 되돌아오는 '컥'. 짧은 잡음 두 번 + 낮은 울림 (직접 합성)
let s1NoiseBuf;
function s1Tick(ctx, { t = 0, f, q = 1, dur = .03, vol = .1 }) {
  s1NoiseBuf ??= (() => { const b = ctx.createBuffer(1, ctx.sampleRate * .1, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return b; })();
  const at = ctx.currentTime + t, src = ctx.createBufferSource(), bp = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = s1NoiseBuf; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q;
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(.0008, at + dur);
  src.connect(bp); bp.connect(g); g.connect(ctx.destination); src.start(at); src.stop(at + dur + .01);
}
function s1ClickSynth(ctx) {
  s1Tick(ctx, { f: 3200, q: .9, dur: .018, vol: .55 });                       // 철: 밝고 날카로운 첫 소리
  s1Note(ctx, { f: 170, to: 70, t: 0, dur: .05, vol: .16, attack: .002 });   //     버튼이 눌리는 낮은 울림
  s1Tick(ctx, { t: .042, f: 1500, q: 1.3, dur: .03, vol: .38 });             // 컥: 조금 낮고 둔한 두 번째 소리
  s1Note(ctx, { f: 120, to: 60, t: .042, dur: .04, vol: .09, attack: .002 });
}
// 클릭음: img/s1/click.mp3 가 있으면 그 파일을, 없으면 위의 합성음을 씀 (파일만 넣으면 바로 바뀜)
let s1ClickPool, s1ClickIdx = 0, s1ClickFile = 'unknown';
function s1InitClick() {   // 사이트가 열릴 때 미리 불러 둠 (첫 클릭부터 파일 소리가 나게)
  if (s1ClickFile !== 'unknown') return;
  s1ClickFile = 'loading';
  s1ClickPool = Array.from({ length: 4 }, () => { const a = new Audio('img/s1/click.mp3'); a.volume = .5; a.preload = 'auto'; return a; });
  s1ClickPool[0].addEventListener('error', () => { s1ClickFile = 'none'; });
  s1ClickPool[0].addEventListener('canplaythrough', () => { s1ClickFile = 'ok'; }, { once: true });
}
let s1ClicksOn = false;   // 첫 '올해 돈 계획'을 닫은 뒤부터 켜짐 (온보딩 가이드·첫 계획 창에서는 소리 없음)
function playS1Click() {
  if (!s1ClicksOn) return;
  s1InitClick();
  if (s1ClickFile === 'ok') { playS1Audio(s1ClickPool[s1ClickIdx]); s1ClickIdx = (s1ClickIdx + 1) % s1ClickPool.length; return; }
  const c = s1Ctx(); if (c) s1ClickSynth(c);
}

function playS1PaperSound(opening) {
  if (G?.sc !== 'S1') return;
  if (opening) {
    s1PaperCloseAudio?.pause();
    s1PaperOpenAudio ??= new Audio('img/s1/paper-open.mp3');
    s1PaperOpenAudio.volume = .60;
    playS1Audio(s1PaperOpenAudio);
  } else {
    s1PaperOpenAudio?.pause();
    s1PaperCloseAudio ??= new Audio('img/s1/paper-close.mp3');
    s1PaperCloseAudio.volume = .175;
    playS1Audio(s1PaperCloseAudio);
  }
}

function playS1PauseCue() {
  if (G?.sc !== 'S1') return;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext || !navigator.userActivation?.hasBeenActive) return;
  s1PauseAudio ??= new AudioContext();
  if (s1PauseAudio.state === 'suspended') s1PauseAudio.resume().catch(() => {});
  const start = s1PauseAudio.currentTime;
  const tone = s1PauseAudio.createOscillator(), volume = s1PauseAudio.createGain();
  tone.frequency.setValueAtTime(660, start);
  tone.frequency.setValueAtTime(880, start + .065);
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(.020, start + .009);
  volume.gain.exponentialRampToValueAtTime(.001, start + .18);
  tone.connect(volume);
  volume.connect(s1PauseAudio.destination);
  tone.start(start);
  tone.stop(start + .19);
}

/* ---- 합성 효과음 (직접 만든 소리라 저작권 문제 없음) ---- */
function s1Ctx() {
  if (G?.sc !== 'S1') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC || !navigator.userActivation?.hasBeenActive) return null;
  s1PauseAudio ??= new AC();
  if (s1PauseAudio.state === 'suspended') s1PauseAudio.resume().catch(() => {});
  return s1PauseAudio;
}
function s1Note(ctx, { f, t = 0, dur = .3, type = 'sine', vol = .05, attack = .008, to = 0 }) {
  const at = ctx.currentTime + t, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, at); if (to) o.frequency.exponentialRampToValueAtTime(to, at + dur);
  g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + attack); g.gain.exponentialRampToValueAtTime(.0008, at + dur);
  o.connect(g); g.connect(ctx.destination); o.start(at); o.stop(at + dur + .02);
}
// 알림창 "딩": 맑은 종소리 (기본음 + 배음 두 개가 천천히 사라짐)
function playS1Alert() {
  const c = s1Ctx(); if (!c) return;
  s1Note(c, { f: 988, dur: .75, vol: .07 });
  s1Note(c, { f: 1976, dur: .45, vol: .025 });
  s1Note(c, { f: 1318, t: .11, dur: .9, vol: .06 });
}
// PC통신 터미널 벨(^G): 짧고 거친 삑
function playS1Bell() {
  const c = s1Ctx(); if (!c) return;
  s1Note(c, { f: 880, dur: .16, type: 'square', vol: .022, attack: .003 });
}
// 게임 시작음: 위로 올라가는 짧은 아르페지오 뒤에 부드러운 화음이 길게 퍼짐
function playS1Startup() {
  const c = s1Ctx(); if (!c) return;
  [392, 587, 784, 988].forEach((f, i) => s1Note(c, { f, t: i * .2, dur: .9, vol: .05, attack: .02 }));
  [196, 392, 494, 587, 784].forEach(f => s1Note(c, { f, t: .8, dur: 2.2, vol: .03, attack: .25 }));
}

function s1FeedRows(entries) {
  const oldToNew = entries.slice().reverse();
  return '<div class="pc-log">' + oldToNew.map((entry, index) =>
    `<div class="s1-feed-line"><span class="pc-s">${index + 1}</span><span class="pc-w">${entry.kind === 'player' ? '모험가' : esc(friendName(entry.by))}</span><span>${esc(entry.text)}</span></div>`
  ).join('') + '</div>';
}

function bindS1Presentation() {
  const feed = $('#g-feed');
  const themed = $('#stage').dataset.scenario === 'S1';
  bindS1News(themed);
  bindS1Captions(themed);
  if (!themed) {
    $('#feed').removeAttribute('tabindex');
    feed.querySelector('.s1-feed-form')?.remove();
    feed.querySelector('.s1-feed-caption')?.remove();
    $('.s1-dock-title')?.remove();
    return;
  }
  $('#feed').tabIndex = 0;
  $$('#tl-cells span').forEach((cell, index) => { cell.dataset.year = (index + 1) + '년차'; });
  if (!$('.s1-dock-title')) {
    $('#dock-cards').insertAdjacentHTML('beforebegin', '<div class="s1-dock-title">투자하기</div>');
    const cb = $('.s1-news-caption-buttons'); if (cb) $('.s1-dock-title').append(cb.cloneNode(true));
  }
  if (!feed.querySelector('.s1-feed-form')) {
    $('#feed').insertAdjacentHTML('beforebegin', '<div class="s1-feed-caption" aria-hidden="true"><span>번호</span><span>이름</span><span>제목</span></div>');
    feed.insertAdjacentHTML('beforeend', '<form class="s1-feed-form"><label for="s1-feed-title">선택&gt;</label><input id="s1-feed-title" maxlength="80" autocomplete="off" placeholder=" " aria-label="게시글 제목"><span class="pc-cur" aria-hidden="true">█</span></form>');
    const form = feed.querySelector('.s1-feed-form'), input = $('#s1-feed-title');
    let composing = false;
    input.addEventListener('compositionstart', () => { composing = true; });
    input.addEventListener('compositionend', () => { composing = false; });
    input.addEventListener('keydown', event => {
      if (event.key === 'Enter' && (event.isComposing || composing || event.keyCode === 229)) {
        event.preventDefault();
        return;
      }
      if (!event.isComposing && (event.key === 'PageUp' || event.key === 'PageDown')) {
        event.preventDefault();
        $('#feed').scrollTop += (event.key === 'PageUp' ? -1 : 1) * $('#feed').clientHeight;
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey ||
        !/^(Key[A-Z]|Digit\d|Numpad\d|Space|Backspace|Delete|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Backquote|Comma|Period|Slash)$/.test(event.code)) return;
      const now = performance.now();
      if (now - s1LastTyped < 48) return;
      s1LastTyped = now;
      // Keyboard_Tactile_3 by StavSounds (CC0), Freesound sound 766633.
      s1TypingAudio ??= Array.from({ length: 4 }, () => {
        const clip = new Audio('img/s1/typing.mp3');
        clip.volume = .30;
        return clip;
      });
      playS1Audio(s1TypingAudio[s1TypingIndex]);
      s1TypingIndex = (s1TypingIndex + 1) % s1TypingAudio.length;
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (composing || G.sc !== 'S1') return;
      const title = filterS1Title(input.value);
      if (!title) return;
      feedItems = [{ id: 'player-' + Date.now(), kind: 'player', text: title }, ...feedItems].slice(0, 8);
      input.value = '';
      render();
      saveGame(false);
    });
  }
  $('#s1-feed-title').value = '';
}

function drawS1YearPlan(game, draft, surplus) {
  const year = Math.floor(game.step.mi / 12) + 1;
  const total = (label, value) => `<fieldset class="s1-plan-total"><legend>${label}</legend><strong>${value}</strong></fieldset>`;
  const allocation = (key, label, description) => `<section><h4>${label}</h4>
    <div class="s1-plan-controls">
      <button type="button" data-pk="${key}" data-d="-10000" aria-label="${label} 줄이기">−</button>
      <label><input data-pi="${key}" inputmode="numeric" pattern="[0-9]*" maxlength="4" aria-label="${label} 월 이체액, 만원 단위"> 만원</label>
      <button type="button" data-pk="${key}" data-d="10000" aria-label="${label} 늘리기">+</button>
    </div><p><strong>매달 <output data-s1-plan-amount="${key}"></output></strong></p><p>${description}</p></section>`;
  const box = $('#small-box');
  box.className = 'pm plan s1-year-plan';
  box.innerHTML = `<div class="pm-h"><b>올해 돈 계획</b><span>${year}년차 1월</span></div>
    <div class="s1-plan-content">
      <h3>매달 남는 돈 ${won(surplus)}, 어디로 보낼까요?</h3>
      <div class="s1-plan-totals">
        ${total('올해 월급 (매달)', '+' + won(game.month.salary))}
        ${total('올해 생활비 (매달)', '−' + won(game.month.living))}
        ${total('남는 돈 (매달)', won(surplus))}
      </div>
      <fieldset class="s1-plan-transfer"><legend>매달 자동이체</legend>
        <p>${year === 1 ? '이번 달은 지금 가진 돈에서, 다음 달부터는 월급이 들어오면 저절로 옮겨요' : '올해 12달 동안 월급이 들어오면 저절로 옮겨요.'}</p>
        <div class="s1-plan-allocations">
          ${allocation('sav','적금','지금 1년 적금 하나를 만들어서 12달 동안 매달 이만큼 넣어요. 연 '+game.month.sav+'%')}
          ${allocation('fund','인덱스 펀드','매달 월급이 들어온 날 그 가격으로 코스피200 인덱스 펀드를 사요.')}
          <section><h4>현금으로 남기기</h4><div class="s1-plan-controls"><output id="s1-plan-percent"></output></div><p><strong>매달 <output id="s1-plan-cash"></output></strong></p></section>
        </div>
      </fieldset>
      <div class="s1-plan-footer">${year > 1 ? `<button type="button" id="plan-back">◀ ${year - 1}년차 결산</button>` : ''}<button type="button" id="plan-ok">이대로 1년 ▶</button></div>
    </div>`;
  const cap = Math.floor(surplus / 10000) * 10000;
  const sync = active => {
    for (const key of ['sav', 'fund']) {
      const limit = cap - draft[key === 'sav' ? 'fund' : 'sav'];
      const input = box.querySelector(`[data-pi="${key}"]`);
      if (input !== active) input.value = draft[key] / 10000;
      box.querySelector(`[data-s1-plan-amount="${key}"]`).value = won(draft[key]);
      box.querySelector(`[data-pk="${key}"][data-d="-10000"]`).disabled = draft[key] <= 0;
      box.querySelector(`[data-pk="${key}"][data-d="10000"]`).disabled = draft[key] >= limit;
    }
    const cash = surplus - draft.sav - draft.fund;
    $('#s1-plan-cash').value = won(cash);
    $('#s1-plan-percent').value = (surplus ? Math.round(cash / surplus * 100) : 0) + '%';
  };
  const set = (key, value, input) => {
    const limit = cap - draft[key === 'sav' ? 'fund' : 'sav'];
    draft[key] = Math.min(Math.max(0, value), limit);
    sync(value === draft[key] ? input : null);
  };
  box.querySelectorAll('[data-pi]').forEach(input => {
    input.oninput = () => {
      input.value = input.value.replace(/\D/g, '');
      set(input.dataset.pi, (+input.value || 0) * 10000, input);
    };
    input.onchange = () => sync();
    input.onkeydown = event => { if (event.key === 'Enter' && !event.isComposing) input.blur(); };
  });
  box.querySelectorAll('[data-pk]').forEach(button => {
    button.onclick = () => set(button.dataset.pk, draft[button.dataset.pk] + Number(button.dataset.d));
  });
  const back = $('#plan-back');
  if (back) back.onclick = openYearEnd;
  $('#plan-ok').onclick = () => {
    const first = game.step.mi === 0;
    game.applyPlan(draft); closeSmall();
    if (first) { s1ClicksOn = true; playS1Startup(); }   // 첫 '올해 돈 계획'을 닫고 윈도우 화면이 처음 보일 때 한 번
  };
  sync();
}
function renderS1Newspaper(ev, date, history, mode, span, body) {
  const label = mode.k === 'gold' ? '금 1g 가격' : mode.k === 'stock' ? mode.name + ' 주가' : G.step.ym < '2005-11' ? '종합주가지수' : '코스피';
  const values = history.map(h => {
    const prices = G.steps[h.i]?.px;
    return mode.k === 'gold' ? G.months[h.mi]?.gold_g : mode.k === 'stock' ? prices?.stocks?.[mode.name] : prices?.[mode.k];
  }).filter(Number.isFinite);
  let chart = '';
  if (values.length > 1) {
    const lo = Math.min(...values), range = Math.max(1, Math.max(...values) - lo);
    const points = values.map((v, i) => [31 + i * 696 / (values.length - 1), 133 - (v - lo) * 78 / range]);
    const [x0, y0] = points[0], [x1, y1] = points.at(-1);
    const end = values.at(-1);
    const current = mode.k === 'stock' || mode.k === 'gold' ? won(end) : end.toLocaleString('ko-KR', {minimumFractionDigits:2,maximumFractionDigits:2});
    chart = `<figure class="paper-figure"><div class="paper-market-number"><strong>${esc(label)}</strong><span>지금 <b>${current}</b></span></div>
      <svg class="paper-chart" viewBox="0 0 740 160" preserveAspectRatio="none" role="img" aria-label="${esc(label)}">
        <path d="M12 21V146H730" stroke="#7b7769" fill="none"/><path d="M12 38H730M12 70H730M12 104H730" stroke="#c2bbab" stroke-dasharray="2 2"/>
        <polyline points="${points.map(point => point.join(',')).join(' ')}" fill="none" stroke="#302e28" stroke-width="1.65"/>
        <circle cx="${x0}" cy="${y0}" r="2.5" fill="#302e28"/><circle cx="${x1}" cy="${y1}" r="3" fill="#ede9dc" stroke="#302e28" stroke-width="1.5"/>
      </svg><figcaption>${span} ${esc(label)}</figcaption></figure>`;
  }
  return `<svg aria-hidden="true" width="0" height="0" style="position:absolute"><defs><filter id="newsprint-ink" x="-5%" y="-8%" width="110%" height="116%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="68" result="grain"/><feDisplacementMap in="SourceGraphic" in2="grain" scale=".62" xChannelSelector="R" yChannelSelector="G"/></filter></defs></svg>
    <header class="paper-masthead"><strong>${PAPER.S1}</strong><span class="paper-date">${date}</span><button type="button" id="a-x" class="paper-close s1-paper-button" aria-label="신문 닫기"><svg aria-hidden="true" width="13" height="13" viewBox="0 0 13 13"><path d="M2 2l9 9m0-9l-9 9" stroke="#27251f" stroke-width="1.5"/></svg></button></header>
    <h2 class="paper-headline">${esc(ev.text)}</h2>${chart}<div class="paper-columns${ev.body.length > 120 ? ' is-two-column' : ''}"><p>${body}</p></div>`;
}

function bindS1News(on) {
  const title = $('#g-news .h'), icon = $('#news-open'), panel = $('#g-news');
  const existing = panel.querySelector('.s1-news-sheet');
  if (!on) {
    if (existing) {
      panel.append($('#news-main'), $('#news-more'));
      title.replaceChildren('오늘의 뉴스', icon);
      existing.remove();
    }
    return;
  }
  if (existing) return;
  const controls = '<span class="s1-news-caption-buttons" aria-hidden="true"><span><svg width="9" height="9" viewBox="0 0 9 9"><path d="M1 7.4h5.2" stroke="#fff" stroke-width="2.6"/></svg></span><span><svg width="9" height="9" viewBox="0 0 9 9"><rect x="1" y="1" width="7" height="7" fill="none" stroke="#fff" stroke-width="1.3"/><path d="M1 1.9h7" stroke="#fff" stroke-width="2"/></svg></span><span><svg width="9" height="9" viewBox="0 0 9 9"><path d="M1 1l7 7M8 1 1 8" stroke="#fff" stroke-width="2.3"/></svg></span></span>';
  title.innerHTML = '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 32 32"><rect x="6" y="3" width="20" height="26" fill="#fff" stroke="#3a5a8a"/><rect x="6" y="3" width="20" height="5" fill="#5f8fd6"/><path d="M10 13h12M10 17h12M10 21h8" stroke="#888" stroke-width="1.5"/></svg>오늘의 뉴스.txt' + controls;
  const main = $('#news-main'), more = $('#news-more');
  panel.insertAdjacentHTML('beforeend','<div class="s1-news-sheet"><div class="s1-news-story"></div><div class="s1-news-body"></div></div>');
  panel.querySelector('.s1-news-story').append(main, icon);
  panel.querySelector('.s1-news-sheet').append(more);
}

function renderS1NewsText(news) {
  const body = $('.s1-news-body');
  if (body) body.textContent = news?.body?.replace(/\{\{(.+?)\}\}/g, '$1') || '';
  fitS1News();
}
const S1_NEWS_FIT = [[15, 12], [14, 12], [14, 11.5], [13, 11], [13, 10.5], [12, 10]];
function fitS1News() {
  const sheet = $('.s1-news-sheet'); if (!sheet) return;
  for (const [h, b] of S1_NEWS_FIT) {
    sheet.style.setProperty('--s1-nh', h + 'px'); sheet.style.setProperty('--s1-nb', b + 'px');
    if (sheet.scrollHeight <= sheet.clientHeight + 1 && sheet.scrollWidth <= sheet.clientWidth + 1) break;
  }
}
function renderS1TradeWindow(title, tabs, columns, action, summary) {
  const group = (content, wide = false) => {
    const fieldClass = wide ? 'dw-c span2' : 'dw-c';
    const parts = content.match(/^<div class="dw-lab">([\s\S]*?)<\/div>([\s\S]*)$/);
    return parts ? `<fieldset class="${fieldClass}"><legend class="dw-lab">${parts[1]}</legend>${parts[2]}</fieldset>`
      : `<fieldset class="${fieldClass}">${content}</fieldset>`;
  };
  return `<header class="s1-trade-caption"><b>${esc(title)}</b><button class="dw-x" type="button" aria-label="닫기">✕</button></header>
    <div class="dw-tabs" role="group" aria-label="거래 방식">${tabs}</div>
    <div class="dw-body s1-trade-grid">${columns.map((content, i) => group(content, columns.length === 2 && i === 0)).join('')}
      ${action ? `<button type="button" class="go" id="dw-go">${action}</button>` : ''}
    </div><div class="dw-row">${summary}</div>`;
}


function bindS1Captions(on) {
  const left = $('#scr-game .left'), feed = $('#g-feed .h2');
  if (!on) {
    left.querySelector('.s1-asset-caption')?.remove();
    feed.textContent = '주변의 이야기';
    return;
  }
  const controls = $('.s1-news-caption-buttons');
  const addControls = caption => {
    if (caption && controls && !caption.querySelector('.s1-news-caption-buttons')) caption.append(controls.cloneNode(true));
  };
  if (!left.querySelector('.s1-asset-caption')) left.insertAdjacentHTML('afterbegin', '<div class="s1-asset-caption">내 자산</div>');
  if (!feed.querySelector('svg')) feed.insertAdjacentHTML('afterbegin', '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 32 32"><rect x="4" y="5" width="24" height="17" rx="1" fill="#cfd6e4" stroke="#4a5a7a"/><rect x="7" y="8" width="18" height="11" fill="#0b1f8a"/><rect x="10" y="24" width="12" height="3" fill="#9aa4b8"/></svg>');
  addControls(left.querySelector('.s1-asset-caption'));
  addControls(feed);
}
