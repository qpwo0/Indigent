# A recogniser that keeps each object's own time. Written 27 December 2026, before it was run
Task: is the film running forwards or backwards? The recogniser learns on one object and reads another.
Two versions, same mathematics, same data. Fixed clock: time steps 1,2,3,4,6,8,11,16 eighths of a second for everyone. Own clock: steps of 0.05,0.1,0.15,0.2,0.3,0.4,0.55,0.8 of the object's own beat. The beat comes only from the strength of the flicker at each speed (power spectrum), which is the same forwards and backwards, so it cannot give the answer away.
Features: third-order products of three moments, forwards minus backwards, scaled by the spread cubed. Linear recogniser, ridge 0.1, nothing tuned. Groups of 8 windows of 32 s; 50% is guessing.
Data: RXTE, the objects with at least 4 usable recordings (flicker 10% or more, bursts removed).
Known beforehand: scaling to each object's FLIP time helped in 23 of 30 pairs of six objects (26 December). The beat is a different clock that does not use the arrow.
M1 (main). Averaged over all teachers, the own clock reads more objects better than the fixed clock: paired sign test over objects, p < 0.05.
M2. Taught only by simulated discs, the own clock reads more than half of the groups correctly in at least 80% of the objects.
M3. Taught on all RXTE objects together, then applied to NICER (another telescope, objects with a measurable flicker): own clock better than fixed clock on average.

## Outcome, 27 December 2026
M1 (main): FAILED. Better in 12 of 23 objects (p 0.50); mean 53.1% on the fixed clock, 52.6% on the own clock.
M2: FAILED. Taught by simulated discs, own clock: more than half right in 17 of 23 objects (74%, 80% needed). Mean 59.5%, against 56.7% on the fixed clock.
M3: PASSED as written (means only): taught on all RXTE objects and applied to NICER, 74.3% on the own clock against 66.5%. By object it is not decisive: better in 6, worse in 4, equal in 2.
Seen afterwards: the gain sits in the objects that looked wrong before, Swift J1727.8-1613 (41% to 100%, 17 groups), MAXI J1535-571 (58% to 100%, 36 groups) and GX 339-4 (67% to 94%, 81 groups).
CORRECTION TO THE WIDER CLAIM: this is the largest test so far of one object teaching another: 23 objects, 253 pairs in both directions. On average it is only slightly better than guessing (53%), and 60% of the pairs are above half. Reading others works well for some objects and not at all for others. It must not be described as working in general. Teachers made of many objects or of simulated discs do better than single objects.
Groups are 8 windows of 32 s, so about four minutes of light.

## FROZEN TEST on the 32 new RXTE objects, written 27 December 2026 before any of them was read (the download was under way)
Three recognisers with fixed weights (recogniser/clock_recognisers_frozen.npz, sha256 9ff1a71b937d16c3a1906426fdb727ee0a6d6a5df2d7867ac1c319e7f1ddc92a): taught by 373 simulated discs (own clock); taught by the 23 old objects together (own clock); the same on the fixed clock. Same cuts as before: flicker 10% or more, at least 4 usable recordings.
R1 (main, 'the recogniser reads objects it never saw'). Taught by the 23 old objects, own clock: more than half of the four-minute groups right in more than half of the new objects, sign test p < 0.05.
R2. The same for the recogniser taught only by simulated discs.
R3. Own clock better than fixed clock in more than half of the objects, sign test p < 0.05.
Claims allowed afterwards: R1 passes = 'a recogniser taught by many objects reads new ones, on average'; the average share right must always be given with it. If R1 fails, the recogniser claim is dropped from the article.
If fewer than 10 objects are usable: undecided.

## Outcome of the frozen test, 27 December 2026 (10 usable new objects)
R1 FAILED: more than half right in 7 of 10 objects (p 0.17), mean 55.7%. R2 FAILED: 5 of 10, mean 55.5%. R3 FAILED: own clock better in 7 of 10 (p 0.17).
As agreed beforehand, the claim that a recogniser taught by many objects reads new ones is DROPPED from the article.
