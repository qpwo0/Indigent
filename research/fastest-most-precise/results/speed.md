# Speed, best of up to 3 runs, wall clock, 2-core machine

| Benchmark | Language | Seconds | Times slower than C | Same answer as C |
|---|---|---|---|---|
| nbody 500000 | C (gcc -O2) | 0.027 | 1.0 | yes |
| nbody 500000 | Rust (rustc -O) | 0.019 | 0.7 | yes |
| nbody 500000 | Java 21 (JIT) | 0.105 | 3.9 | yes |
| nbody 500000 | JavaScript (Node 22) | 0.069 | 2.6 | yes |
| nbody 500000 | Python 3 (CPython) | 3.980 | 147.5 | yes |
| nbody 500000 | Indigent, JS VM, fast path | 3.048 | 113.0 | yes |
| nbody 500000 | Indigent, JS VM, interpreted | 13.201 | 489.2 | yes |
| nbody 500000 | Indigent, Java VM | 7.714 | 285.9 | yes |
| nbody 500000 | Indigent, JS VM, fast path, from source | 3.089 | 114.5 | yes |
| spectral 500 | C (gcc -O2) | 0.015 | 1.0 | yes |
| spectral 500 | Rust (rustc -O) | 0.014 | 1.0 | yes |
| spectral 500 | Java 21 (JIT) | 0.107 | 7.2 | yes |
| spectral 500 | JavaScript (Node 22) | 0.043 | 2.9 | yes |
| spectral 500 | Python 3 (CPython) | 1.233 | 83.1 | yes |
| spectral 500 | Indigent, JS VM, fast path | 1.148 | 77.4 | yes |
| spectral 500 | Indigent, JS VM, interpreted | 6.088 | 410.5 | yes |
| spectral 500 | Indigent, Java VM | 3.622 | 244.2 | yes |
| spectral 500 | Indigent, JS VM, fast path, from source | 1.580 | 106.6 | yes |
