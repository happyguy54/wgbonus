/* Page layout: the Bonus / Útoky / Poznatky tabs, and the "Kolik stíhaček
 * poslat" calculator on the Poznatky tab.
 *
 * The calculator uses the nálet rules fitted on #95's raids on .ghost
 * (30.11.–7.12.2026, analyza/README.md "Nálety: kolik poslat"):
 *   - a raid wins when your jets × your bonus beat (his jets + ½ bunkers) × his
 *     bonus; every raid so far opened at 1.18–1.30× and won;
 *   - he loses 0.0574 × (your jets ÷ his jets)^0.83 of his jets, at most 16 %,
 *     whatever the bonuses; the 16 % is reached at 3.44× his jets.
 */
(function (root) {
    'use strict';

    const KILL_K = 0.0574, KILL_X = 0.83, KILL_CAP = 0.16;
    const CAP_RATIO = Math.pow(KILL_CAP / KILL_K, 1 / KILL_X);   // ≈ 3.44
    const ROBO = 1.2;     // Robokracie: jets ×1.2
    const ECON = 1.40;    // the economic general lacks Stratég 8 (1 + 0.05 × 8)

    /* His jets lost when you send n jets against j of his. */
    function killed(n, j) {
        if (!(n > 0) || !(j > 0)) return 0;
        return j * Math.min(KILL_CAP, KILL_K * Math.pow(n / j, KILL_X));
    }

    /* How many jets to send in one nálet.
     *   o.J, o.B        his jets and bunkers now
     *   o.hisPct        his tactical defence bonus in % (e.g. 465)
     *   o.yourPct       your tactical attack bonus in % (e.g. 210), before Robokracie
     *   o.robo, o.econ  Robokracie ×1.2; the economic general ÷1.40
     *   o.margin        safety margin over his strength (1.25 by default)
     *   o.stock         jets you have (optional)
     * Returns null when an input is missing. */
    function naletPlan(o) {
        const blank = v => v === '' || v === null || v === undefined;
        if (blank(o.J) || blank(o.hisPct) || blank(o.yourPct)) return null;
        const J = Number(o.J), B = Number(o.B) || 0;
        const his = 1 + Number(o.hisPct) / 100;
        const yours = (1 + Number(o.yourPct) / 100) * (o.robo ? ROBO : 1) / (o.econ ? ECON : 1);
        if (!(J > 0) || !(his > 0) || !(yours > 0) || !Number.isFinite(his) || !Number.isFinite(yours)) return null;
        const margin = Number(o.margin) > 0 ? Number(o.margin) : 1.25;
        const unit = (J + B / 2) * his / yours;   // jets that exactly match his strength
        const min = margin * unit;
        const cap = CAP_RATIO * J;
        const stock = Number(o.stock) > 0 ? Number(o.stock) : null;
        const capBelowMin = cap < min;
        let send = null, short = false;
        if (capBelowMin) {
            send = min;                           // winning safely needs more than his cap
            short = stock !== null && stock < min;
        } else if (stock !== null) {
            short = stock < min;
            send = short ? null : Math.min(stock, cap);
        }
        return { unit, min, cap, send, short, capBelowMin, yours, his,
                 strength: send !== null ? send / unit : null,
                 kills: send !== null ? killed(send, J) : null,
                 killsMin: killed(Math.min(min, cap), J), killsMax: killed(cap, J) };
    }

    const api = { naletPlan, killed, CAP_RATIO, ROBO, ECON };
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

    /* ------------------------------------------------------- calculator */

    const CALC_KEY = 'wgbonus.nalet';
    const FIELDS = ['J', 'B', 'hisPct', 'yourPct', 'stock', 'margin', 'robo', 'econ'];
    const num = v => Math.round(v).toLocaleString('cs-CZ');

    function initCalc() {
        const form = document.getElementById('naletCalc');
        const out = document.getElementById('naletOut');
        if (!form || !out) return;
        const el = k => form.elements['nal_' + k];
        try {
            const saved = JSON.parse(localStorage.getItem(CALC_KEY) || '{}');
            FIELDS.forEach(k => {
                if (!(k in saved) || !el(k)) return;
                if (el(k).type === 'checkbox') el(k).checked = !!saved[k]; else el(k).value = saved[k];
            });
        } catch (e) { /* ignore */ }

        const render = () => {
            const v = {};
            FIELDS.forEach(k => { if (el(k)) v[k] = el(k).type === 'checkbox' ? el(k).checked : el(k).value; });
            try { localStorage.setItem(CALC_KEY, JSON.stringify(v)); } catch (e) { /* ignore */ }
            const p = naletPlan(v);
            if (!p) { out.innerHTML = 'Vyplňte jeho stíhačky a oba bonusy.'; return; }
            const rows = [
                ['Jeho síla v přepočtu na vaše stíhačky', num(p.unit)],
                [`Nejméně (${String(Number(v.margin) || 1.25).replace('.', ',')}× jeho síly)`, num(p.min)],
                ['Jeho strop (víc nezabije)', num(p.cap)],
            ];
            let verdict;
            if (p.capBelowMin) {
                verdict = `Pošlete <strong>${num(p.min)}</strong> — jeho strop je níž, než kolik potřebujete na jistou výhru.`
                    + (p.short ? ' <span class="nalet-warn">Tolik nemáte: na tento útok nestačíte.</span>' : '');
            } else if (p.short) {
                verdict = `<span class="nalet-warn">Máte méně než ${num(p.min)}: útok by nemusel vyjít. Dovyrobte nebo vynechte.</span>`;
            } else if (p.send !== null) {
                verdict = `Pošlete <strong>${num(p.send)}</strong>`
                    + (p.send < Number(v.stock) ? ' (jeho strop, víc stíhaček by nic nezabilo)' : ' (vše, co máte)')
                    + ` — ${p.strength.toFixed(2).replace('.', ',')}× jeho síly.`;
            } else {
                verdict = `Pošlete mezi <strong>${num(p.min)}</strong> a <strong>${num(p.cap)}</strong> (doplňte zásobu a spočítám přesně).`;
            }
            rows.push(p.send !== null
                ? [`Zabijete asi (při ${num(p.send)})`, `${num(p.kills)} stíhaček`]
                : ['Zabijete asi (od nejméně po strop)', `${num(p.killsMin)} – ${num(p.killsMax)} stíhaček`]);
            out.innerHTML = `<table class="vis_tbl nalet-out">${rows.map(r =>
                `<tr><td class="rname l">${r[0]}</td><td class="rdata r">${r[1]}</td></tr>`).join('')}</table>`
                + `<p class="nalet-verdict">${verdict}</p>`;
        };
        form.addEventListener('input', render);
        form.addEventListener('change', render);
        form.addEventListener('submit', e => e.preventDefault());
        render();
    }

    const start = () => { initTabs(); initCalc(); };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
})(typeof window !== 'undefined' ? window : globalThis);
