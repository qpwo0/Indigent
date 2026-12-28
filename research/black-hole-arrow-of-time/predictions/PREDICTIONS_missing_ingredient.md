# What is missing in the flow for MAXI J1820+070? Written 27 December 2026, before any candidate was tried
Separate from the frozen match (downloads 13 to 15), which is not touched.
Diagnosis on the four old recordings: halves of a recording agree (mean square 0.4 to 1.7), so the noise is not underestimated. The delay curve is fitted well (0.1 to 0.6 per number). The misfit sits in the arrow, most of all in hot light: measured down to -1.8 and -2.1, the model gives -0.1 to -1.1.
Candidates, each added alone to the 16-setting flow:
 A echo: part of the cool light is hot light returning later (2 settings). Known for this object from papers.
 B response: each colour reacts more or less steeply to the flow (2 settings).
 C extra fixed delay of the hot light in one place (1 setting).
 D two beats: slow and fast flicker have their own sharpness (1 setting).
 E travelling flares: the disturbances themselves have a lopsided shape and also travel (a hybrid, tried if A to D fail).
DEVELOPMENT data: old recordings _130, _142, _156. A candidate is kept if it lowers the summed misfit by more than 60 (three recordings) AND predicts the triple products better than the plain flow.
CONFIRMATION data, fresh to everything: MAXI J1820+070 recordings of download 15 that had not arrived at 22:45 on 27 December (_141 and later). The kept model must there beat the plain flow in fit and in prediction in at least three quarters of the usable recordings.

## Outcome of A to D (development data; sums over three recordings), 27 December 2026
Plain flow: fit 371. A echo 371. C fixed delay 423 (search not fully settled). B response 309 but predicts worse. D two beats 314 but predicts worse. NONE KEPT by the rule.
Papers (not read in full): Kawamura et al. 2023 found their own travel model fails for this object at higher energies and let the spectrum pivot; candidate B is a simple form of that.
## E travelling flares, details fixed before its run
Four kinds of events, smooth laws, 19 settings (same as the flare family): each event has its own rise, fall, rate and size, enters one zone and travels inwards, multiplying the light there. Many symmetric events = the old flow; no travel = flares in one place. Same rule for keeping it.

## Outcome of E, 27 December 2026
Travelling flares: fit 293 against 371, but predict worse (858, 669, 1069 against 135, 356, 720). NOT KEPT. No candidate predicts well in this object, so the test itself was checked: long made-up light through the same reading steps is off by 7 to 37 in the fit numbers and 3 to 20 in the prediction numbers (one odd case 199/217), far less than the misses. The misses are real.
## Seen without any model (after the fact)
Skewness of the hot light divided by that of a multiplying (lognormal) light of the same strength rises with the beat in MAXI J1820+070, from 0.8 at 0.14 per second to 1.4 at 1.1 per second. The cool light changes less.
## F response AND two beats together (3 extra settings), same rule
## G Prediction for fresh recordings (MAXI J1820+070 in download 15, _141 and later, none read yet), 60 windows or more
 G1 the hot excess (skewness over lognormal, at a tenth of the beat) rises with the beat: rank correlation positive over the fresh recordings, p < 0.05, at least 6 of them.
 G2 the hot excess is above the cool excess in at least three quarters of the fresh recordings with a beat above 0.4 per second.

## Outcome of F: not kept. Fit about 309; predicts 130, 1039, 507 against the plain 135, 356, 720: better in two, much worse in one.
## H Steady light, written before it was measured
If the hot light is a steady part c plus multiplying light, then (to first order) the skewness excess and the slope of flicker strength against brightness (log-log) are both 1/(1-c). PREDICTION: over the 29 long recordings of all objects the two numbers of the hot light rise together (rank correlation > 0, p < 0.05), and their median difference is below 0.15. If only the first holds, 'overreaction' in another form is meant. Development data, so at most 'supported'.

## Outcome of H: HALF. Rank correlation +0.67, p 0.00006 (29 recordings): passed. Median difference 0.24, limit 0.15: FAILED as written.
Control on made-up light: the skewness measure is right (0.98, 1.23, 1.52 for 1.00, 1.25, 1.54), the slope measure reads about 1.36 times too high (1.36, 1.70, 2.11). Divided by that, the real slopes lie somewhat BELOW the excess, so a steady part can explain some of it, not clearly all. Not re-tested on the same data.
## Where it stands
Not found: a single named ingredient that both fits and predicts. Excluded as the missing piece here: noise underestimated, reading steps, echo, fixed delay, lopsided travelling flares, and in these forms response and two beats.
Found (after the fact): the hot light is burstier than multiplying light of the same strength, in MAXI J1820+070 more so the faster the beat (rank correlation 0.90, p 0.0001, 11 recordings). G1 and G2 test this on the fresh recordings of download 15.

# Round 2: is the idea wrong or only the simplification? Written 27 December 2026, before it was run
Same three development recordings (this is the seventh and eighth model tried on them).
I  FREE flow: 5 zones, every zone with its own speed, strength, travel time and share in each colour; no smooth laws. 27 settings.
J  FREE flow with OPPOSING response: as I, but a zone may also LOWER a colour (negative share), a simple form of 'more supply cools the hot region, so hot light first falls'.
Reading: if I fits (misfit below 100 in each recording), the smooth laws were at fault. If I fails and J fits, an opposing response is what is missing. If both fail, multiplying travel driven by even noise is excluded in this form.
A model is kept only if it also predicts the triple products better than the plain flow (135, 356, 720).

K  Drop-triggered average (borrowed from neuroscience: spike-triggered analysis, for instance Schwartz, Chichilnisky and Simoncelli 2002, abstract only). Line up the sharpest 3% of drops of the HOT light over 0.3 beat, average both colours around them. Mirror control: the sharpest rises with time turned round. Second control: made-up light of the plain best flow with the same photon counts.
 If the supply runs out, the cool light is already falling before the hot drop (its fall is earlier). If the hot region is cooled by extra supply, the cool light is above its mean, relative to the made-up light, at the drop. Exploration, no pass or fail.

## Outcome of I, J (16 of 24 searches in) and K, 27 December 2026
I free flow: best fits 71, 140, 93: fails in _142. J opposing response: 65, 34, 72: fits all three, but predicts far worse than the plain flow. NOT KEPT.
K drop-triggered average, hot light in per cent of the mean, 0.6 and 0.3 beat before and 0.6 beat after the sharpest drops / the mirrored rises: _142 +8.0 +20.1 -13.7 / +3.6 +6.5 -4.3; _156 +8.1 +17.5 -10.7 / +1.1 +8.3 -3.5; _130 +10.6 +15.9 -14.1 / +0.1 +6.8 -6.2. Plain model before the drop: -2.0 -0.8; +0.7 +7.2; -1.5 -0.6. So light builds up before a drop and is low after it, in both colours. Nearly absent in Cygnus X-1.
## L Buckets: matter is conserved (written before its run)
Chain of 4 zones. Each holds matter M. Outflow = M x exp(noise) / time. Outflow of one zone feeds the next. Light = weighted sum of outflows. Compare with the same chain where the store never changes (the old idea), same noise.
Question: does conservation make the arrow of the hot light stronger for the same flicker strength, and does it give the build-up before and the low after? PREDICTION: yes to all three, for the median over random settings.

Final I/J fits: free 55, 140, 79; opposing 65, 34, 72.
## Outcome of L, 27 December 2026: prediction FAILED. 86 random chains: buckets give the arrow the WRONG way (median +0.13, 80% between +0.01 and +0.21), with cool light first (+0.13). The build-up before a drop is not produced. Seen afterwards: a reversed arrow with cool light first is what Cygnus X-1 does at a slow beat.
## M Light shows the matter PRESENT, not the matter flowing out (written before its run)
Same chain with conservation, but light = amount held in each zone (divided by its time). A burst of outflow then empties the zone and the light drops. PREDICTION: arrow negative in at least 80% of random chains, cool light first in at least 80%, more light before a drop than before a mirrored rise. Also reported: mixtures, light = present^(1-b) x outflow^b.

## Outcome of M, 27 December 2026: PASSED all three. 43 random chains, light = matter present: arrow negative in 98%, cool first in 100%, build-up before a drop 0.36 against 0.26 (mirror) at 0.3 beat. Arrow per strength -0.8 (80% between -1.6 and -0.2); real _142 and _156: -2.0, so the size is not reached by typical settings. Half present, half flow: arrow about zero. Flow only (L): reversed.
IDEA: one dial, what the light shows (present or flowing out), sets the arrow; cool light leads either way.
## N Reservoir flow against real recordings, written before its run
4 zones with conservation, 14 settings (plain flow 16): slowest noise time, ratio between zones, emptying time and its slope, 4 noise strengths, 3 for brightness, one present/flow dial for each colour, steady light. Fitted by simulation (about 20,000 beats a try, same 16 s windows), one search each (about 2,000 tries; the plain flow had more).
Recordings: _130, _142, _156 of MAXI J1820+070 and CygX-1_5100320107 (reversed arrow).
KEPT if, summed over _130, _142, _156, it fits better than the plain flow by more than 60 (371) AND predicts better (sum 1211). For Cygnus X-1: the fitted arrow must have the right (positive) sign, which the plain flow failed. Extra: is the hot dial nearer 'present' in MAXI J1820+070 than in Cygnus X-1?

## Outcome of N, 27 December 2026 (about 7,000 tries each, search nearly settled)
MAXI J1820+070: fit 88, 157, 138 = 383 (plain 371, 311 or less was needed); predicts 853, 462, 668 = 1983 (plain 1211). NOT KEPT. It does bring the hot arrow about half way: -0.70 against -1.37 measured in _142, -0.73 against -1.69 in _156, -0.31 against -0.69 in _130.
Cygnus X-1 _107: PASSED. Arrow +0.16 against +0.22 measured; the plain flow gave -0.03. Fit 37 against 51, with two settings fewer. It does not predict the triple products better (73; plain 53, nothing 55). One recording.
Hot dial (0 = present, 1 = flowing out): 0.53, 0.52, 0.34 in MAXI J1820+070, 0.69 in Cygnus X-1: order as expected, difference small.
Models tried on this question so far: nine fitted (A to F, I, J, N) and two simulated (L, M). Everything here is development data.

## Outcome of G, 28 December 2026: G1 PASSED: rank correlation 0.85 over eight fresh recordings, one-sided p 0.004. G2 cannot decide: only one fresh recording has a beat above 0.4 (hot above cool there; over all eight 7 of 8). CONFIRMED for MAXI J1820+070: its hot light gets burstier than multiplying light as the beat gets faster.
