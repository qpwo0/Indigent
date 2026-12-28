# The fingerprint of travel. Written 27 December 2026, before the colour delay was computed on these recordings
Question: does the arrow come from the shape of each disturbance, or from travelling between places?
Theorem (lean/FallingMatter.lean, fingerprint): for two zones, arrow x colour contrast = - 24 u v^2 x (new flicker over the gap) x (colour delay). The new flicker is never negative, so at every gap the two have opposite signs and they change sign at the same gap.
Agreement score kappa: over gaps of 0.1 to 0.9 beat (17 gaps), minus the sum of arrow x delay, divided by the root of the two sums of squares. +1 = always opposite signs, -1 = never. Arrow = mean cubed change of the light. Delay = mean of (cool now x hot later) minus (hot now x cool later).
On models without noise: many-zone flows (2 to 7 zones) kappa > 0.8 in 96%, < 0 in 1%. Flares with their own shape in one place, colours of different width: > 0.8 in 40%, < 0 in 50%. Flares with their own shape where one colour simply arrives later: > 0.8 in 24%, < 0 in 50%.
Data: 48 NICER recordings of 12 black holes (cool 0.5-1 keV, or 1-2 keV where gas in between blocks the cool light; hot 2-10 keV).
Usable object: flicker 10% or more, 100 windows of 16 s or more, arrow curve and delay curve each at least twice their noise (root sum of squares over the gaps).
PREDICTIONS
F1 kappa > 0 in at least 80% of usable objects.
F2 the median kappa of usable objects is above 0.8.
F3 all usable objects together favour flows over each kind of flare by more than 100 to 1 (each object's noise is added to the models and the chance of its kappa within 0.1 compared; flares have either colour later with equal chance, so part of the evidence is the direction of the delay). Also reported: the same with only the flares in which hot is later.
FAIL if F1 fails. Known before: the arrow of all these objects, and that hot light mostly comes later in some. Not known: whether the two follow each other gap by gap.

## Outcome, 27 December 2026
Usable: 7 of 12 objects. kappa: GX 339-4 +0.92, MAXI J1803-298 +0.92, MAXI J1820+070 +0.92, MAXI J1348-630 +0.85, Cygnus X-1 +0.39, MAXI J1535-571 -0.57, Swift J1727 -0.83.
F1 FAILED (5 of 7 = 71%, 80% needed). F2 passed (median +0.85). F3 FAILED: all seven together speak against 'flow alone' (about 1 to 2000 against flares of different width, 1 to 650 against delayed flares), because of the last two objects. Among the five positive objects the score does not separate flows from flares in which hot light comes later.
Seen only afterwards: the two negative objects are those with a loud steady beat (share of flicker power within a factor 1.2 of the beat: 0.23 and 0.39; the other five 0.10 to 0.14). There hot light comes FIRST at short gaps.
## Follow-up, written before the RXTE recordings were scored this way
G1 In colour-split RXTE recordings (inputs/energy, six objects; already used for other delay and direction tests, never for this score), usable objects with a beat share below 0.18 have kappa > 0. Passed if all usable ones agree and there are at least 4 (chance 1 in 16 or less), failed if two or more disagree, otherwise undecided. An object with a share above 0.18 should have kappa < 0 and is reported apart.
Same rules as above except windows of 32 s in steps of 1/8 s, at least 60 windows, and gaps from 0.1 to 0.9 beat that are at least one step.

## Outcome of G1, 27 December 2026: UNDECIDED (3 usable objects, 4 needed; none disagrees)
kappa: GX 339-4 +0.81, Cygnus X-1 +0.72, GS 1826-238 +0.91 (neutron star). Too noisy to count: XTE J1118+480 +0.76, 1E 1724-3045 +0.65. SLX 1735-269: flicker too weak. 17 recordings usable, 5 in a format that was not decoded.
GX 339-4 and Cygnus X-1 were also in the first test (other telescope, other years).
