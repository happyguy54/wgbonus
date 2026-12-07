/* The nálet round planner on the Poznatky tab (page.js).
 * Numbers are #95's nálety on .ghost from 7.12.2026 (spy report 11:59).
 */
const P = require('../page.js');
const { ok, eq, section, done } = require('./helpers').harness();

const GHOST = {
    J: 31448, B: 20663, Z: 2243, land: 16177, S: 99.38, pd: 1793414, hisPct: 465, w: 40, hisRank: 12,
    yourPct: 121.4, robo: true, strateg: true, genLevel: 8, pa: 1095000, yourRank: 12,
    mozek: true, line: true, war: 1,
    prod: 1150, army: 210000, drop: 4.5, dotace: 'from90', target: 98, r0: 100,
    margin: 1.2, raids: 10, cutoff: 80,
};
const plan = extra => P.planRound(Object.assign({}, GHOST, extra));

section('his cap: 16 % of his jets at ~3.44× his jets');
eq('cap ratio', P.CAP_RATIO, 3.44, 0.01);
eq('at the cap he loses 16 %', P.killed(3.44 * 10000, 10000), 1600, 5);
eq('above the cap still 16 %', P.killed(60000, 14330), 0.16 * 14330, 1e-6);
eq('7.12 raid 1: 78k vs 31 448 jets ≈ 3.8k killed (3 830 seen)', P.killed(78000, 31448), 3830, 150);

section('generals multiply (help 6.3)');
eq('Stratég 8 = ×1.40', P.generalMul({ strateg: true }, 8, 1, 2), 1.4, 1e-12);
eq('help example: Osvoboditel 5 and Stratég 5 = ×1.5', P.generalMul({ strateg: true, osvoboditel: true }, 5, 1, 2), 1.5, 1e-12);
eq('Nacionalista 5 + Osvoboditel 5 = 1.15 × 1.20', P.generalMul({ nacionalista: true, osvoboditel: true }, 5, 1, 2), 1.38, 1e-12);
eq('Osvoboditel does nothing against a less prestigious country', P.generalMul({ osvoboditel: true }, 5, 2, 1), 1, 1e-12);
eq('no attack general (economic) = ×1', P.generalMul({}, 10, 1, 2), 1, 1e-12);

section('XP: the nálet preset (4.12)');
{
    // 7.12 12:08:31: he lost 3 830 jets, 766 bunkers, 112 bases; you 11 788 jets; 16 502 XP
    const D = 3.5 * (3830 + 766) + 5 * 112, A = 3.5 * 11788;
    const x = P.xpRaid({ D, A, pa: 1095000, pd: 1793000, war: 1, mozek: true, line: true });
    eq('raid 1 ≈ 16.5k (16 502 seen)', x, 16502, 0.01 * 16502);
    ok('no prestiž, no XP', P.xpRaid({ D, A, pa: 0, pd: 1793000 }) === null);
    const big = P.xpRaid({ D: 40000, A: 60000, pa: 1e6, pd: 1e6, war: 1 });
    eq('above 18k only half counts', big, 18000 + 0.5 * (0.36 * 60000 - 18000), 1e-6);
    eq('rank rule: 12 vs 9 = −10 %', P.rankPenalty(12, 9), -10);
    eq('rank rule: a lead of 1 is free', P.rankPenalty(12, 11), 0);
    const plain = P.xpRaid({ D, A, pa: 1095000, pd: 1793000, war: 1 });
    const both = P.xpRaid({ D, A, pa: 1095000, pd: 1793000, war: 1, line: true, rankPen: -10 });
    eq('line cut and rank rule: only the lower one counts', both / plain, 0.9, 1e-9);
}

section('replay of 7.12 with the jets really sent (raids 4–5 assumed)');
{
    const lost = [11788, 11026, 10446, 14507, 13676, 11629, 9889, 8731, 7893];
    const xp = [16502, 16039, 15684, 16461, 15504, 14205, 12195, 10643, 9332];
    const killedSeen = [3830, 3700, 3608, 3250, 2730];
    const p = plan({ econFrom: 4, raids: 9, sends: [78000, 76680, 76613, 76000, 72000, 60000, 55000, 49500, 45000] });
    ok('9 raids', p.rows.length === 9);
    p.rows.forEach((r, k) => {
        if (k === 3 || k === 4) return;            // sends not known
        eq(`raid ${k + 1}: your losses within 5 %`, r.la / lost[k], 1, 0.05);
    });
    p.rows.slice(0, 5).forEach((r, k) => eq(`raid ${k + 1}: his jets lost within 3 %`, r.lj / killedSeen[k], 1, 0.03));
    p.rows.slice(0, 3).forEach((r, k) => eq(`raid ${k + 1}: XP within 5 %`, r.xp / xp[k], 1, 0.05));
    eq('economic raids: your bonus ÷1.40', p.rows[5].Y, p.rows[0].Y / 1.4, 1e-9);
    eq('his bonus falls to ~+378 % by raid 9 (user: ~+404 % after 5–6)', p.rows[8].H, 4.78, 0.03);
}

section('the default plan: start at 1.2× and hold it until his cap');
{
    const p = plan({});
    const unit = (31448 + 20663 / 2) * 5.65 / (2.214 * 1.2 * 1.4);
    eq('start = 1.2 × his strength ≈ 76.2k', p.start, 1.2 * unit, 0.001 * unit);
    eq('raid 1 at exactly 1.2×', p.rows[0].strength, 1.2, 1e-9);
    ok('every raid at least 1.2×', p.rows.every(r => r.strength >= 1.2 - 1e-9));
    ok('never more than the start or his cap (unless the minimum needs it)',
        p.rows.every(r => r.send <= Math.max(r.min, Math.min(p.start, r.cap)) + 1e-6));
    ok('raids 1–3 the same, then his cap', p.rows[1].send === p.rows[0].send && p.rows[3].atCap);
    eq('raid 1: 36 % of the army → readiness ~83.7 %', p.rows[0].rAfter, 100 - 4.5 * 10 * p.start / 210000, 1e-9);
    // ~83.7 → 4 passive turns of +2 → ~91.7, then +1 +2 dotace twice → ~97.7, then the part of one more
    const ra = p.rows[0].rAfter;
    eq('…6.1 turns back to 98 % (4 passive, 2 with dotace, then a tenth of one more)', p.rows[0].readyTurns, 6 + (98 - ra - 14) / 3, 1e-9);
    eq('dotace every turn: 4.1', plan({ dotace: 'always' }).rows[0].readyTurns, 4 + (98 - ra - 14) / 3, 1e-9);
    p.rows.forEach(r => eq(`raid ${r.i}: cost = max(2 + re-ready, (losses − jets made beyond earlier losses) ÷ production)`,
        r.cost, Math.max(2 + r.readyTurns, Math.max(0, r.la - r.bank) / 1150), 1e-9));
    ok('raids 1–3 rebuild their own losses (nothing made beyond them yet)', p.rows.slice(0, 3).every(r => r.bank === 0 && r.byLoss));
    ok('XP per turn = XP ÷ cost', p.rows.every(r => Math.abs(r.xpPerTurn - r.xp / r.cost) < 1e-9));
    ok('stop between raid 5 and 9 of 10', p.stop >= 5 && p.stop <= 9);
    eq('the bar is 80 % of the first 3 raids\' XP per turn', p.lambda, 0.8 * p.rows[2].cumXp / p.rows[2].cumT, 1e-9);
    ok('the raid after the stop is below the bar', p.rows[p.stop].xpPerTurn < p.lambda);
    ok('the stop is where XP − bar × turns peaks', p.rows.every(r => r.cumXp - p.lambda * r.cumT <= p.net + 1e-6));
}

section('send size: every size from the minimum to his cap, one bar for all');
{
    const b = P.planBest(Object.assign({}, GHOST));
    const first = b.sweep[0], last = b.sweep[b.sweep.length - 1];
    eq('smallest = 1.2× his strength', first.start / first.first.unit, 1.2, 1e-9);
    eq('largest = his cap (3.44 × his jets)', last.start, last.first.cap, 1e-6);
    ok('one bar for every size', b.sweep.every(q => q.lambda === b.lambda));
    eq('bar = 80 % of the best first 3 raids of any size', b.lambda, 0.8 * Math.max(...b.sweep.map(q => q.lead)), 1e-9);
    ok('every size stops where its raid falls below the bar',
        b.sweep.every(q => q.stop === q.rows.length || q.rows[q.stop].xpPerTurn < b.lambda));
    ok('the plan is the size with the most XP above the bar', b.plan === b.sweep[b.bestIdx]
        && b.sweep.every(q => q.net <= b.plan.net));
    // .ghost 7.12 with Stratég: the 1.2× minimum already loses ~11.7k jets, so
    // turns grow with the send and more jets do not pay
    ok('7.12: best between 1.2× and 1.3×', b.plan.start / b.plan.first.unit < 1.3);
    const at14 = P.planRound(Object.assign({}, GHOST, { start: 1.4 * first.first.unit, lambda: b.lambda }));
    const k = b.plan.stop - 1;
    ok('7.12: 1.4× gives more XP in the same raids…', at14.rows[k].cumXp > b.plan.rows[k].cumXp);
    ok('…but the extra comes at less than the bar per extra turn',
        (at14.rows[k].cumXp - b.plan.rows[k].cumXp) / (at14.rows[k].cumT - b.plan.rows[k].cumT) < b.lambda);
    // a stronger attacker: the 1.2× minimum is small next to his cap, re-ready
    // sets the turns, and more jets are nearly free
    const strong = P.planBest(Object.assign({}, GHOST, { yourPct: 210, army: '' }));
    ok('strong attacker: the best size is well above the minimum', strong.plan.start / strong.plan.first.unit > 1.5);
    // the user's test 7.12: +200 % against +200 %, dotace every turn. Losses are
    // small, re-ready sets the turns; whole turns went 2, 3, 2 … and the stop
    // jumped 1 → 5 → 1 between sizes, with negative gains.
    const u = P.planBest(Object.assign({}, GHOST, { yourPct: 200, hisPct: 200, dotace: 'always' }));
    ok('user test: no size shows a loss against the bar', u.sweep.every(q => q.net >= 0));
    ok('user test: from raid 2 on, XP per turn only falls (no 2-3-2 zigzag)', u.sweep.every(q =>
        q.rows.slice(2).every((r, k) => r.xpPerTurn <= q.rows[k + 1].xpPerTurn * 1.001)));
    ok('user test: the best size is near his cap', u.plan.start / u.plan.first.unit > 3);
    ok('user test: rounds get longer with size up to the best', u.sweep[0].stop <= u.plan.stop);
    // the raid table is a real run: whole turns (the user: "for a real run there cannot be decimals")
    const run = b.run;
    ok('real run: whole turns everywhere', run.rows.every(r => Number.isInteger(r.cost) && Number.isInteger(r.readyTurns) && Number.isInteger(r.T)));
    ok('real run: re-ready in whole turns, excess kept', run.rows.every(r => r.readyTurns === P.reReady(r.rAfter, 98, 'from90').turns));
    ok('real run: same size and stop as the averaged plan', run.start === b.plan.start && run.stop === b.plan.stop);
    eq('real run: within 3 turns of the averaged plan over the round',
        run.rows[run.stop - 1].cumT, b.plan.rows[b.plan.stop - 1].cumT, 3);
    eq('real run: leftover production carried, not rounded up each raid (≤ ½ turn per raid over)',
        run.rows[run.stop - 1].cumT - b.plan.rows[b.plan.stop - 1].cumT, 0, 0.5 * run.stop);
    const own = P.planBest(Object.assign({}, GHOST, { start: 90000 }));
    ok('a start in the form: that plan, the best size beside it', own.own && Math.abs(own.plan.start - 90000) < 1e-6
        && own.sweep[own.bestIdx].net >= own.plan.net);
}

section('readiness: passive gain by band, dotace +2, floor 40 %');
eq('99 % → +1', P.readyGain(99.5), 1);
eq('90 % → +1', P.readyGain(90), 1);
eq('89.9 % → +2', P.readyGain(89.9), 2);
eq('75 % → +3', P.readyGain(75), 3);
eq('62 % → +4', P.readyGain(62), 4);
eq('45 % → +6 (help: at most 6)', P.readyGain(45), 6);
eq('100 % → nothing', P.readyGain(100), 0);
eq('87 % → 98 %, dotace from 90: 5 turns (the user\'s 2 + 5)', P.reReady(87, 98, 'from90').turns, 5);
eq('83 % → 98 %, dotace every turn: 5 turns', P.reReady(83, 98, 'always').turns, 5);
eq('83 % → 98 %, no dotace: 11 turns', P.reReady(83, 98, 'never').turns, 11);
eq('already there: 0 turns', P.reReady(98.5, 98, 'from90').turns, 0);
eq('planner counts the last turn in part: 87 → 98 in 4⅓', P.reReadyFrac(87, 98, 'from90').turns, 4 + 1 / 3, 1e-9);
eq('…and ends exactly at the target', P.reReadyFrac(87, 98, 'from90').r, 98);
eq('not even raid 1 above the bar: 0 raids', P.stopAt([{ xp: 100, cumXp: 100, cumT: 1 }], 200), 0);
eq('sending 3× the army still leaves 40 %', plan({ army: 25000 }).rows[0].rAfter, 40);

section('switching to the economic general');
{
    const a = plan({}), b = plan({ econFrom: 4 });
    ok('raids 1–3 unchanged', b.rows[2].xp === a.rows[2].xp);
    eq('raid 4: the minimum is 1.40× higher', b.rows[3].min / a.rows[3].min, 1.4, 1e-9);
    ok('raid 4 loses more and costs more turns', b.rows[3].la > a.rows[3].la * 1.3 && b.rows[3].cost > a.rows[3].cost);
    ok('lower XP per turn over the round', b.rows[b.stop - 1].cumRate < a.rows[a.stop - 1].cumRate);
}

section('"jen dopřipravit": send what is left, never below 1.2×');
{
    const p = plan({ mode: 'ready' });
    ok('raid 2 sends less than raid 1', p.rows[1].send < p.rows[0].send);
    ok('still at least 1.2× in every raid', p.rows.every(r => r.strength >= 1.2 - 1e-9));
    ok('raid 1 played only 2 + re-ready turns', p.rows[0].T === 2 + p.rows[0].readyTurns);
}

section('inputs');
ok('no jets → null', P.planRound(Object.assign({}, GHOST, { J: '' })) === null);
ok('blank bonus → null', P.planRound(Object.assign({}, GHOST, { yourPct: '' })) === null);
ok('0 % bonus is a bonus', plan({ yourPct: 0 }) !== null);
{
    const p = plan({ army: '' });
    ok('no army size: re-ready 5 turns', p.rows.every(r => r.readyTurns === 5) && !p.readinessKnown);
    const q = plan({ pa: '' });
    ok('no prestiž: units but no XP', q.rows.length > 0 && q.rows[0].xp === null);
    const s = plan({ start: 60000 });
    ok('a start below the minimum is flagged and raised', s.startShort && s.start > 60000);
    ok('Robokracie cannot have Nacionalista', plan({ nacionalista: true }).roboGenClash);
    ok('form strings work', P.planRound(Object.fromEntries(Object.entries(GHOST).map(([k, v]) => [k, typeof v === 'boolean' ? v : String(v)]))).rows.length === 10);
}

process.exit(done() ? 1 : 0);
