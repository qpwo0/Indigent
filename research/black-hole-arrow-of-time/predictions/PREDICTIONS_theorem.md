# What the theorem predicts. Written 26 December 2026, before applying it to real light
Theorem (two stages). Outer light w1(1+a(t)); inner light w2(1+a(t-T))(1+b(t)); a, b independent Gaussian noise. For any gap l:
  E[(L(t+l)-L(t))^3] = 6 w1 w2^2 [Rb(0)-Rb(l)] [Ra(T+l)-Ra(T-l)].
Consequence for two colours. Take light h (hot) and s (cool), each a mix of both stages, and form h - x s. Its third moment, as a function of x, is a cubic with one single root, where the outer stage cancels, and one DOUBLE root, where the inner stage cancels. The double root belongs to the stage that is carried and modulated further, the later one.
So the arrow alone tells which stage comes later. If matter moves inwards, the later stage is the hotter one: double root above single root.
Prediction: at a gap of 1/4 s, in NICER light (0.5-1 against 2-10 keV, each divided by its mean), the best two-stage fit has the double root ABOVE the single root in Cyg X-1 2022, GX 339-4, MAXI J1803-298 and MAXI J1820+070. Main test: all four together (sum of log-likelihood differences between 'hot is later' and 'cool is later'), p < 0.05 from block resampling. No lag is used.
Real discs have many stages, so the exact double root is only expected roughly. The method is first checked on simulated many-ring discs, inwards and outwards.

## Outcome, 26 December 2026: PASSED
Calibration on simulated 24-ring discs: inward called inward 15 of 16, outward called outward 16 of 16.
Difference in misfit (positive = hot is later): Cyg X-1 2022 +41.3, GX 339-4 +0.1, MAXI J1803-298 +1.2, MAXI J1820+070 +5.7. Sum +48.2; none of 300 resamplings below zero.
Without Cyg X-1: 0.3% of resamplings below zero. Cyg X-1 without its two dip-affected recordings: +136, 100%.
By itself GX 339-4 (69%) and MAXI J1803-298 (84%) do not decide.
Other gaps, not planned: at 1/8 s all four favour hot-later (93 to 100%); at 1/2 and 1 s GX 339-4 does not decide.
