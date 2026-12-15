/* 雅思复习 · 口语冲刺
   一张卡：题目 / 主题 / 回答逻辑链 / 纠错 / 分段示范。
   示范里彩色 = 重点表达，下划线 = 可搬用的过渡模板句，[标签] = 这段干什么。
   数据在 speaking.json，进度存本机 ielts.speak.v1。 */
(function () {
  'use strict';

  var KEY = 'ielts.speak.v1';
  var TOTAL = 164;
  var DATA = null, ST = null;
  var CUR = null; // { part, group, k, card }
  var EDIT = null; // 正在编辑的示范草稿 [{ r, t }]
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
  function stopSpeak() { try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {} }

  /* ---------------- state ---------------- */
  function load() {
    if (ST) return;
    try { ST = JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { ST = {}; }
    if (!ST.mark) ST.mark = {};
    if (!ST.demo || typeof ST.demo !== 'object') ST.demo = {};
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) { toast('存不进去：检查浏览器存储设置'); }
  }
  function isMarked(id) { return !!ST.mark[id]; }
  function markedCount() { return Object.keys(ST.mark).length; }

  /* ---------------- edited demo ---------------- */
  function cardSegs(c) {
    var e = ST && ST.demo && ST.demo[c.id];
    if (e && e.length && typeof e[0].t === 'string') return e;
    return c.segs || [];
  }
  function hasEdit(id) {
    var e = ST && ST.demo && ST.demo[id];
    return !!(e && e.length);
  }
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
    if (same) delete ST.demo[id]; else ST.demo[id] = segs;
    save();
    EDIT = null; LAST_TA = null;
    renderCard(false);
    toast(same ? '和原版一样，没有保存' : '示范已保存（只存在这台设备）');
  }
  function resetEdit() {
    if (!CUR) return;
    if (window.confirm && !window.confirm('恢复成原来的示范？你改的内容会丢掉。')) return;
    delete ST.demo[CUR.card.id];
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
      '<div class="sp-tip">已背 ' + markedCount() + ' / ' + TOTAL + '。进度只存在这台设备，不占背单词配额。</div>';

    bindBack(function () { if (window.__ieltsHome) window.__ieltsHome(); });
    $$('[data-part]').forEach(function (b) {
      b.onclick = function () { renderGroups(b.getAttribute('data-part')); };
    });
    document.getElementById('spAll').onclick = function () { openLinear(DATA.cards[0].id); };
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

    var edited = hasEdit(c.id);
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
    try { speechSynthesis.cancel(); } catch (e) {}
    var text = cardSegs(CUR.card).map(function (s) { return plain(s.t); }).join(' ');
    try {
      var u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US'; u.rate = 0.92;
      speechSynthesis.speak(u);
    } catch (e) { toast('这台设备不支持朗读'); }
  }

  function bindBack(fn) {
    var b = document.getElementById('spback');
    if (b) b.onclick = fn;
  }

  /* ---------------- summary ---------------- */
  function summaryText() {
    load();
    var n = markedCount();
    return '164 张 · 已背 ' + n;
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
      '.sp-btn{width:100%;margin-top:14px;border:0;border-radius:16px;padding:15px 16px;font-size:15.5px;font-weight:600;background:var(--accent);color:#fff;font-family:inherit}'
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
