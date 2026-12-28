# Predictions, written 2026-12-28 before any measurement

## The idea, in one sentence
Indigent is the fastest and the most precise computation tool there is.

## Split into claims that can each be false
- S1. On standard numeric benchmarks, Indigent is at least as fast as every rival tested
  (C compiled with gcc -O2, Rust -O, Java, JavaScript in Node, Python, CPython).
- P1. Indigent's floating-point elementary functions (exp, log, sin, cos, tan, atan) are at
  least as accurate as every rival's, measured in ulps against a 200-digit reference.
- P2. Indigent's exact arithmetic (zan, sef) gives exact results where rivals' built-in
  floating point does not (this one is already known to hold for its own types).

## Predictions (numbers)
- S1 will FAIL. Expected: gcc -O2 is 10 to 100 times faster than Indigent's fastest VM on
  n-body and spectral norm, Java (JIT) 5 to 50 times faster, and Indigent beats CPython.
  Pass for S1 only if Indigent is the fastest or within 10% of the fastest on every benchmark.
- P1 will be roughly a TIE, not a win: Indigent uses fdlibm-quality functions (errors under
  1 ulp), as do Java's StrictMath and glibc. Pass for P1 only if Indigent's worst error is
  no larger than every rival's worst error over the same inputs.
- If P1 ties, the strongest true version to pursue is: results that are correctly rounded
  (worst error 0.5 ulp, the best any double can be) AND bit-identical on both VMs.

## Usable data
- Speed: wall-clock best of 3 runs, same machine (2 cores), same problem size, results
  checked to agree to the printed digits. A benchmark counts only if every language's answer
  agrees.
- Precision: at least 100,000 inputs per function, half random over the natural range and
  half near hard cases (large arguments, near zeros, tiny values); reference mpmath at 200
  digits, error in ulps of the true value.

## Already known or looked at
- The Java VM ran 10M loop iterations in 1.2 s and JS in 2.2 s (earlier this session).
- JS Math.* and Java StrictMath matched bitwise on 200,024 inputs (earlier), so their errors
  will be the same; this says nothing about their accuracy versus the true value.

---
## Outcome, 2026-12-28 (added after measuring; the predictions above are unchanged)
- S1: FAILED, as predicted, but worse than predicted. n-body (500,000 steps): C 0.021 s, Rust 0.017 s,
  JavaScript 0.067 s, Java 0.10 s, CPython 3.07 s, Indigent fast path 7.08 s (about 335 times slower
  than C). Spectral norm (n = 500): C 0.012 s, Indigent fast path 2.74 s (about 226 times slower).
- My prediction that Indigent would beat CPython FAILED: CPython was 2.3 times faster on both.
- Every language gave the same answer to 9 decimals on both benchmarks.
- P1: FAILED, and not a tie as predicted. Over 100,000 inputs per function, against mpmath at
  200 digits (an ulp is one step between neighbouring doubles; 0.5 ulp means correctly rounded):
  | function | Indigent worst (ulp) | Indigent wrongly rounded | glibc worst | glibc wrongly rounded |
  | exp  | 0.843 | 5,658 | 0.503 | 35 |
  | log  | 0.671 | 61    | 0.500 | 0  |
  | sin  | 0.806 | 2,193 | 0.513 | 98 |
  | cos  | 0.803 | 2,186 | 0.513 | 81 |
  | tan  | 0.747 | 2,308 | 0.529 | 160 |
  | atan | 0.750 | 375   | 0.506 | 13 |
  glibc (the C library of this machine) is more precise on every function. Indigent's functions
  are fdlibm's (the same as Java's StrictMath), which promise less than 1 ulp, and that is what
  they deliver.
- Strongest true version to pursue (from the predictions above): correctly rounded results, the
  best any double can be, identical on both VMs. Prediction for it, written now, before building:
  0 wrongly rounded results (worst error at most 0.5 ulp) over a FRESH set of 100,000 inputs per
  function made with a different seed (20270101), plus the published worst cases for correct
  rounding; and identical bits from the JavaScript VM and the Java VM on all of them.
- Correct rounding (the strongest true version), outcome 2026-12-28: CONFIRMED on fresh data.
  100,000 fresh inputs per function (seed 20270101): 0 wrongly rounded, on the JavaScript VM and
  on the Java VM. 20,000 published worst cases per function (an evenly spaced sample of the
  CORE-MATH project's lists): 0 wrongly rounded on both VMs; glibc got 3,765 to 4,841 of each set
  of 20,000 wrong. 24,000 further inputs: the two VMs gave identical text on every one.
