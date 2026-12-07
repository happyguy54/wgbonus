/* The "Kolik stíhaček poslat" calculator on the Poznatky tab (page.js).
 * Numbers are #95's nálety on .ghost from 7.12.2026.
 */
const P = require('../page.js');
const { ok, eq, section, done } = require('./helpers').harness();

section('his cap: 16 % of his jets at ~3.44× his jets');
eq('cap ratio', P.CAP_RATIO, 3.44, 0.01);
eq('at the cap he loses 16 %', P.killed(3.44 * 10000, 10000), 1600, 5);
eq('above the cap still 16 %', P.killed(60000, 14330), 0.16 * 14330, 1e-6);
eq('7.12 raid 1: 78k vs 31 448 jets ≈ 3.8k killed (3 830 seen)', P.killed(78000, 31448), 3830, 150);

section('start of the 7.12 round, strong general');
{
    const p = P.naletPlan({ J: 31448, B: 20663, hisPct: 465, yourPct: 210, robo: true, econ: false, margin: 1.25 });
    eq('your bonus ×3.72', p.yours, 3.72, 1e-9);
    eq('his strength in your jets', p.unit, (31448 + 20663 / 2) * 5.65 / 3.72, 1e-6);
    eq('at least 1.25× ≈ 79.3k', p.min, 79318, 50);
    eq('his cap ≈ 108k', p.cap, 3.44 * 31448, 300);
    ok('no stock given: a range, no single number', p.send === null && !p.short);
    const q = P.naletPlan({ J: 31448, B: 20663, hisPct: 465, yourPct: 210, robo: true, margin: 1.25, stock: 70000 });
    ok('70k is short of 1.25×', q.short && q.send === null);
    const r = P.naletPlan({ J: 31448, B: 20663, hisPct: 465, yourPct: 210, robo: true, margin: 1.2, stock: 78000 });
    eq('78k at 1.2×: send all of it', r.send, 78000);
    eq('…which is ~1.23× his strength', r.strength, 1.229, 0.005);
}

section('late in the round, economic general: winning safely needs more than his cap');
{
    const p = P.naletPlan({ J: 14330, B: 16994, hisPct: 404, yourPct: 210, robo: true, econ: true, margin: 1.25, stock: 70000 });
    eq('economic general ÷1.40', p.yours, 3.72 / 1.4, 1e-9);
    ok('cap below the safe minimum', p.capBelowMin);
    eq('send the minimum ≈ 54k (60k was sent)', p.send, 54100, 300);
}

section('strong general late in the round: send his cap, not all you have');
{
    const p = P.naletPlan({ J: 14330, B: 16994, hisPct: 404, yourPct: 210, robo: true, margin: 1.25, stock: 70000 });
    ok('cap above the minimum', !p.capBelowMin);
    eq('send the cap ≈ 49k', p.send, 3.44 * 14330, 200);
}

section('missing inputs');
ok('no jets → null', P.naletPlan({ J: 0, B: 1, hisPct: 400, yourPct: 200 }) === null);
ok('blank bonus fields → null (not 0 %)', P.naletPlan({ J: 1000, B: 1, hisPct: '', yourPct: '' }) === null);
ok('a real 0 % bonus is fine', P.naletPlan({ J: 1000, B: 0, hisPct: 0, yourPct: 0 }) !== null);
ok('nonsense bonus → null', P.naletPlan({ J: 1000, B: 1, hisPct: 'x', yourPct: 200 }) === null);

done();
