# Two new approaches from the clock. Written 27 December 2026, before they were run
Same recordings as before, so this tests the METHODS, not nature again. New objects come afterwards.
## A. Beat by beat
Light filtered between 0.5 and 3 times the beat (equal forwards and backwards). Each positive half-wave of the narrow band (0.5 to 1.5 times the beat) gives one peak, each negative one a trough. For every peak: rise = time from the trough before, fall = time to the trough after. Score = (rise - fall)/(rise + fall). Reversing the film reverses the sign exactly.
A1. In objects whose arrow is beyond 3 sigma by recordings, rise is longer than fall in at least 80%.
A2. It agrees in sign with the earlier measure in at least 80% of objects where both are beyond 3 sigma.
## B. The rule as recogniser, no training
Score of four minutes of light = mean asymmetry at 0.6-0.9 of the beat minus mean asymmetry within half a beat (gaps 0.1, 0.15, 0.2, 0.3, 0.4, 0.5 against 0.6, 0.7, 0.8, 0.9). Forwards if positive.
B1. More than half right in at least 80% of the 23 RXTE objects.
B2. Better on average than single-object teachers (52.6 to 53.1%).
## C. Errors that include the differences between recordings
Resampling whole recordings instead of windows.

## Outcome, 27 December 2026
A1 PASSED: 11 of 11 results beyond 3 sigma by recordings (10 different objects) have longer rises. A2 PASSED: 8 of 8 agree. All 23 RXTE objects: rise longer in 19 (p 0.0013).
The effect is small in most objects: rises take 50.1 to 51.4% of the time. It is large in Swift J1727.8-1613 (58.0%), MAXI J1535-571 (54.8%) and MAXI J1803-298 (54.2%, one recording).
B1 PASSED: the rule reads more than half right in 19 of 23 objects (83%). B2 PASSED: mean 58.4%, against 53% for single-object teachers.
C: with recording-level errors the asymmetry within half a beat is beyond 3 sigma in 10 different objects, and it is negative in all 10. The earlier count (10 of 13) used errors that were too small. In noisy recordings the asymmetry divides by a spread near zero and explodes, so the bounded measures (rise share, rule) are used from now on.

## FROZEN TEST on 32 objects never used here (download_data_12.command), written before the download
Code recogniser/clock_methods.py, sha256 e3864cdc63887ac58c5dfc11f365068557ad4f00018ae577bf6e042a96e9cfc7. Same cuts: flicker 10% or more, at least 4 usable recordings, bursts removed.
N1 (main). Rises last longer than falls in more than half of the objects: sign test p < 0.05.
N2. The rule reads more than half right in more than half of the objects: sign test p < 0.05.
N3. Among objects beyond 3 sigma by recordings in rise share, at least 80% have longer rises.
Proven for these data only if N1 AND N2 pass. If fewer than 10 objects are usable, the result is 'undecided'.
Some fields contain a second source nearby (1E 1740.7-2942, XTE J1748-288, GRS 1739-278); reported, not removed.

## Outcome of the frozen test, 27 December 2026 (download 12 complete, 1017 recordings, opened once)
10 objects usable (the minimum): 1E 1740.7-2942, 4U 1323-62, 4U 1630-47, 4U 1702-429, 4U 1915-05, EXO 1745-248, KS 1731-260, MAXI J1836-194, SAX J1711.6-3808, XTE J1652-453.
N1 FAILED: rises longer in 7 of 10 (p 0.17). N2 FAILED: rule more than half right in 5 of 10 (p 0.62), mean 57%. N3: no object beyond 3 sigma, so nothing to count.
Therefore: the clock rule is NOT confirmed on new objects.
Sensitivity, worked out afterwards: had the new objects behaved like the 23 old ones, N1 would have passed with a chance of only 34% and N2 with 46%. The test was too weak with 10 usable objects. This should have been worked out before the download. A failure says little against the effect, and nothing for it.
