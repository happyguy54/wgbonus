# XP analysis

`node analyza/data.js` downloads the shared store into `rows.json`; `lib.js`
(least squares, Nelder-Mead, hodnost factor) and `rounds.js` (rounds = same
attacker and target within 30 minutes; a fit with a free multiplier per round)
are what the findings below came from. `rows.json`, `attacks.json` and `konflikty.json` are not
committed.

## A whole round: týl, noční, nálet (2026-12-07)

The Poznatky tab now plans a whole round on one target with all three
tactical types (`page.js` planCombined, below the nálet planner; checks in
`tests/page.test.js`). One block per type, in any of the 6 orders; per block
a send policy and a length (týl up to 10, noční 20, nálet 14, as the spec;
the page says when the chosen plan has a block that long; the nálet
planner's own run, below, is as long as its "Počet útoků" allows). Every
prefix of every block is a plan. A block's raids depend only on the state it
starts from and its policy, so each block is run once per start state. In
node: 166 560 plans in 60-90 ms on the ghost placeholders below, 28 plans in
1-5 ms when only nálet is possible, and up to ~1.43 million plans in
~420-510 ms when every policy is possible (a weak target, e.g. the
placeholders at his +0 to +50 %, or plenty of your mechs and tanks). In
Windows Chrome the longest task was 60-66 ms on the placeholders, 140-150
ms with 400 000 mechs, 110-120 ms on the import and 380-445 ms on those
largest trees. The tests allow 1 s; the page waits 300 ms after the last
keystroke and does not plan the same inputs twice.

Everything is counted in whole turns, as the round is played, so the
families table, the run table and the turn limit agree. The bar lambda =
cutoff (80 %) × the best XP per turn of any plan with at least 3 raids;
net = XP − lambda × turns; over all plans in one pass, the highest net wins,
and within a tenth of a turn's worth of it the plan with the fewest turns
(never one at net ≤ 0 while another pays). When no plan has 3 raids (a
short turn limit), the bar comes from every plan, and the page says so.
When no plan pays (laťka over 100 %), the page names the plan with the most
XP per turn, not the shortest. A first version chose in fractions of a
turn, as the nálet planner does, and then played the winner in whole turns.
A review found two problems with that:
- The whole-turn run could go over the turn limit (19 of 156 limits).
- Fractions of a turn assume that readiness gained beyond the target carries
  over, but readiness stops at 100. With the target at 100, a týl costs 1
  turn, not 0.78. The chosen plan then ran 130 turns at net 11 002, while
  another family netted 24 088.
The whole-turn search costs no more time (the same tree).

The nálet planner's own run up to its stop is one more nálet-only plan,
when his readiness is 100 % at the start (the nálet planner has no
readiness of his) and you have as many jets as it sends; with a turn limit,
only its raids that fit. The nálet alone is that run, so both planners show
the same raids, XP and turns, unless a nálet-only plan of the search pays
and nets more than a tenth of a turn's worth more at the round's bar. Then
the page shows the search's plan and says why the two differ: the nálet
planner chooses in fractions of a turn, without the turn limit, and with a
bar from nálety alone. When only nálet is possible, the bar is the nálet
planner's too, also when not even its first raid pays. A second review
found the first rule (the planner's run always, every other nálet-only plan
dropped) wrong two ways:
- With your tanks but no mechs at +161.8 %, the round was 8× nálet at 1.4×
  plus 1× týl (56 694 XP in 43 turns, net 6 931), while the same nálety
  alone net 7 314: the týl earned less than the bar. It now picks 9× nálet
  at 1.7× (65 303 XP in 50 turns, net 7 439).
- The planner's run lost to a whole-turn nálet-only plan by more than a
  tenth of a turn in 1 393 of 2 103 random only-nálet inputs, and 31 of
  them said "nothing pays". At his +161.8 %, target 100 and laťka 95 %
  the planner's 4 raids net −391 at its own bar; 2× nálet at 1.4× nets
  +564. With his ghost units and target 100 the planner's 9 raids net
  15 251, 8 raids 16 123.
When no nálet-only plan pays at the round's bar (týl and noční set it), the
nálet alone stays the planner's run, for the comparison.

The page also shows the best plan of each family of types (nálet; týl +
nálet; noční; týl + noční; noční + nálet; all three; týl), or why it is
impossible, with the numbers needed: what a type needs at his start and
after only the other types of that family (the search records the least
send of each type per set of types played before it), or the turn limit. A
family whose net is 0 or less is marked "nevyplatí se". Below the verdict:
- how flat the top is: the other plans within 2 % of the best net (at
  least a tenth of a turn's worth), with their turns, XP and (same order)
  raids per type. A 1 % change of one input can move the counts by several
  raids while the old plan stays within 1-2 % of the new net (Limits
  below), so the page says the exact counts matter little and to re-plan
  after each block from a new spy report;
- what the next raids of the last block would give (when you have no other
  target, they can be worth it: the bar is this target's own best rate, so
  on a weak target the plan is a short burst);
- a block whose least send (margin × his strength) is within 3 % of your
  stock, with the slack;
- that týl and noční rest on his tactical defence (the Bonus tab caveat
  below).

The laws come from the fits in this session's scratch work (týl, noční,
nálet-cross), their skeptic re-checks, and a reference simulator. With the
army held fixed, as the simulator holds it, page.js reproduces its raids to
1e-15. The page lets the army grow, as the nálet planner does (Turns below).
On the simulator's three ghost plans this moves the round's XP by 0.1-0.3 %;
the total turns are the same.

**Strength.** His multiplier at readiness 100 is H100 = 1 + his tactical
defence (the calculator reads it at readiness 100), decayed by his bases and
spokojenost exactly as in the nálet planner; his strength is H100 × his
readiness ÷ 100 (help 6.2.4). Yours is (1 + bonus) × general × Robokracie
1.2, and Robokracie counts for noční and nálet only, not for týl. The Bonus
tab's tactical defence includes its own Připravenost field. "Načíst cíl z
karty Bonus" therefore divides it by that readiness and copies the readiness
into the round form (a review: with his real readiness on both tabs it was
counted twice, ×0.68² at 68 %). The reference simulator's spec reads his
defence at his start readiness instead (H100 = H0 × 100 ÷ rH0); with the
Bonus tab at 100, as by default, the two agree.

**Týl (tanks against tanks).** k = the týl's number in the round.
- Win when rho = tanks sent × yours ÷ (his tanks × his strength) ≥ 1.
  *Weakened:* #152 failed at 0.76 and 0.98 and won from 1.22; 2 failures on
  1 target. The planner sends 1.2× (recomputed every raid, at least 200) or
  every tank.
- You lose 8.0 % of the tanks sent. *Confirmed:* s 0.0799-0.0800 in 6
  survivor runs; 34 ratios median 0.9199, sd 0.0053. It does not depend on
  his readiness, tanks or kappa.
- He loses K = kappa × your loss × 100 ÷ his readiness, at most half his
  tanks; kappa = 0.386 × yours ÷ H100 × 0.99^(k−1). *Fitted on #152:* cT 0.392
  (3.12), 0.380 (4.12); leave one session out ±3.2 %. Replaying both rounds
  with their sends: his tanks lost within 5 %, rms 2.7 % (in sample for the
  constant). *Weakened by the skeptic:* kappa is not flat across all
  sessions (−9 to −13 % in four of them). On ghost kappa ≈ 0.21. The half
  cap was never tested.
- His readiness after a won týl falls by min(9, ⌈0.30 (r − 68)⌉), never
  below 68: from 100 it goes 91, 84, 79, 75, 72, 70, 69, 68. A failed týl
  leaves it. *Confirmed:* 492 of 494 týl drops this age (the 2 misses follow
  events missing from the data); #95's 44 of 44.
- XP: preset týl (c 0.32, floor 150, 15 % past the line) × 0.99^(k−1); a
  failure counts c × ¼ inside the floor. *Level confirmed:* q median 0.976,
  floors 0.998, the 2 failures 1.022 and 0.989. The decline per raid
  (−0.8 to −1.1 % in December) is *weakened*: XP follows kappa 1:1.

**Noční tažení (mechs against mechs).** u = H100 × his readiness ÷ 100 ×
1.1 (his rank ≥ 6, help perk H6) ÷ yours. The block's send is set at its
first raid and held: 1.2, 1.5, 2 or 3 × his mechs × u, or every mech (a
multiple that needs as many mechs as you have is the 'all' plan). Every raid
sends at least 1.2 × his mechs × u. One more size, not in the spec: "his
loss cap", the mechs at which his soldiers, tanks and jets lost all reach
their caps, u × (his mechs + max(0.008 X, 0.04 T, 0.03 J) ÷ 0.031),
recomputed every raid. A bigger send kills no more of them, so the held
multiples stop there too (never below 1.2×). The multiples of his mechs all
send the 200 minimum when he has almost no mechs. Before this size was
added, 400 000 mechs of yours planned worse than 150 000 (only 'all' was
left, and it cost too much). Multiples that send the same count once. A
second review found two more gaps: "his loss cap" was dropped whenever its
first send needed at least all your mechs, although it falls below them
from raid to raid (it then sends all you have until it does); and a held
multiple above his caps lost mechs for no more kills. Both are fixed: the
placeholders' best round now nets 46 619 instead of 40 766 at about the
same bar, and at one bar more of your mechs plan about as well or better.
With his +300 %, 10 000 tanks, 100 000 mechs and 300 000 soldiers the net
went 31 089 → 31 775 → 29 222 → 29 444 for 105k → 150k mechs, now 32 340 →
34 716 → 35 082 → 35 338. On the placeholders 90k → 155k mechs now give
44 302 → 49 905 (130k) → 49 626 (150k); a stock-sized send ("all you have
until his caps fall below it") is still a plan only for that stock.
- His losses: soldiers min(8 % X, 10k), tanks min(12 % T, 3k), jets
  min(12 % J, 4k), bases 6 % (Opevněné vojenské základny) or 12 %, mechs 4 %.
  *Confirmed:* tanks 12.005 % (74 raids), jets 12.005 % (59), mechs 4.001 %
  (79; store-wide 1 192 of 1 215 pairs), bases 5.99 % fortified (33) and
  12.04 % not (46), the soldier cap 8.000 %; the 10 : 3 : 4 weights
  reproduce 47 of 49 store records.
- Intensity k = 0.031 × (sent ÷ u − his mechs); your mechs lost 0.091 ×
  sent × u, so 9.1 % × u of the send: 9-11 % on #152, 5.9 % on the import
  below, 15 % at his 100 % on ghost (the page shows this run's share).
  *Assumed forms*: the messages never give the mechs sent. Fitted
  on #95's 15 uncapped noční on #152 (per session kN 0.033 / 0.035 / 0.034,
  cN 0.093 / 0.090 / 0.095); leave one session out rms 13 % on k. Only
  cN × u² is identified, so a common error f in both bonus readings moves
  cN by 1/f² (0.075-0.112 for f = 1.1 / 0.9); sends given as multiples of
  his strength cancel it. Every fit session was at his readiness 68-69 %: a
  noční at his 100 % is an extrapolation. Replaying S10 and S12 with the
  implied sends: XP within 6 % per raid (rms 3.1 %), soldiers rms 5.6 %
  (S10's first raid +18 %).
- XP: preset noční (c 0.25, no floor, 15 % past the line). *Confirmed:* 79
  raids, median q 1.013, 74 within 5 %.

**Nálet.** The nálet planner's laws, plus: bases 5 % fortified, 10 % not;
your jets lost × (his readiness ÷ 100)^0.9. *Weakened:* the exponent comes
from the only case with nálety on both sides of one týl (#152 4.12, loss
share ×0.914 ±1.2 % after −9 points). That gives 0.88-0.95 against a flat
baseline, 0.82-0.84 against the trend before the týl, and 0.41-1.35 with
spokojenost weights 0.5-1.5. Starts:
1.2, 1.4, 1.7, 2.0, 2.5 × his strength at the block's first raid, the
nálet planner's chosen size, his 16 % cap, or every jet; starts that send the
same in every raid count once.

**Turns.** After every raid, as the nálet planner counts them:
- Your readiness falls by drop × 10 × sent × weight ÷ army (the nálet form's
  4.5 points per 10 % of 210k), at least to 40 %. The weights are jet 1,
  tank 1 and mech 1/3. *Assumed:* this is unit attack values 6 / 6 / 2. It
  is the only weighting near #152 S12's turns per noční: 6.8-8.1 seen (from
  the prestiž quanta), 8-10 with mechs at 1/3 (set by rebuilding the
  mechs). Mechs weighted like jets give 13-14 turns, and by prestiž 11-12.
  Re-ready to the target as for nálety. The army grows by what the raid's
  turns make minus the units lost, as in the nálet planner. On the import
  below it goes 210 000 → 235 600 in 10 nálety, and the share sent falls
  from 16.8 % to 15.0 %. A first version held it fixed. Its nálet-only
  round then cost 5 turns at raid 8 instead of 4, and it stopped at 7 raids
  where the nálet planner went to 10.
- Lost units are rebuilt from one production pool. Per turn it makes jets
  (the form's 1 150), or mechs (1 600), or tanks (862, *assumed*: the jets'
  factories). Production beyond earlier losses is banked in turns for later
  raids of any type. So a týl block banks ~15 turns of production, and the
  noční after it rebuilds from that.
- cost = max(2 + re-ready, the turns that rebuild the losses after the
  bank); pa += 3.5 × jets per turn × cost − your lost prestiž. The run table
  shows the rebuild turns after the bank (it showed them before the bank,
  so 9 turns next to "9,6" read as a mistake).
- He plays no turns during the round. His readiness, units and spokojenost
  do not come back. The page tags this as an assumption: it held on ghost
  in nálet rounds of up to 63 turns, and týl + noční rounds run longer.
  *Confirmed on ghost:* his spokojenost drops match
  no-recovery to ≤ 0.09 points in every round, across 19- and 4-minute gaps.
  Other targets did recover after 1-6 minutes (#50, #173, #176). If ghost
  starts playing turns between raids, the týls are wasted.

*One convention differs from the nálet planner.* planRound grows your
prestiž, passive readiness and army by the turns actually played. The round
planner uses each raid's cost. The two differ when leftover jets cover a send
that falls with his cap, or when more jets must be made for a bigger send
(the economic general from raid 4). When the nálet alone is the nálet
planner's run, it is planRound's run itself; this matters for the search's
nálet blocks (and its nálet-only plans that compete with that run). Played
by the round's laws at the nálet planner's size, the round equals planBest's
run bit for bit in these cases:
- the ghost inputs of the tests (costs 11, 9, 9, 8, 7, 6, 5, 4, 4);
- your bonus +118 % and +122 %;
- the import at +161.8 %.
Over 1 296 inputs with enough jets, some raid's cost differs in 71 of them,
42 with the economic general. With the economic general from raid 4 and the
round form's 80 000 jets, the nálet planner sends up to 106 600 jets. The
round planner then says so and plans the nálet alone with your jets.

**What one measured raid of each type would pin down.**
- First týl. If his readiness drops by 9 (from 100), the týl won. If it does
  not drop, it failed: send ~1.3× more. His tanks lost × his readiness ÷ 100
  ÷ your loss gives kappa on this target (predicted 0.21). That sets the
  týl constant directly.
- First noční. His mechs = his mech loss ÷ 0.04; his tanks = tanks killed ÷
  0.12; his soldiers lost ÷ 10 = the intensity k when uncapped. With the
  mechs you sent, k and your loss give both noční constants (kN and cN). No
  raid so far has a known send. Your readiness right after the raid gives
  the mech's weight.
- First nálet after týls: your loss at his lower readiness gives the 0.9
  exponent.
- Every raid: units sent, your readiness after it, the turns played until
  the next one. These calibrate the readiness drop per unit type and the turn
  cost.

**Ghost (#76), spy report 7.12 11:59.** He has 22 119 tanks, 189 663 mechs
and 125 846 soldiers. With his +465 % only nálet is possible. The numbers
here are for your +121.4 % (the tests' GHOST); the page's default +121 %
gives 48 500, 381 000 / 259 100 and 102 069 XP in 63 turns at the bar 1 310.
- Týl needs ≥ 48 400 tanks at his 100 % (still 38 700 after 14 nálety),
  against ~30 000 (#95 sent 27-29k on 3.-4.12).
- Noční needs ≥ 380 300 mechs at his 100 %, or 258 600 at 68 %. 68 % is what
  8 týls would leave, but no týl is possible (the page says so). After
  nálety it is still 303 900.

The plan is the nálet planner's: 9 raids at 1.2× his strength (76 200 jets),
101 929 XP in 63 turns, with its bar of 1 311 XP per turn; no whole-turn
nálet-only plan nets more than a tenth of a turn's worth above it. The first
version showed 9 raids with every jet, 102 541 XP in 64 turns. That was a
different plan from the nálet planner's on the same tab, and worse at
either bar. The round form's tanks, mechs and soldiers now start empty
(ghost's were the defaults, and a saved nálet form for another target was
silently combined with them); the import fills them in.

With placeholder units (his 5 000 tanks, 60 000 mechs, 400 000 soldiers;
your 80k jets, 100k mechs, 30k tanks) the best round is:
- 6× týl at the minimum, then 6× nálet at 1.2× his strength, then 20× noční
  at his loss caps (all 100 000 mechs until his caps fall below them, then
  down to 55 900).
- ~250 200 XP in 136 turns = 1 840 XP per turn; net 46 619 at the bar of
  1 497. Before the second review: 7× nálet and 16× noční with every mech,
  ~233 700 XP in 129 turns, net 40 766.
- Three other plans net within 2 % (129-136 turns, 239 300-250 200 XP; týl
  6-7, nálet 5-6, noční 18-20).
- The nálet alone at this bar is 8× at 1.2× (96 213 XP in 59 turns, 1 631
  per turn). The nálet planner's 9th raid earns 1 429 XP per turn, under
  this bar, so its 9 raids (101 929 XP in 63 turns) net 7 628 against
  7 899; the page says why it is not the plan above.
With the page's +121 %: 250 468 XP in 136 turns, net 47 083.

*Caution.* The Bonus tab's calculator, without the defender's generals and
advances, reads this spy report as +161.8 %, not +465 %. The import button
copies that number; its message, and a note under any round with týl or
noční, say to check it. At +161.8 % the týl needs only 22 400 tanks and the
noční 176 200 mechs (119 800 at 68 %). With your 30 000 tanks and 150 000
mechs, the best round then becomes 2× týl and 9× noční at the 1.2× minimum
(148 000 → 104 300 mechs; his loss caps, 144 500 → 97 600, are below it):
~138 400 XP in 52 turns, ~2 660 XP per turn. Its first noční needs 148 000
of your 150 000 mechs (1.3 % slack); the page flags it. The nálet planner's
10 raids give 57 049 XP in 44 turns, 1 297 XP per turn. Without your tanks
and mechs, the nálet alone in whole turns is 8× at 1.4× (52 448 XP in 39
turns, net 6 660 at the nálet planner's bar of 1 174; its 10 raids net
5 390). Whether týl and noční are possible on ghost at all depends on that
one input.

**Limits (second review, 8.12).**
- One block per type. Switching the send inside a type nets a little more:
  on the placeholders 6× týl, 3× nálet at 1.2× and 3× at 1.4×, then 20×
  noční at his loss caps nets 48 026 (+3.0 %); with his +300 % nothing.
  Before the loss-cap fix this gap was 15-19 % and 9 %.
- The top is flat. ±1 % on one input changes the plan in 5 of 36 cases on
  the placeholders (14 before), 13 of 36 with his +300 % and 250 000 mechs
  of yours, 2 of 36 on ghost's real units; the shown XP or turns then move
  by up to 6-14 %, while the old plan stays within 1-2 % of the new net.
  Hence the near-tie note.
- The bar is 80 % of this target's own best rate. On a weak target the plan
  is a short burst: at his +150 % on the placeholders, 7× noční at 2× (100 792
  XP in 28 turns, bar 3 045), while 13 more noční would still give 2 156 XP
  per turn (the nálet alone 1 298). The page shows that.
- Time: up to ~0.5 s for the largest trees (see the top of this section).

## Nálety: how many jets to send (2026-12-07)

From #95's 63 nálety on #76 .ghost (30.11.–7.12.), six rounds, with a spy
report (infiltrovat vládu) before each 6.12 and 7.12 round. The page's
Poznatky tab plays a whole round with these laws (`page.js` planRound,
`tests/page.test.js`): per raid the jets to send, his and your losses, the XP
(nálet preset "(4.12)"), readiness and the turns it costs.

**Planner calibration (7.12 evening).** With the user's own bonus numbers (his
+465 % from the calculator at weapons 40 %, decaying with his bases and
spokojenost; yours +121 % × Robokracie 1.2 × Stratég 8 = ×3.72, ÷1.40 on the
economic-general raids), the loss constant is 0.208: the 7 raids of 7.12 with a
known send sit at 0.985–1.043, both generals alike. Bunkers destroyed = 0.97 %
of the jets sent (0.94–1.02 %), at most 4 % of his. Replaying 7.12 with the
sends: losses within 5 % on every known raid, his jets within 3 %, XP 0.96–1.04
on raids 1–5 and 0.90–0.94 on 6–9 (the preset's known late-raid low).
A raid's turn cost = max(2 + re-ready, jets lost ÷ production); re-ready =
whole turns from the readiness after the raid (drop = 4.5 points per 10 % of
the army sent, 78k of ~210k → 83 %, never below 40 %) back to 98 %. Each
played turn gives readiness by band (the user, 7.12; help 6.2.4 says 1–6 %
per turn): +1 at 90–99 %, +2 at 80–89 %, +3 at 70–79 % and +4 at 60–69 % (the
user's expectation), so +5 / +6 below; dotace adds +2. The user's habit is to
play turns below 90 % on other things and subsidise only from 90 % (87 % → 98 %
in 5 turns, as they reported). With it, raids 1–3 of a ghost round are set by
replacing ~11k jets (~10 turns), and readiness binds only from raid ~5. The
drop per share is one reading; whether readiness also moves during the 2
attack turns is unknown (the planner uses the readiness shown after them).

**Send size (7.12 night).** 1.2× is the safe minimum, not the best size. The
user found 1.4× gave more total XP than 1.2×, which the planner's old stop
rule ("80 % of this plan's own best raid") could not settle: each size stopped
against its own bar, after a different number of raids. The planner now plays
every size from the minimum to his cap (`planBest`) against one bar, lambda =
80 % of the best raid of all sizes (what a turn is worth elsewhere), stops each
where XP − lambda × turns peaks, and picks the size with the most of it. On the
ghost of 7.12 (+121 % × Robo × Stratég 8) the minimum already loses ~11.7k jets,
so turns grow with the send: 1.4× gives ~+0.7k XP for ~+1.8 turns over 9 raids
(~370 XP per extra turn, below the 1 352 bar) and 1.2–1.25× wins by 3 %. When
the minimum is small next to his cap (a stronger attacker), re-ready sets the
turns, the extra jets are nearly free, and the best size moves towards his cap.
Both ends are within a few %, inside the laws' noise.
Fixed the same night after the user tried +200 % against +200 % (dotace every
turn): losses were small, so whole re-ready turns (2, 3, 2 …) set each raid's
cost and XP per turn swung ±20 % raid to raid; with the bar at 80 % of the best
single raid the stop jumped 1 → 5 → 1 raids between sizes and some sizes showed
a negative gain. Now re-ready is counted in fractions of a turn (the last turn
only in part; its excess carries to the next raid, which is what whole turns
average to), the bar is 80 % of the best size's first 3 raids, and a size whose
first raid is under the bar shows 0 raids ("nevyplatí se"). That case now
picks his cap: 4 raids, ~45.8k XP, ~27 turns, ~1,716 XP per turn.

- **His jets lost = 0.0574 × (your jets ÷ his jets)^0.83, at most 16 %** (the
  cap, reached at 3.44× his jets). ±3.2 % over the 13 raids below the cap.
  Bonuses and his bunkers don't matter: a bonus-strength version
  ((your jets × bonus) ÷ ((his jets + ½ bunkers) × his bonus)) fits only ±4.3 %
  and can't explain 7.12's economic-general raids, which at 4.2–5.3× his jets
  always took the full 16 % while that version said 13–14 %. His jets at a
  round's start = the kills before the cap + the first capped kill ÷ 0.16; it
  matched the spy reports to 2 jets (30 649 vs 30 651, 32 244 vs 32 244).
- **Your jets lost ∝ sent^0.72 × (his jets + ½ bunkers)^0.22 × (his bonus ÷
  yours)^1.2**, ±5.6 % over 34 raids (one constant per round). The economic
  general (no Stratég 8, ÷1.40) costs ~1.5× the jets for the same kills.
- **Winning** (help 6.2.2): your jets × bonus must beat (his jets + ½ bunkers) ×
  his bonus. Every raid opened at 1.18–1.30× and won; the page uses 1.2× (the user).
  Late in a round with the economic general that minimum is above his cap, so
  send the minimum.
- **Turns:** a big raid drops readiness to ~87 %, and the user re-readies to
  ≥98 % before every raid: 2 + 5 = 7 turns, ~8k jets produced. Turns per raid =
  max(7, jets lost ÷ 1 150). XP per turn ≈ production × XP per lost jet (~1.45
  strong general, ~1.2 economic). Holding the stock vs letting it drift, and
  65k vs 100k at the start, all land within ~2–4 % per turn; past the cap costs
  4–11 %. Stop when a raid loses clearly less than a re-ready produces (raid
  5–6 on a ~31k-jet ghost).
- His bonus drops within a round with spokojenost (−14 % of (S − 60) per raid,
  0.5 % bonus per point) and bases (−5 % per raid): 80 % and 1 700 bases ≈
  −11 %, which the page's calculator confirms (+465 % → +404 %). His defence XP
  ≈ 0.4 × yours per raid.

## Presets "(4.12)": nálet past the line 5 % (2026-12-04)

The user left the choice to the data ("make the fit more stable"): nálet past
the line 5 %, every other type 15 %; nothing else changed. Trusted new + early
within 5 %: 73.2 % (noční 84.5, týl 59.2, partisan 70.1, nálet 52.9); the
page's least-squares lines for the new age: noční 0.991 X + 120, týl
0.992 X - 23, partisan 1.062 X - 44, nálet 0.994 X + 48.

Deeper than 2x (XP over twice the prestiž), mostly the last age (rank-up
estimates reach it now): without any line cut q is 1.00 below the line, flat
0.87 from 1x to ~1.9x (#95's týl floors exact), then 0.77 (2-2.5x), 0.68
(3-4x), 0.60 (6-10x). ln q = -0.12 - 0.37 ln(XP / 2 Pa) + 0.03 ln(size) over
741 past-line attacks - depth, not size. A cut of 0.85 x (2 Pa / XP)^(1/3)
past 2x (still the lower of it and the rank rule) takes the last age's 275
deep attacks from 24 % to 54 % within 5 % (median 0.89 -> 0.98) and leaves
the new age unchanged; #31's 3.12. noční on #94/#75 (the only new-age ones
past 2x, 0.81) stays off. Not in the presets yet: one current-age player.

## XP before an attack from rank-ups; nálet past the line (2026-12-04)

Off rounds were mostly past the prestiž line without anyone knowing: 994 of
the 1 358 trusted new + early attacks had no XP-before reading (the field
exists since 2.12., the readings are kept 72 h), so `pod_carou` was 0 for
them. A rank is a threshold of XP, so where an ally's certain hodnost goes up
by one between two attacks his XP passed that threshold in between
(`applyXpFromRanks`, page and `xp-data.js`): threshold + half the gap, then
the store's gains either way, within 72 h. Against the 440 attacks that also
have a reading: median 1.1k lower, 438 on the same side of the line. Known
XP-before 364 -> 1 357; past the line 94 -> 442.

- #36 on 25.11. 21:58-22:06 (first full war hour on YOZZEFY and NATO):
  past the line at 21:58 (XP 478k, prestiž 398k), before it at 22:05:22 and
  22:05:45 (prestiž ran ahead to 522k), past it again from 22:05:51. q jumps
  1.04 -> 0.87 exactly there; with the line every noční and týl of the round
  is 0.90-1.04.
- #31 on #88 23.11. (0.79), #42 and #70 partisans 24.-25.11. (0.79-0.92):
  rank 8 means 400k+ XP against 270-380k prestiž - past the line; 0.93-1.03.
- Within 5 %: 67.5 % -> 70.0 % (noční 83 -> 85, týl 55 -> 59, partisan
  61 -> 70), nálet 28 -> 17.

Per type past the line with the 15 % cut (median q, anchors included):
noční 1.00-1.05 for every player, týl 0.92-1.02, partisan 1.03-1.08 (cut
~10 %), nálet 1.137 (#83 last age, 16), 1.145 (#36, 8), 1.134 (#95, 37),
0.948 (#65, 6 small raids) - a cut of only ~4 %. In the same round as noční
and týl too: #95 on #152 3.12. (noční 1.01-1.02, týl 1.00, nálet 1.11-1.16)
and #36 on #82 25.11. The per-player cuts read on 3.12. came from 94 attacks;
with 442 the difference is by type. Options (within 5 %): 15 % everywhere
70.0 %; nálet 5 % 73.2 % (nálet 53 %); partisan 10 % as well 72.5 %; 12 %
everywhere 70.4 % (nálet still 1.10). Left at 15 % for the user to decide.
Týl floors stay exact: #95 159 = 0.85 x 188 at prestiž/XP 0.56-0.73, #42
152 (0.81).

Newest round (#95 on #152, 3.12. 23:32 - 4.12. 00:01, first war hour):
noční 1.00-1.02, the 00:01 one after the hour 1.003; týl 1.00 then the usual
decline to 0.94; nálet 1.11-1.16. Recent least-squares lines on the page
(since 1.12.): noční 0.915 X + 870, partisan 0.966 X + 842 - pulled by
#31's 3.12. noční on #94 (0.78-0.93, #94's rank only estimated) and #42's
partisans at r 1.8-2.0 (1.16-1.23).

## Presets "(2.12)": the corrections, round numbers (2026-12-02)

1. **The prestiž line**: past it (`pod_carou` = 1, an exact sběrač reading)
   15 % less XP in every type (3.12.: the user - one rule for all types; the
   milder nálet cut was #95's, whose noční are cut as little: per attacker
   #65 noční 0.90, týl 0.78, nálet 0.81; #95 noční 0.93, nálet 0.96; #31,
   #34, #36, #42, #70 0.85-0.88); after the floor; not on top of the rank rule
   - the lower of the two counts (`min(1, (1 - 0.15 pod_carou) / rank)`).
   Exact readings past the line (194 attacks, 7 attackers): noční 0.88,
   partisan 0.87, týl floors 159 = 0.85 x 188 (#95, 2.12.) and 152 = 0.81 x
   188 (#42, 24.11.), nálet 0.96. Stacked with the rank rule they came out
   1.035, the lower of the two 0.970 - the lower of the two centres noční
   and partisan (1.007, 1.002). (prestiž/XP)^k does not fit (#95 k 0.28,
   #42 k 1.1; spread 6.6-8.5 % against 4.2 % flat).
2. **The 2.5x loss bend** in every preset (only bites in lopsided noční):
   #31's openers on YOZZEFY 0.59-0.68 -> 0.93.
3. **#34 has mozek** from 28.11. (týl floors 188 at 13:04; 1.02 without
   it on 25.11. 19:42, nothing between): "34 od 28.11.2026 13:00".
4. **Konflikty pairing**: several attacks in one minute take the row with
   their own bases and unit total (#31 -> #133, 24.11. 16:12).

Trusted, successful, new + early (1 200): within 5 % 61 -> 70 %, more than
5 % off 472 -> 366, median 0.987 -> 1.000. New noční 64 -> 84 %, partisan
42 -> 68 % (median 0.92 -> 1.00), týl 48 -> 51 %; new nálet 52 -> 26 %
(median 1.06: #95's raids past the line are cut only ~4 %); early 68 -> 72 %.
Exact readings past the line 13 -> 58 %, median 1.02.
The page shows the formula in MathML above the chart (VZOREC_HTML).

Still not understood:
- **How big the line cut is** - not one number: #42 0.81 vs #95 0.85 on
  týl floors; #95's noční on #119 (2.12.) only ~0.94 the same evening his
  týl floor gave 0.85; #65 noční 0.88-0.90. Nálet: big raids cut, small ones
  not; the bend moves with prestiž (late age ~9k per 1M, #95 ~16k per 1M).
- **The týl decline** inside rounds (-2-3 % per týl with the attacker's
  prestiž flat, reset by turns): attacker-side, readiness the candidate.
  New týl still only 51 % within 5 %.
- **Nálet loss mix**: bunker-heavy raids high (1.12-1.19), partial raids,
  declines inside rounds; early nálet 38 % within 5 %.
- **Single highs/openers 5-7 %** with everything known (#119's noční on
  #95: rank 8, 172k before the line, 1.07 with mozek).
- **The defender's rule differs by type**: in nálet (.ghost) his own losses
  count in full, in noční the attacker's.
- **The late last age** (destroyed EJZ) sits lower still; no exact readings.

## The prestiž line, read exactly (2026-12-01)

The user's alliance "Zkušenosti" figure is his total XP this age (in EG all
age): 826 200 after the 1.12. round, nothing gained since (prestiž fell to
657 301 from selling army). Working back through every stored gain, his XP
before each of the 23 nálety on #76 against his konflikty prestiž:
+54.1k, +27.0k, +10.4k (q 1.05, 1.06, 1.10), then -6.7k, -11.4k ... -58k
(0.96, 0.90, 0.94-0.98), and the 1.12. round -40k to -136k (0.86-0.97). The
drop falls exactly at the crossing, at equal raid size, with .ghost's side
flat. The opening raids of the two rounds are the same battle (D ~9.5k,
A ~31k, same pd/pa, readiness 98-100 %): 14 091 vs 12 218, ~0.85.

The page now works this out per attack: `applyXpPred` (attacks.js) takes an
exact reading (alliance figure + žebříček, range <= 2 000, from the collector)
within 72 h after the attack and subtracts the attacker's gains since (archive
rows, else the store's records; defences not from hodnost 12) -> `xp_utocnik`,
`xp_utocnik_h`; scope variables `marze` (prestiž - XP) and `pod_carou`. The
worker keeps the closer reading (columns added 2026-12-01). The presets do not
use it yet. Caveat: the alliance figure is the total only for a country that
has been in the alliance all age.

## Both sides of one nálet round (2026-11-30)

.ghost (#76, mozek) sent his 11 defence messages for #95's nálety on him,
30.11. 16:23:54-16:30:19 (same seconds, same bases/fighters/bunkers). One
formula fits both sides: c x (D + A/3) x exp(0.8x - x²/2) x (own/1M)^-1/3 x
mozek, x = ln(opponent / own prestiž), D = the defender's loss, A = the
attacker's. Attacker c 0.356 (0.32-0.40), defender c 0.350 (0.341-0.357).
The defender is the clean meter: free weights give him own loss + 0.31 x
the attacker's (sd 0.9 %); the old nálet defence shape "their + our" gives
5.4 %, "their + our/4" 8.4 %. #95's XP over his: 1.06 1.08 1.11 0.98 0.92 0.97
1.00 1.01 1.02 1.02 1.02 - attacker-side; the user's readiness was 98-100 %
throughout (turns between raids, no jets bought, ~50k sent first, ~20k last).
His fighters fell exactly x0.84 per raid from the 4th on (16 % cap); the
first three took 12.4, 13.5, 14.8 % of ~19.8k - the three where #95 sat
6-11 % above the meter.

Not general: 664 stored noční defences fit "their + our/4" with the defence
prestiž term (MAD 2.8 %) and the one formula at 30 %; noční attacks fit
D + A/3 at 2.9 %, so in noční each side counts what it destroyed in full.
The other 64 nálet defences fit the one formula only at 7.5 % (bases worth
3). Next: a two-sided týl (and noční) round on .ghost.

## Outliers, "no war" and the týl decline (2026-11-30)

Under the "(26.11)" presets 191 of the 601 new-age tactical attacks are off
by more than 5 % (60 rounds): the prestiž-below-XP line 67, the týl decline
inside rounds 75, loss mix 29 (nálet 19, lopsided noční 10), data 2, single
attacks at 5-7 % 18. A refit (own losses 0.3, new constants) was refuted:
its gain was a týl-constant shift, nothing out of sample. The only model
change that never lost out of sample is the noční knee, strop(D, 2.5A, 0.25)
\+ A/3 (189 -> 181 new, 181 -> 163 early); not applied, the user decides.

**No war.** Kontext → **Bez války** lists alliances our side was not at war
with ("CUL od 20.11.2026", od/do as in the mozek list; BEZ_VALKY in
attacks-ui.js; empty = that list, "-" = none). With no war with them known,
`valka_xp` is 1/3, as for a target without an alliance; a known war always
wins. EG had no war with CUL (the user, 2026-11-27): #95 -> #176 on 20.11.
21:13 goes 0.83 -> 1.00 (all eight at the 150 floor, mozek came at 21:26).
`valka_neznama` = 1 flags an attack whose target alliance has neither a known
war nor an entry; in the new age only #34's conquest on #38 at 10:15:24, in
the minute HOLY's war with Outlogs ended.

**Sesvačenost** is out for tactical XP: help 6.2.3 says "Sesvačenost nemá
vliv na zkušenosti při taktických útocích".

**Týl decline** (`node analyza/tyl-pripravenost.js`; steps = consecutive
týl of one attacker on one target, no floor, not below the line): q falls
2-3 % per attack when the attacker's prestiž is flat between them and ~0
when it rises more than 1 % (turns played in between). The target's
readiness does not drive it - the týl drops run 9, 7, 5, 4, 3, 2, 1 whoever
sends them, yet #65 -> #89 on 22.11 falls evenly 0.87 -> 0.73 while the drops
shrink 9 -> 1, #83 -> #113 on 5.10 stays at 0.90-0.92 while the target loses
31 points (his prestiž +1.5 % before each attack); the one ally run opened on
a target others had just hit (#31 -> #143, 24.11.) starts at his usual level.
Noční steps with flat
prestiž: -0.5 %. Candidate: the attacker's own readiness (help 6.2.4: falls
after each attack, more when more units go; +1-6 % per turn), perhaps through
the attack bonus (the user's idea). The October note below (#83's týl XP
"per point of readiness drop") read the same decline off the target's drops.
Test: a round at ~90 % readiness, readiness and bonus noted before each attack.

## Rank rule: the user's (lead - 1) x 5 % in the presets (2026-11-26)

The presets "(26.11)" use `hodnost_postih` = -(lead - 1) x 5 %, at most
-20 %, from attacker rank 5 (attacks.js rankPenalty), instead of the help's
literal lead x 5 % (`hodnost_bonus`, kept as a variable). Checked per type on
clean data (workflow rank-rule-per-type: no late group, no attack whose
prestiž is certainly below its XP, certain ranks only):
- noční, the only type with clean rounds at a lead of 2-3 (21 attacks, 7
  round segments, 4 attacker-days): against the same attacker's lead-1 rounds
  that day the literal rule sits +5.2 % (t ~ 3), the user's -0.3 %; #83's own
  rank-up on 8.10 (lead 1 -> 2) steps x0.949 (user x0.95, literal x0.90);
- týl, partisan, nálet: 1, 1 and 0 such rounds - neutral; týl's one (#36 on
  25.11, below the line) leans literal by ~4 %, inside a one-round error;
- .ghost (below the line throughout) leans literal at lead 4, unresolved.
New-age noční off by more than 5 %: 43 -> 32 of 275. Trusted new noční: sd
2.78 -> 2.64 %, within 5 % 85 -> 89 %; with fixed constants no type gets
worse (early partisan 67.5 % -> 67.5 %). `xp-eval.js` scores with
`presetRank` now (`helpRank` is the literal rule).

## Sesvačenost collected per attack (2026-11-26)

Some attackers sit at 0.73-0.88 for a stretch and then jump back to 1.00
mid-session (#70 24.11 09:27:10, #42 23.11 02:06:39); #42's seven týl on
24.11 all gave 152 where mozek guarantees 188 (x0.81 after the floor), and
the last age's destroyed EJZ had týl floors of 122-184. The user's two ideas:
the attacker's own sesvačenost (enemy normal attacks add up to 20 % each;
every turn - almost every action takes turns - and every 2 h take 1 % off)
or the target's (help 6.2.3 says it has no effect on tactical XP). Neither
can be read back: turns are invisible, and conquests on a target by other
alliances too. Some lows follow the target (#31 and #65 both low on #88 at
23:45-23:48 and normal on #82 minutes later; #36 low on #150 and normal on
#97 two minutes apart), some the attacker (#70 on #141 and #68, #42 on #80
and #63).

The žebříček row has the sesvačenost: a coloured cell whose title is the
share of gains left ("78%" = 22 %). The collector now writes it as
"zisky 78%"; the page puts the closest reading within 12 h on each attack -
`sesvacenost_utocnik`, `sesvacenost_obrance`, with `_h` = hours from the
attack to the reading - and the worker keeps a closer reading over a farther
one. Useful only from collector runs soon after a session.

## New-age noční outliers (2026-11-26, 275 attacks)

Six clusters, each checked by a separate skeptic (aa93955). Off by more
than 5 %: 59 -> 48 attacks, 11 -> 8 rounds.

- Mozek, from defences (the defence formula shows no attacker-side steps)
  and týl floors (150 vs 188 = 150 x 1.25). #65 got it between 23.11 23:53
  and 24.11 7:11 (his 25.11 noční 1.29 / 1.20 -> 1.03 / 0.96). #70 between
  22.11 17:04 and 23.11 10:05; his partisans then sit at 0.87-0.92. #42
  shows the same post-floor dips (24.11: týl 152 = 0.81 x 188) after his
  proven mozek, which is unexplained, not lost mozek. #34 has none.
- The two "0.26" were failed attacks, scored by `xp-eval.js` without the
  presets' x1/4 (now added); the page had them at 1.02.
- Guessed ranks: none of the 74 lies outside the interval set by the same
  country's exact readings, and no admissible rank fixes an outlier. An
  "exact" defender rank is only an upper bound: it is read 22-55 h later and
  the defender's own gains are unknown. The store keeps the first guess
  (only an exact value replaces it); estimates uploaded 23.11 17:42 were
  made with the old full-share rule.
- Still open: the 22.11 YOZZEFY rounds at a rank gap of 2-3 (1.08-1.12),
  which the user's reading (gap - 1) x 5 % fits (1.02-1.06) and the help
  literal doesn't. Noční in both ages prefer it (gap 2: 1.05 -> 1.00, n 19);
  týl at gap 2 (3 attacks) and .ghost's týl at gap 4 (6) prefer the help.
  #36 -> #124 25.11 (0.92) depends on #124's rank (5 or 6) and on whether
  9:09 was the YOZZEFY declaration's time. #31 -> #88 23.11 (0.74, the
  conquest too) and #36 -> #82 25.11 22:05:22/45 (1.15 before a x0.84 step)
  are unexplained.
- **The first war hour counts whoever declared** (the user, 26.11: "it does
  not matter who started the war"; the page counted only our declarations
  since 790a348, on four 1.10 attacks the old formula read as no bonus).
  #36 -> #143 23.11 (12.8 h into NATO's war on Outlogs) 1.11-1.14 -> 1.01-1.04;
  1.10 #68 -> #119 1.12 -> 1.02; 6.11 #118 -> #35 týl 1.05 in the first hour
  of MaNTiNeL's war against 0.94 an hour later. Late-age EJZ rounds in such
  hours (30.10, 6.11) drop further (0.67-0.96) - part of the late drop.
  New-age noční off by more than 5 %: 48 -> 43.
- War pages (the user, 26.11): Outlogs vs YOZZEFY 20.11 20:22 - 23.11 21:54,
  101 attacks (6 normal, 95 tactical), and from 25.11 09:09, 8 attacks and
  22 673 XP - exactly the attacks and XP in the store, so it is complete for
  these wars. YOZZEFY's 14 199 XP in the second war is all defence: the
  defence formula gives 13 900 with mozek for #124 and #139 (2 % low; 11 120
  without), and no first-hour bonus for the defender. "Neaktivní může být za
  7 h 10 min" at "Probíhá už 29 hodin": the help's 36 h from the declaration
  puts it at 09:09 if the page rounds the hours, 09:19-10:19 if it truncates.
- Konflikty pairing: four noční rows (#133 24.11 16:12, #142 22.11 20:33)
  got each other's prestiž; their unit fields prove it. Cosmetic, not fixed.

## Audit of every part (2026-11-25, 825 trusted attacks)

`xp-data.js` + `xp-eval.js`: trusted = exact ranks on both sides, own
konflikty prestiž, known war state, no floor (new age 263, early last age
483, .ghost 79). Ten analysts revisited one part each; every proposed change
went to two independent skeptics (out-of-sample refit + round bootstrap;
robustness: drop influential rounds/attackers); a critic checked the result.
Presets "(25.11)": the "(24.11)" shape plus failed attacks x 1/4.

| Part | Verdict |
|---|---|
| Unit prestiž weights in D | keep (free weights land on the prestiž values; agents and energy not identifiable) |
| D vs measured konflikty drop | keep D (dpd/D 0.998; dpd adds 1k-rounding noise) |
| Loss term linear | keep (free power 1.009) |
| Own losses /3 | keep (free 0.295; groups 0.29 / 0.37 / 0.38 - a signal, not adopted) |
| Kill-ratio knee min(D, 2.5A) + (D - 2.5A)/4 | trial preset only: fixes lopsided noční, but two attackers, no refit out-of-sample gain, interacts with the rank rule |
| Prestiž exp(0.8 ln r - ln^2 r / 2) (pa/1M)^-1/3 | keep (power law 4.17 % vs 3.33 %; piecewise alternative refuted by both skeptics) |
| Rank rule (help, penalty only) | keep for now; first-rank-free refuted in the last age, but the new age (leads 2-3, 10 rounds) fits it better - open |
| Mozek 1.25 | keep (free 1.240) |
| First hour 1.1 | keep (free 1.105, 128 rows); "oldest war" variant refuted; 1.1 for wars the target declared untested. A refreshed war counts as a new declaration: #95 on #163, 25.11. 23:02-23:12, 12.5 h after EG refreshed the AxF war (10:28) - 1.14 without it, 1.03 with it. The refresh shows only on the alliance page ("Aktuální války"), not on the war page |
| Prewar 0.5 | unverified: no trusted rows; the only data imply ~0.58 |
| No-alliance 1/3 | thin: 3 trusted rows (free 0.335) |
| Cap 18k / half | keep (without it sd 3.49 -> 4.29 %). Smooth declines tested (power on XP or on the losses, K ln(1 + XP/K), XP/(1 + XP/K)): fitted inside the 3 rounds that cross 18k they bend mid-size attacks by 8-38 % (5-8k 1.14, 12-18k 1.38) while the knee keeps every size at 0.99-1.03; only a knee blurred over about ±2k fits as well |
| Type constants 0.25 / 0.32 / 0.32 / 0.36 | keep; nálet rounds disagree ~2x (sd 11 % within the type) - open |
| Failed attacks x 1/4 | adopted: noční 0.996 (13), týl 1.003 (4), nálet 0.986 (2) |
| Bunker entries | provisional c 0.33 (6 early/new entries) |
| Burst factor (chained attacks) | refuted by both skeptics (one round) |
| Late last-age drop (~0.82) | unexplained; lead: attacker prestiž relative to his accumulated XP |
| Defender XP (page: chart "z našich obran", presets "obrana – …") | mirror of the attacker formula, c (A + D/4) exp(0.6 l - l^2/2) (pd/1M)^-0.3 mozek_us, l = ln(pa/pd), c 1/6 (nálet needs A + D): sd ~4.4 % vs ~8 % for the exact mirror; slope 0.45-0.60 depending on the age. Page engine: noční 1.01 (3 %), týl 0.99 (8 %), partisan 0.99 (9 %), nálet (A + D)/7 1.00 (6 %); repelled x2.5 provisional (51), overshoots giant repelled noční (45-68k XP) |

One pool split between attacker and defender? (2026-11-25) Not testable
directly: no attack is in the data from both sides (0 pairs among 2 036
defences and 2 164 attacks; defences come only from alliance members).
Indirectly it fails. (1) The sides share the template, not the numbers: the
attacker shape mirrored onto 1 626 noční/týl/partisan defences gives sd 8.5 %
vs 5.2 % (free fit: own losses 0.26, slope 0.62, size 0.31), the defender shape
onto 764 trusted attacks 6.1 % vs 3.3 % (free: 0.29, 0.81, 0.34); nálet
defences 18 % vs 6 %. (2) The attack type moves the attacker constant (0.253 /
0.320 / 0.321) but not the defender one (0.168 / 0.164 / 0.165): a type-sized
pool would lift týl/partisan defences x1.27, a type-dependent split of a fixed
pool would cut them. So each side has its own formula; the type bonus is
attacker-only. (3) A pool from the total prestiž lost, split by relative
prestiž, would count both sides' losses equally: own losses counted fully give
attacks 12.6 % vs 3.3 % (ignored 11.5 %), defences 12.5 % vs 5.2 % (ignored
10.9 %). Nálet defences are the exception: there own losses count fully
((A + D)/7: 6.0 % vs 9.3 % with D/4). Nálet attacks with own losses counted
fully: 12.2 % vs 10.7 % - not the fix for the open nálet rounds.

Parser fixes from the audit: failed partisans ("neuspěli") are failures and
read our dead; failed nálet read our and their fighters (stored records are
filled on load, ids unchanged).

## One shape, round constants (2026-11-14, 1 370 attacks)

Page presets "(14.11)":

    XP0 = c * valka_xp * (D + A/3) * (pd/1M)^0.65 / (pa/1M) * hodnost * mozek
    XP  = strop(XP0)                      18 000 + half of what is above

D is the prestiž the defender lost (units, bases 5, agents 15, burnt energy
0.02/MWh), A the prestiž of our own dead. c = 0.24 noční, 0.30 týl and
partisan, 0.36 nálet; týl, partisan and nálet have the floor of 150 before
mozek. `valka_xp` is 0.5 in a just-declared war (first 12 h), 1.1 in the first
full hour, else 1. Hodnost is the manual's rule as a penalty only.

- A penalty by the attacker's own rank (-10 % at 12, -20 % from 13) was in the
  presets for a few hours on 2026-11-14 and taken out. Across all rounds it
  looks strong (level 1.00-1.03 at ranks 1-11, 0.89 at 12, 0.76 at 13; the late
  EJZ median goes 0.8 -> 0.95), but it only re-centres the late rounds: their
  spread goes 19.2 -> 17.6 %, and inside one attacker the level does not follow
  his rank (#83: 0.82, 0.84, 0.88, 0.79 at ranks 13-16; #68: 0.75, 0.69, 0.88).
- The level belongs to the attacker on that day: a free level per attacker and
  day leaves 10.1 % (per attacker 16.4 %, per day 16.5 %, per rank 16.7 %). One
  attacker on one day sits at the same level against different defenders
  (#44 30.10. partisan: 0.86, 0.86, 0.86, 0.82; #83 25.10. noční: 0.82, 0.83,
  0.80), while different attackers on one defender differ (#152 on 13.11.:
  1.06, 0.90, 0.71, 0.68). So it is not the defender's side of a bonus ratio.
- The previous age's týl rounds (18. and 21.9.) were .ghost's:
  `fillPreviousAgeAttacker` gives them #48, so mozek applies (21.9.: 1.00-1.04).

- It is the old pd^0.65 / pa written per million: 0.30 is 37.2 within 1.5 %.
- Our losses at a third fit every type (free: týl 0.33, noční 0.32, partisan
  0.28-0.37, nálet 0.37-0.42); agents at 15 (free 15.2 on early data).
- Konflikty give the defender's real prestiž drop per attack: it is 0.998 of
  what D counts in týl and noční, 0.993 in nálet. Nothing is missing there.
- Prewar: #68 -> #152 on 12.11., 21 partisan attacks minutes after the
  declaration, sit at 0.51 of his full-war level.
- Intact attackers (early EJZ, .ghost, #118) sit at 1.00-1.02 in all four
  types: 2.7-4.5 % within rounds, 4-6 % between.
- sqrt(pd) / pa lifts late EJZ to 1.0 in noční and partisan but puts #118's
  partisans at 1.65 and .ghost's týl at 1.48, so it is not the answer.
- Open: bobinka's noční on 13.11. (154 374 XP, reported as prewar) fits prewar
  with no cap (1.008) or full war with the cap (0.95), not prewar with the cap.

## The defender's lost prestiž (2026-10-07, 1417 records, 780 attacks)

XP comes from the prestiž the defender lost (the user), so their losses count
at prestiž value - soldier 1, tank 5, fighter 3.5, base 5, mech 2.7, agent
15 - and only our own losses get a weight of their own. Our prestiž ^1, the
defender's ^0.65 - the best power for all three types with these weights
(`analyza/prestizni.js`). Only k is fitted. Page presets "… (prestiž, pd^0.65)".

    noční    29.7 × war × (defense_prestiz + 1 × our lost mechs)            × pd^0.65 / pa × hodnost × mozek
    týl      max(150, 37.2 × war × (defense_prestiz + ⅓ × attack_prestiz)   × pd^0.65 / pa × hodnost) × mozek
    partisan max(150, 45.7 × war × (defense_prestiz + 0.2 × attack_prestiz) × pd^0.65 / pa × hodnost) × mozek

    war = 1.1 in the first hour of full war (12-13 h after we declared), else 1

| type | sum of squares | median | 90 % | page line |
|---|---|---|---|---|
| noční (183) | 0.603 | 3.5 % | 8.4 % | 1.024·X − 49, R² 0.986 |
| týl (152) | 0.555 | 3.3 % | 9.7 % | 1.001·X − 0, R² 0.984 (this age) |
| partisan (110) | 0.678 | 3.7 % | 9.4 % | 1.005·X + 4, R² 0.984 |

k per prestiž point is 29.8 : 37.5 : 46.1 = 1 : 1.26 : 1.55 - close to
1 : 1.25 : 1.5, perhaps a bonus per attack type. With free fighter and mech
weights noční fits a little better (fighter 2.8, mech 3.1; sum 0.526 at
pd^0.6), but then the three types disagree on the power.

**War** (`prvni.js`): help says a war is in full force 12 h after it is
declared, and its first hour of full gains gives more XP. That hour is
12-13 h after the declaration: 67 stored attacks fall into one (30.9 20:0x
HOLY/TVFN, 5.10 18:48 MAFIE, 6.10 20:03 YOZZEFY). The bonus that fits is
**+10 %** (help: +20 %, clearly worse), and only for wars **we declared** -
the 4 attacks in the first full hour of NATO's war on us show none. With it
the sum of squares drops in every type (noční 0.603 → 0.575, týl
0.555 → 0.480, partisan 0.678 → 0.598). Page variable `valka_prvni_hodina`;
needs the wars, which the page now shares through the worker (`valky`).

What is solid:

- **Our prestiž enters with the power 1.** Free fits: 0.975, 1.03, 0.997.
  Prestiž at the moment of the attack, not at the start of the round
  (`start.js`: round-start pa is 75 % worse).
- **Hodnost exactly as the manual says** - attacker rank ≥ 5, gap above 1,
  5 % per rank, ±20 % - beats 7 other variants in every type
  (`spolecne.js --hodnost`).
- **Tajemství mozku 1.25 and the floor 150** (týl, partisan), multiplied
  after the floor. Everyone in EJZ has it by 7.10; the dates are in
  MOZEK_EJZ (attacks-ui.js).
- **Our own losses**: 1 per lost mech (noční), ⅓ of a lost tank's prestiž
  (týl), 0.2 of a lost soldier's (partisan).

What is not pinned down:

- **The defender's power**: 0.65 with prestiž weights in every type; 2/3 is
  close behind (týl, partisan), 0.6 clearly worse.
- **Inside noční rounds** the formula falls faster than the XP when big
  armies are destroyed (#68 → #40 on 6.10: formula ÷2.0, XP ÷1.78). Half the
  defender-prestiž effect behaves as if fixed for the round (pd now^0.3 ×
  pd at round start^0.28, 8 % better), but partisan shows nothing like it.
  Defender land from the žebříček would test it.
- Within rounds ±3.7 % (noční), between rounds ±4 % - the leftover.

## Findings (2026-10-05, 1159 records, 643 attacks) - superseded above

`node analyza/refit.js <typ>` refits a type and shows XP / formula per
attacker and day, `node analyza/vahy.js` the unit-weight and hodnost
variants, `node analyza/graf.js <typ>` the line the page's plot draws.

    xp = k × (what the defender lost + w × what we lost)
           × (pd / 100 000)^a / (pa / 100 000)^b
           × hodnost (manual 6.2.6) × Tajemství mozku
    týl and partisan: max(150, …) × mozek

| type | formula (as typed in the page) | median | 90 % within |
|---|---|---|---|
| noční | `0.531 × (zabito_prestiz + 5 × defense_zakladny + 0.41 × attack_prestiz) × pd^0.601 / pa^0.982` | 3.4 % | 8.4 % |
| noční, free unit weights | tank 4.62, fighter 2.89, base 5.08, their mech 3.24, our mech 1.16; pd^0.579 / pa^1.01 | 3.2 % | 6.7 % |
| týl | `max(150, 3.49 × (zabito_tanky + 0.293 × attack_lost) × pd^0.711 / pa^1.07 × hod) × mozek` | 2.6 % | 8.8 % |
| partyzánský | `max(150, 0.878 × (zabito_vojaci + 12.1 × zabito_agenti + 0.161 × attack_lost) × pd^0.634 / pa^0.981 × hod) × mozek` | 3.2 % | 11 % |

Successful attacks with certain ranks. The page's plot draws failed attacks
as hollow rings and leaves them out of every fit: with them the noční line
has R² 0.877, without them 0.982.

- **Tajemství mozku**, who and since when: #47 and #83 all along, #118 from
  3.10 13:15, #55 from 2.10 06:47:15, #44 between 4.10 11:31 and 5.10 14:04
  (týl floor 188). #68 has it now (the user) but no stored attack shows it
  yet: floor 150 on 4.10 23:00. #52 does not.
- **pa enters about 1 : 1**. With more data the partisan power fell from 1.2
  to 0.98, and #44's day-by-day drift (0.95 → 1.12 as pa grew 85k → 380k)
  went away.
- **Partisan**: agents ≈ 12 soldiers (prestiž 15), our losses do count
  (10 % median without them), the manual hodnost rule helps (4.0 → 3.2 %),
  floor 150 as in týl. Energy burnt adds nothing (0.02 prestiž per MWh).
  Unexplained: single attacks of #55 that are 13-17 % below their round
  (#88 4.10 08:12:03 and 08:12:23, #49 1.10 06:39:50) - each killed fewer
  soldiers and lost more of ours than its neighbours, and earned
  disproportionately less.
- **Týl**: the 150 is a floor, not an added constant. Its worst misses are
  #83's rounds: with tank counts flat, his XP falls about 4 % per point of
  readiness drop at the end of a round (−23 % at 1 %). #68's rounds do not
  show it (XP / formula even rises a little), so it is not in the formula.
- **Noční**: the worst left are #68's rounds on tank-heavy targets (#40 378
  tanks −19 %, #67 227 tanks −17 %); free weights put a tank at 4.6.

How it was found (2026-10-03):

- **Tajemství mozku** (+25 % XP): the smallest týl XP is 150, or 188
  (= 150 × 1.25). Fitting with the flags drops the median error from 9 % to
  3 %. The floor itself is multiplied (max(150, …) × 1.25), hodnost is not.
- **Prestiž enters asymmetrically**: a single ratio (pd/pa)^e cannot do both
  powers and left ±9 % between rounds. Rank-gap factors that seemed to help
  (~8 % per rank on every rank) were standing in for this; with the
  asymmetry in place the manual's rule (gap × 5 %, ±20 %, only from
  attacker rank 5, a gap of 1 does nothing) is the one that helps.

Still open: conquests (sesvačenost, land), war multiplier and first hour
(this data is almost all in full war), and exact powers - a, b differ by
type within about ±0.1, which may be noise.

## Page

The formulas are in the plot's presets ("… (prestiž, pd^0.65)"). The variable `mozek` is 1.25 for attackers listed under
**Kontext → Tajemství mozku**, otherwise 1. An empty field means EJZ's list
(MOZEK_EJZ in attacks-ui.js), "-" means nobody. Failed attacks are hollow
rings in the plot and are left out of the fitted line and the equation
statistics.
