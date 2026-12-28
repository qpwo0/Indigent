# Which rhythm sets the flip? Started 28 December 2026
Idea: the odd power 2.25 comes from using the mean frequency, which mixes slow and fast flicker. Measured against the right rhythm the law is simple: gap x rhythm = constant, power 1.
Candidates, all from the flicker spectrum of each recording (1/32 to 4 per second, noise removed): R1 peak of the flicker, R2 frequency below which 25% of the flicker lies, R3 50%, R4 75%, R5 the slower and R6 the faster of two humps fitted together, R7 their crossing point (geometric mean).
A candidate is right if (i) its best power is within 0.8 to 1.25 and (ii) it aligns at least as well as the mean frequency.
Exploring: the 156 RXTE recordings of Cygnus X-1 (all opened by now). TEST: other objects and the other telescope, rule to be written before.

## Exploring result on Cygnus X-1 (156 recordings, fixed seconds 1625)
Best power and misfit: mean frequency 2.1, 1218; R1 1.1, 1484; R2 1.3, 1215; R3 1.5, 1264; R4 2.5, 1228; R5 slower hump 1.2 (90% 1.1 to 1.3), 1218; R6 1.3, 1418; R7 1.4, 1356. Only R5 meets both conditions. R2, the frequency below which a quarter of the flicker lies, is close (1.3) and measures nearly the same thing. A power of exactly 1 is outside the range.
## TEST, written before it was run: every other object with RXTE recordings here (downloads 1 to 12) and at least 8 usable ones. None of them was used for the sliding law.
Each object gets its own curve (5 knots); the power is NOT fitted: 1.2 with R5, 2.1 with the mean frequency, 0 for fixed seconds. Same number of settings.
Z1 (main) R5 with 1.2 misfits less than fixed seconds in more than half of the objects, sign test p < 0.05, and in the sum by more than 5% of the misfit above noise.
Z2 with one common power fitted to all these objects, R5 lies between 0.8 and 1.6.
Z3 (is R5 better than the mean frequency?) R5 at 1.2 beats the mean frequency at 2.1 in the sum.

## Outcome, 28 December 2026: Z1 FAILED (18 of 29, p 0.13; sums: fixed seconds 26552, R5 27143). Z2 FAILED (common power 0). Z3 FAILED (mean frequency 25286).
The slow hump is NOT a general clock in this form. Seen afterwards: the total is ruled by objects with a loud steady beat (H1743-322, MAXI J1659-152, XTE J1550-564, GRS 1915+105) and by the SIZE of the arrow, which changes between recordings.
## Second look, same data, so exploring only: each recording gets its own size (not negative), only the position of the pattern is scored.

Exploring result with free sizes: median power against the mean frequency 2.0, against R2 (slow quarter) 1.0, over 18 objects. Power 1.4 in Cygnus X-1.
## TEST, written before it was run. Clock R2, power fixed at exactly 1, free sizes, own curve for each object.
V1 Chance: over the 17 objects (without Cygnus X-1) R2 with power 1 beats fixed seconds in more than half (sign test p < 0.05), and its summed relative gain beats 99% of shuffles of R2 within each object. (Data already looked at.)
V2 Other telescope: NICER recordings of GX 339-4 (7) and MAXI J1820+070 (11), and MAXI J1348-630 (3): R2 with power 1 beats fixed seconds in each. (These recordings were seen with the mean frequency, never with R2.)
V3 Fresh: the same for the unread MAXI J1820+070 recordings of download 15, together with the 11 old ones, once it has finished.
V4 Size: within an object the size of the arrow rises with flicker strength (median rank correlation above 0) in more than half of the objects, sign test p < 0.05.

## Outcome, 28 December 2026
V1 PASSED: 15 of 17 objects (p 0.001), summed gain 2.22; 300 shuffles all far worse (best -1.27). Data looked at before, so 'supported'. The mean frequency squared does as well (15 of 17, 2.53), the beat worse (13, 0.99).
V2 PASSED in 3 of 3: GX 339-4 39 against 85, MAXI J1820+070 177 against 290, MAXI J1348-630 4 against 12. But the best power there is 2.2, 1.6, 1.2, not exactly 1.
V4 FAILED: size of the arrow against flicker strength positive in 10 of 18 objects (p 0.41). The strength effect of Cygnus X-1 is not general. Limit 1 stays open.
Why 2.25: in Cygnus X-1 the slow quarter itself goes as (mean frequency)^1.7 (median 1.6 in the others). So a law near 1 to 1.4 against the slow quarter looks like 2 to 2.4 against the mean.
Correction: 'only Cygnus X-1 reverses' is WRONG. Aligned by the slow quarter, a fast fall at short gaps followed by a clear reversal (above 3 sigma) is also seen in Swift J1753.5-0127 (9.8), GS 1826-238 (7.1) and 1E 1724-3045 (4.6), with Aql X-1 close (fall 2.8, reversal 5.7). Three of these are neutron stars, none is fed by the wind of a giant star. So neither the wind nor a black hole is needed. 29 objects looked at, seen afterwards.

## Outcome of V3, 28 December 2026: PASSED. Slow quarter with power 1 against fixed seconds: 11 old + 6 fresh long ones 156 against 311 (19 with all fresh: see below); the eight fresh ones alone 53 against 96, best power 1.2, the value an exact one-to-one match gives in these reading steps (1.15 to 1.2). CONFIRMED for MAXI J1820+070.
