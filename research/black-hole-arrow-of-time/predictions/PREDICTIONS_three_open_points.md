# Why the slow rhythm, why not exactly one-to-one, and do the others reverse later? Written 28 December 2026, before the computing
Theory (Lean, two zones): the sign of the arrow depends on the outer, slow flicker and the travel time only. And if the outer flicker only gets less alike with time (its self-similarity falls steadily up to travel time + gap), travel alone can NEVER reverse the arrow at that gap.
L1 The self-similarity of the light itself (photon noise removed, 128 s windows). If the arrow reverses at a gap well before the first minimum of the self-similarity, travel alone cannot be the cause of the reversal. PREDICTION for the reversing objects Cygnus X-1, Swift J1753.5-0127, GS 1826-238, 1E 1724-3045: flip at less than half the gap of the first minimum. (If true, travel alone is excluded as the cause of the reversal, not of the slow rise and fast fall at short gaps.)
L2 With 128 s windows (slow rhythm measured down to 1/128 per second) the power against the slow quarter gets closer to 1: median distance from 1 smaller than with 32 s windows, over the objects with a clear arrow.
L3 With gaps up to 30 s, at least one of GX 339-4, XTE J1550-564, H1743-322 shows a clear reversal (above 3 sigma).
All RXTE recordings used before. Best label: supported. Download 15 stays closed.

## Outcome, 28 December 2026
Lean: outer_sets_sign, inner_does_not_matter, no_flip_without_rhythm proven (FallingMatter.lean, 4.24.0 and 4.36.0, no sorry).
L1 PASSED in 8 of 9 groups with a measurable flip: flip / first minimum 0.09, 0.22, 0.23, 0.22, 0.22, 0.31, 0.28, 0.29 (Aql X-1 included); the ninth, the fastest third of Swift J1753.5-0127, 0.80.
L2 FAILED: with 128 s windows the powers do not come closer to 1 (median distance 0.60 against 0.50). Power fixed at 1 still beats fixed seconds in 15 of 18.
L3 FAILED: no reversal in GX 339-4 (+1.9 sigma at 3 s), XTE J1550-564, H1743-322 up to 25 s. Found instead: XTE J1118+480 reverses at 3 to 6.5 s (4.2 and 4.6 sigma).
## M Many zones, written before it was run
Made-up flows without any rhythm (every noise only gets less alike with time), exact formula, 2 to 8 zones, 20,000 random cases. M1: does travel alone ever give slow rise, fast fall at short gaps and a reversal (at least a tenth as large) later? Prediction: no, or in less than 1%.
M2: the emptying model (4 zones, noise without rhythm, random settings) does so in at least 10% of cases.

## Outcome of M1, 28 December 2026: FAILED. Travel alone reverses the arrow without any rhythm in 218 of 4213 two-zone, 772 of 4830 three-zone, 953 of 4990 five-zone and 806 of 4992 eight-zone cases (14% in all). The Lean theorem no_flip_without_rhythm holds for its own model (outer noise added, not multiplied, both signs alike); with multiplying noise it does not carry over. So L1 does NOT exclude travel. The first conclusion is withdrawn.
Seen: in two-zone reversals the flip gap is shorter than the travel time (90% below 0.83 of it), and the outer zone gives most of the light (0.76).
## N Both at once, written before it was run
The seven NICER recordings of Cygnus X-1 (2022, alike in state) pooled; arrow (four colour curves) and delay curve at 17 gaps from 0.06 to 4 s. Travel flow with 8 zones (16 settings) and free flow with 5 zones (27 settings), six searches each.
Travel explains the reversal if a best fit has the arrow negative at 0.125 to 0.5 s and positive at 1 to 2 s, both within 2 sigma of the measured, with a misfit below 2 per number. If neither does, travel of these kinds cannot give flip and delays together. Emptying is compared by its flip only.

## Outcome of N, 28 December 2026: travel FAILS. Best of 12 searches: free flow (27 settings) misfit 188 for 87 numbers, smooth flow (16) 209. All 12 give -0.01 to -0.03 at 1 to 2 s; measured +0.110 +- 0.029 (4.4 sigma away). Short gaps and delays are matched roughly. So travel of these kinds cannot give flip and delays together in Cygnus X-1.
M2 PASSED: 26% of 70 random emptying chains fall fast at short gaps and reverse later (18 cases, dial 0.2 to 0.9).
## P The same exam for emptying, written before it was run: 4 zones, 14 settings, four searches of about 5,000 tries (travel had 45,000). Emptying passes by the same rule as travel: both signs within 2 sigma and misfit below 2 per number (174).

## Outcome of P, 28 December 2026: NOT PASSED. On the simulated light used in the search, one of four fits meets the rule (misfit 172; +0.095 at 1 to 2 s). On fresh simulated light none does: search 1 has misfit 170 but is 2.9 sigma too negative at short gaps; search 4 has both signs right but misfit 234. The search was tuned to its own simulated light. Unlike travel, three of four fits do reverse clearly.
## Q Second and last try, written before it was run. Cause to fix: too little simulated light per try. Six times more light (1.5 million steps), new light every round, starting from searches 1 and 4. Judged ONLY on eight fresh lights: median misfit below 174 and both bands within 2 sigma. Same real data as P, so a pass is at most "supported".

## Outcome of Q, 28 December 2026: FAILED. Eight fresh lights: median misfit 187 (limit 174); 0.125 to 0.5 s -0.137 against -0.112 (2.7 sigma too negative); 1 to 2 s +0.058 against +0.110 (1.8 sigma, within the limit). Neither model explains Cygnus X-1.
What can be said: with the delays matched, emptying reverses in the right place and with the right sign, about half as strongly as measured; none of the 12 travel fits reverses clearly. The total misfits are alike (travel 188 with 27 settings, emptying 187 with 14), so emptying is a lead, not a winner. No third try on the same data.
