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

// (8.12 refit: he loses 4,85 % of the jets sent, so the cap is at 0,16 ÷ 0,0485 = 3,30× his jets; it was 3,44×)
section('his cap: 16 % of his jets at ~3.30× his jets');
eq('cap ratio', P.CAP_RATIO, 3.30, 0.01);
eq('at the cap he loses 16 %', P.killed(3.30 * 10000, 10000), 1600, 5);
eq('below the cap: 4,85 % of the jets sent, whatever his jets', P.killed(50000, 31448), 0.0485 * 50000, 1e-6);
eq('above the cap still 16 %', P.killed(60000, 14330), 0.16 * 14330, 1e-6);
eq('7.12 raid 1: 78k vs 31 448 jets ≈ 3.8k killed (3 830 seen)', P.killed(78000, 31448), 3830, 150);

section('his Protiletecká obrana (help techno.htm: bunkers defend double against a nálet, enemy jets lost +20 %, buildings destroyed −20 %)');
{
    const a = plan({ sends: [70000], raids: 1 }).rows[0], b = plan({ sends: [70000], raids: 1, po: true }).rows[0];
    eq('your jets lost × 1,2', b.la / a.la, 1.2, 1e-9);
    eq('bases destroyed × 0,8', b.lz / a.lz, 0.8, 1e-9);
    ok('his jets and bunkers lost unchanged', b.lj === a.lj && b.lb === a.lb);
    eq('his strength counts his bunkers whole: (J + B) ÷ (J + B/2)', b.unit / a.unit, (GHOST.J + GHOST.B) / (GHOST.J + GHOST.B / 2), 1e-9);
    eq('…so the safe minimum is higher in the same proportion (76 156 → 94 989)', b.min / a.min, (GHOST.J + GHOST.B) / (GHOST.J + GHOST.B / 2), 1e-9);
    ok('off when not given (older saved forms)', plan({ sends: [70000], raids: 1, po: undefined }).rows[0].la === a.la && plan({}).po === false && plan({ po: true }).po === true);
    const r0 = P.roundState(Object.assign({}, GHOST, { myJ: 200000 })), r1 = P.roundState(Object.assign({}, GHOST, { myJ: 200000, po: true }));
    const x0 = P.raidNalet(r0.c, P.cloneState(r0.s), { send: 70000 }, true), x1 = P.raidNalet(r1.c, P.cloneState(r1.s), { send: 70000 }, true);
    ok('the round\'s nálet the same: lost × 1,2, bases × 0,8, his strength with whole bunkers, same kills', Math.abs(x1.lost / x0.lost - 1.2) < 1e-9
        && Math.abs(x1.lz / x0.lz - 0.8) < 1e-9 && Math.abs(x1.unit / x0.unit - (GHOST.J + GHOST.B) / (GHOST.J + GHOST.B / 2)) < 1e-9 && x1.lj === x0.lj && x1.lb === x0.lb);
    eq('…and its safe minimum', P.minSend(r1.c, r1.s, 'A') / P.minSend(r0.c, r0.s, 'A'), (GHOST.J + GHOST.B) / (GHOST.J + GHOST.B / 2), 1e-9);
    const t0 = P.roundState(Object.assign({}, GHOST, { T: 20000, myT: 60000 })), t1 = P.roundState(Object.assign({}, GHOST, { T: 20000, myT: 60000, po: true }));
    ok('týl untouched (no jets in it)', P.raidTyl(t1.c, P.cloneState(t1.s), { send: 30000 }, true).lost === P.raidTyl(t0.c, P.cloneState(t0.s), { send: 30000 }, true).lost);
}

section('his Vlastenec (help 6.3.3: your unit losses +2 % per level in every attack)');
{
    const a = plan({ sends: [70000], raids: 1 }).rows[0], b = plan({ sends: [70000], raids: 1, vlast: 8 }).rows[0];
    eq('nálet: your jets lost × 1,16 at level 8', b.la / a.la, 1.16, 1e-9);
    ok('…his losses, his strength and the safe minimum unchanged (his +4 % per level comes with his bonus)', b.lj === a.lj && b.lb === a.lb && b.lz === a.lz && b.unit === a.unit);
    ok('empty or 0: no change', plan({ sends: [70000], raids: 1, vlast: '' }).rows[0].la === a.la && plan({ sends: [70000], raids: 1, vlast: 0 }).rows[0].la === a.la && plan({}).vlast === 0);
    eq('with Protiletecká obrana too: × 1,2 × 1,16', plan({ sends: [70000], raids: 1, vlast: 8, po: true }).rows[0].la / a.la, 1.2 * 1.16, 1e-9);
    const st = v => P.roundState(Object.assign({}, GHOST, { T: 20000, M: 60000, X: 100000, myJ: 200000, myT: 60000, myM: 300000, vlast: v }));
    const r0 = st(''), r8 = st(8);
    eq('the round\'s nálet: × 1,16', P.raidNalet(r8.c, P.cloneState(r8.s), { send: 70000 }, true).lost / P.raidNalet(r0.c, P.cloneState(r0.s), { send: 70000 }, true).lost, 1.16, 1e-9);
    eq('the round\'s týl: × 1,16', P.raidTyl(r8.c, P.cloneState(r8.s), { send: 30000 }, true).lost / P.raidTyl(r0.c, P.cloneState(r0.s), { send: 30000 }, true).lost, 1.16, 1e-9);
    eq('the round\'s noční: × 1,16', P.raidNocni(r8.c, P.cloneState(r8.s), { send: 200000 }, true).lost / P.raidNocni(r0.c, P.cloneState(r0.s), { send: 200000 }, true).lost, 1.16, 1e-9);
}

section('the target from the first nálet of a round (fromRaid1, no spy report)');
{
    const F = { J: 29050, B: 20086, Z: 2243, fortified: true, land: 16177, S: 107.99, pd: 2142152, w: 45, hisRank: 12, hisPct: 585,
        yourPct: 123, robo: true, strateg: true, genLevel: 8, econFrom: 6, pa: 1095000, yourRank: 12, mozek: true, line: true, war: 1, rH0: 100 };
    const m1 = 'Naši elitní piloti podnikli taktický nálet proti zemi The Year of the Horse(#76)[?] - .ghost (předseda) a zasáhli strategická vojenská zařízení nepřítele. Bylo zničeno 110 vojenských základen nepřítele, 16357 našich stíhaček, 4451 nepřátelských stíhaček, 809 bunkrů a spokojenost v nepřátelské zemi klesá o 6.5%. Získáno 20781 zkušeností.';
    const r = P.fromRaid1(m1, 92000, F);
    ok('8.12 raid 1 (92 000 sent): his jets under his cap (4 451 < 4 462), so only "at least 27 819" and the form\'s 29 050 kept; bunkers at the 4 % cap: 20 225',
        !r.capJ && r.before.J === 29050 && Math.round(r.jMin) === 27819 && r.capB && Math.round(r.before.B) === 20225);
    ok('…bases 110 / 5 % = 2 200, spokojenost 60 + 6,5 / 0,14 = 106,4', Math.round(r.before.Z) === 2200 && Math.abs(r.before.S - 106.43) < 0.01);
    eq('…his tactical defence from your loss: 16 357 / (0,098 × 92 000) × your 3,746 − 1 = +579,7 %', r.before.hisPct, (16357 / (0.098 * 92000) * 2.23 * 1.2 * 1.4 - 1) * 100, 1e-6);
    ok('…after the raid: 24 599 jets, 19 416 bunkers, 2 090 bases, spokojenost 99,9, his defence lower, his prestiž − D',
        Math.round(r.after.J) === 24599 && Math.round(r.after.B) === 19416 && Math.round(r.after.Z) === 2090 && Math.abs(r.after.S - 99.93) < 0.01
        && r.after.hisPct < r.before.hisPct && r.after.pd === 2142152 - (3.5 * 4451 + 3.5 * 809 + 5 * 110));
    const m2 = 'Úplné vítězství! Naši elitní piloti podnikli taktický nálet proti zemi Pošta The Year of the Horse(#76)[?] - .ghost a zasáhli strategická vojenská zařízení nepřítele. Bylo zničeno 105 vojenských základen nepřítele, 15085 našich stíhaček, 4136 nepřátelských stíhaček, 776 bunkrů a spokojenost v nepřátelské zemi klesá o 5.6%. Získáno 19796 zkušeností.';
    const r2 = P.fromRaid1(m2, 88000, F);
    ok('a raid at his cap (4 136 < 98 % of 4,85 % of 88 000): his jets exactly 4 136 / 0,16 = 25 850', r2.capJ && Math.round(r2.before.J) === 25850);
    ok('with his Protiletecká obrana: bases / (5 % × 0,8), his defence / 1,2; Vlastenec 5: / 1,1', Math.round(P.fromRaid1(m1, 92000, Object.assign({}, F, { po: true })).before.Z) === 2750
        && Math.abs((1 + P.fromRaid1(m1, 92000, Object.assign({}, F, { po: true, vlast: 5 })).before.hisPct / 100) * 1.2 * 1.1 - (1 + r.before.hisPct / 100)) < 1e-9);
    const part = P.fromRaid1(m1.replace('Naši elitní', 'Částečné vítězství! Naši elitní'), 92000, F);
    ok('a partial win: bases and spokojenost counted at half (4 400 bases, spokojenost 152,9)', part.partial && Math.round(part.before.Z) === 4400 && Math.abs(part.before.S - (60 + 6.5 / 0.07)) < 1e-9);
    ok('a failed raid, another attack type or no send: an error, nothing filled', !!P.fromRaid1('Našim vzdušným silám se nepodařilo obejít … taktický nálet', 90000, F).err
        && !!P.fromRaid1('Naše mechanické jednotky podnikly noční tažení …', 90000, F).err && !!P.fromRaid1(m1, '', F).err);
    ok('the economic general from raid 1: your bonus without Stratég, so his defence comes out 1,4× lower', Math.abs((1 + P.fromRaid1(m1, 92000, Object.assign({}, F, { econFrom: 1 })).before.hisPct / 100) * 1.4 - (1 + r.before.hisPct / 100)) < 1e-9);
}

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
    // rank 15 (Ničitel populace): +5 % XP, beside mozek and before the 18k bend (16.12)
    eq('rank 15: × 1,05 (under 18k)', P.xpRaid({ D, A, pa: 1095000, pd: 1793000, war: 1, rank15: true }), P.xpRaid({ D, A, pa: 1095000, pd: 1793000, war: 1 }) * 1.05, 1e-6);
    eq('rank 15 above 18k: inside the bend', P.xpRaid({ D: 40000, A: 60000, pa: 1e6, pd: 1e6, war: 1, rank15: true }), 18000 + 0.5 * (0.36 * 60000 * 1.05 - 18000), 1e-6);
    {
        const r14 = P.planCombined(Object.assign({}, GHOST, { yourRank: 14, hisRank: 13 })), r15 = P.planCombined(Object.assign({}, GHOST, { yourRank: 15, hisRank: 14 }));
        eq('planner: your rank 15 → the same raids at × 1,05 XP', r15.run.rows[0].xp / r14.run.rows[0].xp, 1.05, 1e-9);
    }
    eq('rank rule: 12 vs 9 = −10 %', P.rankPenalty(12, 9), -10);
    eq('rank rule: a lead of 1 is free', P.rankPenalty(12, 11), 0);
    const plain = P.xpRaid({ D, A, pa: 1095000, pd: 1793000, war: 1 });
    const both = P.xpRaid({ D, A, pa: 1095000, pd: 1793000, war: 1, line: true, rankPen: -10 });
    eq('line cut and rank rule: only the lower one counts', both / plain, 0.9, 1e-9);
}

section('XP: the round planner\'s noční is the noční preset of 9.12 (× 0,875 past the line, the rank penalty multiplying)');
{
    const D = 3.5 * 3000 + 5 * 80 + 5000, A = 2.7 * 12000;
    const base = { D, A, pa: 950000, pd: 1300000, war: 1, mozek: true, c: 0.25, floor: 0, cut: 0.15 };
    const x = o => P.xpRaid(Object.assign({}, base, o));
    ok('K.NOC.XP: c 0,25, no floor, step 0,875; týl and nálet without a step', P.K.NOC.XP.step === 0.875 && P.K.NOC.XP.c === 0.25 && P.K.NOC.XP.floor === 0
        && P.K.TYL.XP.step === undefined && P.K.NAL.XP.step === undefined);
    eq('step 0,875 past the line: × 0,875 (the 0,85 cut before 9.12)', x({ step: 0.875, line: true }) / x({ step: 0.875 }), 0.875, 1e-12);
    eq('…not past it: as without a step', x({ step: 0.875 }), x({}), 1e-9);
    eq('…a rank lead of 4 (−15 %) stays inside and multiplies: × 0,85 × 0,875', x({ step: 0.875, line: true, rankPen: -15 }) / x({ step: 0.875 }), 0.85 * 0.875, 1e-12);
    eq('…without a step only the lower of the two counts: min(1, 0,85 ÷ 0,85) × 0,85 = 0,85', x({ line: true, rankPen: -15 }) / x({}), 0.85, 1e-12);
    eq('#95 past the line with no rank lead: 0,875 ÷ 0,85 = +2,9 % noční XP', x({ step: 0.875, line: true }) / x({ line: true }), 0.875 / 0.85, 1e-12);
    // the round's raids: the noční × 0,875 past the line, týl × 0,85 and nálet × 0,95 as before (the same sends, line on and off)
    const st = line => P.roundState(Object.assign({}, GHOST, { T: 20000, M: 60000, X: 400000, myJ: 200000, myT: 60000, myM: 300000, line }));
    const on = st(true), off = st(false);
    const ratio = (f, send) => f(on.c, P.cloneState(on.s), { send }, true).xp / f(off.c, P.cloneState(off.s), { send }, true).xp;
    eq('the round\'s noční: × 0,875 past the line', ratio(P.raidNocni, 200000), 0.875, 1e-12);
    eq('the round\'s týl: × 0,85 past the line, unchanged', ratio(P.raidTyl, 30000), 0.85, 1e-12);
    eq('the round\'s nálet: × 0,95 past the line, unchanged', ratio(P.raidNalet, 70000), 0.95, 1e-12);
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
    ok('raids 1–3 the same, then his cap', p.rows[1].send === p.rows[0].send && p.rows[2].send === p.rows[0].send && p.rows[3].atCap);
    eq('raid 1: 36 % of the army → readiness ~83.7 % right after the attack', p.rows[0].rDrop, 100 - 4.5 * 10 * p.start / 210000, 1e-9);
    // (9.12) the attack's own 2 turns give +2 +2 at 80–89 %: ~87.7 % seen after it, where the re-ready starts
    eq('…~87.7 % after its 2 turns (+2 +2, passive)', p.rows[0].rAfter, p.rows[0].rDrop + 4, 1e-9);
    // ~87.7 → 2 passive turns of +2 → ~91.7, then +1 +2 dotace twice → ~97.7, then the part of one more: 4.1 stepped;
    // the planner averages the stepped count over one step width around ~87.7: 3.99
    const ra = p.rows[0].rAfter;
    eq('…re-ready 3.99 turns: the stepped 4.1 (2 passive, 2 with dotace, a tenth of one more) averaged over one step width', p.rows[0].readyTurns, 3.99, 0.005);
    eq('…within a fifth of a turn of the stepped count', p.rows[0].readyTurns, 4 + (88 - ra) / 3, 0.2);
    eq('dotace every turn: 3.08 (stepped 3.1)', plan({ dotace: 'always' }).rows[0].readyTurns, 3.08, 0.005);
    p.rows.forEach(r => eq(`raid ${r.i}: cost = max(2 + re-ready, (losses − jets made beyond earlier losses) ÷ production)`,
        r.cost, Math.max(2 + r.readyTurns, Math.max(0, r.la - r.bank) / 1150), 1e-9));
    ok('raids 1–3 rebuild their own losses (nothing made beyond them yet)', p.rows.slice(0, 3).every(r => r.bank === 0 && r.byLoss));
    ok('XP per turn = XP ÷ cost', p.rows.every(r => Math.abs(r.xpPerTurn - r.xp / r.cost) < 1e-9));
    // (9.12: with the attack's 2 turns re-readying, every raid of the 10 stays above the bar)
    ok('stop between raid 8 and 10 of 10', p.stop >= 8 && p.stop <= 10, p.stop);
    eq('the bar is 80 % of the first 3 raids\' XP per turn', p.lambda, 0.8 * p.rows[2].cumXp / p.rows[2].cumT, 1e-9);
    ok('the raid after the stop (if any) is below the bar', p.stop === p.rows.length || p.rows[p.stop].xpPerTurn < p.lambda);
    ok('the stop is where XP − bar × turns peaks', p.rows.every(r => r.cumXp - p.lambda * r.cumT <= p.net + 1e-6));
}

section('send size: every size from the minimum to his cap, one bar for all');
{
    const b = P.planBest(Object.assign({}, GHOST));
    const first = b.sweep[0], last = b.sweep[b.sweep.length - 1];
    eq('smallest = 1.2× his strength', first.start / first.first.unit, 1.2, 1e-9);
    eq('largest = his cap (3.30 × his jets)', last.start, last.first.cap, 1e-6);
    ok('one bar for every size', b.sweep.every(q => q.lambda === b.lambda));
    eq('bar = 80 % of the best first 3 raids of any size tried', b.lambda, 0.8 * Math.max(...b.cands.map(q => q.lead)), 1e-9);
    ok('every size stops where its raid falls below the bar',
        b.sweep.every(q => q.stop === q.rows.length || q.rows[q.stop].xpPerTurn < b.lambda));
    // 8.12: each size's net averaged with the sizes within ±0,03× of it (fifth round: the net of neighbouring sizes
    // wobbles, and single sizes at 99,0 % moved the plan 1,2× → 1,42× → 1,2×); sizes whose average is within 1 % of
    // the best average are as good as equal; the smallest of them is the plan
    const avg = q => { const nb = b.cands.filter(p => Math.abs(p.ratio - q.ratio) <= 0.03 + 1e-9); return nb.reduce((a, p) => a + p.net, 0) / nb.length; };
    ok('each size\'s net averaged with the sizes within ±0,03× of it', b.near.win === 0.03 && b.cands.every(q => Math.abs(q.netAvg - avg(q)) < 1e-6));
    const topNet = Math.max(...b.cands.map(q => q.net)), topAvg = Math.max(...b.cands.map(q => q.netAvg));
    ok('the plan is the smallest size whose average is within 1 % of the best average, of every size tried', b.plan === b.sweep[b.bestIdx]
        && b.plan.netAvg >= 0.99 * topAvg && b.cands.every(q => q.start >= b.plan.start - 1e-6 || q.netAvg < 0.99 * topAvg));
    ok('…the sizes tried are 0,01× of his strength apart; the range within 1 % is reported', b.cands.length > 40
        && Math.abs(b.near.lo - b.plan.start / b.plan.first.unit) < 1e-12 && b.near.hi >= b.near.lo && b.near.top.net === topNet && b.near.topAvg.netAvg === topAvg);
    // (8.12 refit: your losses grow 1:1 with the send, so at his +465 % the 1,2× minimum is the best size itself; with the
    // old laws it netted 1,1 % below the best, 1,27×, and its average 0,6 % below the best average)
    eq('7.12: recommended 1,2×, the size that nets the most (it was 1,1 % below the best at 1,27×)', b.plan.start / b.plan.first.unit, 1.2, 1e-9);
    ok('…1,2× nets the most of every size tried, 22 531 (18 024 before 9.12; it was 17 524 against 17 717)', b.near.top === b.sweep[0] && Math.round(b.sweep[0].net) === 22531, Math.round(b.near.top.net));
    ok('…and its average with its neighbours is the best average too, 22 523 (18 020 before 9.12; it was 17 572 against 17 679)', b.near.topAvg === b.sweep[0] && Math.round(b.sweep[0].netAvg) === 22523, Math.round(b.near.topAvg.netAvg));
    // .ghost 7.12 with Stratég: the 1.2× minimum already loses ~11.3k jets (11.7k before the 8.12 refit), so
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
    ok('user test: his cap nets the most; the plan is the smallest size within 1 % of it', Math.abs(u.near.top.start - u.plan.first.cap) < 1e-6
        && u.plan.start < u.plan.first.cap && u.plan.net >= 0.99 * u.near.top.net, `${u.plan.start} / ${u.plan.first.cap}`);
    ok('user test: the smallest size stops earlier than the best', u.sweep[0].stop < u.plan.stop, `${u.sweep[0].stop} / ${u.plan.stop}`);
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
eq('62 % → +3 (the user saw 68 % → 71 % in a turn, 9.12; it was guessed +4)', P.readyGain(62), 3);
eq('68 % → +3 (seen)', P.readyGain(68), 3);
eq('55 % → +4, 45 % → +5 (one less than first guessed, like 60–69 %; never measured below 68 %, help: 1–6 %)', P.readyGain(55) * 10 + P.readyGain(45), 45);
eq('100 % → nothing', P.readyGain(100), 0);
eq('87 % → 98 %, dotace from 90: 5 turns (the user\'s 2 + 5)', P.reReady(87, 98, 'from90').turns, 5);
eq('83 % → 98 %, dotace every turn: 5 turns', P.reReady(83, 98, 'always').turns, 5);
eq('83 % → 98 %, no dotace: 11 turns', P.reReady(83, 98, 'never').turns, 11);
eq('already there: 0 turns', P.reReady(98.5, 98, 'from90').turns, 0);
eq('planner counts the last turn in part: 87 → 98 in 4⅓', P.reReadyFrac(87, 98, 'from90').turns, 4 + 1 / 3, 1e-9);
eq('…and ends exactly at the target', P.reReadyFrac(87, 98, 'from90').r, 98);
eq('not even raid 1 above the bar: 0 raids', P.stopAt([{ xp: 100, cumXp: 100, cumT: 1 }], 200), 0);
{
    // 8.12: the stepped count jumps with where in a turn's step the raid leaves you (85,9 % vs 86 %: a third of a turn)
    const step = (r, g, d) => { let t = 0; while (r < g - 1e-9 && t < 200) { const st = P.readyGain(r) + (d === 'always' || (d !== 'never' && r >= 90) ? 2 : 0); if (r + st >= g) return t + (g - r) / st; r += st; t++; } return t; };
    eq('the stepped count is not monotone: from 89,9 % a third of a turn shorter than from 90 % (dotace every turn)', step(89.9, 98, 'always') - step(90, 98, 'always'), -0.3, 0.01);
    let ups = 0;
    const far = { from90: 0, always: 0, never: 0 };
    for (const d of ['from90', 'always', 'never']) for (const g of [80, 95, 98, 100]) {
        let prev = Infinity;
        for (let r = 40; r <= 100; r += 0.01) {
            const t = P.reReadyFrac(r, g, d).turns;
            if (t > prev + 1e-12) ups++;
            far[d] = Math.max(far[d], Math.abs(t - step(r, g, d)));
            prev = t;
        }
    }
    eq('the planner\'s re-ready never grows with readiness (every dotace, targets 80-100, 40-100 % by 0,01)', ups, 0);
    // (without dotace the stepped count jumps by up to a whole turn at a band's edge; the non-increasing envelope lifts below it)
    ok('…and stays within 0,35 turn of the stepped count with dotace (from 90 % or every turn), 0,85 without', far.from90 <= 0.35 && far.always <= 0.35 && far.never <= 0.85, JSON.stringify(far));
    ok('…0 turns from the target up, readiness kept', P.reReadyFrac(98, 98, 'from90').turns === 0 && P.reReadyFrac(99.5, 98, 'from90').r === 99.5 && P.reReadyFrac(97.99, 98, 'from90').turns > 0);
    eq('…85,9 % and 86 % (dotace from 90 %) differ by 0,37 turn stepped', step(85.9, 98, 'from90') - step(86, 98, 'from90'), 0.367, 0.001);
    eq('…and by 0,05 in the planner\'s count', P.reReadyFrac(85.9, 98, 'from90').turns - P.reReadyFrac(86, 98, 'from90').turns, 0.054, 0.01);
}
// (9.12: the floor holds right after the attack; its 2 turns then give +5 +5 below 50 %)
eq('sending 3× the army still leaves 40 % right after the attack', plan({ army: 25000 }).rows[0].rDrop, 40);
eq('…and 50 % after its 2 turns', plan({ army: 25000 }).rows[0].rAfter, 50);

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
    // ("doplnit" plays each raid's cost before the next since 9.12, the rebuild of its losses included, as the round does;
    // "nedoplňovat" still plays only 2 + re-ready turns, or the jets for the next minimum, and sends what is left)
    const p = plan({ mode: 'ready' }), f = plan({});
    ok('raid 2 sends less than raid 1', p.rows[1].send < p.rows[0].send);
    ok('still at least 1.2× in every raid', p.rows.every(r => r.strength >= 1.2 - 1e-9));
    ok('raid 1 played only 2 + re-ready turns', p.rows[0].T === 2 + p.rows[0].readyTurns);
    ok('…while "doplnit" plays raid 1\'s cost (the rebuild of its losses, longer here)', f.rows[0].T === f.rows[0].cost && f.rows[0].cost > 2 + f.rows[0].readyTurns);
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
// the placeholders with an army of 400 000: every unit counts 1 in the readiness drop since 8.12 (the user),
// and with 210 000 a noční of 100 000 mechs costs ~21 points of readiness, so only nálet pays (9× at 1,2×; 1,21× in the fourth round)
const ROUND = Object.assign({}, GHOST, { T: 5000, M: 60000, X: 400000, myJ: 80000, myM: 100000, myT: 30000, army: 400000 });
const REAL = Object.assign({}, GHOST, { T: 22119, M: 189663, X: 125846, myJ: 80000, myM: 150000, myT: 30000 });
const ms = f => { const t0 = performance.now(); const r = f(); return [r, performance.now() - t0]; };
// a render's time against the user's ~1,5 s: measured once more when over it (a loaded machine), the faster of the two
// (tenth round: the ninth had raised the limits to 2,5 s, so a render could slow to 2,4 s unnoticed)
const LIMIT_MS = 1500;
const timed = f => { let [r, t] = ms(f); if (t > LIMIT_MS) { const [r2, t2] = ms(f); if (t2 < t) { r = r2; t = t2; } } return [r, t]; };
const planStr = p => p ? p.blocks.map(b => `${b.type}${b.n}(${typeof b.pol === 'number' ? b.pol.toFixed(2) : b.pol})`).join(' ') : '-';

section('his vláda (11.12): Diktatura and Komunismus half the spokojenost rate, Fundamentalismus bases ×1,5');
{
    const st = o => P.roundState(Object.assign({}, GHOST, { S: 110 }, o));
    const ratio = o => { const { c, s } = st(o); const h0 = P.hisH100(c, s); P.raidNalet(c, s, { send: 70000 }, true, true); return P.hisH100(c, s) / h0; };
    // one nálet: spokojenost 110 → 103 (−7), bases −5 %
    const base = ratio({}), dik = ratio({ vlada: 'Diktatura' }), kom = ratio({ vlada: 'Komunismus' }), fun = ratio({ vlada: 'Fundamentalismus' });
    const { c } = st({});
    const bases = (z, m) => 1 + c.w + P.basesEffect(z, c.land, m);
    eq('no vláda: his bonus × (1 − 3,5 %/1,05) for the spokojenost, × the bases ratio', base,
        bases(2243 * 0.95, 1) / bases(2243, 1) * (1 + 0.03 * 0.5 / 1) / (1 + 0.1 * 0.5), 1e-9);
    eq('Diktatura: the spokojenost part at 0,25 % per 1 %', dik, bases(2243 * 0.95, 1) / bases(2243, 1) * (1 + 0.03 * 0.25) / (1 + 0.1 * 0.25), 1e-9);
    eq('Komunismus the same as Diktatura', kom, dik, 1e-12);
    ok('…so his bonus falls less than with 0,5', dik > base, `${dik} / ${base}`);
    eq('Fundamentalismus: bases up to 30 % (×1,5)', fun, bases(2243 * 0.95, 1.5) / bases(2243, 1.5) * (1 + 0.03 * 0.5) / (1 + 0.1 * 0.5), 1e-9);
    eq('the bases effect ×1,5: 1 000 bases on 10 000 km → 20,0 %', P.basesEffect(1000, 10000, 1.5), 1.5 * (0.2 - 0.2 * Math.exp(-1.1)), 1e-12);
    eq('…and as before without (13,3 %)', P.basesEffect(1000, 10000), 0.2 - 0.2 * Math.exp(-1.1), 1e-12);
    const pr = o => P.planRound(Object.assign({}, GHOST, { S: 110, sends: [70000, 70000] }, o));
    eq('the nálet planner the same: raid 2 his multiplier, Diktatura over none', pr({ vlada: 'Diktatura' }).rows[1].H / pr({}).rows[1].H, dik / base, 1e-9);
    eq('an unknown vláda counts as none', ratio({ vlada: 'Nesmysl' }), base, 1e-12);
}

section('combined: the nálet alone at planBest\'s size, in whole turns, is planBest\'s run');
{
    const b = P.planBest(GHOST), R = P.planCombined(GHOST);
    eq('planBest\'s size is one of the nálet sizes (1,2× his strength: the smallest within 1 %, averaged with its neighbours)', R.naletRatio, 1.2, 1e-9);
    const { c, s } = P.roundState(GHOST);
    const rp = P.replayRound(c, s, [{ type: 'A', pol: R.naletRatio, n: b.run.rows.length }], true);
    ok('as many raids', rp.rows.length === b.run.rows.length, `${rp.rows.length} / ${b.run.rows.length}`);
    eq('costs 10, 10, 9, 8, 7, 5, 5, 4, 3, 3 up to the stop (10 raids; 10, 10, 9, 8, 7, 6, 5, 4, 4 and 9 before 9.12)', rp.rows.slice(0, b.run.stop).map(r => r.cost).join(), '10,10,9,8,7,5,5,4,3,3');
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

section('combined: only nálet possible, the round is the nálet planner\'s plan as it is (seventh round: it deferred to it only within 1,5 turns\' worth)');
{
    // no plan of the search has týl or noční: the round is the planner's run, its own numbers and bar, whatever the
    // search's whole-turn nálet plans net (there is no type to decide, so nothing to contradict)
    const same = (label, o) => {
        const b = P.planBest(o), R = P.planCombined(o), n = b.run.stop, xp = b.run.rows[n - 1].cumXp, T = b.run.rows[n - 1].cumT;
        ok(`${label}: the round is the planner's run (its raids, own XP and turns, its bar)`, R.mode === 'defer' && R.np.shown === 'own' && R.plan.planner
            && R.plan === R.nalet.plan && R.nalet.run.rows.length === n && R.nalet.run.xp === xp && R.nalet.run.turns === T && R.lambda === b.lambda && R.barOf === 'nalet',
            `${planStr(R.plan)} ${R.mode} ${R.np && R.np.shown}`);
        // the round's own laws at the planner's size: your army grows as in planRound (review: it was held at 210 000)
        const { c, s } = P.roundState(o);
        const rp = P.replayRound(c, s, [{ type: 'A', pol: R.naletRatio, n }], true);
        ok(`${label}: the round's laws play the same raids (send, share of the army, cost, XP)`, rp.rows.length === n && rp.rows.every((q, k) => {
            const r = b.run.rows[k];
            return Math.abs(q.send - r.send) < 1e-6 && Math.abs(q.share - r.share) < 1e-12 && q.cost === r.cost && Math.abs(q.xp / r.xp - 1) < 1e-9;
        }), rp.rows.map(q => q.cost).join());
        return { b, R, rp };
    };
    // after the Bonus import his defence reads +161,8 %: the army grows 210k → 224k by raid 8.
    // (8.12 refit: the planner sent 3,40× his strength there, 100 095 jets, more than the round form's 80 000: with 120 000;
    // 9.12: it sends 1,79×, 52 631)
    const imp = Object.assign({}, REAL, { hisPct: 161.8, myM: '', myT: '', myJ: 120000 });
    const a = same('import (+161,8 %), 120 000 jets', imp);
    // (8.12: the planner recommends the smallest size within 1 %; it was 9 raids at 1,37×, 57 061 XP in 44 turns, before that
    // 10 raids at 1,2×, 57 049 XP in 44 turns)
    ok('import: the planner\'s 8 raids at 1,79×, 63 195 XP in 37 turns (7 at 3,40×, 68 604 XP in 51 before 9.12; review: 7 raids, 41 660 XP, 32 turns)', a.R.np.n === 8 && Math.abs(a.R.naletRatio - 1.79) < 0.005
        && Math.round(a.R.run.xp) === 63195 && a.R.run.turns === 37, `${a.R.np.n} raids at ${a.R.naletRatio.toFixed(2)}×, ${Math.round(a.R.run.xp)} XP, ${a.R.run.turns} turns`);
    // (fifth round: 8× at 1,4× netted 7 191 against its 6 002, 1,0 turn's worth: the round showed that one; seventh: it does not compare)
    {
        // (9.12: 6× at his cap 8 865 against its 8 raids' 6 351; it was 7× at his cap 10 269 against its 7 raids' 10 088)
        const { c, s } = P.roundState(imp), r6 = P.replayRound(c, s, [{ type: 'A', pol: 'cap', n: 6 }], true);
        ok('import: in whole turns 6× nálet at his cap nets 8 865 against the planner\'s 6 351 at its bar: the round is still the planner\'s 8 raids',
            planStr(a.R.plan) === 'A8(1.79)' && Math.round(r6.xp - a.R.lambda * r6.turns) === 8865 && Math.round(a.R.run.net) === 6351, `${planStr(a.R.plan)} ${Math.round(a.R.run.net)}`);
    }
    const last = a.rp.rows[a.rp.rows.length - 1];
    ok('import: your army grows with production beyond the losses (210 000 → ~224 400 by raid 8; ~236 600 by raid 7 before 9.12)', a.rp.rows.length === 8 && last.army > 220000,
        last && Math.round(last.army));
    // (review: 9× all, 103 375 XP in 65 turns. 8.12 refit: it was +118 %, where the planner now plays 6 turns after its 5th raid
    // and counts 7, the rebuild of its losses, so the two accountings part from raid 6 on - README "A whole round")
    same('your bonus +123 %', Object.assign({}, GHOST, { yourPct: 123 }));
    same('your bonus +122 %', Object.assign({}, GHOST, { yourPct: 122 }));
    same('ghost (7.12)', GHOST);
    // (until 9.12 planRound counted turns its own way: with the economic general from raid 4 army and prestiž grew by the turns
    // played, not each raid's cost, and the same sends gave over 1 000 XP less by the round's laws. Since 9.12 it plays each
    // raid's cost too, so they agree.) With only nálet possible the round shows the planner's own numbers anyway (review 3 had
    // compared them with the search's; the fifth round pinned them within 1,5)
    const e = Object.assign({}, GHOST, { econFrom: 4, myJ: 120000 }), eb = P.planBest(e), eR = P.planCombined(e);
    {
        const { c, s } = P.roundState(e), q = P.cloneState(s);
        eb.run.rows.slice(0, eb.run.stop).forEach((r, k) => P.stepRound(c, q, 'A', { send: r.send }, k === 0, true));
        ok('economic general from raid 4: the planner\'s sends by the round\'s laws are worked out (np.same), and give its own XP and turns (over 1 000 XP apart before 9.12)', !!eR.np.same
            && Math.abs(eR.np.same.xp - q.xp) < 1e-6 && eR.np.same.turns === q.turns && Math.abs(eR.np.same.xp - eR.np.own.xp) < 1e-6 && eR.np.same.turns === eR.np.own.turns,
            JSON.stringify([eR.np.same.xp, eR.np.own.xp, eR.np.same.turns, eR.np.own.turns]));
        ok('…only nálet: the round is the planner\'s 10 raids in its own numbers', eR.mode === 'defer' && eR.plan.planner && eR.run.xp === eb.run.rows[eb.run.stop - 1].cumXp,
            `${planStr(eR.nalet.plan)} ${Math.round(eR.run.xp)}`);
    }
    // týl and noční possible at +161,8 %: the round compares the nálet alone of ≥ 3 raids, not one raid (9.12: on the import's
    // army, 260 000, the nálet alone wins; with an army of 350 000 all three types do)
    const R = P.planCombined(Object.assign({}, REAL, { hisPct: 161.8, army: 350000 }));
    ok('import with your units: the round is compared with a nálet alone of ≥ 3 raids, not a single raid',
        R.plan.key !== 'A' && R.nalet.plan.raids >= 3, planStr(R.nalet.plan));
    // where the round cannot use the planner's plan it says why
    const np = o => P.planCombined(Object.assign({}, ROUND, o)).np || {};
    // review 3: the nálet planner ignored his readiness (the import puts his defence at 100 % in the shared form)
    ok('his readiness 60 %: the planner\'s plan, played at his 60 % by the round\'s laws', np({ rH0: 60 }).why === null && !!np({ rH0: 60 }).same);
    {
        const R60 = P.planCombined(Object.assign({}, ROUND, { myJ: 60000 }));
        ok('60 000 jets of yours: the planner sends 76 200, its 1,2× (army 400 000; 80 000 before 9.12)', R60.np.why === 'myJ' && Math.round(R60.np.maxSend / 100) * 100 === 76200, Math.round(R60.np.maxSend));
    }
    const rd = P.planCombined(Object.assign({}, GHOST, { mode: 'ready' })), rb = P.planBest(Object.assign({}, GHOST, { mode: 'ready' }));
    ok('"nedoplňovat": the planner\'s run, sending what is left', rd.nalet.plan.planner && rd.nalet.run.rows[1].send < rd.nalet.run.rows[0].send
        && rd.nalet.run.xp === rb.run.rows[rb.run.stop - 1].cumXp);
    const lim = P.planCombined(Object.assign({}, GHOST, { maxTurns: 59 }));
    ok('59 turns: the planner\'s run, the raids that fit', lim.np.own.cut && lim.nalet.plan.planner && lim.nalet.plan.raids === 8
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
    eq('every unit counts 1 (8.12, the user): 200 000 mechs of an army of 400 000 → 77,5 % right after the attack', row.rDrop, 100 - 4.5 * 10 * 200000 / 400000, 1e-9);
    eq('…82,5 % after its 2 turns (+3, +2; 9.12)', row.rAfter, 82.5, 1e-9);
    const m2 = P.roundState(Object.assign({}, ROUND, { myM: 200000, army: 210000 }));
    eq('the army is at least your jets + mechs + tanks (210 000 entered, 310 000 of them)', m2.c.army, 310000);
    // (9.12, the user: readiness follows the share of the whole army, "only about the relative size of the attacking units
    // against the whole unit pool"; until 9.12 the drop was raised with the army, 4,5 × 310 000 ÷ 210 000, and the same noční
    // left 57,1 %)
    ok('…and the drop stays as entered: 4,5 (not raised with the army)', m2.c.drop === 4.5 && m2.c.dropIn === 4.5, m2.c.drop);
    eq('…so 200 000 mechs are a smaller share, of 310 000: 71,0 % right after the attack (the drop raised with the army said 57,1 %)', P.stepRound(m2.c, m2.s, 'N', 'all', true, true).rDrop, 100 - 45 * 200000 / 310000, 1e-9);
    {
        // the same for a nálet: 70 000 of the round form's jets with 200 000 mechs and 30 000 tanks (350 000 units, army 210 000)
        const a3 = P.roundState(Object.assign({}, ROUND, { myJ: 120000, myM: 200000, army: 210000 }));
        const ra = P.stepRound(a3.c, P.cloneState(a3.s), 'A', { send: 70000 }, true, true);
        ok('a nálet of 70 000 with 350 000 units on an army of 210 000: the share of 350 000 at the drop of 4,5, 91,0 % right after the attack, 93,0 % after its 2 turns (raised 85,0 %)', a3.c.army === 350000 && a3.c.drop === 4.5
            && Math.abs(ra.share - 70000 / 350000) < 1e-12 && Math.abs(ra.rDrop - (100 - 45 * 70000 / 350000)) < 1e-9 && Math.abs(ra.rAfter - 93) < 1e-9, `${ra.share} ${ra.rDrop} ${ra.rAfter}`);
        const same = P.roundState(Object.assign({}, ROUND, { myJ: 120000, myM: 200000, army: 350000 }));
        ok('…exactly as with the army entered as 350 000', same.c.army === 350000 && P.stepRound(same.c, P.cloneState(same.s), 'A', { send: 70000 }, true, true).rAfter === ra.rAfter);
    }
    ok('no weights per type any more', P.K.W_MECH === undefined && P.K.W_TANK === undefined && m.c.wMech === undefined);
    eq('noční: 6 % of his bases (fortified)', row.kz, 0.06 * 2243, 1e-9);
    const open = P.roundState(Object.assign({}, ROUND, { myM: 200000, fortified: false }));
    eq('…12 % without', P.raidNocni(open.c, open.s, 'all', true).kz, 0.12 * 2243, 1e-9);
    const t = P.replayRound(c, s, [{ type: 'T', pol: 'min', n: 8 }, { type: 'N', pol: 'all', n: 1 }], true);
    const n1 = t.rows[8];
    ok('týls bank production; the noční after them rebuilds its mechs from it', n1.type === 'N' && n1.bank > n1.lossTurns && n1.lossTurns > 1, `bank ${n1.bank.toFixed(2)} turns, cost ${n1.cost}, loss ${n1.lossTurns.toFixed(2)} turns`);
    // 8.12: "Výroba během útoků jde do zásoby i pro další typ útoku" unchecked: the bank empties when the type changes
    const off = P.roundState(Object.assign({}, ROUND, { bankAcross: false }));
    const t0 = P.replayRound(off.c, off.s, [{ type: 'T', pol: 'min', n: 8 }, { type: 'N', pol: 'all', n: 1 }], true);
    ok('…unchecked: the noční starts with an empty bank, its rebuild in whole turns', t0.rows[8].bank === 0 && t0.rows[7].bank === t.rows[7].bank
        && t0.rows[8].cost >= Math.ceil(t0.rows[8].lossTurns - 1e-9), `bank ${t0.rows[8].bank}, cost ${t0.rows[8].cost}`);
    ok('…not given (older saved forms): carried, as before', P.roundState(ROUND).c.bankAcross === true && off.c.bankAcross === false
        && P.roundState(Object.assign({}, ROUND, { bankAcross: 'false' })).c.bankAcross === false);
}

section('combined: ghost with placeholders (his 5 000 tanks, 60 000 mechs, 400 000 soldiers; your 80k jets, 100k mechs, 30k tanks)');
{
    const [R, t] = ms(() => P.planCombined(ROUND));
    const order = R.plan.blocks.map(b => b.type);
    ok('the best plan uses týl before noční', order.includes('T') && order.includes('N') && order.indexOf('T') < order.indexOf('N'), planStr(R.plan));
    ok('…and nets more than the nálet alone at the bar', R.plan.net > R.nalet.plan.net + R.tol, `${R.plan.net.toFixed(0)} vs ${R.nalet.plan.net.toFixed(0)}`);
    ok('…in whole turns too', R.run.net > R.nalet.run.net + R.tol, `${R.run.net.toFixed(0)} vs ${R.nalet.run.net.toFixed(0)}`);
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
    {
        const R1 = P.planCombined(Object.assign({}, ROUND, { maxTurns: 1 })), fN = R1.families.find(f => f.key === 'N');
        ok('a 1-turn limit says which type does not fit: týl, noční, and the noční alone row', R1.types.T.why === 'turns' && R1.types.N.why === 'turns'
            && fN.why.length === 1 && fN.why[0].type === 'N' && fN.why[0].why === 'turns', JSON.stringify(fN.why));
    }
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
    const e = P.planCombined(Object.assign({}, ROUND, { cutoff: 70, myT: '' }));
    ok('laťka 70, no tanks: the nálet block at its 14 is flagged', (e.plan.atMax || []).includes('A'), planStr(e.plan));
}

section('combined: noční when he has almost no mechs (review: more of your mechs gave a worse plan)');
{
    // (9.12: 400 000 mechs raise an army of 400 000 to 510 000 and, the drop as entered, lower every raid's share and with it
    // the bar's plans: compared at the army of 510 000 for both, so only the mechs differ)
    const M0 = Object.assign({}, ROUND, { M: 0, army: 510000 });
    const a = P.planCombined(Object.assign({}, M0, { myM: 150000 })), b = P.planCombined(Object.assign({}, M0, { myM: 400000 }));
    ok('400 000 mechs plan at least as well as 150 000 (army 510 000)', b.plan.net >= a.plan.net - 1e-6 && b.plan.blocks.some(x => x.type === 'N'),
        `${planStr(a.plan)} ${Math.round(a.plan.net)} / ${planStr(b.plan)} ${Math.round(b.plan.net)}`);
    {
        // …and with the army of 400 000 entered, at the bar of 150 000 mechs (the 400 000 raise the army, so their bar is higher)
        const a4 = P.planCombined(Object.assign({}, M0, { myM: 150000, army: 400000 })), b40 = P.planCombined(Object.assign({}, M0, { myM: 400000, army: 400000 }));
        const b4 = P.planCombined(Object.assign({}, M0, { myM: 400000, army: 400000, cutoff: 100 * a4.lambda / b40.rate3 }));
        ok('…army 400 000: at one bar 400 000 mechs (army 510 000) plan better than 150 000 (41 110 against 34 320; 43 067 against 32 260 before 9.12)', Math.abs(b4.lambda - a4.lambda) < 1e-6
            && b4.plan.net >= a4.plan.net - 1e-6 && Math.round(b4.plan.net) === 41110 && Math.round(a4.plan.net) === 34320, `${Math.round(a4.plan.net)} / ${Math.round(b4.plan.net)}`);
    }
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
    // everything possible: the placeholders at his +0 %, the most distinct plans (~1.29 million since 9.12; ~1.3, README; ~1.4 before the 8.12 refit); a second
    // search for the other setting of "Výroba během útoků jde do zásoby i pro další typ útoku" doubles it (ninth round:
    // ~650-800 ms in node; skipped, and said so, when the whole plan would take more than K.BUDGET_MS)
    const [R, t] = timed(() => P.planCombined(Object.assign({}, ROUND, { hisPct: 0 })));
    ok(`worst case ≤ 1 500 ms, measured again once if over (typically 650-800; two searches): ${t.toFixed(0)} ms, ${R.count} plans + ${R.countExtra}${R.bankSkip ? ' (second search skipped)' : ''}`,
        t <= LIMIT_MS && R.count > 1.25e6 && (R.countExtra > 1.25e6 || !!R.bankSkip));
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
    // (tenth round: the nálet block's later raids are cut to his cap, so "nejvýš jeho strop"; 8.12 refit: every jet, 80 000;
    // 9.12: 1,4× his strength)
    ok('the verdict names the blocks in order', /Nejvíc vynese: \d+× týl \(minimum, [\d  ]+ → [\d  ]+ tanků\), pak \d+× nálet \(1,4× jeho síly, nejvýš jeho strop, [\d  ]+ → [\d  ]+ stíhaček\), pak \d+× noční/.test(full), full.slice(0, 200));
    // with an army of 400 000 the planner sends its 1,2× minimum, 76 156 (9.12; it sent up to 80 000, 79 964, and before that
    // 81 200), no more than your 80 000: the nálet alone is its raids by the round's laws. With fewer jets than it sends the
    // search's, with yours: at his +350 % it sends up to 62 700 (1,24×), and 61 000 jets do not give the bar (9.12; at +465 %
    // with 79 000 jets it was "nejlépe 8× nálet (1,2× jeho síly …)", ~95 365 XP in 57 turns)
    ok('…and compares with the nálet alone, the planner\'s 10 raids by the round\'s laws', full.includes('Samotné nálety: útoky plánu náletu výše, 10× nálet (1,2× jeho síly, nejvýš jeho strop), ~105 401 XP za 63 tahů')
        && !full.includes('Plánovač náletu výše posílá až'), (full.match(/Samotné nálety[^;]*/) || [''])[0]);
    const f79 = text(html(Object.assign({}, ROUND, { hisPct: 350, myJ: 61000 })));
    ok('…his +350 % with 61 000 jets, fewer than the planner sends: the search\'s nálety with yours, and said so', f79.includes('Samotné nálety laťku nedají: nejvýš ~1 924 XP za tah (aspoň 3 útoky)')
        && f79.includes('Plánovač náletu výše posílá až 62 700 stíhaček, máte 61 000: samotné nálety tu počítám s vašimi stíhačkami'), (f79.match(/Samotné nálety[^;]*/) || [''])[0]);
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
    // the rank rule is said (14.12: McDavko's rank 8 left in the form for ghost's 12 cut every raid by 20 % unseen)
    const r8 = text(html(Object.assign({}, ROUND, { yourRank: 13, hisRank: 8 })));
    ok('rank 13 on 8: the −20 % is said (short: the nálet planner above says it in full)', r8.includes('Hodnostní postih −20 % XP jako v plánovači náletu výše (vaše hodnost 13, jeho 8)'), r8.slice(0, 300));
    ok('rank 13 on 10: −10 %, in full without his jets', text(html(Object.assign({}, ROUND, { J: 0, yourRank: 13, hisRank: 10 })))
        .includes('Hodnostní postih −10 % XP: vaše hodnost 13, jeho 10 (útok o 2 a více hodností níž'));
    ok('rank 13 on 12: no rank note', !text(html(Object.assign({}, ROUND, { yourRank: 13, hisRank: 12 }))).includes('Hodnostní postih'));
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
    // (9.12: the army of your 260 000 units at the drop as entered, 4,5, so a raid is a smaller share than of 210 000. Since the
    // attack's 2 turns re-ready (9.12) the nálet alone wins there, 5× at 2,5×; on an army of 350 000 (#95's on 3.-4.12) all three
    // types win, and the planner sends 2,38×, within your 80 000 jets, so the nálet alone is its raids by the round's laws. Before
    // it 7× at 2,67×, ~67 622 XP in 42 turns; until 9.12 the drop was raised to 5,6 and it was the search's 8× with every jet,
    // 71 866 XP in 54 turns; 8.12 refit: it was 9× at 1,7×, 65 303 XP in 50 turns)
    ok('import with your units, army 350 000: compares with the nálet alone, the planner\'s 6 raids at 2,38× by the round\'s laws',
        text(html(Object.assign({}, REAL, { hisPct: 161.8, army: 350000 }))).includes('Samotné nálety: útoky plánu náletu výše, 6× nálet (2,38× jeho síly, nejvýš jeho strop), ~60 275 XP za 25 tahů'));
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
    // 2: only nálet possible: the planner's run (chosen in fractions of a turn) was overridden by whole-turn nálet plans of the search
    // (second review: in 1 393 of 2 103 inputs; the fifth round: beyond 1,5 turns' worth). Since the seventh round the round is that
    // plan as it is: there is no type to decide, and the planner's verdict stands (with a turn limit, its raids that fit).
    // (8.12 refit: at his +161,8 % the planner sends 3,50×, 102 833 jets, at +250 % 2,12×, 92 263: more than the default 80 000)
    for (const [label, o] of [['his +161,8 %, target 100, cutoff 95, 120 000 jets', Object.assign({}, GHOST, { hisPct: 161.8, target: 100, cutoff: 95, myJ: 120000 })],
        ['target 100', Object.assign({}, GHOST, { target: 100 })], ['yours +100 %, his +250 %, 100 000 jets', Object.assign({}, GHOST, { yourPct: 100, hisPct: 250, myJ: 100000 })],
        ['his real units, 30 turns (the planner\'s run cut short)', Object.assign({}, REAL, { myM: '', myT: '', maxTurns: 30 })]]) {
        const R = P.planCombined(o), b = P.planBest(o), k = R.np.own ? R.np.own.n : 0;
        ok(`${label}: only nálet, the round is the planner's run (its raids that fit the turn limit), in its own numbers`,
            R.mode === 'defer' && R.plan.planner && k > 0 && R.run.xp === b.run.rows[k - 1].cumXp && R.run.turns === b.run.rows[k - 1].cumT && R.lambda === b.lambda,
            `${planStr(R.plan)} ${R.mode} ${k}`);
    }
    {
        // (the recheck: "Nevyplatí se nic: žádný plán nedá laťku" under the planner's "Skončete po 3. útoku")
        const o = Object.assign({}, GHOST, { hisPct: 161.8, target: 100, cutoff: 95, myJ: 120000 }), R = P.planCombined(o), t = text(html(o)).replace(/~ /g, '~').replace(/ ;/g, ';');
        // (9.12: 5× at 2,13×, 48 430 XP in 28 turns, −2 115; it was 5× at 3,50×, 57 071 XP in 43 turns, −914)
        ok('…its 5 raids below its bar in whole turns: never "Nevyplatí se nic", the planner\'s plan with its whole-turn numbers, and why',
            R.run.net < 0 && !t.includes('Nevyplatí se nic') && t.includes('Jde jen nálet – plán náletu výše: 5× nálet (2,13× jeho síly, 62 700 stíhaček). Celkem ~48 430 XP za 28 tahů = 1 730 XP za tah; '
                + 'v celých tazích je to pod laťkou plánovače (1 805 XP za tah; zisk nad laťkou −2 115), plánovač útoky vybírá ve zlomcích tahu.')
            && /nálet 5× nálet \(2,13× jeho síly\) – plán náletu výše 5 48 430 28 1 730 pod laťkou v celých tazích \(−2 115\)/.test(t) && !t.includes('Samotné nálety tu proto'), t.slice(0, 400));
    }
    // 4: the bar's source when no plan has 3 raids
    const five = text(html(Object.assign({}, ROUND, { maxTurns: 5 })));
    ok('5 turns, no plan with 3 raids: the bar is said to come from every plan', five.includes('všech plánů (žádný nemá 3 útoky)') && !five.includes('plánů s aspoň 3 útoky'));
    // 5: the planner's plan can be longer than the 14 the search tries; said so
    const long = text(html(Object.assign({}, GHOST, { raids: 30, target: 80, dotace: 'always', cutoff: 40, myJ: 200000 })));
    ok('22 raids from the nálet planner (19 before 9.12, 20 before the 8.12 refit): no "14 útoků za sebou" note beside it', long.includes('22× nálet') && !long.includes('14 útoků za sebou'));
    // 6: týl families that pay, under a nálet-only winner (9.12: on the placeholders with no mechs týl + nálet wins now; on the
    // import the nálet alone does, týl + nálet netting 7 788)
    const t6 = text(html(Object.assign({}, REAL, { hisPct: 161.8 })));
    ok('nálet wins, týl + nálet still pays: "vynesou méně", not "nejdou nebo se nevyplatí"', t6.includes('Kombinace s týlem nebo nočním vynesou méně') && !t6.includes('nejdou nebo se nevyplatí'), t6.slice(0, 400));
    // 7: týl and noční rest on his defence, which the Bonus tab reads without his general and advances (9.12: where they are
    // planned: the import on an army of 350 000; on its own 260 000 the nálet alone wins now)
    const imp = text(html(Object.assign({}, REAL, { hisPct: 161.8, army: 350000 })));
    ok('týl/noční planned: a note on his tactical defence (+161,8 % vs +465 %)', imp.includes('Týl a noční stojí na jeho taktické obraně (+161,8 % při 100 %)') && imp.includes('+161,8 % místo +465 %'));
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
    // 11: a difference that rounds to 0 is ±0, not −0 (tenth round: the difference of the two rates as shown, rounded)
    {
        const R = W.planCombined(ROUND), x = Math.round(R.nalet.run.rate);
        const at = (a, b) => text(W.roundHtml(Object.assign({}, R, { run: Object.assign({}, R.run, { rate: a }),
            nalet: Object.assign({}, R.nalet, { run: Object.assign({}, R.nalet.run, { rate: b }) }) }), ROUND, false));
        const t = at(x + 0.2, x - 0.3);
        ok('±0 XP per turn, not −0', t.includes('celé kolo dá ±0 XP za tah (±0,0 %)') && !t.includes('−0 XP za tah'), (t.match(/celé kolo dá [^.]*/) || [''])[0]);
        // the recheck: differences from unrounded numbers came out 1 off the numbers shown ("zisk 15 075 … zisk 14 846 … o 228")
        const t2 = at(x + 0.45, x + 0.55);
        const shown = v => { const n = v.toLocaleString('cs-CZ').replace(/\s/g, ' '); return t2.includes(`= ${n} XP za tah ;`) || t2.includes(`= ${n} XP za tah;`); };
        ok('rates shown as x and x + 1: "celé kolo dá −1 XP za tah", the difference of the numbers shown (it said ±0)', shown(x) && shown(x + 1)
            && t2.includes('celé kolo dá −1 XP za tah'), (t2.match(/celé kolo dá [^.]*/) || [''])[0]);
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
    // (8.12 refit: the planner sends 100 095 jets there, more than the default 80 000)
    const lim4 = text(html(Object.assign({}, REAL, { hisPct: 161.8, myM: '', myT: '', maxTurns: 25, myJ: 120000 })));
    ok('limit: "samotné nálety tu mají jen …" or "do limitu se vejde(-ou) … které … dá(-jí)" (with a verb)', !/samotné nálety tu jen \d/.test(lim4)
        && (lim4.includes('samotné nálety tu mají jen') || /do limitu se vejd(e|ou) \d+ útok(y|ů)?, kter(ý|é) (dá|dají) v celých tazích/.test(lim4)), (lim4.match(/Plán náletu výše[^.]*\./) || [''])[0]);
    const neg = text(html(Object.assign({}, ROUND, { myM: -5 })));
    ok('your mechs −5: the field is empty or 0, not "nevyplnili jste vaše mechy"', neg.includes('pole „Vaši mechové“ je prázdné') && !neg.includes('nevyplnili jste vaše'));
    // 14: the run's rebuild turns are after the bank, so never more than the cost
    {
        const h = html(GHOST), cells = Array.from(h.matchAll(/<td title="[^"]*">(\d+) <span class="nalet-sub">\(2 \+ (\d+) \| (\d+(?:,\d)?)/g));
        ok('run table: 2 + re-ready and the rebuild after the bank never exceed the cost (10 raids; 9 before 9.12)', cells.length === 10 && cells.every(m => Number(m[2]) + 2 <= Number(m[1])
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
    // 16, 27: the laws say what this page computes (9.12: on the import with an army of 350 000, where the noční is played)
    const lawImp = text(html(Object.assign({}, REAL, { hisPct: 161.8, army: 350000 })));
    ok('noční loss share: this run\'s, not a fixed 9–11 % (one value when the range rounds to one)', /Noční – vaše ztráty = 0,091 × poslaní × u \(zde ≈ 4,\d(–4,\d)? % poslaných/.test(lawImp) && !/zde ≈ (4,\d)–\1 %/.test(lawImp), (lawImp.match(/Noční – vaše ztráty[^;]*/) || [''])[0]);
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
        // (the bar of 120 000 mechs; "all you have until his caps fall below it" is a plan only for that stock, README Limits)
        const lam = P.planCombined(Object.assign({}, H300, { myM: 120000 })).lambda;
        const nets = [105000, 110000, 120000, 150000, 200000].map(m => atBar(Object.assign({}, H300, { myM: m }), lam).plan.net);
        ok('H300 at one bar: more mechs plan at least within 3 % of fewer', nets.every((x, k) => k === 0 || x >= 0.97 * Math.max(...nets.slice(0, k))), nets.map(Math.round).join(' → '));
    }
    // 22: how flat the top is (9.12: with the noční XP × 0,875 past the line no plan is within 2 % at his +465 %; at +470 % 14 are)
    {
        const o = Object.assign({}, ROUND, { hisPct: 470 }), R = P.planCombined(o), t = text(html(o));
        ok('placeholders at his +470 %: the near-tie band is shown (other plans within 2 %)', !!R.band && R.band.count >= 1 && t.includes('Vrchol je plochý'), R.band && JSON.stringify(R.band));
    }
    // 24: the import with 134 000 mechs: its noční needs 131 000 of them (8.12 refit; it was 133 500 in its 7th raid). (9.12: on
    // the import's army, 244 000 units, the nálet alone wins; with an army of 300 000 the noční needs 133 500 in its 7th raid)
    const t134 = text(html(Object.assign({}, REAL, { hisPct: 161.8, myM: 134000, army: 300000 })));
    ok('import, 134 000 mechs, army 300 000: a block whose least send is within 3 % of your stock is flagged', /Noční: 7\. útok potřebuje 133 500 z vašich 134 000 mechů \(1,2× jeho síly; rezerva 0,3 %\)/.test(t134), (t134.match(/Noční: \d+\. útok[^.]*\./) || [''])[0]);
    // 25: what the last block's next raids would give
    // (9.12, army 350 000: 2 in 9 turns, all 12; on the import's 260 000 it was 8 in 55, all 16, and before that 5 in 39, all 14)
    ok('import, army 350 000: "keep going" shows the last block\'s next raids, those above cutoff × the bar, and all', /Když jiný cíl nemáte, můžete pokračovat: další noční dá ~[\d  ]+ XP za tah; laťka je [\d  ]+; další 2 \(dokud dávají aspoň 80 % laťky\) ~[\d  ]+ XP za 9 tahů \([\d  ]+ XP za tah\); všech 12 celkem/.test(lawImp),
        (lawImp.match(/Když jiný cíl nemáte[^.]*\./) || [''])[0]);
    // 28: a 'sat' block that only sends the minimum is not "strop jeho ztrát"
    {
        // (the mech weight 1/3 made one on the import; with every unit at 1 none is chosen: the placeholders' run with
        // its noční sends set to their minimum)
        const R = W.planCombined(ROUND), ni = R.plan.blocks.findIndex(b => b.type === 'N' && b.pol === 'sat');
        const run = Object.assign({}, R.run, { rows: R.run.rows.map(r => r.block === ni ? Object.assign({}, r, { send: r.min }) : r) });
        const lh = W.roundHtml(Object.assign({}, R, { run }), ROUND, false);
        const vd = text((lh.match(/<p class="nalet-verdict">([\s\S]*?)<\/p>/) || ['', ''])[1]), fm = text((lh.match(/round-fams[^>]*>([\s\S]*?)<\/table>/) || ['', ''])[1]);
        // (9.12: 17 noční; 16 before)
        ok('placeholders, the noční at its minimum: "minimum 1,2× jeho síly, přepočítané každý útok", not "strop jeho ztrát"', ni >= 0
            && /17× noční \(minimum 1,2× jeho síly, přepočítané každý útok, /.test(vd) && /17× noční \(minimum 1,2× jeho síly\)/.test(fm)
            && !/17× noční \(strop jeho ztrát/.test(vd + fm), (vd.match(/17× noční \([^)]*\)/) || [''])[0]);
    }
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
    ok('no Protiletecká obrana checkbox on the page: nothing about it imported', !('po' in g100));
    els['checkbox-protiletecka'] = { checked: true, disabled: false };
    ok('his Protiletecká obrana ticked among the Bonus tab\'s advances: imported as po', b2.WGPage.fromBonusTab().po === true);
    els['checkbox-protiletecka'].checked = false;
    ok('…not ticked: po false', b2.WGPage.fromBonusTab().po === false);
    els['checkbox-protiletecka'] = { checked: true, disabled: true };
    ok('…ticked but disabled (his vláda cannot have it): po false', b2.WGPage.fromBonusTab().po === false);
    ok('no Vlastenec checkbox on the page: nothing about him imported', !('vlast' in b2.WGPage.fromBonusTab()));
    els['checkbox-vlastenec'] = { checked: true }; els['input-generaloveLevel'] = { value: '8' };
    eq('his Vlastenec ticked on the Bonus tab: imported at the general level, 8', b2.WGPage.fromBonusTab().vlast, 8);
    els['checkbox-vlastenec'].checked = false;
    eq('…not ticked: 0', b2.WGPage.fromBonusTab().vlast, 0);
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
    ok('nálet planner: no rank note at 12 on 12', !nodes.planOut.innerHTML.includes('Hodnostní postih'));
    plan.elements.yourRank.value = '13'; plan.elements.hisRank.value = '8'; plan.fire('input'); flush();
    ok('nálet planner: rank 13 on 8 says the −20 % in full', nodes.planOut.innerHTML.includes('Hodnostní postih −20 % XP: vaše hodnost 13, jeho 8'), nodes.planOut.innerHTML.slice(0, 300));
}
}

/* ------------------------------------------------------------------------
 * The third review of the combined round (8.12): each check failed before its fix.
 */
{
const vm = require('vm'), fs = require('fs'), path = require('path');
const PAGE = path.join(__dirname, '..', 'page.js'), INDEX = path.join(__dirname, '..', 'index.html');
const box = { document: { readyState: 'complete', getElementById: () => null, querySelectorAll: () => [] }, performance };
vm.createContext(box);
vm.runInContext(fs.readFileSync(PAGE, 'utf8'), box);
const W = box.WGPage, html = o => W.roundHtml(W.planCombined(o), o, false);
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const idx = fs.readFileSync(INDEX, 'utf8');
const formOf = id => (idx.match(new RegExp(`<form id="${id}"[\\s\\S]*?</form>`)) || [''])[0];
// the page's defaults (index.html), the nálet form plus the round form
const DEF = Object.assign({}, GHOST, { yourPct: 121, fortified: true, econFrom: '', start: '', mode: 'refill', rH0: 100,
    T: '', M: '', X: '', myJ: 80000, myM: '', myT: '', prodM: 1600, prodT: 862, maxTurns: '' });
const IMPU = Object.assign({}, REAL, { hisPct: 161.8 });
// (9.12: on the import's own army, your 260 000 units, the nálet alone wins now; on an army of 350 000, #95's on 3.-4.12, all
// three types do: the checks of týl and noční texts use it)
const IMPA = Object.assign({}, IMPU, { army: 350000 });
// the player's #152 (3.12 and 4.12) as the fits saw it, with #95's stocks then
const YOU = { yourPct: 121, robo: true, strateg: true, genLevel: 8, pa: 1095000, yourRank: 12, mozek: true, line: true, war: 1, prod: 1150, army: 210000,
    drop: 4.5, dotace: 'from90', target: 98, r0: 100, margin: 1.2, raids: 10, cutoff: 80, start: '', mode: 'refill', econFrom: '', prodM: 1600, prodT: 862, maxTurns: '' };
const P152_3 = Object.assign({}, YOU, { J: 5851, B: 10000, Z: 2431, land: 10914, S: 99.3, pd: 1330000, hisPct: 520, w: 40, hisRank: 11, fortified: true,
    T: 13913, M: 88225, X: 400000, pa: 818000, yourRank: 10, war: 1.1, genLevel: 7, myJ: 80000, myM: 150000, myT: 29000 });
const P152_4 = Object.assign({}, YOU, { J: 2849, B: 8000, Z: 2251, land: 10914, S: 100, pd: 1342000, hisPct: 530, w: 40, hisRank: 12, fortified: true,
    T: 9982, M: 81800, X: 327905, pa: 954000, yourRank: 11, war: 1 });

section('combined: third review (8.12)');
{
    // C1: the nálet planner reads his readiness (the import puts his defence at 100 % into the shared form)
    {
        const same = (a, b) => JSON.stringify(a.rows.map(r => [r.send, r.la, r.xp, r.cost])) === JSON.stringify(b.rows.map(r => [r.send, r.la, r.xp, r.cost]));
        const inputs = [GHOST, Object.assign({}, GHOST, { econFrom: 4 }), Object.assign({}, GHOST, { mode: 'ready' }), Object.assign({}, GHOST, { start: 90000 }), Object.assign({}, GHOST, { hisPct: 161.8, yourPct: 200 })];
        ok('his readiness 100 % (or not given): planRound and planBest exactly as before', inputs.every(o => {
            const a = P.planBest(o), b = P.planBest(Object.assign({}, o, { rH0: 100 })), c = P.planBest(Object.assign({}, o, { rH0: '' }));
            return same(a.run, b.run) && same(a.run, c.run) && same(a.plan, b.plan) && a.lambda === b.lambda && a.run.stop === b.run.stop;
        }));
        const b100 = P.planRound(Object.assign({}, GHOST, { sends: [76000] })), b68 = P.planRound(Object.assign({}, GHOST, { rH0: 68, sends: [76000] }));
        eq('his readiness 68 %: the planner\'s unit of his strength × 0,68', b68.first.unit / b100.first.unit, 0.68, 1e-12);
        eq('…and your loss for the same send × 0,68^0,9 (the round\'s law)', b68.rows[0].la / b100.rows[0].la, Math.pow(0.68, 0.9), 1e-12);
        // (8.12 refit: at his 68 % the planner sends 2,12× his strength, 91 655 jets, more than the default 80 000: 100 000)
        const o68 = Object.assign({}, DEF, { rH0: 68, myJ: 100000 }), R = P.planCombined(o68), b = P.planBest(o68);
        const { c, s } = P.roundState(o68), q = P.cloneState(s);
        const rp = b.run.rows.slice(0, b.run.stop).map((r, k) => P.stepRound(c, q, 'A', { send: r.send }, k === 0, true));
        ok('his 68 %: the round\'s laws replay the planner\'s run raid for raid (cost, XP)', !!R.np && R.np.why === null && rp.every((x, k) => x.cost === b.run.rows[k].cost
            && Math.abs(x.xp / b.run.rows[k].xp - 1) < 1e-9), rp.map(x => x.cost).join());
        ok('…and, only nálet, the round is that run as at 100 %', !!R.np.same && R.mode === 'defer' && R.nalet.plan.planner && R.nalet.run.xp === b.run.rows[b.run.stop - 1].cumXp, planStr(R.nalet.plan));
        ok('index.html: "Jeho připravenost" is in the nálet form (both planners), not in the round form', /name="rH0"/.test(formOf('planForm')) && !/name="rH0"/.test(formOf('roundForm')));
    }
    // C2: one plan is not shown as two (only nálet: the planner's run, in its own numbers)
    {
        const o = Object.assign({}, DEF, { yourPct: 100, hisPct: 300, strateg: false, target: 95, myJ: 1e6 }), R = P.planCombined(o);
        ok('your +100 %, his +300 %, no Stratég: the planner\'s sends once, as its run', R.np.shown === 'own' && R.families.filter(f => f.plan).length === 1, `${planStr(R.nalet.plan)} ${R.np.shown}`);
    }
    // C3, C4, C7: only nálet possible, the round is the planner's plan as it is, so it gives no other nálety and no reasons (the third
    // review's "Počet útoků" 5, "Začít s" 90 000 and no Stratég with 120 000 jets: the round had played other nálety and said why;
    // since the seventh round it defers to the planner there), and when the planner stops at 0 raids, nothing pays (its verdict)
    {
        for (const [label, o] of [['"Počet útoků" 5', Object.assign({}, DEF, { raids: 5 })], ['"Začít s" 90 000', Object.assign({}, DEF, { start: 90000, myJ: 120000 })],
            ['no Stratég, 120 000 jets', Object.assign({}, DEF, { strateg: false, myJ: 120000 })],
            ['"nedoplňovat"', Object.assign({}, DEF, { mode: 'ready', yourPct: 100, hisPct: 300, cutoff: 60, target: 95, prod: 900, myJ: 1e6 })]]) {
            const R = P.planCombined(o), t = text(html(o)), b = P.planBest(o);
            ok(`${label}, only nálet: the round is the planner's plan, no reason line, no line above the planner`, R.mode === 'defer' && R.plan.planner
                && R.run.xp === b.run.rows[b.run.stop - 1].cumXp && !t.includes('Plánovač náletu výše') && !t.includes('Samotné nálety tu proto') && W.planNote(W.planCombined(o)) === '',
                `${planStr(R.plan)} ${R.mode}`);
        }
        // (8.12 refit: its 100 095 jets need more than the default 80 000; 9.12: 8 raids at 1,79×, it was 7 at 3,40×)
        const ti = text(html(Object.assign({}, IMPU, { myM: '', myT: '', myJ: 120000 })));
        ok('import, 120 000 jets: the planner\'s 8 raids, no second nálet plan', !ti.includes('Samotné nálety tu proto') && ti.includes('– plán náletu výše: 8× nálet'), ti.slice(0, 300));
        // (the recheck: the round showed 4× nálet paying in whole turns under the planner's "nevyplatí se". 9.12: at laťka 100 % its
        // later raids, cheaper in turns, give the bar (9 raids): laťka 105 %)
        const oz = Object.assign({}, DEF, { cutoff: 105, target: 95 }), Rz = W.planCombined(oz), tz = text(html(oz));
        ok('laťka 105: the planner plays 0 raids, so does the round ("Nevyplatí se nic: plán náletu výše nedá laťku ani prvním útokem"), its nálet row says so',
            P.planBest(oz).run.stop === 0 && !Rz.plan && Rz.mode === 'defer' && tz.startsWith(' Nevyplatí se nic: plán náletu výše nedá laťku ani prvním útokem (laťka ')
            && tz.includes('nálet nevyplatí se: plán náletu výše nedá laťku ani prvním útokem') && !tz.includes('Kolo v celých tazích'), tz.slice(0, 600));
    }
    // C5: the line above the nálet planner
    {
        // (recheck 8.12: it said "vynese víc" next to a lower XP per turn, without totals or the round's net. 8.12 refit: the
        // planner sent 100 600 jets on the import, more than the round form's 80 000: 120 000. 9.12: the army of those 300 000
        // units at the drop as entered, so the planner sends 80 900; it was 5× nálet, 1× týl, 5× noční, 132 236 XP in 103 turns,
        // net 17 208, the planner 68 626 XP in 51 turns, net 11 671. Since the attack's 2 turns re-ready (9.12) the nálet alone
        // wins there; on an army of 350 000 týl and noční do, and it was 5× nálet, 1× týl, 3× noční, 111 301 XP in 63 turns,
        // net 13 513, the planner 62 440 XP in 35 turns, net 8 113)
        const n1 = text(W.planNote(W.planCombined(Object.assign({}, IMPA, { myJ: 120000 })))).trim();
        ok('týl and noční win (army 350 000): a line above the nálet planner says so, with totals, turns and both nets at the round\'s bar', /^Celé kolo níže vynese víc celkem i nad laťkou kola \(2 059 XP za tah, z nejlepšího plánu jakéhokoli typu\): 5× nálet \(2,38× jeho síly, nejvýš jeho strop\), pak 2× týl \(všechny tanky\), pak 7× noční \(minimum 1,2× jeho síly\), ~160 917 XP za 67 tahů, zisk 22 997; tento plán náletu dá ~60 275 XP za 25 tahů, zisk 8 813\.$/.test(n1), n1);
        // the planner's run below the round's bar: "při ní se nevyplatí" (the clitic in second position)
        const n3 = text(W.planNote(W.planCombined(Object.assign({}, ROUND, { cutoff: 95, T: 9982, myJ: 120000, army: 500000 })))).trim();
        ok('…and when the planner\'s run does not pay at it: "při ní se nevyplatí"', /; tento plán náletu dá( podle zákonů kola)? ~[\d  ]+ XP za \d+ tahů, při ní se nevyplatí \(−[\d  ]+\)\.$/.test(n3) && !n3.includes('nevyplatí se'), n3);
        const n2 = text(W.planNote(W.planCombined(Object.assign({}, DEF, { myJ: 60000 })))).trim();
        ok('60 000 jets: the line says the planner sends more', n2.startsWith('Máte 60 000 stíhaček') && n2.includes('posílá až 76 300') && n2.includes('nálet tak nejde'), n2);
        ok('the default page: no line', W.planNote(W.planCombined(DEF)) === '');
        ok('index.html: the line sits outside #planOut, hidden', /<p id="planRoundNote"[^>]*hidden><\/p>\s*<div id="planOut"/.test(idx));
    }
    // C8, D14, D15: the shared form's words
    ok('labels: Robokracie for jets and mechs; margin and laťka hints name the round', idx.includes('Robokracie (stíhačky a mechové ×1,2)')
        && idx.includes('v kole níže stejně u týlu (tanky) a nočního (mechové)') && idx.includes('V kole níže stejné % z nejlepšího plánu jakéhokoli typu s aspoň 3 útoky'));
    ok('nálet rules: "plánovač", Robokracie kept without the general, × 10 in the readiness drop', !/\bplanner\b/.test(idx.replace(/<!--[\s\S]*?-->/g, '').split('<section id="tab-poznatky"')[1] || '')
        && idx.includes('zůstane (1 + bonus bez generála) × Robokracie') && idx.includes('(pokles na 10 % armády) × 10 × podíl poslaných'));
    // (8.12 refit: the laws as the page plays them, and the loss law's "±0,6 %" with the raids it holds on; it said "±2 %" in 6 of 7)
    ok('D4: the nálet laws of the 8.12 refit: his cap 3,3×, he loses 4,85 % of the jets sent (5× his bunkers), you 0,098 × sent × his ÷ yours',
        idx.includes('dokud jeho strop (3,3 × jeho stíhačky) nespadne níž') && idx.includes('stíhačky 4,85 % poslaných stíhaček, nejvýš 16 % jeho')
        && idx.includes('bez stropu je zničených stíhaček přesně 5× víc než bunkrů') && idx.includes('0,098 × poslané × (jeho bonus ÷ váš): úměrně poslaným')
        && !/3,44|0,0574|0,208/.test(idx));
    ok('D4: the loss law "±0,6 %" says on which raids (the 22 whose send his bunker loss gives), and the other attackers\' ±2,5 % (not "6 ze 7 útoků")',
        (idx.match(/±0,6 %/g) || []).length === 2 && idx.includes('±0,6 % u 22 útoků, kde jeho ztráta bunkrů prozradí počet poslaných stíhaček')
        && idx.includes('22 útoků #95 na .ghosta (6.–7. 12.) se známým počtem stíhaček ±0,6 %') && idx.includes('52 náletů mazea a dalších ±2,5 %') && !idx.includes('6 ze 7'));
    // B1: týls or nálety before the first noční: their count depends on the noční estimates
    {
        // (the near-tie band's "pokud sedí odhad nočního": 9.12, the placeholders have no band at his +465 %, at +470 % they do)
        // (9.12: the import on an army of 350 000, where the noční is played)
        const tr = text(html(ROUND)), ti = text(html(IMPA)), tn = text(html(Object.assign({}, ROUND, { myT: '', myJ: '' }))), tb = text(html(Object.assign({}, ROUND, { hisPct: 470 })));
        ok('placeholders (his +470 %) and import (army 350 000): the count before the first noční depends on the noční estimates; measure with the first noční',
            [tb, ti].every(t => t.includes('závisí i na odhadu nočního') && t.includes('až 1. noční: zapište, kolik mechů jste poslali a ztratili') && t.includes('pokud sedí odhad nočního (níže)')));
        ok('…not when the noční comes first', !tn.includes('závisí i na odhadu nočního'), tn.slice(0, 300));
        ok('…and that 30 % other constants move it by one to several raids (recheck: "o několik", on the import it was one)', [tr, ti].every(t => t.includes('mohou počet těchto útoků posunout o jeden až několik')));
        ok('placeholders: the earliest point a noční is possible (and his readiness there)', /Noční jde už po \d+\. útoku: když ho zahrajete tam, dozvíte se to dřív \(při jeho 79 % ale ztráta ukáže i neměřený vliv jeho připravenosti\)\./.test(tr),
            (tr.match(/Noční jde už[^.]*\.[^.]*\./) || [''])[0]);
    }
    // B2: a tight noční at his 84 %: the readiness link was never measured; a plan with 5 % slack beside it
    {
        // (9.12: on the import's own army, 244 000 units, the nálet alone wins now; on an army of 300 000 the noční is tight at his 84 %)
        const I134 = Object.assign({}, IMPU, { myM: 134000, army: 300000 }), R = P.planCombined(I134), t = text(html(I134));
        ok('import, 134 000 mechs, army 300 000: the tight noční at his 84 % says the readiness link was never measured', t.includes('Běží navíc při jeho připravenosti 84 %: jak na ní závisí jeho síla u nočního, se nikdy neměřilo'));
        // (9.12: the winner nets 10 696 on the army of 300 000; on the import's own army it was 16 192, and 20 562 before that)
        ok('…and shows a plan with at least 5 % slack', !!R.alt && R.alt.slack >= 0.05 && /Plán s rezervou aspoň 5 % u nočního: [^~]+~[\d  ]+ XP za \d+ tahů, zisk [\d  ]+ místo 10 696 \(rezerva \d+,\d %\)\./.test(t),
            (t.match(/Plán s rezervou[^~]*~[^.]*\./) || [''])[0]);
    }
    // D1, D2, D6: tags, the evidence count, his multiplier vs his strength
    {
        const t = text(html(IMPU));
        ok('laws: his multiplier and Robokracie from the help; the nálet laws split into checked and estimated', t.includes('nápověda Násobek jeho obrany = (1 + jeho taktická obrana z kalkulačky')
            && t.includes('nápověda Robokracie jen u nočního a náletu') && t.includes('ověřeno Nálet – co ověřeno') && t.includes('odhad Nálet – odhad')
            && t.includes('Jeho síla = jeho jednotky × násobek jeho obrany ÷ váš bonus'));
        ok('.ghost: 6 nálet rounds (3 more on #49 and #152), not 9', t.includes('ze 6 kol náletů') && t.includes('v 6 kolech náletů (až 12 útoků)') && !/9 kol/.test(t));
        ok('týl win on #152 quoted by the page\'s own law (0,77 / 0,98 / 1,24)', t.includes('selhal při 0,77× a 0,98× jeho síly, vyhrál od 1,24×'));
        ok('D16: "po náletech nebo nočních"', text(html(Object.assign({}, P152_3, { T: 14500 }))).includes('po náletech nebo nočních nejméně'));
    }
    // D7: the run table's words
    {
        const h = html(GHOST), cell = h.match(/<td title="([^"]*)">(\d+) <span class="nalet-sub">\(2 \+ (\d+) \| (\d+(?:,\d)?)/);
        ok('run table: "2 + dopřipravení", and the tooltip\'s "náhrada ztrát" is the cell\'s', h.includes('Tahy (2 + dopřipravení | náhrada ztrát)') && !!cell
            && cell[1].endsWith(`→ náhrada ztrát ${cell[4]}`), cell && cell[1]);
    }
    // P1 (fourth round, 8.12): every unit counts 1 in the readiness drop (the user; help 6.2.4: the bigger the part of
    // the army that attacks, the more it drops). The 0.5 fitted to these turns is gone. Noční sends are never in the
    // messages (the fit inferred them). With the inferred sends, the form's army of 210 000 and its drop of 4,5 (78k → 83 %),
    // #152's noční cost far more turns than seen (97 and 78 against 59,8 and 49,0); until 9.12 that stayed a puzzle, because the
    // drop was raised with the army, so a larger army could not explain it. Since 9.12 readiness follows the share of the whole
    // army with the drop as entered (the user: "only about the relative size of the attacking units against the whole unit
    // pool"), and the army explains it: with the drop measured on his real army of 8.12 (92k jets of ~170k units → 81 %: 3,5)
    // and the ~330 000-360 000 units #95 had on 3.-4.12 (he then lost ~375 000 mechs in noční), they cost about what was seen:
    // 61 and 47. Since 9.12 the drop is the real one, at the attack, and the attack's 2 turns re-ready by band (the user); the
    // týls and nálety before the noční then re-ready in their own 2 turns and bank less production, so the noční's turns are
    // set by rebuilding the mechs lost (1 600 a turn): 65 and 50 at best, at the drop of 4,7 on 330 000-360 000 (4,6-5 at
    // 350 000-360 000); a lower drop does not go below, a higher one adds re-ready. 3.12 fits, 4.12 is 5 turns over.
    {
        const S12 = [['T', 15525], ...[225, 199, 244, 258, 230, 210].map(b => ['A', b / 0.0097]), ['T', 27125], ...[208, 180, 156].map(b => ['A', b / 0.0097]),
            ...[27938, 25700, 23650, 21763, 20013, 18413].map(x => ['T', x]), ...[148532, 143225, 142796, 138460, 138668, 135055, 135768, 132712, 133839].map(x => ['N', x])];
        const S10 = [...[328, 320, 325, 332, 299, 243].map(b => ['A', b / 0.0097]), ['T', 23938], ['A', 206 / 0.0097],
            ...[28888, 28700, 27213, 25863, 24450, 23150, 21950, 20525].map(x => ['T', x]), ...[113621, 116125, 119278, 121406, 124329, 124627, 126249, 127317].map(x => ['N', x])];
        // the sends are given, so your stocks stay empty (they would raise the army above its 210 000)
        const turns = (o, seq, from, to, f = 1) => {
            const { c, s } = P.roundState(Object.assign({}, o, { myJ: '', myM: '', myT: '' }));
            return seq.map(([t, send]) => P.stepRound(c, s, t, { send: t === 'N' ? send * f : send }, true, true)).slice(from, to).reduce((a, r) => a + r.cost, 0);
        };
        // the turns between noční seen from #95's prestiž quanta (fit/verify-nocni): 59,8 for 8 on 4.12, 49,0 for 7 on 3.12
        const p3 = Object.assign({}, P152_3, { genLevel: 8 }), al = o => Object.assign({}, o, { dotace: 'always' });
        // the share law (9.12): his army then and the real drop (the seen drop 3,5 before 9.12)
        const at = (o, army) => Object.assign({}, o, { army, drop: 4.7 });
        const n4 = turns(at(P152_4, 360000), S12, 17, 25), n3 = turns(at(p3, 360000), S10, 16, 23);
        ok('#152, dotace from 90 %, army 360 000, real drop 4,7: the 8 noční of 4.12 cost 65 turns (59,8 seen), the 7 of 3.12 50 (49,0 seen): 3.12 within 1, 4.12 within 6 (the seen drop 3,5 gave 61 and 47 before 9.12)',
            n4 === 65 && n3 === 50 && Math.abs(n4 - 59.8) <= 6 && Math.abs(n3 - 49.0) <= 1, `${n4} / ${n3}`);
        ok('…with 330 000 … 360 000 units 65 and 50 every time (108,8 seen in all; 61-64 and 47-48 before 9.12)', [330000, 340000, 350000, 360000].every(a => {
            const x = turns(at(P152_4, a), S12, 17, 25), y = turns(at(p3, a), S10, 16, 23);
            return x === 65 && y === 50;
        }), [330000, 360000].map(a => `${turns(at(P152_4, a), S12, 17, 25)},${turns(at(p3, a), S10, 16, 23)}`).join(' / '));
        {
            // the floor: the mechs' rebuild. A drop of 3 gives no fewer turns than 4,7 (67 and 51 at 360 000), and at 4,7 the noční
            // of 4.12 cost what rebuilding their mechs does (losses less the bank, in whole turns of 1 600), 2 + 5-6 re-ready beside it
            const { c, s } = P.roundState(Object.assign({}, at(P152_4, 360000), { myJ: '', myM: '', myT: '' }));
            const rows = S12.map(([t, send]) => P.stepRound(c, s, t, { send }, true, true)).slice(17, 25);
            const low = turns(Object.assign(at(P152_4, 360000), { drop: 3 }), S12, 17, 25);
            ok('…the floor is the mechs\' rebuild: a drop of 3 gives no fewer (67), and at 4,7 the 4.12 noční cost what rebuilding their mechs does (7 of 8; the re-ready about the same)', low >= n4
                && rows.every(r => r.cost === Math.max(2 + r.readyTurns, Math.ceil(r.lossTurns - r.bank - 1e-9))) && rows.filter(r => r.cost === Math.ceil(r.lossTurns - r.bank - 1e-9)).length >= 6,
                `${low}; ${rows.map(r => `${r.cost} (2 + ${r.readyTurns} | ${(r.lossTurns - r.bank).toFixed(1)})`).join(' ')}`);
        }
        // (8.12 refit: 96 and 77 with the old nálet laws: the nálety before them bank a little less; 9.12: 85 and 67, it was 97 and 78)
        eq('…with the old per-unit drop (the form\'s army 210 000, drop 4,5) they cost 85 and 67 turns: 152 against 108,8 seen', [turns(P152_4, S12, 17, 25), turns(p3, S10, 16, 23)].join(), '85,67');
        eq('…with dotace every turn 65 and 51 (72 and 57 before 9.12; 71 and 57 with +4 at 60–69 %)', [turns(al(P152_4), S12, 17, 25), turns(al(p3), S10, 16, 23)].join(), '65,51');
        // (until 9.12 the drop was raised with the army, which ruled the army out: 300 000 with the drop raised in proportion
        // gave 72 and 58 with dotace every turn, as 71 and 57; since 9.12 65 and 51, as 210 000)
        eq('…the old rule could not fit them with a larger army: 300 000 with the drop raised in proportion (dotace every turn) 65 and 51, as 210 000',
            [turns(Object.assign(al(P152_4), { army: 300000, drop: 4.5 * 300 / 210 }), S12, 17, 25), turns(Object.assign(al(p3), { army: 300000, drop: 4.5 * 300 / 210 }), S10, 16, 23)].join(), '65,51');
        ok('index.html: no weight per unit type in the round form', !/name="wMech"|name="wTank"/.test(idx)
            && /všechny vaše jednotky, které teď máte, i s bunkry; každá počítá 1/.test(formOf('planForm')));
        const ft = text(html(ROUND));
        ok('noční check: asks for the mechs sent and the readiness before and after it', ft.includes('Zapište, kolik mechů jste poslali a jakou připravenost jste měli před ním a po něm (po jeho 2 tazích')
            && /Plán počítá každou jednotku jako 1: ~[\d,]+ → ~[\d,]+ % hned po útoku \(po jeho 2 tazích ~[\d,]+ %\)\./.test(ft), (ft.match(/Zapište, kolik mechů[^]*?%\)\./) || [''])[0]);
        // (the page's law text: before 9.12 "seděly … poklesem 3,5 změřeným na ~170 tisících" and per unit 97 and 78)
        ok('law text (9.12): #152\'s noční turns with the army he had then (~330-360k) and the real drop ~4,7: 65 and 50 against ~60 and 49, the rebuild of the mechs binding; the form\'s army 85 and 67', !ft.includes('U nočního se to nikdy neměřilo')
            && ft.includes('vychází s armádou ~330–360 tisíc jednotek, kterou jste tehdy s mechy měli, a poklesem ~4,7 mezi nočními 65 a 50 tahů (viděno ~60 a 49)')
            && ft.includes('4. 12. o 5 tahů víc a nižší pokles to nespraví – tahy pak určuje náhrada ztracených mechů') && ft.includes('vychází 85 a 67 tahů') && !ft.includes('poklesem 3,5') && !ft.includes('rozhodne jeden noční')
            && ft.includes('útokem hned klesne o (pokles na 10 % armády) × 10 × poslané jednotky ÷ armáda, nejníž na 40 %, a 2 tahy útoku ji už vracejí podle pásma'));
    }
    // P2: "keep going" names the raids above cutoff × the bar, and a next raid that only ties the bar
    {
        const o = Object.assign({}, P152_3, { J: 27, B: 0, Z: 1143, land: '', S: '', pd: 661000, hisPct: 135, hisRank: 8, T: 6960, M: 38000, X: 111544, rH0: 97,
            pa: 444000, yourRank: 7, war: 1, genLevel: 8, myM: 150000 });
        const R = W.planCombined(o), t = text(W.roundHtml(R, o, false));
        // (9.12: 5 more, 17 in all; it was 16 in all)
        ok('#163: the next raids while they give at least 80 % of the bar, then all', /další noční dá ~[\d  ]+ XP za tah; laťka je [\d  ]+; dalších 5 \(dokud dávají aspoň 80 % laťky\) ~[\d  ]+ XP za \d+ tahů \([\d  ]+ XP za tah\); všech 17 celkem/.test(t),
            (t.match(/Když jiný cíl nemáte[^.]*\./) || [''])[0]);
        const tie = Object.assign({}, R, { more: Object.assign({}, R.more, { next: R.lambda + 40, nextNet: 120 }) });
        const tt = text(W.roundHtml(tie, o, false));
        ok('…and a next raid just above the bar is said to only tie it', /další noční dá ~[\d  ]+ XP za tah, o málo víc než laťka [\d  ]+ \(zisk jen \+120, míň než desetina tahu\)/.test(tt), (tt.match(/Když jiný cíl nemáte[^.]*\./) || [''])[0]);
    }
    // P3: "Bez útočného generála od útoku č." counts nálety only; týl and noční keep the general, and the page says so
    {
        const o = Object.assign({}, ROUND, { econFrom: 4 }), R = P.planCombined(o), t = text(html(o));
        const rows = R.run.rows, gen = 1.4;
        const tN = rows.filter(r => r.type !== 'A'), aN = rows.filter(r => r.type === 'A');
        ok('economic general from nálet 4: týl and noční with the general', tN.length > 0 && tN.every(r => Math.abs(r.Y / (r.type === 'T' ? 2.214 : 2.214 * 1.2) - gen) < 1e-9),
            planStr(R.plan));
        ok('…nálety from the 4th without it', aN.length >= 4 && aN.every(r => r.econ === (r.k >= 4)) && Math.abs(aN[3].Y / aN[2].Y - 1 / gen) < 0.01);
        ok('…and the verdict and a note say so', t.includes('od 4. náletu bez útočného generála') && t.includes('„Bez útočného generála od útoku č. 4“ tu platí jen pro nálety'), t.slice(0, 400));
    }
    // P4: a few units short of a type: the round with just enough of it (recheck 8.12: only when it nets more at this
    // bar, by more than a tenth of a turn's worth and 2 %, and with both nets; it compared total XP × 1,1)
    {
        const o = Object.assign({}, REAL, { myJ: 75000 }), R = P.planCombined(o), t = text(html(o));
        // (9.12: the army of your 255 000 units at the drop as entered; it was 9× nálet, 100 764 XP in 63 turns, net 18 110 at 1 312.
        // Since the attack's 2 turns re-ready: ~105 401 XP in 64 turns, net 21 455; before, ~105 910 in 65, 20 561 at 1 313)
        ok('ghost\'s real units, 75 000 jets (76 200 needed): no plan; the round with just enough jets, its net at its own bar', !R.plan && !!R.nearMiss
            && R.nearMiss.type === 'A' && R.nearMiss.stock === 76200 && /S 76 200 stíhačkami \(o 1 200 víc, ~1,0 tahu výroby\) by kolo dalo ~105 401 XP za 64 tahů \(1 647 XP za tah\), zisk 21 455 při laťce 1 312: 10× nálet/.test(t),
            (t.match(/S 76 200[^.]*\./) || [''])[0]);
        // the recheck's case: 44 700 mechs would plan no noční, and net only +245 here (under 2 %): no note
        const q = Object.assign({}, DEF, { J: 17730, hisPct: 161.8, rH0: 84, T: 22119, M: 88225, X: 394059, myJ: 120000, myM: 44221, myT: 50000 });
        ok('…the recheck\'s 44 221 mechs (44 700 needed): no note', P.planCombined(q).nearMiss === null);
        // where it is shown with a plan: it nets more at this bar, and the page gives both nets
        const S = Object.assign({}, ROUND, { hisPct: 370.6, yourPct: 161.6, rH0: 68, J: 14111, B: 18959, T: 22119, M: 189663, X: 73675, myJ: 19834, myM: 150000, myT: 50000, maxTurns: 60, army: 210000 });
        const RS = P.planCombined(S), tS = text(html(S));
        ok('…a case with a plan: shown only above the current net by a tenth of a turn and 2 %, with both nets', !!RS.nearMiss && !!RS.run
            && RS.nearMiss.net > RS.run.net + Math.max(RS.tol, 0.02 * RS.run.net) && /, zisk [\d  ]+ při laťce [\d  ]+: .* – místo ~[\d  ]+ XP za \d+ tahů \([\d  ]+ XP za tah\), zisk [\d  ]+\./.test(tS),
            (tS.match(/S [\d  ]+ stíhačkami[^]*?místo[^.]*\./) || [''])[0]);
    }
    // P5: a long round without a turn limit
    {
        const t = text(html(ROUND)), tl = text(html(Object.assign({}, ROUND, { maxTurns: 150 })));
        ok('placeholders, no turn limit: a 130-turn round (137 before 9.12, 140 before the 8.12 refit) says it counts on playing it all, and what 60 turns give', /Kolo má 130 tahů a počítá s tím, že ho dohrajete[^.]*\. První bloky připravují ty další: po 60 tazích má ~[\d  ]+ XP \(\d+ % celku\)/.test(t)
            && !tl.includes('Kolo má'), (t.match(/Kolo má[^.]*\.[^.]*\./) || [''])[0]);
    }
    // P6: his strop below the 1.2× minimum: the nálet block sends the minimum, and says so
    {
        // (an army of 259 000 = your units; until 9.12 one of 210 000 was raised to them with the drop raised too, and the noční
        // no longer paid; now 210 000 plans the same as 259 000)
        const o = Object.assign({}, P152_3, { B: 8200, army: 259000 }), R = P.planCombined(o), t = text(html(o));
        ok('#152, bunkers 8 200: "minimum 1,2× jeho síly; jeho strop je níž", not "jeho strop"', R.plan.blocks[0].pol === 'cap' && /10× nálet \(minimum 1,2× jeho síly; jeho strop je níž, /.test(t)
            && /všechny tři 10× nálet \(minimum 1,2× jeho síly\), pak/.test(t), (t.match(/všechny tři \d+× nálet \([^)]*\)/) || [''])[0]);
    }
}

section('combined: his readiness saved with the round form (recheck 8.12)');
{
    // before "Jeho připravenost" moved into the nálet form it was saved with the round form; his defence was saved at
    // 100 % (divided by it): kept at 100 % it planned him 1/readiness too strong
    const field = (name, value) => ({ name, type: 'number', value: String(value), checked: false });
    const mk = fields => { const elements = fields.slice(); fields.forEach(e => { elements[e.name] = e; }); return { elements, addEventListener: () => {} }; };
    const load = saved => {
        const plan = mk(Object.keys(GHOST).map(k => field(k, GHOST[k])).concat([field('rH0', 100)])), round = mk([field('myJ', 80000)]);
        const store = Object.assign({}, saved), msg = { textContent: '' };
        const nodes = { planForm: plan, roundForm: round, planOut: { innerHTML: '' }, roundOut: { innerHTML: '', querySelector: () => null }, planImportMsg: msg };
        const b4 = {
            document: { readyState: 'complete', getElementById: id => nodes[id] || null, querySelectorAll: () => [] },
            performance, localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } }, setTimeout: () => 0, clearTimeout: () => {},
        };
        vm.createContext(b4);
        vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'page.js'), 'utf8'), b4);
        return { plan, msg, store };
    };
    const a = load({ 'wgbonus.planNalet': JSON.stringify({ hisPct: '461.76' }), 'wgbonus.planKolo': JSON.stringify({ rH0: '68', myJ: '80000' }) });
    ok('a readiness of 68 saved with the round form moves into the nálet form, and the page says so', a.plan.elements.rH0.value === '68'
        && a.msg.textContent.includes('Jeho připravenost 68 %, uloženou dřív u formuláře kola, jsem přesunul'), a.msg.textContent);
    ok('…once: the nálet form now keeps it', JSON.parse(a.store['wgbonus.planNalet']).rH0 === '68');
    const b = load({ 'wgbonus.planNalet': JSON.stringify({ rH0: '100' }), 'wgbonus.planKolo': JSON.stringify({ rH0: '68' }) });
    ok('…not when the nálet form has its own', b.plan.elements.rH0.value === '100' && b.msg.textContent === '');
}
}

/* ------------------------------------------------------------------------
 * The fourth round (8.12): every unit counts 1 in the readiness drop, a stable
 * size choice, the round's blocks explained, the production bank switch, týl
 * as soon as it is possible, and the recheck's findings.
 */
{
const vm = require('vm'), fs = require('fs'), path = require('path');
const PAGE = path.join(__dirname, '..', 'page.js'), INDEX = path.join(__dirname, '..', 'index.html');
const box = { document: { readyState: 'complete', getElementById: () => null, querySelectorAll: () => [] }, performance };
vm.createContext(box);
vm.runInContext(fs.readFileSync(PAGE, 'utf8'), box);
const W = box.WGPage, html = o => W.roundHtml(W.planCombined(o), o, false);
const text = h => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const idx = fs.readFileSync(INDEX, 'utf8');
const formOf = id => (idx.match(new RegExp(`<form id="${id}"[\\s\\S]*?</form>`)) || [''])[0];
const IMPU = Object.assign({}, REAL, { hisPct: 161.8 });
const DEF = Object.assign({}, GHOST, { yourPct: 121, fortified: true, econFrom: '', start: '', mode: 'refill', rH0: 100,
    T: '', M: '', X: '', myJ: 80000, myM: '', myT: '', prodM: 1600, prodT: 862, maxTurns: '' });
// the user's nálet form (screenshot 8.12) and round (his jets 10 000, readiness 88 %; your 80k jets, 260k mechs, 52k tanks)
const USER = { J: 29050, B: 20086, Z: 2243, fortified: true, land: 16177, S: 107.99, pd: 2142152, w: 45, hisRank: 12,
    yourPct: 123, robo: true, strateg: true, genLevel: 8, econFrom: 6, pa: 1095000, yourRank: 12, mozek: true, line: true, war: 1,
    prod: 1311, army: 210000, drop: 4.5, dotace: 'from90', target: 98, r0: 100, margin: 1.2, start: '', mode: 'refill', raids: 10, cutoff: 80 };
const UROUND = Object.assign({}, USER, { J: 10000, hisPct: 585, econFrom: '', T: 28051, M: 200004, X: 169475, rH0: 88, myJ: 80000, myM: 260000, myT: 52000, maxTurns: '' });
// a fake page: both forms, both outputs
const fakePage = (planVals, roundVals, saved) => {
    const field = (name, value) => ({ name, type: typeof value === 'boolean' ? 'checkbox' : 'number', value: typeof value === 'boolean' ? '' : String(value), checked: value === true });
    const form = vals => {
        const hs = {}, fields = Object.keys(vals).map(k => field(k, vals[k])), elements = fields.slice();
        fields.forEach(e => { elements[e.name] = e; });
        return { elements, addEventListener: (ev, f) => { (hs[ev] = hs[ev] || []).push(f); }, fire: ev => (hs[ev] || []).forEach(f => f({ preventDefault() {} })) };
    };
    const out = () => ({ _h: '', set innerHTML(h) { this._h = h; }, get innerHTML() { return this._h; }, querySelector() { return null; } });
    const plan = form(planVals), round = form(roundVals), store = Object.assign({}, saved || {});
    const nodes = { planForm: plan, planOut: out(), roundForm: round, roundOut: out(), planRoundNote: { innerHTML: '', hidden: true }, planImportMsg: { textContent: '' } };
    let timers = [];
    const flush = () => { const t = timers; timers = []; t.forEach(f => f && f()); };
    const b = { document: { readyState: 'complete', getElementById: id => nodes[id] || null, querySelectorAll: () => [] }, performance,
        localStorage: { getItem: k => store[k] || null, setItem: (k, v) => { store[k] = v; } }, setTimeout: f => { timers.push(f); return timers.length; }, clearTimeout: () => {} };
    vm.createContext(b);
    vm.runInContext(fs.readFileSync(PAGE, 'utf8'), b);
    flush();
    return { nodes, plan, round, store, flush };
};

section('fourth round: the nálet planner recommends the smallest size within 1 % of the best');
{
    const pg = fakePage(Object.assign({}, GHOST, { start: '', mode: 'refill', rH0: 100 }), { T: 5000, M: 60000, X: 400000, myJ: 80000, myM: 100000, myT: 30000, bankAcross: true });
    const h = pg.nodes.planOut.innerHTML, v = text((h.match(/<p class="nalet-verdict">([\s\S]*?)<\/p>/) || ['', ''])[1]);
    // (fifth round: each size averaged with its neighbours; it was 1,21–1,31× and 1,21×. 8.12 refit: 1,20–1,30×, his cap 103 746)
    ok('the verdict: the sizes within 1 %, the smallest recommended', v.includes('Posílejte 76 156 stíhaček (1,20× jeho síly): 1,20–1,30× jeho síly vyjde do 1 % nastejno, doporučuji nejmenší; bezpečné minimum je 76 156, jeho strop 103 746.'), v.slice(0, 260));
    const sizes = (h.match(/nalet-sizes[^>]*>([\s\S]*?)<\/table>/) || ['', ''])[1], rows = (sizes.match(/<tr/g) || []).length - 1;
    // (8.12 refit: the recommended 1,20× nets the most itself, so no other row is "nejvíc"; it was 1,27×, "do 1 %, nejvíc")
    ok('the sizes table: 10-12 rows, the recommended one marked, the near-equal ones shaded; the recommended nets the most, no other named "nejvíc"', rows >= 10 && rows <= 12
        && (sizes.match(/class="nalet-best"/g) || []).length === 1 && (sizes.match(/class="nalet-near"/g) || []).length === 2
        && text(sizes).includes('1,20×, doporučeno') && text(sizes).includes('1,25×, do 1 %') && text(sizes).includes('1,30×, do 1 %') && !text(sizes).includes('nejvíc'), `${rows} rows`);
    ok('…and its hint says why, and that the nets are averaged with the sizes around them', h.includes('Zisk každé velikosti porovnávám zprůměrovaný s velikostmi do ±0,03× jeho síly kolem ní')
        && h.includes('Velikosti, které takhle vyjdou do 1 % od nejlepší, jsou podbarvené') && h.includes('Vybírám z jemnější řady (po 0,01× jeho síly)'));
    // your units of the round form raise the army (every unit counts 1); since 9.12 the drop stays as entered, so the same raid is a
    // smaller share (until 9.12 it was raised with the army, to 8,8): the planner re-plans and says so
    pg.round.elements.myM.value = '300000'; pg.round.fire('input'); pg.flush();
    ok('the round form\'s 410 000 units raise the army of 210 000 in the nálet planner too, the drop as entered, said so', text(pg.nodes.planOut.innerHTML)
        .includes('Vaše armáda celkem (210 000) je menší než vaše stíhačky, mechové a tanky v kole níže (410 000): počítám s 410 000. Pokles 4,5 na 10 % armády platí pro podíl z celé armády, takže stejný útok je z větší armády menší podíl a ubere méně. '
            + 'Zadejte celou armádu i s bunkry (všechny jednotky, které teď máte) a pokles změřený na ní.') && !text(pg.nodes.planOut.innerHTML).includes('zvedám'));
    ok('…and in the round, shortly (the planner above says it in full)', text(pg.nodes.roundOut.innerHTML).includes('Armádu počítám jako v plánovači náletu výše: 410 000 jednotek, pokles 4,5 na 10 % armády.')
        && !text(pg.nodes.roundOut.innerHTML).includes('Zadejte celou armádu'));
    // the planner's first raid: the share of 410 000 at the drop of 4,5 (right after the attack; its 2 turns then give +1 +1, 9.12)
    {
        const b = P.planBest(Object.assign({}, GHOST, { myJ: 80000, myM: 300000, myT: 30000 })), r1 = b.run.rows[0];
        ok('…the nálet planner\'s first raid: drop 4,5 × 10 × its send ÷ 410 000 right after the attack (armyRaised: to 410 000, the drop 4,5 kept)', b.run.armyRaised.to === 410000 && b.run.armyRaised.dropTo === 4.5
            && Math.abs(r1.rDrop - (100 - 45 * r1.send / 410000)) < 1e-9 && Math.abs(r1.rAfter - (r1.rDrop + 2)) < 1e-9, `${r1.send} ${r1.rDrop} ${r1.rAfter}`);
    }
    // a start of your own: within 1 % or not
    const own = P.planBest(Object.assign({}, GHOST, { start: 90000 })), rec = own.sweep[own.bestIdx];
    ok('a start of 90 000: the recommended size beside it', own.own && rec.start < 90000 && own.plan.netAvg < own.near.lim);
}

section('fourth round: the user\'s sizes at his +300 … +650 % (8.12: 2,27 / 1,41 / 1,25 / 1,20 / 1,30 / 1,20× with dotace every turn; 9.12: 1,66× at +300 %, then 1,20×)');
{
    const at = (h, extra) => { const b = P.planBest(Object.assign({}, USER, { hisPct: h }, extra)); return b.plan.start / b.plan.first.unit; };
    const H = [300, 350, 400, 450, 500, 550, 600, 650];
    const f90 = H.map(h => at(h, {})), f90n = H.map(h => at(h, { econFrom: '' })), str = a => a.map(x => x.toFixed(2)).join(' ');
    // (8.12 refit: your losses grow 1:1 with the send, so where his bonus is low the fixed 2 + re-ready turns make bigger raids
    // pay; from about +450 % the 1,20× minimum is best again. With the old laws it was 1,20× at every bonus of his, od 90 %.
    // 9.12: the attack's 2 turns re-ready, so the fixed turns are fewer and bigger raids pay less: 1,95 / 1,70 / 1,52× became
    // 1,25 / 1,24 / 1,34×, and without the economic general 2,16 / 1,74 / 1,55 / 1,32× became 1,27×, then 1,20×)
    ok('dotace from 90 % (the user\'s habit), economic general from raid 6: 1,25 / 1,24 / 1,34× at his +300 / 350 / 400 %, 1,20× from +450 % on', str(f90) === '1.25 1.24 1.34 1.20 1.20 1.20 1.20 1.20', str(f90));
    ok('…without the economic general 1,27× at +300 %, 1,20× from +350 % on', str(f90n) === '1.27 1.20 1.20 1.20 1.20 1.20 1.20 1.20', str(f90n));
    // (9.12: with the economic general the size rises 0,10× from +350 % to +400 %; the flat tops overlap, +350 %'s sizes within 1 %
    // are 1,24–1,38×. Before, both never grew with his bonus)
    {
        const b350 = P.planBest(Object.assign({}, USER, { hisPct: 350 }));
        ok('…without it never bigger at a higher bonus of his; with it +400 %\'s 1,34× is within 1 % at +350 % too (1,24–1,38×)', f90n.every((x, k) => k === 0 || x <= f90n[k - 1] + 1e-9)
            && f90.every((x, k) => k === 0 || x <= f90[k - 1] + 1e-9 || (k === 2 && x >= b350.near.lo - 1e-9 && x <= b350.near.hi + 1e-9)), `${b350.near.lo.toFixed(2)}–${b350.near.hi.toFixed(2)}`);
    }
    const al = H.map(h => at(h, { dotace: 'always', econFrom: '' }));
    ok('dotace every turn, no economic general: never bigger at a higher bonus of his', al.every((x, k) => k === 0 || x <= al[k - 1] + 1e-9), al.map(x => x.toFixed(2)).join(' '));
    ok('…from 1,66× at +300 % (1,95× before 9.12, 2,34× before the refit) to 1,20× at +350 % and above (+400 % before 9.12, +500 % before the refit)', Math.abs(al[0] - 1.66) < 0.005 && al.slice(1).every(x => Math.abs(x - 1.2) < 1e-9), str(al));
    // neighbouring sizes 0,02× apart: the net jumped by up to 17 % of the best (stepped re-ready); with the averaged re-ready ~2 %.
    // (8.12 refit: at his +300 % the net now climbs ~3,9 % of the best per 0,02× on a smooth slope - bigger raids pay there - so the
    // steps are measured against the steps beside them too: a jump out of line with its neighbours is what the stepped re-ready made)
    let worst = 0, kink = 0;
    for (let h = 300; h <= 650; h += 50) {
        const o = Object.assign({}, USER, { hisPct: h, dotace: 'always' }), lo = P.planRound(Object.assign({}, o, { start: '' })), unit = lo.first.unit, capR = lo.first.cap / unit;
        const runs = []; for (let x = 1.2; x <= capR; x += 0.02) runs.push(P.planRound(Object.assign({}, o, { start: x * unit })));
        const lam = 0.8 * Math.max(...runs.map(p => p.lead));
        const nets = runs.map(p => { const k = P.stopAt(p.rows, lam); return k ? p.rows[k - 1].cumXp - lam * p.rows[k - 1].cumT : 0; });
        for (let i = 1; i < nets.length; i++) worst = Math.max(worst, Math.abs(nets[i] - nets[i - 1]) / Math.max(...nets));
        for (let i = 1; i < nets.length - 1; i++) kink = Math.max(kink, Math.abs(nets[i] - (nets[i - 1] + nets[i + 1]) / 2) / Math.max(...nets));
    }
    // (9.12: the steepest step 4,55 % of the best net at his +300 %, out of line 0,97 %)
    ok('neighbouring sizes 0,02× apart: no size out of line with the two beside it by more than 1 % of the best net, and steps of at most 5 % (was 17 %; 4 % before 9.12, 3 % before the refit\'s slope)',
        worst <= 0.05 && kink <= 0.01, `steps ${(100 * worst).toFixed(1)} %, out of line ${(100 * kink).toFixed(1)} %`);
    // time: the planner renders on every keystroke
    const [, tb] = ms(() => { for (let i = 0; i < 10; i++) P.planBest(Object.assign({}, USER, { hisPct: 300, dotace: 'always', raids: 30 })); });
    ok(`planBest on a fine grid stays quick: ${(tb / 10).toFixed(1)} ms (≤ 25)`, tb / 10 <= 25);
}

section('fourth round: why the round\'s blocks come where they do');
{
    // (the paragraph under the verdict; 8.12 refit: the planner's 80 000 jets fit now, so no "Plánovač náletu výše posílá" follows it)
    const h = html(ROUND), para = (h.match(/<p class="round-explain">([\s\S]*?)<\/p>/) || ['', ''])[1], ex = text(para);
    // (9.12: 8 týls, 12 nálety, then the noční after the 20th raid; it was 6 týls, 6 nálety, after the 13th)
    ok('placeholders: the noční, not possible at his start, says when it is and what it needs', ex.includes('Noční jde až po 3 týlech: na jeho začátku potřebuje 120 300 mechů, po nich 95 000; máte 100 000. Plán ho hraje až po 20. útoku, kdy stačí 66 400.'), ex.slice(0, 300));
    ok('…the týls below the bar say why the plan plays them (his defence lower, production banked, in turns)', /Útoky 1\.–8\. \(týly\) dávají samy jen ~381 XP za tah \(laťka 1 663\); plán je hraje, protože jeho obrana pak bude o 32 % nižší a výroba jejich tahů jde do zásoby \(~10,2 tahu\) na pozdější náhradu ztrát\./.test(ex), ex);
    ok('…in 2-4 sentences right under the verdict', /<\/p><p class="round-explain">/.test(h) && text(para).split(/\.\s+(?=[A-ZÚŽČŘŠ0-9])/).length <= 4);
    // the user's round: all three types; when the týl and the noční go and why the nálety before them are played, and what its
    // noční costs. (9.12: the army of his 392 000 units at the drop as entered, 4,5, so a raid is a smaller share than of 210 000,
    // and the noční XP × 0,875 past the line. Fifth round to 9.12 the drop was raised with the army to 8,4: the nálet planner's
    // 4× nálet, 26 759 XP in 17 turns; týl + nálet −8 073; one noční of all 260 000 mechs took 52 points, 16 turns back. Fourth
    // round, 4,5 on 392 000 with the noční XP × 0,85: 7× nálet, týl + nálet "zisk 5 361". Since the attack's 2 turns re-ready,
    // 9.12, týl + nálet wins, 12× nálet, 1× týl; it was 14× nálet, 7× týl, 10× noční, 255 649 XP in 184 turns, the týl after the
    // 14th raid, the noční's 253 300 mechs 63 % of 405 000, 28 points, 11 turns back)
    const u = text(html(UROUND)), Ru = P.planCombined(UROUND);
    ok('the user\'s round: 12× nálet, 1× týl, 57 995 XP in 36 turns; the týl only after 11 nálety (65 000 tanks needed at his start), played after the 12th',
        u.startsWith(' Nejvíc vynese: 12× nálet (minimum 1,2× jeho síly; jeho strop je níž, 38 700 → 15 600 stíhaček), pak 1× týl (všechny tanky, 52 000 tanků). Celkem ~ 57 995 XP za 36 tahů')
        && u.includes('Týl jde až po 11 náletech: na jeho začátku potřebuje 65 000 tanků, po nich 51 500; máte 52 000. Plán ho hraje až po 12. útoku, kdy stačí 51 000'), u.slice(0, 700));
    {
        const fam = Ru.families.find(f => f.key === 'TNA'), n = fam.run.rows.find(r => r.type === 'N');
        ok('…and the noční of the best plan with all three (14× nálet, 6× týl, 1× noční, net 2 976): only after 14 nálety and 6 týls; its 257 000 mechs are 65 % of the army of 394 000 then: 29 points of readiness at the drop of 4,5 (99 → 69,9 % right after the attack, 75,9 % after its 2 turns, 10 turns back)',
            planStr(fam.plan) === 'A14(cap) T6(min) N1(1.20)' && Math.round(fam.plan.net) === 2976
            && u.includes('Noční jde až po 14 náletech a 6 týlech (kombinace všech tří typů, zisk 2 976): na jeho začátku potřebuje 424 800 mechů, po nich 257 000; máte 260 000. Jeden noční s 257 000 mechy (65 % armády) vám pak ubere 29 bodů připravenosti (z 99 na 70 %, po 2 tazích útoku 76 %): dopřipravení 10 tahů.')
            && !!n && Math.round(n.send / 100) === 2570 && Math.abs(n.share - n.send / n.army) < 1e-12 && Math.round(n.army / 1000) === 394
            && Math.abs(n.rDrop - (n.rBefore - 45 * n.share)) < 1e-9 && Math.abs(n.rDrop - 69.9) < 0.05 && Math.abs(n.rAfter - 75.9) < 0.05 && n.readyTurns === 10,
            n && `${Math.round(n.send)} / ${Math.round(n.army)} ${n.rBefore} → ${n.rDrop.toFixed(2)} → ${n.rAfter.toFixed(2)}, ${n.readyTurns}`);
    }
    ok('…and that its army counts 392 000 units, the drop 4,5 as entered', u.includes('Armádu počítám jako v plánovači náletu výše: 392 000 jednotek, pokles 4,5 na 10 % armády.') && !u.includes('8,4 na 10 %'));
}

section('fourth round: týl as soon as it is possible (the nálet block split around it)');
{
    // his 14 500 tanks, 120 000 mechs, 200 000 soldiers at +465 %; your army 400 000, 30 000 tanks, 150 000 mechs
    const o = Object.assign({}, REAL, { hisPct: 465, army: 400000, myT: 30000, myM: 150000, T: 14500, M: 120000, X: 200000 });
    const R = P.planCombined(o), t = text(html(o));
    // (9.12, the attack's 2 turns re-readying: A2 T8 A12 N15 with every jet, 7 754 more. Before it, the noční XP × 0,875: A2 T5
    // A6 N11, 3 665 more. 8.12 refit: A2 T5 A6 N9 at 1,2×, 3 274 more; it was A2 T4 A8 N11 with every jet, 5 801 more)
    ok('the týl after 2 nálety, the other 12 after it: adopted, it nets 7 754 more (5,6 turns\' worth)', planStr(R.plan) === 'A2(all) T8(min) A12(all) N15(sat)'
        && R.split.adopt && R.split.first === 2 && Math.round(R.split.best.net - R.split.baseNet) === 7754 && R.plan.split
        && Math.abs((R.split.best.net - R.split.baseNet) / R.lambda - 5.64) < 0.05, `${planStr(R.plan)} ${((R.split.best.net - R.split.baseNet) / R.lambda).toFixed(2)}`);
    ok('…the run is that plan, in whole turns', R.run.xp === R.plan.xp && R.run.turns === R.plan.turns && R.run.rows.length === 37);
    ok('…said so', t.includes('Týl jde až po 2 náletech: na jeho začátku potřebuje 31 700 tanků, po nich 30 000; máte 30 000; takhle dřív vynese o 7 754 XP víc nad laťkou, než kdyby šel až po všech 14 náletech.'));
    // not adopted: the import with your units (týl possible from his start, after 5 nálety in the plan; 6 and 1 827 less before,
    // 4 and 1 625 less before that). (9.12: on an army of 350 000; on the import's own the nálet alone wins now)
    const IMPA = Object.assign({}, IMPU, { army: 350000 }), I = P.planCombined(IMPA), ti = text(html(IMPA));
    ok('import with your units, army 350 000: týl possible from his start; earlier it nets less, so not adopted, and said so', I.split && I.split.first === 0 && !I.split.adopt
        && ti.includes('Týl jde už od začátku (potřebuje 22 400 tanků, máte 30 000); plán ho hraje po 5. útoku; dřív zahraný (zbylé nálety po něm) by vynesl o 3 094 XP méně nad laťkou.'), (ti.match(/Týl jde už[^.]*\./) || [''])[0]);
    ok('no nálet before a týl: nothing to split', P.planCombined(ROUND).split === null);
}

section('fourth round: production banked for another attack type (the round form\'s checkbox)');
{
    ok('index.html: the checkbox, checked by default, in the round form', /<input id="rd_bankAcross" name="bankAcross" type="checkbox" checked>/.test(formOf('roundForm'))
        && formOf('roundForm').includes('Výroba během útoků jde do zásoby i pro další typ útoku'));
    const R = P.planCombined(ROUND), off = Object.assign({}, ROUND, { bankAcross: false }), Ro = P.planCombined(off);
    ok('placeholders: the other setting plans another round, shown in one line with its totals', !!R.bankAlt && !R.bankAlt.bankAcross
        // (9.12, the attack's 2 turns re-readying: 6× týl, 12× nálet, 17× noční; before it 5×, 9×, 16×, ~256 010 XP in 148 turns,
        // and before the noční XP × 0,875 ~251 452 XP, 1 699 XP za tah)
        && text(html(ROUND)).includes('Kdyby výroba během útoků jednoho typu nenahrazovala ztráty jiného typu (zaškrtávátko „Výroba během útoků jde do zásoby i pro další typ útoku“), bylo by kolo 6× týl (všechny tanky), pak 12× nálet (1,2× jeho síly, nejvýš jeho strop), pak 17× noční (strop jeho ztrát): ~273 027 XP za 145 tahů = 1 883 XP za tah.'));
    ok('…unchecked: that plan, chosen and played without the bank (the run is the plan)', planStr(Ro.plan) === planStr(R.bankAlt.plan) && Ro.run.xp === Ro.plan.xp && Ro.run.turns === Ro.plan.turns
        && Ro.run.rows.filter((r, k) => k && r.block !== Ro.run.rows[k - 1].block).every(r => r.bank === 0));
    ok('…and the line names the checked setting\'s plan', !!Ro.bankAlt && Ro.bankAlt.bankAcross && text(html(off)).includes('Kdyby výroba během útoků šla do zásoby i pro další typ útoku'));
    ok('one type possible: no second search, no line', P.planCombined(GHOST).bankAlt === null && P.planCombined(GHOST).countExtra === 0);
    ok('the law text explains it', text(html(ROUND)).includes('co se vyrobí navíc, jde do zásoby (v tazích výroby) na ztráty dalších útoků, i jiného typu') && text(html(off)).includes('jen téhož typu: každý typ útoku má vlastní zásobu, nálety po týlu pokračují s tou, kterou nechaly nálety před ním (zaškrtávátko'));
    // saved like the other fields
    const pg = fakePage(Object.assign({}, GHOST), { T: 5000, M: 60000, X: 400000, myJ: 80000, myM: 100000, myT: 30000, bankAcross: true });
    pg.round.elements.bankAcross.checked = false; pg.round.fire('change'); pg.flush();
    ok('…kept in localStorage', JSON.parse(pg.store['wgbonus.planKolo']).bankAcross === false);
}

section('fourth round: the recheck\'s findings');
{
    // C7: the planner's 0 raids come from your own start: say so (seventh round: with týl or noční possible, at the round's own bar;
    // with only nálet the round is the planner's plan and says "Nevyplatí se nic" as it does)
    // (9.12, the attack's 2 turns re-readying: at target 100 the nálet alone does not give the round's bar any more (6× noční wins);
    // at target 98 it does. At target 100 it was the bar 1 994, net 4 669 (~34 572 XP in 15 turns); before the noční XP × 0,875 1 937
    // and 5 523)
    const z = Object.assign({}, ROUND, { yourPct: 200, hisPct: 161.8, dotace: 'always', target: 98, start: 30000, myJ: 80000 });
    const tz = text(html(z));
    ok('0 raids at your "Začít s" (target 98): named as the cause, and the nálet alone at the round\'s bar', tz.includes('Plán náletu výše s vaším začátkem 30 000 stíhaček („Začít s“) nedá svou laťku ani prvním útokem; při laťce kola 2 518 tu samotné nálety jsou 3× nálet (všechny stíhačky, nejvýš jeho strop): ~34 654 XP za 12 tahů, zisk 4 438.')
        && !tz.includes('počítá ve zlomcích tahu)'), (tz.match(/Plán náletu výše[^.]*\./) || [''])[0]);
}

/* The fifth round (8.12): the reviews of the fourth. */
// (9.12, the user: readiness follows the share of the whole army, "only about the relative size of the attacking units against the
// whole unit pool"; the drop per 10 % is the one entered. From the fifth round to 9.12 the army raised to your units raised the drop
// in proportion, so a raid cost as on the army entered; the fourth round's "halved drop", 4,5 on 392 000, is now the rule)
section('fifth round, since 9.12: the army raised to your units, the drop as entered: the same raid is a smaller share');
{
    const units = { myJ: 80000, myM: 260000, myT: 52000 };
    // (9.12: readiness right after the attack; at his +465 % the size is 1,20× now, so 91,9 % with your units: it was 1,27× and 91,4 %)
    for (const [h, r1, r2, x] of [[465, 84.8, 91.9, 1.2], [585, 81.6, 90.2, 1.2]]) {
        const a = P.planBest(Object.assign({}, USER, { hisPct: h })), b = P.planBest(Object.assign({}, USER, { hisPct: h }, units)), q = b.run.rows[0];
        ok(`your form at his +${h} %: with your 392 000 units the first raid is a share of 392 000 at the drop of 4,5 and leaves ${String(r2).replace('.', ',')} % right after the attack (${String(r1).replace('.', ',')} % on 210 000), the size ${x.toFixed(2).replace('.', ',')}× (the drop raised to 8,4 kept 1,20× and ${String(r1).replace('.', ',')} %)`,
            Math.abs(a.run.rows[0].rDrop - r1) < 0.05 && Math.abs(q.rDrop - r2) < 0.05 && Math.abs(q.rDrop - (100 - 45 * q.send / 392000)) < 1e-9
            && Math.abs(b.plan.start / b.plan.first.unit - x) < 0.005 && b.run.armyRaised.to === 392000 && b.run.armyRaised.dropTo === 4.5,
            `${a.run.rows[0].rDrop.toFixed(1)} / ${q.rDrop.toFixed(1)} %, ${(b.plan.start / b.plan.first.unit).toFixed(2)}×`);
    }
    const r78 = x => P.planRound(Object.assign({}, USER, { hisPct: 465, sends: [78000], raids: 1, whole: true }, x)).rows[0];
    // (before 9.12 the drop was the value seen after the attack's 2 turns, and 83,3 % on 210 000 was that: 78k of ~210k → 83 %, as read)
    eq('a 78 000-jet nálet: 83,3 % right after the attack on the army of 210 000…', r78({}).rDrop, 100 - 4.5 * 10 * 78000 / 210000, 1e-9);
    eq('…87,3 % after its 2 turns (+2 +2)', r78({}).rAfter, 100 - 4.5 * 10 * 78000 / 210000 + 4, 1e-9);
    {
        const q = r78(units), x = 100 - 4.5 * 10 * 78000 / 392000;
        ok('…with your 392 000 units a smaller share: 91,0 % right after the attack, 93,0 % after its 2 turns (+1 +1; the drop raised to 8,4 said 83,3 %)',
            Math.abs(q.rDrop - x) < 1e-9 && Math.abs(q.rAfter - (x + 2)) < 1e-9, `${q.rDrop} ${q.rAfter}`);
    }
    // (8.12 refit: bigger raids pay where his bonus is low. With your units the readiness is cheaper, so the sizes are those of the
    // fourth round's "halved drop": 1,78 / 1,86 / 1,78 …, 1,20× from +500 %; the drop raised with the army kept them within 0,05× of
    // your form alone, 1,97 / 1,82 / 1,72 / 1,63 / 1,53 / 1,43×, then 1,20× from +450 %. 9.12, the attack's 2 turns re-readying:
    // the fixed turns are fewer and bigger raids pay less; it was 1,78 / 1,86 / 1,78 / 1,66 / 1,43 / 1,36 / 1,30 / 1,25×, 1,20× from
    // +500 %, alone 1,95 / 1,80 / 1,70 / 1,62 / 1,52 / 1,38×, 1,20× from +450 %)
    const sizes = [], alone = []; for (let h = 300; h <= 650; h += 25) { sizes.push(P.planBest(Object.assign({}, USER, { hisPct: h }, units)).plan); alone.push(P.planBest(Object.assign({}, USER, { hisPct: h })).plan); }
    const rat = q => q.start / q.first.unit;
    ok('your form with your units, his +300 … +650 % by 25 (od 90 %, economic from raid 6): 1,57 / 1,62 / 1,51 / 1,40 / 1,30×, then 1,20× from +425 %; alone 1,25 / 1,20 / 1,24 / 1,39 / 1,34×, then 1,20× from +425 %',
        sizes.map(q => rat(q).toFixed(2)).join(' ') === '1.57 1.62 1.51 1.40 1.30 1.20 1.20 1.20 1.20 1.20 1.20 1.20 1.20 1.20 1.20'
        && alone.map(q => rat(q).toFixed(2)).join(' ') === '1.25 1.20 1.24 1.39 1.34 1.20 1.20 1.20 1.20 1.20 1.20 1.20 1.20 1.20 1.20',
        sizes.map(q => rat(q).toFixed(2)).join(' ') + ' / ' + alone.map(q => rat(q).toFixed(2)).join(' '));
    const R = P.planCombined(UROUND), fam = k => R.families.find(f => f.key === k).plan;
    ok('the user\'s round: týl + nálet wins, 12× nálet, 1× týl, net 7 808; the nálet alone (the planner\'s 9 raids by the round\'s laws) 7 557, all three 2 976 (9.12, the attack\'s 2 turns re-readying; before, all three won, 14× nálet, 7× týl, 10× noční, net 9 465, týl + nálet 3 340, the planner\'s 6 raids 5 991; the drop raised to 8,4: the planner\'s 4 raids, −8 073 and −26 188; before the 8.12 refit 5 raids, −4 550 and −20 729; the fourth round\'s 4,5 on 392 000 with the noční XP × 0,85: 7× nálet, +5 361 and +5 236)',
        planStr(R.plan) === 'A12(cap) T1(all)' && fam('TA') === R.plan && Math.round(R.run.net) === 7808 && Math.round(fam('TNA').net) === 2976
        && R.nalet.plan.same && R.nalet.plan.raids === 9 && Math.round(R.nalet.plan.net) === 7557, `${planStr(R.plan)} ${Math.round(R.run.net)} ${Math.round(fam('TNA').net)} ${Math.round(R.nalet.plan.net)}`);
    // a player with fewer than the round form's default 80 000 jets: the default raises the army to 80 000, the drop as entered
    const small = Object.assign({}, GHOST, { army: 60000, myJ: 80000 }), sp = P.planRound(Object.assign({}, small, { sends: [20000], raids: 1, whole: true }));
    eq('an army of 60 000 under the round form\'s 80 000 jets: a 20 000-jet raid is a quarter of 80 000, 88,75 % right after the attack (the drop raised with the army: 85 %)', sp.rows[0].rDrop, 100 - 45 * 20000 / 80000, 1e-9);
    // (9.12: the drop is the real one, at the attack, before its 2 turns regain by band; it was the value seen after them,
    // "92k z 170k → 81 % dává 3,5")
    ok('index.html: the drop hint says it is the drop at the attack on each 10 % of the whole army, before its 2 turns, and how to measure it (74 % + 3 + 3: ~5), the army hint that a bigger army makes the same raid a smaller share, nothing raised',
        idx.includes('o kolik připravenost klesne hned útokem, ještě před jeho 2 tahy, na každých 10 % armády, které pošlete') && idx.includes('80 % viděných po náletu s ~52 % armády = 74 % + 3 + 3, tedy ~5')
        && idx.includes('(100 − (viděná po útoku − co vrátily 2 tahy)) ÷ (podíl poslaných × 10)') && !idx.includes('92k z 170k') && /name="drop" type="number" step="any" value="5"/.test(idx)
        && idx.includes('Připravenost klesá podle podílu poslaných z celé armády: z větší armády je stejný útok menší podíl.') && idx.includes('počítám s jejich součtem.')
        && !idx.includes('pokles úměrně zvednu') && !idx.includes('zvyšte ho úměrně'));
}

section('fifth round: the recommended size holds on nearby inputs, and both planners agree');
{
    const at = (o, h) => { const b = P.planBest(Object.assign({}, o, { hisPct: h })); return b.plan.start / b.plan.first.unit; };
    // (8.12 refit: at his +360 % bigger raids paid, 1,67×; with the old laws 1,2×, and 1,78× on a single size at 98,9 %. 9.12: the
    // attack's 2 turns re-ready, so the fixed turns are fewer and the 1,2× minimum is best again)
    {
        const g350 = at(GHOST, 350), g360 = at(GHOST, 360), g370 = at(GHOST, 370);
        ok('ghost, his +360 %: 1,20×, as its neighbours at +350 % and +370 % (1,67× between 1,76× and 1,61× before 9.12; before the refit 1,2×; it was 1,78×: 1,2× alone 98,9 % of the best)',
            Math.abs(g360 - 1.2) < 1e-9 && g350 >= g360 && g360 >= g370, [g350, g360, g370].map(x => x.toFixed(2)).join(' / '));
    }
    const b410 = P.planBest(Object.assign({}, GHOST, { hisPct: 410 })), r410 = b410.plan.start / b410.plan.first.unit;
    ok('ghost, his +410 %: not the lone 1,42× at 99,0 % (its neighbours 98,5 %); the plan\'s neighbours are within 1 % on average', Math.abs(r410 - 1.42) > 0.02 && b410.plan.netAvg >= b410.near.lim, r410.toFixed(2));
    // ghost +300 … +650 % by 10, dotace from 90 %: before the 8.12 refit the size jumped up by 0,66× in all where his bonus rose (single
    // sizes: 0,83×) and was 1,2× at 31 of 36. With the refit's laws bigger raids paid where his bonus is low: the size fell smoothly
    // from 2,04× at +300 % to 1,26× at +420 % and was 1,2× from +430 % on, never jumping up. Since 9.12 (the attack's 2 turns
    // re-ready) it is 1,2× at every bonus of his
    const g = []; for (let h = 300; h <= 650; h += 10) g.push(at(GHOST, h));
    let up = 0, sum = 0, fall = 0; for (let k = 1; k < g.length; k++) { if (g[k] - g[k - 1] > 0.03) { up++; sum += g[k] - g[k - 1]; } fall = Math.max(fall, g[k - 1] - g[k]); }
    const first12 = g.findIndex(x => Math.abs(x - 1.2) < 1e-9);
    ok('ghost +300 … +650 % by 10 (from 90 %): the size never jumps up as his bonus rises, and is 1,2× at all 36 (before 9.12 it fell from 2,04× at +300 % to 1,26× at +420 %, 1,2× from +430 %, 23 of 36)',
        up === 0 && fall <= 0.15 + 1e-9 && first12 === 0 && g.length === 36 && g.every(x => Math.abs(x - 1.2) < 1e-9),
        `${up} up / ${sum.toFixed(2)}, fall ${fall.toFixed(2)}: ${g.map(x => x.toFixed(2)).join(' ')}`);
    // the default page: 1,2× in the planner and in the round (it was 1,21× against 1,2×)
    const bd = P.planBest(DEF), Rd = P.planCombined(DEF);
    ok('default page: the planner\'s 1,2× is the round\'s nálet alone (it said 1,21× against the round\'s 1,2×)', Math.abs(bd.plan.start / bd.plan.first.unit - 1.2) < 1e-9
        && Rd.plan.planner && Rd.np.shown === 'own' && Rd.run.xp === bd.run.rows[bd.run.stop - 1].cumXp, `${(bd.plan.start / bd.plan.first.unit).toFixed(2)} / ${planStr(Rd.plan)}`);
    // near the defaults (your +119 … +123 %, his +440 … +490 %, both dotace): the round's nálet alone is the planner's run wherever its sends fit
    let n = 0, diff = 0; const ex = [];
    for (const yp of [119, 120, 121, 122, 123]) for (const h of [440, 450, 460, 470, 480, 490]) for (const d of ['from90', 'always']) {
        const R = P.planCombined(Object.assign({}, DEF, { yourPct: yp, hisPct: h, dotace: d }));
        if (!R.np || R.np.why === 'myJ' || !R.np.own) continue;
        n++; if (R.np.shown !== 'own') { diff++; ex.push(`${yp}/${h}/${d}`); }
    }
    ok(`near the defaults: the round shows the planner's nálet plan in all ${n} inputs where its sends fit (39 of 50 differed, on 0,2–1,0 turn's worth)`, n >= 50 && diff === 0, ex.join(' '));
}

section('fifth round: the nálet planner\'s words');
{
    const verdict = pg => text((pg.nodes.planOut.innerHTML.match(/<p class="nalet-verdict">([\s\S]*?)<\/p>/) || ['', ''])[1]);
    // a start below the safe minimum: said so (the run started at the minimum, so the note never fired)
    const p1 = fakePage(Object.assign({}, USER, { hisPct: 585, start: 78000, rH0: 100 }), { myJ: 90000, bankAcross: true });
    ok('"Začít s" 78 000 under the minimum of 85 774: the verdict says so, not "Plán pro váš začátek 85 774"', verdict(p1).startsWith('Váš začátek 78 000 stíhaček je pod bezpečným minimem; plán počítá s 85 774 (1,20× jeho síly). Vyjde do 1 % nastejno jako nejlepší velikost.')
        && !verdict(p1).includes('Plán pro váš začátek'), verdict(p1).slice(0, 200));
    const p1b = fakePage(Object.assign({}, USER, { hisPct: 465, start: 90000, rH0: 100 }), { myJ: 90000, bankAcross: true });
    ok('…a start above it: "Plán pro váš začátek"', verdict(p1b).startsWith('Plán pro váš začátek 90 000 stíhaček'), verdict(p1b).slice(0, 120));
    // the minimum above his cap: the only size, sent in every raid, tagged so
    const [pv, rv] = [Object.assign({}, UROUND), { T: UROUND.T, M: UROUND.M, X: UROUND.X, myJ: UROUND.myJ, myM: UROUND.myM, myT: UROUND.myT, bankAcross: true }];
    const p2 = fakePage(pv, rv), h2 = p2.nodes.planOut.innerHTML;
    ok('the user\'s round: "Jediná možná velikost je bezpečné minimum…; jeho strop … je pod ním", not "Nejvíc vynese"', verdict(p2).startsWith('Jediná možná velikost je bezpečné minimum 38 699 stíhaček (1,20× jeho síly): jeho strop 32 990 je pod ním.'), verdict(p2).slice(0, 200));
    const raids = text((h2.match(/<table class="vis_tbl nalet-plan">([\s\S]*?)<\/table>/) || ['', ''])[1]);
    ok('…every raid "minimum (jeho strop je níž)", never "jeho strop" alone', (raids.match(/minimum \(jeho strop je níž\)/g) || []).length === 10 && !/\d×, jeho strop/.test(raids), raids.slice(0, 300));
    // the safe minimum outside the sizes within 1 %: by how much
    // (sixth round: by the sizes table's own nets, 11 052 against 11 228, 1,6 %; the fifth said 1,4 % from averages. 8.12 refit: bigger
    // raids paid at his +370 %, 11 308 against 12 995 at 1,69×, "o 13,0 % hůř". 9.12: there the minimum is recommended; at his +250 %
    // bigger raids pay)
    const p3 = fakePage(Object.assign({}, GHOST, { hisPct: 250, start: '', mode: 'refill', rH0: 100 }), { myJ: 120000, bankAcross: true });
    ok('ghost at his +250 %: "bezpečné minimum 47 176 vyjde o 41,8 % hůř než nejlepší velikost"', verdict(p3).includes('doporučuji nejmenší; bezpečné minimum 47 176 vyjde o 41,8 % hůř než nejlepší velikost, jeho strop je 103 746.'), verdict(p3).slice(0, 300));
    // real minus signs: his +0 % and −20 % at his readiness 68
    const warn = pg => text((pg.nodes.planOut.innerHTML.match(/<p class="nalet-warn">([\s\S]*?)<\/p>/) || ['', ''])[1]);
    const p4 = fakePage(Object.assign({}, GHOST, { hisPct: 0, rH0: 68 }), { myJ: 80000, bankAcross: true });
    const p5 = fakePage(Object.assign({}, GHOST, { hisPct: -20, rH0: 68 }), { myJ: 80000, bankAcross: true });
    ok('his +0 % and −20 % at 68 %: "+0 % … −32 %", "−20 % … −45,6 %" with a real minus, no hyphen', warn(p4).includes('jeho bonus +0 % při 100 % je teď −32 %') && warn(p5).includes('jeho bonus −20 % při 100 % je teď −45,6 %')
        && !/-\d+ %/.test(text(p5.nodes.planOut.innerHTML)), warn(p5).slice(0, 200));
    ok('…and the round: "jeho taktické obraně (−20 % při 100 %)"', text(html(Object.assign({}, ROUND, { hisPct: -20 }))).includes('Týl a noční stojí na jeho taktické obraně (−20 % při 100 %)'));
    // the import's message: his defence at 100 % with its decimal, as everywhere else
    {
        const nodes = { planImportMsg: { textContent: '' }, tacticalDefenseBonus: { textContent: '+78,02 %' }, 'input-pripravenost': { value: '68' }, Stíhačky: { textContent: '31 448' } };
        let click = null;
        nodes.planImport = { addEventListener: (ev, f) => { if (ev === 'click') click = f; } };
        const pg = fakePage(Object.assign({}, GHOST, { rH0: 100 }), { myJ: 80000, bankAcross: true });
        const getEl = id => nodes[id] || pg.nodes[id] || null;
        const b5 = { document: { readyState: 'complete', getElementById: getEl, querySelectorAll: () => [] }, performance,
            localStorage: { getItem: () => null, setItem: () => {} }, setTimeout: () => 0, clearTimeout: () => {} };
        vm.createContext(b5);
        vm.runInContext(fs.readFileSync(PAGE, 'utf8'), b5);
        if (click) click();
        ok('import at the Bonus tab\'s 68 %: "jeho taktickou obranu počítám při 100 % (+161,8 %)", not "+162 %"', nodes.planImportMsg.textContent.includes('počítám při 100 % (+161,8 %)'), nodes.planImportMsg.textContent.slice(0, 200));
        ok('…and "Načteny 3 hodnoty", not "Načteno 3 hodnot"', nodes.planImportMsg.textContent.startsWith('Načteny 3 hodnoty z karty Bonus.'), nodes.planImportMsg.textContent.slice(0, 40));
    }
}

section('fifth round: the round\'s words');
{
    // the line above the planner quotes the planner's raids by the round's laws when they net otherwise there. (8.12 refit: on the
    // user's round at an army of 600 000 the planner's 7 raids now beat týl + nálet; at his +575 % and 11 000 jets týl + nálet wins,
    // 7 432, against the planner's 7 raids by the round's laws, 7 090. 9.12: the planner plays each raid's cost too, so its own
    // numbers are the round's: týl + nálet 8 975 against its 9 raids' 8 782, quoted without "podle zákonů kola")
    const U6 = Object.assign({}, UROUND, { army: 600000 }), t6 = text(html(U6));
    const U5 = Object.assign({}, UROUND, { hisPct: 575, J: 11000, army: 600000 }), R5 = P.planCombined(U5), n5 = text(W.planNote(W.planCombined(U5))).trim(), t5 = text(html(U5));
    ok('his +575 %, 11 000 jets, army 600 000: "vynese víc … zisk 8 975; tento plán náletu dá … zisk 8 782", its own numbers the round\'s (7 432 against 7 090 "podle zákonů kola" before 9.12; before that the planner\'s own 8 019)',
        planStr(R5.plan) === 'A12(cap) T1(all)' && n5.startsWith('Celé kolo níže vynese víc') && /zisk 8 975; tento plán náletu dá ~47 019 XP za 27 tahů, zisk 8 782\.$/.test(n5), n5);
    // one plan, one label: the bank note, the families row and the verdict (seventh round: the nálet alone is the planner's raids
    // by the round's laws, as the line above the planner quotes them)
    ok('…its nálet alone, the planner\'s 9 raids (7 before 9.12), is "minimum 1,2× jeho síly" in the verdict, the families row and the bank note alike', t5.includes('Samotné nálety: útoky plánu náletu výše, 9× nálet (minimum 1,2× jeho síly), ~47 019 XP za 27 tahů')
        && /nálet 9× nálet \(minimum 1,2× jeho síly\) – útoky plánu náletu výše 9 47 019 27 /.test(t5) && t5.includes('bylo by kolo 9× nálet (minimum 1,2× jeho síly): ~47 019 XP za 27 tahů')
        && !t5.includes('9× nálet (jeho strop)'), (t5.match(/nálet 9× nálet \([^)]*\)[^‖]*/) || [''])[0]);
    // the raids below the bar at a block's end: all of them, and the one that makes the next block possible (the user's round at
    // 600 000; 9.12: týl + nálet wins, 12× nálet, 1× týl, and its 10th-12th nálety are below the bar; it was 6.–11., 1 180 XP a turn)
    ok('army 600 000: the raids below the bar before the týl: 10.–12., played because only after the 11th your 52 000 tanks suffice',
        t6.includes('Útoky 10.–12. (nálety) dávají samy jen ~1 221 XP za tah (laťka 1 394); plán je hraje, protože teprve po 11. útoku stačí vašich 52 000 tanků na týl, jeho obrana pak bude o 3 % nižší'), (t6.match(/Útoky \d+\.–[^.]*\.[^.]*\./) || [''])[0]);
    // other nálety by more than 1,5 turns' worth are said above the planner too (it said nothing there); with týl or noční possible
    // (seventh round: with only nálet the round is the planner's plan): your tanks against his 22 119 at +161,8 %
    // (8.12 refit: with 80 000 jets the planner's 82 300 do not fit, the line says that; with 85 000 and an army of 600 000 they do.
    // 9.12: there týl + nálet wins; with 100 000 jets and an army of 210 000 the nálet alone does, 7× at 2,0× instead of the
    // planner's 8 at 1,79×; it was 6× at 2,5× against its raids' 7 123, 1,7 turns' worth)
    const ns = Object.assign({}, ROUND, { hisPct: 161.8, myM: '', myJ: 100000, army: 210000 }), Rns = W.planCombined(ns), nns = text(W.planNote(Rns));
    ok('import, your tanks, no mechs, 100 000 jets, army 210 000: the line above the planner says the round plays the nálety otherwise, by how much, quoting the planner\'s raids as the round counts them',
        Rns.np.reason === 'tol' && nns.startsWith('Kolo níže hraje samotné nálety jinak, nad laťkou kola (1 483 XP za tah, z nejlepšího plánu jakéhokoli typu) o 2 447 XP víc (1,6 tahu při laťce): 7× nálet (2,0× jeho síly, nejvýš jeho strop)')
        && nns.includes('tento plán náletu dá ~63 195 XP za 37 tahů, zisk 8 309. Proč, vysvětluje kolo níže.'), nns);
    // under a winner without noční (týl + nálet; since the 8.12 refit a nálet alone), the best plan with noční: when its noční goes and
    // what it costs (the user's question)
    // (9.12, the noční XP × 0,875: zisk 2 601; it was 2 015. 9.12, the attack's 2 turns re-readying: zisk 2 986, 43 % of the army,
    // 19 points, 85 % after its 2 turns, 6 turns back; it was 42 % and 8 turns)
    ok('army 600 000: "Noční jde až po 14 náletech a 6 týlech (kombinace všech tří typů, zisk 2 986)…", and what that noční takes in readiness, right after it and after its 2 turns',
        t6.includes('Noční jde až po 14 náletech a 6 týlech (kombinace všech tří typů, zisk 2 986): na jeho začátku potřebuje 424 800 mechů, po nich 257 000; máte 260 000. Jeden noční s 257 000 mechy (43 % armády) vám pak ubere 19 bodů připravenosti (z 100 na 81 %, po 2 tazích útoku 85 %): dopřipravení 6 tahů.'),
        (t6.match(/Noční jde až[^]*?tahů\./) || [''])[0]);
    // a family in a sentence
    // (8.12 refit: at his +585 % no týl or noční plan paid any more, so the sentence was not there: his +600 %. 9.12: the army of
    // your 392 000 units at the drop as entered raises the nálet alone's bar, all three net 1 013; it was 3 807. Since the attack's
    // 2 turns re-ready (9.12) no týl or noční plan pays at +600 %: his +520 % with 60 000 jets)
    const ta = text(html(Object.assign({}, UROUND, { dotace: 'always', hisPct: 520, myJ: 60000 })));
    ok('dotace every turn, his +520 %, 60 000 jets: "Nejlepší z nich je kombinace všech tří typů", not "je všechny tři"', ta.includes('Nejlepší z nich je kombinace všech tří typů (zisk 5 187).') && !ta.includes('je všechny tři'), (ta.match(/Nejlepší z nich[^.]*\./) || [''])[0]);
    // after a týl split: the note on blocks at the length cap and the types before the noční
    const sp = Object.assign({}, REAL, { hisPct: 520, army: 600000, myT: 50000, myM: 100000, T: 22292, M: 83244, X: 295908, J: 9125, dotace: 'always', target: 95 });
    const Rs = P.planCombined(sp), ts = text(html(sp));
    // (sixth round: the split's nálety still add up to the search's 14, so the cap note stays, said so; the fifth dropped it)
    ok('a split A14 → A3, týl, A11 (A4, týl, A10 before the noční XP × 0,875 of 9.12; A3, týl, A11 before the 8.12 refit): "Nálet: před týlem a po něm je celkem 14 náletů", not "14 útoků za sebou" (the noční\'s 20 noted), and "po náletech a týlech", not "a týlech a náletech"',
        planStr(Rs.plan) === 'A3(cap) T8(min) A11(cap) N20(sat)' && Rs.plan.split && Rs.plan.atMax.join() === 'A,N' && !ts.includes('Nálet: 14 útoků za sebou')
        && ts.includes('Nálet: před týlem a po něm je celkem 14 náletů, nejvíc, co zkouším; víc náletů by mohlo dát víc.')
        && ts.includes('Noční: 20 útoků za sebou') && ts.includes('(po náletech a týlech)') && !ts.includes('a týlech a náletech'), planStr(Rs.plan));
    // a nálet impossible in the round: the line above the planner does not say "kolo níže počítá s vašimi"
    const S = Object.assign({}, ROUND, { hisPct: 370.6, yourPct: 161.6, rH0: 68, J: 14111, B: 18959, T: 22119, M: 189663, X: 73675, myJ: 19834, myM: 150000, myT: 50000, maxTurns: 60, army: 210000 });
    const nS = text(W.planNote(W.planCombined(S)));
    ok('19 834 jets, a nálet impossible: "nálet tak nejde (viz kolo níže)", not "kolo níže počítá s vašimi"', nS.includes('nálet tak nejde (viz kolo níže)') && !nS.includes('počítá s vašimi'), nS);
    // the method text names what the extra searches were for
    const tu = t6;
    ok('the method text: "a dalších … s druhým nastavením zásoby výroby", not "v přepočtech v poznámkách"', /Prošel jsem [\d  ]+ plánů \(a dalších [\d  ]+ s druhým nastavením zásoby výroby\) za/.test(tu) && !tu.includes('v přepočtech'), (tu.match(/Prošel jsem[^)]*\)/) || [''])[0]);
    // types mixed before a block: counted per type
    // (9.12: the army of your 260 000 units at the drop as entered; it was "po 4 náletech a 1 týlu", 144 700, "po 5. útoku". Since
    // the attack's 2 turns re-ready (9.12) the nálet alone wins there, "po 6 náletech a 1 týlu", 139 500, "po 7. útoku" before; on an
    // army of 300 000 all three win again)
    const I300 = text(html(Object.assign({}, IMPU, { army: 300000 })));
    ok('import with your units, army 300 000: "Noční jde až po 4 náletech a 1 týlu", and the týls before it played because only after the 5th raid the mechs suffice',
        I300.includes('Noční jde až po 4 náletech a 1 týlu: na jeho začátku potřebuje 176 200 mechů, po nich 144 700; máte 150 000.')
        && I300.includes('plán je hraje, protože teprve po 5. útoku stačí vašich 150 000 mechů na noční'), (I300.match(/Útoky \d+\.–[^.]*\./) || [''])[0]);
}

section('fifth round: the averaged re-ready goes to 0 at the target');
{
    for (const d of ['from90', 'always', 'never']) {
        const at = r => P.reReadyFrac(r, 98, d).turns;
        ok(`dotace ${d}: just under the target ~0 turns (it was 1/8), and at 97,7 % the stepped 0,1 (it was 0,18)`, at(98 - 1e-6) < 1e-3 && at(98) === 0
            && (d === 'never' || Math.abs(at(97.7) - 0.1) < 0.005), `${at(98 - 1e-6).toFixed(4)} / ${at(97.7).toFixed(3)}`);
    }
}

section('fifth round: production banked per attack type when the checkbox is off');
{
    const o = Object.assign({}, REAL, { hisPct: 465, army: 400000, myT: 30000, myM: 150000, T: 14500, M: 120000, X: 200000, bankAcross: false });
    const { c, s } = P.roundState(o);
    const r = P.replayRound(c, s, [{ type: 'A', pol: 'all', n: 2 }, { type: 'T', pol: 'all', n: 4 }, { type: 'A', pol: 'all', n: 8 }, { type: 'N', pol: 'sat', n: 11 }], true);
    const after2 = Math.max(0, r.rows[1].bank + r.rows[1].cost - r.rows[1].lossTurns);
    ok('A2 T4 A8 N11 unchecked: the týl and the noční start at 0, the second nálet block with what the first banked (it lost it)', r.rows.length === 25
        && r.rows[2].bank === 0 && r.rows[14].bank === 0 && after2 > 0.5 && Math.abs(r.rows[6].bank - after2) < 1e-9, [2, 6, 14].map(i => r.rows[i].bank.toFixed(2)).join(' '));
}

/* The seventh round (8.12): the round never mixes the nálet planner's own numbers with its own. Each check failed before. */
// the recheck's inputs (the user's form and round as the base, the rest as the recheck gave them)
const RB = { fortified: true, land: 16177, hisRank: 12, robo: true, strateg: true, nacionalista: false, osvoboditel: false, yourRank: 12, r0: 100, margin: 1.2, start: '',
    prodM: 1600, prodT: 862, bankAcross: true, maxTurns: '', S: 107.99, w: 45, genLevel: 8, econFrom: '', mozek: true, line: true, war: 1, target: 98, mode: 'refill' };
const RC = {
    ready2: Object.assign({}, RB, { J: 11192, B: 21538, Z: 1967, pd: 1591216, yourPct: 123, pa: 909568, prod: 1476, army: 600000, drop: 3.5, dotace: 'always', rH0: 100, mode: 'ready', raids: 14, cutoff: 80, hisPct: 477, T: 20032, M: 173199, X: 244455, myJ: 90909, myM: '', myT: 65424 }),
    f2: Object.assign({}, RB, { J: 14909, B: 20523, Z: 1179, pd: 1723214, yourPct: 114, pa: 1082410, prod: 1201, army: 300000, drop: 4.5, dotace: 'always', rH0: 70, raids: 20, cutoff: 80, hisPct: 564, T: 3395, M: 283806, X: 50194, myJ: 64612, myM: 153744, myT: 21679 }),
    bar90: Object.assign({}, RB, { J: 26217, B: 14604, Z: 1943, pd: 1236378, yourPct: 120, pa: 993995, prod: 1318, army: 300000, drop: 4.5, dotace: 'always', rH0: 88, raids: 10, cutoff: 90, hisPct: 690, T: 35752, M: 36967, X: 67808, myJ: 106913, myM: 204366, myT: 35560 }),
    bar80: Object.assign({}, RB, { J: 20898, B: 24055, Z: 2246, pd: 2157106, yourPct: 118, pa: 1231205, prod: 1124, army: 600000, drop: 3.5, dotace: 'always', rH0: 80, raids: 10, cutoff: 80, hisPct: 570, T: 21216, M: 266096, X: 187473, myJ: 81869, myM: 253570, myT: 64132 }),
    bar95: Object.assign({}, RB, { J: 16890, B: 23730, Z: 2814, S: 106, pd: 597336, yourPct: 62, genLevel: 10, econFrom: 8, pa: 1089273, mozek: false, war: 0.5, prod: 1369, army: 210000, drop: 4.5, dotace: 'from90', target: 95, rH0: 100, raids: 10, cutoff: 95, hisPct: 678, T: 9883, M: 109253, X: 273291, myJ: 161152, myM: 192683, myT: 49189 }),
    best: Object.assign({}, RB, { J: 26780, B: 15172, Z: 1730, pd: 1915909, yourPct: 108, pa: 1225342, prod: 1388, army: 210000, drop: 3.5, dotace: 'always', rH0: 80, raids: 10, cutoff: 70, hisPct: 685, T: 6088, M: 239548, X: 194766, myJ: 118708, myM: 310630, myT: 72491 }),
    split: Object.assign({}, RB, { J: 11546, B: 19435, Z: 390, pd: 817835, yourPct: 56, pa: 641449, line: false, prod: 644, army: 600000, drop: 3, dotace: 'always', target: 95, rH0: 100, raids: 14, cutoff: 70, hisPct: 500, T: 4956, M: 106085, X: 8902, myJ: 172704, myM: '', myT: 14257 }),
    nopay: Object.assign({}, RB, { J: 6901, B: 15953, Z: 2459, pd: 2406578, yourPct: 129, pa: 918707, prod: 1240, army: 300000, drop: 4.5, dotace: 'always', rH0: 100, raids: 10, cutoff: 90, hisPct: 508, T: 37502, M: 60995, X: 53840, myJ: 107143, myM: '', myT: 58394 }),
    // (the nálet planner's sizes table)
    sz: { J: 43711, B: 20086, Z: 2243, fortified: true, land: 16177, S: 107.99, pd: 2142152, w: 45, hisRank: 12, yourPct: 134, robo: true, strateg: true, genLevel: 8, econFrom: 6, pa: 1095000, yourRank: 12, mozek: true, line: true, war: 1,
        prod: 722, army: 800000, drop: 6, dotace: 'always', target: 98, r0: 100, margin: 1.2, start: '', mode: 'refill', raids: 14, cutoff: 60, hisPct: 581, rH0: 95 },
};
// every "zisk N" in the verdict, the lines under it, the note on the planner's plan and the line above the planner: a row of the
// families table (or the winner), or the planner's raids named (the recheck: a net no table showed, or one from before a týl split)
const netsQuoted = (R, h, note) => {
    const part = re => text((h.match(re) || ['', ''])[1]);
    const notes = ((h.match(/<ul class="poznatky-list round-notes">([\s\S]*?)<\/ul>/) || [])[1] || '').match(/<li>([\s\S]*?)<\/li>/g) || [];
    const np = text(notes.find(x => /plánu náletu výše|Plán náletu výše/.test(x)) || '');
    const all = [part(/<p class="nalet-verdict">([\s\S]*?)<\/p>/), part(/<p class="round-explain">([\s\S]*?)<\/p>/), np, text(note)].join(' ‖ ');
    const cz = v => { const t = Math.round(Math.abs(v)).toLocaleString('cs-CZ').replace(/[  ]/g, ' '); return (v < 0 && t !== '0' ? '−' : '') + t; };
    const ok = new Set(R.families.filter(f => f.plan).map(f => cz(f.plan.net)).concat(R.run ? [cz(R.run.net)] : [], R.np && R.np.same ? [cz(R.np.same.net)] : [], R.nocni ? [cz(R.nocni.net)] : []));
    return (all.match(/zisk(?: nad laťkou)? −?[\d   ]*\d/g) || []).map(x => x.replace(/^zisk(?: nad laťkou)? /, '').replace(/[  ]/g, ' ')).filter(v => !ok.has(v));
};
section('seventh round: the nálet planner\'s raids enter a round with týl or noční only by the round\'s laws');
{
    // the root cause: until 9.12 planRound played T = max(2 + re-ready, turns for the next send's jets) and grew army, readiness and
    // prestiž by T, while the round's raidTurns grows them by each raid's cost (the losses rebuilt): the same sends came out apart.
    // Since 9.12 planRound plays T = max(cost, turns for the next send's jets), as the round: they agree
    const same = o => { const R = W.planCombined(o), q = R.np.same, at = R.np.ownAt(q.n); return [Math.round(at.xp), at.turns, Math.round(q.xp), q.turns]; };
    // (before 9.12 127 763 / 80 vs 126 489, 39 246 / 24 vs 39 044 / 24 and 16 379 / 11 vs 16 370 / 10; with the laws before the 8.12
    // refit 130 696 / 84 vs 129 634 / 84, 45 191 / 28 vs 44 854 / 29 and 17 175 / 12 vs 17 163 / 11)
    ok('the same raids by the two accountings agree (9.12): your form at +585 % 126 489 XP in 80 turns, your round at army 600 000 45 198 / 27, the recheck\'s 5 raids 24 043 / 14',
        same(Object.assign({}, USER, { hisPct: 585, myJ: 120000 })).join() === '126489,80,126489,80' && same(Object.assign({}, UROUND, { army: 600000 })).join() === '45198,27,45198,27'
        && same(RC.nopay).join() === '24043,14,24043,14', [same(Object.assign({}, USER, { hisPct: 585, myJ: 120000 })), same(Object.assign({}, UROUND, { army: 600000 })), same(RC.nopay)].join(' | '));
    // finding 1: "nedoplňovat" skipped the type check, so the planner's own 8 019 decided: "Nejvíc vynesou samotné nálety – plán náletu
    // výše … zisk 8 019 … vynesou méně" where by the round's laws those raids net 6 355 and týl + nálet 7 432. (8.12 refit: there the
    // planner's raids now win; at his +575 % and 11 000 jets týl + nálet nets 7 432 and the planner's 7 raids by the round's laws 7 090.
    // 9.12: týl + nálet 8 975, the planner's 9 raids 8 782, by its own count too, so the line quotes them without "podle zákonů kola"
    // and the round adds no note on its own turns; it said "podle kola ~40 708 XP za 24 tahů, podle plánovače … ~40 934 XP za 25 tahů")
    // ("nedoplňovat" plays only 2 + re-ready turns in the planner, so the line there says "podle zákonů kola")
    for (const mode of ['refill', 'ready']) {
        const o = Object.assign({}, UROUND, { hisPct: 575, J: 11000, army: 600000, mode }), R = W.planCombined(o), t = text(html(o)), n = text(W.planNote(R)).trim();
        ok(`your round at his +575 %, 11 000 jets, army 600 000, ${mode === 'ready' ? '"nedoplňovat"' : '"doplnit"'}: týl + nálet 8 975; the nálet alone is the planner's 9 raids by the round's laws (47 019 XP / 27 tahů, 8 782), and the line above the planner says so`,
            planStr(R.plan) === 'A12(cap) T1(all)' && Math.round(R.run.net) === 8975 && R.nalet.plan.same && Math.round(R.nalet.plan.net) === 8782 && !R.families.some(f => f.plan && f.plan.planner)
            && t.includes('Samotné nálety: útoky plánu náletu výše, 9× nálet (minimum 1,2× jeho síly), ~47 019 XP za 27 tahů')
            && n === `Celé kolo níže vynese víc celkem i nad laťkou kola (1 416 XP za tah, z nejlepšího plánu jakéhokoli typu): 12× nálet (minimum 1,2× jeho síly), pak 1× týl (všechny tanky), ~59 957 XP za 36 tahů, zisk 8 975; tento plán náletu dá ${mode === 'ready' ? 'podle zákonů kola ' : ''}~47 019 XP za 27 tahů, zisk 8 782.`,
            `${planStr(R.plan)} ${Math.round(R.run.net)} | ${n.slice(0, 120)}`);
        ok(`…${mode}: the round counts the same raids as the planner (9.12), so no note on its own turns`, !R.np.differ && !t.includes('Útoky plánu náletu výše kolo počítá se svými tahy'),
            (t.match(/Útoky plánu náletu výše kolo[^.]*\.[^.]*\./) || [''])[0]);
    }
    {
        // "nedoplňovat", the recheck's contradiction: the line above the planner recommended týl while quoting the planner's raids at 7 382 > 6 452
        const R = W.planCombined(RC.ready2), t = text(html(RC.ready2));
        // (9.12: its 7 raids, 8 082 against 10× nálet, 1× týl, 7 725; 8.12 refit: its 6 raids, 6 029 against 5 424; it was 7 raids, 7 382
        // against 6 452)
        ok('"nedoplňovat", his +477 %: the planner\'s 7 raids by the round\'s laws (8 082) beat 10× nálet, 1× týl (7 725): the round plays them, the line above the planner is empty',
            R.plan.same && Math.round(R.run.net) === 8082 && planStr(R.families[1].plan) === 'A10(cap) T1(min)' && Math.round(R.families[1].plan.net) === 7725 && W.planNote(R) === ''
            && t.startsWith(' Nejvíc vynesou samotné nálety – útoky plánu náletu výše: 7× nálet'), `${planStr(R.plan)} ${Math.round(R.run.net)} ${text(W.planNote(R)).slice(0, 80)}`);
    }
    // finding 2: on a flip to a nálet alone the round showed other nálety (5× at 1,2×, 6 777), though the planner's own 6 raids by the
    // round's laws (6 668) beat týl + nálet (6 423) and were within 0,08 turn's worth: both planners now play those raids
    {
        // (8.12 refit: at the recheck's +564 % the planner's raids would now hand the win to týl + nálet (the type rule); at +524 % its
        // 4 raids at 1,38× netted 5 485 against the best nálet alone's 5 588, within 1,5 turns' worth: they were the winner. 9.12: at
        // +524 % týl + nálet wins on fewer turns; at +480 % its 6 raids at 1,2× net 5 460 against the best nálet alone's 6 293)
        const f2 = Object.assign({}, RC.f2, { hisPct: 480 }), R = W.planCombined(f2), t = text(html(f2));
        ok('the recheck\'s flip, his +480 %: the winner is the planner\'s 6 raids at 1,2× by the round\'s laws (33 779 XP / 18 tahů, 5 460; the best nálet alone 6 293), so marked; no line above the planner',
            R.plan.same && planStr(R.plan) === 'A6(1.20)' && Math.round(R.run.xp) === 33779 && R.run.turns === 18 && Math.round(R.run.net) === 5460 && Math.round(R.np.topA) === 6293 && W.planNote(R) === ''
            && t.includes('Nejvíc vynesou samotné nálety – útoky plánu náletu výše: 6× nálet (1,2× jeho síly, nejvýš jeho strop') && t.includes('nálet 6× nálet (1,2× jeho síly, nejvýš jeho strop) – útoky plánu náletu výše'), `${planStr(R.plan)} ${Math.round(R.run.net)}`);
    }
    // finding 3: the bar came from the planner's own numbers (1 525 XP per turn, by the round's laws 1 446) and with it the winner
    {
        const R = W.planCombined(RC.bar90), t = text(html(RC.bar90));
        // (9.12: the army of your 346 839 units at the drop as entered: 90 % of 1 525, the planner's own 1 545 left out; 8× nálet wins
        // (8 084) by a hair over noční + nálet (8 049). 8.12 refit: 90 % of 1 517 (the planner's own 1 569), 7× nálet, 7 586. Before it
        // 90 % of 1 463 (the planner's own 1 525) and noční + nálet won, 8 568. Since the attack's 2 turns re-ready, 9.12: the planner's
        // 10 raids by the round's laws win, 8 770, and its own rate is theirs, 1 530, shown as the winner's)
        ok('laťka 90 %: the bar from the round\'s own plans, 90 % of 1 531 (not of the planner\'s raids\' 1 530), and the planner\'s 10 raids at 1,2× win (8 770)',
            Math.round(R.rate3) === 1531 && Math.round(R.lambda) === 1378 && planStr(R.plan) === 'A10(1.20)' && R.plan.same && Math.round(R.run.net) === 8770 && t.includes('plánů s aspoň 3 útoky (1 531)')
            && Math.round(R.np.own.xp / R.np.own.turns) === 1530,
            `${Math.round(R.rate3)} ${Math.round(R.lambda)} ${planStr(R.plan)} ${Math.round(R.run.net)}`);
        const R8 = W.planCombined(RC.bar80);
        // (8.12 refit: it was 80 % of 1 531, not of the planner's own 1 557, and 11× nálet at 1,2× won; before 9.12 the planner's own
        // 1 628 and týl + nálet won, 12× nálet at 1,2×, 1× týl)
        ok('laťka 80 %: 80 % of 1 622, the round\'s own (the planner\'s own: 1 590); the nálet alone wins (11× at his cap, 14 425; týl + nálet 14 294)', Math.round(R8.rate3) === 1622 && Math.round(R8.lambda) === 1297
            && Math.round(R8.np.own.xp / R8.np.own.turns) === 1590 && planStr(R8.plan) === 'A11(cap)' && Math.round(R8.run.net) === 14425 && Math.round(R8.families[1].plan.net) === 14294, `${Math.round(R8.lambda)} ${planStr(R8.plan)}`);
        const R9 = W.planCombined(RC.bar95), t9 = text(html(RC.bar95));
        ok('laťka 95 %: not "Nevyplatí se nic" (the planner\'s own rate made nothing pay): 3× týl, 6× nálet nets 569 at 193 (567 at 192 before 9.12; 4× týl, 6× nálet, 529 at 187 before the 8.12 refit)', !t9.includes('Nevyplatí se nic') && Math.round(R9.lambda) === 193
            && planStr(R9.plan) === 'T3(min) A6(cap)' && Math.round(R9.run.net) === 569, `${planStr(R9.plan)} ${Math.round(R9.run.net)} ${Math.round(R9.lambda)}`);
    }
    // finding 4: nets the tables did not show (26 685 for the best nálet alone where the row showed 26 615; 27 182 from before a týl split)
    for (const [label, o, nope] of [['his +685 %, laťka 70 %', RC.best, '26 685'], ['a týl split (5× nálet, 10× týl, 9× nálet)', RC.split, '27 182']]) {
        const R = W.planCombined(o), h = html(o), bad = netsQuoted(R, h, W.planNote(R));
        ok(`${label}: every net quoted is a row of the families table, the winner, or the planner's raids named`, !bad.length && !text(h).includes(nope), bad.join(', '));
    }
    // findings 5 and 8: the other bank setting's line for a nálet alone under both settings (the setting only moves production between
    // attack types), or for the same sends counted two ways
    // (8.12 refit: at his +520 % with 12 500 jets týl + nálet won; with 11 000 a nálet alone. 9.12, the noční XP × 0,875: there all
    // three win now, 13× nálet, 6× týl, 10× noční; his +550 %, 12 500 jets, army 600 000 has a nálet alone. Since the attack's 2 turns
    // re-ready, 9.12, týl + nálet wins at +610 % with 9 000 jets and at +550 % with 12 500: 11 000 jets there)
    for (const [label, o] of [['his +610 %, 11 000 jets, army 600 000', Object.assign({}, UROUND, { hisPct: 610, J: 11000, army: 600000 })],
        ['his +610 %, 10 000 jets, army 600 000', Object.assign({}, UROUND, { hisPct: 610, J: 10000, army: 600000 })],
        ['his +550 %, 11 000 jets, army 600 000', Object.assign({}, UROUND, { hisPct: 550, J: 11000, army: 600000 })]]) {
        const R = W.planCombined(o);
        ok(`${label}: a nálet alone wins, no "Kdyby výroba …" line`, R.plan.key === 'A' && !R.bankAlt && !text(html(o)).includes('Kdyby výroba'), `${planStr(R.plan)} ${R.bankAlt && planStr(R.bankAlt.plan)}`);
    }
    // finding 6: only nálet, the planner's 3 raids below its bar in whole turns: it said "Nevyplatí se nic" (9.12: at laťka 90 % its
    // 5 raids pay now, 1 492; at 96 % its 4 raids are below: 20 450 XP in 12 turns, −168)
    {
        const o = Object.assign({}, RC.nopay, { cutoff: 96 }), R = W.planCombined(o), t = text(html(o)).replace(/~ /g, '~').replace(/ ;/g, ';');
        ok('only nálet, laťka 96 %: the planner\'s 4 raids (20 450 XP / 12 tahů; at laťka 90 % 16 379 / 11 before 9.12, 17 175 / 12 before the 8.12 refit) under its bar in whole turns: the round is that plan, not "Nevyplatí se nic"', R.mode === 'defer' && R.plan.planner
            && R.run.net < 0 && !t.includes('Nevyplatí se nic') && t.startsWith(' Jde jen nálet – plán náletu výše: 4× nálet') && t.includes('~20 450 XP za 12 tahů'), t.slice(0, 200));
    }
    // finding 7: "Nejvíc vynesou … Kombinace s týlem nebo nočním vynesou méně" above a týl + nálet row netting more
    {
        // (8.12 refit: at his +520 % with 12 500 jets týl + nálet won; with 11 000 the planner's 5 raids won on fewer turns, týl +
        // nálet o 127 XP víc in 23 turns instead of 17. 9.12, the noční XP × 0,875: there all three win; at his +550 %, 12 500 jets
        // and an army of 600 000 the planner's 6 raids won on fewer turns, týl + nálet o 60 XP víc in 27 turns instead of 21. Since the
        // attack's 2 turns re-ready, 9.12, týl + nálet wins there; at his +575 % with 9 000 jets the planner's 8 raids do)
        const o = Object.assign({}, UROUND, { hisPct: 575, J: 9000, army: 600000 }), t = text(html(o));
        ok('his +575 %, 9 000 jets, army 600 000: "Vyhrávají samotné nálety …; Týl + nálet dá o 73 XP víc nad laťkou, ale za 34 tahů místo 23: do desetiny tahu stejně, vyhrává méně tahů"',
            t.startsWith(' Vyhrávají samotné nálety – útoky plánu náletu výše: 8× nálet (minimum 1,2× jeho síly') && t.includes('Týl + nálet dá o 73 XP víc nad laťkou, ale za 34 tahů místo 23: do desetiny tahu stejně, vyhrává méně tahů (níže).')
            && !t.includes('vynesou méně') && !t.includes('Nejvíc vynes') && t.includes('Z plánů s týlem či nočním je nejlepší týl + nálet (zisk 7 547).') && t.includes('Dá víc než vítěz, ale za víc tahů'), t.slice(0, 400));
        // (8.12 refit: at his +610 % with 10 000 jets and an army of 450 000 the planner's raids win now; his +590 %, 9 000 jets, 600 000:
        // 6× nálet 6 552 > týl + nálet 6 177, the planner's 7 raids 5 974. 9.12: there týl + nálet wins; his +550 %, 11 000 jets, 210 000)
        const o2 = Object.assign({}, UROUND, { hisPct: 550, J: 11000, army: 210000 }), R2 = W.planCombined(o2), t2 = text(html(o2));
        ok('his +550 %, 11 000 jets, army 210 000: the nálet alone nets the most (6× nálet, 7 118 > týl + nálet 6 892), and why not the planner\'s 8 raids (6 387 by the round\'s laws)',
            planStr(R2.plan) === 'A6(cap)' && Math.round(R2.run.net) === 7118 && t2.includes('Kombinace s týlem nebo nočním vynesou méně (níže).') && R2.np.reason === 'type'
            && t2.includes('Útoky plánu náletu výše (8× nálet, 1,2× jeho síly) dají podle zákonů kola ~42 352 XP za 24 tahů, zisk 6 387; s nimi místo nejlepších samotných náletů by vyhrál plán s týlem či nočním, týl + nálet (zisk 6 892).')
            && t2.includes('Nejlepší samotné nálety, 6× nálet (minimum 1,2× jeho síly), dají zisk 7 118 a vyhrají i nad ním: samotné nálety tu proto jsou ty.'), t2.slice(0, 300));
    }
    // this round's fuzz: the planner's 3 raids by the round's laws net −52 at laťka 95 %, within 1,5 turns' worth of 3× nálet at 1,2×
    // (1 536): standing for the nálet alone they made the round read "Nevyplatí se nic" while a plan paid; they must pay where that does.
    // (8.12 refit: at his +427 % its 3 raids pay now, 497; at +516 % they net −135 against 3× nálet's 1 701. 9.12: at laťka 95 % its
    // 7 raids pay, 694; at 96 % its 6 raids net −163 against 3× nálet's 1 361, and its own count is the round's, so no "plánovač
    // náletu výše jim počítá")
    {
        const o = { J: 16827, B: 19679, Z: 2077, fortified: true, land: 16177, S: 100.47, pd: 1578271, w: 40, hisRank: 12, yourPct: 96, robo: true, strateg: true, genLevel: 8, econFrom: '',
            pa: 962546, yourRank: 12, mozek: true, line: true, war: 1, prod: 1956, army: 600000, drop: 4.5, dotace: 'from90', target: 98, r0: 100, margin: 1.2, start: '', mode: 'refill',
            raids: 30, cutoff: 96, hisPct: 516, T: '', M: 93278, X: 233198, myJ: 112828, myM: 283898, myT: 85268, rH0: 95, maxTurns: '', bankAcross: true };
        const R = W.planCombined(o), t = text(html(o));
        ok('laťka 96 %, his +516 %: the planner\'s raids below the bar (−163) do not stand for a paying nálet alone (1 361): "Nejvíc vynesou samotné nálety: 3× nálet …", and why',
            !t.includes('Nevyplatí se nic') && R.np.reason === 'pays' && Math.round(R.run.net) === 1361 && t.startsWith(' Nejvíc vynesou samotné nálety: 3× nálet')
            && t.includes('Útoky plánu náletu výše (6× nálet, 1,2× jeho síly) dají podle zákonů kola ~55 111 XP za 22 tahů, zisk −163: laťku kola nedají, nejlepší samotné nálety ano.') && !t.includes('plánovač náletu výše jim počítá'),
            t.slice(0, 200));
    }
    // finding 9 below (the nálet planner's sizes table); the method text says how
    const tr = text(html(ROUND));
    ok('method text: only nálet, the round is the planner\'s plan; else its raids by the round\'s laws, and on what terms they are the nálet alone', tr.includes('Jde-li jen nálet (žádný plán s týlem ani nočním), je kolo přímo plán náletu výše: jeho útoky, jeho čísla, jeho laťka i jeho verdikt')
        && tr.includes('Jinak jsou útoky plánu náletu výše jedním z plánů kola, spočítané podle zákonů kola') && tr.includes('o druhu útoků rozhodují všechny plány kola, ne útoky plánu náletu')
        && !tr.includes('Vítěze ale vybírám dvakrát') && idx.includes('jde-li jen nálet, je kolo přímo plán náletu výše'));
    // #152's noční turns: the page's law text from before 9.12 (the drop then rose with the army, so "or the army was larger" was
    // ruled out); since 9.12 the army does explain them (P1 above), and that text has not been updated yet
    ok('law text (9.12): #152\'s noční explained by the army size, not "jen kdyby šlo méně mechů"',
        tr.includes('s armádou ~330–360 tisíc jednotek') && !tr.includes('Sedělo by to, jen kdyby šlo méně mechů'));
    // around the user's round: the winner's type is the pick's over every plan, and the planner's raids shown never change it
    let n = 0; const bad = [];
    for (const [h, J, army] of [[560, 12500, 450000], [610, 8000, 450000], [610, 10000, 600000], [585, 10000, 600000], [610, 10000, 450000], [560, 12500, 600000], [520, 12500, 450000]]) {
        for (const mode of ['refill', 'ready']) {
            const R = W.planCombined(Object.assign({}, UROUND, { hisPct: h, J, army, mode, _sub: true })), k = R.np.kinds;
            n++;
            if (R.mode !== 'round' || !k || (R.plan.key === 'A' ? 'A' : 'O') !== k.all || (R.np.shown === 'same' && k.withQ && k.withQ !== k.all) || R.families.some(f => f.plan && f.plan.planner))
                bad.push(`${h}/${J}/${army}/${mode}: ${planStr(R.plan)} ${JSON.stringify(k)} ${R.np.shown}`);
        }
    }
    ok(`${n} inputs around your round, both modes: the winner's type is the pick's over every plan, never the planner's own numbers`, n === 14 && !bad.length, bad.join('; '));
    // the previous round's ties: the round's laws decide, and the nálet alone is the planner's raids by them
    const RT = Object.assign({}, ROUND, { J: 28606, hisPct: 613, yourPct: 157, prod: 1344, army: 400000, drop: 3, rH0: 88, T: 9692, M: 44319, X: 675556, myJ: 115357, myM: 289162, myT: 7409 });
    const LT = Object.assign({}, REAL, { J: 27376, hisPct: 625, yourPct: 133, prod: 1127, army: 600000, drop: 6, rH0: 75, T: 19983, M: 304281, X: 52462, myJ: 151668, myM: 98882, myT: 68021, raids: 20, cutoff: 70 });
    // (9.12: A13(1.40) N1(2.00) with A10(1.20), and A14(1.20) T1(all) with A14(1.20). 8.12 refit: A12(1.20) N1(2.00) with A10(1.47), and
    // A14(1.55) T3(all) with A11(1.55); they were A13 N1 with A10(1.55) and A14 T3 with A12(1.60))
    for (const [label, o, want, nal] of [['ROUND-based tie', RT, 'A13(1.40) N1(2.00)', 'A10(1.20)'], ['REAL-based tie', LT, 'A14(1.20) T1(all)', 'A14(1.20)']]) {
        const R = W.planCombined(o), t = text(html(o));
        ok(`${label}: ${want} by the round's laws, the nálet alone the planner's raids by them (${nal}), so marked`, planStr(R.plan) === want && R.nalet.plan.same && planStr(R.nalet.plan) === nal
            && t.includes('Samotné nálety: útoky plánu náletu výše,') && !t.includes('podle čísel plánovače'), `${planStr(R.plan)} ${planStr(R.nalet.plan)}`);
    }
}

section('sixth round: the nálet planner\'s words');
{
    const verdict = pg => text((pg.nodes.planOut.innerHTML.match(/<p class="nalet-verdict">([\s\S]*?)<\/p>/) || ['', ''])[1]);
    const sizes = pg => text((pg.nodes.planOut.innerHTML.match(/<table class="vis_tbl nalet-plan nalet-sizes">([\s\S]*?)<\/table>/) || ['', ''])[1]);
    // without both prestiges a start below the safe minimum is said so too (the fifth round raised it silently)
    for (const [label, o, start, min] of [['your form at his +585 %, his prestiž empty', Object.assign({}, USER, { hisPct: 585, start: 78000, pd: '', rH0: 100 }), '78 000', '85 774'],
        ['ghost, your prestiž empty', Object.assign({}, GHOST, { start: 50000, pa: '', rH0: 100 }), '50 000', '76 156']]) {
        const v = verdict(fakePage(o, { myJ: 80000, bankAcross: true }));
        ok(`${label}, "Začít s" ${start}: "Váš začátek ${start} stíhaček je pod bezpečným minimem; plán počítá s ${min}. Začněte s ${min} …"`,
            v.trim().startsWith(`Váš začátek ${start} stíhaček je pod bezpečným minimem; plán počítá s ${min}. Začněte s ${min} stíhačkami (1,20× jeho síly).`), v);
    }
    // a start of your own: the verdict quotes the sizes table's own nets (it quoted a difference of averages). (8.12 refit: it was
    // 17 524 − 16 627 = 897, 17 524 − 15 187 = 2 337 and 20 473 − 20 234 = 239; before 9.12 18 024 − 16 362 = 1 662,
    // 18 024 − 15 052 = 2 972 and 20 357 − 19 492 = 865. The third also signs a difference that rounds to 0 "±0", never "−0")
    for (const [label, o, rec, own, d, zero] of [['ghost, "Začít s" 90 000', Object.assign({}, GHOST, { start: 90000, rH0: 100 }), '22 531', '20 842', '1 689', ''],
        ['ghost, "Začít s" 120 000', Object.assign({}, GHOST, { start: 120000, rH0: 100 }), '22 531', '19 498', '3 033', ''],
        ['your form at his +585 %, "Začít s" 95 000', Object.assign({}, USER, { hisPct: 585, start: 95000, rH0: 100 }), '19 574', '18 650', '924', '−422 XP / ±0 tahů']]) {
        const pg = fakePage(o, { myJ: 80000, bankAcross: true }), v = verdict(pg), t = sizes(pg);
        ok(`${label}: "o ${d} XP víc nad laťkou" = ${rec} − ${own} in the sizes table${zero ? `, and "${zero}"` : ''}`, v.includes(`nejmenší velikost do 1 % od nejlepší: o ${d} XP víc nad laťkou.`)
            && new RegExp(`doporučeno[^]*? ${rec} `).test(t) && new RegExp(`váš začátek[^]*? ${own} `).test(t) && (!zero || (t.includes(zero) && !/−0(?![\d,])/.test(t))), v.slice(0, 220));
    }
    // the safe minimum that does not pay a raid: said so, not "o 100,0 % hůř" from a one-sided average
    const m1 = Object.assign({}, GHOST, { J: 27501, hisPct: 77, yourPct: 171, prod: 1188, army: 450000, drop: 3, raids: 14, cutoff: 60, econFrom: '', rH0: 100 });
    const pm = fakePage(m1, { myJ: 80000, bankAcross: true }), vm1 = verdict(pm);
    ok('a safe minimum that does not pay: "s bezpečným minimem 17 650 se nevyplatí ani první útok", and the table says "nevyplatí se"', vm1.includes('doporučuji nejmenší; s bezpečným minimem 17 650 se nevyplatí ani první útok, jeho strop je 90 725.')
        && !vm1.includes('% hůř') && /17 650 1,20× 0 – – – – nevyplatí se/.test(sizes(pm)), vm1.slice(0, 260));
    // …and one that pays: by its own net against the size with the most (both in the table)
    const m2 = Object.assign({}, GHOST, { J: 29672, hisPct: 221, yourPct: 116, prod: 1042, army: 300000, drop: 4.5, dotace: 'never', raids: 20, cutoff: 60, econFrom: '', rH0: 100 });
    const p2 = fakePage(m2, { myJ: 80000, bankAcross: true }), v2 = verdict(p2), t2 = sizes(p2);
    // (8.12 refit: bigger raids pay much more at his +221 %; it was "o 29,5 % hůř" = 1 − 14 732 / 20 902; before 9.12 "o 50,8 % hůř"
    // = 1 − 10 375 / 21 082)
    ok('a safe minimum that pays: "o 24,4 % hůř" = 1 − 20 221 / 26 756 of the sizes table', v2.includes('bezpečné minimum 42 464 vyjde o 24,4 % hůř než nejlepší velikost') && /42 464 1,20× [^]*? 20 221 /.test(t2) && /nejvíc[^]*? 26 756 /.test(t2), v2.slice(0, 260));
}

section('seventh round: the nálet planner\'s words');
{
    // finding 9: a size netting a hair less than the smallest one in the same whole turns: "−0 XP / +1 tah = −0 za tah". (8.12 refit:
    // at the recheck's +581 % no size comes that close any more; at +572,7 % 1,30× gave 0,2 XP less than 1,20× in 1,3 turns more,
    // "±0 XP / +1 tah = 0 za tah". 9.12: no size of RC.sz, your form or .ghost at his +150 … +700 % by 0,5 comes within 0,5 XP of the
    // smallest any more; "±0" is checked on "±0 tahů" in the sixth round's "Začít s" 95 000)
    const pg = fakePage(Object.assign({}, RC.sz, { hisPct: 572.7 }), { myJ: 80000, bankAcross: true });
    const t = text((pg.nodes.planOut.innerHTML.match(/<table class="vis_tbl nalet-plan nalet-sizes">([\s\S]*?)<\/table>/) || ['', ''])[1]);
    ok('sizes table, his +572,7 %: a real minus after rounding, "−952 XP / +1 tah = −727 za tah", never "−0"', t.includes('113 603 1,30× 14 178 410 198 900 −952 XP / +1 tah = −727 za tah 73 411') && !/−0(?![\d,])/.test(t), (t.match(/113 603[^‖]{0,80}/) || [''])[0]);
}

section('sixth round: the round\'s words');
{
    // after a týl split the search's 14 capped nálety are still 14 in all: the note stays (the fifth dropped it)
    const o = Object.assign({}, REAL, { J: 47011, hisPct: 552, yourPct: 102, prod: 903, army: 800000, raids: 14, cutoff: 90, T: 9810, M: 320044, X: 180900, myJ: 152968, myM: 65801, myT: 23115 });
    const R = W.planCombined(o), t = text(html(o));
    ok('8× nálet, 10× týl, 6× nálet (1 týl before 9.12; 10, 1, 4 before the 8.12 refit): "Nálet: před týlem a po něm je celkem 14 náletů, nejvíc, co zkouším"', planStr(R.plan) === 'A8(1.20) T10(all) A6(1.20)' && R.plan.split
        && t.includes('Nálet: před týlem a po něm je celkem 14 náletů, nejvíc, co zkouším; víc náletů by mohlo dát víc.'), planStr(R.plan));
    // the army hint has a subject (the recheck: "Když mají vaše stíhačky, mechové a tanky … víc"; 9.12: the drop is no longer raised)
    ok('index.html: "Když jsou stíhačky, mechové a tanky z kola níže dohromady víc, počítám s jejich součtem."', idx.includes('Když jsou stíhačky, mechové a tanky z kola níže dohromady víc, počítám s jejich součtem.')
        && !idx.includes('Když mají vaše stíhačky'));
}

/* The tenth round (8.12): the rechecks of the seventh and ninth. Each check failed before its fix. */
// the recheck's timing inputs (REAL- and ROUND-based) and three of its random ones
const REALT = Object.assign({}, REAL, { J: 26168, hisPct: 282, yourPct: 110, prod: 1093, army: 600000, drop: 3, rH0: 68, T: 14815, M: 96386, X: 104360, myJ: 126375, myM: 340717, myT: 69745 });
const ROUNDT = Object.assign({}, ROUND, { J: 51678, hisPct: 265, yourPct: 155, dotace: 'never', M: 60513, X: 757824, myM: 146577, myT: 41104 });
const RX = {
    myj0: { J: 18866, B: 15010, Z: 2174, land: 16177, S: 101.65, pd: 870315, hisPct: 512, w: 45, hisRank: 12, yourPct: 82, robo: true, strateg: true, genLevel: 8, pa: 1053865, yourRank: 12,
        mozek: true, line: true, war: 1, prod: 1133, army: 800000, drop: 3, dotace: 'from90', target: 95, r0: 100, margin: 1.2, raids: 14, cutoff: 90, T: 3008, M: 12105, X: 551220,
        myJ: 44284, myM: 95939, myT: 23655, rH0: 100, maxTurns: '', mode: 'refill', start: '', bankAcross: true, econFrom: '' },
    it348: { J: 18723, B: 26042, Z: 1856, land: 16177, S: 99.03, pd: 759903, hisPct: 611, w: 40, hisRank: 12, yourPct: 110, robo: true, strateg: true, genLevel: 6, pa: 819391, yourRank: 12,
        mozek: true, line: true, war: 1, prod: 1013, army: 600000, drop: 3, dotace: 'always', target: 95, r0: 100, margin: 1.2, raids: 20, cutoff: 70, T: 4455, M: 228874, X: 130554,
        myJ: 127279, myM: '', myT: 16497, rH0: 95, maxTurns: '', mode: 'refill', start: '', bankAcross: true, econFrom: '' },
    br69: { J: 44297, B: 23217, Z: 2493, land: 16177, S: 101.32, pd: 1991305, hisPct: 280, w: 40, hisRank: 12, yourPct: 166, robo: true, strateg: true, genLevel: 8, pa: 684659, yourRank: 12,
        mozek: true, line: false, war: 1, prod: 825, army: 210000, drop: 3, dotace: 'from90', target: 98, r0: 100, margin: 1.2, raids: 14, cutoff: 60, T: 3158, M: 83684, X: 525312,
        myJ: 147126, myM: '', myT: 64287, rH0: 80, maxTurns: 44, mode: 'refill', start: '', bankAcross: true, econFrom: '' },
    br271: { J: 50903, B: 12896, Z: 2178, land: 16177, S: 96.21, pd: 2313595, hisPct: 530, w: 40, hisRank: 12, yourPct: 121, robo: true, strateg: true, genLevel: 8, pa: 839737, yourRank: 12,
        mozek: true, line: true, war: 1.1, prod: 1204, army: 300000, drop: 4.5, dotace: 'always', target: 98, r0: 100, margin: 1.2, raids: 10, cutoff: 95, T: 2440, M: 24827, X: 348063,
        myJ: 113634, myM: 418494, myT: 3577, rH0: 75, maxTurns: 57, mode: 'ready', start: '', bankAcross: true, econFrom: '' },
    it646: { J: 15998, B: 24198, Z: 1121, fortified: true, land: 16177, S: 99.05, pd: 1941302, w: 40, hisRank: 12, yourPct: 158, robo: true, strateg: true, genLevel: 8, econFrom: '', pa: 883728,
        yourRank: 12, mozek: true, line: true, war: 0.5, prod: 902, army: 300000, drop: 4.5, dotace: 'always', target: 98, r0: 100, margin: 1.2, start: '', mode: 'ready', raids: 30, cutoff: 100,
        hisPct: 677, T: 36672, M: 316052, X: 244406, myJ: 46592, myM: 331953, myT: 3276, rH0: 75, maxTurns: '', bankAcross: true },
    // the ROUND timing base varied: laťka 100 %, nothing pays
    none: Object.assign({}, ROUND, { J: 18146, B: 28052, Z: 2552, S: 108.68, hisPct: 176, yourPct: 91, pa: 691029, pd: 741697, war: 0.5, prod: 891, army: 600000, drop: 2.5,
        cutoff: 100, target: 100, r0: 90, margin: 1.3, T: 7676, M: 83951, X: 942093, myJ: 118302, myM: 174308, myT: 14195, rH0: 97, prodM: 2400 }),
};
const npLine = t => (t.match(/(?:Útoky plánu náletu výše|Plán náletu výše|Plánovač náletu výše)[^‖]*?(?= (?:Týl a noční stojí|Nálet: |Týl: |Noční: |Vrchol|Kolik útoků|Když jiný|Kolo má|Plán počítá|Kdyby|Jen plány|Druhé nastavení|Které útoky))/) || [''])[0];
section('tenth round: the verdict says "Vyhrává" whenever a plan shown nets more than the winner');
{
    // the recheck: "Nejvíc vynese: …" above "Vrchol je plochý: … Dá víc než vítěz, ale za víc tahů". (8.12 refit: at his +585 % with an
    // army of 450 000 no plan of the band netted more than the winner any more; at +540 %, 8 000 jets, army 210 000, dotace every turn
    // one did. 9.12: there none does; at his +530 %, 7 000 jets, army 210 000, dotace from 90 % one did, "Stejné pořadí, jen 12× noční
    // místo 11×". Since the attack's 2 turns re-ready, 9.12: at his +520 %, 8 000 jets, army 600 000, its noční block differs in size
    // and count, so the plan is named whole)
    const o = Object.assign({}, UROUND, { J: 8000, hisPct: 520, army: 600000 }), R = W.planCombined(o), t = text(html(o));
    ok('your round at his +520 %, his 8 000 jets, army 600 000: "Vyhrává: 14× nálet …", and the plan of the band netting more, "Plán 14× nálet …, pak 14× noční (strop jeho ztrát) dá o 1 XP víc nad laťkou, ale za 181 tahů místo 174"',
        R.band.over === 1 && t.startsWith(' Vyhrává: 14× nálet') && !t.includes('Nejvíc vynes')
        && t.includes('Plán 14× nálet (minimum 1,2× jeho síly), pak 7× týl (minimum), pak 14× noční (strop jeho ztrát) dá o 1 XP víc nad laťkou, ale za 181 tahů místo 174: do desetiny tahu stejně, vyhrává méně tahů.')
        && t.includes('Jeden z nich dá víc než vítěz, ale za víc tahů'), t.slice(0, 400));
    // (8.12 refit: the grid his +520 / 560 / 585 %, 8 000 / 10 000 / 12 500 jets had 3 such inputs, then none; this one had 5, since
    // 9.12 4, and since the attack's 2 turns re-ready 1)
    let n = 0; const bad = [];
    for (const h of [500, 520, 540, 560]) for (const J of [7000, 8000, 10000]) for (const army of [210000, 450000, 600000]) {
        const o2 = Object.assign({}, UROUND, { hisPct: h, J, army }), R2 = W.planCombined(o2), t2 = text(html(o2));
        if (R2.band && R2.band.over > 0) { n++; if (/^ Nejvíc vynes/.test(t2) || (R2.band.overO > 0 && t2.includes('vynesou méně'))) bad.push(`${h}/${J}/${army}`); }
    }
    ok(`…${n} of 36 inputs around your round (his +500 … +560 %, 7 000-10 000 jets) have a plan of the band netting more than the winner: none says "Nejvíc vynes" or, with týl or noční among them, "vynesou méně"`, n === 1 && !bad.length, bad.join(' '));
}

section('tenth round: why the nálet row is not the planner\'s raids');
{
    // nothing pays (laťka 100 %) and the planner's raids net 5,8 turns' worth below the nálet row: rule (a), not "nothing pays"
    const R = W.planCombined(RX.none), t = text(html(RX.none));
    // (11.12, your strength × readiness ÷ the target: this input starts at 90 % with the target 100 %, so its first raid is 0,9 as
    // strong: 9,3 turns' worth, 18 743 XP; 9.12, the attack's 2 turns re-readying: 8,2, 16 476 XP; the noční XP × 0,875 raised the
    // bar: 8,0, 13 669 XP; 8.12 refit: 7,8, 12 945; before it 5,8, 9 648)
    ok('nothing pays, the planner\'s raids 9,3 turns\' worth below: "o 18 743 XP (9,3 tahu při laťce) víc", not "laťku kola nedají ani ony"', R.np.reason === 'tol'
        && npLine(t).includes('Samotné nálety tu proto jsou 1× nálet (1,4× jeho síly): ~3 466 XP za 5 tahů, zisk −6 559, o 18 743 XP (9,3 tahu při laťce) víc.') && !t.includes('laťku kola nedají ani ony'), npLine(t));
    // the row: the fewest turns within a tenth of a turn's worth of the best nálet alone, so it may net under 1,5 turns' worth
    // above the planner's raids (the recheck: "o 1 662 XP (1,4 tahu při laťce) víc"); the rule measures from the best
    const q = R.np.same, lam = R.lambda;
    R.families[0].plan.net = q.net + 1.4 * lam;
    const tr = text(W.roundHtml(R, RX.none, false));
    ok('…a row 1,4 turns\' worth above them: "nejlepší samotné nálety … o víc než 1,5 tahu při laťce víc"', npLine(tr).includes('(1,4 tahu při laťce) víc; nejlepší samotné nálety (do desetiny tahu stejně, ale za víc tahů) dají o víc než 1,5 tahu při laťce víc než útoky plánu.'), npLine(tr));
    // 17 % less XP by the round's laws: the round's own count was why, named first (it named the planner's bar and fractions). Since
    // 9.12 the planner plays each raid's cost, so its count is the round's: its 19 raids give the same XP by both, and what is left
    // to name is its own bar and the fractions of a turn
    const t8 = text(html(RX.it348));
    ok('the planner\'s 19 raids (20 before 9.12, 17 % less XP by the round\'s laws then), the same by both counts now: "má laťku 607 ze samotných náletů a vybírá ve zlomcích tahu", not "Hlavně proto, že kolo …"',
        npLine(t8).includes('Útoky plánu náletu výše (19× nálet, 1,2× jeho síly) dají podle zákonů kola ~96 707 XP za 125 tahů, zisk 6 488.')
        && npLine(t8).includes('Plánovač náletu výše má laťku 607 ze samotných náletů a vybírá ve zlomcích tahu.') && !npLine(t8).includes('Hlavně proto'), npLine(t8));
    // a turn limit: "jeho prvních 7 útoků dá" (it said "dají"), and the difference of the nets shown (6 106; it said 6 105)
    const t2 = text(html(RX.br271));
    // (9.12, the attack's 2 turns re-readying: its first 8, −5 570 − (−11 507) = 5 937; the army of your 535 705 units at the drop
    // as entered: its first 7, −5 570 − (−11 705) = 6 135; 8.12 refit: −4 876 − (−9 296) = 4 420; before it −6 463 − (−12 569) = 6 106)
    ok('"nedoplňovat", 57 turns: "jeho prvních 8 útoků dá podle nich", "o 5 937 XP" = −5 570 − (−11 507)', npLine(t2).includes('jeho prvních 8 útoků dá podle nich ~124 551 XP za 56 tahů, zisk −11 507.')
        && npLine(t2).includes('zisk −5 570, o 5 937 XP (2,4 tahu při laťce) víc.'), npLine(t2));
}

section('tenth round: the line above the nálet planner');
{
    // fewer jets than the planner sends, nálety only after týls: it said "nálet tak nejde (viz kolo níže)" above a round of
    // 8 týls, 12 nálety and 4 noční, and nothing of that round
    const R = W.planCombined(RX.myj0), n = text(W.planNote(R)), t = text(html(RX.myj0));
    ok('44 284 jets, the planner sends 63 300: "samotné nálety s nimi nejdou, kolo níže hraje nálety až po jiných útocích", and the round it recommends',
        n === 'Máte 44 284 stíhaček (pole „Vaše stíhačky“ v kole níže); tento plán jich posílá až 63 300: samotné nálety s nimi nejdou, kolo níže hraje nálety až po jiných útocích. '
        // (9.12, the attack's 2 turns re-readying: 13× nálet, 3× noční, ~65 281 XP in 63 turns, net 5 672 at 946; the noční XP × 0,875:
        // 12× nálet, 5× noční, ~76 555 XP in 75 turns, net 6 015 at 941; it was 3×, ~63 572 in 62, 5 822 at 931)
        + 'Kolo níže doporučuje 8× týl (minimum), pak 13× nálet (všechny stíhačky, nejvýš jeho strop), pak 3× noční (strop jeho ztrát), ~65 281 XP za 63 tahů, zisk 5 672 (laťka kola 946 XP za tah, z nejlepšího plánu jakéhokoli typu).', n);
    ok('…the round: "samotné nálety s nimi nejdou, nálety jdou až po jiných útocích" (it said "počítám s vašimi stíhačkami"), and when the nálet goes',
        t.includes('Plánovač náletu výše posílá až 63 300 stíhaček, máte 44 284: samotné nálety s nimi nejdou, nálety jdou až po jiných útocích.')
        && t.includes('Nálet jde až po 7 týlech: na jeho začátku potřebuje 63 300 stíhaček, po nich 43 700; máte 44 284. Plán ho hraje až po 8. útoku, kdy stačí 43 100.'), t.slice(0, 600));
    // the nálet alone with your jets, a týl and noční winner that pays: it said only "kolo níže počítá s vašimi"
    const nt = text(W.planNote(W.planCombined(ROUNDT)));
    // (9.12, the attack's 2 turns re-readying: the planner sends 109 800, ~187 705 XP, net 22 568 at 1 474 and 7 488; the noční XP
    // × 0,875: 109 100, ~174 223 XP, net 23 265 at 1 208 and 4 791; it was ~169 650, 23 005 at 1 173 and 6 548)
    ok('the ROUND-based timing input: "samotné nálety kolo níže počítá s vašimi. Celé kolo níže vynese víc … zisk 22 568; samotné nálety s vašimi stíhačkami zisk 7 488."',
        nt.startsWith('Máte 80 000 stíhaček (pole „Vaše stíhačky“ v kole níže); tento plán jich posílá až 109 800: samotné nálety kolo níže počítá s vašimi. Celé kolo níže vynese víc nad laťkou kola (1 474 XP za tah')
        && nt.endsWith('~187 705 XP za 112 tahů, zisk 22 568; samotné nálety s vašimi stíhačkami zisk 7 488.'), nt);
    // a turn limit: its first raids, not "tento plán náletu" (8.12 refit: at 44 turns the planner's 7 raids fit and win; at 30 turns
    // its first 4 do, the planner above says 7 raids)
    // (9.12: your 211 413 units raise the army of 210 000 at the drop as entered: ~59 812 XP, net 23 293; it was ~60 326, 23 807. Since
    // the attack's 2 turns re-ready, 9.12, its first 6 fit 30 turns; 20 turns take its first 4: ~49 065 XP in 20, net 18 474)
    const n9 = text(W.planNote(W.planCombined(Object.assign({}, RX.br69, { maxTurns: 20 }))));
    ok('20 turns: "první 4 útoky tohoto plánu náletu (do 20 tahů) dají ~49 065 XP za 20 tahů", not "tento plán náletu dá"', n9.includes('; první 4 útoky tohoto plánu náletu (do 20 tahů) dají ~49 065 XP za 20 tahů, zisk 18 474.')
        && !n9.includes('tento plán náletu dá'), n9);
    // differences of the nets shown: 15 075 − 14 846 = 229 (it said 228). (8.12 refit: the laťka-80 % input has no such line any more;
    // at laťka 70 %, his +180 % the nets were 17 483,35 and 17 254,70, "o 228". 9.12: there týl + nálet wins; at his +152 %, 85 000
    // jets, army 210 000 they are 11 282,64 and 8 757,41, whose difference rounds to 2 525, while 11 283 − 8 757 = 2 526)
    const n8 = text(W.planNote(W.planCombined(Object.assign({}, ROUND, { hisPct: 152, myM: '', myJ: 85000, army: 210000 }))));
    ok('his +152 %: "o 2 526 XP víc" between "zisk 11 283" and "zisk 8 757" (from the unrounded nets it would say 2 525)', n8.includes('o 2 526 XP víc (1,7 tahu při laťce)') && n8.includes('zisk 11 283') && n8.includes('zisk 8 757'), n8);
}

section('tenth round: the same raids by the two counts, and the nálet planner\'s end');
{
    // what moved the numbers: the round played the rebuild turns between raids (readiness, prestiž), not "počká, až se vyrobí
    // ztracené stíhačky" above fewer turns; and the measured range, not "o tah a ~1 % XP". (8.12 refit: there the planner's raids are
    // more than 1,5 turns' worth below now, so not shown; at laťka 70 % and his readiness 100 they are the nálet alone again, then
    // "podle kola ~78 696 XP za 42 tahů, podle plánovače náletu výše ~80 094 XP za 42 tahů". Since 9.12 the planner plays the
    // round's turns, rebuild included, so both count the same: no such note, and the method text says so)
    const t = text(html(REALT)), ta = text(html(Object.assign({}, REALT, { cutoff: 70, rH0: 100 }))), Ra = W.planCombined(Object.assign({}, REALT, { cutoff: 70, rH0: 100 }));
    ok('the REAL-based timing input at laťka 70 %, his readiness 100: the planner\'s raids by the round\'s laws are its own numbers (9.12), so no "kolo počítá se svými tahy" note',
        !!Ra.np.same && Ra.np.same.xp === Ra.np.ownAt(Ra.np.same.n).xp && Ra.np.same.turns === Ra.np.ownAt(Ra.np.same.n).turns
        && !ta.includes('Útoky plánu náletu výše kolo počítá se svými tahy') && !ta.includes('počká, až se vyrobí'), npLine(ta));
    ok('method text: the planner plays the round\'s turns, so the same raids give the same by both (9.12; before, the measured range: under 1 turn and ~2 % with fewer than 10 raids, up to ~30 %), not "o tah a ~1 % XP"',
        t.includes('plánovač náletu mezi útoky hraje stejné tahy jako kolo (i tahy náhrady ztrát), takže tytéž útoky dají podle obou stejně XP za stejné tahy')
        && !t.includes('v desetině o víc než 10 % XP') && !t.includes('o tah a ~1 % XP'));
    // the import (readiness 100, the default form): the planner stops after 9 raids, its table's 10th gives 1 352 XP a turn
    // against its bar of 1 161 (it said "další útok by dal méně než laťku"; the round "můžete pokračovat … víc než laťka").
    // (8.12 refit: the planner sends 3,4× his strength there, 100 098 jets - 120 000 of yours - and at laťka 80 % its next raid is
    // below the bar in whole turns too; at laťka 85 % it stopped after 6 raids and the 7th gave 1 317 against 1 220. 9.12: at 85 %
    // the next raid is below the bar in whole turns too; at 95 % it stops after 1 raid and the 2nd gives 1 918 against 1 826)
    const imp = Object.assign({}, DEF, { hisPct: 161.8, T: 22119, M: 189663, X: 125846, myJ: 120000, cutoff: 95 });
    const pv = {}, rv = {};
    ['T', 'M', 'X', 'myJ', 'myM', 'myT', 'prodM', 'prodT', 'maxTurns'].forEach(k => { rv[k] = imp[k]; });
    Object.keys(imp).filter(k => !(k in rv)).forEach(k => { pv[k] = imp[k]; });
    rv.bankAcross = true;
    const pg = fakePage(pv, rv), v = text((pg.nodes.planOut.innerHTML.match(/<p class="nalet-verdict">([\s\S]*?)<\/p>/) || ['', ''])[1]), r = text(pg.nodes.roundOut.innerHTML);
    ok('import at readiness 100, 120 000 jets, laťka 95 %: "Skončete po 1. útoku … další útok by v celých tazích dal ~1 918 XP za tah, víc než laťka (…); plán ale konec vybírá v průměru celých tahů"',
        v.includes('Skončete po 1. útoku') && v.includes('9 739 XP') && v.includes('další útok by v celých tazích dal ~1 918 XP za tah, víc než laťka (laťka 1 826 XP za tah = 95 % z prvních 3 útoků nejlepší velikosti); plán ale konec vybírá v průměru celých tahů (ve zlomcích tahu) a v něm by dal méně.')
        && !v.includes('další útok by dal méně než laťku'), v);
    ok('…and the round: "můžete pokračovat: další nálet dá ~1 918 XP za tah, víc než laťka 1 826 … Plánovač náletu výše přesto končí po 1. útoku …"',
        r.includes('Když jiný cíl nemáte, můžete pokračovat: další nálet dá ~1 918 XP za tah, víc než laťka 1 826;')
        && r.includes('Plánovač náletu výše přesto končí po 1. útoku: konec vybírá v průměru celých tahů (ve zlomcích tahu), a tak by mu další útok dal méně.'),
        (r.match(/Když jiný cíl[^‖]*?\.(?= Plán počítá)/) || [''])[0]);
}

section('tenth round: the README quotes the numbers the page shows');
{
    // the user's round: the README quoted the planner's own 33 168 XP (net 4 743) and 28 249 where the page shows the same
    // raids by the round's laws, 33 120 (net 4 695) and 28 211. (8.12 refit: 26 759 XP in 17 turns, by both counts, both dotace.
    // 9.12: all three types won, 255 649 XP in 184 turns; the README quotes the round, the same blocks with dotace every turn, and
    // the nálet alone, the planner's raids by the round's laws next to its own count. Since the attack's 2 turns re-ready, 9.12:
    // týl + nálet, and both counts of the planner's raids are equal)
    const readme = fs.readFileSync(path.join(__dirname, '..', 'analyza', 'README.md'), 'utf8').replace(/\s+/g, ' ');
    const sp = v => Math.round(v).toLocaleString('cs-CZ').replace(/\s/g, ' ');
    const R = W.planCombined(UROUND), Ra = W.planCombined(Object.assign({}, UROUND, { dotace: 'always' })), q = R.np.same, own = R.np.ownAt(q.n);
    ok(`README, the user's round: "the round ${sp(R.run.xp)} XP in ${R.run.turns} turns (… net ${sp(R.run.net)} …)", dotace every turn "${sp(Ra.run.xp)} XP in ${Ra.run.turns} turns", the planner's raids "${sp(q.xp)} XP in ${q.turns} turns (the planner ${sp(own.xp)})", as the page shows (it quoted 255 649 / 9 465 earlier on 9.12, 26 759 / 4 279 before; 33 168 / 4 743 / 28 249 before that)`,
        !R.plan.same && R.nalet.plan.same && planStr(Ra.plan) === planStr(R.plan)
        && readme.includes(`the round ${sp(R.run.xp)} XP in ${R.run.turns} turns (${sp(R.run.rate)} per turn, net ${sp(R.run.net)} at the bar ${sp(R.lambda)})`)
        && readme.includes(`dotace every turn the same blocks, ${sp(Ra.run.xp)} XP in ${Ra.run.turns} turns (net ${sp(Ra.run.net)})`)
        && readme.includes(`the planner's ${q.n} raids by the round's laws, ${sp(q.xp)} XP in ${q.turns} turns (the planner ${sp(own.xp)}), net ${sp(R.nalet.plan.net)}`)
        && !readme.includes('net 4 743'), `${sp(R.run.xp)} ${sp(R.run.net)} ${sp(Ra.run.xp)} ${sp(q.xp)} ${sp(own.xp)}`);
}

section('tenth round: blocks labelled by what they send');
{
    // a noční block of 1,5× his strength sent 1,28× down to 1,22×, his loss caps in every raid; nálety of all your jets cut to his cap.
    // (8.12 refit: on the REAL-based timing input the noční block is 1,2× now, cut in some raids: at his +270 % it is 1,5×, cut in
    // every raid; RX.it646 ("nedoplňovat") plays the planner's own 1,2× now: with "doplnit" every jet again. 9.12: at his +270 %
    // 9× noční, it was 7×, 93 900 → 68 700; RX.it646 with "doplnit" plays 1,2× too, it was 7× with every jet, 46 600 → 23 600: the
    // import on an army of 300 000 sends all 80 000 jets twice, then his cap)
    const t = text(html(Object.assign({}, REALT, { hisPct: 270 })));
    ok('the REAL-based timing input at his +270 %: "9× noční (strop jeho ztrát, 84 200 → 55 600 mechů)", not "1,5× jeho síly"', t.includes('pak 9× noční (strop jeho ztrát, 84 200 → 55 600 mechů)') && !t.includes('9× noční (1,5× jeho síly'),
        (t.match(/\d+× noční \([^)]*\)/) || [''])[0]);
    const I3 = Object.assign({}, IMPU, { army: 300000 }), t6 = text(html(I3)), r6 = P.planCombined(I3).run.rows.filter(r => r.type === 'A');
    ok('all your jets, cut to his cap from the 3rd raid (the import, army 300 000): "4× nálet (všechny stíhačky, nejvýš jeho strop, 80 000 → 65 600 stíhaček)"', t6.includes('4× nálet (všechny stíhačky, nejvýš jeho strop, 80 000 → 65 600 stíhaček)')
        && r6.length === 4 && r6[0].send === 80000 && r6[1].send === 80000 && r6[2].send < 80000 && r6.slice(2).every(r => r.atCap), (t6.match(/\d+× nálet \([^)]*\)/) || [''])[0]);
    // the tight-stock note: the need rounded never above your stock, and "stačí přesně" for a slack of 0,0 % (it said 14 300 of 14 257 and "o 0,0 % víc")
    const ts = text(html(RC.split));
    ok('a týl split, 14 257 tanks: "6. útok potřebuje 14 257 z vašich 14 257 tanků … Stačí přesně", not "14 300" or "o 0,0 % víc"',
        ts.includes('Týl: 6. útok potřebuje 14 257 z vašich 14 257 tanků (1,2× jeho síly; rezerva 0,0 %). Stačí přesně: má-li o trochu víc jednotek nebo silnější obranu, ani všechny vaše nebudou 1,2× jeho síly')
        && !ts.includes('14 300 z vašich') && !ts.includes('o 0,0 % víc'), (ts.match(/Týl: \d+\. útok[^‖]*?rozvědky\./) || [''])[0]);
}

section('ninth round: the page waits at most ~1,5 s on any input');
{
    // large stocks of mechs and tanks (and jets): every type possible with every size, ~1,2 million plans, and the other
    // bank setting's search as many again (README: ~550-700 ms in node and Chrome, ~1 s before); the limit holds on a
    // loaded machine, where the second search is skipped (K.BUDGET_MS)
    const BIG = Object.assign({}, GHOST, { J: 28252, hisPct: 110, yourPct: 58, army: 600000, cutoff: 60,
        T: 24212, M: 218802, X: 80609, myJ: 280603, myM: 1027978, myT: 552419, bankAcross: false });
    const [R, t] = timed(() => P.planCombined(BIG));
    // (9.12: those 1,86 million units raise the army of 600 000 at the drop as entered, 1 190 502 plans; with the drop raised with the
    // army 1 221 330)
    ok(`large stocks (1 027 978 mechs, 552 419 tanks, 280 603 jets): ≤ 1 500 ms, measured again once if over (typically 550-700): ${t.toFixed(0)} ms, ${R.count} plans + ${R.countExtra}${R.bankSkip ? ' (second search skipped)' : ''}`,
        t <= LIMIT_MS && R.count > 1.15e6 && (R.countExtra > 1.15e6 || !!R.bankSkip) && R.plan.blocks.length === 3, planStr(R.plan));
    // the tests' page sandbox is a vm context, where every global was looked up through node's interceptor: 6-7 s a render
    const [Rv, tv] = timed(() => W.planCombined(BIG));
    ok(`…in the tests' page sandbox too (6-7 s before): ≤ 1 500 ms, ${tv.toFixed(0)} ms`, tv <= LIMIT_MS && Rv.count === R.count && planStr(Rv.plan) === planStr(R.plan));
    // the search makes no rows: every family's plan played again with its rows gives the search's XP and turns to the last digit
    const { c, s } = P.roundState(BIG);
    ok('…every family\'s plan, played again with rows, gives the search\'s XP and turns exactly', R.families.filter(f => f.plan && !f.plan.split && !f.plan.planner && !f.plan.same).every(f => {
        const r = P.replayRound(c, s, f.plan.blocks, true);
        return r.xp === f.plan.xp && r.turns === f.plan.turns;
    }) && R.families.filter(f => f.plan).length === 7);
    // the second search (the other setting of "Výroba během útoků jde do zásoby i pro další typ útoku") is skipped when the
    // whole plan would take more than K.BUDGET_MS, and one line says so; the round is the same, and the checkbox still
    // plans that setting
    const R0 = W.planCombined(ROUND), budget = W.K.BUDGET_MS;
    W.K.BUDGET_MS = 0;
    const Rs = W.planCombined(ROUND), ts = text(W.roundHtml(Rs, ROUND, false));
    W.K.BUDGET_MS = budget;
    ok('a slow plan: no second search, and one line says so', !!R0.bankAlt && !!Rs.bankSkip && !Rs.bankAlt && Rs.countExtra === 0
        && /Druhé nastavení zaškrtávátka „Výroba během útoků jde do zásoby i pro další typ útoku“ jsem tentokrát nezkoušel: hledání by stránku zdrželo o dalších ~[\d ]+ ms\. Plán s ním uvidíte, když zaškrtávátko přepnete\./.test(ts)
        && Rs.bankSkip.ms <= Rs.bankSkip.spent && !ts.includes('Kdyby výroba') && !ts.includes('s druhým nastavením zásoby výroby'), (ts.match(/Druhé nastavení[^.]*\.[^.]*\./) || [''])[0]);
    ok('…the round itself is the same (the second search reuses the first one\'s arrays only after it is done with them)', planStr(Rs.plan) === planStr(R0.plan)
        && Rs.run.xp === R0.run.xp && Rs.run.turns === R0.run.turns && Rs.count === R0.count && Rs.lambda === R0.lambda
        && Rs.families.every((f, k) => planStr(f.plan) === planStr(R0.families[k].plan) && (!f.plan || f.plan.net === R0.families[k].plan.net)));
    const Roff = W.planCombined(Object.assign({}, ROUND, { bankAcross: false }));
    ok('…and the checkbox plans that setting: the plan the second search shows', planStr(Roff.plan) === planStr(R0.bankAlt.plan) && Roff.run.xp === R0.bankAlt.run.xp);
    ok('K.BUDGET_MS: 1 200 ms (the page waits while it plans)', budget === 1200 && P.K.BUDGET_MS === 1200);
}
}

section('Nejvíc tahů na útok (11.12): the re-ready cut to the cap, the next attack at the readiness it reached');
{
    // the user's target #193 McDavko (spy report and Bonus tab, 11.12), 19 000 tanks, 70 000 mechs
    const MCD = { J: 158, B: 131, Z: 1105, land: 7724, S: 84.59, T: 16534, M: 65910, X: 309588, pd: 754659, hisPct: 206.1, w: 15.64, hisRank: 8,
        vlada: 'Diktatura', vlast: 6, fortified: true, po: false, rH0: 100, yourPct: 122.3, robo: true, strateg: true, genLevel: 9, pa: 1095000,
        yourRank: 12, mozek: true, line: true, war: 1.1, prod: 1150, army: 107147, drop: 5, dotace: 'from90', target: 98, r0: 100, margin: 1.2,
        cutoff: 80, myJ: 0, myM: 70000, myT: 19000 };
    const free = P.planCombined(MCD), cap = P.planCombined(Object.assign({}, MCD, { turnCap: 5 })), rows = cap.run.rows;
    ok('without the cap a noční takes more than 5 turns (its re-ready)', free.run.rows.some(r => r.type === 'N' && r.cost > 5), free.run.rows.map(r => r.type + r.cost).join(' '));
    ok('turnCap 5: no attack over 5 turns, unless rebuilding its losses takes longer', rows.every(r => r.cost <= 5 || r.byLoss), rows.map(r => r.type + r.cost).join(' '));
    ok('…a cut re-ready is marked, and the attack after it starts below the target', rows.some((r, k) => r.capped && rows[k + 1] && rows[k + 1].rBefore < 98 - 1e-9));
    const k = rows.findIndex((r, i) => r.capped && r.rBefore >= 98 && rows[i + 1] && rows[i + 1].type === r.type && rows[i + 1].rBefore < 98);
    ok('…and is that much weaker: your strength × its readiness ÷ 98', k >= 0 && Math.abs(rows[k + 1].Y / rows[k].Y - rows[k + 1].rBefore / 98) < 1e-9,
        k >= 0 ? `${rows[k + 1].Y / rows[k].Y} vs ${rows[k + 1].rBefore / 98}` : 'none');
    const same = (a, b) => a.run.xp === b.run.xp && a.run.turns === b.run.turns;
    ok('an empty field or a cap no attack reaches plans as before', same(P.planCombined(Object.assign({}, MCD, { turnCap: '' })), free)
        && same(P.planCombined(Object.assign({}, MCD, { turnCap: 200 })), free));
    // the nálet planner: the same cut, and the round's count of its raids is still its own
    const g = P.planRound(Object.assign({}, GHOST, { turnCap: 4, whole: true })), gr = g.rows;
    ok('nálet planner, turnCap 4: no raid over 4 turns unless loss-bound, cut ones marked, the next below 98 %',
        gr.every(r => r.cost <= 4 || r.byLoss) && gr.some((r, i) => r.capped && gr[i + 1] && gr[i + 1].rBefore < 98), gr.map(r => r.cost + '@' + Math.round(r.rBefore)).join(' '));
    const gk = gr.findIndex((r, i) => r.capped && gr[i + 1] && !gr[i + 1].econ && !r.econ && r.rBefore >= 98 && gr[i + 1].rBefore < 98);
    ok('…its next raid × readiness ÷ 98 as strong', gk >= 0 && Math.abs(gr[gk + 1].Y / gr[gk].Y - gr[gk + 1].rBefore / 98) < 1e-9);
    const R = P.planCombined(Object.assign({}, GHOST, { turnCap: 5 }));
    // the turns back to the target after the last attack count in every total (the user, 11.12: a 3-turn cap, 1 týl + 1 noční,
    // looked best at 1 076 XP per turn only because the noční's re-ready, from ~71 % to 98 %, was counted nowhere)
    const c3 = P.planCombined(Object.assign({}, MCD, { turnCap: 3 })), r3 = c3.run.rows, e3 = r3[r3.length - 1];
    const costs = r3.reduce((a, r) => a + r.cost, 0);
    ok('turnCap 3: the plan\'s total = its attacks\' turns + the re-ready after the last one, back to 98 %', e3.debt > 0 && e3.rEnd < 98
        && Math.abs(c3.run.turns - (costs + e3.debt)) < 1e-9 && e3.cumT === c3.run.turns, `${costs} + ${e3.debt} vs ${c3.run.turns}`);
    ok('…and an uncapped plan has none (every attack re-readies)', free.run.rows.every(r => r.debt === 0));
    const gs = g.rows;
    ok('…the nálet planner too: a raid\'s total = the costs so far + its debt', gs.every((r, i) => Math.abs(r.cumT - (gs.slice(0, i + 1).reduce((a, x) => a + x.cost, 0) + r.debt)) < 1e-9)
        && gs.some(r => r.debt > 0));
    ok('…and the round counts its raids as it does (one accounting, as without the cap)', R.np && R.np.own && R.np.same
        && Math.abs(R.np.own.xp - R.np.same.xp) < 1e-6 && R.np.own.turns === R.np.same.turns,
        R.np && R.np.own && R.np.same ? `${R.np.own.xp}/${R.np.own.turns} vs ${R.np.same.xp}/${R.np.same.turns}` : 'no np');
}

process.exit(done() ? 1 : 0);
