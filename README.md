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
| `bootstrap/` | The retired JavaScript compiler and its VM: the reference for `selftest.js` and the independent build for `security/ddc.js` |
| `security/` | Attack, fuzzing and parity tests, and the trusting-trust check |
| `SECURITY.md` | How languages are attacked, what Indigent does about each way in, and what lies outside its reach |

## Running

    node indigent.js run t6/units.ind
    cd java && javac IndigentVM.java && cp ../compiler.seed . && java IndigentVM run ../t6/units.ind

## Security

Every seed is verified before it runs, every run has limits, and the compiler can be rebuilt
independently to prove it matches its source. See `SECURITY.md`; the main checks are:

    node security/ddc.js                 # the trusting-trust check
    node security/attack.js 20000        # hostile and corrupted seeds
    node security/diff-fuzz.js 1500      # random programs, run three independent ways
    node indigent.js verify program.seed # check a seed, and see what it may do, without running it
    node indigent.js reproduce program.seed program.ind   # prove a seed is what its source compiles to

A program can only use the abilities its seed lists and you grant. On the command line, output is
granted; input is granted by giving input text after the file name, or with `--allow input`.

## Checking that this copy is intact

    node selftest.js    # 62 identical, 0 different
    node t6test.js      # 30 as expected, 0 different
    node javatest.js    # needs Java; compile java/IndigentVM.java first and put compiler.seed beside it
    node indigent.js build compiler.ind -o /tmp/c.seed && cmp /tmp/c.seed compiler.seed   # the compiler rebuilds itself exactly

`SHA256SUMS` lists a checksum for every file.

## The language at this version

Invented keywords (ven, sil, olo, zo, pas, mor, kel, kan…), indentation blocks, static types,
kels with ! for change, nis/tov contracts, checked indexes and overflow, units of measure (mira),
range types (tal 1 ta 6) proved by the compiler where possible, unit-generic functions (olo f[u](…)),
and seeds (format 3) that are verified before they run and list every ability they use.
