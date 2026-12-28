# The arrow measured on each black hole's own clock. Written 27 December 2026, before the sealed recordings were looked at this way
Lead: MAXI J1535-571 and MAXI J1631-479 rise fast and fall slowly at a gap of 1/4 s. Perhaps 1/4 s is simply too long for them.
Explored on: Cygnus X-1, GX 339-4, MAXI J1820+070, MAXI J1348-630 (NICER, 2-10 keV, steps of 1/64 s). There the arrow is slow rise, fast fall at gaps of about 0.1 to 0.5 of the beat, and fades or flips later.
Beat = frequency where frequency x power of the flicker peaks (photon noise removed, 24 logarithmic steps from 1/16 to 16 Hz).
Measure: mean asymmetry over all gaps from the list 1,2,3,4,6,8,12,16,24,32,48,64,96,128 (/64 s) that lie between 0.1 and 0.5 of the beat period; error from 400 resamplings of 16-s windows. Recordings with fewer than 60 windows are joined with the next one of the same object.
MAIN PREDICTION: it is negative by more than 3 sigma in MAXI J1535-571 AND in MAXI J1631-479 (all recordings of one object combined, weighted by their errors).
SECOND: among all other sealed objects (Swift J1727.8-1613, MAXI J1803-298, EXO 1846-031, MAXI J1727-203, AT2019wey, MAXI J0637-430) with a result beyond 3 sigma, at least three quarters are negative. (Swift J1727.8-1613 and MAXI J1803-298 were partly seen before at fixed gaps.)
Fails if either main object is not negative.
Not new by itself: that asymmetry depends on time scale is known (for instance Maccarone and Coppi 2002, not read). What is tested is that one clock explains objects that looked opposite.

## Outcome on the sealed NICER recordings, 27 December 2026
MAIN: FAILED as written. MAXI J1535-571 -0.239 (-40.8 sigma): as predicted. MAXI J1631-479 +0.009 (+1.0 sigma): no arrow.
SECOND: PASSED. Beyond 3 sigma: Swift J1727.8-1613 (-42.9), EXO 1846-031 (-6.9), MAXI J1803-298 (-4.1); all three negative. No measurable arrow in AT2019wey, MAXI J0637-430, MAXI J1727-203.
Why it can flip: for anything that repeats with period P, the change over a gap P - g is the change over g seen backwards, so the asymmetry at P - g is exactly minus that at g. In MAXI J1535-571 it crosses zero at 0.42 and 0.45 of the beat.

## One frozen check on older data, written before it was run (27 December 2026)
Not a new search: one measure, fixed above, run once. Earlier I promised no more searching of RXTE data for a link between arrow and state; no state is used here.
RXTE 1/8 s light curves, windows of 64 s (512 bins), beat looked for between 1/32 and 3 Hz (24 logarithmic steps), gaps 1 bin or more. Windows are dropped if a bin exceeds 4 times the window mean or if the window mean exceeds 1.5 times the median of the recording (X-ray bursts). Recordings with flicker below 10% or fewer than 6 windows are left out. Objects need at least 4 recordings. Recordings of one object are averaged with weights 1/error^2.
P1. Among black holes with a result beyond 3 sigma, at least 80% are negative within half a beat (0.1 to 0.5).
P2. The same for neutron stars.
P3. The mirror: averaged over all objects, the asymmetry between 0.6 and 0.9 of the beat is higher (more positive) than within half a beat; sign test over objects p < 0.05.
P4. White dwarfs that looked backwards (MV Lyr, AH Men, QU Car; TESS, 120 s steps, windows of 128 points with a parabola removed, beat between 0.2 and 4 mHz): negative within half a beat in all three.

## Outcome of the frozen check, 27 December 2026
P1 black holes: FAILED, narrowly. 10 of 13 results beyond 3 sigma are negative (77%, 80% needed). Positive: 4U1543-47, CygX-1, XTEJ1118+480.
P2 neutron stars: PASSED. 5 of 6 negative (83%). Positive: 4U1812-12.
P3 mirror: PASSED. In 19 of 23 objects the arrow turns towards the other side beyond half a beat (p 0.0013).
P4 white dwarfs that looked backwards: FAILED. QU Car turns to the usual arrow (-4.0 sigma), MV Lyr (+4.9) and AH Men (+8.3) do not.
Seen afterwards, not tested: Cygnus X-1 has two humps in its flicker. RXTE picked the slow one (0.34 Hz) and gives +0.023; NICER picked the fast one (1.1 to 1.4 Hz) and gives -0.070. The choice of beat may explain this exception.
The errors treat windows as independent; differences between recordings are larger, so the sigma values are too large. The counts of objects matter more.
Values in results/own_clock_older_data.csv.
