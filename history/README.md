# History

Earlier stages of the language, kept as they were so the path from the first version to Indigent v1 can be
followed. Nothing here is used by the current compiler, VMs or tests, and these files still use the
language's first name, Sprout, and older syntax.

| Path | What it is |
|---|---|
| `stages/sprout2.js`, `sprout3.js` | Early all-in-one interpreters, before seeds existed |
| `stages/sprout5vm.js` | The first seed VM, before the verifier |
| `stages/sprout.v2.js` | The JavaScript VM at seed format 2 |
| `stages/SproutVM.v2.java` | The Java VM at seed format 2 |
| `stages/compiler.v1.sp`, `compiler.v2.sp` | The self-hosted compiler's source at its first two versions |
| `stages/compiler.v1.seed`, `compiler.v2.seed` | Those compilers, built |
| `early-tests/` | The first test programs, and `reference.js`, the tree-walking interpreter they were checked against |
| `test.js`, `difftest.js` | The first test runner, and the differential test of the seed VM against `reference.js` |
