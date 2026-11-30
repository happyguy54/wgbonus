// node analyza/tyl-pripravenost.js - the týl decline against the target's readiness
// drops and the attacker's own prestiž (2026-11-30, README 'Outliers, "no war"…').
// Needs xp-rows.json and xp-def.json from xp-data.js.
// Does the týl decline follow the defender's readiness (lowered by týl/partisan)
// or the attacker's own state (refilled by his turns)?
const X = require('./xp-eval.js');
require('./xp-acc.js').build();
const below = r => r.xpAcc && r.pa < r.xpAcc && r.grp !== 'ghost';
const base = X.all(r => ['new', 'early', 'ghost'].includes(r.grp) && r.uspech === 1);
base.forEach(r => { r.q = r.xp / X.current(r); });
const ok = r => !r.floorHit && !below(r);
// 1) steps inside one attacker's týl run: dlnq vs the drop the previous attack caused
const by = {}; base.filter(r => r.typ === 'tyl').forEach(r => (by[r.runT] = by[r.runT] || []).push(r));
const steps = [];
Object.values(by).forEach(a => { a.sort((x, y) => x.ts - y.ts); for (let i = 1; i < a.length; i++) { const p = a[i - 1], r = a[i]; if (!ok(p) || !ok(r)) continue; steps.push({ r, p, i, dq: Math.log(r.q / p.q), prevDrop: p.pr, dpa: Math.log(r.pa / p.pa), gap: (r.ts - p.ts) / 1000 }); } });
const row = (lab, z) => z.length && console.log(lab.padEnd(46), 'n', String(z.length).padStart(3), ' median', (X.med(z.map(x => x.dq)) * 100).toFixed(1).padStart(5) + '%', ' mean', (z.reduce((s, x) => s + x.dq, 0) / z.length * 100).toFixed(1).padStart(5) + '%');
console.log('TÝL STEPS (same attacker, same target), by the readiness drop the PREVIOUS attack caused');
for (const [lo, hi] of [[0, 0], [1, 2], [3, 4], [5, 6], [7, 9]]) {
  row(`  prev drop ${lo}-${hi} %, attacker pa flat`, steps.filter(s => s.prevDrop >= lo && s.prevDrop <= hi && s.dpa <= 0.01));
  row(`  prev drop ${lo}-${hi} %, attacker pa rising`, steps.filter(s => s.prevDrop >= lo && s.prevDrop <= hi && s.dpa > 0.01));
}
// least squares dq = a*prevDrop + b*flat + c
const fitLS = z => { // 3 params
  const Xm = z.map(s => [s.prevDrop / 10, s.dpa <= 0.01 ? 1 : 0, 1]), y = z.map(s => s.dq);
  const n = 3, A = Array.from({ length: n }, () => Array(n).fill(0)), b = Array(n).fill(0);
  Xm.forEach((x, k) => { for (let i = 0; i < n; i++) { b[i] += x[i] * y[k]; for (let j = 0; j < n; j++) A[i][j] += x[i] * x[j]; } });
  for (let i = 0; i < n; i++) { let m = i; for (let k = i + 1; k < n; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k; [A[i], A[m]] = [A[m], A[i]]; [b[i], b[m]] = [b[m], b[i]]; for (let k = i + 1; k < n; k++) { const f = A[k][i] / A[i][i]; for (let j = i; j < n; j++) A[k][j] -= f * A[i][j]; b[k] -= f * b[i]; } }
  const w = Array(n).fill(0); for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let j = i + 1; j < n; j++) s -= A[i][j] * w[j]; w[i] = s / A[i][i]; } return w; };
const w = fitLS(steps.filter(s => s.prevDrop != null));
console.log(`  LS: dlnq = ${(w[0] * 100).toFixed(2)}% per 10 pts of prev drop + ${(w[1] * 100).toFixed(2)}% if attacker pa flat + ${(w[2] * 100).toFixed(2)}%`);
// 2) an attacker opening on a target another ally just hit with týl/partisan
console.log('\nFIRST ATTACK OF A RUN vs readiness the target already lost to OTHER allies in the last 30 min');
const all = base.filter(r => ['tyl', 'partyzansky'].includes(r.typ)).sort((a, b) => a.ts - b.ts);
const firsts = Object.values(by).map(a => a.sort((x, y) => x.ts - y.ts)[0]).filter(ok);
const typical = {}; firsts.forEach(f => (typical[f.grp + f.ut] = typical[f.grp + f.ut] || []).push(f.q));
const rowsOut = [];
firsts.forEach(f => {
  const prior = all.filter(o => o.cil === f.cil && o.ut !== f.ut && o.ts < f.ts && f.ts - o.ts <= 30 * 60e3);
  const lost = prior.reduce((s, o) => s + (o.pr || 0), 0);
  const t = typical[f.grp + f.ut]; const tm = X.med(t);
  rowsOut.push({ f, lost, n: prior.length, rel: f.q / tm });
});
for (const [lo, hi] of [[0, 0], [1, 9], [10, 19], [20, 99]]) {
  const z = rowsOut.filter(x => x.lost >= lo && x.lost <= hi);
  if (z.length) console.log(`  others took ${lo}-${hi} pts: n ${z.length}, first q / that attacker's usual first q: median ${X.med(z.map(x => x.rel)).toFixed(3)}`);
}
rowsOut.filter(x => x.lost >= 10).sort((a, b) => a.f.ts - b.f.ts).forEach(x => console.log('   ', x.f.cas, x.f.grp, '#' + x.f.ut, '->', '#' + x.f.cil, 'others took', x.lost, 'pts in', x.n, 'attacks; first q', x.f.q.toFixed(3), 'usual', X.med(typical[x.f.grp + x.f.ut]).toFixed(3)));
// 3) noční: is there a per-attack decline inside noční runs too?
console.log('\nNOČNÍ STEPS (same attacker, same target)');
const bn = {}; base.filter(r => r.typ === 'nocni').forEach(r => (bn[r.runT] = bn[r.runT] || []).push(r));
const ns = []; Object.values(bn).forEach(a => { a.sort((x, y) => x.ts - y.ts); for (let i = 1; i < a.length; i++) { const p = a[i - 1], r = a[i]; if (below(p) || below(r)) continue; ns.push({ r, p, dq: Math.log(r.q / p.q), dpa: Math.log(r.pa / p.pa), dA: Math.log(r.A / p.A), dD: Math.log(r.D / p.D) }); } });
row('  all', ns); row('  attacker pa flat', ns.filter(s => s.dpa <= 0.01)); row('  attacker pa rising', ns.filter(s => s.dpa > 0.01));
row('  pa flat, own losses flat (|dlnA|<5%)', ns.filter(s => s.dpa <= 0.01 && Math.abs(s.dA) < 0.05));
for (const g of ['new', 'early']) row('  ' + g + ' pa flat', ns.filter(s => s.r.grp === g && s.dpa <= 0.01));
console.log('\nPARTISAN STEPS');
const bp = {}; base.filter(r => r.typ === 'partyzansky').forEach(r => (bp[r.runT] = bp[r.runT] || []).push(r));
const ps = []; Object.values(bp).forEach(a => { a.sort((x, y) => x.ts - y.ts); for (let i = 1; i < a.length; i++) { const p = a[i - 1], r = a[i]; if (!ok(p) || !ok(r)) continue; ps.push({ r, p, dq: Math.log(r.q / p.q), dpa: Math.log(r.pa / p.pa), prevDrop: p.pr }); } });
row('  all', ps); row('  attacker pa flat', ps.filter(s => s.dpa <= 0.01)); row('  attacker pa rising', ps.filter(s => s.dpa > 0.01));
row('  pa flat, prev drop 0', ps.filter(s => s.dpa <= 0.01 && s.prevDrop === 0)); row('  pa flat, prev drop >0', ps.filter(s => s.dpa <= 0.01 && s.prevDrop > 0));
