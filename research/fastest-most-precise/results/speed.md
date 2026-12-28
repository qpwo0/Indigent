# Speed, best of up to 3 runs, wall clock, 2-core machine

| Benchmark | Language | Seconds | Times slower than C | Same answer as C |
|---|---|---|---|---|
| nbody 500000 | C (gcc -O2) | 0.024 | 1.0 | yes |
| nbody 500000 | Rust (rustc -O) | 0.020 | 0.9 | yes |
| nbody 500000 | Java 21 (JIT) | 0.100 | 4.2 | yes |
| nbody 500000 | JavaScript (Node 22) | 0.080 | 3.4 | yes |
| nbody 500000 | Python 3 (CPython) | 2.966 | 124.6 | yes |
| nbody 500000 | Indigent, JS VM, fast path | 4.739 | 199.1 | yes |
| nbody 500000 | Indigent, JS VM, interpreted | 12.707 | 533.8 | yes |
| nbody 500000 | Indigent, Java VM | 7.439 | 312.5 | yes |
| spectral 500 | C (gcc -O2) | 0.014 | 1.0 | yes |
| spectral 500 | Rust (rustc -O) | 0.014 | 1.0 | yes |
| spectral 500 | Java 21 (JIT) | 0.085 | 6.1 | yes |
| spectral 500 | JavaScript (Node 22) | 0.043 | 3.1 | yes |
| spectral 500 | Python 3 (CPython) | 1.304 | 93.7 | yes |
| spectral 500 | Indigent, JS VM, fast path | 1.805 | 129.7 | yes |
| spectral 500 | Indigent, JS VM, interpreted | 5.478 | 393.7 | yes |
| spectral 500 | Indigent, Java VM | 4.188 | 301.0 | yes |
