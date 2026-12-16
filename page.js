/* Page layout: the Bonus / Útoky / Poznatky tabs, and the nálet round planner
 * on the Poznatky tab.
 *
 * The planner plays a whole round of taktické nálety on one target: how many
 * jets to send in each raid, what he and you lose, the XP of each raid, and
 * the turns each raid costs (2 for the attack, then re-ready or refill). The
 * laws were fitted on #95's raids on .ghost, 30.11.–8.12.2026, and checked on
 * maze's and others' raids (analyza/README.md, "Nálety"):
 *   - a raid wins when your jets × your bonus beat (his jets + ½ bunkers) ×
 *     his bonus; every raid so far opened at 1.18–1.30× and won;
 *   - he loses 4.85 % of the jets you send in jets, at most 16 % of his, and
 *     0.97 % in bunkers, at most 4 % of his, whatever the bonuses: where
 *     neither cap holds, his jets lost are exactly 5 × his bunkers lost (18
 *     raids of several attackers, 4.994–5.007; the old fit 0.0574 ×
 *     (sent ÷ his jets)^0.83 was this line seen through the cap);
 *     bases: 5 % (Opevněné vojenské základny; 10 % without);
 *     spokojenost: 14 % of (spokojenost − 60);
 *   - you lose 0.098 × sent × (his bonus ÷ yours), not depending on how many
 *     jets or bunkers he has: 22 raids of 6.–7.12 whose send his bunker loss
 *     gives (0.97 % of it under his cap) fit to ±0.6 % (sent^0.98, his units
 *     ^0.00, the economic general ×1.40 = your bonus without Stratég); 52
 *     raids of maze and others: sent^1.01, ±2.5 % (the old sent^0.72 ×
 *     (his jets + ½ bunkers)^0.22 × ratio^1.2: ±4.5 % and ±6 %); at his
 *     readiness r below 100 his bonus is at 100 and the loss × (r/100)^0.9
 *     (one event, #152);
 *   - XP: the nálet preset "(4.12)" of the Útoky tab.
 *
 * Below it, planCombined plans a whole round of týl, noční tažení and nálet on
 * one target (one block per type, any order); its laws are listed there.
 */
(function (root) {
    'use strict';
    // the built-ins the planners use, as closure constants: in a vm context (the tests' page sandbox) every global is
    // looked up through node's interceptor, and a search there took 6-7 s where node and Chrome take ~1 s (8.12)
    const { Math, Number, Object, Array } = root;

    const M = {
        // his jets lost: KILL_K × sent (KILL_X 1), at most KILL_CAP of his; = 5 × BUNK_K (8.12)
        KILL_K: 0.0485, KILL_X: 1, KILL_CAP: 0.16,
        BUNK_K: 0.0097, BUNK_CAP: 0.04,
        BASES: 0.05, BASES_OPEN: 0.10, SPOK: 0.14, SPOK_FLOOR: 60,
        // your jets lost: LOSS_C × sent^LOSS_N × (his jets + ½ bunkers)^LOSS_J × (his ÷ yours)^LOSS_R (8.12 refit)
        LOSS_C: 0.098, LOSS_N: 1, LOSS_J: 0, LOSS_R: 1,
        PR_JET: 3.5, PR_BUNKER: 3.5, PR_BASE: 5,
        // his Protiletecká obrana (help techno.htm): bunkers defend double against a nálet (his strength counts
        // them whole, not half), your jets lost +20 % in every attack, buildings destroyed by a nálet −20 %
        PO_LOSS: 1.2, PO_BASES: 0.8,
        // his defending general Vlastenec (help 6.3.3): your unit losses +2 % per level in every attack (his +4 %
        // defence per level comes with his bonus from the Bonus tab)
        VLAST_LOSS: 0.02,
        XP_C: 0.36, XP_FLOOR: 150, XP_CAP: 18000, LINE_CUT: 0.05, MOZEK: 1.25, RANK15: 1.05,
        ROBO: 1.2,
        READY_FLOOR: 40, DOTACE: 2,
        // per level, help valky.htm 6.3.3; abilities multiply (6.3.2)
        GEN: { strateg: 0.05, nacionalista: 0.03, osvoboditel: 0.04 },
    };
    const CAP_RATIO = Math.pow(M.KILL_CAP / M.KILL_K, 1 / M.KILL_X);   // ≈ 3.30

    const num = v => (v === '' || v === null || v === undefined) ? NaN : Number(v);
    const pos = (v, d) => { const n = num(v); return n > 0 ? n : d; };
    /* A checkbox value; d when it was never given (older saved forms, tests). */
    const flag = (v, d) => v === undefined || v === null ? d
        : !(v === false || v === 'false' || v === 0 || v === '0' || v === '');
    /* The spokojenost part of his bonus (help 6.2.4: 0.5 % per point; help
     * 5.6.1: 0.25 % under Diktatura and Komunismus), spokojenost 0–180 %. */
    const spokF = (s, rate = 0.5) => 1 + (Math.min(180, Math.max(0, s)) - 100) * rate / 100;
    /* His vláda (the form's "vlada"): the spokojenost rate and the bases'
     * maximum (Fundamentalismus +50 %: 30 % instead of 20 %; the user's
     * readings 11.12: 1 000 / 3 000 / 5 000 bases on 10 000 km → 20 / 29 / 30 %). */
    const VLADY = ['Demokracie', 'Republika', 'Technokracie', 'Komunismus', 'Diktatura', 'Fundamentalismus', 'Anarchie', 'Feudalismus', 'Robokracie'];
    const govOf = v => ({
        spokRate: v === 'Diktatura' || v === 'Komunismus' ? 0.25 : 0.5,
        zMul: v === 'Fundamentalismus' ? 1.5 : 1,
    });

    /* His jets lost when you send n jets against j of his. */
    function killed(n, j) {
        if (!(n > 0) || !(j > 0)) return 0;
        return j * Math.min(M.KILL_CAP, M.KILL_K * Math.pow(n / j, M.KILL_X));
    }

    /* The bases part of his bonus (help 6.2.4: 0–20 %). The last one is
     * kept: a týl leaves his bases as they were, so a block of týls asks for
     * the same one again (a search plays over a million raids). */
    let basesZ = NaN, basesLand = NaN, basesMul = NaN, basesVal = 0;
    const basesEffect = (z, land, mul = 1) => {
        if (z !== basesZ || land !== basesLand || mul !== basesMul) {
            basesZ = z; basesLand = land; basesMul = mul; basesVal = land > 0 ? mul * (0.2 - 0.2 * Math.exp(-11 * z / land)) : 0;
        }
        return basesVal;
    };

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

    /* Readiness gained by one played turn (the user, 7.12 and 9.12): +1 at
     * 90–99 %, +2 at 80–89 %, +3 at 70–79 %, +3 at 60–69 % (seen: 68 % → 71 %
     * in the first turn after a dobyvačný with the whole army; it was guessed
     * +4), then +4 and +5 below (never measured; help 6.2.4: 1–6 % per turn);
     * never under 40 %. */
    const readyGain = r => r >= 100 ? 0 : r >= 90 ? 1 : r >= 80 ? 2 : r >= 60 ? 3 : r >= 50 ? 4 : 5;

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

    /* The stepped count in fractions of a turn: whole turns, and of the last
     * one only the part it needs (what it gives beyond the target carries to
     * the next raid). */
    function reReadyStep(r, goal, dotace) {
        const always = dotace === 'always', never = dotace === 'never';
        let t = 0;
        while (r < goal - 1e-9 && t < 200) {
            const step = readyGain(r) + (always || (!never && r >= 90) ? M.DOTACE : 0);
            if (r + step >= goal) return t + (goal - r) / step;
            r += step; t++;
        }
        return t;
    }
    /* The re-ready as the planner counts it, in fractions of a turn: the
     * stepped count averaged over one step width around r (32 points). Where
     * in a turn's step a raid leaves you is not known (the drop per unit is
     * one reading), and the stepped count jumps with it: a raid leaving 85,9 %
     * instead of 86 % changed the re-ready by a third of a turn, and send sizes
     * 0,02× apart by up to 17 % of the best net. Made non-increasing in r (each
     * point the most of it and of every point above, on a 0,02 grid,
     * interpolated), so a bigger raid never re-readies faster; 0 from the
     * target up, the window narrowing towards it so the count goes to 0
     * there (a review: it dropped from 1/8 turn to 0 at the target). Whole
     * turns average to about this. */
    const READY_GRID = 0.02, READY_PTS = 32, readyTables = {};
    function readySmooth(r, goal, dotace) {
        const dot = dotace === 'always' || (dotace !== 'never' && r >= 90);
        const w = Math.min(readyGain(r) + (dot ? M.DOTACE : 0), 2 * (goal - r));
        let s = 0;
        for (let k = 0; k < READY_PTS; k++) s += reReadyStep(r + w * ((k + 0.5) / READY_PTS - 0.5), goal, dotace);
        return s / READY_PTS;
    }
    let readyLast = null;
    function readyTable(goal, dotace) {
        if (readyLast && readyLast.goal === goal && readyLast.dotace === dotace) return readyLast;
        const key = goal + '|' + dotace;
        let tb = readyTables[key];
        if (!tb) {
            // points 0, h, 2h … below the goal, and the last just under it
            const n = Math.max(1, Math.ceil(goal / READY_GRID - 1e-9));
            const xs = new Float64Array(n + 1), ys = new Float64Array(n + 1);
            for (let i = 0; i < n; i++) xs[i] = i * READY_GRID;
            xs[n] = goal - 1e-7;
            for (let i = n; i >= 0; i--) {
                const y = readySmooth(xs[i], goal, dotace);
                ys[i] = i < n && ys[i + 1] > y ? ys[i + 1] : y;
            }
            tb = readyTables[key] = { goal, dotace, xs, ys, n };
        }
        readyLast = tb;
        return tb;
    }
    function reReadyFrac(r, target, dotace) {
        const goal = target < 100 ? target : 100;
        if (!(r < goal - 1e-9)) return { turns: 0, r };
        const tb = readyTable(goal, dotace);
        if (r <= 0) return { turns: tb.ys[0], r: goal };
        let i = (r / READY_GRID) | 0;
        if (i > tb.n - 1) i = tb.n - 1;
        const x0 = tb.xs[i], x1 = tb.xs[i + 1];
        let f = (r - x0) / (x1 - x0);
        f = f < 0 ? 0 : f > 1 ? 1 : f;
        return { turns: tb.ys[i] + f * (tb.ys[i + 1] - tb.ys[i]), r: goal };
    }

    /* Readiness after k turns of re-ready from r (dotace as in reReady; a
     * part of a turn gives that part of its step). */
    function readyIn(r, k, dotace) {
        for (let left = k; left > 1e-9 && r < 100; left -= 1) {
            const dot = dotace === 'always' || (dotace !== 'never' && r >= 90);
            r = Math.min(100, r + (readyGain(r) + (dot ? M.DOTACE : 0)) * Math.min(1, left));
        }
        return r;
    }
    /* The re-ready within "Nejvíc tahů na útok" (cap: the turns of one
     * attack, its own 2 included; the user, 11.12): rr as counted when it
     * fits, else cap − 2 turns and the readiness they reach, at which the
     * next attack goes. */
    function capReady(rr, rAfter, cap, dotace) {
        if (!(cap < Infinity) || rr.turns <= cap - 2 + 1e-9) return rr;
        const t = Math.max(0, cap - 2);
        return { turns: t, r: readyIn(rAfter, t, dotace), capped: true };
    }
    /* The turns back to the target from readiness r after a plan's last
     * attack (0 at or above it). With "Nejvíc tahů na útok" a plan can end
     * below the target; its total counts these turns, as every re-ready
     * within it is counted (the user, 11.12: a 3-turn cap looked best only
     * because the last re-ready was not counted). */
    function debtTurns(r, target, dotace, whole) {
        return r < Math.min(100, target) ? (whole ? reReady : reReadyFrac)(r, target, dotace).turns : 0;
    }
    /* Your strength at readiness r. The bonus you enter is the one at the
     * readiness you attack from ("Útočit od připravenosti"); below it the
     * strength is × r ÷ that readiness (help 6.2.4: readiness takes up to
     * 60 % of the army's strength; the Bonus tab: total × readiness/100). */
    const readyF = (r, target) => {
        const g = target < 100 ? target : 100;
        return !(r < g) ? 1 : (r > 0 ? r : 0) / g;
    };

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
            p.cut !== undefined ? p.cut : M.LINE_CUT, p.failed, p.step, p.rank15);
    }
    /* rank15: your rank is 15 (Ničitel populace, 3 400k XP in the age) or more:
     * +5 % XP (help; the user, 16.12), beside mozek (the presets' hodnost_xp). */
    function xpCore(Dr, A, pa, pd, war, mozek, line, rankPen, c, floor, cut, failed, step, rank15) {
        const D = Dr <= 2.5 * A ? Dr : 2.5 * A + 0.25 * (Dr - 2.5 * A);
        const lr = Math.log(pd / pa);
        const pp = Math.exp(0.8 * lr - 0.5 * lr * lr) * Math.pow(pa / 1e6, -1 / 3);
        const h = 1 + (rankPen || 0) / 100;
        let x = Math.max(floor, c * (war > 0 ? war : 1) * (failed ? 0.25 : 1) * (D + A / 3) * pp * h);
        if (mozek) x *= M.MOZEK;
        if (rank15) x *= M.RANK15;
        if (x > M.XP_CAP) x = M.XP_CAP + 0.5 * (x - M.XP_CAP);
        // step (noční since 9.12): x step past the line, the rank penalty kept (it multiplies); else the lower of the two
        if (step > 0) return x * (line ? step : 1);
        return x * Math.min(1, (1 - cut * (line ? 1 : 0)) / h);
    }

    /* Your whole army for the readiness drop: the form's army (every unit
     * counts 1, bunkers too: the user; help 6.2.4), or your jets + mechs +
     * tanks of the round form when they add up to more. null without it. */
    function armyPool(o) {
        const army = pos(o.army, null);
        return army === null ? null : Math.max(army, pos(o.myJ, 0) + pos(o.myM, 0) + pos(o.myT, 0));
    }
    /* The drop per 10 % of the army used, as entered. It follows the share of
     * your whole army now (the user: "only about the relative size of the
     * attacking units against the whole unit pool"), so a bigger army makes the
     * same raid a smaller share. (Until 9.12 a raised army raised the drop in
     * proportion; on #152 that charged the noční 175 turns against 108,8 seen,
     * while a share of the ~360 000 units you had then fits.) */
    const dropFor = drop => drop;

    /* Your readiness after an attack (the user, 9.12): the attack drops it at
     * once by drop × 10 × the share of the army sent (at least to 40 %), and
     * the attack's own 2 turns already bring it back by band, passively
     * ("81 % after nálety" was 75 % + 3 + 3; 80 % seen after ~52 % of the
     * army = 74 % + 3 + 3, so the drop is ~5 per 10 % of the army). Until
     * 9.12 the drop was fitted on the value seen after those 2 turns (3,9–4,5)
     * with no regain in them. readyDrop: right after the attack; readyAfter:
     * what you see after its 2 turns, which the re-ready starts from. smooth
     * (the planner's fractional count): non-decreasing in the value it starts
     * from, as a band edge can otherwise let a bigger raid end up to a point
     * higher (79,9 → 82,9 → 84,9 against 80 → 82 → 84). */
    const ATTACK_TURNS = 2;
    const readyDrop = (r, drop, share) => Math.max(M.READY_FLOOR, r - drop * share * 10);
    const regainRaw = x => { for (let t = 0; t < ATTACK_TURNS; t++) x = Math.min(100, x + readyGain(x)); return x; };
    let regainTab = null;
    function readyAfter(x, smooth) {
        if (!smooth) return regainRaw(x);
        if (!regainTab) {   // x on a 0,02 grid from 0 to 100, each the least of it and of every point above
            const n = Math.round(100 / READY_GRID), ys = new Float64Array(n + 1);
            for (let i = n; i >= 0; i--) { const y = regainRaw(i * READY_GRID); ys[i] = i < n && ys[i + 1] < y ? ys[i + 1] : y; }
            regainTab = ys;
        }
        if (x >= 100) return 100;
        const f = Math.max(0, x) / READY_GRID, i = Math.floor(f), w = f - i;
        return regainTab[i] + w * (regainTab[i + 1] - regainTab[i]);
    }

    /* A whole round. Returns null when his jets or either bonus is missing.
     * o (strings from the form are fine):
     *   J B Z land S pd hisPct w hisRank        the target (spy report)
     *   rH0          his readiness (%; hisPct is his defence at 100): his
     *                strength × rH0/100, your jets lost × (rH0/100)^0.9, as
     *                in the round planner; 100 when not given
     *   fortified    Opevněné vojenské základny: bases 5 % a raid (10 % when
     *                false; 5 % when not given)
     *   yourPct robo strateg nacionalista osvoboditel genLevel econFrom
     *   pa yourRank mozek line war               you
     *   prod army drop dotace target r0          production and readiness
     *   myJ myM myT  your units of the round form: the army is at least their
     *                sum (armyPool); the drop stays as entered, so a bigger army
     *                makes the same raid a smaller share (dropFor is the identity since 9.12)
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
        const po = flag(o.po, false), bW = po ? 1 : 0.5;   // his Protiletecká obrana (M.PO_*)
        const vlast = Math.max(0, num(o.vlast) || 0), vlastF = 1 + M.VLAST_LOSS * vlast;   // his Vlastenec level
        const gov = govOf(o.vlada);   // his vláda: spokojenost rate, bases maximum
        const hisAt = (z, s) => H0 * (1 + w + basesEffect(z, land, gov.zMul)) / (1 + w + basesEffect(Z0, land, gov.zMul))
            * (S0 === null ? 1 : spokF(s, gov.spokRate) / spokF(S0, gov.spokRate));
        const gens = { strateg: !!o.strateg, nacionalista: !!o.nacionalista, osvoboditel: !!o.osvoboditel };
        const econFrom = pos(o.econFrom, Infinity);
        const yoursAt = (i, pa, pd) => base * (i >= econFrom ? 1 : generalMul(gens, o.genLevel, pa, pd));

        const prod = pos(o.prod, 1150), army0 = armyPool(o);
        const dropIn = pos(o.drop, 5), drop = dropFor(dropIn, pos(o.army, 0), army0);
        const dotace = ['always', 'never'].includes(o.dotace) ? o.dotace : 'from90';
        const target = pos(o.target, 98), r0 = pos(o.r0, 100);
        // the most turns of one attack, its 2 included ("Nejvíc tahů na útok"; Infinity: re-ready to the target)
        const turnCap = Math.max(2, Math.floor(pos(o.turnCap, Infinity)));
        // his readiness (rH0, as the round planner): his strength × rH, your loss × rH^0.9; 1 = as before
        const rH = Math.min(100, pos(o.rH0, 100)) / 100;
        const margin = pos(o.margin, 1.2), raids = Math.min(30, Math.round(pos(o.raids, 10)));
        const cutoff = pos(o.cutoff, 80) / 100, refill = o.mode !== 'ready';
        const war = pos(o.war, 1), rankPen = rankPenalty(o.yourRank, o.hisRank), rank15 = num(o.yourRank) >= 15;
        const sends = Array.isArray(o.sends) ? o.sends : null;

        let J = J0, B = pos(o.B, 0), Z = Z0, S = S0 === null ? 100 : S0;
        let pa = pos(o.pa, null), pd = pos(o.pd, null);
        // rNow: your readiness at that raid (your strength × readyF)
        const need = (i, rNow) => {
            const H100 = hisAt(Z, S), H = H100 * rH, Y = yoursAt(i, pa || 1, pd || 0) * readyF(rNow, target);
            const unit = (J + bW * B) * H / Y, min = margin * unit, cap = CAP_RATIO * J;
            return { H, H100, Y, unit, min, cap };
        };
        const first = need(1, r0);
        const startIn = pos(o.start, null);
        const start = Math.max(startIn || 0, first.min);
        const want = n => Math.max(n.min, Math.min(start, n.cap));

        const whole = !!o.whole;
        let stock = start, army = army0, r = r0, bank = 0;
        let cumXp = 0, cumT = 0, cumPlayed = 0, cumLost = 0, cumKilled = 0;
        const rows = [];
        for (let i = 1; i <= raids && J >= 1; i++) {
            const n = need(i, r);
            const send = sends ? sends[i - 1] : Math.min(stock, want(n));
            if (!(send > 0)) break;
            const lj = killed(send, J);
            const lb = Math.min(M.BUNK_CAP * B, M.BUNK_K * send);
            const lz = basesK * Z * (po ? M.PO_BASES : 1);
            const la = M.LOSS_C * Math.pow(send, M.LOSS_N) * Math.pow(J + B / 2, M.LOSS_J) * Math.pow(n.H100 / n.Y, M.LOSS_R)
                * Math.pow(rH, K.NAL.RH_EXP) * (po ? M.PO_LOSS : 1) * vlastF;
            const D = M.PR_JET * lj + M.PR_BUNKER * lb + M.PR_BASE * lz, A = M.PR_JET * la;
            const xp = xpRaid({ D, A, pa, pd, war, mozek: o.mozek, line: o.line, rankPen, rank15 });
            const share = army > 0 ? send / army : null;
            const rDrop = share !== null ? readyDrop(r, drop, share) : null;
            const rAfter = rDrop === null ? null : readyAfter(rDrop, !whole);
            const rr = rAfter === null ? null : capReady((whole ? reReady : reReadyFrac)(rAfter, target, dotace), rAfter, turnCap, dotace);
            const readyTurns = rr ? rr.turns : Math.min(5, turnCap - 2);
            const row = {
                i, J, B, Z, S, H: n.H, Y: n.Y, unit: n.unit, min: n.min, cap: n.cap, send,
                strength: send / n.unit, econ: i >= econFrom, lj, lb, lz, la, xp, share, rBefore: r, rDrop, rAfter,
                readyTurns, capped: !!(rr && rr.capped), atCap: send >= n.cap * 0.999, bank,
            };
            // his side after the raid
            J -= lj; B -= lb; Z -= lz; if (S > M.SPOK_FLOOR) S -= M.SPOK * (S - M.SPOK_FLOOR);
            if (pd) pd -= D;
            // turns until the next raid: 2 for the attack (production runs), then re-ready,
            // or longer when the jets for the next raid are not there yet
            const after = stock - la;
            const nx = need(i + 1, rr ? rr.r : r);
            const needNext = sends ? (sends[i] || 0) : (refill ? want(nx) : nx.min);
            const fillTurns = Math.max(0, whole ? Math.ceil((needNext - after) / prod - 1e-9) : (needNext - after) / prod);
            // What the raid costs: the attack and the re-ready, or the turns that
            // make the jets you lost, whichever is longer. Jets made beyond the
            // losses (a long re-ready, the part of a whole turn) count for the
            // next raid's losses.
            const lossTurns = Math.max(0, (la - bank) / prod);
            const lossT = whole ? Math.ceil(lossTurns - 1e-9) : lossTurns;
            const cost = Math.max(2 + readyTurns, lossT);
            // Turns played until the next raid. "Doplnit": the cost, or longer while
            // the jets for the next send are not there yet - the losses rebuilt
            // before it, as the round planner plays (until 9.12 only the re-ready
            // and the jets for the next send; with the attack's 2 turns re-readying,
            // that played fewer turns than the round planner, and their prestiž and
            // readiness parted). "Nedoplňovat": only the re-ready (and the jets for
            // the next minimum), sending what is left; the losses are made later.
            const T = refill ? Math.max(cost, fillTurns) : Math.max(2 + readyTurns, fillTurns);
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
            // stopping after this raid: its total also counts the turns back to the target (debtTurns; 0 without the cap)
            const debt = turnCap < Infinity && rr ? debtTurns(r, target, dotace, whole) : 0;
            Object.assign(row, {
                fillTurns, T, cost, byLoss: lossT > 2 + readyTurns, stockAfter: stock,
                xpPerJet: xp !== null ? xp / la : null, xpPerTurn: xp !== null ? xp / cost : null,
                rEnd: r, debt, cumXp, cumT: cumT + debt, cumPlayed, cumLost, cumKilled, cumRate: xp !== null ? cumXp / (cumT + debt) : null,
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
            start, startShort: startIn !== null && startIn < first.min, rH: rH * 100,
            first, CAP_RATIO, readinessKnown: army0 !== null, army: army0,
            // the army raised to your jets + mechs + tanks of the round form, and the drop with it (null when not)
            po, vlast,
            armyRaised: army0 !== null && army0 > pos(o.army, 0) + 1e-9 ? { from: pos(o.army, 0), to: army0, drop: dropIn, dropTo: drop } : null,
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
     * lambda per turn or better. Each size's net is averaged with the sizes
     * within ±0,03× his strength (NEAR_WIN, at least the grid's neighbours;
     * netAvg): the net of neighbouring sizes wobbles by a few tenths of a %
     * (where raids reach his cap, where the round stops), and a review found
     * the size jumping 1,2× → 1,42× → 1,2× on single sizes at 99,0 % of the
     * best. Sizes whose average is within 1 % of the best average (NEAR) are
     * as good as equal (the laws are not that exact): the smallest of them is
     * the plan, unless the form names a start (then that plan, with the
     * recommended size beside it). The choice is made on a fine grid (0,01×
     * his strength, at most 150 sizes); the sizes shown (sweep) are ~10 from
     * the minimum to his cap and the recommended one.
     * near: the sizes within 1 % (lo … hi, as multiples of his strength; gap:
     * not every size between them), top: the size with the most net (any of
     * the grid), topAvg: the one with the best average, lim: the least
     * average within 1 %, minDef: how much the minimum's own net falls short
     * of top's (0 when its average is within 1 %, 1 when it does not pay a
     * raid), win: the averaging window. */
    const NEAR = 0.01, NEAR_WIN = 0.03;
    function planBest(o) {
        const opt = Object.assign({}, o, { start: '', lambda: '' });
        const lo = planRound(opt);
        if (!lo || !lo.rows.length || lo.rows[0].xp === null) return lo && { plan: planRound(o), run: planRound(Object.assign({}, o, { whole: true })), sweep: [], bestIdx: -1, lambda: null, near: null };
        const unit = lo.first.unit, minR = lo.first.min / unit, capR = lo.first.cap / unit;
        const ratios = [minR], fine = [];
        const df = capR > minR ? Math.max(0.01, (capR - minR) / 150) : 0;
        if (capR > minR) {
            const step = Math.max(0.05, (capR - minR) / 9);
            for (let x = minR + step; x < capR - 0.01; x += step) ratios.push(x);
            ratios.push(capR);
            for (let x = minR + df; x < capR - 1e-9; x += df) fine.push(x);
        }
        const at = x => Object.assign(planRound(Object.assign({}, opt, { start: x * unit })), { ratio: x });
        const shown = ratios.map(at), grid = fine.map(at);
        const own = pos(o.start, null) !== null ? planRound(Object.assign({}, o, { lambda: '' })) : null;
        const all = shown.concat(grid, own ? [own] : []);
        const lambda = (pos(o.cutoff, 80) / 100) * Math.max(...all.map(p => p.lead));
        all.forEach(p => { p.lambda = lambda; p.stop = stopAt(p.rows, lambda); p.net = netAt(p.rows, p.stop, lambda); });
        // every size of the grid and the shown ones, smallest first; each net averaged with its neighbours
        const cands = shown.concat(grid).sort((a, b) => a.start - b.start);
        const win = Math.max(NEAR_WIN, 1.5 * df);
        // (a start of your own: averaged with the grid sizes around it)
        const avgAt = (x, self) => {
            let sum = self ? self.net : 0, k = self ? 1 : 0;
            cands.forEach(p => { if (Math.abs(p.ratio - x) <= win + 1e-9) { sum += p.net; k++; } });
            return sum / k;
        };
        cands.forEach(q => { q.netAvg = avgAt(q.ratio); });
        if (own) { own.ratio = own.start / unit; own.netAvg = avgAt(own.ratio, own); }
        const top = cands.reduce((a, q) => (q.net > a.net + 1e-9 ? q : a));
        const topAvg = cands.reduce((a, q) => (q.netAvg > a.netAvg + 1e-9 ? q : a));
        const lim = topAvg.netAvg - NEAR * Math.abs(topAvg.netAvg) - 1e-9;
        const ri = cands.findIndex(q => q.netAvg >= lim), rec = cands[ri];
        let hi = ri;
        cands.forEach((q, k) => { if (q.netAvg >= lim) hi = k; });
        // (minDef: the minimum's own net against the size with the most, both in the sizes table; 1 when the minimum
        // does not pay a raid. The recheck: its one-sided average said "o 100,0 % hůř" where the table said "nevyplatí se")
        const near = { lo: rec.ratio, hi: cands[hi].ratio, top, topAvg, lim, count: cands.filter(q => q.netAvg >= lim).length,
            gap: cands.slice(ri, hi + 1).some(q => q.netAvg < lim), step: df, win,
            minDef: ri > 0 && top.net > 0 ? 1 - (cands[0].stop > 0 ? Math.max(0, cands[0].net) : 0) / top.net : 0 };
        // the table: the shown sizes and the recommended one
        const sweep = shown.includes(rec) ? shown : shown.concat([rec]).sort((a, b) => a.start - b.start);
        const bestIdx = sweep.indexOf(rec);
        const plan = own || rec;
        // the chosen plan as a real run: whole turns, stopped where the averages said
        // (a start of yours below the minimum: the run starts at the minimum, and says so)
        const run = planRound(Object.assign({}, o, { start: plan.start, whole: true, lambda }));
        run.stop = Math.min(plan.stop, run.rows.length); run.net = netAt(run.rows, run.stop, lambda);
        run.startShort = plan.startShort;
        return { plan, run, own: !!own, sweep, bestIdx, lambda, near, cands };
    }

    /* ------------------------------------------------------ the combined round
     *
     * One target, three attack types, one block per type in any of the 6
     * orders: týl (tanks against tanks), noční tažení (mechs against mechs) and
     * taktický nálet (jets against jets + ½ bunkers). analyza/README.md "A
     * whole round" has the evidence; in short:
     *   - his multiplier = H100 × his readiness/100 (help 6.2.4). H100 = 1 +
     *     his tactical defence (the calculator reads it at readiness 100),
     *     decayed by his bases and spokojenost as in planRound. Yours = (1 +
     *     bonus) × general × Robokracie 1.2 (noční and nálet only, not týl;
     *     help 5.3). His strength in units = his units × his ÷ yours.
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
     *   - turns: as planRound, with readiness dropping by drop × 10 × sent ÷
     *     army, every unit counting 1 (the user; help 6.2.4: the more of the
     *     army attacks, the more it drops), the army being all your units with
     *     bunkers (at least your jets + mechs + tanks of the form, the drop
     *     drop as entered: a bigger army is a smaller share) and growing by production minus
     *     losses, as in planRound; and one production pool
     *     rebuilding every unit (jets, mechs 1 600, tanks 862 per turn),
     *     banked in turns (bankAcross false: each attack type keeps its own
     *     bank). Plans are chosen in whole turns, as played.
     *   - he plays no turns during the round (.ghost: none in his 6 nálet
     *     rounds; #49 and #152: none in 3 more).
     *   - your attack general: the nálet form's econFrom counts nálety only.
     */
    const K = {
        MIN_SEND: 200,
        TYL: { LOSS: 0.08, CT: 0.386, DRIFT: 0.99, RHO: 1, CAP: 0.5, PR: 5, XP: { c: 0.32, floor: 150, cut: 0.15 } },
        DROP: { K: 0.30, CAP: 9, FLOOR: 68 },
        NOC: {
            H6: 1.1, KN: 0.031, CN: 0.091,
            SX: 0.08, WX: 10, ST: 0.12, WT: 3, SF: 0.12, WF: 4, SM: 0.04, SZ: 0.12,
            PR_X: 1, PR_T: 5, PR_J: 3.5, PR_Z: 5, PR_M: 2.7, XP: { c: 0.25, floor: 0, cut: 0.15, step: 0.875 },
        },
        NAL: { RH_EXP: 0.9, XP: { c: M.XP_C, floor: M.XP_FLOOR, cut: M.LINE_CUT } },
        // the longest block of each type the search tries (spec 6: týl 10, noční 20, nálet 14)
        MAX: { T: 10, N: 20, A: 14 },
        // noční 'sat': the send at which his soldiers, tanks and jets lost reach
        // their caps, recomputed each raid (not a multiple of his mechs, so it
        // stays when he has almost none); the held multiples stop there too
        POL: { T: ['min', 'all'], N: [1.2, 1.5, 2, 3, 'sat', 'all'], A: [1.2, 1.4, 1.7, 2, 2.5] },
        MY_J: 80000, PROD_M: 1600, PROD_T: 862,
        // the page waits while it plans: the search with the other setting of "Výroba během útoků jde do zásoby i pro
        // další typ útoku" (about as long as the round's own) runs only when the whole plan stays within this many ms
        BUDGET_MS: 1200,
    };
    // the nálet planner's raids (by the round's laws) stand for the nálet alone within this many turns' worth of the best
    // nálet alone (whole turns move two plans' totals apart by up to a turn or two: the planner's own help says so)
    const PIN_TOL = 1.5;
    const TYPES = ['T', 'N', 'A'];
    const BIT = { T: 1, N: 2, A: 4 };
    const TIDX = { T: 0, N: 1, A: 2 };
    /* the families of plans, by the types they use, in the order the page lists them */
    const FAMS = [
        { key: 'A', bits: 4 }, { key: 'TA', bits: 5 }, { key: 'N', bits: 2 }, { key: 'TN', bits: 3 },
        { key: 'NA', bits: 6 }, { key: 'TNA', bits: 7 }, { key: 'T', bits: 1 },
    ];
    const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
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
        const fortified = flag(o.fortified, true), po = flag(o.po, false), vlast = Math.max(0, num(o.vlast) || 0);
        const known = { J: finite(o.J) && num(o.J) >= 0, T: finite(o.T) && num(o.T) >= 0, M: finite(o.M) && num(o.M) >= 0, X: finite(o.X) && num(o.X) >= 0 };
        const c = {
            H0, land, w, Z0, S0, gov: govOf(o.vlada),
            h6: num(o.hisRank) >= 6 ? K.NOC.H6 : 1, fortified, po, vlast, vlastF: 1 + M.VLAST_LOSS * vlast,
            basesA: fortified ? M.BASES : M.BASES_OPEN, basesN: fortified ? K.NOC.SZ / 2 : K.NOC.SZ,
            base, baseR: base * (o.robo ? M.ROBO : 1),
            gens: { strateg: !!o.strateg, nacionalista: !!o.nacionalista, osvoboditel: !!o.osvoboditel },
            // the nálet form's "no attack general from raid N": its raid N is the round's N-th nálet
            genLevel: o.genLevel, econFrom: pos(o.econFrom, Infinity),
            war: pos(o.war, 1), mozek: !!o.mozek, line: !!o.line, rankPen: rankPenalty(o.yourRank, o.hisRank), rank15: num(o.yourRank) >= 15,
            prod: pos(o.prod, 1150), prodM: pos(o.prodM, K.PROD_M), prodT: pos(o.prodT, K.PROD_T),
            army: null, armyIn: pos(o.army, null), drop: pos(o.drop, 5), turnCap: Math.max(2, Math.floor(pos(o.turnCap, Infinity))),
            dotace: ['always', 'never'].includes(o.dotace) ? o.dotace : 'from90', target: pos(o.target, 98),
            // the turn limit in whole turns, as the round is played (at least 1: 0.5 is not "0 turns")
            margin: pos(o.margin, 1.2), cutoff: pos(o.cutoff, 80) / 100, maxTurns: Math.max(1, Math.floor(pos(o.maxTurns, Infinity))),
            myJ: o.myJ === undefined ? K.MY_J : pos(o.myJ, 0), myM: pos(o.myM, 0), myT: pos(o.myT, 0),
            // production made beyond the losses during one type's raids also rebuilds another type's (the round form's checkbox)
            bankAcross: flag(o.bankAcross, true),
            known,
        };
        c.den = 1 + w + basesEffect(Z0, land, c.gov.zMul);
        c.spok0 = S0 === null ? 1 : spokF(S0, c.gov.spokRate);
        c.can = { T: known.T && c.myT > 0, N: known.M && known.X && c.myM > 0, A: known.J && c.myJ > 0 };
        c.have = { T: c.myT, N: c.myM, A: c.myJ };
        // the whole army for the readiness drop: at least your jets, mechs and tanks of the form,
        // the drop as entered (dropFor is the identity since 9.12: the share of the whole army counts)
        c.units = c.myJ + c.myM + c.myT;
        c.army = c.armyIn === null ? null : Math.max(c.armyIn, c.units);
        c.dropIn = c.drop; c.drop = dropFor(c.dropIn, c.armyIn, c.army);
        const s = {
            J: known.J ? num(o.J) : 0, B: pos(o.B, 0), Z: Z0, S: S0 === null ? 100 : S0,
            T: known.T ? num(o.T) : 0, M: known.M ? num(o.M) : 0, X: known.X ? num(o.X) : 0,
            rH: Math.min(100, pos(o.rH0, 100)), pd: pos(o.pd, 0), pa: pos(o.pa, 0),
            r: Math.min(100, pos(o.r0, 100)), army: c.army || 0,
            bank: 0, xp: 0, turns: 0, raids: 0, kT: 0, kA: 0, start: 0, held: 0,
            lostJ: 0, lostM: 0, lostT: 0, fails: 0, debt: 0,
        };
        return { c, s };
    }
    const cloneState = s => ({
        J: s.J, B: s.B, Z: s.Z, S: s.S, T: s.T, M: s.M, X: s.X, rH: s.rH, pd: s.pd, pa: s.pa,
        r: s.r, army: s.army, bank: s.bank, xp: s.xp, turns: s.turns, raids: s.raids, kT: s.kT, kA: s.kA, start: s.start, held: s.held,
        lostJ: s.lostJ, lostM: s.lostM, lostT: s.lostT, fails: s.fails, debt: s.debt,
    });

    /* His multiplier at readiness 100, at his current bases and spokojenost. */
    const hisH100 = (c, s) => c.H0 * (1 + c.w + basesEffect(s.Z, c.land, c.gov.zMul)) / c.den
        * (c.S0 === null ? 1 : spokF(s.S, c.gov.spokRate) / c.spok0);
    /* Yours in this raid: Robokracie for noční and nálet; no attack general
     * from the econFrom-th nálet on (týl and noční keep it); × readyF at your
     * readiness now (below the target only when "Nejvíc tahů na útok" cut
     * the re-ready, or the round starts lower). */
    const econAt = (c, s, type) => type === 'A' && s.kA + 1 >= c.econFrom;
    const ourY = (c, s, type) => (type === 'T' ? c.base : c.baseR)
        * (econAt(c, s, type) ? 1 : generalMul(c.gens, c.genLevel, s.pa || 1, s.pd || 0)) * readyF(s.r, c.target);
    /* His readiness lost in one won týl: 100 → 91, 84, 79, 75, 72, 70, 69, 68. */
    const tylDrop = r => r <= K.DROP.FLOOR ? 0
        : Math.min(K.DROP.CAP, Math.ceil(K.DROP.K * (r - K.DROP.FLOOR) - 1e-9), r - K.DROP.FLOOR);
    const xpOf = (c, D, A, s, t, failed) => (s.pa > 0 && s.pd > 0)
        ? xpCore(D, A, s.pa, s.pd, c.war, c.mozek, c.line, c.rankPen, t.c, t.floor, t.cut, failed, t.step, c.rank15) : null;
    const isFixed = pol => pol !== null && typeof pol === 'object';

    /* The least you must send of a type now: the margin over his strength
     * (týl and noční at least 200). The raids below use the same numbers. */
    function minSend(c, s, type) {
        const H100 = hisH100(c, s), H = H100 * (s.rH / 100);
        if (type === 'T') return Math.max(K.MIN_SEND, c.margin * (s.T >= 1 ? s.T * H / ourY(c, s, 'T') : 0));
        if (type === 'N') return Math.max(K.MIN_SEND, c.margin * (s.M * (H * c.h6 / ourY(c, s, 'N'))));
        return c.margin * ((s.J + (c.po ? 1 : 0.5) * s.B) * H / ourY(c, s, 'A'));
    }

    /* What the search needs of a raid (bare: a search plays over a million
     * raids, so it makes no rows): one shared object, filled by the raids
     * below and read by raidTurns before the next raid. */
    const BARE = { type: 'A', send: 0, lost: 0, xp: null, A: 0 };
    const bareRow = (type, send, lost, xp, A) => { BARE.type = type; BARE.send = send; BARE.lost = lost; BARE.xp = xp; BARE.A = A; return BARE; };
    /* The k-th týl's drift 0.99^(k−1), and your nálet loss factor at his
     * readiness (it changes only with a týl), kept as computed. */
    const DRIFT = [];
    const driftAt = k => (DRIFT[k] !== undefined ? DRIFT[k] : (DRIFT[k] = Math.pow(K.TYL.DRIFT, k - 1)));
    let rhKey = NaN, rhVal = 1;
    const rhLoss = rH => { if (rH !== rhKey) { rhKey = rH; rhVal = Math.pow(rH / 100, K.NAL.RH_EXP); } return rhVal; };

    /* One týl. pol: 'min' (margin × his strength, recomputed every raid),
     * 'all' (every tank) or { send } (a given send, tests). Returns the raid
     * and moves s on; null when you have fewer tanks than the minimum. */
    function raidTyl(c, s, pol, bare) {
        const H100 = hisH100(c, s), H = H100 * (s.rH / 100), Y = ourY(c, s, 'T');
        const unit = s.T >= 1 ? s.T * H / Y : 0, min = Math.max(K.MIN_SEND, c.margin * unit);
        const fixed = isFixed(pol);
        const send = fixed ? pol.send : pol === 'all' ? c.myT : min;
        if (!(send > 0) || (!fixed && !(c.myT >= min - 1e-6))) return null;
        // a send of exactly his strength (margin 1) comes out as ρ 0.9999999999999999
        const rho = s.T >= 1 ? send * Y / (s.T * H) : Infinity, ok = rho >= K.TYL.RHO - 1e-9;
        const k = s.kT + 1, dr = driftAt(k);
        const lost = K.TYL.LOSS * send * c.vlastF;
        const kappa = K.TYL.CT * Y / H100 * dr;
        const kt = Math.min(K.TYL.CAP * s.T, kappa * lost * 100 / s.rH);
        const drop = ok ? tylDrop(s.rH) : 0;
        const D = K.TYL.PR * kt, A = K.TYL.PR * lost;
        const x = xpOf(c, D, A, s, K.TYL.XP, !ok), xp = x === null ? null : x * dr;
        const row = bare ? bareRow('T', send, lost, xp, A) : {
            type: 'T', k, send, rho, ok, unit, min, his: s.T, rH: s.rH, H, H100, Y, kappa,
            kt, drop, lost, D, A, xp,
            i: 0, block: 0, rBefore: 0, rDrop: null, rAfter: null, share: null, army: 0, readyTurns: 0, capped: false, lossTurns: 0, cost: 0,
            byLoss: false, bank: 0, xpPerTurn: null, rEnd: 0, debt: 0, cumXp: 0, cumT: 0,   // set by raidTurns (one object shape)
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
    function raidNocni(c, s, pol, first, bare) {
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
        const lost = K.NOC.CN * send * u * c.vlastF;
        const D = K.NOC.PR_X * kx + K.NOC.PR_T * kt + K.NOC.PR_J * kf + K.NOC.PR_Z * kz + K.NOC.PR_M * km;
        const A = K.NOC.PR_M * lost, xp = xpOf(c, D, A, s, K.NOC.XP, false);
        const row = bare ? bareRow('N', send, lost, xp, A) : {
            type: 'N', send, rho: unit > 0 ? send / unit : Infinity, ok: true, unit, min, u, sat, his: s.M, rH: s.rH,
            H, H100, Y, k, kx, kt, kf, kz, km, lost, D, A, xp,
            i: 0, block: 0, rBefore: 0, rDrop: null, rAfter: null, share: null, army: 0, readyTurns: 0, capped: false, lossTurns: 0, cost: 0,
            byLoss: false, bank: 0, xpPerTurn: null, rEnd: 0, debt: 0, cumXp: 0, cumT: 0,   // set by raidTurns (one object shape)
        };
        s.X -= kx; s.T -= kt; s.J -= kf; s.Z -= kz; s.M -= km; if (s.pd) s.pd -= D;
        s.lostM += lost;
        return row;
    }

    /* One nálet, by planRound's laws. pol: a multiple of his strength at the
     * block's first raid, 'cap' (his 16 % cap) or 'all' (every jet), held
     * while above the minimum and under his cap; or { send }. */
    function raidNalet(c, s, pol, first, bare) {
        if (!(s.J >= 1)) return null;
        const H100 = hisH100(c, s), H = H100 * (s.rH / 100), Y = ourY(c, s, 'A');
        const unit = (s.J + (c.po ? 1 : 0.5) * s.B) * H / Y, min = c.margin * unit, cap = CAP_RATIO * s.J;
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
        const lz = c.basesA * s.Z * (c.po ? M.PO_BASES : 1);
        const lost = M.LOSS_C * Math.pow(send, M.LOSS_N) * Math.pow(s.J + s.B / 2, M.LOSS_J)
            * Math.pow(H100 / Y, M.LOSS_R) * rhLoss(s.rH) * (c.po ? M.PO_LOSS : 1) * c.vlastF;
        const D = M.PR_JET * lj + M.PR_BUNKER * lb + M.PR_BASE * lz, A = M.PR_JET * lost, xp = xpOf(c, D, A, s, K.NAL.XP, false);
        const row = bare ? bareRow('A', send, lost, xp, A) : {
            type: 'A', k: s.kA + 1, send, rho: send / unit, ok: true, unit, min, cap, his: s.J, hisB: s.B, rH: s.rH,
            H, H100, Y, lj, lb, lz, lost, D, A, xp, atCap: send >= cap * 0.999, econ: econAt(c, s, 'A'),
            i: 0, block: 0, rBefore: 0, rDrop: null, rAfter: null, share: null, army: 0, readyTurns: 0, capped: false, lossTurns: 0, cost: 0,
            byLoss: false, bank: 0, xpPerTurn: null, rEnd: 0, debt: 0, cumXp: 0, cumT: 0,   // set by raidTurns (one object shape)
        };
        s.J -= lj; s.B -= lb; s.Z -= lz; if (s.S > M.SPOK_FLOOR) s.S -= M.SPOK * (s.S - M.SPOK_FLOOR);
        if (s.pd) s.pd -= D;
        s.lostJ += lost; s.kA++;
        return row;
    }

    /* The turns a raid costs, as planRound counts them: 2 for the attack and
     * the re-ready to the target, or the turns that rebuild the units lost,
     * whichever is longer. One production pool makes every unit; turns made
     * beyond earlier losses are banked for later ones, of any type. Your army
     * grows by what the raid's turns make minus what it lost (planRound: the
     * share sent, and so the readiness drop, falls as it grows). whole: whole
     * turns, as a real run is played (the planner chooses in these);
     * otherwise fractions of a turn. Moves s on (the search's bare raid: only
     * s). */
    function raidTurns(c, s, row, whole) {
        const t = row.type;
        const prodU = t === 'A' ? c.prod : t === 'T' ? c.prodT : c.prodM;
        const army = s.army > 0 ? s.army : 0;
        let readyTurns = Math.min(5, c.turnCap - 2), share = null, rDrop = null, rAfter = null, r = s.r, capped = false;
        if (army) {
            share = row.send / army;
            rDrop = readyDrop(s.r, c.drop, share);
            rAfter = readyAfter(rDrop, !whole);
            const rr = capReady(whole ? reReady(rAfter, c.target, c.dotace) : reReadyFrac(rAfter, c.target, c.dotace), rAfter, c.turnCap, c.dotace);
            readyTurns = rr.turns; r = rr.r; capped = !!rr.capped;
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
        const rBefore = s.r;
        s.r = r;
        // the turns back to the target if the plan stops here (debtTurns; 0 without the cap)
        s.debt = c.turnCap < Infinity && army ? debtTurns(r, c.target, c.dotace, whole) : 0;
        if (s.pa) s.pa += t === 'A' ? M.PR_JET * (c.prod * cost - row.lost) : M.PR_JET * c.prod * cost - row.A;
        s.xp += row.xp || 0; s.turns += cost; s.raids++;
        if (row === BARE) return row;
        row.rBefore = rBefore; row.army = army; row.capped = capped;
        row.i = s.raids; row.share = share; row.rDrop = rDrop; row.rAfter = rAfter; row.readyTurns = readyTurns;
        row.lossTurns = lossTurns; row.cost = cost; row.byLoss = lossT > 2 + readyTurns; row.bank = bank;
        row.xpPerTurn = row.xp !== null ? row.xp / cost : null; row.cumXp = s.xp; row.cumT = s.turns + s.debt;
        row.rEnd = r; row.debt = s.debt;
        return row;
    }

    /* One raid of a type and its turns; null when it is not possible (bare:
     * the search's, no row; what it returns is overwritten by the next). */
    function stepRound(c, s, type, pol, first, whole, bare) {
        const row = type === 'T' ? raidTyl(c, s, pol, bare) : type === 'N' ? raidNocni(c, s, pol, first, bare) : raidNalet(c, s, pol, first, bare);
        return row && raidTurns(c, s, row, whole);
    }

    /* A plan played from s0: blocks [{ type, pol, n }] in order. A block stops
     * early when its next raid is not possible. Without c.bankAcross each
     * attack type keeps its own production bank: it is put aside when the
     * type changes and back when the type returns (a týl split's second
     * nálet block gets what the first one banked; a review: it lost it). */
    function replayRound(c, s0, blocks, whole) {
        const s = cloneState(s0), rows = [], banks = {};
        blocks.forEach((b, bi) => {
            if (!c.bankAcross && bi > 0 && blocks[bi - 1].type !== b.type) {
                banks[blocks[bi - 1].type] = s.bank;
                s.bank = banks[b.type] || 0;
            }
            for (let k = 0; k < b.n; k++) {
                const row = stepRound(c, s, b.type, b.pol, k === 0, whole);
                if (!row) break;
                row.block = bi; rows.push(row);
            }
        });
        const turns = s.turns + s.debt;
        return { rows, end: s, xp: s.xp, turns, raids: s.raids, rate: turns > 0 ? s.xp / turns : 0, debt: s.debt };
    }

    /* Every plan: blocks of distinct types, any order, every policy and every
     * length (1 … K.MAX). A block's raids depend only on the state it starts
     * from and its policy, so each block runs once from each state and every
     * prefix of it is a plan; the next block starts from a copy. All in whole
     * turns, as the round is played: plans past maxTurns are dropped (and their
     * longer versions). Also the least send of each type at every state a
     * block of it could start from. */
    /* The plans found: XP, turns, raids, family and code in typed arrays (a
     * search can find a million), and room for their nets (storeNets). The extra
     * searches of one planCombined take the arrays its main search is done
     * with (spare): they need not grow them again. */
    let spare = null;
    function planStore() {
        if (spare) { const Q = spare; spare = null; Q.n = 0; return Q; }
        const P = { n: 0, size: 1 << 12, net: null };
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
    /* Over every plan of a store, in small functions of their own (they run
     * optimized; inside planCombined a pass over a million plans took up to
     * 5× longer): whether any plan has týl or noční; the plan with q's raids,
     * XP and turns (−1: none); the best XP per turn of every plan, of those
     * with ≥ 3 raids, and of nálety alone with ≥ 3 raids (skip: the nálet
     * planner's own run); every plan's net at the bar (kept in the store). */
    function storeOthers(P) {
        for (let i = 0; i < P.n; i++) if (P.fam[i] !== BIT.A) return true;
        return false;
    }
    function storeFind(P, q) {
        const fam = P.fam, raids = P.raids, t = P.t, xp = P.xp;
        for (let i = 0; i < P.n; i++) {
            if (fam[i] === BIT.A && raids[i] === q.n && Math.abs(t[i] - q.turns) < 1e-6 && Math.abs(xp[i] - q.xp) <= 1e-6 * q.xp) return i;
        }
        return -1;
    }
    function storeRates(P, skip) {
        const fam = P.fam, raids = P.raids, t = P.t, xp = P.xp;
        let rate3 = 0, rateAny = 0, rateA3 = 0;
        for (let i = 0; i < P.n; i++) {
            if (i === skip) continue;
            const r = xp[i] / t[i];
            if (r > rateAny) rateAny = r;
            if (raids[i] >= 3 && r > rate3) rate3 = r;
            if (fam[i] === BIT.A && raids[i] >= 3 && r > rateA3) rateA3 = r;
        }
        return [rate3, rateAny, rateA3];
    }
    /* the most net of the live plans; the live plans netting at least lim, but skip */
    function storeTop(P, net, live) {
        let top = -Infinity;
        for (let i = 0; i < P.n; i++) if (live(i) && net[i] > top) top = net[i];
        return top;
    }
    function storeAbove(P, net, lim, skip, live) {
        const out = [];
        for (let i = 0; i < P.n; i++) {
            if (i === skip || !live(i) || net[i] < lim) continue;
            out.push(i);
        }
        return out;
    }
    function storeNets(P, lambda) {
        if (!P.net || P.net.length < P.n) P.net = new Float64Array(P.size);
        const net = P.net, t = P.t, xp = P.xp;
        for (let i = 0; i < P.n; i++) net[i] = xp[i] - lambda * t[i];
        return net;
    }

    const EVERY = () => true;   // every plan (choose skips the call)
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
                    unit = (from.J + (c.po ? 1 : 0.5) * from.B) * hisH100(c, from) * (from.rH / 100) / ourY(c, from, 'A');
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
                    // a new block is a new type: without bankAcross the bank starts empty
                    if (!c.bankAcross) s.bank = 0;
                    const maxN = K.MAX[t], tc = (TIDX[t] + 1) * 512 + pi * 32;
                    for (let n = 1; n <= maxN; n++) {
                        if (!stepRound(c, s, t, pol, n === 1, true, true)) break;
                        if (s.turns > c.maxTurns + 1e-9) break;
                        used[t] = true;
                        const cd = code + mult * (tc + n);
                        // its total with the turns back to the target (s.debt, with the cap only)
                        if (s.turns + s.debt <= c.maxTurns + 1e-9) P.push(s.xp, s.turns + s.debt, s.raids, f2, cd);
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

    /* The nálet alone as the nálet planner (planBest) plans it: its run up to
     * its stop (n raids). why: 'myJ' (it sends more jets than you have), 'zero'
     * (not even its first raid pays); then neither below. own: that run in the
     * planner's own numbers (planRound, whole turns), the raids that fit the
     * turn limit by its count (cut: fewer than n); planCombined shows it as it
     * is when only nálet is possible. same: the same sends played by the
     * round's laws (raidTurns), the raids that fit the turn limit by the
     * round's count (cut), more: the planner's later raids by those laws;
     * null when one of the sends is not possible by them (step: which raid).
     * planRound plays the turns until the next raid (the re-ready, or the jets
     * for the next send), the round each raid's cost (the re-ready, or the
     * turns that rebuild its losses), and both grow your army, readiness and
     * prestiž by those: where a raid is loss-bound and the next send smaller,
     * the planner plays fewer turns than it counts (the rest of the rebuild
     * later), so its readiness recovers less and your prestiž grows less (more
     * XP a raid); the same sends come out apart (1 979 random inputs, 8.12):
     * by the round's laws less XP in 1 085, more in 52 (the planner waits for
     * a bigger send: the economic general), fewer turns in 210, more in 8;
     * under 1 % XP in two thirds, with fewer than 10 raids under 2 % in 9 of
     * 10, with 10 or more ~3 % in the median and over 10 % in a tenth, at most
     * ~29 % and 11 turns. With týl or noční possible the round uses only
     * same (one accounting). ownAt(j): the planner's own totals after its j-th
     * raid (gap: the turns it plays before its j-th raid less those it counts
     * for the raids before it). */
    function naletPlan(c, s0, nb, ratio, pols) {
        if (!nb || ratio === null || !nb.run || !nb.run.rows.length || nb.run.rows[0].xp === null) return null;
        const n = nb.run.stop, rows = nb.run.rows.slice(0, n);
        const R = nb.run.rows;
        const out = { n, maxSend: Math.max(R[0].send, ...rows.map(r => r.send)), pi: Math.max(0, pols.A.indexOf(ratio)),
            why: null, own: null, same: null, step: null,
            ownAt: j => ({ xp: R[j - 1].cumXp, turns: R[j - 1].cumT, gap: j > 1 ? R[j - 2].cumPlayed - (R[j - 2].cumT - (R[j - 2].debt || 0)) : 0 }) };
        if (out.maxSend > c.myJ + 1e-6) { out.why = 'myJ'; return out; }
        if (n === 0) { out.why = 'zero'; return out; }
        let k = n;
        while (k > 0 && rows[k - 1].cumT > c.maxTurns + 1e-9) k--;
        if (k > 0) {
            // planRound's rows as the round's (his readiness stays at its start without a týl)
            const rr = rows.slice(0, k).map(r => ({
                type: 'A', k: r.i, i: r.i, block: 0, send: r.send, rho: r.strength, ok: true, unit: r.unit, min: r.min, cap: r.cap,
                his: r.J, hisB: r.B, rH: s0.rH, H: r.H, Y: r.Y, lj: r.lj, lb: r.lb, lz: r.lz, lost: r.la, D: null, A: null,
                xp: r.xp, atCap: r.atCap, econ: r.econ, rBefore: r.rBefore, rDrop: r.rDrop, rAfter: r.rAfter, share: r.share,
                army: r.share > 0 ? r.send / r.share : 0, readyTurns: r.readyTurns, capped: r.capped, lossTurns: r.la / c.prod, cost: r.cost,
                byLoss: r.byLoss, bank: r.bank / c.prod, xpPerTurn: r.xpPerTurn, rEnd: r.rEnd, debt: r.debt, cumXp: r.cumXp, cumT: r.cumT,
            }));
            const last = rr[k - 1];
            out.own = { n: k, cut: k < n, xp: last.cumXp, turns: last.cumT, run: { rows: rr, xp: last.cumXp, turns: last.cumT, raids: k, rate: last.cumXp / last.cumT } };
        }
        // the same sends by the round's laws, every raid of the planner's run (those past its stop: "keep going")
        const rp = replayRound(c, s0, nb.run.rows.map(r => ({ type: 'A', pol: { send: r.send }, n: 1 })), true);
        rp.rows.forEach(r => { r.block = 0; });
        if (rp.rows.length < n) { out.step = rp.rows.length + 1; return out; }
        let j = n;
        while (j > 0 && rp.rows[j - 1].cumT > c.maxTurns + 1e-9) j--;
        if (j > 0 && rp.rows[j - 1].cumXp > 0) {
            const sr = rp.rows.slice(0, j), last = sr[j - 1];
            out.same = { n: j, cut: j < n, xp: last.cumXp, turns: last.cumT, more: rp.rows.slice(j),
                run: { rows: sr, xp: last.cumXp, turns: last.cumT, raids: j, rate: last.cumXp / last.cumT } };
        }
        return out;
    }

    /* Týl as soon as it is possible (planCombined, after the search): the
     * plan's nálet block before its týl block, split around the týl - A k,
     * týl, A rest, then the other blocks - for every k, each played in whole
     * turns (the rest of the nálet block starts its size again). Returns null
     * when the plan has no nálet block before a týl block; else first (after
     * how many of that block's nálety a týl is first possible; null when not
     * within the block), need0 and needFirst (the least týl at his start and
     * there), the best split, the plan's own net (baseNet), every split tried,
     * and adopt (the best split nets more than tol above the plan). */
    function splitTyl(c, s0, plan, lambda, tol) {
        const bl = plan.blocks, ai = bl.findIndex(b => b.type === 'A'), ti = bl.findIndex(b => b.type === 'T');
        if (ai < 0 || ti < ai) return null;
        const A = bl[ai], T = bl[ti], want = bl.reduce((a, b) => a + b.n, 0);
        let first = null, needFirst = null;
        {
            const s = cloneState(s0);
            let ok = true;
            for (let bi = 0; bi < ai && ok; bi++) for (let k = 0; k < bl[bi].n && ok; k++) ok = !!stepRound(c, s, bl[bi].type, bl[bi].pol, k === 0, true);
            for (let k = 0; ok && k <= A.n; k++) {
                const need = minSend(c, s, 'T');
                if (c.have.T >= need - 1e-6) { first = k; needFirst = need; break; }
                if (k < A.n) ok = !!stepRound(c, s, 'A', A.pol, k === 0, true);
            }
        }
        const play = blocks => { const r = replayRound(c, s0, blocks, true); return r.raids === want && r.turns <= c.maxTurns + 1e-9 ? r : null; };
        const base = play(bl), baseNet = base ? base.xp - lambda * base.turns : -Infinity;
        const rest = bl.slice(ai + 1).filter(b => b !== T);
        let best = null;
        const tries = [];
        if (first !== null) {
            for (let k = first; k < A.n; k++) {
                const blocks = bl.slice(0, ai).concat(k ? [Object.assign({}, A, { n: k })] : [], [T, Object.assign({}, A, { n: A.n - k })], rest);
                const r = play(blocks);
                if (!r) continue;
                const net = r.xp - lambda * r.turns;
                tries.push({ k, net, xp: r.xp, turns: r.turns });
                if (!best || net > best.net) best = { k, blocks, xp: r.xp, turns: r.turns, net };
            }
        }
        return { first, n: A.n, need0: minSend(c, s0, 'T'), needFirst, best, baseNet, tries, adopt: !!best && best.net > baseNet + tol };
    }

    /* Why the plan's blocks come where they do (the lines under the round's
     * verdict). For each block that is not possible at his start:
     * after which raid of the plan it first is (k, the types before it), what
     * it needs at his start (need0), there (needK) and at its own start in the
     * plan (needOwn), and your stock. For each block but the last: the raids
     * at its end that together give less than the bar per turn (from … to: the
     * trailing raids with the least XP − bar × turns; a review: only the last
     * raid below the bar was named, though the ones before it were too), and
     * what they do for the later blocks - the next block possible only after
     * one of them (enables), his multiplier lower by cut, production banked in
     * turns (bank; only when it carries to the next type). */
    function explainBlocks(c, s0, plan, run, lambda) {
        const out = [], rows = run.rows, late = {};
        plan.blocks.forEach((b, bi) => {
            const br = rows.filter(r => r.block === bi);
            if (!br.length) return;
            // (a nálet too: with fewer jets than his start needs it goes only after týls or noční - the recheck)
            if (bi > 0 && !(c.have[b.type] >= minSend(c, s0, b.type) - 1e-6)) {
                const s = cloneState(s0);
                let k = null, needK = null, j = 0;
                for (let bj = 0; bj < bi && k === null; bj++) {
                    const B = plan.blocks[bj];
                    for (let q = 0; q < B.n && k === null; q++) {
                        if (!stepRound(c, s, B.type, B.pol, q === 0, true)) break;
                        j++;
                        const need = minSend(c, s, b.type);
                        if (c.have[b.type] >= need - 1e-6) { k = j; needK = need; }
                    }
                }
                late[bi] = { kind: 'late', type: b.type, bi, k, needK, need0: minSend(c, s0, b.type), own: br[0].i - 1, needOwn: br[0].min,
                    have: c.have[b.type], before: rows.slice(0, k === null ? 0 : k).map(r => r.type) };
                out.push(late[bi]);
            }
        });
        plan.blocks.forEach((b, bi) => {
            const br = rows.filter(r => r.block === bi), next = rows.find(r => r.block > bi);
            if (!br.length || !next) return;
            let acc = 0, least = 0, j = br.length;
            for (let q = br.length - 1; q >= 0 && br[q].xp !== null; q--) {
                acc += br[q].xp - lambda * br[q].cost;
                if (acc < least - 1e-9) { least = acc; j = q; }
            }
            if (j === br.length) return;
            const tail = br.slice(j), xp = tail.reduce((a, r) => a + r.xp, 0), turns = tail.reduce((a, r) => a + r.cost, 0);
            const from = tail[0].i, to = tail[tail.length - 1].i, nl = late[next.block];
            out.push({ kind: 'tail', type: b.type, bi, from, to, n: tail.length, whole: j === 0, xp, turns,
                enables: nl && nl.k !== null && nl.k >= from && nl.k <= to ? { type: nl.type, k: nl.k, have: nl.have } : null,
                cut: 1 - next.H / tail[0].H, bank: c.bankAcross ? next.bank - tail[0].bank : 0 });
        });
        return out;
    }

    /* A whole round on one target: which types, in what order, how many raids
     * of each and how big, for the most XP above the bar.
     * o: the merged values of the nálet form (target, you, readiness, margin,
     * cutoff) and the round form: T M X rH0 (his tanks, mechs, soldiers,
     * readiness), myJ myM myT (yours; empty mechs or tanks = that type is not
     * planned), prodM prodT, bankAcross (false: production banked in one
     * attack type's turns does not shorten another type's rebuild), maxTurns.
     * Strings are fine.
     * Everything in whole turns, as the round is played: lambda = cutoff × the
     * best XP per turn of any plan with ≥ 3 raids (of any plan when none has
     * 3), net = XP − lambda × turns, the highest net over all plans wins
     * (within a tenth of a turn's worth, the fewest turns); when no plan pays,
     * the plan with the most XP per turn is shown.
     * The nálet planner's plan (naletPlan; np in the result): when no plan of
     * the search has týl or noční (only nálet), the round is that plan in its
     * own numbers, at its bar, with its verdict (np.mode 'defer'; 'own' when
     * its plan cannot be played: then the search's nálet-only plans). Else its
     * sends enter the round only as played by the round's laws (one more
     * nálet-only plan, or the search's own with the same raids; never its own
     * numbers, not in the bar either), and they are the nálet alone - and the
     * winner, when a nálet alone wins and something pays - while (a) they net
     * within 1,5 turns' worth (PIN_TOL) of the best nálet alone and (b) the
     * winner's type (nálet alone, or a plan with týl or noční) is the same with
     * them standing for the nálet alone as with every plan; else the pick's own
     * best nálet alone (np.reason says why).
     * Families: the best plan for every set of types used; the winner's family
     * shows the winner. Also how flat the top is (band; band.top: the plan of
     * it netting the most, when that is more than the winner - it wins on
     * fewer turns, and the verdict names it), what the last block's
     * next raids would give (more), and the blocks whose least send is close
     * to your stock (tight); the other bank setting's plan (bankAlt), or why
     * it was not searched (bankSkip: the whole plan would take more than
     * K.BUDGET_MS). Returns null without both bonuses. */
    function planCombined(o) {
        const t0 = now();
        const st = roundState(o);
        if (!st) return null;
        const { c, s: s0 } = st;
        const noXp = !(s0.pa > 0 && s0.pd > 0);
        // the nálet planner's plan for the same inputs (and the same army and drop): its size is one of the starts
        const nb = c.can.A && !noXp ? planBest(c.army !== null ? Object.assign({}, o, { army: c.army, drop: c.drop }) : o) : null;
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
        // only nálet possible (no plan of the search has týl or noční): the round is the nálet planner's plan as it is
        const others = storeOthers(P);
        const np = noXp ? null : naletPlan(c, s0, nb, naletRatio, pols);
        const mode = others ? 'round' : np && (np.own || np.why === 'zero') ? 'defer' : 'own';
        // the planner's plan among the plans: its own run when the round is that plan (ownIdx), else its sends by the round's
        // laws (qIdx): the search's plan with the same raids, XP and turns, or one more plan (it plays more nálety than a
        // block of the search, 14, or sends what is left, "nedoplňovat")
        const codeA = k => (TIDX.A + 1) * 512 + (np ? np.pi : 0) * 32 + k;
        let ownIdx = -1, qIdx = -1;
        if (mode === 'defer' && np.own) ownIdx = P.push(np.own.xp, np.own.turns, np.own.n, BIT.A, codeA(np.own.n));
        if (mode === 'round' && np && np.same) {
            const q = np.same;
            qIdx = storeFind(P, q);
            if (qIdx < 0) qIdx = P.push(q.xp, q.turns, q.n, BIT.A, codeA(q.n));
        }
        // the bar from the round's own plans, the planner's sends among them by the round's laws (the recheck: its own
        // numbers, 1 525 XP per turn where by the round's laws those raids gave 1 446, set the bar and with it the winner)
        const [rate3, rateAny, rateA3] = storeRates(P, ownIdx);
        let lambda = c.cutoff * (rate3 || rateAny), barOf = 'round';
        // only nálet: the nálet planner's bar, where its plan applies (enough jets), even when not one of its raids pays
        if (!others && np && np.why !== 'myJ' && nb.lambda > 0) { lambda = nb.lambda; barOf = 'nalet'; }
        // every plan's net once: the picks below read it several times over up to a million plans
        const NET = storeNets(P, lambda), PT = P.t, PF = P.fam, PR = P.raids;
        const netOf = i => NET[i];
        const tol = 0.1 * lambda;
        // The winner among the live plans, and each family's plan: within tol of
        // the top (and above 0 when the top is), the fewest turns (equal turns:
        // the higher net). One pass over all plans, so the winner is within tol
        // of the very best plan. When nothing pays, the most XP per turn (of the
        // plans with ≥ 3 raids, when there are).
        const near = (net, best) => net >= best - tol && (best <= 0 || net > 0);
        const fewer = (i, j) => j < 0 || PT[i] < PT[j] - 1e-9 || (Math.abs(PT[i] - PT[j]) <= 1e-9 && NET[i] > NET[j]);
        const choose = live => {
            const top = new Array(8).fill(-Infinity), pick = new Array(8).fill(-1), n = P.n, every = live === EVERY;
            let topNet = -Infinity, best = -1, has3 = false;
            for (let i = 0; i < n; i++) {
                if (!every && !live(i)) continue;
                const net = NET[i], f = PF[i];
                if (net > top[f]) top[f] = net;
                if (net > topNet) topNet = net;
                if (PR[i] >= 3) has3 = true;
            }
            for (let i = 0; i < n; i++) {
                if (!every && !live(i)) continue;
                const f = PF[i], net = NET[i];
                if (near(net, top[f]) && fewer(i, pick[f])) pick[f] = i;
                if (topNet > 0 && near(net, topNet) && fewer(i, best)) best = i;
            }
            if (!(topNet > 0)) {
                let rb = -Infinity;
                for (let i = 0; i < n; i++) {
                    if (!live(i) || (has3 && PR[i] < 3)) continue;
                    const r = P.xp[i] / PT[i];
                    if (r > rb + 1e-9 || (r > rb - 1e-9 && fewer(i, best))) { rb = r; best = i; }
                }
            }
            if (best >= 0) pick[P.fam[best]] = best;
            return { live, top, topNet, pick, best };
        };
        const isA = i => PF[i] === BIT.A, kind = i => (isA(i) ? 'A' : 'O');
        // what the round picks from: the planner's run alone (defer), the search's nálet-only plans (own), every plan (round)
        const ch = choose(mode === 'defer' ? i => i === ownIdx : EVERY);
        const pick = ch.pick.slice();
        let best = ch.best, useQ = false, reason = null, side = null, other = -1, kinds = null;
        // (the band: the plans the families table stands for)
        let live = ch.live;
        if (mode === 'round' && qIdx >= 0) {
            // The planner's raids by the round's laws are the nálet alone when (a) they net within 1,5 turns' worth
            // (PIN_TOL) of the best nálet alone - whole turns move two plans' totals that far (the fifth round: the round
            // overrode the planner on 0,2-1,0 turn's worth) - and pay where that pays (else a winner 1,5 turns below a
            // paying nálet alone would read "Nevyplatí se nic"), and (b) with them standing for the nálet alone the winner
            // is of the same type as with every plan, so they never decide between a nálet alone and týl or noční (the
            // recheck: the planner's own numbers did, by mixing two accountings). Then they are also the winner when a nálet
            // alone wins and something pays (when nothing does, the plan with the most XP per turn). Else the pick's own
            // nálet alone, and why: more than 1,5 turns' worth below (tol), not paying where the best nálet alone does
            // (pays), or the type (type: side 'A', a nálet alone wins but with these raids other would; side 'O', other wins
            // but with these raids a nálet alone would); nothing pays (none) only where the nálet alone is the winner, the
            // plan with the most XP per turn.
            kinds = { all: ch.best >= 0 ? kind(ch.best) : null, withQ: null };
            if (qIdx === ch.best || qIdx === ch.pick[BIT.A]) useQ = true;
            else {
                const qNet = netOf(qIdx), topA = ch.top[BIT.A], within = qNet >= topA - PIN_TOL * lambda - 1e-9;
                const condA = within && (qNet > 0 || !(topA > 0)), could = ch.topNet > 0 || kind(ch.best) !== 'A';
                // (the pick with these raids for the nálet alone only where it can matter: one more pass over every plan)
                const withQ = condA && could ? choose(i => !isA(i) || i === qIdx) : null;
                if (withQ) kinds.withQ = withQ.best >= 0 ? kind(withQ.best) : null;
                const condB = !!withQ && withQ.best >= 0 && ch.best >= 0 && kind(withQ.best) === kind(ch.best);
                useQ = condA && condB && could;
                // ('none' only where the row is the plan with the most XP per turn, a nálet alone that wins when nothing pays;
                // else the rule that fails, also when nothing pays: the recheck read "nothing pays" where (a) left them out)
                reason = useQ ? null : !could ? 'none' : !within ? 'tol' : !condA ? 'pays' : 'type';
                if (reason === 'type') { side = kind(ch.best); other = side === 'A' ? withQ.best : ch.best; }
            }
            if (useQ) {
                pick[BIT.A] = qIdx;
                if (kind(ch.best) === 'A') best = qIdx;
                live = i => !isA(i) || i === qIdx;
            }
        }
        let topNet = ch.topNet;
        if (live !== ch.live) topNet = storeTop(P, NET, live);
        const planAt = i => {
            const blocks = decodePlan(P.code[i], pols);
            const fam = P.fam[i], planner = i === ownIdx, same = i === qIdx;
            return {
                blocks, fam, key: FAMS.find(f => f.bits === fam).key, xp: P.xp[i], turns: P.t[i], raids: P.raids[i],
                rate: P.xp[i] / P.t[i], net: netOf(i), planner, same,
                // blocks as long as the search tries: a longer one might pay more (the planner's raids: as many as it plays)
                atMax: planner || same ? [] : blocks.filter(b => b.n >= K.MAX[b.type]).map(b => b.type),
            };
        };
        const families = FAMS.map(f => ({ key: f.key, bits: f.bits, plan: pick[f.bits] >= 0 ? planAt(pick[f.bits]) : null }));
        let plan = best >= 0 ? families.find(f => f.bits === P.fam[best]).plan : null;
        // týl as soon as it is possible: the nálet block before the týl split around it, when that nets more than tol
        const split = plan && !plan.planner && !plan.same ? splitTyl(c, s0, plan, lambda, tol) : null;
        if (split && split.adopt) {
            // (its nálety still add up to the search's block: at the cap, the note says they do in all; the recheck: it was dropped)
            const b = split.best;
            const p2 = Object.assign({}, plan, { blocks: b.blocks, xp: b.xp, turns: b.turns, rate: b.xp / b.turns, net: b.net, split: true });
            families.find(f => f.bits === plan.fam).plan = p2;
            plan = p2;
        }
        const runOf = p => {
            if (!p) return null;
            // (the planner's run in its own numbers, or its sends by the round's laws, one block)
            const r = p.planner ? Object.assign({}, np.own.run) : p.same ? Object.assign({}, np.same.run) : replayRound(c, s0, p.blocks, true);
            r.net = r.xp - lambda * r.turns;
            return r;
        };
        const run = runOf(plan);
        // every family's plan played (its sends name a block of his strop that sends only the minimum as such, as the verdict does)
        families.forEach(f => { f.run = !f.plan ? null : f.plan === plan ? run : runOf(f.plan); });
        const naletFam = families[0].plan;
        const nalet = naletFam ? { plan: naletFam, run: families[0].run, rate3: rateA3 } : null;
        if (np) {
            // what the texts need: which of the planner's plans the round shows (shown), why not (reason), the plan that
            // decides the type (other), and whether its sends come out a turn or 1 % XP apart by the two accountings (differ)
            const sum = i => ({ i, key: FAMS.find(f => f.bits === P.fam[i]).key, xp: P.xp[i], turns: P.t[i], net: netOf(i),
                blocks: decodePlan(P.code[i], pols), row: families.some(f => f.plan && f.plan.fam === P.fam[i] && !f.plan.split && f.plan.xp === P.xp[i] && f.plan.turns === P.t[i]) });
            if (np.own) np.own.net = np.own.xp - lambda * np.own.turns;
            if (np.same) np.same.net = np.same.xp - lambda * np.same.turns;
            const at = np.same ? np.ownAt(np.same.n) : null;
            // (kinds: the winner's type with every plan and, when it was needed, with the planner's raids for the nálet alone;
            // topA: the best nálet alone's net, which (a) measures from; played: the turns the planner plays before the next
            // raid against those it counts, over the same raids: fewer where it sends a smaller raid before the losses are
            // rebuilt, more where it waits for the jets of a bigger one)
            Object.assign(np, { mode, shown: ownIdx >= 0 ? 'own' : useQ ? 'same' : null, reason, side, other: other >= 0 ? sum(other) : null, kinds,
                topA: ch.top[BIT.A], differ: !!at && (Math.abs(np.same.turns - at.turns) >= 1 - 1e-9 || Math.abs(np.same.xp - at.xp) >= 0.01 * at.xp),
                played: at ? at.gap : 0 });
            // more than 1,5 turns' worth below, or not paying: the round's own accounting of the same raids (acct, when it
            // nets them less than the planner's own numbers at the round's bar; first when that alone covers the shortfall:
            // by the planner's own numbers they would be within 1,5 turns' worth, or pay - the recheck: 17 % less XP by the
            // round's laws, named neither), what the planner was told (its start, its raid limit, "nedoplňovat") or does not
            // know (the turn limit), its bar from nálety alone, or else how it chooses (in fractions of a turn)
            if (reason === 'tol' || reason === 'pays') {
                const raidsMax = Math.min(30, Math.round(pos(o.raids, 10))), causes = [];
                const ownNet = at.xp - lambda * at.turns, acct = np.differ && ownNet > np.same.net + 0.5;
                const covers = acct && (reason === 'tol' ? ownNet >= np.topA - PIN_TOL * lambda - 1e-9 : ownNet > 0);
                if (covers) causes.push('acct');
                if (nb.own) causes.push('start');
                if (naletFam && naletFam.raids > raidsMax && nb.run.stop >= raidsMax) causes.push('raids');
                if (o.mode === 'ready') causes.push('ready');
                if (np.same && np.same.cut) causes.push('turns');
                causes.push('bar');
                if (!covers && !causes.some(x => x === 'start' || x === 'raids' || x === 'ready' || x === 'turns')) causes.push('frac');
                if (acct && !covers) causes.push('acct');
                Object.assign(np, { causes, raidsMax, start: nb.plan.start });
            }
        }

        // týls or nálety before the plan's first noční: the earliest raid after
        // which a noční is already possible (it measures the noční laws sooner)
        let probe = null;
        const nFirst = plan ? plan.blocks.findIndex(b => b.type === 'N') : -1;
        if (nFirst > 0) {
            const s = cloneState(s0), before = run.rows.filter(r => r.block < nFirst).length;
            const can = () => c.have.N >= minSend(c, s, 'N') - 1e-6;
            if (can()) probe = { i: 0, rH: s.rH };
            for (let bi = 0; bi < nFirst && !probe; bi++) {
                const b = plan.blocks[bi];
                for (let k = 0; k < b.n && !probe; k++) {
                    if (!stepRound(c, s, b.type, b.pol, k === 0, true)) break;
                    if (s.raids < before && can()) probe = { i: s.raids, rH: s.rH };
                }
            }
        }
        // how flat the top is: the other plans within 2 % of the best net (at least tol, pct false); over: those of them
        // netting more than the winner (it wins on fewer turns, within a tenth of a turn's worth), overO: of them with týl
        // or noční, top: the one netting the most, played (the verdict names it: the recheck read "Nejvíc vynese" above
        // "Dá víc než vítěz"). Not for the extra searches: only their plan is shown
        let band = null;
        if (plan && plan.net > 0 && !o._sub) {
            // (an adopted týl split nets more than the search's best: the band is around it)
            const ref = Math.max(topNet, plan.net), lim = ref - Math.max(tol, 0.02 * ref), order = plan.blocks.map(b => b.type).join('');
            band = { count: 0, over: 0, overO: 0, top: null, turns: [plan.turns, plan.turns], xp: [plan.xp, plan.xp], order, n: {}, pct: 0.02 * ref >= tol };
            const span = (r, v) => { r[0] = Math.min(r[0], v); r[1] = Math.max(r[1], v); };
            plan.blocks.forEach(b => { band.n[b.type] = [b.n, b.n]; });
            let top = -1;
            for (const i of storeAbove(P, NET, lim, best, live)) {
                band.count++; span(band.turns, P.t[i]); span(band.xp, P.xp[i]);
                if (Math.round(NET[i]) > Math.round(plan.net)) {
                    band.over++;
                    if (PF[i] !== BIT.A) band.overO++;
                    if (top < 0 || NET[i] > NET[top]) top = i;
                }
                const blocks = decodePlan(P.code[i], pols);
                if (blocks.map(b => b.type).join('') === order) blocks.forEach(b => span(band.n[b.type], b.n));
            }
            if (top >= 0) {
                const blocks = decodePlan(P.code[top], pols);
                band.top = { fam: PF[top], key: FAMS.find(f => f.bits === PF[top]).key, blocks, xp: P.xp[top], turns: P.t[top], net: NET[top],
                    same: top === qIdx, run: top === qIdx ? np.same.run : replayRound(c, s0, blocks, true) };
            }
        }
        // (the plans are not read below: the extra searches take their arrays)
        if (!spare || spare.size < P.size) spare = P;
        // this planner's own time (the nálet planner, the search, the picks): the other bank setting's search takes about as long
        const ownMs = now() - t0;
        // the "keep going" alternative: the next raids of the plan's last block, up to its longest
        let more = null;
        if (plan && run && run.rows.length) {
            const lb = plan.blocks[plan.blocks.length - 1];
            let extra = [];
            if (plan.planner) extra = nb.run.rows.slice(plan.raids);
            else if (plan.same) extra = np.same.more;
            else if (lb.n < K.MAX[lb.type]) {
                const ext = replayRound(c, s0, plan.blocks.slice(0, -1).concat([Object.assign({}, lb, { n: K.MAX[lb.type] })]), true);
                extra = ext.rows.slice(run.rows.length);
            }
            extra = extra.filter(r => r.cumT <= c.maxTurns + 1e-9 && r.xp !== null);
            if (extra.length) {
                const sum = k => {
                    const e = extra.slice(0, k), xp = e.reduce((a, r) => a + r.xp, 0), turns = e.reduce((a, r) => a + r.cost, 0);
                    return { k, xp, turns, rate: xp / turns };
                };
                // the next raids while they give at least cutoff × the bar (where
                // XP − cutoff × lambda × turns peaks), not only all to the block's end
                const low = c.cutoff * lambda;
                let acc = 0, peak = 0, kk = 0;
                extra.forEach((r, j) => { acc += r.xp - low * r.cost; if (acc > peak + 1e-9) { peak = acc; kk = j + 1; } });
                more = Object.assign({ type: lb.type, next: extra[0].xp / extra[0].cost, nextNet: extra[0].xp - lambda * extra[0].cost,
                    low, part: kk > 1 && kk < extra.length ? sum(kk) : null }, sum(extra.length));
            }
        }
        // blocks whose least send (margin × his strength) comes within 3 % of
        // your stock (5 % when more blocks follow: they count on this one): a
        // few % more of his units or bonus and even all of yours are below the
        // margin
        const tight = [];
        if (plan && run) plan.blocks.forEach((b, bi) => {
            const later = bi < plan.blocks.length - 1, lim = later ? 0.95 : 0.97;
            let w = null;
            run.rows.forEach(r => {
                const q = r.block === bi && c.have[r.type] > 0 ? r.min / c.have[r.type] : 0;
                if (q >= lim && (!w || q > w.q)) w = { q, i: r.i, min: r.min, rH: r.rH };
            });
            if (w) tight.push(Object.assign({ type: b.type, have: c.have[b.type], later }, w));
        });
        // a tight noční at his readiness outside the 68–70 % it was fitted at
        // (his strength × readiness there is the help's, never measured): the
        // best plan with at least 5 % slack on the noční, planned again with
        // 5 % fewer mechs and played with all of them
        // the plans of the extra searches, by what they are for (the method text names them)
        let alt = null, extraPlans = 0;
        const extra = { bank: 0, slack: 0, near: 0 };
        const tn = tight.find(w => w.type === 'N' && (w.rH > 70 + 1e-9 || w.rH < 68 - 1e-9));
        if (tn && !o._sub) {
            const R2 = planCombined(Object.assign({}, o, { myM: Math.floor(c.myM / 1.05), _sub: true }));
            if (R2) { extraPlans += R2.count; extra.slack += R2.count; }
            if (R2 && R2.plan) {
                const r2 = replayRound(c, s0, R2.plan.blocks, true), nr = r2.rows.filter(r => r.type === 'N');
                alt = { plan: R2.plan, run: r2, xp: r2.xp, turns: r2.turns, net: r2.xp - lambda * r2.turns,
                    slack: nr.length ? Math.min(...nr.map(r => c.myM / r.min - 1)) : null };
            }
        }

        // what each type needs, and why it is not in any plan
        const at68 = Object.assign(cloneState(s0), { rH: Math.min(s0.rH, K.DROP.FLOOR) });
        const types = {};
        TYPES.forEach(t => {
            const need0 = minSend(c, s0, t);
            const info = {
                can: c.can[t], have: c.have[t], need0, low: Math.min(low[t], need0), used: !!used[t] || (t === 'A' && (ownIdx >= 0 || qIdx >= 0)),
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
        // types (within the turn limit); else the turn limit. Only nálet and the
        // nálet planner stops at 0 raids: the round is that plan, so says it
        if (mode === 'defer' && ownIdx < 0) families[0].why = [{ type: 'A', why: 'zero' }];
        families.forEach(f => {
            if (f.plan || f.why) return;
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
        // a type short of the least it needs by at most 5 % of your stock: the
        // round with just enough of it, planned again (your stock is fixed in
        // the plan; production banked during the round only rebuilds losses)
        let nearMiss = null;
        if (!o._sub && !noXp) {
            for (const t of TYPES) {
                const i = types[t];
                if (i.why !== 'need' || !(i.have > 0) || !(i.low <= i.have * 1.05)) continue;
                const stock = Math.ceil(i.low / 100 - 1e-9) * 100;
                const R2 = planCombined(Object.assign({}, o, { [{ T: 'myT', N: 'myM', A: 'myJ' }[t]]: stock, _sub: true }));
                if (R2) { extraPlans += R2.count; extra.near += R2.count; }
                // worth saying only when it nets more at this round's bar (more than a tenth of a turn's worth and
                // 2 %); with no plan here, when it pays at its own bar
                if (!(R2 && R2.plan && R2.run && R2.plan.blocks.some(b => b.type === t))) continue;
                const net2 = run ? R2.run.xp - lambda * R2.run.turns : R2.run.net, bar2 = run ? lambda : R2.lambda;
                if (run ? net2 > run.net + Math.max(tol, 0.02 * Math.max(run.net, 0)) : net2 > 0) {
                    const prodU = t === 'A' ? c.prod : t === 'T' ? c.prodT : c.prodM;
                    nearMiss = { type: t, stock, more: stock - i.have, prodTurns: (stock - i.have) / prodU, plan: R2.plan, run: R2.run, net: net2, bar: bar2 };
                    break;
                }
            }
        }
        // why the blocks come where they do; under a nálet-only winner, those of the best plan with týl or noční that pays
        const explain = plan && run && !plan.planner && !o._sub ? explainBlocks(c, s0, plan, run, lambda) : [];
        // under a nálet-only winner, the best plan with týl or noční (paying or not); and under any winner
        // without noční the best plan with noční: when its noční is first possible and what that noční costs in
        // your readiness (the user, 8.12: why not týl, then noční)
        let explainBest = null, nocni = null;
        if (plan && !o._sub && !plan.blocks.some(b => b.type === 'N')) {
            const fn = families.filter(f => (f.bits & BIT.N) && f.plan).sort((a, b) => b.plan.net - a.plan.net)[0];
            const nr = fn && fn.run.rows.find(r => r.type === 'N');
            if (nr) nocni = { key: fn.key, bits: fn.bits, net: fn.plan.net, row: nr, late: explainBlocks(c, s0, fn.plan, fn.run, lambda).find(x => x.kind === 'late' && x.type === 'N') || null };
        }
        if (plan && plan.key === 'A' && !o._sub) {
            const others = families.filter(f => f.bits !== BIT.A && f.plan).sort((a, b) => b.plan.net - a.plan.net);
            const fb = others.find(f => f.plan.net > 0) || others[0];
            if (fb) explainBest = { key: fb.key, plan: fb.plan, items: explainBlocks(c, s0, fb.plan, fb.run, lambda) };
        }
        // the other setting of "production banked for the next attack type": its plan, when it is another one.
        // Skipped when it practically cannot differ: one type possible, or (bank carried) a one-type winner while no
        // plan of two or more types pays - without the bank those practically never get better (a review: 13 of 6 923
        // plans netted more without it, by at most ~1 turn's worth, whole-turn noise), and the bar comes from one-type plans.
        // It takes about as long as this planner's own search, and the page waits for both: skipped (bankSkip, the page
        // says so; the checkbox plans that setting) when the whole plan would take more than K.BUDGET_MS
        let bankAlt = null, bankSkip = null;
        const multiPays = families.some(f => f.plan && (f.bits & (f.bits - 1)) && f.plan.net > 0);
        if (!o._sub && !noXp && TYPES.filter(t => c.can[t]).length > 1
            && (!c.bankAcross || (plan && (plan.fam & (plan.fam - 1))) || multiPays)) {
            const spent = now() - t0;
            if (spent + ownMs > K.BUDGET_MS) bankSkip = { bankAcross: !c.bankAcross, ms: ownMs, spent };
            else {
                const R2 = planCombined(Object.assign({}, o, { bankAcross: !c.bankAcross, _sub: true }));
                if (R2) { extraPlans += R2.count; extra.bank += R2.count; }
                // a nálet alone under both settings is not the setting's doing (it only moves production between attack
                // types: the recheck saw the same raids under two accountings); the same sends are the same plan (the
                // recheck: "A9:cap" and "A9:1.2" sent the same jets); the other plan quoted by the round's laws
                const sends = r => (r ? r.rows.map(x => `${x.type}${Math.round(x.send)}`).join(' ') : '');
                const r2 = R2 && R2.plan ? (R2.plan.planner && R2.np && R2.np.same ? Object.assign({}, R2.np.same.run) : R2.run) : null;
                if (r2 && !(plan && plan.key === 'A' && R2.plan.key === 'A') && sends(r2) !== sends(run)) {
                    bankAlt = { bankAcross: !c.bankAcross, plan: R2.plan, run: r2, lambda: R2.lambda };
                }
            }
        }
        if (!o._sub) spare = null;   // (not kept between renders: a million plans hold ~50 MB)
        return {
            c, s0, pols, lambda, barOf, rate3: rate3 || rateAny, bar3: rate3 > 0, count, countExtra: extraPlans, extra, plan, run, nalet, families, types, naletRatio, noXp,
            topNet, tol, np, mode, nb, band, more, tight, alt, nearMiss, probe, split, explain, explainBest, nocni, bankAlt, bankSkip, ms: now() - t0,
        };
    }

    const api = {
        planRound, planBest, stopAt, xpRaid, killed, fromRaid1, generalMul, rankPenalty, basesEffect, readyGain, reReady, reReadyFrac, CAP_RATIO, M,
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
    /* "+465 %", "−32 %" (a real minus; "+0 %", never "−0 %") */
    const czPct = v => { const t = cz(Math.abs(v)); return (v < 0 && t !== '0' ? '−' : '+') + t + ' %'; };
    const tahu = n => { const a = Math.abs(n); return a === 1 ? 'tah' : (a >= 2 && a <= 4 ? 'tahy' : 'tahů'); };
    /* "1 793 414", "+465,2%", "16177 km2" -> number */
    const readNum = text => {
        let t = String(text || '').replace(/[\s  ]/g, '');
        t = t.includes('.') ? t.replace(/,/g, '') : t.replace(',', '.');
        const m = t.match(/^[+-]?\d+(?:\.\d+)?/);
        return m ? Number(m[0]) : NaN;
    };

    /* The target's state from the first nálet of a round (no spy report): the
     * message gives his losses, you give the jets you sent; the form gives your
     * bonus, his readiness, fortification, Protiletecká obrana and Vlastenec.
     *   his jets:    he lost min(16 % of his jets, 4.85 % of the send); a loss
     *                below 98 % of 4.85 % of the send hit his cap, so his jets
     *                were exactly loss / 0.16; else only "at least loss / 0.16"
     *                (the form's number is kept when it is not below that)
     *   bunkers:     the same with 0.97 % and 4 %
     *   bases:       destroyed / (5 % fortified or 10 %, x0.8 Protiletecká
     *                obrana, x0.5 on a partial win)
     *   spokojenost: 60 + drop / 14 % (x0.5 on a partial win)
     *   his bonus:   your loss = 0.098 x send x (his / yours) x readiness^0.9
     *                (x1.2 Protiletecká obrana, x(1 + 0.02 Vlastenec level)),
     *                so his multiplier = loss / (that x send) x yours
     * Returns the state before the raid and after it (what the form gets, so
     * the planner plans raids 2 on), or { err }. */
    function fromRaid1(text, sent, o) {
        const t = String(text || '').replace(/[  ]/g, ' ');
        // (its own number reading: the page's readNum is defined after the exports node uses)
        const n = re => { const m = t.match(re); if (!m) return NaN; const v = m[1].replace(/\s/g, '').replace(',', '.'); return v === '' ? NaN : Number(v); };
        const N = num(sent);
        if (!/taktický nálet/i.test(t)) return { err: 'To není zpráva o taktickém náletu.' };
        if (/nepodařilo/i.test(t)) return { err: 'Ten útok se nepodařil – z neúspěchu stav cíle nespočítám.' };
        if (!(N > 0)) return { err: 'Zadejte, kolik stíhaček jste poslali.' };
        const lz = n(/zničeno\s+([\d\s]+?)\s+vojenských základen/i), la = n(/([\d\s]+?)\s+našich stíhaček/i),
            lj = n(/([\d\s]+?)\s+nepřátelských stíhaček/i), lb = n(/([\d\s]+?)\s+bunkrů/i), drop = n(/klesá o\s+([\d.,]+)\s*%/i),
            xp = n(/Získáno\s+([\d\s]+?)\s+zkušeností/i);
        if (![lz, la, lj, lb].every(Number.isFinite)) return { err: 'Ve zprávě jsem nenašel základny, stíhačky a bunkry.' };
        const partial = /Částečné vítězství/i.test(t), po = flag(o.po, false), vlast = Math.max(0, num(o.vlast) || 0);
        const basesK = (flag(o.fortified, true) ? M.BASES : M.BASES_OPEN) * (po ? M.PO_BASES : 1) * (partial ? 0.5 : 1);
        const capJ = lj < 0.98 * M.KILL_K * N, capB = lb < 0.98 * M.BUNK_K * N;
        const jMin = lj / M.KILL_CAP, bMin = lb / M.BUNK_CAP, Jf = num(o.J), Bf = num(o.B);
        const J0 = capJ ? jMin : Math.max(jMin, Jf > 0 ? Jf : 0), B0 = capB ? bMin : Math.max(bMin, Bf > 0 ? Bf : 0);
        const Z0 = lz > 0 ? lz / basesK : pos(o.Z, 0);
        const S0 = Number.isFinite(drop) && drop > 0 ? M.SPOK_FLOOR + drop / (M.SPOK * (partial ? 0.5 : 1)) : (Number.isFinite(num(o.S)) ? num(o.S) : 100);
        const gens = { strateg: !!o.strateg, nacionalista: !!o.nacionalista, osvoboditel: !!o.osvoboditel };
        const pa = pos(o.pa, 1), pd = pos(o.pd, 0);
        const Y = (1 + num(o.yourPct) / 100) * (o.robo ? M.ROBO : 1) * (pos(o.econFrom, Infinity) <= 1 ? 1 : generalMul(gens, o.genLevel, pa, pd));
        const rH = Math.min(100, pos(o.rH0, 100)) / 100;
        const ratio = la / (M.LOSS_C * Math.pow(N, M.LOSS_N) * Math.pow(rH, K.NAL.RH_EXP) * (po ? M.PO_LOSS : 1) * (1 + M.VLAST_LOSS * vlast));
        const H0 = Number.isFinite(Y) && Y > 0 && la > 0 ? ratio * Y : NaN;
        // after the raid: his units, and his multiplier decayed by the bases and spokojenost he lost (as planRound)
        const land = pos(o.land, 0), w = Number.isFinite(num(o.w)) ? num(o.w) / 100 : 0.4;
        const J1 = Math.max(0, J0 - lj), B1 = Math.max(0, B0 - lb), Z1 = Math.max(0, Z0 - lz), S1 = Number.isFinite(drop) ? S0 - drop : S0;
        const gov = govOf(o.vlada);
        const H1 = H0 * (1 + w + basesEffect(Z1, land, gov.zMul)) / (1 + w + basesEffect(Z0, land, gov.zMul))
            * spokF(S1, gov.spokRate) / spokF(S0, gov.spokRate);
        const D = M.PR_JET * lj + M.PR_BUNKER * lb + M.PR_BASE * lz;
        return {
            partial, lj, lb, lz, la, drop, xp, sent: N, capJ, capB, jMin, bMin, ratio, Y,
            before: { J: J0, B: B0, Z: Z0, S: S0, hisPct: (H0 - 1) * 100 },
            after: { J: J1, B: B1, Z: Z1, S: S1, hisPct: (H1 - 1) * 100, pd: pd > 0 ? Math.max(1, pd - D) : undefined },
        };
    }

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
        // his Protiletecká obrana, as ticked among the Bonus tab's advances (no report shows it)
        const po = document.getElementById('checkbox-protiletecka');
        if (po) out.po = !!(po.checked && !po.disabled);
        // his Vlastenec, as ticked among the Bonus tab's generals, at its general level
        const vl = document.getElementById('checkbox-vlastenec');
        if (vl) out.vlast = vl.checked ? Math.max(0, readNum(val('input-generaloveLevel')) || 0) : 0;
        // his vláda from the report (Diktatura, Komunismus: spokojenost ½; Fundamentalismus: bases ×1,5)
        const vd = txt('Vláda').trim();
        if (VLADY.includes(vd)) out.vlada = vd;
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
        // his readiness was saved with the round form before it moved here: moved once (else his defence,
        // saved at 100 %, would be planned 1/readiness too strong)
        let movedRH = null;
        try {
            const sp = JSON.parse(localStorage.getItem(PLAN_KEY) || '{}'), sr = JSON.parse(localStorage.getItem(ROUND_KEY) || '{}');
            if (form.elements.rH0 && !('rH0' in sp) && num(sr.rH0) > 0 && num(sr.rH0) < 100) { form.elements.rH0.value = sr.rH0; movedRH = num(sr.rH0); }
        } catch (e) { /* ignore */ }

        const render = () => {
            const v0 = read();
            store.save(v0);
            // your units of the round form below: the army is at least their sum (as in the round)
            const v = Object.assign({}, v0, round ? round.units() : {});
            const b = planBest(v), p = b && b.run;
            if (!p || !p.rows.length) {
                out.innerHTML = '<p class="nalet-warn">Vyplňte jeho stíhačky, jeho bonus a váš bonus.</p>';
                return;
            }
            const rows = p.rows, s = rows[p.stop - 1], hasXp = rows[0].xp !== null;
            const goal = Math.min(100, pos(v.target, 98)), turnCap = Math.max(2, Math.floor(pos(v.turnCap, Infinity)));
            const notes = [];
            if (turnCap < Infinity && rows.some(r => r.capped)) notes.push(`Každý útok nejvýš ${cz(turnCap)} ${tahu(turnCap)} i s dopřipravením: kde by dopřipravení trvalo déle, další útok jde s nižší připraveností a sílou (sloupec připravenosti: „při … %“).`
                + (s && s.debt > 0 ? ` Celkové tahy počítají i dopřipravení po posledním útoku z ${cz(s.rEnd)} na ${cz(goal)} %: ${cz(s.debt)} ${tahu(s.debt)} (jako každé dopřipravení v kole).` : ''));
            if (p.roboGenClash) notes.push('Robokracie nemůže mít Nacionalistu ani Osvoboditele (nápověda 6.3).');
            if (!p.readinessKnown) notes.push('Bez velikosti armády počítám dopřipravení vždy 5 tahů.');
            if (p.armyRaised) notes.push(armyText(p.armyRaised, ' v kole níže'));
            if (p.rH < 100) notes.push(`Jeho připravenost ${czr(p.rH)} %: jeho bonus ${czPct1(Math.round((p.first.H100 - 1) * 1000) / 10)} při 100 % je teď ${czPct1(Math.round((p.first.H - 1) * 1000) / 10)}; `
                + `vaše ztráty × ${cz(Math.pow(p.rH / 100, K.NAL.RH_EXP), 2)} (odhad z jediného případu, #152 4. 12.).`);
            if (!hasXp) notes.push('Bez obou prestiží nespočítám XP.');
            else if (rankText(v)) notes.push(rankText(v));
            const ratio = q => `${cz(q.start / q.first.unit, 2)}× jeho síly`;
            const size = q => `<strong>${cz(q.start)}</strong> stíhaček (${ratio(q)})`;
            const rec = b.sweep[b.bestIdx], nr = b.near;
            // the minimum above his cap: it is the only size (sent in every raid)
            const only = p.first.min > p.first.cap;
            // the safe minimum outside the sizes within 1 %: by how much its own net falls short of the size with the most
            // (both in the sizes table), or that it does not pay a raid (a review: the player could not tell; the recheck:
            // "o 100,0 % hůř" where the table said "nevyplatí se")
            const md = nr ? nr.minDef : 0;
            const ends = md >= 1 - 1e-9 ? `s bezpečným minimem ${cz(p.first.min)} se nevyplatí ani první útok, jeho strop je ${cz(p.first.cap)}`
                : md >= 0.001 ? `bezpečné minimum ${cz(p.first.min)} vyjde o ${cz(100 * md, 1)} % hůř než nejlepší velikost, jeho strop je ${cz(p.first.cap)}`
                    : `bezpečné minimum je ${cz(p.first.min)}, jeho strop ${cz(p.first.cap)}`;
            // the sizes within 1 % of the best net (each averaged with its neighbours): as good as equal, the smallest recommended
            const avg = q => (q.netAvg !== undefined ? q.netAvg : q.net);
            const span = nr && nr.topAvg.netAvg > 0 && nr.hi - nr.lo >= 0.005
                ? `${cz(nr.lo, 2)}–${cz(nr.hi, 2)}× jeho síly vyjde do 1 % nastejno${nr.gap ? ' (ne všechny velikosti mezi nimi)' : ''}` : '';
            // a start of yours below the safe minimum, with or without XP (the recheck: without both prestiges it was raised silently)
            const short = p.startShort ? `Váš začátek ${cz(num(v.start))} stíhaček je pod bezpečným minimem; plán počítá s ${cz(p.start)}` : '';
            const yours = short ? `${short} (${ratio(p)}). ` : `Plán pro váš začátek ${size(p)}. `;
            // by how much the recommended size nets more than your start: the sizes table's own numbers (the recheck: the
            // averages' difference, which the table does not show)
            const more = b.own && rec ? Math.round(rec.net) - Math.round(b.plan.net) : 0;
            const choice = !hasXp || !rec
                ? (short ? `${short}. ` : '') + `Začněte s <strong>${cz(p.start)}</strong> stíhačkami (${ratio(p)}). `
                : b.own
                    ? yours + (avg(b.plan) >= nr.lim
                        ? 'Vyjde do 1 % nastejno jako nejlepší velikost. '
                        : `Doporučuji ${size(rec)}, nejmenší velikost do 1 % od nejlepší: ` + (more > 0 ? `o ${cz(more)} XP víc nad laťkou. `
                            : `sama vyjde na zisk ${cz(rec.net)}, váš začátek na ${cz(b.plan.net)}, ale velikosti kolem něj o víc než 1 % hůř. `))
                    : only ? `Jediná možná velikost je bezpečné minimum ${size(p)}: jeho strop ${cz(p.first.cap)} je pod ním. `
                        : !(nr.top.net > 0) ? `Nejmenší velikost je ${size(p)}; ${ends}. `
                            : span ? `Posílejte ${size(p)}: ${span}, doporučuji nejmenší; ${ends}. `
                                : `Nejvíc vynese posílat ${size(p)}; ${ends}. `;
            const bar = `laťka ${cz(p.lambda)} XP za tah = ${cz(pos(v.cutoff, 80))} % z prvních 3 útoků nejlepší velikosti`;
            // the next raid as the table shows it, in whole turns: the end is chosen on their average (fractions of a turn),
            // where it gives less than the bar; in whole turns it can give more (the recheck: "další útok by dal méně než
            // laťku" above its row 10 at 1 352 XP per turn, the bar 1 161)
            const nx = rows[p.stop], above = !!nx && nx.xp !== null && nx.xpPerTurn >= p.lambda;
            const byAvg = 'plán ale konec vybírá v průměru celých tahů (ve zlomcích tahu)';
            const verdict = choice + (!hasXp ? ''
                : p.stop === 0
                    ? (above ? `S touto velikostí by první útok v celých tazích dal ~${cz(nx.xpPerTurn)} XP za tah, víc než laťka (${bar}); ${byAvg} a v něm nedá laťku ani první útok; nevyplatí se.`
                        : `S touto velikostí nedá ani první útok laťku (${bar}); nevyplatí se.`)
                    : `Skončete po <strong>${p.stop}. útoku</strong>: ~<strong>${cz(s.cumXp)} XP</strong>, `
                      + `ztratíte ~${cz(s.cumLost)} stíhaček, ${cz(s.cumT)} ${tahu(s.cumT)}, `
                      + `<strong>${cz(s.cumRate)} XP za tah</strong>`
                      + (!nx ? '.' : above ? `; další útok by v celých tazích dal ~${cz(nx.xpPerTurn)} XP za tah, víc než laťka (${bar}); ${byAvg} a v něm by dal méně.`
                          : `; další útok by dal méně než laťku (${bar}).`));
            const head = ['Útok', 'Jeho stíhačky / bunkry', 'Jeho bonus', 'Pošlete', 'Podíl armády → připravenost (hned → po 2 tazích útoku)',
                'Zničíte stíhaček', 'Ztratíte stíhaček', 'XP', 'XP na ztracenou stíhačku', 'Tahy',
                'XP za tah', 'Celkem XP', 'Celkem tahů', 'Průměr XP za tah'];
            const body = rows.map((r, k) => {
                const late = k >= p.stop;
                const low = r.send <= r.min * 1.001;
                const sendNote = [r.econ ? 'bez útočného generála' : '',
                    low && r.min > r.cap ? 'minimum (jeho strop je níž)' : r.atCap ? 'jeho strop' : low ? 'minimum' : ''].filter(Boolean).join(', ');
                // below the target ("Nejvíc tahů na útok" cut the re-ready, or the round starts lower): the readiness it goes at
                const lowR = r.rBefore < goal - 0.05 ? `<span class="nalet-sub">při ${cz(r.rBefore)} %:</span> ` : '';
                const ready = r.share !== null
                    ? `${lowR}${cz(r.share * 100)} % → ${cz(r.rDrop)} → ${cz(r.rAfter)} %` : '–';
                const turns = `${cz(r.cost)} <span class="nalet-sub">(${r.byLoss ? 'náhrada ztrát; ' : ''}2 + ${cz(r.readyTurns)}${r.capped ? ', zkrácené dopřipravení' : ''})</span>`;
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
            const list = b.sweep.slice(), nr = b.near, rec = b.sweep[b.bestIdx];
            if (b.own && !list.some(q => Math.abs(q.start - p.start) < 1)) list.push(p);
            // the size with the most net, when the shown ones are not near it
            if (nr && nr.top.net > 0 && !list.some(q => Math.abs(q.start / q.first.unit - nr.top.ratio) < 0.005)) list.push(nr.top);
            list.sort((x, y) => x.start - y.start);
            const lo = list[0], none = { cumXp: 0, cumT: 0 };
            const end = q => q.stop ? q.rows[q.stop - 1] : none;
            const head = ['Posílat', 'Útoků', 'Celkem XP', 'Celkem tahů', 'Průměr XP za tah',
                'Navíc proti nejmenšímu', `Zisk nad laťkou (XP − ${cz(b.lambda)} × tahy)`];
            const body = list.map(q => {
                const e = end(q), dx = e.cumXp - end(lo).cumXp, dt = e.cumT - end(lo).cumT;
                // a real minus (−1 tah), signed after rounding: "±0", never "−0" (the recheck: "−0 XP / +1 tah = −0 za tah")
                const sg = x => { const r = Math.round(x); return (r > 0 ? '+' : r < 0 ? '−' : '±') + cz(Math.abs(r)); };
                const extra = q === lo ? '–'
                    : `${sg(dx)} XP / ${sg(Math.round(dt))} ${tahu(Math.round(dt))}` + (dt >= 0.5 ? ` <span class="nalet-sub">= ${czm(dx / dt)} za tah</span>` : '');
                // within 1 % of the best net (each averaged with its neighbours): as good as equal; the smallest of them is recommended
                const near = !!nr && nr.topAvg.netAvg > 0 && (q.netAvg !== undefined ? q.netAvg : q.net) >= nr.lim;
                const cls = [q === rec ? 'nalet-best' : near ? 'nalet-near' : '', b.own && q === p ? 'nalet-own' : ''].filter(Boolean).join(' ');
                const tag = [q === rec ? 'doporučeno' : near ? 'do 1 %' : '', nr && q === nr.top && q !== rec ? 'nejvíc' : '',
                    b.own && q === p ? 'váš začátek' : '', q.first.min > q.first.cap ? 'minimum (jeho strop je níž)' : q.start >= q.first.cap * 0.999 ? 'jeho strop' : ''].filter(Boolean).join(', ');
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
                + `Zisk nad laťkou = celkem XP − laťka × tahy: o kolik kolo vynese víc, než kdyby každý jeho tah dal jen laťku. `
                + `Zisk každé velikosti porovnávám zprůměrovaný s velikostmi do ±${cz(nr ? nr.win : 0.03, 2)}× jeho síly kolem ní: mezi sousedními velikostmi kolísá o desetiny % (kde útoky narazí na jeho strop, kde kolo skončí). `
                + `Velikosti, které takhle vyjdou do 1 % od nejlepší, jsou podbarvené: vyjdou nastejno (tak přesné zákony nejsou), proto doporučuji nejmenší z nich – ztratíte s ní nejméně stíhaček. `
                + (nr && nr.step > 0 ? `Vybírám z jemnější řady (po ${cz(nr.step, 2)}× jeho síly), tabulka ukazuje jen některé velikosti.` : '') + '</p>'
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
                    if (f.elements[k].type === 'checkbox') f.elements[k].checked = !!got[k];
                    else if (typeof got[k] === 'string') f.elements[k].value = got[k];
                    else f.elements[k].value = Math.round(got[k] * 100) / 100;
                    n++;
                });
            });
            const msg = document.getElementById('planImportMsg');
            const rh = got.rH0 !== undefined && got.rH0 < 100
                ? ` Jeho připravenost na kartě Bonus je ${czr(got.rH0)} %: jeho taktickou obranu počítám při 100 % (${czPct1(got.hisPct)}) a připravenost jde do pole „Jeho připravenost“; počítají s ní oba plánovače.` : '';
            if (msg) msg.textContent = n
                ? `${n === 1 ? 'Načtena 1 hodnota' : n <= 4 ? `Načteny ${n} hodnoty` : `Načteno ${n} hodnot`} z karty Bonus.${rh}${got.po === undefined ? '' : got.po ? ' Má zaškrtnutou Protileteckou obranu: vaše ztráty stíhaček +20 %, jeho bunkry brání dvojnásob, základen zničíte o 20 % méně.' : ' Protileteckou obranu zaškrtnutou nemá (farmy ji obvykle mají: zaškrtněte ji tady nebo v Pokrocích na kartě Bonus).'}${got.vlast > 0 ? ` Jeho generál Vlastenec na úrovni ${czr(got.vlast)}: vaše ztráty jednotek +${czr(2 * got.vlast)} %.` : ''}${got.vlada === 'Diktatura' || got.vlada === 'Komunismus' ? ` Jeho vláda ${got.vlada}: pokles spokojenosti mu bere jen polovinu síly (0,25 % na 1 %).` : got.vlada === 'Fundamentalismus' ? ' Jeho vláda Fundamentalismus: základny mu dávají až +30 %, ne +20 %.' : ''} Zkontrolujte jeho taktickou obranu: karta Bonus započte jeho generála a pokroky, `
                    + 'jen když je tam zaškrtnete (u .ghosta bez nich +161,8 % místo +465 %), a týl s nočním na ní závisí nejvíc.'
                : 'Na kartě Bonus není vložená zpráva z rozvědky.';
            render();
            if (round) round.now();
        });
        // the target's state from the first nálet of the round (fromRaid1): fills his units, bases, spokojenost,
        // defence and prestiž after it, so the planner plans raids 2 on
        const r1btn = document.getElementById('planRaid1Btn');
        if (r1btn) r1btn.addEventListener('click', () => {
            const msg = document.getElementById('planRaid1Msg');
            const txt = (document.getElementById('planRaid1Text') || {}).value, sent = (document.getElementById('planRaid1Sent') || {}).value;
            const o = read(), r = fromRaid1(txt, sent, o);
            if (r.err) { if (msg) msg.textContent = r.err; return; }
            const set = (k, v, d) => { if (form.elements[k] && Number.isFinite(v)) form.elements[k].value = Math.round(v * Math.pow(10, d)) / Math.pow(10, d); };
            set('J', r.after.J, 0); set('B', r.after.B, 0); set('Z', r.after.Z, 0); set('S', r.after.S, 2); set('hisPct', r.after.hisPct, 1);
            if (r.after.pd !== undefined) set('pd', r.after.pd, 0);
            const ef = pos(o.econFrom, null);
            if (ef !== null && ef > 1) set('econFrom', ef - 1, 0);
            if (form.elements.r0 && form.elements.target) form.elements.r0.value = form.elements.target.value;
            const b = r.before, a = r.after;
            if (msg) msg.textContent = `Před 1. útokem měl ${cz(b.J)} stíhaček (${r.capJ ? 'přesně: narazil jste na jeho strop 16 %' : `aspoň ${cz(r.jMin)}, na jeho strop jste nenarazil, takže přesně to nevím`}), `
                + `${cz(b.B)} bunkrů (${r.capB ? 'přesně, strop 4 %' : `aspoň ${cz(r.bMin)}`}), ${cz(b.Z)} základen a spokojenost ${cz(b.S, 1)}; `
                + `jeho taktická obrana z vašich ztrát (${cz(r.la)} stíhaček z ${cz(r.sent)}) vychází ${czPct1(b.hisPct)}. `
                + `Do formuláře jsem zapsal stav po útoku: ${cz(a.J)} stíhaček, ${cz(a.B)} bunkrů, ${cz(a.Z)} základen, spokojenost ${cz(a.S, 1)}, jeho obrana ${czPct1(a.hisPct)}`
                + `${a.pd !== undefined ? `, prestiž ${cz(a.pd)}` : ''}; plán teď počítá útoky od 2. dál (připravenost před ním = cíl ${form.elements.target ? form.elements.target.value : 98} %)`
                + `${ef !== null && ef > 1 ? `, „Bez útočného generála od útoku č.“ posunuto na ${ef - 1}` : ''}.`
                + `${r.capJ ? '' : ' Jeho stíhačky jsou odhad: s rozvědkou nebo po 2. útoku (pokud narazí na strop) budou přesné.'}`
                + `${r.partial ? ' Bylo to částečné vítězství: základny a spokojenost počítám s polovinou.' : ''}`;
            render();
            if (round) round.now();
        });
        if (movedRH !== null) {
            const msg = document.getElementById('planImportMsg');
            if (msg) msg.textContent = `Jeho připravenost ${czr(movedRH)} %, uloženou dřív u formuláře kola, jsem přesunul do pole „Jeho připravenost“ ve formuláři náletu; platí pro oba plánovače.`;
        }
        form.addEventListener('input', render);
        form.addEventListener('change', render);
        form.addEventListener('submit', e => e.preventDefault());
        // the round form's units set the army's least size here too
        if (round) { round.form.addEventListener('input', render); round.form.addEventListener('change', render); }
        render();
    }

    /* The army raised to your units, and the drop with it (planRound's
     * armyRaised: from, to, drop, dropTo). where: where those units are
     * entered. */
    const armyText = (a, where) => `Vaše armáda celkem (${cz(a.from)}) je menší než vaše stíhačky, mechové a tanky${where} (${cz(a.to)}): počítám s ${cz(a.to)}. `
        + `Pokles ${cz(a.drop, 1)} na 10 % armády platí pro podíl z celé armády, takže stejný útok je z větší armády menší podíl a ubere méně. `
        + 'Zadejte celou armádu i s bunkry (všechny jednotky, které teď máte) a pokles změřený na ní.';

    /* ------------------------------------------- planner: the combined round */

    const ROUND_KEY = 'wgbonus.planKolo';
    const TYPE_CZ = { T: 'týl', N: 'noční', A: 'nálet' };
    const UNIT_CZ = { T: 'tanků', N: 'mechů', A: 'stíhaček' };
    /* the round form's fields for your units */
    const FIELD_CZ = { T: '„Vaše tanky“', N: '„Vaši mechové“', A: '„Vaše stíhačky“' };
    /* "po náletech", "po týlech a nočních" */
    const AFTER_CZ = { T: 'týlech', N: 'nočních', A: 'náletech' };
    const FAM_CZ = { A: 'nálet', TA: 'týl + nálet', N: 'noční', TN: 'týl + noční', NA: 'noční + nálet', TNA: 'všechny tři', T: 'týl' };
    /* the same in a sentence ("Nejlepší z nich je …") */
    const FAM_SENT = Object.assign({}, FAM_CZ, { TNA: 'kombinace všech tří typů' });
    /* a count of units or plans: 1 tank, 3 tanky, 5 tanků (as printed, so 0,4 is 0) */
    const FORMS = {
        T: ['tank', 'tanky', 'tanků'], N: ['mech', 'mechy', 'mechů'], A: ['stíhačka', 'stíhačky', 'stíhaček'],
        X: ['voják', 'vojáci', 'vojáků'], B: ['bunkr', 'bunkry', 'bunkrů'], Z: ['základna', 'základny', 'základen'],
        plan: ['plán', 'plány', 'plánů'], bod: ['bod', 'body', 'bodů'],
    };
    const plural = (n, f) => { const a = Math.abs(Math.round(n)); return f[a === 1 ? 0 : a >= 2 && a <= 4 ? 1 : 2]; };
    const units = (n, k) => `${cz(n)} ${plural(n, FORMS[k])}`;
    const r100 = v => Math.round(v / 100) * 100;
    const czx = v => cz(v, Math.abs(v * 10 - Math.round(v * 10)) < 1e-6 ? 1 : 2);   // 1,2 / 1,34
    const czr = v => cz(v, Math.abs(v - Math.round(v)) < 1e-9 ? 0 : 1);             // 68 / 68,5
    /* a real minus: −2 135; signed after rounding, so never "−0" (the recheck: "−0 za tah") */
    const czm = (v, d) => { const t = cz(Math.abs(v), d); return (v < 0 && /[1-9]/.test(t) ? '−' : '') + t; };
    const czPct1 = v => { const t = czr(Math.abs(v)); return (v < 0 && t !== '0' ? '−' : '+') + t + ' %'; };   // +161,8 % / −20 %
    /* The rank rule, said whenever it cuts the XP: an attack on a country 2 or
     * more ranks below yours loses 5 % per rank past the first (at most 20 %),
     * in place of the past-line cut. A rank left from another target showed
     * only as low XP (the user, 14.12: McDavko's 8 kept for ghost's 12). */
    const rankText = v => {
        const pen = rankPenalty(v.yourRank, v.hisRank);
        return pen < 0 ? `Hodnostní postih ${czPct1(pen)} XP: vaše hodnost ${cz(num(v.yourRank))}, jeho ${cz(num(v.hisRank))} `
            + '(útok o 2 a více hodností níž: 5 % za každou hodnost rozdílu nad první, nejvýš 20 %, místo srážky za čarou). '
            + 'Jestli jeho hodnost zůstala z jiného cíle, opravte ji.' : '';
    };
    /* "s 29 100 tanky / mechy / stíhačkami" (instrumental plural) */
    const INSTR_CZ = { T: 'tanky', N: 'mechy', A: 'stíhačkami' };
    const upper = t => t.charAt(0).toUpperCase() + t.slice(1);
    /* after "do" (genitive): do 1 tahu, do 3 tahů */
    const tahuDo = n => (n === 1 || !Number.isInteger(n) ? 'tahu' : 'tahů');
    const utoku = n => (n === 1 ? 'útok' : n >= 2 && n <= 4 ? 'útoky' : 'útoků');
    const polCz = (type, pol) => type === 'T' ? (pol === 'all' ? 'všechny tanky' : 'minimum')
        : pol === 'all' ? (type === 'N' ? 'všechny mechy' : 'všechny stíhačky')
            : pol === 'cap' ? 'jeho strop' : pol === 'sat' ? 'strop jeho ztrát' : `${czx(pol)}× jeho síly`;
    /* A block's send in words, from its raids when they are known (rows): every
     * raid at the minimum is "minimum 1,2× jeho síly" (long, in the verdict:
     * "; jeho strop je níž" where his strop is below it, ", přepočítané každý
     * útok" for a noční), unless the size asked for is that minimum anyway; a
     * size held from the block's first raid (a multiple, or all your units)
     * and cut to his 16 % cap (nálet) or his loss caps (noční) in every raid is
     * "jeho strop" / "strop jeho ztrát", in some ", nejvýš jeho strop" / ",
     * nejvýš strop jeho ztrát" (the recheck: "7× noční (1,5× jeho síly)" sent
     * 1,28× down to 1,22×, his loss caps). Without rows (or a týl): the policy. */
    const blockHow = (type, pol, rows, c, long) => {
        const base = polCz(type, pol);
        if (type === 'T' || !rows || !rows.length || !c) return base;
        const min = `minimum ${czx(c.margin)}× jeho síly`;
        // his strop (nálet: his 16 % cap; noční: his loss caps) below the minimum in a raid
        const capLow = r => (type === 'A' ? r.cap : r.sat) < r.min * 0.999;
        if (rows.every(r => r.send <= r.min * 1.001)) {
            const below = rows.every(capLow);
            if (typeof pol === 'number' && pol >= c.margin - 1e-9 && !below) return base;   // (the multiple is the minimum)
            if (pol === 'all') return base;
            return min + (!long ? '' : type === 'N' ? ', přepočítané každý útok' : below ? '; jeho strop je níž' : '');
        }
        if (pol === 'cap' || pol === 'sat') return base;
        const held = pol === 'all' ? c.have[type] : pol * rows[0].unit;
        const cut = r => r.send < held * 0.999 && r.send < c.have[type] - 1e-6
            && (type === 'A' ? r.atCap || (capLow(r) && r.send <= r.min * 1.001) : r.send <= r.sat * 1.001 || (capLow(r) && r.send <= r.min * 1.001));
        const k = rows.filter(cut).length, cap = type === 'A' ? 'jeho strop' : 'strop jeho ztrát';
        return k === 0 ? base : k === rows.length ? cap : `${base}, nejvýš ${cap}`;
    };
    /* "9× nálet (1,2× jeho síly), pak …"; with the plan's run, each block's
     * send as its raids show it (blockHow) */
    const planText = (p, run, c) => p.blocks.map((b, bi) => `${b.n}× ${TYPE_CZ[b.type]} (${blockHow(b.type, b.pol, run ? run.rows.filter(r => r.block === bi) : null, c, false)})`).join(', pak ');

    /* The round form: debounced, since a plan tries tens of thousands of rounds.
     * The same inputs are not planned twice ('change' follows 'input' when you
     * leave a field), and "Jak se to počítá" stays as you left it. */
    function initRound(plan) {
        const form = document.getElementById('roundForm');
        const out = document.getElementById('roundOut');
        if (!form || !out) return null;
        const store = formStore(form, ROUND_KEY);
        // the line above the nálet planner's verdict, when the round below says otherwise
        const note = document.getElementById('planRoundNote');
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
            const res = planCombined(v);
            out.innerHTML = roundHtml(res, v, open);
            if (note) { const t = planNote(res); note.innerHTML = t; note.hidden = !t; }
        };
        const later = () => { clearTimeout(timer); timer = setTimeout(render, 300); };
        [plan.form, form].forEach(f => { f.addEventListener('input', later); f.addEventListener('change', later); });
        form.addEventListener('input', () => store.save());
        form.addEventListener('submit', e => e.preventDefault());
        timer = setTimeout(render, 30);   // after the page has shown
        const units = () => { const u = {}; ['myJ', 'myM', 'myT'].forEach(k => { if (form.elements[k]) u[k] = form.elements[k].value; }); return u; };
        return { form, now: render, units };
    }

    /* The line above the nálet planner's verdict when the round below
     * recommends something else: týl or noční, other nálety, or you have fewer
     * jets than the planner sends. '' otherwise: only nálet (the round is the
     * planner's plan), or the round plays the planner's raids. The planner's
     * raids are quoted as the round counts them, "podle zákonů kola" when that
     * differs from its own numbers (a review: "vynese víc" next to a higher net
     * of the planner's own), and with a turn limit as its first raids that fit
     * it (the recheck: "tento plán náletu dá ~103 326 XP za 44 tahů" were 9 of
     * its 14 raids). Differences of nets as shown, rounded. */
    function planNote(res) {
        if (!res || res.noXp) return '';
        const { c, plan, run, np } = res, lam = res.lambda;
        const bar = `(${cz(lam)} XP za tah, z nejlepšího plánu jakéhokoli typu)`;
        const what = () => `${planText(plan, run, c)}, ~${cz(run.xp)} XP za ${cz(run.turns)} ${tahu(run.turns)}, zisk ${czm(run.net)}`;
        if (np && np.why === 'myJ') {
            // fewer jets than the planner sends: the round's nálet alone with yours, nálety only after other raids, or no
            // nálet at all; and a týl or noční winner that pays, as without the shortfall (the recheck: "nálet tak nejde"
            // above a round playing 12 nálety after týls, and nothing about its týl and noční)
            const a = res.families[0].plan, hasA = !!plan && plan.blocks.some(b => b.type === 'A');
            let t = `Máte ${cz(c.myJ)} stíhaček (pole „Vaše stíhačky“ v kole níže); tento plán jich posílá až ${cz(r100(np.maxSend))}: `
                + (a ? 'samotné nálety kolo níže počítá s vašimi.' : hasA ? 'samotné nálety s nimi nejdou, kolo níže hraje nálety až po jiných útocích.'
                    : 'nálet tak nejde (viz kolo níže).');
            if (plan && plan.key !== 'A' && run.net > 0) {
                const d = a ? Math.round(run.net) - Math.round(a.net) : null, alone = a ? `; samotné nálety s vašimi stíhačkami zisk ${czm(a.net)}` : '';
                t += d === null ? ` Kolo níže doporučuje ${what()} (laťka kola ${cz(lam)} XP za tah, z nejlepšího plánu jakéhokoli typu).`
                    : d > 0 ? ` Celé kolo níže vynese víc nad laťkou kola ${bar}: ${what()}${alone}.`
                        : ` Kolo níže doporučuje i jiné útoky než nálety (laťka kola ${cz(lam)} XP za tah, z nejlepšího plánu jakéhokoli typu): ${what()}${alone}`
                            + (run.turns < a.turns - 1e-9 ? ', do desetiny tahu stejně, vyhrává méně tahů.' : '.');
            }
            return t;
        }
        if (!np || np.mode !== 'round' || !plan || plan.same) return '';
        const q = np.same, at = q ? np.ownAt(q.n) : null;
        const by = !!q && (cz(q.xp) !== cz(at.xp) || q.turns !== at.turns) ? ' podle zákonů kola' : '';
        // (the raids of the planner's plan that fit the turn limit by the round's count, or the whole plan)
        const lim = `do ${cz(c.maxTurns)} ${tahuDo(c.maxTurns)}`;
        const who = !q ? '' : q.cut ? `${firstOf(q.n)} (${lim})` : 'tento plán náletu', verb = q && q.cut ? verbDa(q.n) : 'dá';
        if (!(run.net > 0)) {
            // nothing pays at the round's bar (laťka from 100 %): neither do the planner's raids (with a turn limit, those that fit)
            const what0 = !q ? '' : !q.cut ? who : q.n === 1 ? `${firstOf(1)}, který se vejde ${lim}` : `${firstOf(q.n)}, které se vejdou ${lim}`;
            return q ? `Při laťce kola ${bar} se nevyplatí nic, ani ${what0} (${by ? 'podle zákonů kola ' : ''}~${cz(q.xp)} XP za ${cz(q.turns)} ${tahu(q.turns)}, zisk ${czm(q.net)}).` : '';
        }
        // ('zero', a raid not possible by the round's laws, none of it within the turn limit: the round says why)
        if (!q) return plan.key === 'A' ? '' : `Celé kolo níže vynese víc nad laťkou kola ${bar}: ${what()}.`;
        const quote = `; ${who} ${verb}${by} ~${cz(q.xp)} XP za ${cz(q.turns)} ${tahu(q.turns)}, `
            + (q.net > 0 ? `zisk ${czm(q.net)}` : `při ní se nevyplatí (${czm(q.net)})`);
        const d = Math.round(run.net) - Math.round(q.net);
        if (plan.key === 'A') {
            // other nálety: more than 1,5 turns' worth better, or the planner's raids would hand the win to týl or noční
            const more = d > res.tol ? `, nad laťkou kola ${bar} o ${cz(d)} XP víc (${cz(d / lam, 1)} tahu při laťce)` : '';
            return `Kolo níže hraje samotné nálety jinak${more}: ${what()}${quote}. Proč, vysvětluje kolo níže.`;
        }
        // týl or noční: more by more than a tenth of a turn's worth, or within it (on fewer turns, when it has fewer)
        const head = d > res.tol ? `Celé kolo níže vynese víc ${run.xp > q.xp ? 'celkem i ' : ''}nad laťkou kola ${bar}`
            : `Kolo níže doporučuje i jiné útoky než nálety (laťka kola ${cz(lam)} XP za tah, z nejlepšího plánu jakéhokoli typu)`;
        const tie = d <= res.tol && run.turns < q.turns - 1e-9 ? ': do desetiny tahu stejně, vyhrává méně tahů' : '';
        return `${head}: ${what()}${quote}${tie}.`;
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
                + (i.low < i.need0 * 0.995 ? ` (po ${t === 'T' ? 'náletech nebo nočních' : 'jiných útocích'} nejméně ${cz(r100(i.low))})` : '');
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

    /* Why the nálet alone here is not the nálet planner's plan above: what
     * that planner was told or how it chooses (np.causes; 'acct', the round's
     * own count of the same raids, is a sentence of its own: acctWhy and
     * acctPart below). */
    const CAUSE_CZ = {
        start: np => `vychází z vašeho začátku ${cz(np.start)} stíhaček („Začít s“)`,
        raids: np => `má nejvýš ${np.raidsMax} ${utoku(np.raidsMax)} („Počet útoků“)`,
        ready: () => 'posílá, co zbylo („nedoplňovat“)',
        turns: () => 'nezná limit tahů',
        bar: (np, res) => `má laťku ${cz(res.nb.lambda)} ze samotných náletů`,
        frac: () => 'vybírá ve zlomcích tahu',
    };
    const andList = l => l.length > 1 ? l.slice(0, -1).join(', ') + ' a ' + l[l.length - 1] : l[0];
    /* "jeho první útok", "jeho první 3 útoky", "jeho prvních 5 útoků" */
    const firstK = k => (k === 1 ? 'jeho první útok' : k <= 4 ? `jeho první ${k} útoky` : `jeho prvních ${k} útoků`);
    /* "první útok tohoto plánu náletu", "první 3 útoky …", "prvních 5 útoků …" */
    const firstOf = k => (k === 1 ? 'první útok' : k <= 4 ? `první ${k} útoky` : `prvních ${k} útoků`) + ' tohoto plánu náletu';
    /* the verb after a count of raids: "1 útok dá", "3 útoky dají", "7 útoků dá" (from 5 the singular, as "dalších 13
     * plánů dá"; the recheck: "jeho prvních 7 útoků dají") */
    const verbDa = k => (k >= 2 && k <= 4 ? 'dají' : 'dá');
    /* The round's own count of the planner's raids against the planner's,
     * in words: what it plays between the raids that the planner does not
     * (np.played: the turns the planner plays less those it counts; the
     * recheck: "počká, až se vyrobí ztracené stíhačky" above fewer turns) and
     * what that does. part: the XP and turns of the same raids by the round
     * against the planner's ("dají o 17 % méně XP a zaberou o 1 tah víc"). */
    const acctPart = (q, at) => {
        const pct = 100 * Math.abs(q.xp - at.xp) / at.xp, dt = q.turns - at.turns, out = [];
        const p = cz(pct, pct < 9.95 ? 1 : 0);
        if (p !== cz(0, 1) && p !== '0') out.push(`dají o ${p} % ${q.xp < at.xp ? 'méně' : 'víc'} XP`);
        if (dt) out.push(`zaberou o ${cz(Math.abs(dt))} ${tahu(dt)} ${dt > 0 ? 'víc' : 'méně'}`);
        return out.join(' a ');
    };
    const acctWhy = (np, subj) => (np.played <= 0 ? `${subj ? 'kolo ' : ''}mezi útoky odehraje i tahy náhrady ztrát, které plánovač jen připočte`
        : `${subj ? 'kolo ' : ''}nečeká mezi útoky na stíhačky pro větší další útok jako plánovač, který z těch tahů připočte jen náhradu ztrát`);
    /* The note on the nálet planner's plan in the round (planCombined's np):
     * only nálet, the round is that plan and says only what the turn limit
     * cuts; else the planner's raids are played by the round's laws, and when
     * they are the nálet alone the note says how those numbers differ from the
     * planner's own (a turn or 1 % XP) and why (acctWhy); when they are not,
     * why, quoting only the families table's rows or naming the plan (the
     * recheck: a net no row showed): more than 1,5 turns' worth below the best
     * nálet alone (tol; the round's own count first when it alone is why),
     * not paying where the best does (pays), the winner's type (type), nothing
     * paying with a nálet alone the winner (none), or that they cannot be
     * played (more jets than you have, the turn limit, a raid). */
    function npText(res) {
        const np = res.np, c = res.c, a = res.nalet && res.nalet.plan, lam = res.lambda;
        if (!np) return '';
        if (np.why === 'myJ') {
            // (the nálet alone with your jets; else nálety only after other raids, in a plan of the round or none - the
            // recheck: "samotné nálety tu počítám s vašimi stíhačkami" where they were not possible)
            const anyA = res.families.some(f => (f.bits & BIT.A) && f.plan);
            return `Plánovač náletu výše posílá až ${cz(r100(np.maxSend))} stíhaček, máte ${cz(c.myJ)}: `
                + (a ? 'samotné nálety tu počítám s vašimi stíhačkami.' : `samotné nálety s nimi nejdou${anyA ? ', nálety jdou až po jiných útocích' : ''}.`);
        }
        const n = np.n, limit = `do ${cz(c.maxTurns)} ${tahuDo(c.maxTurns)}`;
        if (np.mode !== 'round') {
            // only nálet: the planner's raids that fit the turn limit by its count, or none of them
            if (np.why === 'zero' || (np.own && !np.own.cut)) return '';
            const TT = np.ownAt(n).turns, head = `Plán náletu výše (${n} ${utoku(n)}, ${cz(TT)} ${tahu(TT)}) se nevejde ${limit}`;
            return head + (np.own ? `: samotné nálety tu mají jen ${np.own.n} ${utoku(np.own.n)}.` : '.');
        }
        const what = p => `${planText(p, p === a ? res.nalet.run : null, c)}: ~${cz(p.xp)} XP za ${cz(p.turns)} ${tahu(p.turns)}, zisk ${czm(p.net)}`;
        if (np.why === 'zero') {
            // it stops at 0 raids at its own bar (its start, or fractions of a turn): what the nálet alone is at the round's
            if (!(a && a.net > 0)) return '';
            const head = res.nb.own ? `Plán náletu výše s vaším začátkem ${cz(res.nb.plan.start)} stíhaček („Začít s“) nedá svou laťku ani prvním útokem`
                : 'Plán náletu výše nedá svou laťku ani prvním útokem (počítá ve zlomcích tahu)';
            return `${head}; při laťce kola ${cz(lam)} tu samotné nálety jsou ${what(a)}.`;
        }
        if (np.step) {
            return `Plán náletu výše (${n}× nálet) podle zákonů kola celý zahrát nejde: ${np.step > 1 ? `po ${np.step - 1}. útoku mu podle nich nezbudou žádné stíhačky` : 'podle nich nemá žádné stíhačky'}`
                + (a ? `; samotné nálety tu jsou ${what(a)}.` : '.');
        }
        const q = np.same;
        if (!q) return `Plán náletu výše (${n} ${utoku(n)}) se podle zákonů kola nevejde ${limit}.`;
        const at = np.ownAt(q.n), j = q.n;
        const cut = q.cut ? `Plán náletu výše (${n} ${utoku(n)}) se podle zákonů kola nevejde ${limit}` : '';
        if (np.shown === 'same') {
            // the nálet alone is the planner's raids: what the turn limit leaves, and the round's numbers against its own
            const parts = [];
            if (cut) parts.push(`${cut}: samotné nálety tu jsou ${firstK(j)}.`);
            if (np.differ) {
                // what moves the numbers (the recheck: "počká, až se vyrobí ztracené stíhačky" above fewer turns, and
                // 5 % less XP in the same turns, unexplained)
                const xp = q.xp < at.xp - 0.5 ? 'méně' : q.xp > at.xp + 0.5 ? 'víc' : '';
                parts.push(`Útoky plánu náletu výše kolo počítá se svými tahy: ${acctWhy(np, false)}. `
                    + (np.played <= 0 ? 'V nich se vaše připravenost dál obnovuje a vaše prestiž roste o vyrobené stíhačky'
                        : 'Vaše připravenost i prestiž tak podle kola mezi útoky rostou méně')
                    + (xp ? `, takže útoky dají ${xp} XP` : '')
                    + `: podle kola ~${cz(q.xp)} XP za ${cz(q.turns)} ${tahu(q.turns)}, podle plánovače náletu výše${q.cut ? ` po ${j}. útoku` : ''} ~${cz(at.xp)} XP za ${cz(at.turns)} ${tahu(at.turns)}.`);
            }
            return parts.join(' ');
        }
        if (!a) return '';
        // the planner's raids by the round's laws, named, and its own numbers when they differ
        const quoteQ = (cut ? `${cut}; ${firstK(j)} ${verbDa(j)} podle nich` : `Útoky plánu náletu výše (${j}× nálet, ${polCz('A', res.naletRatio)}) dají podle zákonů kola`)
            + ` ~${cz(q.xp)} XP za ${cz(q.turns)} ${tahu(q.turns)}, zisk ${czm(q.net)}`
            + (np.differ ? ` (plánovač náletu výše jim počítá ~${cz(at.xp)} XP za ${cz(at.turns)} ${tahu(at.turns)})` : '');
        const lt = (x, y) => Math.round(x) < Math.round(y);
        // what the planner was told or how it chooses; the round's own count of the same raids first when it alone is why
        // (by the planner's own numbers they would stand for the nálet alone), else last (the recheck: 17 % less XP by
        // the round's laws, while the page named only the planner's bar and fractions of a turn)
        const causes = () => {
            const l = np.causes || ['frac'], rest = l.filter(x => x !== 'acct');
            const part = l.includes('acct') ? acctPart(q, at) : '', first = !!part && l[0] === 'acct';
            const pl = rest.length ? `Plánovač náletu výše ${first ? 'navíc ' : ''}${andList(rest.map(x => CAUSE_CZ[x](np, res)))}` : '';
            if (!part) return pl ? ` ${pl}.` : '';
            const ac = `${acctWhy(np, true)}, a podle kola tak tytéž útoky ${part}`;
            return first ? ` Hlavně proto, že ${ac}.${pl ? ` ${pl}.` : ''}` : ` ${pl}; ${ac}.`;
        };
        if (np.reason === 'tol') {
            // (the row is the fewest turns within a tenth of a turn's worth of the best nálet alone, which the 1,5 turns
            // are measured from: the recheck read "o 1 662 XP (1,4 tahu při laťce) víc")
            const d = Math.round(a.net) - Math.round(q.net), dt = d / lam;
            const best = dt < PIN_TOL - 1e-9 ? '; nejlepší samotné nálety (do desetiny tahu stejně, ale za víc tahů) dají o víc než 1,5 tahu při laťce víc než útoky plánu' : '';
            return `${quoteQ}. Samotné nálety tu proto jsou ${what(a)}, o ${cz(d)} XP (${cz(dt, 1)} tahu při laťce) víc${best}.` + causes();
        }
        // (within 1,5 turns' worth, but below the round's bar where the best nálet alone pays: that is the reason, not how much)
        if (np.reason === 'pays') return `${quoteQ}: laťku kola nedají, nejlepší samotné nálety ano. Samotné nálety tu proto jsou ${what(a)}.` + causes();
        if (np.reason === 'type' && np.other) {
            if (np.side === 'A') {
                // a nálet alone wins, but with the planner's raids standing for it a plan with týl or noční would
                // (the plan by its blocks when the families table shows another plan of its family)
                const o = np.other, name = o.row ? `${FAM_SENT[o.key]} (zisk ${czm(o.net)})` : `${planText({ blocks: o.blocks }, null, c)}, zisk ${czm(o.net)}`;
                return `${quoteQ}; s nimi místo nejlepších samotných náletů by vyhrál plán s týlem či nočním, ${name}`
                    + (lt(o.net, q.net) ? ', protože při skoro shodě rozhoduje méně tahů' : '') + '. '
                    + `Nejlepší samotné nálety, ${planText(a, res.nalet.run, c)}, dají zisk ${czm(a.net)} a vyhrají i nad ním`
                    + (lt(a.net, o.net) ? ' (do desetiny tahu stejně, vyhrává méně tahů)' : '') + ': samotné nálety tu proto jsou ty.';
            }
            // a plan with týl or noční wins (the one shown, after a týl split too), but with the planner's raids a nálet alone would
            const w = res.plan;
            return `${quoteQ}; s nimi místo nejlepších samotných náletů by vyhrály samotné nálety`
                + (lt(q.net, w.net) ? ' (při skoro shodě rozhoduje méně tahů)' : '') + '. '
                + `${upper(FAM_SENT[w.key])} (zisk ${czm(w.net)}) ale porazí i nejlepší samotné nálety, ${planText(a, res.nalet.run, c)}, které dají zisk ${czm(a.net)}`
                + (lt(w.net, a.net) ? ' (do desetiny tahu stejně, vyhrává méně tahů)' : '') + ': o druhu útoků rozhodují všechny plány kola.';
        }
        // nothing pays and a nálet alone is the plan with the most XP per turn (of those with at least 3 raids, when theirs is
        // more and they have fewer)
        const fewer = q.xp / q.turns > res.run.rate + 1e-9 && q.n < 3 && res.plan.raids >= 3;
        return `${quoteQ}; laťku kola nedají ani ony, a když se nevyplatí nic, ukazuji plán s nejvíc XP za tah${fewer ? ' z plánů s aspoň 3 útoky' : ''}.`;
    }

    /* "po 10 náletech", "po 1 týlu", "po 3 nočních", "po 12 útocích" (types mixed) */
    const PO_CZ = { A: ['náletu', 'náletech'], T: ['týlu', 'týlech'], N: ['nočním', 'nočních'], X: ['útoku', 'útocích'] };
    /* types mixed: "po 13 náletech a 6 týlech" (in the order played) */
    const poCz = (k, types) => {
        const order = Array.from(new Set(types)), n = t => types.filter(x => x === t).length;
        if (!order.length) return `po ${k} ${PO_CZ.X[k === 1 ? 0 : 1]}`;
        return 'po ' + andList(order.map(t => `${n(t)} ${PO_CZ[t][n(t) === 1 ? 0 : 1]}`));
    };
    const PL_CZ = { A: 'nálety', T: 'týly', N: 'noční' };
    /* What playing the týl earlier (the nálet block split around it) gives,
     * against the plan (planCombined's split). */
    const splitClause = (res, sp) => {
        if (!sp || !sp.best) return '';
        const d = sp.best.net - sp.baseNet;
        if (sp.adopt) return `; takhle dřív vynese o ${cz(d)} XP víc nad laťkou, než kdyby šel až po všech ${sp.n} náletech`;
        return d <= 0 ? `; dřív zahraný (zbylé nálety po něm) by vynesl o ${cz(-d)} XP méně nad laťkou`
            : `; dřív zahraný by vynesl jen o ${cz(d)} XP víc (míň než desetina tahu)`;
    };
    /* The lines under the round's verdict (2-4 sentences; nocText adds the best noční): why a týl or noční
     * comes only after other raids (what it needs at his start, when it first
     * becomes possible, what you have), the raids at a block's end that give
     * less than the bar and what they do for the blocks after them, and from
     * when a týl after nálety is possible (planCombined's explain and split). */
    function explainText(res, items, split, run) {
        const lam = res.lambda, out = [];
        items.filter(x => x.kind === 'late' && x.k !== null).forEach(x => {
            let t = `${upper(TYPE_CZ[x.type])} jde až ${poCz(x.k, x.before)}${x.tag ? ` (${x.tag})` : ''}: na jeho začátku potřebuje ${cz(r100(x.need0))} ${UNIT_CZ[x.type]}, `
                + `po nich ${cz(Math.min(r100(x.needK), x.have))}; máte ${cz(x.have)}`;
            if (x.own > x.k) t += `. Plán ho hraje až po ${x.own}. útoku, kdy stačí ${cz(r100(x.needOwn))}`;
            if (x.type === 'T') t += splitClause(res, split);
            out.push(t + '.');
        });
        // a týl possible from his start, played after nálety
        const ft = run && run.rows.find(r => r.type === 'T');
        if (split && split.first === 0 && ft && !items.some(x => x.kind === 'late' && x.type === 'T')) {
            out.push(`Týl jde už od začátku (potřebuje ${cz(r100(split.need0))} tanků, máte ${cz(res.c.have.T)}); plán ho hraje po ${ft.i - 1}. útoku${splitClause(res, split)}.`);
        }
        items.filter(x => x.kind === 'tail').forEach(x => {
            const one = x.n === 1;
            const who = one ? `${x.from}. útok (${TYPE_CZ[x.type]})` : `útoky ${x.from}.–${x.to}. (${PL_CZ[x.type]})`;
            const why = [];
            // first: the next block is possible only after one of these raids
            const e = x.enables;
            if (e) why.push(`teprve po ${one ? 'něm' : `${e.k}. útoku`} stačí vašich ${cz(e.have)} ${UNIT_CZ[e.type]} na ${TYPE_CZ[e.type]}`);
            if (x.cut > 0.005) why.push(`jeho obrana pak bude o ${cz(100 * x.cut)} % nižší`);
            if (x.bank > 0.5) why.push(`výroba ${one ? 'jeho' : 'jejich'} tahů jde do zásoby (~${cz(x.bank, 1)} tahu) na pozdější náhradu ztrát`);
            out.push(`${upper(who)} ${one ? 'dává sám' : 'dávají samy'} jen ~${cz(x.xp / x.turns)} XP za tah (laťka ${cz(lam)}); plán ${one ? 'ho' : 'je'} hraje, `
                + `protože ${why.length ? andList(why) : `další bloky s ${one ? 'ním' : 'nimi'} vyjdou lépe`}.`);
        });
        return out.slice(0, 4);
    }

    /* The best plan with noční under a winner without it (planCombined's
     * nocni): when its noční first goes (naming its family, unless items, the
     * explained family's own, already say it) and what a noční costs in your
     * readiness. */
    function nocText(res, n, items) {
        if (!n) return [];
        const out = [], tag = items ? '' : `${FAM_SENT[n.key]}, zisk ${czm(n.net)}`;
        const late = items ? items.find(x => x.kind === 'late' && x.type === 'N' && x.k !== null) : n.late && n.late.k !== null ? n.late : null;
        if (late && !items) out.push(...explainText(res, [Object.assign({}, late, { tag })], null, null));
        const r = n.row, d = r.rDrop === null ? 0 : r.rBefore - r.rDrop;
        if (d >= 0.5) {
            out.push(`${late || !tag ? 'Jeden noční' : `Noční (${tag})`} s ${cz(r100(r.send))} ${INSTR_CZ.N} (${cz(100 * r.share)} % armády) `
                + `vám ${late ? 'pak ' : ''}ubere ${cz(d)} ${plural(d, FORMS.bod)} připravenosti (z ${cz(r.rBefore)} na ${cz(r.rDrop)} %, po 2 tazích útoku ${cz(r.rAfter)} %): `
                + `dopřipravení ${cz(r.readyTurns)} ${tahu(r.readyTurns)}.`);
        }
        return out;
    }

    /* The extra searches in the method text, by what they were for. */
    const extraText = res => {
        const e = res.extra || {}, parts = [];
        if (e.bank) parts.push(`${cz(e.bank)} s druhým nastavením zásoby výroby`);
        if (e.slack) parts.push(`${cz(e.slack)} s rezervou 5 % u nočního`);
        if (e.near) parts.push(`${cz(e.near)} s jednotkami, které vám chybějí`);
        return parts.length ? ` (a dalších ${andList(parts)})` : '';
    };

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
        // the nálet planner above says it in full whenever it plans (his jets known)
        if (rankText(v)) notes.push(warn(res.s0.J >= 1 ? `Hodnostní postih ${czPct1(c.rankPen)} XP jako v plánovači náletu výše (vaše hodnost ${cz(num(v.yourRank))}, jeho ${cz(num(v.hisRank))}).` : rankText(v)));
        if (!c.army) notes.push('Bez velikosti armády počítám dopřipravení vždy 5 tahů.');
        else if (c.army > c.armyIn + 1e-9) {
            // the nálet planner above says it in full whenever it plans (his jets known)
            notes.push(res.s0.J >= 1 ? `Armádu počítám jako v plánovači náletu výše: ${cz(c.army)} jednotek, pokles ${cz(c.drop, 1)} na 10 % armády.`
                : armyText({ from: c.armyIn, to: c.army, drop: c.dropIn, dropTo: c.drop }, ''));
        }
        if (!res.types.N.why) {
            const miss = [!c.known.T && 'tanků', !c.known.J && 'stíhaček'].filter(Boolean);
            if (miss.length) notes.push(`Noční počítá bez zničených ${miss.join(' a ')}: jejich počet neznám.`);
        }
        const npNote = res.types.A.why ? '' : npText(res);   // nálet out altogether: said above
        if (npNote) notes.push(npNote);
        const pays = !!plan && run.net > 0;
        if (res.nearMiss) {
            // a little short of a type: the round with just enough of it
            const m = res.nearMiss;
            notes.push(warn(`S ${cz(m.stock)} ${INSTR_CZ[m.type]} (o ${cz(m.more)} víc, ${m.prodTurns < 0.05 ? 'méně než desetina tahu' : `~${cz(m.prodTurns, 1)} tahu`} výroby) by kolo dalo `
                + `~${cz(m.run.xp)} XP za ${cz(m.run.turns)} ${tahu(m.run.turns)} (${cz(m.run.rate)} XP za tah), zisk ${czm(m.net)} při laťce ${cz(m.bar)}: ${planText(m.plan, m.run, c)}`
                + (plan ? ` – místo ~${cz(run.xp)} XP za ${cz(run.turns)} ${tahu(run.turns)} (${cz(run.rate)} XP za tah), zisk ${czm(run.net)}` : '')
                + '. Plán počítá s vašimi jednotkami, jak je zadáte; co se během kola vyrobí navíc, jde jen na náhradu ztrát.'));
        }
        // (a týl split cuts the search's nálet block in two: its nálety still add up to the cap)
        if (plan) plan.atMax.forEach(t => notes.push(t === 'A' && plan.blocks.filter(b => b.type === 'A').length > 1
            ? `Nálet: před týlem a po něm je celkem ${K.MAX.A} náletů, nejvíc, co zkouším; víc náletů by mohlo dát víc.`
            : `${upper(TYPE_CZ[t])}: ${K.MAX[t]} útoků za sebou je nejvíc, co zkouším; delší blok by mohl dát víc.`));
        if (plan) res.tight.forEach(w => {
            // (the need rounded to hundreds, never above your stock; a slack of 0,0 %: just enough - the recheck: "potřebuje
            // 14 300 z vašich 14 257", "o 0,0 % víc")
            const slack = cz(Math.max(0, 100 * (w.have / w.min - 1)), 1), exact = slack === cz(0, 1);
            let t = `${upper(TYPE_CZ[w.type])}: ${w.i}. útok potřebuje ${cz(Math.min(r100(w.min), w.have))} z vašich ${cz(w.have)} ${UNIT_CZ[w.type]} `
                + `(${czx(c.margin)}× jeho síly; rezerva ${slack} %). `
                + (exact ? 'Stačí přesně: má-li o trochu víc jednotek nebo silnější obranu, ' : `Stačí, aby měl o ${slack} % víc jednotek nebo silnější obranu, a `)
                + `ani všechny vaše nebudou ${czx(c.margin)}× jeho síly: ověřte to novou zprávou z rozvědky.`;
            if (w.later) t += ' Po tomto bloku jdou další, které s ním počítají.';
            if (w.type === 'N' && (w.rH > 70 + 1e-9 || w.rH < 68 - 1e-9)) {
                t += ` Běží navíc při jeho připravenosti ${czr(w.rH)} %: jak na ní závisí jeho síla u nočního, se nikdy neměřilo (noční na #152 byly vždy při 68–69 %), `
                    + 'a zpráva z rozvědky to neukáže; ukáže to až vaše ztráta v 1. nočním.';
                const a = res.alt;
                if (a) {
                    t += ` Plán s rezervou aspoň 5 % u nočního: ${planText(a.plan, a.run, c)}, ~${cz(a.xp)} XP za ${cz(a.turns)} ${tahu(a.turns)}, zisk ${czm(a.net)} místo ${czm(run.net)}`
                        + (a.slack !== null ? ` (rezerva ${cz(100 * a.slack, 1)} %).` : ' (bez nočního).');
                }
            }
            notes.push(warn(t));
        });
        if (plan && plan.blocks.some(b => b.type !== 'A')) {
            notes.push(`Týl a noční stojí na jeho taktické obraně (${czPct1((c.H0 - 1) * 100)} při 100 %): když je ve skutečnosti vyšší, týl selže a noční nepůjde. `
                + 'Karta Bonus započte jeho generála a pokroky, jen když je tam zaškrtnete (u .ghosta bez nich +161,8 % místo +465 %).');
        }
        if (plan && c.econFrom < Infinity && plan.blocks.some(b => b.type !== 'A')) {
            notes.push(`„Bez útočného generála od útoku č. ${cz(c.econFrom)}“ tu platí jen pro nálety (od ${cz(c.econFrom)}. náletu kola); týl a noční počítám s útočným generálem.`);
        }
        // týls or nálety before the first noční: how many depends on the noční estimates
        const nFirst = plan ? plan.blocks.findIndex(b => b.type === 'N') : -1;
        const nocDep = nFirst > 0;
        if (pays && res.band && res.band.count) {
            const b = res.band, span = (r, f = cz) => r[1] - r[0] < 0.5 ? f(r[0]) : `${f(r[0])}–${f(r[1])}`;
            const same = b.order.split('').filter(t => b.n[t][1] > b.n[t][0]).map(t => `${TYPE_CZ[t]} ${span(b.n[t])}×`);
            const others = b.count === 1 ? 'další plán dá' : b.count <= 4 ? `další ${b.count} plány dají` : `dalších ${cz(b.count)} plánů dá`;
            // (some of them netting more than the winner: it wins on fewer turns; the recheck: "od nejlepšího" read as the winner)
            const over = !b.over ? '' : `${b.count === 1 ? 'Dá' : b.over === 1 ? 'Jeden z nich dá' : b.over <= 4 ? `${b.over} z nich dají` : `${cz(b.over)} z nich dá`} víc než vítěz, ale za víc tahů: do desetiny tahu stejně, vyhrává méně tahů. `;
            notes.push(`Vrchol je plochý: ${others} zisk nad laťkou do ${b.pct ? '2 %' : 'desetiny tahu'} od nejlepšího `
                + `(${span(b.turns)} tahů, ${span(b.xp, x => cz(r100(x)))} XP${same.length ? `; ve stejném pořadí ${same.join(', ')}` : ''}). ` + over
                + (nocDep ? 'Na přesném počtu útoků tolik nezáleží, pokud sedí odhad nočního (níže)' : 'Na přesném počtu útoků tolik nezáleží')
                + '; po každém bloku si plán přepočítejte z nové zprávy z rozvědky.');
        }
        if (nocDep) {
            const before = Array.from(new Set(plan.blocks.slice(0, nFirst).map(b => b.type))).map(t => AFTER_CZ[t]).join(' a ');
            notes.push(`Kolik útoků hrát před nočním (po ${before}), závisí i na odhadu nočního: vaše ztráty a jeho ztráty vojáků mají předpokládaný tvar `
                + 'a konstanty z #152, kde se nevědělo, kolik mechů šlo; o 30 % jiné konstanty mohou počet těchto útoků posunout o jeden až několik. '
                + 'Zpráva z rozvědky je neověří, až 1. noční: zapište, kolik mechů jste poslali a ztratili a kolik vojáků ztratil on, a plán si přepočítejte.'
                + (!res.probe ? '' : (res.probe.i === 0 ? ' Noční jde už na začátku: když ho zahrajete první, dozvíte se to dřív'
                    : ` Noční jde už po ${res.probe.i}. útoku: když ho zahrajete tam, dozvíte se to dřív`)
                    + (res.probe.rH > 70 + 1e-9 ? ` (při jeho ${czr(res.probe.rH)} % ale ztráta ukáže i neměřený vliv jeho připravenosti).` : '.')));
        }
        if (pays && res.more) {
            const m = res.more;
            const tie = m.nextNet > 0
                ? (m.nextNet <= res.tol ? `, o málo víc než laťka ${cz(lambda)} (zisk jen +${cz(m.nextNet)}, míň než desetina tahu)` : `, víc než laťka ${cz(lambda)}`)
                : `; laťka je ${cz(lambda)}`;
            const dalsi = k => (k >= 2 && k <= 4 ? 'další ' : 'dalších ') + k;
            const part = m.part ? `; ${dalsi(m.part.k)} (dokud dávají aspoň ${cz(c.cutoff * 100)} % laťky) ~${cz(m.part.xp)} XP za ${cz(m.part.turns)} ${tahu(m.part.turns)} (${cz(m.part.rate)} XP za tah)` : '';
            // the round is the planner's raids, and the next one gives more than the bar: why the planner stops anyway (the
            // recheck: "Skončete po 9. útoku … další útok by dal méně než laťku" above "můžete pokračovat: … víc než laťka")
            let stops = '';
            if ((plan.planner || plan.same) && m.nextNet > 0) {
                const why = [];
                if (plan.same && cz(res.nb.lambda) !== cz(lambda)) why.push(`má laťku ${cz(res.nb.lambda)} ze samotných náletů`);
                if (plan.same && res.np.differ) why.push('počítá útoky se svými tahy');
                why.push('konec vybírá v průměru celých tahů (ve zlomcích tahu)');
                stops = ` Plánovač náletu výše přesto končí po ${res.np.n}. útoku: ${andList(why)}, a tak by mu další útok dal méně.`;
            }
            notes.push(`Když jiný cíl nemáte, můžete pokračovat: další ${TYPE_CZ[m.type]} dá ~${cz(m.next)} XP za tah${tie}${part}`
                + (m.k > 1 ? `; ${m.part ? 'všech ' + m.k : dalsi(m.k)} celkem ~${cz(m.xp)} XP za ${cz(m.turns)} ${tahu(m.turns)} (${cz(m.rate)} XP za tah)` : '') + '.' + stops);
        }
        if (c.turnCap < Infinity && run && run.rows.some(r => r.capped)) {
            const end = run.rows[run.rows.length - 1];
            notes.push(`Každý útok nejvýš ${cz(c.turnCap)} ${tahu(c.turnCap)} i s dopřipravením: kde by dopřipravení trvalo déle, další útok jde s nižší připraveností a sílou („při vaší připravenosti …“ v tabulce).`
                + (end.debt > 0 ? ` Součet kola počítá i dopřipravení po posledním útoku z ${cz(end.rEnd)} na ${cz(Math.min(100, c.target))} %: ${cz(end.debt)} ${tahu(end.debt)} (jako každé dopřipravení v kole; „Celkem tahů“ v tabulce ho u každého řádku obsahuje).` : ''));
        }
        if (c.maxTurns < Infinity) notes.push(`Jen plány do ${cz(c.maxTurns)} ${tahuDo(c.maxTurns)}.`);
        else if (plan && run.turns > 63) {
            // a long round without a turn limit: the plan counts on playing it all, him not recovering
            const head = run.rows.filter(r => r.cumT <= 60), x = head.length ? head[head.length - 1].cumXp : 0;
            notes.push(`Kolo má ${cz(run.turns)} ${tahu(run.turns)} a počítá s tím, že ho dohrajete a on se mezitím neobnoví.`
                + (plan.blocks.length > 1 ? ` První bloky připravují ty další: po 60 tazích má ~${cz(x)} XP (${cz(100 * x / run.xp)} % celku).` : '')
                + ' Kolik tahů na kolo máte, zadejte do „Nejvíc tahů na kolo“: plán pro méně tahů vypadá jinak.');
        }
        notes.push('Plán počítá s tím, že on během kola nehraje tahy: jeho připravenost, jednotky ani spokojenost se nevrací '
            + '(.ghost v žádném ze 6 kol náletů tahy nehrál, #49 a #152 ve 3 dalších taky ne). Když se vrací, týly přijdou vniveč.');

        // the lines under the verdict: why the blocks come where they do (and, without a noční, the best noční: below for a nálet-only winner)
        let explainHtml = plan && run && !plan.planner ? explainText(res, res.explain || [], res.split, run).join(' ') : '';
        if (plan && plan.key !== 'A' && res.nocni) explainHtml = [explainHtml].concat(nocText(res, res.nocni, null)).filter(Boolean).join(' ');
        // the other setting of "production banked for the next attack type", when its plan is another one
        if (res.bankAlt && res.bankAlt.plan) {
            const a = res.bankAlt, r = a.run;
            notes.push(`${a.bankAcross ? 'Kdyby výroba během útoků šla do zásoby i pro další typ útoku' : 'Kdyby výroba během útoků jednoho typu nenahrazovala ztráty jiného typu'} `
                + `(zaškrtávátko „Výroba během útoků jde do zásoby i pro další typ útoku“), bylo by kolo ${planText(a.plan, r, c)}: `
                + `~${cz(r.xp)} XP za ${cz(r.turns)} ${tahu(r.turns)} = ${cz(r.rate)} XP za tah.`);
        }
        // not searched: it would have taken about as long as the round's own search, and the page waits for it
        if (res.bankSkip) notes.push('Druhé nastavení zaškrtávátka „Výroba během útoků jde do zásoby i pro další typ útoku“ jsem tentokrát nezkoušel: '
            + `hledání by stránku zdrželo o dalších ~${cz(res.bankSkip.ms)} ms. Plán s ním uvidíte, když zaškrtávátko přepnete.`);
        // signed after rounding: "±0", never "−0"
        const sg = (x, d = 0) => { const r = Math.round(x * 10 ** d) / 10 ** d; return (r > 0 ? '+' : r < 0 ? '−' : '±') + cz(Math.abs(r), d); };
        const sgPct = x => sg(x, Math.abs(x) < 9.95 ? 1 : 0) + ' %';   // −0,1 %, not −0 %
        let verdict;
        const defer = !!res.np && res.np.mode === 'defer';
        if (!plan) {
            // (only nálet and the nálet planner plays no raid: its verdict)
            verdict = res.noXp ? 'Bez obou prestiží (vaší a jeho) nespočítám XP.'
                : defer ? `Nevyplatí se nic: plán náletu výše nedá laťku ani prvním útokem (laťka ${cz(lambda)} XP za tah, jako v plánovači náletu). Týl ani noční tažení teď nejdou (níže).`
                    : 'Na tento cíl teď nejde žádný z útoků (viz poznámky).';
        } else {
            const blocks = plan.blocks.map((b, bi) => {
                const rows = run.rows.filter(r => r.block === bi);
                if (!rows.length) return '';
                const a = rows[0].send, z = rows[rows.length - 1].send;
                const sends = Math.abs(a - z) < 50 ? cz(r100(a)) : `${cz(r100(a))} → ${cz(r100(z))}`;
                // (every raid at the minimum, his strop below it; a size cut to his strop or loss caps: blockHow)
                const how = blockHow(b.type, b.pol, rows, c, true);
                // nálety without the attack general (the nálet form's "Bez útočného generála od útoku č.")
                const econ = rows.find(r => r.econ);
                return `<strong>${rows.length}× ${TYPE_CZ[b.type]}</strong> (${how}, ${sends} ${UNIT_CZ[b.type]}`
                    + (econ ? `; od ${econ.k}. náletu bez útočného generála` : '') + ')';
            }).filter(Boolean).join(', pak ');
            const onlyA = plan.key === 'A';
            const total = `Celkem ~<strong>${cz(run.xp)} XP</strong> za <strong>${cz(run.turns)} ${tahu(run.turns)}</strong> = <strong>${cz(run.rate)} XP za tah</strong>`;
            const sum = `${total}; zisk nad laťkou ${czm(run.net)} (laťka ${cz(lambda)} XP za tah${res.barOf === 'nalet' ? ', jako v plánovači náletu' : ''})`;
            const label = plan.planner ? ' – plán náletu výše' : plan.same ? ' – útoky plánu náletu výše' : '';
            const tn = res.families.filter(f => f.bits !== BIT.A);
            const tnText = tn.some(f => f.plan && f.plan.net > 0) ? 'Kombinace s týlem nebo nočním vynesou méně (níže).'
                : tn.some(f => f.plan) ? 'Týl ani noční tažení se nevyplatí (níže).' : 'Týl ani noční tažení teď nejdou (níže).';
            // a family row netting more than the winner: it wins on fewer turns, within a tenth of a turn's worth (the
            // recheck: "Nejvíc vynesou … Kombinace s týlem nebo nočním vynesou méně" above a týl + nálet row netting more);
            // else a plan of the band netting more ("Vrchol je plochý … Dá víc než vítěz"; the recheck: "Nejvíc vynese"
            // above it), named by its blocks. Nets and their differences as shown, rounded
            const over = !pays ? null : res.families.filter(f => f.plan && f.plan !== plan && Math.round(f.plan.net) > Math.round(run.net))
                .sort((x, y) => y.plan.net - x.plan.net)[0] || null;
            const bt = pays && !over && res.band && res.band.top ? res.band.top : null;
            // (a týl or noční plan netting more than a nálet alone that wins: not "vynesou méně")
            const oMore = (!!over && over.key !== 'A') || (!!res.band && res.band.overO > 0);
            if (defer && !pays) {
                // only nálet: the round is the nálet planner's plan, also where its whole turns fall below its bar (the recheck:
                // "Nevyplatí se nic" under "Skončete po 3. útoku")
                verdict = `Jde jen nálet – plán náletu výše: ${blocks}. ${total}; v celých tazích je to pod laťkou plánovače `
                    + `(${cz(lambda)} XP za tah; zisk nad laťkou ${czm(run.net)}), plánovač útoky vybírá ve zlomcích tahu. ${tnText}`;
            } else if (!pays) {
                verdict = `Nevyplatí se nic: žádný plán nedá laťku. Nejvíc XP za tah dá ${blocks}. ${sum}.`;
            } else {
                verdict = `${over || bt ? (onlyA ? 'Vyhrávají samotné nálety' : 'Vyhrává') : (onlyA ? 'Nejvíc vynesou samotné nálety' : 'Nejvíc vynese')}${label}: ${blocks}. ${sum}. `;
                const tie = (net, turns) => `o ${cz(Math.round(net) - Math.round(run.net))} XP víc nad laťkou, `
                    + `ale za ${cz(turns)} ${tahu(turns)} místo ${cz(run.turns)}: do desetiny tahu stejně, vyhrává méně tahů`;
                if (over) {
                    verdict += `${over.key === 'A' ? 'Samotné nálety dají' : `${upper(FAM_SENT[over.key])} dá`} ${tie(over.plan.net, over.plan.turns)}${onlyA ? ' (níže)' : ''}. `;
                } else if (bt) {
                    // (the same order and sends, only other counts: just those; else the plan by its blocks)
                    const same = bt.blocks.length === plan.blocks.length && bt.blocks.every((b, k) => b.type === plan.blocks[k].type && b.pol === plan.blocks[k].pol);
                    const diff = same ? bt.blocks.map((b, k) => (b.n !== plan.blocks[k].n ? `${b.n}× ${TYPE_CZ[b.type]} místo ${plan.blocks[k].n}×` : '')).filter(Boolean) : [];
                    const name = diff.length ? `Stejné pořadí, jen ${andList(diff)},` : `${bt.same ? 'Útoky plánu náletu výše' : 'Plán'} ${planText(bt, bt.run, c)}`;
                    verdict += `${name} dá ${tie(bt.net, bt.turns)}. `;
                }
                if (onlyA) {
                    if (!oMore) verdict += tnText;
                    const eb = res.explainBest;
                    if (eb) {
                        // (a plan that does not pay: only when its týl or noční first goes, not why it plays raids below the bar)
                        const lines = explainText(res, eb.plan.net > 0 ? eb.items : eb.items.filter(x => x.kind === 'late'), null, null).slice(0, 2);
                        const ebN = res.nocni && res.nocni.key === eb.key;
                        lines.push(...nocText(res, res.nocni, ebN ? eb.items : null));
                        if (lines.length) {
                            explainHtml = (eb.plan.net > 0 ? `${oMore ? 'Z plánů s týlem či nočním je nejlepší' : 'Nejlepší z nich je'} ${FAM_SENT[eb.key]} (zisk ${czm(eb.plan.net)}). `
                                : `Nejblíž laťce je ${FAM_SENT[eb.key]} (zisk ${czm(eb.plan.net)}). `) + lines.join(' ');
                        }
                    }
                } else if (nalet && (nalet.plan.same || nalet.run.net > 0)) {
                    // (differences of the numbers shown, rounded)
                    const nr = nalet.run, d = Math.round(run.rate) - Math.round(nr.rate);
                    verdict += `${nalet.plan.same ? 'Samotné nálety: útoky plánu náletu výše,' : 'Samotné nálety: nejlépe'} ${planText(nalet.plan, nalet.run, c)}, `
                        + `~${cz(nr.xp)} XP za ${cz(nr.turns)} ${tahu(nr.turns)} = ${cz(nr.rate)} XP za tah${nr.net > 0 ? '' : ' (pod laťkou)'}; `
                        + `celé kolo dá ${sg(d)} XP za tah (${sgPct(100 * d / nr.rate)}) a ${sg(Math.round(run.xp) - Math.round(nr.xp))} XP celkem.`;
                } else if (nalet && nalet.rate3 > 0) {
                    const d = Math.round(run.rate) - Math.round(nalet.rate3);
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
                    // (only nálet, the nálet planner plays no raid: the round is that plan)
                    if (f.why[0].why === 'zero') return `<tr class="round-no"><td>${name}</td><td colspan="5" class="round-why">nevyplatí se: plán náletu výše nedá laťku ani prvním útokem</td></tr>`;
                    const why = Array.from(new Set(f.why.map(w => whyText(res, w, true)))).join('; ');
                    return `<tr class="round-no"><td>${name}</td><td colspan="5" class="round-why">nejde: ${why}</td></tr>`;
                }
                // (the nálet planner's plan below its bar in whole turns: still the plan, so not "nevyplatí se")
                const low = p.planner ? `pod laťkou v celých tazích <span class="nalet-sub">(${czm(p.net)})</span>` : `nevyplatí se <span class="nalet-sub">(${czm(p.net)})</span>`;
                return `<tr class="${p === plan ? 'nalet-best' : ''}"><td>${name} <span class="nalet-sub">${planText(p, p === plan ? run : f.run, c)}${p.planner ? ' – plán náletu výše' : p.same ? ' – útoky plánu náletu výše' : ''}</span></td>`
                    + `<td>${p.raids}</td><td>${cz(p.xp)}</td><td>${cz(p.turns)}</td><td>${cz(p.rate)}</td>`
                    + `<td>${p.net > 0 ? `<strong>${cz(p.net)}</strong>` : low}</td></tr>`;
            }).join('');
            const famHead = ['Útoky', 'Útoků', 'Celkem XP', 'Celkem tahů', 'Průměr XP za tah',
                plan || defer ? `Zisk nad laťkou (XP − ${cz(lambda)} × tahy)` : 'Zisk nad laťkou'];
            const bar = res.barOf === 'nalet' ? 'laťka plánovače náletu výše (jde jen nálet)'
                : `${cz(c.cutoff * 100)} % z nejlepšího průměru XP za tah ${barBase}`;
            famTable = `<h3 class="nalet-h">Které útoky se vyplatí</h3>`
                + `<p class="plan-hint">Pro každou kombinaci typů nejlepší plán (pořadí, počty, velikosti), v celých tazích, jak se kolo hraje.`
                + (plan || defer ? ` <strong>Laťka</strong> ${cz(lambda)} XP za tah = ${bar}; zisk nad laťkou = celkem XP − laťka × tahy. `
                    + 'Kde vyjde záporný, kombinace se proti nejlepšímu kolu nevyplatí.' : '') + '</p>'
                + `<div class="nalet-scroll"><table class="vis_tbl nalet-plan round-fams"><tr>${famHead.map(h => `<th>${h}</th>`).join('')}</tr>${fams}</table></div>`;
        }

        let runTable = '', checks = '';
        if (run && run.rows.length) {
            const head = ['Útok', 'Typ', 'Pošlete (× jeho síly)', 'Jeho jednotky / připravenost', 'Zničíte', 'Ztratíte', 'XP',
                'Tahy (2 + dopřipravení | náhrada ztrát)', 'XP za tah', 'Celkem XP', 'Celkem tahů', 'Průměr'];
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
                const ready = (r.rAfter !== null ? `vaše připravenost hned po útoku ${cz(r.rDrop, 1)} %, po jeho 2 tazích ${cz(r.rAfter, 1)} %; ` : '')
                    + `ztráty = ${cz(r.lossTurns, 1)} tahu výroby, z toho ${cz(Math.min(r.bank, r.lossTurns), 1)} z dřívější výroby → náhrada ztrát ${cz(rebuild, 1)}`;
                return `<tr class="${k && r.block !== run.rows[k - 1].block ? 'round-block' : ''}">`
                    + `<td>${r.i}.</td><td>${TYPE_CZ[r.type]}</td>`
                    + `<td><strong>${cz(r.send)}</strong> <span class="nalet-sub">${Number.isFinite(r.rho) ? cz(r.rho, 2) + '×' : '–'}`
                    + `${r.rBefore < Math.min(100, c.target) - 0.05 ? `, při vaší připravenosti ${cz(r.rBefore)} %` : ''}</span></td>`
                    + `<td>${his(r)}</td><td>${kill(r)}</td><td>${units(r.lost, r.type)}</td><td>${cz(r.xp)}</td>`
                    + `<td title="${ready}">${cz(r.cost)} <span class="nalet-sub">(2 + ${cz(r.readyTurns)}${r.capped ? ' zkrácené' : ''} | ${cz(rebuild, 1)}${r.byLoss ? ', náhrada ztrát' : ''})</span></td>`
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
                // what a noční costs in readiness was never measured: the mechs sent and the readiness before and after it settle it
                items.push(`<strong>Noční:</strong> jeho mechové = jeho ztráta mechů ÷ 0,04 (předpověď: ztratí ${cz(fn.km)} z ${cz(fn.his)}); `
                    + `jeho ztráta vojáků ≈ ${cz(fn.kx)}; vaše ztráta mechů ÷ poslaní mechové ≈ ${cz(100 * fn.lost / fn.send, 1)} % `
                    + `(předpověď ${cz(fn.lost)} z ${cz(fn.send)}). Ztráta a vojáci jsou odhad z #152 – tady se to zpřesní nejvíc. `
                    + 'Zapište, kolik mechů jste poslali a jakou připravenost jste měli před ním a po něm (po jeho 2 tazích; útok ji srazí hned a ty 2 tahy ji vracejí podle pásma): kolik připravenosti noční ubere, '
                    + 'se zatím nikdy neměřilo (zprávy počet poslaných mechů neuvádějí).'
                    + (fn.share !== null ? ` Plán počítá každou jednotku jako 1: ~${cz(fn.rBefore, 1)} → ~${cz(fn.rDrop, 1)} % hned po útoku (po jeho 2 tazích ~${cz(fn.rAfter, 1)} %).` : ''));
            }
            if (fa) {
                items.push(`<strong>Nálet:</strong> vaše ztráta ≈ ${units(fa.lost, 'A')}, jeho ≈ ${cz(fa.lj)}`
                    + (fa.rH < 100 ? ` (při jeho ${czr(fa.rH)} % ztrácíte méně než při 100 % – odhad z jediného případu).` : '.'));
            }
            items.push('U každého útoku si zapište: kolik jednotek jste poslali, vaši připravenost před ním a po něm (po jeho 2 tazích) a kolik tahů jste '
                + 'do dalšího útoku odehráli. Z toho se zpřesní pokles připravenosti a ztráty.');
            checks = `<h3 class="nalet-h">Po prvním útoku každého typu zkontrolujte</h3><ul class="poznatky-list">${items.map(x => `<li>${x}</li>`).join('')}</ul>`;
        }

        const tag = (cls, text) => `<span class="round-tag ${cls}">${text}</span>`;
        const OK = tag('ok', 'ověřeno'), FIT = tag('fit', 'odhad z #152'), EST = tag('fit', 'odhad'), ASS = tag('ass', 'předpoklad'), HELP = tag('help', 'nápověda');
        const kappa = K.TYL.CT * c.base * generalMul(c.gens, c.genLevel, res.s0.pa || 1, res.s0.pd || 0) / c.H0;
        const barLaw = res.barOf === 'nalet'
            ? `laťka plánovače náletu výše (jde jen nálet; ${cz(lambda)})`
            : `${cz(c.cutoff * 100)} % z nejlepšího průměru XP za tah ${res.bar3 ? `plánů s aspoň 3 útoky (${cz(res.rate3)})`
                : `všech plánů (žádný nemá 3 útoky${res.rate3 > 0 ? `; ${cz(res.rate3)}` : ''})`}`;
        // your noční loss as a share of the mechs sent, in this run (else at his start)
        const nRows = run ? run.rows.filter(r => r.type === 'N') : [];
        const shares = nRows.length ? nRows.map(r => 100 * r.lost / r.send)
            : [100 * K.NOC.CN * hisH100(c, res.s0) * (res.s0.rH / 100) * c.h6 / ourY(c, res.s0, 'N')];
        const sh0 = Math.min(...shares), sh1 = Math.max(...shares);
        const share = cz(sh0, 1) === cz(sh1, 1) ? cz(sh0, 1) : `${cz(sh0, 1)}–${cz(sh1, 1)}`;
        const laws = [
            `${HELP} <strong>Násobek jeho obrany</strong> = (1 + jeho taktická obrana z kalkulačky, čtená při připravenosti 100) × jeho připravenost ÷ 100 (nápověda 6.2.4); klesá s jeho základnami a spokojeností jako v plánovači náletu. <strong>Jeho síla</strong> = jeho jednotky × násobek jeho obrany ÷ váš bonus: „1,2× jeho síly“ je 1,2× tolik vašich jednotek.`,
            `${OK} <strong>Váš bonus</strong> = (1 + bonus) × generál × Robokracie 1,2; Stratég 8 = ×1,40 (změřeno při přepnutí na ekonomického, 6. 12.). „Bez útočného generála od útoku č.“ tu platí jen pro nálety (od toho náletu kola), týl a noční počítám s útočným generálem.`,
            `${HELP} <strong>Robokracie</strong> jen u nočního a náletu, ne u týlu (nápověda 5.3; u nočního ji v sobě mají jeho konstanty, změřit zvlášť se nedá).`,
            `${FIT} <strong>Týl – výhra</strong>, když vaše tanky × váš bonus ≥ jeho tanky × násobek jeho obrany (na #152 podle těchto zákonů selhal při 0,77× a 0,98× jeho síly, vyhrál od 1,24×). Posílá se ${cz(c.margin, 1)}× jeho síly, přepočítané každý útok (minimum, aspoň 200), nebo všechny tanky.`,
            `${OK} <strong>Týl – vaše ztráty</strong>: 8 % poslaných tanků.`,
            `${FIT} <strong>Týl – jeho ztráty</strong> = κ × vaše ztráta × 100 ÷ jeho připravenost; κ = 0,386 × váš bonus ÷ (1 + jeho taktická obrana) × 0,99 za každý další týl (zde ~${cz(kappa, 2)}), nejvýš půlka jeho tanků. Mimo vzorek ±3 %, ale v některých sezeních o 9–13 % níž.`,
            `${OK} <strong>Týl – jeho připravenost</strong> po výhře −min(9, ⌈0,30 × (připravenost − 68)⌉), ne pod 68 %: 100 → 91, 84, 79, 75, 72, 70, 69, 68. Neúspěch ji nemění (492 z 494 týlů tohoto věku).`,
            `${OK} <strong>Týl – XP</strong>: preset týl (c 0,32, nejméně 150, za čarou −15 %); neúspěch ¼.`,
            `${FIT} <strong>Týl – XP dalších týlů</strong>: × 0,99 za každý další týl v kole (v prosinci −0,8 až −1,1 % na útok; XP jde 1 : 1 s jeho ztrátami tanků).`,
            `${HELP} <strong>Noční – velikost</strong>: na jeho mecha u = násobek jeho obrany × 1,1 (hodnost ≥ 6) ÷ váš bonus vašich mechů (jeho připravenost se tu nikdy neměřila: noční na #152 byly vždy při 68–69 %); posílá se aspoň ${cz(c.margin, 1)} × jeho mechové × u. Velikost se určí v 1. útoku bloku a drží: 1,2×, 1,5×, 2×, 3× jeho síly (nejvýš strop jeho ztrát), nebo všechny mechy; nebo strop jeho ztrát = tolik mechů, aby jeho ztráty vojáků, tanků a stíhaček narazily na strop (8 %, 12 %, 12 %), přepočítané každý útok.`,
            `${ASS} <strong>Noční – intenzita</strong> k = 0,031 × (poslaní ÷ u − jeho mechové); tvar je předpoklad, konstanta z #152 (zprávy neříkají, kolik mechů šlo).`,
            `${OK} <strong>Noční – jeho ztráty</strong>: vojáci min(8 %, 10 k), tanky min(12 %, 3 k), stíhačky min(12 %, 4 k), základny ${c.fortified ? '6 % (opevněné)' : '12 %'}, mechové 4 %.`,
            `${ASS} <strong>Noční – vaše ztráty</strong> = 0,091 × poslaní × u (zde ≈ ${share} % poslaných; na #152 9–11 %); tvar je předpoklad, konstanta z #152.`,
            `${OK} <strong>Noční – XP</strong>: preset noční (c 0,25, bez minima, za čarou −15 %); 74 ze 79 nočních do 5 %.`,
            `${OK} <strong>Nálet – co ověřeno</strong>: strop jeho ztrát 16 % stíhaček, bunkry 0,97 % poslaných (nejvýš 4 %), základny ${c.fortified ? '5 % (opevněné)' : '10 % (bez opevnění podle nápovědy, na náletu neměřeno)'}, spokojenost, výše XP (preset 4.12).`,
            `${EST} <strong>Nálet – odhad</strong>: jeho ztráty stíhaček pod stropem a vaše ztráty (zákony plánovače náletu výše: jeho ztráty 4,85 % poslaných, bez stropu přesně 5× jeho ztráta bunkrů v 18 náletech různých hráčů; vaše ztráty úměrně poslaným, ±0,6 % u 22 útoků #95 na .ghosta se známým počtem stíhaček, ±2,5 % u 52 náletů mazea a dalších; pozdní útoky dávají v modelu o 6–10 % méně XP, než přišlo).`,
            `<strong>Nálet – velikost</strong>: 1,2×, 1,4×, 1,7×, 2×, 2,5× jeho síly, velikost z plánovače náletu, jeho strop nebo všechny stíhačky. Jde-li jen nálet (žádný plán s týlem ani nočním), je kolo přímo plán náletu výše: jeho útoky, jeho čísla, jeho laťka i jeho verdikt (s limitem tahů jen útoky, které se vejdou; máte-li méně stíhaček, než posílá, samotné nálety s vašimi). Jinak jsou útoky plánu náletu výše jedním z plánů kola, spočítané podle zákonů kola: plánovač náletu mezi útoky hraje stejné tahy jako kolo (i tahy náhrady ztrát), takže tytéž útoky dají podle obou stejně XP za stejné tahy (do 9. 12. hrál jen 2 + dopřipravení a náhradu ztrát připočetl, a podle kola pak dávaly skoro vždy méně XP). Vlastní čísla plánovače se s plány kola nesrovnávají a do laťky nevstupují. Jako samotné nálety je ukážu, když dají nejvýš o 1,5 tahu (v XP při laťce) méně než nejlepší samotné nálety (celé tahy samy posunou součet o tah nebo dva), laťku dají, pokud ji dají ty nejlepší, a když s nimi místo všech samotných náletů vyhraje stejný druh plánu (samotné nálety, nebo plán s týlem či nočním) jako se všemi plány: o druhu útoků rozhodují všechny plány kola, ne útoky plánu náletu. Jinak ukážu nejlepší samotné nálety kola a napíšu proč. S limitem tahů jen útoky, které se vejdou.`,
            `${HELP} <strong>Vlastenec</strong> (jeho obranný generál; nápověda 6.3.3): ${c.vlast > 0 ? `úroveň ${cz(c.vlast)}, vaše ztráty jednotek × ${cz(c.vlastF, 2)} v týlu, nočním i náletu` : 'nemá (pole „Jeho Vlastenec“ prázdné)'}; jeho +4 % obrany za úroveň je v jeho bonusu z karty Bonus.`,
            `${HELP} <strong>Protiletecká obrana</strong> (jeho pokrok; nápověda, Technologie): ${c.po ? 'zaškrtnutá' : 'nezaškrtnutá'}. Má-li ji, jeho bunkry brání proti náletu dvojnásob (v jeho síle a bezpečném minimu celé bunkry místo poloviny), vaše ztráty stíhaček jsou o 20 % vyšší a základen zničíte o 20 % méně. Na datech zatím neověřeno: .ghost ji nemá.`,
            `${FIT} <strong>Nálet po týlech</strong>: vaše ztráty × (jeho připravenost ÷ 100)<sup>0,9</sup> (jediný případ, #152 4. 12.).`,
            `${HELP} <strong>Vaše připravenost</strong> útokem hned klesne o (pokles na 10 % armády) × 10 × poslané jednotky ÷ armáda, nejníž na 40 %, a 2 tahy útoku ji už vracejí podle pásma (dopřipravení začíná od té viděné hodnoty); každá jednotka (stíhačka, mech, tank) počítá 1 (nápověda 6.2.4: čím větší část armády útočí, tím víc klesá). Armáda = všechny vaše jednotky i s bunkry, aspoň stíhačky, mechové a tanky z formuláře; pokles jde podle podílu z celé armády, takže větší armáda útok zmenší; roste o výrobu během tahů útoku a klesá o ztráty (jako v plánovači náletu). Dopřipravení na cíl jako u náletu. U nočního: na #152 (3.–4. 12.) vychází s armádou ~330–360 tisíc jednotek, kterou jste tehdy s mechy měli, a poklesem ~4,7 mezi nočními 65 a 50 tahů (viděno ~60 a 49): 3. 12. sedí, 4. 12. o 5 tahů víc a nižší pokles to nespraví – tahy pak určuje náhrada ztracených mechů; s armádou formuláře 210 000 a poklesem 4,5 to vychází 85 a 67 tahů. Zadávejte proto armádu, jakou máte teď, a pokles změřený na ní.`,
            `${ASS} <strong>Tahy útoku</strong> = to delší z: 2 + dopřipravení, nebo tahy, které vyrobí ztracené jednotky – jako v plánovači náletu. Jedna výroba pro všechny jednotky (stíhačky ${cz(c.prod)}, mechové ${cz(c.prodM)}, tanky ${cz(c.prodT)} za tah; tanky odhad): co se vyrobí navíc, jde do zásoby (v tazích výroby) na ztráty dalších útoků${c.bankAcross ? ', i jiného typu – třeba tahy týlů vyrobí mechy na ztráty pozdějších nočních' : ' jen téhož typu: každý typ útoku má vlastní zásobu, nálety po týlu pokračují s tou, kterou nechaly nálety před ním'} (zaškrtávátko „Výroba během útoků jde do zásoby i pro další typ útoku“). Vaše zásoba jednotek je, jak ji zadáte.`,
            `${ASS} <strong>On během kola nehraje tahy</strong>: na .ghostovi to platilo v 6 kolech náletů (až 12 útoků), na #49 a #152 ve 3 dalších; jiné cíle se mezi týly obnovovaly a kola s týlem a nočním bývají delší.`,
            `<strong>Výběr</strong>: vše v celých tazích, jak se kolo hraje. Laťka = ${barLaw}; zisk nad laťkou = XP − laťka × tahy. Vyhraje největší zisk, při skoro shodě (do desetiny tahu) méně tahů; když laťku nedá žádný plán, ukážu ten s nejvíc XP za tah. Hraje-li vítěz nálety před týlem, zkusím ještě týl hned, jak jde (nálety rozdělené kolem něj, v celých tazích); vezmu to, jen když to dá o víc než desetinu tahu víc. Bloky nejvýš: týl ${K.MAX.T}×, noční ${K.MAX.N}×, nálet ${K.MAX.A}× (plán náletu výše má tolik útoků, kolik mu dovolí jeho „Počet útoků“). Prošel jsem ${cz(res.count)} ${plural(res.count, FORMS.plan)}${extraText(res)} za ${cz(res.ms)} ms.`,
        ];
        const how = `<details class="page-collapse plan-how round-how"${open ? ' open' : ''}><summary>Jak se to počítá</summary>`
            + `<ul class="poznatky-list">${laws.map(x => `<li>${x}</li>`).join('')}</ul></details>`;

        return `<p class="nalet-verdict">${verdict}</p>`
            + (explainHtml ? `<p class="round-explain">${explainHtml}</p>` : '')
            + `<ul class="poznatky-list round-notes">${notes.map(x => `<li>${x}</li>`).join('')}</ul>`
            + famTable + runTable + checks + how;
    }

    api.roundHtml = roundHtml;   // the page's output, for tests
    api.planNote = planNote;
    api.fromBonusTab = fromBonusTab;

    const start = () => { initTabs(); initPlanner(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})(typeof window !== 'undefined' ? window : globalThis);
