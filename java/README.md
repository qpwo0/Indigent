# Sprout, with its VM in Java

- `SproutVM.java`: the Sprout VM, disassembler and command line (about 820 lines, standard JDK only). This is the only file in a language other than Sprout.
- `compiler.seed`: the Sprout compiler, written in Sprout and compiled by itself.
- `compiler.sp`: the compiler's source.
- `examples/`: test programs.

```
javac SproutVM.java
java SproutVM run examples/hello.sp
java SproutVM run program.sp some input text      (read it in the program with kiri())
java SproutVM build program.sp -o program.seed
java SproutVM run program.seed
java SproutVM dis program.sp                       (shows the bytecode)
java SproutVM build compiler.sp -o compiler.seed   (the compiler rebuilds itself, byte for byte)
```

`compiler.seed` is looked for in `$SPROUT_HOME`, next to `SproutVM.class`, then in the current folder.

## Units and ranges

```
mira m
mira s
mira km : 1000 m
ven v : 42.195 km / 7200.0 s        ~ 0.0058604166666666665 km/s
olo die(face tal 1 ta 6) ru ser : "rolled [face]"
olo hyp[u](a dek u, b dek u) ru dek u : nu.kar(a * a + b * b)
```

See `examples/units.sp`, `examples/ranges.sp` and `examples/narrow.sp`.
