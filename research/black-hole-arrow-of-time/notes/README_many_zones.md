# Any number of zones: exact formula and proof
Flow: L(t) = sum over zones k of w_k X_1(t-T_k) ... X_k(t-T_k). Matter passes the zones in order, T_k is when it reaches zone k, w_k > 0 its light.
X_i = exp(G_i - s_i^2/2), G_i independent Gaussian with autocovariance R_i. S_u = R_1 + ... + R_u. D_kl = T_l - T_k.

## Exact formula (any number of zones, any strength of flicker)
E[(L(t+g) - L(t))^3] = 3 sum_{k,l,m} w_k w_l w_m exp(S_min(l,m)(D_lm)) [ exp(S_min(k,l)(g+D_kl) + S_min(k,m)(g+D_km)) - exp(S_min(k,l)(g-D_kl) + S_min(k,m)(g-D_km)) ]
Reason: E[L^3] is the same at both times, so the average is 3E[L1 L0^2] - 3E[L1^2 L0], and lognormal averages are exponentials of covariances.

## Theorem: slow rise, fast fall, for any number of zones
If every R_i falls with time and travel is short compared with the gap and the memory, then to first order in the travel time the average cubed change is NEGATIVE, for every choice of light w_k, of memory, and of strength, whenever at least two zones flicker and shine.
Proof. Expand in the T's. The factor S_min(l,m)(D_lm) is the same in both terms, so it only counts at zero order. With r_u = -S_u'(g) > 0 the first-order part is
  12 sum_{k,l,m} w w w E_klm r_min(k,l) (T_k - T_l),  E_klm = exp(S_min(k,l)(g) + S_min(k,m)(g) + S_min(l,m)(0)).
Swap k and l and add, for k < l. What remains is r_k (T_k - T_l) exp(S_k(g)) times
  exp(S_u(g) + S_v(0)) - exp(S_v(g) + S_u(0)),  u = min(k,m) <= v = min(l,m).
The difference of the exponents is the sum over u < i <= v of R_i(0) - R_i(g), which is never negative. T_k - T_l is negative. So every term is <= 0, and m = l gives a strictly negative one. QED

## Where it can fail
Long travel times. With two zones, the wrong sign (skew above 0.001) appears in about 15% of random cases when the inner zone adds a tenth of the outer zone's flicker power or less, 1.2% when it adds ten times more, and 0 of 859 at a hundred times more. The outer flicker is then seen twice, like an echo, and the echo can point either way.
In 5000 disc-like flows (30 zones, travel time set by the zone's own speed) the sign was negative every time. That part is numerical, not proved.

## Checks
- Simulation, 4 zones: agrees at 5 gaps within the errors (largest difference 1.6 standard errors).
- High precision (900 digits), travel time shrunk by 10^300: 0 violations in 300 random chains.

## Real light: the claim that two colours alone show the direction is WITHDRAWN
The blind test on new recordings failed (one of two unused black holes; two thirds were needed). GX 339-4 and MAXI J1348-630 fit an inward flow well; Swift J1727.8-1613 fits neither direction because of a strong pulse; MAXI J1803-298 stays undecided or against. Details in PREDICTIONS_many_zones.md.

## Novelty (26 December 2026)
Searched: OpenAlex (four searches), the web, and the ten papers citing Scaringi et al. 2014. No formula of this kind found. Read through a tool's account, not word for word:
- Scaringi et al. 2014 (arXiv 1409.1223): says in words that the model predicts slower rises than falls. No formula. MUST be credited for the statement.
- Ingram and van der Klis 2013 (arXiv 1306.3823): exact power and lag spectra. No third-order formula in the first 200000 of 277824 characters.
- Larner 2026 (arXiv 2611.08769): exact bispectrum for lognormal noise times an oscillation. No delays, no zones, no time asymmetry. Closest in method.
- Jin et al. 2026 (arXiv 2611.09635): bispectrum of a modulated signal. No delays.
- Maccarone 2013 (10.1093/mnras/stt1546), read in full on 26 December 2026: explains how the bispectrum's phase shows the direction of time. No formula from a flow model. It does expect, in words, slow rises and fast falls from propagation models, because the inner flow is brighter and faster, and it names the calculation from Ingram and van der Klis's method as future work. The expectation is his; the formula and proof here answer that open point.
It also shows that an oscillation (QPO) can carry its own arrow, in either direction, in the same object (GRS 1915+105). The model here has no oscillation, so this is a limit of the real-light test.
- Thiel et al. 2001 (10.1023/A:1011603614800), both pages read on 26 December 2026: measures asymmetry in time Q(m) in Cygnus X-1 (RXTE, 2-14.1 keV) in the low, intermediate and high state. The curves differ by state and the authors propose it for subclassifying states. They say they have no physical interpretation yet. No formula from a flow, no proof, no training on one object to read another, one object only.
  CREDIT: that the arrow in Cygnus X-1 depends on its state was shown there first. Their low state goes to about -0.2 near 0.3 s, their intermediate state is positive (about +0.1) below about 0.15 s. Our reversal in the 142 RXTE recordings must be presented as a confirmation on more data. Their sign convention is not stated on these pages, so signs are not compared.
CREDIT ALSO: the measure used here is, up to a constant factor, the 'time skewness' of Priedhorsky et al. 1979 and Maccarone and Coppi 2002. Maccarone, Coppi and Poutanen 2000 had already suggested, from time lags, slow rises and fast falls with the rise starting earlier in cool light (as reported in Maccarone 2013). So the pattern in two colours is not new; the exact formula, the proof and the test without lags are what is claimed.
Not read: Maccarone, Coppi and Poutanen 2000, Maccarone and Coppi 2002, Thiel et al. 2004 in full (the longer companion is probably Thiel, Romano, Schwarz, Kurths and Timmer 2004, 'Surrogate-based hypothesis test without surrogates' (10.1142/s0218127404010527, abstract only): a statistical test for the Q-statistic, not a flow model), Baxevani et al. 2014 (paywall), Monahan 2020 (paywall).
