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
starts from and its policy, so each block is run once per start state: up to
~1.4 million plans when every policy is possible (a weak target, e.g. the
placeholders at his +0 to +50 %, or plenty of your mechs and tanks; ~1.65
million at most), 195 464 on the ghost placeholders below (army 400 000),
28 when only nálet is possible (8.12 refit: 1 314 388 on the placeholders
at his +0 %, 220 798 on the ghost placeholders). Since the fourth round (8.12) the round is
planned a second time with the other setting of "Výroba během útoků jde do
zásoby i pro další typ útoku" (below) whenever the two can differ (two types
possible, and a winner of two or more types, a paying plan of two or more
types, or the box unchecked): as many plans again. Two notes plan the round
once more (third review): a plan with at least 5 % slack beside a tight
noční, and the round with just enough of a type you are a little short of
(with a tight noční few noční sizes fit your mechs: ~100-270 thousand plans
in the random inputs below).

**Readiness by the share of the whole army; noční XP × 0.875 (9.12).** Two
changes to both planners' laws, nothing else:
- The drop per 10 % of the army is the one entered, also when your jets +
  mechs + tanks of the round form exceed the army entered: the army is then
  their sum, and the same raid is a smaller share of it (the user: "it is
  only about relative size of the attacking units against the whole unit
  pool"). From the fifth round to 9.12 the drop was raised in proportion
  (`dropFor`: drop × sum ÷ army entered), so a raid cost as on the army
  entered. The evidence is #152 (Turns below): with the old rule #95's 15
  noční gaps of 3.-4.12 cost 175 turns against 108.8 seen in his prestiž
  (the nálety 58 against 57.7 and the týls 58 against 59.2 fitted). With the
  drop measured on his real army of 8.12 (92 000 jets of ~170 000 units →
  81 %: 3.5 per 10 %) and the ~330 000-360 000 units he had on 3.-4.12 (he
  then lost ~375 000 mechs in noční), the 8 noční of 4.12 cost 61-64 turns
  (59.8 seen) and the 7 of 3.12 47-48 (49.0 seen). The hints of "Vaše
  armáda celkem" and "Pokles připravenosti na 10 % armády" say so, the
  latter with how to measure it: (100 − readiness after the raid) ÷ (share
  sent × 10), e.g. 92k of 170k → 81 % gives 3.5.
- The round planner's noční XP is the noční preset "(9.12)" (below): × 0.875
  past the line, the rank penalty kept inside and multiplying, instead of
  min(1, 0.85 ÷ rank factor). For #95 (past the line, no rank lead on #152
  or ghost) that is +2.9 % noční XP. Týl and nálet keep their rules.
What moved (the tests pin it): the user's round (od 90 %) is now all three
types, 14× nálet at the minimum, 7× týl, 10× noční at 1.2×, 255 649 XP in
184 turns (net 9 465 at 1 338; týl + nálet 3 340, the nálet planner's 6 raids
5 991; before: its 4 raids, 26 759 XP in 17 turns, net 4 279); one noční of
its 253 300 mechs is 63 % of the army of ~405 000 then and takes 28 points
(100 → 71.9 %, 11 turns back; with the drop raised to 8.4 one noční of
all 260 000 mechs took 52 points, 16 turns). The import with your units:
6× nálet with every jet, 2× týl, 4× noční at 1.2×, 129 866 XP in 83 turns, net 17 839 at 1 350 (it was 4×, 2×, 6×,
136 620 XP in 106 turns, net 20 005 at 1 100), the nálet planner there 2.67×,
7 raids, 67 622 XP in 42 turns (3.42×, 68 626 in 51). The placeholders
(army 400 000, nothing raised) only by the noční XP: the same 6× týl, 7×
nálet, 16× noční, 246 635 XP in 137 turns, net 39 716 at 1 510 (241 967,
35 048). The default page, the tests' ghost and your nálet form without the
round's units are unchanged.

**The nálet laws refitted (8.12).** He loses 4.85 % of the jets you send
(exactly 5 × his bunkers lost below the caps; his 16 % cap now at 3.30× his
jets, it was 3.44×), and you lose 0.098 × the jets sent × (his bonus ÷
yours): in proportion to the send, whatever his jets and bunkers (section
"Nálety" below has the evidence). Both planners play them; nothing else in
either changed. The figures of the dated rounds below were computed with
the laws of their day unless marked "8.12 refit". The main inputs now:
- the default page (ghost, your +121 %): both planners 9× nálet at 1.2×
  (76 294 jets), 100 894 XP in 63 turns at the bar 1 311 (it was 102 069);
  the tests' ghost (+121.4 %) 100 764 XP in 63 turns, costs 10 10 9 8 7 6 5
  4 4 (it was 101 929, 11 9 9 8 7 6 5 4 4);
- the import from the Bonus tab at readiness 100 (his +161.8 %): the nálet
  planner recommends 3.40× (100 098 jets; within 1 % 3.40-3.52×, the 1.2×
  minimum 66.7 % below the best), 7 raids, 68 640 XP in 51 turns at its bar
  1 148; with the round form's 80 000 jets the round plays 8× nálet with
  every jet, 71 941 XP in 53 turns, net 11 620 at 1 138, and the line above
  the planner says it sends more jets than you have;
- the user's nálet form at +585 % (od 90 %, the economic general from raid
  6): 1.20× (85 774 jets; within 1 % 1.20-1.24×), 10 raids, 127 763 XP in 80
  turns, 104 511 jets lost, at the bar 1 347 (it was 130 696 in 84 turns);
- the user's round (od 90 %): the planner's 4× nálet at the minimum, 26 759
  XP in 17 turns, net 4 279 at 1 322 (it was 5×, 33 120 in 22 turns; 9.12:
  all three, above); at an army of 600 000 its 7 raids, 39 044 XP in 24
  turns, net 5 586 at 1 394, now ahead of týl + nálet (11× nálet, 2× týl,
  5 434; it won at 7 432; the same since 9.12);
- the placeholders (army 400 000): 6× týl, 7× nálet with every jet, 16×
  noční at his loss caps, 241 967 XP in 137 turns, net 35 048 at 1 510 (9.12:
  246 635, net 39 716); the import with your units: 4× nálet with every jet,
  2× týl, 6× noční at 1.2×, 136 620 XP in 106 turns, net 20 005 at 1 100
  (9.12: 6×, 2×, 4×, 129 866 XP in 83 turns, net 17 839 at 1 350).
Bigger raids pay where his bonus is low (the fixed 2 + re-ready turns of a
raid weigh more against a small one, and the losses no longer grow slower
than the send): 3.4× at his +160 %, 1.20× from about +450 % ("Nálety",
send size).

**Time** (ninth round, 8.12; node 22, Windows Chrome 158; the page waits
while it plans). The whole plan, with the second search, best / median of
interleaved runs, before this round → now:

| Input | node | Chrome: the page's render | node vm context |
|---|---|---|---|
| placeholders, his +0 % (1 399 186 plans × 2) | 950 / 985 → 623 / 660 ms | 889 → 618 ms | 7 278 → 657 ms |
| large stocks: 1 027 978 mechs, 552 419 tanks, 280 603 jets (1 210 746 × 2) | 871 / 1 027 → 555 / 599 ms | 794 → 555 ms | 6 694 → 591 ms |
| the recheck's REAL-based input (1 137 092 × 2) | 842 / 889 → 536 / 561 ms | 874 → 562 ms | 5 973 → 553 ms |
| the recheck's ROUND-based input (909 578 × 2) | 660 / 688 → 447 / 460 ms | 637 → 420 ms | 5 041 → 456 ms |
| the ghost placeholders (195 464 × 2) | 125 / 132 → 82 / 97 ms | | 1 098 → 106 ms |
| the user's round (1 774 plans), his nálet form, the default page, the import | 1-2 ms both | 1-9 ms both | |

(8.12 refit: the placeholders at his +0 % now search 1 314 388 plans × 2,
the large stocks 1 221 330 × 2, the REAL-based input 1 158 442, the
ROUND-based 900 436, the ghost placeholders 220 798; the tests measured
~510 and ~610 ms in node for the first two. 9.12: the large stocks raise the
army of 600 000 to their 1.86 million units at the drop as entered, 1 190 502
plans × 2, ~670 ms; the others the same.)

What made it faster, all without changing a plan: in a vm context (the
tests' page sandbox, where the recheck measured 6-7 s a render) every global
(Math, Number, Object, Array) was looked up through node's interceptor; they
are closure constants now. The search makes no row objects (a bare raid
fills one shared object with what the turns need; replays still make full
rows), and keeps a týl's drift, the bases part of his bonus and the nálet
loss factor at his readiness as computed (exact: the same calls, kept). The extra searches of one plan
reuse the main search's arrays. The passes over every plan (the bar, the
nets, the planner's raids, the band) are small functions of their own and
read every net once: inside planCombined, which V8 often runs unoptimized,
they took up to 5× longer (in Chrome ~100-150 ms of a ~600 ms plan, now
~40-60). The extra searches skip the band (only their plan is shown).
Proof: the old and the new page.js side by side on 1 400 random inputs (700
with large stocks; 280 of them searched over a million plans) and 17
named ones (the user's nálet form and round, the slow inputs above, the
bases), with the budget below off: the whole planCombined result
(every plan, XP, turn, net and row), the round's HTML and the line above the
planner identical in all of them, and the whole fake page (#planOut,
#roundOut, #planRoundNote) in 249 of them and in every user scenario; in
Chrome the same texts on the default page, the import at readiness 100 and
68, the user's nálet form (+585 %, dotace od 90 % and vždy, alone, with the
round's units, "Začít s" 78 000, no prestiž), his round (od 90 %, vždy, army
600 000) and the four slow inputs above.

The second search takes about as long as the round's own, so it runs only
when the whole plan stays within K.BUDGET_MS = 1 200 ms (the time so far
plus that of the round's own search); otherwise one line says it was not searched ("Druhé
nastavení zaškrtávátka … jsem tentokrát nezkoušel: hledání by stránku
zdrželo o dalších ~X ms. Plán s ním uvidíte, když zaškrtávátko přepnete.")
and the checkbox plans that setting. On this laptop it runs (a search of
the largest trees takes ~300 ms); a slower or loaded machine skips it. The
page waits 300 ms after the last keystroke and does not plan the same
inputs twice: typing 100 000 mechs at ~120 ms a key plans the round once
(the largest tree: 927 → 612 ms), at 400 ms a key once per pause (only the
last one large); the nálet planner above re-renders on every keystroke
(planBest 2-20 ms). The tests hold the largest trees to the user's 1.5 s
a render (measured once more when over it, for a loaded machine; the ninth
round had allowed 2.5 s, so a render could have slowed to 2.4 s unnoticed)
and print the time. (A fresh headless Chrome profile on the WSL file
system blocks ~4 s at the first localStorage access, in
formula-ui.js at load: a test-setup artifact, not the planner.)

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
  over, but readiness stops at 100. With the target at 100, a týl's re-ready
  costs 1 turn, not 0.78 (the týl 3 turns, not 2.78). The chosen plan then
  ran 130 turns at net 11 002, while another family netted 24 088.
The whole-turn search costs no more time (the same tree).

**The nálet planner's plan in the round** (seventh round, 8.12). Its run
up to its stop, when you have as many jets as it sends, is part of the
round in one of two ways:
- Only nálet possible (no plan of the search has týl or noční): the round
  is that plan as it is - its raids, its own numbers, its bar and its
  verdict; with a turn limit, its raids that fit by its own count. There is
  no type to decide, so nothing can contradict it. Where its whole-turn run
  falls below its bar (it chooses in fractions of a turn), the round still
  plays it and says so ("Jde jen nálet – plán náletu výše: … v celých
  tazích je to pod laťkou plánovače …"), never "Nevyplatí se nic" (the
  recheck: its 3 raids, 17 175 XP in 12 turns, −852 at its bar of 1 502,
  read "Nevyplatí se nic" under its "Skončete po 3. útoku"); when it plays
  no raid, the round says that nothing pays, as it does. With fewer jets
  than it sends, or a turn limit that none of its raids fits, the round
  plans the nálet alone with the search (at the planner's bar where its
  plan applies).
- With týl or noční possible, in "doplnit" and "nedoplňovat" alike: its
  sends enter the round only as played by the round's laws (raidTurns),
  one more nálet-only plan, or the search's own where that has the same
  raids, XP and turns; with a turn limit, its raids that fit by the round's
  count. Its own numbers are not in the round, not in the bar and in no
  comparison.

Since 9.12 (the attack drops readiness at once and its 2 turns regain by
band, so re-readies got ~4 points cheaper and T < cost became common)
planRound plays T = max(cost, refill turns) in "doplnit": the losses are
rebuilt before the next raid, as raidTurns plays, and the two counts agree
exactly (192 inputs checked). "Nedoplňovat" keeps the older T below. The
rest of this paragraph is the state before 9.12.

Why one accounting: planRound advances your readiness, army and prestiž by
the turns actually played, T = max(2 + re-ready, turns that refill the
stock for the next send), while it counts cost = max(2 + re-ready, turns
that rebuild the losses after the bank) as the round's turns; the round's
raidTurns advances everything by cost. Where a raid is loss-bound and the
next send smaller (his cap or the minimum falling), T < cost: the
planner's army shrinks over the round (the user's form at +585 %: 210 000
→ 195 025 by raid 10, ~210 800 by the round's laws; 8.12 refit, it was
194 572 and ~210 000), its readiness recovers
less and its prestiž grows less: in the turns the round plays to rebuild
the losses, your readiness keeps recovering and your prestiž grows by the
jets made, so by the round's laws the same raids give less XP. The user's
form 127 763 XP vs 126 489 in 80 turns, the user's round at an army of
600 000 39 246 XP vs 39 044 in 24 turns, the recheck's 3 raids 16 379 in 11
vs 16 370 in 10 (on ghost and the default page they agree exactly), the
recheck's laťka-90 % input 89 452 vs 85 325 in 57 turns (8.12 refit; it
was 130 696 vs 129 634 in 84 turns, 45 191 in 28 vs 44 854 in 29, 17 175 in
12 vs 17 163 in 11 and 97 587 vs 92 560 in 64, and on the REAL-based timing
input 55 263 in 23 vs 54 945 in 22, which now agree exactly). Measured
on 1 979 random inputs (tenth round, 8.12): by the round's laws less XP in
1 085, more in 52 (among them 6 of the 7 inputs where the planner plays
more turns than it counts: it waits for the jets of a bigger send, with
the economic general), fewer turns in 210, more in 8; the XP within 1 % in
two thirds (median 0.2 %), with fewer than 10 raids within 2 % in 9 of 10
(at most 10 %), with 10 or more raids a median of 2.9 %, over 10 % in a
tenth, at most 28.7 % and 11 turns; around the user's round (360 inputs)
at most 2.1 % and a turn. Both laws stay: the planner's timeline
is the faithful one for re-ready-only play, the round's is its documented
simplification. Every finding of the sixth round's recheck came from
mixing the two inside the round: the planner's own net deciding between a
nálet alone and týl or noční, its own XP per turn setting the round's bar
(90 % of 1 525 where by the round's laws those raids gave 1 446, so the
planner's 10 nálety won over noční + nálet; at laťka 95 % nothing paid),
and "nedoplňovat" skipping the type check (the user's round at an army of
600 000 read "Nejvíc vynesou samotné nálety – plán náletu výše … zisk
8 019 … vynesou méně" where by the round's laws those raids net 6 355 and
týl + nálet 7 432).

The pick is one function: the highest net, within a tenth of a turn's worth
the fewest turns; when nothing pays, the most XP per turn of the plans with
at least 3 raids. It runs over all plans. The nálet alone - and the
winner, when a nálet alone wins and something pays - is then the planner's
raids by the round's laws when (a) they net within 1.5 turns' worth
(`PIN_TOL`) of the best nálet alone (whole turns move two plans' totals
that far: the fifth round, below), paying where that pays (this round's
fuzz: 3 raids at −52 stood for 3× nálet at +1 536 and the page read
"Nevyplatí se nic"), and (b) the same pick over the týl/noční
plans plus those raids gives the same type (a nálet alone, or a plan with
týl or noční) as the pick over all plans, so they never decide the type;
they are it at once when the pick over all plans chooses them. Otherwise
it is the pick's own best nálet alone. This replaces the sixth round's
double pick (the planner's own run pinned, flips, the "conv" cause).

The texts:
- the planner's raids shown and a turn or 1 % XP apart from its own
  numbers, with what moves them (tenth round; it said "před dalším útokem
  počká, až se vyrobí ztracené stíhačky" above fewer turns, and nothing
  where the same turns gave 5 % less XP): "Útoky plánu náletu výše kolo
  počítá se svými tahy: mezi útoky odehraje i tahy náhrady ztrát, které
  plánovač jen připočte. V nich se vaše připravenost dál obnovuje a vaše
  prestiž roste o vyrobené stíhačky, takže útoky dají méně XP: podle kola
  ~44 854 XP za 29 tahů, podle plánovače náletu výše ~45 191 XP za 28
  tahů" (where the planner waits for the jets of a bigger send: "nečeká
  mezi útoky na stíhačky pro větší další útok jako plánovač … Vaše
  připravenost i prestiž tak podle kola mezi útoky rostou méně, takže útoky
  dají víc XP"); the verdict and the families table label them "útoky plánu
  náletu výše";
- not shown, why, quoting only rows of the families table or naming the
  plan: more than 1.5 turns' worth below by the round's laws (both nets,
  and what the planner was told or does not know: its start, its "Počet
  útoků", "nedoplňovat", the turn limit, its bar from nálety alone, or else
  its choice in fractions of a turn); not paying at the round's bar where
  the best nálet alone does ("… laťku kola nedají, nejlepší samotné nálety
  ano"); the type ("…; s nimi místo nejlepších
  samotných náletů by vyhrál plán s týlem či nočním, týl + nálet (zisk
  8 294). Nejlepší samotné nálety, 9× nálet (…), dají zisk 8 554 a vyhrají
  i nad ním: samotné nálety tu proto jsou ty", or the other way round, "…
  o druhu útoků rozhodují všechny plány kola"); nothing paying; or that they
  cannot be played (more jets than you have, the turn limit by the round's
  count, a raid not possible by its laws);
- a winner that wins only on the fewer-turns rule says so, never "Nejvíc
  vynesou" or "vynesou méně" beside a row netting more: "Vyhrávají samotné
  nálety: 5× nálet (jeho strop, …) … Týl + nálet dá o 70 XP víc nad laťkou,
  ale za 28 tahů místo 19: do desetiny tahu stejně, vyhrává méně tahů
  (níže)" (the recheck: "Kombinace s týlem nebo nočním vynesou méně" above
  týl + nálet at 6 585); "Vrchol je plochý" says it the same way ("Jeden z
  nich dá víc než vítěz, ale za víc tahů …");
- the other bank setting's line is skipped when it and the shown plan are
  both a nálet alone (the setting only moves production between attack
  types; the recheck saw the same raids under two accountings, "9× nálet …
  ~47 297 XP za 31 tahů" against "~47 700 XP za 32 tahů") or send the same,
  and it quotes the other plan by the round's laws.

Checked on an instrumented copy: 2 340 random inputs around the bases
(1 515 "doplnit", 825 "nedoplňovat"; a first run drew only 1 549
distinct inputs in 3 000, the recheck's random generator losing precision)
and the 360-input grid around the user's round (his +520 … +650 %, his
8 000-12 500 jets, armies 210 000 / 450 000 / 600 000, both dotace, his
readiness 88 / 100 %, both modes), each page rendered and checked: the
verdict's words against the families table ("Nejvíc vynesou", "vynesou
méně", "Vyhrávají … vyhrává méně tahů"), every net quoted, the line above
the planner against the round, the winner's type against the pick over
all plans, the planner's raids shown only under (a) and (b) and never its
own numbers with týl or noční possible, the "same raids" line exactly where
it applies, Czech plurals, real minus signs, no "−0". Random: 1 315 rounds
with týl or noční possible - the winner a týl or noční plan in 869, the
planner's raids by the round's laws in 287, the round's own nálet alone in
159; the nálet row the planner's raids in 612 (37 of them cut to the turn
limit by the round's count), the round's own in 469 (the planner's raids
more than 1.5 turns' worth below 185, below the bar where the best nálet
alone pays 45, the type 30, nothing paying 29, more jets than you have
167, 0 raids at its own bar 12, none of them within the turn limit 1),
none in 234 (no nálet with your jets 233, none within the turn limit 1);
569 only-nálet rounds that are the planner's plan (51 of them below its
bar in whole turns, 39 cut to the turn limit, 7 with no raid); 456 with
only nálet and the planner's plan not playable (more jets than you have
372) or no XP. The "same raids" line in
180. Grid: 180 only-nálet (the planner's plan), 180 with týl or noční -
týl or noční 96, the planner's raids 70, the round's own nálet alone 14
(each: those raids would lose to týl + nálet, the round's best nálet alone
beats it); the line in 64. Contradictions: none (the same checks on the
tree before found, in 1 560 of these inputs, 14 "Nejvíc vynes…" beside
a row netting more, 10 "vynesou méně" beside a týl/noční row netting more
and 21 "Nevyplatí se nic" with only nálet under the planner's raids).

**Tenth round** (8.12, two rechecks of the seventh and ninth; the design
above unchanged, no law of either engine changed):
- The verdict says "Vyhrává" (or "Vyhrávají samotné nálety") whenever a
  plan shown nets more than the winner (it wins on fewer turns): a row of
  the families table, or now a plan of the "Vrchol je plochý" band, named
  by what differs ("Stejné pořadí, jen 13× noční místo 11×, dá o 89 XP víc
  nad laťkou, ale za 214 tahů místo 196: do desetiny tahu stejně, vyhrává
  méně tahů") or by its blocks; never "vynesou méně" while a týl or noční
  plan of the band nets more. (The user's round with his 8 000 jets and an
  army of 450 000 read "Nejvíc vynese" above "Dá víc než vítěz".)
- Why the nálet row is not the planner's raids: the rule that fails, also
  when nothing pays ("o 9 648 XP (5,8 tahu při laťce) víc", where it said
  "laťku kola nedají ani ony"); "nothing pays" only where the nálet alone is
  the winner, the plan with the most XP per turn. The 1.5 turns are measured
  from the best nálet alone; where the row (the fewest turns within a tenth
  of a turn's worth of it) is less than 1.5 turns' worth above the raids,
  the text says so. The round's own count of the same raids is a cause
  whenever it nets them less, first when it alone explains it (by the
  planner's own numbers they would stand): "Hlavně proto, že kolo mezi
  útoky odehraje i tahy náhrady ztrát, které plánovač jen připočte, a podle
  kola tak tytéž útoky dají o 17 % méně XP. Plánovač náletu výše navíc má
  laťku 626 ze samotných náletů." (it named only the bar and fractions).
- Fewer jets than the planner sends: the line above the planner says
  whether the round plays the nálet alone with yours, nálety only after
  other raids ("samotné nálety s nimi nejdou, kolo níže hraje nálety až po
  jiných útocích"; it said "nálet tak nejde" above 12 nálety after 8 týls)
  or none, and names a týl or noční winner that pays, as without the
  shortfall; the round says when a nálet first goes ("Nálet jde až po 7
  týlech: na jeho začátku potřebuje 63 300 stíhaček, po nich 43 700; máte
  44 284").
- The nálet planner's end against its whole-turn table: where the table's
  next raid gives more than the bar (the end is chosen on the average of
  whole turns), the verdict says so ("další útok by v celých tazích dal
  ~1 352 XP za tah, víc než laťka (…); plán ale konec vybírá v průměru
  celých tahů (ve zlomcích tahu) a v něm by dal méně"; it said "další útok
  by dal méně než laťku" above its row 10 at 1 352 against 1 161), and the
  round's "můžete pokračovat" adds why the planner stops anyway (its bar,
  its count, the average of whole turns).
- With a turn limit the line above the planner quotes "prvních 9 útoků
  tohoto plánu náletu (do 44 tahů)", not "tento plán náletu"; "jeho
  prvních 7 útoků dá" (it said "dají"); differences quoted are those of the
  rounded numbers shown (15 075 − 14 846 = 229, it said 228; rates and
  totals in the verdict too); the tight-stock note never asks for more
  than you have ("potřebuje 14 257 z vašich 14 257 … Stačí přesně", it said
  14 300 and "o 0,0 % víc").
- Blocks labelled by what they send: a size held from the block's first
  raid and cut to his cap (nálet) or his loss caps (noční) in every raid is
  "jeho strop" / "strop jeho ztrát", in some "1,2× jeho síly, nejvýš jeho
  strop" (the REAL-based timing input: "7× noční (strop jeho ztrát, …)",
  it said 1,5× while sending 1,28× down to 1,22×); every raid at the
  minimum, "minimum 1,2× jeho síly" for any size (also a multiple below
  the margin).
Checked on an instrumented copy, the same 2 340 random inputs and the
360-input grid as the seventh round, the tree before → now: "Nejvíc
vynes…" beside a band plan netting more 184 → 0; "nothing pays" as the
reason under a týl/noční winner 17 → 0; with fewer jets "nálet tak nejde"
above nálety 104 → 0, no word of a paying týl/noční winner 304 → 0,
"počítám s vašimi stíhačkami" where the nálet alone was impossible 136 →
0; the planner's "další útok by dal méně než laťku" above a table row at
or over its bar 225 → 0 and "můžete pokračovat" under the planner's raids
without why it stops 113 → 0 (the planner's text rendered on every third
random input and the whole grid: 1 140 pages); the round's own count
unnamed where it costs the raids net 82 → 0; "tento plán náletu" for its
first raids 32 → 0; "prvních N útoků dají" 6 → 0; differences 1 off the
numbers shown 186 → 0; "o 0,0 % víc" 14 → 0; labels that hide a cut to
his cap or loss caps in 1 128 blocks → 0 (per input unless said
otherwise). The tests time the largest trees against the user's 1.5 s
again (the ninth round had allowed 2.5 s).

History of the rule. The nálet planner's own run up to its stop was one
more nálet-only plan, and the nálet alone was that run (its own numbers)
unless a nálet-only plan of the search paid by more than a tenth of a
turn's worth and netted more than 1.5 turns' worth more at the round's bar
(a tenth of a turn until the fifth round, below), compared with the same
sends replayed by the round's laws. (A third review: its own numbers had
been compared with the search's. With no Stratég and 120 000 jets of yours
on the default page that kept the planner's 10 raids at net 34 776,
although the same sends net 30 013 by the round's laws and the search had
32 645; in 166 of 10 933 inputs the page showed the planner's own sends as
a second plan with other numbers.) With "nedoplňovat" the nálet alone was
always the planner's run. When the two differed, the page said by how much
and why: the planner's own start ("Začít s"), its "Počet útoků", the turn
limit, its bar from nálety alone, its accounting (third review), or
otherwise its choice in fractions of a turn. When the planner stopped at 0
raids in fractions of a turn and the round's whole turns just paid, the
page said that too (since the seventh round only with týl or noční
possible: with only nálet the round is the planner's plan). When only nálet
is possible, the bar is the nálet planner's, also when not even its first
raid pays. A second review found the first rule (the planner's run always,
every other nálet-only plan dropped) wrong two ways:
- With your tanks but no mechs at +161.8 %, the round was 8× nálet at 1.4×
  plus 1× týl (56 694 XP in 43 turns, net 6 931), while the same nálety
  alone net 7 314: the týl earned less than the bar. It then picked 9×
  nálet at 1.7× (65 303 XP in 50 turns, net 7 439). (Since the seventh
  round, with the bar from the round's own plans: 4× nálet with all your
  jets, 45 410 XP in 19 turns, net 9 082, 1.5 turns' worth above the
  planner's raids by the round's laws.)
- The planner's run lost to a whole-turn nálet-only plan by more than a
  tenth of a turn in 1 393 of 2 103 random only-nálet inputs, and 31 of
  them said "nothing pays". At his +161.8 %, target 100 and laťka 95 %
  the planner's 4 raids net −391 at its own bar; 2× nálet at 1.4× nets
  +564. With his ghost units and target 100 the planner's 9 raids net
  15 251, 8 raids 16 123. (Since the seventh round only nálet is the
  planner's plan as it is: its verdict, and the whole-turn numbers said.)

Fifth round (8.12): a tenth of a turn was too fine. Whole turns move two
plans' totals apart by a turn or so (each raid's re-ready rounds up and its
excess carries over; the planner's own help says "o tah dva"), and the
round overrode the planner on 0.2-1.0 turn's worth in 30 of 50 inputs near
the page's defaults (39 of 50 on our grid: your +119 to +123 %, his +440 to
+490 %, both dotace), on the default page by 1 314 XP (1.0 turn) for 1.2×
against the planner's 1.21×. The planner's run now stands for the nálet
alone while, by the round's laws, it pays and nets within 1.5 turns' worth
of the best nálet-only plan of the search (`PIN_TOL`); on that grid the two
planners agreed in all 53 inputs where the planner's sends fit (since the
seventh round those are only-nálet rounds: the round is the planner's
plan). Pinning must not decide whether the nálet alone or a plan with týl
or noční wins. In the sixth round (below; replaced by the seventh, above)
the winner was picked twice with one and the
same rule (the highest net, within a tenth of a turn's worth the fewest
turns; when nothing pays, the most XP per turn, of the plans with at least
3 raids): once with the planner's run standing for the nálet alone, once by
the round's own accounting, where every plan of the search competes and
the planner's sends are among them by the round's laws. When the two
winners differ in type (a nálet alone against a plan with týl or noční),
the round's accounting decides and the planner's run is not used (the
flip), and the round says why: the planner's own net, the same raids' net
by the round's laws, and the týl or noční plan between them. The plan
shown is the winner of one of these two picks, so the decision and the
plan cannot drift apart. When the search's best nálet alone is the
planner's own sends, the planner's plan stays wherever the two picks agree
in type; where they do not, the round shows those same raids by its own
numbers and marks them "útoky plánu náletu výše". With "nedoplňovat" the
planner's run is the nálet alone as before (the search only refills, so
the round's accounting has no such plan). (A one-turn tolerance without
such a rule let a noční + nálet plan win at 10 861 in 1 of 150 random
inputs where a nálet-only plan of the search netted 12 199; on the user's
round with an army of 600 000 the planner's 8 raids net 8 019 by its own
numbers, 6 355 by the round's laws, and the round stays 11× nálet, 2× týl
at 7 432.) Now the planner's: the import's
9× at 1.37× (8× at 1.4× nets 7 191 against its 6 002, 1.0 turn's worth)
and the economic general from raid 4 (10 raids at 1.23×; the round's 8× at
1.2× nets 10 881 against 9 516). Still overridden, and said so in the line
above the planner too: with no Stratég and 120 000 jets of yours the round
plays 14× nálet, 32 630 against 30 000 by the round's laws (2.7 turns'
worth; the planner has its "Počet útoků" 10 and its own accounting).
Since the seventh round these are only-nálet rounds, and the round is the
planner's plan.

Sixth round (8.12, the recheck of the fifth; its double pick and texts are
replaced by the seventh round, above): the fifth decided the flip by
comparing nets within a tenth of a turn's worth, not by the pick itself.
That fired where the pick did not need it: on the user's round at his
+610 %, his 8 000 jets and an army of 450 000 the search's best nálet alone
was the planner's own 8 sends and both picks a nálet alone, and the page
said "Samotné nálety tu proto jsou 8× nálet …, o 0 XP (0,0 tahu při laťce)
víc"; in the recheck's 1 554 random inputs it un-pinned the planner in 38
cases, all quoting less than the rule's 1.5 turns, 11 with the same type of
winner when pinned. And it missed ties that the fewer-turns rule decided: a
ROUND-based input where the planner's 10× nálet at 1.55× (20 230 by its own
numbers, 17 768 by the round's laws, the best nálet alone of the search
19 347) won although noční + nálet (20 196) beats every nálet-only plan by
the round's laws, and a REAL-based one where the planner's 12× at 1.6×
(30 942, 64 turns) won on fewer turns over týl + nálet (31 027, 85 turns)
while the same raids net 28 316 by the round's laws and are the search's
best nálet alone. Both now play the round's winner (13× nálet, 1× noční;
14× nálet, 3× týl), and the second shows its nálet alone as "tytéž útoky
jako plán náletu výše, … podle zákonů kola". On the user's round with an
army of 600 000 the reason given was "proto … o 595 XP (0,4 tahu při laťce)
víc"; now "Plán náletu výše (8× nálet, 1,2× jeho síly) dá podle čísel
plánovače v celých tazích ~45 191 XP za 28 tahů, při laťce 1 328 zisk
8 019, víc než týl + nálet (zisk 7 432): podle těchto čísel by vyhrály
samotné nálety. Podle zákonů kola ale tytéž útoky dají ~44 854 XP za 29
tahů, zisk 6 355, a týl + nálet vynese víc než jakékoli samotné nálety
(nejlepší z nich zisk 6 949). O tom, jestli vyhrají samotné nálety, nebo
plán s týlem či nočním, rozhodují zákony kola." The other way round (with
the planner's own numbers a týl or noční plan would win, by the round's
laws a nálet alone) it says "… méně než týl + nálet …: podle těchto čísel by
vyhrál plán s týlem či nočním. Podle zákonů kola ale …", near-ties as "do
desetiny tahu stejně jako … a za méně tahů". The other un-pins keep "o …
XP (… tahu při laťce) víc" for more than 1.5 turns' worth; when the
planner's raids do not pay by the round's laws while another nálet-only
plan does, the page says that ("Podle zákonů kola tytéž útoky laťku
nedají …"), not by how much (that could print 0,0 turns). When the planner
plays more than 14 nálety, its sends by the round's laws join the round's
accounting as one more plan (the search's blocks stop at 14). Checked on an
instrumented copy (`_nopin`: the round's accounting alone; `_forcepin`:
pinned whatever the type): 1 760 random inputs (1 268 with the planner's
run in the round, 183 with "nedoplňovat", which stays the planner's run and
is not counted) and the 180-input grid around the user's round (his +520 …
+650 %, his 8 000-12 500 jets, armies 210 000 / 450 000 / 600 000, both
dotace, his readiness 88 / 100 %). The winner's type equalled the round's
accounting's in all 1 669 inputs counted; the fifth round's rule broke it
in 20 (17 random, 3 on the grid: at his +520 %, 12 500 jets, army 450 000
it showed 7× nálet, 1× týl where nálety alone win by the round's laws; at
his +610 %, 8 000 jets, army 600 000 the planner's 9 nálety where 14× nálet,
4× týl wins). Flips: 66 (58 to a nálet alone, 8 of them the planner's own
raids; 8 to a týl or noční plan), each one where pinning really gives the
other type; the fifth round's rule fired 66 times, 64 quoting less than 1.5
turns, 12 "0,0", 19 with the same type when pinned. Every un-pin text names
its cause (66 flips, 103 by more than 1.5 turns' worth, all quoting 1.5-10.2
turns, 27 not paying), none says "o 0 XP" or "0,0 tahu". Around the user's
round the planners now differ in 9 of 180 inputs (12 before), all flips.

When the round's best plan uses týl or noční (or you have fewer jets than
the nálet planner sends), a line right above the nálet planner's verdict
says so, with the round's bar, both rounds' XP and turns and both nets at
that bar: "Celé kolo níže vynese víc celkem i nad laťkou kola (…): …,
~132 236 XP za 103 tahů, zisk 17 208; tento plán náletu dá ~68 626 XP za 51
tahů, zisk 11 671" (the import with your units and 120 000 jets, 8.12
refit; with 80 000, before it, "~105 482 XP za 80 tahů, zisk 12 899; …
~56 541 XP za 44 tahů, zisk 5 621"; "při ní se nevyplatí" when the
planner's plan does not pay there). (A third review: the planner said "Nejvíc vynese" for a plan
the round marked "nevyplatí se" at another bar; the recheck of 8.12: the
line said "vynese víc" next to a lower XP per turn and no totals, in 35 of
325 cases.) The planner's raids are quoted as the round counts them,
"podle zákonů kola" when that differs from the planner's own numbers
(fifth round: with an army of 600 000 on the user's round it said "vynese
víc … zisk 7 432; tento plán náletu dá … zisk 8 019", then "… podle zákonů
kola ~44 854 XP za 29 tahů, zisk 6 355"; since the 8.12 refit the planner's
raids win there, and at his +575 % and 11 000 jets it says "… zisk 7 432;
tento plán náletu dá podle zákonů kola ~40 708 XP za 24 tahů, zisk
7 090"). Seventh round: whenever the
round plays other nálety than the planner's, "Kolo níže hraje samotné
nálety jinak" (by how much when it is more than a tenth of a turn's worth;
the recheck found the two planners recommending different raids with no
line); a týl or noční plan winning within a tenth of a turn's worth on
fewer turns, "… : do desetiny tahu stejně, vyhrává méně tahů"; nothing
paying at the round's bar (laťka from 100 %), "Při laťce kola … se
nevyplatí nic, ani tento plán náletu …"; with only nálet possible, or the
round playing the planner's raids, no line. When no nálet is possible it
says "nálet tak nejde (viz kolo níže)", not "kolo níže počítá s vašimi".
It sits outside #planOut, so the planner's output itself is unchanged.

The page also shows the best plan of each family of types (nálet; týl +
nálet; noční; týl + noční; noční + nálet; all three; týl), or why it is
impossible, with the numbers needed: what a type needs at his start and
after only the other types of that family (the search records the least
send of each type per set of types played before it), or the turn limit. A
family whose net is 0 or less is marked "nevyplatí se". Right under the
verdict (fourth round, 8.12; the user found "14× nálet, then 7× týl, then
10× noční" unnatural and expected týl first), 2-4 sentences say why the
blocks come where they do (with the best noční below them, up to 6):
- a týl or noční not possible at his start: after how many raids of the plan
  it first is, what it needs at his start and there, and your stock ("Týl
  jde až po 11 náletech: na jeho začátku potřebuje 65 000 tanků, po nich
  51 500; máte 52 000"), and when the plan plays it later, what it needs
  there;
- raids at the end of a block that give less than the bar per turn: why the
  plan still plays them - the next block possible only after one of them
  ("teprve po 11. útoku stačí vašich 52 000 tanků na týl"), his defence
  lower for the later blocks (his bases and spokojenost after nálety, his
  readiness after týls), and production banked for later rebuilds, in
  turns. Fifth round: the raids named are the trailing ones that together
  give the least XP − bar × turns (on the user's round with an army of
  600 000 "útoky 7.–11.", which give ~1 235 XP per turn at the bar 1 328; it
  named only the 11th, with the defence and the bank as the reasons; since
  the 8.12 refit "útoky 6.–11.", ~1 180 at 1 394, in the best plan with týl
  under the planner's raids);
- a týl after nálety: from which nálet it is possible, and what playing it
  there gives (next paragraph).
Types mixed before a block are counted per type ("Noční jde až po 4
náletech a 1 týlu", not "po 5 útocích", on the import with your units; 3
and 1 before the 8.12 refit). Under a nálet-only winner the same
is said for the best plan with týl or noční that pays; since the fifth
round, when none pays, for the closest one ("Nejblíž laťce je týl + nálet
(zisk −8 073)" on the user's round, −4 550 before the 8.12 refit, only when
its blocks first go). And under any winner without noční (fifth round), for
the best plan with noční: when its noční first goes and what a noční costs
in your readiness - the user's question, why not týl and then noční. With
an army of 600 000 on the user's round, under the planner's 7× nálet (8.12
refit; it was 11× nálet, 2× týl): "Noční jde až po 14 náletech a 6 týlech
(kombinace všech tří typů, zisk 2 015): … Jeden noční s 257 000 mechy (42 %
armády) vám pak ubere 19 bodů připravenosti (z 100 na 81 %): dopřipravení 8
tahů." (it was "zisk 5 713 … Plán ho hraje až po 21. útoku, kdy stačí
253 300", and 253 300 mechs). The note on a block at
its cap (K.MAX) stays; after a týl split the nálety before and after the
týl still add up to the search's block, so for a nálet block at its 14 it
says "Nálet: před týlem a po něm je celkem 14 náletů, nejvíc, co zkouším;
víc náletů by mohlo dát víc." (The fourth round named the block of 14 as
if it were still one; the fifth dropped the note, so a split plan of 10 +
4 nálety said nothing about the cap: the recheck of the fifth.)

Týl as soon as it is possible (fourth round): after the search, when the
winner has a nálet block before its týl block, every split of that nálet
block around the týl (k nálety, the týl block, the other nálety, the later
blocks) is played in whole turns, and the best replaces the winner only if
it nets more than a tenth of a turn's worth more; the explanation always
says from which nálet a týl is possible and what the earlier týl would give.
On a grid of 180 inputs (fourth round, before the drop was raised with the
army: the user's round and ghost-like targets at his +161.8 to +585 %,
armies 210 000-400 000, 30 000-70 000 tanks, 150 000 or 260 000 mechs) 174
have a plan, 74 of them a nálet block before a týl block;
a split was adopted in 4 (5 %), gaining 1.9-4.4 turns' worth of the bar
(median 2.8). In 64 of the 74 the týl was possible from his start, in 10
after 2 or 4 nálety. Example: his 14 500 tanks, 120 000 mechs, 200 000
soldiers at +465 %, your army 400 000, 30 000 tanks and 150 000 mechs: 2×
nálet, 4× týl, 8× nálet, 11× noční, 244 477 XP in 156 turns, 5 801 XP more
than with the týl after all 10 nálety (8.12 refit: 2× nálet at 1.2×, 5×
týl, 6× nálet, 9× noční, 209 666 XP in 132 turns, 3 274 more than after
all 8 nálety).

Production bank switch (fourth round): the round form's checkbox
"Výroba během útoků jde do zásoby i pro další typ útoku" (checked by
default, as before; saved like the other fields). Unchecked, each attack
type keeps its own bank, in the search and in the replay: production
banked in one type's raids no longer shortens another type's rebuild.
(Fifth round: the bank emptied at every change, so after a týl split the
second nálet block lost what the first had banked, 0.57 turn on A2 T4 A8
N11 of the split example below.) When the other setting would plan another round, one line gives
that round with its XP, turns and XP per turn. On the placeholders (army
400 000) the unchecked box plans 5× týl with every tank, 9× nálet at 1.4×,
16× noční at his loss caps, 255 888 XP in 152 turns (1 683 per turn, bar
1 380), against 245 530 XP in 140 turns (1 754 per turn, bar 1 497) with the
bank. On the user's round both settings plan the nálet planner's 5× nálet.
(8.12 refit: unchecked 5× týl, 9× nálet at 1.2×, 16× noční, 251 452 XP in
148 turns, 1 699 per turn at the bar 1 393, against 241 967 XP in 137
turns, 1 766 per turn at 1 510; on the user's round the planner's 4×.)

Below the verdict and its explanation:
- how flat the top is: the other plans within 2 % of the best net (at
  least a tenth of a turn's worth), with their turns, XP and (same order)
  raids per type. A 1 % change of one input can move the counts by several
  raids while the old plan stays within 1-2 % of the new net (Limits
  below), so the page says the exact counts matter little and to re-plan
  after each block from a new spy report;
- what the next raids of the last block would give (when you have no other
  target, they can be worth it: the bar is this target's own best rate, so
  on a weak target the plan is a short burst): the next raid (and when it
  beats the bar by less than a tenth of a turn, that it only ties it), the
  next raids while they give at least the cutoff % of the bar, and all to
  the block's end (a third review: only the average over all of them was
  shown, 1 301 XP per turn on #163 over 17 raids, hiding five at ~1 940);
- a block whose least send (margin × his strength) is within 3 % of your
  stock, with the slack; 5 % when more blocks follow (they count on it). A
  tight noční at his readiness outside the 68-70 % it was fitted at also
  says that the readiness link was never measured, and shows the best plan
  with at least 5 % slack (planned again with 5 % fewer mechs). On the
  import below: the noční at his 84 % with 1.3 % slack; 1× nálet, 3× týl,
  11× noční has 11.1 % for 1.7 % less net (8.12 refit: with 150 000 mechs
  no noční is tight; with 134 000 the 8th raid needs 131 000, 2.3 % slack,
  and 7× nálet, 2× týl, 5× noční has 5.6 % for 4.5 % less net; 9.12: 7× nálet
  at 2.5×, 2× týl, 6× noční has 5.6 % for 16 % less net);
- a type you are short of by at most 5 % of your stock: the round with just
  enough of it (planned again), when it nets more at this round's bar by
  more than a tenth of a turn's worth and 2 % (with no plan at all: when it
  pays at its own bar), with both nets. (The recheck of 8.12: it fired on
  total XP × 1.1 and promoted rounds 60 turns longer at a lower XP per turn
  for 0.8 turn's worth more net.) Your stocks are fixed in the plan; what
  the round produces only rebuilds losses. Ghost's real units with 75 000
  of your jets (76 200 needed): no plan; with 76 200 the round is 10× nálet,
  105 910 XP in 65 turns, net 20 561 at its bar of 1 313 (9.12: the army of
  your 255 000 units at the drop as entered; 8.12 refit: 9×, 100 764 XP in
  63 turns, net 18 110 at 1 312; before it 101 929, net 19 267). (The third
  round's example, #152 of 3.12 with 29 000 tanks, no longer applies: with
  every unit at 1 its týl + noční round does not pay more.);
- with týls or nálety before the first noční: that their count depends on
  the noční estimates (Limits), that only the first noční measures them,
  and the earliest raid after which one is possible;
- without a turn limit, a round longer than 63 turns: that it counts on
  playing it all with him not recovering, and what the first 60 turns give;
- that týl and noční rest on his tactical defence (the Bonus tab caveat
  below), and that "Bez útočného generála od útoku č." counts nálety only.

The laws come from the fits in this session's scratch work (týl, noční,
nálet-cross), their skeptic re-checks, and a reference simulator. With the
army held fixed and a mech at the simulator's 1/3 of a jet, page.js
reproduces the simulator's three ghost plans to 1e-15, except where a held
noční multiple asks for more than his loss caps: the page stops it there
(second review), the simulator does not. On the 1.5× plan that is −0.7 % XP
and 1 turn fewer. The page lets the army grow, as the nálet planner does:
+0.18 % and +0.06 % on the other two plans, −0.5 % and 2 turns fewer on the
1.5× plan. With a mech weighing 0.5 (third round) the same plans took 16-20
turns more and 1.7-3.2 % less XP than in the simulator; since every unit
weighs 1 (fourth round, Turns below) the simulator's 1/3 no longer applies.

**Strength.** His multiplier at readiness 100 is H100 = 1 + his tactical
defence (the calculator reads it at readiness 100), decayed by his bases and
spokojenost exactly as in the nálet planner; at his readiness it is H100 ×
readiness ÷ 100 (help 6.2.4; the page calls it "násobek jeho obrany"). His
strength, in your units, is his units × that ÷ yours: "1.2× his strength" is
the send. Yours is (1 + bonus) × general × Robokracie 1.2, and Robokracie
counts for noční and nálet only, not for týl (help 5.3; the page tags both
as help, since no fit tested them). The Bonus tab's tactical defence
includes its own Připravenost field. "Načíst cíl z karty Bonus" therefore
divides it by that readiness and copies the readiness into "Jeho
připravenost", now in the nálet form, which both planners read (a review:
with his real readiness on both tabs it was counted twice, ×0.68² at 68 %;
a third review: after that fix the nálet planner, which had no readiness of
his, planned him at 100 %, 1.47× too strong at 68 %). A readiness saved
with the round form before the move goes into the nálet form once, and the
message by the import button says so (the recheck of 8.12: it was dropped,
while the saved defence stayed divided by it). The nálet planner
plays him by the round's laws: his bonus × readiness ÷ 100, your jets lost
× (readiness ÷ 100)^0.9; at 100 % it is exactly as before. The reference
simulator's spec reads his defence at his start readiness instead (H100 =
H0 × 100 ÷ rH0); with the Bonus tab at 100, as by default, the two agree.

**Týl (tanks against tanks).** k = the týl's number in the round.
- Win when rho = tanks sent × yours ÷ (his tanks × his multiplier) ≥ 1.
  *Weakened:* #152 failed at 0.77 and 0.98 and won from 1.24 by the page's
  law (the simulator: 0.76, 0.98, 1.22); 2 failures on 1 target. The planner sends 1.2× (recomputed every raid, at least 200) or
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
went 31 089 → 31 775 → 29 222 → 29 444 for 105k → 150k mechs, then 32 340 →
34 716 → 35 082 → 35 338 (mech weight 1/3, bar 1 869). With the mech weight
0.5 (Turns below), at the bar of 120k mechs (1 494): 32 447 → 35 567 →
35 325 → 35 325 (115k: 36 151). On the placeholders, at their bar (1 328),
90k → 130k → 150k mechs give 41 938 → 49 371 → 48 750. With every unit at 1
(fourth round), at the bar of 120k mechs (1 449): 6 497 → 7 990 → 9 690 →
9 902 → 16 213 → 25 190 for 105k → 110k → 115k → 120k → 150k → 200k, and
noční from 200k (7× nálet, 3× týl, 6× noční) - but only because your mechs
raised the army without raising the drop, which made every nálet cheaper.
With the drop raised with the army (fifth round, Turns below), at the bar
of 120k mechs (1 285): 8× nálet at 1.2× nets 10 399 for 105k-120k mechs and
10 377 for 150k-200k, and no noční pays at an army of 210 000 entered. Since
9.12 the drop stays as entered (Turns below), so more mechs again raise the
army and make every raid a smaller share: at the bar of 120k mechs (1 430)
10 649 → 11 298 → 12 201 → 18 654 → 30 370 for 105k → 110k → 120k → 150k →
200k, noční from 200k (7× nálet at 1.4×, 5× týl with every tank, 10×
noční at 1.5×). A stock-sized send
("all you have until his caps fall below it") is a plan only for that
stock, so more mechs can plan up to ~2 % worse.
- His losses, with k the intensity below: soldiers min(8 % X, 10·k), tanks
  min(12 % T, 3·k), jets min(12 % J, 4·k), bases 6 % (Opevněné vojenské
  základny) or 12 %, mechs 4 %.
  *Confirmed:* tanks 12.005 % (74 raids), jets 12.005 % (59), mechs 4.001 %
  (79; store-wide 1 192 of 1 215 pairs), bases 5.99 % fortified (33) and
  12.04 % not (46), the soldier cap 8.000 %; the 10 : 3 : 4 weights
  reproduce 47 of 49 store records.
- Intensity k = 0.031 × (sent ÷ u − his mechs); your mechs lost 0.091 ×
  sent × u, so 9.1 % × u of the send: 9-11 % on #152, 5.4-5.5 % on
  the import below, 15 % at his 100 % on ghost (the page shows this run's share).
  *Assumed forms*: the messages never give the mechs sent. Fitted
  on #95's 15 uncapped noční on #152 (per session kN 0.033 / 0.035 / 0.034,
  cN 0.093 / 0.090 / 0.095); leave one session out rms 13 % on k. Only
  cN × u² is identified, so a common error f in both bonus readings moves
  cN by 1/f² (0.075-0.112 for f = 1.1 / 0.9); sends given as multiples of
  his strength cancel it. Every fit session was at his readiness 68-69 %: a
  noční at his 100 % is an extrapolation. Replaying S10 and S12 with the
  implied sends: XP within 6 % per raid (rms 3.1 %), soldiers rms 5.6 %
  (S10's first raid +18 %).
- XP: preset noční (c 0.25, no floor); past the line × 0.875 with the rank
  penalty kept inside, as the noční preset "(9.12)" below (since 9.12; it was
  the 15 % cut, the lower of it and the rank penalty: +2.9 % for #95, past
  the line without a rank lead). *Confirmed* (with the 15 % cut): 79 raids,
  median q 1.013, 74 within 5 %.

**Nálet.** The nálet planner's laws, plus: bases 5 % fortified, 10 % not;
your jets lost × (his readiness ÷ 100)^0.9 (now in the nálet planner too).
The page tags as checked only the 16 % cap, bunkers, bases, spokojenost and
the XP level; his jets below the cap and your losses are estimates (8.12
refit: both in proportion to the send, his jets 4.85 % of it, exactly 5 ×
his bunkers lost in 18 raids of four attackers; your losses ±0.6 % on the
22 raids of #95 whose send his bunker loss gives, ±2.5 % on 52 raids of
maze and others. Before, the form of the law was not identified, and on
7.12 your losses were within 2 % in 6 of the 7 raids with a known send and
−4 % in raid 6, the economic one with 60 000 jets; late raids' XP comes out
6-10 % low). *Weakened:* the exponent comes
from the only case with nálety on both sides of one týl (#152 4.12, loss
share ×0.914 ±1.2 % after −9 points). That gives 0.88-0.95 against a flat
baseline, 0.82-0.84 against the trend before the týl, and 0.41-1.35 with
spokojenost weights 0.5-1.5. Starts:
1.2, 1.4, 1.7, 2.0, 2.5 × his strength at the block's first raid, the
nálet planner's chosen size, his 16 % cap, or every jet; starts that send the
same in every raid count once.

**Turns.** After every raid, as the nálet planner counts them:
- Your readiness falls by drop × 10 × units sent ÷ army (the nálet form's
  4.5 points per 10 % of 210k), at least to 40 %, and every unit counts 1:
  a mech, a tank and a jet alike (the user, 8.12: the drop depends on the
  count share of all units sent out of the whole pool, bunkers included;
  help 6.2.4: "na počtu vyslaných jednotek (čím větší část útočí, tím více
  klesá)"; 6.2.2 lists noční tažení among the tactical attacks with týl and
  nálet). The army field is that whole pool, every unit you have now; the
  hint says so. When it is smaller than your jets + mechs + tanks of the
  round form, both planners use that sum with the drop as entered, so the
  same raid is a smaller share of it, and say so (the round shortly, the
  nálet planner above it in full). Since 9.12 (the user: "it is only about
  relative size of the attacking units against the whole unit pool"); from
  the fifth round to 9.12 they raised the drop in proportion (dropFor: drop ×
  sum ÷ army entered, as if the drop had been measured on the army entered,
  78k of ~210k → 83 %), so a raid dropped readiness as on the army entered:
  on the user's 392 000 units the drop became 8.4 and a 78 000-jet nálet left
  83 %; now it leaves 91 %, and the planner's size over his +300 … +650 % is
  1.78 / 1.86 / 1.78 / 1.66 / 1.43 / 1.36 / 1.30 / 1.25, then 1.20 from +500 %
  (your form alone 1.95 … 1.38, 1.20 from +450 %). The drop field's hint
  says how to measure the drop on the whole army: (100 − readiness after the
  raid) ÷ (share sent × 10), e.g. 92k of 170k → 81 % gives 3.5. The 0.5 for a
  mech that the third round fitted to #152's noční turns is gone (the weight
  fields and their migration too).
  Noční sends are never in the messages: the fit inferred them, so what a
  noční costs in readiness is not measured directly. #152 is the evidence
  for the share rule. With weight 1, the inferred sends, the form's army of
  210 000 and the drop 4.5, #95's 8 noční after týls and nálety on #152 4.12
  cost 97 turns with dotace from 90 % (96 before the 8.12 refit: the nálety
  before them bank a little less) and 71 with dotace every turn, against
  59.8 seen from the prestiž quanta; the 7 on 3.12 78 (77) and 57 against
  49.0: 175 turns against 108.8 for the 15, while the nálety (58 against
  57.7) and the týls (58 against 59.2) fitted. Until 9.12 that was a puzzle:
  the drop rose with the army, so a larger army changed nothing (300 000
  with the drop raised so, dotace every turn: 72 and 58), and only fewer
  mechs than inferred (~80 % of them, dotace every turn: 62 and 49) or a
  smaller drop per unit than the nálet's (~70 % of it: 60 and 49) fitted.
  With the share rule the army explains it: #95 had ~330 000-360 000 units on
  3.-4.12 (he then lost ~375 000 mechs in noční), and his drop measured on
  his real army of 8.12 is 3.5 (92 000 jets of ~170 000 units → 81 %); with
  those the 8 noční of 4.12 cost 61-64 turns (59.8 seen) and the 7 of 3.12
  47-48 (49.0 seen), at 360 000 61 and 47 (the tests replay them). One noční
  with the mechs sent and your readiness before and after it would still
  confirm it; the page's noční check asks for exactly that. The tests pin
  both counts.
  Re-ready to the target as for nálety. The army grows by what the raid's
  turns make minus the units lost, as in the nálet planner. On the import
  below it goes 210 000 → 235 600 in 10 nálety, and the share sent falls
  from 16.8 % to 15.0 %. A first version held it fixed. Its nálet-only
  round then cost 5 turns at raid 8 instead of 4, and it stopped at 7 raids
  where the nálet planner went to 10. (8.12 refit: the planner sends
  100 095 jets there; with 120 000 of yours its 7 raids take the army
  210 000 → 236 600, the 7th sending 15.5 % of it instead of 17.5 %.)
- Lost units are rebuilt from one production pool. Per turn it makes jets
  (the form's 1 150), or mechs (1 600), or tanks (862, *assumed*: the jets'
  factories). Production beyond earlier losses is banked in turns for later
  raids of any type. So a týl block banks ~15 turns of production, and the
  noční after it rebuilds from that. Unchecking "Výroba během útoků jde do
  zásoby i pro další typ útoku" keeps the bank within one type (above).
- cost = max(2 + re-ready, the turns that rebuild the losses after the
  bank); pa += 3.5 × jets per turn × cost − your lost prestiž. The run table
  shows the rebuild turns after the bank (it showed them before the bank,
  so 9 turns next to "9,6" read as a mistake).
- He plays no turns during the round. His readiness, units and spokojenost
  do not come back. The page tags this as an assumption: it held on ghost
  in his 6 nálet rounds (up to 12 raids; 7.12's 9 raids ≈ 63 turns by the
  model) and in 3 more on #49 and #152, and týl + noční rounds run longer.
  *Confirmed on ghost:* his spokojenost drops match
  no-recovery to ≤ 0.09 points in every round, across 19- and 4-minute gaps.
  Other targets did recover after 1-6 minutes (#50, #173, #176). If ghost
  starts playing turns between raids, the týls are wasted.

*One convention differs from the nálet planner.* planRound grows your
prestiž, passive readiness and army by the turns actually played. The round
planner uses each raid's cost. The two differ when leftover jets cover a send
that falls with his cap, or when more jets must be made for a bigger send
(the economic general from raid 4). With only nálet possible the round is
the nálet planner's run itself, so this matters for rounds with týl or
noční. Played by the round's laws at the nálet planner's size, the round
equals planBest's run bit for bit in these cases:
- the ghost inputs of the tests (costs 10, 10, 9, 8, 7, 6, 5, 4, 4 since the
  8.12 refit; 11, 9, 9, 8, 7, 6, 5, 4, 4 before);
- your bonus +122 % and +123 % (+118 % before the refit: its 5th raid now
  plays 6 turns where it counts 7, and the two part from raid 6 on);
- the import at +161.8 % (with 120 000 jets of yours since the refit).
Over 1 296 inputs with enough jets, some raid's cost differs in 75 of them
and the total XP by more than 1 % in 196 (at most 7 %); over 1 979 random
inputs of the tenth round, which also vary "Počet útoků" up to 30 and
"nedoplňovat", by more than 1 % in 631, more than 5 % in 176, more than
10 % in 53, at most 28.7 % and 11 turns (the "Why one accounting"
paragraph above). So with týl or noční possible the planner's sends enter
the round only as replayed by the
round's laws, and the round says how those numbers differ from the
planner's own when they are a turn or 1 % XP apart (seventh round, above;
until then it mixed the two). With the
economic general from raid 4 the nálet planner sends up to 78 100 jets
(106 600 with no attack general from raid 1, more than the round form's
80 000: the round planner then says so and plans the nálet alone with your
jets).

*The economic general.* "Bez útočného generála od útoku č. N" counts nálety
only in the round: from the round's N-th nálet; týl and noční keep the
attack general. The verdict says from which nálet, and a note says that týl
and noční keep it. (A third review: it applied from the round's N-th raid of
any type, silently. On the import with your units and N = 4 the round
became 7× nálet, 6× týl, 16× noční, every týl and noční at ÷1.4; now it is
the same as without the field, which has no nálety.)

**What one measured raid of each type would pin down.**
- First týl. If his readiness drops by 9 (from 100), the týl won. If it does
  not drop, it failed: send ~1.3× more. His tanks lost × his readiness ÷ 100
  ÷ your loss gives kappa on this target (predicted 0.21). That sets the
  týl constant directly.
- First noční. His mechs = his mech loss ÷ 0.04; his tanks = tanks killed ÷
  0.12; his soldiers lost ÷ 10 = the intensity k when uncapped. With the
  mechs you sent, k and your loss give both noční constants (kN and cN). No
  raid so far has a known send. The mechs sent and your readiness before and
  after it give what a noční costs in readiness (the page asks for that, and
  shows the drop it expects with every unit at 1).
- First nálet after týls: your loss at his lower readiness gives the 0.9
  exponent.
- Every raid: units sent, your readiness after it, the turns played until
  the next one. These calibrate the readiness drop per unit type and the turn
  cost.

**Ghost (#76), spy report 7.12 11:59.** He has 22 119 tanks, 189 663 mechs
and 125 846 soldiers. With his +465 % only nálet is possible. The numbers
here are for your +121.4 % (the tests' GHOST); the page's default +121 %
gives 48 500, 381 000 / 259 100, and both planners 9× nálet at 1.2×, 100 894
XP in 63 turns at the bar 1 311 (8.12 refit; it was 102 069. Fourth round:
the nálet planner's 1.21× played 64 turns, and the round showed its own
1.2× and said why).
- Týl needs ≥ 48 400 tanks at his 100 % (still 38 700 after 14 nálety),
  against ~30 000 (#95 sent 27-29k on 3.-4.12).
- Noční needs ≥ 380 300 mechs at his 100 %, or 258 600 at 68 %. 68 % is what
  8 týls would leave, but no týl is possible (the page says so). After
  nálety it is still 303 900.

The plan is the nálet planner's: 9 raids at 1.2× his strength (76 200 jets),
100 764 XP in 63 turns, costs 10 10 9 8 7 6 5 4 4, with its bar of 1 312 XP
per turn; since the 8.12 refit 1.2× is the best size itself (it was 101 929
XP, costs 11 9 9 8 7 6 5 4 4). (The fourth round chose 1.21×, 102 062 XP in
63 turns: 1.2× alone netted 1.1 % below the best size, 1.27×; averaged with
its neighbours, fifth round, 0.6 % below the best average, so inside the 1 %
band.) With the
tests' REAL units of yours (80 000 jets, 150 000 mechs, 30 000 tanks: 260 000
units, more than the army of 210 000) the army counts 260 000 with the drop
4.5 as entered (since 9.12), so a raid is a smaller share: 10 raids at 1.2×,
106 023 XP in 65 turns (from the fifth round to 9.12 the drop was raised to
5.6 and the plan was the same 9 raids; the fourth round's 4.5 gave 10 raids,
107 381 XP in 66 turns, before the 8.12 refit). The first
version showed 9 raids with every jet, 102 541 XP in 64 turns. That was a
different plan from the nálet planner's on the same tab, and worse at
either bar. The round form's tanks, mechs and soldiers now start empty
(ghost's were the defaults, and a saved nálet form for another target was
silently combined with them); the import fills them in.

With placeholder units (his 5 000 tanks, 60 000 mechs, 400 000 soldiers;
your 80k jets, 100k mechs, 30k tanks) and the army of 210 000, every unit at
1 (fourth round) leaves only nálet paying: a noční of 100 000 mechs costs
~21 points of readiness. The best round is the nálet planner's 9 raids at
1.2×, 100 764 XP in 63 turns, net 17 883 at the bar 1 316 (týl + nálet nets
17 220, noční + nálet 13 693; 8.12 refit, it was 101 929 XP, net 19 446 at
1 309, 17 072 and 13 714). Before (mech 0.5): 6× nálet at 1.2×, 3× týl,
20× noční at his loss caps, ~273 500 XP in 173 turns, net 43 783 at 1 328;
with the mech weight 1/3 (before the third review) 6× týl, 6× nálet, 20×
noční, net 46 619 at 1 497. The tests' placeholders now have an army of
400 000, where týl and noční pay again (8.12 refit; the fifth round's
numbers in brackets):
- 6× týl at the minimum, then 7× nálet with every jet (80 000 → 38 900, the
  later raids cut to his cap), then 16× noční at his loss caps (100 000 →
  70 900 mechs): ~241 967 XP in 137 turns = 1 766 XP per turn; net 35 048 at
  the bar of 1 510 (5× týl, 9× nálet at 1.2×, 16× noční, ~245 500 XP in 140
  turns, net 35 987 at 1 497). The týl comes first: it costs ~3 points of
  readiness instead of ~6.
- Two other plans net within 2 % (128-137 turns, 227 900-242 000 XP; noční
  14-16; there were five). The noční constants move it much more (Limits).
- The nálet planner sends up to 80 000 jets with this army (79 964; it was
  81 200, more than your 80 000), so the nálet alone is its 10 raids at
  1.26× by the round's laws: 106 019 XP in 64 turns, net 9 356 (it was 10×
  with every jet, 107 350 XP in 65 turns, net 10 062).
- Under the verdict: "Noční jde až po 3 týlech: na jeho začátku potřebuje
  120 300 mechů, po nich 95 000; máte 100 000. Plán ho hraje až po 13.
  útoku, kdy stačí 72 200." and the 6 týls give ~351 XP per turn themselves
  (bar 1 510) but cut his defence by 30 % and bank ~9.3 turns of production
  (after the 14th, 72 300; 5 týls at ~355, 28 % and ~7.9 turns).
With the page's +121 %: 6× týl, 7× nálet with every jet, 14× noční, 227 982
XP in 128 turns, net 34 774 (it was 16× noční, 242 301 XP in 138 turns, net
35 437; the top is flat).

*Caution.* The Bonus tab's calculator, without the defender's generals and
advances, reads this spy report as +161.8 %, not +465 %. The import button
copies that number; its message, and a note under any round with týl or
noční, say to check it. At +161.8 % the týl needs only 22 400 tanks and the
noční 176 200 mechs (119 800 at 68 %). With your 30 000 tanks and 150 000
mechs (the army counts 260 000, since 9.12 with the drop 4.5 as entered),
the best round then becomes 6× nálet with every jet, 2× týl with every tank,
4× noční at 1.2× (128 800 → 112 900 mechs): ~129 866 XP in 83 turns, ~1 565
XP per turn, net 17 839 at the bar of 1 350. (From the fifth round to 9.12,
the drop raised to 5.6: 4× nálet with every jet, 2× týl with every tank, 6×
noční at 1.2× (133 500 → 107 300 mechs), ~136 600 XP in 106 turns, ~1 289
XP per turn, net 20 005 at the bar of 1 100 (8.12 refit; the fifth round:
3× nálet at 1.4×, 2× týl, 5× noční, ~105 500 XP in 80 turns, net 12 899 at
1 157). Fourth round, the drop left at 4.5: 4× nálet at 1.7×, 2× týl, 6×
noční, ~126 600 XP in 84 turns, net 16 176 at 1 314; before that, mech 0.5:
2× týl and 13× noční, ~170 900 XP in 88 turns, net 29 389 at 1 608.) Under
the verdict: the noční is possible after 6 nálety and 1 týl (176 200 mechs
at his start, 139 500 there; 150 000 yours), the týl from his start but
played after 6 nálety (earlier it nets 1 827 less), and raids 7-8, the
týls, give ~1 080 XP per turn themselves, but only after the 7th do your
150 000 mechs suffice for the noční, and they cut his defence by 16 % and
bank ~2.4 turns (before 9.12: after 4 nálety and 1 týl, 144 700 there,
1 625 less, raids 5-6 at ~1 055; fifth round: after 3 nálety, 147 800, 570
less, raids 4-5 at ~1 073). The nálet planner sends up to 78 600 jets there
(2.67×, 7 raids, 67 622 XP in 42 turns), within your 80 000, so the line
above it says "Celé kolo níže vynese víc celkem i nad laťkou kola":
~129 866 XP in 83 turns, net 17 839, against the planner's raids, net
10 933; with 120 000 jets (the army then 300 000): 5× nálet at his cap, 1×
týl, 3× noční, ~111 301 XP in 63 turns, net 13 513, against the planner's
~62 440 XP in 35 turns, net 8 113. (Before 9.12 it sent up to 100 600, more
than your 80 000, so the line said the round plays the nálet alone with
yours and gives more: ~136 620 XP in 106 turns, net 20 005, against the
nálet alone with your jets, net 12 459; with 120 000 jets 5× nálet at his
cap, 1× týl, 5× noční, ~132 236 XP in 103 turns, net 17 208, against the
planner's ~68 626 XP in 51 turns, net 11 671; the fifth round, with 80 000:
~105 482 XP in 80 turns, net 12 899, against ~56 541 in 44, net 5 621.)
With 134 000 mechs instead the noční, at his 84 %, needs 131 000 of them in
the 8th raid (2.3 % slack; it was 133 500, 0.3 %); the page flags it, says
that his readiness link was never measured for noční (every fitted noční
ran at his 68-69 %), and shows 7× nálet at 2.5×, 2× týl, 6× noční with
5.6 % slack: 150 190 XP in 106 turns, net 13 558 instead of 16 192 (before
9.12: 7× nálet, 2× týl, 5× noční, 140 650 XP in 110 turns, net 19 635
instead of 20 562; before the 8.12 refit 118 361 XP in 93 turns, net 10 733
instead of 13 660). Without your tanks and mechs the
nálet planner recommends 3.40× since the 8.12 refit (the smallest size
within 1 %, 3.40-3.53×; the 1.2× minimum nets two thirds below the best):
100 095 jets, 7 raids, 68 604 XP in 51 turns, and with that many jets of
yours the round shows the same plan; with the round form's 80 000 it plays
the nálet alone with yours, 8× with every jet. (Before the refit 1.37×, 1.2×
10 % below the best, 1.41×: 9 raids, 57 061 XP in 44 turns, the round the
same since the fifth round; the fourth round showed 8× at 1.4×, 52 448 XP
in 39 turns, net 7 191 at its bar of 1 160 against the run's 6 002, a
turn's worth. On the page's default +121 % the planner's 3.40×, 68 640 XP
in 51 turns; it was 1.36×, 57 157 XP in 44 turns, where the round showed 9×
at 1.7×, 65 395 XP in 50 turns, net 7 327.) Whether týl and noční are
possible on ghost at all depends on that one input.

*The user's round (8.12).* His jets 10 000, bunkers 20 086, bases 2 243,
land 16 177, spokojenost 107.99, prestiž 2 142 152, +585 %, weapons 45, rank
12, tanks 28 051, mechs 200 004, soldiers ~169 475, readiness 88 %; you
+123 %, Robokracie, Stratég 8, prestiž 1 095 000, rank 12, mozek, line,
production 1 311, army 210 000, drop 4.5, target 98, your 80 000 jets,
260 000 mechs, 52 000 tanks. The page said 14× nálet (XP per turn falling to
~700), then 7× týl, then 10× noční (mech 1/3; 6× týl at 0.5). Týl needs
~65 000 tanks at his start and noční ~328 000 mechs at his 68 %; each
nálet cuts his multiplier 1-3 % (bases, spokojenost), so after 14 nálety
týl needs 50 150; the late nálety looked cheap because the production of
their readiness-bound turns was banked and later shortened the noční
rebuild. In the fourth round the army counted 392 000 (your 80 000 + 260 000
+ 52 000 units) with every unit 1 but the drop left at 4.5: a noční of
~250 000 mechs cost ~29 points, and the round was 7× nálet at 1.2×, 41 596
XP in 26 turns, with týl + nálet "paying" (+5 361). From the fifth round to
9.12 the drop was raised to 8.4 with the army (a 78 000-jet nálet took the 17
points they read on 210 000): a noční with all 260 000 mechs (62 % of the
army) took 52 points (99 → 46 %, 16 turns of re-ready), and the round was
the nálet planner's 4× nálet at the 1.2× minimum (his 16 % cap is below it),
26 759 XP in 17 turns (1 574 per turn, net 4 279 at the bar 1 322), with
either bank setting; týl + nálet −8 073 (11× nálet, 1× týl), all three
−26 188 (12× nálet, 7× týl, 1× noční), and under the verdict "Týl ani noční
tažení se nevyplatí (níže)".
Since 9.12 the drop stays 4.5 on the 392 000 units (the same raid a smaller
share) and the noční XP is × 0.875 past the line. The round was then all
three types: 14× nálet at the minimum, 7× týl at the minimum, 10× noční at
1.2× (at most his loss caps), 255 649 XP in 184 turns (1 389 per turn,
net 9 465 at the bar 1 338); dotace every turn the same blocks, 256 097 XP
in 184 turns (net 9 913). The nálet alone was the planner's 6 raids by the
round's laws, 35 426 XP in 22 turns (the planner 35 560), net 5 991; týl +
nálet 3 340 (11× nálet, 7× týl). Under the verdict: "Týl jde až po 11
náletech: na jeho začátku potřebuje 65 000 tanků, po nich 51 500; máte
52 000. Plán ho hraje až po 14. útoku, kdy stačí 50 200 … Noční jde až po 14
náletech a 6 týlech: na jeho začátku potřebuje 424 800 mechů, po nich
257 000; máte 260 000. Plán ho hraje až po 21. útoku, kdy stačí 253 300."
Nálety 7-14 give only ~953 XP per turn (bar 1 338): the plan plays them
because only after the 11th your 52 000 tanks suffice for the týl. The first
noční sends 253 300 mechs, 63 % of the army of ~405 000 then: 28 points
(100 → 71.9 %, 11 turns of re-ready). With the user's production (1 476
jets, 2 068 mechs a turn) the nálet alone's bar rises to 1 562 and the
planner's 4 raids win again (26 757 XP in 14 turns, net 4 887; týl + nálet
−3 830, all three −10 764); with that production and his measured army
and drop (170 000, raised to the 392 000 units, and 3.5) all three win
again: 13× nálet, 6× týl, 14× noční at his loss caps, 303 595 XP in 185
turns, net 14 599. At his +600 % with dotace every turn the planner's 6
raids win, all three net 1 013 ("Nejlepší z nich je kombinace všech tří
typů"; +3 807 before 9.12). With an army of 600 000 (nothing raised) the
round is the planner's 7× nálet at the minimum, 39 044 XP in 24 turns, net
5 586 at 1 394, over týl + nálet (11× nálet, 2× týl, 5 434) and all three
(2 601; 2 015 before the noční XP of 9.12); at his +575 % and his 11 000
jets týl + nálet wins there, 10× nálet, 2× týl, net 7 432 against the
planner's 7 raids, 7 090. (Before the 8.12 refit: 5× nálet, by the round's
laws 33 120 XP in 22 turns, 1 505 per turn, net 4 695 at the bar 1 292, the
planner 33 168; dotace every turn 4×, 28 211 XP in 18 turns, the planner
28 249; týl + nálet −4 550, all three −20 729 after 13 nálety and 6 týls,
the noční 53 points; with dotace every turn all three +3 334; at an army of
600 000 11× nálet, 2× týl won, net 7 432.)

Later on 9.12 the drop is the real one, at the attack, and the attack's 2
turns re-ready by band; the planner plays each raid's cost, as the round.
The round is týl + nálet: 12× nálet at the minimum, then 1× týl with every
tank, the round 57 995 XP in 36 turns (1 611 per turn, net 7 808 at the bar
1 394); dotace every turn the same blocks, 57 995 XP in 36 turns (net
7 808). The nálet alone is the planner's 9 raids by the round's laws,
45 198 XP in 27 turns (the planner 45 198), net 7 557; all three 2 976
(14× nálet, 6× týl, 1× noční). The týl goes after the 11th nálet and is
played after the 12th; nálety 10-12 give only ~1 221 XP per turn (bar
1 394).

**Limits (second and third review, 8.12).**
- One block per type. Switching the send inside a type nets a little more:
  on the placeholders 3× nálet at 1.2× and 3× at 1.4×, then 3× týl and 20×
  noční at his loss caps nets 44 020 (+0.5 %); at the mech weight 1/3 the
  same split gained 3.0 %, with his +300 % nothing. Before the loss-cap fix
  this gap was 15-19 % and 9 %.
- The top is flat. ±1 % on one input changed the plan in 5 of 36 cases on
  the placeholders (14 before), 13 of 36 with his +300 % and 250 000 mechs
  of yours, 2 of 36 on ghost's real units (second review, mech weight 1/3);
  the shown XP or turns then moved by up to 6-14 %, while the old plan
  stayed within 1-2 % of the new net. Hence the near-tie note.
- The noční constants move it much more. No raid has measured kN and cN (no
  known send). On the placeholders kN or cN ±30 % moved the plan between 2
  and 11 nálety and 3 and 6 týls before the noční (mech 0.5); following the
  base plan when cN is 30 % higher cost ~26 turns' worth of the bar (~10 at
  +10 %), when kN is 30 % off ~3. With every unit at 1 (fifth round, full
  searches): on the placeholders with the army of 400 000 the 14 raids
  before the noční become 11, 14, 19 and 15 (kN +30 %, kN −30 %, cN +30 %,
  cN −30 %; fourth round 11, 14, 18, 15); on the import with your units (the
  drop raised with the army, before 9.12) the 5 become 5, 7, 8, and with cN −30 % the
  plan drops týl and noční (9× nálet at 1.7×; fourth round: 6 → 6, 7, 9,
  and 8× nálet, 2× noční). So the note says the
  count can move "o jeden až několik" (the recheck: "o několik" was wrong on
  the import, where it then moved by one; per case it would take four more
  searches). The týl constant cT ±15 % changes nothing. Hence the note under
  such plans: play the first noční as early as the plan allows, write down
  the mechs sent and lost and his soldiers lost, and plan again.
- His readiness in the noční: his strength × readiness is the help's; every
  fitted noční ran at his 68-69 %. At his 84 % (the import) an exponent of
  0.75 instead of 1 would raise the noční minimum by ~4 % (third review).
  Hence the 5 %-slack plan beside a tight noční outside 68-70 %.
- The bar is 80 % of this target's own best rate. On a weak target the plan
  is a short burst: at his +150 % on the placeholders, 9× noční at 2×
  (121 433 XP in 47 turns, bar 2 277); the next noční gives 1 877 XP per
  turn, the next 3 (while they give at least 80 % of the bar) 25 614 XP in
  13 turns (1 970 per turn), all 11 more 66 990 XP in 42 turns (8.12 refit;
  it was 8× noční, 111 353 XP in 40 turns at 2 281, the next 4 36 259 XP in
  17 turns, all 12 more 78 160 XP in 45 turns). The page shows that. One bar across several targets is not modelled: the third
  review found +5 to +29 % more XP from splitting a turn budget between
  ghost and #163 than from each target's own plan (mech weight 1/3).
- The planner above chooses in fractions of a turn. On a 1 152-input grid of
  only-nálet rounds its run was within a tenth of a turn's worth of the
  whole-turn best (in either accounting) in only 14-15 % (third review);
  so the round showed another nálet plan, and said by how much and why.
  The planner now chooses on a fine grid (fourth round, below), but still
  in fractions of a turn, and whole turns move a plan by a turn or so: with
  týl or noční possible the round keeps the planner's raids (by its laws)
  within 1.5 turns' worth (fifth and seventh rounds, above); with only nálet
  it is the planner's plan. The round's own 8 sizes are not a fine grid: on the default page
  at his +161.8 % a 1.49× start netted 8 630 against the round's 6 528 (9×
  at 1.4×) (third review).
- Your stocks are fixed in the plan. What the round produces beyond its
  losses is banked in turns for later losses, not added to the next
  block's stock; a few units short can drop a 300 000 XP round to 20 000
  (the note above). With no turn limit the plan counts on playing it all:
  following a 138-173-turn plan for 100 turns gave 3-16 % less than the
  page's own 100-turn plan, for 60 turns 36-43 % less (third review, mech
  weight 1/3); hence the long-round note.
- Time: up to ~0.9 s in node for the largest trees with both bank settings,
  plus a plan more for each of the two notes above (see the top of this
  section).
- The army: when the army entered is smaller than your jets + mechs +
  tanks, both planners count the sum with the drop per 10 % as entered, so
  the same raid is a smaller share (9.12, the user's rule; from the fifth
  round to 9.12 they raised the drop with the sum, dropFor, which on #152
  charged the noční 175 turns against 108.8 seen - Turns above). The
  growth of the army during the round is then relative to the sum. Bunkers
  count too, so even the sum is a lower bound: enter the whole army you have
  now and the drop measured on it (92k of 170k → 81 %: 3.5).
- The týl split looks only at the chosen plan's first nálet block before
  its týl, with the same sizes; it is no wider search (fourth round).

## Nálety: how many jets to send (2026-12-07)

From #95's 63 nálety on #76 .ghost (30.11.–7.12.), six rounds, with a spy
report (infiltrovat vládu) before each 6.12 and 7.12 round. The page's
Poznatky tab plays a whole round with these laws (`page.js` planRound,
`tests/page.test.js`): per raid the jets to send, his and your losses, the XP
(nálet preset "(4.12)"), readiness and the turns it costs.

**The laws refitted (8.12).** Where neither of his caps holds, his jets
lost are exactly 5.000 × his bunkers lost (18 raids of four attackers, #36
maze, #48, #37 and #95: 4.994-5.007), and his bunkers lost are 0.97 % of the
jets sent; so his jets lost are 4.85 % of the jets sent, at most 16 % of his
(the cap at 3.30× his jets). The old 0.0574 × (sent ÷ his jets)^0.83 was
this straight line seen through the cap. A bunker loss under his 4 % cap
therefore gives the send: on 7.12 the kills of raids 1-3, 3 830 / 3 700 /
3 612, are 4.85 % of the 79.0 / 76.3 / 74.4k their bunkers give. With the
sends known that way, your losses refit to 0.098 × sent × (his bonus ÷
yours): the 22 raids of #95 on .ghost whose send his bunker loss gives (6.12
A raids 1-4, 6.12 B 1-11, 7.12 1-3 and 6-9, one constant per round) give
sent^0.983 × (his jets + ½ bunkers)^−0.002 × (the decay of his bonus)^1.046,
the economic general ×1.40 (= your bonus without Stratég 8), rms 0.6 % (the
old law 4.5 %); 52 raids of maze and others (9 round segments) give
sent^1.01, rms 2.5 % (sent^0.72: 6 %). Calibration: the 7 raids of 7.12
with a known send 0.996-1.006; 8.12 raid 1 (the user's form: his +585 %,
yours +123 % × Robokracie × Stratég 8, 92 000 sent) 16 357 jets lost
against the law's 16 482 (−0.8 %), kills 4 451 against 4 462. On the 8.12
round (11 raids) the sends the new law reads from your losses come out 92,
88, 85, 83, 82, 80 and 80k (strong general), 68, 64 and 57k (economic) and
60k (strong), as the user played it; the old law, whose losses grew slower
than the send and fell with his units, showed a false creep of +13 % by
raid 7 in rounds that refill between raids. For the planner: your losses grow 1:1 with the send and his
up to his cap, while the 2 attack turns and the re-ready are fixed per
raid, so where his bonus is low (up to about +400 %) bigger raids pay
(send size after the refit, below). The laws themselves are in the list at
the end of this section.

**Planner calibration (7.12 evening).** With the user's own bonus numbers (his
+465 % from the calculator at weapons 40 %, decaying with his bases and
spokojenost; yours +121 % × Robokracie 1.2 × Stratég 8 = ×3.72, ÷1.40 on the
economic-general raids), the loss constant was 0.208 (of the old law): the 7
raids of 7.12 with a known send sat at 0.985–1.043, both generals alike (the
tests' replay: 0.958–1.015, model ÷ seen; within 2 % except raid 6, the
economic one with 60 000 jets, at −4 %). Since the 8.12 refit it is 0.098 of
the linear law: 0.996–1.006 with the sends their bunker losses give; the
tests' replay with the sends the user reported 0.952–1.031 (raid 6 −4.8 %).
Bunkers destroyed = 0.97 %
of the jets sent (0.94–1.02 %), at most 4 % of his. Replaying 7.12 with the
sends: losses within 5 % on every known raid, his jets within 3 % (0.988–
1.030), XP 0.98–1.03 on raids 1–5 and 0.90–0.94 on 6–9 (the preset's known
late-raid low; with the old laws 0.96–1.04 and 0.90–0.94).
A raid's turn cost = max(2 + re-ready, jets lost ÷ production); re-ready =
whole turns from the readiness after the raid (drop = 4.5 points per 10 % of
the army sent, 78k of ~210k → 83 %, never below 40 %) back to 98 %. Each
played turn gives readiness by band (the user, 7.12; help 6.2.4 says 1–6 %
per turn): +1 at 90–99 %, +2 at 80–89 %, +3 at 70–79 % and +3 at 60–69 % (seen
9.12: 68 % → 71 % in a turn; +4 was the user's first guess), so +4 / +5 below
(unmeasured); dotace adds +2. The user's habit is to
play turns below 90 % on other things and subsidise only from 90 % (87 % → 98 %
in 5 turns, as they reported). With it, raids 1–3 of a ghost round are set by
replacing ~11k jets (~10 turns), and readiness binds only from raid ~5. The
drop per share is one reading; whether readiness also moves during the 2
attack turns is unknown (the planner uses the readiness shown after them).

*The figures in the next two paragraphs and the list below are the first
versions' (7.12), before the whole-turn run, the bar from the first 3 raids,
the readiness bands and the size choice below. The current planner on the
tests' ghost (+121.4 %, 8.12 refit): 9 raids at 1.2×, costs 10 10 9 8 7 6 5
4 4, 100 764 XP in 63 turns at the bar 1 312; 1.4× gives +650 XP for +1.62
turns over 9 raids (~400 XP per extra turn) and nets 16 548 against 18 024
at 1.2×, the best size; raid 1 leaves your readiness at 83.7 %. The user's
+200 % test: his cap nets the most (4.17×), the smallest size within 1 % of
it is 4.07×: 4 raids, 47 672 XP in 27 turns, 1 766 XP per turn. (Before the
refit: costs 11 9 9 8 7 6 5 4 4, 101 929 XP; 1.4× +728 XP for +1.09 turns,
16 825 against 17 524; the +200 % test 4.35× and 4.14×, 45 459 XP in 28
turns, 1 624 per turn; it was the cap: 45 745 XP in 28 turns.)*

**Send size, fourth round (8.12).** (The sizes in this paragraph and the
lists below were found with the nálet laws before the 8.12 refit; after it,
see "Send size after the 8.12 refit" below them.) The user swept his bonus over 300, 400,
500, 550, 600 and 650 % on their form (dotace every turn, the economic
general from raid 6) and got best sizes 2.27, 1.41, 1.25, 1.20, 1.30 and
1.20×: confusing. Two causes. A real trend: the lower his bonus, the bigger
the raid, because his 16 % cap sits at 3.44× his jets (3.30× since the 8.12
refit) while the minimum is 1.2× his strength, so the room between them
grows. And noise: re-ready in
whole readiness steps (a raid leaving 85.9 % instead of 86.0 % re-readied a
third of a turn slower, dotace from 90 %), so neighbouring sizes 0.02×
apart differed by up to 17 % of the best net (6.6 % with dotace from 90 %);
and the economic general switching at raid 6. Now:
- the planner's re-ready (`reReadyFrac`) is the stepped count averaged
  over one step width around the readiness after the raid (32 points), and
  made non-increasing in readiness (a running maximum from above, tabled
  every 0.02 point per target and dotace, interpolated): a bigger raid never
  re-readies faster; 0 from the target up. It stays within 0.35 turn of the
  stepped count with dotace (from 90 % or every turn) and within 0.85
  without (where the stepped count jumps by up to a whole turn at a band's
  edge). The jumps between sizes 0.02× apart fell to 2.2 % (every turn) and
  2.5 % (from 90 %) of the best net. Whole-turn runs are unchanged.
- `planBest` chooses on a fine grid (0.01× his strength, at most 150 sizes;
  2-5 ms in node) and recommends the smallest size whose net is within 1 %
  of the best, with the range within 1 % (lo-hi, "ne všechny velikosti mezi
  nimi" when the set has a gap; 36 of 264 inputs of a grid over the user's
  form). The verdict says "1,20–1,31× jeho síly vyjde do 1 % nastejno,
  doporučuji nejmenší"; the sizes table keeps ~10 sizes plus the
  recommended one and the best, shades the ones within 1 % and names
  "doporučeno", "do 1 %" and "nejvíc". A start of your own is compared with
  the recommended size.
- Fifth round: each size's net is first averaged with the sizes within
  ±0.03× of it (`netAvg`; at least the grid's neighbours), and the 1 % band
  is on these averages. A review found the hard 1 % cut deciding between
  far-apart sizes on single sizes: on ghost (dotace from 90 %) 1.2× at his
  +350 %, 1.78× at +360 % (1.2× alone 98.9 % of the best), 1.42× at +410 %
  (one size at 99.0 %, its neighbours 98.5 %), and on the default page 1.21×
  against the round's 1.2×. Now +360 % gives 1.2×, +410 % 1.29×, the
  default page 1.2× in both planners, and ghost +300 … +650 % by 10 gives
  1.2× at 31 of 36 bonuses (26 before; the size jumps up by 0.66× in all
  where his bonus rises, 0.83× before). What is left are humps of the curve
  within ~1 % of each other, where one more raid reaches his cap: at +370 %
  1.2× and 1.71-1.79× (the verdict then says by how much the safe minimum
  falls short: "bezpečné minimum 63 351 vyjde o 1,6 % hůř než nejlepší
  velikost"). The sizes table still shows each size's own net; its hint
  says the comparison is averaged. A start of your own below the safe
  minimum is said so ("Váš začátek 78 000 stíhaček je pod bezpečným
  minimem; plán počítá s 85 774"; the run started at the minimum, so the
  note never showed), and a minimum above his cap is "Jediná možná
  velikost je bezpečné minimum …: jeho strop … je pod ním", every raid
  tagged "minimum (jeho strop je níž)", not "jeho strop".
- Sixth round (the recheck of the fifth): the verdict's numbers are the
  sizes table's. The safe minimum's shortfall is its own net against the
  size with the most (both in the table: on ghost at +370 % 11 052 against
  11 228, 1.6 %; the fifth took its one-sided average against the best
  average, 1.4 %), and a minimum that pays no raid is "s bezpečným minimem
  17 650 se nevyplatí ani první útok" (the average said "o 100,0 % hůř" in
  49 of 360 random renders while the table said "nevyplatí se"). With a
  start of your own the recommended size's advantage is the difference of
  the two rows' nets ("o 897 XP víc nad laťkou" on ghost with "Začít s" 90
  000: 17 524 − 16 627; the fifth quoted the averages' 925). Without both
  prestiges a start below the minimum is said too: "Váš začátek 78 000
  stíhaček je pod bezpečným minimem; plán počítá s 85 774. Začněte s 85 774
  stíhačkami (1,20× jeho síly). Bez obou prestiží nespočítám XP." (the
  fifth raised it silently there).
Best size before → after (in brackets the sizes within 1 %), his +300 /
350 / 400 / 450 / 500 / 550 / 600 / 650 %:
- dotace from 90 % (the user's habit), economic general from raid 6: 1.32 /
  1.20 / 1.20 / 1.20 / 1.20 / 1.20 / 1.20 / 1.20 → 1.20 everywhere (up to
  1.22-1.28; fifth round, averaged, the same);
- from 90 %, no economic general: 1.56 / 1.39 / 1.41 / 1.25 / 1.20 / 1.20 /
  1.20 / 1.20 → 1.20 everywhere (up to 1.23-1.39);
- every turn, economic general from raid 6: 2.27 / 1.94 / 1.41 / 1.36 / 1.25
  / 1.20 / 1.30 / 1.20 → 2.34 / 1.74 / 1.27 / 1.33 / 1.21 / 1.20 / 1.23 /
  1.20 (fourth round) → 2.34 / 1.73 / 1.27 / 1.33 / 1.20 / 1.20 / 1.20 /
  1.20 (fifth; the switch at raid 6 still bends it at 450 %);
- every turn, no economic general: 2.27 / 1.94 / 1.41 / 1.31 / 1.20 / 1.20 /
  1.25 / 1.20 → 2.34 / 1.76 / 1.39 / 1.29 / 1.20 / 1.20 / 1.20 / 1.20 → 2.34
  / 1.75 / 1.39 / 1.27 / 1.20 / 1.20 / 1.20 / 1.20, never bigger at a higher
  bonus of his.
At his 465 / 484 / 585 / 650 % (from 90 %, economic from raid 6) the plan is
now 1.20× and 10 raids at all four (111 944 / 115 225 / 130 696 / 141 741 XP
in 62 / 66 / 84 / 96 turns; it was 1.20 / 1.25 / 1.25 / 1.20×), also with
your 392 000 units of the round form (fifth round: the drop raised with the
army; with it left at 4.5 the sizes went 1.68 / 1.95 / 1.85 … over his +300
… +650 % again; since 9.12 it stays 4.5, and with the 8.12 refit's laws the
sizes with those units are 1.78 / 1.86 / 1.78 / 1.66 / 1.43 / 1.36 / 1.30 /
1.25, then 1.20 from +500 %, 1.27× at +465 %). On the tests' ghost the 1.2× minimum nets 1.1 % below the
best (1.27×: a real hump in a smooth curve), so the fourth round chose 1.21×
(76 800 jets); averaged with its neighbours it is 0.6 % below, so the plan
is 1.2× (76 200 jets), on the page's default too, and the round shows the
same plan. On the import (+161.8 %) it is 1.37× (1.2× nets
10 % below the best, 1.41×; within 1 %: 1.37-1.60×): 9 raids, 57 061 XP in
44 turns (on the page's default +121 %: 1.36×, 57 157 XP in 44 turns).

**His Protiletecká obrana (8.12).** The help (techno.htm, Pokroky): "Dvojnásobná
obrana bunkrů proti bombardování a taktickém náletu, +20 % ztráty nepřátelských
stíhaček ve všech útocích, −20 % budov zničeno při bombardování a taktickém
náletu". The planners take it from a checkbox in the nálet form ("Protiletecká
obrana"; the import copies it from the Bonus tab's advances, as no report shows
it): his strength counts his bunkers whole instead of half (so the safe minimum
rises, ×1.25 on ghost's 7.12 units), your jets lost × 1.2, bases destroyed × 0.8;
his jets and bunkers lost stay as they are. The user: ghost doesn't have it
(he wants raids on him), an ordinary farm does. Not checked on data yet: the
first raids on a target with it will show whether +20 % and the doubled
bunkers come out like this.

**His Vlastenec (8.12).** His defending general's Vlastenec (help 6.3.3): your
unit losses +2 % per level in every attack, and +4 % to his defence per level.
The Bonus tab already counts the +4 % (normal defence + 0.04 × level), so it comes
with his bonus on import; the planners now multiply your losses in nálet, týl and
noční by 1 + 0.02 × his Vlastenec level ("Jeho Vlastenec (úroveň)", imported
from the Bonus tab's Vlastenec tick and general level). Ghost has none, so the
0.098 calibrated on him is clean; some of maze's targets had him (and some had
Protiletecká obrana), which only shifts a round's constant in the within-round
checks. Not checked on data yet.

**A whole-army attack (9.12).** The user's dobyvačný with the whole army (bunkers
don't attack) took readiness from 100 to 68 % (then +3 to 71 % in its first turn).
The 92k nálet, about half of the ~189k units, took 25 (75 %, seen 81 after its 2
turns). So the second half of the army added only 7 points: the drop flattens at
large shares (if a normal attack drops like a tactical one per share; the help
says tactical attacks drop the least). The planner's straight line (3.9 per 10 %
on that army) would take 39. Not changed: planned raids stay at or under about
half the army, where the line was measured; it matters for noční with most of
your mechs or all-in attacks. One reading at ~75 % of the army would pin the curve.

**Send size after the 8.12 refit.** With your losses in proportion to the
send the real trend above is all that is left, and stronger: where his
bonus is low the minimum is a small raid whose fixed turns (2 + re-ready)
cost about as much as a big one's, so bigger raids pay; from about +450 %
1.20× is best again. Best sizes on the user's form (from 90 %, economic
general from raid 6) at his +160 / 250 / 300 / 350 / 400 / 450-650 %: 3.38 /
2.51 / 1.95 / 1.70 / 1.52 / 1.20×; without the economic general 2.16 / 1.74 /
1.55 / 1.32× at +300 … +450 % and 1.20× from +500 %; dotace every turn, no
economic general, 1.95 / 1.53× and 1.20× from +400 %; never bigger at a
higher bonus of his. With your 392 000 units of the round form the sizes
stay those of the form alone within 0.05× (1.97 / 1.82 / 1.72 / 1.63 / 1.53
/ 1.43× at +300 … +425 % by 25, 1.20× from +450 %). On ghost (from 90 %),
+300 … +650 % by 10: 2.04× at +300 %, falling by at most 0.15× between
neighbours to 1.26× at +420 %, 1.2× from +430 % (23 of 36); the size never
jumps up as his bonus rises. At +360 % 1.67× (1.76× at +350 %, 1.61× at
+370 %, where the safe minimum nets 13.0 % below the best size, 1.69×). The
default page (+465 %), the tests' ghost and the user's form (+585 %) still
recommend 1.20× (the tests' ghost: 1.2× nets the most of all sizes, 18 024,
within 1 % 1.20-1.30×; the user's form 1.20-1.24×). At his 465 / 484 / 585 /
650 % the user's form gives 1.20× and 9 / 10 / 10 / 10 raids, 104 167 /
113 231 / 127 763 / 137 701 XP in 57 / 63 / 80 / 92 turns. The import
(+161.8 %): 3.40× (within 1 % 3.40-3.53×), 100 095 jets, 7 raids, 68 604 XP
in 51 turns (the page's default +121 %: 3.40×, 68 640 XP in 51 turns).
Neighbouring sizes 0.02× apart (dotace every turn) differ by up to 3.9 % of
the best net at his +300 %, where the net climbs smoothly with the size; no
size is out of line with the two beside it by more than 0.9 %.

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
picks his cap: 4 raids, ~45.8k XP, ~27 turns, ~1 716 XP per turn (in
fractions of a turn; the run in whole turns: 28 turns, 1 634).

- **His jets lost = 4.85 % of the jets you send, at most 16 % of his** (the
  cap, reached at 3.30× his jets); bunkers 0.97 % of the send, at most 4 %
  of his. Below the caps his jets lost are exactly 5 × his bunkers lost (18
  raids of maze, #48, #37 and #95: 4.994–5.007); on 7.12 raids 1–3 the
  kills are 4.85 % of the sends their bunkers give. Bonuses and his bunkers
  don't matter (7.12's economic-general raids at 4.2–5.3× his jets always
  took the full 16 %). His jets at a round's start = the kills before the
  cap + the first capped kill ÷ 0.16; it matched the spy reports to 2 jets
  (30 649 vs 30 651, 32 244 vs 32 244).
- **Your jets lost = 0.098 × the jets sent × (his bonus ÷ yours) × (his
  readiness ÷ 100)^0.9**: in proportion to the send, whatever his jets and
  bunkers. ±0.6 % over the 22 raids of #95 on .ghost whose send his bunker
  loss gives (exponents refitted free: sent 0.983, his units −0.002, his
  bonus decay 1.046), ±2.5 % over 52 raids of maze and others (sent 1.01);
  8.12 raid 1 −0.8 %. The economic general (no Stratég 8) is your bonus
  ÷1.40, so ×1.40 the jets for the same kills.
- Superseded (8.12): his jets lost 0.0574 × (your jets ÷ his jets)^0.83 (cap
  at 3.44×, ±3.2 % over 13 raids) and yours ∝ sent^0.72 × (his jets + ½
  bunkers)^0.22 × (his bonus ÷ yours)^1.2 (0.208, ±5.6 % over 34 raids with
  sends as reported; ±4.5 % and ±6 % on the refit's raids), which took a
  round's falling sends for his falling units.
- **Winning** (help 6.2.2): your jets × bonus must beat (his jets + ½ bunkers) ×
  his bonus. Every raid opened at 1.18–1.30× and won; the page uses 1.2× (the user).
  Late in a round with the economic general that minimum is above his cap, so
  send the minimum.
- **Turns** (first version): a big raid drops readiness to ~87 % (the
  planner now: 83.7 % for 76k of 210k), and the user re-readies to ≥98 %
  before every raid: 2 + 5 = 7 turns, ~8k jets produced. Turns per raid =
  max(7, jets lost ÷ 1 150) (now max(2 + re-ready, the turns that rebuild
  the losses after the bank): 10 10 9 8 7 6 5 4 4 on 7.12, 11 9 9 8 7 6 5 4
  4 before the 8.12 refit). XP per turn ≈ production × XP per lost jet (~1.45
  strong general, ~1.2 economic). Holding the stock vs letting it drift, and
  65k vs 100k at the start, all land within ~2–4 % per turn; past the cap costs
  4–11 %. Stop when a raid loses clearly less than a re-ready produces (raid
  5–6 on a ~31k-jet ghost in the first version; the planner now stops at
  raid 9).
- His bonus drops within a round with spokojenost (−14 % of (S − 60) per raid,
  0.5 % bonus per point) and bases (−5 % per raid): 80 % and 1 700 bases ≈
  −11 %, which the page's calculator confirms (+465 % → +404 %). His defence XP
  ≈ 0.4 × yours per raid.

## Noční preset "(9.12)": the same cut again past 2× (2026-12-09)

Big noční of this age sat 10-25 % under the line: all 21 points more than 10 %
low above X 10k were attacks whose attacker's XP before the attack was over twice
his prestiž (#31 from 3.12, #65 on 7.12; exact readings). Two rounds cross 2×
mid-round and drop at the crossing at the same size: #65→#134 7.12 0.92 → 0.81,
#31→#94 3.12 0.86 → 0.78. Fitted on the 30 attacks past 2× the extra step is
×0.865 (0.85-0.88 leaving out any attacker or round); past 1× (248 attacks)
0.87-0.875. The user's idea that it is one consistent step fits best: ×0.875 per
line crossed, and the rank penalty multiplying (not the lower of the two):
`strop(0.25 · valka_xp · NEUSPECH · ZTRATY · PPOMER · HPOS · mozek) ·
0.875^(pod_carou + pod_2_carou)`. On 536 trusted noční of this age: within 5 %
78.0 → 89.4 %, within 10 % 94.2 → 98.1 %, median |q−1| 2.66 → 2.11 %.
New variable pod_2_carou (attacks.js: XP before the attack > 2 × prestiž; 0
without a reading, so no attack is dropped). Still open: the 6 biggest openers
(X ≥ 14k, #31 and #65) sit ~10 % low (a lower noční cap?); týl and partisan keep
the old rule (too little data past the line). The noční list on the Útoky tab is
now one newer (9.12), one older (4.12) and the power one (pd^0.65), as the user
asked. Since 9.12 the round planner's noční XP uses it too (K.NOC.XP.step
0.875: × 0.875 past the line, the rank penalty multiplying; its 2× line is
not modelled); its týl and nálet keep the old rule.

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
