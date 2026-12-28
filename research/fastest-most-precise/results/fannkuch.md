# fannkuch-redux n = 9 (fresh benchmark), best of 3

| Language | Seconds | Output |
|---|---|---|
| C (gcc -O2) | 0.017 | 8629 / Pfannkuchen(9) = 30 |
| JavaScript (Node 22) | 0.063 | 8629 / Pfannkuchen(9) = 30 |
| Python 3 (CPython) | 0.386 | 8629 / Pfannkuchen(9) = 30 |
| Indigent, JS VM, fast path (built) | 0.384 | 8629 / Pfannkuchen(9) = 30 |
| Indigent, JS VM, from source | 0.763 | 8629 / Pfannkuchen(9) = 30 |
| Indigent, Java VM (built) | 2.090 | 8629 / Pfannkuchen(9) = 30 |

Second try (counted), n = 10, three interleaved runs: Python median 5.98 s, Indigent median 3.95 s, JavaScript median 0.39 s; all print 73196 Pfannkuchen(10) = 38.
