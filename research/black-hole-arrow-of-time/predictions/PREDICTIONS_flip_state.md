# What sets the flip point of Cygnus X-1? Started 27 December 2026
Likely now: the flip moves with the state of the black hole. Other explanations to be tested beside it:
 a noise or the 1/8 s step of RXTE   b the flip follows a rhythm of its own (a frequency of the flicker), and state is only a stand-in
 c absorption by the wind of the companion star (then it follows the 5.6 day orbit)   d brightness   e strength of the flicker   f the energy band of the telescope
156 RXTE recordings, sorted by observation number. ODD ones (78) for exploring, EVEN ones (78) stay closed for the test.

## Exploring half (78 recordings), 27 December 2026
Compared as causes: colour of the flicker (hue), mean flicker frequency, slow/fast share, flicker strength, brightness, orbit. All but one stand out (chance below 0.02); the orbit is weak (0.038). Strength (55) and mean frequency (37) explain most. Sorted by mean frequency the whole arrow curve slides: the reversed part peaks at 1.5 s (0.26 per second), 1.5, 0.8, 0.44, 0.19 s (0.70 per second).
Sliding law: gap ~ (mean frequency)^-b, b = 2.25 (90% between 2.0 and 2.5). Misfit 595 for 390 numbers; fixed seconds 813; b = 1: 713. Six causes and three laws were tried here.
Mean frequency = exponential of the mean log frequency weighted by flicker power, 1/32 to 4 per second, noise removed.
## TEST on the closed half (78 recordings), written before it was opened. Curves frozen: recogniser/flip_curve_frozen.pkl, sha256 8f01bbc5b317eb6094ec5c3628a2d3eb1aae1ecd139da6a94275fcb0f4643110
W1 (main) The frozen sliding curve (b = 2.25) misfits less than the frozen fixed-seconds curve by more than 50, and by more than in 99% of shuffles of the mean frequency among recordings.
W2 It also beats the frozen b = 1 curve by more than 30.
W3 Fitted anew on the closed half, b lies between 1.75 and 2.75.

## Outcome, 27 December 2026: W1, W2, W3 ALL PASSED
Closed half, 390 numbers: sliding 633, b = 1 722, fixed seconds 815, no arrow at all 873. No shuffle of 2000 as good (best 867). b anew 2.0 (90% 1.75 to 2.25).
## Attack, written before it was run
X1 Split by years: curve and b from 1996-2003, tested on 2004-2011, and the reverse. The sliding law must beat fixed seconds by more than 50 both ways.
X2 Other telescope, 11 years later: the frozen curve applied unchanged to the seven NICER recordings of 2022 (1/8 s, 32 s windows, 0.5-10 keV) must beat the frozen fixed-seconds curve and 'no arrow'.
X3 Does flicker strength add anything once the sliding is there?

## Outcome of the attack, 27 December 2026
X1 PASSED both ways: 1996-2003 to 2004-2011: b 2.25, sliding 610, fixed seconds 753; reverse: b 2.0, 629 against 882.
X2 PASSED: NICER 2022, 35 numbers: frozen sliding 99, b = 1 151, fixed seconds 200, no arrow 227. Predicted flip 0.57 s; seen between 0.44 and 0.79 s. The curve has the right shape, but the NICER arrow is up to three times stronger at the shortest gap, so 99 is not a perfect fit.
X3 YES: what is left goes with flicker strength at the short gaps (rank correlation -0.55 and -0.32): stronger flicker, stronger slow rise and fast fall. The law is not complete.
Papers: Maccarone and Coppi 2002 tried softer states and found them too noisy for conclusions. Thiel et al. 2001 already showed that the asymmetry of Cygnus X-1 depends on state. Scaringi et al. 2014 found the asymmetry tied to a break in the flicker spectrum. The sliding law itself was not found in these searches: new to our knowledge, not proven to be new.
## Seen afterwards in the other four objects (22 recordings): the slow-rise part slides too, best b 2.75 (90% 2.25 to 3.0124999999999957). They have no reversed part. The Cygnus X-1 curve itself does not fit them.
## Y Prediction for the fresh recordings of MAXI J1820+070 (download 15, _141 and later, 60 windows of 16 s or more, none read)
The curve of its 11 old recordings with b = 2.25, frozen (recogniser/slide_J1820_frozen.pkl, sha256 1bafad4687ba0f749c30ddc074dc5d903aec971835e10273aa3a2ca2c24e8eb6), misfits less than its fixed-seconds curve, summed over the fresh recordings.

CORRECTION 28 December 2026: other objects reverse too, see PREDICTIONS_hidden_rhythm.md.

## Outcome of Y, 28 December 2026: PASSED. Eight fresh recordings, 40 numbers: frozen sliding curve 144, frozen fixed-seconds curve 321. CONFIRMED for MAXI J1820+070 (sliding beats fixed; at 144 for 40 numbers the curve is still not exact).
