# Does a surface change how the light cuts off? Black holes vs neutron stars

**Answer: no, on this measure.** Rule fixed before seeing the data: every black hole must show a sharper cut-off than every neutron star. The neutron star 1E 1724-3045 is sharper than the black hole Cygnus X-1, so the rule fails.

| Object | Type | Sharpest asymmetry (steps up to 1 s) | 95% interval | At step |
|---|---|---|---|---|
| Cyg X-1 | black hole | -0.126 | -0.145 to -0.107 | 0.125 s |
| GRS 1915+105 | black hole | -0.147 | -0.181 to -0.107 | 0.25 s |
| GX 339-4 | black hole | -0.202 | -0.223 to -0.183 | 0.125 s |
| 1E 1724-3045 | neutron star | -0.154 | -0.167 to -0.139 | 0.5 s |
| 4U 0614+09 | neutron star | -0.068 | -0.122 to -0.015 | 1 s |
| 4U 1728-34 | neutron star | -0.024 | -0.065 to +0.021 | 0.5 s |

Negative: slow rise, fast fall. Taking the sharpest of four steps favours chance dips slightly, so read the last two rows as "nothing detected".
Cygnus X-1 minus 1E 1724-3045: +0.028 (95% +0.003 to +0.050). GX 339-4 minus 1E 1724-3045: -0.048 (-0.073 to -0.023).

## Checks on 1E 1724-3045
Same sign in all 7 observations and 315 of 359 blocks; unchanged without the observation holding the burst, with a much stricter burst cut, and with 64 s or 512 s blocks; -0.146 to -0.162 if the assumed noise is off by 5%.

## Limits
- This measure cannot see a steady glow from a surface, only changes in the flickering light (proof in README_five_inferences.md).
- One neutron star carries the result. 4U 0614+09 and 4U 1728-34 vary mostly faster than the 1/8 s sampling can follow and are only 20-30% real signal, so they neither support nor contradict it.
- Objects are compared at their sharpest step up to 1 s; peak variability speeds differ.
- Files named GS1826-238 were in fact 4U 0614+09 (per their headers) and were merged with it. SLX 1735-269 and XTE J1118+480 were not retrieved; they could not have rescued the rule.

## Young stars (TESS, 2-minute data)
At 8-minute steps TW Hydrae (37 of 47 blocks) and BP Tauri (32 of 43) rise fast and fall slowly, like solar flares. RU Lupi hints at the same (14 of 18). GM Aurigae, CW Tauri and CY Tauri are inconclusive. No star shows a reliable direction at 4-hour steps.

## Files
results/surface_test.csv, results/young_stars_tess.csv, results/indigent_check_round2.csv, results/black_holes_vs_neutron_stars.png

## Data
RXTE PCA standard products (NASA HEASARC); TESS light curves (MAST).
