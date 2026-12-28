# Many zones, exact formula, real light. Written 26 December 2026 before the fit was run
Method: a 12-zone flow whose zones multiply lognormal flicker. Its second and third moments of brightness changes are computed exactly, in two colours (0.5-1 and 2-10 keV), at gaps 1/8, 1/4, 1/2 and 1 s, including the 1/8 s binning. Six free numbers. The same flow is fitted twice: matter moving from slow flicker to fast (inwards) and from fast to slow (outwards). Travel time between neighbours (2/3) dln f / f times one free factor. No time lag between colours is used. 10% model error is added to every number.
Calibration first: 12 simulated 24-ring discs moving inwards and 12 outwards.
Prediction 1 (not blind: these four objects were already used in the two-stage test): inwards fits better in the four together, and in GX 339-4 and MAXI J1803-298 taken one by one.
Prediction 2 (blind, for recordings not yet downloaded): same frozen method, inwards fits better for the sum of new recordings of GX 339-4 and MAXI J1803-298, and in at least two thirds of black holes not used before. If not, the two-colour claim is withdrawn.

## Outcome of calibration and prediction 1, 26 December 2026: FAILED as a whole
Calibration: inward discs called inward 12 of 12, outward called outward 11 of 12.
Outward minus inward misfit (positive = inwards), 28 numbers, 6 free; 95% of 60 resamplings:
- GX 339-4: +54.3 (34.8 to 79.2). Inward misfit 23.9, a good fit. Passed.
- Cygnus X-1: +25.2 (19.5 to 31.8). Inward misfit 80, a poor fit. All four recordings one by one say inwards.
- MAXI J1820+070: -2.2 (-24.9 to 15.4). Undecided. One by one, four of five recordings say inwards.
- MAXI J1803-298: -62.5 (-98.3 to -18.7). Says OUTWARDS. Both fits poor (128.6 and 66.1). Failed. The two-stage test had leaned the other way (+1.2).
- All four: +14.7, above zero in 77% of resamplings. Not enough.
Looked for a cause after the fact: MAXI J1803-298 has a rhythm at 0.30 Hz, 1.8 times its surroundings, but GX 339-4 has one 2.0 times and fits well. So the rhythm does not explain it.
## Fixed for prediction 2, before any new recording is seen
Each recording is fitted alone (states differ) and the differences of one object are added. Recordings with fewer than 40 windows are left out. An object where the better fit has misfit above 60 is reported as 'model does not fit' and counts as not passed.

## Change of the download list, 26 December 2026, 16:15, before any analysis of the new recordings
Only their length and brightness were looked at. Swift J1727.8-1613 is so bright that 900 MB hold only about 40 windows, so its first recording is taken up to 1400 MB and the second is dropped. GX 339-4 and MAXI J1803-298: the 2 longest new recordings each, instead of up to 6 and 3. MAXI J1348-630: 2, as before. The pass marks do not change. If more recordings are already there, they are used too.

## Outcome of prediction 2 (blind), 26 December 2026: FAILED. The two-colour claim is WITHDRAWN, as fixed beforehand.
All 13 recordings of the first download list had arrived, so all were used; one was left out for being short.
- GX339-4_3133010121: 32 windows, left out
- GX339-4_3133010122: 40 windows, -6.9 (-69.1 to 29.9), misfit in 26.3, out 19.4; pulse 1.5x; hot-light change over 1 s 45%
- GX339-4_3558011103: 84 windows, +12.7 (-2.7 to 31.2), misfit in 20.8, out 33.6; pulse 1.5x; hot-light change over 1 s 42%
- GX339-4_3558011201: 101 windows, +18.3 (-0.8 to 38.8), misfit in 14.6, out 32.9; pulse 1.4x; hot-light change over 1 s 42%
- GX339-4_3558011301: 100 windows, +26.6 (17.7 to 43.4), misfit in 37.5, out 64.1; pulse 1.3x; hot-light change over 1 s 43%
- GX339-4_3558011303: 132 windows, +16.9 (-3.4 to 33.0), misfit in 26.3, out 43.2; pulse 1.5x; hot-light change over 1 s 41%
- MAXIJ1348-630_1200530103: 100 windows, +38.8 (21.4 to 69.2), misfit in 13.5, out 52.4; pulse 1.6x; hot-light change over 1 s 42%
- MAXIJ1348-630_1200530104: 79 windows, +28.0 (6.2 to 47.4), misfit in 16.1, out 44.1; pulse 1.8x; hot-light change over 1 s 41%
- MAXIJ1803-298_4202130106: 230 windows, +1.8 (-2.0 to 10.0), misfit in 28.3, out 30.2; pulse 1.1x; hot-light change over 1 s 4%
- MAXIJ1803-298_4202130107: 143 windows, +2.2 (-3.0 to 12.7), misfit in 25.0, out 27.2; pulse 1.1x; hot-light change over 1 s 4%
- MAXIJ1803-298_4202130110: 225 windows, -10.4 (-16.7 to -4.6), misfit in 31.4, out 21.1; pulse 1.1x; hot-light change over 1 s 9%
- SwiftJ1727_6203980106: 41 windows, -22.5 (-56.9 to 20.9), misfit in 377.5, out 355.0; pulse 8.9x; hot-light change over 1 s 23%
- SwiftJ1727_6203980120: 98 windows, -68.6 (-86.4 to -49.0), misfit in 392.8, out 324.2; pulse 7.0x; hot-light change over 1 s 18%
Sums: GX 339-4 +67.7 (-8.0 to 120.6). MAXI J1348-630 +66.8 (42.6 to 100.8). MAXI J1803-298 -6.4 (-16.2 to 4.6). Swift J1727.8-1613 -91.1 (-119.2 to -43.9), model does not fit.
Mark 1 (GX 339-4 and MAXI J1803-298 together): +61.3, met, but only because of GX 339-4; MAXI J1803-298 alone does not meet it.
Mark 2 (two thirds of the unused black holes): 1 of 2, NOT met.
What was seen afterwards, not proof: Swift J1727.8-1613 has a pulse 7 to 9 times its surroundings (all others at most 2.2), which the model does not contain. The three new MAXI J1803-298 recordings show no measurable arrow. In the other 7 new recordings the arrow points to slow rise and fast fall at every gap (28 of 28 values).
The proof is about the model and is not touched by this.
A fair next test would fix beforehand: use only recordings with a pulse below 3 times its surroundings and enough flicker, on black holes not used here.

## Added 26 December 2026: the short recording, and a flaw found in the method
GX 339-4 3133010121 (32 windows) joined to 3133010122 from the next day (40): 72 windows, -0.6 (-18.3 to 17.0). Undecided. The verdict does not change.
Simulated at the brightness of fainter objects with the settings found in GX 339-4 and MAXI J1348-630: true inward flows give +0.8 to +88 in 54 of 56 cases; true outward flows give only -8 to +1 and are called inward in 12 of 56. So a value above about +8 is strong evidence, a value near zero says nothing, and values such as -60 or -90 are produced by neither direction and mean that the model is wrong.
