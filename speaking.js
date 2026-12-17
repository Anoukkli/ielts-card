/* 雅思复习 · 口语冲刺
   一张卡：题目 / 主题 / 回答逻辑链 / 纠错 / 分段示范。
   示范里彩色 = 重点表达，下划线 = 可搬用的过渡模板句，[标签] = 这段干什么。
   数据在 speaking.json，进度存本机 ielts.speak.v1。 */
(function () {
  'use strict';

  var KEY = 'ielts.speak.v1';
  var TOTAL = 200;
  var DATA = null, ST = null;
  var UNIV = null, UM_FILTER = ''; // P3 万能思路（universal.json）
  var MOTIF = null; // P3 母题串题（motifs.json）
  var CUR = null; // { part, group, k, card, backFn }
  var EDIT = null; // 正在编辑的示范草稿 [{ r, t }]
  var PLAYING = false; // ▶听 是否播放中
  var LAST_TA = null; // 编辑时最后聚焦的文本框

  function appEl() { return document.getElementById('app'); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._sp);
    t._sp = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }
  function stopSpeak() {
    if (window.TTS) { window.TTS.stop(); } else { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} }
    var b = document.getElementById('spPlay');
    if (b) { b.textContent = '▶ 听'; b.classList.remove('on'); }
  }

  /* ---------------- state ---------------- */
  function load() {
    if (ST) return;
    try { ST = JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { ST = {}; }
    if (!ST.mark) ST.mark = {};
    if (!ST.demo || typeof ST.demo !== 'object') ST.demo = {};
    if (!ST.demoVer || typeof ST.demoVer !== 'object') ST.demoVer = {};
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) { toast('存不进去：检查浏览器存储设置'); }
  }
  function isMarked(id) { return !!ST.mark[id]; }
  function markedCount() { return Object.keys(ST.mark).length; }

  /* ---------------- edited demo ---------------- */
  // 本机保存过的示范；若这张卡内容更新过（带 ver），旧的保存直接作废，显示新版
  function localDemo(c) {
    if (!c) return null;
    var e = ST && ST.demo && ST.demo[c.id];
    if (!(e && e.length && typeof e[0].t === 'string')) return null;
    if (c.ver && !(ST.demoVer && ST.demoVer[c.id] === c.ver)) return null;
    return e;
  }
  function cardSegs(c) { return localDemo(c) || c.segs || []; }
  function hasEdit(c) { return !!localDemo(c); }
  function fireInput(ta) {
    var ev;
    try { ev = new Event('input', { bubbles: true }); }
    catch (e) { ev = document.createEvent('Event'); ev.initEvent('input', true, true); }
    ta.dispatchEvent(ev);
  }
  function growTA(ta) {
    try {
      ta.style.height = 'auto';
      var h = ta.scrollHeight;
      ta.style.height = (h > 40 ? h + 2 : 72) + 'px';
    } catch (e) {}
  }
  // 选区落在 **…** 或 __…__ 里面时，自动扩到整块
  function expandToWrapped(v, s, e) {
    for (var n = 0; n < 4; n++) {
      var pre = v.slice(0, s), post = v.slice(e);
      var pair = null;
      ['**', '__'].forEach(function (m) {
        if (pair) return;
        var opens = pre.split(m).length - 1;
        if (opens % 2 === 1) {
          var io = pre.lastIndexOf(m);
          var ic = post.indexOf(m);
          if (io >= 0 && ic >= 0) pair = [io, e + ic + m.length];
        }
      });
      if (!pair) break;
      s = pair[0]; e = pair[1];
    }
    return [s, e];
  }
  function wrapSel(ta, mark) {
    if (!ta) { toast('先点一下要改的那一段'); return; }
    var v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
    if (s === e) { toast('先选中要标记的文字，再点按钮'); return; }
    var ex = expandToWrapped(v, s, e);
    s = ex[0]; e = ex[1];
    var before = v.slice(0, s), mid = v.slice(s, e), after = v.slice(e);
    var outer = '';
    if (mid.length >= 4 && mid.slice(0, 2) === '**' && mid.slice(-2) === '**') outer = '**';
    else if (mid.length >= 4 && mid.slice(0, 2) === '__' && mid.slice(-2) === '__') outer = '__';
    var plain = mid.replace(/\*\*|__/g, '');
    var out = outer === mark ? (before + plain + after) : (before + mark + plain + mark + after);
    ta.value = out;
    var cs = before.length + (outer === mark ? 0 : mark.length);
    try { ta.focus(); ta.setSelectionRange(cs, cs + plain.length); } catch (err) {}
    fireInput(ta);
  }
  function clearSel(ta) {
    if (!ta) { toast('先点一下要改的那一段'); return; }
    var v = ta.value, s = ta.selectionStart, e = ta.selectionEnd;
    if (s === e) { toast('先选中要清除标记的文字'); return; }
    var ex = expandToWrapped(v, s, e);
    s = ex[0]; e = ex[1];
    var before = v.slice(0, s), mid = v.slice(s, e), after = v.slice(e);
    var plain = mid.replace(/\*\*|__/g, '');
    ta.value = before + plain + after;
    try { ta.focus(); ta.setSelectionRange(before.length, before.length + plain.length); } catch (err) {}
    fireInput(ta);
  }
  function saveEdit() {
    if (!EDIT || !CUR) return;
    var id = CUR.card.id, orig = CUR.card.segs || [];
    var segs = EDIT.segs.map(function (x) { return { r: x.r, t: String(x.t).replace(/\s+$/, '') }; });
    var same = segs.length === orig.length && segs.every(function (x, i) {
      return x.r === orig[i].r && x.t.trim() === String(orig[i].t).trim();
    });
    if (same) {
      delete ST.demo[id]; delete ST.demoVer[id];
    } else {
      ST.demo[id] = segs;
      if (CUR.card.ver) ST.demoVer[id] = CUR.card.ver;
    }
    save();
    EDIT = null; LAST_TA = null;
    renderCard(false);
    toast(same ? '和原版一样，没有保存' : '示范已保存（只存在这台设备）');
  }
  function resetEdit() {
    if (!CUR) return;
    if (window.confirm && !window.confirm('恢复成原来的示范？你改的内容会丢掉。')) return;
    delete ST.demo[CUR.card.id];
    delete ST.demoVer[CUR.card.id];
    save();
    EDIT = null; LAST_TA = null;
    renderCard(false);
    toast('已恢复原版');
  }

  /* ---------------- data ---------------- */
  async function ensureData() {
    if (DATA) return true;
    try {
      var r = await fetch('speaking.json?t=' + Date.now());
      if (!r.ok) throw new Error(r.status);
      DATA = await r.json();
      return true;
    } catch (e) {
      appEl().innerHTML = '<div class="sp-done"><div class="sp-big">📭</div><h2>口语卡没加载上</h2>' +
        '<p>确认 speaking.json 和本页在同一目录</p>' +
        '<button class="sp-btn" id="spretry">重试</button></div>';
      var b = document.getElementById('spretry');
      if (b) b.onclick = function () { DATA = null; open(); };
      return false;
    }
  }

  /* ---------------- text ---------------- */
  function fmt(t) {
    var h = esc(t);
    h = h.replace(/\*\*([^*]+)\*\*/g, '<b class="sp-hl">$1</b>');
    h = h.replace(/__([^_]+)__/g, '<span class="sp-u">$1</span>');
    // 编辑时手动回车：单换行 <br>，空行留出段距
    h = h.replace(/\r\n?/g, '\n');
    h = h.replace(/\n{2,}/g, '<span class="sp-pbr"></span>');
    h = h.replace(/\n/g, '<br>');
    return h;
  }
  function plain(t) {
    return String(t || '').replace(/\*\*/g, '').replace(/__/g, '').replace(/\s+/g, ' ').trim();
  }
  var LET = { '观点': 'P', '原因': 'R', '例子': 'E', '展开': 'E', '对策': 'S', '转折': 'B', '结果': 'F', '收尾': 'C' };
  function roleTag(r) { return (LET[r] ? LET[r] + ' · ' : '') + r; }

  function cardsOf(part, group) {
    return DATA.cards.filter(function (c) { return c.p === part && (group == null || c.g === group); });
  }
  function groupsOf(part) {
    var out = [];
    DATA.cards.forEach(function (c) {
      if (c.p !== part) return;
      var g = out.filter(function (x) { return x.name === c.g; })[0];
      if (!g) { g = { name: c.g, n: 0, done: 0 }; out.push(g); }
      g.n++; if (isMarked(c.id)) g.done++;
    });
    return out;
  }

  /* ---------------- P3 万能思路（八本账） ---------------- */
  var CNM = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨'];
  var SHORT = { '压': '压力', '钱': '金钱', '便': '方便', '健': '健康', '成': '成长', '社': '社交', '规': '规则', '文': '文化' };
  function sName(c) { return SHORT[c] || c; }
  function cardOf(id) {
    if (!DATA) return null;
    for (var i = 0; i < DATA.cards.length; i++) if (DATA.cards[i].id === id) return DATA.cards[i];
    return null;
  }
  async function ensureUniv() {
    if (UNIV) return true;
    try {
      var r = await fetch('universal.json?t=' + Date.now());
      if (!r.ok) throw new Error(r.status);
      UNIV = await r.json();
      return true;
    } catch (e) {
      toast('万能思路没加载上，检查网络再试');
      return false;
    }
  }
  function wireQids(backFn) {
    $$('[data-card]').forEach(function (b) {
      b.onclick = function (e) {
        if (e && e.stopPropagation) e.stopPropagation();
        openCardFrom(b.getAttribute('data-card'), backFn);
      };
    });
  }
  function openCardFrom(id, backFn) {
    stopSpeak();
    EDIT = null; LAST_TA = null;
    var list = DATA.cards.filter(function (c) { return c.p === 'P3'; });
    var k = -1;
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) { k = i; break; } }
    if (k < 0) { toast('找不到这张卡'); return; }
    CUR = { part: 'P3', group: null, k: k, list: list, card: list[k], backFn: backFn || null };
    renderCard(false);
  }

  function renderUniversal() {
    stopSpeak();
    var ts = UNIV.themes;
    var rows = ts.map(function (t, i) {
      var p = t.name.split(' - ');
      var sep = i === 6 ? '<div class="spu-sec-t">两条补充（你的题库专门补的）</div>' : '';
      return sep + '<button class="sp-blk spu-tb" data-theme="' + i + '">' +
        '<div class="spu-no">' + t.no + '</div>' +
        '<div class="sp-blk-main"><div class="sp-blk-t">' + esc(p[0]) + '<span class="spu-tag">' + esc(t.tag) + '</span></div>' +
        '<div class="sp-blk-s">' + esc(t.one) + '</div></div>' +
        '<div class="spu-side"><b>' + t.primary.length + '</b> 题主用<br><span>' + t.expr.length + ' 张表达卡</span></div></button>';
    }).join('');
    appEl().innerHTML = top('万能思路', ts.length + ' 条') +
      '<div class="spu-lead">' + esc(UNIV.lead) + '</div>' +
      '<div class="sp-intro">' + esc(UNIV.source) + '</div>' +
      rows +
      '<button class="sp-blk" id="spuGuide"><div class="sp-blk-main"><div class="sp-blk-t">先理清：怎么套进任何一道题</div>' +
      '<div class="sp-blk-s">主 + 搭 + 例 + 收 · 三种问法 · 题干信号表 · 段首骨架</div></div><div class="sp-blk-r">›</div></button>' +
      '<button class="sp-blk" id="spuMap"><div class="sp-blk-main"><div class="sp-blk-t">' + UNIV.map.length + ' 题：主思路 / 搭思路对照</div>' +
      '<div class="sp-blk-s">每道题先走哪本账、拿哪本搭 · 可按思路筛</div></div><div class="sp-blk-r">' + UNIV.map.length + '</div></button>' +
      '<div class="sp-tip">表达卡 = 中文提示 + 1 句主句 + 最多 3 个换词；点题号可回原卡看整段示范。</div>';
    bindBack(renderHub);
    $$('[data-theme]').forEach(function (b) {
      b.onclick = function () { renderTheme(+b.getAttribute('data-theme')); };
    });
    document.getElementById('spuGuide').onclick = renderGuide;
    document.getElementById('spuMap').onclick = function () { UM_FILTER = ''; renderMap(); };
  }

  function renderGuide() {
    stopSpeak();
    var g = UNIV.guide;
    var how = g.how.map(function (x, i) {
      return '<div class="spu-grow"><span class="spu-gn">' + (i + 1) + '</span><div><b>' + esc(x[0]) + '</b>：' + esc(x[1]) + '</div></div>';
    }).join('');
    var ask = g.ask.map(function (x) {
      return '<div class="spu-card"><div class="spu-ct">' + esc(x[0]) + '<span>' + esc(x[1]) + '</span></div>' +
        '<div class="spu-cb">' + esc(x[2]) + '</div></div>';
    }).join('');
    var sig = g.signals.map(function (x) {
      return '<div class="spu-sig"><div class="spu-sig1">' + esc(x[0]) + '</div><div class="spu-sig2">→ ' + esc(x[1]) + '</div></div>';
    }).join('');
    var roles = g.roles.map(function (x, i) {
      return (i ? '<span class="spu-farr">→</span>' : '') + '<span class="spu-fstep">' + esc(x) + '</span>';
    }).join('');
    var egs = g.roleEg.map(function (x) {
      return '<button class="spu-qid" data-card="' + esc(x[0]) + '">' + esc(x[0]) + '<i>' + esc(x[1]) + '</i></button>';
    }).join('');
    var skel = g.skel.map(function (x) {
      var ws = x[1].map(function (w) { return '<span class="spu-kw">' + esc(w) + '</span>'; }).join('');
      return '<div class="spu-k"><span class="spu-kl">' + esc(x[0]) + '</span><span class="spu-kv">' + ws + '</span></div>';
    }).join('');
    var memo = g.memorize.map(function (x, i) {
      return '<div class="spu-grow"><span class="spu-gn">' + (i + 1) + '</span><div>' + esc(x) + '</div></div>';
    }).join('');
    appEl().innerHTML = top('怎么套进任何一道题', '8 条') +
      '<div class="spu-lead">' + esc(UNIV.lead) + '</div>' +
      '<div class="sp-sec"><div class="spu-h">' + esc(g.howTitle) + '</div><div class="spu-box">' + how + '</div></div>' +
      '<div class="sp-sec"><div class="spu-h">三种问法</div>' + ask + '</div>' +
      '<div class="sp-sec"><div class="spu-h">题干信号 → 先想哪条</div><div class="spu-box">' + sig + '</div></div>' +
      '<div class="sp-sec"><div class="spu-h">' + esc(g.rolesTitle) + '</div><div class="spu-box"><div class="spu-roles">' + roles + '</div>' +
      '<div class="spu-egs">' + egs + '</div></div></div>' +
      '<div class="sp-sec"><div class="spu-h">卡里现成的段首骨架</div><div class="spu-box">' + skel + '</div></div>' +
      '<div class="sp-sec"><div class="spu-h">怎么背（别背整篇）</div><div class="spu-box">' + memo + '</div></div>' +
      '<div class="sp-tip">依据 P3 ' + UNIV.map.length + ' 题示范整理；题号可点进原卡看整段。</div>';
    bindBack(renderUniversal);
    wireQids(renderGuide);
  }

  function renderTheme(i) {
    stopSpeak();
    var t = UNIV.themes[i];
    if (!t) return renderUniversal();
    var back = function () { renderTheme(i); };
    var p = t.name.split(' - ');
    var flow = t.chain.map(function (s, j) {
      return (j ? '<span class="spu-farr">→</span>' : '') + '<span class="spu-fstep">' + esc(s) + '</span>';
    }).join('');
    var expr = t.expr.map(function (cl, k) {
      var main = '<div class="spu-main">' + esc(cl.main.t) +
        ' <button class="spu-qid" data-card="' + esc(cl.main.q) + '">' + esc(cl.main.q) + '</button></div>';
      var alt = (cl.alt && cl.alt.length) ? '<div class="spu-alts"><span class="spu-albl">换词</span>' +
        cl.alt.map(function (a) {
          return '<span class="spu-alt">' + esc(a.t) +
            ' <button class="spu-qid" data-card="' + esc(a.q) + '">' + esc(a.q) + '</button></span>';
        }).join('') + '</div>' : '';
      return '<div class="spu-expr"><div class="spu-elbl"><span class="spu-enum">' + CNM[k] + '</span>' + esc(cl.label) + '</div>' +
        '<div class="spu-ecn">' + esc(cl.cn) + '</div>' + main + alt + '</div>';
    }).join('');
    function chips(ids) {
      return ids.map(function (id) {
        var c = cardOf(id);
        return '<button class="spu-qid" data-card="' + esc(id) + '">' + esc(id) +
          (c ? '<i>' + esc(c.topic) + '</i>' : '') + '</button>';
      }).join('');
    }
    var sec = (t.secondary && t.secondary.length) ?
      '<div class="sp-sec"><div class="spu-h">可以搭着用（' + t.secondary.length + ' 题）</div><div class="spu-ids">' + chips(t.secondary) + '</div></div>' : '';
    appEl().innerHTML = top(p[0], t.primary.length + ' 题主用') +
      '<div class="sp-meta"><span class="sp-chip">Part 3</span><span class="sp-chip">' + esc(t.label) + '</span>' +
      '<span class="sp-chip">' + esc(t.tag) + '</span>' + (p[1] ? '<span class="sp-chip">' + esc(p[1]) + '</span>' : '') + '</div>' +
      '<div class="spu-when"><b>什么时候想到它</b>' + esc(t.when) + '</div>' +
      '<div class="sp-sec"><div class="spu-h">逻辑主线</div><div class="spu-box spu-flow">' + flow + '</div></div>' +
      '<div class="sp-sec"><div class="spu-h">The logical line (Key words)</div><div class="spu-box spu-en">' + esc(t.en) + '</div></div>' +
      '<div class="sp-sec"><div class="spu-h">可搬表达 · 中文提示 + 1 句主句 + 换词</div>' + expr + '</div>' +
      '<div class="sp-sec"><div class="spu-h">主用题目（' + t.primary.length + ' 题）· 点题号回原卡</div><div class="spu-ids">' + chips(t.primary) + '</div></div>' +
      sec +
      '<div class="sp-sec"><div class="spu-h">开口模板 · 把 X 和例子换掉就能说</div><div class="spu-tpl">' + esc(t.tpl) + '</div>' +
      '<div class="sp-tip">不是原卡引用，考场自己拼。</div></div>' +
      '<div class="sp-nav spu-nav2">' +
      '<button class="sp-navbtn" id="spuPrev"' + (i <= 0 ? ' disabled' : '') + '>‹ 上一条思路</button>' +
      '<button class="sp-navbtn" id="spuNext"' + (i >= UNIV.themes.length - 1 ? ' disabled' : '') + '>下一条思路 ›</button></div>';
    bindBack(renderUniversal);
    wireQids(back);
    document.getElementById('spuPrev').onclick = function () { if (i > 0) renderTheme(i - 1); };
    document.getElementById('spuNext').onclick = function () { if (i < UNIV.themes.length - 1) renderTheme(i + 1); };
  }

  function renderMap() {
    stopSpeak();
    var all = UNIV.map;
    var fbar = '<button class="spu-fchip' + (!UM_FILTER ? ' on' : '') + '" data-f="">全部 ' + all.length + '</button>' +
      UNIV.themes.map(function (t) {
        var n = all.filter(function (x) { return x.m === t.code; }).length;
        return '<button class="spu-fchip' + (UM_FILTER === t.code ? ' on' : '') + '" data-f="' + esc(t.code) + '">' +
          sName(t.code) + ' ' + n + '</button>';
      }).join('');
    var list = all.filter(function (x) { return !UM_FILTER || x.m === UM_FILTER; });
    var rows = list.map(function (x) {
      return '<button class="spu-mrow" data-card="' + esc(x.id) + '">' +
        '<div class="spu-mtop"><span class="spu-mid">' + esc(x.id) + '</span>' +
        '<span class="spu-mtag">主 ' + esc(sName(x.m)) + (x.s ? ' · 搭 ' + esc(sName(x.s)) : '') + '</span></div>' +
        '<div class="spu-mq">' + esc(x.q) + '</div></button>';
    }).join('');
    appEl().innerHTML = top('主思路 / 搭思路对照', list.length + ' 题') +
      '<div class="sp-intro">主 = 第一反应先走的账；搭 = 第二层或转折。点任一题回原卡看示范。</div>' +
      '<div class="spu-fbar">' + fbar + '</div>' + rows;
    bindBack(renderUniversal);
    $$('[data-f]').forEach(function (b) {
      b.onclick = function () { UM_FILTER = b.getAttribute('data-f'); renderMap(); };
    });
    wireQids(renderMap);
  }

  /* ---------------- P3 母题串题（五条串题线） ---------------- */
  async function ensureMotif() {
    if (MOTIF) return true;
    try {
      var r = await fetch('motifs.json?t=' + Date.now());
      if (!r.ok) throw new Error(r.status);
      MOTIF = await r.json();
      return true;
    } catch (e) {
      toast('母题串题没加载上，检查网络再试');
      return false;
    }
  }
  function accNames(codes) {
    return (codes || []).map(function (c) { return SHORT[c] || c; }).join('、');
  }
  function renderMotifs() {
    stopSpeak();
    var ms = MOTIF.motifs;
    var how = MOTIF.how.map(function (x, i) {
      return '<div class="spu-grow"><span class="spu-gn">' + (i + 1) + '</span><div><b>' + esc(x.k) + '</b>：' + esc(x.v) + '</div></div>';
    }).join('');
    var rows = ms.map(function (m, i) {
      return '<button class="sp-blk spu-tb" data-motif="' + i + '">' +
        '<div class="spu-no">' + esc(m.no.replace('母题', '')) + '</div>' +
        '<div class="sp-blk-main"><div class="sp-blk-t">' + esc(m.name) + '</div>' +
        '<div class="sp-blk-s">串：' + esc(m.sub) + '</div></div>' +
        '<div class="spu-side"><b>' + m.n + '</b> 题<br><span>' + m.groups.length + ' 组</span></div></button>';
    }).join('');
    appEl().innerHTML = top('P3 母题串题', ms.length + ' 条') +
      '<div class="spu-lead">' + esc(MOTIF.lead) + '</div>' +
      '<div class="spu-box" style="margin-bottom:12px">' + how + '</div>' +
      rows +
      '<div class="sp-tip">' + esc(MOTIF.source) + '</div>';
    bindBack(renderHub);
    $$('[data-motif]').forEach(function (b) {
      b.onclick = function () { renderMotif(+b.getAttribute('data-motif')); };
    });
  }
  function renderMotif(i) {
    stopSpeak();
    var m = MOTIF.motifs[i];
    if (!m) return renderMotifs();
    var back = function () { renderMotif(i); };
    var logic = m.logic.map(function (x) {
      return '<div class="spu-k"><span class="spu-kl">' + esc(x.k) + '</span><span class="spu-kv">' + esc(x.v) + '</span></div>';
    }).join('');
    var groups = m.groups.map(function (g) {
      var items = g.items.map(function (it) {
        return '<div class="sp-mot-q"><span class="spu-mid">' + esc(it.no) + '</span><span class="sp-mot-cn">' + esc(it.cn) + '</span>' +
          (it.card ? '<button class="spu-qid" data-card="' + esc(it.card) + '">' + esc(it.card) + '</button>' : '') + '</div>';
      }).join('');
      return '<div class="spu-expr"><div class="spu-elbl">' + esc(g.topic) + '<span class="spu-tag">' + esc(g.qs) + '</span></div>' +
        '<div class="sp-mot-its">' + items + '</div></div>';
    }).join('');
    var sents = m.sentences.map(function (s) {
      return '<div class="spu-expr"><div class="spu-main">' + fmt(s.en) + '</div>' +
        '<div class="spu-ecn sp-mot-scn">' + esc(s.cn) + '</div></div>';
    }).join('');
    var answers = (m.answers && m.answers.length) ? ('<div class="sp-sec"><div class="spu-h">母题示范（' + m.answers.length + ' 题）· 短句版 P-R-E-C</div>' +
      m.answers.map(function (a) {
        return '<div class="spu-expr sp-mot-ans"><div class="spu-elbl">' + esc(a.no) + '<span class="spu-tag">' + esc(a.zh) + '</span>' +
          (a.card ? '<button class="spu-qid" data-card="' + esc(a.card) + '">' + esc(a.card) + '</button>' : '') + '</div>' +
          '<div class="spu-ecn">' + esc(a.q) + '</div>' +
          '<div class="spu-main">' + fmt(a.text) + '</div></div>';
      }).join('') +
      '<div class="sp-tip">短句版示范：观点 → 理由 → 展开 → 收尾；点 P3 号回原卡听示范。</div></div>') : '';
    appEl().innerHTML = top(m.no + ' · ' + m.name, '串 ' + m.n + ' 题') +
      '<div class="sp-meta"><span class="sp-chip">' + esc(m.sub) + '</span>' +
      (m.acc && m.acc.length ? '<span class="sp-chip">对应万能思路：' + esc(accNames(m.acc)) + '</span>' : '') + '</div>' +
      '<div class="spu-when"><b>核心一句</b>' + esc(m.core) + '</div>' +
      '<div class="sp-sec"><div class="spu-h">共用逻辑 · 整组题都能用</div><div class="spu-box">' + logic + '</div></div>' +
      '<div class="sp-sec"><div class="spu-h">对应题目（' + m.groups.length + ' 组 · ' + m.n + ' 题）· 带 P3 号的可点回原卡</div>' + groups + '</div>' +
      '<div class="sp-sec"><div class="spu-h">万能短句（' + m.sentences.length + ' 句）· 换关键词就能用</div>' + sents + '</div>' +
      answers +
      '<div class="sp-nav spu-nav2">' +
      '<button class="sp-navbtn" id="motPrev"' + (i <= 0 ? ' disabled' : '') + '>‹ 上一条母题</button>' +
      '<button class="sp-navbtn" id="motNext"' + (i >= MOTIF.motifs.length - 1 ? ' disabled' : '') + '>下一条母题 ›</button></div>';
    bindBack(renderMotifs);
    wireQids(back);
    document.getElementById('motPrev').onclick = function () { if (i > 0) renderMotif(i - 1); };
    document.getElementById('motNext').onclick = function () { if (i < MOTIF.motifs.length - 1) renderMotif(i + 1); };
  }

  /* ---------------- chrome ---------------- */
  function top(title, right) {
    return '<div class="sp-top">' +
      '<button class="sp-back" id="spback" aria-label="返回">‹</button>' +
      '<div class="sp-title">' + esc(title) + '</div>' +
      (right ? '<div class="sp-count">' + esc(right) + '</div>' : '') +
      '</div>';
  }

  /* ---------------- hub ---------------- */
  async function open(hash) {
    load();
    EDIT = null; LAST_TA = null;
    var ok = await ensureData();
    if (!ok) return;
    var hs = String(hash || '');
    if (hs.indexOf('motif') >= 0) {
      if (!(await ensureMotif())) return;
      var mm = hs.match(/motif\/(\d+)/);
      if (mm && MOTIF.motifs[+mm[1]]) { renderMotif(+mm[1]); return; }
      renderMotifs(); return;
    }
    if (hs.indexOf('universal') >= 0) {
      if (!(await ensureUniv())) return;
      var um = hs.match(/universal\/(\d+)/);
      if (um && UNIV.themes[+um[1]]) { renderTheme(+um[1]); return; }
      if (/universal\/map/.test(hs)) { UM_FILTER = ''; renderMap(); return; }
      if (/universal\/guide/.test(hs)) { renderGuide(); return; }
      renderUniversal(); return;
    }
    var m = hs.match(/P[123]-\d+/);
    if (m) {
      for (var i = 0; i < DATA.cards.length; i++) {
        if (DATA.cards[i].id === m[0]) { openLinear(m[0]); return; }
      }
    }
    var g = hs.match(/P([123])\/(\d+)/);
    if (g) {
      var gs = groupsOf('P' + g[1]);
      if (gs[+g[2]]) { renderList('P' + g[1], gs[+g[2]].name); return; }
    }
    var p = hs.match(/P([123])/);
    if (p) { renderGroups('P' + p[1]); return; }
    renderHub();
  }

  function renderHub() {
    stopSpeak();
    var parts = (DATA.parts || []).map(function (p) {
      var name = p.id === 'P1' ? 'Part 1' : (p.id === 'P2' ? 'Part 2' : 'Part 3');
      var list = cardsOf(p.id);
      var done = list.filter(function (c) { return isMarked(c.id); }).length;
      var gs = groupsOf(p.id).length;
      return '<button class="sp-blk" data-part="' + esc(p.id) + '">' +
        '<div class="sp-blk-main"><div class="sp-blk-t">' + name + '</div>' +
        '<div class="sp-blk-s">' + gs + ' 组 · ' + list.length + ' 张' + (done ? ' · 已背 ' + done : '') + '</div></div>' +
        '<div class="sp-blk-r ' + (done >= list.length ? 'done' : '') + '">' + (done >= list.length ? '✓' : '›') + '</div></button>';
    }).join('');

    appEl().innerHTML = top('口语冲刺', TOTAL + ' 张') +
      '<div class="sp-intro">每张卡只看五样：题目、主题、回答逻辑链、纠错、分段示范。示范里彩色是重点表达，下划线是能搬到别的题的过渡模板句，前面的小标签是这段在回答里干什么。</div>' +
      parts +
      '<button class="sp-blk" id="spAll"><div class="sp-blk-main"><div class="sp-blk-t">全部卡片</div>' +
      '<div class="sp-blk-s">按 P1 → P2 → P3 顺序过一遍</div></div><div class="sp-blk-r">' + TOTAL + '</div></button>' +
      '<div class="spu-sec-t">P3 工具</div>' +
      '<button class="sp-blk" id="spUniv"><div class="sp-blk-main"><div class="sp-blk-t">万能思路 · 八本账</div>' +
      '<div class="sp-blk-s">110 题按 8 条思路归位 · 表达卡 + 主 / 搭对照</div></div><div class="sp-blk-r">›</div></button>' +
      '<button class="sp-blk" id="spMotif"><div class="sp-blk-main"><div class="sp-blk-t">母题串题 · 五条串题线</div>' +
      '<div class="sp-blk-s">礼物 / 家庭朋友 / 聚会 / 技能 / 决定 / 嘈杂地 · 共用逻辑 + 万能短句</div></div><div class="sp-blk-r">›</div></button>' +
      '<div class="sp-tip">已背 ' + markedCount() + ' / ' + TOTAL + '。进度只存在这台设备，不占背单词配额。</div>';

    bindBack(function () { if (window.__ieltsHome) window.__ieltsHome(); });
    $$('[data-part]').forEach(function (b) {
      b.onclick = function () { renderGroups(b.getAttribute('data-part')); };
    });
    document.getElementById('spAll').onclick = function () { openLinear(DATA.cards[0].id); };
    document.getElementById('spUniv').onclick = async function () {
      if (await ensureUniv()) renderUniversal();
    };
    document.getElementById('spMotif').onclick = async function () {
      if (await ensureMotif()) renderMotifs();
    };
  }

  /* ---------------- groups ---------------- */
  function renderGroups(part) {
    stopSpeak();
    var name = part === 'P1' ? 'Part 1' : (part === 'P2' ? 'Part 2' : 'Part 3');
    var gs = groupsOf(part);
    var rows = gs.map(function (g, i) {
      return '<button class="sp-blk" data-g="' + i + '">' +
        '<div class="sp-blk-main"><div class="sp-blk-t">' + esc(g.name) + '</div>' +
        '<div class="sp-blk-s">' + g.n + ' 张' + (g.done ? ' · 已背 ' + g.done : '') + '</div></div>' +
        '<div class="sp-blk-r ' + (g.done >= g.n ? 'done' : '') + '">' + (g.done >= g.n ? '✓' : g.done + '/' + g.n) + '</div></button>';
    }).join('');
    appEl().innerHTML = top(name, gs.length + ' 组') + rows;
    bindBack(renderHub);
    $$('[data-g]').forEach(function (b) {
      b.onclick = function () {
        var g = gs[+b.getAttribute('data-g')];
        renderList(part, g.name);
      };
    });
  }

  /* ---------------- list ---------------- */
  function renderList(part, group) {
    stopSpeak();
    var list = cardsOf(part, group);
    var rows = list.map(function (c, i) {
      return '<button class="sp-row" data-i="' + i + '">' +
        '<div class="sp-row-q">' + esc(c.q) + '</div>' +
        '<div class="sp-row-s"><span class="sp-mini">' + esc(c.topic) + '</span>' +
        (c.old ? '<span class="sp-mini old">旧版</span>' : '') +
        (isMarked(c.id) ? '<span class="sp-mini ok">已背</span>' : '') + '</div></button>';
    }).join('');
    appEl().innerHTML = top(group, list.length + ' 张') + rows;
    bindBack(function () { renderGroups(part); });
    $$('[data-i]').forEach(function (b) {
      b.onclick = function () { openIn(part, group, +b.getAttribute('data-i')); };
    });
  }

  /* ---------------- card ---------------- */
  function openIn(part, group, k) {
    stopSpeak();
    EDIT = null; LAST_TA = null;
    var list = cardsOf(part, group);
    if (k < 0 || k >= list.length) return;
    CUR = { part: part, group: group, k: k, list: list, card: list[k] };
    renderCard(false);
  }

  function openLinear(id) {
    stopSpeak();
    EDIT = null; LAST_TA = null;
    var list = DATA.cards;
    var k = 0;
    for (var i = 0; i < list.length; i++) { if (list[i].id === id) { k = i; break; } }
    CUR = { part: null, group: null, k: k, list: list, card: list[k] };
    renderCard(false);
  }

  function renderCard(masked) {
    var c = CUR.card, list = CUR.list, k = CUR.k;
    if (EDIT) masked = false;
    var chain = (c.chain || []).map(function (n, i) {
      return '<span class="sp-step"><b>' + esc(roleTag(n.r)) + '</b>' +
        (n.c ? '<em>' + esc(n.c) + '</em>' : '') + '</span>';
    }).join('<span class="sp-arr">→</span>');

    var corr = (c.corr || []).map(function (x) {
      var main;
      if (x.f && x.t) {
        main = '<span class="sp-bad">' + esc(x.f) + '</span><span class="sp-arr">→</span><span class="sp-ok">' + esc(x.t) + '</span>';
      } else if (x.t) {
        main = '<span class="sp-ok">' + esc(x.t) + '</span>';
      } else {
        main = '<span class="sp-bad">' + esc(x.f) + '</span>';
      }
      return '<div class="sp-ci"><div class="sp-cmain">' + main + '</div>' +
        (x.w ? '<div class="sp-cw">' + esc(x.w) + '</div>' : '') + '</div>';
    }).join('');

    var edited = hasEdit(c);
    var segsData = EDIT ? EDIT.segs : cardSegs(c);
    var demoHtml, navHtml = '';

    if (EDIT) {
      var edSegs = EDIT.segs.map(function (s, i) {
        return '<div class="sp-edseg"><div class="sp-role">' + esc(roleTag(s.r)) + '</div>' +
          '<textarea class="sp-ta" data-i="' + i + '" rows="2" spellcheck="false" autocomplete="off" autocapitalize="sentences">' + esc(s.t) + '</textarea></div>';
      }).join('');
      demoHtml = '<div class="sp-sec"><div class="sp-k sp-krow">示范 · 编辑中' +
        '<span class="sp-tools"><button class="sp-eye" id="spCancel2" type="button">取消</button></span></div>' +
        '<div class="sp-editor" id="spEditor">' +
        '<div class="sp-edbar"><span class="sp-edhint">先在下面选中文字，再点：</span>' +
        '<button class="sp-chipbtn" id="spHl" type="button">重点</button>' +
        '<button class="sp-chipbtn" id="spTpl" type="button">模板</button>' +
        '<button class="sp-chipbtn" id="spClr" type="button">清除</button></div>' +
        '<div class="sp-edsegs">' + edSegs + '</div>' +
        '<div class="sp-eda">' +
        '<button class="sp-btn2 primary" id="spSave" type="button">保存修改</button>' +
        '<button class="sp-btn2" id="spCancel" type="button">取消</button>' +
        (edited ? '<button class="sp-btn2 danger" id="spReset" type="button">恢复原版</button>' : '') +
        '</div>' +
        '<div class="sp-tip">**文字** = 重点表达（橙色加粗）；__文字__ = 模板句（下划线）；按回车换行，保存后会保留段落。只改这台设备上的示范。</div>' +
        '</div></div>';
    } else {
      var segs = segsData.map(function (s) {
        return '<div class="sp-seg"><div class="sp-role">' + esc(roleTag(s.r)) + '</div>' +
          '<div class="sp-txt">' + fmt(s.t) + '</div></div>';
      }).join('');
      demoHtml = '<div class="sp-sec"><div class="sp-k sp-krow">示范' + (edited ? ' · 已编辑' : '') +
        '<span class="sp-tools">' +
        '<button class="sp-eye" id="spMask">' + (masked ? '显示示范' : '遮住示范') + '</button>' +
        '<button class="sp-eye" id="spPlay">▶ 听</button>' +
        '<button class="sp-eye" id="spEdit">✎ 编辑</button>' +
        '</span></div>' +
        '<div class="sp-demo' + (masked ? ' masked' : '') + '" id="spDemo">' + segs + '</div>' +
        (masked ? '<div class="sp-masktip">先照逻辑链自己说一遍，再点这里看示范</div>' : '') + '</div>';
      navHtml = '<div class="sp-nav">' +
        '<button class="sp-navbtn" id="spPrev"' + (k <= 0 ? ' disabled' : '') + '>‹ 上一题</button>' +
        '<button class="sp-navbtn mark' + (isMarked(c.id) ? ' on' : '') + '" id="spMark">' + (isMarked(c.id) ? '✓ 已背' : '标为已背') + '</button>' +
        '<button class="sp-navbtn" id="spNext"' + (k >= list.length - 1 ? ' disabled' : '') + '>下一题 ›</button>' +
      '</div>';
    }

    appEl().innerHTML =
      top(c.id, (k + 1) + ' / ' + list.length) +
      '<div class="sp-q">' + esc(c.q) + '</div>' +
      '<div class="sp-zh">' + esc(c.zh) + '</div>' +
      '<div class="sp-meta"><span class="sp-chip">' + esc(c.p === 'P1' ? 'Part 1' : (c.p === 'P2' ? 'Part 2' : 'Part 3')) + '</span>' +
        '<span class="sp-chip">' + esc(c.topic) + '</span>' +
        (c.old ? '<span class="sp-chip old">旧版</span>' : '') +
        (isMarked(c.id) ? '<span class="sp-chip ok">已背 ✓</span>' : '') + '</div>' +

      '<div class="sp-sec"><div class="sp-k">回答逻辑链</div><div class="sp-chain">' + chain + '</div></div>' +

      '<div class="sp-sec"><div class="sp-k">纠错 · ' + (c.corr || []).length + ' 处</div>' +
        '<div class="sp-corr">' + corr + '</div></div>' +

      demoHtml + navHtml;

    bindBack(function () {
      if (EDIT) {
        if (window.confirm && !window.confirm('放弃正在编辑的内容？')) return;
        EDIT = null; LAST_TA = null;
      }
      if (CUR.backFn) { var fn = CUR.backFn; CUR.backFn = null; fn(); return; }
      if (CUR.group != null) renderList(CUR.part, CUR.group);
      else renderHub();
    });

    if (EDIT) {
      LAST_TA = null;
      $$('.sp-ta').forEach(function (ta) {
        var i = +ta.getAttribute('data-i');
        ta.addEventListener('input', function () {
          EDIT.segs[i].t = ta.value;
          growTA(ta);
        });
        ['focus', 'click', 'keyup', 'select', 'touchend'].forEach(function (ev) {
          ta.addEventListener(ev, function () { LAST_TA = ta; });
        });
        growTA(ta);
      });
      document.getElementById('spHl').onclick = function () { wrapSel(LAST_TA, '**'); };
      document.getElementById('spTpl').onclick = function () { wrapSel(LAST_TA, '__'); };
      document.getElementById('spClr').onclick = function () { clearSel(LAST_TA); };
      document.getElementById('spSave').onclick = saveEdit;
      document.getElementById('spCancel').onclick = function () { EDIT = null; LAST_TA = null; renderCard(false); };
      var c2 = document.getElementById('spCancel2');
      if (c2) c2.onclick = function () { EDIT = null; LAST_TA = null; renderCard(false); };
      var rst = document.getElementById('spReset');
      if (rst) rst.onclick = resetEdit;
      return;
    }

    var prev = document.getElementById('spPrev'), next = document.getElementById('spNext');
    prev.onclick = function () { if (CUR.k > 0) step(-1); };
    next.onclick = function () { if (CUR.k < CUR.list.length - 1) step(1); };
    document.getElementById('spMark').onclick = function () {
      var id = CUR.card.id;
      if (isMarked(id)) delete ST.mark[id]; else ST.mark[id] = 1;
      save();
      renderCard(masked);
    };
    document.getElementById('spMask').onclick = function () { renderCard(!masked); };
    document.getElementById('spPlay').onclick = playDemo;
    document.getElementById('spEdit').onclick = function () {
      EDIT = { segs: cardSegs(c).map(function (s) { return { r: s.r, t: String(s.t) }; }) };
      LAST_TA = null;
      renderCard(false);
    };
    if (masked) {
      document.getElementById('spDemo').onclick = function () { renderCard(false); };
    }
  }

  function step(d) {
    stopSpeak();
    EDIT = null; LAST_TA = null;
    var k = CUR.k + d;
    if (k < 0 || k >= CUR.list.length) return;
    CUR.k = k; CUR.card = CUR.list[k];
    renderCard(false);
  }

  function playDemo() {
    var b = document.getElementById('spPlay');
    if (PLAYING) { stopSpeak(); PLAYING = false; return; }
    var text = cardSegs(CUR.card).map(function (s) { return plain(s.t); }).join(' ');
    PLAYING = true;
    if (b) { b.textContent = '■ 停'; b.classList.add('on'); }
    function end() {
      PLAYING = false;
      var bb = document.getElementById('spPlay');
      if (bb) { bb.textContent = '▶ 听'; bb.classList.remove('on'); }
    }
    if (window.TTS) {
      window.TTS.speak(text, { id: CUR.card.id, onEnd: end });
      var cfg = window.TTS.getConfig();
      toast('正在播放' + (cfg.voice === 'uk' ? '英式' : '美式') + '神经语音 · 设置里可切换');
    } else {
      try {
        speechSynthesis.cancel();
        var u = new SpeechSynthesisUtterance(text);
        u.lang = 'en-US'; u.rate = 0.92; u.onend = end;
        speechSynthesis.speak(u);
      } catch (e) { end(); toast('这台设备不支持朗读'); }
    }
  }

  function bindBack(fn) {
    var b = document.getElementById('spback');
    if (b) b.onclick = fn;
  }

  /* ---------------- summary ---------------- */
  function summaryText() {
    load();
    var n = markedCount();
    return '200 张 · 已背 ' + n;
  }

  /* ---------------- css ---------------- */
  function injectCSS() {
    if (document.getElementById('sp-style')) return;
    var css = [
      '.sp-top{display:flex;align-items:center;gap:8px;padding:2px 0 10px}',
      '.sp-back{background:none;border:0;color:var(--dim);font-size:26px;line-height:1;padding:0 6px 0 0;font-family:inherit}',
      '.sp-title{font-size:16px;font-weight:600;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.sp-count{font-size:12px;color:var(--dim);font-variant-numeric:tabular-nums}',
      '.sp-intro{font-size:12px;color:var(--dim);line-height:1.7;margin:2px 0 14px}',
      '.sp-blk{width:100%;display:flex;align-items:center;gap:12px;background:var(--card);border:1px solid var(--line);border-radius:16px;padding:15px 16px;margin-bottom:10px;font-family:inherit;color:var(--fg);text-align:left}',
      '.sp-blk:active{transform:scale(.99)}',
      '.sp-blk-main{flex:1;min-width:0}',
      '.sp-blk-t{font-size:15px;font-weight:600}',
      '.sp-blk-s{font-size:11.5px;color:var(--dim);margin-top:4px}',
      '.sp-blk-r{font-size:12px;color:var(--dim);white-space:nowrap}',
      '.sp-blk-r.done{color:var(--good)}',
      '.sp-tip{font-size:11px;color:var(--dim);line-height:1.7;margin-top:12px}',
      '.sp-row{width:100%;display:block;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:13px 14px;margin-bottom:8px;font-family:inherit;color:var(--fg);text-align:left}',
      '.sp-row:active{transform:scale(.995)}',
      '.sp-row-q{font-size:14.5px;line-height:1.5;font-weight:600}',
      '.sp-row-s{display:flex;flex-wrap:wrap;gap:6px;margin-top:7px}',
      '.sp-mini{font-size:10.5px;color:var(--dim);background:var(--card2);border-radius:999px;padding:2px 8px}',
      '.sp-mini.old{color:var(--meh)} .sp-mini.ok{color:var(--good)}',
      '.sp-q{font-size:21px;line-height:1.45;font-weight:700;letter-spacing:-.01em;margin-top:2px}',
      '.sp-zh{font-size:14px;color:var(--dim);line-height:1.6;margin-top:5px}',
      '.sp-meta{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px}',
      '.sp-chip{font-size:11px;color:var(--dim);background:var(--card);border:1px solid var(--line);border-radius:999px;padding:3px 10px}',
      '.sp-chip.old{color:var(--meh)} .sp-chip.ok{color:var(--good)}',
      '.sp-sec{margin-top:16px}',
      '.sp-k{font-size:11px;color:var(--dim);letter-spacing:.08em;margin-bottom:7px}',
      '.sp-krow{display:flex;align-items:center;justify-content:space-between}',
      '.sp-tools{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px}',
      '.sp-eye{border:1px solid var(--line);background:var(--card2);color:var(--dim);border-radius:999px;padding:4px 10px;font-size:11px;font-family:inherit;letter-spacing:0}',
      '.sp-eye.on{background:var(--accent);border-color:var(--accent);color:#fff}',
      '.sp-chain{display:flex;flex-wrap:wrap;align-items:center;gap:5px 4px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:11px 12px}',
      '.sp-step{display:inline-flex;flex-direction:column;background:var(--card2);border-radius:9px;padding:5px 9px;line-height:1.35}',
      '.sp-step b{font-size:12.5px;font-weight:700;color:var(--fg)}',
      '.sp-step em{font-style:normal;font-size:10.5px;color:var(--accent);margin-top:1px}',
      '.sp-arr{color:var(--dim);font-size:12px;margin:0 1px}',
      '.sp-corr{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:4px 13px}',
      '.sp-ci{padding:9px 0;border-bottom:1px solid var(--line)}',
      '.sp-ci:last-child{border-bottom:0}',
      '.sp-cmain{font-size:14px;line-height:1.65;word-break:break-word}',
      '.sp-cw{font-size:12px;color:var(--dim);line-height:1.6;margin-top:3px}',
      '.sp-bad{color:var(--bad)} .sp-ok{color:var(--good);font-weight:600}',
      '.sp-bad + .sp-arr, .sp-cmain .sp-arr{margin:0 5px;color:var(--dim)}',
      '.sp-demo{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:4px 14px 10px}',
      '.sp-seg{padding:10px 0;border-bottom:1px dashed var(--line)}',
      '.sp-seg:last-child{border-bottom:0}',
      '.sp-role{font-size:10.5px;letter-spacing:.06em;color:var(--accent);font-weight:700;margin-bottom:3px}',
      '.sp-txt{font-size:15px;line-height:1.78;color:var(--fg);word-break:break-word}',
      '.sp-pbr{display:block;height:9px}',
      '.sp-hl{color:#ffb454;font-weight:700}',
      '@media (prefers-color-scheme: light){.sp-hl{color:#b45309}}',
      '.sp-u{text-decoration:underline;text-decoration-color:var(--meh);text-decoration-thickness:1.5px;text-underline-offset:3px}',
      '.sp-demo.masked .sp-txt{filter:blur(7px);opacity:.25;user-select:none}',
      '.sp-demo.masked .sp-seg{cursor:pointer}',
      '.sp-masktip{font-size:11.5px;color:var(--dim);text-align:center;margin-top:8px}',
      '.sp-editor{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 12px 12px}',
      '.sp-edbar{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:8px;position:sticky;top:0;z-index:4;background:var(--card);padding:4px 0}',
      '.sp-edhint{font-size:11px;color:var(--dim);margin-right:2px}',
      '.sp-chipbtn{border:1px solid var(--line);background:var(--card2);color:var(--fg);border-radius:999px;padding:6px 13px;font-size:12.5px;font-weight:600;font-family:inherit}',
      '.sp-chipbtn:active{transform:scale(.96)}',
      '.sp-edseg{padding:8px 0;border-bottom:1px dashed var(--line)}',
      '.sp-edseg:last-child{border-bottom:0}',
      '.sp-ta{display:block;width:100%;box-sizing:border-box;min-height:72px;resize:vertical;border:1px solid var(--line);background:var(--card2);color:var(--fg);border-radius:10px;padding:9px 11px;font-size:16px;line-height:1.65;font-family:inherit}',
      '.sp-ta:focus{outline:none;border-color:var(--accent)}',
      '.sp-eda{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}',
      '.sp-btn2{flex:1;min-width:88px;border:1px solid var(--line);background:var(--card2);color:var(--fg);border-radius:12px;padding:11px 8px;font-size:14px;font-weight:600;font-family:inherit}',
      '.sp-btn2.primary{background:var(--accent);border-color:var(--accent);color:#fff}',
      '.sp-btn2.danger{color:var(--bad)}',
      '.sp-nav{display:grid;grid-template-columns:1fr 1.25fr 1fr;gap:8px;margin:18px 0 4px}',
      '.sp-navbtn{border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:14px;padding:12px 6px;font-size:13px;font-weight:600;font-family:inherit}',
      '.sp-navbtn:disabled{opacity:.35}',
      '.sp-navbtn.mark.on{border-color:var(--good);color:var(--good)}',
      '.sp-done{text-align:center;padding:26px 0 10px}',
      '.sp-done .sp-big{font-size:54px;line-height:1}',
      '.sp-done h2{font-size:21px;margin:10px 0 6px}',
      '.sp-done p{font-size:13px;color:var(--dim);line-height:1.7;margin:8px 0}',
      '.sp-btn{width:100%;margin-top:14px;border:0;border-radius:16px;padding:15px 16px;font-size:15.5px;font-weight:600;background:var(--accent);color:#fff;font-family:inherit}',
      '.spu-sec-t{font-size:11px;color:var(--dim);letter-spacing:.08em;margin:14px 2px 7px}',
      '.spu-tb{align-items:center}',
      '.spu-no{width:24px;height:24px;border-radius:8px;background:var(--card2);border:1px solid var(--line);color:var(--accent);font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;flex:0 0 auto}',
      '.spu-tag{font-size:10px;font-weight:500;color:var(--dim);border:1px solid var(--line);border-radius:999px;padding:1px 7px;margin-left:5px;vertical-align:1px}',
      '.spu-side{font-size:10.5px;color:var(--dim);text-align:right;line-height:1.5;white-space:nowrap}',
      '.spu-side b{color:var(--accent);font-size:13px}',
      '.spu-lead{font-size:13px;line-height:1.7;color:var(--fg);background:var(--card);border:1px solid var(--line);border-left:3px solid var(--accent);border-radius:12px;padding:10px 12px;margin-bottom:12px}',
      '.spu-when{font-size:13px;line-height:1.7;color:var(--fg);background:var(--card);border:1px solid var(--line);border-radius:12px;padding:10px 12px;margin-top:10px}',
      '.spu-when b{display:block;color:var(--accent);font-size:11px;letter-spacing:.06em;margin-bottom:3px}',
      '.spu-h{font-size:11px;color:var(--dim);letter-spacing:.08em;margin-bottom:7px}',
      '.spu-box{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 12px}',
      '.spu-flow{display:flex;flex-direction:column;align-items:stretch;gap:5px;font-size:13px;line-height:1.6}',
      '.spu-fstep{background:var(--card2);border-radius:8px;padding:5px 9px}',
      '.spu-farr{color:var(--accent);font-size:12px;font-weight:700}',
      '.spu-flow .spu-farr{align-self:flex-start;margin-left:14px;transform:rotate(90deg);width:12px;height:12px;display:flex;align-items:center;justify-content:center}',
      '.spu-en{font-size:12.5px;line-height:1.7;color:var(--dim);font-style:italic}',
      '.spu-expr{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:10px 12px;margin-bottom:8px}',
      '.spu-elbl{font-size:13.5px;font-weight:700;color:var(--fg)}',
      '.spu-enum{color:var(--accent);margin-right:5px}',
      '.spu-ecn{font-size:12px;color:var(--dim);line-height:1.6;margin:3px 0 7px}',
      '.spu-main{font-size:14.5px;line-height:1.7;color:var(--fg);padding:8px 10px;background:var(--card2);border-radius:10px}',
      '.spu-alts{margin-top:8px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
      '.spu-albl{font-size:10.5px;color:var(--dim);letter-spacing:.06em;margin-right:2px}',
      '.spu-alt{font-size:12.5px;line-height:1.55;color:var(--dim);background:var(--card2);border:1px dashed var(--line);border-radius:9px;padding:4px 8px}',
      '.spu-qid{border:1px solid var(--line);background:var(--card2);color:var(--accent);border-radius:999px;padding:1px 7px;font-size:10.5px;font-family:inherit;line-height:1.5;white-space:nowrap;vertical-align:1px}',
      '.spu-qid i{font-style:normal;color:var(--dim);margin-left:3px}',
      '.spu-qid:active{transform:scale(.96)}',
      '.spu-ids{display:flex;flex-wrap:wrap;gap:6px}',
      '.spu-ids .spu-qid{padding:4px 9px;font-size:11.5px}',
      '.spu-tpl{background:var(--card);border:1px solid var(--line);border-left:3px dashed var(--accent);border-radius:12px;padding:10px 12px;font-size:13.5px;line-height:1.75;color:var(--fg)}',
      '.spu-grow{display:flex;gap:9px;align-items:flex-start;font-size:13px;line-height:1.7;padding:7px 0;border-bottom:1px dashed var(--line)}',
      '.spu-grow:last-child{border-bottom:0}',
      '.spu-gn{flex:0 0 auto;width:19px;height:19px;border-radius:50%;background:var(--accent);color:#fff;font-size:11px;font-weight:700;display:flex;align-items:center;justify-content:center;margin-top:2px}',
      '.spu-card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:9px 12px;margin-bottom:7px}',
      '.spu-ct{font-size:13px;font-weight:700;color:var(--fg)}',
      '.spu-ct span{font-weight:500;color:var(--dim);font-size:11.5px;margin-left:5px}',
      '.spu-cb{font-size:12.5px;line-height:1.65;color:var(--dim);margin-top:3px}',
      '.spu-sig{padding:7px 0;border-bottom:1px dashed var(--line)}',
      '.spu-sig:last-child{border-bottom:0}',
      '.spu-sig1{font-size:12.5px;color:var(--fg);line-height:1.6}',
      '.spu-sig2{font-size:12px;color:var(--accent);line-height:1.6;margin-top:2px}',
      '.spu-roles{display:flex;flex-wrap:wrap;align-items:center;gap:5px;font-size:12.5px;line-height:1.6}',
      '.spu-egs{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}',
      '.spu-k{display:flex;gap:8px;align-items:flex-start;padding:7px 0;border-bottom:1px dashed var(--line);font-size:12.5px;line-height:1.6}',
      '.spu-k:last-child{border-bottom:0}',
      '.spu-kl{flex:0 0 auto;font-size:11px;font-weight:700;color:var(--accent);background:var(--card2);border-radius:6px;padding:2px 6px;margin-top:1px}',
      '.spu-kv{display:flex;flex-wrap:wrap;gap:4px 5px}',
      '.spu-kw{background:var(--card2);border:1px solid var(--line);border-radius:7px;padding:1px 7px;font-size:12px}',
      '.spu-fbar{display:flex;flex-wrap:wrap;gap:6px;margin:4px 0 12px}',
      '.spu-fchip{border:1px solid var(--line);background:var(--card);color:var(--dim);border-radius:999px;padding:5px 10px;font-size:11.5px;font-family:inherit}',
      '.spu-fchip.on{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:700}',
      '.spu-mrow{width:100%;display:block;background:var(--card);border:1px solid var(--line);border-radius:12px;padding:9px 12px;margin-bottom:6px;text-align:left;font-family:inherit;color:var(--fg)}',
      '.spu-mrow:active{transform:scale(.995)}',
      '.spu-mtop{display:flex;justify-content:space-between;gap:8px;align-items:center}',
      '.spu-mid{font-size:11px;font-weight:700;color:var(--accent);letter-spacing:.03em}',
      '.spu-mtag{font-size:10.5px;color:var(--dim)}',
      '.spu-mq{font-size:13.5px;line-height:1.55;font-weight:600;margin-top:2px}',
      '.spu-nav2{grid-template-columns:1fr 1fr}',
      '.sp-mot-its{margin-top:7px}',
      '.sp-mot-q{display:flex;align-items:baseline;gap:7px;flex-wrap:wrap;font-size:13px;line-height:1.65;padding:4px 0;border-bottom:1px dashed var(--line)}',
      '.sp-mot-q:last-child{border-bottom:0}',
      '.sp-mot-q .spu-mid{flex:0 0 auto;min-width:34px}',
      '.sp-mot-cn{flex:1;min-width:0;color:var(--fg)}',
      '.sp-mot-scn{margin-top:6px;font-size:12.5px;color:var(--dim)}',
      '.spu-expr .spu-elbl .spu-qid{margin-left:6px}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'sp-style';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------------- boot ---------------- */
  injectCSS();
  load();

  window.SPEAKING = {
    start: function (hash) { open(hash); return false; },
    summaryText: summaryText,
    _state: function () { return { ST: ST, DATA: DATA, CUR: CUR }; }
  };
})();
