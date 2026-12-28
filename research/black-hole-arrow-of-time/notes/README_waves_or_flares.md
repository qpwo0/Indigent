# Waves or flares? Result, 25 December 2026

**Verdict by the rules fixed beforehand: not settled, leaning to waves.** The disc-first test passed. The second deciding test needed a pass in Aquila X-1 and that star was too faint to give one.

## Test 4: which light comes first in slow swells (0.1-1 Hz)? PASSED
Hot gas (2-10 keV) behind disc light (0.5-1 keV), NICER, 95% intervals:

| Object | Delay |
|---|---|
| Aquila X-1 (neutron star) | 70.5 ms (61.5 to 79.5) |
| MAXI J1820+070 (black hole) | 34.5 ms (27.0 to 40.5) |
| Cygnus X-1 (black hole) | 6.0 ms (3.0 to 9.0) |

GX 339-4: 13 minutes of faint data, no usable answer. The needed pass was Aquila X-1 plus two black holes.
Checks: all five Aquila X-1 recordings agree (58 to 75 ms); each quarter of the two black hole recordings has the same sign; disc light against itself gives zero.
This repeats published results; it is not a discovery.

## Test 5: does hot-gas flicker trail the slow disc light by more than the slow hot light? MIXED
| Object | Extra delay, 1.1 s window |
|---|---|
| MAXI J1820+070 | +0.18 s (+0.06 to +0.40), passes, but only 34 minutes of data |
| Cygnus X-1 | +0.006 s (-0.009 to +0.021), no difference |
| Aquila X-1 | -0.31 s (-1.89 to +0.64), cannot tell |

Tests 4 and 5 are not fully independent: if the disc leads, some extra delay follows.

## Tests 1 to 3 (RXTE, 2-5 against 5-13 keV, supporting): NOT ALL PASSED
| Object | 1. Hard trails soft, 0.1-1 Hz | 2. Longer for slower swells | 3. Hard flicker later than soft flicker |
|---|---|---|---|
| Cygnus X-1 | 10.5 ms (9.0 to 10.5) | Yes | Yes, 0.029 s (0.021 to 0.037) |
| GX 339-4 | 18.0 ms (15.0 to 19.5) | Yes | Depends on window: 0.030 (-0.002 to 0.063) or 0.034 (0.014 to 0.062) |
| XTE J1118+480 | 0.0 ms (-4.5 to 4.5) | No | Cannot tell |
| 1E 1724-3045 | 3.0 ms (0.0 to 6.0) | No | Cannot tell |
| GS 1826-238 | 3.0 ms (-1.5 to 7.5) | No | Cannot tell |

SLX 1735-269 was too faint for any test.

## New: a second neutron star shows the pattern
GS 1826-238: asymmetry -0.091 at 1/4 s (95% -0.114 to -0.069, corrected p 0.0002), +0.080 at 1 s, flip at 0.61 s (0.54 to 0.67). Negative in 133 of 189 blocks and in all 8 recordings; unchanged with a stricter burst cut and with shorter blocks.
XTE J1118+480 (black hole): -0.092 at 1/4 s, flip at 0.84 s (0.70 to 1.08).

## Correction to inference 5 (fast flicker arrives late)
In the 2019 NICER recording of Cygnus X-1 the flicker is not late: -0.03 s (-0.07 to -0.01), against +0.05 s in the 1996 RXTE data. In GS 1826-238 the delay is +0.05 s (-0.01 to +0.11), not significant. So late flicker is not a general rule; it depends on the date, the energy range or the state of the object.

## Limits
- The 0.5-1 keV light of a neutron star can include its warm surface, not only its disc.
- MAXI J1820+070 and Cygnus X-1 use 38% and 69% of their photons (downloads were capped at 900 MB).
- A flare that starts in the disc and travels inward would look like a wave.

## Indigent
indigent/which_first.ind gives the order of two light curves in whole numbers. All 12 comparisons match Python exactly.

## Data
NICER cleaned events and RXTE PCA science files, NASA HEASARC. ObsIDs are in inputs/modes_3.txt.
