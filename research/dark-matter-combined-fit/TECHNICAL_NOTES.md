# Dark matter: machine learning on real direct-detection data

Christmas Eve 2026. XENONnT, LZ, PandaX-4T and CRESST public data; NEST simulation; checks in Indigent.

## Results

**1. XENONnT light-WIMP release (37 real events, 81-box templates per run).** The templates are 3x3x3x3 histograms, so the best
possible classifier follows exactly from them. Exact separability (ROC area) is 0.70-0.79; at 5-6 GeV a WIMP against solar 8B
neutrinos is near a coin flip (0.54), the "neutrino fog". Boosting reaches the exact limit (within 0.002). Templates predict
38.3 background events; 37 are observed. No event is WIMP-like.

**2. LZ WS2024 (1,221 real events) with NEST.** NEST 2.4.5 with its LZ WS2024 detector model reproduces the real ER band to
within 0.02 in log10 S2c in every S1 slice, and gives 99.95 % ER rejection below the 40 GeV NR median (LZ quotes 99.9 %).
Supervised balanced accuracy, WIMP vs flat ER: 97.1-99.9 % by mass, equal to the near-exact limit.
Density ratio (no signal labels), real data vs simulated ER: 0.508 vs 0.499 +/- 0.009 for simulated null data sets: no excess.

**3. LZ WIMP limit from the real events.** Extended unbinned likelihood: WIMP + ER (free) + 8B (fixed, 0.135 events) +
flat "other" (free; fitted 1.63 events). Best-fit signal 0 at every mass. 90 % CL, WS2024 only (3.3 t·yr):

| Mass (GeV) | This work, toy MC (cm2) | This work, asymptotic (cm2) | LZ published, 4.2 t·yr (cm2) | LZ unconstrained (cm2) |
|---|---|---|---|---|
| 9 | 1.50e-46 | 7.47e-47 | 9.80e-47 | 6.36e-47 |
| 12 | nan | 1.42e-47 | 1.76e-47 | 1.19e-47 |
| 15 | nan | 6.33e-48 | 7.35e-48 | 4.98e-48 |
| 20 | nan | 3.21e-48 | 3.57e-48 | 2.21e-48 |
| 30 | nan | 2.00e-48 | 2.38e-48 | 1.27e-48 |
| 40 | 2.18e-48 | 1.90e-48 | 2.18e-48 | 1.22e-48 |
| 60 | nan | 2.26e-48 | 2.48e-48 | 1.68e-48 |
| 100 | 4.25e-48 | 3.40e-48 | 3.46e-48 | 2.66e-48 |
| 300 | nan | 9.72e-48 | 9.35e-48 | 8.33e-48 |
| 1000 | 3.60e-47 | 3.21e-47 | 3.03e-47 | 2.76e-47 |

Our expected (median) sensitivity is 0.46-0.68 of LZ's: our background model lacks 124Xe decays, accidentals and neutrons.
Asymptotic formulas undercover at low counts (9 GeV: 0.84 vs 1.69 events with toys); quote the toy-MC values.

**4. Two-score event check.** Two LZ events fit the background model worse than 99.9 % of simulated background (1.2 expected).
Event 471 (S1c 31.8 phd, log10 S2c 2.91) lies outside both bands: a supervised score called it WIMP-like, which is an
extrapolation artefact. Event 583 (S1c 67.1, 3.70) is the most WIMP-like real event (likelihood ratio 23 at 40 GeV).

**5. LZ vs XENONnT (NEST models, same S1 window, flat ER).** ER below 40 GeV NR median: LZ 0.042 %, XENONnT 0.027 %. Model
comparison only; thresholds not matched.

**6. PandaX-4T (2,490 real candidates).** Run 0 vs Run 1 in (S1, log10 S2B/S1): density-ratio ROC area 0.858 vs 0.499 +/- 0.014
for shuffled labels, so the runs differ and should not be pooled without their own models. One event is >4 sigma off the band.

**7. CRESST pulse shapes (979,446 labelled training records from 63 detectors, 78,084 test records from 7 others).**
Balanced accuracy on unseen detectors: features 0.938 (model chosen by grouped CV on training detectors), raw pulses 0.936,
both 0.931 (ROC area 0.987); CRESST's best neural network 0.932. Per detector 0.76-0.99; 660 test records disagree with their
label at >95 % confidence, clustered by detector: the ceiling is set by detector-specific labelling, not by the model.

**8. Indigent checks.** `indigent/metrics.ind` (ROC area by pair counting, balanced accuracy, leakage, exact integers) and
`indigent/xenonnt_limits.ind` agree with Python to 2e-16 in 13 checks. `indigent/lz_limit.ind` refits the LZ likelihood from scratch
(EM profiling, golden section, bisection, its own logarithm) and matches the Python limits to 0.06 %.

## Limits
Flat ER spectrum; no 124Xe, accidentals or neutrons in LZ; NEST efficiency rises ~1 keV earlier than LZ's (we reweight to LZ's
curve); no detector systematics; toy MC with 300 toys per point at 4 masses; no power constraint applied. CRESST labels come
from per-detector hand cuts. The real data cannot be labelled; all supervised training uses simulation or released labels.

## Files
`results/` tables and figures; `indigent/` programs; `inputs/` downloaded data, NEST simulations (`sim/`, `sim_xenonnt/`) and the
CRESST subsample. NEST was built with g++ from nest-v2.4.5 plus gcem (header-only), with analysis.hh set to phd and log10 S2.


## Global combined fit (LZ + XENONnT + XENON1T)

One likelihood across three experiments' public data, with the solar 8B flux shared between LZ and XENONnT.
Every limit below uses the same threshold (-2 dlnL = 2.706, as XENON's own tools), the same standard halo, and is in cm2.

| Mass (GeV) | LZ | XENONnT | XENON1T | Combined | Combined / best single |
|---|---|---|---|---|---|
| 3 | — | 8.89e-42 | — | **8.89e-42** | 1.00e+00 |
| 4 | — | 1.31e-43 | — | **1.28e-43** | 9.78e-01 |
| 5 | — | 1.32e-44 | 1.71e-43 | **1.26e-44** | 9.58e-01 |
| 6 | 1.28e-44 | 2.64e-45 | 2.39e-44 | **2.01e-45** | 7.63e-01 |
| 8 | 3.52e-46 | 3.73e-46 | 2.05e-45 | **1.67e-46** | 4.74e-01 |
| 10 | 6.01e-47 | 1.49e-46 | 4.78e-46 | **4.09e-47** | 6.80e-01 |
| 12 | 2.30e-47 | 9.59e-47 | 1.88e-46 | **1.75e-47** | 7.60e-01 |
| 15 | 1.07e-47 | — | 8.58e-47 | **9.70e-48** | 9.08e-01 |
| 20 | 5.18e-48 | — | 4.79e-47 | **4.79e-48** | 9.25e-01 |
| 30 | 3.35e-48 | — | 4.02e-47 | **3.20e-48** | 9.56e-01 |
| 40 | 3.74e-48 | — | 4.68e-47 | **3.66e-48** | 9.78e-01 |
| 60 | 4.06e-48 | — | 6.42e-47 | **4.11e-48** | 1.01e+00 |
| 100 | 6.85e-48 | — | 9.69e-47 | **7.14e-48** | 1.04e+00 |
| 300 | 2.05e-47 | — | 2.74e-46 | **2.28e-47** | 1.11e+00 |
| 1000 | 7.49e-47 | — | 8.97e-46 | **9.19e-47** | 1.23e+00 |

- **Validation.** XENONnT: our likelihood gives 1.02x the published limit at 3 GeV rising to 1.34x at 12 GeV, the bias
  XENONnT's README documents for this method. XENON1T: 0.86-1.09x published. Our halo matches XENONnT's rate within 4 %.
- **Gain.** Combination helps most where two experiments are comparable: 0.47x the best single limit at 8 GeV, 0.68-0.76x at
  6-12 GeV. Above 15 GeV LZ dominates; above 60 GeV the combination is slightly weaker than LZ alone because XENON1T's curve
  has a mild upward fluctuation there.
- **LZ with yield uncertainties.** A single parameterised classifier (mass, light and charge yield) replaces per-mass models.
  With NR yields uncertain by 10 %/sigma (my pick) the LZ limit is 1.2-2.5x LZ's published one; it was 1.0-1.2x with yields fixed.
- **Two failure modes found and fixed.** (1) The network gave the out-of-band event 471 a likelihood ratio of 1.45e5 and produced a
  fake 4-7 sigma signal at 300-1000 GeV; an out-of-support guard caps signal density at 10x the simulation's own density.
  (2) Yield shifts beyond ±2 sigma, where the network had little training data, let it absorb ER-band events; shifts are now kept within ±2 sigma.

### Non-standard dark matter (XENONnT templates)
Momentum-dependent n = 1, 2: our limits are 1.02-1.40x published. n = -2 (light mediator): templates use a reference cross
section of 1e-41 cm2 (inferred from a constant 1e4 offset at every mass); after rescaling 1.01-1.18x published. Mirror dark
matter (dark oxygen): 90 % limit on the template rate multiplier 0.056 (no published cross-section scale in the release).

### Neutrino fog (XENONnT model, Asimov, 8B flux uncertainty 3.8 %)
Fog index n = -(dln sigma_disc / dln exposure)^-1: 1 background-free, 2 Poisson counting, >2 in the fog.

| Mass (GeV) | 3.5 t·yr | 35 t·yr | 350 t·yr | 3,500 t·yr |
|---|---|---|---|---|
| 4 | 3.1 | 3.3 | 2.8 | 2.1 |
| 6 | 5.6 | 15.8 | 7.9 | 6.8 |
| 10 | 2.6 | 3.1 | 3.9 | 2.8 |

At 6 GeV the WIMP recoil spectrum is nearly identical to solar 8B: XENONnT is already in the fog, and 1000x more exposure lowers
the 3 sigma discovery cross section by only 2.5x (5.9e-45 to 2.4e-45 cm2).

### Indigent certification
`indigent/combine_limits.ind` (sum of profile curves, minimum, threshold crossing, its own log and exp) reproduces the combined
limit at 6, 8, 12, 40, 300 GeV to < 4e-15; `indigent/xenonnt_likelihood.ind` recomputes the XENONnT likelihood from the raw
templates at two test points to < 4e-16.

### Limits of the global fit
XENON1T's 8B and yield nuisances are profiled inside its released likelihood and cannot be shared; XENON1T and XENONnT
correlations beyond 8B are not modelled; LZ NR-yield prior is my assumption; asymptotic thresholds (no toys on the combination).
