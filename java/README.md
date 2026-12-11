# Indigent, with its VM in Java

- `IndigentVM.java`: the Indigent VM, disassembler and command line (about 820 lines, standard JDK only). This is the only file in a language other than Indigent.
- `compiler.seed`: the Indigent compiler, written in Indigent and compiled by itself.
- `compiler.ind`: the compiler's source.
- `examples/`: test programs.

```
javac IndigentVM.java
java IndigentVM run examples/hello.ind
java IndigentVM run program.ind some input text      (read it in the program with kiri())
java IndigentVM build program.ind -o program.seed
java IndigentVM run program.seed
java IndigentVM dis program.ind                       (shows the bytecode)
java IndigentVM verify program.seed                  (checks a seed and shows what it may do)
java IndigentVM reproduce program.seed program.ind   (proves a seed is what its source compiles to)
java IndigentVM run program.ind --allow input        (grants input; output is always granted)
java IndigentVM run program.ind --max-steps 1000000  (stops a program after that many steps)
java IndigentVM build compiler.ind -o compiler.seed   (the compiler rebuilds itself, byte for byte)
```

`compiler.seed` is looked for in `$INDIGENT_HOME`, next to `IndigentVM.class`, then in the current folder.

## Units and ranges

```
mira m
mira s
mira km : 1000 m
ven v : 42.195 km / 7200.0 s        ~ 0.0058604166666666665 km/s
olo die(face tal 1 ta 6) ru ser : "rolled [face]"
olo hyp[u](a dek u, b dek u) ru dek u : nu.kar(a * a + b * b)
```

See `examples/units.ind`, `examples/ranges.ind` and `examples/narrow.ind`.
