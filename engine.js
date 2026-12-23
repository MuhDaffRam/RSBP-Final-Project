/* AirportGuide: forward chaining inference engine with reasoning trace. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Engine = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var isVar = function (x) { return typeof x === 'string' && x.charAt(0) === '?'; };
  var keyOf = function (f) { return JSON.stringify(f); };

  function WM() {
    this.keys = {};
    this.preds = {};
    this.why = {};
  }
  WM.prototype.add = function (fact, ruleId) {
    var k = keyOf(fact);
    if (ruleId) (this.why[k] = this.why[k] || []).indexOf(ruleId) < 0 && this.why[k].push(ruleId);
    if (this.keys[k]) return false;
    this.keys[k] = fact;
    (this.preds[fact[0]] = this.preds[fact[0]] || []).push(fact);
    return true;
  };
  WM.prototype.list = function (pred) { return this.preds[pred] || []; };
  WM.prototype.support = function (fact) { return this.why[keyOf(fact)] || []; };
  WM.prototype.all = function () { var s = this; return Object.keys(this.keys).map(function (k) { return s.keys[k]; }); };

  function subst(t, b) {
    if (Array.isArray(t)) return t.map(function (x) { return subst(x, b); });
    if (isVar(t)) {
      if (!(t in b)) throw new Error('Unbound variable: ' + t);
      return b[t];
    }
    if (typeof t === 'string' && t.indexOf('{?') >= 0) {
      return t.replace(/\{\?(\w+)\}/g, function (m, n) { var v = b['?' + n]; return v === undefined ? m : v; });
    }
    return t;
  }

  function unify(pat, fact, b) {
    if (pat.length !== fact.length) return null;
    var nb = Object.assign({}, b);
    for (var i = 0; i < pat.length; i++) {
      var p = pat[i], f = fact[i];
      if (isVar(p)) {
        if (p in nb) { if (nb[p] !== f) return null; } else nb[p] = f;
      } else if (p !== f) return null;
    }
    return nb;
  }

  function evalTest(t, b) {
    var op = t[0], x = subst(t[1], b), y = subst(t[2], b);
    switch (op) {
      case '>': return x > y;
      case '<': return x < y;
      case '>=': return x >= y;
      case '<=': return x <= y;
      case '=': return x === y;
      case '!=': return x !== y;
      case 'in': return y.indexOf(x) >= 0;
      case 'notin': return y.indexOf(x) < 0;
      default: throw new Error('Unknown operator: ' + op);
    }
  }

  // Pencocokan kondisi secara rekursif. {not:[...]} adalah negasi sebagai kegagalan.
  function match(conds, i, b, wm, out) {
    if (i === conds.length) { out.push(b); return; }
    var c = conds[i];
    if (Array.isArray(c)) {
      var facts = wm.list(c[0]);
      for (var j = 0; j < facts.length; j++) {
        var nb = unify(c, facts[j], b);
        if (nb) match(conds, i + 1, nb, wm, out);
      }
    } else if (c.not) {
      var sub = [];
      match(c.not, 0, b, wm, sub);
      if (sub.length === 0) match(conds, i + 1, b, wm, out);
    } else if (c.test) {
      if (evalTest(c.test, b)) match(conds, i + 1, b, wm, out);
    }
  }

  var STATUS_RANK = { P: 0, S: 1, G: 2, K: 3 };

  // Resolusi konflik: prioritas kategori, lalu spesifisitas, lalu kekuatan sumber, lalu id.
  function better(a, b) {
    if (a.rule.priority !== b.rule.priority) return a.rule.priority < b.rule.priority;
    if (a.rule.if.length !== b.rule.if.length) return a.rule.if.length > b.rule.if.length;
    if (STATUS_RANK[a.rule.status] !== STATUS_RANK[b.rule.status]) return STATUS_RANK[a.rule.status] < STATUS_RANK[b.rule.status];
    if (a.rule.id !== b.rule.id) return a.rule.id < b.rule.id;
    return a.k < b.k;
  }

  function run(rules, initialFacts) {
    var wm = new WM();
    initialFacts.forEach(function (f) { wm.add(f, null); });
    var fired = {};
    var trace = [];
    for (var cycle = 0; cycle < 10000; cycle++) {
      var best = null;
      for (var r = 0; r < rules.length; r++) {
        var sols = [];
        match(rules[r].if, 0, {}, wm, sols);
        for (var s = 0; s < sols.length; s++) {
          var k = rules[r].id + '|' + keyOf(sols[s]);
          if (fired[k]) continue;
          var cand = { rule: rules[r], b: sols[s], k: k };
          if (!best || better(cand, best)) best = cand;
        }
      }
      if (!best) break;
      fired[best.k] = true;
      var concl = best.rule.then.map(function (t) { return subst(t, best.b); });
      var added = [];
      concl.forEach(function (f) { if (wm.add(f, best.rule.id)) added.push(f); });
      if (added.length) trace.push({ n: trace.length + 1, rule: best.rule, bindings: best.b, added: added });
    }
    return { wm: wm, trace: trace };
  }

  return { run: run, WM: WM, subst: subst };
});

;
