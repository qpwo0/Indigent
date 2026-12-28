# From "is it such a flow?" to "what can it not be?" (27 December 2026)
A proof can never show that nature follows a model. It can show which explanations an observation excludes.

## Step 1. Proven, no model assumed (lean/FromNoise.lean)
- reversible_no_arrow: if light now and light later look the same with the film reversed, the average cubed change is zero.
- one_zone_no_arrow: light that depends only on the present state of a reversible source has no arrow, however crooked the dependence. Any formula f, any strength.
- arrow_means_irreversible: so a real, non-zero arrow proves that the source is not reversible.
(The idea is textbook knowledge, for instance Weiss 1975 for Gaussian noise. What is ours is the machine-checked statement next to the flow theorem.)

## Step 2. Measured
Arrow beyond 3 sigma with errors taken between recordings: GX 339-4, Swift J1753.5-0127, XTE J1752-223, 1E 1724-3045, Cygnus X-1 (NICER), EXO 1846-031, MAXI J1348-630, MAXI J1535-571, MAXI J1803-298, Swift J1727.8-1613. (Objects with fewer than 4 recordings use errors between 16-second windows.)
Flicker grows with brightness, slope 0.80 to 1.43 in 11 data sets, lowest lower limit 0.75. Simulated discs give 1.06 to 1.19, separate flares that simply add up 0.29 to 0.53 (results/flicker_vs_brightness.csv).
Both measured in the same object: GX 339-4, Cygnus X-1, Swift J1753.5-0127, 1E 1724-3045, MAXI J1803-298.

## Step 3. What is left for those five objects
| explanation | arrow | flicker grows in proportion |
|---|---|---|
| Gaussian noise | excluded | |
| one zone driven by reversible noise, any dependence | excluded | |
| all zones changing at once (no travel) | excluded | |
| separate flares that add up | allowed | excluded in the form simulated |
| disturbances that multiply and take time to travel | allowed | allowed |

## What is still open
- Driving noise that is itself irreversible.
- Slowly rising flares whose size grows with the brightness of the source.
- The steps use measured numbers, so they hold at the stated confidence, not with certainty.
- The table says "carried and multiplied". It does not say "inwards".

## Update, later the same day
The first two open points were joined into one test, see README_fingerprint.md. It splits the objects: broad flicker fits travel, steady beats do not.

Flares in general are not ruled out and cannot be (any_record_is_one_flare). See README_three_limits.md.
