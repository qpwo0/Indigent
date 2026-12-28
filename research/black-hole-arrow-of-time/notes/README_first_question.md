# Is a black hole's cut-off sharper than a white dwarf's?

**Answer: no, not in these data.** The asymmetry does not separate black holes from white dwarfs.

Asymmetry = mean(d^3) / (mean(d^2) - 2 x noise)^1.5, d = change in brightness over a time step.
Below zero: slow rise, fast fall. Above zero: fast rise, slow fall.

## At matched time steps (about a quarter of each object's own bend time)

| Object | Type | Time step (s) | Step x bend | Asymmetry | 95% interval |
|---|---|---|---|---|---|
| Cyg X-1 | black hole | 0.125 | 0.21 | -0.127 | -0.146 to -0.108 |
| GRS 1915+105 | black hole | 0.25 | 0.28 | -0.145 | -0.178 to -0.105 |
| MV Lyr | white dwarf | 118 | 0.28 | +0.243 | +0.228 to +0.259 |
| KIC 8751494 | white dwarf | 118 | 0.24 | -0.513 | -0.542 to -0.485 |
| V1504 Cyg quiet | white dwarf | 530 | 0.24 | -0.269 | -0.355 to -0.178 |

## Sun (control, does not accrete)
Fast rise, slow fall in all 31 six-hour blocks at 16, 60 and 220 s (sign test, p about 1e-9). This test was chosen after the planned max-statistic flip test proved to have little power here (p 0.5 or more at these steps), because a few large flares dominate the average.

## Limits
- Two black holes and three white dwarfs only.
- Black holes are seen in X-rays, white dwarfs in visible light, which can come from a different region and be smoothed.
- The bend of V1504 Cygni is poorly defined. GRS 1915+105 changes with its state: single observations range from -0.88 to +0.83 at 0.25 s.
- KIC 8751494 has a strong 2.9 h cycle; removing slow cycles left its short-step value nearly unchanged (-0.51 to -0.48).
- Five young stars gave no significant signal; 30-minute sampling is too coarse.
- The Cygnus X-1 pattern was already published: Maccarone & Coppi 2002, https://doi.org/10.1046/j.1365-8711.2002.05807.x

## Files
- results/asymmetry_by_timescale.csv: every object and time step
- results/indigent_check.csv: recomputation in Indigent on sample stretches
- indigent/asymmetry.ind: the Indigent program

## Data
RXTE PCA standard products (NASA HEASARC); Kepler and K2SFF light curves (MAST); GOES-17 XRS (NOAA).
