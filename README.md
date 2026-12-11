# Indigent — foundation

This folder is the **foundation version** of Indigent, saved on 11 December 2026.
It is tagged `foundation` in this folder's git history; to return to it at any time:

    git checkout foundation

The language was first called Sprout. The same version under its old name is tagged
`foundation-sprout`; the only difference is the name.

## What's here

| Path | What it is |
|---|---|
| `compiler.ind` | The Indigent compiler, written in Indigent |
| `compiler.seed` | That compiler, compiled by itself (the fixed point) |
| `indigent.js` | The Indigent VM in JavaScript (Node and browsers) |
| `java/IndigentVM.java` | The same VM in Java |
| `playground/` | The browser playground; serve the folder and open `index.html` |
| `t5/`, `t6/` | Test programs: the language core, and units and ranges |
| `selftest.js`, `t6test.js`, `javatest.js` | The test runners |
| `bootstrap/` | The retired JavaScript compiler, kept as the reference for `selftest.js` |

## Running

    node indigent.js run t6/units.ind
    cd java && javac IndigentVM.java && cp ../compiler.seed . && java IndigentVM run ../t6/units.ind

## Checking that this copy is intact

    node selftest.js    # 62 identical, 0 different
    node t6test.js      # 30 as expected, 0 different
    node javatest.js    # needs Java; compile java/IndigentVM.java first and put compiler.seed beside it
    node indigent.js build compiler.ind -o /tmp/c.seed && cmp /tmp/c.seed compiler.seed   # the compiler rebuilds itself exactly

`SHA256SUMS` lists a checksum for every file.

## The language at this version

Invented keywords (ven, sil, olo, zo, pas, mor, kel, kan…), indentation blocks, static types,
kels with ! for change, nis/tov contracts, checked indexes and overflow, units of measure (mira),
range types (tal 1 ta 6) proved by the compiler where possible, and unit-generic functions (olo f[u](…)).
