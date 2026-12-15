/* 雅思复习 · 批改报告
   数据 report.json。集中存放每次作文批改，最直接的放最前面：
   结论 → 四段逻辑链 → 修改表达 → 重复词替换 → 可背句 → 折叠范文/原文。
   上色：[[旧]] 红删除线，{{新}} 绿加粗。 */
(function () {
  'use strict';

  var DATA = null;

  function appEl() { return document.getElementById('app'); }
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  /* 先转义再上色：[[旧]] → 红删除线，{{新}} → 绿加粗，((过渡)) → 下划线 */
  function mark(s) {
    return esc(s)
      .replace(/\[\[(.+?)\]\]/g, '<span class="rp-old">$1</span>')
      .replace(/\{\{(.+?)\}\}/g, '<span class="rp-new">$1</span>')
      .replace(/\(\((.+?)\)\)/g, '<span class="rp-link">$1</span>');
  }
  function goHome() {
    if (window.__ieltsHome) window.__ieltsHome();
    else location.hash = '';
  }

  function top(title, right) {
    return '<div class="e-top">' +
      '<button class="e-back" id="rpback" aria-label="返回">‹</button>' +
      '<div class="e-title">' + esc(title) + '</div>' +
      (right ? '<div class="e-count">' + esc(right) + '</div>' : '') +
      '</div>';
  }
  function bindBack(fn) { var b = document.getElementById('rpback'); if (b) b.onclick = fn; }

  async function ensureData() {
    if (DATA) return true;
    try {
      var r = await fetch('report.json?t=' + Date.now());
      if (!r.ok) throw new Error('load');
      DATA = await r.json();
      return true;
    } catch (e) {
      appEl().innerHTML = '<div class="rp-page">' + top('批改报告', '') +
        '<div class="e-done"><div class="e-big">📭</div><h2>批改报告没加载上</h2>' +
        '<p>确认 report.json 和本页在同一目录，然后刷新</p>' +
        '<button class="e-btn" id="rpagain" style="margin-top:18px">重试</button></div></div>';
      bindBack(goHome);
      document.getElementById('rpagain').onclick = function () { DATA = null; start(); };
      return false;
    }
  }

  function injectCSS() {
    if (document.getElementById('rp-style')) return;
    var css = [
      '.rp-old{color:var(--bad);text-decoration:line-through;text-decoration-thickness:1px}',
      '.rp-new{color:var(--good);font-weight:700}',
      '.rp-link{text-decoration:underline;text-decoration-color:var(--accent);text-underline-offset:3px;' +
        'text-decoration-thickness:1.5px;color:var(--fg)}',
      '.rp-legend{font-size:11px;color:var(--dim);line-height:1.7;background:var(--card2);' +
        'border-radius:10px;padding:8px 10px;margin-top:9px}',
      '.rp-legend .rp-link,.rp-legend .rp-new{font-weight:600}',
      '.rp-lead{background:var(--card);border:1px solid var(--line);border-left:3px solid var(--meh);' +
        'border-radius:0 14px 14px 0;padding:13px 14px;margin-bottom:14px}',
      '.rp-lead .e-kicker{margin-bottom:8px}',
      '.rp-lead p{font-size:13px;line-height:1.85;margin:0 0 7px}',
      '.rp-lead p:last-child{margin-bottom:0}',
      '.rp-chain{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:14px;margin-bottom:10px}',
      '.rp-chain .rp-hd{display:flex;gap:9px;align-items:baseline;margin-bottom:8px}',
      '.rp-chain .rp-hd b{font-size:11px;color:var(--accent);border:1px solid var(--accent);' +
        'border-radius:999px;padding:1px 7px;flex:none}',
      '.rp-chain .rp-hd span{font-size:13px;font-weight:600}',
      '.rp-step{display:flex;gap:9px;font-size:12.5px;line-height:1.7;margin:4px 0;color:var(--fg)}',
      '.rp-step i{color:var(--accent);font-style:normal;font-variant-numeric:tabular-nums;flex:none;font-size:11px;padding-top:2px}',
      '.rp-frame{background:var(--card2);border-left:3px solid var(--good);border-radius:0 10px 10px 0;' +
        'padding:9px 11px;font-size:12.5px;line-height:1.75;margin-top:9px}',
      '.rp-fix{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 13px;margin-bottom:9px}',
      '.rp-fix .rp-tag{font-size:10px;color:var(--meh);border:1px solid currentColor;border-radius:999px;padding:1px 7px}',
      '.rp-fix .rp-p{font-size:10.5px;color:var(--dim);margin-left:8px}',
      '.rp-line{font-size:13px;line-height:1.75;margin-top:7px;word-break:break-word}',
      '.rp-line .rp-ar{color:var(--dim);margin:0 5px}',
      '.rp-why{font-size:11.5px;line-height:1.7;color:var(--dim);margin-top:7px;padding-top:7px;border-top:1px dashed var(--line)}',
      '.rp-rep{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 13px;margin-bottom:9px}',
      '.rp-rep .rp-cn{font-size:13px;font-weight:600;margin-bottom:5px}',
      '.rp-rep .rp-bad{font-size:11.5px;color:var(--bad);line-height:1.6}',
      '.rp-rep .rp-good{font-size:12px;color:var(--good);line-height:1.9;margin-top:5px}',
      '.rp-rep .rp-good span{background:var(--card2);border-radius:7px;padding:2px 7px;margin:0 4px 4px 0;display:inline-block}',
      '.rp-bk{font-size:12.5px;line-height:1.7;padding:9px 0;border-bottom:1px dashed var(--line)}',
      '.rp-bk:last-child{border-bottom:0}',
      '.rp-bk .rp-en{color:var(--fg);font-weight:600}',
      '.rp-bk .rp-zh{color:var(--dim);font-size:11.5px;margin-top:2px}',
      '.rp-fold{margin-top:10px;background:var(--card);border:1px solid var(--line);border-radius:14px;padding:11px 13px}',
      '.rp-fold summary{font-size:12px;color:var(--dim);cursor:pointer}',
      '.rp-full{font-size:13px;line-height:1.85;white-space:pre-wrap;margin-top:10px}',
      '.rp-tip{font-size:11.5px;color:var(--dim);line-height:1.75;background:var(--card2);border-radius:12px;padding:10px 12px;margin-bottom:14px}',
      '.rp-score{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 13px;margin-bottom:9px}',
      '.rp-score .rp-sh{display:flex;align-items:baseline;gap:8px;flex-wrap:wrap}',
      '.rp-score .rp-k{font-size:13px;font-weight:700;color:var(--accent)}',
      '.rp-score .rp-n{font-size:12px;font-weight:600}',
      '.rp-score .rp-band{font-size:10px;color:var(--meh);border:1px solid currentColor;border-radius:999px;padding:1px 7px}',
      '.rp-score .rp-why{color:var(--bad);font-size:12px;line-height:1.75;margin-top:7px}',
      '.rp-score .rp-up{color:var(--good);font-size:12px;line-height:1.75;margin-top:6px}',
      '.rp-jump{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:12px 13px;margin-bottom:9px;display:flex;gap:10px}',
      '.rp-jump b{font-size:11px;color:var(--accent);border:1px solid var(--accent);border-radius:999px;min-width:20px;height:20px;' +
        'line-height:18px;text-align:center;flex:none;font-variant-numeric:tabular-nums}',
      '.rp-jump .rp-jt{font-size:13px;font-weight:600}',
      '.rp-jump .rp-jd{font-size:11.5px;color:var(--dim);line-height:1.7;margin-top:3px}',
      /* 列表页自带样式，不依赖其他模块，避免退回浏览器默认按钮（黑方框） */
      '.rp-list{display:flex;flex-direction:column;gap:10px}',
      '.rp-row{display:flex;align-items:center;gap:12px;width:100%;margin:0;padding:14px 16px;' +
        'appearance:none;-webkit-appearance:none;text-align:left;font-family:inherit;cursor:pointer;' +
        'background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:16px;' +
        'transition:border-color .15s ease,background .15s ease,transform .1s ease}',
      '.rp-row:hover{border-color:var(--accent)}',
      '.rp-row:active{transform:scale(.995)}',
      '.rp-rowmain{flex:1;min-width:0}',
      '.rp-k{font-size:10.5px;color:var(--dim);letter-spacing:.03em;line-height:1.5}',
      '.rp-t{font-size:15px;font-weight:650;color:var(--fg);line-height:1.5;margin-top:4px}',
      '.rp-m{font-size:11.5px;color:var(--dim);line-height:1.55;margin-top:4px}',
      '.rp-arrow{flex:none;color:var(--dim);font-size:18px;line-height:1}',
      /* 报告页自带基础排版，避免其他模块样式未生效时页面裸奔 */
      '.rp-page .e-top{display:flex;align-items:center;gap:10px;padding:2px 0 12px}',
      '.rp-page .e-back{background:none;border:0;color:var(--dim);font-size:26px;line-height:1;padding:0 6px 0 0;font-family:inherit;cursor:pointer}',
      '.rp-page .e-title{font-size:16px;font-weight:600;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.rp-page .e-count{font-size:12px;color:var(--dim)}',
      '.rp-page .e-intro{font-size:12px;color:var(--dim);line-height:1.7;margin:2px 0 14px}',
      '.rp-page .e-label{font-size:10.5px;letter-spacing:.06em;color:var(--dim);margin:16px 0 6px}',
      '.rp-page .e-link{width:100%;margin-top:10px;background:none;border:1px solid var(--line);border-radius:12px;padding:11px;color:var(--dim);font-size:12px;font-family:inherit;cursor:pointer}',
      '.rp-page .e-done{text-align:center;padding:20px 0 6px}',
      '.rp-page .e-done .e-big{font-size:52px;line-height:1}',
      '.rp-page .e-btn{width:100%;border:0;border-radius:16px;padding:15px 16px;font-size:15.5px;font-weight:600;background:var(--accent);color:#fff;font-family:inherit;margin-top:12px;cursor:pointer}'
    ].join('\n');
    var st = document.createElement('style');
    st.id = 'rp-style';
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  /* ---------------- 首页 · 报告列表 ---------------- */
  async function start() {
    var ok = await ensureData();
    if (!ok) return;
    var m = /^#report=(.+)$/i.exec(location.hash || '');
    if (m) { var r = byId(m[1]); if (r) { renderDetail(r); return; } }
    renderList();
  }
  function byId(id) {
    return DATA.reports.filter(function (r) { return r.id === id; })[0];
  }

  function renderList() {
    var rows = DATA.reports.map(function (r) {
      return '<button class="rp-row" data-r="' + esc(r.id) + '">' +
        '<div class="rp-rowmain">' +
        '<div class="rp-k">' + esc(r.no) + ' · ' + esc(r.topic) + ' · ' + esc(r.date) + '</div>' +
        '<div class="rp-t">' + esc(r.title) + '</div>' +
        '<div class="rp-m">' + esc(r.wordcnt) + '</div>' +
        '</div>' +
        '<span class="rp-arrow" aria-hidden="true">›</span>' +
        '</button>';
    }).join('');
    appEl().innerHTML = '<div class="rp-page">' + top('批改报告', DATA.reports.length + ' 篇') +
      '<div class="rp-tip">每次作文批改都存这里。按顺序看：<b>结论 → 评分视角 → 逻辑链 → 怎么改 → 换词 → 可背句</b>。' +
      '评分视角告诉你哪一档卡住、先改哪个最划算；红色删除线是要丢掉的表达，绿色是改后写法。' +
      '范文和原文折在最下面，先自己改再展开。</div>' +
      '<div class="rp-list">' + rows + '</div>' +
      '<button class="e-link" id="rphome">返回首页</button>' +
      '</div>';
    bindBack(goHome);
    document.getElementById('rphome').onclick = goHome;
    $$('[data-r]').forEach(function (b) {
      b.onclick = function () { open(b.getAttribute('data-r')); };
    });
  }
  function open(id) {
    try { history.replaceState(null, '', '#report=' + id); } catch (e) {}
    renderDetail(byId(id));
  }

  /* ---------------- 详情 ---------------- */
  function renderDetail(r) {
    var verdict = (r.verdict || []).map(function (v) {
      return '<p>' + mark(v) + '</p>';
    }).join('');

    var scoreHtml = '';
    if (r.score) {
      var dims = (r.score.dims || []).map(function (d) {
        return '<div class="rp-score">' +
          '<div class="rp-sh"><span class="rp-k">' + esc(d.k) + '</span>' +
          '<span class="rp-n">' + esc(d.n) + '</span><span class="rp-band">' + esc(d.band) + '</span></div>' +
          '<div class="rp-why">卡 · ' + esc(d.why) + '</div>' +
          '<div class="rp-up">升 · ' + esc(d.up) + '</div>' +
          '</div>';
      }).join('');
      var jumps = (r.score.jump || []).map(function (j) {
        return '<div class="rp-jump"><b>' + j.n + '</b><div>' +
          '<div class="rp-jt">' + esc(j.t) + '</div>' +
          '<div class="rp-jd">' + esc(j.d) + '</div></div></div>';
      }).join('');
      scoreHtml = '<div class="e-label">评分视角 · 先看哪一档卡住</div>' +
        '<div class="rp-tip">' + esc(r.score.note) + '</div>' + dims +
        '<div class="e-label">提分顺序 · 按性价比从高到低</div>' + jumps;
    }

    var chain = (r.chain || []).map(function (c) {
      var steps = (c.steps || []).map(function (s, i) {
        return '<div class="rp-step"><i>' + (i + 1) + '</i><span>' + mark(s) + '</span></div>';
      }).join('');
      return '<div class="rp-chain">' +
        '<div class="rp-hd"><b>第 ' + c.n + ' 段</b><span>' + esc(c.label) + '</span></div>' +
        steps +
        (c.frame ? '<div class="rp-frame">' + mark(c.frame) + '</div>' : '') +
        '</div>';
    }).join('');

    var fixes = (r.fixes || []).map(function (f) {
      return '<div class="rp-fix">' +
        '<span class="rp-tag">' + esc(f.tag) + '</span><span class="rp-p">第 ' + f.p + ' 段</span>' +
        '<div class="rp-line">原文 ' + mark(f.old) +
        '<span class="rp-ar">→</span>' + mark(f.new) + '</div>' +
        '<div class="rp-why">' + esc(f.note) + '</div>' +
        '</div>';
    }).join('');

    var replace = (r.replace || []).map(function (x) {
      var goods = (x.good || []).map(function (g) { return '<span>' + esc(g) + '</span>'; }).join('');
      return '<div class="rp-rep">' +
        '<div class="rp-cn">' + esc(x.cn) + '</div>' +
        '<div class="rp-bad">别再写：' + esc(x.bad) + '</div>' +
        '<div class="rp-good">换成：' + goods + '</div>' +
        '</div>';
    }).join('');

    var backup = (r.backup || []).map(function (b) {
      return '<div class="rp-bk"><div class="rp-en">' + esc(b.en) + '</div>' +
        '<div class="rp-zh">' + esc(b.zh) + '</div></div>';
    }).join('');

    appEl().innerHTML = '<div class="rp-page">' + top(r.title, r.no) +
      '<div class="e-intro">' + esc(r.prompt) + '</div>' +
      '<div class="e-count" style="margin-bottom:14px">' + esc(r.wordcnt) + '</div>' +

      '<div class="e-label">一句话结论 · 先抓这个</div>' +
      '<div class="rp-lead">' + verdict + '</div>' +

      scoreHtml +

      '<div class="e-label">四段逻辑链 · 照这个重写</div>' + chain +

      '<div class="e-label">怎么改 · ' + (r.fixes || []).length + ' 处</div>' + fixes +

      '<div class="e-label">重复词怎么换 · 憋词时看这里</div>' + replace +

      '<div class="e-label">可以直接背的句子</div>' + backup +

      '<details class="rp-fold"><summary>参考重构文 · 下划线=过渡词，绿色=你没做到的表达</summary>' +
      (r.rewriteLegend ? '<div class="rp-legend">' + mark(r.rewriteLegend) + '</div>' : '') +
      '<div class="rp-full">' + mark(r.rewrite) + '</div></details>' +

      '<details class="rp-fold"><summary>你的原文 · 对照用</summary>' +
      '<div class="rp-full">' + esc(r.origin) + '</div></details>' +

      '<button class="e-link" id="rpdetailback" style="margin-top:14px">返回报告列表</button>' +
      '</div>';

    bindBack(renderList);
    document.getElementById('rpdetailback').onclick = renderList;
  }

  injectCSS();
  window.REPORT = {
    start: function () { start(); return false; },
    summaryText: function () {
      return DATA ? DATA.reports.length + ' 篇 · 逻辑链+改表达' : '逻辑链 · 怎么改 · 换词';
    }
  };
})();
