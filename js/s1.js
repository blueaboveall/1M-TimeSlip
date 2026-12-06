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

let s1NavigationAudio;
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
  $('#stage').addEventListener('click', event => {
    if (G?.sc !== 'S1' || $('#stage').dataset.scenario !== 'S1') return;
    const control = event.target.closest('button:not(:disabled),a[href],[role="button"],input[type="checkbox"]');
    if (!control || control.closest('[aria-disabled="true"]')) return;
    if (control.matches('#news-open,#pm-art,#a-x')) return;
    s1NavigationAudio ??= new Audio('img/s1/navigation.wav');
    s1NavigationAudio.volume = .28;
    playS1Audio(s1NavigationAudio);
  }, { capture: true });
}

function playS1PaperSound(opening) {
  if (G?.sc !== 'S1') return;
  if (opening) {
    s1PaperCloseAudio?.pause();
    s1PaperOpenAudio ??= new Audio('img/s1/paper-open.mp3');
    s1PaperOpenAudio.volume = .26;
    playS1Audio(s1PaperOpenAudio);
  } else {
    s1PaperOpenAudio?.pause();
    s1PaperCloseAudio ??= new Audio('img/s1/paper-close.mp3');
    s1PaperCloseAudio.volume = .23;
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
  volume.gain.linearRampToValueAtTime(.065, start + .009);
  volume.gain.exponentialRampToValueAtTime(.001, start + .18);
  tone.connect(volume);
  volume.connect(s1PauseAudio.destination);
  tone.start(start);
  tone.stop(start + .19);
}

function s1FeedRows(entries) {
  const oldToNew = entries.slice().reverse();
  return '<div class="pc-log">' + oldToNew.map((entry, index) =>
    `<div class="s1-feed-line"><span class="pc-s">${index + 1}</span><span class="pc-w">${entry.kind === 'player' ? '모험가' : esc(friendName(entry.by))}</span><span>${esc(entry.text)}</span></div>`
  ).join('') + '</div>';
}

function bindS1Presentation() {
  const feed = $('#g-feed');
  $('#g-news .h').firstChild.nodeValue = G.sc === 'S1' ? '오늘의 뉴스.txt' : '오늘의 뉴스';
  if (G.sc !== 'S1') {
    $('#feed').removeAttribute('tabindex');
    feed.querySelector('.s1-feed-form')?.remove();
    feed.querySelector('.s1-feed-caption')?.remove();
    $('.s1-dock-title')?.remove();
    return;
  }
  $('#feed').tabIndex = 0;
  $$('#tl-cells span').forEach((cell, index) => { cell.dataset.year = (index + 1) + '년차'; });
  if (!$('.s1-dock-title')) $('#dock-cards').insertAdjacentHTML('beforebegin', '<div class="s1-dock-title">투자하기</div>');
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
        clip.volume = .38;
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
