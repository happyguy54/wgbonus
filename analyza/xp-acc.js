// Accumulated rank XP per attacker at each attack: store gains (attacks of all types; defences only below rank 12)
// anchored at certain rank crossings, offset interpolated between anchors.
const X = require('./xp-eval.js');
const DEF = require('./xp-def.json');
const RMIN = { 1: 0, 2: 10000, 3: 20000, 4: 40000, 5: 80000, 6: 150000, 7: 250000, 8: 400000, 9: 600000, 10: 850000, 11: 1100000, 12: 1500000, 13: 2200000, 14: 3000000, 15: 3400000, 16: 3900000, 17: 4500000, 18: 5200000, 19: 6000000, 20: 7000000 };
const ageKey = r => r.age;
function build() {
  const ev = {};
  X.rows.filter(r => r.ut && r.age !== 'before').forEach(r => (ev[r.age + '|' + r.ut] = ev[r.age + '|' + r.ut] || []).push({ ts: r.ts, cas: r.cas, xp: r.xp, kind: 'a', row: r }));
  // rank of member at time: nearest certain attack reading before
  const rankAt = (key, ts) => { const a = (ev[key] || []).filter(e => e.kind === 'a' && e.row.hu && e.ts <= ts); return a.length ? a[a.length - 1].row.hu : null; };
  DEF.filter(d => d.us && d.age !== 'before').forEach(d => {
    const key = d.age + '|' + d.us;
    (ev[key] = ev[key] || []);
    ev[key].push({ ts: d.ts, cas: d.cas, xp: d.xp, kind: 'd' });
  });
  Object.values(ev).forEach(a => a.sort((x, y) => x.ts - y.ts));
  const out = {};
  for (const [key, list] of Object.entries(ev)) {
    // drop defence XP at rank >= 12
    list.forEach(e => { if (e.kind === 'd') { const rk = rankAt(key, e.ts); e.count = !(rk && rk >= 12); } else e.count = true; });
    let c = 0; list.forEach(e => { e.before = c; if (e.count) c += e.xp; });
    const atk = list.filter(e => e.kind === 'a' && e.row.hju === 1 && e.row.hu);
    const anchors = [];
    for (let i = 1; i < atk.length; i++) if (atk[i].row.hu > atk[i - 1].row.hu) {
      const r = atk[i].row.hu; const lo = RMIN[r] - atk[i].before, hi = RMIN[r] - atk[i - 1].before;
      // if rank jumped by more than one, only lower bound from r and upper from r-? keep simple
      anchors.push({ ts: atk[i].ts, cas: atk[i].cas, lo, hi, mid: (lo + Math.min(hi, lo + 20000)) / 2 });
    }
    out[key] = { list, anchors };
  }
  // offset at time ts: interpolate anchors (mid), but keep within [lo, hi] of each anchor; outside, nearest anchor
  const offAt = (key, ts) => {
    const a = out[key] && out[key].anchors; if (!a || !a.length) return null;
    if (ts <= a[0].ts) return a[0].mid;
    if (ts >= a[a.length - 1].ts) return a[a.length - 1].mid;
    for (let i = 1; i < a.length; i++) if (ts <= a[i].ts) { const f = (ts - a[i - 1].ts) / (a[i].ts - a[i - 1].ts); return a[i - 1].mid + f * (a[i].mid - a[i - 1].mid); }
  };
  // annotate rows
  for (const [key, o] of Object.entries(out)) o.list.forEach(e => { if (e.kind === 'a') { const off = offAt(key, e.ts); e.row.xpAcc = off === null ? null : e.before + off; e.row.xpAccLo = e.row.xpAcc; } });
  return out;
}
module.exports = { build, RMIN };
if (require.main === module) {
  const o = build();
  for (const [k, v] of Object.entries(o)) if (v.anchors.length) console.log(k, v.anchors.map(a => a.cas.slice(5, 16) + ' ' + (a.lo / 1e3).toFixed(1) + '..' + (a.hi / 1e3).toFixed(1)).join(' | '));
}
