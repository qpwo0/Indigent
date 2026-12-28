# A radical change of method: a recogniser of direction trained on imaginary flows. Written 26 December 2026, before any training
Why: the many-zone fit was withdrawn. It assumes one kind of flow and breaks when there is a pulse, steady light or anything else it does not contain.
Idea: draw thousands of flows with unknown physics: 4 to 12 zones, noise getting faster OR slower along the flow (half and half), any brightness pattern, damping, steady light, echoes in either direction, pulses with any shape and lag, flares of any shape, any photon rate. Two colours A and B; one of them comes mainly from later zones. The recogniser must say which. Every example is also shown with the colours exchanged, so it has no built-in preference: exchanging the colours exchanges the answer exactly.
Input: third-order measures only (rises against falls, within and between colours, at gaps 1/8 to 4 s). No time lag between colours and no power spectrum is given to it.
It may answer 'cannot tell' (confidence below 90%).
Choice of settings: only on simulated flows. All recordings seen so far are for looking, not for proof.
Proof: a frozen recogniser on black holes that were never used.

## Frozen on 26 December 2026, before any new recording was downloaded
Recogniser file sha256 e0f51d19b9e1d2d8d0dfe23b0a2b2c6e5e2f1fc2402712d13f70eedcc36a17ce
What it was measured on (all simulated, none used in training): 4000 flows: sure in 18%, right in 99.1% of those. 3000 one-zone impostors: falsely sure in 0.2%. 4000 sets of zones without any flow: falsely sure in 1.1%. A different simulator: 29 of 30 inward discs recognised, no wrong answer, but outward discs of that kind were never recognised (0 of 30, 'cannot tell').
Looking at known recordings (not proof): sure answers all say hot light comes later, in GX 339-4, Cygnus X-1, MAXI J1820+070 and MAXI J1348-630; cannot tell for MAXI J1803-298 and Swift J1727.8-1613.
History, told openly: a first version was fooled by one-zone impostors in 18% of cases; impostors were then added to the training. Nothing was tuned on real recordings.
### Rules for the final test (six black holes never used in this project)
MAXI J0637-430, MAXI J1727-203, AT2019wey, EXO 1846-031, MAXI J1535-571, MAXI J1631-479 (download_data_11.command).
Cool colour 0.5-1 keV, or 1-2 keV when 0.5-1 keV has less than a tenth of the 2-10 keV photons. Recordings are joined in time order until 60 windows, split above 250; leftovers under 30 are dropped.
An object is 'hot later' if at least one unit is sure of it (90%) and none is sure of the opposite.
PASS: at least three of the six objects are 'hot later' and none is 'cool later' or a contradiction.
FAIL: any object 'cool later' or a contradiction, or
UNDECIDED: fewer than three sure objects with none opposite.
By chance: if there were no order, about 5% chance of even one sure answer in 24 units; if the direction were a coin toss, three of three alike hot-first would happen in 12.5%.

## Outcome of the final test, 27 December 2026: UNDECIDED (0 of 6 sure, at least 3 were needed)
Same frozen file (sha256 checked). Scores of the units; sure means above +2.2 or below -2.2, positive means hot light later:
- AT2019wey: cannot tell; +0.8 (142 windows), +0.2 (137 windows), +1.5 (161 windows), +1.5 (161 windows), +0.8 (140 windows)
- EXO1846-031: cannot tell; +0.1 (165 windows), +1.0 (77 windows), +0.3 (44 windows)
- MAXIJ0637-430: cannot tell; -0.9 (99 windows), -0.1 (69 windows), +0.1 (57 windows)
- MAXIJ1535-571: cannot tell; -0.2 (132 windows), +0.1 (162 windows)
- MAXIJ1631-479: cannot tell; -0.1 (93 windows), -1.0 (126 windows), -0.4 (126 windows)
- MAXIJ1727-203: cannot tell; +0.4 (86 windows), +0.7 (64 windows)
No unit was sure of either direction. The claim that two colours show the direction of the flow is therefore NOT established on new black holes.
Checked afterwards: six clear recordings were dimmed to the brightness of each new object. Share still sure: AT2019wey 34%, EXO 1846-031 56%, MAXI J0637-430 0%, MAXI J1535-571 100%, MAXI J1631-479 97%, MAXI J1727-203 68%. So lack of light explains MAXI J0637-430 and perhaps AT2019wey, but not the bright ones.
MAXI J1535-571 and MAXI J1631-479 flicker weakly (hot light 14% and 7%) and their hot light rises FAST and falls SLOWLY at 1/4 s (+4.6 and +5.1 sigma), the opposite of the basic arrow. Their published state is hard-intermediate, with a strong pulse at 2 to 10 Hz. EXO 1846-031 shows the usual arrow (-7.3 sigma) but lies behind so much gas that its cool light had to be taken at 1 to 2 keV.
Mistake in planning: this dimming check should have been made before the download. It would have shown that MAXI J0637-430 could not give an answer.
