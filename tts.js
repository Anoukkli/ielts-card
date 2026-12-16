/* 雅思复习 · 全局发音
   音源优先级：本地预生成的神经语音（最自然、可离线）→ 有道词典发音（单词/词条命中）→ 系统 speechSynthesis。
   口语示范用本地音频 audio/<id>_<uk|us>.mp3；单词、错题等临时文本走 fallback。
   设置存本机 ielts.tts.v1：{ voice: 'uk'|'us', rate: '-8%' ... } */
(function () {
  'use strict';

  var KEY = 'ielts.tts.v1';
  var VOICES = {
    uk: { name: 'en-GB-SoniaNeural', label: '英式 · 女声' },
    us: { name: 'en-US-AriaNeural', label: '美式 · 女声' }
  };
  var CFG = { voice: 'uk', rate: '-8%' };
  try {
    var st = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (st && VOICES[st.voice]) CFG.voice = st.voice;
    if (st && /^-?\d{1,2}%$/.test(st.rate || '')) CFG.rate = st.rate;
  } catch (e) {}

  var cur = null;
  var seq = 0;

  function save() { try { localStorage.setItem(KEY, JSON.stringify(CFG)); } catch (e) {} }
  function getConfig() { return { voice: CFG.voice, rate: CFG.rate, voiceLabel: VOICES[CFG.voice].label }; }
  function setVoice(v) { if (VOICES[v]) { CFG.voice = v; save(); } }
  function setRate(r) { if (/^-?\d{1,2}%$/.test(r)) { CFG.rate = r; save(); } }
  function audioPath(id) { return 'audio/' + encodeURIComponent(id) + '_' + CFG.voice + '.mp3'; }

  function stopSpeak() {
    seq++;
    if (cur) { try { cur.pause(); cur.src = ''; } catch (e) {} cur = null; }
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
  }

  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._tts);
    t._tts = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  function sys(text, opts) {
    try {
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US'; u.rate = (opts && opts.rate) || 0.92;
      if (opts && opts.onEnd) u.onend = opts.onEnd;
      speechSynthesis.speak(u);
    } catch (e) { toast('这台设备不支持朗读'); }
  }

  /* 有道词典发音（单词/词条命中好；整句常返回 null audio）→ 失败回退系统 */
  function dictSpeak(text, opts) {
    var a = new Audio();
    cur = a;
    var done = false;
    var tm = setTimeout(function () { if (!done) { done = true; sys(text, opts); } }, 3500);
    function fail() { if (!done) { done = true; clearTimeout(tm); sys(text, opts); } }
    a.onended = function () { done = true; clearTimeout(tm); if (opts && opts.onEnd) opts.onEnd(); };
    a.onerror = fail;
    try {
      a.src = 'https://dict.youdao.com/dictvoice?type=2&audio=' + encodeURIComponent(text);
      var p = a.play();
      if (p && p.catch) p.catch(fail);
    } catch (e) { fail(); }
  }

  /* 主入口：opts = { src, id, rate, onEnd } */
  function speak(text, opts) {
    opts = opts || {};
    stopSpeak();
    var text2 = String(text || '').replace(/\s+/g, ' ').trim();
    if (!text2) return false;
    var my = seq;
    var src = opts.src || (opts.id ? audioPath(opts.id) : '');
    if (!src) { dictSpeak(text2, opts); return true; }

    var a = new Audio();
    cur = a;
    var done = false;
    var tm = setTimeout(function () { if (!done && my === seq) { done = true; dictSpeak(text2, opts); } }, 6000);
    function fail() { if (!done && my === seq) { done = true; clearTimeout(tm); dictSpeak(text2, opts); } }
    a.onended = function () { done = true; clearTimeout(tm); if (opts.onEnd) opts.onEnd(); };
    a.onerror = fail;
    try {
      a.src = src;
      var p = a.play();
      if (p && p.catch) p.catch(fail);
    } catch (e) { fail(); }
    return true;
  }

  window.TTS = {
    speak: speak,
    say: function (text, opts) { return speak(text, opts); },
    stop: stopSpeak,
    audioPath: audioPath,
    getConfig: getConfig,
    setVoice: setVoice,
    setRate: setRate,
    voices: VOICES
  };
})();
