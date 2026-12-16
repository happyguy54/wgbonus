/* attacks.js - parsing the pasted attack log, and de-duplication. */
const path = require('path');
const { harness } = require('./helpers');
const A = require(path.join(__dirname, '..', 'attacks.js'));

const { ok, eq, section, done } = harness();

// Rows transcribed from the in-game log. Whitespace is deliberately varied to
// check the parser does not depend on exact spacing.
const SAMPLE = `10.9.2026\t12:12:14\tNašim mechům se podařilo během nočního tažení zemí Ankh-Morpork(#53)[HOLY] - mikrobbb zlikvidovat 6138 nepřipravených vojáků, 1244 tanků a 1303 stíhaček. S nimi bylo zničeno 102 vojenských základen. Zničeno bylo 6787 útočících a 4387 bránících mechů. Získáno 10251 zkušeností.
10.9.2026\t12:11:40\tNašim mechům se podařilo během nočního tažení zemí Ankh-Morpork(#53)[HOLY] - mikrobbb zlikvidovat 6672 nepřipravených vojáků, 1414 tanků a 1481 stíhaček. S nimi bylo zničeno 109 vojenských základen. Zničeno bylo 6892 útočících a 4569 bránících mechů. Získáno 11359 zkušeností.
10.9.2026\t12:03:17\tNašim mechům se podařilo během nočního tažení zemí mmimozemsky psychopat(#117)[HOLY] - dudi. zlikvidovat 5800 nepřipravených vojáků, 399 tanků a 58 stíhaček. S nimi bylo zničeno 68 vojenských základen. Zničeno bylo 10615 útočících a 4426 bránících mechů. Získáno 10080 zkušeností.`;

section('parse a single row');
{
    const r = A.parseLine(SAMPLE.split('\n')[0]);
    ok('row recognised', !!r);
    eq('timestamp', r.cas, '2026-09-10 12:12:14');
    eq('attack type', r.typ, 'nocni');
    eq('type label', r.typLabel, 'Noční tažení');
    eq('target country', r.cil_zeme, 'Ankh-Morpork');
    eq('target id', r.cil_id, 53);
    eq('target alliance', r.cil_aliance, 'HOLY');
    eq('target player', r.cil_hrac, 'mikrobbb');
    eq('killed soldiers', r.zabito_vojaci, 6138);
    eq('killed tanks', r.zabito_tanky, 1244);
    eq('killed fighters', r.zabito_stihacky, 1303);
    eq('bases destroyed', r.zakladny, 102);
    eq('attacker losses', r.ztraty_utocnik, 6787);
    eq('defender losses', r.ztraty_obrance, 4387);
    eq('experience', r.xp, 10251);
    eq('total killed', r.zabito_celkem, 6138 + 1244 + 1303);
}

section('parse a whole paste');
{
    const { records, skipped } = A.parsePaste(SAMPLE);
    eq('three rows', records.length, 3);
    eq('nothing skipped', skipped, 0);
    eq('second row xp', records[1].xp, 11359);
    eq('third row target', records[2].cil_zeme, 'mmimozemsky psychopat');
    eq('third row player', records[2].cil_hrac, 'dudi.');
    ok('all rows typed', records.every(r => r.typ === 'nocni'));
}

section('rows without experience are ignored, not guessed at');
{
    const junk = `ČAS\tZPRÁVA
Nějaká nesouvisející zpráva bez zkušeností.

10.9.2026 12:12:14 Našim mechům se podařilo během nočního tažení zemí X(#1)[A] - b zlikvidovat 1 vojáků. Získáno 5 zkušeností.`;
    const { records } = A.parsePaste(junk);
    eq('only the real row parsed', records.length, 1);
    eq('its xp', records[0].xp, 5);
    ok('a header line alone yields nothing', A.parseLine('ČAS ZPRÁVA') === null);
    ok('an empty line yields nothing', A.parseLine('') === null);
}

section('number formats');
{
    eq('plain', A.num('10251'), 10251);
    eq('space separated', A.num('10 251'), 10251);
    eq('non-breaking space', A.num('10 251'), 10251);
    eq('dot separated', A.num('10.251'), 10251);
    ok('garbage is null', A.num('abc') === null);
}

section('attack type detection');
{
    const t = s => (A.detectType(s) || {}).id || null;
    eq('noční tažení', t('během nočního tažení zemí'), 'nocni');
    eq('taktický nálet', t('při taktickém náletu na zem'), 'nalet');
    eq('partyzánský', t('partyzánským útokem'), 'partyzansky');
    eq('bombardování', t('bombardování měst'), 'bombardovani');
    ok('unknown text -> null', t('nic zajímavého') === null);
}

section('de-duplication');
{
    const store = new A.AttackStore();
    const { records } = A.parsePaste(SAMPLE);

    let res = store.addMany(records);
    eq('first paste adds all', res.added, 3);
    eq('no duplicates yet', res.duplicates, 0);

    // Pasting the identical log again must add nothing.
    res = store.addMany(A.parsePaste(SAMPLE).records);
    eq('second identical paste adds none', res.added, 0);
    eq('all flagged duplicate', res.duplicates, 3);
    eq('store still holds three', store.records.length, 3);

    // A genuinely different attack (different time and numbers) is kept.
    const other = A.parseLine('10.9.2026 13:00:00 Našim mechům se podařilo během nočního tažení zemí Ankh-Morpork(#53)[HOLY] - mikrobbb zlikvidovat 1 nepřipravených vojáků. Získáno 99 zkušeností.');
    ok('different attack is added', store.add(other));
    eq('store now holds four', store.records.length, 4);

    ok('removing works', store.remove(other.id));
    eq('back to three', store.records.length, 3);
}

section('same numbers at a different time are different attacks');
{
    const a = A.parseLine('10.9.2026 12:00:00 noční tažení zemí X(#1)[A] - b zlikvidovat 5 vojáků. Získáno 10 zkušeností.');
    const b = A.parseLine('10.9.2026 12:05:00 noční tažení zemí X(#1)[A] - b zlikvidovat 5 vojáků. Získáno 10 zkušeností.');
    ok('signatures differ', a.id !== b.id);
    const s = new A.AttackStore([a, b]);
    eq('both kept', s.records.length, 2);
}

section('grouping by type');
{
    const store = new A.AttackStore(A.parsePaste(SAMPLE).records);
    store.add(A.parseLine('10.9.2026 14:00:00 při taktickém náletu na zem Y(#2)[B] - c zlikvidovat 3 stíhaček. Získáno 42 zkušeností.'));
    const types = store.types();
    eq('two types present', types.length, 2);
    eq('noční tažení count', types.find(t => t.typ === 'nocni').count, 3);
    eq('nálet count', types.find(t => t.typ === 'nalet').count, 1);
    eq('byType filters', store.byType('nalet').length, 1);
    eq('byType(null) returns all', store.byType(null).length, 4);
}

section('formula scope, including the documented hodnost rule');
{
    const rec = A.parsePaste(SAMPLE).records[0];

    // Manual 6.2.6: (obránce - útočník) * 5, capped +-20 %, only from rank 5,
    // and a gap of 1 does not count.
    const s1 = A.scopeFor(rec, { hodnostUtocnik: 8, hodnostObrance: 4 });
    eq('rank 8 attacking rank 4 -> -20 %', s1.hodnost_bonus, -20);

    const s2 = A.scopeFor(rec, { hodnostUtocnik: 5, hodnostObrance: 8 });
    eq('rank 5 attacking rank 8 -> +15 %', s2.hodnost_bonus, 15);

    const s3 = A.scopeFor(rec, { hodnostUtocnik: 5, hodnostObrance: 12 });
    eq('capped at +20 %', s3.hodnost_bonus, 20);

    const s4 = A.scopeFor(rec, { hodnostUtocnik: 3, hodnostObrance: 10 });
    eq('below rank 5 the bonus does not apply', s4.hodnost_bonus, 0);

    const s5 = A.scopeFor(rec, { hodnostUtocnik: 7, hodnostObrance: 8 });
    eq('a gap of one does not count', s5.hodnost_bonus, 0);

    const s6 = A.scopeFor(rec, { prestizUtocnik: 2000000, prestizObrance: 1000000 });
    eq('prestige ratio', s6.prestiz_pomer, 0.5);

    ok('attack fields reach the scope', s1.xp === 10251 && s1.zabito_vojaci === 6138);
}


section('default prestiž/hodnost and fit weighting');
{
    const A = require('../attacks.js');
    const base = { xp: 1000, zabito_celkem: 50, ztraty_obrance: 20 };
    const settings = { prestizUtocnik: 1e6, prestizObrance: 5e5, hodnostUtocnik: 8, hodnostObrance: 6 };

    // No own values -> defaults are used and the record is down-weighted.
    const d = A.scopeFor({ ...base }, settings);
    eq('falls back to default prestiž', d.prestiz_utocnik, 1e6);
    eq('falls back to default hodnost', d.hodnost_obrance, 6);
    eq('flagged as not its own', d.vlastni_hodnoty, 0);
    eq('weight is 0.2', d.vaha, A.DEFAULT_WEIGHT);
    eq('DEFAULT_WEIGHT is 0.2', A.DEFAULT_WEIGHT, 0.2);

    // All four present on the record -> full weight, record wins over defaults.
    const own = A.scopeFor({
        ...base,
        prestiz_utocnik: 2e6, prestiz_obrance: 1e6,
        hodnost_utocnik: 10, hodnost_obrance: 9,
    }, settings);
    eq('record value overrides default', own.prestiz_utocnik, 2e6);
    eq('flagged as its own', own.vlastni_hodnoty, 1);
    eq('full weight', own.vaha, 1);

    // A partial record still counts as a guess.
    const part = A.scopeFor({ ...base, prestiz_utocnik: 2e6 }, settings);
    eq('partial own values are still down-weighted', part.vaha, A.DEFAULT_WEIGHT);
    eq('...but the known one is used', part.prestiz_utocnik, 2e6);
    eq('...and the rest defaulted', part.hodnost_utocnik, 8);
}

section('shipped seed data');
{
    const seed = JSON.parse(require('fs').readFileSync(__dirname + '/../attacks.seed.json', 'utf8'));
    eq('15 starter records', seed.records.length, 15);
    ok('all are noční tažení', seed.records.every(r => r.typ === 'nocni'));
    ok('every record has xp', seed.records.every(r => Number.isFinite(r.xp)));
    ok('every record has both losses',
        seed.records.every(r => Number.isFinite(r.ztraty_utocnik) && Number.isFinite(r.ztraty_obrance)));
    ok('no duplicate signatures', new Set(seed.records.map(r => r.id)).size === seed.records.length);

    // Spot-check the first and last rows against the log.
    const first = seed.records.find(r => r.cas.endsWith('12:12:14'));
    eq('first row xp', first.xp, 10251);
    eq('first row vojáci', first.zabito_vojaci, 6138);
    eq('first row attacker losses', first.ztraty_utocnik, 6787);
    const last = seed.records.find(r => r.cas.endsWith('12:01:51'));
    eq('last row xp', last.xp, 14768);
    eq('last row defender losses', last.ztraty_obrance, 6391);
}

section('prestiž-valued body count');
{
    const A = require('../attacks.js');
    eq('voják', A.PRESTIGE_VALUES.vojaci, 1);
    eq('mech', A.PRESTIGE_VALUES.mechove, 2.7);
    eq('stíhačka', A.PRESTIGE_VALUES.stihacky, 3.5);
    eq('bunkr', A.PRESTIGE_VALUES.bunkry, 3.5);
    eq('tank', A.PRESTIGE_VALUES.tanky, 5);

    const rec = { zabito_vojaci: 100, zabito_tanky: 10, zabito_stihacky: 4,
                  ztraty_utocnik: 50, ztraty_obrance: 20, xp: 999 };
    const sc = A.scopeFor(rec, {});

    eq('defending mechs are counted', sc.zabito_mechove, 20);
    eq('attacking mechs exposed separately', sc.ztraty_mechove_utocnik, 50);
    eq('head count includes mechs', sc.zabito_vse, 100 + 10 + 4 + 20);
    eq('prestiž weighting', sc.zabito_prestiz, 100 * 1 + 10 * 5 + 4 * 3.5 + 20 * 2.7);
    eq('own losses added', sc.ztraty_prestiz_celkem, sc.zabito_prestiz + 50 * 2.7);

    // The weights can be overridden from settings.
    const custom = A.scopeFor(rec, { prestigeValues: { vojaci: 2, tanky: 0, stihacky: 0, bunkry: 0, mechove: 0 } });
    eq('settings override the weights', custom.zabito_prestiz, 200);
}

section('konflikty parsing (prestiž per attack)');
{
    const A = require('../attacks.js');
    const text = [
        '15.09.', '08:59\tIzril(#115)[EJZ] - mazereon (zástupce) 94 1254k pr.',
        '---> Farmím pro Barunku(#103)[Yozzefy] - Kugis 79 1360k pr.\tNoční tažení',
        '56 voj.z. + 15218 jedn.',
        '15.09.', '08:47\tIzril(#115)[EJZ] - mazereon (zástupce) 94 1267k pr.',
        '---> kiLa Restů(#61)[.B.I.S.] - lugh 1885k pr.\tNoční tažení',
        '77 voj.z. + 8317 jedn.',
    ].join('\n');

    const rows = A.parseKonflikty(text, 2026);
    eq('two rows parsed', rows.length, 2);
    eq('time', rows[0].cas, '2026-09-15 08:59');
    eq('defender id', rows[0].obrance_id, 103);
    eq('attacker id', rows[0].utocnik_id, 115);
    eq('bases', rows[0].zakladny, 56);
    eq('units', rows[0].jednotky, 15218);

    // The rank number before the prestiž must not be swallowed into it.
    eq('attacker prestiž', rows[0].prestiz_utocnik, 1254000);
    eq('defender prestiž', rows[0].prestiz_obrance, 1360000);
    eq('defender without a rank number', rows[1].prestiz_obrance, 1885000);

    // Two attacks in one minute with exactly the same rounded prestiž: both
    // rows kept, the first under the id rows have always had.
    const twice = A.parseKonflikty([
        '07.10.', '10:19\tWorld(#52)[EJZ] - Apo 1 311k pr.', '---> Když(#108)[*MAFIE*] - koljum 569k pr.\tTaktický nálet', '45 voj.z.',
        '07.10.', '10:19\tWorld(#52)[EJZ] - Apo 1 311k pr.', '---> Když(#108)[*MAFIE*] - koljum 569k pr.\tTaktický nálet', '43 voj.z.',
    ].join('\n'), 2026);
    eq('identical rows in one minute keep separate ids', twice.map(r => r.id).join(' ; '),
        '2026-10-07 10:19|108|569000|311000 ; 2026-10-07 10:19|108|569000|311000|2');
    const pair = [1, 2].map(i => ({ id: 'n' + i, cas: '2026-10-07 10:19:' + (10 * i), typ: 'nalet', utocnik_id: 52, cil_id: 108, xp: 900 }));
    eq('so both attacks of that minute get prestiž', A.applyKonflikty(pair, twice).matched, 2);
    // Two collector runs pasted together: the same page twice. Same ids, so
    // nothing new to store - and the attacks still pair.
    const block = ['07.10.', '10:19\tWorld(#52)[EJZ] - Apo 1 312k pr.', '---> Když(#108)[*MAFIE*] - koljum 569k pr.\tTaktický nálet', '41 voj.z.'];
    const runs = A.parseKonflikty(['### KONFLIKTY #52'].concat(block, ['### KONFLIKTY #52'], block).join('\n'), 2026);
    eq('one row in two runs: the same id twice', new Set(runs.map(r => r.id)).size, 1);
    const one = [{ id: 'x1', cas: '2026-10-07 10:19:50', typ: 'nalet', utocnik_id: 52, cil_id: 108, xp: 800 }];
    eq('and its attack pairs', A.applyKonflikty(one, runs).matched, 1);
    // False copies already stored (row|2 from such a paste): dropped in pairing.
    const stored = twice.concat([Object.assign({}, twice[0], { id: twice[0].id + '|3' })]);
    eq('surplus identical rows do not block the pairing', A.applyKonflikty(pair.map(p => Object.assign({}, p)), stored).matched, 2);

    eq('"94 1254k pr."', A.prestigeNum('94 1254k pr.'), 1254000);
    eq('plain "1 174 618 pr."', A.prestigeNum('1 174 618 pr.'), 1174618);

    // Joining onto stored attacks by defender + minute.
    const recs = [
        { cas: '2026-09-15 08:59:38', cil_id: 103, xp: 1 },
        { cas: '2026-09-15 08:47:06', cil_id: 61, xp: 2 },
        { cas: '2026-09-15 08:47:06', cil_id: 999, xp: 3 },
    ];
    const res = A.applyKonflikty(recs, rows);
    eq('two matched', res.matched, 2);
    eq('one unmatched', res.unmatched, 1);
    eq('prestiž attached', recs[0].prestiz_obrance, 1360000);
    ok('non-matching record untouched', recs[2].prestiz_obrance === undefined);

    // ...and a matched record now counts at full weight.
    const sc = A.scopeFor({ ...recs[0], hodnost_utocnik: 15, hodnost_obrance: 12 }, {});
    eq('own values -> full weight', sc.vaha, 1);
}

section('prestiž table and mrtvá prestiž');
{
    const A = require('../attacks.js');
    eq('rozloha', A.PRESTIGE_TABLE.rozloha, 15);
    eq('budovy', A.PRESTIGE_TABLE.budovy, 5);
    eq('agenti', A.PRESTIGE_TABLE.agenti, 15);
    eq('rakety', A.PRESTIGE_TABLE.rakety, 500);
    eq('units match PRESTIGE_VALUES', A.PRESTIGE_TABLE.mechove, A.PRESTIGE_VALUES.mechove);

    // From the in-game "Detaily prestiže" screen: total 1 174 618.
    const d = {
        rozloha: 14131,
        budovy: [{ name: 'b', value: 13795 }],
        technologie: [{ name: 't', value: 256003 }],
        jednotky: [
            { name: 'Vojáci', value: 147780 }, { name: 'Tanky', value: 6290 },
            { name: 'Stíhačky', value: 5088 }, { name: 'Bunkry', value: 0 },
            { name: 'Mechové', value: 149641 },
        ],
    };
    eq('visible prestiž', Math.round(A.visiblePrestige(d)), 1138012);
    // agenti 29505 + rakety 1500 + peníze 4698 + jídlo 482 + energie 421
    eq('mrtvá prestiž', Math.round(A.deadPrestige(1174618, d)), 36606);
    ok('no total -> null', A.deadPrestige(0, d) === null);
}

section('útok na týl: our losses vs theirs must not be confused');
{
    const A = require('../attacks.js');
    const r = A.parseLine('18.9.2026 6:44:03\tNaší tankové brigádě se podařilo bleskovým úderem '
        + 'napadnout týl nepřátelské armády Form(#124)[SOLO] - formalldehyd a snížit tak její '
        + 'připravenost o 3%. My jsme při tom přišli o 4213 tanků a nepřítel o 1532 tanků. '
        + 'Získáno 7590 zkušeností.');

    eq('type detected', r.typ, 'tyl');
    eq('target name stops at the country', r.cil_zeme, 'Form');
    eq('target id', r.cil_id, 124);
    eq('target player', r.cil_hrac, 'formalldehyd');
    eq('OUR tanks are attacker losses', r.ztraty_utocnik, 4213);
    eq('THEIR tanks are defender losses', r.ztraty_obrance, 1532);
    eq('and count as kills', r.zabito_tanky, 1532);
    ok('no soldiers in this attack type', r.zabito_vojaci === null);
    ok('no bases in this attack type', r.zakladny === null);
    eq('připravenost drop', r.pripravenost_pokles, 3);
    eq('xp', r.xp, 7590);
}

section('taktický nálet: fighters on each side, and a decimal percentage');
{
    const A = require('../attacks.js');
    const r = A.parseLine('Úplné vítězství! Naši elitní piloti podnikli taktický nálet proti zemi '
        + 'TES-Skill ti manka kupi(#38)[UTOPSE] - CoolD a zasáhli strategická vojenská zařízení '
        + 'nepřítele. Bylo zničeno 92 vojenských základen nepřítele, 9741 našich stíhaček, '
        + '4114 nepřátelských stíhaček, 316 bunkrů a spokojenost v nepřátelské zemi klesá o 1.6%. '
        + 'Získáno 12366 zkušeností.');

    eq('type detected', r.typ, 'nalet');
    eq('multi-word target name', r.cil_zeme, 'TES-Skill ti manka kupi');
    eq('OUR fighters are attacker losses', r.ztraty_utocnik, 9741);
    eq('THEIR fighters are defender losses', r.ztraty_obrance, 4114);
    eq('and count as kills', r.zabito_stihacky, 4114);
    eq('bases', r.zakladny, 92);
    eq('bunkers', r.zabito_bunkry, 316);
    // "1.6" must not be read as 1 6 -> 16 the way a thousands separator would be.
    eq('decimal percentage kept', r.spokojenost_pokles, 1.6);
    eq('xp', r.xp, 12366);
    ok('no soldiers or tanks here', r.zabito_vojaci === null && r.zabito_tanky === null);
}

section('noční tažení still parses as before');
{
    const A = require('../attacks.js');
    const r = A.parseLine('18.9.2026 19:26:52\tNašim mechům se podařilo během nočního tažení zemí '
        + 'C8H10N4O2(#93)[MaNTiNeL] - Hollandan zlikvidovat 14514 nepřipravených vojáků, 1298 tanků '
        + 'a 311 stíhaček. S nimi bylo zničeno 43 vojenských základen. Zničeno bylo 12889 útočících '
        + 'a 8090 bránících mechů. Získáno 11399 zkušeností.');
    eq('type', r.typ, 'nocni');
    eq('target', r.cil_zeme, 'C8H10N4O2');
    eq('soldiers', r.zabito_vojaci, 14514);
    eq('our mechs', r.ztraty_utocnik, 12889);
    eq('their mechs', r.ztraty_obrance, 8090);
    eq('body count excludes mechs', r.zabito_celkem, 14514 + 1298 + 311);
}

section('the shipped data covers all three types');
{
    const d = JSON.parse(require('fs').readFileSync(__dirname + '/../attacks.default.json', 'utf8'));
    const byType = d.records.reduce((a, r) => (a[r.typ] = (a[r.typ] || 0) + 1, a), {});
    ok('noční tažení present', byType.nocni > 0, String(byType.nocni));
    ok('týl present', byType.tyl > 0, String(byType.tyl));
    ok('nálet present', byType.nalet > 0, String(byType.nalet));
    ok('no duplicate ids', new Set(d.records.map(r => r.id)).size === d.records.length);
    ok('every record has xp', d.records.every(r => Number.isFinite(r.xp)));
    ok('every record has both sides\u2019 losses',
        d.records.every(r => Number.isFinite(r.ztraty_utocnik) && Number.isFinite(r.ztraty_obrance)));
}

section('attacker losses are weighted by the unit that actually dies');
{
    const A = require('../attacks.js');
    const base = { ztraty_utocnik: 1000, ztraty_obrance: 0, xp: 1 };

    // A tank is worth 5 prestiž and a mech 2.7 - weighting every attacker loss
    // at the mech rate was wrong for every type except noční tažení.
    eq('noční tažení loses mechs', A.scopeFor({ ...base, typ: 'nocni' }, {}).attack_jednotka_cena, 2.7);
    eq('týl loses tanks', A.scopeFor({ ...base, typ: 'tyl' }, {}).attack_jednotka_cena, 5);
    eq('nálet loses fighters', A.scopeFor({ ...base, typ: 'nalet' }, {}).attack_jednotka_cena, 3.5);
    eq('partyzánský loses soldiers', A.scopeFor({ ...base, typ: 'partyzansky' }, {}).attack_jednotka_cena, 1);
    eq('unknown type falls back to mechs', A.scopeFor({ ...base, typ: 'nic' }, {}).attack_jednotka_cena, 2.7);

    eq('týl attacker prestiž', A.scopeFor({ ...base, typ: 'tyl' }, {}).attack_prestiz, 5000);
    eq('nocni attacker prestiž', A.scopeFor({ ...base, typ: 'nocni' }, {}).attack_prestiz, 2700);

    // ...and it feeds the combined total.
    const tyl = A.scopeFor({ typ: 'tyl', ztraty_utocnik: 100, ztraty_obrance: 10, zabito_tanky: 10, xp: 1 }, {});
    eq('total uses the tank rate for our dead', tyl.ztraty_prestiz_celkem, tyl.zabito_prestiz + 100 * 5);
}

section('the defender is counted once, not twice');
{
    const A = require('../attacks.js');

    // týl: the enemy's dead tanks are already in zabito_tanky, so adding
    // ztraty_obrance again would double them at a second prestiž rate.
    const tyl = A.scopeFor({ typ: 'tyl', ztraty_utocnik: 19085, ztraty_obrance: 10129,
                             zabito_tanky: 10129, xp: 1 }, {});
    eq('defense_lost is their real loss', tyl.defense_lost, 10129);
    eq('body count not doubled', tyl.defense_all, 10129);
    eq('prestiž at the tank rate only', tyl.defense_prestiz, 10129 * 5);
    eq('attack_lost is our loss', tyl.attack_lost, 19085);

    // noční tažení: the defender's mechs are reported separately from the
    // units listed as killed, so they DO add to the body count.
    const noc = A.scopeFor({ typ: 'nocni', zabito_vojaci: 6138, zabito_tanky: 1244,
                             zabito_stihacky: 1303, ztraty_utocnik: 6787,
                             ztraty_obrance: 4387, xp: 1 }, {});
    eq('mechs counted for noční tažení', noc.defense_lost, 4387);
    eq('body count includes them once', noc.defense_all, 6138 + 1244 + 1303 + 4387);

    // nálet: same rule as týl.
    const nal = A.scopeFor({ typ: 'nalet', ztraty_utocnik: 9741, ztraty_obrance: 4114,
                             zabito_stihacky: 4114, zabito_bunkry: 316, xp: 1 }, {});
    eq('nálet not doubled', nal.defense_all, 4114 + 316);

    // The old names still resolve, so existing equations keep working.
    eq('attack_mech alias', tyl.attack_mech, tyl.attack_lost);
    eq('defense_mech alias', tyl.defense_mech, tyl.defense_lost);
}

section('raw HTML is accepted, not just copied text');
{
    const A = require('../attacks.js');
    const fs = require('fs');
    const path = require('path');
    const read = f => fs.readFileSync(path.join(__dirname, '..', 'samples', f), 'utf8');

    const k = A.parseKonflikty(read('konflikty.html'), 2026);
    eq('two konflikty rows from markup', k.length, 2);
    eq('attacker prestiž', k[0].prestiz_utocnik, 135000);
    eq('defender prestiž', k[0].prestiz_obrance, 117000);
    eq('type', k[0].typ, 'dobyvacny');
    eq('km2 past the <sup>', k[0].rozloha, 195);
    eq('buildings', k[0].budovy, 99);
    eq('time', k[0].cas, '2026-09-30 20:25');

    // Text still works - the HTML path must not break the old one.
    const txt = A.parseKonflikty('15.09.\n08:59\tIzril(#115)[EJZ] - mazereon 94 1254k pr.\n'
        + '---> Farmím pro Barunku(#103)[Yozzefy] - Kugis 79 1360k pr.\tNoční tažení\n'
        + '56 voj.z. + 15218 jedn.', 2026);
    eq('plain text still parses', txt.length, 1);
    eq('...with its prestiž', txt[0].prestiz_obrance, 1360000);
}

section('country profile: the only source of hodnost and sesvačenost');
{
    const A = require('../attacks.js');
    const fs = require('fs');
    const path = require('path');
    const z = A.parseZeme(fs.readFileSync(path.join(__dirname, '..', 'samples', 'najitzem.html'), 'utf8'));

    eq('country', z.zeme, 'XP Piňáta');
    eq('id', z.id, 47);
    eq('alliance', z.aliance, 'EJZ');
    eq('player', z.hrac, 'mazereon');
    eq('government', z.vlada, 'Technokracie');
    eq('prestiž', z.prestiz, 112553);
    eq('area past the <sup>', z.rozloha, 3492);
    eq('sesvačenost %', z.sesvacenost, 51);
    eq('hodnost number', z.hodnost, 1);
    eq('hodnost name', z.hodnost_nazev, 'Farmář');
}

section('Lord Azeroth (#55), 1.10.: defences and conquests stored apart from attacks');
{
    const fs = require('fs');
    const path = require('path');
    const text = 'Alianční archiv (#55)\n' + fs.readFileSync(path.join(__dirname, '..', 'samples', 'archiv-utoky-55.txt'), 'utf8');
    const { records, skipped } = A.parsePaste(text);
    eq('his two conquests are attacks', records.filter(A.isAttack).length, 2);
    eq('10 defences', records.filter(r => r.druh === 'obrana').length, 10);
    eq('nothing left unread', records.filter(r => r.druh === 'dobyvani').length, 0);
    eq('nothing unrecognised', skipped, 0);
    const d = records.find(r => r.cas === '2026-10-01 08:00:24');
    eq('a defence: the enemy is the attacker', `${d.utocnik_id} ${d.utocnik_zeme}`, '87 Horší, než zlo.');
    eq('and our ally the target', d.cil_id, 55);
    eq('type of their attack', d.typ, 'partyzansky');
    const c = records.find(r => r.cas === '2026-10-01 06:40:50');
    eq('a conquest: our ally attacks', `${c.utocnik_id} -> ${c.cil_id} ${c.cil_zeme}`, '55 -> 49 kamcatka');
    eq('read in full: our losses by unit', [c.ztraty_vojaci, c.ztraty_tanky, c.ztraty_stihacky, c.ztraty_mechove].join('/'), '3811/22/0/0');
    eq('theirs', [c.zabito_vojaci, c.zabito_tanky, c.zabito_bunkry, c.ztraty_obrance].join('/'), '969/80/7/109');
    eq('land and buildings taken', `${c.zabrano_km2}/${c.zabrano_budovy}`, '547/265');
    eq('it keeps the id an unread conquest was stored under', c.id, 'dobyvani|2026-10-01 06:40:50|55|49|3599');
    const store = new A.AttackStore(); store.addMany(records);
    eq('the store\'s attack list has the conquests', store.attacks().length, 2);
    eq('under their own type', store.types().map(t => t.typ).join(','), 'dobyvacny');
    eq('and counts the defences apart', JSON.stringify(store.others()), '{"obrana":10}');
    ok('enemy partisan attack on us is a defence', A.DEFENCE.test('Země Pošta Horší, než zlo.(#87)[HOLY] - White Dead na nás podnikla partyzánský útok.'));
    ok('our own partisan attack is not', !A.DEFENCE.test('Naši partyzáni podnikli útok na zemi X(#5) a zabili 10 vojáků.'));
    const odvr = A.parsePaste('### ARCHIV\n3.10.2026 10:07:32 Naši vojáci odvrátili partyzánský útok Xenofobni humanista(#45) [HOLY] - DJ.SantusVorisek . Zahynulo při tom 1471 našich a 3357 nepřátelských vojáků. Získáno 2042 zkušeností.').records[0];
    eq('a repelled partisan attack is a defence, by the enemy', [odvr.druh, odvr.typ, odvr.utocnik_id, odvr.utocnik_zeme].join('|'), 'obrana|partyzansky|45|Xenofobni humanista');
}

section('žebříček and alliance rows, as copied from the game');
{
    // From a million on the game writes spaces between thousands (2026-10-28:
    // every such row was skipped, so no attack got a hodnost).
    const big = A.parseZebricek('XP Piňáta(#47)[EJZ] - mazereon (#436276) 14 407km2 1 204k 1 368k (10) EJZ Tech\n'
        + 'B(#2) - b\t14 407km2\t946k\t1 368k\t(10)\tEJZ\n'
        + 'Lord Azeroth(#55) - StRRiPes\t14642km2\t1 081 302\t1 370 771\t(10)\tFund', new Date('2026-10-28T12:00'));
    eq('over a million: "1 204k 1 368k (10)"', JSON.stringify([big[47].xp, big[47].prestiz, big[47].hodnost]), '[1204000,1368000,10]');
    eq('only prestiž over a million', JSON.stringify([big[2].xp, big[2].prestiz, big[2].hodnost]), '[946000,1368000,10]');
    eq('an exact figure with spaces is a lower bound', JSON.stringify([big[55].lo, big[55].hodnost]), '[1081302,10]');
    const bigAli = A.parseZebricek('### ALIANCE EJZ 2026-10-28 12:00:00\nR23(#107) - R23\t14 344km2\t1 222 187\t(10)', new Date());
    eq('alliance members table with spaced numbers', bigAli[107] && bigAli[107].hodnost, 10);
    const z = A.parseZebricek('on\t85\tPošta Útok Rakety Rozvědka Konflikty XP Piňáta(#47)[EJZ] - mazereon (#436276) (zástupce) Vítěz 94.věku94\t4 407km2\t46k\t167k\t(4)\tEJZ\tTech\t\n'
        + 'Lord Azeroth(#55) - StRRiPes\t4642km2\t81302\t170771\t(5)\tFund');
    eq('žebříček row: country id, not the player id after it', Object.keys(z).sort().join(','), '47,55');
    eq('"46k" read as 46 000', z[47].xp, 46000);
    eq('rounded figure kept as a range', `${z[47].lo}-${z[47].hi}`, '45500-46999');
    eq('hodnost shown in brackets', z[47].hodnost, 4);
    eq('prestiž', z[47].prestiz, 167000);
    // A figure without "k" is experience in the alliance: total is at least
    // that, and within the rank shown.
    eq('alliance row: a lower bound, up to the end of rank 5', `${z[55].lo}-${z[55].hi}`, '81302-149999');
    eq('alliance row hodnost', z[55].hodnost, 5);
    eq('rank table: 80 000 starts Velitel tanků', A.rankFor(80000).nazev, 'Velitel tanků');
    eq('rank table: 79 999 is still Průzkumník', A.rankFor(79999).n, 4);
}

section('hodnost of an ally, worked back from its archive (Lord Azeroth, 1.10.)');
{
    const fs = require('fs');
    const path = require('path');
    // The real Útoky tab, with the page heading that names whose archive it is,
    // and the alliance row read just after its last message.
    const archive = 'Alianční archiv (#55)\n'
        + fs.readFileSync(path.join(__dirname, '..', 'samples', 'archiv-utoky-55.txt'), 'utf8');
    const { xpEvents } = A.parsePaste(archive);
    eq('every XP row counted, defences included', xpEvents.length, 12);
    eq('their sum', xpEvents.reduce((a, e) => a + e.xp, 0), 25029);
    // Read just after its last message: the žebříček's rounded total, and the
    // alliance figure as a lower bound - together 81 302 - 81 999.
    const zeb = A.parseZebricek('### ZEBRICEK 2026-10-01 08:30:00\n'
        + '13 Lord Azeroth(#55) [EJZ] - StRRiPes (#274276) 92 5 352km2 81k 176k (5) EJZ Fund\n'
        + 'Lord Azeroth(#55) - StRRiPes\t4642km2\t81302\t170771\t(5)\tFund');
    eq('rounded total narrowed by the alliance figure', `${zeb[55].lo}-${zeb[55].hi}`, '81302-81999');

    // Lord Azeroth's two conquests on kamcatka, as attack records.
    const first = { cas: '2026-10-01 06:40:50', xp: 3599, utocnik_id: 55, cil_id: 49 };
    const second = { cas: '2026-10-01 06:41:12', xp: 2865, utocnik_id: 55, cil_id: 49 };
    // An attack one gain before the threshold was crossed: 80 214 - 1 088.
    const edge = { cas: '2026-10-01 08:21:36', xp: 1088, utocnik_id: 55, cil_id: 96 };
    const res = A.applyHodnost([first, second, edge], xpEvents, zeb);
    eq('06:40:50 - rank 4, though the ally is 5 today', first.hodnost_utocnik, 4);
    eq('06:41:12 - rank 4', second.hodnost_utocnik, 4);
    eq('06:40:50 is certain', first.hodnost_utocnik_jiste, 1);
    // 81 302 - 81 999 minus the last gain, 1 088: 80 214 - 80 911, all rank 5.
    eq('one gain after crossing the threshold: rank 5', edge.hodnost_utocnik, 5);
    eq('and certain, thanks to the lower bound', edge.hodnost_utocnik_jiste, 1);
    eq('nothing left to estimate', res.odhad, 0);

    // The same attack with only a rounded "81k": 79 412 - 80 911 spans the
    // threshold, so only an estimate.
    const roughly = Object.assign({}, edge, { hodnost_utocnik: undefined, hodnost_utocnik_jiste: undefined });
    const res2 = A.applyHodnost([roughly], xpEvents,
        A.parseZebricek('### ZEBRICEK 2026-10-01 08:30:00\n13 Lord Azeroth(#55) [EJZ] - StRRiPes (#274276) 92 5 352km2 81k 176k (5) EJZ Fund'));
    eq('from a rounded figure, right at the threshold: an estimate', `${roughly.hodnost_utocnik}/${roughly.hodnost_utocnik_jiste}`, '5/0');
    eq('counted as one', res2.odhad, 1);
    eq('an estimate weighs 0.2 in a fit', A.scopeFor(Object.assign({}, roughly, { prestiz_utocnik: 1, prestiz_obrance: 1, hodnost_obrance: 5 }), {}).vaha, 0.2);
    eq('a certain one, with everything else its own, weighs 1', A.scopeFor(Object.assign({}, first, { prestiz_utocnik: 1, prestiz_obrance: 1, hodnost_obrance: 5 }), {}).vaha, 1);

    const kept = { cas: '2026-10-01 06:40:50', xp: 3599, utocnik_id: 55, hodnost_utocnik: 9 };
    A.applyHodnost([kept], xpEvents, zeb);
    eq('a value already there is never overwritten', kept.hodnost_utocnik, 9);

    const missing = { cas: '2026-10-01 05:00:00', xp: 777, utocnik_id: 55 };
    A.applyHodnost([missing], xpEvents, zeb);
    eq('an attack not in the pasted archive is not guessed', missing.hodnost_utocnik, undefined);
}

section('hodnost of a defender: only when well past its threshold');
{
    const zeb = A.parseZebricek('### ZEBRICEK 2026-10-02 10:00:00\n'
        + 'A(#1) - a\t100km2\t46k\t1k\t(4)\n'
        + 'B(#2) - b\t100km2\t44k\t1k\t(4)\n'
        + 'C(#3) - c\t100km2\t85000\t1k\t(5)');
    const at = cil => ({ cas: '2026-10-02 08:00:00', cil_id: cil });
    const [a, b, c] = [at(1), at(2), at(3)];
    A.applyHodnost([a, b, c], [], zeb);
    eq('46k (at least 45 500, 5 500 past 40 000) - written', a.hodnost_obrance, 4);
    eq('44k (maybe 43 500, under 5 000 past) - today\'s rank, as an estimate', `${b.hodnost_obrance}/${b.hodnost_obrance_jiste}`, '4/0');
    eq('46k - certain', a.hodnost_obrance_jiste, 1);
    eq('85 000 exact, exactly 5 000 past 80 000 - written', c.hodnost_obrance, 5);
    const old = { cas: '2026-09-28 08:00:00', cil_id: 1 };
    A.applyHodnost([old], [], zeb);
    eq('an attack 4 days before the reading is left alone', old.hodnost_obrance, undefined);

    // Just past a threshold, with several of our attacks on them since: the
    // earlier ones most likely hit the previous rank.
    const zeb2 = A.parseZebricek('### ZEBRICEK 2026-10-02 10:00:00\nD(#4) - d\t100km2\t41k\t1k\t(4)');
    const round = ['07:00:00', '07:10:00', '07:20:00', '07:30:00']
        .map(t => ({ cas: '2026-10-02 ' + t, cil_id: 4, xp: 800 }));
    A.applyHodnost(round, [], zeb2);
    eq('41k now, 3 200 of ours since the first: that one was rank 3', round[0].hodnost_obrance, 3);
    eq('with 800 since the last: still rank 4', round[3].hodnost_obrance, 4);
    ok('all of them only estimates', round.every(r => r.hodnost_obrance_jiste === 0));

    // Well past the threshold today, but a big round of ours since: rounds
    // now give a defender 50-100k (2026-10-30). Today's 1 160k is 60k past
    // rank 11's 1.1M; ten attacks of 7k each put the first at 1 090k.
    const zeb3 = A.parseZebricek('### ZEBRICEK 2026-10-28 10:00:00\nE(#5) - e\t100km2\t1 160k\t1 200k\t(11)');
    const big = Array.from({ length: 10 }, (_, i) => ({ cas: '2026-10-27 21:5' + i + ':00', cil_id: 5, xp: 7000 }));
    A.applyHodnost(big, [], zeb3);
    // A defender gains a third of our XP (DEFENCE_SHARE): 70k of ours since
    // is ~23k for him, so even the first attack was well inside rank 11.
    eq('first attack of the big round: a third of 70k since, still past 1.1M - certain', `${big[0].hodnost_obrance}/${big[0].hodnost_obrance_jiste}`, '11/1');
    eq('its last attack: 7k since, 53k past - certain', `${big[9].hodnost_obrance}/${big[9].hodnost_obrance_jiste}`, '11/1');

    // From hodnost 12 a defence brings nothing (2026-11-04). Haffik (#85),
    // 1 520k after .ghost's 21 týl of 3.11 (242k, the biggest 18k): 20k past
    // 1.5M is more than one attack could carry him, so he was 12 all along.
    const zeb4 = A.parseZebricek('### ZEBRICEK 2026-11-03 09:50:00\nH(#85) - h\t100km2\t1 520k\t3 250k\t(12)');
    const ghost = [18069, 16494, 14531, 13116, 13088, 12545, 12311, 11519, 11440, 11003, 10551, 10098, 9635, 9765, 9897, 9578, 9708, 9840, 9812, 9779, 9745]
        .map((xp, i) => ({ cas: '2026-11-03 09:' + String(1 + Math.floor(i / 2)).padStart(2, '0') + ':' + (i % 2 ? '30' : '00'), cil_id: 85, xp }));
    A.applyHodnost(ghost, [], zeb4);
    ok('rank 12 past 1.5M by more than one attack: certain 12 for the whole round',
        ghost.every(r => r.hodnost_obrance === 12 && r.hodnost_obrance_jiste === 1));
    // 1 506k with 7k attacks since: the first could have carried him over.
    const zeb5 = A.parseZebricek('### ZEBRICEK 2026-11-03 09:50:00\nH(#86) - h\t100km2\t1 506k\t3 250k\t(12)');
    const near = Array.from({ length: 10 }, (_, i) => ({ cas: '2026-11-03 09:0' + i + ':00', cil_id: 86, xp: 7000 }));
    A.applyHodnost(near, [], zeb5);
    // 6k past 1.5M is more than a third of any one 7k attack could carry him.
    eq('6k past 1.5M, more than a defender gains from one attack: 12 all along', `${near[0].hodnost_obrance}/${near[0].hodnost_obrance_jiste}`, '12/1');
    const zeb6 = A.parseZebricek('### ZEBRICEK 2026-11-03 09:50:00\nH(#87) - h\t100km2\t1 501k\t3 250k\t(12)');
    const near2 = Array.from({ length: 10 }, (_, i) => ({ cas: '2026-11-03 09:0' + i + ':00', cil_id: 87, xp: 7000 }));
    A.applyHodnost(near2, [], zeb6);
    eq('within a third of one attack of 1.5M: rank 11 as an estimate', `${near2[0].hodnost_obrance}/${near2[0].hodnost_obrance_jiste}`, '11/0');

    // A newer reading works out again whatever this wrote; a typed value stays.
    const est = { cas: '2026-10-02 08:00:00', cil_id: 3, hodnost_obrance: 4, hodnost_obrance_jiste: 0 };
    const typed = { cas: '2026-10-02 08:00:00', cil_id: 3, hodnost_obrance: 9 };
    A.applyHodnost([est, typed], [], zeb);
    eq('estimate replaced by a certain value', `${est.hodnost_obrance}/${est.hodnost_obrance_jiste}`, '5/1');
    eq('a value without a mark (typed in) stays', typed.hodnost_obrance, 9);
    const wrongly = { cas: '2026-10-02 08:00:00', cil_id: 3, hodnost_obrance: 6, hodnost_obrance_jiste: 1 };
    A.applyHodnost([wrongly], [], zeb);
    eq('a certain value of ours is worked out again', `${wrongly.hodnost_obrance}/${wrongly.hodnost_obrance_jiste}`, '5/1');
}

section('a row copied from the Útoky tab');
{
    const r = A.parseLine('1.10.2026 12:12:14 Nová - Útoky Našim mechům se podařilo během nočního tažení zemí Pošta Ankh-Morpork(#53)[HOLY] - mikrobbb zlikvidovat 10 nepřipravených vojáků. Zničeno bylo 5 útočících a 3 bránících mechů. Získáno 150 zkušeností.');
    eq('the mail icon\'s caption is not part of the name', r && r.cil_zeme, 'Ankh-Morpork');
    eq('type', r && r.typ, 'nocni');
    eq('time', r && r.cas, '2026-10-01 12:12:14');
}

section('a real collector run for XP Piňáta (#47), 2.10. (samples/sber-47.txt)');
{
    const fs = require('fs');
    const path = require('path');
    const text = fs.readFileSync(path.join(__dirname, '..', 'samples', 'sber-47.txt'), 'utf8');
    const { records, xpEvents } = A.parsePaste(text);
    const byTime = c => records.find(r => r.cas === '2026-10-01 ' + c);

    const attacks = records.filter(A.isAttack);
    ok('enemy noční tažení on us ("Nepřátelským mechům … naší zemí") is not one of ours',
        !attacks.some(r => /Nepřátelským/.test(r.raw)));
    const enemy = records.find(r => r.cas === '2026-10-01 21:18:57');
    eq('it is stored as a defence: kamcatka attacked #47', `${enemy.druh} ${enemy.utocnik_id}->${enemy.cil_id} ${enemy.typ}`, 'obrana 49->47 nocni');
    eq('our conquests are attacks, read in full', attacks.filter(r => r.typ === 'dobyvacny' && r.zabrano_km2 > 0).length, 4);
    eq('our noční tažení, týl and conquests', attacks.length, 25);
    const f = byTime('19:01:34');
    eq('beaten-off týl: type', f && f.typ, 'tyl');
    eq('beaten-off týl: our losses', f && f.ztraty_utocnik, 80);
    eq('beaten-off týl: theirs', f && f.ztraty_obrance, 22);
    eq('beaten-off týl: target name', f && f.cil_zeme, 'C8H10N4O2');
    eq('every XP gain kept for hodnost', xpEvents.length, 40);

    const zeb = A.parseZebricek(text);
    eq('all 23 countries read, many per line', Object.keys(zeb).length, 23);
    eq('"(?)" for hodnost: the rank follows from the experience', zeb[36].hodnost, 4);
    eq('and does not take its neighbour\'s numbers', `${zeb[36].xp}/${zeb[127].xp}/${zeb[127].hodnost}`, '64000/64000/4');
    eq('player id after the name is not a country', zeb[436276], undefined);
    eq('country without an alliance', zeb[163] && zeb[163].hodnost, 3);

    const store = new A.AttackStore(); store.addMany(records);
    A.applyHodnost(store.records, xpEvents, zeb);
    // 46k today minus ~44k gained since 30.9. leaves ~1 500 on 30.9. - Farmář,
    // as the country profile showed that day.
    eq('18:55:54 attacker rank 1', byTime('18:55:54').hodnost_utocnik, 1);
    eq('19:03:53 just under 10 000 - only an estimate', byTime('19:03:53').hodnost_utocnik_jiste, 0);
    eq('19:04:16 rank 2', byTime('19:04:16').hodnost_utocnik, 2);
    eq('19:06:40 just under 20 000 - only an estimate', byTime('19:06:40').hodnost_utocnik_jiste, 0);
    eq('19:07:18 rank 3', byTime('19:07:18').hodnost_utocnik, 3);
    eq('defender Wörthersee, 71k, well past rank 4', byTime('18:58:18').hodnost_obrance, 4);
    eq('defender mihalec, 13k, only 2 500 past rank 2 - rank 2 as an estimate',
        `${byTime('18:55:54').hodnost_obrance}/${byTime('18:55:54').hodnost_obrance_jiste}`, '2/0');
    eq('a certain attacker rank is marked so', byTime('19:07:18').hodnost_utocnik_jiste, 1);

    const k = A.applyKonflikty(store.records, A.parseKonflikty(text, 2026));
    eq('prestiž from the konflikty rows there are, defences included', k.matched, 12);
    eq('attacker prestiž at 19:07', byTime('19:07:18').prestiz_utocnik, 170000);
}

section('an alliance page: experience table and members\' hodnost (tpOwCh)');
{
    const fs = require('fs');
    const path = require('path');
    const read = f => fs.readFileSync(path.join(__dirname, '..', 'samples', f), 'utf8');
    const page = read('aliance-tpOwCh-clenove.html') + read('aliance-tpOwCh.html');
    const z = A.parseZebricek(page);
    eq('all six members', Object.keys(z).sort().join(','), '107,129,41,77,900,95');
    eq('alliance experience as a lower bound, within rank 5', `${z[95].lo}-${z[95].hi}`, '143444-149999');
    eq('hodnost from the members table', z[77].hodnost, 6);
    eq('R23: 18 756 is below rank 3 - the rank\'s own start is the bound', `${z[107].lo}-${z[107].hi}`, '20000-39999');
    const withZeb = A.parseZebricek(page + '\n2 tpOwCh mAx(#95) [tpOwCh] - MaximusBuchymus (#364432) 4 314km2 143k 186k (5) tpOwCh Dikt'
        + '\n105 R23(#107) [tpOwCh] - R23 (#443435) 4 344km2 25k 222k (3) tpOwCh Kom');
    eq('with the žebříček: 143k, raised to 143 444', `${withZeb[95].lo}-${withZeb[95].hi}`, '143444-143999');
    eq('R23 with the žebříček: its rounding alone', `${withZeb[107].lo}-${withZeb[107].hi}`, '24500-25999');
    const def = { cas: '2026-10-02 08:00:00', cil_id: 107 };
    A.applyHodnost([def], [], A.parseZebricek('### ALIANCE tpOwCh 2026-10-02 10:00:00\n' + A.htmlToText(page)));
    eq('a defender known only to be somewhere in rank 3 is only an estimate', def.hodnost_obrance_jiste, 0);
    const att = { cas: '2026-10-02 09:00:00', utocnik_id: 95, cil_id: 1, xp: 444 };
    A.applyHodnost([att], [{ utocnik_id: 95, cas: '2026-10-02 09:00:00', xp: 444 }],
        A.parseZebricek('### ALIANCE tpOwCh 2026-10-02 10:00:00\n' + A.htmlToText(page)));
    eq('an attacker within rank 5 either way (143 000 - 149 555): certain', `${att.hodnost_utocnik}/${att.hodnost_utocnik_jiste}`, '5/1');
}

section('Lord Azeroth (#55), 2.10.: more wordings (samples/sber-55-tvary.txt)');
{
    const fs = require('fs');
    const path = require('path');
    const text = fs.readFileSync(path.join(__dirname, '..', 'samples', 'sber-55-tvary.txt'), 'utf8');
    const { records, skipped } = A.parsePaste(text);
    const at = c => records.find(r => r.cas.endsWith(c));
    eq('nothing unrecognised', skipped, 0);
    eq('enemy týl on us ("napadnout náš týl") is a defence', `${at('08:56:09').druh} ${at('08:56:09').utocnik_id}->${at('08:56:09').cil_id}`, 'obrana 49->55');
    eq('…with the enemy\'s name, not "Tankové brigádě …"', at('08:56:09').utocnik_zeme, 'kamcatka');
    eq('a failed enemy conquest ("Zaútočila na nás … nepřemohla nás") is a defence', `${at('08:00:35').druh} ${at('08:00:35').typ}`, 'obrana dobyvacny');
    eq('an enemy týl beaten off ("Bleskový úder tankové brigády X … odražen") is a defence', at('07:14:02').druh, 'obrana');
    eq('so is the same on 30.9.', at('21:42:18').druh, 'obrana');
    const p = at('06:47:23');
    ok('our partisan attack is an attack', A.isAttack(p) && p.typ === 'partyzansky');
    eq('its target', `${p.cil_id} ${p.cil_zeme}`, '79 Ankh-Morpork');
    eq('our dead', p.ztraty_utocnik, 7368);
    eq('theirs', p.ztraty_obrance, 1740);
    eq('agents killed', p.zabito_agenti, 2);
    eq('readiness drop', p.pripravenost_pokles, 4);
    const sc = A.scopeFor(p, {});
    eq('prestiž of what we killed: 1 740 soldiers + 2 agents x 15', sc.zabito_prestiz, 1740 + 30);
    eq('their soldiers not counted twice as mechs', sc.zabito_mechove, 0);
    eq('attacks among the 12 rows: 4 partisan attacks and a conquest', records.filter(A.isAttack).length, 5);

    // Burnt energy, read from the text: 0.02 prestiž per MWh, in defense_prestiz.
    const fire = { typ: 'partyzansky', ztraty_obrance: 3909, zabito_vojaci: 3909, zabito_agenti: 257, ztraty_utocnik: 8427,
        raw: '6.11.2026 17:34:47 Partyzánský útok na *=* ___________*=*(#88) [MaNTiNeL] - o.O.oDin se zdařil. Připravenost nepřátelské armády byla snížena o 0% , zabito bylo 257 agentů a zapálením zásob ropy klesla zásoba energie nepřítele o 9717 MWh. Při bojích zahynulo 8427 našich a 3909 nepřátelských vojáků. Získáno 5001 zkušeností.' };
    eq('energy burnt read from the text', A.energyBurnt(fire.raw), 9717);
    const fs2 = A.scopeFor(fire, {});
    eq('defense_energie in MWh', fs2.defense_energie, 9717);
    eq('energie_prestiz at 0.02 per MWh', Math.round(fs2.energie_prestiz * 100) / 100, 194.34);
    eq('defense_prestiz = soldiers + 15 per agent + energy', Math.round(fs2.defense_prestiz * 100) / 100, 3909 + 257 * 15 + 194.34);
    eq('the 2.10. sample burnt 201 MWh', A.scopeFor(p, {}).defense_energie, 201);
    eq('no text, no energy', A.scopeFor({ typ: 'partyzansky', ztraty_obrance: 5 }, {}).defense_energie, 0);
    eq('other attacks burn none', A.scopeFor({ typ: 'nocni', raw: 'zásoba energie nepřítele o 50 MWh' }, {}).defense_energie, 0);

    const d = require('../attacks.default.json');
    const known = (d.records || d).concat(A.parsePaste(fs.readFileSync(path.join(__dirname, '..', 'samples', 'sber-47.txt'), 'utf8')).records.filter(A.isAttack));
    eq('none of the 127 known attacks reads as a defence', known.filter(r => A.DEFENCE.test(r.raw || '')).length, 0);
}

section('several attacks in one minute: each gets its own konflikty row');
{
    // Lord Azeroth's partisan attacks on kamcatka at 06:38 on 1.10. The
    // konflikty list them newest first; the shared store returns them in any
    // order. A rocket in the same minute is not one of them.
    const rec = (cas, xp) => ({ cas: '2026-10-01 ' + cas, utocnik_id: 55, cil_id: 49, typ: 'partyzansky', xp });
    const row = (pu, po, typ = 'partyzansky') => ({ cas: '2026-10-01 06:38', utocnik_id: 55, obrance_id: 49, typ, prestiz_utocnik: pu * 1000, prestiz_obrance: po * 1000 });
    const rows = [row(159, 186), row(155, 187), row(151, 188), row(148, 189, null)];
    for (const [label, list] of [['newest first, as listed', rows], ['shuffled, as stored', [rows[1], rows[3], rows[0], rows[2]]]]) {
        const r = [rec('06:38:59', 1266), rec('06:38:34', 1349), rec('06:38:49', 1301)];
        const res = A.applyKonflikty(r, list);
        const p = c => { const x = r.find(y => y.cas.endsWith(c)); return `${x.prestiz_utocnik / 1000}/${x.prestiz_obrance / 1000}`; };
        eq(`${label}: 06:38:34 gets the earliest row`, p('06:38:34'), '151/188');
        eq(`${label}: 06:38:49 the next`, p('06:38:49'), '155/187');
        eq(`${label}: 06:38:59 the last`, p('06:38:59'), '159/186');
        eq(`${label}: all three matched`, res.matched, 3);
    }

    // A conquest in the same minute as partisan attacks: matched by type.
    const conquest = { cas: '2026-10-01 06:38:40', utocnik_id: 55, cil_id: 49, typ: 'dobyvacny', druh: 'dobyvani', xp: 3599 };
    const partisan = rec('06:38:20', 1349);
    A.applyKonflikty([conquest, partisan], [row(173, 183, 'dobyvacny'), row(151, 188)]);
    eq('the conquest gets the conquest row', conquest.prestiz_utocnik, 173000);
    eq('the partisan attack its own', partisan.prestiz_utocnik, 151000);

    // Two attacks, three different rows: no way to pair them - nothing is guessed.
    const two = [rec('06:38:34', 1349), rec('06:38:49', 1301)];
    const res2 = A.applyKonflikty(two, rows.slice(0, 3));
    ok('rows that cannot be paired give no prestiž', two.every(x => x.prestiz_utocnik === undefined));
    eq('and are counted as unclear', res2.ambiguous, 2);

    // #31's noční on #133, 24.11. 16:12 (2026-12-02): the rows carry each raid's
    // bases and unit total; in order the 138-base raid took the 121-base row.
    const n31 = (cas, zak, units) => ({ cas: '2026-11-24 ' + cas, utocnik_id: 31, cil_id: 133, typ: 'nocni', zakladny: zak, zabito_celkem: units, xp: 1 });
    const r31 = (zak, units, pu, po) => ({ cas: '2026-11-24 16:12', utocnik_id: 31, obrance_id: 133, typ: 'nocni', zakladny: zak, jednotky: units, prestiz_utocnik: pu * 1000, prestiz_obrance: po * 1000 });
    const raids = [n31('16:12:19', 138, 5923), n31('16:12:43', 121, 6175), n31('16:12:49', 107, 6791), n31('16:12:55', 94, 5820)];
    A.applyKonflikty(raids, [r31(138, 5923, 555, 585), r31(121, 6175, 552, 600), r31(107, 6791, 553, 581), r31(94, 5820, 553, 561)]);
    eq('same minute: each raid gets the row with its own bases and units',
        raids.map(x => `${x.prestiz_utocnik / 1000}/${x.prestiz_obrance / 1000}`).join(' '), '555/585 552/600 553/581 553/561');
    const half = [n31('16:12:19', 138, 5923), n31('16:12:43', 121, 9999)];
    A.applyKonflikty(half, [r31(138, 5923, 555, 585), r31(121, 6175, 552, 600)]);
    eq('…not every raid finds its row: in order, as before', half.map(x => x.prestiz_obrance / 1000).join(' '), '600 585');
}

section('a conquest valued for analysis, and conquests stored unread upgraded');
{
    const r = A.parseLine('1.10.2026\t19:15:19\tÚplné vítězství! Obsadili jsme 563 km2 a 271 budov země Ty Vole Fakt NeKUKám(#38) [TVFN] - Deathlord1 . Sebrali jsme 133968$, 0t jídla, 289MWh energie a 832 technologií. Naše ztráty byly 2017 vojáků, 150 tanků, 237 stíhaček, 452 mechů. Nepřítel ztratil 1774 vojáků, 148 tanků, 0 bunkrů a 0 mechů. Připrav. obránce se po útoku zvýšila o 10%. Získáno 5181 zkušeností.');
    const sc = A.scopeFor(r, {});
    eq('our losses priced per unit: 2017 + 150x5 + 237x3,5 + 452x2,7', sc.attack_prestiz, 2017 + 750 + 829.5 + 1220.4, 1e-6);
    eq('their dead', sc.zabito_prestiz, 1774 + 148 * 5);
    eq('land and buildings: 563x15 + 271x5', sc.zabrano_prestiz, 563 * 15 + 271 * 5);
    eq('defense_prestiz counts both', sc.defense_prestiz, 2514 + 9800);
    eq('our units lost, as a count', sc.attack_lost, 2017 + 150 + 237 + 452);
    eq('another attack takes no land', A.scopeFor({ typ: 'nocni', ztraty_obrance: 3 }, {}).zabrano_prestiz, 0);

    const stored = { id: 'dobyvani|2026-10-01 19:15:19|47|38|5181', druh: 'dobyvani', cas: '2026-10-01 19:15:19',
        typ: 'dobyvacny', utocnik_id: 47, utocnik_zeme: 'XP Piňáta', cil_id: 38, xp: 5181, prestiz_utocnik: 202000, raw: r.raw };
    const n = A.upgradeConquests([stored]);
    eq('a stored unread conquest is read', n, 1);
    ok('as an attack', A.isAttack(stored) && stored.druh === 'utok');
    eq('keeping its id, attacker and prestiž', `${stored.id}|${stored.utocnik_id}|${stored.prestiz_utocnik}`, 'dobyvani|2026-10-01 19:15:19|47|38|5181|47|202000');
    eq('with the numbers from its text', `${stored.ztraty_mechove}/${stored.zabrano_km2}`, '452/563');
}

section('unread messages are kept, to be shown');
{
    const { records, skipped, unread } = A.parsePaste('2.10.2026\t9:00:00\tNěco úplně nového se stalo zemi X(#5). Získáno 77 zkušeností.\n'
        + '2.10.2026\t9:01:00\tNašim mechům se podařilo během nočního tažení zemí Y(#6)[A] - y zlikvidovat 10 nepřipravených vojáků. Zničeno bylo 5 útočících a 3 bránících mechů. Získáno 150 zkušeností.');
    eq('one read', records.length, 1);
    eq('one not', skipped, 1);
    ok('its text kept', unread.length === 1 && /Něco úplně nového/.test(unread[0]));
}

section('the same message under another id is stored once');
{
    const store = new A.AttackStore();
    const first = { id: 'old-signature', cas: '2026-09-30 21:42:18', cil_id: 49, xp: 120, typ: 'tyl', ztraty_utocnik: 12 };
    const again = { id: 'new-signature', cas: '2026-09-30 21:42:18', cil_id: 49, xp: 120, typ: 'tyl', ztraty_utocnik: 99, utocnik_id: 55, prestiz_utocnik: 142000 };
    eq('first added', store.add(first), true);
    eq('the same message again is not', store.add(again), false);
    eq('one record', store.records.length, 1);
    eq('nothing overwritten', first.ztraty_utocnik, 12);
    eq('what was missing filled in', `${first.utocnik_id}/${first.prestiz_utocnik}`, '55/142000');
    eq('counted as merged', store.merged, 1);
    eq('a different second is a different message', store.add(Object.assign({}, again, { id: 'x', cas: '2026-09-30 21:42:19' })), true);
    store.remove('old-signature');
    eq('once removed, the message can come back', store.add(Object.assign({}, again, { id: 'y' })), true);
}

section('our failed attacks (samples/neuspesne.txt)');
{
    const fs = require('fs');
    const path = require('path');
    const { records, skipped } = A.parsePaste(fs.readFileSync(path.join(__dirname, '..', 'samples', 'neuspesne.txt'), 'utf8'));
    const at = c => records.find(r => r.cas.endsWith(c));
    eq('all five read', `${records.length}/${skipped}`, '5/0');
    ok('all attacks, all marked failed', records.every(r => A.isAttack(r) && r.uspech === 0));
    const c = at('13:28:04');
    eq('"Země X nebyla poražena": a failed conquest', `${c.typ} ${c.cil_id} ${c.cil_zeme}`, 'dobyvacny 91 4DM1N1 bez M0ZKU');
    eq('our losses by unit', [c.ztraty_vojaci, c.ztraty_tanky, c.ztraty_stihacky, c.ztraty_mechove].join('/'), '2708/61/0/1565');
    eq('theirs', [c.zabito_vojaci, c.zabito_tanky, c.zabito_bunkry, c.ztraty_obrance].join('/'), '1579/0/161/0');
    eq('no land taken', c.zabrano_km2, null);
    const b = at('09:16:10');
    eq('"nevnikli … do bunkrů": a failed bunker attack', `${b.typ} ${b.cil_id} ${b.cil_zeme}`, 'bunkry 87 Horší, než zlo.');
    eq('losses: ours / theirs', `${b.ztraty_utocnik}/${b.ztraty_obrance}`, '1096/767');
    eq('their soldiers not counted twice', A.scopeFor(b, {}).zabito_prestiz, 767);
    const n = at('09:22:43');
    eq('"při nočním tažení": a failed noční tažení', `${n.typ} ${n.cil_id} ${n.cil_zeme}`, 'nocni 49 kamcatka');
    eq('mechs: ours / theirs', `${n.ztraty_utocnik}/${n.ztraty_obrance}`, '746/471');
    eq('uspech in formulas: 0 here', A.scopeFor(n, {}).uspech, 0);
    eq('and 1 for an attack that worked', A.scopeFor({ typ: 'nocni', xp: 1 }, {}).uspech, 1);
}

section('bases count in defense_prestiz; failures re-marked from text');
{
    const r = A.parseLine('10.9.2026\t12:12:14\tNašim mechům se podařilo během nočního tažení zemí Ankh-Morpork(#53)[HOLY] - mikrobbb zlikvidovat 6138 nepřipravených vojáků, 1244 tanků a 1303 stíhaček. S nimi bylo zničeno 102 vojenských základen. Zničeno bylo 6787 útočících a 4387 bránících mechů. Získáno 10251 zkušeností.');
    const sc = A.scopeFor(r, {});
    eq('102 bases x 5', sc.zakladny_prestiz, 510);
    eq('defense_prestiz = units + bases', sc.defense_prestiz, sc.zabito_prestiz + 510);
    const stored = { id: 'x', typ: 'nocni', xp: 354, raw: 'Našim jednotkám se nepodařilo obejít přesilu nepřátelských mechů X(#49) při nočním tažení. Získáno 354 zkušeností.' };
    const okRec = { id: 'y', typ: 'nocni', xp: 1000, raw: r.raw };
    eq('a failed attack stored without its mark gets it back', A.markFailures([stored, okRec]), 1);
    eq('marked', stored.uspech, 0);
    eq('a successful one is left alone', okRec.uspech, undefined);
    const oldTyl = { typ: 'tyl', pripravenost_pokles: null, raw: '18.9.2026 6:43:05 Naší tankové brigádě se podařilo bleskovým úderem napadnout týl nepřátelské armády Form(#124)[SOLO] - formalldehyd a snížit tak její připravenost o 9%. My jsme při tom přišli o 4273 tanků a nepřítel o 1205 tanků. Získáno 6718 zkušeností.' };
    const oldParty = { typ: 'partyzansky', raw: 'Partyzánský útok na X(#49) [TVFN] - y se zdařil. Připravenost nepřátelské armády byla snížena o 3% , zabito bylo 1 agentů' };
    const raid = { druh: 'obrana', typ: null, raw: '27.10.2026 21:48:47 Země Karl Dönitz(#120) [NATO] - Mastr Kempa podnikla letecký útok na naše strategická vojenská zařízení. Nálety nám zničily 94 vojenských základen. Bylo zničeno 369 našich stíhaček a 0 bunkrů. Získáno 2000 zkušeností.' };
    eq('an enemy air raid on us is a nálet, read from the text too', `${A.fillTypes([raid])}/${raid.typ}`, '1/nalet');
    eq('a partial raid as well', A.detectType('podnikla částečný letecký útok na naše strategická vojenská zařízení').id, 'nalet');
    eq('an old týl and partisan get their readiness drop from the text', `${A.fillReadiness([oldTyl, oldParty, okRec])}/${oldTyl.pripravenost_pokles}/${oldParty.pripravenost_pokles}`, '2/9/3');
    {
        // A successful bunker entry: the bunkers are the defender's loss, and the
        // id is the one a stored record (bunkers unread) already has.
        const line = '9.11.2026\t12:56:41\tNaší pěchotě se podařilo vniknout do 10771 bunkrů země České Císařství(#180)[ICZ] - ItsCharlesCZ a zneškodnit je. Při tom zahynulo 27011 našich vojáků. Získáno 14825 zkušeností.';
        const b = A.parsePaste(line).records[0];
        eq('bunker entry: bunkers, our dead, xp', [b.typ, b.zabito_bunkry, b.ztraty_utocnik, b.zabito_celkem, b.xp].join('/'), 'bunkry/10771/27011/10771/14825');
        eq('bunker entry: id leaves the bunkers out', b.id, '2026-11-09 12:56:41|bunkry|180||||||27011||14825');
        const stored = Object.assign({}, b, { zabito_bunkry: null, zabito_celkem: null });
        eq('stored bunker entry gets its bunkers from the text', `${A.fillBunkers([stored, oldTyl])}/${stored.zabito_bunkry}/${stored.zabito_celkem}/${stored.id === b.id}`, '1/10771/10771/true');
        const failed = A.parsePaste('3.11.2026\t19:23:49\tNaši vojáci nevnikli díky silnému odporu Horší, než zlo.(#87) [HOLY] - White Dead do bunkrů. Zahynulo při tom 7529 našich a 4216 nepřátelských vojáků. Získáno 553 zkušeností.').records[0];
        eq('failed bunker entry: no bunkers', [failed.zabito_bunkry, failed.ztraty_utocnik, failed.ztraty_obrance].join('/'), '/7529/4216');
    }
    const def = { id: 'z', typ: 'partyzansky', xp: 2042, utocnik_id: 83, cil_id: 45, cil_zeme: 'Xenofobni humanista',
        raw: '3.10.2026 10:07:32 Naši vojáci odvrátili partyzánský útok Xenofobni humanista(#45) [HOLY] - DJ.SantusVorisek . Zahynulo při tom 1471 našich a 3357 nepřátelských vojáků. Získáno 2042 zkušeností.' };
    eq('a defence stored as our attack is marked, once', [A.markDefences([def, okRec]), A.markDefences([def])].join(','), '1,0');
    eq('the enemy becomes the attacker, the id stays', [def.druh, def.utocnik_id, def.utocnik_zeme, def.cil_id, def.id].join('|'), 'obrana|45|Xenofobni humanista|83|z');
}

section('enemy infantry entering our bunkers is a defence (2026-11-26)');
{
    const text = '25.11.2026\t21:27:33\tPěchotě země Bez nervů a bez plakání..(#99) [NATO] - RamboJohn vyhraj se podařilo vniknout do 885 našich bunkrů a zneškodnit je. Při tom zahynulo 3245 nepřátelských vojáků. Získáno 981 zkušeností.';
    const ours = '26.11.2026\t10:01:03\tNaší pěchotě se podařilo vniknout do 3044 bunkrů země HALA MADRID(#139) [YOZZEFY] - pračalfíček a zneškodnit je. Při tom zahynulo 10148 našich vojáků. Získáno 6872 zkušeností.';
    eq('their entry is a defence, ours stays an attack', [A.DEFENCE.test(text), A.DEFENCE.test(ours)].join('/'), 'true/false');
    const header = '### ARCHIV #65 Země65 - hrac65\n';
    const pasted = A.parsePaste(header + text).records;
    eq('pasted: one defence, the enemy attacked our ally', pasted.map(r => [r.druh, r.typ, r.utocnik_id, r.cil_id, r.xp].join('|')).join(','), 'obrana|bunkry|99|65|981');
    // Stored by the old parser as our attack on #99, with an attack-style id.
    const old = { id: '2026-11-25 21:27:33|bunkry|99||||||||981', cas: '2026-11-25 21:27:33', typ: 'bunkry', xp: 981, utocnik_id: 65, cil_id: 99, cil_aliance: 'NATO', raw: text };
    const st = new A.AttackStore([old]);
    A.markDefences(st.records); st.reindex();
    eq('stored: marked, roles turned, id kept', [old.druh, old.utocnik_id, old.cil_id, old.id].join('|'), 'obrana|99|65|2026-11-25 21:27:33|bunkry|99||||||||981');
    const again = st.addMany(pasted);
    eq('pasting the same message again adds nothing', `${again.added}/${st.records.length}`, '0/1');
}

section('failed partisan and nálet: losses read, ids kept (2026-11-25)');
{
    const fp = A.parseLine('1.11.2026\t21:14:56\tNaši vojáci neuspěli díky silnému odporu Nebudeme smútiť(#40000) [HOLY] - Olko v partyzánském útoku . Zahynulo při tom 9637 našich a 4669 nepřátelských vojáků. Získáno 782 zkušeností.');
    eq('failed partisan: our dead read', `${fp.typ} ${fp.ztraty_utocnik} ${fp.ztraty_obrance}`, 'partyzansky 9637 4669');
    eq('…id as before the fix', fp.id, '2026-11-01 21:14:56|partyzansky|40000|4669||||||4669|782');
    A.markFailures([fp]);
    eq('…and it is a failure ("neuspěli")', fp.uspech, 0);
    eq('…our losses in the formula', A.scopeFor(fp, {}).attack_prestiz, 9637);
    const fn = A.parseLine('27.10.2026\t21:27:25\tNašim vzdušným silám se nepodařilo obejít nepřátelskou leteckou obranu země Jajdo, dva jumy(#149) [NATO] - blizzard3 a pokus o taktický nálet na vojenská zařízení nepřítele byl neúspěšný. Ztratili jsme při tom 820 stíhaček. Nepřítel přišel o 420 stíhaček a 48 bunkrů. Získáno 159 zkušeností.');
    eq('failed nálet: our and their fighters read', `${fn.typ} ${fn.ztraty_utocnik} ${fn.zabito_stihacky} ${fn.zabito_bunkry} ${fn.zabito_celkem}`, 'nalet 820 420 48 468');
    eq('…id as before the fix', fn.id, '2026-10-27 21:27:25|nalet|149||||48||||159');
    const fsc = A.scopeFor(fn, {});
    eq('…D = fighters 3.5 + bunkers 3.5, A = our fighters 3.5', `${fsc.defense_prestiz} ${fsc.attack_prestiz}`, `${(420 + 48) * 3.5} ${820 * 3.5}`);
    // Stored before the fix: filled from the text on load, id unchanged.
    const old = { id: 'x', typ: 'nalet', uspech: 0, zabito_bunkry: 48, raw: fn.raw };
    eq('stored failed nálet filled on load', `${A.fillFailedLosses([old])} ${old.ztraty_utocnik} ${old.zabito_stihacky} ${old.id}`, '1 820 420 x');
    eq('a second pass fills nothing', A.fillFailedLosses([old]), 0);
    const ok = A.parseLine('2.10.2026\t6:47:23\tPartyzánský útok na Ankh-Morpork(#79) [HOLY] - mikrobbb se zdařil. Připravenost nepřátelské armády byla snížena o 4% , zabito bylo 2 agentů a zapálením zásob ropy klesla zásoba energie nepřítele o 201 MWh. Při bojích zahynulo 7368 našich a 1740 nepřátelských vojáků. Získáno 1895 zkušeností.');
    eq('a successful partisan is unchanged', `${ok.ztraty_utocnik} ${A.fillFailedLosses([ok])}`, '7368 0');
}

section('our defences: losses read from the text, defender variables (2026-11-25)');
{
    const dn = { druh: 'obrana', typ: 'nocni', cil_id: 95, cas: '2026-11-23 10:06:49',
        raw: '23.11.2026 10:06:49 Nepřátelským mechům Nebudeme smútiť(#97) [HOLY] - Olko se podařilo během nočního tažení naší zemí zlikvidovat 2236 nepřipravených vojáků, 39 tanků a 2 stíhaček. S nimi bylo zničeno 40 vojenských základen. Zničeno bylo 1538 útočících a 0 bránících mechů. Získáno 1479 zkušeností.' };
    const L = A.defenceLosses(dn);
    eq('noční on us: what we lost / what they lost', `${L.ours} ${L.theirs} ${L.repelled}`, `${2236 + 39 * 5 + 2 * 3.5 + 40 * 5} ${1538 * 2.7} false`);
    const sc = A.scopeFor(dn, { mozek: '95 od 20.11.2026 21:26' });
    eq('as variables, with OUR mozek', `${sc.obrana} ${sc.obrana_nase_ztraty} ${sc.obrana_ztraty_nepritele} ${sc.odrazeno} ${sc.mozek_obrance}`, `1 ${L.ours} ${L.theirs} 0 1.25`);
    const dt = { druh: 'obrana', typ: 'tyl', raw: '22.11.2026 13:12:02 Bleskový úder tankové brigády Ankh-Morpork(#60) [HOLY] - mikrobbb byl odražen. Ztratili jsme při tom 70 tanků a nepřítel 133. Získáno 396 zkušeností.' };
    eq('a repelled týl', JSON.stringify(A.defenceLosses(dt)), JSON.stringify({ ours: 350, theirs: 665, repelled: true }));
    const dp = { druh: 'obrana', typ: 'partyzansky', raw: 'Země TB21(#141) [HOLY] - TB21 na nás podnikla partyzánský útok . Připravenost naší armády byla snížena o 2% , zabito bylo 2 agentů a zapálením zásob ropy klesla zásoba energie o 292 MWh. Při bojích zahynulo 7783 útočících a 3914 našich vojáků. Získáno 2741 zkušeností.' };
    eq('a partisan on us: soldiers, agents, energy', JSON.stringify(A.defenceLosses(dp)), JSON.stringify({ ours: 3914 + 30 + 0.02 * 292, theirs: 7783, repelled: false }));
    const dl = { druh: 'obrana', typ: 'nalet', raw: 'Země Trutnov(#173) [S.S.T.] - alksj podnikla letecký útok na naše strategická vojenská zařízení. Nálety nám zničily 57 vojenských základen. Bylo zničeno 260 našich stíhaček a 52 bunkrů. Nepřítel v bojích ztratil 590 stíhaček. Spokojenost v naší zemi poklesla o 0%. Získáno 694 zkušeností.' };
    eq('a nálet on us', JSON.stringify(A.defenceLosses(dl)), JSON.stringify({ ours: 57 * 5 + 260 * 3.5 + 52 * 3.5, theirs: 590 * 3.5, repelled: false }));
    eq('our own attack is not a defence', `${A.scopeFor({ typ: 'nocni' }, {}).obrana} ${A.scopeFor({ typ: 'nocni' }, {}).obrana_nase_ztraty}`, '0 0');
}

section('Tajemství mozku: who has it, from when');
{
    const L = A.parseMozek('47, #83; 118 od 2.10.2026 13:00');
    eq('ids, and a start for the one that researched it later', JSON.stringify(L), '[{"id":47},{"id":83},{"id":118,"od":"2026-10-02 13:00"}]');
    eq('without a time it starts at midnight', A.parseMozek('118 od 2.10.2026')[0].od, '2026-10-02 00:00');
    eq('with seconds, between two attacks', A.mozekFor({ utocnik_id: 55, cas: '2026-10-02 06:47:11' }, '55 od 2.10.2026 6:47:15')
        + '/' + A.mozekFor({ utocnik_id: 55, cas: '2026-10-02 06:47:23' }, '55 od 2.10.2026 6:47:15'), '1/1.25');
    const at = (id, cas) => A.mozekFor({ utocnik_id: id, cas }, '47, 83, 118 od 2.10.2026 13:00');
    eq('has it all along', at(47, '2026-09-30 20:00:00'), 1.25);
    eq('before researching it', at(118, '2026-10-01 10:17:40'), 1);
    eq('after', at(118, '2026-10-03 13:22:09'), 1.25);
    eq('not listed', at(68, '2026-10-03 09:13:00'), 1);
    eq('as a formula variable', A.scopeFor({ typ: 'tyl', utocnik_id: 83, cas: '2026-10-02 15:52:18', xp: 188 }, { mozek: '83' }).mozek, 1.25);
    // A new age numbers countries afresh: "do" ends an entry, a number may come twice.
    const ages = '48 do 14.11.2026, 118 od 3.10.2026 13:15 do 14.11.2026, 48 od 22.11.2026';
    eq('"do" read', JSON.stringify(A.parseMozek(ages)[1]), '{"id":118,"od":"2026-10-03 13:15","do":"2026-11-14 00:00"}');
    const ag = (id, cas) => A.mozekFor({ utocnik_id: id, cas }, ages);
    eq('last age, before the end', ag(118, '2026-11-13 19:58:45'), 1.25);
    eq('new age, same number: not the same country', ag(118, '2026-11-20 22:00:00'), 1);
    eq('a number listed in both ages: old', ag(48, '2026-11-09 12:50:27'), 1.25);
    eq('…in between', ag(48, '2026-11-20 22:00:00'), 1);
    eq('…new', ag(48, '2026-11-23 10:00:00'), 1.25);
    eq('nothing typed: 1', A.scopeFor({ typ: 'tyl', utocnik_id: 83, cas: '2026-10-02 15:52:18', xp: 188 }, {}).mozek, 1);
}

section('wars: when each began, hours since for an attack');
{
    const fs = require('fs');
    const path = require('path');
    const v = A.parseValky(fs.readFileSync(path.join(__dirname, '..', 'samples', 'valky-tvfn.html'), 'utf8'), 2026);
    eq('one war read', JSON.stringify(v), '[{"ali":"TVFN","proti":".B.I.S.","od":"2026-09-30 08:07"}]');
    eq('the collector\'s line reads the same', JSON.stringify(A.parseValky('### VALKY 2026-10-03 16:00:00\nVálka TVFN vs. .B.I.S. Od 30.09. 08:07 Probíhá už 83 hodin.', 2026)), JSON.stringify(v));
    eq('hours since it began', A.warHours({ cas: '2026-09-30 20:37:00', cil_aliance: '.B.I.S.' }, v), 12.5);
    eq('as a formula variable', A.scopeFor({ cas: '2026-09-30 20:37:00', cil_aliance: '.B.I.S.', typ: 'nocni' }, { valky: v }).valka_hodin, 12.5);
    eq('no war with that alliance: none', A.warHours({ cas: '2026-09-30 20:37:00', cil_aliance: 'HOLY' }, v), null);
}

section('wars that have ended');
{
    const fs = require('fs');
    const path = require('path');
    const v = A.parseValky(fs.readFileSync(path.join(__dirname, '..', 'samples', 'valky-ejz.txt'), 'utf8'), 2026);
    eq('four wars of EJZ', v.map(x => x.ali + '×' + x.proti).join(), 'EJZ×MaNTiNeL,NATO×EJZ,EJZ×TVFN,EJZ×HOLY');
    eq('an ended one has its end', v[3].do, '2026-10-03 13:33');
    eq('an ongoing one has none', v[1].do, undefined);
    eq('during the war: hours since it began', A.warHours({ cas: '2026-10-03 13:22:00', cil_aliance: 'HOLY' }, v), 77 + 21 / 60);
    eq('after it ended: not in war', A.warHours({ cas: '2026-10-03 14:00:00', cil_aliance: 'HOLY' }, v), null);
}

section('wars from the alliance page (p=aliance, Aktuální války)');
{
    const fs = require('fs');
    const path = require('path');
    const v = A.parseValky(fs.readFileSync(path.join(__dirname, '..', 'samples', 'aliance-valky.html'), 'utf8'), 2026);
    eq('three wars, the declaring alliance first', v.map(x => `${x.ali}>${x.proti} ${x.od}`).join(', '),
        'EJZ>YOZZEFY 2026-10-06 08:02, EJZ>*MAFIE* 2026-10-05 05:50, *MAFIE*>EJZ 2026-10-04 07:30');
    eq('copied as text reads the same', JSON.stringify(A.parseValky('EJZ ---> YOZZEFY\tVÁLKA\t6.10. 08:02', 2026)), JSON.stringify([v[0]]));
    eq('an attack on MAFIE counts from their declaration', A.warHours({ cas: '2026-10-04 23:04:04', cil_aliance: '*MAFIE*' }, v), 15 + 34 / 60 + 4 / 3600);
    const list = [{ ali: 'EJZ', proti: 'HOLY', od: '2026-09-30 08:01' }];
    eq('merging: new wars added, a known one gets its end', A.mergeValky(list, v.concat([{ ali: 'EJZ', proti: 'HOLY', od: '2026-09-30 08:01', do: '2026-10-03 13:33' }])), 4);
    eq('merging again changes nothing', `${A.mergeValky(list, v)}/${list.length}/${list[0].do}`, '0/4/2026-10-03 13:33');
    // first hour of full war: 12-13 h after a war with the target's alliance
    // was declared - by either side (the user, 2026-11-26)
    const at = (cas, ali) => A.scopeFor({ typ: 'nocni', cas, cil_aliance: ali }, { valky: v }).valka_prvni_hodina;
    eq('YOZZEFY 6.10 20:03 (12 h 1 min after our declaration)', at('2026-10-06 20:03:00', 'YOZZEFY'), 1);
    eq('11 h 59 min: not yet full war', at('2026-10-06 20:01:00', 'YOZZEFY'), 0);
    eq('13 h after: the bonus hour is over', at('2026-10-06 21:02:00', 'YOZZEFY'), 0);
    eq('a war declared on us has its bonus hour too', at('2026-10-04 19:45:00', '*MAFIE*'), 1);
    eq('…and it ends 13 h after their declaration', at('2026-10-04 20:31:00', '*MAFIE*'), 0);
    eq('our declaration on MAFIE counts', at('2026-10-05 18:48:00', '*MAFIE*'), 1);
    eq('a war of another alliance does not', at('2026-10-04 19:45:00', 'NATO'), 0);
    const onUs = [{ ali: 'NATO', proti: 'Outlogs', od: '2026-11-23 06:15' }];
    eq('NATO on Outlogs 23.11 06:15: Outlogs on NATO at 19:03 gets 1.1',
        A.scopeFor({ typ: 'nocni', cas: '2026-11-23 19:03:00', cil_aliance: 'NATO' }, { valky: onUs }).valka_xp, 1.1);
    // The previous age's týl rounds were .ghost's: they get his number, so mozek applies.
    const oldTylG = { id: 'x1', typ: 'tyl', cas: '2026-09-21 09:55:59', cil_id: 69, xp: 29972, raw: 'Naší tankové brigádě se podařilo bleskovým úderem napadnout týl' };
    const oldNoc = { id: 'x2', typ: 'nocni', cas: '2026-09-16 08:35:05', cil_id: 61, xp: 15407 };
    const newTyl = { id: 'x3', typ: 'tyl', cas: '2026-09-30 20:09:24', cil_id: 91, xp: 150 };
    const theirs = { id: 'x4', typ: 'tyl', cas: '2026-09-21 10:00:00', druh: 'obrana', cil_id: 47, xp: 10 };
    const named = { id: 'x5', typ: 'tyl', cas: '2026-09-21 10:00:00', utocnik_id: 83, cil_id: 69, xp: 10 };
    eq('previous-age týl without an attacker: filled', A.fillPreviousAgeAttacker([oldTylG, oldNoc, newTyl, theirs, named]), 1);
    eq('…as .ghost (#48), id kept', `${oldTylG.utocnik_id} ${oldTylG.utocnik_hrac} ${oldTylG.id}`, '48 .ghost x1');
    eq('noční, this age, a defence and a named attacker stay', [oldNoc, newTyl, theirs].map(r => r.utocnik_id || '-').join('') + named.utocnik_id, '---83');
    eq('mozek now applies to it', A.scopeFor(oldTylG, { mozek: '47, 48' }).mozek, 1.25);
    eq('a second pass fills nothing', A.fillPreviousAgeAttacker([oldTylG]), 0);
    // A guessed rank that could change the penalty keeps the attack out of fits.
    const ru = (hu, ju, hd, jd) => A.rankUnsure({ hodnost_utocnik: hu, hodnost_utocnik_jiste: ju, hodnost_obrance: hd, hodnost_obrance_jiste: jd });
    eq('both ranks exact: sure', ru(7, 1, 4, 1), false);
    eq('guessed defender, leading by 2: one rank higher drops the penalty', ru(7, 1, 5, 0), true);
    eq('guessed defender, leading by 1: one lower would add it', ru(6, 1, 5, 0), true);
    eq('guessed defender, defender ahead by 2: no penalty either way', ru(5, 1, 7, 0), false);
    eq('guessed defender, attacker below rank 5 either way: no penalty', ru(3, 1, 2, 0), false);
    eq('guessed attacker at the 20 % cap, leading by 6: still 20 % either way', ru(12, 0, 6, 1), false);
    eq('no ranks: nothing to judge', A.rankUnsure({}), false);
    // The presets' rank rule since 26.11: the user's (lead - 1) x 5 %, at most 20 %.
    const pen = (hu, hd) => A.scopeFor({ typ: 'nocni', hodnost_utocnik: hu, hodnost_obrance: hd }, {}).hodnost_postih;
    eq('lead 1: nothing, lead 2: -5, 3: -10, 4: -15, 5: -20, 6: still -20',
        [pen(8, 7), pen(8, 6), pen(8, 5), pen(8, 4), pen(8, 3), pen(8, 2)].join(','), '0,-5,-10,-15,-20,-20');
    eq('below rank 5, or a higher defender: nothing', `${pen(4, 1)}/${pen(6, 9)}`, '0/0');
    eq('the literal rule stays as its own variable', A.scopeFor({ typ: 'nocni', hodnost_utocnik: 8, hodnost_obrance: 6 }, {}).hodnost_bonus, -10);
    // Rank 15 (Ničitel populace) and up: +5 % XP from attacks and defences (16.12)
    const r15 = (hu, hd) => { const s = A.scopeFor({ typ: 'nalet', hodnost_utocnik: hu, hodnost_obrance: hd }, {}); return `${s.hodnost_xp}/${s.hodnost_xp_obrance}`; };
    eq('hodnost_xp: 1 at 14, 1.05 at 15 and 17; the defender\'s own', [r15(14, 12), r15(15, 12), r15(17, 15), r15(13, 16)].join(' '), '1/1 1.05/1 1.05/1.05 1/1.05');
    eq('a guessed defender at lead 4: one rank lower changes it now (15 -> 20 %)', ru(9, 1, 5, 0), true);
    eq('a guessed defender at lead 6: 20 % either way', ru(11, 1, 5, 0), false);
    // War state as an XP factor: half in a just-declared war, +10 % in the first full hour.
    const w2 = [{ ali: 'EJZ', proti: '.B.I.S.', od: '2026-11-12 16:50' }];
    const wx = (cas, valky = w2, ali = '.B.I.S.') => A.scopeFor({ typ: 'partyzansky', cas, cil_aliance: ali }, { valky }).valka_xp;
    eq('minutes after the declaration: 0.5', wx('2026-11-12 16:54:10'), 0.5);
    eq('11.9 h in: still 0.5', wx('2026-11-13 04:44:00'), 0.5);
    eq('first full hour: 1.1', wx('2026-11-13 05:10:00'), 1.1);
    eq('later: 1', wx('2026-11-13 10:24:00'), 1);
    eq('another alliance: 1', wx('2026-11-12 17:00:00', w2, 'NATO'), 1);
    eq('no wars known: 1', A.scopeFor({ typ: 'nocni', cas: '2026-11-12 17:00:00', cil_aliance: '.B.I.S.' }, {}).valka_xp, 1);
    eq('before the declaration: 1', wx('2026-11-12 16:00:00'), 1);
    const both = [{ ali: '*MAFIE*', proti: 'EJZ', od: '2026-10-04 07:30', do: '2026-10-07 23:12' }, { ali: 'EJZ', proti: '*MAFIE*', od: '2026-10-05 05:50' }];
    eq('their older war is in full force: our fresh one does not halve', wx('2026-10-05 11:10:00', both, '*MAFIE*'), 1);
    eq('a war that ended does not count', wx('2026-10-08 10:00:00', [both[0]], '*MAFIE*'), 1);
    eq('a target without an alliance: no war possible, a third', A.scopeFor({ typ: 'tyl', cas: '2026-11-20 21:23:52', cil_id: 50, cil_aliance: null }, { valky: w2 }).valka_xp, 1 / 3);
    eq('…with no wars typed in too', A.scopeFor({ typ: 'tyl', cas: '2026-11-20 21:23:52', cil_id: 50 }, {}).valka_xp, 1 / 3);
    eq('a record without a target stays at 1', A.scopeFor({ typ: 'tyl', cas: '2026-11-20 21:23:52' }, {}).valka_xp, 1);
    // Upload parts: the worker refuses a body over 5 MB (2026-11-30).
    const ch = A.uploadChunks([{ id: 'a', x: 1, y: null, vlozeno: 'z' }, null, { id: 'b', x: 'ž'.repeat(10) }, { id: 'c', x: 2 }], { maxBytes: 30 });
    eq('parts: order kept, empty values, vlozeno and nulls dropped, a part closes at maxBytes (UTF-8)',
        JSON.stringify(ch), JSON.stringify([[{ id: 'a', x: 1 }], [{ id: 'b', x: 'ž'.repeat(10) }], [{ id: 'c', x: 2 }]]));
    eq('parts: a record over maxBytes goes alone, maxCount holds',
        A.uploadChunks([{ id: 'a', x: 'y'.repeat(99) }, { id: 'b' }, { id: 'c' }, { id: 'd' }], { maxBytes: 50, maxCount: 2 }).map(p => p.map(r => r.id).join('')).join('|'), 'a|bc|d');
    eq('parts: cols keep only those keys; none, nothing to send', JSON.stringify(A.uploadChunks([{ id: 'a', x: 1, raw: 't' }], { cols: ['id', 'raw'] }))
        + '/' + A.uploadChunks([]).length, '[[{"id":"a","raw":"t"}]]/0');
    // "Bez války": alliances we were not at war with (the user: EG and CUL on 20.11.).
    const cul = (cas, s) => A.scopeFor({ typ: 'tyl', cas, cil_id: 176, cil_aliance: 'CUL' }, s);
    eq('listed alliance, no war known: a third', cul('2026-11-20 21:13:54', { bezValky: 'CUL od 20.11.2026' }).valka_xp, 1 / 3);
    eq('…tag case does not matter', cul('2026-11-20 21:13:54', { bezValky: 'cul' }).valka_xp, 1 / 3);
    eq('…before its "od": 1', cul('2026-11-19 23:00:00', { bezValky: 'CUL od 20.11.2026' }).valka_xp, 1);
    eq('…after its "do": 1', cul('2026-11-21 10:00:00', { bezValky: 'Django do 14.11.2026, CUL od 20.11.2026 do 21.11.2026 6:00' }).valka_xp, 1);
    eq('…a known war always wins (full war 1, first hour 1.1)',
        cul('2026-11-24 10:00:00', { bezValky: 'CUL', valky: [{ ali: 'EG', proti: 'CUL', od: '2026-11-22 12:00' }] }).valka_xp + '/'
        + cul('2026-11-23 00:30:00', { bezValky: 'CUL', valky: [{ ali: 'EG', proti: 'CUL', od: '2026-11-22 12:00' }] }).valka_xp, '1/1.1');
    eq('…"-" lists none', cul('2026-11-20 21:13:54', { bezValky: '-' }).valka_xp, 1);
    eq('parse: tags with dots and stars, od/do with time',
        JSON.stringify(A.parseBezValky('.B.I.S. od 1.10.2026 8:05, *MAFIE* do 5.10.2026; od 1.1.2026')),
        JSON.stringify([{ tag: '.B.I.S.', od: '2026-10-01 08:05' }, { tag: '*MAFIE*', do: '2026-10-05 00:00' }]));
    eq('unknown war state flagged: unlisted alliance 1, listed 0, known war 0, no alliance 0',
        [cul('2026-11-20 21:13:54', {}).valka_neznama, cul('2026-11-20 21:13:54', { bezValky: 'CUL' }).valka_neznama,
         cul('2026-11-24 10:00:00', { valky: [{ ali: 'EG', proti: 'CUL', od: '2026-11-22 12:00' }] }).valka_neznama,
         A.scopeFor({ typ: 'tyl', cas: '2026-11-20 21:23:52', cil_id: 50 }, {}).valka_neznama].join(','), '1,0,0,0');
    eq('readiness drop as a variable', A.scopeFor({ typ: 'tyl', pripravenost_pokles: 7 }, {}).pripravenost_pokles + '/' + A.scopeFor({ typ: 'nocni' }, {}).pripravenost_pokles, '7/0');
    eq('no wars known: 0', A.scopeFor({ typ: 'nocni', cas: '2026-10-06 20:03:00', cil_aliance: 'YOZZEFY' }, {}).valka_prvni_hodina, 0);
}

section('sesvačenost from the žebříček (2026-11-26)');
{
    // The collector writes the coloured cell's title ("78%" = gains 22 % lower,
    // the user) after the row: "… (8) Outlogs Fund zisky 78%".
    const zeb = A.parseZebricek('### ZEBRICEK 2026-11-26 15:00:00\n'
        + '11 HodímeZaHlavuAJedemeDál(#42) [Outlogs] - Klimovec (#38060) (zástupce) 55 6 259km2 587k 278k (8) Outlogs Fund zisky 78%\n'
        + '12 Země(#43) [(.-Y-.)] - x (#1) 5 000km2 100k 200k (5) (.-Y-.) Dikt zisky 100%\n'
        + '13 Bez(#44) [X] - y (#2) 5 000km2 100k 200k (5) X Tech');
    eq('78 % of the gains left = sesvačenost 22', zeb[42].sesvacenost, 22);
    eq('…with the time of its block', zeb[42].sesvacenost_at, '2026-11-26 15:00:00');
    ok('the row still gives hodnost and XP', zeb[42].hodnost === 8 && zeb[42].lo <= 587000 && zeb[42].hi >= 587000);
    eq('a bracket in the alliance tag does not stop it', zeb[43].sesvacenost, 0);
    eq('a row without the cell (a hand-copied page): none', zeb[44].sesvacenost, undefined);
    const two = A.parseZebricek('### ZEBRICEK 2026-11-26 15:00:00\n'
        + 'A(#51) [X] - a (#5) 5 000km2 100k 200k (5) X Fund zisky 90% B(#52) [X] - b (#6) 5 000km2 100k 200k (5) X Fund zisky 60%');
    eq('two rows on one line keep their own', `${two[51].sesvacenost}/${two[52].sesvacenost}`, '10/40');
    const gap = A.parseZebricek('### ZEBRICEK 2026-11-26 15:00:00\n'
        + 'A(#53) [X] - a (#5) 5 000km2 100k 200k (5) X Fund B(#54) [X] - b (#6) 5 000km2 100k 200k (5) X Fund zisky 60%');
    eq("a row without the cell does not take the next row's", `${gap[53].sesvacenost}/${gap[54].sesvacenost}`, 'undefined/40');

    // Onto the attacks: the closest reading within 12 h, for both sides.
    const atk = { cas: '2026-11-26 14:30:00', typ: 'nocni', utocnik_id: 42, cil_id: 43, xp: 1000 };
    const old = { cas: '2026-11-25 10:00:00', typ: 'nocni', utocnik_id: 42, cil_id: 43, xp: 1000 };
    const def = { cas: '2026-11-26 14:00:00', typ: 'nocni', druh: 'obrana', utocnik_id: 43, cil_id: 42, xp: 500 };
    const res = A.applySesvacenost([atk, old, def], zeb);
    eq('attacker and target, hours to the reading',
        `${atk.sesvacenost_utocnik}/${atk.sesvacenost_utocnik_h} ${atk.sesvacenost_obrance}/${atk.sesvacenost_obrance_h}`, '22/0.5 0/0.5');
    eq('a reading 29 h after the attack: not written', old.sesvacenost_utocnik, undefined);
    eq('defences are left alone', def.sesvacenost_obrance, undefined);
    eq('counted per side', `${res.utocnik}/${res.obrance}`, '1/1');
    A.applySesvacenost([atk], { 42: [{ sesvacenost: 30, at: '2026-11-26 14:20:00' }, { sesvacenost: 5, at: '2026-11-26 20:00:00' }] });
    eq('of several readings the closest; it replaces a farther one', `${atk.sesvacenost_utocnik}/${atk.sesvacenost_utocnik_h}`, '30/-0.2');
    A.applySesvacenost([atk], { 42: [{ sesvacenost: 1, at: '2026-11-26 15:30:00' }] });
    eq('a farther reading does not replace a closer one', atk.sesvacenost_utocnik, 30);
    const s = A.scopeFor(atk, {});
    eq('as variables', `${s.sesvacenost_utocnik} ${s.sesvacenost_obrance} ${s.sesvacenost_utocnik_h}`, '30 0 -0.2');
    ok('nothing read near the attack: NaN, not 0', Number.isNaN(A.scopeFor(old, {}).sesvacenost_obrance));
}

section('XP before the attack against prestiž (2026-12-01)');
{
    // The collector's alliance page (exact "Zkušenosti", members) and žebříček
    // for #95, as the user read them on 1.12.: 826 200 XP, prestiž 657 301.
    const zeb = A.parseZebricek('### ALIANCE EG 2026-12-01 09:00:00\n'
        + 'Pošta +_+sun+_+(#95) - happyguy\t826200\n'
        + '1\tPošta +_+sun+_+(#95) - happyguy\t10479km2\t657301\t(9)\tRobo\n'
        + '### ZEBRICEK 2026-12-01 09:00:00\n'
        + '7 +_+sun+_+(#95) [EG] - happyguy (#1) 10 479km2 826k 657k (9) EG Robo');
    eq('alliance figure + žebříček: a range of 800', `${zeb[95].lo}..${zeb[95].hi}`, '826200..826999');
    const R = { 95: { lo: 100000, hi: 100800, at: '2026-12-01 09:00:00' } };
    const mk = () => [
        { id: 'a1', cas: '2026-12-01 08:00:00', typ: 'nalet', utocnik_id: 95, cil_id: 76, xp: 1000, prestiz_utocnik: 97000 },
        { id: 'a2', cas: '2026-12-01 08:30:00', typ: 'nalet', utocnik_id: 95, cil_id: 76, xp: 2000, prestiz_utocnik: 99500 },
        { id: 'd1', cas: '2026-12-01 08:40:00', typ: 'nocni', druh: 'obrana', utocnik_id: 9, cil_id: 95, xp: 300 },
        { id: 'a3', cas: '2026-12-01 10:00:00', typ: 'nalet', utocnik_id: 95, cil_id: 76, xp: 5000, prestiz_utocnik: 99000 },
        { id: 'x1', cas: '2026-12-01 08:10:00', typ: 'nocni', utocnik_id: 31, cil_id: 76, xp: 7000 },
    ];
    let recs = mk();
    const res = A.applyXpPred(recs, [], R);
    const by = id => recs.find(r => r.id === id);
    eq('the middle of the reading minus his gains from the attack on (defences too)',
        `${by('a1').xp_utocnik} ${by('a2').xp_utocnik}`, `${100400 - 3300} ${100400 - 2300}`);
    eq('hours to the reading', `${by('a1').xp_utocnik_h}/${by('a2').xp_utocnik_h}`, '1/0.5');
    eq('an attack after the reading, another attacker, a defence: nothing',
        [by('a3').xp_utocnik, by('x1').xp_utocnik, by('d1').xp_utocnik].join(','), ',,');
    eq('counted', res.utocnik, 2);
    const s1 = A.scopeFor(by('a1'), {}), s2 = A.scopeFor(by('a2'), {});
    eq('marze and pod_carou', `${s1.marze}/${s1.pod_carou} ${s2.marze}/${s2.pod_carou}`, '-100/1 1400/0');
    ok('pod_2_carou: 0 just past the line, 1 past twice the prestiž, 0 without a reading',
        s1.pod_2_carou === 0 && s2.pod_2_carou === 0 && A.scopeFor(Object.assign({}, by('a1'), { prestiz_utocnik: 40000 }), {}).pod_2_carou === 1
        && A.scopeFor(by('a3'), {}).pod_2_carou === 0);
    const s3 = A.scopeFor(by('a3'), {});
    ok('no reading: marze NaN, pod_carou 0 (a formula keeps the attack), marze_znama 0',
        Number.isNaN(s3.marze) && s3.pod_carou === 0 && s3.marze_znama === 0 && s1.marze_znama === 1);
    recs = mk();
    A.applyXpPred(recs, [{ utocnik_id: 95, cas: '2026-12-01 08:00:00', xp: 1000 }, { utocnik_id: 95, cas: '2026-12-01 08:30:00', xp: 2000 },
        { utocnik_id: 95, cas: '2026-12-01 08:40:00', xp: 300 }, { utocnik_id: 95, cas: '2026-12-01 08:50:00', xp: 50 }], R);
    eq('archive rows reaching back to the attack win (a spy gain the store lacks)', by('a1').xp_utocnik, 100400 - 3350);
    recs = mk();
    A.applyXpPred(recs, [], { 95: { lo: 1600000, hi: 1600500, at: '2026-12-01 09:00:00' } });
    eq('from hodnost 12 a defence adds nothing', by('a1').xp_utocnik, 1600250 - 3000);
    recs = mk();
    A.applyXpPred(recs, [], { 95: { lo: 600000, hi: 849999, at: '2026-12-01 09:00:00' } });
    eq('a reading wider than 2 000: nothing', by('a1').xp_utocnik, undefined);
    recs = mk();
    A.applyXpPred(recs, [], { 95: { lo: 100000, hi: 100800, at: '2026-12-04 09:00:00' } });
    eq('a reading more than 72 h later: nothing', by('a1').xp_utocnik, undefined);
    recs = mk();
    A.applyXpPred(recs, [], R);
    A.applyXpPred(recs, [], { 95: { lo: 200000, hi: 200800, at: '2026-12-01 14:00:00' } });
    eq('a farther reading does not replace a closer one', by('a2').xp_utocnik, 100400 - 2300);
}

section('XP before an attack from the moment of a rank-up');
{
    // #36 on 25.11.: rank 7 at 09:58:38, rank 8 (400 000) at 09:58:48, so
    // before the second attack his XP was 400 000 plus at most the first
    // attack's 5 000 - the middle is 402 500.
    const at = (id, cas, xp, hu, extra) => Object.assign({ id, cas, typ: 'nocni', utocnik_id: 36, cil_id: 82, xp,
        hodnost_utocnik: hu, hodnost_utocnik_jiste: hu ? 1 : null, prestiz_utocnik: 500000 }, extra || {});
    const mk = () => [
        at('r1', '2026-11-24 09:58:38', 5000, 7),
        at('r2', '2026-11-24 09:58:48', 6000, 8),
        { id: 'd1', cas: '2026-11-24 20:00:00', typ: 'nocni', druh: 'obrana', utocnik_id: 9, cil_id: 36, xp: 1500 },
        at('r3', '2026-11-25 22:05:22', 10000, 8, { prestiz_utocnik: 412000 }),
        at('r4', '2026-11-25 22:05:51', 7000, 8, { prestiz_utocnik: 405000 }),
        at('r5', '2026-11-24 08:00:00', 2000, null),
        at('r6', '2026-11-28 09:00:00', 2000, 8),
        at('x1', '2026-11-25 22:00:00', 9000, 9, { utocnik_id: 31 }),
    ];
    let recs = mk();
    const by = id => recs.find(r => r.id === id);
    const res = A.applyXpFromRanks(recs);
    eq('the rank threshold plus half the gap, then his gains (defences too) either way',
        ['r1', 'r2', 'r3', 'r4', 'r5'].map(id => by(id).xp_utocnik_odhad).join(' '),
        [402500 - 5000, 402500, 402500 + 6000 + 1500, 402500 + 6000 + 1500 + 10000, 402500 - 5000 - 2000].join(' '));
    eq('hours to the moment (negative = it came before the attack)', `${by('r2').xp_utocnik_odhad_h} ${by('r3').xp_utocnik_odhad_h}`, '0 -36.1');
    eq('more than 72 h away, or another attacker without a rank-up: nothing',
        `${by('r6').xp_utocnik_odhad}|${by('x1').xp_utocnik_odhad}`, 'undefined|undefined');
    eq('counted', res.utocnik, 5);
    const s3 = A.scopeFor(by('r3'), {}), s4 = A.scopeFor(by('r4'), {});
    eq('stands in for a reading: marze, pod_carou, xp_z_hodnosti',
        `${s3.marze}/${s3.pod_carou}/${s3.xp_z_hodnosti} ${s4.marze}/${s4.pod_carou}`, `${412000 - 410000}/0/1 ${405000 - 420000}/1`);
    recs = mk();
    by('r3').xp_utocnik = 300000; by('r3').xp_utocnik_h = 2;
    A.applyXpFromRanks(recs);
    const s = A.scopeFor(by('r3'), {});
    eq('a reading comes first', `${s.xp_utocnik}/${s.xp_z_hodnosti}`, '300000/0');
    recs = mk();
    by('r1').xp = 30000;
    A.applyXpFromRanks(recs);
    eq('a gap over 20 000 is too loose: nothing', by('r3').xp_utocnik_odhad, undefined);
    recs = mk().concat([at('n1', '2026-11-26 10:00:00', 500, 2), at('n2', '2026-11-26 10:05:00', 500, 3)]);
    A.applyXpFromRanks(recs);
    ok('a new age (his rank falls) starts again: its own rank-up only', by('n1').xp_utocnik_odhad === 20000 - 250 && by('r4').xp_utocnik_odhad === 420000);
    recs = mk();
    A.applyXpFromRanks(recs);
    recs.forEach(r => { if (r.id === 'r1') r.hodnost_utocnik = 8; });
    A.applyXpFromRanks(recs);
    eq('worked out again from scratch each time', by('r3').xp_utocnik_odhad, undefined);
}

process.exit(done() ? 1 : 0);
