# Predictions: can Indigent be competitive on speed? Written 2026-12-28, before any change.

## The idea
Indigent can be made competitive with other programming languages in speed and efficiency.

## Pinned down (each can be false)
- C1. Indigent's fastest VM beats CPython (the most used dynamic language) on n-body and on
  spectral norm. Today: 1.5 to 1.6 times slower.
- C2. Indigent's fastest VM is within 10 times of plain JavaScript in Node on both. Today: about
  70 times (n-body 4.7 s against 0.067 s) and 37 times (spectral 1.8 s against 0.049 s).
- C3. Every change keeps results, printed text, errors and step counts identical to the
  interpreter, and both VMs still agree (all suites, fuzzers and attacks pass).
- C4 (efficiency). Memory: Indigent's peak memory on n-body is within 2 times of Node's.

## Predictions, with the rule
- C1 will PASS after the work below (expected 2 to 4 times faster than now). Pass: Indigent's best
  time is below CPython's on both benchmarks, best of 3.
- C2 will FAIL: expected 15 to 30 times slower than JavaScript after the work, because every
  value still lives in generic arrays and every index and overflow is checked. Pass only if
  under 10 times on both.
- C3 must PASS; any difference is a bug and the change is withdrawn.
- C4: expected to PASS (both run in Node). Measured as maximum resident size.

## Methods planned (borrowed; see BORROWED_METHODS.md)
1. Fast paths for the common case inside each instruction (inline caching and type feedback,
   Self/Smalltalk; Holzle and Ungar 1994): a number is handled directly, anything else goes
   through the original code.
2. Locals kept in JavaScript variables inside compiled code (register allocation for a stack
   machine; "stack caching", Ertl 1995), written back on every exit.
3. Check the step budget once per run (done) and once per loop iteration.
Data already seen: the timings in results/speed.md. New timings will be on the same programs,
plus one benchmark never used so far (fannkuch-redux, integers and lists), kept for the end.

---
## Change of method, 2026-12-28, after seeing data (stated openly)
The first timings included compiling the Indigent program from source (about 0.7 s per run, by
Indigent's own self-hosted compiler), while C, Rust and Java were compiled before timing. From now
on the Indigent program is built once before timing, as the others are; the time from source is
reported beside it. This change was made after the data were seen, so results on n-body and
spectral norm are at most "supported"; the fresh benchmark (fannkuch-redux) decides.
- Fresh test, rule written before running it: C1 counts as confirmed only if Indigent (built seed,
  fast path) is faster than CPython on fannkuch-redux n = 9, best of 3, with the same checksum and
  maximum flips. Expected from the two benchmarks above: between 0.7 and 1.3 times CPython's time,
  so either outcome is possible.

## Outcomes, 2026-12-28 (the predictions above are unchanged)
- C1 (beat CPython): SUPPORTED on n-body and spectral norm, where the method was changed after the
  data were seen (built seed: n-body 3.05 s against 3.98 s; spectral 1.15 s against 1.23 s, a thin
  margin). On the fresh benchmark, fannkuch-redux n = 9, it passed its written rule only by
  0.384 s against 0.386 s, which is inside the noise, so it does not confirm. A second, counted try
  at n = 10, three interleaved runs: Indigent median 3.95 s, CPython median 5.98 s. Label: supported
  (beats CPython clearly where computing dominates; ties on short runs, where Node's start-up
  counts), not confirmed.
- C2 (within 10 times of JavaScript): FAILED, as predicted: 44 times (n-body), 27 times (spectral),
  10 times (fannkuch n = 10).
- C3 (identical behaviour): PASSED: every suite, the trusting-trust check, both VMs on the ten
  simulations and the twelve document checks, 0 faults in 20,000 corrupted seeds, 2,117 of 2,117
  hostile seeds identical on both VMs, all fuzzers.
- C4 (memory within 2 times of Node): PASSED: 75 MB against 42 MB on n-body. CPython used 12 MB.
  The Indigent Java VM used 196 MB against plain Java's 43 MB.
- Found on the way: a bug of mine since the first fast path: it looked built-ins up in the wrong
  table, so no built-in call was ever compiled. Fixing it made n-body and boids about 1.8 times
  faster.
