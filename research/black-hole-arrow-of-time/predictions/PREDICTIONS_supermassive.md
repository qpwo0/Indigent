# Supermassive black holes. Written 26 December 2026, before any of this data was downloaded
Five objects of roughly one to a few million solar masses: IRAS 13224-3809, MCG-6-30-15, NGC 4051, Ark 564, 1H 0707-495 (XMM-Newton).
The recognisers are frozen: results/simulated_recognisers.npz, trained only on simulations set by Cyg X-1's ordinary flicker. Steps of 100 s take the place of 1/8 s, so one stretch is about 7 hours. 200 s is a check only.
1. MAIN: the disc-trained recogniser (gamma 4.5) reads all stretches together as forwards more often than half (one-sided p < 0.05, recordings as the unit).
2. The flare-trained one reads them backwards.
3. Flicker grows with brightness in proportion (slope 0.7 to 1.5), as in the disc and unlike added-up flares.
Limit known beforehand: only about 150 stretches are expected, so a weak arrow could be missed. A null result would mean "not shown", not "absent".
Known already: half of 46 active galaxies in slower, harder X-rays show time asymmetry (arXiv 2211.13774, abstract-level reading). What is new here is reading them with a recogniser trained on a simulated disc.

## Choices fixed after seeing the file layout, before any result (26 December 2026)
PN camera only (most light), 0.2-12 keV, background already subtracted by the mission. 100 s bins need 70% of their exposure. Bins are dropped where the background is above 30% of the recording's typical source rate. Stretches need 70% of their bins. Main statistic: stretches read forwards minus half, summed over recordings; p from flipping the sign of whole recordings, one-sided. Extra check: four overlapping starting points.

## Outcome, 26 December 2026
1. MAIN: FAILED. The disc-trained recogniser reads 41.5% of 183 stretches forwards (68 PN exposures; one-sided p for forwards 0.996).
2. NOT SHOWN. The flare-trained one reads 55.2% forwards (p 0.08).
   The lean towards backwards (p 0.008) is not reliable: with four starting points instead of one it is 48.6% (p 0.31). So: no clear arrow either way.
3. MOSTLY PASSED. Flicker grows with brightness with slopes of 1.00 to 1.25 in Ark 564, IRAS 13224-3809, MCG-6-30-15 and NGC 4051. For 1H 0707-495 the measurement is unusable.
Limit that should have been stated before: if speed scales with mass, the 1/8-second steps used for stellar black holes correspond to about 3 to 17 hours here, not 100 seconds. This test therefore looks at much faster flicker, relatively, than in the small black holes. Matching steps would make one stretch one to six months long, far beyond any XMM recording.
Reading: the shared arrow is not shown in supermassive black holes. The claim stays with stellar black holes, some neutron stars and some white dwarfs.
