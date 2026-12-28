# Five inferences from the rise/fall asymmetry

S(l) = <d^3> / <d^2>^(3/2), with d = x(t+l) - x(t).

## 1. No simple distortion of brightness makes the pattern. PROVEN
Let x be stationary and time-reversible: (x(t), x(t+l)) has the same joint distribution as (x(t+l), x(t)). For any function f, y = f(x) has the same property, so f(x(t+l)) - f(x(t)) is symmetric about 0 and <d^3> = 0. Every stationary Gaussian process is reversible, so exponentiating one (the usual way to get a lognormal light curve and a linear rms-flux relation) gives S = 0.
Data: forcing each 256 s stretch onto a bell curve leaves the short-step asymmetry of Cyg X-1, GX 339-4, 1E 1724-3045 and GRS 1915+105 (corrected p = 0.0002 each at 0.25 s). A simulated exponentiated reversible process gives 0 within error.

## 2. Steady light is invisible; independent symmetric light dilutes by a known amount. PROVEN
Constant c: (x+c) differences equal x differences, so S is unchanged. Independent light z with symmetric differences: third moments add and z contributes 0, second moments add, so S_total = S (1-w)^(3/2), w = z's share of the variance of d.
Data: injected light with w = 0.1, 0.3, 0.5, 0.7 gave -0.0966, -0.0665, -0.0403, -0.0188 against predictions -0.0961, -0.0659, -0.0398, -0.0185.
Consequence: the surface test cannot see a steady glow from a neutron star's surface. It only says the surface does not change the flickering light much. If 1E 1724-3045 had GX 339-4's intrinsic asymmetry, independent surface flicker could supply about 17% of its fast variance; this is an illustration, not a measurement.

## 3. Mass does not set the flip time. SUPPORTED
Flip: Cyg X-1 0.95 s (0.85-1.05), GX 339-4 2.28 (2.15-2.42), GRS 1915+105 0.60 (0.49-0.81), 1E 1724-3045 0.81 (0.77-0.84). Scaling Cyg X-1 (21.2 solar masses) to an assumed 1.4 gives 0.063 s; the measured value is 13 times longer. If the clock were an orbital period, it would sit about 5.5 times farther out in units of the object's own size scale (GM/c^2). One neutron star only, and accretion state is not controlled.

## 4. Within an object, faster flicker goes with an earlier flip. SUPPORTED, MODERATE
GX 339-4: rank correlation -0.70, p = 0.011, 12 observations, -0.61 to -0.83 leaving any one out. 1E 1724-3045: -0.82, p = 0.023, 7 observations over a narrow range. Cyg X-1: none (0.14), but its speed hardly changed. Combined within-object p = 0.010. It does not work between objects: GX 339-4 and Cyg X-1 flicker at similar speeds but flip at 2.3 and 0.95 s.

## 5. Fast flicker follows the slower light. SUPPORTED FOR FLICKER FASTER THAN ABOUT 1 s
Delay, 1.1 s window: Cyg X-1 0.050 s (0.039-0.062), GX 339-4 0.095 (0.084-0.107), 1E 1724-3045 0.236 (0.224-0.250), GRS 1915+105 0.21 (0.05-0.31). Positive in all 25 observations of the first three. Zero in a reversible simulation; flips sign when the data are reversed. With a 2.1 s window only GX 339-4 keeps a positive delay.
Dropped claim: "flicker is louder while light fades" at equal brightness held for slopes over 0.5 s but reversed for Cyg X-1 and 1E 1724-3045 over 2 s.
This delay uses the same third-order information as S, so it is a clearer view of the pattern, not independent evidence. It fits inward-moving waves, but lopsided single flares would also produce it.

## Update, evening of 25 December 2026
Inference 3 now has a second neutron star (GS 1826-238, flip at 0.61 s). Inference 5 is weakened: it does not hold in a 2019 recording of Cyg X-1. See README_waves_or_flares.md.

## Indigent
On 16,000 points of Cyg X-1: as seen -0.0770811; with steady light added -0.0770811; played backwards +0.0770811.

## Data
RXTE PCA standard products (NASA HEASARC). Cyg X-1 mass: Miller-Jones et al. 2021, https://doi.org/10.1126/science.abb3363
