# Is the film running backwards?

A recogniser learned forwards from backwards on ONE object's flickering light, then judged objects it had never seen. 50% is guessing.

## What held up (corrected for all 24 tests, groups of 8 neighbouring stretches as the unit)
- Learned on the black hole Cyg X-1: GX 339-4 57.6%, neutron star 1E 1724-3045 54.5%, white dwarf KIC 8751494 76.3%.
- Learned on the neutron star 1E 1724-3045: Cyg X-1 55.6%, GX 339-4 51.6%, GRS 1915+105 61.5%, neutron star GS 1826-238 60.6%, KIC 8751494 69.9%, SLX 1735-269 53.1% (small, not expected).
- KIC 8751494 was judged with steps of 118 s in place of 1/8 s, about 940 times slower, after removing its orbital cycle. Reversing its data reverses the verdict.
- MV Lyr runs the other way for both recognisers (39.8% and 33.7%).
- A made-up reversible signal gives 50.5% and 49.1%.

## What did not hold up, or is weak
- After correction these are not significant: Cyg X-1 to GRS 1915+105 and to GS 1826-238, and XTE J1118+480 both ways (p 0.058).
- V1504 Cyg has too few unbroken stretches to judge.
- NICER data give a weak and mixed answer. Cyg X-1 in 2019 looked reversed to the neutron-star recogniser (43.1%, p 0.02 before correction).
- Earthquake idea: no general before/after difference around big flares. Only GRS 1915+105 differs, with less flicker before (ratio 0.92), the opposite of the prediction.

## Own clocks
- Scaling time to each object's flip time, measured on half the recordings and judged on the other half, raised mean strength from 0.153 to 0.235 (23 of 30 pairs better).
- With all data, the right clocks score 0.230. Clocks swapped at random average 0.106; 1.25% of the 720 arrangements do as well.
- Most of this comes from GX 339-4, the slowest. Without it: 0.196 against 0.177-0.188 with one common clock. So this is a lead, not a law.
- Pairs with closer flip times recognise each other better (r 0.68, p 0.022); being the same type of object does not matter detectably (r 0.16, p 0.27). Six objects only.

## Predictions
Predictions 7-9 were written after the first round of results. The step of 118 s for KIC 8751494 was fixed before judging; steps of 59, 177 and 236 s give the same direction with the Cyg X-1 recogniser, but the neutron-star recogniser falls to chance at 236 s (52.4%).
The orbit removal and the looser gap rule were added after KIC 8751494 first gave too few stretches.

## Independent check
indigent/which_way_time.ind repeats the judgement in Indigent: 72 runs, 72 equal verdicts, differences at rounding level.

Files: results/backwards_film.csv, results/backwards_film.png, results/indigent_check_round4.csv

## NICER, a second telescope (26 December 2026), 2-10 keV
Recognisers trained on RXTE data only. 50% is guessing.

| object | stretches | learned on Cyg X-1 (RXTE) | learned on neutron star 1E 1724-3045 |
|---|---|---|---|
| CygX-1 | 1938 | 56.0% | 61.9% |
| GX339-4 | 203 | 69.5% | 64.0% |
| MAXIJ1803-298 | 105 | 65.7% | 64.8% |
| MAXIJ1820+070 | 513 | 63.5% | 62.2% |

All eight pass after correction for eight tests. The 0.5-10 keV band gives the same picture.
Cyg X-1 here is the 2022 data, 26 years after the training data. The short 2019 recording that looked reversed to the neutron-star recogniser remains unexplained; four longer 2022 recordings all read forwards.
MAXI J1820+070 is carried by its last two recordings (May 2018); the first three are not significant by themselves.
Four MAXI J1820+070 recordings were cut at 1.2 GB on purpose, and one Cyg X-1 recording holds 84% of its photons.
Indigent repeated 96 of these judgements with the same verdicts (results/indigent_check_round5.csv).

## The two odd recordings
- Cyg X-1, 2019: the reversal is real, not noise. S at 1/4 s is +0.066 [0.037, 0.093] in the 1-2 keV and hotter light, positive in all three thirds; no 2022 stretch of the same length scores as low (0 of 6000 random picks). Its hue is about 115 degrees against 72-85 in 2022, so it was in a different state. The cause is not known; dips from the companion's wind were not checked.
- MAXI J1820+070: the first three recordings (hue about 6) have a weak arrow, S -0.085 [-0.143, -0.031], too weak for single stretches (52%). The last two (hue about 116) have a strong one, S -0.36, 86% right.
- The two objects have the same hue but opposite arrows, so this state angle alone does not set the direction.
