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

section('Opevněné vojenské základny: a nálet takes 5 % of his bases, 10 % without');
{
    const a = plan({}), f = plan({ fortified: true }), u = plan({ fortified: false });
    eq('not given: 5 % (as before)', a.rows[0].lz, 0.05 * 2243, 1e-9);
    ok('checked: the same plan', f.rows.every((r, k) => r.xp === a.rows[k].xp && r.cost === a.rows[k].cost));
    eq('unchecked: 10 %', u.rows[0].lz, 0.10 * 2243, 1e-9);
    ok('unchecked: raid 1 gives more XP', u.rows[0].xp > a.rows[0].xp);
}

/* ------------------------------------------------------------------------
 * The combined round (planCombined): týl, noční tažení and nálet on one
 * target. #152's raids are #95's of 3.12 and 4.12 (analyza/attacks.json),
 * replayed as /tmp/.../fit/synth/check.js did (out-check.txt (2) and (4)).
 */
const ROUND = Object.assign({}, GHOST, { T: 5000, M: 60000, X: 400000, myJ: 80000, myM: 100000, myT: 30000 });
const REAL = Object.assign({}, GHOST, { T: 22119, M: 189663, X: 125846, myJ: 80000, myM: 150000, myT: 30000 });
const ms = f => { const t0 = performance.now(); const r = f(); return [r, performance.now() - t0]; };
const planStr = p => p ? p.blocks.map(b => `${b.type}${b.n}(${typeof b.pol === 'number' ? b.pol.toFixed(2) : b.pol})`).join(' ') : '-';

section('combined: the nálet alone at planBest\'s size, in whole turns, is planBest\'s run');
{
    const b = P.planBest(GHOST), R = P.planCombined(GHOST);
    eq('planBest\'s size is one of the nálet sizes (1.2× his strength)', R.naletRatio, 1.2, 1e-9);
    const { c, s } = P.roundState(GHOST);
    const rp = P.replayRound(c, s, [{ type: 'A', pol: R.naletRatio, n: b.run.rows.length }], true);
    ok('as many raids', rp.rows.length === b.run.rows.length, `${rp.rows.length} / ${b.run.rows.length}`);
    eq('costs 11, 9, 9, 8, 7, 6, 5, 4, 4 up to the stop (9 raids)', rp.rows.slice(0, b.run.stop).map(r => r.cost).join(), '11,9,9,8,7,6,5,4,4');
    b.run.rows.forEach((r, k) => {
        const q = rp.rows[k];
        ok(`raid ${k + 1}: the same send, cost and XP`, !!q && q.send === r.send && q.cost === r.cost && Math.abs(q.xp / r.xp - 1) < 1e-12,
            q ? `send ${q.send} / ${r.send}, cost ${q.cost} / ${r.cost}, XP ${q.xp} / ${r.xp}` : 'missing');
    });
    ok('his readiness stays 100 % (no týl): your losses as planRound', rp.rows.every((q, k) => q.lost === b.run.rows[k].la));
    // the round planner's nálet alone is that run (review: it chose 9× 'all', 102 541 XP in 64 turns)
    ok('the round planner\'s plan is the nálet planner\'s, marked so', R.plan === R.nalet.plan && R.plan.planner && R.plan.raids === b.run.stop, planStr(R.plan));
    ok('…raid for raid up to its stop: send, cost, XP', R.nalet.run.rows.length === b.run.stop && R.nalet.run.rows.every((q, k) =>
        q.send === b.run.rows[k].send && q.cost === b.run.rows[k].cost && Math.abs(q.xp / b.run.rows[k].xp - 1) < 1e-12));
    eq('…and its bar (only nálet is possible)', R.lambda, b.lambda, 1e-9);
}

section('combined: the nálet alone is the nálet planner\'s plan, unless a whole-turn one nets more (reviews: the planners disagreed; then the pin lost XP)');
{
    // the planner's run is one more nálet-only plan; the nálet alone is that run
    // unless a nálet-only plan of the search pays more than a tenth of a turn's worth more
    const same = (label, o, pinned) => {
        const b = P.planBest(o), R = P.planCombined(o), n = b.run.stop, xp = b.run.rows[n - 1].cumXp, T = b.run.rows[n - 1].cumT;
        ok(`${label}: the planner's run is a candidate (its raids, XP and turns)`, !!R.pin && R.pin.xp === xp && R.pin.turns === T, R.pin && `${R.pin.xp} / ${R.pin.turns}`);
        ok(`${label}: the nálet alone is ${pinned ? 'the planner\'s run' : 'a nálet-only plan netting more than a tenth of a turn more'}`, pinned
            ? R.pin.pinned && R.nalet.plan.planner && R.nalet.run.rows.length === n && R.nalet.run.xp === xp && R.nalet.run.turns === T
            : !R.pin.pinned && !R.nalet.plan.planner && R.nalet.plan.net > R.pin.net + R.tol, `${planStr(R.nalet.plan)} ${Math.round(R.nalet.plan.net)} / planner ${Math.round(R.pin.net)}`);
        // the round's own laws at the planner's size: your army grows as in planRound (review: it was held at 210 000)
        const { c, s } = P.roundState(o);
        const rp = P.replayRound(c, s, [{ type: 'A', pol: R.naletRatio, n }], true);
        ok(`${label}: the round's laws play the same raids (send, share of the army, cost, XP)`, rp.rows.length === n && rp.rows.every((q, k) => {
            const r = b.run.rows[k];
            return Math.abs(q.send - r.send) < 1e-6 && Math.abs(q.share - r.share) < 1e-12 && q.cost === r.cost && Math.abs(q.xp / r.xp - 1) < 1e-9;
        }), rp.rows.map(q => q.cost).join());
        return { b, R, rp };
    };
    // after the Bonus import his defence reads +161,8 %: the army grows 210k → 236k (planRound's share 16.8 → 15.0 %)
    const imp = Object.assign({}, REAL, { hisPct: 161.8, myM: '', myT: '' });
    const a = same('import (+161,8 %)', imp, false);
    eq('import: the planner\'s 10 raids, 57 049 XP in 44 turns (review: 7 raids, 41 660 XP, 32 turns)', a.R.pin.turns, 44, 0);
    ok('import: in whole turns 8× nálet at 1,4× nets more at the planner\'s own bar (6 660 vs 5 390)', planStr(a.R.plan) === 'A8(1.40)'
        && a.R.barOf === 'nalet' && Math.round(a.R.plan.net) === 6660 && Math.round(a.R.pin.net) === 5390, `${planStr(a.R.plan)} ${Math.round(a.R.plan.net)}`);
    const last = a.rp.rows[a.rp.rows.length - 1];
    ok('import: your army grows with production beyond the losses (210 000 → ~235 600 by raid 10)', a.rp.rows.length === 10 && last.army > 230000,
        last && Math.round(last.army));
    same('your bonus +118 % (review: 9× all, 103 375 XP in 65 turns)', Object.assign({}, GHOST, { yourPct: 118 }), false);
    same('your bonus +122 %', Object.assign({}, GHOST, { yourPct: 122 }), true);
    same('ghost (7.12)', GHOST, true);
    // where planRound counts turns its own way (economic general from raid 4), the nálet alone is still its run
    const e = Object.assign({}, GHOST, { econFrom: 4, myJ: 120000 }), eb = P.planBest(e), eR = P.planCombined(e);
    ok('economic general from raid 4: still the nálet planner\'s run', eR.nalet.plan.planner && eR.nalet.run.turns === eb.run.rows[eb.run.stop - 1].cumT
        && eR.nalet.run.rows.every((q, k) => q.cost === eb.run.rows[k].cost && q.xp === eb.run.rows[k].xp));
    // týl and noční possible at +161,8 %: no nálet-only plan pays at the round's bar, so the comparison is the planner's run, not one raid
    const R = P.planCombined(Object.assign({}, REAL, { hisPct: 161.8 }));
    ok('import with your units: the round beats the nálet planner\'s run (≥ 3 raids), not a single raid',
        R.plan.key !== 'A' && R.nalet.plan.planner && R.nalet.plan.raids >= 3 && R.run.rate > R.nalet.run.rate, planStr(R.nalet.plan));
    // where the round cannot use the planner's plan it says why
    const why = o => (P.planCombined(Object.assign({}, ROUND, o)).pin || {}).why;
    eq('his readiness 60 %: not the planner\'s plan (it has no readiness of his)', why({ rH0: 60 }), 'rH');
    eq('60 000 jets of yours: the planner sends 76 200', why({ myJ: 60000 }), 'myJ');
    const rd = P.planCombined(Object.assign({}, GHOST, { mode: 'ready' })), rb = P.planBest(Object.assign({}, GHOST, { mode: 'ready' }));
    ok('"nedoplňovat": the planner\'s run, sending what is left', rd.nalet.plan.planner && rd.nalet.run.rows[1].send < rd.nalet.run.rows[0].send
        && rd.nalet.run.xp === rb.run.rows[rb.run.stop - 1].cumXp);
    const lim = P.planCombined(Object.assign({}, GHOST, { maxTurns: 59 }));
    ok('59 turns: the planner\'s run, the raids that fit', (lim.pin || {}).why === 'turns' && lim.nalet.plan.planner && lim.nalet.plan.raids === 8
        && lim.nalet.run.turns <= 59, planStr(lim.nalet.plan));
}

section('combined: týl on #152 (3.12 and 4.12), the sends given, his tanks from the data');
{
    // [ 'A', his bases lost, spokojenost lost ] or [ 'T', your tanks lost, his tanks lost, pa, pd, XP, won ]
    const S14 = [['A', 121, 5.5], ['A', 115, 4.7], ['A', 109, 4.1], ['A', 104, 3.5], ['A', 99, 3], ['A', 94, 2.6],
        ['T', 1915, 430, 826000, 1309000, 707, 0], ['A', 89, 2.2], ['T', 2311, 520, 847000, 1304000, 3294, 1],
        ['T', 2296, 562, 857000, 1302000, 3341, 1], ['T', 2177, 579, 866000, 1299000, 3268, 1], ['T', 2069, 585, 866000, 1296000, 3204, 1],
        ['T', 1956, 565, 872000, 1293000, 2948, 1], ['T', 1852, 552, 879000, 1290000, 2786, 1], ['T', 1756, 532, 886000, 1288000, 2588, 1],
        ['T', 1642, 505, 894000, 1285000, 2394, 1]];
    const S16 = [['T', 1242, 238, 954000, 1342000, 345, 0], ['A', 56, 3.1], ['A', 0, 0], ['A', 110, 5.7], ['A', 104, 4.9], ['A', 99, 4.2],
        ['A', 94, 3.6], ['T', 2170, 468, 983000, 1329000, 2460, 1], ['A', 89, 3.1], ['A', 85, 2.7], ['A', 81, 2.3],
        ['T', 2235, 536, 1010000, 1322000, 2492, 1], ['T', 2056, 512, 1012000, 1319000, 2231, 1], ['T', 1892, 506, 1019000, 1317000, 2138, 1],
        ['T', 1741, 480, 1023000, 1314000, 1946, 1], ['T', 1601, 449, 993000, 1312000, 1808, 1], ['T', 1473, 435, 1003000, 1310000, 1716, 1]];
    const SESS = [
        { id: '3.12', rows: S14, H0: 6.2, Z0: 2420, S0: 99.3, T0: 13913, war: 1.1, rankA: 10, rankD: 11, rH: [100, 100, 91, 84, 79, 75, 72, 70, 69] },
        { id: '4.12', rows: S16, H0: 6.3, Z0: 2256, S0: 104.3, T0: 9982, war: 1, rankA: 11, rankD: 12, rH: [100, 100, 91, 84, 79, 75, 72, 70] },
    ];
    for (const ss of SESS) {
        const { c, s } = P.roundState(Object.assign({}, GHOST, {
            hisPct: (ss.H0 - 1) * 100, Z: ss.Z0, S: ss.S0, land: 10914, hisRank: ss.rankD, yourRank: ss.rankA, war: ss.war, T: ss.T0, myT: 1e9,
        }));
        let k = 0;
        for (const r of ss.rows) {
            if (r[0] === 'A') { s.Z -= r[1]; s.S -= r[2]; continue; }
            const [, L, seenK, pa, pd, xp, won] = r;
            s.pa = pa; s.pd = pd;
            eq(`${ss.id} týl ${k + 1}: his readiness ${ss.rH[k]} % (the drop law)`, s.rH, ss.rH[k]);
            const T = s.T, row = P.raidTyl(c, s, { send: L / 0.08 });
            ok(`${ss.id} týl ${k + 1}: ${won ? 'won' : 'failed'} (strength ratio ${row.rho.toFixed(2)})`, row.ok === !!won);
            eq(`${ss.id} týl ${k + 1}: his tanks lost within 6 % (${Math.round(row.kt)} / ${seenK})`, row.kt / seenK, 1, 0.06);
            eq(`${ss.id} týl ${k + 1}: XP within 8 % (${Math.round(row.xp)} / ${xp})`, row.xp / xp, 1, 0.08);
            s.T = T - seenK;                      // his tanks from the data: each raid on its own
            k++;
        }
    }
}

section('combined: noční on #152 (S10 3.12, S12 4.12), the sends implied by the fit, his stocks from the data');
{
    // [ your mechs lost, his soldiers, tanks, jets, mechs, bases lost, pa, pd, XP, first war hour ]
    const S10 = [[11086, 4577, 1090, 207, 3529, 102, 911000, 1282000, 11608, 1], [11302, 7286, 959, 182, 3387, 95, 923000, 1262000, 12169, 1],
        [11579, 8846, 844, 160, 3252, 90, 931000, 1239000, 12114, 1], [11754, 11393, 742, 141, 3122, 84, 942000, 1216000, 12653, 1],
        [12004, 12757, 653, 124, 2997, 79, 948000, 1192000, 12555, 1], [11999, 14729, 575, 109, 2877, 75, 948000, 1167000, 12934, 1],
        [12120, 16325, 506, 96, 2762, 70, 954000, 1141000, 13018, 1], [12187, 16249, 445, 85, 2652, 66, 952000, 1114000, 11288, 0]];
    const S12 = [[14651, 15793, 763, 71, 3272, 92, 1022000, 1307000, 13393, 0], [14090, 17328, 672, 63, 3141, 87, 1018000, 1278000, 13596, 0],
        [14009, 16842, 591, 55, 3016, 82, 1010000, 1249000, 12799, 0], [13545, 18435, 520, 48, 2895, 77, 1008000, 1220000, 13093, 0],
        [13526, 18019, 458, 43, 2779, 72, 1002000, 1191000, 12341, 0], [13135, 19319, 403, 38, 2668, 68, 1001000, 1162000, 12564, 0],
        [13165, 17773, 354, 33, 2561, 64, 997000, 1133000, 11498, 0], [12830, 16352, 312, 29, 2459, 60, 997000, 1106000, 10864, 0],
        [12900, 15043, 275, 26, 2361, 56, 994000, 1081000, 9984, 0]];
    const SESS = [
        { id: 'S10', rows: S10, H0: 6.2, Z0: 2420, S0: 99.3, his: { S: 73.7, rH: 68, X: 400000, T: 9083, J: 1725, Z: 1700, M: 88225 }, rankA: 10, rankD: 11 },
        { id: 'S12', rows: S12, H0: 6.3, Z0: 2256, S0: 104.3, his: { S: 74.7, rH: 69, X: 327905, T: 6358, J: 592, Z: 1533, M: 81800 }, rankA: 11, rankD: 12 },
    ];
    let e2 = 0, n = 0;
    for (const ss of SESS) {
        const { c, s } = P.roundState(Object.assign({}, GHOST, {
            hisPct: (ss.H0 - 1) * 100, Z: ss.Z0, S: ss.S0, land: 10914, hisRank: ss.rankD, yourRank: ss.rankA, fortified: true, myM: 1e9,
        }));
        Object.assign(s, ss.his);
        ss.rows.forEach(([L, kx, kt, kf, km, kz, pa, pd, xp, first], i) => {
            c.war = first ? 1.1 : 1; s.pa = pa; s.pd = pd;
            const u = P.hisH100(c, s) * (s.rH / 100) * P.K.NOC.H6 / P.ourY(c, s, 'N');
            const before = P.cloneState(s), row = P.raidNocni(c, s, { send: L / (P.K.NOC.CN * u) }, i === 0);
            eq(`${ss.id} noční ${i + 1}: XP within 7 % (${Math.round(row.xp)} / ${xp})`, row.xp / xp, 1, 0.07);
            // S10's first raid is +18 % in the reference too (out-check.txt (4)): the in-sample fit's worst residual
            const tolX = ss.id === 'S10' && i === 0 ? 0.20 : 0.12;
            eq(`${ss.id} noční ${i + 1}: his soldiers within ${tolX * 100} % (${Math.round(row.kx)} / ${kx})`, row.kx / kx, 1, tolX);
            eq(`${ss.id} noční ${i + 1}: his mechs lost = 4 % (${Math.round(row.km)} / ${km})`, row.km / km, 1, 0.01);
            e2 += Math.log(row.kx / kx) ** 2; n++;
            Object.assign(s, { X: before.X - kx, T: before.T - kt, J: before.J - kf, M: before.M - km, Z: before.Z - kz });
        });
    }
    eq('soldiers over the 17 raids: rms within 12 %', Math.sqrt(e2 / n), 0, 0.12);
}

section('combined: his readiness in 8 týls from 100 % goes 91, 84, 79, 75, 72, 70, 69, 68');
{
    const path = [];
    for (let r = 100, i = 0; i < 8; i++) { r -= P.tylDrop(r); path.push(r); }
    eq('the drop law', path.join(), '91,84,79,75,72,70,69,68');
    const { c, s } = P.roundState(ROUND), seen = [];
    for (let i = 0; i < 9; i++) { P.raidTyl(c, s, 'min'); seen.push(s.rH); }
    eq('8 týls at the minimum on ghost (5 000 tanks)', seen.slice(0, 8).join(), '91,84,79,75,72,70,69,68');
    eq('a 9th: stays at 68 %', seen[8], 68);
    const q = P.roundState(ROUND), fail = P.raidTyl(q.c, q.s, { send: 5000 });
    ok('a týl below his strength fails and leaves his readiness', !fail.ok && q.s.rH === 100, `ρ ${fail.rho.toFixed(2)}`);
    const pre = f => ({ D: 5 * fail.kt, A: 5 * fail.lost, pa: 1095000, pd: 1793414, war: 1, mozek: true, line: true, c: 0.32, floor: 150, cut: 0.15, failed: f });
    eq('a failed týl: the týl preset with c × ¼ (here its floor 150 × 1,25 × 0,85)', fail.xp, P.xpRaid(pre(true)), 1e-9);
    eq('…¼ of a won raid above the floor', P.xpRaid(Object.assign(pre(true), { D: 2000, A: 2000 }))
        / P.xpRaid(Object.assign(pre(false), { D: 2000, A: 2000 })), 0.25, 1e-12);
}

section('combined: a nálet after týls, a noční\'s readiness, one production pool');
{
    const { c, s } = P.roundState(ROUND);
    const a = P.raidNalet(c, P.cloneState(s), { send: 50000 }, true);
    const b = P.raidNalet(c, Object.assign(P.cloneState(s), { rH: 68 }), { send: 50000 }, true);
    eq('at his 68 %: your losses × 0.68^0.9', b.lost / a.lost, Math.pow(0.68, 0.9), 1e-12);
    eq('…and his strength × 0.68', b.min / a.min, 0.68, 1e-12);
    const m = P.roundState(Object.assign({}, ROUND, { myM: 200000 }));
    const row = P.stepRound(m.c, m.s, 'N', 'all', true, true);
    eq('a mech lowers your readiness a third as much as a jet', row.rAfter, 100 - 4.5 * 10 * (200000 / 3) / 210000, 1e-9);
    eq('noční: 6 % of his bases (fortified)', row.kz, 0.06 * 2243, 1e-9);
    const open = P.roundState(Object.assign({}, ROUND, { myM: 200000, fortified: false }));
    eq('…12 % without', P.raidNocni(open.c, open.s, 'all', true).kz, 0.12 * 2243, 1e-9);
    const t = P.replayRound(c, s, [{ type: 'T', pol: 'min', n: 8 }, { type: 'N', pol: 'all', n: 1 }], true);
    const n1 = t.rows[8];
    ok('týls bank production; the noční after them rebuilds its mechs from it', n1.type === 'N' && n1.bank > 1 && n1.cost < Math.ceil(n1.lossTurns), `bank ${n1.bank.toFixed(2)} turns, cost ${n1.cost}, loss ${n1.lossTurns.toFixed(2)} turns`);
}

section('combined: ghost with placeholders (his 5 000 tanks, 60 000 mechs, 400 000 soldiers; your 80k jets, 100k mechs, 30k tanks)');
{
    const [R, t] = ms(() => P.planCombined(ROUND));
    const order = R.plan.blocks.map(b => b.type);
    ok('the best plan uses týl before noční', order.includes('T') && order.includes('N') && order.indexOf('T') < order.indexOf('N'), planStr(R.plan));
    ok('…and beats the nálet alone in XP per turn', R.plan.rate > R.nalet.plan.rate, `${R.plan.rate.toFixed(0)} vs ${R.nalet.plan.rate.toFixed(0)}`);
    ok('…in whole turns too', R.run.rate > R.nalet.run.rate, `${R.run.rate.toFixed(0)} vs ${R.nalet.run.rate.toFixed(0)}`);
    ok('every whole-run cost is an integer', R.run.rows.every(r => Number.isInteger(r.cost) && Number.isInteger(r.readyTurns)));
    ok('the run is the plan: chosen in whole turns, as played', R.run.turns === R.plan.turns && R.run.xp === R.plan.xp);
    ok('the run plays the plan\'s blocks', R.plan.blocks.every((b, bi) => R.run.rows.filter(r => r.block === bi && r.type === b.type).length === b.n));
    eq('the bar: 80 % of the best XP per turn of a ≥ 3-raid plan', R.lambda, 0.8 * R.rate3, 1e-9);
    ok('no family beats the best by more than a near-tie', R.families.every(f => !f.plan || f.plan.net <= R.plan.net + 0.1 * R.lambda + 1e-6));
    ok('a plan for every family but noční alone', R.families.every(f => !!f.plan === (f.key !== 'N')));
    const fn = R.families.find(f => f.key === 'N');
    ok('noční alone: short at his 100 % (needs ~120k mechs), and alone nothing lowers it', fn.why[0].why === 'short' && fn.why[0].after === 0 && R.types.N.need0 > 100000);
    const strings = P.planCombined(Object.fromEntries(Object.entries(ROUND).map(([k, v]) => [k, typeof v === 'boolean' ? v : String(v)])));
    ok('form strings: the same plan', planStr(strings.plan) === planStr(R.plan) && strings.plan.xp === R.plan.xp);
    const cut = P.planCombined(Object.assign({}, ROUND, { maxTurns: 60 }));
    ok('at most 60 turns: a shorter plan, and its run fits', cut.run.turns <= 60 && cut.plan.xp < R.plan.xp, `${planStr(cut.plan)}: ${cut.run.turns} turns`);
    ok(`time ≤ 800 ms (target 400): ${t.toFixed(0)} ms, ${R.count} plans`, t <= 800);
}

section('combined: ghost with his real units (spy report 7.12: 22 119 tanks, 189 663 mechs, 125 846 soldiers)');
{
    const [R, t] = ms(() => P.planCombined(REAL));
    ok('only nálet is possible', R.families.every(f => !!f.plan === (f.key === 'A')), planStr(R.plan));
    eq(`týl needs ~48 400 tanks at his 100 % (${Math.round(R.types.T.need0)})`, R.types.T.need0 / 48400, 1, 0.02);
    eq(`noční needs ~380 000 mechs at his 100 % (${Math.round(R.types.N.need0)})`, R.types.N.need0 / 380000, 1, 0.02);
    eq(`…~258 000 at 68 % (${Math.round(R.types.N.need68)})`, R.types.N.need68 / 258000, 1, 0.02);
    ok('týl: still short after 14 nálety', R.types.T.why === 'need' && R.types.T.low > 30000, Math.round(R.types.T.low));
    ok('noční: still short after the nálety', R.types.N.why === 'need' && R.types.N.low > 150000, Math.round(R.types.N.low));
    ok('the plan is the nálet alone', R.plan === R.nalet.plan && R.plan.key === 'A');
    ok(`time ≤ 200 ms (target 100): ${t.toFixed(1)} ms`, t <= 200);
    const none = P.planCombined(Object.assign({}, REAL, { myM: '', myT: '' }));
    ok('your mechs and tanks empty: týl and noční not planned, the minimums still known',
        none.types.T.why === 'mine' && none.types.N.why === 'mine' && Math.abs(none.types.T.need0 - R.types.T.need0) < 1e-6);
}

section('combined: chosen in whole turns, as played (review: the limit and target 100 were judged in fractions of a turn)');
{
    for (const mt of [26, 59, 60, 120]) {
        const R = P.planCombined(Object.assign({}, ROUND, { maxTurns: mt }));
        ok(`at most ${mt} turns: the run fits, and every family's plan`, R.run.turns <= mt && R.families.every(f => !f.plan || f.plan.turns <= mt),
            `${planStr(R.plan)}: ${R.run.turns} turns`);
    }
    // target 100: readiness stops at 100, so fractions of a turn undercount each raid (týl 0.78 vs 1)
    for (const [label, o] of [['target 100', { target: 100 }], ['target 100, 120 turns', { target: 100, maxTurns: 120 }],
        ['his mechs 200k of yours, target 100', { target: 100, myM: 200000 }], ['200k mechs, dotace every turn', { myM: 200000, dotace: 'always' }]]) {
        const R = P.planCombined(Object.assign({}, ROUND, o));
        const { c, s } = P.roundState(Object.assign({}, ROUND, o));
        const best = Math.max(...R.families.filter(f => f.plan).map(f => { const r = P.replayRound(c, s, f.plan.blocks, true); return r.xp - R.lambda * r.turns; }));
        ok(`${label}: the run is the plan, and no family's run nets more`, R.run.turns === R.plan.turns && R.run.net >= best - R.tol - 1e-6
            && (!o.maxTurns || R.run.turns <= o.maxTurns), `${planStr(R.plan)}: ${R.run.turns} turns, net ${Math.round(R.run.net)} / best ${Math.round(best)}`);
    }
    const R = P.planCombined(ROUND);
    ok('the winner is within a tenth of a turn\'s worth of the very best net (one pass, not per family then again)',
        R.plan.net >= R.topNet - 0.1 * R.lambda - 1e-6 && R.families.some(f => f.plan === R.plan));
    ok('noční alone at a turn limit says which type does not fit', P.planCombined(Object.assign({}, ROUND, { maxTurns: 1 })).types.T.why === 'turns');
}

section('combined: týl at exactly his strength (margin 1) wins (review: ρ 0.9999999999999999 failed)');
{
    let fails = 0, all = 0;
    for (let T = 1000; T <= 20000; T += 37) {
        const { c, s } = P.roundState(Object.assign({}, GHOST, { margin: 1, T, myT: 1e9 }));
        for (let i = 0; i < 8; i++) { all++; if (!P.raidTyl(c, s, 'min').ok) fails++; }
    }
    eq(`8 týls at the minimum, his tanks 1 000-20 000: no failure (${all} týls)`, fails, 0);
    const R = P.planCombined(Object.assign({}, ROUND, { margin: 1, yourPct: 87.3 }));
    ok('the round with margin 1: every týl wins', R.run.rows.filter(r => r.type === 'T').every(r => r.ok));
}

section('combined: blocks up to 10 týl, 20 noční, 14 nálet (spec 6), and said when a block reaches it');
{
    ok('the spec\'s caps', P.K.MAX.T === 10 && P.K.MAX.N === 20 && P.K.MAX.A === 14);
    const R = P.planCombined(ROUND);
    ok('placeholders: noční longer than the old cap of 15', R.plan.blocks.some(b => b.type === 'N' && b.n > 15), planStr(R.plan));
    const e = P.planCombined(Object.assign({}, ROUND, { econFrom: 1 }));
    ok('no Stratég: the nálet block at its 14 is flagged', (e.plan.atMax || []).includes('A'), planStr(e.plan));
}

section('combined: noční when he has almost no mechs (review: more of your mechs gave a worse plan)');
{
    const M0 = Object.assign({}, ROUND, { M: 0 });
    const a = P.planCombined(Object.assign({}, M0, { myM: 150000 })), b = P.planCombined(Object.assign({}, M0, { myM: 400000 }));
    ok('400 000 mechs plan at least as well as 150 000', b.plan.net >= a.plan.net - 1e-6 && b.plan.blocks.some(x => x.type === 'N'),
        `${planStr(a.plan)} ${Math.round(a.plan.net)} / ${planStr(b.plan)} ${Math.round(b.plan.net)}`);
    // 'sat': the mechs at which his soldiers (8 %), tanks and jets (12 %) lost reach their caps
    const { c, s } = P.roundState(Object.assign({}, M0, { myM: 400000 }));
    const row = P.raidNocni(c, s, 'sat', true);
    eq('his loss cap: 8 % of his soldiers', row ? row.kx : NaN, 0.08 * 400000, 1e-6);
    ok('…and not one mech more than that needs', !!row && Math.abs(P.K.NOC.WX * row.k - 0.08 * 400000) < 1e-6, row && row.k);
    // with no mechs of his, 1.2×, 1.5×, 2× and 3× all send the 200 minimum: one plan, not four
    const pols = P.K.POL.N, full = P.planCombined(Object.assign({}, M0, { myM: 150000 })).count;
    P.K.POL.N = [1.2, 'sat', 'all'];
    const lean = P.planCombined(Object.assign({}, M0, { myM: 150000 })).count;
    P.K.POL.N = pols;
    eq('the same sends count once (as many plans as with 1.2× alone)', full, lean);
}

section('combined: time');
{
    // everything possible at +161,8 % with few mechs of his: the most distinct plans (~1.2 million)
    const [R, t] = ms(() => P.planCombined(Object.assign({}, ROUND, { hisPct: 161.8, M: 5000, T: 15000, myM: 400000, X: 400000, myT: 40000 })));
    ok(`worst case ≤ 1 000 ms (target 400): ${t.toFixed(0)} ms, ${R.count} plans`, t <= 1000);
}

section('combined: the page\'s output (#roundOut) in a browser sandbox');
{
    // page.js in a vm with a stub document: the UI code loads but finds no forms
    const vm = require('vm'), fs = require('fs'), path = require('path');
    const box = { document: { readyState: 'complete', getElementById: () => null, querySelectorAll: () => [] }, performance };
    vm.createContext(box);
    vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'page.js'), 'utf8'), box);
    const W = box.WGPage, html = o => W.roundHtml(W.planCombined(o), o, false);
    const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const full = text(html(ROUND));
    ok('the verdict names the blocks in order', /Nejvíc vynese: \d+× týl \(minimum, [\d  ]+ → [\d  ]+ tanků\), pak \d+× nálet/.test(full), full.slice(0, 160));
    // at the round's bar (1 497, from týl and noční) the planner's 9th raid does not pay: the nálet alone is 8 raids, and the page says why
    ok('…and compares with the best nálet alone at the round\'s bar, saying why it is not the planner\'s 9 raids', full.includes('Samotné nálety: nejlépe 8× nálet (1,2× jeho síly), ~96 213 XP za 59 tahů')
        && full.includes('Plán náletu výše (9× nálet, 1,2× jeho síly) dá v celých tazích ~101 929 XP za 63 tahů, při laťce 1 497 zisk 7 628. Samotné nálety tu proto jsou 8× nálet'));
    const fams = (html(ROUND).match(/<table class="[^"]*round-fams[^"]*">([\s\S]*?)<\/table>/) || ['', ''])[1];
    ok('7 families (and the header), noční alone "nejde"', (fams.match(/<tr/g) || []).length === 8 && (fams.match(/nalet-best/g) || []).length === 1
        && full.includes('noční nejde: noční potřebuje aspoň 120 300 mechů; máte 100 000'));
    ok('the run, the checks for týl, noční and nálet, and the laws', ['Kolo v celých tazích', 'Týl: jeho připravenost má klesnout o 9', 'Noční: jeho mechové = jeho ztráta mechů ÷ 0,04',
        'Nálet: vaše ztráta', 'Jak se to počítá', 'odhad z #152', 'předpoklad', 'ověřeno'].every(s => full.includes(s)));
    const real = text(html(REAL));
    ok('real units: týl and noční "nejde" with what they need', real.includes('Týl nejde: potřebuje na jeho začátku aspoň 48 400 tanků')
        && /Noční nejde: potřebuje při jeho 100 % aspoň 380 300 mechů, při 68 % \(po 8 týlech, které teď nejdou\) 258 600/.test(real), real.slice(0, 600));
    ok('no prestiž: says so', text(html(Object.assign({}, ROUND, { pa: '' }))).includes('Bez obou prestiží'));
    ok('no army: re-ready 5 turns', text(html(Object.assign({}, ROUND, { army: '' }))).includes('dopřipravení vždy 5 tahů'));
    ok('no jets of his: no nálet', text(html(Object.assign({}, ROUND, { J: 0 }))).includes('nálet nejde: nemá žádné stíhačky'));
    ok('at most 30 turns: noted', text(html(Object.assign({}, ROUND, { maxTurns: 30 }))).includes('Jen plány do 30 tahů'));
    ok('no bonuses: asks for them', text(W.roundHtml(W.planCombined(Object.assign({}, ROUND, { hisPct: '' })), {}, false)).includes('Vyplňte jeho taktickou obranu'));
    // the review's wording
    const at68 = text(html(Object.assign({}, GHOST, { rH0: 68, myT: 30000, T: 5000, M: 189663, X: 125846, myJ: '' })));
    ok('his readiness 68 %: the týl check goes by XP, not by a drop of 0', at68.includes('neklesá ani po výhře') && !at68.includes('klesnout o 0'));
    const one = text(html(Object.assign({}, ROUND, { maxTurns: 1 })));
    ok('turn limit: "do 1 tahu", naming the type', one.includes('Týl se nevejde do 1 tahu.') && one.includes('Jen plány do 1 tahu.') && !/do 1 tah[ .]/.test(one));
    const four = text(html(Object.assign({}, ROUND, { maxTurns: 4 })));
    ok('turn limit: "do 4 tahů"', four.includes('Nálet se nevejde do 4 tahů') && !four.includes('do 4 tahy'));
    ok('no reason twice in a family row', !/nejde: ([^;<]+); \1/.test(html(Object.assign({}, ROUND, { maxTurns: 1 }))));
    const noJ = text(html(Object.assign({}, ROUND, { J: 0 })));
    ok('no jets of his: "nejde" said once', !noJ.includes('nálet nejde: nálet nejde'));
    const noPa = text(html(Object.assign({}, ROUND, { pa: '' })));
    ok('no prestiž: said once, no bar of 0', noPa.split('Bez obou prestiží').length === 2 && !noPa.includes('Laťka 0'));
    ok('noční check: "jeho ztráta vojáků"', full.includes('jeho ztráta vojáků ≈'));
    ok('his tanks 0: ρ "–", not "–×"', !text(html(Object.assign({}, ROUND, { T: 0 }))).includes('–×'));
    ok('a family below the bar: "nevyplatí se" with a real minus', /týl 1× týl \([^)]*\) 1 [\d  ]+ \d+ [\d  ]+ nevyplatí se \(−[\d  ]+\)/.test(full));
    ok('cutoff 150: nothing pays', text(html(Object.assign({}, ROUND, { cutoff: 150 }))).startsWith(' Nevyplatí se nic'));
    ok('týl XP per further týl: an estimate, not confirmed', /odhad z #152 Týl – XP dalších týlů/.test(full));
    ok('import with your units: compares with the nálet planner\'s 10 raids',
        text(html(Object.assign({}, REAL, { hisPct: 161.8 }))).includes('Samotné nálety (plán náletu výše): 10× nálet'));
}

/* ------------------------------------------------------------------------
 * The second review of the combined round (8.12): each check failed before its fix.
 */
{
const vm = require('vm'), fs = require('fs'), path = require('path');
const PAGE = path.join(__dirname, '..', 'page.js'), INDEX = path.join(__dirname, '..', 'index.html');
const box = { document: { readyState: 'complete', getElementById: () => null, querySelectorAll: () => [] }, performance };
vm.createContext(box);
vm.runInContext(fs.readFileSync(PAGE, 'utf8'), box);
const W = box.WGPage, html = o => W.roundHtml(W.planCombined(o), o, false);
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');

section('combined: second review (8.12)');
{
    // every nálet-only plan the search can play, in whole turns, at the round's bar
    const naletOnly = (o, R) => {
        const { c, s } = P.roundState(o), out = [];
        R.pols.A.forEach(pol => {
            for (let n = 1; n <= P.K.MAX.A; n++) {
                const r = P.replayRound(c, s, [{ type: 'A', pol, n }], true);
                if (r.rows.length < n || r.turns > c.maxTurns) break;
                out.push({ pol, n, xp: r.xp, turns: r.turns, net: r.xp - R.lambda * r.turns });
            }
        });
        return out;
    };
    const bestA = (o, R) => naletOnly(o, R).reduce((a, b) => (b.net > a.net ? b : a));
    // 1: the planner's run stood in for every nálet-only plan, so a nálet block + a týl worth less than the bar won
    const t1 = Object.assign({}, ROUND, { hisPct: 161.8, myM: '' });
    for (const [label, o] of [['import, your tanks, no mechs', t1], ['…at most 40 turns', Object.assign({}, t1, { maxTurns: 40 })]]) {
        const R = P.planCombined(o), a = bestA(o, R);
        ok(`${label}: the winner nets at least the best nálet-only plan (no týl below the bar appended)`, R.plan.net >= a.net - R.tol - 1e-6,
            `${planStr(R.plan)} ${Math.round(R.plan.net)} vs A${a.n}(${a.pol}) ${Math.round(a.net)}`);
        ok(`${label}: no nálet-only plan has more XP in as few turns`, !naletOnly(o, R).some(q => q.turns <= R.plan.turns && q.xp > R.plan.xp + 1e-6), planStr(R.plan));
    }
    // 2: the planner's run (chosen in fractions of a turn) was kept even when a whole-turn nálet-only plan nets more at the same bar
    for (const [label, o] of [['his +161,8 %, target 100, cutoff 95 (it said "nothing pays")', Object.assign({}, GHOST, { hisPct: 161.8, target: 100, cutoff: 95 })],
        ['target 100', Object.assign({}, GHOST, { target: 100 })], ['yours +100 %, his +250 %', Object.assign({}, GHOST, { yourPct: 100, hisPct: 250 })],
        ['his real units, 30 turns (the planner\'s run cut short)', Object.assign({}, REAL, { myM: '', myT: '', maxTurns: 30 })]]) {
        const R = P.planCombined(o), a = bestA(o, R);
        ok(`${label}: the nálet alone nets within a tenth of a turn of the best nálet-only plan in whole turns`,
            R.nalet.plan.net >= a.net - R.tol - 1e-6 && R.plan.net >= a.net - R.tol - 1e-6, `${planStr(R.nalet.plan)} ${Math.round(R.nalet.plan.net)} vs ${Math.round(a.net)}`);
    }
    {
        const o = Object.assign({}, GHOST, { hisPct: 161.8, target: 100, cutoff: 95 }), R = P.planCombined(o), t = text(html(o));
        ok('…a positive net is not "nevyplatí se nic"', R.run.net > 0 && !t.includes('Nevyplatí se nic'), t.slice(0, 120));
        ok('…and the page says why it is not the plan above', /Plán náletu výše \(4× nálet, 1,45× jeho síly\) dá v celých tazích ~28 496 XP za 21 tahů, při laťce 1 376 zisk −391\. Samotné nálety tu proto jsou 2× nálet \(1,4× jeho síly\)/.test(t), t.slice(0, 900));
    }
    // 4: the bar's source when no plan has 3 raids
    const five = text(html(Object.assign({}, ROUND, { maxTurns: 5 })));
    ok('5 turns, no plan with 3 raids: the bar is said to come from every plan', five.includes('všech plánů (žádný nemá 3 útoky)') && !five.includes('plánů s aspoň 3 útoky'));
    // 5: the planner's plan can be longer than the 14 the search tries; said so
    const long = text(html(Object.assign({}, GHOST, { raids: 30, target: 80, dotace: 'always', cutoff: 40, myJ: 200000 })));
    ok('20 raids from the nálet planner: the 14-raid cap says the planner\'s plan follows its "Počet útoků"', long.includes('20× nálet') && long.includes('„Počet útoků“'));
    // 6: týl families that pay, under a nálet-only winner
    const t6 = text(html(Object.assign({}, ROUND, { yourPct: 121, myM: '' })));
    ok('nálet wins, týl + nálet still pays: "vynesou méně", not "nejdou nebo se nevyplatí"', t6.includes('Kombinace s týlem nebo nočním vynesou méně') && !t6.includes('nejdou nebo se nevyplatí'), t6.slice(0, 400));
    // 7: týl and noční rest on his defence, which the Bonus tab reads without his general and advances
    const imp = text(html(Object.assign({}, REAL, { hisPct: 161.8 })));
    ok('týl/noční planned: a note on his tactical defence (+161,8 % vs +465 %)', imp.includes('Týl a noční stojí na jeho taktické obraně (+162 % při 100 %)') && imp.includes('+161,8 % místo +465 %'));
    // 8: the noční note names the real blocker
    const n7 = text(html(Object.assign({}, ROUND, { maxTurns: 7 })));
    ok('7 turns, enough mechs after týls: "se nevejde do 7 tahů", not "nejde … máte 100 000"', n7.includes('Noční se nevejde do 7 tahů: na jeho začátku potřebuje aspoň 120 300 mechů (máte 100 000)') && !n7.includes('Noční nejde'), n7.slice(0, 600));
    const n300 = text(html(Object.assign({}, GHOST, { T: 22119, M: 189663, X: 125846, myJ: 80000, myM: 300000 })));
    ok('no týl possible: 68 % is "after týls, which are not possible now", and the least need after nálety is shown',
        n300.includes('při 68 % (po 8 týlech, které teď nejdou) 258 600, v nejlepším pořadí nejméně 303 900; máte 300 000'), n300.slice(0, 700));
    // 9: the round form starts empty (another target's nálet form is not combined with .ghost's units)
    const idx = fs.readFileSync(INDEX, 'utf8');
    ok('round form: his tanks, mechs and soldiers empty by default', ['rd_T', 'rd_M', 'rd_X'].every(id => new RegExp(`id="${id}"[^>]*value=""`).test(idx)));
    // 10: nothing pays: name the plan with the most XP per turn, not the shortest
    const c150 = Object.assign({}, ROUND, { cutoff: 150 }), R150 = P.planCombined(c150), t150 = text(html(c150));
    ok('cutoff 150: "žádný plán nedá laťku", then the plan with the most XP per turn', t150.startsWith(' Nevyplatí se nic: žádný plán nedá laťku. Nejvíc XP za tah dá')
        && Math.abs(R150.plan.rate - R150.rate3) < 1e-6 && R150.plan.raids >= 3, `${planStr(R150.plan)} ${R150.plan.rate.toFixed(0)} / ${R150.rate3.toFixed(0)}`);
    const p150 = Object.assign({}, GHOST, { yourPct: 121, cutoff: 150 }), Q150 = P.planCombined(p150);
    eq('only nálet and not one raid pays at the planner\'s bar: still the planner\'s bar', Q150.lambda, P.planBest(p150).lambda, 1e-9);
    // 11: a difference that rounds to 0 is ±0, not −0
    {
        const R = W.planCombined(ROUND), d = Object.assign({}, R, { run: Object.assign({}, R.run, { rate: R.nalet.run.rate - 0.3 }) });
        const t = text(W.roundHtml(d, ROUND, false));
        ok('±0 XP per turn, not −0', t.includes('celé kolo dá ±0 XP za tah (±0,0 %)') && !t.includes('−0 XP za tah'), (t.match(/celé kolo dá [^.]*/) || [''])[0]);
    }
    // 12: plurals
    // (no \b: it does not work after ů or č)
    const gen = /(^|[^\d,])[1-4]\s(tanků|mechů|stíhaček|vojáků|bunkrů|základen|plánů)(?![a-záčďéěíňóřšťúůýž])/;
    for (const ex of [{ T: 10, M: 10, J: 10 }, { J: 1 }]) {
        const t = text(html(Object.assign({}, ROUND, ex)));
        ok(`his units ${JSON.stringify(ex)}: "1 stíhačka", "3 tanky", never "1–4 stíhaček"`, !gen.test(t), (t.match(new RegExp(gen.source + '.{0,30}')) || [''])[0]);
    }
    const three = text(html(Object.assign({}, ROUND, { maxTurns: 3 })));
    ok('3 turns: "Prošel jsem N plán / plány / plánů" agrees', /Prošel jsem (1 plán|[2-4] plány|\d*[05-9] plánů|1\d plánů|[\d  ]+ plánů) za/.test(three) && !/Prošel jsem [1-4] plánů/.test(three), (three.match(/Prošel jsem [^z]*/) || [''])[0]);
    // 13: wording
    const noJ = text(html(Object.assign({}, ROUND, { J: '' })));
    ok('his jets unknown: "jejich počet neznám"', noJ.includes('jejich počet neznám') && !noJ.includes('jeho počet neznám'));
    const lim4 = text(html(Object.assign({}, REAL, { hisPct: 161.8, myM: '', myT: '', maxTurns: 25 })));
    ok('limit: "samotné nálety tu mají jen …" (with a verb)', !/samotné nálety tu jen \d/.test(lim4) && (lim4.includes('samotné nálety tu mají jen') || lim4.includes('do limitu')), (lim4.match(/Plán náletu výše[^.]*\./) || [''])[0]);
    const neg = text(html(Object.assign({}, ROUND, { myM: -5 })));
    ok('your mechs −5: the field is empty or 0, not "nevyplnili jste vaše mechy"', neg.includes('pole „Vaši mechové“ je prázdné') && !neg.includes('nevyplnili jste vaše'));
    // 14: the run's rebuild turns are after the bank, so never more than the cost
    {
        const h = html(GHOST), cells = Array.from(h.matchAll(/<td title="[^"]*">(\d+) <span class="nalet-sub">\(2 \+ (\d+) \| (\d+(?:,\d)?)/g));
        ok('run table: 2 + re-ready and the rebuild after the bank never exceed the cost', cells.length === 9 && cells.every(m => Number(m[2]) + 2 <= Number(m[1])
            && Number(m[3].replace(',', '.')) <= Number(m[1]) + 1e-9), cells.map(m => `${m[1]} (2 + ${m[2]} | ${m[3]})`).join(' '));
    }
    // 15: a family's blocker: the need after this family's other types, or the turn limit
    {
        const R = P.planCombined(Object.assign({}, REAL, { hisPct: 161.8, myT: 10000 })), ta = R.families.find(f => f.key === 'TA');
        ok('týl + nálet with 10 000 tanks: týl still short after the nálety (only noční would make it possible)',
            !ta.plan && ta.why[0].why === 'short' && ta.why[0].low > 15000 && ta.why[0].low < 20000, JSON.stringify(ta.why));
        const t = text(html(Object.assign({}, REAL, { hisPct: 161.8, myT: 10000 })));
        ok('…said so: "po náletech nejméně"', /týl \+ nálet nejde: týl potřebuje aspoň 22 400 tanků, po náletech nejméně 1\d \d00; máte 10 000/.test(t), (t.match(/týl \+ nálet nejde: [^|]{0,160}/) || [''])[0]);
    }
    // 16, 27: the laws say what this page computes
    const lawImp = text(html(Object.assign({}, REAL, { hisPct: 161.8 })));
    ok('noční loss share: this run\'s, not a fixed 9–11 %', /Noční – vaše ztráty = 0,091 × poslaní × u \(zde ≈ 5,\d–5,\d % poslaných/.test(lawImp), (lawImp.match(/Noční – vaše ztráty[^;]*/) || [''])[0]);
    ok('"he plays no turns" is an assumption (ghost\'s nálet rounds only)', /předpoklad On během kola nehraje tahy/.test(lawImp));
    ok('κ out of sample: ±3 %, but 9–13 % lower in some sessions', lawImp.includes('Mimo vzorek ±3 %, ale v některých sezeních o 9–13 % níž'));
    // 19: a turn limit below 1 is 1 turn, not 0
    eq('maxTurns 0.5: 1 turn', P.roundState(Object.assign({}, ROUND, { maxTurns: 0.5 })).c.maxTurns, 1);
    // 21: noční 'sat' when it asks for more mechs than you have (it is recomputed, so it falls below them)
    {
        // after 8 týls (his 68 %) the placeholders' noční needs ~81 800 of your 100 000 mechs; his loss caps ~185 000
        const { c, s } = P.roundState(ROUND), s68 = Object.assign(P.cloneState(s), { rH: 68 });
        const row = P.raidNocni(c, s68, 'sat', true);
        ok('"sat" above your mechs: sends all of them now, not "no plan"', !!row && Math.abs(row.send - 100000) < 1e-6 && row.sat > 100000, row ? `${row.send} (caps at ${Math.round(row.sat)})` : 'null');
        const q = P.roundState(Object.assign({}, ROUND, { myM: 400000 })), r3 = P.raidNocni(q.c, P.cloneState(q.s), 3, true);
        ok('a held multiple stops at his loss caps (3× his strength > the caps)', !!r3 && Math.abs(r3.send - Math.max(r3.min, r3.sat)) < 1e-6 && r3.send < 3 * r3.unit, r3 && `${Math.round(r3.send)} / 3× ${Math.round(3 * r3.unit)}`);
        const R = P.planCombined(ROUND);
        const sat = P.replayRound(P.roundState(ROUND).c, P.roundState(ROUND).s, [{ type: 'T', pol: 'min', n: 6 }, { type: 'A', pol: 1.2, n: 6 }, { type: 'N', pol: 'sat', n: 20 }], true);
        ok('placeholders: T6 A6 N20 at his loss caps is played (32 raids) and the plan nets at least as much', sat.rows.length === 32 && R.plan.net >= sat.xp - R.lambda * sat.turns - R.tol - 1e-6,
            `${sat.rows.length} raids, ${Math.round(sat.xp - R.lambda * sat.turns)} vs ${planStr(R.plan)} ${Math.round(R.plan.net)}`);
        // at one bar, more mechs never plan worse (H300: his +300 %, 10k tanks, 100k mechs, 300k soldiers; your 40k tanks)
        const H300 = Object.assign({}, GHOST, { hisPct: 300, T: 10000, M: 100000, X: 300000, myJ: 80000, myT: 40000 });
        const atBar = (o, lam) => { const r0 = P.planCombined(o); return P.planCombined(Object.assign({}, o, { cutoff: 100 * lam / r0.rate3 })); };
        const nets = [105000, 110000, 120000, 150000].map(m => atBar(Object.assign({}, H300, { myM: m }), 1869.4).plan.net);
        ok('H300 at one bar: more mechs, at least the same net', nets.every((x, k) => k === 0 || x >= nets[k - 1] - 1e-6), nets.map(Math.round).join(' → '));
    }
    // 22: how flat the top is
    {
        const R = P.planCombined(ROUND), t = text(html(ROUND));
        ok('placeholders: the near-tie band is shown (other plans within 2 %)', !!R.band && R.band.count >= 1 && t.includes('Vrchol je plochý'), R.band && JSON.stringify(R.band));
    }
    // 24: the import's noční needs 148 000 of your 150 000 mechs
    ok('import: a block whose least send is within 3 % of your stock is flagged', /Noční: 3\. útok potřebuje 148 000 z vašich 150 000 mechů \(1,2× jeho síly; rezerva 1,3 %\)/.test(lawImp), (lawImp.match(/Noční: 3\. útok[^.]*\./) || [''])[0]);
    // 25: what the last block's next raids would give
    ok('import: "keep going" shows the last block\'s next raids', /Když jiný cíl nemáte, můžete pokračovat: další noční dá ~[\d  ]+ XP za tah, dalších \d+ celkem/.test(lawImp));
    // 28: a 'sat' block that only sends the minimum is not "strop jeho ztrát"
    ok('import: the noční at its minimum is not labelled "strop jeho ztrát"', !/strop jeho ztrát, 148/.test(lawImp) && /9× noční \((1,2× jeho síly|minimum 1,2× jeho síly, přepočítané každý útok), 148 000 → 104 300 mechů\)/.test(lawImp), (lawImp.match(/9× noční \([^)]*\)/) || [''])[0]);
}

section('combined: the import from the Bonus tab (his defence at readiness 100)');
{
    const els = {
        tacticalDefenseBonus: { textContent: '+161,80 %' }, 'input-pripravenost': { value: '68' }, Tanky: { textContent: '22 119' },
        Stíhačky: { textContent: '31 448' },
    };
    const b2 = { document: { readyState: 'complete', getElementById: id => els[id] || null, querySelectorAll: () => [] }, performance };
    vm.createContext(b2);
    vm.runInContext(fs.readFileSync(PAGE, 'utf8'), b2);
    const got = b2.WGPage.fromBonusTab ? b2.WGPage.fromBonusTab() : {};
    eq('Bonus tab at readiness 68: his defence at 100 = 2,618 ÷ 0,68 − 1', got.hisPct, (2.618 / 0.68 - 1) * 100, 1e-9);
    eq('…and his readiness goes to the round form', got.rH0, 68);
    els['input-pripravenost'].value = '100';
    const g100 = b2.WGPage.fromBonusTab ? b2.WGPage.fromBonusTab() : {};
    eq('at 100: unchanged', g100.hisPct, 161.8, 1e-9);
}

section('combined: the round form in a fake page (re-render, "Jak se to počítá")');
{
    const field = (name, value, type = 'number') => ({ name, type, value: type === 'checkbox' ? '' : String(value), checked: type === 'checkbox' ? !!value : false });
    const form = fields => {
        const hs = {}, elements = fields.slice();
        fields.forEach(e => { elements[e.name] = e; });
        return { elements, addEventListener: (ev, f) => { (hs[ev] = hs[ev] || []).push(f); }, fire: ev => (hs[ev] || []).forEach(f => f({ preventDefault() {} })) };
    };
    const out = () => ({
        _h: '', renders: 0, det: null,
        set innerHTML(h) { this._h = h; this.renders++; this.det = /<details[^>]*round-how/.test(h) ? { open: /<details[^>]*round-how[^>]*\sopen[\s>]/.test(h) } : null; },
        get innerHTML() { return this._h; },
        querySelector(sel) { return sel === 'details.round-how' ? this.det : null; },
    });
    const bool = k => typeof GHOST[k] === 'boolean';
    const plan = form(Object.keys(GHOST).map(k => field(k, GHOST[k], bool(k) ? 'checkbox' : 'number')));
    const round = form(['T', 'M', 'X', 'myJ', 'myM', 'myT'].map(k => field(k, ROUND[k])));
    const nodes = { planForm: plan, planOut: out(), roundForm: round, roundOut: out() };
    let timers = [];
    const flush = () => { const t = timers; timers = []; t.forEach(f => f && f()); };
    const b3 = {
        document: { readyState: 'complete', getElementById: id => nodes[id] || null, querySelectorAll: () => [] }, performance,
        localStorage: { getItem: () => null, setItem: () => {} },
        setTimeout: f => { timers.push(f); return timers.length; }, clearTimeout: id => { if (id) timers[id - 1] = null; },
    };
    vm.createContext(b3);
    vm.runInContext(fs.readFileSync(PAGE, 'utf8'), b3);
    flush();
    const ro = nodes.roundOut;
    ok('the round renders after load, "Jak se to počítá" closed', ro.renders === 1 && !!ro.det && !ro.det.open, `${ro.renders} renders`);
    ro.det.open = true;                                    // the user opens it
    plan.elements.hisPct.value = ''; plan.fire('input'); flush();
    ok('his defence cleared: no result, no details', !ro.det && ro.innerHTML.includes('Vyplňte jeho taktickou obranu'));
    plan.elements.hisPct.value = '465'; plan.fire('input'); flush();
    ok('typed back: "Jak se to počítá" is still open', !!ro.det && ro.det.open === true);
    const n = ro.renders;
    round.elements.myT.value = '31000'; round.fire('input'); flush();
    round.fire('change'); flush();                         // leaving the field: the same inputs
    eq('"change" after "input" with the same inputs: one render, not two', ro.renders - n, 1);
}
}

process.exit(done() ? 1 : 0);
