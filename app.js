/* AirportGuide: web interface. Uses KB_ONTOLOGY, KB_RULES, Engine, Report (globals). */
(function () {
  'use strict';
  var KB = { ontology: self.KB_ONTOLOGY, rules: self.KB_RULES.rules, sources: self.KB_RULES.sources };
  var onto = KB.ontology;
  var today = new Date().toISOString().slice(0, 10);

  var PHASE = {
    'depart': 'Departure',
    'arrive-intl': 'Arrival (international)',
    'arrive-dom': 'Arrival (domestic)',
    'airside-transfer': 'Airside transit',
    'entry-transfer': 'Transit through immigration',
    'intl-dom-connect': 'International to domestic connection',
    'dom-intl-connect': 'Domestic to international connection',
    'dom-dom-connect': 'Domestic connection'
  };
  var ADVICE = { checked: 'Checked baggage', cabin: 'Allowed in cabin', declare: 'Must declare', check: 'Check the rules' };
  var STATUS = { P: 'Official authority', S: 'Confirm with an official source', G: 'Standard procedure', K: 'Conflict' };
  var CAT = { J: 'Classification', D: 'Documents', I: 'Items', P: 'Procedures', R: 'Airport information', W: 'Warnings' };

  var st = {
    route: [{ code: 'CGK' }, { code: 'SIN', through: true }, { code: 'SYD' }],
    date: today, stay: 14, group: 1, epass: false,
    items: [{ type: 'liquid', ml: 150 }, { type: 'food', ml: 0 }],
    tab: 'checklist', showJ: false, catFilter: 'all'
  };

  var PRESETS = [
    { name: 'CGK to SYD via SIN, staying airside', set: { route: [{ code: 'CGK' }, { code: 'SIN', through: true }, { code: 'SYD' }], stay: 14, group: 1, epass: false, items: [{ type: 'liquid', ml: 150 }, { type: 'food', ml: 0 }] } },
    { name: 'Same, but re-check bags at SIN', set: { route: [{ code: 'CGK' }, { code: 'SIN', through: false }, { code: 'SYD' }], stay: 14, group: 1, epass: false, items: [{ type: 'liquid', ml: 150 }, { type: 'food', ml: 0 }] } },
    { name: 'SUB to SIN via CGK (domestic then international)', set: { route: [{ code: 'SUB' }, { code: 'CGK', through: true }, { code: 'SIN' }], stay: 5, group: 1, epass: false, items: [{ type: 'liquid', ml: 80 }] } },
    { name: 'SIN to SUB via CGK (return)', set: { route: [{ code: 'SIN' }, { code: 'CGK', through: true }, { code: 'SUB' }], stay: 0, group: 1, epass: false, items: [] } },
    { name: 'CGK to HND with e-passport', set: { route: [{ code: 'CGK' }, { code: 'HND' }], stay: 10, group: 1, epass: true, items: [{ type: 'liquid', ml: 100 }] } },
    { name: 'CGK to ICN, group tour of 4', set: { route: [{ code: 'CGK' }, { code: 'ICN' }], date: '2026-12-28', stay: 7, group: 4, epass: false, items: [] } },
    { name: 'CGK to ICN, solo trip', set: { route: [{ code: 'CGK' }, { code: 'ICN' }], stay: 7, group: 1, epass: false, items: [] } },
    { name: 'SUB to DPS (domestic)', set: { route: [{ code: 'SUB' }, { code: 'DPS' }], stay: 0, group: 1, epass: false, items: [{ type: 'liquid', ml: 250 }] } }
  ];

  var $form = document.getElementById('form');
  var $result = document.getElementById('result');

  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function airportOptions(sel) {
    return '<option value="">Select airport</option>' + onto.airports.map(function (a) {
      return '<option value="' + a.code + '"' + (a.code === sel ? ' selected' : '') + '>' + a.code + ' \u2014 ' + esc(a.name) + ', ' + esc(onto.countries[a.country].name) + '</option>';
    }).join('');
  }
  function chip(s) { return ''; }
  function chipLama(s) { return '<span class="chip ' + s + '" title="' + esc(STATUS[s] || s) + '">' + s + '</span>'; }

  // ---------- Form ----------
  function renderForm() {
    var n = st.route.length;
    var stops = st.route.map(function (r, i) {
      var role = i === 0 ? 'Origin' : (i === n - 1 ? 'Destination' : 'Transit ' + i);
      var rm = (i > 0 && i < n - 1) ? '<button class="btn link" data-act="rm-stop" data-i="' + i + '" type="button">Remove</button>' : '';
      var th = (i > 0 && i < n - 1)
        ? '<label class="check"><input type="checkbox" id="through-' + i + '" data-act="through" data-i="' + i + '"' + (r.through ? ' checked' : '') + '><span>One booking, bags tagged through, onward boarding pass in hand</span></label>' : '';
      return '<div class="stop"><div class="tag"><span>' + role + '</span>' + rm + '</div>' +
        '<select id="stop-' + i + '" data-act="stop" data-i="' + i + '" aria-label="' + role + '">' + airportOptions(r.code) + '</select>' + th + '</div>';
    }).join('');
    var items = st.items.map(function (it, i) {
      return '<div class="itemrow"><select id="itype-' + i + '" data-act="itype" data-i="' + i + '" aria-label="Item type">' +
        '<option value="liquid"' + (it.type === 'liquid' ? ' selected' : '') + '>Liquid, perfume, gel</option>' +
        '<option value="food"' + (it.type === 'food' ? ' selected' : '') + '>Food</option></select>' +
        (it.type === 'liquid' ? '<input type="number" id="iml-' + i + '" data-act="iml" data-i="' + i + '" min="1" max="5000" value="' + esc(it.ml) + '" aria-label="Container size in ml" placeholder="ml">' : '<span class="lbl">no size</span>') +
        '<button class="btn link" data-act="rm-item" data-i="' + i + '" type="button">Remove</button></div>';
    }).join('');
    $form.innerHTML =
      '<div class="panel"><h2>Route</h2>' + stops +
      (n < 4 ? '<button class="btn" data-act="add-stop" type="button">+ Add transit</button>' : '') + '</div>' +
      '<div class="panel"><h2>Trip</h2><div class="grid2">' +
      '<div class="field"><label for="date">Departure date</label><input type="date" id="date" data-act="date" value="' + esc(st.date) + '"></div>' +
      '<div class="field"><label for="stay">Length of stay (days)</label><input type="number" id="stay" data-act="stay" min="0" max="365" value="' + esc(st.stay) + '"></div>' +
      '<div class="field"><label for="group">Group size</label><input type="number" id="group" data-act="group" min="1" max="99" value="' + esc(st.group) + '"></div>' +
      '</div><label class="check" style="margin-top:12px"><input type="checkbox" id="epass" data-act="epass"' + (st.epass ? ' checked' : '') + '><span>I have an e-passport (chip logo on the cover)</span></label>' +
      '<p class="lbl" style="margin:10px 0 0">Nationality: Indonesian (ordinary passport). Purpose: tourism.</p></div>' +
      '<div class="panel"><h2>Baggage items</h2>' + items +
      '<button class="btn" data-act="add-item" type="button">+ Add item</button></div>' +
      '<div class="panel"><h2>Sample scenarios</h2><div class="chips">' +
      PRESETS.map(function (p, i) { return '<button class="preset" type="button" data-act="preset" data-i="' + i + '">' + esc(p.name) + '</button>'; }).join('') +
      '</div></div>';
  }

  function srcLinks(list) {
    if (!list || !list.length) return '<span class="lbl">-</span>';
    return '<div class="srcs">' + list.map(function (s) {
      return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + '</a>';
    }).join('') + '</div>';
  }
  function itemLabel(it) { return it.type === 'liquid' ? 'Liquid ' + it.ml + ' ml' : 'Food'; }
  function fmtFact(f) { return f[0] + '(' + f.slice(1).map(function (x) { return typeof x === 'string' && x.length > 60 ? x.slice(0, 57) + '...' : x; }).join(', ') + ')'; }

  function renderChecklist(rep) {
    var semua = [];
    rep.airports.forEach(function (x) { x.docs.forEach(function (d) { if (semua.indexOf(d.label) < 0) semua.push(d.label); }); });
    return rep.airports.map(function (ap, idx) {
      var a = ap.airport;
      var bawa = idx === 0 && semua.length ? '<div class="note"><b>Prepare before check-in (whole route)</b>' + semua.map(esc).join(', ') + '</div>' : '';
      var steps = ap.steps.length ? '<ol class="steps">' + ap.steps.map(function (s, i) {
        return '<li><input type="checkbox" id="chk-' + ap.code + '-' + i + '" aria-label="Done: ' + esc(s.label) + '">' +
          '<div><span class="t">' + esc(s.label) + '</span><div class="d">' + esc(s.desc) + '</div></div>' +
          '<div class="meta">' + (s.sources && s.sources.length && s.status !== 'G' ? srcLinks(s.sources) : '') + '</div></li>';
      }).join('') + '</ol>' : '<p class="lbl">No steps at this airport for this route.</p>';
      var notes = ap.infos.map(function (i) {
        return '<div class="note"><b>' + (i.topic === 'terminal' ? 'Terminal' : i.topic === 'transit' ? 'Transit' : 'Note') + ' ' + chip(i.status) + '</b>' + esc(i.text) + '</div>';
      }).join('');
      var docs = ap.docs.length ? '<div class="note"><b>Have ready at this airport</b>' + ap.docs.map(function (d) { return esc(d.label); }).join(' \u00B7 ') + '</div>' : '';
      return '<div class="leg"><div class="leg-head"><span class="iata">' + ap.code + '</span>' +
        '<div class="nm"><b>' + esc(a.name) + '</b><span>' + esc(a.city) + ', ' + esc(onto.countries[a.country].name) + '</span></div>' +
        '<span class="phase">' + esc(PHASE[ap.phase] || ap.role) + '</span></div>' + bawa + steps + docs + notes + '</div>';
    }).join('');
  }

  function renderDocs(rep) {
    var rows = [];
    rep.airports.forEach(function (ap) {
      ap.docs.forEach(function (d) {
        rows.push('<tr><td><span class="iata" style="font-size:15px">' + ap.code + '</span></td>' +
          '<td><span class="lead">' + esc(d.label) + '</span>' + (d.kind === 'basis' ? '<span class="lbl">Entry basis</span>' : '') + '</td>' +
          '<td>' + esc(d.note) + '</td><td>' + srcLinks(d.sources) + '</td></tr>');
      });
    });
    if (!rows.length) return '<div class="empty">No special documents for this route. Carry the ID your airline requires.</div>';
    return '<div class="tablewrap"><table><thead><tr><th>Airport</th><th>Document</th><th>Details</th><th>Source</th></tr></thead><tbody>' + rows.join('') + '</tbody></table></div>';
  }

  function renderItems(rep) {
    if (!rep.items.length) return '<div class="empty">No items yet. Add one in the left panel to see advice.</div>';
    return '<div class="tablewrap"><table><thead><tr><th>Item</th><th>Advice</th><th>Details</th><th>Source</th></tr></thead><tbody>' +
      rep.items.map(function (it) {
        if (!it.advice.length) return '<tr><td>' + esc(itemLabel(it)) + '</td><td colspan="3" class="lbl">No rule applies.</td></tr>';
        return it.advice.map(function (a) {
          return '<tr><td><span class="lead">' + esc(itemLabel(it)) + '</span></td><td>' + esc(ADVICE[a.kind] || a.kind) + '</td><td>' + esc(a.text) + '</td><td>' + srcLinks(a.sources) + '</td></tr>';
        }).join('');
      }).join('') + '</tbody></table></div>';
  }

  function renderTrace(rep) {
    var list = rep.trace.filter(function (t) { return st.showJ || t.rule.category !== 'J'; });
    var legend = '<div class="legend"><span>' + list.length + ' of ' + rep.trace.length + ' rules fired</span></div>';
    var filter = '<div class="filters"><label class="check"><input type="checkbox" id="showJ" data-act="showJ"' + (st.showJ ? ' checked' : '') + '><span>Show classification rules (J)</span></label></div>';
    return legend + filter + list.map(function (t) {
      var b = Object.keys(t.bindings).map(function (k) { return k + ' = ' + t.bindings[k]; }).join(', ');
      var fr = window.Report.formatRule(t.rule);
      return '<details class="tr"><summary><span class="n">' + t.n + '</span><span class="rid" style="font-size:13px;font-weight:700;color:var(--ink)">' + t.rule.id + '</span>' + chip(t.rule.status) +
        '<span class="ds">' + esc(t.rule.description) + '</span></summary><div class="body">' +
        (b ? '<div>Variable bindings: ' + esc(b) + '</div>' : '') +
        '<div class="code">IF     ' + esc(fr.ifText.join('\n       ')) + '\nTHEN   ' + esc(fr.thenText.join('\n       ')) + '</div>' +
        '<div style="margin-top:8px">New facts: ' + t.added.map(function (f) { return '<span class="rid">' + esc(fmtFact(f)) + '</span>'; }).join(' &middot; ') + '</div>' +
        (t.rule.sources.length ? '<div style="margin-top:6px">Source: ' + t.rule.sources.map(function (sid) { var s = KB.sources[sid]; return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + '</a> <span class="lbl">(accessed ' + s.accessed + ')</span>'; }).join('; ') + '</div>' : '') +
        '</div></details>';
    }).join('');
  }

  function renderKB(rep) {
    var cats = ['all', 'J', 'D', 'I', 'P', 'R', 'W'];
    var filter = '<div class="filters"><label class="lbl" for="catf">Rule category</label><select id="catf" data-act="catf" style="width:auto">' +
      cats.map(function (c) { return '<option value="' + c + '"' + (st.catFilter === c ? ' selected' : '') + '>' + (c === 'all' ? 'All (' + KB.rules.length + ')' : c + ' \u2014 ' + CAT[c]) + '</option>'; }).join('') + '</select></div>';
    var rules = KB.rules.filter(function (r) { return st.catFilter === 'all' || r.id.charAt(0) === st.catFilter; });
    var apRows = onto.airports.map(function (a) {
      return '<tr><td><span class="iata" style="font-size:14px">' + a.code + '</span></td><td>' + esc(a.icao) + '</td><td>' + esc(a.name) + ', ' + esc(a.city) + '</td><td>' + esc(onto.countries[a.country].name) + '</td><td>' + esc(a.type) + (a.terminals ? ' \u00B7 ' + a.terminals.join(', ') : '') + '</td></tr>';
    }).join('');
    var procName = {}; onto.procedures.forEach(function (p) { procName[p.id] = p.label; });
    return '<h3 class="sec" style="margin-top:0">Ontology</h3>' +
      '<div class="pillrow">' + onto.classes.map(function (c) { return '<span class="pill"><b>' + c.id + '</b>' + (c.sub.length ? ' \u2192 ' + c.sub.join(', ') : '') + '</span>'; }).join('') + '</div>' +
      '<h3 class="sec">Procedure order (precedes relation, topological sort)</h3>' +
      '<div class="pillrow">' + rep.order.map(function (id, i) { return '<span class="pill">' + (i + 1) + '. ' + esc(procName[id]) + '</span>'; }).join('') + '</div>' +
      '<h3 class="sec">Airport instances</h3><div class="tablewrap"><table><thead><tr><th>IATA</th><th>ICAO</th><th>Name</th><th>Country</th><th>Class</th></tr></thead><tbody>' + apRows + '</tbody></table></div>' +
      '<h3 class="sec">Rule base</h3>' + filter +
      rules.map(function (r) {
        var fr = window.Report.formatRule(r);
        return '<details class="tr"><summary><span class="rid" style="font-size:13px;font-weight:700;color:var(--ink)">' + r.id + '</span>' + chip(r.status) + '<span class="ds">' + esc(r.description) + '</span></summary><div class="body">' +
          '<div class="code">IF     ' + esc(fr.ifText.join('\n       ')) + '\nTHEN   ' + esc(fr.thenText.join('\n       ')) + '</div>' +
          (r.sources.length ? '<div style="margin-top:6px">Source: ' + r.sources.map(function (sid) { var s = KB.sources[sid]; return '<a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + '</a> <span class="lbl">(accessed ' + s.accessed + ')</span>'; }).join('; ') + '</div>' : '') +
          '</div></details>';
      }).join('');
  }

  function renderResult() {
    var input = { route: st.route, date: st.date, stayDays: st.stay, group: st.group, epassport: st.epass, items: st.items };
    var err = window.Report.validate(onto, input);
    if (err) { $result.innerHTML = '<div class="empty">' + esc(err) + '</div>'; return; }
    var res = window.Engine.run(KB.rules, window.Report.inputToFacts(onto, input));
    var rep = window.Report.buildReport(KB, input, res);
    var route = st.route.map(function (r) { return r.code; }).join('<i>\u2192</i>');
    var cek = rep.warnings.filter(function (w) { return w.level === 'verify'; }).length;
    rep.warnings = rep.warnings.filter(function (w) { return w.level !== 'verify'; });
    if (cek) rep.warnings.push({ level: 'verify', airport: null, text: 'Before you travel, confirm visa, document and baggage requirements with official immigration or airline websites.' });
    var alerts = rep.warnings.length ? '<div class="alerts">' + rep.warnings.map(function (w) {
      return '<div class="alert"><b>' + (w.level === 'verify' ? 'Verify' : 'Note') + '</b><span>' + (w.airport ? '<b style="display:inline;padding:0;margin-right:6px">' + w.airport + '</b>' : '') + esc(w.text) + '</span></div>';
    }).join('') + '</div>' : '';
    var tabs = [['checklist', 'Guide'], ['docs', 'Documents and visa'], ['items', 'Baggage items'], ['trace', 'Explanation'], ['kb', 'Knowledge base']];
    var body = st.tab === 'checklist' ? renderChecklist(rep) : st.tab === 'docs' ? renderDocs(rep) : st.tab === 'items' ? renderItems(rep) : st.tab === 'trace' ? renderTrace(rep) : renderKB(rep);
    $result.innerHTML =
      '<div class="summary"><div class="route">' + route + '</div><div class="counts">' + rep.totals.steps + ' steps \u00B7 ' + rep.totals.docs + ' documents \u00B7 ' + rep.totals.rulesFired + ' rules fired</div></div>' +
      alerts +
      '<div class="tabs" role="tablist">' + tabs.map(function (t) { return '<button class="tab" role="tab" id="tab-' + t[0] + '" aria-selected="' + (st.tab === t[0]) + '" data-act="tab" data-t="' + t[0] + '" type="button">' + t[1] + '</button>'; }).join('') + '</div>' +
      body +
      '<p class="foot">Academic tool. Rules come from public sources on the recorded access dates and may change. Official immigration, airport and airline information prevails.</p>';
  }

  // ---------- Event ----------
  function act(e) {
    var el = e.target.closest('[data-act]');
    if (!el) return;
    var a = el.getAttribute('data-act'), i = Number(el.getAttribute('data-i'));
    var type = e.type;
    if (type === 'click') {
      if (a === 'add-stop') { st.route.splice(st.route.length - 1, 0, { code: '', through: true }); renderForm(); renderResult(); }
      else if (a === 'rm-stop') { st.route.splice(i, 1); renderForm(); renderResult(); }
      else if (a === 'add-item') { st.items.push({ type: 'liquid', ml: 100 }); renderForm(); renderResult(); }
      else if (a === 'rm-item') { st.items.splice(i, 1); renderForm(); renderResult(); }
      else if (a === 'preset') {
        var p = PRESETS[i].set;
        st.route = JSON.parse(JSON.stringify(p.route)); st.stay = p.stay; st.group = p.group; st.epass = p.epass; st.items = JSON.parse(JSON.stringify(p.items)); st.date = p.date || today;
        renderForm(); renderResult();
      }
      else if (a === 'tab') { st.tab = el.getAttribute('data-t'); renderResult(); }
      return;
    }
    // change/input
    if (a === 'stop') { st.route[i].code = el.value; renderResult(); }
    else if (a === 'through') { st.route[i].through = el.checked; renderResult(); }
    else if (a === 'itype') { st.items[i].type = el.value; if (el.value === 'liquid' && !st.items[i].ml) st.items[i].ml = 100; renderForm(); renderResult(); }
    else if (a === 'iml') { st.items[i].ml = el.value; renderResult(); }
    else if (a === 'date') { st.date = el.value; renderResult(); }
    else if (a === 'stay') { st.stay = el.value; renderResult(); }
    else if (a === 'group') { st.group = el.value; renderResult(); }
    else if (a === 'epass') { st.epass = el.checked; renderResult(); }
    else if (a === 'showJ') { st.showJ = el.checked; renderResult(); }
    else if (a === 'catf') { st.catFilter = el.value; renderResult(); }
  }
  document.addEventListener('click', act);
  document.addEventListener('change', act);
  document.addEventListener('input', function (e) { if (e.target.type === 'number' || e.target.type === 'date') act(e); });

  renderForm();
  renderResult();
})();
