# Is Indigent the fastest and most precise computation tool?

**Verdict: false as stated.** It is not the fastest, and before this work it was not the most
precise either. What is now true, and was confirmed on fresh data: **Indigent's exp, log, sin,
cos, tan and atan are correctly rounded** (every result is the double closest to the true value,
the best a double can be), and the two VMs give the same bits. That ties the best libraries in
the world (CORE-MATH, LLVM libc) and beats this machine's C library, which rounds thousands of the
published hard cases wrongly.

| Claim | Label | Evidence |
|---|---|---|
| S1. Indigent is at least as fast as every rival | **Withdrawn (false)** | n-body: C 0.02 s, Indigent 4.9 s (about 210 times slower); spectral norm: about 130 times slower. Rust, JavaScript and Java are also far faster. CPython is 1.5 times faster. `results/speed.md` |
| S1'. Indigent could become the fastest | **Cannot be, by design** | The JavaScript VM runs on JavaScript, so it can never beat plain JavaScript, which is 3 to 4 times slower than C here. Indigent's own rule is not to compile to C, and it checks every index, every overflow and a step budget, which C does not. |
| P1. Its maths functions were the most precise | **Withdrawn (false)** | Before this work: up to 0.84 ulp error and up to 5,658 wrong roundings per 100,000 inputs; glibc did better on every function. `results/precision_before.json` |
| P1'. They are now correctly rounded | **Confirmed** | Prediction written first (`PREDICTIONS_speed_precision.md`); 100,000 fresh inputs per function: 0 wrong, on both VMs; 20,000 published worst cases per function (CORE-MATH's lists): 0 wrong on both VMs, against 3,765 to 4,841 wrong for glibc; 21,949 adversarial inputs: identical to MPFR's correctly rounded result. |
| P1''. The two VMs give the same bits | **Confirmed** | 24,000 inputs compared directly: 0 differences; and it follows from P1', since the correctly rounded double is unique. |
| P2. zan and sef are exact | **Supported** (earlier work) | `security/exact-fuzz.py`: Python, both VMs agree on every line. |

## What was done
1. Six benchmarks in six languages, every answer checked to agree to 9 decimals (`bench/`).
2. A second fast path: runs of simple instructions compiled to JavaScript temporaries, with the step
   budget checked once per run and the exact path used when a run could cross it. n-body went from
   7.1 s to 4.9 s, spectral norm from 2.7 s to 1.9 s, with identical results and step counts.
3. Correctly rounded functions, borrowed from interval arithmetic (Moore, 1966; ball arithmetic in
   Arb, Johansson, 2017) and Ziv's rounding test (Ziv, 1991): an interval of whole numbers that
   surely holds the true value, made again at twice the precision until both ends round to the
   same double. Cost: 13 to 29 microseconds more per call than before.
4. Along the way: the old `exp(1)` was one ulp too high (2.7182818284590455; the true e rounds to
   2.718281828459045), and glibc's sin was found 39,140 ulps off at one huge argument (lead L5).

## Limits, each with what would settle it
- atan2 is still fdlibm's (under 1 ulp, not correctly rounded). Settled by: the same method with
  its quadrant rules; not done yet.
- Speed: a third of the remaining cost is checks C does not make. Settled by: a decision from
  Alex on whether Indigent may skip a check it can prove unnecessary (for example an index that a
  loop proves in range), and then that compiler work, measured the same way.
- Every claim about the real machine could be reopened by a new rival or a new benchmark; that is
  how measurement works, not a gap.

## The caveman step
"Thing slow. Every little step, it looks: is this a number? is this place in the box? have I
walked too far? Other tools don't look. Look less, go faster. But looking is why it never breaks."
Ideas from it: check a whole loop once instead of each step (needs proof the loop stays inside);
keep number lists as plain number rows; count steps per loop, not per step (done, per run). The
first two are kept as leads, waiting for the decision above.

## Credits
Correct rounding and Ziv's test: Ziv (IBM, 1991); De Dinechin, Lauter, Muller and Torres (2013,
not read in full); Lefevre and Muller, worst cases in double precision (not read in full). The
worst-case lists: the CORE-MATH project, Sibidanov and Zimmermann. Interval arithmetic: Moore.
References used here: mpmath at 200 digits and MPFR through gmpy2.

## Second round: competitive with other languages? (2026-12-28)
Predictions in `PREDICTIONS_competitive.md`, written before any change.

| Claim | Label | Evidence |
|---|---|---|
| C1. Faster than CPython | **Supported** | built seed: n-body 3.05 s against 3.98 s, spectral 1.15 s against 1.23 s; fresh fannkuch n = 9 a tie (0.384 s against 0.386 s); n = 10: 3.95 s against 5.98 s (medians). |
| C2. Within 10 times of JavaScript | **Withdrawn (false)** | 44, 27 and 10 times slower |
| C3. Nothing else changes | **Passed** | every suite, fuzzer and attack; both VMs identical |
| C4. Memory within 2 times of Node | **Passed** | 75 MB against 42 MB |

What changed in the JavaScript VM's fast path: locals live in JavaScript variables; regions keep
loops whole; calls to small functions that call nothing run inside compiled code, and the
straight ones are written in place; and a lookup bug that kept every built-in call out of compiled
code was fixed. Results, step counts, errors and their call chains are identical to the
interpreter's, checked at the step limit right on calls and returns.

Honest limits:
- Start-up: running from source costs about 0.7 s more, because Indigent's compiler is itself an
  Indigent program running on the VM. Build once (`node indigent.js build`) to avoid it.
- The Java VM has no fast path and is 2 to 3 times slower than the JS VM.
- The hosted playground may forbid generated code; there everything runs interpreted.
- C1 is not confirmed: the fresh benchmark tied at its first size.
