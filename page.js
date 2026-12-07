/* Page layout: the Bonus / Útoky / Poznatky tabs, and the nálet round planner
 * on the Poznatky tab.
 *
 * The planner plays a whole round of taktické nálety on one target: how many
 * jets to send in each raid, what he and you lose, the XP of each raid, and
 * the turns each raid costs (2 for the attack, then re-ready or refill). The
 * laws were fitted on #95's raids on .ghost, 30.11.–7.12.2026 (analyza/
 * README.md, "Nálety"):
 *   - a raid wins when your jets × your bonus beat (his jets + ½ bunkers) ×
 *     his bonus; every raid so far opened at 1.18–1.30× and won;
 *   - he loses 0.0574 × (your jets ÷ his jets)^0.83 of his jets, at most 16 %,
 *     whatever the bonuses (13 raids, ±3.2 %);
 *   - bunkers: 0.97 % of the jets you send, at most 4 % of his;
 *     bases: 5 % (Opevněné vojenské základny; 10 % without);
 *     spokojenost: 14 % of (spokojenost − 60);
 *   - you lose 0.208 × sent^0.72 × (his jets + ½ bunkers)^0.22 ×
 *     (his bonus ÷ yours)^1.2 (the 7 raids of 7.12 with a known send, ±2 %,
 *     both generals; the exponents from 34 raids of 30.11–6.12, ±5.6 %);
 *   - XP: the nálet preset "(4.12)" of the Útoky tab.
 *
 * Below it, planCombined plans a whole round of týl, noční tažení and nálet on
 * one target (one block per type, any order); its laws are listed there.
 */
(function (root) {
    'use strict';

    const M = {
        KILL_K: 0.0574, KILL_X: 0.83, KILL_CAP: 0.16,
        BUNK_K: 0.0097, BUNK_CAP: 0.04,
        BASES: 0.05, BASES_OPEN: 0.10, SPOK: 0.14, SPOK_FLOOR: 60,
        LOSS_C: 0.208, LOSS_N: 0.72, LOSS_J: 0.22, LOSS_R: 1.2,
        PR_JET: 3.5, PR_BUNKER: 3.5, PR_BASE: 5,
        XP_C: 0.36, XP_FLOOR: 150, XP_CAP: 18000, LINE_CUT: 0.05, MOZEK: 1.25,
        ROBO: 1.2,
        READY_FLOOR: 40, DOTACE: 2,
        // per level, help valky.htm 6.3.3; abilities multiply (6.3.2)
        GEN: { strateg: 0.05, nacionalista: 0.03, osvoboditel: 0.04 },
    };
    const CAP_RATIO = Math.pow(M.KILL_CAP / M.KILL_K, 1 / M.KILL_X);   // ≈ 3.44

    const num = v => (v === '' || v === null || v === undefined) ? NaN : Number(v);
    const pos = (v, d) => { const n = num(v); return n > 0 ? n : d; };
    /* A checkbox value; d when it was never given (older saved forms, tests). */
    const flag = (v, d) => v === undefined || v === null ? d
        : !(v === false || v === 'false' || v === 0 || v === '0' || v === '');
    /* The spokojenost part of his bonus (help 6.2.4: 0.5 % per point). */
    const spokF = s => 1 + Math.max(-0.5, Math.min(0.4, (s - 100) * 0.005));

    /* His jets lost when you send n jets against j of his. */
    function killed(n, j) {
        if (!(n > 0) || !(j > 0)) return 0;
        return j * Math.min(M.KILL_CAP, M.KILL_K * Math.pow(n / j, M.KILL_X));
    }

    /* The bases part of his bonus (help 6.2.4: 0–20 %). */
    const basesEffect = (z, land) => land > 0 ? 0.2 - 0.2 * Math.exp(-11 * z / land) : 0;

    /* The attack general's multiplier. Abilities multiply; Osvoboditel counts
     * only against a more prestigious country. */
    function generalMul(g, level, pa, pd) {
        const L = Number(level) || 0;
        let m = 1;
        if (g.strateg) m *= 1 + M.GEN.strateg * L;
        if (g.nacionalista) m *= 1 + M.GEN.nacionalista * L;
        if (g.osvoboditel && pd > pa) m *= 1 + M.GEN.osvoboditel * L;
        return m;
    }

    /* Readiness gained by one played turn (the user, 7.12; help 6.2.4 "1–6 %
     * per turn"): +1 at 90–99 %, +2 at 80–89 %, +3 at 70–79 %, +4 at 60–69 %
     * (the user expects these two), so +5 and +6 below; never under 40 %. */
    const readyGain = r => r >= 100 ? 0 : Math.max(1, Math.min(6, 10 - Math.floor(r / 10)));

    /* Turns from readiness r back to the target. Dotace adds +2 in a turn:
     * 'always', 'never', or 'from90' (the user's habit: play the turns below
     * 90 % on other things, subsidise only from 90 %, where passive is +1). */
    function reReady(r, target, dotace) {
        const goal = Math.min(100, target);
        let t = 0;
        while (r < goal && t < 200) {
            const dot = dotace === 'always' || (dotace !== 'never' && r >= 90);
            r = Math.min(100, r + readyGain(r) + (dot ? M.DOTACE : 0));
            t++;
        }
        return { turns: t, r };
    }

    /* The same in fractions of a turn, as the planner counts it: the last turn
     * counts only the part it needs, because what it gives beyond the target
     * carries to the next raid. Whole turns go 2, 3, 2, 3 … from raid to raid;
     * this is what they average to, so XP per turn doesn't jump with them. */
    function reReadyFrac(r, target, dotace) {
        const goal = Math.min(100, target);
        let t = 0;
        while (r < goal - 1e-9 && t < 200) {
            const dot = dotace === 'always' || (dotace !== 'never' && r >= 90);
            const step = readyGain(r) + (dot ? M.DOTACE : 0);
            if (r + step >= goal) { t += (goal - r) / step; r = goal; break; }
            r += step; t++;
        }
        return { turns: t, r };
    }

    /* The page's rank rule (attacks.js rankPenalty): −5 % per rank the
     * attacker leads beyond the first, from his rank 5, at most −20 %. */
    function rankPenalty(hu, hd) {
        const u = num(hu), d = num(hd);
        if (!Number.isFinite(u) || !Number.isFinite(d) || u < 5 || u - d < 2) return 0;
        return -Math.min(20, (u - d - 1) * 5);
    }

    /* XP of one nálet, as the preset "taktický nálet (4.12)" computes it.
     *   D, A   prestiž he lost / you lost;  pa, pd  your / his prestiž
     *   war    valka_xp (1, 1.1 first hour, 0.5 just declared, 1/3 no war)
     * The other types share the preset with their own c, floor and line cut
     * (p.c, p.floor, p.cut); a failed attack counts c × ¼ (p.failed). */
    function xpRaid(p) {
        if (!(p.pa > 0) || !(p.pd > 0)) return null;
        return xpCore(p.D, p.A, p.pa, p.pd, p.war, p.mozek, p.line, p.rankPen,
            p.c !== undefined ? p.c : M.XP_C, p.floor !== undefined ? p.floor : M.XP_FLOOR,
            p.cut !== undefined ? p.cut : M.LINE_CUT, p.failed);
    }
    function xpCore(Dr, A, pa, pd, war, mozek, line, rankPen, c, floor, cut, failed) {
        const D = Dr <= 2.5 * A ? Dr : 2.5 * A + 0.25 * (Dr - 2.5 * A);
        const lr = Math.log(pd / pa);
        const pp = Math.exp(0.8 * lr - 0.5 * lr * lr) * Math.pow(pa / 1e6, -1 / 3);
        const h = 1 + (rankPen || 0) / 100;
        let x = Math.max(floor, c * (war > 0 ? war : 1) * (failed ? 0.25 : 1) * (D + A / 3) * pp * h);
        if (mozek) x *= M.MOZEK;
        if (x > M.XP_CAP) x = M.XP_CAP + 0.5 * (x - M.XP_CAP);
        return x * Math.min(1, (1 - cut * (line ? 1 : 0)) / h);
    }

    /* A whole round. Returns null when his jets or either bonus is missing.
     * o (strings from the form are fine):
     *   J B Z land S pd hisPct w hisRank        the target (spy report)
     *   fortified    Opevněné vojenské základny: bases 5 % a raid (10 % when
     *                false; 5 % when not given)
     *   yourPct robo strateg nacionalista osvoboditel genLevel econFrom
     *   pa yourRank mozek line war               you
     *   prod army drop dotace target r0          production and readiness
     *   margin start mode raids cutoff           the plan
     *   sends                                    (tests) jets per raid, fixed
     *   whole    whole turns, as a real run is played (re-ready to the target,
     *            its excess kept; lost jets rebuilt in whole turns, leftover
     *            production kept). Without it, the same in fractions of a turn:
     *            what the whole turns average to, for choosing size and stop. */
    function planRound(o) {
        const J0 = num(o.J), hisPct = num(o.hisPct), yourPct = num(o.yourPct);
        if (!(J0 > 0) || !Number.isFinite(hisPct) || !Number.isFinite(yourPct)) return null;
        const H0 = 1 + hisPct / 100, base = (1 + yourPct / 100) * (o.robo ? M.ROBO : 1);
        if (!(H0 > 0) || !(base > 0)) return null;

        const land = pos(o.land, 0), w = Number.isFinite(num(o.w)) ? num(o.w) / 100 : 0.4;
        const S0 = Number.isFinite(num(o.S)) ? num(o.S) : null, Z0 = pos(o.Z, 0);
        const basesK = flag(o.fortified, true) ? M.BASES : M.BASES_OPEN;
        const hisAt = (z, s) => H0 * (1 + w + basesEffect(z, land)) / (1 + w + basesEffect(Z0, land))
            * (S0 === null ? 1 : spokF(s) / spokF(S0));
        const gens = { strateg: !!o.strateg, nacionalista: !!o.nacionalista, osvoboditel: !!o.osvoboditel };
        const econFrom = pos(o.econFrom, Infinity);
        const yoursAt = (i, pa, pd) => base * (i >= econFrom ? 1 : generalMul(gens, o.genLevel, pa, pd));

        const prod = pos(o.prod, 1150), army0 = pos(o.army, null);
        const drop = pos(o.drop, 4.5);
        const dotace = ['always', 'never'].includes(o.dotace) ? o.dotace : 'from90';
        const target = pos(o.target, 98), r0 = pos(o.r0, 100);
        const margin = pos(o.margin, 1.2), raids = Math.min(30, Math.round(pos(o.raids, 10)));
        const cutoff = pos(o.cutoff, 80) / 100, refill = o.mode !== 'ready';
        const war = pos(o.war, 1), rankPen = rankPenalty(o.yourRank, o.hisRank);
        const sends = Array.isArray(o.sends) ? o.sends : null;

        let J = J0, B = pos(o.B, 0), Z = Z0, S = S0 === null ? 100 : S0;
        let pa = pos(o.pa, null), pd = pos(o.pd, null);
        const need = (i) => {
            const H = hisAt(Z, S), Y = yoursAt(i, pa || 1, pd || 0);
            const unit = (J + B / 2) * H / Y, min = margin * unit, cap = CAP_RATIO * J;
            return { H, Y, unit, min, cap };
        };
        const first = need(1);
        const startIn = pos(o.start, null);
        const start = Math.max(startIn || 0, first.min);
        const want = n => Math.max(n.min, Math.min(start, n.cap));

        const whole = !!o.whole;
        let stock = start, army = army0, r = r0, bank = 0;
        let cumXp = 0, cumT = 0, cumPlayed = 0, cumLost = 0, cumKilled = 0;
        const rows = [];
        for (let i = 1; i <= raids && J >= 1; i++) {
            const n = need(i);
            const send = sends ? sends[i - 1] : Math.min(stock, want(n));
            if (!(send > 0)) break;
            const lj = killed(send, J);
            const lb = Math.min(M.BUNK_CAP * B, M.BUNK_K * send);
            const lz = basesK * Z;
            const la = M.LOSS_C * Math.pow(send, M.LOSS_N) * Math.pow(J + B / 2, M.LOSS_J) * Math.pow(n.H / n.Y, M.LOSS_R);
            const D = M.PR_JET * lj + M.PR_BUNKER * lb + M.PR_BASE * lz, A = M.PR_JET * la;
            const xp = xpRaid({ D, A, pa, pd, war, mozek: o.mozek, line: o.line, rankPen });
            const share = army > 0 ? send / army : null;
            const rAfter = share !== null ? Math.max(M.READY_FLOOR, r - drop * share * 10) : null;
            const rr = rAfter === null ? null : (whole ? reReady : reReadyFrac)(rAfter, target, dotace);
            const readyTurns = rr ? rr.turns : 5;
            const row = {
                i, J, B, Z, S, H: n.H, Y: n.Y, unit: n.unit, min: n.min, cap: n.cap, send,
                strength: send / n.unit, econ: i >= econFrom, lj, lb, lz, la, xp, share, rBefore: r, rAfter,
                readyTurns, atCap: send >= n.cap * 0.999, bank,
            };
            // his side after the raid
            J -= lj; B -= lb; Z -= lz; if (S > M.SPOK_FLOOR) S -= M.SPOK * (S - M.SPOK_FLOOR);
            if (pd) pd -= D;
            // turns until the next raid: 2 for the attack (production runs), then re-ready,
            // or longer when the jets for the next raid are not there yet
            const after = stock - la;
            const nx = need(i + 1);
            const needNext = sends ? (sends[i] || 0) : (refill ? want(nx) : nx.min);
            const fillTurns = Math.max(0, whole ? Math.ceil((needNext - after) / prod - 1e-9) : (needNext - after) / prod);
            const T = Math.max(2 + readyTurns, fillTurns);   // turns played until the next raid
            // What the raid costs: the attack and the re-ready, or the turns that
            // make the jets you lost, whichever is longer. Jets made beyond the
            // losses (a long re-ready, the part of a whole turn) count for the
            // next raid's losses. Played turns can be fewer (sending what is
            // left) - the missing jets are made later.
            const lossTurns = Math.max(0, (la - bank) / prod);
            const lossT = whole ? Math.ceil(lossTurns - 1e-9) : lossTurns;
            const cost = Math.max(2 + readyTurns, lossT);
            bank = Math.max(0, bank + prod * cost - la);
            stock = after + prod * T;
            if (army) army = army - la + prod * T;
            if (rr) {   // turns past the re-ready (waiting for jets) gain passively only
                r = rr.r;
                for (let left = T - 2 - readyTurns; left > 1e-9 && r < 100; left -= 1) {
                    r = Math.min(100, r + readyGain(r) * Math.min(1, left));
                }
            }
            if (pa) pa += M.PR_JET * (prod * T - la);
            cumXp += xp || 0; cumT += cost; cumPlayed += T; cumLost += la; cumKilled += lj;
            Object.assign(row, {
                fillTurns, T, cost, byLoss: lossT > 2 + readyTurns, stockAfter: stock,
                xpPerJet: xp !== null ? xp / la : null, xpPerTurn: xp !== null ? xp / cost : null,
                cumXp, cumT, cumPlayed, cumLost, cumKilled, cumRate: xp !== null ? cumXp / cumT : null,
            });
            rows.push(row);
        }
        // A turn is worth lambda XP (from planBest, the same for every size, or
        // cutoff × this plan's first 3 raids): stop where XP − lambda × turns peaks.
        const best = Math.max(0, ...rows.map(x => x.xpPerTurn || 0));
        const k3 = Math.min(3, rows.length);
        const lead = k3 && rows[k3 - 1].xp !== null ? rows[k3 - 1].cumXp / rows[k3 - 1].cumT : 0;
        const lambda = pos(o.lambda, cutoff * lead);
        const stop = stopAt(rows, lambda);
        return {
            rows, stop, best, lead, lambda, net: netAt(rows, stop, lambda),
            start, startShort: startIn !== null && startIn < first.min,
            first, CAP_RATIO, readinessKnown: army0 !== null,
            roboGenClash: !!o.robo && (gens.nacionalista || gens.osvoboditel),
        };
    }

    /* XP above what the turns would earn at lambda XP per turn, after k raids
     * (0 raids: 0). */
    const netAt = (rows, k, lambda) => k === 0 ? 0
        : rows[k - 1].xp !== null ? rows[k - 1].cumXp - lambda * rows[k - 1].cumT : null;

    /* The number of raids where XP − lambda × turns is highest: one raid more
     * would give less than lambda per turn (one weak raid between good ones is
     * kept when the next pays for it). 0 when not even the first raid does. */
    function stopAt(rows, lambda) {
        if (!rows.length || rows[0].xp === null || !(lambda > 0)) return rows.length;
        let k = 0;
        for (let j = 1; j <= rows.length; j++) if (netAt(rows, j, lambda) > netAt(rows, k, lambda)) k = j;
        return k;
    }

    /* Every send size from the safe minimum to his cap, each round stopped at
     * one bar: lambda = cutoff × the best XP per turn over the first 3 raids of
     * any size (one raid alone swings with the re-ready).
     * Then totals compare: more jets pay only if the extra XP comes at
     * lambda per turn or better. The best size wins, unless the form names a
     * start (then that plan, with the best size beside it). */
    function planBest(o) {
        const opt = Object.assign({}, o, { start: '', lambda: '' });
        const lo = planRound(opt);
        if (!lo || !lo.rows.length || lo.rows[0].xp === null) return lo && { plan: planRound(o), run: planRound(Object.assign({}, o, { whole: true })), sweep: [], bestIdx: -1, lambda: null };
        const unit = lo.first.unit, minR = lo.first.min / unit, capR = lo.first.cap / unit;
        const ratios = [minR];
        if (capR > minR) {
            const step = Math.max(0.05, (capR - minR) / 10);
            for (let x = minR + step; x < capR - 0.01; x += step) ratios.push(x);
            ratios.push(capR);
        }
        const sweep = ratios.map(x => planRound(Object.assign({}, opt, { start: x * unit })));
        const own = pos(o.start, null) !== null ? planRound(Object.assign({}, o, { lambda: '' })) : null;
        const all = own ? sweep.concat([own]) : sweep;
        const lambda = (pos(o.cutoff, 80) / 100) * Math.max(...all.map(p => p.lead));
        all.forEach(p => { p.lambda = lambda; p.stop = stopAt(p.rows, lambda); p.net = netAt(p.rows, p.stop, lambda); });
        let bestIdx = 0;
        sweep.forEach((p, k) => { if (p.net > sweep[bestIdx].net) bestIdx = k; });
        const plan = own || sweep[bestIdx];
        // the chosen plan as a real run: whole turns, stopped where the averages said
        const run = planRound(Object.assign({}, o, { start: plan.start, whole: true, lambda }));
        run.stop = Math.min(plan.stop, run.rows.length); run.net = netAt(run.rows, run.stop, lambda);
        return { plan, run, own: !!own, sweep, bestIdx, lambda };
    }

    /* ------------------------------------------------------ the combined round
     *
     * One target, three attack types, one block per type in any of the 6
     * orders: týl (tanks against tanks), noční tažení (mechs against mechs) and
     * taktický nálet (jets against jets + ½ bunkers). analyza/README.md "A
     * whole round" has the evidence; in short:
     *   - his strength = H100 × his readiness/100. H100 = 1 + his tactical
     *     defence (the calculator reads it at readiness 100), decayed by his
     *     bases and spokojenost as in planRound. Yours = (1 + bonus) × general
     *     × Robokracie 1.2 (noční and nálet only, not týl).
     *   - týl: wins when ρ = sent × yours ÷ (his tanks × his) ≥ 1 (#152 failed
     *     at 0.76 and 0.98); you lose 8 % of the tanks sent (confirmed); he
     *     loses κ × your loss × 100/his readiness, κ = 0.386 × yours ÷ H100 ×
     *     0.99^(k−1) (#152, ±3.2 % leaving one session out), at most half his
     *     tanks; a win lowers his readiness by min(9, ⌈0.30 (r − 68)⌉), never
     *     under 68 (confirmed 492/494); XP: preset týl, × 0.99^(k−1), a failure
     *     ¼ of c.
     *   - noční: u = H100 × r/100 × 1.1 (his rank ≥ 6) ÷ yours; intensity
     *     k = 0.031 (sent/u − his mechs) and your loss 0.091 × sent × u are
     *     ASSUMED forms fitted on #152; his losses soldiers min(8 %, 10k),
     *     tanks min(12 %, 3k), jets min(12 %, 4k), bases 6 % (fortified) or
     *     12 %, mechs 4 % (confirmed); XP: preset noční.
     *   - nálet: planRound's laws (bases 10 % when not fortified); your jets
     *     lost × (his readiness/100)^0.9 (one event, #152).
     *   - turns: as planRound, with readiness dropping by drop × 10 × sent ×
     *     weight ÷ army (jet 1, tank 1, mech 1/3 ASSUMED; the army grows by
     *     production minus losses, as in planRound) and one production pool
     *     rebuilding every unit (jets, mechs 1 600, tanks 862 per turn),
     *     banked in turns. Plans are chosen in whole turns, as played.
     *   - he plays no turns during the round (.ghost: none in 9 rounds).
     */
    const K = {
        MIN_SEND: 200,
        TYL: { LOSS: 0.08, CT: 0.386, DRIFT: 0.99, RHO: 1, CAP: 0.5, PR: 5, XP: { c: 0.32, floor: 150, cut: 0.15 } },
        DROP: { K: 0.30, CAP: 9, FLOOR: 68 },
        NOC: {
            H6: 1.1, KN: 0.031, CN: 0.091,
            SX: 0.08, WX: 10, ST: 0.12, WT: 3, SF: 0.12, WF: 4, SM: 0.04, SZ: 0.12,
            PR_X: 1, PR_T: 5, PR_J: 3.5, PR_Z: 5, PR_M: 2.7, XP: { c: 0.25, floor: 0, cut: 0.15 },
        },
        NAL: { RH_EXP: 0.9, XP: { c: M.XP_C, floor: M.XP_FLOOR, cut: M.LINE_CUT } },
        // the longest block of each type the search tries (spec 6: týl 10, noční 20, nálet 14)
        MAX: { T: 10, N: 20, A: 14 },
        // noční 'sat': the send at which his soldiers, tanks and jets lost reach
        // their caps, recomputed each raid (not a multiple of his mechs, so it
        // stays when he has almost none); the held multiples stop there too
        POL: { T: ['min', 'all'], N: [1.2, 1.5, 2, 3, 'sat', 'all'], A: [1.2, 1.4, 1.7, 2, 2.5] },
        MY_J: 80000, PROD_M: 1600, PROD_T: 862, W_MECH: 1 / 3, W_TANK: 1,
    };
    const TYPES = ['T', 'N', 'A'];
    const BIT = { T: 1, N: 2, A: 4 };
    const TIDX = { T: 0, N: 1, A: 2 };
    /* the families of plans, by the types they use, in the order the page lists them */
    const FAMS = [
        { key: 'A', bits: 4 }, { key: 'TA', bits: 5 }, { key: 'N', bits: 2 }, { key: 'TN', bits: 3 },
        { key: 'NA', bits: 6 }, { key: 'TNA', bits: 7 }, { key: 'T', bits: 1 },
    ];
    const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
    const nonNeg = (v, d) => { const n = num(v); return n >= 0 ? n : d; };
    const finite = v => Number.isFinite(num(v));

    /* The round's constants (c) and his and your state before the first raid
     * (s), from the merged values of both forms. null without both bonuses. */
    function roundState(o) {
        const hisPct = num(o.hisPct), yourPct = num(o.yourPct);
        if (!Number.isFinite(hisPct) || !Number.isFinite(yourPct)) return null;
        const H0 = 1 + hisPct / 100, base = 1 + yourPct / 100;
        if (!(H0 > 0) || !(base > 0)) return null;
        const land = pos(o.land, 0), w = Number.isFinite(num(o.w)) ? num(o.w) / 100 : 0.4;
        const S0 = Number.isFinite(num(o.S)) ? num(o.S) : null, Z0 = pos(o.Z, 0);
        const fortified = flag(o.fortified, true);
        const known = { J: finite(o.J) && num(o.J) >= 0, T: finite(o.T) && num(o.T) >= 0, M: finite(o.M) && num(o.M) >= 0, X: finite(o.X) && num(o.X) >= 0 };
        const c = {
            H0, land, w, Z0, S0, den: 1 + w + basesEffect(Z0, land), spok0: S0 === null ? 1 : spokF(S0),
            h6: num(o.hisRank) >= 6 ? K.NOC.H6 : 1, fortified,
            basesA: fortified ? M.BASES : M.BASES_OPEN, basesN: fortified ? K.NOC.SZ / 2 : K.NOC.SZ,
            base, baseR: base * (o.robo ? M.ROBO : 1),
            gens: { strateg: !!o.strateg, nacionalista: !!o.nacionalista, osvoboditel: !!o.osvoboditel },
            genLevel: o.genLevel, econFrom: pos(o.econFrom, Infinity),
            war: pos(o.war, 1), mozek: !!o.mozek, line: !!o.line, rankPen: rankPenalty(o.yourRank, o.hisRank),
            prod: pos(o.prod, 1150), prodM: pos(o.prodM, K.PROD_M), prodT: pos(o.prodT, K.PROD_T),
            army: pos(o.army, null), drop: pos(o.drop, 4.5),
            dotace: ['always', 'never'].includes(o.dotace) ? o.dotace : 'from90', target: pos(o.target, 98),
            wMech: nonNeg(o.wMech, K.W_MECH), wTank: nonNeg(o.wTank, K.W_TANK),
            // the turn limit in whole turns, as the round is played (at least 1: 0.5 is not "0 turns")
            margin: pos(o.margin, 1.2), cutoff: pos(o.cutoff, 80) / 100, maxTurns: Math.max(1, Math.floor(pos(o.maxTurns, Infinity))),
            myJ: o.myJ === undefined ? K.MY_J : pos(o.myJ, 0), myM: pos(o.myM, 0), myT: pos(o.myT, 0),
            known,
        };
        c.can = { T: known.T && c.myT > 0, N: known.M && known.X && c.myM > 0, A: known.J && c.myJ > 0 };
        c.have = { T: c.myT, N: c.myM, A: c.myJ };
        const s = {
            J: known.J ? num(o.J) : 0, B: pos(o.B, 0), Z: Z0, S: S0 === null ? 100 : S0,
            T: known.T ? num(o.T) : 0, M: known.M ? num(o.M) : 0, X: known.X ? num(o.X) : 0,
            rH: Math.min(100, pos(o.rH0, 100)), pd: pos(o.pd, 0), pa: pos(o.pa, 0),
            r: Math.min(100, pos(o.r0, 100)), army: c.army || 0,
            bank: 0, xp: 0, turns: 0, raids: 0, kT: 0, start: 0, held: 0,
            lostJ: 0, lostM: 0, lostT: 0, fails: 0,
        };
        return { c, s };
    }
    const cloneState = s => ({
        J: s.J, B: s.B, Z: s.Z, S: s.S, T: s.T, M: s.M, X: s.X, rH: s.rH, pd: s.pd, pa: s.pa,
        r: s.r, army: s.army, bank: s.bank, xp: s.xp, turns: s.turns, raids: s.raids, kT: s.kT, start: s.start, held: s.held,
        lostJ: s.lostJ, lostM: s.lostM, lostT: s.lostT, fails: s.fails,
    });

    /* His multiplier at readiness 100, at his current bases and spokojenost. */
    const hisH100 = (c, s) => c.H0 * (1 + c.w + basesEffect(s.Z, c.land)) / c.den
        * (c.S0 === null ? 1 : spokF(s.S) / c.spok0);
    /* Yours in this raid: Robokracie for noční and nálet, no attack general from econFrom. */
    const ourY = (c, s, type) => (type === 'T' ? c.base : c.baseR)
        * (s.raids + 1 >= c.econFrom ? 1 : generalMul(c.gens, c.genLevel, s.pa || 1, s.pd || 0));
    /* His readiness lost in one won týl: 100 → 91, 84, 79, 75, 72, 70, 69, 68. */
    const tylDrop = r => r <= K.DROP.FLOOR ? 0
        : Math.min(K.DROP.CAP, Math.ceil(K.DROP.K * (r - K.DROP.FLOOR) - 1e-9), r - K.DROP.FLOOR);
    const xpOf = (c, D, A, s, t, failed) => (s.pa > 0 && s.pd > 0)
        ? xpCore(D, A, s.pa, s.pd, c.war, c.mozek, c.line, c.rankPen, t.c, t.floor, t.cut, failed) : null;
    const isFixed = pol => pol !== null && typeof pol === 'object';

    /* The least you must send of a type now: the margin over his strength
     * (týl and noční at least 200). The raids below use the same numbers. */
    function minSend(c, s, type) {
        const H100 = hisH100(c, s), H = H100 * (s.rH / 100);
        if (type === 'T') return Math.max(K.MIN_SEND, c.margin * (s.T >= 1 ? s.T * H / ourY(c, s, 'T') : 0));
        if (type === 'N') return Math.max(K.MIN_SEND, c.margin * (s.M * (H * c.h6 / ourY(c, s, 'N'))));
        return c.margin * ((s.J + s.B / 2) * H / ourY(c, s, 'A'));
    }

    /* One týl. pol: 'min' (margin × his strength, recomputed every raid),
     * 'all' (every tank) or { send } (a given send, tests). Returns the raid
     * and moves s on; null when you have fewer tanks than the minimum. */
    function raidTyl(c, s, pol) {
        const H100 = hisH100(c, s), H = H100 * (s.rH / 100), Y = ourY(c, s, 'T');
        const unit = s.T >= 1 ? s.T * H / Y : 0, min = Math.max(K.MIN_SEND, c.margin * unit);
        const fixed = isFixed(pol);
        const send = fixed ? pol.send : pol === 'all' ? c.myT : min;
        if (!(send > 0) || (!fixed && !(c.myT >= min - 1e-6))) return null;
        // a send of exactly his strength (margin 1) comes out as ρ 0.9999999999999999
        const rho = s.T >= 1 ? send * Y / (s.T * H) : Infinity, ok = rho >= K.TYL.RHO - 1e-9;
        const k = s.kT + 1, dr = Math.pow(K.TYL.DRIFT, k - 1);
        const lost = K.TYL.LOSS * send;
        const kappa = K.TYL.CT * Y / H100 * dr;
        const kt = Math.min(K.TYL.CAP * s.T, kappa * lost * 100 / s.rH);
        const drop = ok ? tylDrop(s.rH) : 0;
        const D = K.TYL.PR * kt, A = K.TYL.PR * lost;
        const x = xpOf(c, D, A, s, K.TYL.XP, !ok);
        const row = {
            type: 'T', k, send, rho, ok, unit, min, his: s.T, rH: s.rH, H, H100, Y, kappa,
            kt, drop, lost, D, A, xp: x === null ? null : x * dr,
            i: 0, block: 0, rBefore: 0, rAfter: null, share: null, army: 0, readyTurns: 0, lossTurns: 0, cost: 0,
            byLoss: false, bank: 0, xpPerTurn: null, cumXp: 0, cumT: 0,   // set by raidTurns (one object shape)
        };
        s.T -= kt; s.rH -= drop; if (s.pd) s.pd -= D;
        s.kT = k; s.lostT += lost; if (!ok) s.fails++;
        return row;
    }

    /* The mechs at which his soldiers, tanks and jets lost all reach their caps
     * (8 %, 12 %, 12 % of what he has): a bigger noční kills no more of them. */
    const nocniSat = (s, u) => u * (s.M + Math.max(K.NOC.SX * s.X / K.NOC.WX, K.NOC.ST * s.T / K.NOC.WT,
        K.NOC.SF * s.J / K.NOC.WF) / K.NOC.KN);

    /* One noční tažení. pol: a multiple of his strength, fixed at the block's
     * first raid (first) and held, but never above his loss caps (more mechs
     * kill no more of his); 'sat' (up to his loss caps, recomputed each raid);
     * 'all' (every mech); or { send }. A multiple that asks for as many mechs
     * as you have is 'all', not a plan of its own; 'sat' is not (it is
     * recomputed, so it falls below your mechs later). */
    function raidNocni(c, s, pol, first) {
        const H100 = hisH100(c, s), H = H100 * (s.rH / 100), Y = ourY(c, s, 'N');
        const u = H * c.h6 / Y, unit = s.M * u, min = Math.max(K.MIN_SEND, c.margin * unit);
        const fixed = isFixed(pol), sat = nocniSat(s, u);
        if (first && !fixed) {
            const st = pol === 'all' ? c.myM : pol === 'sat' ? sat : pol * unit;
            if (typeof pol === 'number' && !(st < c.myM)) return null;
            s.held = st;
        }
        const size = pol === 'sat' ? sat : pol === 'all' ? s.held : Math.min(s.held, sat);
        const send = fixed ? pol.send : Math.min(c.myM, Math.max(min, size));
        if (!(send > 0) || (!fixed && send < min - 1e-6)) return null;
        const k = K.NOC.KN * Math.max(0, send / u - s.M);
        const kx = Math.min(K.NOC.SX * s.X, K.NOC.WX * k), kt = Math.min(K.NOC.ST * s.T, K.NOC.WT * k);
        const kf = Math.min(K.NOC.SF * s.J, K.NOC.WF * k), kz = c.basesN * s.Z, km = K.NOC.SM * s.M;
        const lost = K.NOC.CN * send * u;
        const D = K.NOC.PR_X * kx + K.NOC.PR_T * kt + K.NOC.PR_J * kf + K.NOC.PR_Z * kz + K.NOC.PR_M * km;
        const A = K.NOC.PR_M * lost;
        const row = {
            type: 'N', send, rho: unit > 0 ? send / unit : Infinity, ok: true, unit, min, u, sat, his: s.M, rH: s.rH,
            H, H100, Y, k, kx, kt, kf, kz, km, lost, D, A, xp: xpOf(c, D, A, s, K.NOC.XP, false),
            i: 0, block: 0, rBefore: 0, rAfter: null, share: null, army: 0, readyTurns: 0, lossTurns: 0, cost: 0,
            byLoss: false, bank: 0, xpPerTurn: null, cumXp: 0, cumT: 0,   // set by raidTurns (one object shape)
        };
        s.X -= kx; s.T -= kt; s.J -= kf; s.Z -= kz; s.M -= km; if (s.pd) s.pd -= D;
        s.lostM += lost;
        return row;
    }

    /* One nálet, by planRound's laws. pol: a multiple of his strength at the
     * block's first raid, 'cap' (his 16 % cap) or 'all' (every jet), held
     * while above the minimum and under his cap; or { send }. */
    function raidNalet(c, s, pol, first) {
        if (!(s.J >= 1)) return null;
        const H100 = hisH100(c, s), H = H100 * (s.rH / 100), Y = ourY(c, s, 'A');
        const unit = (s.J + s.B / 2) * H / Y, min = c.margin * unit, cap = CAP_RATIO * s.J;
        const fixed = isFixed(pol);
        if (first && !fixed) {
            const st = pol === 'all' ? c.myJ : pol === 'cap' ? cap : pol * unit;
            if (pol !== 'all' && !(st < c.myJ)) return null;
            s.start = st;
        }
        const send = fixed ? pol.send : Math.min(c.myJ, Math.max(min, Math.min(s.start, cap)));
        if (!(send > 0) || (!fixed && send < min - 1e-6)) return null;
        const lj = killed(send, s.J);
        const lb = Math.min(M.BUNK_CAP * s.B, M.BUNK_K * send);
        const lz = c.basesA * s.Z;
        const lost = M.LOSS_C * Math.pow(send, M.LOSS_N) * Math.pow(s.J + s.B / 2, M.LOSS_J)
            * Math.pow(H100 / Y, M.LOSS_R) * Math.pow(s.rH / 100, K.NAL.RH_EXP);
        const D = M.PR_JET * lj + M.PR_BUNKER * lb + M.PR_BASE * lz, A = M.PR_JET * lost;
        const row = {
            type: 'A', send, rho: send / unit, ok: true, unit, min, cap, his: s.J, hisB: s.B, rH: s.rH,
            H, H100, Y, lj, lb, lz, lost, D, A, xp: xpOf(c, D, A, s, K.NAL.XP, false), atCap: send >= cap * 0.999,
            i: 0, block: 0, rBefore: 0, rAfter: null, share: null, army: 0, readyTurns: 0, lossTurns: 0, cost: 0,
            byLoss: false, bank: 0, xpPerTurn: null, cumXp: 0, cumT: 0,   // set by raidTurns (one object shape)
        };
        s.J -= lj; s.B -= lb; s.Z -= lz; if (s.S > M.SPOK_FLOOR) s.S -= M.SPOK * (s.S - M.SPOK_FLOOR);
        if (s.pd) s.pd -= D;
        s.lostJ += lost;
        return row;
    }

    /* The turns a raid costs, as planRound counts them: 2 for the attack and
     * the re-ready to the target, or the turns that rebuild the units lost,
     * whichever is longer. One production pool makes every unit; turns made
     * beyond earlier losses are banked for later ones, of any type. Your army
     * grows by what the raid's turns make minus what it lost (planRound: the
     * share sent, and so the readiness drop, falls as it grows). whole: whole
     * turns, as a real run is played (the planner chooses in these);
     * otherwise fractions of a turn. Moves s on. */
    function raidTurns(c, s, row, whole) {
        const t = row.type;
        const weight = t === 'A' ? 1 : t === 'T' ? c.wTank : c.wMech;
        const prodU = t === 'A' ? c.prod : t === 'T' ? c.prodT : c.prodM;
        const army = s.army > 0 ? s.army : 0;
        let readyTurns = 5, share = null, rAfter = null, r = s.r;
        if (army) {
            share = row.send * weight / army;
            rAfter = Math.max(M.READY_FLOOR, s.r - c.drop * share * 10);
            const rr = (whole ? reReady : reReadyFrac)(rAfter, c.target, c.dotace);
            readyTurns = rr.turns; r = rr.r;
        }
        const lossTurns = row.lost / prodU;
        const lossT = whole ? Math.max(0, Math.ceil(lossTurns - s.bank - 1e-9)) : Math.max(0, lossTurns - s.bank);
        const cost = Math.max(2 + readyTurns, lossT);
        const bank = s.bank;
        s.bank = Math.max(0, s.bank + cost - lossTurns);
        if (army) {   // turns past the re-ready (rebuilding) gain readiness passively
            for (let left = cost - 2 - readyTurns; left > 1e-9 && r < 100; left -= 1) {
                r = Math.min(100, r + readyGain(r) * Math.min(1, left));
            }
            s.army = Math.max(1, army + prodU * cost - row.lost);
        }
        row.rBefore = s.r; s.r = r; row.army = army;
        if (s.pa) s.pa += t === 'A' ? M.PR_JET * (c.prod * cost - row.lost) : M.PR_JET * c.prod * cost - row.A;
        s.xp += row.xp || 0; s.turns += cost; s.raids++;
        row.i = s.raids; row.share = share; row.rAfter = rAfter; row.readyTurns = readyTurns;
        row.lossTurns = lossTurns; row.cost = cost; row.byLoss = lossT > 2 + readyTurns; row.bank = bank;
        row.xpPerTurn = row.xp !== null ? row.xp / cost : null; row.cumXp = s.xp; row.cumT = s.turns;
        return row;
    }

    /* One raid of a type and its turns; null when it is not possible. */
    function stepRound(c, s, type, pol, first, whole) {
        const row = type === 'T' ? raidTyl(c, s, pol) : type === 'N' ? raidNocni(c, s, pol, first) : raidNalet(c, s, pol, first);
        return row && raidTurns(c, s, row, whole);
    }

    /* A plan played from s0: blocks [{ type, pol, n }] in order. A block stops
     * early when its next raid is not possible. */
    function replayRound(c, s0, blocks, whole) {
        const s = cloneState(s0), rows = [];
        blocks.forEach((b, bi) => {
            for (let k = 0; k < b.n; k++) {
                const row = stepRound(c, s, b.type, b.pol, k === 0, whole);
                if (!row) break;
                row.block = bi; rows.push(row);
            }
        });
        return { rows, end: s, xp: s.xp, turns: s.turns, raids: s.raids, rate: s.turns > 0 ? s.xp / s.turns : 0 };
    }

    /* Every plan: blocks of distinct types, any order, every policy and every
     * length (1 … K.MAX). A block's raids depend only on the state it starts
     * from and its policy, so each block runs once from each state and every
     * prefix of it is a plan; the next block starts from a copy. All in whole
     * turns, as the round is played: plans past maxTurns are dropped (and their
     * longer versions). Also the least send of each type at every state a
     * block of it could start from. */
    /* The plans found: XP, turns, raids, family and code in typed arrays (a
     * search can find a million). */
    function planStore() {
        const P = { n: 0, size: 1 << 12 };
        const KEYS = ['xp', 't', 'raids', 'fam', 'code'];
        KEYS.forEach(k => { P[k] = new (k === 'raids' || k === 'fam' ? Uint8Array : Float64Array)(P.size); });
        P.push = (xp, t, raids, fam, code) => {
            if (P.n === P.size) {
                P.size *= 2;
                KEYS.forEach(k => { const a = new P[k].constructor(P.size); a.set(P[k]); P[k] = a; });
            }
            const i = P.n++;
            P.xp[i] = xp; P.t[i] = t; P.raids[i] = raids; P.fam[i] = fam; P.code[i] = code;
            return i;
        };
        return P;
    }

    const lowTable = () => Array.from({ length: 8 }, () => ({ T: Infinity, N: Infinity, A: Infinity }));
    function searchRound(c, s0, pols) {
        const P = planStore();
        const low = { T: Infinity, N: Infinity, A: Infinity };
        // lowIn[fam][t]: the least send of t at the states reached after the types of fam only
        const lowIn = lowTable();
        const used = { T: false, N: false, A: false };
        let all = 0;
        TYPES.forEach(t => { if (c.can[t]) all |= BIT[t]; });
        const grow = (from, fam, code, mult) => {
            for (const t of TYPES) {
                if (fam & BIT[t]) continue;
                const need = minSend(c, from, t);
                if (need < low[t]) low[t] = need;
                if (need < lowIn[fam][t]) lowIn[fam][t] = need;
                if (!c.can[t] || !(c.have[t] >= need - 1e-6) || (t === 'A' && !(from.J >= 1))) continue;
                const f2 = fam | BIT[t], last = f2 === all, list = pols[t];
                // sizes that send the same in every raid are one plan: nálet starts
                // the same below his cap, noční multiples the same (he has no mechs)
                const seen = [];
                let unit = 0, cap = 0;
                if (t === 'A') {
                    unit = (from.J + from.B / 2) * hisH100(c, from) * (from.rH / 100) / ourY(c, from, 'A');
                    cap = CAP_RATIO * from.J;
                } else if (t === 'N') {
                    unit = from.M * hisH100(c, from) * (from.rH / 100) * c.h6 / ourY(c, from, 'N');
                }
                for (let pi = 0; pi < list.length; pi++) {
                    const pol = list[pi];
                    if (t === 'A' || (t === 'N' && typeof pol === 'number')) {
                        const st = pol === 'all' ? c.have[t] : pol === 'cap' ? cap : pol * unit;
                        if (pol !== 'all' && !(st < c.have[t])) continue;
                        const eff = t === 'A' ? Math.min(st, cap) : st;
                        if (seen.some(e => Math.abs(e - eff) <= 1e-9 * eff)) continue;
                        seen.push(eff);
                    }
                    const s = cloneState(from);
                    for (let n = 1; n <= K.MAX[t]; n++) {
                        if (!stepRound(c, s, t, pol, n === 1, true)) break;
                        if (s.turns > c.maxTurns + 1e-9) break;
                        used[t] = true;
                        const cd = code + mult * ((TIDX[t] + 1) * 512 + pi * 32 + n);
                        P.push(s.xp, s.turns, s.raids, f2, cd);
                        if (!last) grow(s, f2, cd, mult * 2048);
                    }
                }
            }
        };
        grow(s0, 0, 0, 1);
        return { P, low, lowIn, used };
    }
    const decodePlan = (code, pols) => {
        const blocks = [];
        for (let v = code; v > 0; v = Math.floor(v / 2048)) {
            const b = v % 2048, type = TYPES[(b >> 9) - 1], pi = (b >> 5) & 15;
            blocks.push({ type, pi, pol: pols[type][pi], n: b & 31 });
        }
        return blocks;
    };

    /* The nálet alone as the nálet planner (planBest) plans it: its run, up to
     * its stop, so both planners show the same raids, XP and turns. why when
     * the round cannot use it: 'rH' (the nálet planner has no readiness of
     * his), 'myJ' (it sends more jets than you have), 'zero' (not even its
     * first raid pays), 'turns' (only the first k raids fit the turn limit;
     * plan then has those). planCombined then keeps it only while it nets
     * within a near-tie of the best nálet-only plan in whole turns, or no
     * nálet-only plan pays (pinned). */
    function naletPlan(c, s0, nb, ratio, pols) {
        if (!nb || ratio === null || !nb.run || !nb.run.rows.length || nb.run.rows[0].xp === null) return null;
        const n = nb.run.stop, rows = nb.run.rows.slice(0, n);
        const out = { n, maxSend: Math.max(nb.run.rows[0].send, ...rows.map(r => r.send)), plan: null, why: null };
        if (s0.rH < 100 - 1e-9) { out.why = 'rH'; return out; }
        if (out.maxSend > c.myJ + 1e-6) { out.why = 'myJ'; return out; }
        if (n === 0) { out.why = 'zero'; return out; }
        let k = n;
        while (k > 0 && rows[k - 1].cumT > c.maxTurns + 1e-9) k--;
        if (k < n) out.why = 'turns';
        if (k > 0) {
            // planRound's rows as the round's (his readiness stays 100 % without a týl)
            const rr = rows.slice(0, k).map(r => ({
                type: 'A', i: r.i, block: 0, send: r.send, rho: r.strength, ok: true, unit: r.unit, min: r.min, cap: r.cap,
                his: r.J, hisB: r.B, rH: 100, H: r.H, Y: r.Y, lj: r.lj, lb: r.lb, lz: r.lz, lost: r.la, D: null, A: null,
                xp: r.xp, atCap: r.atCap, rBefore: r.rBefore, rAfter: r.rAfter, share: r.share,
                army: r.share > 0 ? r.send / r.share : 0, readyTurns: r.readyTurns, lossTurns: r.la / c.prod, cost: r.cost,
                byLoss: r.byLoss, bank: r.bank / c.prod, xpPerTurn: r.xpPerTurn, cumXp: r.cumXp, cumT: r.cumT,
            }));
            const last = rr[k - 1];
            out.plan = { pi: pols.A.indexOf(ratio), n: k, xp: last.cumXp, turns: last.cumT,
                run: { rows: rr, xp: last.cumXp, turns: last.cumT, raids: k, rate: last.cumXp / last.cumT } };
        }
        return out;
    }

    /* A whole round on one target: which types, in what order, how many raids
     * of each and how big, for the most XP above the bar.
     * o: the merged values of the nálet form (target, you, readiness, margin,
     * cutoff) and the round form: T M X rH0 (his tanks, mechs, soldiers,
     * readiness), myJ myM myT (yours; empty mechs or tanks = that type is not
     * planned), prodM prodT wMech wTank, maxTurns. Strings are fine.
     * Everything in whole turns, as the round is played: lambda = cutoff × the
     * best XP per turn of any plan with ≥ 3 raids (of any plan when none has
     * 3), net = XP − lambda × turns, the highest net over all plans wins
     * (within a tenth of a turn's worth, the fewest turns); when no plan pays,
     * the plan with the most XP per turn is shown. The nálet planner's run
     * (naletPlan) is one more nálet-only plan, and the nálet alone is that run
     * while it nets within that tenth of the best nálet-only plan of the search
     * or none of them pays (pinned); when only nálet is possible, the bar is
     * the nálet planner's too.
     * Families: the best plan for every set of types used; the winner's family
     * shows the winner. Also how flat the top is (band), what the last block's
     * next raids would give (more), and the blocks whose least send is close
     * to your stock (tight). Returns null without both bonuses. */
    function planCombined(o) {
        const t0 = now();
        const st = roundState(o);
        if (!st) return null;
        const { c, s: s0 } = st;
        const noXp = !(s0.pa > 0 && s0.pd > 0);
        // the nálet planner's plan for the same inputs: its size is one of the starts
        const nb = c.can.A && !noXp ? planBest(o) : null;
        let naletRatio = null;
        {
            const f = nb && nb.plan && nb.plan.first;
            if (f && f.unit > 0 && nb.plan.start > 0) naletRatio = nb.plan.start / f.unit;
        }
        const ratios = K.POL.A.filter(x => naletRatio === null || Math.abs(x - naletRatio) >= 1e-9);
        if (naletRatio !== null) ratios.push(naletRatio);
        ratios.sort((a, b) => a - b);
        const pols = { T: K.POL.T.slice(), N: K.POL.N.slice(), A: ['cap'].concat(ratios, ['all']) };

        const { P, low, lowIn, used } = noXp ? { P: planStore(), low: { T: Infinity, N: Infinity, A: Infinity }, lowIn: lowTable(), used: {} }
            : searchRound(c, s0, pols);
        const count = P.n;
        // the nálet planner's run: one more nálet-only plan
        const pin = noXp ? null : naletPlan(c, s0, nb, naletRatio, pols);
        const pinIdx = pin && pin.plan
            ? P.push(pin.plan.xp, pin.plan.turns, pin.plan.n, BIT.A, (TIDX.A + 1) * 512 + pin.plan.pi * 32 + pin.plan.n) : -1;
        let rate3 = 0, rateAny = 0, rateA3 = 0, others = false;
        for (let i = 0; i < P.n; i++) {
            const r = P.xp[i] / P.t[i];
            if (r > rateAny) rateAny = r;
            if (P.raids[i] >= 3 && r > rate3) rate3 = r;
            if (P.fam[i] === BIT.A) { if (P.raids[i] >= 3 && r > rateA3) rateA3 = r; } else others = true;
        }
        let lambda = c.cutoff * (rate3 || rateAny), barOf = 'round';
        // only nálet: the nálet planner's bar too, where its plan applies (his
        // readiness 100 %, enough jets), even when not one of its raids pays
        if (!others && pin && pin.why !== 'rH' && pin.why !== 'myJ' && nb.lambda > 0) { lambda = nb.lambda; barOf = 'nalet'; }
        const netOf = i => P.xp[i] - lambda * P.t[i];
        const tol = 0.1 * lambda;
        const top = new Array(8).fill(-Infinity);
        let topNet = -Infinity;
        for (let i = 0; i < P.n; i++) {
            const net = netOf(i);
            if (net > top[P.fam[i]]) top[P.fam[i]] = net;
            if (net > topNet) topNet = net;
        }
        // the nálet alone is the nálet planner's run unless a nálet-only plan of
        // the search pays and nets more than tol above it in whole turns (that
        // planner chooses in fractions of a turn); pinned, it stands in for
        // every other nálet-only plan
        const pinned = pinIdx >= 0 && (!(top[BIT.A] > 0) || netOf(pinIdx) >= top[BIT.A] - tol);
        if (pin) Object.assign(pin, { pinned, xp: pinIdx >= 0 ? P.xp[pinIdx] : 0, turns: pinIdx >= 0 ? P.t[pinIdx] : 0, net: pinIdx >= 0 ? netOf(pinIdx) : 0 });
        const live = i => !pinned || P.fam[i] !== BIT.A || i === pinIdx;
        // within tol of the top (and above 0 when the top is), the fewest turns
        // (equal turns: the higher net). One pass over all plans, so the winner
        // is within tol of the very best plan.
        const near = (net, best) => net >= best - tol && (best <= 0 || net > 0);
        const fewer = (i, j) => j < 0 || P.t[i] < P.t[j] - 1e-9 || (Math.abs(P.t[i] - P.t[j]) <= 1e-9 && netOf(i) > netOf(j));
        const pick = new Array(8).fill(-1);
        let best = -1;
        for (let i = 0; i < P.n; i++) {
            if (!live(i)) continue;
            const f = P.fam[i], net = netOf(i);
            if (near(net, top[f]) && fewer(i, pick[f])) pick[f] = i;
            if (topNet > 0 && near(net, topNet) && fewer(i, best)) best = i;
        }
        if (!(topNet > 0)) {
            // nothing pays: the most XP per turn (of the plans with ≥ 3 raids, when there are)
            let rb = -Infinity;
            for (let i = 0; i < P.n; i++) {
                if (!live(i) || (rate3 > 0 && P.raids[i] < 3)) continue;
                const r = P.xp[i] / P.t[i];
                if (r > rb + 1e-9 || (r > rb - 1e-9 && fewer(i, best))) { rb = r; best = i; }
            }
        }
        if (pinned) pick[BIT.A] = pinIdx;
        if (best >= 0) pick[P.fam[best]] = best;
        const planAt = i => {
            const blocks = decodePlan(P.code[i], pols);
            const fam = P.fam[i], planner = i === pinIdx;
            return {
                blocks, fam, key: FAMS.find(f => f.bits === fam).key, xp: P.xp[i], turns: P.t[i], raids: P.raids[i],
                rate: P.xp[i] / P.t[i], net: netOf(i), planner,
                // blocks as long as the search tries: a longer one might pay more
                atMax: planner ? [] : blocks.filter(b => b.n >= K.MAX[b.type]).map(b => b.type),
            };
        };
        const families = FAMS.map(f => ({ key: f.key, bits: f.bits, plan: pick[f.bits] >= 0 ? planAt(pick[f.bits]) : null }));
        const plan = best >= 0 ? families.find(f => f.bits === P.fam[best]).plan : null;
        const runOf = p => {
            if (!p) return null;
            const r = p.planner ? Object.assign({}, pin.plan.run) : replayRound(c, s0, p.blocks, true);
            r.net = r.xp - lambda * r.turns;
            return r;
        };
        const run = runOf(plan);
        const naletFam = families[0].plan;
        const nalet = naletFam ? { plan: naletFam, run: plan === naletFam ? run : runOf(naletFam), rate3: rateA3 } : null;

        // how flat the top is: the other plans within 2 % of the best net (at least tol, pct false)
        let band = null;
        if (plan && plan.net > 0) {
            const lim = topNet - Math.max(tol, 0.02 * topNet), order = plan.blocks.map(b => b.type).join('');
            band = { count: 0, turns: [plan.turns, plan.turns], xp: [plan.xp, plan.xp], order, n: {}, pct: 0.02 * topNet >= tol };
            const span = (r, v) => { r[0] = Math.min(r[0], v); r[1] = Math.max(r[1], v); };
            plan.blocks.forEach(b => { band.n[b.type] = [b.n, b.n]; });
            for (let i = 0; i < P.n; i++) {
                if (i === best || !live(i) || netOf(i) < lim) continue;
                band.count++; span(band.turns, P.t[i]); span(band.xp, P.xp[i]);
                const blocks = decodePlan(P.code[i], pols);
                if (blocks.map(b => b.type).join('') === order) blocks.forEach(b => span(band.n[b.type], b.n));
            }
        }
        // the "keep going" alternative: the next raids of the plan's last block, up to its longest
        let more = null;
        if (plan && run && run.rows.length) {
            const lb = plan.blocks[plan.blocks.length - 1];
            let extra = [];
            if (plan.planner) extra = nb.run.rows.slice(plan.raids);
            else if (lb.n < K.MAX[lb.type]) {
                const ext = replayRound(c, s0, plan.blocks.slice(0, -1).concat([Object.assign({}, lb, { n: K.MAX[lb.type] })]), true);
                extra = ext.rows.slice(run.rows.length);
            }
            extra = extra.filter(r => r.cumT <= c.maxTurns + 1e-9 && r.xp !== null);
            if (extra.length) {
                const xp = extra.reduce((a, r) => a + r.xp, 0), turns = extra.reduce((a, r) => a + r.cost, 0);
                more = { type: lb.type, k: extra.length, xp, turns, rate: xp / turns, next: extra[0].xp / extra[0].cost };
            }
        }
        // blocks whose least send (margin × his strength) comes within 3 % of
        // your stock: a few % more of his units or bonus and even all of yours
        // are below the margin
        const tight = [];
        if (plan && run) plan.blocks.forEach((b, bi) => {
            let w = null;
            run.rows.forEach(r => {
                const q = r.block === bi && c.have[r.type] > 0 ? r.min / c.have[r.type] : 0;
                if (q >= 0.97 && (!w || q > w.q)) w = { q, i: r.i, min: r.min };
            });
            if (w) tight.push(Object.assign({ type: b.type, have: c.have[b.type] }, w));
        });

        // what each type needs, and why it is not in any plan
        const at68 = Object.assign(cloneState(s0), { rH: Math.min(s0.rH, K.DROP.FLOOR) });
        const types = {};
        TYPES.forEach(t => {
            const need0 = minSend(c, s0, t);
            const info = {
                can: c.can[t], have: c.have[t], need0, low: Math.min(low[t], need0), used: !!used[t] || (t === 'A' && pinIdx >= 0),
                need68: t === 'N' && s0.rH > K.DROP.FLOOR ? minSend(c, at68, t) : null, why: null,
                // noční: týls (which take his readiness to 68 %) are possible
                tylOK: t === 'N' && !!types.T && (types.T.used || (c.can.T && c.have.T >= types.T.low - 1e-6)),
            };
            if (noXp) info.why = 'xp';
            else if (t === 'T' && !c.known.T) info.why = 'his';
            else if (t === 'N' && !c.known.M) info.why = 'his';
            else if (t === 'N' && !c.known.X) info.why = 'hisX';
            else if (t === 'A' && !c.known.J) info.why = 'his';
            else if (t === 'A' && !(s0.J >= 1)) info.why = 'empty';
            else if (!(c.have[t] > 0)) info.why = 'mine';
            else if (!info.used) {
                // enough for a state the search reached, for his start, or (noční,
                // týls possible) for his 68 %: only the turn limit stops it
                const enough = c.have[t] >= info.low - 1e-6 || c.have[t] >= need0 - 1e-6
                    || (info.tylOK && info.need68 !== null && c.have[t] >= info.need68 - 1e-6);
                info.why = enough ? 'turns' : 'need';
            }
            types[t] = info;
        });
        // a family without a plan: the types that are out altogether; else the
        // ones short at his start that stay short after this family's other
        // types (within the turn limit); else the turn limit
        families.forEach(f => {
            if (f.plan) return;
            const mine = TYPES.filter(t => f.bits & BIT[t]);
            const out = mine.filter(t => types[t].why);
            if (out.length) { f.why = out.map(t => ({ type: t, why: types[t].why })); return; }
            // (after: the family's other types that were played before it at all)
            const short = mine.filter(t => !(c.have[t] >= types[t].need0 - 1e-6)).map(t => {
                let lo = Infinity, after = 0;
                for (let p = 0; p < 8; p++) {
                    if ((p & f.bits) !== p || (p & BIT[t]) || !(lowIn[p][t] < Infinity)) continue;
                    lo = Math.min(lo, lowIn[p][t]); after |= p;
                }
                return { type: t, why: c.have[t] >= lo - 1e-6 ? 'start' : 'short', low: lo, after };
            });
            const stuck = short.filter(x => x.why === 'short');
            f.why = stuck.length ? stuck
                : c.maxTurns < Infinity ? [{ why: 'turns' }]
                    : short.length ? short : [{ why: 'together' }];
        });
        return {
            c, s0, pols, lambda, barOf, rate3: rate3 || rateAny, bar3: rate3 > 0, count, plan, run, nalet, families, types, naletRatio, noXp,
            topNet, tol, pin, nb, band, more, tight, ms: now() - t0,
        };
    }

    const api = {
        planRound, planBest, stopAt, xpRaid, killed, generalMul, rankPenalty, basesEffect, readyGain, reReady, reReadyFrac, CAP_RATIO, M,
        planCombined, roundState, cloneState, raidTyl, raidNocni, raidNalet, raidTurns, stepRound, replayRound, minSend, hisH100, ourY, tylDrop, K,
    };
    if (typeof module === 'object' && module.exports) module.exports = api;
    root.WGPage = api;
    if (typeof document === 'undefined') return;

    /* ------------------------------------------------------------- tabs */

    const TAB_KEY = 'wgbonus.tab';

    function initTabs() {
        const tabs = Array.from(document.querySelectorAll('.page-tab'));
        if (!tabs.length) return;
        const names = tabs.map(t => t.dataset.tab);
        const show = (name, remember) => {
            tabs.forEach(t => {
                const on = t.dataset.tab === name;
                t.classList.toggle('active', on);
                t.setAttribute('aria-selected', on ? 'true' : 'false');
                const panel = document.getElementById('tab-' + t.dataset.tab);
                if (panel) panel.hidden = !on;
            });
            if (!remember) return;
            try { localStorage.setItem(TAB_KEY, name); } catch (e) { /* private mode */ }
            try { history.replaceState(null, '', '#' + name); } catch (e) { /* file:// */ }
        };
        let start = (location.hash || '').slice(1);
        if (!names.includes(start)) {
            try { start = localStorage.getItem(TAB_KEY) || ''; } catch (e) { start = ''; }
        }
        if (!names.includes(start)) start = names[0];
        tabs.forEach(t => t.addEventListener('click', () => show(t.dataset.tab, true)));
        show(start, false);
    }

    /* ---------------------------------------------------------- planner */

    const PLAN_KEY = 'wgbonus.planNalet';
    const cz = (v, d = 0) => Number.isFinite(v)
        ? v.toLocaleString('cs-CZ', { minimumFractionDigits: d, maximumFractionDigits: d }) : '–';
    const czPct = v => (v >= 0 ? '+' : '') + cz(v) + ' %';
    const tahu = n => { const a = Math.abs(n); return a === 1 ? 'tah' : (a >= 2 && a <= 4 ? 'tahy' : 'tahů'); };
    /* "1 793 414", "+465,2%", "16177 km2" -> number */
    const readNum = text => {
        let t = String(text || '').replace(/[\s  ]/g, '');
        t = t.includes('.') ? t.replace(/,/g, '') : t.replace(',', '.');
        const m = t.match(/^[+-]?\d+(?:\.\d+)?/);
        return m ? Number(m[0]) : NaN;
    };

    /* What the Bonus tab knows about the target, once a spy report is pasted.
     * Its tactical defence includes its Připravenost field; the planners read
     * his defence at readiness 100 (hisPct) and his readiness apart (rH0), so
     * the defence is divided by that readiness and the readiness goes to rH0. */
    function fromBonusTab() {
        const txt = id => { const e = document.getElementById(id); return e ? e.textContent : ''; };
        const val = id => { const e = document.getElementById(id); return e ? e.value : ''; };
        const out = {
            J: readNum(txt('Stíhačky')), B: readNum(txt('Bunkry')),
            Z: readNum(val('input-vojenskeZakladny') || txt('Vojenské_základny')),
            land: readNum(txt('Rozloha')), S: readNum(val('input-spokojenost') || txt('Spokojenost')),
            w: readNum(val('input-silaZbraniEffect')), hisPct: readNum(txt('tacticalDefenseBonus')),
            pd: readNum(txt('spyPrestiz')),
            T: readNum(txt('Tanky')), M: readNum(txt('Mechové')), X: readNum(txt('Vojáci')),
            rH0: readNum(val('input-pripravenost')),
        };
        if (!(out.rH0 > 0)) delete out.rH0;
        else {
            out.rH0 = Math.min(100, out.rH0);
            if (Number.isFinite(out.hisPct)) out.hisPct = ((1 + out.hisPct / 100) * 100 / out.rH0 - 1) * 100;
        }
        Object.keys(out).forEach(k => { if (!Number.isFinite(out[k])) delete out[k]; });
        return out;
    }

    /* A form's named fields: read them, and keep them in localStorage. */
    function formStore(form, key) {
        const fields = Array.from(form.elements).filter(e => e.name);
        const read = () => {
            const v = {};
            fields.forEach(e => { v[e.name] = e.type === 'checkbox' ? e.checked : e.value; });
            return v;
        };
        try {
            const saved = JSON.parse(localStorage.getItem(key) || '{}');
            fields.forEach(e => {
                if (!(e.name in saved)) return;
                if (e.type === 'checkbox') e.checked = !!saved[e.name]; else e.value = saved[e.name];
            });
        } catch (e) { /* ignore */ }
        const save = v => { try { localStorage.setItem(key, JSON.stringify(v || read())); } catch (e) { /* ignore */ } };
        return { form, read, save };
    }

    function initPlanner() {
        const form = document.getElementById('planForm');
        const out = document.getElementById('planOut');
        if (!form || !out) return;
        const store = formStore(form, PLAN_KEY), read = store.read;

        const render = () => {
            const v = read();
            store.save(v);
            const b = planBest(v), p = b && b.run;
            if (!p || !p.rows.length) {
                out.innerHTML = '<p class="nalet-warn">Vyplňte jeho stíhačky, jeho bonus a váš bonus.</p>';
                return;
            }
            const rows = p.rows, s = rows[p.stop - 1], hasXp = rows[0].xp !== null;
            const notes = [];
            if (p.startShort) notes.push(`Začátek ${cz(num(v.start))} je pod bezpečným minimem; plán počítá s ${cz(p.start)}.`);
            if (p.roboGenClash) notes.push('Robokracie nemůže mít Nacionalistu ani Osvoboditele (nápověda 6.3).');
            if (!p.readinessKnown) notes.push('Bez velikosti armády počítám dopřipravení vždy 5 tahů.');
            if (!hasXp) notes.push('Bez obou prestiží nespočítám XP.');
            const size = q => `<strong>${cz(q.start)}</strong> stíhaček (${cz(q.start / q.first.unit, 2)}× jeho síly)`;
            const top = b.sweep[b.bestIdx];
            const choice = !hasXp || !top
                ? `Začněte s ${size(p)}. `
                : b.own
                    ? `Plán pro váš začátek ${size(p)}. ` + (top.net > b.plan.net + 0.5
                        ? `Nejvíc by vyneslo posílat ${size(top)}: o ${cz(top.net - b.plan.net)} XP víc nad laťkou. `
                        : 'Žádná jiná velikost nevynese víc. ')
                    : `Nejvíc vynese posílat ${size(p)}; bezpečné minimum je ${cz(p.first.min)}, jeho strop ${cz(p.first.cap)}. `;
            const bar = `laťka ${cz(p.lambda)} XP za tah = ${cz(pos(v.cutoff, 80))} % z prvních 3 útoků nejlepší velikosti`;
            const verdict = choice + (!hasXp ? ''
                : p.stop === 0
                    ? `S touto velikostí nedá ani první útok laťku (${bar}); nevyplatí se.`
                    : `Skončete po <strong>${p.stop}. útoku</strong>: ~<strong>${cz(s.cumXp)} XP</strong>, `
                      + `ztratíte ~${cz(s.cumLost)} stíhaček, ${cz(s.cumT)} tahů, `
                      + `<strong>${cz(s.cumRate)} XP za tah</strong>`
                      + (p.stop < rows.length ? `; další útok by dal méně než laťku (${bar}).` : '.'));
            const head = ['Útok', 'Jeho stíhačky / bunkry', 'Jeho bonus', 'Pošlete', 'Podíl armády → připravenost',
                'Zničíte stíhaček', 'Ztratíte stíhaček', 'XP', 'XP na ztracenou stíhačku', 'Tahy',
                'XP za tah', 'Celkem XP', 'Celkem tahů', 'Průměr XP za tah'];
            const body = rows.map((r, k) => {
                const late = k >= p.stop;
                const sendNote = [r.econ ? 'bez útočného generála' : '',
                    r.atCap ? 'jeho strop' : (r.send <= r.min * 1.001 ? 'minimum' : '')].filter(Boolean).join(', ');
                const ready = r.share !== null
                    ? `${cz(r.share * 100)} % → ${cz(r.rAfter)} %` : '–';
                const turns = `${cz(r.cost)} <span class="nalet-sub">(${r.byLoss ? 'náhrada ztrát; ' : ''}2 + ${cz(r.readyTurns)})</span>`;
                return `<tr class="${late ? 'nalet-late' : ''}${r.econ ? ' nalet-econ' : ''}">`
                    + `<td>${r.i}.</td>`
                    + `<td>${cz(r.J)} / ${cz(r.B)}</td>`
                    + `<td>${czPct((r.H - 1) * 100)}</td>`
                    + `<td><strong>${cz(r.send)}</strong> <span class="nalet-sub">${cz(r.strength, 2)}×${sendNote ? ', ' + sendNote : ''}</span></td>`
                    + `<td>${ready}</td>`
                    + `<td title="+ ${cz(r.lb)} bunkrů, ${cz(r.lz)} základen">${cz(r.lj)}</td>`
                    + `<td>${cz(r.la)}</td>`
                    + `<td>${cz(r.xp)}</td>`
                    + `<td>${cz(r.xpPerJet, 2)}</td>`
                    + `<td title="odehraných tahů do dalšího útoku: ${cz(r.T)}">${turns}</td>`
                    + `<td><strong>${cz(r.xpPerTurn)}</strong></td>`
                    + `<td>${cz(r.cumXp)}</td>`
                    + `<td>${cz(r.cumT)}</td>`
                    + `<td>${cz(r.cumRate)}</td>`
                    + '</tr>';
            }).join('');
            out.innerHTML = `<p class="nalet-verdict">${verdict}</p>`
                + (notes.length ? `<p class="nalet-warn">${notes.join(' ')}</p>` : '')
                + `<div class="nalet-scroll"><table class="vis_tbl nalet-plan"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${body}</table></div>`
                + sizesTable(b, b.plan);
        };

        /* Every size from the minimum to his cap, each played to the same bar. */
        const sizesTable = (b, p) => {
            if (!b.sweep.length) return '';
            const list = b.sweep.slice();
            if (b.own && !list.some(q => Math.abs(q.start - p.start) < 1)) list.push(p);
            list.sort((x, y) => x.start - y.start);
            const lo = list[0], none = { cumXp: 0, cumT: 0 };
            const end = q => q.stop ? q.rows[q.stop - 1] : none;
            const head = ['Posílat', 'Útoků', 'Celkem XP', 'Celkem tahů', 'Průměr XP za tah',
                'Navíc proti nejmenšímu', `Zisk nad laťkou (XP − ${cz(b.lambda)} × tahy)`];
            const body = list.map(q => {
                const e = end(q), dx = e.cumXp - end(lo).cumXp, dt = e.cumT - end(lo).cumT;
                const sg = x => (x > 0 ? '+' : '') + cz(x);
                const extra = q === lo ? '–'
                    : `${sg(dx)} XP / ${sg(Math.round(dt))} ${tahu(Math.round(dt))}` + (dt >= 0.5 ? ` <span class="nalet-sub">= ${cz(dx / dt)} za tah</span>` : '');
                const cls = [q === b.sweep[b.bestIdx] ? 'nalet-best' : '', b.own && q === p ? 'nalet-own' : ''].filter(Boolean).join(' ');
                const tag = [q === b.sweep[b.bestIdx] ? 'nejlepší' : '', b.own && q === p ? 'váš začátek' : '',
                    q.start >= q.first.cap * 0.999 ? 'jeho strop' : ''].filter(Boolean).join(', ');
                return `<tr class="${cls}">`
                    + `<td><strong>${cz(q.start)}</strong> <span class="nalet-sub">${cz(q.start / q.first.unit, 2)}×${tag ? ', ' + tag : ''}</span></td>`
                    + (q.stop
                        ? `<td>${q.stop}</td><td>${cz(e.cumXp)}</td><td>${cz(e.cumT)}</td><td>${cz(e.cumRate)}</td>`
                        : '<td>0</td><td>–</td><td>–</td><td>–</td>')
                    + `<td>${extra}</td><td>${q.stop ? `<strong>${cz(q.net)}</strong>` : 'nevyplatí se'}</td></tr>`;
            }).join('');
            return `<h3 class="nalet-h">Jak velký útok se vyplatí</h3>`
                + `<p class="plan-hint"><strong>Laťka</strong> = nejméně XP za tah, za které se ještě vyplatí útočit: `
                + `${cz(b.lambda)} XP, tj. ${cz(pos(read().cutoff, 80))} % z toho, co za tah dají první 3 útoky nejlepší velikosti. `
                + `Každá velikost útočí, dokud útoky dávají aspoň laťku. Víc stíhaček dá víc XP, ale stojí víc tahů `
                + `(víc ztrát k náhradě, delší dopřipravení); vyplatí se, jen když XP navíc přijdou aspoň za laťku na tah navíc. `
                + `Zisk nad laťkou = celkem XP − laťka × tahy: o kolik kolo vynese víc, než kdyby každý jeho tah dal jen laťku.</p>`
                + `<div class="nalet-scroll"><table class="vis_tbl nalet-plan nalet-sizes"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${body}</table></div>`;
        };

        const round = initRound(store);
        const imp = document.getElementById('planImport');
        if (imp) imp.addEventListener('click', () => {
            const got = fromBonusTab();
            let n = 0;
            Object.keys(got).forEach(k => {
                [form, round && round.form].forEach(f => {
                    if (!f || !f.elements[k]) return;
                    f.elements[k].value = Math.round(got[k] * 100) / 100; n++;
                });
            });
            const msg = document.getElementById('planImportMsg');
            const rh = got.rH0 !== undefined && got.rH0 < 100
                ? ` Jeho připravenost na kartě Bonus je ${czr(got.rH0)} %: jeho taktickou obranu počítám při 100 % (${czPct(got.hisPct)}), připravenost jde do kola níže.` : '';
            if (msg) msg.textContent = n
                ? `Načteno ${n} hodnot z karty Bonus.${rh} Zkontrolujte jeho taktickou obranu: karta Bonus započte jeho generála a pokroky, `
                    + 'jen když je tam zaškrtnete (u .ghosta bez nich +161,8 % místo +465 %), a týl s nočním na ní závisí nejvíc.'
                : 'Na kartě Bonus není vložená zpráva z rozvědky.';
            render();
            if (round) round.now();
        });
        form.addEventListener('input', render);
        form.addEventListener('change', render);
        form.addEventListener('submit', e => e.preventDefault());
        render();
    }

    /* ------------------------------------------- planner: the combined round */

    const ROUND_KEY = 'wgbonus.planKolo';
    const TYPE_CZ = { T: 'týl', N: 'noční', A: 'nálet' };
    const UNIT_CZ = { T: 'tanků', N: 'mechů', A: 'stíhaček' };
    /* the round form's fields for your units */
    const FIELD_CZ = { T: '„Vaše tanky“', N: '„Vaši mechové“', A: '„Vaše stíhačky“' };
    /* "po náletech", "po týlech a nočních" */
    const AFTER_CZ = { T: 'týlech', N: 'nočních', A: 'náletech' };
    const FAM_CZ = { A: 'nálet', TA: 'týl + nálet', N: 'noční', TN: 'týl + noční', NA: 'noční + nálet', TNA: 'všechny tři', T: 'týl' };
    /* a count of units or plans: 1 tank, 3 tanky, 5 tanků (as printed, so 0,4 is 0) */
    const FORMS = {
        T: ['tank', 'tanky', 'tanků'], N: ['mech', 'mechy', 'mechů'], A: ['stíhačka', 'stíhačky', 'stíhaček'],
        X: ['voják', 'vojáci', 'vojáků'], B: ['bunkr', 'bunkry', 'bunkrů'], Z: ['základna', 'základny', 'základen'],
        plan: ['plán', 'plány', 'plánů'],
    };
    const plural = (n, f) => { const a = Math.abs(Math.round(n)); return f[a === 1 ? 0 : a >= 2 && a <= 4 ? 1 : 2]; };
    const units = (n, k) => `${cz(n)} ${plural(n, FORMS[k])}`;
    const r100 = v => Math.round(v / 100) * 100;
    const czx = v => cz(v, Math.abs(v * 10 - Math.round(v * 10)) < 1e-6 ? 1 : 2);   // 1,2 / 1,34
    const czr = v => cz(v, Math.abs(v - Math.round(v)) < 1e-9 ? 0 : 1);             // 68 / 68,5
    const czm = (v, d) => (v < 0 ? '−' : '') + cz(Math.abs(v), d);                  // a real minus: −2 135
    const upper = t => t.charAt(0).toUpperCase() + t.slice(1);
    /* after "do" (genitive): do 1 tahu, do 3 tahů */
    const tahuDo = n => (n === 1 || !Number.isInteger(n) ? 'tahu' : 'tahů');
    const utoku = n => (n === 1 ? 'útok' : n >= 2 && n <= 4 ? 'útoky' : 'útoků');
    const polCz = (type, pol) => type === 'T' ? (pol === 'all' ? 'všechny tanky' : 'minimum')
        : pol === 'all' ? (type === 'N' ? 'všechny mechy' : 'všechny stíhačky')
            : pol === 'cap' ? 'jeho strop' : pol === 'sat' ? 'strop jeho ztrát' : `${czx(pol)}× jeho síly`;
    const planText = p => p.blocks.map(b => `${b.n}× ${TYPE_CZ[b.type]} (${polCz(b.type, b.pol)})`).join(', pak ');

    /* The round form: debounced, since a plan tries tens of thousands of rounds.
     * The same inputs are not planned twice ('change' follows 'input' when you
     * leave a field), and "Jak se to počítá" stays as you left it. */
    function initRound(plan) {
        const form = document.getElementById('roundForm');
        const out = document.getElementById('roundOut');
        if (!form || !out) return null;
        const store = formStore(form, ROUND_KEY);
        let timer = null, open = false, last = '';
        const render = () => {
            clearTimeout(timer); timer = null;
            const v = Object.assign({}, plan.read(), store.read());
            store.save();
            const det = out.querySelector('details.round-how');
            if (det) open = det.open;
            const key = JSON.stringify(v);
            if (key === last) return;
            last = key;
            out.innerHTML = roundHtml(planCombined(v), v, open);
        };
        const later = () => { clearTimeout(timer); timer = setTimeout(render, 300); };
        [plan.form, form].forEach(f => { f.addEventListener('input', later); f.addEventListener('change', later); });
        form.addEventListener('input', () => store.save());
        form.addEventListener('submit', e => e.preventDefault());
        timer = setTimeout(render, 30);   // after the page has shown
        return { form, now: render };
    }

    /* Why a type (or a family of types) has no plan, in words. w: { type, why }
     * (a family's 'short' also low and after); short: for the families table
     * (the notes above it have the whole story). */
    function whyText(res, w, short) {
        const t = w.type, why = w.why, i = t && res.types[t], c = res.c;
        if (short && why === 'mine') return `${TYPE_CZ[t]} nepočítám (pole ${FIELD_CZ[t]} je prázdné)`;
        if (short && why === 'need') return `${TYPE_CZ[t]} potřebuje aspoň ${cz(r100(Math.min(i.need0, i.low)))} ${UNIT_CZ[t]}, máte ${cz(i.have)}`;
        if (short && why === 'empty') return 'nemá žádné stíhačky';
        if (why === 'short') {
            const after = TYPES.filter(x => w.after & BIT[x]).map(x => AFTER_CZ[x]).join(' a ');
            return `${TYPE_CZ[t]} potřebuje aspoň ${cz(r100(i.need0))} ${UNIT_CZ[t]}`
                + (!w.after ? '' : w.low < i.need0 * 0.995 ? `, po ${after} nejméně ${cz(r100(w.low))}` : `, ani po ${after} méně`)
                + (w.after && c.maxTurns < Infinity ? ` (do ${cz(c.maxTurns)} ${tahuDo(c.maxTurns)})` : '') + `; máte ${cz(i.have)}`;
        }
        return whyLong(res, t, why);
    }
    function whyLong(res, t, why) {
        const i = res.types[t], u = UNIT_CZ[t], c = res.c, limit = c.maxTurns < Infinity;
        const need = () => {
            if (t === 'N') {
                const parts = [`při jeho ${czr(res.s0.rH)} % aspoň ${cz(r100(i.need0))} ${u}`];
                if (i.need68 !== null) parts.push(`při 68 % (po 8 týlech${i.tylOK ? '' : ', které teď nejdou'}) ${cz(r100(i.need68))}`);
                if (i.low < i.need0 * 0.995 && (i.need68 === null || Math.abs(i.low - i.need68) > 0.005 * i.need68)) {
                    parts.push(`v nejlepším pořadí${limit ? ` do ${cz(c.maxTurns)} ${tahuDo(c.maxTurns)}` : ''} nejméně ${cz(r100(i.low))}`);
                }
                return parts.join(', ');
            }
            return `na jeho začátku aspoň ${cz(r100(i.need0))} ${u}`
                + (i.low < i.need0 * 0.995 ? ` (po ${t === 'T' ? 'náletech nebo nočním' : 'jiných útocích'} nejméně ${cz(r100(i.low))})` : '');
        };
        switch (why) {
            case 'xp': return 'bez obou prestiží (vaší a jeho) nespočítám XP';
            case 'his': return { T: 'jeho tanky neznám', N: 'jeho mechy neznám', A: 'jeho stíhačky neznám' }[t] + ' (formulář výše, nebo „Načíst cíl z karty Bonus“)';
            case 'hisX': return 'jeho vojáky neznám (formulář výše, nebo „Načíst cíl z karty Bonus“)';
            case 'empty': return 'nálet nejde: nemá žádné stíhačky';
            case 'mine': return `${TYPE_CZ[t]} nepočítám: pole ${FIELD_CZ[t]} je prázdné (nebo 0); potřebujete ${need()}`;
            case 'need': return `${TYPE_CZ[t]} nejde: potřebuje ${need()}; máte ${cz(i.have)}`;
            case 'start': return `${TYPE_CZ[t]} na jeho začátku potřebuje aspoň ${cz(r100(i.need0))} ${u} (máte ${cz(i.have)}); jde až po jiném útoku`;
            case 'turns': return !limit ? `${t ? TYPE_CZ[t] + ' se nevešel' : 'spolu se nevešly'} do žádného plánu`
                : `${t ? TYPE_CZ[t] + ' se nevejde' : 'spolu se nevejdou'} do ${cz(c.maxTurns)} ${tahuDo(c.maxTurns)}`
                + (t && i.have < i.need0 - 1e-6 ? `: na jeho začátku potřebuje aspoň ${cz(r100(i.need0))} ${u} (máte ${cz(i.have)}), méně až po jiných útocích` : '');
            default: return 'tyto útoky spolu nejdou v žádném pořadí';
        }
    }

    /* Why the nálet alone here is not the nálet planner's plan above. */
    function pinText(res) {
        const pin = res.pin, c = res.c;
        if (!pin || (!pin.why && pin.pinned) || pin.why === 'zero') return '';
        if (pin.why === 'rH') return `Samotné nálety počítám při jeho připravenosti ${czr(res.s0.rH)} %; plánovač náletu výše s ní nepočítá (bere 100 %), proto se liší.`;
        if (pin.why === 'myJ') return `Plánovač náletu výše posílá až ${cz(r100(pin.maxSend))} stíhaček, máte ${cz(c.myJ)}: samotné nálety tu počítám s vašimi stíhačkami.`;
        const n = pin.n, k = pin.plan ? pin.plan.n : 0, a = res.nalet && res.nalet.plan, turns = pin.why === 'turns';
        let out = '';
        if (turns) {
            const T = res.nb.run.rows[n - 1].cumT;
            out = `Plán náletu výše (${n} ${utoku(n)}, ${cz(T)} ${tahu(T)}) se nevejde do ${cz(c.maxTurns)} ${tahuDo(c.maxTurns)}`
                + (!k ? '.' : pin.pinned ? `: samotné nálety tu mají jen ${k} ${utoku(k)}.` : `; do limitu ${k} ${utoku(k)},`);
        } else out = `Plán náletu výše (${k}× nálet, ${polCz('A', res.naletRatio)}) dá`;
        if (k && !pin.pinned && a) {
            // the search's nálet alone nets more in whole turns: say why the planners differ
            const why = [res.barOf === 'nalet' ? '' : `má laťku ${cz(res.nb.lambda)} ze samotných náletů`, 'vybírá ve zlomcích tahu',
                turns ? 'nezná limit tahů' : ''].filter(Boolean);
            out += ` v celých tazích ~${cz(pin.xp)} XP za ${cz(pin.turns)} ${tahu(pin.turns)}, při laťce ${cz(res.lambda)} zisk ${czm(pin.net)}. `
                + `Samotné nálety tu proto jsou ${planText(a)}: ~${cz(a.xp)} XP za ${cz(a.turns)} ${tahu(a.turns)}, zisk ${czm(a.net)} `
                + `(plánovač náletu výše ${why.length > 1 ? why.slice(0, -1).join(', ') + ' a ' + why[why.length - 1] : why[0]}).`;
        }
        return out;
    }

    /* #roundOut: verdict, notes, families, the run in whole turns, what to
     * check after the first raid of each type, and the laws. */
    function roundHtml(res, v, open) {
        if (!res) return '<p class="nalet-warn">Vyplňte jeho taktickou obranu a váš bonus (formulář náletu výše).</p>';
        const { c, run, plan, nalet, lambda } = res;
        const notes = [];
        const warn = t => `<span class="round-x">${t}</span>`;
        TYPES.forEach(t => {
            const i = res.types[t];
            if (i.why && i.why !== 'xp') notes.push(warn(upper(whyText(res, { type: t, why: i.why })) + '.'));
        });
        if (!c.army) notes.push('Bez velikosti armády počítám dopřipravení vždy 5 tahů.');
        if (!res.types.N.why) {
            const miss = [!c.known.T && 'tanků', !c.known.J && 'stíhaček'].filter(Boolean);
            if (miss.length) notes.push(`Noční počítá bez zničených ${miss.join(' a ')}: jejich počet neznám.`);
        }
        const pinNote = res.types.A.why ? '' : pinText(res);   // nálet out altogether: said above
        if (pinNote) notes.push(pinNote);
        const pays = !!plan && run.net > 0;
        if (plan) plan.atMax.forEach(t => notes.push(`${upper(TYPE_CZ[t])}: ${K.MAX[t]} útoků za sebou je nejvíc, co zkouším; delší blok by mohl dát víc.`));
        if (plan) res.tight.forEach(w => {
            const slack = cz(Math.max(0, 100 * (w.have / w.min - 1)), 1);
            notes.push(warn(`${upper(TYPE_CZ[w.type])}: ${w.i}. útok potřebuje ${cz(r100(w.min))} z vašich ${cz(w.have)} ${UNIT_CZ[w.type]} `
                + `(${czx(c.margin)}× jeho síly; rezerva ${slack} %). Stačí, aby měl o ${slack} % víc jednotek nebo silnější obranu, `
                + `a ani všechny vaše nebudou ${czx(c.margin)}× jeho síly: ověřte to novou zprávou z rozvědky.`));
        });
        if (plan && plan.blocks.some(b => b.type !== 'A')) {
            notes.push(`Týl a noční stojí na jeho taktické obraně (${czPct((c.H0 - 1) * 100)} při 100 %): když je ve skutečnosti vyšší, týl selže a noční nepůjde. `
                + 'Karta Bonus započte jeho generála a pokroky, jen když je tam zaškrtnete (u .ghosta bez nich +161,8 % místo +465 %).');
        }
        if (pays && res.band && res.band.count) {
            const b = res.band, span = (r, f = cz) => r[1] - r[0] < 0.5 ? f(r[0]) : `${f(r[0])}–${f(r[1])}`;
            const same = b.order.split('').filter(t => b.n[t][1] > b.n[t][0]).map(t => `${TYPE_CZ[t]} ${span(b.n[t])}×`);
            const others = b.count === 1 ? 'další plán dá' : b.count <= 4 ? `další ${b.count} plány dají` : `dalších ${cz(b.count)} plánů dá`;
            notes.push(`Vrchol je plochý: ${others} zisk nad laťkou do ${b.pct ? '2 %' : 'desetiny tahu'} od nejlepšího `
                + `(${span(b.turns)} tahů, ${span(b.xp, x => cz(r100(x)))} XP${same.length ? `; ve stejném pořadí ${same.join(', ')}` : ''}). `
                + 'Na přesném počtu útoků tolik nezáleží; po každém bloku si plán přepočítejte z nové zprávy z rozvědky.');
        }
        if (pays && res.more) {
            const m = res.more;
            notes.push(`Když jiný cíl nemáte, můžete pokračovat: další ${TYPE_CZ[m.type]} dá ~${cz(m.next)} XP za tah`
                + (m.k > 1 ? `, dalších ${m.k} celkem ~${cz(m.xp)} XP za ${cz(m.turns)} ${tahu(m.turns)} (${cz(m.rate)} XP za tah)` : '')
                + `; laťka je ${cz(lambda)}.`);
        }
        if (c.maxTurns < Infinity) notes.push(`Jen plány do ${cz(c.maxTurns)} ${tahuDo(c.maxTurns)}.`);
        notes.push('Plán počítá s tím, že on během kola nehraje tahy: jeho připravenost, jednotky ani spokojenost se nevrací '
            + '(.ghost v žádném z 9 kol náletů tahy nehrál). Když se vrací, týly přijdou vniveč.');

        // signed after rounding: "±0", never "−0"
        const sg = (x, d = 0) => { const r = Math.round(x * 10 ** d) / 10 ** d; return (r > 0 ? '+' : r < 0 ? '−' : '±') + cz(Math.abs(r), d); };
        const sgPct = x => sg(x, Math.abs(x) < 9.95 ? 1 : 0) + ' %';   // −0,1 %, not −0 %
        let verdict;
        if (!plan) {
            verdict = res.noXp ? 'Bez obou prestiží (vaší a jeho) nespočítám XP.' : 'Na tento cíl teď nejde žádný z útoků (viz poznámky).';
        } else {
            const blocks = plan.blocks.map((b, bi) => {
                const rows = run.rows.filter(r => r.block === bi);
                if (!rows.length) return '';
                const a = rows[0].send, z = rows[rows.length - 1].send;
                const sends = Math.abs(a - z) < 50 ? cz(r100(a)) : `${cz(r100(a))} → ${cz(r100(z))}`;
                // his loss caps below his strength × margin: every raid sends the minimum
                const how = b.pol === 'sat' && rows.every(r => r.send <= r.min * 1.001)
                    ? `minimum ${czx(c.margin)}× jeho síly, přepočítané každý útok` : polCz(b.type, b.pol);
                return `<strong>${rows.length}× ${TYPE_CZ[b.type]}</strong> (${how}, ${sends} ${UNIT_CZ[b.type]})`;
            }).filter(Boolean).join(', pak ');
            const onlyA = plan.key === 'A';
            const sum = `Celkem ~<strong>${cz(run.xp)} XP</strong> za <strong>${cz(run.turns)} ${tahu(run.turns)}</strong> = `
                + `<strong>${cz(run.rate)} XP za tah</strong>; zisk nad laťkou ${czm(run.net)} `
                + `(laťka ${cz(lambda)} XP za tah${res.barOf === 'nalet' ? ', jako v plánovači náletu' : ''})`;
            if (!pays) {
                verdict = `Nevyplatí se nic: žádný plán nedá laťku. Nejvíc XP za tah dá ${blocks}. ${sum}.`;
            } else {
                verdict = `${onlyA ? 'Nejvíc vynesou samotné nálety' : 'Nejvíc vynese'}${plan.planner ? ' – plán náletu výše' : ''}: ${blocks}. ${sum}. `;
                if (onlyA) {
                    const tn = res.families.filter(f => f.bits !== BIT.A);
                    verdict += tn.some(f => f.plan && f.plan.net > 0) ? 'Kombinace s týlem nebo nočním vynesou méně (níže).'
                        : tn.some(f => f.plan) ? 'Týl ani noční tažení se nevyplatí (níže).' : 'Týl ani noční tažení teď nejdou (níže).';
                } else if (nalet && (nalet.plan.planner || nalet.run.net > 0)) {
                    const nr = nalet.run, d = run.rate - nr.rate;
                    verdict += `${nalet.plan.planner ? 'Samotné nálety (plán náletu výše):' : 'Samotné nálety: nejlépe'} ${planText(nalet.plan)}, `
                        + `~${cz(nr.xp)} XP za ${cz(nr.turns)} ${tahu(nr.turns)} = ${cz(nr.rate)} XP za tah${nr.net > 0 ? '' : ' (pod laťkou)'}; `
                        + `celé kolo dá ${sg(d)} XP za tah (${sgPct(100 * d / nr.rate)}) a ${sg(run.xp - nr.xp)} XP celkem.`;
                } else if (nalet && nalet.rate3 > 0) {
                    const d = run.rate - nalet.rate3;
                    verdict += `Samotné nálety laťku nedají: nejvýš ~${cz(nalet.rate3)} XP za tah (aspoň 3 útoky); `
                        + `celé kolo dá ${sg(d)} XP za tah (${sgPct(100 * d / nalet.rate3)}).`;
                } else verdict += nalet ? 'Samotné nálety laťku nedají.' : 'Samotné nálety teď nejdou.';
            }
        }

        const barBase = res.bar3 ? 'plánů s aspoň 3 útoky' : 'všech plánů (žádný nemá 3 útoky)';
        let famTable = '';
        if (!res.noXp) {
            const fams = res.families.map(f => {
                const p = f.plan, name = `<strong>${FAM_CZ[f.key]}</strong>`;
                if (!p) {
                    const why = Array.from(new Set(f.why.map(w => whyText(res, w, true)))).join('; ');
                    return `<tr class="round-no"><td>${name}</td><td colspan="5" class="round-why">nejde: ${why}</td></tr>`;
                }
                return `<tr class="${p === plan ? 'nalet-best' : ''}"><td>${name} <span class="nalet-sub">${planText(p)}${p.planner ? ' – plán náletu výše' : ''}</span></td>`
                    + `<td>${p.raids}</td><td>${cz(p.xp)}</td><td>${cz(p.turns)}</td><td>${cz(p.rate)}</td>`
                    + `<td>${p.net > 0 ? `<strong>${cz(p.net)}</strong>` : `nevyplatí se <span class="nalet-sub">(${czm(p.net)})</span>`}</td></tr>`;
            }).join('');
            const famHead = ['Útoky', 'Útoků', 'Celkem XP', 'Celkem tahů', 'Průměr XP za tah',
                plan ? `Zisk nad laťkou (XP − ${cz(lambda)} × tahy)` : 'Zisk nad laťkou'];
            const bar = res.barOf === 'nalet' ? 'laťka plánovače náletu výše (jde jen nálet)'
                : `${cz(c.cutoff * 100)} % z nejlepšího průměru XP za tah ${barBase}`;
            famTable = `<h3 class="nalet-h">Které útoky se vyplatí</h3>`
                + `<p class="plan-hint">Pro každou kombinaci typů nejlepší plán (pořadí, počty, velikosti), v celých tazích, jak se kolo hraje.`
                + (plan ? ` <strong>Laťka</strong> ${cz(lambda)} XP za tah = ${bar}; zisk nad laťkou = celkem XP − laťka × tahy. `
                    + 'Kde vyjde záporný, kombinace se proti nejlepšímu kolu nevyplatí.' : '') + '</p>'
                + `<div class="nalet-scroll"><table class="vis_tbl nalet-plan round-fams"><tr>${famHead.map(h => `<th>${h}</th>`).join('')}</tr>${fams}</table></div>`;
        }

        let runTable = '', checks = '';
        if (run && run.rows.length) {
            const head = ['Útok', 'Typ', 'Pošlete (× jeho síly)', 'Jeho jednotky / připravenost', 'Zničíte', 'Ztratíte', 'XP',
                'Tahy (2 + připravenost | náhrada ztrát)', 'XP za tah', 'Celkem XP', 'Celkem tahů', 'Průměr'];
            const his = r => r.type === 'T'
                ? `${units(r.his, 'T')} <span class="nalet-sub">/ ${czr(r.rH)} %${!r.ok ? ', neúspěch' : r.drop ? ` → ${czr(r.rH - r.drop)} %` : ''}</span>`
                : r.type === 'N' ? `${units(r.his, 'N')} <span class="nalet-sub">/ ${czr(r.rH)} %</span>`
                    : `${units(r.his, 'A')} <span class="nalet-sub">+ ${units(r.hisB, 'B')} / ${czr(r.rH)} %</span>`;
            const kill = r => r.type === 'T' ? units(r.kt, 'T')
                : r.type === 'N' ? `${units(r.kx, 'X')} <span class="nalet-sub">+ ${units(r.kt, 'T')}, ${units(r.kf, 'A')}, ${units(r.km, 'N')}, ${units(r.kz, 'Z')}</span>`
                    : `${units(r.lj, 'A')} <span class="nalet-sub">+ ${units(r.lb, 'B')}, ${units(r.lz, 'Z')}</span>`;
            const body = run.rows.map((r, k) => {
                // rebuild turns after what earlier turns made beyond their own losses (the bank)
                const rebuild = Math.max(0, r.lossTurns - r.bank);
                const ready = (r.rAfter !== null ? `vaše připravenost po útoku: ${cz(r.rAfter, 1)} %; ` : '')
                    + `náhrada ztrát ${cz(r.lossTurns, 1)} tahu výroby, z toho ${cz(Math.min(r.bank, r.lossTurns), 1)} z dřívější výroby`;
                return `<tr class="${k && r.block !== run.rows[k - 1].block ? 'round-block' : ''}">`
                    + `<td>${r.i}.</td><td>${TYPE_CZ[r.type]}</td>`
                    + `<td><strong>${cz(r.send)}</strong> <span class="nalet-sub">${Number.isFinite(r.rho) ? cz(r.rho, 2) + '×' : '–'}</span></td>`
                    + `<td>${his(r)}</td><td>${kill(r)}</td><td>${units(r.lost, r.type)}</td><td>${cz(r.xp)}</td>`
                    + `<td title="${ready}">${cz(r.cost)} <span class="nalet-sub">(2 + ${cz(r.readyTurns)} | ${cz(rebuild, 1)}${r.byLoss ? ', náhrada ztrát' : ''})</span></td>`
                    + `<td><strong>${cz(r.xpPerTurn)}</strong></td><td>${cz(r.cumXp)}</td><td>${cz(r.cumT)}</td><td>${cz(r.cumXp / r.cumT)}</td></tr>`;
            }).join('');
            runTable = `<h3 class="nalet-h">Kolo v celých tazích</h3>`
                + `<p class="plan-hint">Náhrada ztrát = tahy výroby na ztracené jednotky po odečtení toho, co dřívější tahy vyrobily navíc.</p>`
                + `<div class="nalet-scroll"><table class="vis_tbl nalet-plan round-run"><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr>${body}</table></div>`;

            const first = t => run.rows.find(r => r.type === t);
            const items = [];
            const ft = first('T'), fn = first('N'), fa = first('A');
            if (ft) {
                const tail = ` Jeho ztráta tanků ≈ ${cz(ft.kt)}, vaše ${cz(ft.lost)} (8 % poslaných).`;
                if (!ft.ok) {
                    items.push(`<strong>Týl:</strong> plán počítá s neúspěchem (pošlete ${cz(ft.rho, 2)}× jeho síly, rezerva ${cz(c.margin, 2)}×): `
                        + `XP jen ~¼ (≈ ${cz(ft.xp)}), jeho připravenost se nezmění.${tail}`);
                } else if (ft.drop > 0) {
                    items.push(`<strong>Týl:</strong> jeho připravenost má klesnout o ${czr(ft.drop)} (z ${czr(ft.rH)} na ${czr(ft.rH - ft.drop)} %) = úspěch. `
                        + `Když neklesne, týl selhal (XP jen ~¼): příště pošlete víc tanků.${tail}`);
                } else {
                    items.push(`<strong>Týl:</strong> při jeho ${czr(ft.rH)} % už jeho připravenost neklesá ani po výhře (nejníž je 68 %), `
                        + `úspěch poznáte podle XP: ~${cz(ft.xp)}; když přijde jen ~¼, týl selhal: příště pošlete víc tanků.${tail}`);
                }
            }
            if (fn) {
                items.push(`<strong>Noční:</strong> jeho mechové = jeho ztráta mechů ÷ 0,04 (předpověď: ztratí ${cz(fn.km)} z ${cz(fn.his)}); `
                    + `jeho ztráta vojáků ≈ ${cz(fn.kx)}; vaše ztráta mechů ÷ poslaní mechové ≈ ${cz(100 * fn.lost / fn.send, 1)} % `
                    + `(předpověď ${cz(fn.lost)} z ${cz(fn.send)}). Ztráta a vojáci jsou odhad z #152 – tady se to zpřesní nejvíc.`);
            }
            if (fa) {
                items.push(`<strong>Nálet:</strong> vaše ztráta ≈ ${units(fa.lost, 'A')}, jeho ≈ ${cz(fa.lj)}`
                    + (fa.rH < 100 ? ` (při jeho ${czr(fa.rH)} % ztrácíte méně než při 100 % – odhad z jediného případu).` : '.'));
            }
            items.push('U každého útoku si zapište: kolik jednotek jste poslali, vaši připravenost hned po útoku a kolik tahů jste '
                + 'do dalšího útoku odehráli. Z toho se zpřesní pokles připravenosti a ztráty.');
            checks = `<h3 class="nalet-h">Po prvním útoku každého typu zkontrolujte</h3><ul class="poznatky-list">${items.map(x => `<li>${x}</li>`).join('')}</ul>`;
        }

        const tag = (cls, text) => `<span class="round-tag ${cls}">${text}</span>`;
        const OK = tag('ok', 'ověřeno'), FIT = tag('fit', 'odhad z #152'), ASS = tag('ass', 'předpoklad'), HELP = tag('help', 'nápověda');
        const kappa = K.TYL.CT * c.base * generalMul(c.gens, c.genLevel, res.s0.pa || 1, res.s0.pd || 0) / c.H0;
        const barLaw = res.barOf === 'nalet'
            ? `laťka plánovače náletu výše (jde jen nálet; ${cz(lambda)})`
            : `${cz(c.cutoff * 100)} % z nejlepšího průměru XP za tah ${barBase} (${cz(res.rate3)})`;
        // your noční loss as a share of the mechs sent, in this run (else at his start)
        const nRows = run ? run.rows.filter(r => r.type === 'N') : [];
        const shares = nRows.length ? nRows.map(r => 100 * r.lost / r.send)
            : [100 * K.NOC.CN * hisH100(c, res.s0) * (res.s0.rH / 100) * c.h6 / ourY(c, res.s0, 'N')];
        const sh0 = Math.min(...shares), sh1 = Math.max(...shares);
        const share = sh1 - sh0 < 0.05 ? cz(sh0, 1) : `${cz(sh0, 1)}–${cz(sh1, 1)}`;
        const laws = [
            `${OK} <strong>Jeho síla</strong> = jeho taktická obrana z kalkulačky (čte se při připravenosti 100) × jeho připravenost ÷ 100; klesá s jeho základnami a spokojeností jako v plánovači náletu.`,
            `${OK} <strong>Váš bonus</strong> = (1 + bonus) × generál × Robokracie 1,2 – Robokracie jen u nočního a náletu, ne u týlu.`,
            `${FIT} <strong>Týl – výhra</strong>, když vaše tanky × váš bonus ≥ jeho tanky × jeho síla (na #152 selhal při 0,76× a 0,98×, vyhrál od 1,22×). Posílá se ${cz(c.margin, 1)}× jeho síly, přepočítané každý útok (minimum, aspoň 200), nebo všechny tanky.`,
            `${OK} <strong>Týl – vaše ztráty</strong>: 8 % poslaných tanků.`,
            `${FIT} <strong>Týl – jeho ztráty</strong> = κ × vaše ztráta × 100 ÷ jeho připravenost; κ = 0,386 × váš bonus ÷ jeho bonus × 0,99 za každý další týl (zde ~${cz(kappa, 2)}), nejvýš půlka jeho tanků. Mimo vzorek ±3 %, ale v některých sezeních o 9–13 % níž.`,
            `${OK} <strong>Týl – jeho připravenost</strong> po výhře −min(9, ⌈0,30 × (připravenost − 68)⌉), ne pod 68 %: 100 → 91, 84, 79, 75, 72, 70, 69, 68. Neúspěch ji nemění (492 z 494 týlů tohoto věku).`,
            `${OK} <strong>Týl – XP</strong>: preset týl (c 0,32, nejméně 150, za čarou −15 %); neúspěch ¼.`,
            `${FIT} <strong>Týl – XP dalších týlů</strong>: × 0,99 za každý další týl v kole (v prosinci −0,8 až −1,1 % na útok; XP jde 1 : 1 s jeho ztrátami tanků).`,
            `${HELP} <strong>Noční – velikost</strong>: jeho síla na mecha u = jeho síla × 1,1 (hodnost ≥ 6) ÷ váš bonus (jeho připravenost se tu nikdy neměřila: noční na #152 byly vždy při 68–69 %); posílá se aspoň ${cz(c.margin, 1)} × jeho mechové × u. Velikost se určí v 1. útoku bloku a drží: 1,2×, 1,5×, 2×, 3× jeho síly (nejvýš strop jeho ztrát), nebo všechny mechy; nebo strop jeho ztrát = tolik mechů, aby jeho ztráty vojáků, tanků a stíhaček narazily na strop (8 %, 12 %, 12 %), přepočítané každý útok.`,
            `${ASS} <strong>Noční – intenzita</strong> k = 0,031 × (poslaní ÷ u − jeho mechové); tvar je předpoklad, konstanta z #152 (zprávy neříkají, kolik mechů šlo).`,
            `${OK} <strong>Noční – jeho ztráty</strong>: vojáci min(8 %, 10 k), tanky min(12 %, 3 k), stíhačky min(12 %, 4 k), základny ${c.fortified ? '6 % (opevněné)' : '12 %'}, mechové 4 %.`,
            `${ASS} <strong>Noční – vaše ztráty</strong> = 0,091 × poslaní × u (zde ≈ ${share} % poslaných; na #152 9–11 %); tvar je předpoklad, konstanta z #152.`,
            `${OK} <strong>Noční – XP</strong>: preset noční (c 0,25, bez minima, za čarou −15 %); 74 ze 79 nočních do 5 %.`,
            `${OK} <strong>Nálet</strong>: zákony plánovače náletu výše, základny ${c.fortified ? '5 % (opevněné)' : '10 %'}. Velikost: 1,2×, 1,4×, 1,7×, 2×, 2,5× jeho síly, velikost z plánovače náletu, jeho strop nebo všechny stíhačky. Samotné nálety jsou přímo plán náletu výše (stejné útoky, XP i tahy), když jeho připravenost je na začátku 100 %, máte dost stíhaček a v celých tazích nedá o víc než desetinu tahu (v XP) méně než nejlepší jiné samotné nálety (nebo žádné laťku nedají); s limitem tahů jen útoky, které se vejdou.`,
            `${FIT} <strong>Nálet po týlech</strong>: vaše ztráty × (jeho připravenost ÷ 100)<sup>0,9</sup> (jediný případ, #152 4. 12.).`,
            `${ASS} <strong>Vaše připravenost</strong> klesne o (pokles na 10 % armády) × 10 × poslaní × váha ÷ armáda; váha stíhačka 1, tank ${cz(c.wTank, 2)}, mech ${cz(c.wMech, 2)} (s 1/3 vychází na #152 8–10 tahů na noční, viděno 7–8; jako stíhačka by to bylo 13–14). Armáda roste o výrobu během tahů útoku a klesá o ztráty (jako v plánovači náletu). Dopřipravení na cíl jako u náletu.`,
            `${ASS} <strong>Tahy útoku</strong> = to delší z: 2 + dopřipravení, nebo tahy, které vyrobí ztracené jednotky – jako v plánovači náletu. Jedna výroba pro všechny jednotky (stíhačky ${cz(c.prod)}, mechové ${cz(c.prodM)}, tanky ${cz(c.prodT)} za tah; tanky odhad): co se vyrobí navíc, jde na ztráty dalších útoků, i jiného typu.`,
            `${ASS} <strong>On během kola nehraje tahy</strong>: na .ghostovi to platilo v 9 kolech náletů (nejvýš 63 tahů); jiné cíle se mezi týly obnovovaly a kola s týlem a nočním bývají delší.`,
            `<strong>Výběr</strong>: vše v celých tazích, jak se kolo hraje. Laťka = ${barLaw}; zisk nad laťkou = XP − laťka × tahy. Vyhraje největší zisk, při skoro shodě (do desetiny tahu) méně tahů; když laťku nedá žádný plán, ukážu ten s nejvíc XP za tah. Bloky nejvýš: týl ${K.MAX.T}×, noční ${K.MAX.N}×, nálet ${K.MAX.A}× (plán náletu výše má tolik útoků, kolik mu dovolí jeho „Počet útoků“). Prošel jsem ${cz(res.count)} ${plural(res.count, FORMS.plan)} za ${cz(res.ms)} ms.`,
        ];
        const how = `<details class="page-collapse plan-how round-how"${open ? ' open' : ''}><summary>Jak se to počítá</summary>`
            + `<ul class="poznatky-list">${laws.map(x => `<li>${x}</li>`).join('')}</ul></details>`;

        return `<p class="nalet-verdict">${verdict}</p>`
            + `<ul class="poznatky-list round-notes">${notes.map(x => `<li>${x}</li>`).join('')}</ul>`
            + famTable + runTable + checks + how;
    }

    api.roundHtml = roundHtml;   // the page's output, for tests
    api.fromBonusTab = fromBonusTab;

    const start = () => { initTabs(); initPlanner(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})(typeof window !== 'undefined' ? window : globalThis);
