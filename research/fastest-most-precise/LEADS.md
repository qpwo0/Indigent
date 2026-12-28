# Leads

Each line: what, where, what would test it. Each ends as a result, shown wrong, or waiting for something named.

- L1. Indigent is 2-2.5x slower than CPython although its fast path compiles to JS, which runs 100x faster than CPython: where does the time go (stack machine, list copies, bounds checks, step counting, boxing)? Test: profile nbody under the fast path. (bench/nbody.ind)
- L2. Java VM (8.4 s) is slower than JS fast path (7.1 s) on nbody: test the Java VM on the same profile.
- L3. glibc is correctly rounded on log over all 100,000 inputs but not on exp/sin/cos/tan/atan: consistent with glibc 2.28+ using new exp/log/sin code (Szabolcs Nagy). Not ours to test further; cited as rival only.
- L4. Indigent worst cases cluster at huge arguments for sin/cos/tan (1e121-1e133): fdlibm argument reduction is exact, so the error is in the kernel, as expected.
- L5. glibc sin(0x1.4117573397d42p+941) = 2.4979742583652707e-17 but the true value is 2.49797425837733187e-17: 39,140 ulps off (relative), on this machine's glibc. A huge argument that lands very near a multiple of pi. Test: report to glibc after checking its version and documented bound. Indigent gives the correctly rounded value.

## Endings (2026-12-28)
- L1: result. Time goes to per-instruction checks and number handling; the second fast path removed the stack traffic (7.1 s to 4.9 s). The rest needs the decision named in the README.
- L2: result. The Java VM stays slower than the JS fast path because it has no fast path; the JVM's own JIT already runs it.
- L3: shown not ours to settle; glibc is the rival.
- L4: result. The new functions are correct at huge arguments too (worst cases and MPFR checks).
- L5: waiting: report to glibc after checking its version and its documented error bound.
- Caveman leads (check a loop once; plain number rows): waiting for Alex's decision on skipping provably unneeded checks.
- L6. Compile from source costs about 0.7 s per run (the self-hosted compiler). A cache keyed by the hash of source and compiler (like Python's __pycache__) would remove it; the seed is verified on every load anyway. Waiting: a decision on where a cache may be written.
- L7. Java VM boxes every double (Object[] stack). Waiting: a Java fast path (bytecode generation) or a typed stack; large work.
