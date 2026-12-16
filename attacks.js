/* attacks.js
 *
 * Parses pasted rows from the in-game attack log, keeps them de-duplicated, and
 * exposes them as records the formula engine can work over.
 *
 * The log is free Czech prose that varies by attack type, so the parser hunts
 * for numbers by the noun that follows them rather than by fixed positions.
 * Anything it cannot read is left null rather than guessed.
 *
 * No DOM here, so it can be unit-tested in Node.
 */
(function (root, factory) {
    const api = factory();
    if (typeof module === 'object' && module.exports) module.exports = api;
    else root.WGAttacks = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    'use strict';

    /* ------------------------------------------------------------ utilities */

    /** "10 251" / "10251" -> 10251 ; anything unreadable -> null */
    function num(text) {
        if (text == null) return null;
        const n = parseInt(String(text).replace(/[\s .]/g, ''), 10);
        return Number.isFinite(n) ? n : null;
    }

    const first = (text, re) => {
        const m = text.match(re);
        return m ? m : null;
    };

    const grab = (text, re, group) => {
        const m = text.match(re);
        return m ? num(m[group === undefined ? 1 : group]) : null;
    };

    /* -------------------------------------------------------- attack types */

    /**
     * Matched against the sentence. Order matters: the first hit wins, so more
     * specific phrases come first.
     */
    const TYPES = [
        // "ho?" required the h, so this matched "nočního tažení" in an attack
        // message but not "Noční tažení" as the Konflikty list writes it.
        { id: 'nocni', label: 'Noční tažení', re: /no[čc]n[ií](?:ho|m)?\s+ta[žz]en[ií]/i },
        // An enemy's raid on us reads "podnikla (částečný) letecký útok na naše
        // strategická vojenská zařízení. Nálety nám zničily …" (2026-10-30:
        // these defences had no type, so konflikty could not pair them).
        { id: 'nalet', label: 'Taktický nálet', re: /taktick\S*\s+n[áa]let|leteck\S*\s+[úu]tok|N[áa]lety\s+n[áa]m/i },
        { id: 'bombardovani', label: 'Bombardování', re: /bombardov[áa]n/i },
        { id: 'partyzansky', label: 'Partyzánský útok', re: /partyz[áa]n/i },
        { id: 'tyl', label: 'Útok na týl', re: /(napadnout\s+t[ýy]l|t[ýy]l\s+nep[řr][áa]telsk|na\s+t[ýy]l|tankov[ée]\s+brig[áa]d)/i },
        { id: 'bunkry', label: 'Vniknutí do bunkrů', re: /vnik(?:nout|nut|l)[\s\S]{0,120}?bunkr/i },
        { id: 'dobyvacny', label: 'Dobyvačný útok', re: /dobyva[čc]n|Obsadili\s+jsme\s+[\d\s]+\s*km|nebyla\s+pora[žz]ena/i },
        { id: 'loupezivy', label: 'Loupeživý útok', re: /loupe[žz]iv/i },
        { id: 'vyhlazovaci', label: 'Vyhlazovací útok', re: /vyhlazovac/i },
    ];

    function detectType(text) {
        for (const t of TYPES) if (t.re.test(text)) return t;
        return null;
    }

    /** Messages where we defended rather than attacked; see parseLine. */
    const DEFENCE = /na[šs]\S*\s+obran|v\s+obran[ěe]|byli\s+jsme\s+povol[áa]n|na\s+n[áa]s\s+(?:podnikl|za[úu]to[čc]il)|za[úu]to[čc]il[ao]?\s+na\s+n[áa]s|nep[řr][áa]telsk[ýy]m\s|na[šs][íi]\s+zem[íi]\b|n[áa][šs]\s+t[ýy]l|bleskov[ýy]\s+[úu]der\s+tankov|odvr[áa]til[aiy]?\s|na[šs]ich\s+bunkr/i;

    /** "10.9.2026 12:12:14" anywhere in a row -> "2026-09-10 12:12:14". */
    function casOf(text) {
        // Date and time may be split across the row.
        const dm = first(text, /(\d{1,2})\.\s*(\d{1,2})\.\s*(\d{4})/);
        const tm = first(text, /(\d{1,2}):(\d{2}):(\d{2})/);
        if (!dm || !tm) return null;
        const pad = x => String(x).padStart(2, '0');
        return `${dm[3]}-${pad(dm[2])}-${pad(dm[1])} ${pad(tm[1])}:${tm[2]}:${tm[3]}`;
    }

    const typeLabel = id => (TYPES.find(t => t.id === id) || {}).label || id;

    /* ------------------------------------------------------------- parsing */

    /**
     * Parse one log line. Returns a record, or null when it carries no
     * recognisable attack (headers, blank lines, unrelated messages).
     */
    function parseLine(line) {
        const text = String(line).replace(/ /g, ' ').trim();
        if (!text) return null;

        // Experience is the one field every attack row has; without it this is
        // not a row we can learn anything from.
        const xp = grab(text, /Z[íi]sk[áa]no\s+([\d\s .]+)\s*zku[šs]enost/i);
        if (xp === null) return null;

        // Defending also earns experience, in messages that are not our
        // attacks. They hit us: "Armáda X(#87) prolomila naši obranu …", "Země
        // X(#87) na nás podnikla partyzánský útok …", "Nepřátelským mechům
        // X(#49) se podařilo během nočního tažení naší zemí …", "Tankové
        // brigádě X(#49) se podařilo … napadnout náš týl …"; they tried:
        // "Sebevědomá země X(#38) … Zaútočila na nás dobyvačným útokem, ale
        // nepřemohla nás", "Bleskový úder tankové brigády X(#45) … byl
        // odražen" (ours reads "úder naší tankové brigády"); "Byli jsme povoláni
        // zemí Y(#118) na pomoc v obraně …" (we helped an ally defend); "Pěchotě
        // země X(#99) … se podařilo vniknout do 885 našich bunkrů …" (ours
        // reads "vniknout do N bunkrů země X"). Read as
        // attacks they would store the enemy, or our own ally, as the target.
        // Skipped until defence gets its own parser.
        if (DEFENCE.test(text)) return null;

        const type = detectType(text);
        // A wording we cannot tell the type of is one whose numbers we cannot
        // read either: a conquest ("Úplné vítězství! Obsadili jsme 430 km2 …")
        // came out with our own losses as kills. Leave it out rather than
        // store wrong values; it counts as an unrecognised row.
        if (!type) return null;
        // Our attack beaten off or failed: "Země X nebyla poražena", "…byl
        // tanky X odražen", "Naši vojáci nevnikli…", "…se nepodařilo obejít
        // přesilu…". Probably worth far less experience, so marked.
        const failed = FAILED.test(text);

        const cas = casOf(text);

        // "zemí Ankh-Morpork(#53)[HOLY] - mikrobbb"
        // Anchored on "zem/zemí" so the timestamp column cannot be swallowed;
        // the fallback stops at a tab for logs that word it differently.
        // The alliance tag is optional - a country outside any alliance shows as
        // "dzarov(#108) - dzara" with no [...] at all, and requiring it made the
        // whole target unparseable, losing the id too.
        const TARGET = '\\s*\\(#(\\d+)\\)\\s*(?:\\[([^\\]]*)\\])?\\s*-\\s*(\\S+)';
        // Anchored on the word that introduces the target in each wording, so
        // the rest of the sentence cannot be swallowed into the country name.
        // "…byl tanky X(#96) odražen" is how a beaten-off týl names its target.
        // "Partyzánský útok na X(#79) se zdařil" names it after "útok na".
        // …and a failed noční tažení after "mechů", a failed bunker attack
        // after "odporu".
        const ANCHORS = 'zem[íiěe]?|arm[áa]dy|proti\\s+zemi|byl\\s+tanky|[úu]tok\\s+na|mech[ůu]|odporu';
        const cil = first(text, new RegExp('(?:' + ANCHORS + ')\\s+([^\\t(]{1,60}?)' + TARGET, 'i'))
                 || first(text, new RegExp('([^\\t(]{1,60}?)' + TARGET, 'i'));

        const rec = {
            cas,
            typ: type ? type.id : null,
            typLabel: type ? type.label : null,

            // Copied from the rendered page, the mail icon's caption comes
            // along: "zemí Pošta Ankh-Morpork(#53)".
            cil_zeme: cil ? cil[1].replace(/^(?:(?:Pošta|Útok|Rakety|Rozvědka|Konflikty)\s+)+/, '').trim() : null,
            cil_id: cil ? num(cil[2]) : null,
            cil_aliance: (cil && cil[3]) ? cil[3].trim() : null,
            cil_hrac: cil ? cil[4].trim() : null,

            // What the defender lost.
            zabito_vojaci: grab(text, /([\d\s .]+)\s*(?:nep[řr]ipraven[ýy]ch\s+)?voj[áa]k/i),
            zabito_tanky: grab(text, /([\d\s .]+)\s*tank/i),
            zabito_stihacky: grab(text, /([\d\s .]+)\s*st[íi]ha[čc]ek/i),
            zabito_bunkry: grab(text, /([\d\s .]+)\s*bunkr/i),
            zakladny: grab(text, /([\d\s .]+)\s*vojensk[ýy]ch\s+z[áa]klad/i),

            // Units destroyed on each side, e.g.
            // "Zničeno bylo 6787 útočících a 4387 bránících mechů."
            ztraty_utocnik: grab(text, /([\d\s .]+)\s*[úu]to[čc][íi]c[íi]ch/i),
            ztraty_obrance: grab(text, /([\d\s .]+)\s*br[áa]n[íi]c[íi]ch/i),

            xp,
            raw: text,
        };
        if (failed) rec.uspech = 0;

        // Total enemy units killed, handy as a single regressor.
        const killed = [rec.zabito_vojaci, rec.zabito_tanky, rec.zabito_stihacky, rec.zabito_bunkry]
            .filter(v => v !== null);
        // Each attack type words its losses differently, and the generic rules
        // above read the ATTACKER's losses as if they were the defender's. Fix
        // that per type, so "ztraty_utocnik" always means our dead and
        // "ztraty_obrance" always means theirs.
        if (rec.typ === 'tyl') {
            // "My jsme při tom přišli o 4159 tanků a nepřítel o 1668 tanků."
            rec.ztraty_utocnik = grab(text, /p[řr][ii]šli\s+o\s+([\d\s .]+)\s*tank/i);
            rec.ztraty_obrance = grab(text, /nep[řr][íi]tel\s+o\s+([\d\s .]+)\s*tank/i);
            // Beaten off: "… byl tanky X(#96) odražen. Ztratili jsme při tom
            // 80 tanků a nepřítel 22."
            if (rec.ztraty_utocnik === null) {
                rec.ztraty_utocnik = grab(text, /Ztratili\s+jsme\s+p[řr]i\s+tom\s+([\d\s .]+?)\s*tank/i);
                rec.ztraty_obrance = grab(text, /tank[ůu]\s+a\s+nep[řr][íi]tel\s+([\d\s .]+?)\s*\./i);
            }
            rec.zabito_tanky = rec.ztraty_obrance;
            rec.zabito_vojaci = null;
            rec.zabito_stihacky = null;
            rec.zabito_bunkry = null;
            rec.zakladny = null;
            // "snížit tak její připravenost o 3%"
            rec.pripravenost_pokles = pct(text, /p[řr]ipravenost\s+o\s+([\d.,]+)\s*%/i);
        } else if (rec.typ === 'dobyvacny') {
            // "Úplné vítězství! Obsadili jsme 430 km2 a 209 budov země X(#49) …
            //  Naše ztráty byly 4033 vojáků, 25 tanků, 0 stíhaček, 0 mechů.
            //  Nepřítel ztratil 720 vojáků, 60 tanků, 5 bunkrů a 82 mechů."
            // Our losses come in four units, so each has its own field; theirs
            // fill the usual ones, their mechs ztraty_obrance as in a noční
            // tažení. Land and buildings taken are worth prestiž too.
            const ours = (text.match(/Na[šs]e\s+ztr[áa]ty\s+byly\s+([^.]*)\./i) || [])[1] || '';
            const theirs = (text.match(/Nep[řr][íi]tel\s+ztratil\s+([^.]*)\./i) || [])[1] || '';
            rec.ztraty_vojaci = grab(ours, /([\d\s]+)\s*voj/i);
            rec.ztraty_tanky = grab(ours, /([\d\s]+)\s*tank/i);
            rec.ztraty_stihacky = grab(ours, /([\d\s]+)\s*st[íi]ha[čc]/i);
            rec.ztraty_mechove = grab(ours, /([\d\s]+)\s*mech/i);
            const lost = [rec.ztraty_vojaci, rec.ztraty_tanky, rec.ztraty_stihacky, rec.ztraty_mechove].filter(x => x !== null);
            rec.ztraty_utocnik = lost.length ? lost.reduce((a, b) => a + b, 0) : null;
            rec.zabito_vojaci = grab(theirs, /([\d\s]+)\s*voj/i);
            rec.zabito_tanky = grab(theirs, /([\d\s]+)\s*tank/i);
            rec.zabito_stihacky = grab(theirs, /([\d\s]+)\s*st[íi]ha[čc]/i);
            rec.zabito_bunkry = grab(theirs, /([\d\s]+)\s*bunkr/i);
            rec.ztraty_obrance = grab(theirs, /([\d\s]+)\s*mech/i);
            rec.zakladny = null;
            rec.zabrano_km2 = grab(text, /Obsadili\s+jsme\s+([\d\s]+)\s*km/i);
            rec.zabrano_budovy = grab(text, /km2?\s+a\s+([\d\s]+)\s*budov/i);
        } else if (rec.typ === 'bunkry') {
            // "Naši vojáci nevnikli díky silnému odporu X(#87) do bunkrů.
            //  Zahynulo při tom 1096 našich a 767 nepřátelských vojáků."
            rec.ztraty_utocnik = grab(text, /zahynulo\s+(?:p[řr]i\s+tom\s+)?([\d\s .]+?)\s*na[šs]ich/i);
            rec.ztraty_obrance = grab(text, /a\s+([\d\s .]+?)\s*nep[řr][áa]telsk[ýy]ch\s+voj/i);
            rec.zabito_vojaci = rec.ztraty_obrance;
            rec.zabito_tanky = null;
            rec.zabito_stihacky = null;
            // A successful one: "Naší pěchotě se podařilo vniknout do 10771
            // bunkrů země X … a zneškodnit je. Při tom zahynulo 27011 našich
            // vojáků." - the bunkers are what the defender lost.
            rec.zabito_bunkry = bunkersEntered(text);
            rec.zakladny = null;
        } else if (rec.typ === 'partyzansky') {
            // "Partyzánský útok na X(#79) se zdařil. Připravenost nepřátelské
            //  armády byla snížena o 4% , zabito bylo 2 agentů … Při bojích
            //  zahynulo 7368 našich a 1740 nepřátelských vojáků."
            rec.ztraty_utocnik = grab(text, /zahynulo\s+([\d\s .]+?)\s*na[šs]ich/i);
            rec.ztraty_obrance = grab(text, /a\s+([\d\s .]+?)\s*nep[řr][áa]telsk[ýy]ch\s+voj/i);
            rec.zabito_vojaci = rec.ztraty_obrance;
            rec.zabito_tanky = null;
            rec.zabito_stihacky = null;
            rec.zabito_bunkry = null;
            rec.zakladny = null;
            rec.zabito_agenti = grab(text, /zabito\s+bylo\s+([\d\s .]+?)\s*agent/i);
            rec.pripravenost_pokles = pct(text, /p[řr]ipravenost[^.]{0,40}?sn[íi][žz]ena\s+o\s+([\d.,]+)\s*%/i);
        } else if (rec.typ === 'nalet' || rec.typ === 'bombardovani') {
            // "Bylo zničeno 92 vojenských základen nepřítele, 9741 našich
            //  stíhaček, 4114 nepřátelských stíhaček, 316 bunkrů"
            rec.ztraty_utocnik = grab(text, /([\d\s .]+)\s*na[šs]ich\s+st[íi]ha[čc]ek/i);
            rec.ztraty_obrance = grab(text, /([\d\s .]+)\s*nep[řr][áa]telsk[ýy]ch\s+st[íi]ha[čc]ek/i);
            rec.zabito_stihacky = rec.ztraty_obrance;
            rec.zabito_vojaci = null;
            rec.zabito_tanky = null;
            // "spokojenost v nepřátelské zemi klesá o 1.6%"
            rec.spokojenost_pokles = pct(text, /spokojenost[^.]{0,60}?kles[áa]\s+o\s+([\d.,]+)\s*%/i);
        }

        // Only the defender's dead count towards the body count.
        const killed2 = [rec.zabito_vojaci, rec.zabito_tanky, rec.zabito_stihacky, rec.zabito_bunkry]
            .filter(v => typeof v === 'number');
        rec.zabito_celkem = killed2.length ? killed2.reduce((a, b) => a + b, 0) : null;

        rec.id = signature(rec);
        // Read after the id: records stored before these were read keep their ids.
        fillFailedLoss(rec, text);
        return rec;
    }

    /**
     * Losses in two failure wordings the branches above miss (2026-11-25):
     *  - failed partisan: "Naši vojáci neuspěli … v partyzánském útoku. Zahynulo
     *    při tom 9640 našich a 3277 nepřátelských vojáků" - our dead;
     *  - failed nálet: "… byl neúspěšný. Ztratili jsme při tom 820 stíhaček.
     *    Nepřítel přišel o 0 stíhaček a 48 bunkrů" - our and their fighters.
     * Fills only what is still empty. Returns true when it filled something.
     */
    function fillFailedLoss(rec, text) {
        const t = String(text || rec.raw || '');
        if (!t) return false;
        let done = false;
        if (rec.typ === 'partyzansky' && rec.ztraty_utocnik == null) {
            const ours = grab(t, /zahynulo\s+p[řr]i\s+tom\s+([\d\s .]+?)\s*na[šs]ich/i);
            if (ours !== null) { rec.ztraty_utocnik = ours; done = true; }
        }
        if ((rec.typ === 'nalet' || rec.typ === 'bombardovani') && rec.ztraty_utocnik == null) {
            const ours = grab(t, /ztratili\s+jsme\s+p[řr]i\s+tom\s+([\d\s .]+?)\s*st[íi]ha[čc]ek/i);
            const theirs = grab(t, /nep[řr][íi]tel\s+p[řr]i[šs]el\s+o\s+([\d\s .]+?)\s*st[íi]ha[čc]ek/i);
            if (ours !== null) { rec.ztraty_utocnik = ours; done = true; }
            if (theirs !== null && rec.ztraty_obrance == null) {
                rec.ztraty_obrance = theirs;
                rec.zabito_stihacky = theirs;
                rec.zabito_celkem = theirs + (Number(rec.zabito_bunkry) || 0);
                done = true;
            }
        }
        return done;
    }

    /**
     * Losses in an enemy attack on us (a defence record), read from its text:
     * { ours, theirs } in prestiž (ours = what we lost, theirs = what the enemy
     * lost) and repelled = we beat the attack off. Null when the wording is not
     * one of the known ones (2026-11-25).
     */
    function defenceLosses(rec) {
        const t = String((rec && rec.raw) || '').replace(/\s+/g, ' ');
        const n = v => Number(String(v).replace(/\s/g, '')) || 0;
        let m;
        if ((m = t.match(/na[šs][íi] zem[íi] zlikvidovat ([\d ]+) nep[řr]ipraven[ýy]ch voj[áa]k[ůu], ([\d ]+) tank[ůu] a ([\d ]+) st[íi]ha[čc]ek\. S nimi bylo zni[čc]eno ([\d ]+) vojensk[ýy]ch z[áa]kladen\. Zni[čc]eno bylo ([\d ]+) [úu]to[čc][íi]c[íi]ch a ([\d ]+) br[áa]n[íi]c[íi]ch mech[ůu]/i))) {
            return { ours: n(m[1]) + 5 * n(m[2]) + 3.5 * n(m[3]) + 5 * n(m[4]) + 2.7 * n(m[6]), theirs: 2.7 * n(m[5]), repelled: false };
        }
        if ((m = t.match(/nepoda[řr]ilo obej[íi]t p[řr]esilu na[šs]ich mech[ůu] p[řr]i no[čc]n[íi]m ta[žz]en[íi]\. Zni[čc]eno bylo ([\d ]+) [úu]to[čc][íi]c[íi]ch a ([\d ]+) br[áa]n[íi]c[íi]ch mech[ůu]/i))) {
            return { ours: 2.7 * n(m[2]), theirs: 2.7 * n(m[1]), repelled: true };
        }
        if ((m = t.match(/My jsme p[řr]i tom p[řr]i[šs]li o ([\d ]+) tank[ůu] a nep[řr][íi]tel o ([\d ]+) tank[ůu]/i))) {
            return { ours: 5 * n(m[1]), theirs: 5 * n(m[2]), repelled: false };
        }
        if ((m = t.match(/Bleskov[ýy] [úu]der tankov[ée] brig[áa]dy .*? byl odra[žz]en\. Ztratili jsme p[řr]i tom ([\d ]+) tank[ůu] a nep[řr][íi]tel ([\d ]+)/i))) {
            return { ours: 5 * n(m[1]), theirs: 5 * n(m[2]), repelled: true };
        }
        if ((m = t.match(/zabito bylo ([\d ]+) agent[ůu] a zap[áa]len[íi]m z[áa]sob ropy klesla z[áa]soba energie o ([\d ]+) MWh\. P[řr]i boj[íi]ch zahynulo ([\d ]+) [úu]to[čc][íi]c[íi]ch a ([\d ]+) na[šs]ich voj[áa]k[ůu]/i))) {
            return { ours: n(m[4]) + 15 * n(m[1]) + 0.02 * n(m[2]), theirs: n(m[3]), repelled: false };
        }
        if ((m = t.match(/odvr[áa]tili partyz[áa]nsk[ýy] [úu]tok .*? Zahynulo p[řr]i tom ([\d ]+) na[šs]ich a ([\d ]+) nep[řr][áa]telsk[ýy]ch voj[áa]k[ůu]/i))) {
            return { ours: n(m[1]), theirs: n(m[2]), repelled: true };
        }
        if ((m = t.match(/N[áa]lety n[áa]m zni[čc]ily ([\d ]+) vojensk[ýy]ch z[áa]kladen\. Bylo zni[čc]eno ([\d ]+) na[šs]ich st[íi]ha[čc]ek a ([\d ]+) bunkr[ůu]\. Nep[řr][íi]tel v boj[íi]ch ztratil ([\d ]+) st[íi]ha[čc]ek/i))) {
            return { ours: 5 * n(m[1]) + 3.5 * n(m[2]) + 3.5 * n(m[3]), theirs: 3.5 * n(m[4]), repelled: false };
        }
        return null;
    }

    /** Stored records of those wordings get their losses from the text; ids stay. */
    function fillFailedLosses(records) {
        let n = 0;
        (records || []).forEach(rec => { if (rec && rec.raw && isAttack(rec) && fillFailedLoss(rec, rec.raw)) n++; });
        return n;
    }

    /**
     * Identity of an attack. Two pastes of the same row produce the same
     * signature; two genuinely different attacks do not, because the timestamp
     * is part of it.
     */
    function signature(rec) {
        return [
            rec.cas || '?',
            rec.typ || '?',
            rec.cil_id === null ? '?' : rec.cil_id,
            // Bunker entries were stored before their bunkers were read; leaving
            // the count out keeps their ids, so a re-paste is no duplicate.
            rec.zabito_vojaci, rec.zabito_tanky, rec.zabito_stihacky, rec.typ === 'bunkry' ? null : rec.zabito_bunkry,
            rec.zakladny, rec.ztraty_utocnik, rec.ztraty_obrance, rec.xp,
        ].join('|');
    }

    /**
     * Archive messages with experience that are not our attacks, or not yet
     * readable as one. They are stored too, as their own kind (`druh`), so
     * nothing is lost, but every analysis of attacks leaves them out:
     *
     *   obrana   - they attacked us: "Armáda X(#96) prolomila naši obranu …",
     *              "Země X(#87) na nás podnikla partyzánský útok …",
     *              "Nepřátelským mechům X(#49) … během nočního tažení naší zemí …"
     *   pomoc    - we helped an ally defend: "Byli jsme povoláni zemí A(#118)
     *              na pomoc v obraně proti agresi X(#87) …"
     *   dobyvani - our conquest, whose losses the parser cannot read yet:
     *              "Úplné vítězství! Obsadili jsme 430 km2 a 209 budov země X(#49) …"
     *
     * The roles are the real ones: in a defence the enemy is `utocnik_*` and
     * our ally (whose archive it is) is `cil_*`. Only the time, the countries,
     * the type and the experience are read; the full text stays in `raw`.
     */
    function parseOther(line, owner) {
        const text = String(line).replace(/ /g, ' ').trim();
        const xp = grab(text, /Z[íi]sk[áa]no\s+([\d\s .]+)\s*zku[šs]enost/i);
        const cas = casOf(text);
        if (xp === null || !cas) return null;

        const pomoc = /byli\s+jsme\s+povol[áa]n/i.test(text);
        const obrana = !pomoc && DEFENCE.test(text);
        const dobyvani = !obrana && !pomoc && /Obsadili\s+jsme\s+[\d\s]+\s*km/i.test(text);
        if (!obrana && !pomoc && !dobyvani) return null;

        // Every country in the message, with the name just before "(#id)"
        // stripped of the words that introduce it and of the mail icon's caption.
        const countries = [];
        const re = /\(#(\d+)\)\s*(?:\[([^\]]*)\])?\s*(?:-\s*(\S+))?/g;
        let m;
        while ((m = re.exec(text)) !== null) {
            const before = text.slice(Math.max(0, m.index - 80), m.index);
            const name = before
                .replace(/^[\s\S]*(?:\b(?:Arm[áa]da|Zem[ěe]|zem[ěe]|zem[íi]|mech[ůu]m|tank[ůu]m|st[íi]ha[čc]k[áa]m|agresi|tanky|brig[áa]d[ěey])|\s[úu]tok)\s+/, '')
                .replace(/^(?:(?:Pošta|Útok|Rakety|Rozvědka|Konflikty)\s+)+/, '')
                .trim();
            countries.push({ id: Number(m[1]), zeme: name || null, aliance: m[2] || null, hrac: m[3] || null });
        }
        const enemy = pomoc ? countries[1] || null : countries[0] || null;
        const ours = owner ? { id: owner.utocnik_id, zeme: owner.utocnik_zeme || null, hrac: owner.utocnik_hrac || null } : null;

        const type = detectType(text)
            || (/zabral[ao]?\s+[\d\s]+\s*km|Obsadili\s+jsme/i.test(text) ? TYPES.find(t => t.id === 'dobyvacny') : null);
        const side = (who, prefix) => ({
            [prefix + '_id']: who ? who.id : null,
            [prefix + '_zeme']: who ? who.zeme : null,
            [prefix + '_hrac']: who ? who.hrac : null,
        });
        const rec = Object.assign({
            druh: obrana ? 'obrana' : pomoc ? 'pomoc' : 'dobyvani',
            cas, xp, raw: text,
            typ: type ? type.id : null,
            typLabel: type ? type.label : null,
        }, dobyvani
            ? Object.assign(side(ours, 'utocnik'), side(enemy, 'cil'), { cil_aliance: enemy ? enemy.aliance : null })
            : Object.assign(side(enemy, 'utocnik'), side(ours, 'cil')));
        // Read better later, these must keep the same identity.
        rec.id = [rec.druh, cas, rec.utocnik_id, rec.cil_id, xp].join('|');
        return rec;
    }

    /** Our conquest: "Úplné vítězství! Obsadili jsme N km2 …". */
    const isConquest = rec => rec.typ === 'dobyvacny' && /Obsadili\s+jsme/i.test(rec.raw || '');

    /**
     * Conquests were first stored unread, as druh "dobyvani" with an id of
     * their own. Read in full they keep that id - so the worker upgrades the
     * stored row instead of adding a second one - and become attacks.
     */
    function conquestIdentity(rec) {
        rec.id = ['dobyvani', rec.cas, rec.utocnik_id, rec.cil_id, rec.xp].join('|');
        rec.druh = 'utok';
        return rec;
    }

    /**
     * Read in full the conquests stored before the parser could ("dobyvani"),
     * in place. Whose attack it was, and any prestiž or hodnost already on it,
     * stay; the numbers come from the message text. Returns how many.
     */
    function upgradeConquests(records) {
        const KEEP = ['id', 'utocnik_id', 'utocnik_zeme', 'utocnik_hrac', 'prestiz_utocnik', 'prestiz_obrance',
            'hodnost_utocnik', 'hodnost_obrance', 'hodnost_utocnik_jiste', 'hodnost_obrance_jiste',
            'sesvacenost_utocnik', 'sesvacenost_utocnik_h', 'sesvacenost_obrance', 'sesvacenost_obrance_h',
            'xp_utocnik', 'xp_utocnik_h', 'vlozeno'];
        let n = 0;
        (records || []).forEach(rec => {
            if (rec.druh !== 'dobyvani' || !rec.raw) return;
            const read = parseLine(rec.raw);
            if (!read || read.typ !== 'dobyvacny') return;
            const kept = {};
            KEEP.forEach(k => { if (rec[k] !== undefined && rec[k] !== null) kept[k] = rec[k]; });
            Object.keys(rec).forEach(k => { delete rec[k]; });
            Object.assign(rec, read, kept, { druh: 'utok' });
            n++;
        });
        return n;
    }

    /** Our attack beaten off or failed (see parseLine). */
    const FAILED = /nebyla\s+pora[žz]ena|odra[žz]en|nevnikli|nepoda[řr]ilo|neusp[ěe]li/i;

    /**
     * Mark failed attacks from their text where the mark is missing - an
     * older worker dropped the uspech field on upload. Returns how many.
     */
    function markFailures(records) {
        let n = 0;
        (records || []).forEach(rec => {
            if (!isAttack(rec) || rec.uspech === 0 || !FAILED.test(rec.raw || '')) return;
            rec.uspech = 0;
            n++;
        });
        return n;
    }

    /**
     * Defences an older parser stored as our attacks ("Naši vojáci odvrátili
     * partyzánský útok X(#45)"): mark them and turn the roles round, as
     * parseOther would - the enemy attacked. The id stays. Returns how many.
     */
    function markDefences(records) {
        let n = 0;
        (records || []).forEach(rec => {
            if (!rec || rec.druh || !DEFENCE.test(rec.raw || '')) return;
            rec.druh = 'obrana';
            ['_id', '_zeme', '_hrac'].forEach(k => {
                [rec['utocnik' + k], rec['cil' + k]] = [rec['cil' + k] ?? null, rec['utocnik' + k] ?? null];
            });
            n++;
        });
        return n;
    }

    /**
     * The readiness drop of týl and partisan attacks stored by an older
     * parser, read from their text. Returns how many were filled in.
     */
    function fillReadiness(records) {
        let n = 0;
        (records || []).forEach(rec => {
            if (!rec || (rec.pripravenost_pokles !== null && rec.pripravenost_pokles !== undefined)) return;
            if (rec.typ !== 'tyl' && rec.typ !== 'partyzansky') return;
            const m = String(rec.raw || '').match(/p[řr]ipravenost[^.%]{0,40}?\so\s+([\d.,]+)\s*%/i);
            if (m) { rec.pripravenost_pokles = Number(m[1].replace(',', '.')); n++; }
        });
        return n;
    }

    /**
     * The týl rounds of the previous age (18. and 21.9.2026) were .ghost's
     * (the user, 2026-11-14), stored before messages carried their attacker.
     * They get his number, so Tajemství mozku applies to them like to his
     * other attacks. The id stays; nothing else of the record changes. No
     * konflikty row or žebříček reading reaches back that far, so pairing and
     * hodnost are untouched. Returns how many were filled.
     */
    const AGE_START = '2026-09-30';
    function fillPreviousAgeAttacker(records) {
        let n = 0;
        (records || []).forEach(rec => {
            if (!rec || rec.typ !== 'tyl' || rec.utocnik_id || !rec.cas || rec.cas >= AGE_START) return;
            if (rec.druh === 'obrana' || DEFENCE.test(rec.raw || '')) return;
            rec.utocnik_id = 48;
            if (!rec.utocnik_hrac) rec.utocnik_hrac = '.ghost';
            n++;
        });
        return n;
    }

    /**
     * Energy a partisan attack burnt, from its text ("zapálením zásob ropy
     * klesla zásoba energie nepřítele o 9717 MWh"). Read from the text, not
     * stored, so saved records need no new column.
     */
    function energyBurnt(text) {
        if (!text) return null;
        return grab(String(text),/z[áa]soba\s+energie\s+nep[řr][íi]tele\s+o\s+([\d\s .]+?)\s*MWh/i);
    }

    /** Bunkers taken in a bunker entry, from its text ("vniknout do 10771 bunkrů"). */
    function bunkersEntered(text) {
        return grab(text, /vnik(?:nout|nul[aoi]?)\s+do\s+([\d\s .]+?)\s*(?:na[šs]ich\s+)?bunkr/i);
    }

    /**
     * Bunker entries stored before the parser read their bunkers get the count
     * from their text, along with the body count. The id stays. Returns how many.
     */
    function fillBunkers(records) {
        let n = 0;
        (records || []).forEach(rec => {
            if (!rec || rec.typ !== 'bunkry' || rec.zabito_bunkry != null || !rec.raw) return;
            const b = bunkersEntered(rec.raw);
            if (b === null) return;
            rec.zabito_bunkry = b;
            rec.zabito_celkem = (rec.zabito_vojaci || 0) + b;
            n++;
        });
        return n;
    }

    /**
     * Records stored by an older parser without a type it now recognises
     * (e.g. an enemy air raid on us) get it from their text. Returns how many.
     */
    function fillTypes(records) {
        let n = 0;
        (records || []).forEach(rec => {
            if (!rec || rec.typ || !rec.raw) return;
            const t = detectType(rec.raw);
            if (t) { rec.typ = t.id; rec.typLabel = t.label; n++; }
        });
        return n;
    }

    /** True for our attacks - the only records any attack analysis uses. */
    const isAttack = rec => !!rec && (!rec.druh || rec.druh === 'utok');

    /**
     * Parse a whole paste. Rows may be split across several physical lines, so
     * lines are joined until a line ends with the experience sentence.
     */
    /**
     * Accept raw HTML as well as copied text. Pasting straight from the page
     * source is far less fiddly than selecting the rendered table, so turn the
     * markup into the same line-per-row shape the text parser expects.
     */
    function htmlToText(input) {
        let t = String(input || '');
        if (!/<\/?(table|tr|td|div|br|p|strong|span|a)\b/i.test(t)) return t;   // already text
        t = t.replace(/<\s*(script|style)[\s\S]*?<\s*\/\s*\1\s*>/gi, ' ');
        t = t.replace(/<\s*sup\s*>\s*2\s*<\s*\/\s*sup\s*>/gi, '2');             // km<sup>2</sup>
        t = t.replace(/<\s*br\s*\/?\s*>/gi, '\n');
        t = t.replace(/<\s*\/\s*(tr|p|div|li|h\d)\s*>/gi, '\n');
        t = t.replace(/<\s*\/\s*td\s*>/gi, '\t');
        t = t.replace(/<[^>]*>/g, ' ');
        t = t.replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
             .replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
             .replace(/&quot;/gi, '"').replace(/&#39;/gi, "'");
        t = t.replace(/[ \t ]+/g, ' ').replace(/\n\s*\n+/g, '\n');
        return t;
    }

    function parsePaste(rawText) {
        const text = htmlToText(rawText);
        const lines = String(text).replace(/\r/g, '').split('\n');
        const records = [];
        let buffer = '';
        let skipped = 0;
        // Whose archive the rows come from, when the paste says so. The message
        // itself is written from the attacker's side ("Našim mechům…") and
        // never names them, so once several allies' attacks share a database
        // this is the only thing telling them apart.
        let attacker = null;
        // Inside the collector's other blocks there are no attack rows;
        // reading them as such would only glue them onto the next row.
        let inArchive = true;
        let inXp = false;
        // Every experience gain in the archive, attacks and defences alike:
        // hodnost counts both, so working an ally's rank back from today needs
        // all of them (see applyHodnost).
        const xpEvents = [];
        const unread = [];
        const addXp = (utocnik_id, cas, xp) => {
            if (utocnik_id && cas && Number.isFinite(xp)) xpEvents.push({ utocnik_id, cas, xp });
        };

        const flush = () => {
            if (!buffer.trim()) { buffer = ''; return; }
            addXp(attacker && attacker.utocnik_id, casOf(buffer),
                grab(buffer, /Z[íi]sk[áa]no\s+([\d\s .]+)\s*zku[šs]enost/i));
            const rec = parseLine(buffer);
            const other = rec ? null : parseOther(buffer, attacker);
            if (rec) {
                // Not part of the signature, so tagging cannot turn a record
                // already stored into a "new" one.
                if (attacker) Object.assign(rec, attacker);
                if (isConquest(rec)) conquestIdentity(rec);
                records.push(rec);
            } else if (other) {
                records.push(other);
            } else if (/Z[íi]sk[áa]no\s+[\d\s .]+\s*zku[šs]enost/i.test(buffer)) {
                // Only a message with experience that we could not read is
                // "unrecognised"; headings, menus or žebříček rows are not.
                // Kept, so a new wording can be shown and taught to the parser.
                skipped++;
                unread.push(buffer.trim());
            }
            buffer = '';
        };

        lines.forEach(line => {
            // "### ARCHIV #47 XP Piňáta - mazereon", written by the collector
            // (bookmarklet/sbirac.js), or the archive page's own heading
            // "Alianční archiv (#47)" in a hand-copied page.
            const sec = line.match(/^\s*###\s*(ARCHIV|KONFLIKTY|PROFIL|XP|ZEBRICEK|ALIANCE|VALKY)\b\s*(?:#(\d+))?\s*(.*)$/i);
            const h1 = !sec && line.match(/Alian[čc]n[íi]\s+archiv\s*\(#(\d+)\)/i);
            if (sec || h1) {
                flush();
                inXp = false;
                if (h1) {
                    attacker = { utocnik_id: Number(h1[1]) };
                    inArchive = true;
                } else if (sec[1].toUpperCase() === 'XP') {
                    // "### XP #47", then "2026-10-01 08:21:36<TAB>1088" lines.
                    attacker = sec[2] ? { utocnik_id: Number(sec[2]) } : null;
                    inArchive = false;
                    inXp = true;
                } else if (sec[1].toUpperCase() === 'ARCHIV') {
                    attacker = sec[2] ? { utocnik_id: Number(sec[2]) } : null;
                    const name = (sec[3] || '').trim();
                    const dash = name.lastIndexOf(' - ');
                    if (attacker && name) {
                        attacker.utocnik_zeme = (dash > 0 ? name.slice(0, dash) : name).trim() || null;
                        attacker.utocnik_hrac = dash > 0 ? name.slice(dash + 3).trim() || null : null;
                    }
                    inArchive = true;
                } else {
                    inArchive = false;
                }
                return;
            }
            if (inXp) {
                const m = line.match(/^\s*(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})\s+(\d+)\s*$/);
                if (m) addXp(attacker && attacker.utocnik_id, m[1], Number(m[2]));
                return;
            }
            if (!inArchive) return;

            buffer += (buffer ? ' ' : '') + line.trim();
            // A row is complete once the experience sentence has been seen.
            if (/Z[íi]sk[áa]no\s+[\d\s .]+\s*zku[šs]enost/i.test(buffer)) flush();
        });
        flush();

        // The collector lists an ally's XP rows separately and may also send
        // the same attack as a row; count each gain once.
        const seen = new Set();
        const unique = xpEvents.filter(e => {
            const k = `${e.utocnik_id}|${e.cas}|${e.xp}`;
            if (seen.has(k)) return false;
            seen.add(k);
            return true;
        });
        return { records, skipped, unread, xpEvents: unique };
    }

    /* --------------------------------------------------------------- store */

    /**
     * The message a record was read from: its time to the second, target and
     * experience. Two records with the same are the same message, even under
     * different ids - an id is calculated from the parsed numbers, so a parser
     * fix gives an old message a new one.
     */
    const messageKey = rec => (rec && rec.cas && rec.cil_id !== null && rec.cil_id !== undefined
        && rec.xp !== null && rec.xp !== undefined) ? `${rec.cas}|${rec.cil_id}|${rec.xp}` : null;

    class AttackStore {
        constructor(records) {
            this.records = [];
            this.byId = new Set();
            this.byMessage = new Map();
            this.merged = 0;
            if (records) this.addMany(records);
        }

        /**
         * Returns true when the record was new. The same message under another
         * id is not added again; only the fields it has and the stored record
         * lacks are filled in - nothing already there is overwritten.
         */
        add(rec) {
            if (!rec || !rec.id || this.byId.has(rec.id)) return false;
            const key = messageKey(rec);
            const same = key ? this.byMessage.get(key) : null;
            if (same) {
                const empty = v => v === null || v === undefined || v === '';
                Object.keys(rec).forEach(k => { if (k !== 'id' && empty(same[k]) && !empty(rec[k])) same[k] = rec[k]; });
                this.merged++;
                return false;
            }
            this.byId.add(rec.id);
            if (key) this.byMessage.set(key, rec);
            this.records.push(rec);
            return true;
        }

        /** Returns { added, duplicates }. */
        addMany(records) {
            let added = 0, duplicates = 0;
            (records || []).forEach(r => { if (this.add(r)) added++; else duplicates++; });
            return { added, duplicates };
        }

        remove(id) {
            const i = this.records.findIndex(r => r.id === id);
            if (i < 0) return false;
            const key = messageKey(this.records[i]);
            if (key && this.byMessage.get(key) === this.records[i]) this.byMessage.delete(key);
            this.records.splice(i, 1);
            this.byId.delete(id);
            return true;
        }

        clear() { this.records = []; this.byId = new Set(); this.byMessage = new Map(); this.merged = 0; }

        /**
         * Rebuilds the message index after records were changed in place
         * (markDefences turns the roles round, so a stored defence's target
         * becomes our ally). Without it the same message pasted again is
         * looked up under the new target, not found, and stored twice.
         */
        reindex() {
            this.byMessage = new Map();
            this.records.forEach(rec => {
                const key = messageKey(rec);
                if (key && !this.byMessage.has(key)) this.byMessage.set(key, rec);
            });
        }

        /** Our attacks only - defences and unread conquests are kept apart. */
        attacks() {
            return this.records.filter(isAttack);
        }

        /** How many of each other kind (`druh`) are stored alongside. */
        others() {
            const m = {};
            this.records.forEach(r => { if (!isAttack(r)) m[r.druh] = (m[r.druh] || 0) + 1; });
            return m;
        }

        /** Attack type ids present, with counts. */
        types() {
            const m = new Map();
            this.attacks().forEach(r => m.set(r.typ, (m.get(r.typ) || 0) + 1));
            return [...m.entries()].map(([typ, count]) => ({ typ, label: typeLabel(typ), count }));
        }

        byType(typ) {
            const a = this.attacks();
            return typ ? a.filter(r => r.typ === typ) : a;
        }

        toJSON() {
            return { version: 1, records: this.records };
        }
    }

    /**
     * Scope for the formula engine: one attack plus the per-country settings
     * the player supplies (prestiž, hodnost), which the log does not carry.
     */
    /** Weight given to a record whose prestiž/hodnost came from the defaults. */
    const DEFAULT_WEIGHT = 0.2;

    /**
     * Prestiž carried by one unit of each kind. Used to turn a mixed body count
     * into a single comparable number, since a tank is not worth a soldier.
     * Not found stated in the manual - these are the values happyguy supplied,
     * kept here so they are easy to correct in one place.
     */
    const PRESTIGE_VALUES = {
        vojaci: 1,
        mechove: 2.7,
        stihacky: 3.5,
        bunkry: 3.5,
        tanky: 5,
        // Killed in partisan attacks; 15 as in PRESTIGE_TABLE below.
        agenti: 15,
        // Taken in a conquest, per km² and per building (PRESTIGE_TABLE).
        rozloha: 15,
        budovy: 5,
        // Burnt in partisan attacks, per MWh (PRESTIGE_TABLE).
        energie: 0.02,
    };

    /**
     * Full prestiž table, read off the in-game "Detaily prestiže" screen.
     * The unit rows match PRESTIGE_VALUES above, which confirms them.
     */
    const PRESTIGE_TABLE = {
        rozloha: 15,
        budovy: 5,
        ruiny: 2,
        technologie: 1,
        vojaci: 1,
        tanky: 5,
        stihacky: 3.5,
        bunkry: 3.5,
        mechove: 2.7,
        agenti: 15,
        rakety: 500,
        penize: 0.002,
        jidlo: 0.02,
        energie: 0.02,
    };

    /**
     * Prestiž you can account for from a rozvědka report, i.e. everything the
     * report actually shows: land, buildings, technologies and units.
     * Agents, rockets, money, food and energy are invisible there.
     */
    function visiblePrestige(d) {
        const T = PRESTIGE_TABLE;
        const n = x => Number(x) || 0;
        const sum = (list, per) => (list || []).reduce((a, i) => a + n(i.value) * per, 0);
        return n(d.rozloha) * T.rozloha
             + sum(d.budovy, T.budovy)
             + sum(d.technologie, T.technologie)
             + (d.jednotky || []).reduce((a, u) => {
                 const key = { 'Vojáci': 'vojaci', 'Tanky': 'tanky', 'Stíhačky': 'stihacky',
                               'Bunkry': 'bunkry', 'Mechové': 'mechove' }[u.name];
                 return a + (key ? n(u.value) * T[key] : 0);
             }, 0);
    }

    /** Prestiž the report cannot see: total minus what it can account for. */
    function deadPrestige(totalPrestige, d) {
        const total = Number(totalPrestige) || 0;
        if (!total) return null;
        return total - visiblePrestige(d);
    }

    /**
     * Parse the in-game "Konflikty" list. Each entry carries the prestiž of BOTH
     * sides at the moment of the attack, which the attack log itself never
     * shows - so these rows are what lets a record stop relying on defaults.
     *
     * A row looks roughly like:
     *   15.09. 08:59  Izril(#115)[EJZ] - mazereon (zástupce) 94 1254k pr.
     *                 ---> Farmím pro Barunku(#103)[Yozzefy] - Kugis 79 1360k pr.
     *                 Noční tažení   56 voj.z. + 15218 jedn.
     */
    /**
     * A Konflikty row runs from one "DD.MM." to the next, so split on that
     * rather than trying to match a whole row in one pattern. The tail differs
     * per attack type - "56 voj.z. + 15218 jedn." for a noční tažení, just
     * "Pokles připravenosti" for a týl - so those counts are optional.
     */
    const KONF_DATE = /(\d{1,2})\s*\.\s*(\d{1,2})\s*\./g;

    /** "1254k pr." -> 1254000 ; "1 174 618 pr." -> 1174618
     *  Only the number immediately before "k pr." counts, so a rank or věk
     *  number in front of it ("89.věku89 121k pr.") is not swallowed. */
    function prestigeNum(text) {
        if (!text) return null;
        const k = String(text).match(/(\d+(?:[.,]\d+)?)\s*k\s*pr/i);
        if (k) return Math.round(parseFloat(k[1].replace(',', '.')) * 1000);
        const plain = String(text).match(/([\d\s]{4,})\s*pr/i);
        return plain ? num(plain[1]) : null;
    }

    function sideInfo(chunk) {
        const id = String(chunk).match(/\(#?(\d+)\)/);
        const ali = String(chunk).match(/\[([^\]]*)\]/);
        return {
            id: id ? Number(id[1]) : null,
            aliance: ali ? ali[1] : null,
            prestiz: prestigeNum(chunk),
        };
    }

    function parseKonflikty(rawText, year) {
        const src = htmlToText(rawText);
        const Y = year || new Date().getFullYear();

        // Row boundaries: every "DD.MM." starts a new entry.
        const starts = [];
        let m;
        KONF_DATE.lastIndex = 0;
        while ((m = KONF_DATE.exec(src)) !== null) {
            starts.push({ at: m.index, dd: m[1], mm: m[2], after: KONF_DATE.lastIndex });
        }

        // A paste may hold several konflikty pages - the collector's "###"
        // blocks, from more than one run. A row repeated within one page is a
        // second attack; the same row in another block is the same attack.
        const heads = [];
        const H = /^[ \t]*###/gm;
        while ((m = H.exec(src)) !== null) heads.push(m.index);
        const rows = [];
        const rowPage = [];
        starts.forEach((st, i) => {
            const chunk = src.slice(st.after, i + 1 < starts.length ? starts[i + 1].at : src.length);

            const arrow = chunk.search(/-{2,}>/);
            if (arrow < 0) return;                       // no defender half, not a row
            const atkChunk = chunk.slice(0, arrow);
            const defChunk = chunk.slice(arrow);

            const tm = atkChunk.match(/(\d{1,2}):(\d{2})/);
            const utocnik = sideInfo(atkChunk);
            const obrance = sideInfo(defChunk);
            if (!obrance.id && !utocnik.id) return;

            // The tail differs per attack type and is sometimes absent entirely:
            //   noční tažení / nálet : "56 voj.z. + 15218 jedn."
            //   dobyvačný            : "691 km2 + 346 bud."
            //   týl                  : "Pokles připravenosti"
            //   partyzánský          : "Pokles připr., agentů"
            const zak = defChunk.match(/(\d[\d\s]*)\s*voj\.?\s*z\./i);
            const jed = defChunk.match(/(\d[\d\s]*)\s*jedn/i);
            const km = defChunk.match(/(\d[\d\s]*)\s*km2/i);
            const bud = defChunk.match(/(\d[\d\s]*)\s*bud\./i);

            // detectType returns the type object; the record stores its id.
            const t = detectType(defChunk) || detectType(atkChunk);

            rows.push({
                cas: tm
                    ? `${Y}-${String(st.mm).padStart(2, '0')}-${String(st.dd).padStart(2, '0')} `
                      + `${String(tm[1]).padStart(2, '0')}:${tm[2]}`
                    : null,
                typ: t ? t.id : null,
                typLabel: t ? t.label : null,
                utocnik_id: utocnik.id,
                obrance_id: obrance.id,
                obrance_aliance: obrance.aliance,
                prestiz_utocnik: utocnik.prestiz,
                prestiz_obrance: obrance.prestiz,
                zakladny: zak ? num(zak[1]) : null,
                jednotky: jed ? num(jed[1]) : null,
                rozloha: km ? num(km[1]) : null,
                budovy: bud ? num(bud[1]) : null,
            });
            rowPage.push(heads.filter(h => h < st.at).length);
        });
        // An id per row. Two attacks in one minute can leave exactly the same
        // rounded prestiž, and under one id the second row was dropped as a
        // duplicate - by the page and by the worker - so the attacks of that
        // minute no longer paired (2026-10-30). The first keeps the old id,
        // so rows already stored still match; a repeat gets "|2", "|3"…
        const times = {};
        rows.forEach((r, i) => {
            const base = `${r.cas}|${r.obrance_id}|${r.prestiz_obrance}|${r.prestiz_utocnik}`;
            const k = rowPage[i] + '|' + base;
            times[k] = (times[k] || 0) + 1;
            r.id = times[k] === 1 ? base : base + '|' + times[k];
        });
        return rows;
    }

    /**
     * Attach prestiž from konflikty rows onto stored attacks, matching on the
     * defender and the minute the attack happened. Returns what it managed to do.
     */
    function applyKonflikty(records, rows) {
        const minute = cas => String(cas || '').slice(0, 16);
        const typ = x => x.typ || '?';

        // Konflikty show only the minute, so several attacks can share a row
        // time. They are told apart by attacker, target, minute and type, and
        // within that paired in order: the earliest attack with the earliest
        // row. The list's own order is lost once rows come back from the
        // shared store, but prestiž keeps it: over a run of attacks the
        // defender's falls - every attack costs them units or land. Ours
        // usually rises, but not always (8.10: 554k then 545k, after big
        // losses of our own), so it only breaks ties.
        const inOrder = list => list.slice().sort((a, b) =>
            (b.prestiz_obrance || 0) - (a.prestiz_obrance || 0)
            || (a.prestiz_utocnik || 0) - (b.prestiz_utocnik || 0)
            || b._i - a._i);
        const group = (map, key, item) => { if (!map.has(key)) map.set(key, []); map.get(key).push(item); };

        // In a coordinated round several allies hit the same target in the
        // same minute, so the attacker is part of the key whenever the record
        // knows it. Without it (older records), only a minute in which a
        // single attacker hit that target counts.
        const full = new Map(), byDefender = new Map();
        // A record of unknown type takes rows of any type ("*"); a row of
        // unknown type - a rocket, say - never matches a typed attack.
        rows.forEach((r, i) => {
            if (!r.obrance_id) return;
            const row = Object.assign({}, r, { _i: i });
            for (const t of [typ(r), '*']) {
                group(full, `${r.utocnik_id}|${r.obrance_id}|${minute(r.cas)}|${t}`, row);
                group(byDefender, `${r.obrance_id}|${minute(r.cas)}|${t}`, row);
            }
        });

        const wanted = new Map();
        let unmatched = 0;
        records.forEach(rec => {
            if (!rec.cil_id || !rec.cas) { unmatched++; return; }
            const t = rec.typ ? rec.typ : '*';
            const key = rec.utocnik_id
                ? `F|${rec.utocnik_id}|${rec.cil_id}|${minute(rec.cas)}|${t}`
                : `D|${rec.cil_id}|${minute(rec.cas)}|${t}`;
            group(wanted, key, rec);
        });

        let matched = 0, ambiguous = 0;
        wanted.forEach((recs, key) => {
            const rowKey = key.slice(2);
            let list = (key[0] === 'F' ? full : byDefender).get(rowKey) || [];
            if (key[0] === 'D' && new Set(list.map(r => r.utocnik_id)).size > 1) {
                ambiguous += recs.length; unmatched += recs.length; return;
            }
            if (!list.length) { unmatched += recs.length; return; }
            // More rows than attacks, some of them identical: copies of one row
            // (from two collector runs pasted together, 2026-10-30) say the same
            // thing, so surplus copies go until the counts match. Which copy
            // stays does not matter - they carry the same prestiž.
            if (list.length > recs.length) {
                const val = r => r.prestiz_utocnik + '|' + r.prestiz_obrance;
                const copies = new Map();
                list.forEach(r => copies.set(val(r), (copies.get(val(r)) || 0) + 1));
                let surplus = list.length - recs.length;
                const drop = new Map();
                while (surplus > 0) {
                    const most = [...copies.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1])[0];
                    if (!most) break;
                    copies.set(most[0], most[1] - 1);
                    drop.set(most[0], (drop.get(most[0]) || 0) + 1);
                    surplus--;
                }
                list = list.filter(r => { const d = drop.get(val(r)) || 0; if (!d) return true; drop.set(val(r), d - 1); return false; });
            }
            list = inOrder(list);
            const same = list.every(r => r.prestiz_utocnik === list[0].prestiz_utocnik
                && r.prestiz_obrance === list[0].prestiz_obrance);
            // As many rows as attacks: pair them in order. Otherwise only when
            // every row says the same - a guess would put wrong prestiž in.
            if (list.length !== recs.length && !same) {
                ambiguous += recs.length; unmatched += recs.length; return;
            }
            // Several attacks in one minute: the row whose bases and unit total
            // are the attack's own is its row, whatever the order. In order,
            // #31's 138-base noční on #133 (24.11. 16:12:19) took the 121-base
            // raid's prestiž and the other way round. Only when every attack
            // finds its own row; otherwise in order, as before.
            const units = (z, n) => (z === null || z === undefined || z === '' || n === null || n === undefined || n === '')
                ? null : `${Number(z)}|${Number(n)}`;
            let own = null;
            if (list.length === recs.length && recs.length > 1) {
                const free = list.slice();
                own = new Map();
                for (const rec of recs) {
                    const k = units(rec.zakladny, rec.zabito_celkem);
                    const at = k === null ? -1 : free.findIndex(r => units(r.zakladny, r.jednotky) === k);
                    if (at < 0) { own = null; break; }
                    own.set(rec, free.splice(at, 1)[0]);
                }
            }
            recs.slice().sort((a, b) => String(a.cas).localeCompare(String(b.cas))).forEach((rec, i) => {
                const hit = own ? own.get(rec) : list.length === recs.length ? list[i] : list[0];
                if (hit.prestiz_utocnik) rec.prestiz_utocnik = hit.prestiz_utocnik;
                if (hit.prestiz_obrance) rec.prestiz_obrance = hit.prestiz_obrance;
                matched++;
            });
        });
        return { matched, unmatched, ambiguous, rows: rows.length };
    }

    /**
     * Wars of an alliance (Konflikty → Války aliance,
     * p=konflikty&s=awarstat&getali=<tag>): "Válka TVFN vs. .B.I.S. … Od
     * 30.09. 08:07 … Probíhá už 83 hodin." or, once over, "… Od 30.09. 08:02
     * do 3.10. 09:01". Also the alliance page (p=aliance, "Aktuální války"):
     * "EJZ ---> YOZZEFY VÁLKA 6.10. 08:02", the declaring alliance first.
     * Returns [{ ali, proti, od, do? }] as "2026-09-30 08:07".
     */
    function parseValky(rawText, year) {
        const text = htmlToText(rawText).replace(/\s+/g, ' ');
        const Y = year || new Date().getFullYear();
        const pad = x => String(x).padStart(2, '0');
        const out = [];
        const re = /V[áa]lka\s+(\S+)\s+vs\.?\s+(\S+)\s+Od\s+(\d{1,2})\.\s*(\d{1,2})\.\s*(?:(\d{4})\s+)?(\d{1,2}):(\d{2})(?:\s+do\s+(\d{1,2})\.\s*(\d{1,2})\.\s*(?:(\d{4})\s+)?(\d{1,2}):(\d{2}))?/gi;
        let m;
        while ((m = re.exec(text)) !== null) {
            const v = { ali: m[1], proti: m[2], od: `${m[5] || Y}-${pad(m[4])}-${pad(m[3])} ${pad(m[6])}:${m[7]}` };
            if (m[8]) v.do = `${m[10] || Y}-${pad(m[9])}-${pad(m[8])} ${pad(m[11])}:${m[12]}`;
            out.push(v);
        }
        const aliance = /(\S+)\s*-+>\s*(\S+)\s+V[ÁA]LKA\s+(\d{1,2})\.\s*(\d{1,2})\.\s*(?:(\d{4})\s+)?(\d{1,2}):(\d{2})/gi;
        while ((m = aliance.exec(text)) !== null) {
            out.push({ ali: m[1], proti: m[2], od: `${m[5] || Y}-${pad(m[4])}-${pad(m[3])} ${pad(m[6])}:${m[7]}` });
        }
        return out;
    }

    /**
     * Add wars to a list: one entry per alliance pair and start, and an end
     * learned later is filled in. Returns how many entries were new or changed.
     */
    function mergeValky(list, incoming) {
        const key = v => `${v.ali}|${v.proti}|${v.od}`;
        const have = new Map(list.map(v => [key(v), v]));
        let n = 0;
        (incoming || []).forEach(v => {
            if (!v || !v.ali || !v.proti || !v.od) return;
            const old = have.get(key(v));
            if (!old) { const c = { ali: v.ali, proti: v.proti, od: v.od }; if (v.do) c.do = v.do; list.push(c); have.set(key(c), c); n++; }
            else if (v.do && !old.do) { old.do = v.do; n++; }
        });
        return n;
    }

    /**
     * Hours from the start of the war with the target's alliance to the
     * attack, or null when no such war is known. The manual (6.2.6, 6.2.1):
     * a war is in full force 12 hours after it starts, its first hour of
     * that gives more experience.
     */
    function warHours(rec, valky) {
        if (!rec || !rec.cas || !rec.cil_aliance || !valky || !valky.length) return null;
        const t = casDate(rec.cas);
        let best = null;
        valky.forEach(v => {
            if (v.proti !== rec.cil_aliance && v.ali !== rec.cil_aliance) return;
            const od = casDate(v.od);
            if (!t || !od || od > t) return;
            // An attack after the war ended was not in it.
            if (v.do && casDate(v.do) < t) return;
            const h = (t - od) / 3600e3;
            if (best === null || h < best) best = h;
        });
        return best;
    }

    /**
     * Countries with the advance Tajemství mozku (+25 % XP), as typed in the
     * page's context: "47, 83, 118 od 3.10.2026 13:15". A country without
     * "od" has had it all along. -> [{ id, od? }] with od as "YYYY-MM-DD HH:MM[:SS]".
     */
    let mozekMemo = { text: null, list: [] };
    function parseMozek(text) {
        const src = String(text || '');
        if (mozekMemo.text === src) return mozekMemo.list;
        const pad = n => String(n).padStart(2, '0');
        // "D.M.YYYY [H:MM[:SS]]" -> "YYYY-MM-DD HH:MM[:SS]"
        const DATE = '(\\d{1,2})\\.\\s*(\\d{1,2})\\.\\s*(\\d{4})(?:\\s+(\\d{1,2}):(\\d{2})(?::(\\d{2}))?)?';
        const when = m => `${m[3]}-${pad(m[2])}-${pad(m[1])} ${pad(m[4] || 0)}:${m[5] || '00'}` + (m[6] ? ':' + m[6] : '');
        const list = [];
        src.split(/[,;\n]+/).forEach(part => {
            const id = part.match(/^\s*#?(\d+)/);
            if (!id) return;
            const v = { id: Number(id[1]) };
            // "od" = researched from then on; "do" = until then (the end of an
            // age: country numbers start over with every age, 2026-11-21).
            const od = part.match(new RegExp('(?:\\bod|@)\\s*' + DATE, 'i'));
            const until = part.match(new RegExp('\\bdo\\s*' + DATE, 'i'));
            if (od) v.od = when(od);
            if (until) v.do = when(until);
            list.push(v);
        });
        mozekMemo = { text: src, list };
        return list;
    }

    /** 1.25 when the attacker had Tajemství mozku at the time, else 1. One
     *  number may be listed more than once - in different ages it is a
     *  different country. */
    function mozekFor(rec, text) {
        const cas = String(rec.cas || '');
        const has = parseMozek(text).some(v => v.id === Number(rec.utocnik_id)
            && (!v.od || cas >= v.od) && (!v.do || cas < v.do));
        return has ? 1.25 : 1;
    }

    /**
     * Alliances our side was NOT at war with, as typed in the page's context:
     * "CUL od 20.11.2026, Django do 14.11.2026" - the same "od"/"do" dates as
     * the mozek list, an entry without them for good. "-" = none.
     * -> [{ tag, od?, do? }]
     */
    let bezValkyMemo = { text: null, list: [] };
    function parseBezValky(text) {
        const src = String(text || '');
        if (bezValkyMemo.text === src) return bezValkyMemo.list;
        const pad = n => String(n).padStart(2, '0');
        const DATE = '(\\d{1,2})\\.\\s*(\\d{1,2})\\.\\s*(\\d{4})(?:\\s+(\\d{1,2}):(\\d{2})(?::(\\d{2}))?)?';
        const when = m => `${m[3]}-${pad(m[2])}-${pad(m[1])} ${pad(m[4] || 0)}:${m[5] || '00'}` + (m[6] ? ':' + m[6] : '');
        const list = [];
        src.split(/[,;\n]+/).forEach(part => {
            const tag = part.match(/^\s*(\S+)/);
            if (!tag || tag[1] === '-' || /^(od|do)$/i.test(tag[1])) return;
            const v = { tag: tag[1] };
            const od = part.match(new RegExp('\\bod\\s*' + DATE, 'i'));
            const until = part.match(new RegExp('\\bdo\\s*' + DATE, 'i'));
            if (od) v.od = when(od);
            if (until) v.do = when(until);
            list.push(v);
        });
        bezValkyMemo = { text: src, list };
        return list;
    }

    /**
     * Split records for upload. The worker refuses a body over 5 MB, and the
     * whole store passed that on 2026-11-30 (6 MB with every column) - every
     * upload sends everything. Each record keeps only `cols` (when given) and
     * its non-empty values (the worker reads a missing value as null anyway);
     * a part holds at most maxBytes of JSON (UTF-8) and maxCount records, a
     * single larger record goes alone. Order is kept.
     */
    function uploadChunks(records, opts = {}) {
        const maxBytes = opts.maxBytes || 1000000, maxCount = opts.maxCount || 1000;
        const keep = Array.isArray(opts.cols) && opts.cols.length ? new Set(opts.cols) : null;
        const enc = typeof TextEncoder === 'function' ? new TextEncoder() : null;
        const size = s => (enc ? enc.encode(s).length : unescape(encodeURIComponent(s)).length);
        const parts = [];
        let cur = [], bytes = 0;
        (records || []).forEach(rec => {
            if (!rec) return;
            const slim = {};
            Object.keys(rec).forEach(k => {
                const v = rec[k];
                if (v === null || v === undefined || k === 'vlozeno' || (keep && !keep.has(k))) return;
                slim[k] = v;
            });
            const b = size(JSON.stringify(slim)) + 1;
            if (cur.length && (bytes + b > maxBytes || cur.length >= maxCount)) { parts.push(cur); cur = []; bytes = 0; }
            cur.push(slim); bytes += b;
        });
        if (cur.length) parts.push(cur);
        return parts;
    }

    /** True when the context lists the target's alliance as one we were not
     *  at war with at the time of the attack. */
    function outsideWar(rec, text) {
        if (!rec || !rec.cil_aliance) return false;
        const cas = String(rec.cas || '');
        const ali = String(rec.cil_aliance).toLowerCase();
        return parseBezValky(text).some(v => v.tag.toLowerCase() === ali
            && (!v.od || cas >= v.od) && (!v.do || cas < v.do));
    }

    /**
     * 1 when the attack fell into the first hour of full war - 12 to 13 hours
     * after a war between our alliance and the target's was declared or
     * refreshed (help: "V první hodině války (plných zisků) jsou zisky a
     * zkušenosti navýšené"; the data shows +10 %). Either side may have
     * declared it: "it does not matter who started the war" (the user,
     * 2026-11-26). Until then only our declarations counted, on four attacks
     * of 1.10 against NATO that the old formula read as no bonus; with today's
     * formula three of them sit at 1.12 without it, #36 -> #143 at 1.11-1.14
     * in the first hour of NATO's war on Outlogs (23.11), and #118's týl on
     * #35 at 1.05 in the first hour of MaNTiNeL's war on EJZ against 0.94 an
     * hour later (6.11).
     */
    function firstFullWarHour(rec, valky) {
        if (!rec || !rec.cas || !rec.cil_aliance || !valky || !valky.length) return 0;
        const t = casDate(rec.cas);
        if (!t) return 0;
        return valky.some(v => {
            if (v.proti !== rec.cil_aliance && v.ali !== rec.cil_aliance) return false;
            const od = casDate(v.od);
            if (!od || (v.do && casDate(v.do) < t)) return false;
            const h = (t - od) / 3600e3;
            return h >= 12 && h < 13;
        }) ? 1 : 0;
    }

    /** "2026-09-30 20:25:26" -> Date in local time, as the game shows it. */
    /**
     * XP factor of the war state at the time of the attack:
     *   0.5  the war with the target's alliance is "právě vyhlášená" - every
     *        known active war with that alliance is younger than 12 hours
     *        (#68 -> #152 on 12.11.2026, 21 partisan attacks minutes after the
     *        declaration: 0.51 of his full-war level);
     *   1.1  the first hour of full war (12-13 h after either alliance declared
     *        or refreshed it);
     *   1    otherwise, and whenever no war with that alliance is known.
     * An older war in full force wins: on 5.10. EJZ had declared on *MAFIE*
     * five hours earlier, but *MAFIE*'s own war on EJZ was a day old.
     *
     *   1/3  the target has no alliance, so there can be no war with it (the
     *        help: no war can be declared on a country without one). #95 on
     *        #50, 20.11.2026: 0.32-0.35 of the full-war formula; the 16.9.
     *        noční on #108 about 0.29; #83 on Django (no war known), 10.-11.11.:
     *        0.32-0.46. The help says army experience is 3x higher in a war.
     *        (An attacker without an alliance on one without gets the
     *        just-declared level instead - not ours, so not handled.)
     *        The same 1/3 for an alliance the context lists as not at war
     *        with us (bezValky, parseBezValky) when no war with it is known:
     *        EG had none with CUL on 20.11. (the user, 2026-11-27).
     */
    function warXp(rec, valky, bezValky) {
        if (rec && rec.cil_id && !rec.cil_aliance) return 1 / 3;
        if (!rec || !rec.cas || !rec.cil_aliance) return 1;
        const t = casDate(rec.cas);
        if (!t) return 1;
        let oldest = null;
        (valky || []).forEach(v => {
            if (v.proti !== rec.cil_aliance && v.ali !== rec.cil_aliance) return;
            const od = casDate(v.od);
            if (!od || od > t) return;
            if (v.do && casDate(v.do) < t) return;
            const h = (t - od) / 3600e3;
            if (oldest === null || h > oldest) oldest = h;
        });
        if (oldest !== null && oldest < 12) return 0.5;
        if (oldest === null && outsideWar(rec, bezValky)) return 1 / 3;
        return firstFullWarHour(rec, valky) ? 1.1 : 1;
    }

    function casDate(cas) {
        const m = String(cas || '').match(/^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/);
        return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) : null;
    }

    /**
     * Hodnost by rank experience, manual 12.4.1: the number is the rank, `min`
     * the experience it starts at. Defence counts as well as attack, but only
     * below hodnost 12: from there a defence brings nothing (the user, 2026-11-04).
     */
    const RANKS = [
        [1, 'Farmář', 0], [2, 'Rekrut', 10000], [3, 'Velitel bunkrů', 20000],
        [4, 'Průzkumník', 40000], [5, 'Velitel tanků', 80000], [6, 'Velitel mechů', 150000],
        [7, 'Poručík letectva', 250000], [8, 'Kapitán gardy', 400000], [9, 'Major', 600000],
        [10, 'Plukovník', 850000], [11, 'Generál', 1100000], [12, 'Armádní generál', 1500000],
        [13, 'Kápo', 2200000], [14, 'Nepřítel populace', 3000000], [15, 'Ničitel populace', 3400000],
        [16, 'Nepřítel národů', 3900000], [17, 'Ničitel národů', 4500000], [18, 'Nepřítel světa', 5200000],
        [19, 'Ničitel světa', 6000000], [20, 'Nepřítel WG', 7000000],
    ].map(([n, nazev, min]) => ({ n, nazev, min }));

    /** The rank a given amount of rank experience means. */
    function rankFor(xp) {
        let r = RANKS[0];
        for (const x of RANKS) if (xp >= x.min) r = x;
        return r;
    }
    const rankMin = n => (RANKS.find(r => r.n === n) || RANKS[0]).min;

    /** "46k" -> range 45 500 - 46 999 (rounded or cut, either way); "81302" -> exact. */
    function xpRange(num, unit) {
        const v = parseFloat(String(num).replace(/[\s ]/g, '').replace(',', '.'));
        if (!Number.isFinite(v)) return null;
        if (/^k$/i.test(unit || '')) return { xp: v * 1e3, lo: v * 1e3 - 500, hi: v * 1e3 + 999 };
        if (/^M$/i.test(unit || '')) {
            const step = /[.,]/.test(String(num)) ? 1e5 : 1e6;
            return { xp: v * 1e6, lo: v * 1e6 - step / 2, hi: v * 1e6 + step - 1 };
        }
        return { xp: v, lo: v, hi: v };
    }

    /**
     * Countries with their rank experience and hodnost, from three places:
     *
     *   žebříček (p=zebricek), rounded:
     *     "… XP Piňáta(#47)[EJZ] - mazereon (#436276) … 4 407km2  46k  167k  (4)  EJZ  Tech"
     *   an alliance's page (p=najit&s=najittag&tag=…), table "Zkušenosti", exact:
     *     "Nestíhám, nemám čas(#77) - Aram Chroustal  176737"
     *   the same page, members table, today's hodnost ("Hod"):
     *     "1  R23(#107) - R23  4344km2  222187  (3)  Kom"
     *
     * Total rank experience is only ever shown rounded, in the žebříček. The
     * "Zkušenosti" figure is experience gained in the alliance (R23: 18 756,
     * yet hodnost 3, which starts at 20 000, and 25k in the žebříček), and an
     * exact figure without "k" elsewhere is the same. Total experience cannot
     * be less, so it is a lower bound. The three are combined into a range:
     * the žebříček's rounding, raised to the alliance figure, within the
     * shown rank's thresholds.
     *
     * The collector's "### ZEBRICEK <cas>" / "### ALIANCE <tag> <cas>" headings
     * say when the numbers were read; a plain paste counts as read now.
     * Returns { id: { xp, lo, hi, prestiz, hodnost, at, nesedi? } }.
     */
    function parseZebricek(rawText, now) {
        const text = htmlToText(rawText);
        const nowCas = (() => {
            const d = now instanceof Date ? now : new Date();
            const p = x => String(x).padStart(2, '0');
            return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
        })();

        // A country is "(#id)" followed by an optional [TAG] and " - player";
        // the player's own "(#436276)" is not. The game prints a whole page of
        // countries as one run of text, so rows are matched one after another,
        // and a row may not reach into the next country's numbers - a country
        // with "(?)" for hodnost would otherwise take its neighbour's.
        const COUNTRY = /\(#(\d+)\)\s*(?:\[[^\]]*\]\s*)?-\s/.source;
        const NOT_NEXT = '(?:(?!' + COUNTRY.replace('(\\d+)', '\\d+') + ')[\\s\\S])*?';
        // A number as the game prints it: "846", "1.2", and from a million on
        // with spaces between the thousands - "1 368k", "1 222 187". Before
        // 2026-10-28 every row of a country past 1 000k was skipped for it.
        const NUM = '(?:\\d{1,3}(?:[  ]\\d{3})+|\\d+)(?:[.,]\\d+)?';
        const ROW = new RegExp(COUNTRY + NOT_NEXT
            + /(?:\d{1,3}(?:[\s ]\d{3})+|\d+)\s*km2?\s+/.source + '(' + NUM + ')' + /\s*([kM])?\s+/.source
            + '(' + NUM + ')' + /\s*([kM])?\s+\((\d+|\?)\)/.source
            // After the hodnost the row has the alliance, the government and a
            // coloured cell whose title is the share of gains left ("78%" =
            // gains 22 % lower = sesvačenost 22 %, the user, 2026-11-26). The
            // collector writes that title as "zisky 78%"; a hand-copied page
            // has no text there.
            + /(?:(?:(?!\(#\d+\))[\s\S]){0,120}?zisky\s*(\d+(?:[.,]\d+)?)\s*%)?/.source, 'g');
        // Members table: area, prestiž, hodnost - no experience.
        const MEMBER = new RegExp(COUNTRY + /.*?\s/.source + '(' + NUM + ')' + /\s*km2?\s+/.source + '(' + NUM + ')' + /\s+\((\d+)\)/.source);
        // "Zkušenosti" table: country, player, then the experience last.
        const DGEN = new RegExp(/\(#(\d+)\)\s*(?:\[[^\]]*\]\s*)?(?:-\s*.*?)?\s+/.source + '(' + NUM + ')' + /\s*$/.source);
        const plain = v => Number(String(v).replace(/[\s ]/g, ''));

        const rounded = {}, dgen = {}, shown = {};
        let at = null, inDgen = false, inMembers = false;
        String(text).replace(/\r/g, '').split('\n').forEach(line => {
            const head = line.match(/^\s*###\s*(\S+)/);
            if (head) {
                const kind = head[1].toUpperCase();
                const ts = line.match(/(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2})/);
                at = (kind === 'ZEBRICEK' || kind === 'ALIANCE') ? (ts ? ts[1] : null) : null;
                inDgen = inMembers = kind === 'ALIANCE';
                return;
            }
            if (/^\s*(?:Země\s+)?Zku[šs]enosti\s*$/i.test(line)) { inDgen = true; return; }
            if (/Rozloha\s+Presti[žz]\s+Hod/i.test(line)) { inMembers = true; return; }
            if (/^\s*Celkem\b/i.test(line)) { inDgen = false; return; }
            if (/Celkov[áa]|Pr[ůu]m[ěe]rn[áa]/i.test(line)) { inMembers = false; return; }
            const when = at || nowCas;

            const mem = inMembers && line.match(MEMBER);
            if (mem && !/\s[\d.,]+\s*[kM]\s/.test(line)) {
                shown[mem[1]] = { hodnost: Number(mem[4]), at: when };
                return;
            }
            if (inDgen && !/km2?\s/.test(line)) {
                const d = line.match(DGEN);
                if (d) dgen[d[1]] = { xp: plain(d[2]), at: when };
                return;
            }
            ROW.lastIndex = 0;
            let m;
            while ((m = ROW.exec(line)) !== null) {
                const xp = xpRange(m[2], m[3]);
                const pr = xpRange(m[4], m[5]);
                if (!xp) continue;
                const rank = m[6] === '?' ? null : Number(m[6]);
                if (!m[3]) {
                    // An exact figure: experience in the alliance, a lower bound.
                    dgen[m[1]] = { xp: xp.xp, at: when };
                    if (rank) shown[m[1]] = { hodnost: rank, at: when };
                    continue;
                }
                const zisky = m[7] !== undefined ? parseFloat(m[7].replace(',', '.')) : null;
                rounded[m[1]] = Object.assign(xp, { prestiz: pr ? pr.xp : null, hodnost: rank, at: when,
                    zisky: Number.isFinite(zisky) ? zisky : null });
            }
        });

        const out = {};
        const ids = new Set([...Object.keys(rounded), ...Object.keys(dgen), ...Object.keys(shown)]);
        ids.forEach(id => {
            const r = rounded[id], d = dgen[id], sh = shown[id];
            const rank = sh ? sh.hodnost : r ? r.hodnost : null;
            // Without a rank or a žebříček figure there is no upper bound.
            if (!rank && !r) return;
            let lo = r ? r.lo : 0, hi = r ? r.hi : Infinity;
            if (rank) {
                const next = RANKS.find(x => x.n === rank + 1);
                lo = Math.max(lo, rankMin(rank));
                hi = Math.min(hi, next ? next.min - 1 : Infinity);
            }
            if (d && d.xp <= hi) lo = Math.max(lo, d.xp);
            if (lo > hi) { lo = r ? r.lo : lo; hi = r ? r.hi : hi; }
            const at = [r && r.at, d && d.at, sh && sh.at].filter(Boolean).sort().pop();
            out[id] = {
                id: Number(id), lo, hi,
                xp: Number.isFinite(hi) ? (r ? Math.min(Math.max(r.xp, lo), hi) : (lo + hi) / 2) : lo,
                prestiz: r ? r.prestiz : null,
                hodnost: rank || rankFor(lo).n,
                at,
            };
            // Sesvačenost from the same žebříček row, with that row's time.
            if (r && r.zisky !== null && r.zisky !== undefined) {
                out[id].sesvacenost = Math.round((100 - r.zisky) * 10) / 10;
                out[id].sesvacenost_at = r.at;
            }
        });
        return out;
    }

    /**
     * Hodnost of both sides at the moment of each attack. Every value written
     * is marked certain (`hodnost_*_jiste` = 1) or an estimate (0); an
     * estimate weighs 0.2 in fits instead of 1 (see scopeFor).
     *
     * Attacker (an ally): today's rank experience minus every gain in that
     * ally's archive from the attack on - its own XP included, since the rank
     * during an attack is the one before its XP is added. Only gains up to the
     * moment the experience was read count. A rounded figure ("46k") and gains
     * the Útoky tab does not show (spy operations, rockets; `neviditelne`)
     * make a range; if a rank threshold falls inside it, the rank in the
     * middle of the range is written as an estimate.
     *
     * Defender (an enemy): their archive is not ours to see, so only today's
     * rank is known. Our XP from every attack on them from this one on stands
     * in for what they gained since. If today's figure minus that is still at
     * least `rezerva` past the rank's threshold, the rank is certain. Closer,
     * they may have crossed it during these very attacks: below the threshold
     * the attack is put at the previous rank, otherwise at today's - either
     * way only as an estimate.
     *
     * Only attacks within `okno` hours of the reading are touched. A value
     * this function wrote (marked certain or estimate) is worked out again by
     * a newer reading; one typed in by hand (no mark) is never overwritten.
     */
    /**
     * The rank rule as the presets use it (the user's reading of help 6.2.6,
     * 2026-11-26): an attacker of rank 5 or more leading the defender by `lead`
     * ranks loses (lead - 1) * 5 % of the XP, at most 20 %; a lead of one costs
     * nothing, and a higher-ranked defender gives no bonus. Returns the change
     * in % (0 or negative).
     */
    function rankPenalty(hu, hd) {
        const u = Number(hu), d = Number(hd);
        if (!Number.isFinite(u) || !Number.isFinite(d) || u < 5 || u - d < 2) return 0;
        return -Math.min(20, (u - d - 1) * 5);
    }

    /**
     * Whether a guessed hodnost could change the attack's XP: some side's rank
     * is only an estimate, and one rank either way would change the presets'
     * penalty (rankPenalty: 5 % per rank the attacker leads beyond the first,
     * from his rank 5, at most 20 %). Such an attack is left out of fits - guessed ranks were
     * often a rank or two off (2026-11-24: of the 8 guesses that exact readings
     * pin down, 7 were wrong; leading by 2-3 on a guessed defender put rounds
     * at 1.09-1.22).
     */
    function rankUnsure(rec) {
        if (!rec) return false;
        const hu = Number(rec.hodnost_utocnik), hd = Number(rec.hodnost_obrance);
        if (!Number.isFinite(hu) || !Number.isFinite(hd)) return false;
        const pen = (u, d) => -rankPenalty(u, d);
        const now = pen(hu, hd);
        const guessU = rec.hodnost_utocnik_jiste === 0, guessD = rec.hodnost_obrance_jiste === 0;
        if (!guessU && !guessD) return false;
        const tries = [];
        if (guessU) tries.push([hu - 1, hd], [hu + 1, hd]);
        if (guessD) tries.push([hu, hd - 1], [hu, hd + 1]);
        return tries.some(([u, d]) => pen(u, d) !== now);
    }

    /**
     * Share of the attacker's XP the defender gets for the same attack.
     * Outlogs vs Conopí (20.11.2026, Conopí only defended): 57 206 / 169 568
     * = 0.337; our own defence messages in the new age, noční: median 0.337
     * (115 attacks, middle half 0.27-0.43), týl 0.39.
     */
    const DEFENCE_SHARE = 1 / 3;

    function applyHodnost(records, xpEvents, zebricek, opts) {
        // Spy operations and rockets add rank experience too, but too little
        // to matter - so by default nothing is allowed for gains the Útoky
        // tab does not show. With an exact figure the attacker's rank is then
        // exact; only a rounded žebříček figure leaves a range.
        const o = Object.assign({ okno: 72, rezerva: 5000, neviditelne: 0 }, opts || {});
        const empty = v => v === null || v === undefined || v === '';
        // Anything this function worked out (marked 0 or 1) is worked out again
        // from the newest reading - the rules got better (2026-10-30: a defender
        // past a threshold today may not have been at the start of a big round).
        // A value without the mark was typed in by someone and stays.
        const writable = (rec, k) => empty(rec[k]) || rec[k + '_jiste'] === 0 || rec[k + '_jiste'] === 1;
        const put = (rec, k, value, sure) => { rec[k] = value; rec[k + '_jiste'] = sure ? 1 : 0; };
        const byAlly = new Map();
        (xpEvents || []).forEach(e => {
            if (!byAlly.has(e.utocnik_id)) byAlly.set(e.utocnik_id, []);
            byAlly.get(e.utocnik_id).push(e);
        });
        const attacks = (records || []).filter(isAttack);

        const res = { utocnik: 0, obrance: 0, odhad: 0 };
        attacks.forEach(rec => {
            if (!rec.cas) return;
            const atk = rec.utocnik_id ? zebricek[rec.utocnik_id] : null;
            const def = rec.cil_id ? zebricek[rec.cil_id] : null;

            if (atk && writable(rec, 'hodnost_utocnik') && inWindow(rec.cas, atk.at, o.okno)) {
                const events = byAlly.get(rec.utocnik_id) || [];
                // The attack's own row must be among the gains, or the list
                // does not reach back far enough to start from.
                if (events.some(e => e.cas === rec.cas && e.xp === rec.xp)) {
                    const sum = events.filter(e => e.cas >= rec.cas && e.cas <= atk.at).reduce((a, e) => a + e.xp, 0);
                    const from = atk.lo - sum - o.neviditelne;
                    const to = atk.hi - sum;
                    const lo = rankFor(from);
                    const sure = lo.n === rankFor(to).n;
                    put(rec, 'hodnost_utocnik', sure ? lo.n : rankFor((from + to) / 2).n, sure);
                    if (sure) res.utocnik++; else res.odhad++;
                }
            }

            if (def && writable(rec, 'hodnost_obrance') && inWindow(rec.cas, def.at, o.okno)) {
                const now = def.hodnost || rankFor(def.lo).n;
                // What the defender gained from this attack on, judged by our
                // XP from every attack on them since - a round of ours now
                // gives a defender 50-100k, so "past the threshold today" no
                // longer means "past it at the start of the round" (2026-10-30).
                // A defender gains about a third of what the attacker gets
                // (DEFENCE_SHARE): counting all of it put defenders a rank or
                // two too low and made our attackers look further ahead.
                const hits = attacks
                    .filter(r => r.cil_id === rec.cil_id && r.cas >= rec.cas && r.cas <= def.at)
                    .map(r => (Number(r.xp) || 0) * DEFENCE_SHARE);
                // But from hodnost 12 on a defence brings no experience (the
                // user, 2026-11-04). One further past 1.5M than any single
                // attack of ours could carry them was past it before all of
                // them, and none has moved them since.
                const gained = def.lo - rankMin(12) >= Math.max(0, ...hits)
                    ? 0 : hits.reduce((a, x) => a + x, 0);
                if (def.lo - gained - rankMin(now) >= o.rezerva) {
                    put(rec, 'hodnost_obrance', now, true);
                    res.obrance++;
                } else {
                    const before = def.xp - gained < rankMin(now) && now > 1 ? now - 1 : now;
                    put(rec, 'hodnost_obrance', before, false);
                    res.odhad++;
                }
            }
        });
        return res;
    }

    /**
     * Sesvačenost of both sides of each attack, from the žebříček (see
     * parseZebricek): `sesvacenost_utocnik` (our side's own) and
     * `sesvacenost_obrance` (the target's), in %, each with `_h` = hours from
     * the attack to the reading (negative: read before it). It moves fast -
     * every successful normal attack on a country adds up to 20 %, every turn
     * it plays and every 2 h take 1 % off (help 6.2.3) - so only a reading
     * within `okno` hours is written, and a closer reading replaces a farther
     * one. Collected to test whether the attacker's own or the target's
     * sesvačenost changes XP (the user's two ideas, 2026-11-26); nothing in
     * the presets uses it. `readings` is parseZebricek's output, or per
     * country a list of { sesvacenost, at } (every reading of a session).
     * Returns { utocnik, obrance } - values written.
     */
    function applySesvacenost(records, readings, opts) {
        const o = Object.assign({ okno: 12 }, opts || {});
        const res = { utocnik: 0, obrance: 0 };
        (records || []).filter(isAttack).forEach(rec => {
            const t = casDate(rec.cas);
            if (!t) return;
            [['utocnik', rec.utocnik_id], ['obrance', rec.cil_id]].forEach(([side, id]) => {
                const z = id && readings ? readings[id] : null;
                if (!z) return;
                // The reading closest to the attack.
                let h = null, value = null;
                (Array.isArray(z) ? z : [z]).forEach(r => {
                    const at = r && Number.isFinite(r.sesvacenost) ? casDate(r.sesvacenost_at || r.at) : null;
                    if (!at) return;
                    const dh = Math.round((at - t) / 360e3) / 10;
                    if (h === null || Math.abs(dh) < Math.abs(h)) { h = dh; value = r.sesvacenost; }
                });
                if (h === null || Math.abs(h) > o.okno) return;
                const k = 'sesvacenost_' + side;
                const had = rec[k] !== null && rec[k] !== undefined && rec[k] !== '';
                const hadH = Number(rec[k + '_h']);
                if (had && Number.isFinite(hadH) && Math.abs(hadH) <= Math.abs(h)) return;
                rec[k] = value;
                rec[k + '_h'] = h;
                res[side]++;
            });
        });
        return res;
    }

    /**
     * The attacker's rank experience just before each attack: an exact
     * reading (the alliance's "Zkušenosti" with the žebříček, parseZebricek;
     * a range of at most `presnost`) taken after the attack, minus everything
     * he gained from the attack on. The gains are his archive rows
     * (xpEvents) when they reach back to the attack, else the store's own
     * records of him - attacks, conquests, defences and help (a defence
     * brings nothing from hodnost 12 on). Only a reading within `okno` hours
     * is used, and a closer one replaces a farther one. Writes `xp_utocnik`
     * (the middle of the range) and `xp_utocnik_h` (hours from the attack to
     * the reading). The page compares it with the attacker's prestiž
     * (`marze`, `pod_carou`): #95's nálety on #76 on 30.11. drop the moment
     * his XP passes his prestiž, between +10.4k and -6.7k (2026-12-01).
     * Returns { utocnik } - values written.
     */
    function applyXpPred(records, xpEvents, zebricek, opts) {
        const o = Object.assign({ okno: 72, presnost: 2000 }, opts || {});
        const all = records || [];
        const empty = v => v === null || v === undefined || v === '';
        const defence = r => r && (r.druh === 'obrana' || r.druh === 'pomoc');
        const defKeys = new Set(all.filter(defence).map(r => `${r.cil_id}|${r.cas}|${r.xp}`));
        const byAlly = new Map();
        (xpEvents || []).forEach(e => {
            const k = Number(e.utocnik_id);
            if (!byAlly.has(k)) byAlly.set(k, []);
            byAlly.get(k).push(e);
        });
        const res = { utocnik: 0 };
        all.filter(isAttack).forEach(rec => {
            const id = Number(rec.utocnik_id);
            const z = id && zebricek ? zebricek[id] : null;
            if (!z || !z.at || !rec.cas || !Number.isFinite(z.lo) || !Number.isFinite(z.hi) || z.hi - z.lo > o.presnost) return;
            const t = casDate(rec.cas), at = casDate(z.at);
            if (!t || !at) return;
            const h = Math.round((at - t) / 360e3) / 10;
            if (h < 0 || h > o.okno) return;
            const big = z.lo >= rankMin(12);
            let events = byAlly.get(id) || [];
            if (!events.some(e => e.cas === rec.cas && Number(e.xp) === Number(rec.xp))) {
                events = all.filter(r => r && r.cas && Number(r.xp) > 0
                    && (defence(r) ? Number(r.cil_id) === id : (isAttack(r) || r.druh === 'dobyvani') && Number(r.utocnik_id) === id))
                    .map(r => ({ cas: r.cas, xp: Number(r.xp), obrana: defence(r) }));
            }
            const sum = events
                .filter(e => e.cas >= rec.cas && e.cas <= z.at
                    && !(big && (e.obrana || defKeys.has(`${id}|${e.cas}|${e.xp}`))))
                .reduce((a, e) => a + Number(e.xp), 0);
            const hadH = Number(rec.xp_utocnik_h);
            if (!empty(rec.xp_utocnik) && !empty(rec.xp_utocnik_h) && Number.isFinite(hadH) && Math.abs(hadH) <= Math.abs(h)) return;
            rec.xp_utocnik = Math.round((z.lo + z.hi) / 2 - sum);
            rec.xp_utocnik_h = h;
            res.utocnik++;
        });
        return res;
    }

    /**
     * The attacker's rank experience before an attack, from the moment he
     * reached a rank - for attacks with no žebříček reading (applyXpPred
     * reads only within 72 h, and attacks stored before 2.12. never got one).
     * A rank is a threshold of experience (RANKS), so where an ally's certain
     * hodnost goes up by one between two of his attacks, his XP passed that
     * threshold in between: before the later attack it was the threshold plus
     * at most what came in between. From such a moment the store's own
     * records of him (attacks, conquests, defences and help - a defence brings
     * nothing from hodnost 12 on) are added or taken away up to each attack
     * within `okno` hours; the nearest moment counts. Moments whose gap is
     * over `mezera` are too loose and skipped. Checked against attacks with a
     * reading (2026-12-04): median 1.1k lower, 438 of 440 on the same side of
     * the prestiž line. #36 on 25.11. 21:58-22:06 is past the line, then
     * before it twice as his prestiž runs ahead, then past it again - exactly
     * where his XP drops by the line's 15 %.
     *
     * Kept in memory only (recomputed from the store on every load), as
     * `xp_utocnik_odhad` with `xp_utocnik_odhad_h` (hours from the attack to
     * the moment); a value from a reading (`xp_utocnik`) always comes first.
     * Returns { utocnik } - attacks given an estimate.
     */
    function applyXpFromRanks(records, opts) {
        const o = Object.assign({ okno: 72, mezera: 20000 }, opts || {});
        const all = records || [];
        const defence = r => r && (r.druh === 'obrana' || r.druh === 'pomoc');
        const certain = r => isAttack(r) && Number(r.hodnost_utocnik_jiste) === 1 && Number(r.hodnost_utocnik) > 0;
        const byAlly = new Map();
        const add = (id, e) => { if (!id) return; if (!byAlly.has(id)) byAlly.set(id, []); byAlly.get(id).push(e); };
        all.forEach(r => {
            if (!r) return;
            delete r.xp_utocnik_odhad; delete r.xp_utocnik_odhad_h;
            const t = casDate(r.cas);
            if (!t || !(Number(r.xp) > 0)) return;
            if (defence(r)) add(Number(r.cil_id), { t, xp: Number(r.xp), obrana: true });
            else if (isAttack(r) || r.druh === 'dobyvani') add(Number(r.utocnik_id), { t, xp: Number(r.xp), rec: isAttack(r) ? r : null });
        });
        const res = { utocnik: 0 };
        byAlly.forEach(list => {
            list.sort((a, b) => a.t - b.t);
            // Running total of his gains; a new age (his rank falls) starts again.
            let sum = 0, rank = 0, seg = 0;
            list.forEach(e => {
                if (e.rec && certain(e.rec)) {
                    const n = Number(e.rec.hodnost_utocnik);
                    if (n < rank) { seg++; sum = 0; }
                    rank = n;
                }
                e.seg = seg; e.before = sum;
                if (!(e.obrana && rank >= 12)) sum += e.xp;
            });
            const sure = list.filter(e => e.rec && certain(e.rec));
            const moments = [];
            for (let i = 1; i < sure.length; i++) {
                const a = sure[i - 1], b = sure[i];
                if (a.seg !== b.seg || Number(b.rec.hodnost_utocnik) !== Number(a.rec.hodnost_utocnik) + 1) continue;
                const gap = b.before - a.before;
                if (gap > o.mezera) continue;
                moments.push({ t: b.t, seg: b.seg, before: b.before, xp: rankMin(Number(b.rec.hodnost_utocnik)) + gap / 2 });
            }
            if (!moments.length) return;
            list.forEach(e => {
                if (!e.rec) return;
                let best = null;
                moments.forEach(m => {
                    if (m.seg !== e.seg) return;
                    const h = (m.t - e.t) / 3600e3;
                    if (Math.abs(h) <= o.okno && (!best || Math.abs(h) < Math.abs(best.h))) best = { h, m };
                });
                if (!best) return;
                e.rec.xp_utocnik_odhad = Math.round(best.m.xp + (e.before - best.m.before));
                e.rec.xp_utocnik_odhad_h = Math.round(best.h * 10) / 10;
                res.utocnik++;
            });
        });
        return res;
    }

    /** True when `cas` lies within `hours` before `at` (both "YYYY-MM-DD HH:MM:SS"). */
    function inWindow(cas, at, hours) {
        const a = casDate(cas), b = casDate(at);
        if (!a || !b) return false;
        return a <= b && b - a <= hours * 3600 * 1000;
    }

    /** "1.6" / "1,6" -> 1.6 ; grab() would read the dot as a separator. */
    function pct(text, re) {
        const m = String(text).match(re);
        if (!m) return null;
        const v = parseFloat(String(m[1]).replace(',', '.'));
        return Number.isFinite(v) ? v : null;
    }

    /**
     * Which unit the attacker loses, per attack type (manual 6.2). Their prestiž
     * is NOT the same: a tank is worth 5 and a mech 2.7, so weighting every
     * attacker loss at the mech rate is simply wrong outside noční tažení.
     */
    const ATTACKER_UNIT = {
        nocni: 'mechove',
        tyl: 'tanky',
        nalet: 'stihacky',
        bombardovani: 'stihacky',
        partyzansky: 'vojaci',
        bunkry: 'vojaci',
    };

    /**
     * Parse a country profile (index.php?p=najit&s=najitzem&hid=NN).
     *
     * This is the only page that states the HODNOST outright, and the only one
     * carrying SESVAČENOST - the falling return on repeatedly hitting the same
     * target, which is a strong candidate for the drift seen within a round.
     */
    function parseZeme(html) {
        const t = htmlToText(html);
        const out = {};

        const head = t.match(/([^\n(]{1,60}?)\s*\(#(\d+)\)\s*\[([^\]]*)\]\s*-\s*(\S+)/);
        if (head) {
            out.zeme = head[1].trim();
            out.id = Number(head[2]);
            out.aliance = head[3].trim();
            out.hrac = head[4].trim();
        }

        const field = re => { const m = t.match(re); return m ? m[1].trim() : null; };

        out.vlada = field(/St[áa]tn[íi]\s+z[řr][íi]zen[íi]\s*\t*\s*([A-Za-zÁ-Žá-ž]+)/i);
        out.prestiz = num(field(/Prestiž\s*\t*\s*([\d\s]+)/i));
        out.rozloha = num(field(/Rozloha\s*\t*\s*([\d\s]+)\s*km/i));

        // "o 51% nižší zisky"
        const ses = t.match(/Sesva[čc]enost[\s\S]{0,40}?o\s*([\d.,]+)\s*%/i);
        out.sesvacenost = ses ? parseFloat(ses[1].replace(',', '.')) : null;

        // "Hodnost získaná ve válkách WG:  Farmář (1)"
        const h = t.match(/Hodnost[^\n]{0,40}?:\s*([^\n(]{1,40}?)\s*\((\d+)\)/i);
        if (h) { out.hodnost_nazev = h[1].trim(); out.hodnost = Number(h[2]); }

        return out;
    }

    function scopeFor(rec, settings) {
        const s = settings || {};
        const out = Object.create(null);

        [
            'zabito_vojaci', 'zabito_tanky', 'zabito_stihacky', 'zabito_bunkry',
            'zabito_celkem', 'zakladny', 'ztraty_utocnik', 'ztraty_obrance', 'xp', 'zabito_agenti',
            'ztraty_vojaci', 'ztraty_tanky', 'ztraty_stihacky', 'ztraty_mechove', 'zabrano_km2', 'zabrano_budovy',
        ].forEach(k => { if (rec[k] !== null && rec[k] !== undefined) out[k] = rec[k]; });
        // Readiness taken from the defender (týl, partisan); 0 where the message has none.
        out.pripravenost_pokles = Number(rec.pripravenost_pokles) || 0;
        // Sesvačenost (%) of the attacker and of the target near the attack,
        // with the hours to that žebříček reading; NaN when none was read close.
        ['sesvacenost_utocnik', 'sesvacenost_obrance', 'sesvacenost_utocnik_h', 'sesvacenost_obrance_h',
         'xp_utocnik', 'xp_utocnik_h'].forEach(k => {
            const v = rec[k];
            out[k] = v === null || v === undefined || v === '' ? NaN : Number(v);
        });
        // The attacker's own prestiž against his XP just before the attack
        // (applyXpPred); NaN without either. pod_carou = 1 once XP is higher,
        // else 0 - also when unknown (marze_znama = 0), so a formula using it
        // keeps every attack: the engine drops a point whose variable has no
        // value, and with only a few attacks read the plot lost most rounds
        // (the user, 2026-12-01).
        // Without a reading, the estimate from his rank-ups (applyXpFromRanks)
        // stands in; xp_z_hodnosti = 1 says so.
        {
            const odhad = rec.xp_utocnik_odhad;
            const fromRanks = !Number.isFinite(out.xp_utocnik) && odhad !== null && odhad !== undefined && odhad !== ''
                && Number.isFinite(Number(odhad));
            if (fromRanks) { out.xp_utocnik = Number(odhad); out.xp_utocnik_h = Number(rec.xp_utocnik_odhad_h); }
            out.xp_z_hodnosti = fromRanks ? 1 : 0;
        }
        {
            const pa = rec.prestiz_utocnik === null || rec.prestiz_utocnik === undefined || rec.prestiz_utocnik === ''
                ? NaN : Number(rec.prestiz_utocnik);
            out.marze = pa - out.xp_utocnik;
            out.marze_znama = Number.isFinite(out.marze) ? 1 : 0;
            out.pod_carou = out.marze_znama && out.marze < 0 ? 1 : 0;
            // past 2x: XP before the attack above twice his prestiž; the game cuts noční XP again there (9.12)
            out.pod_2_carou = out.marze_znama && out.xp_utocnik > 2 * pa ? 1 : 0;
        }

        const P = (s.prestigeValues && typeof s.prestigeValues === 'object')
            ? s.prestigeValues : PRESTIGE_VALUES;
        const v = k => Number(rec[k]) || 0;

        // The defender's losses. In a noční tažení these are mechs, which the
        // message reports separately from the units it lists as "zlikvidovat",
        // so they must be ADDED to the body count. In týl and nálet the same
        // number is already one of the zabito_* fields, so adding it again
        // would count the defender's dead twice - at two different rates.
        const defenderInZabito = rec.typ === 'tyl' || rec.typ === 'nalet' || rec.typ === 'bombardovani'
            || rec.typ === 'partyzansky' || rec.typ === 'bunkry';
        out.zabito_mechove = defenderInZabito ? 0 : v('ztraty_obrance');
        out.zabito_obrance_kusu = v('ztraty_obrance');
        out.ztraty_mechove_utocnik = v('ztraty_utocnik');   // kept: old name
        out.ztraty_utocnik_kusu = v('ztraty_utocnik');
        const atkUnit = ATTACKER_UNIT[rec.typ] || 'mechove';
        const atkRate = P[atkUnit] || 0;

        // Plain head count, now including the defending mechs.
        out.zabito_vse = v('zabito_vojaci') + v('zabito_tanky') + v('zabito_stihacky')
                       + v('zabito_bunkry') + out.zabito_mechove;

        // Body count valued by prestiž per unit - a tank is worth five soldiers.
        out.zabito_prestiz = v('zabito_vojaci') * (P.vojaci || 0)
                           + v('zabito_tanky') * (P.tanky || 0)
                           + v('zabito_stihacky') * (P.stihacky || 0)
                           + v('zabito_bunkry') * (P.bunkry || 0)
                           + v('zabito_agenti') * (P.agenti || 0)
                           + out.zabito_mechove * (P.mechove || 0);

        // What we lost, valued the same way. Most attacks lose one kind of
        // unit (ATTACKER_UNIT); a conquest reports four, each priced on its own.
        const perUnit = ['ztraty_vojaci', 'ztraty_tanky', 'ztraty_stihacky', 'ztraty_mechove']
            .some(k => rec[k] !== null && rec[k] !== undefined);
        const ourPrestiz = perUnit
            ? v('ztraty_vojaci') * (P.vojaci || 0) + v('ztraty_tanky') * (P.tanky || 0)
              + v('ztraty_stihacky') * (P.stihacky || 0) + v('ztraty_mechove') * (P.mechove || 0)
            : out.ztraty_utocnik_kusu * atkRate;

        // Land and buildings a conquest took - 0 for every other attack.
        out.zabrano_prestiz = v('zabrano_km2') * (P.rozloha || 0) + v('zabrano_budovy') * (P.budovy || 0);

        // 1 unless the attack was beaten off or failed.
        out.uspech = rec.uspech === 0 ? 0 : 1;

        // Hours since the war with the target's alliance began, when the
        // wars are known (settings.valky, from the collector or a paste).
        const wh = warHours(rec, s.valky);
        if (wh !== null) out.valka_hodin = wh;
        out.valka_prvni_hodina = firstFullWarHour(rec, s.valky);
        // 0.5 in a just-declared war, 1.1 in the first full hour, 1/3 outside
        // war (no alliance, or listed in the context's bezValky), else 1.
        out.valka_xp = warXp(rec, s.valky, s.bezValky);
        // 1 when the target has an alliance but neither a war with it nor
        // "no war" is known - valka_xp then assumes war (1).
        out.valka_neznama = rec.cil_aliance && wh === null && !outsideWar(rec, s.bezValky) ? 1 : 0;

        // Our defences (enemy attacks on us): our XP as the defender. Prestiž
        // is as stored: prestiz_utocnik = the enemy, prestiz_obrance = us.
        const dl = rec.druh === 'obrana' ? defenceLosses(rec) : null;
        out.obrana = rec.druh === 'obrana' ? 1 : 0;
        out.obrana_nase_ztraty = dl ? dl.ours : 0;
        out.obrana_ztraty_nepritele = dl ? dl.theirs : 0;
        out.odrazeno = dl && dl.repelled ? 1 : 0;
        // Tajemství mozku of the DEFENDING country (us, in a defence).
        out.mozek_obrance = mozekFor({ utocnik_id: rec.cil_id, cas: rec.cas }, s.mozek);

        // Tajemství mozku: the attacker's XP × 1.25 (settings.mozek).
        out.mozek = mozekFor(rec, s.mozek);

        // Same, but counting the attacker's own dead as well.
        out.ztraty_prestiz_celkem = out.zabito_prestiz + ourPrestiz;

        // Plain attacker_/defender_ names, so an equation reads the way you
        // would say it out loud: attack_mech + defense_mech * 2 + ...
        // Type-neutral names. The unit that dies depends on the attack -
        // mechs in noční tažení, tanks in týl, fighters in nálet - so naming
        // these "mech" was wrong everywhere but noční tažení.
        out.attack_lost    = out.ztraty_utocnik_kusu;     // our units lost
        out.defense_lost   = out.zabito_obrance_kusu;     // their units lost
        out.attack_mech    = out.ztraty_utocnik_kusu;     // old name, kept
        out.defense_mech   = out.zabito_obrance_kusu;     // old name, kept
        out.defense_vojaci   = v('zabito_vojaci');
        out.defense_tanky    = v('zabito_tanky');
        out.defense_stihacky = v('zabito_stihacky');
        out.defense_bunkry   = v('zabito_bunkry');
        out.defense_zakladny = v('zakladny');
        out.defense_all    = out.zabito_vse;
        out.attack_prestiz  = ourPrestiz;
        // Prestiž of one unit we lose; for a conquest the average of its mix.
        out.attack_jednotka_cena = perUnit
            ? (out.ztraty_utocnik_kusu ? ourPrestiz / out.ztraty_utocnik_kusu : 0)
            : atkRate;
        // Military bases destroyed - buildings, 5 prestiž each. Fitting XP
        // within rounds of noční tažení, leaving them out costs ±3.6 % instead
        // of ±1.2 %.
        out.zakladny_prestiz = v('zakladny') * (P.budovy || 0);
        // Energy a partisan attack burnt (MWh), 0.02 prestiž per MWh. Small:
        // the median partisan burns none, the largest fire is ~6 % of the
        // prestiž the attack took.
        out.defense_energie = rec.typ === 'partyzansky' ? (energyBurnt(rec.raw) || 0) : 0;
        out.energie_prestiz = out.defense_energie * (P.energie || 0);
        // What they lost: units, bases, burnt energy, and in a conquest land and buildings.
        out.defense_prestiz = out.zabito_prestiz + out.zakladny_prestiz + out.energie_prestiz + out.zabrano_prestiz;

        // Prestiž and hodnost are per-attack in the game, but the message log
        // does not carry them. A record may have its own values; otherwise the
        // page-wide defaults stand in, and the record is down-weighted so a fit
        // does not treat a guess as hard data.
        const pick = (recKey, defKey) => {
            const own = rec[recKey];
            if (own !== null && own !== undefined && own !== '' && Number.isFinite(Number(own))) {
                return { value: Number(own), own: true };
            }
            return { value: Number(s[defKey]) || 0, own: false };
        };

        const pu = pick('prestiz_utocnik', 'prestizUtocnik');
        const po = pick('prestiz_obrance', 'prestizObrance');
        const hu = pick('hodnost_utocnik', 'hodnostUtocnik');
        const ho = pick('hodnost_obrance', 'hodnostObrance');

        out.prestiz_utocnik = pu.value;
        out.prestiz_obrance = po.value;
        out.hodnost_utocnik = hu.value;
        out.hodnost_obrance = ho.value;

        // 1 when every figure is the record's own, DEFAULT_WEIGHT when any of
        // them is a stand-in - or a hodnost that is only an estimate.
        out.vlastni_hodnoty = (pu.own && po.own && hu.own && ho.own) ? 1 : 0;
        out.hodnost_jista = (rec.hodnost_utocnik_jiste === 0 || rec.hodnost_obrance_jiste === 0) ? 0 : 1;
        out.vaha = (out.vlastni_hodnoty && out.hodnost_jista) ? 1 : DEFAULT_WEIGHT;

        // Manual 6.2.6: (hodnost obránce - hodnost útočníka) * 5, capped +-20 %,
        // effective only from attacker rank 5 and when the gap exceeds 1.
        const gap = out.hodnost_obrance - out.hodnost_utocnik;
        out.hodnost_bonus = (out.hodnost_utocnik >= 5 && Math.abs(gap) > 1)
            ? Math.max(-20, Math.min(20, gap * 5))
            : 0;
        // The user's reading of the same rule, as a penalty only: the first
        // rank of the lead never counts - (lead - 1) * 5 %, at most 20 %, from
        // attacker rank 5. The presets use it since 2026-11-26: noční at a lead
        // of 2-3 sit flat under it and ~5 % high under the literal rule (same
        // attacker's lead-1 rounds that day, 4 attacker-days, t ~ 3), and
        // #83's own rank-up on 8.10 (lead 1 -> 2) steps x0.949 (x0.95 vs x0.90).
        out.hodnost_postih = rankPenalty(out.hodnost_utocnik, out.hodnost_obrance);
        // Rank 15 (Ničitel populace, 3 400k XP in the age) and up: +5 % XP
        // from attacks and defences (help; the user, 16.12.2026, reaching it).
        // hodnost_xp: the attacker's, for his attack XP; hodnost_xp_obrance:
        // the defender's, for our XP in a defence. Higher ranks: +5 % as well
        // until something else is known.
        out.hodnost_xp = out.hodnost_utocnik >= 15 ? 1.05 : 1;
        out.hodnost_xp_obrance = out.hodnost_obrance >= 15 ? 1.05 : 1;

        out.prestiz_pomer = out.prestiz_utocnik > 0
            ? out.prestiz_obrance / out.prestiz_utocnik
            : 0;

        return out;
    }

    return {
        TYPES,
        detectType,
        typeLabel,
        parseLine,
        parsePaste,
        htmlToText,
        parseZeme,
        signature,
        AttackStore,
        scopeFor,
        num,
        DEFAULT_WEIGHT,
        PRESTIGE_VALUES,
        PRESTIGE_TABLE,
        parseKonflikty,
        applyKonflikty,
        parseZebricek,
        applyHodnost,
        applySesvacenost,
        applyXpPred,
        applyXpFromRanks,
        parseOther,
        isAttack,
        upgradeConquests,
        markFailures,
        markDefences,
        fillReadiness,
        fillBunkers,
        fillFailedLosses,
        defenceLosses,
        energyBurnt,
        rankUnsure,
        rankPenalty,
        fillPreviousAgeAttacker,
        fillTypes,
        parseValky,
        mergeValky,
        warHours,
        firstFullWarHour,
        warXp,
        parseMozek,
        mozekFor,
        parseBezValky,
        outsideWar,
        uploadChunks,
        rankFor,
        RANKS,
        DEFENCE,
        casDate,
        prestigeNum,
        visiblePrestige,
        deadPrestige,
    };
});
