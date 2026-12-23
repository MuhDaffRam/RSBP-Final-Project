(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Report = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function inputToFacts(onto, input) {
    var f = [];
    onto.airports.forEach(function (a) {
      f.push(['airport', a.code], ['locatedIn', a.code, a.country], ['airportType', a.code, a.type]);
      (a.terminals || []).forEach(function (t) { f.push(['hasTerminal', a.code, t]); });
    });
    f.push(['passport', 'ID']);
    f.push(['epassport', input.epassport ? 'yes' : 'no']);
    f.push(['purpose', 'tourism']);
    f.push(['stayDays', Number(input.stayDays) || 0]);
    f.push(['groupSize', Number(input.group) || 1]);
    f.push(['travelDate', input.date]);
    var n = input.route.length;
    input.route.forEach(function (r, i) {
      f.push(['role', r.code, i === 0 ? 'origin' : (i === n - 1 ? 'destination' : 'transit')]);
      if (i > 0 && i < n - 1) f.push(['through', r.code, r.through ? 'yes' : 'no']);
      if (i < n - 1) f.push(['leg', r.code, input.route[i + 1].code]);
    });
    (input.items || []).forEach(function (it, i) {
      f.push(['item', 'i' + (i + 1), it.type, Number(it.ml) || 0]);
    });
    return f;
  }

  function validate(onto, input) {
    var n = input.route.length;
    if (n < 2) return 'A route needs at least an origin and a destination.';
    var seen = {};
    for (var i = 0; i < n; i++) {
      var c = input.route[i].code;
      if (!c) return 'Select an airport for every point on the route.';
      if (!onto.airports.some(function (a) { return a.code === c; })) return 'Airport ' + c + ' is not in the knowledge base.';
      if (seen[c]) return 'Airport ' + c + ' appears more than once on the route.';
      seen[c] = true;
    }
    if (n > 4) return 'At most 2 transit airports.';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(input.date || ''))) return 'The departure date is not valid.';
    var stay = Number(input.stayDays);
    if (!isFinite(stay) || stay < 0 || stay > 365) return 'Length of stay must be 0 to 365 days.';
    var grp = Number(input.group);
    if (!isFinite(grp) || grp < 1 || Math.floor(grp) !== grp) return 'Group size must be at least 1.';
    for (var j = 0; j < (input.items || []).length; j++) {
      var it = input.items[j];
      if (it.type === 'liquid' && !(Number(it.ml) > 0)) return 'Liquid size must be more than 0 ml.';
    }
    return null;
  }

  function toposort(ids, edges) {
    var indeg = {}, out = {};
    ids.forEach(function (id) { indeg[id] = 0; out[id] = []; });
    edges.forEach(function (e) { out[e[0]].push(e[1]); indeg[e[1]]++; });
    var res = [], ready = ids.filter(function (id) { return indeg[id] === 0; });
    while (ready.length) {
      var id = ready.shift();
      res.push(id);
      out[id].forEach(function (m) { if (--indeg[m] === 0) { ready.push(m); ready.sort(function (a, b) { return ids.indexOf(a) - ids.indexOf(b); }); } });
    }
    return res;
  }

  var STATUS_RANK = { P: 0, S: 1, G: 2, K: 3 };

  function statusOf(ruleIds, ruleById) {
    var best = 'G', bestRank = 99;
    var weakest = null;
    ruleIds.forEach(function (id) {
      var r = ruleById[id];
      if (!r) return;
      if (weakest === null || STATUS_RANK[r.status] > STATUS_RANK[weakest]) weakest = r.status;
    });
    return weakest || best;
  }

  function sourcesOf(ruleIds, ruleById, sources) {
    var seen = {}, out = [];
    ruleIds.forEach(function (id) {
      var r = ruleById[id];
      if (!r) return;
      r.sources.forEach(function (sid) { if (!seen[sid] && sources[sid]) { seen[sid] = true; out.push(Object.assign({ id: sid }, sources[sid])); } });
    });
    return out;
  }

  function buildReport(kb, input, res) {
    var onto = kb.ontology, wm = res.wm;
    var ruleById = {};
    kb.rules.forEach(function (r) { ruleById[r.id] = r; });
    var order = toposort(onto.procedures.map(function (p) { return p.id; }), onto.precedes);
    var procById = {};
    onto.procedures.forEach(function (p) { procById[p.id] = p; });
    var n = input.route.length;

    var airports = input.route.map(function (r, idx) {
      var a = onto.airports.filter(function (x) { return x.code === r.code; })[0];
      var phase = wm.list('phase').filter(function (f) { return f[1] === r.code; }).map(function (f) { return f[2]; })[0] || null;
      var stepFacts = wm.list('step').filter(function (f) { return f[1] === r.code; });
      var seen = {};
      var steps = stepFacts.filter(function (f) { if (seen[f[2]]) return false; seen[f[2]] = true; return true; })
        .sort(function (x, y) { return order.indexOf(x[2]) - order.indexOf(y[2]); })
        .map(function (f) {
          var sup = wm.support(f);
          return { id: f[2], label: procById[f[2]].label, desc: procById[f[2]].desc, rules: sup, status: statusOf(sup, ruleById), sources: sourcesOf(sup, ruleById, kb.sources) };
        });
      var docs = wm.list('doc').filter(function (f) { return f[1] === r.code; }).map(function (f) {
        var sup = wm.support(f);
        return { id: f[2], label: onto.documents[f[2]].label, kind: onto.documents[f[2]].kind, note: f[3], rules: sup, status: statusOf(sup, ruleById), sources: sourcesOf(sup, ruleById, kb.sources) };
      });
      var infos = wm.list('info').filter(function (f) { return f[1] === r.code; }).map(function (f) {
        var sup = wm.support(f);
        return { topic: f[2], text: f[3], rules: sup, status: statusOf(sup, ruleById), sources: sourcesOf(sup, ruleById, kb.sources) };
      });
      var warns = wm.list('warn').filter(function (f) { return f[1] === r.code; }).map(function (f) {
        var sup = wm.support(f);
        return { airport: r.code, topic: f[2], text: f[3], rules: sup };
      });
      return { index: idx, code: r.code, airport: a, role: idx === 0 ? 'origin' : (idx === n - 1 ? 'destination' : 'transit'), through: !!r.through, phase: phase, steps: steps, docs: docs, infos: infos, warns: warns };
    });

    var items = wm.list('item').map(function (f) {
      var adv = wm.list('itemAdvice').filter(function (x) { return x[1] === f[1]; }).map(function (x) {
        var sup = wm.support(x);
        return { kind: x[2], text: x[3], rules: sup, status: statusOf(sup, ruleById), sources: sourcesOf(sup, ruleById, kb.sources) };
      });
      return { id: f[1], type: f[2], ml: f[3], advice: adv };
    });

    var warnings = [];
    airports.forEach(function (ap) { ap.warns.forEach(function (w) { warnings.push({ level: 'gap', airport: w.airport, text: w.text, rules: w.rules }); }); });
    var seenMeta = {};
    res.trace.forEach(function (t) {
      if ((t.rule.status === 'S' || t.rule.status === 'K') && !seenMeta[t.rule.id] && t.rule.category !== 'J' && t.rule.category !== 'P') {
        seenMeta[t.rule.id] = true;
        var src = t.rule.sources.map(function (sid) { return kb.sources[sid] ? kb.sources[sid].authority : sid; });
        warnings.push({ level: 'verify', airport: null, text: 'Rule ' + t.rule.id + ' relies on a non-official source (' + src.join('; ') + '). Confirm with the official authority before departure.', rules: ['W-00', t.rule.id] });
      }
    });

    var totalDocs = 0;
    airports.forEach(function (ap) { totalDocs += ap.docs.length; });
    var totalSteps = 0;
    airports.forEach(function (ap) { totalSteps += ap.steps.length; });

    return { airports: airports, items: items, warnings: warnings, trace: res.trace, order: order, totals: { steps: totalSteps, docs: totalDocs, warnings: warnings.length, rulesFired: res.trace.length } };
  }

  function fmtTerm(t) {
    if (Array.isArray(t)) return '[' + t.map(fmtTerm).join(', ') + ']';
    return String(t);
  }
  function fmtPattern(p) {
    if (Array.isArray(p)) return p[0] + '(' + p.slice(1).map(fmtTerm).join(', ') + ')';
    if (p.not) return '\u00AC(' + p.not.map(fmtPattern).join(' \u2227 ') + ')';
    if (p.test) return fmtTerm(p.test[1]) + ' ' + p.test[0] + ' ' + fmtTerm(p.test[2]);
    return JSON.stringify(p);
  }
  function formatRule(r) {
    return {
      ifText: r.if.map(fmtPattern),
      thenText: r.then.map(fmtPattern)
    };
  }

  return { inputToFacts: inputToFacts, validate: validate, buildReport: buildReport, toposort: toposort, formatRule: formatRule };
});

;
