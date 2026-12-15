/* 雅思复习 · 考前冲刺 4 天
   数据 sprint.json。五类题型按顺序推进，每题四段中文逻辑链，
   你写英文，对照参考骨架后标记过关。进度存本机。 */
(function () {
  'use strict';

  var KEY = 'ielts.sprint.v1';
  var DATA = null, ST = null, FOCUS = 1;

  function appEl() { return document.getElementById('app'); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function wc(s) { return (String(s || '').trim().match(/\S+/g) || []).length; }
  function wcHint(pn) { return pn === 1 ? '开头 35–50 词' : '主体 70–90 词'; }
  function noStr(q) { return 'Task2-' + (q.no < 10 ? '0' + q.no : q.no); }
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._et);
    t._et = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  function load() {
    if (ST) return;
    try { ST = JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { ST = {}; }
    if (!ST.done) ST.done = {};
    if (!ST.ans) ST.ans = {};
    if (!ST.seen) ST.seen = {};
    if (!ST.timer) ST.timer = {};
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) { toast('存不进去：检查存储设置'); }
  }

  function top(title, right) {
    return '<div class="e-top">' +
      '<button class="e-back" id="spback" aria-label="返回">‹</button>' +
      '<div class="e-title">' + esc(title) + '</div>' +
      (right ? '<div class="e-count">' + esc(right) + '</div>' : '') +
      '</div>';
  }
  function markHash() {
    try { if (location.hash.indexOf('#sprint') !== 0) history.replaceState(null, '', '#sprint'); } catch (e) {}
  }
  function goHome() {
    if (window.__ieltsHome) window.__ieltsHome();
    else location.hash = '';
  }
  function bindBack(fn) { var b = document.getElementById('spback'); if (b) b.onclick = fn; }

  function qById(id) {
    return DATA.questions.filter(function (q) { return q.id === id; })[0];
  }
  function typeById(id) {
    return DATA.types.filter(function (t) { return t.id === id; })[0] || DATA.types[0];
  }
  function orderIds() {
    var out = [];
    DATA.types.forEach(function (t) { (t.qs || []).forEach(function (id) { out.push(id); }); });
    return out;
  }
  function qDone(id) { return ((ST.done[id] || []).filter(Boolean)).length; }
  function doneCount() {
    var n = 0;
    DATA.questions.forEach(function (q) { n += qDone(q.id); });
    return n;
  }
  function nextQ() {
    var ids = orderIds();
    for (var i = 0; i < ids.length; i++) if (qDone(ids[i]) < 4) return ids[i];
    return null;
  }
  function dayDone(day) {
    return (day.ids || []).filter(function (id) { return qDone(id) === 4; }).length;
  }

  async function ensureData() {
    if (DATA) return true;
    try {
      var r = await fetch('sprint.json?t=' + Date.now());
      if (!r.ok) throw new Error('load');
      DATA = await r.json();
      return true;
    } catch (e) {
      appEl().innerHTML = top('考前冲刺', '') +
        '<div class="e-done"><div class="e-big">📭</div><h2>冲刺题库没加载上</h2>' +
        '<p>确认 sprint.json 和本页在同一目录，然后刷新</p>' +
        '<button class="e-btn" id="spagain" style="margin-top:18px">重试</button></div>';
      bindBack(goHome);
      document.getElementById('spagain').onclick = function () { DATA = null; start(); };
      return false;
    }
  }

  function injectCSS() {
    if (document.getElementById('sp-style')) return;
    var css = [
      '.sp-time{font-size:12px;line-height:1.75;color:var(--fg);background:var(--card2);border-radius:12px;padding:10px 12px;margin:0 0 12px}',
      '.sp-timer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;background:var(--card2);border:1px solid var(--line);border-radius:14px;padding:11px 14px;margin:0 0 12px}',
      '.sp-timer-l{display:flex;align-items:baseline;gap:9px}',
      '.sp-timer-l .sp-tk{font-size:11px;color:var(--dim)}',
      '.sp-timer-clock{font-size:26px;font-weight:700;font-variant-numeric:tabular-nums;letter-spacing:.02em;line-height:1;color:var(--fg)}',
      '.sp-timer.warn .sp-timer-clock{color:var(--meh)}',
      '.sp-timer.over .sp-timer-clock{color:var(--bad)}',
      '.sp-timer-btns{display:flex;gap:7px;flex-wrap:wrap}',
      '.sp-timer-btns button{border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:999px;padding:7px 12px;font-size:11.5px;font-family:inherit}',
      '.sp-timer-btns button:active{transform:scale(.97)}',
      '.sp-timer-hint{flex:1 1 100%;font-size:11px;color:var(--dim);line-height:1.6}',
      '.sp-day{width:100%;text-align:left;font-family:inherit;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px 15px;margin-bottom:10px}',
      '.sp-day .e-en{font-size:14px;margin-top:0}',
      '.sp-day .e-kicker{margin-bottom:7px}',
      '.sp-prog{font-size:11px;color:var(--dim);margin-top:9px}',
      '.sp-types{display:flex;flex-wrap:wrap;gap:7px;margin:0 0 14px}',
      '.sp-type{border:1px solid var(--line);background:var(--card2);color:var(--fg);border-radius:999px;padding:8px 11px;font-size:11.5px;font-family:inherit}',
      '.sp-type.on{border-color:var(--accent);color:var(--accent)}',
      '.sp-qrow{width:100%;text-align:left;font-family:inherit;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 14px;margin-bottom:9px}',
      '.sp-qrow .e-en{font-size:13.5px}',
      '.sp-formula{display:flex;gap:10px;margin-top:9px;font-size:12.5px;line-height:1.7}',
      '.sp-formula b{color:var(--accent);font-size:11px;flex:0 0 42px;padding-top:2px}',
      '.sp-chain{background:var(--card2);border-radius:12px;padding:9px 12px;margin-bottom:4px}',
      '.sp-step{display:flex;gap:9px;align-items:flex-start;font-size:13px;line-height:1.75;margin:5px 0}',
      '.sp-step b{font-size:11px;color:var(--accent);min-width:12px;padding-top:3px;font-variant-numeric:tabular-nums}',
      '.sp-lrow{border-top:1px dashed var(--line);padding:9px 0}',
      '.sp-lrow:first-child{border-top:0;padding-top:2px}',
      '.sp-lrow b{font-size:10.5px;color:var(--accent)}',
      '.sp-len{font-size:13px;line-height:1.7;color:var(--fg);margin-top:3px}',
      '.sp-lzh{font-size:11.5px;line-height:1.6;color:var(--dim);margin-top:2px}',
      '.sp-trow{display:flex;gap:8px;align-items:baseline;flex-wrap:wrap;padding:7px 0;border-top:1px dashed var(--line)}',
      '.sp-trow b{font-size:10.5px;color:var(--accent);min-width:28px}',
      '.sp-trow .sp-len{margin:0;flex:1 1 200px}',
      '.sp-trow .sp-lzh{flex:1 1 100%;margin:0}',
      '.sp-mini{margin:4px 0 0}',
      '.sp-mini summary{font-size:10.5px}',
      '.sp-label{display:block;font-size:11px;color:var(--dim);margin:14px 0 2px}',
      '.sp-ta{min-height:118px}',
      '.sp-wc{font-size:11px;color:var(--dim);text-align:right;margin-top:5px}',
      '.sp-refbox{background:var(--card2);border-left:3px solid var(--accent);border-radius:0 10px 10px 0;padding:10px 12px;font-size:13.5px;line-height:1.8;margin-top:6px}',
      '.sp-modelbox{background:var(--card2);border:1px solid var(--line);border-radius:10px;padding:11px 13px;font-size:13.5px;line-height:1.9;margin-top:6px}',
      '.sp-modellabel{font-size:11px;color:var(--good);margin:11px 0 0;display:block}',
      '.sp-whole{background:var(--card2);border-radius:12px;padding:12px 14px;margin-top:8px}',
      '.sp-whole .sp-para{font-size:13.5px;line-height:1.9;padding:8px 0;border-bottom:1px dashed var(--line)}',
      '.sp-whole .sp-para:last-child{border-bottom:0}',
      '.sp-whole .sp-para b{font-size:11px;color:var(--accent);display:block;margin-bottom:3px}',
      '.sp-panel{margin-top:10px}',
      '.sp-check{font-size:12px;line-height:1.7;color:var(--good);margin-top:9px}',
      '.sp-warn{font-size:12px;line-height:1.75;color:var(--dim);background:var(--card2);border-radius:10px;padding:9px 11px;margin-top:8px}',
      '.sp-donebadge{font-size:10px;color:var(--good);border:1px solid currentColor;border-radius:999px;padding:1px 6px;vertical-align:middle}',
      '.sp-p.done{border-color:var(--good)}',
      '.sp-next:disabled{opacity:.45}',
      '.sp-fold{margin-top:12px}',
      '.sp-fold summary{font-size:11.5px;color:var(--dim);cursor:pointer}',
      '.sp-words div{font-size:12px;line-height:1.7;padding:7px 0;border-bottom:1px dashed var(--line)}',
      '.sp-words b{color:var(--fg);font-weight:600}',
      '.sp-words span{color:var(--dim);margin-left:8px}',
      '.sp-nav{display:flex;flex-wrap:wrap;gap:8px}',
      '.sp-nav .e-link{margin-top:6px;flex:1 1 120px}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'sp-style';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------------- 首页 · 四天计划 ---------------- */
  async function start() {
    load();
    var ok = await ensureData();
    if (!ok) return;
    markHash();
    var m = /^#sprint=([a-z0-9]+)(?:\/(\d))?$/i.exec(location.hash || '');
    if (m && qById(m[1])) { openQuestion(m[1], +(m[2] || 1)); return; }
    renderPlan();
  }

  function renderPlan() {
    var done = doneCount(), total = DATA.questions.length * 4;
    var dayHtml = DATA.days.map(function (d) {
      var dn = dayDone(d);
      var cnt = (d.ids || []).length;
      return '<button class="sp-day" data-day="' + esc(d.id) + '">' +
        '<div class="e-kicker">' + esc(d.n) + '</div>' +
        '<div class="e-en">' + esc(d.focus) + '</div>' +
        '<div class="e-zh">' + esc(d.goal) + '</div>' +
        '<div class="sp-prog">' + (cnt ? dn + '/' + cnt + ' 题已过' : '查漏补缺，不新增题') + '</div>' +
        '</button>';
    }).join('');
    var typeHtml = DATA.types.map(function (t) {
      var dn = (t.qs || []).filter(function (id) { return qDone(id) === 4; }).length;
      return '<button class="sp-type' + (dn ? ' on' : '') + '" data-type="' + esc(t.id) + '">' +
        esc(t.short) + ' ' + dn + '/' + (t.qs || []).length + '</button>';
    }).join('');

    appEl().innerHTML = top('考前冲刺 · 4 天', done + '/' + total) +
      '<div class="sp-time">' + esc(DATA.time) + '</div>' +
      '<div class="e-intro">每段上面是中文逻辑链，下面你自己写英文。写完点对照，先看一句话骨架定方向，再看成段范文比差距，最后看下一题。' +
      '进题就有 40 分钟倒计时，按真实时间走，练限时手感。' +
      '五类题型按 A → E 顺序推进，练透一类再换下一类；四天计划只是建议路线，没做完不会被锁住。</div>' +
      '<div class="e-stat"><b>' + done + '</b> / ' + total + ' 段已过关</div>' +
      '<button class="e-btn" id="spgo">' + (nextQ() ? '按顺序继续 · ' + noStr(qById(nextQ())) : '全部走完 · 去第 4 天回炉') + '</button>' +
      '<div class="e-label">四天怎么排</div>' + dayHtml +
      '<div class="e-label">也可以只练一类题型</div>' +
      '<div class="sp-types">' + typeHtml + '</div>' +
      '<button class="e-link" id="sphome">返回首页</button>';
    bindBack(goHome);
    document.getElementById('sphome').onclick = goHome;
    document.getElementById('spgo').onclick = function () {
      var id = nextQ();
      if (id) openQuestion(id);
      else renderDay('d4');
    };
    $$('[data-day]').forEach(function (b) { b.onclick = function () { renderDay(b.getAttribute('data-day')); }; });
    $$('[data-type]').forEach(function (b) { b.onclick = function () { renderType(b.getAttribute('data-type')); }; });
  }

  function qRow(id) {
    var q = qById(id), t = typeById(q.type), dn = qDone(id);
    return '<button class="sp-qrow" data-q="' + esc(id) + '">' +
      '<div class="e-kicker">' + noStr(q) + ' · ' + esc(t.short) + ' · ' + dn + '/4 段</div>' +
      '<div class="e-en">' + esc(q.title) + '</div>' +
      '<div class="e-zh">' + esc(q.stance) + '</div>' +
      '</button>';
  }
  function bindQRows() {
    $$('[data-q]').forEach(function (b) {
      b.onclick = function () { openQuestion(b.getAttribute('data-q'), 1); };
    });
  }

  function linkBlock(t) {
    var links = (t.links || []).map(function (l) {
      return '<div class="sp-lrow"><b>第' + l.from + '段 → 第' + l.to + '段</b>' +
        '<div class="sp-len">' + esc(l.en) + '</div>' +
        '<div class="sp-lzh">' + esc(l.zh) + '</div></div>';
    }).join('');
    var tools = (t.tools || []).map(function (x) {
      return '<div class="sp-trow"><b>' + esc(x.tag) + '</b>' +
        '<div class="sp-len">' + esc(x.en) + '</div>' +
        '<div class="sp-lzh">' + esc(x.zh) + '</div></div>';
    }).join('');
    return '<div class="e-label">段与段怎么接</div><div class="sp-links">' + links + '</div>' +
      '<div class="e-label">段内功能句</div><div class="sp-tools">' + tools + '</div>';
  }
  function linkFor(t, pn) {
    if (pn === 1) {
      var first = (t.tools || [])[0];
      return first ? '<div class="sp-len">' + esc(first.en) + '</div>' +
        '<div class="sp-lzh">' + esc(first.zh) + '</div>' : '';
    }
    var l = (t.links || []).filter(function (v) { return v.to === pn; })[0];
    return l ? '<div class="sp-len">' + esc(l.en) + '</div>' +
      '<div class="sp-lzh">' + esc(l.zh) + '</div>' : '';
  }

  function renderDay(id) {
    var day = DATA.days.filter(function (d) { return d.id === id; })[0] || DATA.days[0];
    if (day.id === 'd4') return renderWeak();
    var rows = (day.ids || []).map(qRow).join('');
    var first = (day.ids || []).filter(function (x) { return qDone(x) < 4; })[0] || day.ids[0];
    appEl().innerHTML = top(day.n, dayDone(day) + '/' + (day.ids || []).length + ' 题') +
      '<div class="sp-time">' + esc(day.goal) + '</div>' +
      '<div class="e-intro">这一天的题按下面顺序做。每道题都是四段，先看中文链，再写英文。' +
      '这是任务清单，不是计时模考；有空的那天再把其中一题按 40 分钟完整写一遍。</div>' +
      '<button class="e-btn" id="spdaygo">按这一天的顺序练</button>' +
      '<div class="e-label">今天的题</div>' + rows +
      '<button class="e-link" id="spdayback">返回四天计划</button>';
    bindBack(renderPlan);
    document.getElementById('spdayback').onclick = renderPlan;
    document.getElementById('spdaygo').onclick = function () { openQuestion(first); };
    bindQRows();
  }

  function renderWeak() {
    var weak = [];
    DATA.questions.forEach(function (q) {
      q.paras.forEach(function (p, i) {
        if (!(ST.done[q.id] || [])[i]) weak.push({ q: q, pn: i + 1, p: p });
      });
    });
    var rows = weak.map(function (w) {
      return '<button class="sp-qrow" data-q="' + esc(w.q.id) + '" data-p="' + w.pn + '">' +
        '<div class="e-kicker">' + noStr(w.q) + ' · 第' + w.pn + '段 ' + esc(w.p.label) + '</div>' +
        '<div class="e-en">' + esc(w.q.title) + '</div>' +
        '<div class="e-zh">' + esc((w.p.chain || []).slice(0, 2).join(' → ')) + ' …</div>' +
        '</button>';
    }).join('');
    appEl().innerHTML = top('第 4 天 · 回炉', weak.length + ' 段没过') +
      '<div class="sp-time">只重写没过关的段落，不新增题。全部过完以后，挑一道 A 或 B 类的题，按 40 分钟完整限时写一篇。</div>' +
      (weak.length ? rows :
        '<div class="e-done"><div class="e-big">✅</div><h2>40 段都过了</h2>' +
        '<p>现在做限时篇。开头 5 分钟，两个主体段各 15 分钟，结论 5 分钟。</p></div>') +
      '<button class="e-link" id="spweakback">返回四天计划</button>';
    bindBack(renderPlan);
    document.getElementById('spweakback').onclick = renderPlan;
    $$('[data-q]').forEach(function (b) {
      b.onclick = function () { openQuestion(b.getAttribute('data-q'), +b.getAttribute('data-p') || 1); };
    });
  }

  function renderType(id) {
    var t = typeById(id);
    var labels = ['第1段 开头', '第2段 第一层', '第3段 第二层', '第4段 结论'];
    var formula = (t.formula || []).map(function (f, i) {
      return '<div class="sp-formula"><b>' + labels[i] + '</b><span>' + esc(f) + '</span></div>';
    }).join('');
    var dn = (t.qs || []).filter(function (x) { return qDone(x) === 4; }).length;
    var rows = (t.qs || []).map(qRow).join('');
    var first = (t.qs || []).filter(function (x) { return qDone(x) < 4; })[0] || t.qs[0];
    appEl().innerHTML = top(t.n, dn + '/' + (t.qs || []).length + ' 题') +
      '<div class="sp-time">' + esc(t.use) + '。这类题的四段任务固定，先把公式读一遍，再进题。</div>' +
      '<div class="e-card">' + formula +
      '<details class="sp-fold"><summary>这类题的通用句式 · 写前可看</summary>' +
      '<div class="sp-refbox">' + esc(t.frame) + '</div>' +
      '<div class="sp-warn">' + esc(t.warn) + '</div></details></div>' +
      '<div class="e-card">' + linkBlock(t) + '</div>' +
      '<button class="e-btn" id="sptypego">按顺序练这个题型</button>' +
      '<div class="e-label">这个题型的题</div>' + rows +
      '<button class="e-link" id="sptypeback">返回四天计划</button>';
    bindBack(renderPlan);
    document.getElementById('sptypeback').onclick = renderPlan;
    document.getElementById('sptypego').onclick = function () { openQuestion(first); };
    bindQRows();
  }

  /* ---------------- 每题四段 ---------------- */
  function refPanel(q, p, pn, mine) {
    var ref = p.ref
      ? '<div class="e-label">一句话骨架 · 定方向用</div><div class="sp-refbox">' + esc(p.ref) + '</div>'
      : '';
    var model = p.model
      ? '<span class="sp-modellabel">成段范文 · 写完再对照，别照抄</span>' +
        '<div class="sp-modelbox">' + esc(p.model) + '</div>'
      : '<div class="sp-warn">这一段没有固定范文，按中文链自己收束。</div>';
    return '<div class="sp-panel">' + ref + model +
      '<div class="sp-check">✓ ' + esc(p.check || '写完读一遍，看看有没有回扣题目') + '</div></div>';
  }

  /* ---------------- 本篇 40 分钟倒计时 ---------------- */
  var TIMER_DUR = 40 * 60;
  var TIMER_IV = null, TIMER_ID = null;

  function timerGet(id) {
    var t = ST.timer[id];
    if (!t || typeof t.dur !== 'number') {
      t = ST.timer[id] = { dur: TIMER_DUR, left: TIMER_DUR, endAt: 0, running: false };
    }
    return t;
  }
  function timerLeft(id) {
    var t = timerGet(id);
    if (t.running && t.endAt) return Math.max(0, Math.round((t.endAt - Date.now()) / 1000));
    return Math.max(0, t.left);
  }
  function fmtClock(sec) {
    sec = Math.max(0, sec | 0);
    var m = Math.floor(sec / 60), s = sec % 60;
    return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s;
  }
  function stopTicking() {
    if (TIMER_IV) { clearInterval(TIMER_IV); TIMER_IV = null; }
    TIMER_ID = null;
  }
  function paintTimer(id) {
    var box = document.getElementById('sp-timer');
    if (!box || box.getAttribute('data-q') !== id) return;
    var t = timerGet(id), left = timerLeft(id), over = left <= 0;
    var clock = document.getElementById('sp-clock');
    if (clock) clock.textContent = fmtClock(left);
    box.classList.toggle('warn', !over && left > 0 && left <= 300);
    box.classList.toggle('over', over);
    var btn = document.getElementById('sp-tstart');
    if (btn) btn.textContent = t.running ? '暂停' : (over ? '重新计时' : (left < t.dur ? '继续' : '开始 40 分钟'));
    var hint = document.getElementById('sp-thint');
    if (hint) {
      hint.textContent = over
        ? '时间到，停笔。对照范文看差距，或点重新计时再写一遍'
        : (t.running ? '计时中，离开页面也继续走，只有点暂停才停'
          : (left < t.dur ? '已暂停，点继续接着走' : '点开始后按真实时间倒数，到点会提醒'));
    }
  }
  function beep() {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var ctx = new AC(), o = ctx.createOscillator(), g = ctx.createGain();
      o.connect(g); g.connect(ctx.destination);
      o.frequency.value = 880; g.gain.value = 0.05;
      o.start(); o.stop(ctx.currentTime + 0.2);
    } catch (e) {}
  }
  function timerTick(id) {
    if (!document.getElementById('sp-timer')) { stopTicking(); return; }
    var t = timerGet(id);
    if (!t.running) return;
    var left = Math.max(0, Math.round((t.endAt - Date.now()) / 1000));
    if (left <= 0) {
      t.running = false; t.left = 0; t.endAt = 0;
      save(); stopTicking(); paintTimer(id);
      beep(); toast('时间到，停笔');
      return;
    }
    paintTimer(id);
  }
  function startTicking(id) {
    stopTicking();
    TIMER_ID = id;
    TIMER_IV = setInterval(function () {
      if (TIMER_ID !== id) { stopTicking(); return; }
      timerTick(id);
    }, 1000);
  }
  function timerBar(id) {
    return '<div class="sp-timer" id="sp-timer" data-q="' + esc(id) + '">' +
      '<div class="sp-timer-l"><span class="sp-tk">本篇倒计时</span>' +
      '<span class="sp-timer-clock" id="sp-clock">40:00</span></div>' +
      '<div class="sp-timer-btns">' +
      '<button id="sp-tstart">开始 40 分钟</button>' +
      '<button id="sp-treset">重置</button></div>' +
      '<div class="sp-timer-hint" id="sp-thint"></div></div>';
  }
  function bindTimer(id) {
    var t = timerGet(id);
    if (t.running && t.endAt && t.endAt <= Date.now()) {
      t.running = false; t.left = 0; t.endAt = 0; save();
    }
    var start = document.getElementById('sp-tstart');
    var reset = document.getElementById('sp-treset');
    if (start) start.onclick = function () {
      var s = timerGet(id);
      if (s.running) {
        s.left = Math.max(0, Math.round((s.endAt - Date.now()) / 1000));
        s.endAt = 0; s.running = false;
        stopTicking(); save();
      } else {
        if (s.left <= 0) s.left = s.dur;
        s.endAt = Date.now() + s.left * 1000;
        s.running = true;
        startTicking(id); save();
      }
      paintTimer(id);
    };
    if (reset) reset.onclick = function () {
      var s = timerGet(id);
      s.left = s.dur; s.endAt = 0; s.running = false;
      stopTicking(); save(); paintTimer(id);
      toast('计时已重置为 40 分钟');
    };
    paintTimer(id);
    if (t.running) startTicking(id);
  }

  function openQuestion(id, pn) {
    stopTicking();
    var q = qById(id);
    if (!q) return;
    FOCUS = pn || 1;
    var t = typeById(q.type), done = ST.done[id] || [], seen = ST.seen[id] || {}, ans = ST.ans[id] || {};
    var paras = q.paras.map(function (p, i) {
      var idx = i + 1, isDone = !!done[i], wasSeen = !!seen[idx], val = ans[idx] || '';
      var canNext = isDone || (wasSeen && val.trim());
      var mini = linkFor(t, idx);
      return '<section class="e-card sp-p' + (isDone ? ' done' : '') + '" id="sp-p-' + idx + '">' +
        '<div class="e-kicker">第' + idx + '段 · ' + esc(p.label) +
        (isDone ? ' <span class="sp-donebadge">已过关</span>' : '') + '</div>' +
        '<div class="sp-chain">' + p.chain.map(function (s, j) {
          return '<div class="sp-step"><b>' + (j + 1) + '</b><span>' + esc(s) + '</span></div>';
        }).join('') + '</div>' +
        (mini ? '<details class="sp-fold sp-mini"><summary>本段可用的过渡句 · 可选</summary>' + mini + '</details>' : '') +
        '<label class="sp-label">这一段，你自己写英文</label>' +
        '<textarea class="e-ta sp-ta" data-p="' + idx + '" rows="5" spellcheck="false" ' +
        'placeholder="按上面的中文链写 4–5 句英文…">' + esc(val) + '</textarea>' +
        '<div class="sp-wc" id="sp-wc-' + idx + '">' + wc(val) + ' 词 · ' + wcHint(idx) + '</div>' +
        '<button class="e-fillbtn sp-ref" data-p="' + idx + '">' + (wasSeen ? '再看参考骨架' : '对照参考骨架') + '</button>' +
        '<button class="e-btn sp-next" data-p="' + idx + '"' + (canNext ? '' : ' disabled') + '>' +
        (canNext
          ? (idx < 4 ? '这段写好了，下一段 ›' : '这段写好了，看本题语料 ›')
          : '先写英文并对照参考') + '</button>' +
        '<div id="sp-panel-' + idx + '">' + (wasSeen ? refPanel(q, p, idx, val) : '') + '</div>' +
        '</section>';
    }).join('');

    var words = (q.words || []).map(function (w) {
      return '<div><b>' + esc(w.en) + '</b><span>' + esc(w.zh) + '</span></div>';
    }).join('');
    var whole = q.paras.map(function (p, i) {
      return p.model
        ? '<div class="sp-para"><b>第' + (i + 1) + '段 · ' + esc(p.label) + '</b>' + esc(p.model) + '</div>'
        : '';
    }).join('');
    var wholeHtml = whole
      ? '<details class="sp-fold"><summary>本题整篇范文 · 四段连起来对照</summary>' +
        '<div class="sp-whole">' + whole + '</div></details>'
      : '';
    var ord = orderIds(), oi = ord.indexOf(id);
    var prev = oi > 0 ? '<button class="e-link" id="spqprev">上一题 ›</button>' : '';
    var next = oi < ord.length - 1 ? '<button class="e-link" id="spqnext">下一题 ›</button>' : '';

    appEl().innerHTML = top(noStr(q) + ' ' + q.title, t.short + ' · ' + qDone(id) + '/4 段') +
      '<div class="e-card sp-qcard">' +
      '<div class="e-kicker">题目要求 · ' + esc(t.n) + '</div>' +
      '<div class="e-en">' + esc(q.prompt) + '</div>' +
      '<div class="e-zh">中文立场 · ' + esc(q.stance) + '</div>' +
      '</div>' +
      timerBar(id) +
      '<details class="sp-fold"><summary>这类题的过渡句 · 写前可看</summary>' +
      '<div class="e-card">' + linkBlock(t) + '</div></details>' + paras +
      '<div id="sp-end"></div>' + wholeHtml +
      '<details class="sp-fold"><summary>写完后看 · 本题语料和可背句</summary>' +
      '<div class="sp-words">' + words + '</div>' +
      '<div class="e-label">可背句</div><div class="sp-refbox">' + esc(q.memo || '') + '</div>' +
      '</details>' +
      '<div class="sp-nav"><button class="e-link" id="spqback">' + esc(t.short) + ' ›</button>' + prev + next + '</div>';
    bindBack(function () { renderType(q.type); });
    document.getElementById('spqback').onclick = function () { renderType(q.type); };
    if (prev) document.getElementById('spqprev').onclick = function () { openQuestion(ord[oi - 1]); };
    if (next) document.getElementById('spqnext').onclick = function () { openQuestion(ord[oi + 1]); };
    bindTimer(id);

    $$('.sp-ta').forEach(function (ta) {
      ta.addEventListener('input', function () {
        var idx = +ta.getAttribute('data-p');
        if (!ST.ans[id]) ST.ans[id] = {};
        ST.ans[id][idx] = ta.value;
        save();
        var wcEl = document.getElementById('sp-wc-' + idx);
        if (wcEl) wcEl.textContent = wc(ta.value) + ' 词 · ' + wcHint(idx);
        var nb = $('.sp-next[data-p="' + idx + '"]');
        if (nb && !(ST.done[id] || [])[idx]) {
          var unlocked = !!(seen[idx] && ta.value.trim());
          nb.disabled = !unlocked;
          if (unlocked) nb.textContent = idx < 4 ? '这段写好了，下一段 ›' : '这段写好了，看本题语料 ›';
        }
      });
    });
    $$('.sp-ref').forEach(function (b) {
      b.onclick = function () {
        var idx = +b.getAttribute('data-p');
        var ta = $('.sp-ta[data-p="' + idx + '"]');
        var v = (ta.value || '').trim();
        if (!v) { toast('先把这段英文写出来，再看参考'); ta.focus(); return; }
        if (!ST.ans[id]) ST.ans[id] = {};
        ST.ans[id][idx] = ta.value;
        if (!ST.seen[id]) ST.seen[id] = {};
        ST.seen[id][idx] = true;
        seen = ST.seen[id];
        save();
        document.getElementById('sp-panel-' + idx).innerHTML = refPanel(q, q.paras[idx - 1], idx, ta.value);
        var nb = $('.sp-next[data-p="' + idx + '"]');
        if (nb) {
          nb.disabled = false;
          nb.textContent = idx < 4 ? '这段写好了，下一段 ›' : '这段写好了，看本题语料 ›';
        }
        b.textContent = '再看参考骨架';
        document.getElementById('sp-panel-' + idx).scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      };
    });
    $$('.sp-next').forEach(function (b) {
      b.onclick = function () {
        if (b.disabled) return;
        var idx = +b.getAttribute('data-p');
        if (!ST.done[id]) ST.done[id] = [];
        ST.done[id][idx] = true;
        save();
        var card = document.getElementById('sp-p-' + idx);
        if (card) {
          card.classList.add('done');
          if (!$('.sp-donebadge', card)) {
            var k = $('.e-kicker', card);
            if (k) k.insertAdjacentHTML('beforeend', ' <span class="sp-donebadge">已过关</span>');
          }
        }
        if (idx < 4) {
          var nx = document.getElementById('sp-p-' + (idx + 1));
          if (nx) nx.scrollIntoView({ behavior: 'smooth', block: 'start' });
        } else {
          var end = document.getElementById('sp-end');
          if (end) end.innerHTML = '<div class="e-card"><div class="e-kicker">这一篇走完了</div>' +
            '<div class="e-en">四段都过了。下面展开本题语料，把没用上的表达挑两个，改写进自己的段落。</div>' +
            '<div class="e-zh">下一步 ' + (nextQ() ? noStr(qById(nextQ())) : '去第 4 天回炉') + '</div></div>';
          toast('这一篇四段都过了');
        }
      };
    });

    if (FOCUS > 1) {
      setTimeout(function () {
        var el = document.getElementById('sp-p-' + FOCUS);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }

  injectCSS();
  window.SPRINT = {
    start: function () { start(); return false; },
    summaryText: function () {
      load();
      var d = 0;
      Object.keys(ST.done || {}).forEach(function (id) { d += (ST.done[id] || []).filter(Boolean).length; });
      return d ? d + '/40 段 · 冲刺中' : '4 天 · 五类题型';
    }
  };
})();
