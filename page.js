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
 *     bases: 5 %; spokojenost: 14 % of (spokojenost − 60);
 *   - you lose 0.208 × sent^0.72 × (his jets + ½ bunkers)^0.22 ×
 *     (his bonus ÷ yours)^1.2 (the 7 raids of 7.12 with a known send, ±2 %,
 *     both generals; the exponents from 34 raids of 30.11–6.12, ±5.6 %);
 *   - XP: the nálet preset "(4.12)" of the Útoky tab.
 */
(function (root) {
    'use strict';

    const M = {
        KILL_K: 0.0574, KILL_X: 0.83, KILL_CAP: 0.16,
        BUNK_K: 0.0097, BUNK_CAP: 0.04,
        BASES: 0.05, SPOK: 0.14, SPOK_FLOOR: 60,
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
     *   war    valka_xp (1, 1.1 first hour, 0.5 just declared, 1/3 no war) */
    function xpRaid(p) {
        if (!(p.pa > 0) || !(p.pd > 0)) return null;
        const D = p.D <= 2.5 * p.A ? p.D : 2.5 * p.A + 0.25 * (p.D - 2.5 * p.A);
        const lr = Math.log(p.pd / p.pa);
        const pp = Math.exp(0.8 * lr - 0.5 * lr * lr) * Math.pow(p.pa / 1e6, -1 / 3);
        const h = 1 + (p.rankPen || 0) / 100;
        let x = Math.max(M.XP_FLOOR, M.XP_C * (p.war > 0 ? p.war : 1) * (D + p.A / 3) * pp * h);
        if (p.mozek) x *= M.MOZEK;
        if (x > M.XP_CAP) x = M.XP_CAP + 0.5 * (x - M.XP_CAP);
        return x * Math.min(1, (1 - M.LINE_CUT * (p.line ? 1 : 0)) / h);
    }

    /* A whole round. Returns null when his jets or either bonus is missing.
     * o (strings from the form are fine):
     *   J B Z land S pd hisPct w hisRank        the target (spy report)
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
        const spok = s => 1 + Math.max(-0.5, Math.min(0.4, (s - 100) * 0.005));
        const hisAt = (z, s) => H0 * (1 + w + basesEffect(z, land)) / (1 + w + basesEffect(Z0, land))
            * (S0 === null ? 1 : spok(s) / spok(S0));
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
            const lz = M.BASES * Z;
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

    const api = { planRound, planBest, stopAt, xpRaid, killed, generalMul, rankPenalty, basesEffect, readyGain, reReady, reReadyFrac, CAP_RATIO, M };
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

    /* What the Bonus tab knows about the target, once a spy report is pasted. */
    function fromBonusTab() {
        const txt = id => { const e = document.getElementById(id); return e ? e.textContent : ''; };
        const val = id => { const e = document.getElementById(id); return e ? e.value : ''; };
        const out = {
            J: readNum(txt('Stíhačky')), B: readNum(txt('Bunkry')),
            Z: readNum(val('input-vojenskeZakladny') || txt('Vojenské_základny')),
            land: readNum(txt('Rozloha')), S: readNum(val('input-spokojenost') || txt('Spokojenost')),
            w: readNum(val('input-silaZbraniEffect')), hisPct: readNum(txt('tacticalDefenseBonus')),
            pd: readNum(txt('spyPrestiz')),
        };
        Object.keys(out).forEach(k => { if (!Number.isFinite(out[k])) delete out[k]; });
        return out;
    }

    function initPlanner() {
        const form = document.getElementById('planForm');
        const out = document.getElementById('planOut');
        if (!form || !out) return;
        const fields = Array.from(form.elements).filter(e => e.name);
        const read = () => {
            const v = {};
            fields.forEach(e => { v[e.name] = e.type === 'checkbox' ? e.checked : e.value; });
            return v;
        };
        try {
            const saved = JSON.parse(localStorage.getItem(PLAN_KEY) || '{}');
            fields.forEach(e => {
                if (!(e.name in saved)) return;
                if (e.type === 'checkbox') e.checked = !!saved[e.name]; else e.value = saved[e.name];
            });
        } catch (e) { /* ignore */ }

        const render = () => {
            const v = read();
            try { localStorage.setItem(PLAN_KEY, JSON.stringify(v)); } catch (e) { /* ignore */ }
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

        const imp = document.getElementById('planImport');
        if (imp) imp.addEventListener('click', () => {
            const got = fromBonusTab();
            let n = 0;
            Object.keys(got).forEach(k => {
                if (!form.elements[k]) return;
                form.elements[k].value = Math.round(got[k] * 100) / 100; n++;
            });
            const msg = document.getElementById('planImportMsg');
            if (msg) msg.textContent = n ? `Načteno ${n} hodnot z karty Bonus.` : 'Na kartě Bonus není vložená zpráva z rozvědky.';
            render();
        });
        form.addEventListener('input', render);
        form.addEventListener('change', render);
        form.addEventListener('submit', e => e.preventDefault());
        render();
    }

    const start = () => { initTabs(); initPlanner(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})(typeof window !== 'undefined' ? window : globalThis);
