# An even match. Written 27 December 2026, before it was run
The last test was undecided: the four-zone flow was too crude for two objects and the flare had 34 settings against 18.
This is a further attempt on the SAME recordings (race, V4, V5 came before), so the best possible label is 'supported', not 'confirmed'.
Disc flow: 8 zones, smooth laws for speed, size (two humps), travel time, brightness in each colour, fading of flicker on the way, steady light. 16 settings.
Flare family: 8 kinds of event, smooth laws for speed, size (two humps), colour delay, width change, colour strength, lopsidedness, sharpness, ripple, rate, steady light. 19 settings.
Both are fitted with equal numbers of tries to the equal-gap curves (87 numbers), then fixed, and must predict the film-direction part of the triple products (64 numbers) as in V5.
E1 Trust test: six made-up cases, three flows and three flares, made with the OLD generators (four free zones; three free kinds), noise of GX 339-4. The match is trusted if the right side predicts better in at least five of six.
E2 Real objects count only if the better side beats 'saying nothing'. Win = more than 10 better in prediction. Flow supported: at least three wins and at most one for the flare. Flow rejected: at least three wins for the flare. Otherwise the match cannot decide.

## Outcome, 27 December 2026
E1 PASSED: right side in 5 of 6 made-up cases (one flow was read as a flare).
E2: CANNOT DECIDE. Counting objects: flow wins GX 339-4 and MAXI J1820+070, flare wins Cygnus X-1; MAXI J1348-630 and MAXI J1803-298 do not beat 'saying nothing'. Three wins were needed.
Flaw found: recordings of one object were averaged although its beat had changed up to 8 times (MAXI J1820+070 0.14 to 1.12 per second, Cygnus X-1 0.18 to 1.12). Both models describe one state only.
## Third run on the same data: recording by recording, written before it was run
Every recording of the five objects with 150 windows or more and flicker of 10% or more. Same two families, same tries. Noise: spread of that recording, with the correlation pattern of its object, plus 3%.
T1 trust: at least 7 of 8 made-up cases right, with the noise of a middling recording.
A recording counts if the better side beats 'saying nothing'; it is won by a lead of more than 10. DECISION FLOW: flow wins at least three quarters of the decided recordings, sign test p < 0.05, and leads in at least 3 objects. DECISION FLARE: the mirror image. Otherwise these recordings cannot decide, and only new ones can. The best label is 'supported': this is the third look, and recordings of one object are not fully independent.

## Outcome of the third run, 27 December 2026: DECISION FLOW
T1 PASSED: 7 of 8 made-up cases right (one of the seven did not beat 'saying nothing').
16 recordings: 3 do not count, 1 tie, 12 decided: flow 10, flare 2 (83%, p 0.019). Flow leads in four objects: MAXI J1820+070 4-0, GX 339-4 3-1, Cygnus X-1 2-1, MAXI J1348-630 1-0. The flare wins GX339-4_3558011301 and CygX-1_5100320104.
Label: SUPPORTED, not confirmed (third look at these recordings).
Weak spots, checked afterwards:
- Stricter count (the winner beats 'saying nothing' by more than 10): flow 8, flare 2, p 0.055. Just short.
- Kindest to both (each side by its best predicting search): flow 12, flare 3, 1 tie.
- In fit alone the flare is as good or better in most recordings. The flow wins by predicting.
- In three of the four MAXI J1820+070 recordings the flow barely beats 'saying nothing': it wins because the flare fails badly, not because the flow is right in detail.
## Confirmation, written before the download (download_data_13.command, up to 21 new recordings of the same five objects)
Code frozen: recogniser/match_code_frozen.py, sha256 73459ebed067fb1e779ba364149e92519c7bfd49b754be42e25c495abcd90214. Same cuts, same tries (80 x 300, three searches), same rule: flow wins at least three quarters of the decided recordings, sign test p < 0.05, and leads in at least 3 objects. Opened once.
Chance to pass if the flow really wins 83%: 68% with 12 decided recordings, 77% with 15, 90% with 20. At least 12 decided are needed, otherwise more data come first.
If it passes: CONFIRMED for these five objects. If the flare wins by the same rule: the flow is rejected. Other objects and the direction 'inwards' are separate questions.

## Reading as they arrive, written 27 December 2026 before the first new recording was scored
At the author's request new recordings are scored while the download runs. Each is opened once, its score is final, and the rule is unchanged: at least 12 decided recordings, all recordings of downloads 13 and 14 counted, no stopping early whichever side leads. Until then no verdict.
Noise pattern of each object: taken from its old recordings only, so that new ones do not influence it.
So far 5 files, 1 usable (MAXIJ1348-630_1200530102, 427 windows). The other four have 25 to 52 windows (150 needed); five more files were empty.
Score 1: MAXIJ1348-630_1200530102. Misfit flow 94, flare 156, saying nothing 175 -> FLOW, counts. Both fit equally well (34/34). Tally: flow 1, flare 0, of at least 12 needed. No verdict.
MAXI J1803-298: all three new recordings too short (32 to 34 windows). This object cannot contribute.
download_data_14.command prepared (up to 14 more: MAXI J1820+070, GX 339-4), since download 13 may give too few. Its recordings follow the same rule.
Score 2: GX339-4_3558011302. Misfit flow 44, flare 2721, saying nothing 60 -> FLOW, counts.
Score 3: GX339-4_3558011102. Misfit flow 55, flare 90, saying nothing 103 -> FLOW, counts.
Not usable by the fixed cuts: GX339-4_3558011202 (134 windows), _3558011401 (90), _3558011402 (74), MAXIJ1820+070_1200120105 (beat 0.07 per second, too slow for the windows).
Tally: flow 3, flare 0, of at least 12 needed. Downloads still running. No verdict.

## Download 13 complete, 27 December 2026
19 recordings, 6 usable. Cygnus X-1: _5100320101 flow 24, flare 16, nothing 26: tie. _5100320106 flow 105, flare 128, nothing 88: does not count. _5100320107 flow 53, flare 69, nothing 55: FLOW, counts (by a hair over 'nothing').
Tally: flow 4, flare 0, 1 tie, 1 does not count. 12 decided needed. No verdict; 8 more decided ones must come from download 14 (14 recordings at most).
Mistake: the 500 MB limit cut four MAXI J1820+070 recordings to 72-84 windows. Limit in download 14 raised to 1200 MB before it was started. The four cut ones stay out.

## Downloads 13 and 14 complete, 27 December 2026
29 new recordings, 11 usable. MAXI J1820+070 from download 14: _115 40/41/44 tie; _127 137/570/149 FLOW; _132 222/2961/219 does not count; _135 225/5315/264 FLOW; _138 220/4644/228 FLOW (flow/flare/nothing).
FINAL TALLY: 7 decided, flow 7, flare 0; 2 ties, 2 do not count. Leads: MAXI J1820+070 3, GX 339-4 2, MAXI J1348-630 1, Cygnus X-1 1. Sign test p 0.008.
VERDICT BY THE RULE: NOT CONFIRMED YET. Direction, share and number of objects pass, but 12 decided recordings were required and there are 7. The rule is not lowered.
Weak spots: beating 'nothing' by more than 10 leaves 5 to 0 (p 0.03). In MAXI J1820+070 the flow predicts little (agreement 0.10 to 0.60) and wins because the flare fails badly. In fit alone the flare is better in most.
## Download 15, written before it is fetched
Up to 17 more recordings of MAXI J1820+070 (10 would have been enough with a chance of only 31 to 57%), all counted together with the 11 above. Rule unchanged. With 5 or more decided the total reaches 12 and the verdict is final: flow needs three quarters, p < 0.05, lead in 3 objects (10 of 12, 10 of 13, 11 of 14, 12 of 15).
Lengthened decision table: 13 of 17, and the same formula beyond.

## Download 15, first arrivals, 27 December 2026 (6 files, 2 usable; _140 with 147, _152 with 123, _150 with 107 windows are too short, _154 is empty)
_145 flow 568, flare 7000, nothing 584: FLOW. _148 flow 486, flare 2781, nothing 507: FLOW.
Tally: 9 decided, flow 9, flare 0. 3 more decided needed. No verdict.
What a pass would and would not mean, stated before the end: the flow predicts better than the flare family. It would NOT mean that this flow model is right. In these two recordings it misses by about 500 to 570 where a right model would give about 64, it is only 3 to 4% better than 'nothing', and in fit the flare is better (94 and 50 against 227 and 157).

## Slip, 28 December 2026: colour delays at eight speeds and the slow quarter R2 of MAXIJ1820+070_1200120140, MAXIJ1820+070_1200120145, MAXIJ1820+070_1200120148, MAXIJ1820+070_1200120150, MAXIJ1820+070_1200120152 (download 15) were computed and printed by accident, before the final opening. No arrow, hot excess or model fit of these recordings was seen; the match code stays frozen. The delay result for them no longer counts as fresh.

## FINAL VERDICT, 28 December 2026: CONFIRMED by the frozen rule
Download 15 complete: 17 files, 8 usable. New: _116 flow 42, flare 92, nothing 43: FLOW, counts. _133 203/2971/207 FLOW, counts. _137 185/2697/206 FLOW, counts. _117 55/181/53, _134 183/1713/178, _144 481/2517/322: do not count (nothing is better than both).
All of downloads 13 to 15: 19 usable recordings, 12 decided, flow 12, flare 0, 2 ties, 5 do not count. Sign test p 0.0002. Leads: MAXI J1820+070 8, GX 339-4 2, MAXI J1348-630 1, Cygnus X-1 1.
What it means: this family of flows predicts unseen numbers better than this family of flares, in recordings never used before. What it does not mean: that the flow is right in detail. In 5 of 19 'predict nothing' beats both; several wins over 'nothing' are by 1 to 20; 8 of 12 are clear of 'nothing' by more than 10; in fit alone the flares are usually better. 8 of the 12 come from one object. 12 decided is exactly the minimum asked.
Correction to the slip note of 28 December 2026: two of the five recordings (_145 and _148) had already been scored in this match on 27 December, so for them a model fit HAD been seen before the slip. The slip itself came later and changed nothing in their scores.
