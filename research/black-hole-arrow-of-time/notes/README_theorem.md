# Falling matter leaves an arrow of time: the proof
First question of this project: does pattern recognition have to do with how matter pulled into a black hole behaves, and are there analogies elsewhere?

## Theorem (two stages)
Outer light: w1 (1 + a(t)). Inner light: w2 (1 + a(t-T)) (1 + b(t)). a is the outer disturbance, b the one added further in, T the travel time.
Assume a and b are independent, stationary, and as likely to be positive as negative (sign-symmetric). For the total light L and any gap l:

  E[(L(t+l) - L(t))^3] = 6 w1 w2^2 [Rb(0) - Rb(l)] [Ra(T+l) - Ra(T-l)]     (Ra, Rb: autocorrelations)

## Proof
Write the change as D = G + Q, with G = w1 da + w2 da_T + w2 db and Q = w2 d(a_T b).
1. Any average with an odd number of a's or of b's is zero, by sign symmetry. This removes G^3, G Q^2 and Q^3.
2. What is left is 3 E[G^2 Q]. Only the part of G^2 with one a and one b survives: 2 (w1 da + w2 da_T)(w2 db).
3. Averaging over b: E[db b(t+l)] = Rb(0)-Rb(l), and E[db b(t)] is minus the same. So E[D^3] = 6 w2^2 [Rb(0)-Rb(l)] E[(w1 da + w2 da_T)(a_T(t+l) + a_T(t))].
4. The w2 da_T part gives E[a_T(t+l)^2 - a_T(t)^2] = 0. The w1 part gives w1 [Ra(T+l) - Ra(T-l)]. QED

## What follows
- If memory fades with time (Ra falls as the gap grows), the result is NEGATIVE for every gap and every positive T, w1, w2: slow rise, fast fall.
- It is exactly ZERO without travel time (T = 0), without outer light (w1 = 0), without inner light (w2 = 0), or without the second disturbance. If the disturbances add instead of multiply, Q is absent and it is zero too. All ingredients are needed.
- It is an exact law, not an approximation, for two stages. For many stages the leading-order formula is a sum over pairs. In random chains of 3 to 7 stages with noise faster inwards, the sign was negative in 9933 of 10000 when the light also brightens inwards, and in 9446 of 10000 when it does not have to. That is a numerical finding, not a proof.
- With two colours the arrow tells which stage comes later (double root of a cubic). No time delay has to be measured.

## Checks
- Computer algebra, Gaussian noise: difference between full expansion and formula is 0.
- Simulation, 60 x 1 million steps: matches at five gaps; removing any ingredient gives zero within the errors.
- Indigent, whole numbers only: left and right side equal in 40 of 40 cases (indigent/falling_matter_theorem.ind, results/indigent_theorem_check.csv).

## Real light (NICER)
See PREDICTIONS_theorem.md. The later stage is the hotter one in the four black holes together. UPDATE 26 December 2026: a stricter blind test failed and this claim is withdrawn, see README_many_zones.md.

## The same idea elsewhere
Turbulence: the skew of velocity changes shows which way energy flows between scales (Boffetta, Celani and Vergassola 2000, doi 10.1103/physreve.61.r29, abstract only). There too a third moment points along the flow. This is an analogy, not the same equation.

See README_many_zones.md for the proof for any number of zones and for a tougher test on real light, which one object fails.

## Limits
- The theorem proves what such a flow must do. It does not prove that a black hole's disc is such a flow; the light is consistent with it.
- The arrow shows that disturbances build up along the way. That the way is inwards comes from the colours, assuming hotter gas is further in.
- Two stages fit Cyg X-1 only roughly (misfit 35), as expected for a disc with many stages.
- Not found in two literature searches in this form. The model itself is standard (Lyubarskii 1997; Arevalo and Uttley 2006), and its power spectrum and lags were solved exactly by Ingram and van der Klis 2013 (arXiv 1306.3823). The nearest papers found, known only by their abstracts: Scaringi et al. 2014 and Maccarone 2013 measure or interpret the asymmetry; Mushtukov et al. 2017 treat how fluctuations spread. A full novelty check is still to be done.
