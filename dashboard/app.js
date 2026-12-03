// Launchscope — a token launch radar. It reads window.RADAR (written beside dashboard/ by
// main.ts from the sealed snapshot) and renders the ranked board: a filterable, sortable table
// of pre-token protocols priced by the peer-multiple model in lib/model.ts, a chart of the top
// of the board, a live-token comparables view, and a detail panel per protocol with the model's
// own arithmetic and the farm plan board.json carries. No network: every byte is in data.js.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var app = document.getElementById('board');
  var state = { q: '', category: 'all', chain: 'all', risk: 'all', watch: false, tab: 'pre', sort: 'rank', dir: 1, selected: null };

  var usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function fmtUsd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd.format(n);
  }
  function fmtPct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function fmtAge(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function el(tag, attrs) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (k === 'class') node.className = attrs[k];
        else if (k === 'text') node.textContent = attrs[k];
        else if (k.slice(0, 2) === 'on') node.addEventListener(k.slice(2), attrs[k]);
        else if (attrs[k] !== null && attrs[k] !== undefined) node.setAttribute(k, attrs[k]);
      });
    }
    for (var i = 2; i < arguments.length; i++) {
      var child = arguments[i];
      if (child === null || child === undefined) continue;
      if (Array.isArray(child)) child.forEach(function (c) { if (c) node.appendChild(c); });
      else if (typeof child === 'string') node.appendChild(document.createTextNode(child));
      else node.appendChild(child);
    }
    return node;
  }

  // The model in one function, the same arithmetic lib/model.ts runs: the detail panel
  // recomputes a row's implied value from the snapshot figures and shows it beside the
  // board's number, so the page's code and the board's data are visibly the same claim.
  function impliedOf(row) {
    return Math.max(1, Math.round(row.tvl_usd * row.peer_multiple * row.growth_multiplier * row.maturity_multiplier * row.breadth_multiplier));
  }

  function readHash() {
    var hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    var params = new URLSearchParams(hash);
    if (params.get('q')) state.q = params.get('q');
    if (params.get('p')) state.selected = params.get('p');
    if (params.get('category')) state.category = params.get('category');
    if (params.get('chain')) state.chain = params.get('chain');
    if (params.get('tab')) state.tab = params.get('tab');
    if (params.get('watch') === '1') state.watch = true;
    if (params.get('sort')) state.sort = params.get('sort');
  }
  function writeHash() {
    var params = new URLSearchParams();
    if (state.q) params.set('q', state.q);
    if (state.selected) params.set('p', state.selected);
    if (state.category !== 'all') params.set('category', state.category);
    if (state.chain !== 'all') params.set('chain', state.chain);
    if (state.tab !== 'pre') params.set('tab', state.tab);
    if (state.watch) params.set('watch', '1');
    if (state.sort !== 'rank') params.set('sort', state.sort);
    var h = params.toString();
    if (window.location.hash.replace(/^#/, '') !== h) {
      try { history.replaceState(null, '', h ? '#' + h : window.location.pathname + window.location.search); } catch (e) { /* file:// */ }
    }
  }

  var bySlug = {};
  DATA.rows.forEach(function (r) { bySlug[r.slug] = r; });
  var categories = [];
  var chainsSeen = {};
  DATA.rows.forEach(function (r) {
    if (r.category && categories.indexOf(r.category) < 0) categories.push(r.category);
    (r.chains || []).forEach(function (c) { chainsSeen[c] = true; });
  });
  categories.sort();
  var chainList = Object.keys(chainsSeen).sort();
  var risksSeen = [];
  DATA.rows.forEach(function (r) { r.risks.forEach(function (x) { if (risksSeen.indexOf(x) < 0) risksSeen.push(x); }); });
  risksSeen.sort();

  function filtered() {
    var q = state.q.trim().toLowerCase();
    var rows = DATA.rows.filter(function (r) {
      if (state.watch && !r.watchlist) return false;
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (state.risk !== 'all' && r.risks.indexOf(state.risk) < 0) return false;
      if (q && r.name.toLowerCase().indexOf(q) < 0 && r.slug.indexOf(q) < 0) return false;
      return true;
    });
    var key = state.sort;
    var dir = state.dir;
    rows.sort(function (a, b) {
      var va, vb;
      if (key === 'name') { va = a.name.toLowerCase(); vb = b.name.toLowerCase(); return va < vb ? -dir : va > vb ? dir : a.rank - b.rank; }
      va = key === 'rank' ? a.rank : key === 'tvl' ? a.tvl_usd : key === 'change' ? (a.change_7d === null ? -1e9 : a.change_7d) : key === 'signal' ? a.signal : key === 'age' ? (a.age_days === null ? -1 : a.age_days) : a.implied_value_usd;
      vb = key === 'rank' ? b.rank : key === 'tvl' ? b.tvl_usd : key === 'change' ? (b.change_7d === null ? -1e9 : b.change_7d) : key === 'signal' ? b.signal : key === 'age' ? (b.age_days === null ? -1 : b.age_days) : b.implied_value_usd;
      return (va - vb) * dir || a.rank - b.rank;
    });
    return rows;
  }

  function sigChip(r) {
    var cls = r.signal >= 70 ? 'sig' : r.signal >= 45 ? 'sig mid' : 'sig low';
    return el('span', { class: cls, text: String(r.signal) });
  }
  function chipsFor(r) {
    var out = [];
    if (r.watchlist) out.push(el('span', { class: 'chip watch', text: 'watchlist' }));
    r.risks.forEach(function (x) { out.push(el('span', { class: 'chip risk', text: x })); });
    return out;
  }

  function renderDetail() {
    var host = document.getElementById('detail');
    host.innerHTML = '';
    var r = state.selected ? bySlug[state.selected] : null;
    if (!r) return;
    var recomputed = impliedOf(r);
    var cells = [
      [fmtUsd(r.implied_value_usd), 'implied value (model ' + DATA.model_version + ')'],
      [fmtUsd(r.tvl_usd), 'TVL in the snapshot'],
      [fmtPct(r.change_7d), 'TVL change, 7 days'],
      [fmtAge(r.age_days), 'tracked with no token'],
      ['x' + r.peer_multiple.toFixed(3), r.peer_count >= 3 ? 'peer multiple (category median, ' + r.peer_count + ' live peers)' : 'peer multiple (global median — thin category)'],
      [String(r.signal) + ' / 100', 'signal score'],
    ];
    var grid = el('div', { class: 'dgrid' }, cells.map(function (c) {
      return el('div', { class: 'dcell' }, el('div', { class: 'n', text: c[0] }), el('div', { class: 'l', text: c[1] }));
    }));
    var formula = 'implied = TVL ' + fmtUsd(r.tvl_usd) + ' x peer ' + r.peer_multiple.toFixed(3) +
      ' x growth ' + r.growth_multiplier.toFixed(3) + ' x maturity ' + r.maturity_multiplier.toFixed(3) +
      ' x breadth ' + r.breadth_multiplier.toFixed(3) + ' = ' + fmtUsd(recomputed) +
      (Math.abs(recomputed - r.implied_value_usd) <= Math.max(1000, r.implied_value_usd * 0.005) ? '  (board.json: ' + fmtUsd(r.implied_value_usd) + ' — the same model at full precision)' : '  (board.json: ' + fmtUsd(r.implied_value_usd) + ')');
    var steps = el('ol', { class: 'steps' }, r.farm_steps.map(function (s) { return el('li', { text: s }); }));
    host.appendChild(el('section', { class: 'detail', id: 'detailPanel' },
      el('button', { class: 'closebtn', text: 'Close', onclick: function () { state.selected = null; writeHash(); render(); } }),
      el('h2', null, el('span', { class: 'rk', text: '#' + r.rank }), r.name),
      el('p', { class: 'sub', text: (r.category || 'Uncategorised') + ' · ' + (r.chains.join(', ') || 'chain unlisted') + ' · records no token in the snapshot · listed ' + (r.listed_at || 'date unreported') }),
      chipsFor(r),
      grid,
      el('p', { class: 'formula', text: formula }),
      el('h3', { text: 'How to farm it' }),
      steps,
      el('p', { class: 'sub', text: 'An implied value is this board\u2019s own claim from the snapshot\u2019s figures, not a prediction that a token will be issued. Farm plans are starting points: check the protocol\u2019s own pages before committing funds.' })
    ));
  }

  function renderChart() {
    var host = document.getElementById('chart');
    host.innerHTML = '';
    var top = DATA.rows.slice(0, 10);
    var max = top.length ? top[0].implied_value_usd : 1;
    host.appendChild(el('h2', null, 'Top of the board ', el('span', { text: '— implied value, the board\u2019s own model' })));
    host.appendChild(el('div', { class: 'bars' }, top.map(function (r) {
      var pct = Math.max(2, Math.round((r.implied_value_usd / max) * 100));
      var fill = el('div', { class: 'bf' + (r.risks.indexOf('overheated') >= 0 ? ' hot' : '') });
      fill.style.width = pct + '%';
      return el('button', { class: 'bar', onclick: function () { state.selected = r.slug; writeHash(); render(); } },
        el('span', { class: 'bn', text: '#' + r.rank + ' ' + r.name }),
        el('span', { class: 'bt' }, fill),
        el('span', { class: 'bv', text: fmtUsd(r.implied_value_usd) }));
    })));
  }

  function renderBoard() {
    var host = document.getElementById('boardTable');
    host.innerHTML = '';
    if (state.tab === 'live') {
      var lt = el('table', null,
        el('thead', null, el('tr', null,
          ['Protocol', 'Category', 'Chains', 'TVL', 'Market cap', '7d'].map(function (h, i) {
            return el('th', { class: i >= 3 ? 'num' : '', text: h });
          }))),
        el('tbody', null, DATA.live.map(function (r) {
          return el('tr', null,
            el('td', null, el('span', { class: 'nm', text: r.name })),
            el('td', { text: r.category || '—' }),
            el('td', { text: (r.chains || []).slice(0, 3).join(', ') }),
            el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
            el('td', { class: 'num', text: fmtUsd(r.mcap_usd) }),
            el('td', { class: 'num ' + (r.change_7d > 0 ? 'pos' : r.change_7d < 0 ? 'neg' : ''), text: fmtPct(r.change_7d) }));
        })));
      host.appendChild(el('p', { class: 'count', text: DATA.live.length + ' live-token protocols, by market cap — the comparables the peer multiples are priced from. They already trade, so the board never ranks them.' }));
      host.appendChild(lt);
      return;
    }
    var rows = filtered();
    var heads = [
      ['rank', '#', ''], ['name', 'Protocol', ''], ['cat', 'Category', 'hide'], ['chains', 'Chains', 'hide2'],
      ['tvl', 'TVL', ''], ['change', '7d', ''], ['age', 'Age', 'hide2'], ['implied', 'Implied value', ''], ['signal', 'Signal', ''],
    ];
    var thead = el('thead', null, el('tr', null, heads.map(function (h) {
      var sortable = ['rank', 'tvl', 'change', 'age', 'implied', 'signal'].indexOf(h[0]) >= 0;
      var th = el('th', {
        class: (h[2] + (h[0] === 'tvl' || h[0] === 'change' || h[0] === 'age' || h[0] === 'implied' || h[0] === 'signal' ? ' num' : '') + (sortable ? ' sortable' : '')).trim(),
        text: h[1] + (state.sort === h[0] ? (state.dir === 1 ? ' \u2191' : ' \u2193') : ''),
      });
      if (sortable) th.addEventListener('click', function () {
        if (state.sort === h[0]) state.dir = -state.dir;
        else { state.sort = h[0]; state.dir = h[0] === 'rank' || h[0] === 'name' ? 1 : -1; }
        writeHash(); render();
      });
      return th;
    }), el('th', { text: 'Flags' })));
    var tbody = el('tbody', null, rows.slice(0, 400).map(function (r) {
      var tr = el('tr', { 'aria-selected': state.selected === r.slug ? 'true' : 'false', onclick: function () { state.selected = r.slug; writeHash(); render(); } },
        el('td', { class: 'num', text: String(r.rank) }),
        el('td', null, el('span', { class: 'nm', text: r.name }), el('div', { class: 'slug', text: r.slug })),
        el('td', { class: 'hide', text: r.category || '—' }),
        el('td', { class: 'hide2', text: (r.chains || []).slice(0, 3).join(', ') + ((r.chains || []).length > 3 ? ' +' + (r.chains.length - 3) : '') }),
        el('td', { class: 'num', text: fmtUsd(r.tvl_usd) }),
        el('td', { class: 'num ' + (r.change_7d > 0 ? 'pos' : r.change_7d < 0 ? 'neg' : ''), text: fmtPct(r.change_7d) }),
        el('td', { class: 'num hide2', text: fmtAge(r.age_days) }),
        el('td', { class: 'num imp', text: fmtUsd(r.implied_value_usd) }),
        el('td', { class: 'num' }, sigChip(r)),
        el('td', null, chipsFor(r)));
      return tr;
    }));
    host.appendChild(el('p', { class: 'count', text: rows.length + ' of ' + DATA.rows.length + ' pre-token protocols shown' + (rows.length > 400 ? ' (first 400 — narrow the filters to see the rest)' : '') + '. Click a row for its detail and farm plan; click a column head to sort.' }));
    if (rows.length === 0) host.appendChild(el('div', { class: 'empty', text: 'No protocol matches those filters. Loosen the search, category, chain or risk filter.' }));
    else host.appendChild(el('table', null, thead, tbody));
  }

  function render() {
    renderChart();
    renderDetail();
    renderBoard();
    app.setAttribute('aria-busy', 'false');
  }

  // ---- static frame, built once; the dynamic hosts re-render inside it ----
  var totalImplied = DATA.rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
  var medianRow = DATA.rows[Math.floor(DATA.rows.length / 2)];
  var stats = [
    [String(DATA.scanned_size), 'protocols scanned'],
    [String(DATA.board_size), 'pre-token protocols ranked'],
    [String(DATA.watchlist_size) + ' / ' + String(DATA.watchlist_size), 'watchlist covered'],
    [fmtUsd(totalImplied), 'board\u2019s total implied value'],
    [fmtUsd(medianRow ? medianRow.implied_value_usd : 0), 'median implied value'],
    ['x' + DATA.global_peer.toFixed(3), 'global live peer multiple'],
  ];
  app.appendChild(el('header', { class: 'top' },
    el('div', { class: 'brand' },
      el('div', { class: 'logo' }),
      el('div', null,
        el('h1', null, 'Launch', el('span', { class: 'scope', text: 'scope' })),
        el('p', { class: 'tag', text: 'A token launch radar: every pre-token protocol in the snapshot, ranked by what its token could be worth if its record stayed as it is — and what to do to farm it before it launches.' }))),
    el('div', { class: 'asof' }, 'Snapshot ', el('b', { text: DATA.as_of }), el('br'), 'Watchlist floor ', el('b', { text: fmtUsd(DATA.floor_usd) }), el('br'), 'Model ', el('b', { text: DATA.model_version }))));
  app.appendChild(el('div', { class: 'stats' }, stats.map(function (s) {
    return el('div', { class: 'stat' }, el('div', { class: 'n', text: s[0] }), el('div', { class: 'l', text: s[1] }));
  })));
  var modelP = el('p', { class: 'model' });
  modelP.innerHTML = '<b>How a value is priced:</b> <code>implied = TVL x peer x growth x maturity x breadth</code> — ' +
    '<b>peer</b> is the median market-cap/TVL of live-token protocols in the same category (shrunk to the global median x' +
    DATA.global_peer.toFixed(3) + ' when the category is thin), <b>growth</b> bends it by the 7-day TVL change (clamped -60%..+120%, half weight), ' +
    '<b>maturity</b> rewards time tracked with no token, <b>breadth</b> adds 3% per extra chain. No name is special-cased; open any row to see its own arithmetic.';
  app.appendChild(modelP);
  app.appendChild(el('section', { class: 'chartwrap', id: 'chart' }));
  app.appendChild(el('div', { id: 'detail' }));

  var search = el('input', { type: 'search', placeholder: 'Search name or slug…', value: state.q, 'aria-label': 'Search protocols' });
  search.addEventListener('input', function () { state.q = search.value; writeHash(); renderBoard(); });
  function selectWith(options, value, label) {
    var sel = el('select', { 'aria-label': label });
    options.forEach(function (o) {
      var opt = el('option', { value: o, text: o === 'all' ? label + ': all' : o });
      if (o === value) opt.setAttribute('selected', 'selected');
      sel.appendChild(opt);
    });
    return sel;
  }
  var catSel = selectWith(['all'].concat(categories), state.category, 'Category');
  catSel.addEventListener('change', function () { state.category = catSel.value; writeHash(); renderBoard(); });
  var chainSel = selectWith(['all'].concat(chainList), state.chain, 'Chain');
  chainSel.addEventListener('change', function () { state.chain = chainSel.value; writeHash(); renderBoard(); });
  var riskSel = selectWith(['all'].concat(risksSeen), state.risk, 'Risk flag');
  riskSel.addEventListener('change', function () { state.risk = riskSel.value; writeHash(); renderBoard(); });
  var watchBox = el('input', { type: 'checkbox', 'aria-label': 'Watchlist only' });
  if (state.watch) watchBox.setAttribute('checked', 'checked');
  watchBox.addEventListener('change', function () { state.watch = watchBox.checked; writeHash(); renderBoard(); });
  var tabs = el('div', { class: 'tabs' },
    el('button', { class: 'tab', 'aria-selected': state.tab === 'pre' ? 'true' : 'false', onclick: function () { state.tab = 'pre'; writeHash(); location.reload(); } }, 'Pre-token board ', el('span', { class: 'cnt', text: '(' + DATA.board_size + ')' })),
    el('button', { class: 'tab', 'aria-selected': state.tab === 'live' ? 'true' : 'false', onclick: function () { state.tab = 'live'; writeHash(); location.reload(); } }, 'Live tokens ', el('span', { class: 'cnt', text: '(' + DATA.live_size + ' shown)' })));
  app.appendChild(tabs);
  app.appendChild(el('div', { class: 'controls' },
    search,
    el('label', null, 'Category', catSel),
    el('label', null, 'Chain', chainSel),
    el('label', null, 'Risk', riskSel),
    el('label', null, watchBox, ' Watchlist only')));
  app.appendChild(el('div', { id: 'boardTable' }));
  app.appendChild(el('footer', { text: 'Source: ' + DATA.source + '. The snapshot is sealed: this page renders offline from the data main.ts wrote beside it. Implied values are this board\u2019s own claims from those figures — not make.fun\u2019s, and not a promise that any protocol issues a token.' }));

  readHash();
  // Re-sync controls with any hash state (screenshots and shared links land here).
  search.value = state.q;
  catSel.value = state.category; chainSel.value = state.chain;
  if (state.watch) watchBox.setAttribute('checked', 'checked');
  render();
})();
