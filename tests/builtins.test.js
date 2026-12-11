/* Every built-in's DEFAULT expression must reproduce the hardcoded JS exactly,
 * otherwise pressing "Výchozí" would silently change the numbers. */
const { makeSandbox, sampleInput, harness } = require('./helpers');

const { ok, eq, section, done } = harness();
const sandbox = makeSandbox();
const { WGVars, WGFormulas, FormulaEngine: E } = sandbox;

const d = sandbox.extractDetails(sandbox.parseInput(sampleInput()));
const builtins = WGFormulas.builtins();
const byId = id => builtins.find(b => b.id === id);

/** Rebuild the scope as script.js would, for a given government and plazmy. */
function scopeFor(vlada, plazmy, androidi = 0, extra = null) {
    WGVars.clear();
    WGVars.publishFromData({ ...d, vlada, ...(extra || {}) });
    WGVars.set('pripravenost', 'Připravenost', 100, 'Bonusy');
    WGVars.set('zkusenosti_effect', 'Zkušenosti', 25, 'Bonusy');
    WGVars.set('plazmy', 'Plazmy', plazmy, 'Bonusy');
    WGVars.set('androidi', 'Androidi', androidi, 'Bonusy');
    return WGVars.scope();
}

section('vláda indicators');
let s = scopeFor('Feudalismus', 0);
eq('vlada_feudalismus', s.vlada_feudalismus, 1);
eq('vlada_fundamentalismus', s.vlada_fundamentalismus, 0);
ok('all seven known governments are published',
    ['demokracie', 'fundamentalismus', 'republika', 'feudalismus', 'anarchie', 'utopie', 'technokracie']
        .every(g => `vlada_${g}` in s));

section('zakladny_effect default vs calculateZakladnyEffect()');
for (const [vlada, plazmy] of [['Feudalismus', 0], ['Fundamentalismus', 0], ['Feudalismus', 1], ['Fundamentalismus', 1]]) {
    const sc = scopeFor(vlada, plazmy);
    const expr = E.compile(byId('zakladny_effect').expression).eval(sc);
    const js = sandbox.calculateZakladnyEffect(sc.vojenske_zakladny, sc.rozloha, vlada, plazmy);
    // script.js rounds to 2dp, and so does the override path - compare there.
    ok(`${vlada}, plazmy=${plazmy}`, Number(expr.toFixed(2)) === Number(js),
        `expr ${expr.toFixed(4)} -> ${expr.toFixed(2)} vs js ${js}`);
}

section('spokojenost_effect default');
s = scopeFor('Feudalismus', 0);
{
    const expr = E.compile(byId('spokojenost_effect').expression).eval(s);
    const js = sandbox.calculateSpokojenostEffect(s.spokojenost);
    ok('matches calculateSpokojenostEffect()', Number(expr.toFixed(2)) === Number(js),
        `${expr} -> ${expr.toFixed(2)} vs js ${js}`);
}

section('sila_zbrani_effect default vs calculateSilaZbraniEffect()');
for (const [vlada, androidi] of [['Feudalismus', 0], ['Diktatura', 1], ['Robokracie', 0], ['Robokracie', 1], ['Demokracie', 1], ['Fundamentalismus', 1]]) {
    const sc = scopeFor(vlada, 0, androidi);
    const expr = E.compile(byId('sila_zbrani_effect').expression).eval(sc);
    const js = sandbox.calculateSilaZbraniEffect(sc.sila_zbrani, sc.rozloha, vlada, androidi === 1);
    ok(`${vlada}, Androidi ${androidi}`, Number(expr.toFixed(2)) === Number(js), `expr ${expr.toFixed(4)} vs js ${js}`);
}

section('sila_zbrani_effect: the user\'s readings (11.12), rounded to whole %');
{
    const f = (t, land, vlada, andr) => Math.round(sandbox.calculateSilaZbraniEffect(t, land, vlada, andr));
    // Diktatura with Androidi, 10 000 km
    const dk = [[2000, 3], [3000, 5], [5000, 8], [10000, 15], [15000, 20], [20000, 24], [25000, 28], [30000, 31], [35000, 33], [40000, 35], [1e6, 44]];
    ok('Diktatura + Androidi, 10 000 km: 2 000 … 40 000 tech → 3 … 35 %, 1M → 44 %', dk.every(([t, y]) => f(t, 10000, 'Diktatura', true) === y),
        dk.map(([t]) => f(t, 10000, 'Diktatura', true)).join());
    // 50 000 tech on more land
    const lk = [[20000, 28], [30000, 21], [50000, 15]];
    ok('…50 000 tech on 20 000 / 30 000 / 50 000 km → 28 / 21 / 15 %', lk.every(([l, y]) => f(50000, l, 'Diktatura', true) === y),
        lk.map(([l]) => f(50000, l, 'Diktatura', true)).join());
    // maxima by vláda and Androidi
    eq('Robokracie max 48 %', f(1e7, 10000, 'Robokracie', false), 48);
    eq('Robokracie + Androidi max 52 %', f(1e7, 10000, 'Robokracie', true), 52);
    eq('Demokracie + Androidi max 48 %', f(1e7, 10000, 'Demokracie', true), 48);
    eq('Fundamentalismus + Androidi max 34 %', f(1e7, 10000, 'Fundamentalismus', true), 34);
    eq('Diktatura without Androidi max 40 %', f(1e7, 10000, 'Diktatura', false), 40);
    eq('no land: 0', sandbox.calculateSilaZbraniEffect(5000, 0, 'Diktatura', true), 0);
    // the user's own Bonus page (11.12): Robokracie (so Androidi), 58 281 tech on 12 018 km → +45 %; 544 bases → +7,8 %;
    // experience +34,6 %, readiness 96 % → total +96,9 %
    const sz = sandbox.calculateSilaZbraniEffect(58281, 12018, 'Robokracie', true), zk = sandbox.calculateZakladnyEffect(544, 12018, 'Robokracie', 0);
    eq('the user\'s page: síla zbraní +45 %', Math.round(sz), 45);
    eq('…bases +7,8 %', Number(Number(zk).toFixed(1)), 7.8);
    eq('…total +96,9 %', Number(Number(sandbox.calculateFinalBonus(sz, zk, 34.6, 0, 96)).toFixed(1)), 96.9);
}

section('zakladny_effect: the user\'s readings (11.12), 10 000 km, rounded to whole %');
{
    const z = (n, vlada) => Math.round(Number(sandbox.calculateZakladnyEffect(n, 10000, vlada, 0)));
    const dk = [[100, 2], [300, 6], [500, 8], [800, 12], [1000, 13], [1500, 16], [2000, 18], [3000, 19], [10000, 20]];
    ok('Diktatura: 100 … 10 000 bases → 2 … 20 %', dk.every(([n, y]) => z(n, 'Diktatura') === y), dk.map(([n]) => z(n, 'Diktatura')).join());
    const fu = [[1000, 20], [3000, 29], [5000, 30], [10000, 30]];
    ok('Fundamentalismus (×1,5): 1 000 / 3 000 / 5 000 / 10 000 → 20 / 29 / 30 / 30 %', fu.every(([n, y]) => z(n, 'Fundamentalismus') === y),
        fu.map(([n]) => z(n, 'Fundamentalismus')).join());
}

section('final_bonus default vs calculateFinalBonus()');
{
    const sc = scopeFor('Feudalismus', 0);
    const sz = sandbox.calculateSilaZbraniEffect(sc.sila_zbrani, sc.rozloha, 'Feudalismus', false);
    const zk = sandbox.calculateZakladnyEffect(sc.vojenske_zakladny, sc.rozloha, 'Feudalismus', 0);
    const sp = sandbox.calculateSpokojenostEffect(sc.spokojenost);
    WGVars.set('sila_zbrani_effect', 'x', sz, 'Bonusy');
    WGVars.set('zakladny_effect', 'x', zk, 'Bonusy');
    WGVars.set('spokojenost_effect', 'x', sp, 'Bonusy');

    const expr = E.compile(byId('final_bonus').expression).eval(WGVars.scope());
    const js = sandbox.calculateFinalBonus(sz, zk, 25, sp, 100);
    ok('matches calculateFinalBonus()', Number(expr.toFixed(2)) === Number(js),
        `expr ${expr.toFixed(4)} -> ${expr.toFixed(2)} vs js ${js}`);
}

section('override plumbing defaults to off');
ok('builtinOverride is null while locked', WGFormulas.builtinOverride('zakladny_effect') === null);
ok('script.js falls back to the hardcoded value',
    sandbox.calculateZakladnyEffect(1600, 11046, 'Feudalismus', 0) === '15.94');
ok('unknown builtin id is null', WGFormulas.builtinOverride('nonexistent') === null);

section('the vláda/GWG/generals accumulation stays in code');
ok('no builtin id covers calculateUpdatedBonus',
    !builtins.some(b => /updated|vlada_bonus/.test(b.id)),
    'overridable ids: ' + builtins.map(b => b.id).join(', '));

process.exit(done() ? 1 : 0);
