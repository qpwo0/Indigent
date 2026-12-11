# Sprout — foundation

This folder is the **foundation version** of Sprout, saved on 11 December 2026.
It is tagged `foundation` in this folder's git history; to return to it at any time:

    git checkout foundation

## What's here

| Path | What it is |
|---|---|
| `compiler.sp` | The Sprout compiler, written in Sprout |
| `compiler.seed` | That compiler, compiled by itself (the fixed point) |
| `sprout.js` | The Sprout VM in JavaScript (Node and browsers) |
| `java/SproutVM.java` | The same VM in Java |
| `playground/` | The browser playground; serve the folder and open `index.html` |
| `t5/`, `t6/` | Test programs: the language core, and units and ranges |
| `selftest.js`, `t6test.js`, `javatest.js` | The test runners |
| `bootstrap/` | The retired JavaScript compiler, kept as the reference for `selftest.js` |

## Running

    node sprout.js run t6/units.sp
    cd java && javac SproutVM.java && cp ../compiler.seed . && java SproutVM run ../t6/units.sp

## Checking that this copy is intact

    node selftest.js    # 62 identical, 0 different
    node t6test.js      # 30 as expected, 0 different
    node javatest.js    # needs Java; compile java/SproutVM.java first and put compiler.seed beside it
    node sprout.js build compiler.sp -o /tmp/c.seed && cmp /tmp/c.seed compiler.seed   # the compiler rebuilds itself exactly

`SHA256SUMS` lists a checksum for every file.

## The language at this version

Invented keywords (ven, sil, olo, zo, pas, mor, kel, kan…), indentation blocks, static types,
kels with ! for change, nis/tov contracts, checked indexes and overflow, units of measure (mira),
range types (tal 1 ta 6) proved by the compiler where possible, and unit-generic functions (olo f[u](…)).
