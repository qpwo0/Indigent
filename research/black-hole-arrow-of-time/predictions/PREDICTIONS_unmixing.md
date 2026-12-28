# Unmixing the colours. Written 27 December 2026, before any judge saw the real curves
Open point: in the five objects where arrow and delay agree, flares whose hot light comes later could also fit.
Idea (proven for two zones in lean/FallingMatter.lean: same_curve, cancel_outer, cancel_inner): cool and hot light are two mixtures of the same places. Subtract the right amount of one colour and one place cancels; the arrow then vanishes at every gap at once. Every mixture has the same arrow curve, only its size differs. A flare with its own shape has no such mixture in general.
On models without noise (hot later only), smallest arrow of any mixture divided by the arrow of the plain sum, medians: flows (2 to 6 zones) 0.11; flares: width 0.21, delay 0.65, both 0.35.
Judge: for each object a recogniser trained on simulated flows and three kinds of flares (1 to 4 durations at once), all with hot light later, with that object's own noise added. It sees only the SHAPES of the four mixture curves and the delay curve, and the relative strength of flicker in the two colours. Its beat is blurred by 12%.
Trust test first: held-out simulations, and separate made-up light curves with photons sent through the same reading steps as the real data. An answer counts as sure beyond 20 to 1. A judge is used only if at least 95% of its sure answers are right.
PREDICTION U1: at least three of the five objects (GX 339-4, Cygnus X-1, MAXI J1820+070, MAXI J1348-630, MAXI J1803-298) are sure 'flow' and none is sure 'flare'. FAIL: any sure 'flare'. Otherwise undecided.
Also required for an answer to count: the real curve must lie as close to the simulated ones of its class as 99% of the simulations do (otherwise 'neither').

## Correction before the real curves were judged, 27 December 2026
The first judges were right in 99.9% of sure answers on held-out simulations. Too good: the simulated flares had equal flicker strength in both colours and flows never do, so the judge could use that alone. They were discarded unread. New rivals: 1 to 5 durations at once, each with its own shape, width change, delay and colour strength; steady light in different amounts is added to flows and flares alike. All else as above.
Trust test of the new judges, on simulations they never saw: sure 'flow' for 89 to 96% of flows and at most 0.8% of the tough flares; sure 'flare' for 87 to 94% of tough flares and 0.1% of flows. Frozen before opening: recogniser/unmixing_judges_frozen.joblib, sha256 1d5d470035c45108c21b540460d4cbd077ec13fb88c1970cfbfaf58f421fb71f

## Outcome, 27 December 2026: U1 PASSED (3 of 5 sure 'flow', none 'flare')
Chance of flow: MAXI J1820+070 0.999, MAXI J1348-630 0.976, GX 339-4 0.968 (sure); MAXI J1803-298 0.923, Cygnus X-1 0.910 (leaning, not sure). All five lie within the range of the simulations.
## Attempts to break it, made afterwards
- Four flare shapes the judges never saw (sawtooth, lopsided bell, long tails, ripples): called sure 'flow' in 2 to 4% when they pass the same selection as the real objects (agreement score above 0.35). Known flares: 0.3 to 0.9%.
- Selected unseen flares that score as high as the real object: MAXI J1820+070 0.04%, GX 339-4 1.8%, MAXI J1348-630 2.2%, Cygnus X-1 4.5%, MAXI J1803-298 4.9%.
- A second kind of judge: 0.99, 0.86, 0.93 for the three sure ones, 0.67 for Cygnus X-1, 0.85 for MAXI J1803-298. Colour strength hidden: 0.998, 0.987, 0.999, 0.932, 0.867.
## Limits
- The cancelling itself is not seen cleanly. The smallest arrow of any mixture is 0.22 (MAXI J1820+070) to 0.83 of the plain one. The verdict rests on the whole pattern of curves.
- Flares are excluded only in the kinds simulated: eight families, each repeated at random in one place and multiplying the light.
- One set of recordings, looked at before for other questions. New objects would be the real confirmation.
