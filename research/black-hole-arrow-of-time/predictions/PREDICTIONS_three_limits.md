# The three limits. Written 27 December 2026, before these computations
Same five objects and recordings as in PREDICTIONS_unmixing.md. No new data, so this can strengthen or weaken the reading but not confirm it afresh.
V1 Cancelling. The smallest arrow of any colour mixture was 0.22 to 0.83 of the plain one. PREDICTION: with each object's noise and steady light added, simulated flows give values like these (the real one inside the middle 95%) in all five.
V2 The best opponent. No list of flare kinds. A search (differential evolution, same number of trials for both) designs the best flare and the best flow for each object. Flares: up to three kinds of event at once, each with free duration, lopsidedness, sharpness, ripple, colour delay, colour width, colour strength, rate and size, all in one place and multiplying the light. Flows: four zones. Both with free steady light. Fit to the four mixture curves and the delay curve with the measured noise plus 3% for imperfections of the reading. PREDICTION: the flow fits better by more than 10 in chi square in at least three objects, and the flare by more than 10 in none. The number of free settings is reported; the flare has more.
V3 Inwards. If slow flicker is made far out and fast flicker deep in, slow flicker is delayed longer between cool and hot light. A delay made in one place by scattering is the same for all speeds. PREDICTION: hot later in all five, and the delay in seconds at 0.3 to 0.8 beat is larger than at 2 to 4 beats in all five, by more than 2 sigma in at least four. (That delays fall with speed in black holes is long known, for instance Miyamoto et al. 1988 and Nowak et al. 1999, from memory; it is checked here for these recordings.)

## Interim, while the race is still running (27 December 2026)
V1: inside the middle 95% in all five, but at the 92nd to 97th percentile in four of five. The cancelling does not favour the flow in those four.
V3 PASSED: slow flicker is delayed far longer than fast flicker in all five (7.8 to 16 sigma).
V2 is failing: with a deeper search a designed flare fits MAXI J1820+070 much better than the four-zone flow (41 against 150).
## V4 A fair decider, written before it was computed
The winners of the race are fixed and must PREDICT numbers they were never fitted to: triple products of the light at three different moments, mean of a(t) b(t+g1) c(t+g2) around the average, for all 8 colour choices and 8 pairs (g1, g2) in beats: (.1,.3) (.1,.5) (.3,.5) (.2,.6) (.4,.6) (.2,.8) (.6,.8) (.4,.9). No setting is changed. Misfit = chi square with the measured noise plus 3%.
For each object the best flow and the best flare are used, and as a check the average misfit of all their searches that ended within 30 of the best. PREDICTION: the flow predicts better by more than 10 in at least three of five, the flare in at most one. If the flare wins in three or more, the claim 'flow rather than flares' is withdrawn.

## Outcome of the race and of V4, 27 December 2026
V2 FAILED. Best fits (chi square, 87 numbers), flow / flare: GX 339-4 83/58, Cygnus X-1 83/90, MAXI J1820+070 150/41, MAXI J1348-630 65/48, MAXI J1803-298 83/99. A designed flare fits better by more than 10 in three objects, the flow in one.
V4 by its letter passed (flow predicts better in 4 of 5) but is NOT accepted: both models predict worse than zero. Suspected cause: cutting into 16 s windows removes slow flicker and shifts triple products.
## V5, written before it was computed
Check on made-up light with known answer which part of the triple products the reading leaves intact: the whole, or only the part that changes sign when the film runs backwards (T_abc(g1,g2) - T_cba(g2-g1,g2)). If only the latter is intact, repeat V4 with it, same winners, same rule: flow better by more than 10 in at least three of five, flare in at most one. The winner must also beat 'saying nothing', otherwise the object does not count.

## Outcome of V5, 27 December 2026: UNDECIDED (3 flow wins that count were needed, there are 2)
Reading check on made-up flows (GX 339-4 settings): whole triple products 60% off, film-direction part 18% off with 19% noise. So only the latter was used.
Misfit (64 numbers) flow / flare / saying nothing: GX 339-4 165/1076/258 flow; Cygnus X-1 238/334/562 flow; MAXI J1803-298 257/187/205 flare; MAXI J1820+070 555/863/487 and MAXI J1348-630 185/362/145 do not count (both worse than nothing).
Agreement of the flow's prediction with the measurement: 0.91 GX 339-4, 0.91 Cygnus X-1, 0.92 MAXI J1348-630, but -0.01 MAXI J1820+070 and 0.18 MAXI J1803-298.
## What follows
- The claim 'the flicker fits travel better than every kind of flare we tried' is WITHDRAWN. A designed flare (34 settings) fits better than a four-zone flow (18 settings) in three of five objects.
- 'Every possible flare' can never be excluded, by proof (lean/Inwards.lean, any_record_is_one_flare): any record is exactly one flare of that shape.
- GX 339-4 and Cygnus X-1: the flow, fitted to one set of numbers, predicts another set better than the designed flare. This is the best evidence for travel so far.
- MAXI J1820+070: the simple flow is wrong in detail.
- Inwards: slow flicker is delayed longest in all five, cool light first. With 'hotter means deeper' (standard disc theory, proven from its two formulas in Lean) a carried disturbance then moves inwards. It is conditional on the flicker being carried.
