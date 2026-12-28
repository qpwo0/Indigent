# Borrowed methods

## Correct rounding by intervals (borrowed from interval and ball arithmetic)
- Fields: numerical analysis (Ziv 1991, "onion peeling"), reliable computing (interval arithmetic, Moore 1966; ball arithmetic, Arb, Johansson 2017).
- What it does: compute a guaranteed interval around the true value; if both ends round to the same double, that double is the correctly rounded result; otherwise raise the precision and repeat (Ziv).
- Assumes: every step of the interval computation is rigorous (rounding down for lower ends, up for upper ends, series tails bounded). Fooled by: a missed rounding direction or a wrong tail bound; checked here against mpmath on known worst cases.
- Sources: Ziv, ACM TOMS 1991; De Dinechin, Lauter, Muller, Torres, "On Ziv's rounding test", 2013 (not read in full); Lefevre and Muller, worst cases in double precision (not read in full); CORE-MATH project, Sibidanov and Zimmermann (not read in full).
