# Four leads chased separately, then connected. Written 28 December 2026, before the computing
Download 15 stays closed.
## J XTE J1118+480 on recordings never used
Seen before in 31 recordings of 2000 (128 s windows): arrow +0.09 (4.2 sigma) at 3.25 s, +0.14 (4.6 sigma) at 6.5 s, negative below 1 s.
Data: every RXTE recording in NASA's list not on this disk (late 2000 and the separate outburst of January and February 2005). Same reading steps (rxl, 128 s windows, at least 5 windows, flicker above 8%). Expected strength if true: 3 to 4 sigma, so the test can fail.
PASS: over all usable new recordings the weighted mean arrow at 3.25 s and 6.5 s together is positive by 2 sigma or more, AND the mean arrow at 0.19, 0.44 and 0.79 s together is negative by 2 sigma or more. FAIL: either has the wrong sign or is below 1 sigma. Otherwise undecided. At least 10 usable recordings needed.
J2 The same for the 2005 outburst alone: positive sign at 3.25 and 6.5 s together.

## K Does the travel time explain why the match is not one-to-one? Written after seeing the colour delays, before joining them to the arrows
Recordings with two colours (NICER, downloads 1 to 14; five recordings of download 15 were read by accident and are left out). Travel time L of a recording = colour delay read at twice its slow quarter R2 (log interpolation).
K1 If the pattern were exactly one-to-one because everything stretches together, L would go as R2 to the power -1. Prediction: it does not; the power lies between -0.3 and -0.9 (known: delays go as frequency to about -0.7).
K2 (main) Clock = (1/R2) x (L x R2)^c, one c for all objects, size free per recording. If travel time is the missing piece, the best c is not zero and beats c = 0 by more than 95% of 200 shuffles of L within each object.
Objects need at least 5 recordings with an arrow above 3 sigma somewhere. Data looked at before: at best supported.

## Outcome of K, 28 December 2026: K1 PASSED (power -0.73 in MAXI J1820+070 and -0.84 in GX 339-4; Cygnus X-1 hardly varies). K2 FAILED: best c = -0.25, gain 1 of 164; shuffles never do worse. Travel time is not the missing piece. Misfits over 32 recordings: fixed seconds 379, slow quarter 164.
## K3 Does the reading itself bend the match? Written before it was run
Made-up light whose whole pattern is stretched exactly one-to-one (true power 1), read with the same steps (NICER: 16 s windows for R2 and 32 s for the arrow; RXTE: 128 s windows). The slow quarter cannot be read below 1/16 per second, so its range is squeezed. Prediction: the read power comes out above 1, at 1.3 or more in the median. If it stays within 0.9 to 1.1, the reading is not the cause.

## T Other kinds of travel, written before they were run (exam of 28 December: Cygnus X-1, seven NICER recordings, 87 numbers; pass = misfit below 174 and both bands within 2 sigma; exact formula, no made-up light)
Base: 8 zones, 16 settings. Added: T1 pivoting (3 more settings: the light of each colour is also raised or lowered at once by the slow outer supply, idea of seed photons against heating, Uttley and Malzac 2024, not read in full); T2 two-way travel (3 more: some flicker also travels outwards); T3 each zone answers with its own strength, which may be negative (2 more); T4 all of them (24 settings). Four searches each.
Prediction: T1 or T4 passes; T2 alone fails. Same data as before, so a pass is at best supported, and it must then predict numbers it was not fitted to.

## Outcome of J, 28 December 2026: PASSED. 59 files, 27 usable (378 windows). 3.25 and 6.5 s together +0.182 (5.9 sigma); 0.19 to 0.79 s together -0.020 (2.1 sigma, just inside the limit). J2 PASSED: 2005 alone +0.167 (4.4 sigma); its short gaps alone -0.012 (0.9 sigma, not shown).
Seen afterwards: the new recordings flicker faster (slow quarter 0.049 against 0.031 per second) and the reversal peaks earlier (3.25 s against 6.5 s).
## Outcome of K3: UNDECIDED, leaning no. True power 1 is read as 1.15 to 1.2 in the median (single sets 0.8 to 1.7). Reading bends the match a little, less than the 1.3 predicted.
## J3 Link between leads 1 and 2, written after seeing the curves, so at best supported: all 58 recordings of XTE J1118+480, one common curve, free size. Slow quarter with power 1 must misfit less than fixed seconds, and beat 95% of 300 shuffles of the slow quarter.

## Outcome of J3, 28 December 2026: PASSED. Fixed seconds 455, slow quarter with power 1: 420 (464 numbers); none of 300 shuffles as good; best power 1.2. That is what the reading steps return for an exact one-to-one match (1.15 to 1.2, K3).
## C Link between leads 1, 2 and 3, written before it was run: is the match simply one-to-one everywhere?
For every object with at least 8 usable recordings and a slow quarter that spans at least 1.5 times: best power with free sizes, and its scatter from resampling the recordings. One-to-one as read by these steps is 1.2 (K3). It is accepted if at least 90% of the objects lie within 2 sigma of 1.2 and the common mean does too.

## Outcome of C, 28 December 2026: FAILED by its rule (83% of the groups within 2 sigma of 1.2, 90% asked), passed for the mean (1.28 +- 0.14). 12 groups; the only two outside are both GRS 1915+105 (listed under two names), which has its own huge regular outbursts. Seen afterwards: one-to-one fits every object except that one.
Note: the first start of the travel searches (T) had the direction of time swapped in the new code; found by comparing with the old flow, stopped and deleted unread.

## A Release at a limit (avalanche), written before it was run. Idea: Mineshige, Ouchi and Nishimori 1994; Mineshige, Takeuchi and Nishimori 1994; Takeuchi, Mineshige and Negoro 1995 (not read in full)
A1 pure avalanche: 4 rings of up to 16 cells; a cell fills, lets go when it passes its limit, stops when nearly empty, and what it lets go lands on the next ring. 14 settings.
A2 emptying with a limit: the emptying model of 28 December, but the outflow grows as (store)^p, p from 1 (old model) to 12 (sudden limit). 15 settings.
Exam as before (misfit below 174, both bands within 2 sigma), judged ONLY on eight fresh lights of 1.5 million steps. New light in every search round. Two searches each. This is the third and fourth kind of store model on these data.
Prediction: A1 reverses strongly but misses the delays; A2 passes.

## Outcome of T, 28 December 2026: FAILED, 16 of 16 searches. Best: all extras together (24 settings) misfit 157, inside the limit, but only +0.019 at 1 to 2 s against +0.110 (3.1 sigma). Pivoting alone 204, two-way alone 215, own answers alone 234. My prediction (pivoting or all of them passes) failed. The four 'all' searches ended at 157 to 236, so they had not settled: T5 repeats 'all' with three times as many tries, same rule, last travel run.

## A2 from a random start was stopped at round 31 of 44 (misfit 606, far worse than the old emptying model that it contains, so the search had not settled; not a verdict).
## H The leads connected, written before it was run
One model: emptying store, outflow growing as store^p (limit, p 1 to 12), and light of each colour also answering at once to the slow outer supply (pivoting, two settings, -1.5 to 1.5). 17 settings; contains the old emptying model and A2. Starts from the last 32 emptying fits, with p near 1 and pivoting near 0, spread at random. Two searches of 34 rounds, 1.5 million steps, new light every round. Judged only on eight fresh lights, same rule. Prediction: passes. If it does, the settings are fixed and it must predict the numbers of single recordings and of other objects before it counts for more than a fit.
H: first start spread too widely (misfits in the thousands), stopped after two rounds, no fresh-light result looked at. Restarted with half of the starts equal to the old fits and the others close to them; 60 rounds, the first 36 with 0.6 million steps.

## Outcome of A1, 28 December 2026: FAILED clearly. Median misfit on fresh light 914 (limit 174); 0.125 to 0.5 s +0.018, 1 to 2 s +0.008. One search only.
## E Harder exam, written before any of it was computed: numbers nobody was fitted to
Triple products of light at three different moments, film-direction part only (forwards minus backwards), eight colour combinations, ten pairs of gaps from 0.125 to 2 s, the same seven recordings of Cygnus X-1 pooled. Contestants with all settings frozen: best travel ('all', search with the lowest misfit), old emptying model, connected model H (the search with the best mean on selection lights), and 'predict nothing'.
A model counts only if it beats 'nothing' and has a misfit below 2 per number; the better one must lead by more than 10. Same light as the fit, other numbers, so at best supported.

## Outcome of H, 28 December 2026: FAILED narrowly. Fresh light: median misfit 180 and 184 (limit 174); search 1 has both bands within 2 sigma (-0.128, +0.070). The search set the limit p to 1.00 (no sudden limit) and pivoting to about 0.05: neither is wanted by a store.
## Outcome of E: NO MODEL PASSES (limit 160 for 80 numbers). Nothing 1255, old emptying 746, H 780, best short travel search 13134 (fits, cannot predict).
## Outcome of T5, 28 December 2026: PASSED in 3 of 4 searches. Misfit 100, 112, 112 (145 for the fourth); 1 to 2 s +0.097, +0.076, +0.072 against +0.110 +- 0.029; short gaps within 1.4 sigma. Two searches (11 and 14) found the same solution on their own: flicker runs outwards as well as inwards at nearly full strength, outward delays about 0.45 of the inward ones, outer zones answer with the opposite sign (-0.4 to +0.7), and the hot light falls when the outermost supply rises (power -1.5, at the edge of the allowed range). In exam E these two score 297 and 311: far better than the store (746), still short of 160. The third (misfit 100) scores 2392.
WITHDRAWN: "travel alone cannot give flip and delays together in Cygnus X-1" (N, T). It holds only for one-way travel in which every zone answers in the same direction, and the 16 shorter searches had not settled. 24 settings, data seen before: SUPPORTED, not confirmed.
## R Which piece is needed? Written before it was run
Three variants, each with one piece switched off and all else free, two searches each of 420 rounds, half of the starts around solution 14. A piece is needed if both searches without it fail the exam rule.

## Outcome of R, 28 December 2026
Without pivoting: 210 and 214, reversal missed by 4.6 sigma: NEEDED. All zones answering alike: 156 and 173, reversal missed by 3.0 and 3.8 sigma: NEEDED. Inwards only, with both of these: 117 and 118, both bands within 1 sigma, twice: two-way travel is NOT needed for the exam rule, though it predicts exam E better (297 and 311 against 674 and 761).
Simplest recipe that passes in Cygnus X-1: travel inwards; the outermost zones answer in reverse; the hot light falls when the outermost supply rises (power -1.2 to -1.5). 21 free settings, data seen before: SUPPORTED. The second ingredient resembles seed photons cooling the hot gas (Uttley and Malzac 2024, abstract only).
Next: freeze this recipe and let it predict fresh recordings of Cygnus X-1 and XTE J1118+480.

## Q1 A consequence of the closed form, written 28 December 2026 before it was computed
For fading memories (two zones) the colour delay curve peaks at the travel time T and the arrow is strongest at max(T, g*), so the strongest arrow never comes at a shorter gap than the strongest delay. Test on every NICER recording of downloads 1 to 15 with 60 windows or more, arrow curve minimum beyond 4 sigma and delay curve maximum beyond 4 sigma (cool first): 25 gaps from 1/32 to 4 s. Order counted as broken only if the arrow comes first by more than one step of the gap grid in at least 84% of 200 resamples of the windows. PASS: at most 10% of the recordings broken, at least 15 usable. Recordings seen before, so at best supported.

## Outcome of Q1, 28 December 2026: PASSED. 73 recordings long enough, 31 usable, 1 broken (3%): Swift J1727_6203980120, which has a loud steady beat. Data seen before, so supported. Flares were not asked the same question.
