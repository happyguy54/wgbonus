/* attacks-ui.js
 *
 * The "Útoky" panel: paste the in-game attack log, store the rows without
 * duplicates, plot them, and evaluate your own experience formulas against
 * them so you can work out how experience is actually calculated.
 *
 * Reuses formula-engine.js for the equations and the same personal-file
 * pattern as formula-ui.js, so one person's data never overwrites another's.
 */
(function () {
    'use strict';

    const Engine = window.FormulaEngine;
    const A = window.WGAttacks;
    if (!Engine || !A) {
        console.error('formula-engine.js and attacks.js must load before attacks-ui.js');
        return;
    }

    const PROFILE_KEY = 'wgbonus.profile';
    const store = new A.AttackStore();

    // Country, player and alliance names are chosen by other players and reach
    // the page through pastes and the shared store. They go into markup, on a
    // page that keeps the worker password, so they are escaped on the way in.
    const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    const esc = v => String(v === null || v === undefined ? '' : v).replace(/[&<>"']/g, c => ESC[c]);

    let profile = 'default';
    const dataFile = () => `attacks.${profile}.json`;
    const localKey = () => `wgbonus.attacks.${profile}.v1`;

    /** Who in EJZ has Tajemství mozku (+25 % XP), from the user and the data:
     *  #44 between 4.10 11:31 and 5.10 14:04 (týl floor 188), #68 on 5.10
     *  just before his failed noční at 14:24, #52 between 4.10 06:50 and 7.10
     *  10:12 - everyone in EJZ by 7.10. #48 is .ghost [?], not ours: his 3.11
     *  týl round was brought in, and everyone has it from the first week. An
     *  empty field means this list - without it every fit splits in two lines.
     *  "-" in the field means nobody. New age from 14.-20.11.2026: #36
     *  mazereon and #31 Faber Costell [Outlogs] have it (the user, 20.11.);
     *  #95 happyguy (the user) researched it on 20.11. after that day's last
     *  attack (21:25:49). Everyone in Outlogs has it except perhaps sosy (#34,
     *  1.00-1.08 without it); the later ones from a single x1.25 step in
     *  their rounds: #42 Klimovec after 22.11. 17:42 (1.06 -> 1.33), #37
     *  Ilydann somewhere between 21.11. 11:09 (bare 150 týl) and 23.11. 7:40
     *  (his týl fit only with it: 0.99-1.01 with, 1.24-1.26 without); only
     *  conquests in between, so 21.11. 11:10 is the earliest bound.
     *  Found from defences (their formula shows no attacker-side steps) and
     *  týl floors, 26.11.: #65 between 23.11. 23:53:50 and 24.11. 7:11:16
     *  (noční defences from #38 1.00 -> 1.24 a day apart; týl floor 150 ->
     *  188 = 150 x 1.25 on 25.11.; no attack of his in between). #70 between
     *  22.11. 17:04 and 23.11. 10:05 (noční defences 1.03 -> 1.27-1.30 while
     *  the same enemies give #34 1.01); 8:53 after his last attack that fits
     *  without it. His partisans then sit at 0.87-0.92 - an unexplained
     *  dip that #42 shows too after his proven mozek, not a reason to drop it. */
    // Each age numbers the countries afresh, so the last age's list ends with
    // it ("do 14.11.2026": its last stored attack is from 13.11., the new age's
    // first from 20.11.).
    const MOZEK_EJZ = '47 do 14.11.2026, 48 do 14.11.2026, 83 do 14.11.2026, '
        + '118 od 3.10.2026 13:15 do 14.11.2026, 55 od 2.10.2026 6:47:15 do 14.11.2026, '
        + '44 od 5.10.2026 14:00 do 14.11.2026, 68 od 5.10.2026 14:00 do 14.11.2026, '
        + '52 od 7.10.2026 10:00 do 14.11.2026, 36 od 20.11.2026, 31 od 20.11.2026, 95 od 20.11.2026 21:26, '
        + '42 od 22.11.2026 17:43, 37 od 21.11.2026 11:10, 70 od 23.11.2026 8:53, 65 od 24.11.2026 0:01, '
        + '76 od 30.11.2026, 34 od 28.11.2026 13:00';
    /** Earlier defaults: a field still holding one of these was never edited
     *  by hand, so it follows the list above. */
    const MOZEK_OLD = ['47, 83, 118 od 3.10.2026 13:15, 55 od 2.10.2026 6:47:15',
        '47, 83, 118 od 3.10.2026 13:15, 55 od 2.10.2026 6:47:15, 44 od 5.10.2026 14:00',
        '47, 83, 118 od 3.10.2026 13:15, 55 od 2.10.2026 6:47:15, 44 od 5.10.2026 14:00, 68 od 5.10.2026 14:00, 52 od 7.10.2026 10:00',
        '47, 48, 83, 118 od 3.10.2026 13:15, 55 od 2.10.2026 6:47:15, 44 od 5.10.2026 14:00, 68 od 5.10.2026 14:00, 52 od 7.10.2026 10:00',
        '47, 48, 83, 118 od 3.10.2026 13:15, 55 od 2.10.2026 6:47:15, 44 od 5.10.2026 14:00, 68 od 5.10.2026 14:00, 52 od 7.10.2026 10:00, 36, 31 od 20.11.2026 0:00',
        '47 do 14.11.2026, 48 do 14.11.2026, 83 do 14.11.2026, 118 od 3.10.2026 13:15 do 14.11.2026, 55 od 2.10.2026 6:47:15 do 14.11.2026, 44 od 5.10.2026 14:00 do 14.11.2026, 68 od 5.10.2026 14:00 do 14.11.2026, 52 od 7.10.2026 10:00 do 14.11.2026, 36 od 20.11.2026, 31 od 20.11.2026',
        '47 do 14.11.2026, 48 do 14.11.2026, 83 do 14.11.2026, 118 od 3.10.2026 13:15 do 14.11.2026, 55 od 2.10.2026 6:47:15 do 14.11.2026, 44 od 5.10.2026 14:00 do 14.11.2026, 68 od 5.10.2026 14:00 do 14.11.2026, 52 od 7.10.2026 10:00 do 14.11.2026, 36 od 20.11.2026, 31 od 20.11.2026, 95 od 21.11.2026',
        '47 do 14.11.2026, 48 do 14.11.2026, 83 do 14.11.2026, 118 od 3.10.2026 13:15 do 14.11.2026, 55 od 2.10.2026 6:47:15 do 14.11.2026, 44 od 5.10.2026 14:00 do 14.11.2026, 68 od 5.10.2026 14:00 do 14.11.2026, 52 od 7.10.2026 10:00 do 14.11.2026, 36 od 20.11.2026, 31 od 20.11.2026, 95 od 20.11.2026 21:26',
        '47 do 14.11.2026, 48 do 14.11.2026, 83 do 14.11.2026, 118 od 3.10.2026 13:15 do 14.11.2026, 55 od 2.10.2026 6:47:15 do 14.11.2026, 44 od 5.10.2026 14:00 do 14.11.2026, 68 od 5.10.2026 14:00 do 14.11.2026, 52 od 7.10.2026 10:00 do 14.11.2026, 36 od 20.11.2026, 31 od 20.11.2026, 95 od 20.11.2026 21:26, 42 od 22.11.2026 17:43, 37 od 23.11.2026 7:52',
        '47 do 14.11.2026, 48 do 14.11.2026, 83 do 14.11.2026, 118 od 3.10.2026 13:15 do 14.11.2026, 55 od 2.10.2026 6:47:15 do 14.11.2026, 44 od 5.10.2026 14:00 do 14.11.2026, 68 od 5.10.2026 14:00 do 14.11.2026, 52 od 7.10.2026 10:00 do 14.11.2026, 36 od 20.11.2026, 31 od 20.11.2026, 95 od 20.11.2026 21:26, 42 od 22.11.2026 17:43, 37 od 21.11.2026 11:10',
        '47 do 14.11.2026, 48 do 14.11.2026, 83 do 14.11.2026, 118 od 3.10.2026 13:15 do 14.11.2026, 55 od 2.10.2026 6:47:15 do 14.11.2026, 44 od 5.10.2026 14:00 do 14.11.2026, 68 od 5.10.2026 14:00 do 14.11.2026, 52 od 7.10.2026 10:00 do 14.11.2026, 36 od 20.11.2026, 31 od 20.11.2026, 95 od 20.11.2026 21:26, 42 od 22.11.2026 17:43, 37 od 21.11.2026 11:10, 70 od 23.11.2026 8:53, 65 od 24.11.2026 0:01',
        '47 do 14.11.2026, 48 do 14.11.2026, 83 do 14.11.2026, 118 od 3.10.2026 13:15 do 14.11.2026, 55 od 2.10.2026 6:47:15 do 14.11.2026, 44 od 5.10.2026 14:00 do 14.11.2026, 68 od 5.10.2026 14:00 do 14.11.2026, 52 od 7.10.2026 10:00 do 14.11.2026, 36 od 20.11.2026, 31 od 20.11.2026, 95 od 20.11.2026 21:26, 42 od 22.11.2026 17:43, 37 od 21.11.2026 11:10, 70 od 23.11.2026 8:53, 65 od 24.11.2026 0:01, 76 od 30.11.2026'];
    const mozekSetting = v => (!v || MOZEK_OLD.includes(v) ? MOZEK_EJZ : v);

    /** Alliances our side was not at war with (×1/3 when no war with them is
     *  known; attacks.js parseBezValky). EG and CUL on 20.11. (the user,
     *  2026-11-27). An empty field means this list, "-" none. */
    const BEZ_VALKY = 'CUL od 20.11.2026';
    const BEZ_VALKY_OLD = [];
    const bezValkySetting = v => (!v || BEZ_VALKY_OLD.includes(v) ? BEZ_VALKY : v);

    /** The best-fitting attack formula, as the "(4.12)" presets compute it,
     *  shown above the chart in MathML (Chrome and Firefox draw it natively). */
    const MI = x => `<mi>${x}</mi>`, MN = x => `<mn>${x}</mn>`, MO = x => `<mo>${x}</mo>`;
    const SUB = (a, b) => `<msub>${a}${b}</msub>`;
    const FR = (a, b) => `<mfrac>${a}${b}</mfrac>`;
    const DOT = MO('·');
    const DT = `<mover>${MI('D')}<mo stretchy="false">~</mo></mover>`;
    const PA = SUB(MI('P'), MI('a')), PD = SUB(MI('P'), MI('d'));
    const LN2 = `<msup>${MI('ln')}${MN('2')}</msup>`;
    const SP = '<mspace width="0.18em"></mspace>';
    const VZOREC_HTML = `
            <div class="xp-vzorec">
                <div class="xp-vzorec-nadpis">Nejlépe sedící vzorec — zkušenosti z útoku (presety „4.12“)</div>
                <div class="xp-vzorec-hlavni"><math display="block"><mrow>
                    ${MI('XP')}${MO('=')}${MI('S')}<mrow>${MO('(')}${MI('max')}<mrow>${MO('(')}${MN('150')}${MO(',')}
                    ${MI('c')}${DOT}${MI('v')}${DOT}${MI('u')}${DOT}<mrow>${MO('(')}${DT}${MO('+')}${FR(MI('A'), MN('3'))}${MO(')')}</mrow>${DOT}
                    <msup>${MI('e')}<mrow>${MN('0,8')}${SP}${MI('ln')}${SP}${MI('r')}${MO('−')}${FR(MN('1'), MN('2'))}${SP}${LN2}${SP}${MI('r')}</mrow></msup>${DOT}
                    <msup><mrow>${MO('(')}${FR(PA, MN('1 000 000'))}${MO(')')}</mrow><mrow>${MO('−')}${FR(MN('1'), MN('3'))}</mrow></msup>${DOT}${MI('h')}
                    ${MO(')')}</mrow>${DOT}${MI('m')}${MO(')')}</mrow>${DOT}${MI('L')}
                </mrow></math></div>
                <div class="xp-vzorec-typy">
                    <span><i>c</i> podle typu (pod čarou):</span>
                    <span>noční tažení <b>0,25</b> (−15 %)</span><span>týl <b>0,32</b> (−15 %)</span><span>partyzáni <b>0,32</b> (−15 %)</span>
                    <span>nálet <b>0,36</b> (−5 %)</span><span>bunkry <b>0,33</b> (−15 %)</span>
                </div>
                <dl class="xp-vzorec-legenda">
                    <dt><math>${DT}${MO('=')}<mrow><mo>{</mo><mtable columnalign="left">
                        <mtr><mtd style="text-align:left">${MI('D')}</mtd><mtd><mtext>&nbsp;do&nbsp;</mtext>${MN('2,5')}${MI('A')}</mtd></mtr>
                        <mtr><mtd style="text-align:left">${MN('2,5')}${MI('A')}${MO('+')}${FR(MN('1'), MN('4'))}${MO('(')}${MI('D')}${MO('−')}${MN('2,5')}${MI('A')}${MO(')')}</mtd><mtd><mtext>&nbsp;nad tím</mtext></mtd></mtr>
                    </mtable></mrow></math></dt>
                    <dd><i>D</i> prestiž, kterou ztratil obránce, <i>A</i> prestiž, kterou jsme ztratili my
                        (voják 1, mech 2,7, stíhačka a bunkr 3,5, tank a základna 5, agent 15) — jejich ztráty
                        se počítají celé jen do 2,5× našich, nad tím čtvrtinou; naše třetinou</dd>
                    <dt><math>${MI('r')}${MO('=')}${FR(PD, PA)}</math></dt>
                    <dd>prestiž obránce ku prestiži útočníka (zisk roste do r ≈ 2,2, pak klesá)</dd>
                    <dt><math>${MI('S')}${MO('(')}${MI('x')}${MO(')')}</math></dt>
                    <dd>strop: do 18 000 celé, nad tím polovina</dd>
                    <dt><math>${MI('max')}${MO('(')}${MN('150')}${MO(',')}${MO('…')}${MO(')')}</math></dt>
                    <dd>nejméně 150 (před mozkem) — týl, partyzáni, nálet, bunkry; noční tažení bez minima</dd>
                    <dt><math>${MI('v')}</math></dt>
                    <dd>válka: 1 v plné válce, ½ prvních 12 h, 1,1 v první hodině plné války, ⅓ mimo válku
                        (cíl bez aliance nebo v Kontextu „Bez války“)</dd>
                    <dt><math>${MI('u')}</math></dt>
                    <dd>1 když útok uspěl, ¼ když ne</dd>
                    <dt><math>${MI('h')}</math></dt>
                    <dd>hodnost: o 5 % méně za každou hodnost vedení nad první, nejvýš o 20 %, od hodnosti útočníka 5;
                        vyšší obránce nic nepřidá</dd>
                    <dt><math>${MI('m')}</math></dt>
                    <dd>1,25 s Tajemstvím mozku, jinak 1</dd>
                    <dt><math>${MI('L')}</math></dt>
                    <dd>pod čarou — útočník měl před útokem víc zkušeností než prestiže (z odečtu sběrače, jinak
                        z chvíle, kdy dosáhl hodnosti): o 15 % méně, u náletu o 5 %, ale ne navíc k postihu za hodnost
                        (platí nižší z obou); jinak 1</dd>
                </dl>
                <div class="xp-vzorec-otevrene">Zatím nevysvětleno: proč nálet pod čarou ztrácí jen 5 % · pokles týlu
                    během kola · partyzáni při r kolem 2 o 15–20 % výš · jednotlivé útoky o 5–7 % výš.</div>
            </div>`;


    /** Player-supplied context the log does not carry. */
    let settings = {
        prestizUtocnik: 0,
        prestizObrance: 0,
        hodnostUtocnik: 0,
        hodnostObrance: 0,
        mozek: MOZEK_EJZ,
        bezValky: BEZ_VALKY,
    };

    /** User equations, one per attack type (or '*' for all). */
    let equations = [];

    /** Parsed Konflikty rows. Stored with the records rather than only in
     *  memory, so a reload does not lose them and "Nahrát moje" still sends
     *  them. Each gets an id so merging stays idempotent. */
    let konfliktRows = [];

    /** XP gains read from archives, and rank experience from the žebříček,
     *  for working out hodnost (A.applyHodnost). Kept for the session only:
     *  the žebříček is a snapshot that goes stale. */
    const xpLog = [];
    const zebLog = {};
    /** Every sesvačenost reading of the session, per country, with its time
     *  (zebLog keeps only the newest reading). */
    const sesLog = {};
    const logSesvacenost = zeb => Object.entries(zeb).forEach(([id, z]) => {
        if (!Number.isFinite(z.sesvacenost)) return;
        const at = z.sesvacenost_at || z.at;
        const list = (sesLog[id] = sesLog[id] || []);
        if (!list.some(x => x.at === at)) list.push({ sesvacenost: z.sesvacenost, at });
    });

    // Whether plot and fits use only attacks with their own prestiž and
    // hodnost. Without them the page's defaults stand in, which for an XP
    // formula is guesswork. Remembered per browser; on unless turned off.
    const OWN_KEY = 'wgbonus.jenVlastni';
    const ownOnly = () => !ui.plotOwnOnly || ui.plotOwnOnly.checked;
    // ...and leaves out attacks whose guessed hodnost could change the rank
    // penalty (A.rankUnsure): those ranks are known to be off too often.
    // A record without its time is left out too: no war state, mozek or
    // reading can apply to it. The 8 nálety on #38 [UTOPSE] from the first
    // sample (attacks.default.json, typed prestiž 1.6M/1.8M) sat at ~1.4x the
    // nálet preset on the plot (2026-12-01).
    const forAnalysis = rec => !ownOnly() || !!rec.cas && (rec.druh === 'obrana'
        ? !!(rec.prestiz_utocnik && rec.prestiz_obrance)      // defences: prestiž is enough
        : (!!A.scopeFor(rec, settings).vlastni_hodnoty && !A.rankUnsure(rec)));
    // The chart shows our attacks (our XP as the attacker) or our defences
    // (enemy attacks on us, our XP as the defender).
    const plotRecords = () => (ui.plotSide && ui.plotSide.value === 'obrana'
        ? store.records.filter(r => r.druh === 'obrana') : store.attacks());

    let ui = {};
    let fileHandle = null;

    /* ------------------------------------------------------------ storage */

    const serialise = (indent = 2) => JSON.stringify({
        version: 1, profile, settings, equations, records: store.records,
        konflikty: konfliktRows,
    }, null, indent);

    // The browser copy lives in IndexedDB. localStorage holds only about five
    // million characters per site, and with the shared store downloaded the
    // data passed that (2026-11-24: 8.4M with indentation, 6.5M without) - the
    // save then failed silently and a reload brought back the last copy that
    // still fitted, without the downloaded attacks. localStorage still gets a
    // copy while it fits, and is read when IndexedDB has none (older pages).
    //
    // formula-ui.js keeps chosen file handles in the same database (store
    // 'handles'). Version 1 was created by whichever script opened it first,
    // and when that was formula-ui.js the 'kv' store never existed: every save
    // here failed with NotFoundError (found 2026-11-26). Version 2 creates
    // both stores, in both scripts - keep IDB_VERSION and the store list the
    // same there.
    const IDB_NAME = 'wgbonus', IDB_VERSION = 2, IDB_STORE = 'kv', IDB_STORES = ['kv', 'handles'];
    let idbOpen = null;
    function idb() {
        if (!idbOpen) {
            idbOpen = new Promise(resolve => {
                try {
                    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
                    req.onupgradeneeded = () => IDB_STORES.forEach(n => {
                        if (!req.result.objectStoreNames.contains(n)) req.result.createObjectStore(n);
                    });
                    req.onsuccess = () => {
                        const db = req.result;
                        // Let a newer page in another tab upgrade the database.
                        db.onversionchange = () => { db.close(); idbOpen = null; };
                        resolve(db);
                    };
                    req.onerror = () => { idbOpen = null; resolve(null); };
                    // An older copy of the page in another tab holds version 1
                    // open; the upgrade waits until that tab is closed.
                    req.onblocked = () => {
                        if (ui.syncInfo) ui.syncInfo.textContent = 'Data se ukládají, až zavřete ostatní karty s touto stránkou.';
                    };
                } catch (e) { resolve(null); }
            });
        }
        return idbOpen;
    }
    async function idbPut(key, value) {
        const db = await idb();
        if (!db) return false;
        return new Promise(resolve => {
            try {
                const tx = db.transaction(IDB_STORE, 'readwrite');
                tx.objectStore(IDB_STORE).put(value, key);
                tx.oncomplete = () => resolve(true);
                tx.onerror = tx.onabort = () => resolve(false);
            } catch (e) { resolve(false); }
        });
    }
    async function idbGet(key) {
        const db = await idb();
        if (!db) return null;
        return new Promise(resolve => {
            try {
                const req = db.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(key);
                req.onsuccess = () => resolve(req.result === undefined ? null : req.result);
                req.onerror = () => resolve(null);
            } catch (e) { resolve(null); }
        });
    }

    function writeLocal() {
        const key = localKey();
        const text = serialise(0);   // no indentation in the browser copy
        let small = false;
        try { localStorage.setItem(key, text); small = true; } catch (e) { /* too big, or blocked */ }
        idbPut(key, text).then(ok => {
            // Too big for localStorage: drop its stale smaller copy, but only
            // once IndexedDB holds the new one.
            if (ok && !small) { try { localStorage.removeItem(key); } catch (e) { /* blocked */ } }
            if (!ok && !small && ui.syncInfo) {
                ui.syncInfo.textContent = 'Pozor: data se do prohlížeče nevešla a po obnovení stránky '
                    + 'tu nebudou. Uložte si je do souboru, nebo je znovu stáhněte ze sdíleného úložiště.';
            }
        });
    }

    async function readLocal() {
        let raw = await idbGet(localKey());
        if (!raw) { try { raw = localStorage.getItem(localKey()); } catch (e) { /* blocked */ } }
        try { return raw ? JSON.parse(raw) : null; } catch (e) { return null; }
    }

    function loadFrom(data) {
        if (!data) return 0;
        // Merge rather than replace: records are real observations, so loading
        // a file must never silently drop what is already here. Duplicates are
        // rejected by signature, so merging cannot double anything up either.
        const res = store.addMany(data.records || []);
        A.upgradeConquests(store.records);
        A.markDefences(store.records); A.markFailures(store.records); A.fillReadiness(store.records); A.fillBunkers(store.records); A.fillFailedLosses(store.records); A.fillTypes(store.records); A.fillPreviousAgeAttacker(store.records); store.reindex(); A.applyXpFromRanks(store.records);

        // The signature covers only the values read off the log, so a record
        // already present is treated as a duplicate even when the file carries
        // better prestiž/hodnost for it. Those fields are curated, not observed,
        // so take them from the file for records we already hold.
        const byId = new Map((data.records || []).map(r => [r.id, r]));
        store.records.forEach(rec => {
            const src = byId.get(rec.id);
            if (!src) return;
            ['prestiz_utocnik', 'prestiz_obrance', 'hodnost_utocnik', 'hodnost_obrance',
             'hodnost_utocnik_jiste', 'hodnost_obrance_jiste']
                .forEach(k => { if (src[k] !== undefined && src[k] !== null) rec[k] = src[k]; });
        });
        // Wars add up like records: a file's list joins ours, never replaces it.
        const valky = (settings.valky || []).slice();
        if (data.settings) settings = Object.assign(settings, data.settings);
        A.mergeValky(valky, [...((data.settings || {}).valky || []), ...(Array.isArray(data.valky) ? data.valky : [])]);
        settings.valky = valky;
        settings.mozek = mozekSetting(settings.mozek);
        settings.bezValky = bezValkySetting(settings.bezValky);
        if (Array.isArray(data.equations)) equations = data.equations;
        if (Array.isArray(data.konflikty)) {
            const seen = new Set(konfliktRows.map(k => k.id));
            data.konflikty.forEach(k => { if (k && k.id && !seen.has(k.id)) { konfliktRows.push(k); seen.add(k.id); } });
        }
        return res.added;
    }

    async function fetchJSON(name) {
        try {
            const res = await fetch(name, { cache: 'no-store' });
            return res.ok ? await res.json() : null;
        } catch (e) { return null; }
    }

    function downloadJSON(text, filename) {
        const blob = new Blob([text], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url; a.download = filename;
        document.body.appendChild(a); a.click(); document.body.removeChild(a);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    }

    async function save() {
        const text = serialise();
        try {
            if (fileHandle) {
                const perm = fileHandle.queryPermission
                    ? await fileHandle.queryPermission({ mode: 'readwrite' })
                    : 'granted';
                if (perm === 'granted' || (await fileHandle.requestPermission({ mode: 'readwrite' })) === 'granted') {
                    const w = await fileHandle.createWritable();
                    await w.write(text); await w.close();
                    ui.saveInfo.textContent = `Zapsáno do ${dataFile()}.`;
                    writeLocal();
                    return;
                }
            }
            if (window.showSaveFilePicker) {
                fileHandle = await window.showSaveFilePicker({
                    suggestedName: dataFile(),
                    types: [{ description: 'JSON', accept: { 'application/json': ['.json'] } }],
                });
                const w = await fileHandle.createWritable();
                await w.write(text); await w.close();
                ui.saveInfo.textContent = `Zapsáno do ${dataFile()}.`;
            } else {
                downloadJSON(text, dataFile());
                ui.saveInfo.textContent = `Staženo jako ${dataFile()} — uložte vedle index.html.`;
            }
            writeLocal();
        } catch (err) {
            ui.saveInfo.textContent = err && err.name === 'AbortError'
                ? 'Ukládání zrušeno.'
                : 'Uložení selhalo: ' + err.message;
        }
    }

    /* ----------------------------------------------------------- equations */

    /** Variables an equation may use, for the help text and autocomplete. */
    const VARIABLES = [
        ['xp', 'získané zkušenosti (to, co chceme vysvětlit)'],
        ['zabito_vojaci', 'zabití vojáci obránce'],
        ['zabito_tanky', 'zabité tanky obránce'],
        ['zabito_stihacky', 'zabité stíhačky obránce'],
        ['zabito_bunkry', 'zabité bunkry obránce'],
        ['zabito_agenti', 'zabití agenti (partyzánský útok), prestiž 15 za kus'],
        ['ztraty_vojaci', 'naši padlí vojáci (dobyvačný útok)'],
        ['ztraty_tanky', 'naše ztracené tanky (dobyvačný útok)'],
        ['ztraty_stihacky', 'naše ztracené stíhačky (dobyvačný útok)'],
        ['ztraty_mechove', 'naši ztracení mechové (dobyvačný útok)'],
        ['zabrano_km2', 'zabrané území v km² (dobyvačný útok)'],
        ['zabrano_budovy', 'zabrané budovy (dobyvačný útok)'],
        ['zabrano_prestiz', 'prestiž zabraného území a budov: km² × 15 + budovy × 5'],
        ['uspech', '1 = útok uspěl, 0 = odražen / nepodařil se'],
        ['mozek', '1,25 když útočník měl pokrok Tajemství mozku (země vypište v Kontextu), jinak 1'],
        ['pripravenost_pokles', 'o kolik % útok snížil připravenost nepřítele (týl, partyzánský), jinak 0'],
        ['sesvacenost_utocnik', 'sesvačenost naší útočící země v % (žebříček: barevné pole, "78%" = o 22 % nižší zisky = 22) z odečtu nejblíž útoku (do 12 h), jinak prázdné'],
        ['sesvacenost_obrance', 'sesvačenost napadené země v % (žebříček), z odečtu nejblíž útoku (do 12 h), jinak prázdné'],
        ['sesvacenost_utocnik_h', 'kolik hodin po útoku byla sesvačenost útočníka odečtena (záporné = před útokem)'],
        ['sesvacenost_obrance_h', 'kolik hodin po útoku byla sesvačenost cíle odečtena (záporné = před útokem)'],
        ['xp_utocnik', 'zkušenosti útočníka těsně před útokem: přesný odečet (aliance „Zkušenosti“ + žebříček, sběrač) minus vše získané od útoku do odečtu; bez odečtu odhad z chvíle, kdy dosáhl hodnosti (viz xp_z_hodnosti); jinak prázdné'],
        ['xp_utocnik_h', 'kolik hodin po útoku byly zkušenosti útočníka odečteny (u odhadu z hodnosti: hodiny k té chvíli, záporné = před útokem)'],
        ['xp_z_hodnosti', '1 když xp_utocnik není z odečtu, ale z chvíle, kdy útočník dosáhl hodnosti (práh hodnosti + vše získané mezi tím, do 72 h), jinak 0'],
        ['marze', 'prestiž útočníka minus jeho zkušenosti před útokem (záporné = zkušenosti nad prestiží); bez odečtu i odhadu prázdné'],
        ['pod_carou', '1 když měl útočník před útokem víc zkušeností než prestiže, jinak 0 (i když to nevíme - viz marze_znama), takže vzorec s ním nevyřadí žádný útok'],
        ['pod_2_carou', '1 když měl útočník před útokem víc než dvojnásobek zkušeností proti prestiži, jinak 0 (i když to nevíme), takže vzorec s ním nevyřadí žádný útok'],
        ['marze_znama', '1 když jsou zkušenosti útočníka před útokem známé (odečet nebo odhad z hodnosti), jinak 0'],
        ['valka_prvni_hodina', '1 v první hodině plné války (12-13 h po vyhlášení nebo obnovení války mezi naší aliancí a aliancí cíle, ať ji vyhlásil kdokoli), jinak 0 - zkušenosti +10 %'],
        ['obrana', '1 u naší obrany (útok nepřítele na nás), jinak 0'],
        ['obrana_nase_ztraty', 'obrana: prestiž, kterou jsme ztratili (z textu zprávy)'],
        ['obrana_ztraty_nepritele', 'obrana: prestiž, kterou ztratil útočící nepřítel (z textu zprávy)'],
        ['odrazeno', 'obrana: 1 když jsme útok odrazili, jinak 0'],
        ['mozek_obrance', '1,25 když bránící země (u obrany my) měla Tajemství mozku, jinak 1'],
        ['valka_xp', 'násobek zkušeností podle stavu války: 0,5 v právě vyhlášené válce (prvních 12 h), 1,1 v první hodině plné války, 1/3 mimo válku (cíl bez aliance, nebo aliance v Kontextu „Bez války“), jinak 1'],
        ['valka_neznama', '1 když válka s aliancí cíle není známá ani v Kontextu „Bez války“ není - valka_xp pak počítá s válkou (1), jinak 0'],
        ['valka_hodin', 'hodin od začátku války s aliancí cíle (plná válka po 12 h, v její první hodině víc zkušeností)'],
        ['zabito_celkem', 'součet zabitých jednotek (bez mechů)'],
        ['zabito_mechove', 'zničení bránící mechové'],
        ['ztraty_mechove_utocnik', 'zničení útočící mechové'],
        ['zabito_vse', 'všechny zabité jednotky obránce včetně mechů'],
        ['zabito_prestiz', 'zabité jednotky vážené prestiží (voják 1, mech 2,7, stíhačka/bunkr 3,5, tank 5, agent 15)'],
        ['ztraty_prestiz_celkem', 'zabito_prestiz + vlastní padlí mechové vážení prestiží'],
        ['attack_lost', 'naše ztracené jednotky (mechové/tanky/stíhačky dle typu útoku)'],
        ['defense_lost', 'jejich ztracené jednotky'],
        ['attack_mech', 'starý název pro attack_lost'],
        ['defense_mech', 'starý název pro defense_lost'],
        ['defense_vojaci', 'zabití vojáci obránce'],
        ['defense_tanky', 'zabité tanky obránce'],
        ['defense_stihacky', 'zabité stíhačky obránce'],
        ['defense_bunkry', 'zabité bunkry obránce'],
        ['defense_zakladny', 'zničené základny obránce'],
        ['defense_all', 'všechny zabité jednotky obránce včetně mechů'],
        ['attack_prestiz', 'naše padlé jednotky vážené prestiží (u dobyvačného útoku všechny druhy)'],
        ['defense_prestiz', 'zabité jednotky obránce vážené prestiží + zničené vojenské základny (5) + spálená energie (0,02 za MWh) + zabrané území a budovy'],
        ['zakladny_prestiz', 'zničené vojenské základny × 5 (budovy)'],
        ['defense_energie', 'spálená energie obránce v MWh (partyzánský útok), jinak 0'],
        ['energie_prestiz', 'spálená energie × 0,02 (prestiž)'],
        ['vaha', 'váha záznamu ve fitu (1 = vlastní a jistá prestiž/hodnost, 0,2 = výchozí nebo odhad)'],
        ['hodnost_jista', '1 když hodnost obou stran není jen odhad, jinak 0'],
        ['vlastni_hodnoty', '1 když má záznam vlastní prestiž a hodnost, jinak 0'],
        ['zakladny', 'zničené vojenské základny'],
        ['ztraty_utocnik', 'zničené útočící jednotky'],
        ['ztraty_obrance', 'zničené bránící jednotky'],
        ['prestiz_utocnik', 'prestiž útočníka (zadáváte níže)'],
        ['prestiz_obrance', 'prestiž obránce (zadáváte níže)'],
        ['prestiz_pomer', 'prestiz_obrance / prestiz_utocnik'],
        ['hodnost_utocnik', 'hodnost útočníka (zadáváte níže)'],
        ['hodnost_obrance', 'hodnost obránce (zadáváte níže)'],
        ['hodnost_bonus', '(hodnost_obrance - hodnost_utocnik) x5, strop ±20 % (manuál 6.2.6, doslovně)'],
        ['hodnost_postih', 'postih za vedení v hodnosti, jak ho čte uživatel: −(vedení − 1) × 5 %, nejvýš −20 %, od hodnosti útočníka 5; vedení o 1 nic, vyšší obránce bez bonusu (presety od 26.11)'],
        ['hodnost_xp', '1,05 když útočník má hodnost 15 (Ničitel populace, 3 400k XP za věk) nebo vyšší: +5 % zkušeností z útoku, jinak 1'],
        ['hodnost_xp_obrance', '1,05 když bránící země (u obrany my) má hodnost 15 nebo vyšší: +5 % zkušeností z obrany, jinak 1'],
    ];

    /** Evaluate one equation over the records of its type. */
    function evaluateEquation(eq) {
        const rows = store.byType(eq.typ === '*' ? null : eq.typ).filter(forAnalysis);
        let compiled;
        try { compiled = Engine.compile(eq.expression); }
        catch (err) { return { error: err.message, points: [] }; }

        let points = [];
        rows.forEach(rec => {
            const scope = A.scopeFor(rec, settings);
            let predicted = null;
            try {
                const v = compiled.eval(scope);
                if (Number.isFinite(v)) predicted = v;
            } catch (e) { /* a row missing a field simply has no prediction */ }
            if (predicted !== null) {
                points.push({ rec, actual: rec.xp, predicted, vaha: scope.vaha, vlastni: !!scope.vlastni_hodnoty });
            }
        });

        if (!points.length) return { error: 'Žádný záznam nešlo spočítat.', points: [] };
        // A failed attack earns by other rules; it stays listed, but the
        // statistics are over the successful ones.
        const all = points;
        points = points.filter(p => p.rec.uspech !== 0);
        if (!points.length) return { error: 'Jen neúspěšné útoky.', points: all };

        // Records whose prestiž/hodnost are page defaults rather than their own
        // count for less, so guessed inputs cannot dominate the fit.
        const n = points.length;
        const W = points.reduce((a, p) => a + p.vaha, 0);
        const mean = points.reduce((a, p) => a + p.vaha * p.actual, 0) / W;
        const ssTot = points.reduce((a, p) => a + p.vaha * Math.pow(p.actual - mean, 2), 0);
        const ssRes = points.reduce((a, p) => a + p.vaha * Math.pow(p.actual - p.predicted, 2), 0);
        const r2 = ssTot > 0 ? 1 - ssRes / ssTot : null;
        const mae = points.reduce((a, p) => a + p.vaha * Math.abs(p.actual - p.predicted), 0) / W;
        const plna = points.filter(p => p.vlastni).length;

        return { points: all, n, plna, vahaCelkem: W, r2, mae, error: null };
    }

    /* ---------------------------------------------------------------- plot */

    const COLORS = ['#FF8000', '#98CCFF', '#00CC00', '#CC66CC', '#FFD700', '#FF6666', '#66FFCC'];
    const CURVE_COLORS = ['#FFFFFF', '#FFAA55', '#AADDFF', '#AAFFAA', '#FFAAFF'];

    /** Darken a hex colour towards black. f = 0.35 (oldest) .. 1 (newest). */
    function shade(hex, f) {
        const n = parseInt(hex.slice(1), 16);
        const r = Math.round(((n >> 16) & 255) * f);
        const g = Math.round(((n >> 8) & 255) * f);
        const b = Math.round((n & 255) * f);
        return `rgb(${r},${g},${b})`;
    }

    /** Dependency-free SVG scatter plot. */
    function scatter(series, xLabel, yLabel, curves, range) {
        const W = 640, H = 360, P = { t: 14, r: 14, b: 42, l: 66 };
        const rg = range || {};
        const all = series.flatMap(s => s.points).concat((curves || []).flatMap(c => c.points));
        if (!all.length) return '<p class="formula-hint">Žádná data k vykreslení'
            + (Object.values(rg).some(v => v !== null) ? ' v zadaném rozsahu.' : '.') + '</p>';

        const xs = all.map(p => p.x), ys = all.map(p => p.y);
        let x0 = Math.min(...xs), x1 = Math.max(...xs);
        let y0 = Math.min(...ys), y1 = Math.max(...ys);
        if (x0 === x1) { x0 -= 1; x1 += 1; }
        if (y0 === y1) { y0 -= 1; y1 += 1; }
        // a little headroom so points are not glued to the frame
        const padX = (x1 - x0) * 0.05, padY = (y1 - y0) * 0.05;
        x0 -= padX; x1 += padX; y0 -= padY; y1 += padY;
        // A range typed in fixes that side of the axis exactly.
        if (rg.x0 !== null && rg.x0 !== undefined) x0 = rg.x0;
        if (rg.x1 !== null && rg.x1 !== undefined) x1 = rg.x1;
        if (rg.y0 !== null && rg.y0 !== undefined) y0 = rg.y0;
        if (rg.y1 !== null && rg.y1 !== undefined) y1 = rg.y1;
        if (x1 <= x0) x1 = x0 + 1;
        if (y1 <= y0) y1 = y0 + 1;

        // A long X expression does not fit on the axis (at 11 px about 95
        // characters fit under the plot): the axis then says where to look,
        // and the whole expression is printed under the chart, wrapped.
        const longX = String(xLabel || '').length > 90;
        const axisX = longX ? 'X = výraz pod grafem' : xLabel;

        const sx = v => P.l + (v - x0) / (x1 - x0) * (W - P.l - P.r);
        const sy = v => H - P.b - (v - y0) / (y1 - y0) * (H - P.t - P.b);
        const fmt = v => (Math.abs(v) >= 10000 ? Math.round(v).toLocaleString('cs-CZ')
                                              : Number(v.toFixed(2)).toLocaleString('cs-CZ'));

        const ticks = (lo, hi) => {
            const out = [];
            for (let i = 0; i <= 4; i++) out.push(lo + (hi - lo) * i / 4);
            return out;
        };

        const grid = ticks(y0, y1).map(v =>
            `<line x1="${P.l}" y1="${sy(v)}" x2="${W - P.r}" y2="${sy(v)}" stroke="#2a2a2a"/>
             <text x="${P.l - 6}" y="${sy(v) + 4}" text-anchor="end" fill="#888" font-size="10">${fmt(v)}</text>`
        ).join('');

        const xticks = ticks(x0, x1).map(v =>
            `<line x1="${sx(v)}" y1="${H - P.b}" x2="${sx(v)}" y2="${H - P.b + 4}" stroke="#555"/>
             <text x="${sx(v)}" y="${H - P.b + 16}" text-anchor="middle" fill="#888" font-size="10">${fmt(v)}</text>`
        ).join('');

        const dots = series.map((s, i) => {
            const c = COLORS[i % COLORS.length];
            // Within a series the oldest point is darkest, the newest brightest,
            // so the order of a round is readable without leaving the colour.
            const ordered = s.points.some(p => p.cas)
                ? s.points.slice().sort((a, b) => String(a.cas || '').localeCompare(String(b.cas || '')))
                : s.points;
            const n = Math.max(1, ordered.length - 1);
            return ordered.map((p, j) => {
                const col = s.shaded === false ? c : shade(c, 0.4 + 0.6 * (j / n));
                // A failed attack is a hollow ring: shown, but not in the fit.
                const fill = p.failed ? 'fill="none" stroke-width="1.5"' : `fill="${col}" fill-opacity="0.9"`;
                return `<circle cx="${sx(p.x).toFixed(1)}" cy="${sy(p.y).toFixed(1)}" r="4"
                         ${fill} stroke="${col}"><title>${esc(p.title)}</title></circle>`;
            }).join('');
        }).join('');

        // Equation predictions, drawn as a polyline over the points.
        const lines = (curves || []).map((c, i) => {
            const col = c.color || '#FFFFFF';
            const d = c.points
                .slice()
                .sort((a, b) => a.x - b.x)
                .map(p => `${sx(p.x).toFixed(1)},${sy(p.y).toFixed(1)}`)
                .join(' ');
            const dash = c.solid ? '' : ' stroke-dasharray="5 3"';
            return `<polyline points="${d}" fill="none" stroke="${col}" stroke-width="1.6"${dash}
                              opacity="0.95"><title>${esc(c.label)}</title></polyline>`;
        }).join('');

        const curveKeys = (curves || []).map(c =>
            `<span class="plot-key${c.solid ? ' plot-fit' : ''}">`
            + `<span class="${c.solid ? 'plot-dot' : 'plot-dash'}" style="background:${c.color || '#fff'}"></span>`
            + `${esc(c.label)}</span>`
        ).join('');

        const legend = series.map((s, i) => {
            const c = COLORS[i % COLORS.length];
            const grad = s.shaded === false ? c
                : `linear-gradient(90deg, ${shade(c, 0.4)}, ${c})`;
            return `<span class="plot-key"><span class="plot-dot" style="background:${grad}"></span>${esc(s.label)} (${s.points.length})</span>`;
        }).join('') + curveKeys;

        return `
            <svg viewBox="0 0 ${W} ${H}" class="attack-plot" preserveAspectRatio="xMidYMid meet">
                ${grid}${xticks}
                <line x1="${P.l}" y1="${P.t}" x2="${P.l}" y2="${H - P.b}" stroke="#555"/>
                <line x1="${P.l}" y1="${H - P.b}" x2="${W - P.r}" y2="${H - P.b}" stroke="#555"/>
                ${dots}${lines}
                <text x="${(W + P.l) / 2}" y="${H - 6}" text-anchor="middle" fill="#FF8000" font-size="11">${esc(axisX)}</text>
                <text x="14" y="${(H - P.b) / 2}" text-anchor="middle" fill="#FF8000" font-size="11"
                      transform="rotate(-90 14 ${(H - P.b) / 2})">${esc(yLabel)}</text>
            </svg>
            ${longX ? `<div class="plot-xexpr"><span class="plot-xexpr-head">X =</span> <code>${esc(xLabel)}</code></div>` : ''}
            <div class="plot-legend">${legend}</div>`;
    }

    /* -------------------------------------------------------------- render */

    const fmtNum = v => (v === null || v === undefined ? '—' : Number(v).toLocaleString('cs-CZ'));

    /** Which unit WE lose in this attack type - the column is otherwise unlabelled. */
    function ourUnit(r) {
        if (r.ztraty_vojaci !== undefined && r.ztraty_vojaci !== null) {
            // A conquest loses several kinds at once.
            return `vojáci ${fmtNum(r.ztraty_vojaci)}, tanky ${fmtNum(r.ztraty_tanky)}, `
                + `stíhačky ${fmtNum(r.ztraty_stihacky)}, mechové ${fmtNum(r.ztraty_mechove)}`;
        }
        return ({ nocni: 'mechové', tyl: 'tanky', nalet: 'stíhačky', bombardovani: 'stíhačky',
                  partyzansky: 'vojáci', bunkry: 'vojáci' })[r.typ] || 'jednotky';
    }

    /** The defender's mechs, which noční tažení and conquests report
     *  separately. The other types list their dead under their own unit. */
    function defenderMechs(r) {
        return r.typ === 'nocni' || r.typ === 'dobyvacny' ? r.ztraty_obrance : null;
    }

    function renderTable() {
        const filter = ui.typeFilter.value;
        const rows = store.byType(filter === '*' ? null : filter);
        // Defences and conquests the parser cannot read yet are stored too,
        // but kept out of everything that analyses attacks.
        const other = store.others();
        const KIND = { obrana: 'obran', pomoc: 'pomocí spojenci', dobyvani: 'dobyvačných (zatím nečtených)' };
        const extra = Object.keys(other).map(k => `${other[k]} ${KIND[k] || k}`).join(', ');
        ui.count.textContent = `${store.attacks().length} útoků celkem, zobrazeno ${rows.length}`
            + (extra ? ` · uloženo i ${extra} — do výpočtů se nepočítají` : '')
            + (store.merged ? ` · ${store.merged}× stejná zpráva pod jiným id, sloučeno` : '');

        if (!rows.length) {
            ui.tableBody.innerHTML = '<tr><td colspan="11" class="rdata c">Zatím žádné útoky — vložte je výše.</td></tr>';
            return;
        }

        ui.tableBody.innerHTML = rows.slice().reverse().map(r => `
            <tr>
                <td class="rdata l">${esc(r.cas || '—')}</td>
                <td class="rdata l">${esc(r.typLabel || '—')}</td>
                <td class="rdata l">${esc(r.cil_zeme || '—')}${r.cil_aliance ? ` <span class="formula-note">[${esc(r.cil_aliance)}]</span>` : ''}</td>
                <td class="rdata r">${fmtNum(r.zabito_vojaci)}</td>
                <td class="rdata r">${fmtNum(r.zabito_tanky)}</td>
                <td class="rdata r">${fmtNum(r.zabito_stihacky)}</td>
                <td class="rdata r">${fmtNum(r.zabito_bunkry)}</td>
                <td class="rdata r">${fmtNum(defenderMechs(r))}</td>
                <td class="rdata r" title="${ourUnit(r)}">${fmtNum(r.ztraty_utocnik)}</td>
                <td class="sum r needed-value">${fmtNum(r.xp)}</td>
                <td class="rdata c"><input type="checkbox" data-del="${esc(r.id)}" title="Označit ke smazání"></td>
            </tr>`).join('');
    }

    function renderTypeOptions() {
        const types = store.types();
        const keep = ui.typeFilter.value;
        ui.typeFilter.innerHTML = '<option value="*">Všechny typy</option>'
            + types.map(t => `<option value="${esc(t.typ)}">${esc(t.label)} (${t.count})</option>`).join('');
        if ([...ui.typeFilter.options].some(o => o.value === keep)) ui.typeFilter.value = keep;

        const keepEq = ui.eqType.value;
        ui.eqType.innerHTML = '<option value="*">Všechny typy</option>'
            + types.map(t => `<option value="${esc(t.typ)}">${esc(t.label)}</option>`).join('');
        if ([...ui.eqType.options].some(o => o.value === keepEq)) ui.eqType.value = keepEq;

        if (ui.plotType) {
            const keepPlot = ui.plotType.value;
            const counts = new Map();
            plotRecords().forEach(r => counts.set(r.typ, (counts.get(r.typ) || 0) + 1));
            const plotTypes = [...counts.entries()].map(([typ, count]) => ({ typ, label: A.typeLabel(typ), count }));
            ui.plotType.innerHTML = '<option value="*">Všechny typy</option>'
                + plotTypes.map(t => `<option value="${esc(t.typ)}">${esc(t.label)} (${t.count})</option>`).join('');
            if ([...ui.plotType.options].some(o => o.value === keepPlot)) ui.plotType.value = keepPlot;
        }
    }

    /** Targets present for the chosen type, so one round can be isolated. */
    function renderTargetOptions() {
        if (!ui.plotTarget) return;
        const typ = ui.plotType.value;
        const seen = new Map();
        plotRecords().forEach(r => {
            if (typ !== '*' && (r.typ || 'neznámý') !== typ) return;
            const key = String(r.cil_id || '?');
            if (!seen.has(key)) seen.set(key, { label: r.cil_zeme || ('#' + key), n: 0 });
            seen.get(key).n++;
        });
        const keep = ui.plotTarget.value;
        ui.plotTarget.innerHTML = '<option value="*">Všechny cíle</option>'
            + [...seen.entries()].map(([k, v]) => `<option value="${esc(k)}">${esc(v.label)} (#${esc(k)}, ${v.n})</option>`).join('');
        if ([...ui.plotTarget.options].some(o => o.value === keep)) ui.plotTarget.value = keep;
    }

    /** Allies present in the data, so one ally's attacks can be looked at alone. */
    function renderAttackerOptions() {
        if (!ui.plotAttacker) return;
        const typ = ui.plotType.value;
        const seen = new Map();
        plotRecords().forEach(r => {
            if (typ !== '*' && (r.typ || 'neznámý') !== typ) return;
            const key = r.utocnik_id ? String(r.utocnik_id) : '?';
            if (!seen.has(key)) seen.set(key, { name: null, n: 0 });
            const v = seen.get(key);
            v.name = v.name || r.utocnik_zeme || null;
            v.n++;
        });
        const keep = ui.plotAttacker.value;
        ui.plotAttacker.innerHTML = '<option value="*">Všichni útočníci</option>'
            + [...seen.entries()].map(([k, v]) => {
                const label = k === '?' ? `neznámý (${v.n})`
                    : v.name ? `${v.name} (#${k}, ${v.n})` : `#${k} (${v.n})`;
                return `<option value="${esc(k)}">${esc(label)}</option>`;
            }).join('');
        if ([...ui.plotAttacker.options].some(o => o.value === keep)) ui.plotAttacker.value = keep;
    }

    function renderPlot() {
        const expr = (ui.plotX.value || '').trim();
        const onlyType = ui.plotType.value;      // '*' = all types together
        ui.plotError.textContent = '';

        if (!expr) { ui.plot.innerHTML = '<p class="formula-hint">Zadejte výraz pro osu X.</p>'; return; }
        let compiled;
        try { compiled = Engine.compile(expr); }
        catch (err) { ui.plotError.textContent = 'Osa X: ' + err.message; ui.plot.innerHTML = ''; return; }

        const onlyTarget = ui.plotTarget ? ui.plotTarget.value : '*';
        const onlyAttacker = ui.plotAttacker ? ui.plotAttacker.value : '*';
        // Time window: "YYYY-MM-DDTHH:MM" from the inputs against the record's
        // "YYYY-MM-DD HH:MM:SS"; "do" takes in the whole of its last minute.
        const from = ui.plotFrom && ui.plotFrom.value ? ui.plotFrom.value.replace('T', ' ') : '';
        const to = ui.plotTo && ui.plotTo.value ? ui.plotTo.value.replace('T', ' ') + ':59' : '';
        const inPeriod = rec => (!from || String(rec.cas || '') >= from) && (!to || String(rec.cas || '') <= to);
        const wanted = rec => (onlyType === '*' || (rec.typ || 'neznámý') === onlyType)
                           && (onlyTarget === '*' || String(rec.cil_id || '?') === onlyTarget)
                           && (onlyAttacker === '*' || String(rec.utocnik_id || '?') === onlyAttacker)
                           && inPeriod(rec)
                           && forAnalysis(rec);

        // Axis ranges typed in; empty means automatic. Points outside are
        // left out, and the fitted lines use only what is shown - so zooming
        // in on low-XP attacks also fits them alone.
        const num = el => { const v = el ? parseFloat(String(el.value).replace(',', '.')) : NaN; return Number.isFinite(v) ? v : null; };
        const range = { x0: num(ui.plotX0), x1: num(ui.plotX1), y0: num(ui.plotY0), y1: num(ui.plotY1) };
        const inRange = (x, y) => (range.x0 === null || x >= range.x0) && (range.x1 === null || x <= range.x1)
            && (y === null || ((range.y0 === null || y >= range.y0) && (range.y1 === null || y <= range.y1)));

        const grouped = new Map();
        plotRecords().forEach(rec => {
            const typ = rec.typ || 'neznámý';
            if (!wanted(rec)) return;
            const scope = A.scopeFor(rec, settings);
            let x;
            try { x = compiled.eval(scope); } catch (e) { return; }
            if (!Number.isFinite(x) || !Number.isFinite(rec.xp)) return;
            if (!inRange(x, rec.xp)) return;
            if (!grouped.has(typ)) grouped.set(typ, []);
            grouped.get(typ).push({
                x, y: rec.xp, cas: rec.cas, cil_id: rec.cil_id, cil_zeme: rec.cil_zeme, failed: rec.uspech === 0,
                title: `${A.typeLabel(typ)}\n${rec.cas || ''}\nx = ${fmtNum(x)}\nxp = ${fmtNum(rec.xp)}`
                     + (rec.uspech === 0 ? '\nneúspěšný útok - prázdný kroužek, mimo fit' : '')
                     + (scope.vaha < 1
                        ? `\n(${scope.hodnost_jista ? 'výchozí prestiž/hodnost' : 'hodnost jen odhadnutá'}, váha ${scope.vaha})`
                        : ''),
            });
        });

        let series;
        if (ui.plotByTime && ui.plotByTime.checked) {
            // One colour per batch - a batch being one target on one day, i.e.
            // a single run of attacks. Shading inside it carries the time.
            const batches = new Map();
            [...grouped.values()].flat().forEach(p => {
                const key = `${p.cil_id || '?'}|${(p.cas || '').slice(0, 10)}`;
                if (!batches.has(key)) batches.set(key, []);
                batches.get(key).push(p);
            });
            series = [...batches.entries()]
                .sort((a, b) => String(a[1][0].cas || '').localeCompare(String(b[1][0].cas || '')))
                .map(([, pts]) => {
                    const p0 = pts.slice().sort((a, b) => String(a.cas || '').localeCompare(String(b.cas || '')))[0];
                    const den = (p0.cas || '').slice(8, 10) + '.' + (p0.cas || '').slice(5, 7) + '.';
                    return { label: `${p0.cil_zeme || ('#' + p0.cil_id)} ${den}`, points: pts };
                });
        } else {
            series = [...grouped.entries()].map(([typ, points]) => ({
                label: A.typeLabel(typ), points, shaded: false,
            }));
        }

        // A least-squares line through each series, so the fit is visible for
        // whatever X is typed rather than having to eyeball it.
        const fits = [];
        if (ui.plotFit && ui.plotFit.checked) {
            series.forEach((se, i) => {
                const pts = se.points.filter(p => !p.failed);
                if (pts.length < 3) return;
                const n = pts.length;
                const mx = pts.reduce((a, p) => a + p.x, 0) / n;
                const my = pts.reduce((a, p) => a + p.y, 0) / n;
                let sxy = 0, sxx = 0, syy = 0;
                pts.forEach(p => { sxy += (p.x - mx) * (p.y - my); sxx += (p.x - mx) ** 2; syy += (p.y - my) ** 2; });
                if (!sxx) return;
                const k = sxy / sxx, c = my - k * mx;
                const ss = pts.reduce((a, p) => a + (p.y - (k * p.x + c)) ** 2, 0);
                const r2 = syy ? 1 - ss / syy : 1;
                const mae = pts.reduce((a, p) => a + Math.abs(p.y - (k * p.x + c)), 0) / n;
                const x0 = Math.min(...pts.map(p => p.x)), x1 = Math.max(...pts.map(p => p.x));
                fits.push({
                    color: COLORS[i % COLORS.length],
                    points: [{ x: x0, y: k * x0 + c }, { x: x1, y: k * x1 + c }],
                    label: `${se.label}: xp = ${k.toFixed(3)}·X ${c >= 0 ? '+' : '−'} ${Math.abs(c).toFixed(0)}`
                         + `  R²=${r2.toFixed(4)}  ±${Math.round(mae)} xp`,
                    solid: true,
                });
            });
        }

        // Overlay each equation that applies to what is being shown, so you can
        // see the fit against the cloud rather than only its R².
        const curves = [];
        equations.forEach((eq, i) => {
            if (onlyType !== '*' && eq.typ !== '*' && eq.typ !== onlyType) return;
            let eqCompiled;
            try { eqCompiled = Engine.compile(eq.expression); } catch (e) { return; }
            const pts = [];
            store.attacks().forEach(rec => {
                const typ = rec.typ || 'neznámý';
                if (!wanted(rec)) return;
                if (eq.typ !== '*' && eq.typ !== typ) return;
                const scope = A.scopeFor(rec, settings);
                let x, y;
                try { x = compiled.eval(scope); y = eqCompiled.eval(scope); } catch (e) { return; }
                if (Number.isFinite(x) && Number.isFinite(y) && inRange(x, rec.xp)) pts.push({ x, y });
            });
            if (pts.length > 1) {
                curves.push({ label: eq.expression, points: pts, color: CURVE_COLORS[i % CURVE_COLORS.length] });
            }
        });

        ui.plot.innerHTML = scatter(series, expr, 'zkušenosti (xp)', fits.concat(curves), range);
    }

    function renderEquations() {
        if (!equations.length) {
            ui.eqList.innerHTML = '<p class="formula-hint">Zatím žádné rovnice. Zkuste např. <code>zabito_celkem * 0.5</code>.</p>';
            return;
        }

        ui.eqList.innerHTML = equations.map((eq, i) => {
            const res = evaluateEquation(eq);
            const head = `<code class="formula-expr">${eq.expression}</code>
                          <span class="formula-note">(${eq.typ === '*' ? 'všechny typy' : A.typeLabel(eq.typ)})</span>`;
            if (res.error) {
                return `<div class="eq-row eq-bad">
                    <div>${head}</div>
                    <div class="formula-error">${res.error}</div>
                    <button type="button" data-edit="${i}">Upravit</button>
                    <button type="button" data-eq="${i}">Smazat</button>
                </div>`;
            }
            const r2 = res.r2 === null ? '—' : res.r2.toFixed(4);
            const good = res.r2 !== null && res.r2 > 0.9;
            return `<div class="eq-row${good ? ' eq-good' : ''}">
                <div>${head}</div>
                <div class="eq-stats">
                    n = ${res.n} &nbsp; R² = <strong>${r2}</strong> &nbsp; průměrná odchylka = ${Math.round(res.mae).toLocaleString('cs-CZ')} xp
                    <span class="formula-note">(vážené: ${res.plna} z ${res.n} má vlastní prestiž/hodnost, zbytek váha ${A.DEFAULT_WEIGHT})</span>
                </div>
                <button type="button" data-edit="${i}">Upravit</button>
                <button type="button" data-eq="${i}">Smazat</button>
            </div>`;
        }).join('');

        ui.eqList.querySelectorAll('button[data-edit]').forEach(b => {
            b.addEventListener('click', () => beginEditEquation(Number(b.dataset.edit)));
        });

        ui.eqList.querySelectorAll('button[data-eq]').forEach(b => {
            b.addEventListener('click', () => {
                equations.splice(Number(b.dataset.eq), 1);
                writeLocal(); renderAll();
            });
        });
    }

    function renderAll() {
        renderTargetOptions();
        renderAttackerOptions();
        renderTypeOptions();
        renderTable();
        renderPlot();
        renderEquations();
    }

    /* -------------------------------------------------------------- actions */

    function onPaste() {
        const text = ui.paste.value;
        if (!text.trim()) { ui.pasteInfo.textContent = 'Vložte řádky z herního logu útoků.'; return; }

        // One box for everything: an attack log, a Konflikty list, or both at
        // once. Navigating to the right page is the tedious part, so whatever
        // comes back should just work without being sorted into two boxes.
        const { records, skipped, unread, xpEvents } = A.parsePaste(text);
        const before = store.attacks().length;
        const { added, duplicates } = store.addMany(records);
        A.upgradeConquests(store.records);
        A.markDefences(store.records); A.markFailures(store.records); A.fillReadiness(store.records); A.fillBunkers(store.records); A.fillFailedLosses(store.records); A.fillTypes(store.records); A.fillPreviousAgeAttacker(store.records); store.reindex(); A.applyXpFromRanks(store.records);
        const addedAttacks = store.attacks().length - before;

        const bits = [];
        if (records.length) {
            bits.push(`přidáno ${addedAttacks} útoků`
                + (added - addedAttacks ? ` (a ${added - addedAttacks} obran, mimo výpočty)` : ''));
            if (duplicates) bits.push(`${duplicates} už bylo v databázi`);
        }

        const konf = A.parseKonflikty(text);
        if (konf.length) {
            const seen = new Set(konfliktRows.map(k => k.id));
            konf.forEach(k => {
                k.id = k.id || `${k.cas}|${k.obrance_id}|${k.prestiz_obrance}|${k.prestiz_utocnik}`;
                if (!seen.has(k.id)) { konfliktRows.push(k); seen.add(k.id); }
            });
            const res = A.applyKonflikty(store.records, konf);
            bits.push(`${konf.length} řádků konfliktů, prestiž doplněna k ${res.matched} útokům`
                + (res.ambiguous ? ` (${res.ambiguous} nešlo spárovat s řádky konfliktů)` : ''));
        }

        // When our wars began, for valka_hodin. Kept with the settings, so
        // they survive a reload.
        const valky = A.parseValky(text);
        if (valky.length) {
            settings.valky = settings.valky || [];
            A.mergeValky(settings.valky, valky);
            bits.push(`války: ${valky.length} (${valky.map(v => v.ali + ' × ' + v.proti).join(', ')})`);
        }

        // Hodnost needs the archive's XP gains and the žebříček's experience.
        // Either may come in a paste of its own, so both are kept for the
        // session and applied together.
        const keys = new Set(xpLog.map(e => `${e.utocnik_id}|${e.cas}|${e.xp}`));
        (xpEvents || []).forEach(e => {
            const k = `${e.utocnik_id}|${e.cas}|${e.xp}`;
            if (!keys.has(k)) { xpLog.push(e); keys.add(k); }
        });
        const zeb = A.parseZebricek(text);
        Object.assign(zebLog, zeb);
        logSesvacenost(zeb);
        if (Object.keys(zebLog).length) {
            const res = A.applyHodnost(store.records, xpLog, zebLog);
            const ses = A.applySesvacenost(store.records, sesLog);
            const pred = A.applyXpPred(store.records, xpLog, zebLog);
            A.applyXpFromRanks(store.records);
            if (Object.keys(zeb).length || res.utocnik || res.obrance) {
                bits.push(`žebříček: ${Object.keys(zebLog).length} zemí, hodnost útočníka jistě u ${res.utocnik}`
                    + `, obránce u ${res.obrance}`
                    + (res.odhad ? `, ${res.odhad}× jen odhad (blízko hranice hodnosti, ve fitu váha 0,2)` : '')
                    + (ses.utocnik + ses.obrance ? `, sesvačenost u ${ses.utocnik}× útočníka a ${ses.obrance}× cíle (odečet do 12 h od útoku)` : '')
                    + (pred.utocnik ? `, zkušenosti útočníka před útokem u ${pred.utocnik} útoků (proměnné xp_utocnik, marze, pod_carou)` : ''));
            }
        }

        if (!bits.length) {
            bits.push('nic rozpoznáno — čekám řádky s „Získáno … zkušeností“ nebo výpis Konfliktů');
        } else if (skipped && records.length) {
            bits.push(`${skipped} řádků nerozpoznáno`);
        }
        ui.pasteInfo.textContent = bits.join(', ') + '.';
        if (unread && unread.length) {
            // Messages with experience in a wording the parser does not know
            // yet - listed so they can be copied and taught to it.
            const box = document.createElement('details');
            const sum = document.createElement('summary');
            sum.textContent = `Nerozpoznané řádky (${unread.length}) — zkopírujte je, ať je parser naučím`;
            const pre = document.createElement('textarea');
            pre.className = 'formula-input attack-paste';
            pre.readOnly = true;
            pre.rows = Math.min(8, unread.length * 2);
            pre.value = unread.join('\n');
            box.appendChild(sum);
            box.appendChild(pre);
            ui.pasteInfo.appendChild(box);
        }

        if (added) ui.paste.value = '';
        writeLocal();
        renderAll();
    }

    function onKonflikty() {
        const text = ui.konfliktPaste.value;
        if (!text.trim()) { ui.konfliktInfo.textContent = 'Vložte výpis z Konfliktů.'; return; }

        const rows = A.parseKonflikty(text);
        if (!rows.length) {
            ui.konfliktInfo.textContent = 'Nerozpoznán žádný řádek — očekává se „---> zeme(#id) … 1234k pr.“.';
            return;
        }
        // Keep them (deduped by their own key) so "Nahrát moje" can share them.
        const seen = new Set(konfliktRows.map(r => r.id));
        rows.forEach(r => {
            r.id = r.id || `${r.cas}|${r.obrance_id}|${r.prestiz_obrance}|${r.prestiz_utocnik}`;
            if (!seen.has(r.id)) { konfliktRows.push(r); seen.add(r.id); }
        });

        const res = A.applyKonflikty(store.records, rows);
        ui.konfliktInfo.textContent =
            `Načteno ${res.rows} řádků, prestiž doplněna k ${res.matched} útokům`
            + (res.unmatched ? `, ${res.unmatched} útoků bez shody (čas nebo cíl nesedí)` : '')
            + (res.ambiguous ? `, z toho ${res.ambiguous} nešlo spárovat s řádky konfliktů` : '') + '.';
        if (res.matched) ui.konfliktPaste.value = '';
        writeLocal();
        renderAll();
    }

    /* ------------------------------------------------- shared store (Worker) */

    // The URL and password live only in this browser. They are deliberately
    // NOT part of the saved data file, so the password cannot reach the repo.
    const SYNC_KEY = 'wgbonus.sync.v1';

    function readSync() {
        try { return JSON.parse(localStorage.getItem(SYNC_KEY)) || {}; }
        catch (e) { return {}; }
    }
    function writeSync(cfg) {
        try { localStorage.setItem(SYNC_KEY, JSON.stringify(cfg)); } catch (e) { /* blocked */ }
    }

    // The address as typed, tidied: "https://" added when missing, and a path
    // pasted on the end ("/attacks", "/health", "?limit=1") taken off - the
    // page adds the collection itself.
    function normaliseBase(url) {
        let t = String(url || '').trim();
        if (!t) return '';
        if (!/^https?:\/\//i.test(t)) t = 'https://' + t;
        t = t.replace(/[?#].*$/, '').replace(/\/+$/, '');
        t = t.replace(/\/(attacks|konflikty|valky|health)$/i, '');
        return t.replace(/\/+$/, '');
    }
    const syncBase = () => normaliseBase(readSync().url);

    // Why an answer that is not JSON came back: the address leads somewhere
    // else than the Worker. GitHub/Cloudflare Pages - the page itself - answer
    // 404 with HTML; a mistyped Worker name gets 404 as plain text.
    function notWorker(base, status) {
        let host = '';
        try { host = new URL(base).host; } catch (e) { /* not a URL */ }
        if (host && (host === location.host || /github\.io$|pages\.dev$/i.test(host))) {
            return ' — to je adresa této stránky, ne Workeru. Správná adresa končí na .workers.dev.';
        }
        if (status === 404) {
            return ' — na téhle adrese Worker není. Zkontrolujte název před .workers.dev'
                + ' (správně např. https://wgbonus.<účet>.workers.dev, nic za lomítkem).';
        }
        return ' — odpověď nebyla JSON, adresa patrně nevede na Worker.';
    }

    async function syncCall(collection, method, records) {
        const base = syncBase();
        if (!base) throw new Error('Nejprve vyplňte adresu sdíleného úložiště.');
        const opts = { method, headers: {} };
        if (method === 'POST') {
            opts.headers['Content-Type'] = 'application/json';
            opts.headers['X-WG-Secret'] = readSync().secret || '';
            opts.body = JSON.stringify({ records });
        }
        const target = `${base}/${collection}`;
        const res = await fetch(target, opts);
        let data;
        try { data = await res.json(); }
        catch (e) {
            // A static host (Cloudflare Pages, GitHub Pages) answers GET but
            // refuses POST with 405 and returns HTML, not JSON. That is the
            // usual cause, so say which URL and method were refused.
            throw new Error(`HTTP ${res.status} na ${method} ${target}`
                + (res.status === 405
                    ? ' — tahle adresa nepřijímá zápis. Je to opravdu Worker (…​.workers.dev), ne Pages?'
                    : notWorker(base, res.status)));
        }
        if (!res.ok) throw new Error(data.error || `HTTP ${res.status} na ${target}`);
        return data;
    }

    /** Pull both collections down and merge them into what is here. */
    async function pullShared() {
        ui.syncInfo.textContent = 'Stahuji…';
        try {
            const atk = await syncCall('attacks', 'GET');
            const res = store.addMany(atk.records || []);
            A.upgradeConquests(store.records);
        A.markDefences(store.records); A.markFailures(store.records); A.fillReadiness(store.records); A.fillBunkers(store.records); A.fillFailedLosses(store.records); A.fillTypes(store.records); A.fillPreviousAgeAttacker(store.records); store.reindex(); A.applyXpFromRanks(store.records);
            // With an archive and žebříček pasted in this session, records that
            // arrive now get their hodnost too - the order of paste and
            // download does not matter.
            if (Object.keys(zebLog).length) { A.applyHodnost(store.records, xpLog, zebLog); A.applySesvacenost(store.records, sesLog); A.applyXpPred(store.records, xpLog, zebLog); A.applyXpFromRanks(store.records); }

            let konfNote = '';
            try {
                const konf = await syncCall('konflikty', 'GET');
                const rows = konf.records || [];
                if (rows.length) {
                    const applied = A.applyKonflikty(store.records, rows);
                    konfNote = `, prestiž doplněna k ${applied.matched} útokům`;
                }
            } catch (e) { konfNote = `, konflikty se nepodařilo načíst (${e.message})`; }

            // Wars, for valka_hodin. An older worker has no such collection.
            try {
                const w = await syncCall('valky', 'GET');
                settings.valky = settings.valky || [];
                const n = A.mergeValky(settings.valky, (w.records || []).map(r => ({ ali: r.ali, proti: r.proti, od: r.od, do: r.konec || undefined })));
                if (n) konfNote += `, válek nových ${n}`;
            } catch (e) { /* worker without wars */ }

            writeLocal();
            renderAll();
            ui.syncInfo.textContent =
                `Staženo ${(atk.records || []).length} útoků — nových ${res.added}`
                + (res.duplicates ? `, ${res.duplicates} už jste měli` : '') + konfNote + '.';
        } catch (err) {
            ui.syncInfo.textContent = 'Stažení selhalo: ' + err.message;
        }
    }

    /**
     * POST records in parts (A.uploadChunks: at most ~1 MB each, only the
     * worker's columns and non-empty values) - the worker refuses a body over
     * 5 MB, and the whole store is more than that (2026-11-30: "Příliš velký
     * požadavek."). Returns the worker's replies summed; `total` is the last.
     */
    async function postChunked(collection, records, cols) {
        const parts = A.uploadChunks(records, { cols });
        if (!parts.length) return syncCall(collection, 'POST', []);
        const sum = { added: 0, duplicates: 0, skipped: 0, doplneno: 0, total: 0 };
        for (let i = 0; i < parts.length; i++) {
            if (parts.length > 1) ui.syncInfo.textContent = `Nahrávám… ${collection} ${i + 1}/${parts.length}`;
            let r;
            try { r = await syncCall(collection, 'POST', parts[i]); }
            catch (e) {
                throw new Error(e.message + (i ? ` (část ${i + 1} z ${parts.length}; předchozí části jsou uložené,`
                    + ' stačí nahrát znovu)' : ''));
            }
            ['added', 'duplicates', 'skipped', 'doplneno'].forEach(k => { sum[k] += r[k] || 0; });
            sum.total = r.total;
            if (r.pridane_sloupce) sum.pridane_sloupce = r.pridane_sloupce;
        }
        return sum;
    }

    /** Push what is here up, so the others see it. */
    async function pushShared() {
        if (!readSync().secret) {
            ui.syncInfo.textContent = 'Pro nahrání vyplňte heslo.';
            return;
        }
        ui.syncInfo.textContent = 'Nahrávám…';
        try {
            // An older worker drops the fields it does not know. Without
            // `druh` a defence would arrive looking like an attack, without
            // `hodnost_*_jiste` an estimate like a certain value, and without
            // `zabrano_km2` a conquest would be stored without its losses and
            // land - for good, as no longer unread; without `uspech` a failed
            // attack would pass for a successful one. So to such a worker only
            // the other attacks go, and estimated hodnost does not.
            let records = store.records;
            let stale = '';
            const health = await syncCall('health', 'GET').catch(() => ({}));
            const cols = Array.isArray(health.sloupce) ? health.sloupce : [];
            if (!['druh', 'hodnost_utocnik_jiste', 'zabrano_km2', 'uspech'].every(c => cols.includes(c))) {
                records = store.attacks().filter(r => r.typ !== 'dobyvacny').map(r => {
                    const c = Object.assign({}, r);
                    ['utocnik', 'obrance'].forEach(side => {
                        if (c[`hodnost_${side}_jiste`] === 0) c[`hodnost_${side}`] = null;
                    });
                    return c;
                });
                stale = ' Worker je starší verze: obrany, dobyvačné útoky a odhadnutá hodnost se nenahrály'
                    + ' — nasaďte nový worker/wgbonus-worker.js a nahrajte znovu.';
            } else if (!cols.includes('sesvacenost_obrance')
                && store.records.some(r => r.sesvacenost_obrance != null || r.sesvacenost_utocnik != null)) {
                // Not a loss of anything else: the worker just drops these fields.
                stale = ' Sesvačenost tento worker neukládá — nasaďte nový worker/wgbonus-worker.js a nahrajte znovu.';
            } else if (!cols.includes('xp_utocnik') && store.records.some(r => r.xp_utocnik != null)) {
                // Not a loss of anything else: the worker just drops these fields.
                stale = ' Zkušenosti útočníka před útokem (xp_utocnik) tento worker neukládá — nasaďte nový'
                    + ' worker/wgbonus-worker.js a nahrajte znovu.';
            }
            const atk = await postChunked('attacks', records, cols);
            let konfNote = '';
            if (konfliktRows.length) {
                try {
                    const k = await postChunked('konflikty', konfliktRows);
                    konfNote = `, konfliktů nových ${k.added}`;
                } catch (e) { konfNote = `, konflikty se nepodařilo nahrát (${e.message})`; }
            }
            if ((settings.valky || []).length) {
                try {
                    const v = await postChunked('valky', settings.valky.map(w => ({
                        id: `${w.ali}|${w.proti}|${w.od}`, cas: w.od, ali: w.ali, proti: w.proti, od: w.od, konec: w.do || null })));
                    if (v.added) konfNote += `, válek nových ${v.added}`;
                } catch (e) {
                    konfNote += /Neznámá kolekce/.test(e.message)
                        ? ', války worker ještě nezná — nasaďte nový worker/wgbonus-worker.js'
                        : `, války se nepodařilo nahrát (${e.message})`;
                }
            }
            ui.syncInfo.textContent =
                `Nahráno: nových ${atk.added}`
                + (atk.duplicates ? `, ${atk.duplicates} už tam bylo` : '')
                + (atk.doplneno ? `, u ${atk.doplneno} doplněno, co chybělo (prestiž, hodnost…)` : '')
                + `, celkem nahoře ${atk.total}` + konfNote + '.' + stale;
        } catch (err) {
            ui.syncInfo.textContent = 'Nahrání selhalo: ' + err.message;
        }
    }

    /* ------------------------------------------------ collector bookmarklet */

    // bookmarklet/bookmarklet.txt, as built by bookmarklet/build.js. The link
    // on the page is that, with this browser's worker address baked in, so the
    // collector can skip attacks the shared store already has.
    let sbiracSource = null;
    const SBIRAC_EMPTY = "WORKER%20%3D%20''";

    function sbiracUrl() {
        if (!sbiracSource) return null;
        const url = syncBase().replace(/['"\\\s]/g, '');
        return url && sbiracSource.includes(SBIRAC_EMPTY)
            ? sbiracSource.replace(SBIRAC_EMPTY, "WORKER%20%3D%20'" + encodeURIComponent(url) + "'")
            : sbiracSource;
    }

    function renderSbirac() {
        if (!ui.sbiracLink) return;
        const href = sbiracUrl();
        if (!href) {
            ui.sbiracInfo.textContent = ' Záložku se nepodařilo načíst (stránka otevřená ze souboru?).';
            return;
        }
        ui.sbiracLink.href = href;
        // The version the bookmark carries; the collector prints the same one
        // on its first line, so an old bookmark shows itself.
        let verze = '';
        try { verze = (decodeURIComponent(sbiracSource).match(/VERZE\s*=\s*'([^']+)'/) || [])[1] || ''; } catch (e) { /* not decodable */ }
        ui.sbiracInfo.textContent = (verze ? ' Verze ' + verze + '.' : '') + (syncBase()
            ? ' Adresa workeru je v ní, takže útoky už uložené přeskočí.'
            : ' Zatím bez adresy workeru — vyplňte ji dole v „Sdílené úložiště“ a záložku si vezměte znovu, pak bude přeskakovat už uložené útoky.');
    }

    async function loadSbirac() {
        try {
            const res = await fetch('bookmarklet/bookmarklet.txt', { cache: 'no-store' });
            if (res.ok) sbiracSource = (await res.text()).trim();
        } catch (e) { /* offline, or opened from file:// */ }
        renderSbirac();
    }

    function readSettings() {
        settings = {
            // The wars read from a paste stay; only the inputs are read here.
            valky: settings.valky || [],
            prestizUtocnik: parseFloat(ui.prestizU.value) || 0,
            prestizObrance: parseFloat(ui.prestizO.value) || 0,
            hodnostUtocnik: parseFloat(ui.hodnostU.value) || 0,
            hodnostObrance: parseFloat(ui.hodnostO.value) || 0,
            mozek: mozekSetting(ui.mozek.value.trim()),
            bezValky: bezValkySetting(ui.bezValky.value.trim()),
        };
        writeLocal();
        renderAll();
    }

    let editingEq = null;   // index being edited, or null when adding

    function addEquation(ev) {
        ev.preventDefault();
        const expression = ui.eqInput.value.trim();
        if (!expression) return;
        try { Engine.compile(expression); }
        catch (err) { ui.eqError.textContent = 'Chyba ve vzorci: ' + err.message; return; }
        ui.eqError.textContent = '';

        const entry = { expression, typ: ui.eqType.value };
        if (editingEq !== null && equations[editingEq]) equations[editingEq] = entry;
        else equations.push(entry);

        editingEq = null;
        ui.eqInput.value = '';
        ui.eqSubmit.textContent = 'Přidat rovnici';
        ui.eqCancel.style.display = 'none';
        writeLocal();
        renderAll();
    }

    function beginEditEquation(i) {
        const eq = equations[i];
        if (!eq) return;
        editingEq = i;
        ui.eqInput.value = eq.expression;
        ui.eqType.value = eq.typ;
        ui.eqSubmit.textContent = 'Uložit změnu';
        ui.eqCancel.style.display = '';
        ui.eqInput.focus();
    }

    /* ----------------------------------------------------------------- build */

    function buildUI() {
        const host = document.getElementById('attackLog');
        if (!host) return false;

        host.innerHTML = `
            <h2>Útoky — sběr dat a hledání vzorce pro zkušenosti</h2>

            <div class="formula-cols">
                <div class="formula-col formula-col-wide">
                    <h3>Vložit z herního logu</h3>
                    <div class="formula-hint sbirac">
                        <strong>Sběrač ze hry:</strong> přetáhněte
                        <a id="sbiracLink" href="#" class="sbirac-link">wg sběrač</a>
                        na lištu záložek. Pak na kterékoli stránce
                        <code>gold.webgame.cz</code> klikněte na záložku a vyberte jednoho spojence
                        (na vyzkoušení) nebo všechny — projde jejich alianční archiv za 72 h, konflikty a žebříček (kvůli hodnosti) a výsledek dá do schránky.
                        Stránky načítá tempem čtenáře (5–10 s každá), takže to trvá pár minut;
                        ten panel nechte otevřený. Sem pak stačí vložit (Ctrl+V) a „Načíst útoky“.
                        <button type="button" class="submit" id="sbiracCopy">Zkopírovat adresu záložky</button>
                        <span id="sbiracInfo"></span>
                    </div>
                    <textarea id="attackPaste" class="formula-input attack-paste" rows="6"
                        placeholder="Vložte cokoli ze hry — výpis útoků, Konflikty, nebo obojí najednou. Funguje i vložený HTML zdroj."></textarea>
                    <button type="button" class="submit" id="attackAdd">Načíst útoky</button>
                    <div id="attackPasteInfo" class="formula-hint"></div>

                    <h3>Prestiž z Konfliktů</h3>
                    <textarea id="konfliktPaste" class="formula-input attack-paste" rows="5"
                        placeholder="Vložte výpis z menu Konflikty — doplní prestiž útočníka i obránce k už načteným útokům podle času a cíle…"></textarea>
                    <button type="button" class="submit" id="konfliktAdd">Doplnit prestiž</button>
                    <div id="konfliktInfo" class="formula-hint"></div>
                </div>

                <div class="formula-col">
                    <h3>Kontext (log je neobsahuje)</h3>
                    <table class="vis_tbl">
                        <tr><td class="rname l"><label for="prestizU">Prestiž útočníka</label></td>
                            <td class="rdata r"><input id="prestizU" type="number" class="formula-input"></td></tr>
                        <tr><td class="rname l"><label for="prestizO">Prestiž obránce</label></td>
                            <td class="rdata r"><input id="prestizO" type="number" class="formula-input"></td></tr>
                        <tr><td class="rname l"><label for="hodnostU">Hodnost útočníka</label></td>
                            <td class="rdata r"><input id="hodnostU" type="number" class="formula-input"></td></tr>
                        <tr><td class="rname l"><label for="hodnostO">Hodnost obránce</label></td>
                            <td class="rdata r"><input id="hodnostO" type="number" class="formula-input"></td></tr>
                        <tr><td class="rname l"><label for="mozek">Tajemství mozku</label></td>
                            <td class="rdata r"><input id="mozek" type="text" class="formula-input"
                                placeholder="${MOZEK_EJZ}"></td></tr>
                        <tr><td class="rname l"><label for="bezValky">Bez války</label></td>
                            <td class="rdata r"><input id="bezValky" type="text" class="formula-input"
                                placeholder="${BEZ_VALKY}"></td></tr>
                    </table>
                    <p class="formula-hint">
                        Prestiž a hodnost platí pro záznamy, které vlastní nemají.
                        Tajemství mozku: čísla zemí útočníků s tímto pokrokem (+25 % zkušeností),
                        u nově vyzkoumaného s „od datum čas“, s „do datum“ do konce věku (čísla zemí
                        se každý věk mění, jedno číslo tak může být v seznamu víckrát)
                        — ve vzorci proměnná <code>mozek</code> (1,25 / 1).
                        Poznáte ho podle týlu: nejmenší zisk je 150, s pokrokem 188.
                        Prázdné pole = známý stav EJZ, „-“ = nikdo.
                        Bez války: aliance, se kterými naše strana válku neměla (např. „CUL od 20.11.2026“,
                        „od“/„do“ jako u mozku) — útok na ně má třetinové zkušenosti (<code>valka_xp</code> 1/3),
                        pokud válku s nimi neznáme. Známá válka má vždy přednost. Prázdné pole = výchozí seznam, „-“ = žádné.
                    </p>
                </div>
            </div>

            <h3>Sdílené úložiště</h3>
            <div class="sync-panel">
                <div class="formula-field">
                    <label for="syncUrl">Adresa</label>
                    <input type="text" id="syncUrl" class="formula-input"
                           placeholder="https://wgbonus.vas-ucet.workers.dev">
                </div>
                <div class="formula-field">
                    <label for="syncSecret">Heslo</label>
                    <input type="password" id="syncSecret" class="formula-input"
                           placeholder="sdílené heslo pro zápis">
                </div>
                <button type="button" class="submit" id="syncTest">Otestovat spojení</button>
                <button type="button" class="submit" id="syncPull">Stáhnout sdílené</button>
                <button type="button" class="submit" id="syncPush">Nahrát moje</button>
                <div id="syncInfo" class="formula-hint"></div>
                <div class="formula-hint">
                    Adresa i heslo zůstávají jen ve vašem prohlížeči — neukládají se
                    do souboru ani do repozitáře. Nastavení workeru viz
                    <code>worker/README.md</code>.
                </div>
            </div>

            ${VZOREC_HTML}
            <h3>Graf</h3>
            <div class="plot-controls">
                <label for="plotSide">Zkušenosti:</label>
                <select id="plotSide" class="formula-input">
                    <option value="utok">z našich útoků</option>
                    <option value="obrana">z našich obran</option>
                </select>
                <label for="plotType">Typ útoku:</label>
                <select id="plotType" class="formula-input"></select>
                <label for="plotAttacker">Útočník:</label>
                <select id="plotAttacker" class="formula-input"></select>
                <label for="plotTarget">Cíl:</label>
                <select id="plotTarget" class="formula-input"></select>
                <label class="plot-check"><input type="checkbox" id="plotByTime"> Dávky, odstín = čas</label>
                <label class="plot-check"><input type="checkbox" id="plotFit" checked> Proložit přímku</label>
                <label class="plot-check" title="Útoky bez vlastní prestiže a hodnosti zůstanou v tabulce, ale do grafu a fitů se nepočítají. Stejně tak útoky s odhadnutou hodností, u kterých by hodnost o jednu výš nebo níž změnila postih za hodnost.">
                    <input type="checkbox" id="plotOwnOnly" checked> Jen s prestiží a hodností</label>
            </div>
            <div class="plot-controls" title="Prázdné = automaticky. Útoky mimo rozsah se nezobrazí a nepočítají do proložených přímek.">
                <label>Osa X od</label><input type="text" id="plotX0" class="formula-input plot-range" inputmode="decimal">
                <label>do</label><input type="text" id="plotX1" class="formula-input plot-range" inputmode="decimal">
                <label>Osa Y (xp) od</label><input type="text" id="plotY0" class="formula-input plot-range" inputmode="decimal">
                <label>do</label><input type="text" id="plotY1" class="formula-input plot-range" inputmode="decimal">
                <button type="button" class="submit" id="plotRangeReset">Celý rozsah</button>
            </div>
            <div class="plot-controls" title="Jen útoky z tohoto období. Prázdné = bez omezení. „Posledních…“ se počítá od nejnovějšího útoku v datech.">
                <label for="plotPeriod">Období:</label>
                <select id="plotPeriod" class="formula-input">
                    <option value="">všechna data</option>
                    <option value="age:new">tento věk (od 14. 11.)</option>
                    <option value="age:last">minulý věk (30. 9. – 13. 11.)</option>
                    <option value="last:1">posledních 24 h</option>
                    <option value="last:3">poslední 3 dny</option>
                    <option value="last:7">posledních 7 dní</option>
                    <option value="custom">vlastní</option>
                </select>
                <label for="plotFrom">od</label><input type="datetime-local" id="plotFrom" class="formula-input plot-date">
                <label for="plotTo">do</label><input type="datetime-local" id="plotTo" class="formula-input plot-date">
            </div>
            <div class="plot-controls">
                <label for="plotX">Osa X:</label>
                <input type="text" id="plotX" class="formula-input formula-expr-input plot-x"
                       list="attackVars" value="defense_prestiz + 0.266 * attack_prestiz" spellcheck="false"
                       placeholder="výraz nad hodnotami níže">
                <select id="plotInsert" class="formula-input"></select>
                <select id="plotPreset" class="formula-input"></select>
            </div>
            <div id="plotError" class="formula-error"></div>
            <div class="formula-hint">
                Osa Y je vždy získané xp. Osa X je libovolný výraz nad hodnotami níže.
                Přerušovaná čára = rovnice.
            </div>
            <div id="attackPlot"></div>
            <datalist id="attackVars">
                ${VARIABLES.map(v => `<option value="${v[0]}">${v[1] || ''}</option>`).join('')}
            </datalist>
            <details class="formula-help">
                <summary>Dostupné hodnoty</summary>
                <p>${VARIABLES.map(v => `<code>${v[0]}</code>`).join(', ')}</p>
            </details>

            <h3>Rovnice pro zkušenosti</h3>
            <form id="eqForm" autocomplete="off" class="eq-form">
                <select id="eqType" class="formula-input"></select>
                <input type="text" id="eqInput" class="formula-input formula-expr-input"
                       list="attackVars" spellcheck="false"
                       placeholder="např. defense_all * 0.8 + defense_zakladny * 20">
                <button type="submit" class="submit" id="eqSubmit">Přidat rovnici</button>
                <button type="button" class="submit" id="eqCancel" style="display:none">Zrušit</button>
            </form>
            <div id="eqError" class="formula-error"></div>
            <div id="eqList"></div>

            <details class="formula-help">
                <summary>Dostupné proměnné</summary>
                ${VARIABLES.map(v => `<p><code>${v[0]}</code> — ${v[1]}</p>`).join('')}
                <p>Rovnice se porovnává s <code>xp</code>: R² = 1 znamená přesnou shodu.</p>
            </details>

            <h3>Načtené útoky</h3>
            <div class="plot-controls">
                <label for="typeFilter">Filtr:</label>
                <select id="typeFilter" class="formula-input"></select>
                <span id="attackCount" class="formula-hint"></span>
            </div>
            <div class="attack-table-wrap">
                <table class="vis_tbl attack-table">
                    <thead><tr>
                        <th>Čas</th><th>Typ</th><th>Cíl</th>
                        <th>Vojáci</th><th>Tanky</th><th>Stíhačky</th>
                        <th>Bunkry</th><th>Mechové</th><th>Naše ztráty</th><th>XP</th><th></th>
                    </tr></thead>
                    <tbody id="attackTableBody"></tbody>
                </table>
            </div>

            <div class="formula-persist">
                <button type="button" class="submit" id="attackDelSelected">Smazat vybrané</button>
                <button type="button" class="submit" id="attackSave">Uložit útoky</button>
                <label class="submit formula-file-label">
                    Načíst soubor<input type="file" id="attackImport" accept="application/json,.json" hidden>
                </label>
                <div id="attackSaveInfo" class="formula-hint"></div>
            </div>
        `;

        ui = {
            paste: document.getElementById('attackPaste'),
            pasteInfo: document.getElementById('attackPasteInfo'),
            konfliktPaste: document.getElementById('konfliktPaste'),
            syncUrl: document.getElementById('syncUrl'),
            syncSecret: document.getElementById('syncSecret'),
            syncInfo: document.getElementById('syncInfo'),
            konfliktInfo: document.getElementById('konfliktInfo'),
            prestizU: document.getElementById('prestizU'),
            prestizO: document.getElementById('prestizO'),
            hodnostU: document.getElementById('hodnostU'),
            hodnostO: document.getElementById('hodnostO'),
            mozek: document.getElementById('mozek'),
            bezValky: document.getElementById('bezValky'),
            plotX: document.getElementById('plotX'),
            plotType: document.getElementById('plotType'),
            plotTarget: document.getElementById('plotTarget'),
            plotSide: document.getElementById('plotSide'),
            plotPeriod: document.getElementById('plotPeriod'),
            plotFrom: document.getElementById('plotFrom'),
            plotTo: document.getElementById('plotTo'),
            plotAttacker: document.getElementById('plotAttacker'),
            sbiracLink: document.getElementById('sbiracLink'),
            sbiracCopy: document.getElementById('sbiracCopy'),
            sbiracInfo: document.getElementById('sbiracInfo'),
            plotByTime: document.getElementById('plotByTime'),
            plotFit: document.getElementById('plotFit'),
            plotOwnOnly: document.getElementById('plotOwnOnly'),
            plotX0: document.getElementById('plotX0'),
            plotX1: document.getElementById('plotX1'),
            plotY0: document.getElementById('plotY0'),
            plotY1: document.getElementById('plotY1'),
            plotInsert: document.getElementById('plotInsert'),
            plotPreset: document.getElementById('plotPreset'),
            plotError: document.getElementById('plotError'),
            eqSubmit: document.getElementById('eqSubmit'),
            eqCancel: document.getElementById('eqCancel'),
            plot: document.getElementById('attackPlot'),
            eqForm: document.getElementById('eqForm'),
            eqType: document.getElementById('eqType'),
            eqInput: document.getElementById('eqInput'),
            eqError: document.getElementById('eqError'),
            eqList: document.getElementById('eqList'),
            typeFilter: document.getElementById('typeFilter'),
            tableBody: document.getElementById('attackTableBody'),
            delSelected: document.getElementById('attackDelSelected'),
            count: document.getElementById('attackCount'),
            saveInfo: document.getElementById('attackSaveInfo'),
        };

        document.getElementById('attackAdd').addEventListener('click', onPaste);
        document.getElementById('attackSave').addEventListener('click', save);
        ui.delSelected.addEventListener('click', () => {
            const ids = [...ui.tableBody.querySelectorAll('input[data-del]:checked')]
                .map(c => c.dataset.del);
            if (!ids.length) return;
            if (!window.confirm(`Smazat ${ids.length} vybraných útoků?`)) return;
            ids.forEach(id => store.remove(id));
            writeLocal();
            renderAll();
        });
        document.getElementById('attackImport').addEventListener('change', ev => {
            const file = ev.target.files && ev.target.files[0];
            if (!file) return;
            const r = new FileReader();
            r.onload = () => {
                try {
                    const n = loadFrom(JSON.parse(r.result));
                    syncSettingsInputs(); writeLocal(); renderAll();
                    ui.saveInfo.textContent = `Načteno ${n} útoků z ${file.name}.`;
                } catch (err) { ui.saveInfo.textContent = 'Nepodařilo se načíst: ' + err.message; }
            };
            r.readAsText(file); ev.target.value = '';
        });

        ['prestizU', 'prestizO', 'hodnostU', 'hodnostO', 'mozek', 'bezValky']
            .forEach(k => ui[k].addEventListener('input', readSettings));
        document.getElementById('konfliktAdd').addEventListener('click', onKonflikty);
        document.getElementById('syncTest').addEventListener('click', async () => {
            const base = syncBase();
            if (!base) { ui.syncInfo.textContent = 'Vyplňte adresu.'; return; }
            ui.syncInfo.textContent = 'Testuji…';
            try {
                const res = await fetch(`${base}/health`);
                const txt = await res.text();
                let j = null; try { j = JSON.parse(txt); } catch (e) { /* not json */ }
                if (j && j.ok) {
                    ui.syncInfo.textContent = `Worker odpovídá: útoků ${j.attacks}, konfliktů ${j.konflikty}.`
                        + (readSync().secret ? '' : ' Heslo zatím nevyplněno — zápis nepůjde.');
                } else if (j && j.error) {
                    ui.syncInfo.textContent = `Worker běží, ale hlásí: ${j.error}`;
                } else {
                    ui.syncInfo.textContent = `HTTP ${res.status} na ${base}/health, odpověď není JSON `
                        + `(prvních 80 znaků: ${txt.slice(0, 80).replace(/\s+/g, ' ')})`
                        + notWorker(base, res.status);
                }
            } catch (err) {
                ui.syncInfo.textContent = 'Spojení selhalo: ' + err.message
                    + ' — zkontrolujte adresu, nebo blokuje CORS.';
            }
        });
        document.getElementById('syncPull').addEventListener('click', pullShared);
        document.getElementById('syncPush').addEventListener('click', pushShared);
        const saveSync = () => {
            // Store the tidied address and show it, so what is used is what is seen.
            const url = normaliseBase(ui.syncUrl.value);
            ui.syncUrl.value = url;
            writeSync({ url, secret: ui.syncSecret.value });
            renderSbirac();
        };
        ui.syncUrl.addEventListener('change', saveSync);
        ui.syncSecret.addEventListener('change', saveSync);
        {
            const cfg = readSync();
            ui.syncUrl.value = normaliseBase(cfg.url);
            ui.syncSecret.value = cfg.secret || '';
        }

        // It runs on the game's pages, not here - clicking it here would only
        // show its "run this on gold.webgame.cz" warning.
        ui.sbiracLink.addEventListener('click', ev => {
            ev.preventDefault();
            ui.sbiracInfo.textContent = ' Tady se neklikne — přetáhněte ho myší na lištu záložek.';
        });
        ui.sbiracCopy.addEventListener('click', async () => {
            const href = sbiracUrl();
            if (!href) return;
            try {
                await navigator.clipboard.writeText(href);
                ui.sbiracInfo.textContent = ' Zkopírováno. Novou záložku (Ctrl+D → Upravit), adresu nahraďte tímto.';
            } catch (e) {
                ui.sbiracInfo.textContent = ' Schránka nedostupná — klikněte pravým na odkaz a „Kopírovat adresu odkazu“.';
            }
        });
        loadSbirac();
        ui.plotX.addEventListener('input', renderPlot);
        ui.plotType.addEventListener('change', () => { renderTargetOptions(); renderAttackerOptions(); renderPlot(); });
        ui.plotTarget.addEventListener('change', renderPlot);
        ui.plotSide.addEventListener('change', () => { renderTypeOptions(); renderTargetOptions(); renderAttackerOptions(); renderPlot(); });
        ui.plotAttacker.addEventListener('change', renderPlot);
        ui.plotByTime.addEventListener('change', renderPlot);
        ui.plotFit.addEventListener('change', renderPlot);
        ['plotX0', 'plotX1', 'plotY0', 'plotY1'].forEach(k => ui[k].addEventListener('input', renderPlot));
        // Period presets fill the two dates; typing a date makes it "vlastní".
        // Ages: country numbers start over with each one (see MOZEK_EJZ).
        const AGES = { last: ['2026-09-30T00:00', '2026-11-13T23:59'], new: ['2026-11-14T00:00', ''] };
        ui.plotPeriod.addEventListener('change', () => {
            const v = ui.plotPeriod.value;
            if (v === 'custom') return;
            let from = '', to = '';
            if (v.startsWith('age:')) [from, to] = AGES[v.slice(4)];
            if (v.startsWith('last:')) {
                const newest = store.records.filter(A.isAttack).map(r => String(r.cas || '')).sort().pop();
                if (newest) {
                    const t = new Date(newest.replace(' ', 'T'));
                    t.setDate(t.getDate() - Number(v.slice(5)));
                    const p = n => String(n).padStart(2, '0');
                    from = `${t.getFullYear()}-${p(t.getMonth() + 1)}-${p(t.getDate())}T${p(t.getHours())}:${p(t.getMinutes())}`;
                }
            }
            ui.plotFrom.value = from;
            ui.plotTo.value = to;
            renderPlot();
        });
        ['plotFrom', 'plotTo'].forEach(k => ui[k].addEventListener('input', () => {
            ui.plotPeriod.value = ui.plotFrom.value || ui.plotTo.value ? 'custom' : '';
            renderPlot();
        }));
        document.getElementById('plotRangeReset').addEventListener('click', () => {
            ['plotX0', 'plotX1', 'plotY0', 'plotY1'].forEach(k => { ui[k].value = ''; });
            renderPlot();
        });
        try { if (localStorage.getItem(OWN_KEY) === '0') ui.plotOwnOnly.checked = false; } catch (e) { /* blocked */ }
        ui.plotOwnOnly.addEventListener('change', () => {
            try { localStorage.setItem(OWN_KEY, ui.plotOwnOnly.checked ? '1' : '0'); } catch (e) { /* blocked */ }
            renderAll();
        });

        // insert a variable at the cursor rather than making you type it
        ui.plotInsert.innerHTML = '<option value="">vložit proměnnou…</option>'
            + VARIABLES.map(v => `<option value="${v[0]}">${v[0]} — ${v[1] || ''}</option>`).join('');
        ui.plotInsert.addEventListener('change', () => {
            const t = ui.plotInsert.value;
            if (!t) return;
            const el = ui.plotX, a = el.selectionStart, b = el.selectionEnd;
            el.value = el.value.slice(0, a) + t + el.value.slice(b);
            el.setSelectionRange(a + t.length, a + t.length);
            ui.plotInsert.value = '';
            el.focus();
            renderPlot();
        });

        const HF = '(1 + clamp(sign(hodnost_obrance - hodnost_utocnik) * max(0, '
                 + 'abs(hodnost_obrance - hodnost_utocnik) - 1) * 5, -20, 20) / 100)';
        // The defender's lost prestiž, pd^0.65 / pa, only k fitted (2026-10-07, analyza/vzorce.js).
        const HOD = '(1 + hodnost_bonus / 100)';
        // The manual's hodnost rule as a penalty only (no bonus against a higher rank).
        const HPEN = '(1 + min(0, hodnost_bonus) / 100)';
        // The user's reading, (lead - 1) x 5 % (attacks.js rankPenalty): the presets
        // use it since 26.11 - noční at a lead of 2-3 sit flat under it and ~5 %
        // high under the literal rule; týl, partisan and nálet have too few
        // rounds at a lead to tell (rank-rule-per-type workflow, 2026-11-26).
        const HPOS = '(1 + hodnost_postih / 100)';
        // Prestiž of both countries in millions: (pd/1M)^0.65 / (pa/1M).
        const PMIL = 'pow(prestiz_obrance / 1000000, 0.65) / (prestiz_utocnik / 1000000)';
        // The prestiž comparison (2026-11-24): one smooth function of r = pd/pa,
        // the same for smaller and bigger targets, times a weak size term:
        //   exp(0.8 ln r - 1/2 ln^2 r) * (pa/1M)^(-1/3)
        // XP rises with r and flattens, peaking near r = 2.2 (data reach 2.34).
        // On 775 attacks with exact ranks (new age, early last age, .ghost) the
        // power law pd^0.65/pa left 0.91 for smaller targets and 0.90 above
        // r = 2; this leaves 0.97-1.02 in every r bin, spread 4.2 % (4.5 %),
        // within rounds 4.0 %. It replaces the morning's min(1, r)^(1/4) patch.
        const PPOMER = 'exp(0.8 * ln(prestiz_obrance / prestiz_utocnik) - 0.5 * pow(ln(prestiz_obrance / prestiz_utocnik), 2))'
                     + ' * pow(prestiz_utocnik / 1000000, -1 / 3)';
        // A failed attack gives a quarter (2026-11-25, checked by two independent
        // skeptics): failed noční 0.996 (13 attacks, early/new/ghost), týl off
        // the floor 1.003 (4), nálet 0.986 (2); thin for the other types.
        const NEUSPECH = '(uspech + (1 - uspech) / 4)';
        // Defender side: ratio enemy / us, flatter (0.6), our prestiž^-0.3.
        const POBRANA = 'exp(0.6 * ln(prestiz_utocnik / prestiz_obrance) - 0.5 * pow(ln(prestiz_utocnik / prestiz_obrance), 2))'
                      + ' * pow(prestiz_obrance / 1000000, -0.3)';
        // The losses (since 2.12. in every preset): the defender's lost prestiž
        // counts in full up to 2.5x our own and a quarter beyond, ours a third.
        // It only ever bites in lopsided noční (killing 2.5-4x what they lost:
        // 0.86-0.94 -> 0.99-1.00) and was never worse out of sample (new age
        // >5 % off 189 -> 181, early last age 181 -> 163).
        const ZTRATY = '(strop(defense_prestiz, 2.5 * attack_prestiz, 0.25) + attack_prestiz / 3)';
        // Past the prestiž line (2.12.): an attacker whose rank XP before the
        // attack was above his prestiž (pod_carou = 1: a sběrač reading, else
        // the moment he reached his rank - applyXpFromRanks) gets 15 % less in
        // every type - after the floor, and not on top of the rank rule: the
        // lower of the two counts. #95's týl floor 159 = 0.85 x 188 at any
        // depth (prestiž/XP 0.56-0.73). With the rank-up estimate (4.12., 442
        // attacks past the line instead of 94) noční and týl fit 15 % for every
        // player (past the line 1.00-1.05 and 0.92-1.02), partisan reads ~10 %
        // (1.03-1.08) and nálet only ~4 %: 1.137 (#83 last age, 16), 1.145
        // (#36, 8), 1.134 (#95, 37), with #65's 6 small raids 0.95 - and in the
        // same round as noční and týl (#95 on #152 3.12., #36 on #82 25.11.).
        // 5 % for nálet puts 73 % within 5 % instead of 70 % (nálet 17 -> 53 %).
        // The user left it to the data (4.12.): nálet 5 %, the rest 15 %;
        // partisan at 10 % was worse overall, so it stays.
        const CARA = cut => `min(1, (1 - ${cut} * pod_carou) / ${HPOS})`;
        const PRES = (x, y) => `pow(prestiz_obrance / 100000, ${x}) / pow(prestiz_utocnik / 100000, ${y})`;
        // Pieces of the log-ratio presets below.
        const WAR2 = '(1 + valka_prvni_hodina / 10)';
        const PR2 = 'pow(prestiz_obrance, 0.75) / prestiz_utocnik * exp(-pow(ln(prestiz_obrance / prestiz_utocnik), 2) / 4)';
        const HL2 = '(1 - (hodnost_utocnik >= 5) * min(20, max(0, (hodnost_utocnik - hodnost_obrance - 1) * 5)) / 100)';
        const RK2 = 'pow(0.96, hodnost_utocnik)';
        const PRESETS = [
            // One shape for every tactical attack (2026-11-14, 1 370 attacks):
            //   c * valka_xp * (their lost prestiž + ours / 3) * (pd/1M)^0.65 / (pa/1M)
            // with c = 0.24 noční, 0.30 týl and partisan, 0.36 nálet - the same
            // pd^0.65 / pa as before, written per million so the constants are
            // round (0.30 is the old 37.2 within 1.5 %). Our losses count a third
            // of their prestiž in every type (free fits: týl 0.33, noční 0.32,
            // partisan 0.28-0.37, nálet 0.37-0.42); agents stay 15 (free 15.2).
            // valka_xp halves a just-declared war. strop() is the 18 000 cap,
            // hodnost the manual's rule as a penalty only - since 26.11 in the user's
            // reading, (lead - 1) x 5 % (HPOS). Attackers whose
            // country is intact (early EJZ, .ghost, #118) sit at 1.00-1.02 in all
            // four types, 2.7-4.5 % within rounds and 4-6 % between them.
            // A penalty by the attacker's own rank (-10 % at 12, -20 % from 13)
            // was tried on 14.11. and taken out again: it lifts the late EJZ
            // median from 0.8 to 0.95 but inside one attacker the level does not
            // follow his rank (#83: 0.82, 0.84, 0.88, 0.79 at ranks 13-16), and
            // the late spread only goes 19.2 -> 17.6 %. A free level per attacker
            // and day gives 10.1 %: the level belongs to the attacker on that day.
            // 2.12.: + the 2.5x loss bend (ZTRATY) and the prestiž line (CARA).
            // 9.12.: noční past the line cut the same again past 2x XP/prestiž (x0.875 per line: 0.875 past 1x,
            // 0.766 past 2x; two rounds crossing 2x mid-round drop 10-12 % at the same size), and the rank penalty
            // multiplies instead of taking the lower of the two: 536 noční of this age within 5 % 78 -> 89 %.
            // 16.12.: × hodnost_xp (rank 15+: +5 % XP, a game rule, not a fit), beside mozek; defences
            // × hodnost_xp_obrance. Nobody in the store was rank 15+ this age before #95 reached it.
            ['noční tažení (9.12)', `strop(0.25 * valka_xp * ${NEUSPECH} * ${ZTRATY} * ${PPOMER} * ${HPOS} * mozek * hodnost_xp) * pow(0.875, pod_carou + pod_2_carou)`],
            ['noční tažení (4.12)', `strop(0.25 * valka_xp * ${NEUSPECH} * ${ZTRATY} * ${PPOMER} * ${HPOS} * mozek * hodnost_xp) * ${CARA('0.15')}`],
            ['týl (4.12)', `strop(max(150, 0.32 * valka_xp * ${NEUSPECH} * ${ZTRATY} * ${PPOMER} * ${HPOS}) * mozek * hodnost_xp) * ${CARA('0.15')}`],
            ['partyzánský (4.12)', `strop(max(150, 0.32 * valka_xp * ${NEUSPECH} * ${ZTRATY} * ${PPOMER} * ${HPOS}) * mozek * hodnost_xp) * ${CARA('0.15')}`],
            ['taktický nálet (4.12)', `strop(max(150, 0.36 * valka_xp * ${NEUSPECH} * ${ZTRATY} * ${PPOMER} * ${HPOS}) * mozek * hodnost_xp) * ${CARA('0.05')}`],
            ['vniknutí do bunkrů (4.12, předběžné)', `strop(max(150, 0.33 * valka_xp * ${NEUSPECH} * ${ZTRATY} * ${PPOMER} * ${HPOS}) * mozek * hodnost_xp) * ${CARA('0.15')}`],
            // The nálet before the 2.12. corrections, for comparison (one newer and one older per type, plus the power ones).
            ['taktický nálet (26.11)', `strop(max(150, 0.36 * valka_xp * ${NEUSPECH} * (defense_prestiz + attack_prestiz / 3) * ${PPOMER} * ${HPOS}) * mozek * hodnost_xp)`],
            // Our XP as the DEFENDER (2026-11-25; chart "z našich obran"): a mirror
            // of the attacker formula - the enemy's losses count in full and ours
            // a quarter, the ratio is enemy/us with a flatter slope (0.6), the size
            // term is our prestiž^-0.3, and only OUR mozek counts; no rank rule,
            // no first-hour bonus, no cap. 1 682 defences: noční 1.01 (spread 3 %),
            // týl 0.99 (8 %), partisan 0.99 (9 %), nálet with (A + D)/7 1.00 (6 %).
            // A repelled attack gives about 2.5x (provisional, 51 defences).
            ['obrana – noční, týl, partyzáni (25.11, předběžné)', `(obrana_ztraty_nepritele + obrana_nase_ztraty / 4) / 6 * ${POBRANA} * (1 + 1.5 * odrazeno) * mozek_obrance * hodnost_xp_obrance`],
            ['obrana – nálet (25.11, předběžné)', `(obrana_ztraty_nepritele + obrana_nase_ztraty) / 7 * ${POBRANA} * mozek_obrance * hodnost_xp_obrance`],
            ['noční tažení (prestiž, pd^0.65)', `29.7 * (1 + valka_prvni_hodina / 10) * (defense_prestiz + attack_lost) * pow(prestiz_obrance, 0.65) / prestiz_utocnik * ${HOD} * mozek`],
            ['týl (prestiž, pd^0.65)', `max(150, 37.2 * (1 + valka_prvni_hodina / 10) * (defense_prestiz + attack_prestiz / 3) * pow(prestiz_obrance, 0.65) / prestiz_utocnik * ${HOD}) * mozek`],
            ['partyzánský (prestiž, pd^0.65)', `max(150, 45.7 * (1 + valka_prvni_hodina / 10) * (defense_prestiz + 0.2 * attack_prestiz) * pow(prestiz_obrance, 0.65) / prestiz_utocnik * ${HOD}) * mozek`],
            // Log-ratio presets (2026-11-09, round constants only): the prestiž
            // factor is pd^0.75 / pa damped by exp(-ln(pd/pa)^2 / 4), so XP stops
            // rising once the target is ~2-3x our prestiž; +10 % in the first full
            // war hour of a war we declared (the user's rule); a
            // penalty only when the attacker leads (5 % per rank beyond the first,
            // at most 20 %, from rank 5) - a higher-ranked defender gives nothing
            // extra; and 0.96 per attacker rank. Spread per attack 12.8 % against
            // 18 % for the pd^0.65 presets refitted (1013 attacks).
            ['týl (log-poměr, 9.11)', `max(150, 13.5 * ${WAR2} * (defense_prestiz + attack_prestiz / 3) * ${PR2} * ${HL2} * ${RK2}) * mozek`],
            ['partyzánský (log-poměr, 9.11)', `max(150, 16 * ${WAR2} * (defense_prestiz + 0.2 * attack_prestiz) * ${PR2} * ${HL2} * ${RK2}) * mozek`],
            ['ztráty v jednotkách', 'defense_lost + 0.25 * attack_lost'],
            ['ztráty v prestiži', 'defense_prestiz + 0.266 * attack_prestiz'],
            ['+ hodnost', '(defense_prestiz + 0.266 * attack_prestiz) * ' + HF],
            ['+ hodnost + prestiž zemí (týl)',
             '(0.2285 * (defense_prestiz + 0.266 * attack_prestiz) + 3244 * sqrt(prestiz_utocnik * prestiz_obrance) / 1000000) * ' + HF],
            ['jen hodnostní faktor', HF],
            ['všechny zabité jednotky', 'defense_all'],
            ['zničené základny', 'defense_zakladny'],
        ];
        ui.plotPreset.innerHTML = '<option value="">hotové vzorce…</option>'
            + PRESETS.map(([n, e]) => `<option value="${e.replace(/"/g, '&quot;')}">${n}</option>`).join('');
        ui.plotPreset.addEventListener('change', () => {
            if (!ui.plotPreset.value) return;
            ui.plotX.value = ui.plotPreset.value;
            ui.plotPreset.value = '';
            renderPlot();
        });
        ui.eqCancel.addEventListener('click', () => { editingEq = null; ui.eqInput.value = '';
            ui.eqSubmit.textContent = 'Přidat rovnici'; ui.eqCancel.style.display = 'none'; });
        ui.typeFilter.addEventListener('change', renderTable);
        ui.eqForm.addEventListener('submit', addEquation);

        return true;
    }

    function syncSettingsInputs() {
        ui.prestizU.value = settings.prestizUtocnik || '';
        ui.prestizO.value = settings.prestizObrance || '';
        ui.hodnostU.value = settings.hodnostUtocnik || '';
        ui.hodnostO.value = settings.hodnostObrance || '';
        ui.mozek.value = settings.mozek || '';
        ui.bezValky.value = settings.bezValky || '';
    }

    async function init() {
        if (!buildUI()) return;

        try { profile = localStorage.getItem(PROFILE_KEY) || 'default'; } catch (e) { /* blocked */ }

        const fileData = await fetchJSON(dataFile());
        if (fileData) loadFrom(fileData);
        const local = await readLocal();
        if (local && (local.records || []).length >= store.records.length) loadFrom(local);

        // Nothing of your own yet - start from the shipped sample log so the
        // table and plot have something in them. Duplicates are ignored, so
        // this never overwrites or doubles up your own records.
        if (!store.records.length) {
            const seed = await fetchJSON('attacks.seed.json');
            if (seed) {
                store.addMany(seed.records || []);
                writeLocal();
            }
        }

        syncSettingsInputs();
        renderAll();
    }

    window.WGAttackLog = {
        store,
        get settings() { return settings; },
        equations: () => equations.slice(),
        evaluate: evaluateEquation,
        refresh: renderAll,
    };

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
    else init();
})();
