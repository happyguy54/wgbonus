# What to build next (from the 8.–9. 12. 2026 talks)

We pick one item at a time, decide it, build it, test it, and tick it off here.

## Done in these talks (for reference)

| Commit | What |
|---|---|
| a958b63 | Nálet laws refitted: your losses = 0.098 × sent × his bonus ÷ yours; his jets lost = min(16 %, 4.85 % of the send) |
| 09e4c97 | His Protiletecká obrana: bunkers count whole, your jet losses ×1.2, bases destroyed ×0.8 |
| f0c472c | His Vlastenec: your losses +2 % per level in every attack type |
| 5f48e23 | Noční preset (9.12): ×0.875 per prestiž line crossed (past 1× and past 2×); noční list trimmed to one newer, one older and the power preset |
| 8c939be | Readiness follows the share of your whole army (no raising of the drop); the round planner's noční XP ×0.875 |
| c97862e | Readiness regain +3 per turn at 60–69 % (seen 68 → 71 %) |
| cf3f609 | The target's state from the first nálet of a round, without a spy report |
| (this commit) | Readiness: real drop at the attack (default 5 per 10 %), the attack's 2 turns regain by band; the nálet planner plays the cost turns before the next raid, as the round planner |

## To build or decide

Effort: S = under an hour, M = a few hours, L = most of a day (mostly test re-pinning).

| # | Item | Why | Needs first | Effort |
|---|---|---|---|---|
| 1 | **Load the next raid too.** The first-raid box also applies raid 2, 3 … to the form state: subtract his losses, make his jets exact once a raid hits his 16 % cap. | During a round without a spy report, the plan stays in sync raid by raid. | Nothing | S |
| 2 | **Measure the drop from one reading.** A small helper: "sent X units of an army of Z, saw Y % after the attack's 2 turns" works back the real drop and fills the form. | The drop depends on your real army. 9.12: 80 % seen = 74 % + 3 + 3 after ~52 % → ~5. | Nothing | S |
| 3 | **Readiness drop that flattens at large shares.** (Half done 9.12: the planner now drops readiness at the attack, real drop ~5 per 10 %, and the attack's 2 turns regain passively by band.) Left: the flattening. | Half your army took 25–26 points, the whole army (dobyvačný) only 32; a straight line gives 50. Matters for big noční and all-in attacks. | One reading at about 75 % of your army: units sent, all units, readiness before and right after | M (+ re-pin L) |
| 4 | **Round numbers 5 % / 1 % / 0.1 or the fitted 4.85 % / 0.97 % / 0.098.** | 0.098 is within the uncertainty of his bonus; 4.85 % comes from a straight count. | A raid 1 at 100 % readiness with the exact send, below his caps (fewer than ~80k jets on ghost early) | S (+ re-pin M) |
| 5 | **Noční cap for the biggest attacks.** The 6 biggest noční openers (preset X ≥ 14k, #31 and #65) sit ~10 % low. | Possibly a lower soft cap for noční. | One noční round of yours at X 14–18k | S |
| 6 | **Týl at ~90 % without re-ready** as an option for easy týl (your habit), with the 0.99 drift then modelled as the readiness slide. | The planner now re-readies to 98 after every týl and keeps 0.99; it fits your #152 týl either way. | A týl run without re-ready, readiness noted before each týl | M |
| 7 | **The nálet planner can recommend more jets than you have.** It doesn't look at the round form's jets. | You said that's fine; you enter your jets in "Začít s". Maybe a one-line note only. | Your call | S |
| 8 | **"Jak se to počítá" tags:** his jets under the cap are still tagged "odhad", although they are exactly 5 × his bunker loss. | Text accuracy. | Nothing | S |
| 9 | **Nálet size that rises with his bonus** in one case with your round-form units (1.78× at +300 %, 1.86× at +325 %). | Should never rise as he gets stronger. | Check whether it is real or a smoothing artefact | S–M |
| 10 | **His tank losses in týl** grow like (100 / his readiness)^0.77 inside rounds, the planner uses ^1. | Small effect on týl kills late in a týl block. | Refit when týl matters again | S (+ re-pin M) |
| 11 | **Page load freezes ~4 s** in formula-ui.js init (Bonus tab), not from this work. | Every page load. | Look where the time goes | S–M |
| 12 | **Týl XP "in a row" variable** for the týl preset (×0.97 per back-to-back týl). | This age 57 → 79 % within 5 %, but it breaks ghost's last-age týl. | Only as an optional variable, if wanted | S |

## Only watching (no build until data)

- **#94's bases** fell 2.5 % per raid in maze's two rounds (full wins, spokojenost at the full rate); nothing in the help explains it.
- **Rank penalty × line cut for týl and partisan**: noční data say they multiply; týl/partisan have too few rounds past the line.
- **Past 3× XP/prestiž**: last age showed another step (~0.68 at 3–4×); nobody is past 3× now.

## Your inputs to keep current (not code)

- Round form: your real jets, mechs (~80k), tanks (~7k); "Vaše armáda celkem" = all units with soldiers and bunkers; drop = the REAL drop per 10 % of the army (since 9.12; ~5), not the value seen after the attack's 2 turns.
- Production: 1 476 jets and 2 068 mechs per turn (nálet form and round form).
- His readiness 100 when nobody attacked him this round (70 only after týl).
- Ghost's army experience 41.1 % on the Bonus tab, then "Načíst cíl z karty Bonus".
