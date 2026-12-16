/* 雅思复习 · 阅读速记冲刺
   一篇文章一张卡：场景速记 + 题眼（题干词→原文定位→答案）。
   上色语义：答案词=红(要写到卷面) / 术语英=蓝+中=灰 / TRUE绿 FALSE红 NG灰 / 同义替换箭头=橙。
   数据在 reading.json；进度存本机 ielts.read.v1。 */
(function () {
  'use strict';

  var KEY = 'ielts.read.v1';
  var DATA = null, ST = null;
  var MASK = false;          // 遮住答案自测
  var CAT = '';              // 当前主题筛选
  var CUR = null;            // 当前卡片 index
  var QUICK_TAB = 'eye';     // 速查页签

  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function appEl() { return document.getElementById('app'); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(t._rd);
    t._rd = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  /* ---------------- state ---------------- */
  function load() {
    if (ST) return;
    try { ST = JSON.parse(localStorage.getItem(KEY) || 'null') || {}; } catch (e) { ST = {}; }
    if (!ST.mark || typeof ST.mark !== 'object') ST.mark = {};
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(ST)); } catch (e) {} }
  function isMarked(id) { return !!ST.mark[id]; }
  function mark(id) { ST.mark[id] = ST.mark[id] ? 0 : 1; save(); }
  function markedCount() { return Object.keys(ST.mark).filter(function (k) { return ST.mark[k]; }).length; }

  /* ---------------- render text ---------------- */
  // 把段落文本里的标记上色：[[答案]] / English（中文） / TRUE·FALSE·NG / Q号 / →
  function fmt(t) {
    var h = esc(t || '');
    h = h.replace(/\[\[([^\]]+)\]\]/g, function (_, w) {
      return MASK
        ? '<b class="rd-a rd-mask" data-a="' + esc(w) + '">' + esc(w.replace(/[^\s]/g, '·')) + '</b>'
        : '<b class="rd-a">' + w + '</b>';
    });
    // 术语：英文(可含空格/连字符) + 中文括号（全角或半角）
    h = h.replace(/([A-Za-z][A-Za-z0-9 '\-\u2019.,]*?)\s*[（(]([^（）()]{1,32})[）)]/g,
      '<span class="rd-term">$1</span><span class="rd-cn">（$2）</span>');
    // 判断题答案（长词优先）
    h = h.replace(/\b(NOT GIVEN|TRUE|FALSE|YES|NO)\b/g, function (m) {
      var cls = m === 'TRUE' || m === 'YES' ? 'rd-t' : (m === 'FALSE' || m === 'NO' ? 'rd-f' : 'rd-ng');
      return '<b class="rd-j ' + cls + '">' + m + '</b>';
    });
    h = h.replace(/\b(Q\d+)\b/g, '<span class="rd-q">$1</span>');
    h = h.replace(/→/g, '<span class="rd-ar">→</span>');
    return h;
  }

  /* ---------------- data ---------------- */
  async function ensureData() {
    if (DATA) return true;
    try {
      var r = await fetch('reading.json?t=' + Date.now());
      if (!r.ok) throw new Error(r.status);
      DATA = await r.json();
      return true;
    } catch (e) {
      appEl().innerHTML = '<div class="rd-done"><div class="rd-big">📭</div><h2>阅读速记没加载上</h2>' +
        '<p>确认 reading.json 和本页在同一目录</p><button class="rd-btn" id="rdretry">重试</button></div>';
      var b = document.getElementById('rdretry');
      if (b) b.onclick = function () { DATA = null; open(''); };
      return false;
    }
  }
  function cards(cat) { return DATA.cards.filter(function (c) { return !cat || c.cat === cat; }); }
  function catName(id) {
    var c = (DATA.cats || []).filter(function (x) { return x.id === id; })[0];
    return c ? c.name : id || '未分类';
  }
  function cardById(id) {
    for (var i = 0; i < DATA.cards.length; i++) if (DATA.cards[i].id === id) return i;
    return -1;
  }

  /* ---------------- chrome ---------------- */
  function top(title, right) {
    return '<div class="rd-top"><button class="rd-close" id="rdback">‹</button>' +
      '<div class="rd-top-t">' + esc(title) + '</div>' +
      '<div class="rd-top-r">' + (right || '') + '</div></div>';
  }
  function bindBack(fn) {
    var b = document.getElementById('rdback');
    if (b) b.onclick = fn;
  }

  /* ---------------- hub ---------------- */
  function renderHub() {
    var legend = (DATA.legend || []).map(function (l) {
      var cls = l.c === 'a' ? 'rd-a' : l.c === 'en' ? 'rd-term' : l.c === 'sw' ? 'rd-ar' : 'rd-j rd-' + (l.k === 'tf' ? 't' : l.k);
      return '<span class="rd-lg"><i class="' + cls + '">Aa</i>' + esc(l.label) + '</span>';
    }).join('');
    var catHtml = (DATA.cats || []).map(function (c) {
      var list = cards(c.id);
      var done = list.filter(function (x) { return isMarked(x.id); }).length;
      return '<button class="rd-cat" data-cat="' + c.id + '">' +
        '<div class="rd-cat-h"><span class="rd-cat-n">' + esc(c.name) + '</span><span class="rd-cat-c">' + done + '/' + list.length + '</span></div>' +
        '<div class="rd-cat-d">' + esc(c.desc || '') + '</div></button>';
    }).join('');

    appEl().innerHTML = top('阅读速记冲刺',
      '<button class="rd-mini" id="rdSearchBtn">🔍</button>') +
      '<div class="rd-scroll">' +
      '<div class="rd-lead">' + esc(DATA.source || '') + '</div>' +
      '<div class="rd-stat">共 <b>' + DATA.cards.length + '</b> 篇 · 已背 <b>' + markedCount() + '</b> · 8 类主题</div>' +
      '<div class="rd-searchbox"><input id="rdSearch" class="rd-input" placeholder="搜文章标题 / 主题词，如 moth / 沙漠 / 珍珠" autocomplete="off"></div>' +
      '<div id="rdResults"></div>' +
      '<div class="rd-sec-t">按主题过一遍</div>' +
      '<div class="rd-cats">' + catHtml + '</div>' +
      '<div class="rd-sec-t">三张速查表</div>' +
      '<div class="rd-tools">' +
      '<button class="rd-tool" data-quick="eye"><b>题眼速查</b><span>题干词 → 原文替换 → 答案</span></button>' +
      '<button class="rd-tool" data-quick="people"><b>人物·事件·命题</b><span>谁说了什么，对应哪篇</span></button>' +
      '<button class="rd-tool" data-quick="misc"><b>拼写·字数·做题顺序</b><span>ONE WORD / NG 陷阱 / 三步法</span></button>' +
      '</div>' +
      '<div class="rd-sec-t">颜色怎么看</div>' +
      '<div class="rd-legend">' + legend + '</div>' +
      '<div class="rd-note">遮住答案自测：进任意一篇，点右上「遮住」，答案词变成圆点，点一下就现形。进度只存这台设备，不占背单词配额。</div>' +
      '</div>';
    bindBack(function () { if (window.__ieltsHome) window.__ieltsHome(); });
    $$('[data-cat]').forEach(function (b) { b.onclick = function () { CAT = b.getAttribute('data-cat'); renderList(); }; });
    $$('[data-quick]').forEach(function (b) { b.onclick = function () { QUICK_TAB = b.getAttribute('data-quick'); renderQuick(); }; });
    var inp = document.getElementById('rdSearch');
    inp.oninput = function () { renderResults(inp.value.trim()); };
    document.getElementById('rdSearchBtn').onclick = function () { inp.focus(); };
  }
  function renderResults(q) {
    var box = document.getElementById('rdResults');
    if (!q) { box.innerHTML = ''; return; }
    var ql = q.toLowerCase();
    var hit = DATA.cards.filter(function (c) {
      var hay = (c.title + ' ' + c.cn + ' ' + catName(c.cat) + ' ' +
        c.paras.map(function (p) { return p.text; }).join(' ')).toLowerCase();
      return hay.indexOf(ql) >= 0;
    });
    box.innerHTML = '<div class="rd-res-t">找到 ' + hit.length + ' 篇</div>' +
      hit.map(function (c) {
        var i = cardById(c.id);
        return '<button class="rd-res" data-i="' + i + '">' + esc(c.cn) +
          ' <span>' + esc(c.title) + '</span></button>';
      }).join('');
    $$('.rd-res', box).forEach(function (b) {
      b.onclick = function () { openCard(+b.getAttribute('data-i')); };
    });
  }

  /* ---------------- list ---------------- */
  function renderList() {
    var list = cards(CAT);
    appEl().innerHTML = top(catName(CAT)) +
      '<div class="rd-scroll">' +
      '<div class="rd-stat">这一类 <b>' + list.length + '</b> 篇 · 已背 <b>' +
      list.filter(function (x) { return isMarked(x.id); }).length + '</b></div>' +
      '<div class="rd-list">' + list.map(function (c) {
        var i = cardById(c.id);
        return '<button class="rd-row" data-i="' + i + '">' +
          '<div class="rd-row-l"><div class="rd-row-t">' + esc(c.cn) + '</div>' +
          '<div class="rd-row-e">' + esc(c.title) + '</div>' +
          (c.qtypes.length ? '<div class="rd-row-q">' + esc(c.qtypes.join(' · ')) + '</div>' : '') +
          '</div><div class="rd-row-r">' + (isMarked(c.id) ? '✓' : (c.part || '·')) + '</div></button>';
      }).join('') + '</div>' +
      '<button class="rd-btn" id="rdAllCat" style="margin-top:14px">看全部主题</button>' +
      '</div>';
    bindBack(renderHub);
    $$('.rd-row').forEach(function (b) { b.onclick = function () { openCard(+b.getAttribute('data-i')); }; });
    document.getElementById('rdAllCat').onclick = renderHub;
  }

  /* ---------------- card ---------------- */
  function openCard(i) {
    CUR = i;
    var c = DATA.cards[i];
    var paras = c.paras.map(function (p) {
      return '<div class="rd-para">' +
        (p.h ? '<div class="rd-ph">' + fmt(p.h) + '</div>' : '') +
        (p.text ? '<div class="rd-pt">' + fmt(p.text) + '</div>' : '') +
        '</div>';
    }).join('');
    var eye = c.eye && c.eye.length
      ? '<div class="rd-sec-t">题眼速查 · 题干词→原文定位</div><div class="rd-eyes">' +
        c.eye.map(function (e) { return '<div class="rd-eye">' + fmt(e) + '</div>'; }).join('') + '</div>'
      : '';
    appEl().innerHTML = top(c.cn,
      '<button class="rd-mini" id="rdMask">' + (MASK ? '显示' : '遮住') + '</button>') +
      '<div class="rd-scroll">' +
      '<div class="rd-card-h">' +
      '<div class="rd-title">' + esc(c.title) + '</div>' +
      '<div class="rd-meta"><span class="rd-tag">' + esc(catName(c.cat)) + '</span>' +
      (c.part ? '<span class="rd-tag">' + esc(c.part) + '</span>' : '') +
      (c.qtypes.length ? '<span class="rd-tag rd-tag-q">' + esc(c.qtypes.join(' · ')) + '</span>' : '') +
      '</div><div class="rd-src">' + esc(c.src || '') + '</div></div>' +
      '<div class="rd-sec-t">场景速记</div>' + paras + eye +
      '<div class="rd-nav">' +
      '<button class="rd-btn" id="rdPrev"' + (i <= 0 ? ' disabled' : '') + '>‹ 上一篇</button>' +
      '<button class="rd-btn ' + (isMarked(c.id) ? 'on' : '') + '" id="rdMark">' +
      (isMarked(c.id) ? '✓ 已背 · 取消' : '标为已背') + '</button>' +
      '<button class="rd-btn" id="rdNext"' + (i >= DATA.cards.length - 1 ? ' disabled' : '') + '>下一篇 ›</button>' +
      '</div></div>';
    bindBack(renderList);
    document.getElementById('rdMask').onclick = function () { MASK = !MASK; openCard(CUR); };
    document.getElementById('rdMark').onclick = function () { mark(c.id); openCard(CUR); };
    var pv = document.getElementById('rdPrev'), nx = document.getElementById('rdNext');
    if (pv) pv.onclick = function () { if (CUR > 0) openCard(CUR - 1); };
    if (nx) nx.onclick = function () { if (CUR < DATA.cards.length - 1) openCard(CUR + 1); };
    // 点遮住的答案现形
    $$('.rd-mask').forEach(function (b) {
      b.onclick = function () {
        b.classList.remove('rd-mask');
        b.textContent = b.getAttribute('data-a');
      };
    });
  }

  /* ---------------- quick refs ---------------- */
  function renderQuick() {
    var q = DATA.quick || {}, tabs = [
      ['eye', '题眼表'], ['people', '人物表'], ['misc', '拼写·顺序']
    ];
    var tabHtml = tabs.map(function (t) {
      return '<button class="rd-tab' + (QUICK_TAB === t[0] ? ' on' : '') +
        '" data-tab="' + t[0] + '">' + t[1] + '</button>';
    }).join('');
    var body = '';
    if (QUICK_TAB === 'eye') {
      body = DATA.cards.filter(function (c) { return c.eye && c.eye.length; }).map(function (c) {
        var i = cardById(c.id);
        return '<button class="rd-qa" data-i="' + i + '"><b>' + esc(c.cn) + '</b>' +
          c.eye.map(function (e) { return '<div class="rd-qe">' + fmt(e) + '</div>'; }).join('') + '</button>';
      }).join('');
    } else if (QUICK_TAB === 'people') {
      body = '<div class="rd-table">' + (q.people || []).map(function (r) {
        return '<div class="rd-tr"><div class="rd-who">' + esc(r[0]) + '</div>' +
          '<div class="rd-art">' + esc(r[1]) + '</div><div class="rd-key">' + fmt(r[2]) + '</div></div>';
      }).join('') + '</div>';
    } else {
      var sp = q.spell || {};
      body = '<div class="rd-sec-t">ONE WORD ONLY</div><div class="rd-chips">' +
        (sp.one || []).map(function (x) { return '<div class="rd-chip">' + fmt(x) + '</div>'; }).join('') + '</div>' +
        '<div class="rd-sec-t">NO MORE THAN TWO WORDS</div><div class="rd-chips">' +
        (sp.two || []).map(function (x) { return '<div class="rd-chip">' + fmt(x) + '</div>'; }).join('') + '</div>' +
        '<div class="rd-sec-t">易错限定</div><div class="rd-traps">' +
        (sp.trap || []).map(function (x) { return '<div class="rd-trap">' + fmt(x) + '</div>'; }).join('') + '</div>' +
        '<div class="rd-sec-t">做题顺序（三步法）</div><div class="rd-steps">' +
        (q.order || []).map(function (x, i) { return '<div class="rd-step"><b>' + (i + 1) + '</b>' + fmt(x) + '</div>'; }).join('') + '</div>';
    }
    appEl().innerHTML = top('速查表', '<button class="rd-mini" id="rdIngest">入库</button>') +
      '<div class="rd-tabs">' + tabHtml + '</div>' +
      '<div class="rd-scroll" id="rdQBody">' + body + '</div>';
    bindBack(renderHub);
    $$('.rd-tab').forEach(function (b) {
      b.onclick = function () { QUICK_TAB = b.getAttribute('data-tab'); renderQuick(); };
    });
    $$('.rd-qa').forEach(function (b) {
      b.onclick = function () { openCard(+b.getAttribute('data-i')); };
    });
    document.getElementById('rdIngest').onclick = renderIngest;
  }

  /* ---------------- ingest guide ---------------- */
  function renderIngest() {
    appEl().innerHTML = top('更新入库渠道') +
      '<div class="rd-scroll">' +
      '<div class="rd-sec-t">加新文章（3 步）</div>' +
      '<div class="rd-steps">' +
      '<div class="rd-step"><b>1</b>双击工作区根目录的 <b class="rd-a">打开阅读inbox.bat</b>，把新篇速记粘进去（格式见下）。</div>' +
      '<div class="rd-step"><b>2</b>双击 <b class="rd-a">阅读入库.bat</b>，脚本解析并追加进 reading.json，自动去重。</div>' +
      '<div class="rd-step"><b>3</b>本地看效果用 <b class="rd-a">启动阅读台.bat</b>；要上线就部署 reading.json + 升级 sw.js 版本号。</div>' +
      '</div>' +
      '<div class="rd-sec-t">inbox 格式（一篇一块，块间空行）</div>' +
      '<pre class="rd-code">' + [
        '标题: The Whale Goes to Court',
        '中文: 鲸鱼上法庭',
        '主题: society',
        'Part: P2',
        '题型: 判断题 / 单选',
        '段落: 一、背景。1818 年纽约…… controversial（有争议的）诉讼。',
        '段落: 二、判决。merchants（商人）的常识陈述……',
        '题眼: origin in Europe→[[common sense]]；merchants→[[Q11]]',
        '========================================'
      ].join('\n') + '</pre>' +
      '<div class="rd-note">' +
      '· 主题填 cats 里的英文名：animal / nature / history / health / society / culture / tech / mind。<br>' +
      '· <b class="rd-a">[[词]]</b> 会变成红色答案词；<b class="rd-term">English</b>（中文）自动拆成蓝+灰；TRUE/FALSE/NOT GIVEN 自动上色。<br>' +
      '· 标题相同（忽略大小写）的篇目会覆盖更新，不会重复；改老篇目就用原标题。<br>' +
      '· 本页说明对应工作区文件：<b class="rd-a">阅读速记/inbox.txt</b>、<b class="rd-a">阅读入库.bat</b>、<b class="rd-a">tools/reading_ingest.py</b>。' +
      '</div></div>';
    bindBack(renderQuick);
  }

  /* ---------------- router ---------------- */
  function open(hash) {
    var h = String(hash || '');
    var tail = '';
    if (h.indexOf('=') >= 0) tail = h.split('=')[1];
    else if (h.indexOf('#read') === 0) tail = h.slice(5).replace(/^\//, '');
    if (!tail) { renderHub(); return; }
    var parts = tail.split('/');
    if (parts[0] === 'cat') { CAT = parts[1] || ''; renderList(); return; }
    if (parts[0] === 'quick') { QUICK_TAB = parts[1] || 'eye'; renderQuick(); return; }
    if (parts[0] === 'ingest') { renderIngest(); return; }
    var i = cardById(parts[0]);
    if (i >= 0) openCard(i); else renderHub();
  }

  /* ---------------- css ---------------- */
  function injectCSS() {
    var css = [
      '.rd-top{display:flex;align-items:center;gap:10px;margin:2px 0 12px;min-height:30px}',
      '.rd-close{background:none;border:0;color:var(--dim);font-size:30px;padding:0 2px;line-height:1}',
      '.rd-top-t{flex:1;font-size:17px;font-weight:700;letter-spacing:.02em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.rd-top-r{display:flex;gap:6px}',
      '.rd-mini{border:1px solid var(--line);background:var(--card2);color:var(--accent);border-radius:999px;padding:6px 12px;font-size:12px;font-weight:600;font-family:inherit}',
      '.rd-scroll{flex:1;overflow:auto;padding:4px 2px 30px;-webkit-overflow-scrolling:touch}',
      '.rd-lead{font-size:11.5px;color:var(--dim);line-height:1.6;margin-bottom:8px}',
      '.rd-stat{font-size:13px;color:var(--dim);margin:6px 0 14px}.rd-stat b{color:var(--fg);font-size:15px}',
      '.rd-searchbox{margin-bottom:14px}',
      '.rd-input{width:100%;box-sizing:border-box;border:1px solid var(--line);background:var(--card2);color:var(--fg);border-radius:14px;padding:12px 14px;font-size:14px;font-family:inherit}',
      '.rd-input:focus{outline:none;border-color:var(--accent)}',
      '.rd-res-t{font-size:12px;color:var(--dim);margin:2px 0 6px}',
      '.rd-res{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--line);background:none;color:var(--fg);padding:10px 4px;font-size:14px;font-family:inherit}',
      '.rd-res span{color:var(--dim);font-size:11px;margin-left:6px}',
      '.rd-sec-t{font-size:12px;color:var(--dim);letter-spacing:.08em;font-weight:600;margin:18px 0 9px;padding-left:2px}',
      '.rd-cats{display:flex;flex-direction:column;gap:9px}',
      '.rd-cat{width:100%;text-align:left;border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:15px;padding:13px 15px;font-family:inherit;transition:transform .08s}',
      '.rd-cat:active{transform:scale(.99)}',
      '.rd-cat-h{display:flex;justify-content:space-between;align-items:center}',
      '.rd-cat-n{font-size:15px;font-weight:700}.rd-cat-c{font-size:11.5px;color:var(--dim);font-variant-numeric:tabular-nums}',
      '.rd-cat-d{font-size:12px;color:var(--dim);margin-top:4px;line-height:1.5}',
      '.rd-tools{display:flex;flex-direction:column;gap:9px}',
      '.rd-tool{width:100%;text-align:left;border:1px solid var(--line);background:var(--card2);color:var(--fg);border-radius:15px;padding:13px 15px;font-family:inherit}',
      '.rd-tool b{display:block;font-size:14px}.rd-tool span{display:block;font-size:11.5px;color:var(--dim);margin-top:3px}',
      '.rd-legend{display:flex;flex-wrap:wrap;gap:8px 12px;background:var(--card);border-radius:14px;padding:12px 14px}',
      '.rd-lg{display:inline-flex;align-items:center;gap:6px;font-size:12px;color:var(--dim)}',
      '.rd-lg i{font-style:normal;font-weight:700;font-size:13px}',
      '.rd-note{font-size:11.5px;color:var(--dim);line-height:1.75;margin-top:16px;background:var(--card2);border-radius:14px;padding:12px 14px}',
      '.rd-list{display:flex;flex-direction:column;gap:8px}',
      '.rd-row{width:100%;display:flex;align-items:center;gap:10px;text-align:left;border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:14px;padding:12px 14px;font-family:inherit}',
      '.rd-row-l{flex:1;min-width:0}.rd-row-r{font-size:12px;color:var(--dim);flex:none}',
      '.rd-row-t{font-size:15px;font-weight:700}.rd-row-e{font-size:11.5px;color:var(--dim);margin-top:2px;word-break:break-word}',
      '.rd-row-q{font-size:11px;color:var(--accent);margin-top:4px}',
      '.rd-btn{width:100%;border:0;border-radius:14px;padding:13px 12px;font-size:14px;font-weight:600;background:var(--card2);color:var(--fg);font-family:inherit}',
      '.rd-btn.on{background:var(--good);color:#fff}.rd-btn:disabled{opacity:.4}',
      '.rd-nav{display:flex;gap:8px;margin-top:22px;flex-wrap:wrap}.rd-nav .rd-btn{flex:1;min-width:90px}',
      '.rd-card-h{background:var(--card);border-radius:16px;padding:16px 16px 14px;margin-bottom:4px}',
      '.rd-title{font-size:18px;font-weight:700;line-height:1.35;word-break:break-word}',
      '.rd-meta{display:flex;flex-wrap:wrap;gap:6px;margin-top:9px}',
      '.rd-tag{font-size:11px;color:var(--accent);background:var(--card2);border-radius:999px;padding:3px 9px}',
      '.rd-tag-q{color:var(--dim)}',
      '.rd-src{font-size:10.5px;color:var(--dim);margin-top:9px}',
      '.rd-para{margin-bottom:12px}',
      '.rd-ph{font-size:14px;font-weight:700;color:var(--fg);margin-bottom:6px;padding-left:9px;border-left:3px solid var(--accent)}',
      '.rd-pt{font-size:14px;line-height:1.85;color:var(--fg);word-break:break-word}',
      '.rd-a{color:var(--bad);background:rgba(255,69,58,.13);border-radius:4px;padding:0 3px;font-weight:700}',
      '.rd-mask{background:rgba(155,164,178,.18);color:var(--dim);cursor:pointer}',
      '.rd-term{color:var(--accent);font-weight:600}',
      '.rd-cn{color:var(--dim);font-weight:400}',
      '.rd-j{border-radius:5px;padding:0 4px;font-weight:700}',
      '.rd-t{color:var(--good);background:rgba(52,199,89,.14)}',
      '.rd-f{color:var(--bad);background:rgba(255,69,58,.14)}',
      '.rd-ng{color:var(--dim);background:rgba(154,164,178,.16)}',
      '.rd-q{color:var(--dim);font-size:.9em;font-weight:600}',
      '.rd-ar{color:var(--meh);font-weight:700;padding:0 2px}',
      '.rd-eyes{background:var(--card);border-radius:14px;padding:8px 14px}',
      '.rd-eye{font-size:13px;line-height:1.8;padding:6px 0;border-bottom:1px solid var(--line);word-break:break-word}',
      '.rd-eye:last-child{border-bottom:0}',
      '.rd-tabs{display:flex;gap:6px;margin-bottom:10px;flex-wrap:wrap}',
      '.rd-tab{border:1px solid var(--line);background:var(--card);color:var(--dim);border-radius:999px;padding:8px 14px;font-size:13px;font-family:inherit}',
      '.rd-tab.on{background:var(--accent);color:#fff;border-color:var(--accent);font-weight:600}',
      '.rd-qa{display:block;width:100%;text-align:left;border:1px solid var(--line);background:var(--card);color:var(--fg);border-radius:13px;padding:11px 13px;margin-bottom:8px;font-family:inherit}',
      '.rd-qa b{font-size:14px}.rd-qe{font-size:12px;color:var(--dim);margin-top:5px;line-height:1.6}',
      '.rd-table{display:flex;flex-direction:column;gap:8px}',
      '.rd-tr{background:var(--card);border-radius:13px;padding:11px 13px}',
      '.rd-who{font-size:13px;font-weight:700;color:var(--accent)}',
      '.rd-art{font-size:11px;color:var(--dim);margin:3px 0}',
      '.rd-key{font-size:12.5px;line-height:1.7}',
      '.rd-chips{display:flex;flex-direction:column;gap:5px}',
      '.rd-chip{background:var(--card);border-radius:10px;padding:9px 12px;font-size:12.5px;line-height:1.7;word-break:break-word}',
      '.rd-traps{display:flex;flex-direction:column;gap:6px}',
      '.rd-trap{background:var(--card);border-left:3px solid var(--meh);border-radius:0 10px 10px 0;padding:9px 12px;font-size:12.5px;line-height:1.7}',
      '.rd-steps{display:flex;flex-direction:column;gap:8px}',
      '.rd-step{background:var(--card);border-radius:12px;padding:11px 13px;font-size:13px;line-height:1.7;display:flex;gap:9px}',
      '.rd-step>b{flex:none;width:20px;height:20px;border-radius:50%;background:var(--accent);color:#fff;font-size:12px;text-align:center;line-height:20px}',
      '.rd-code{background:var(--card2);border-radius:12px;padding:12px;font-size:11px;line-height:1.65;white-space:pre-wrap;word-break:break-word;color:var(--fg);overflow:auto}',
      '.rd-done{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;flex:1;padding:30px}',
      '.rd-big{font-size:48px}.rd-done h2{font-size:18px;margin:12px 0}.rd-done p{font-size:13px;color:var(--dim);line-height:1.7}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'rd-style'; st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------------- boot ---------------- */
  injectCSS();
  load();
  window.READING = {
    start: function (hash) {
      ensureData().then(function (ok) { if (ok) open(hash); });
      return false;
    },
    summaryText: function () { return (DATA ? DATA.cards.length : 34) + ' 篇 · 已背 ' + markedCount(); },
    _state: function () { return { DATA: DATA, ST: ST, MASK: MASK, CUR: CUR }; }
  };
})();
