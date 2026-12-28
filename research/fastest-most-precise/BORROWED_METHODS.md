# Borrowed methods

## Correct rounding by intervals (borrowed from interval and ball arithmetic)
- Fields: numerical analysis (Ziv 1991, "onion peeling"), reliable computing (interval arithmetic, Moore 1966; ball arithmetic, Arb, Johansson 2017).
- What it does: compute a guaranteed interval around the true value; if both ends round to the same double, that double is the correctly rounded result; otherwise raise the precision and repeat (Ziv).
- Assumes: every step of the interval computation is rigorous (rounding down for lower ends, up for upper ends, series tails bounded). Fooled by: a missed rounding direction or a wrong tail bound; checked here against mpmath on known worst cases.
- Sources: Ziv, ACM TOMS 1991; De Dinechin, Lauter, Muller, Torres, "On Ziv's rounding test", 2013 (not read in full); Lefevre and Muller, worst cases in double precision (not read in full); CORE-MATH project, Sibidanov and Zimmermann (not read in full).

## Speed methods (borrowed from language implementation)
- Stack caching / keeping locals in registers (Ertl, "Stack caching for interpreters", PLDI 1995;
  not read in full): locals kept in JavaScript variables in compiled regions, written back on exit.
  Result: helped n-body and spectral, hurt boids until regions were made loop-aware.
- Region selection around loops (as in trace and region JITs, e.g. LuaJIT, PyPy; Bolz et al. 2009,
  not read in full): a loop is kept whole in one region when it fits. Result: boids back to fast.
- Inlining small leaf functions (Self, Chambers and Ungar 1989, not read in full), with the frame,
  steps and error reports kept exactly as the interpreter's. Result: spectral norm about 25 percent
  faster.
- Type-specialised fast paths (inline caching, Holzle and Ungar 1994): judged unneeded, because the
  helpers already test for plain numbers first and V8 inlines them. Not built.
- Counted: four methods tried, three kept. Region sizes were tuned on programs already measured.
