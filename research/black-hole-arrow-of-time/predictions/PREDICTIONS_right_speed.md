# Right speed. Written 26 December 2026, before running
The galaxy test used steps that are, for their mass, hundreds of times faster than 1/8 s. If the shared arrow belongs to slow flicker, it must also fade in SMALL black holes when steps get faster.
1. In NICER data of Cyg X-1, GX 339-4, MAXI J1803-298 and MAXI J1820+070 the disc-trained recogniser drops towards 50% as steps go 1/4, 1/8, 1/16, 1/32, 1/64 s.
Photon noise also grows for faster steps and could cause the same fall, so the disc simulation with the same light level is run through the same steps as a yardstick, and S (noise removed) is reported too.
If the arrow stays strong at fast steps, wrong speed does not excuse the galaxy result.

## Outcome of 1, 26 December 2026: PASSED
Disc-trained recogniser, steps 1/4, 1/8, 1/16, 1/32, 1/64 s: Cyg X-1 68, 63, 54, 50, 51%. GX 339-4 80, 72, 60, 49, 54%. MAXI J1803-298 88, 61, 48, 50, 50%. MAXI J1820+070 70, 69, 64, 54, 50%.
S with noise removed also shrinks to near zero or becomes undetermined at 1/64 s in all four. The simulated disc keeps 60% at 1/32 s with bright light, so noise alone does not explain the loss for the brightest object (MAXI J1820+070, 54%).
The galaxy test used relative speeds far faster than 1/64 s, so its failure is what small black holes would show too.

## 2. The galaxy test at the right speed, fixed before the data are downloaded
Data: RXTE AGN Timing & Spectral Database, 2-10 keV, one point per visit, up to 16 years (Rivers et al. 2013).
Mass sets the clock and nothing else does: the test gap is 1/4 s x (mass / 10 solar masses), about 3 days for ten million solar masses. Masses come from the AGN Black Hole Mass Database or papers and are written down before any asymmetry is computed.
Pairs of visits within 30% of that gap are used. Measurement noise is removed with the quoted errors.
MAIN: Seyfert galaxies (not blazars) with at least 50 such pairs, together, have negative S (slow rise, fast fall), objects as units, one-sided p < 0.05.
CONTROL: blazars, whose light comes from a jet and not a disc, need not show it.
SECOND: S is weaker at one tenth of the gap than at the gap.
Before the test, simulated discs sampled at the real visit times must show that the test can detect the effect in at least half of trials. If not, the result is reported as undecided whatever it is.
Known already: optical studies disagree. Voevodkin 2011 found slow rise and fast fall beyond 300 days in 7562 quasars; Kepler AGN show none at 1 to 20 days.

## Details fixed after download, before any asymmetry was computed (26 December 2026)
Main sample: the 21 Seyferts in both the RXTE database and the AGN Black Hole Mass Database (masses with <f> = 4.3): Mkn335 7.23, PG0052+251 8.462, Fairall9 8.299, 3C120 7.745, Ark120 8.068, Mkn79 7.612, PG0804+761 8.735, Mkn110 7.292, NGC3227 6.684, NGC3516 7.399, NGC3783 7.079, NGC4051 5.891, NGC4151 7.374, Mkn766 6.822, NGC4593 6.912, MCG-6-30-15 6.295, Mkn279 7.435, NGC5548 7.692, 3C390.3 8.711, Mkn509 8.049, NGC7469 6.956.
Gap = 0.25 s x mass/10 x (1+z). Each flux is divided by the object's mean. S = mean cubed change / (mean squared change minus noise)^1.5, change = later minus earlier.
Each object's weight is 1/variance of S over simulated discs sampled at its real visit times with its real errors. The null spread comes from the same simulations with half of them time-reversed at random. One number: the weighted mean of S. Blazars use an assumed 3e8 solar masses.

## Power check, 26 December 2026: too weak as planned
Detection chance 13% (gamma 4.5) and 48% (gamma 3). By the rule above the planned test would be undecided whatever it gave, so it was NOT run. No real asymmetry has been computed.
Sharper version, designed on simulations only: four gaps (1/8, 1/4, 1/2, 1 s x mass/10) instead of one, weights learned on simulated discs. Its power is judged on REAL small black holes (RXTE and NICER light curves) sampled at the galaxies' visit times with the galaxies' errors, which asks: if galaxies behaved exactly like small black holes, would we see it? Needed: at least 50%. Only then is the real test run, once.

## Sharper versions, 26 December 2026: still too weak, so the real test was NOT run
- Weights learned on simulated discs, four gaps: detects real small black holes put in the galaxies' place in 13% of trials (84% on the simulations it was trained on).
- Weights learned on real small black holes and neutron stars, five gaps, always tested on one left out: 18% on average (14% to 31%).
- Needed: 50%. With 2, 4, 8 and 16 times as many galaxies watched the same way the chance becomes 29, 46, 68 and 89%. So about 5 times more data are needed for an even chance, about 10 times for a good one.
Result for supermassive black holes: UNDECIDED. No asymmetry of any galaxy in the RXTE long-term data has been computed. These data stay unopened in that sense and can still serve a fair test later.
