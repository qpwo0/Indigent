# One mechanism for the whole set
Waves that start far out in the gas disc, drift inwards and multiply make light rise slowly and fall fast. A recogniser trained only on a simulation of this reads real black holes, neutron stars and some white dwarfs forwards. A recogniser trained on simulated flares reads them backwards.
The simulation was set by the power spectrum and total flicker of Cyg X-1, which carry no direction.

How the pieces fit: the shared arrow (inward waves), its presence in neutron stars without a role for the surface (the waves are in the disc), its presence in white dwarfs at slower speed (same mechanism, larger disc), cool light leading hot light (outer before inner), flicker growing with brightness (waves multiply), the arrow growing with fast flicker in Swift J1753.5-0127 (partly).
What does not fit: arrow strength from object to object, the flip times, Cyg X-1 in 2019, and MV Lyr, AH Men and QU Car, which look like flares.
Inward waves are an existing theory (Lyubarskii 1997; Arevalo and Uttley 2006, astro-ph/0512394), and Scaringi et al. 2014 already compared the asymmetry of four objects with it. What is new to our knowledge is training on the simulation and reading real objects of three kinds with it.
Mirrored flares (slow build-up, sudden drop) read the objects just as well. They are set aside by the brightness link, not by the arrow.
Files: results/one_mechanism.png, one_mechanism_reading.csv, one_mechanism_asymmetry.csv, flicker_vs_brightness.csv, simulated_recognisers.npz, indigent_check_round6.csv (88 of 88 verdicts equal in Indigent).

## Follow-up, 26 December 2026
- Cyg X-1 in 2019 is not odd. In 142 RXTE recordings (1996-2011) the arrow reverses with state: at hue 20-100 degrees 24 recordings clearly rise slowly and 3 clearly rise fast; at 100-140 degrees it is 2 against 15. The 2019 recording sits at about 115 degrees. This was looked at after the fact, but the RXTE recordings are independent of it. Table: results/cygx1_arrow_by_recording.csv
- Wind dips do not explain it: removing the hardest seconds leaves S at 1/4 s at +0.064 to +0.066, and Koenig et al. 2024 (arXiv 2405.07754) report no prominent dips in this recording.
- Why the reversal happens in Cyg X-1 but not in MAXI J1820+070 at the same angle is open.
- The disc model expects a stronger arrow in softer light. Seen in Cyg X-1 2022 (-0.25, -0.18, -0.12 from soft to hard) and GX 339-4 (-0.45, -0.30, -0.22); not in the two MAXI objects.
- Supermassive black holes (XMM-Newton, five galaxies, 183 stretches): the disc-trained recogniser does NOT read them forwards (41.5%, prediction failed). Flicker does grow with brightness in proportion in four of five. The steps used are relatively much faster than for small black holes. See PREDICTIONS_supermassive.md.
- Why the galaxy test failed: the arrow also vanishes in four small black holes when steps get faster (70-88% at 1/4 s, 50-54% at 1/64 s, NICER). The XMM test sat at relative speeds beyond that. At the right speed (days), 21 galaxies watched by RXTE for up to 16 years give only an 18% chance to detect an arrow like that of small black holes, so the test was not run. About 5 to 10 times more monitoring would be needed.
