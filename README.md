# Indigent — foundation claude

This folder holds Indigent, saved on 11 December 2026. Each saved stage is a tag in this
folder's git history:

| Tag | What it added |
|---|---|
| `foundation` | the language, its self-hosted compiler, and the JavaScript and Java VMs |
| `hardened` | the seed verifier, resource limits, fault containment and the trusting-trust check |
| `ai-era` | abilities, the source gate, safe output, reproducible builds and differential fuzzing |
| `flexible` | kors, olo values, gatherings, `ov`, defaults, named values and positions from the end |
| `c-logic` | 64-bit `tal`, numbers as conditions, `ya`/`nai` as 1/0, exact `tal`/`dek` comparisons |
| `exact` | `zan` and `sef` (exact whole numbers of any size and exact fractions), bits, elementary functions, a faster VM, and the checks of *The edge of mathematics* |
| `simulation` | `tri` vectors with units, seeded `zar` random numbers, drawing with `gor` (3D view and plots), number exponents, the fast path, and ten simulations |
| `precise` | correctly rounded exp, log, sin, cos, tan and atan on both VMs, a faster fast path, and the speed and precision study |

To return to a stage at any time, for example the foundation:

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
| `playground/` | The browser playground, with a 3D view and plots (`scene.js`, no libraries); serve the folder and open `index.html` |
| `t5/` … `t10/` | Test programs: the language core; units and ranges; the flexible features; C's logic; exact numbers; simulation |
| `selftest.js`, `t6test.js` … `t10test.js`, `javatest.js` | The test runners |
| `sim/` | Ten simulations (orbits, balls, Lorenz, spring, heat, ripples, Monte Carlo, boids, epidemic, Life) and `run_sims.js`, which runs them on both VMs |
| `research/.../edge-of-mathematics/indigent/` | Indigent programs that check every computable claim in *The edge of mathematics: eleven frontiers*, on both VMs |
| `java/examples/` | Example programs for the Java VM |
| `releases/` | `indigent-v1.zip` and the earlier `sprout-foundation.zip` |
| `history/` | Earlier stages of the language (Sprout), kept for reference; not used by anything current |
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
    python3 security/exact-fuzz.py 150   # random exact arithmetic, checked against Python
    node indigent.js verify program.seed # check a seed, and see what it may do, without running it
    node indigent.js reproduce program.seed program.ind   # prove a seed is what its source compiles to

A program can only use the abilities its seed lists and you grant. On the command line, output is
granted; input is granted by giving input text after the file name, or with `--allow input`.

## Checking that this copy is intact

    node selftest.js    # 59 identical, 3 changed on purpose, 0 different
    node t6test.js      # 30 as expected, 0 different
    node t7test.js      # 31 as expected, and the same on the Java VM (needs Java, as below)
    node t8test.js      # 26 as expected, and the same on the Java VM
    node t9test.js      # 28 as expected, and the same on the Java VM
    node t10test.js     # 23 as expected, and the same on the Java VM
    node sim/run_sims.js  # the ten simulations: the same text and frames on both VMs
    node javatest.js    # needs Java; compile java/IndigentVM.java first and put compiler.seed beside it
    node indigent.js build compiler.ind -o /tmp/c.seed && cmp /tmp/c.seed compiler.seed   # the compiler rebuilds itself exactly

`SHA256SUMS` lists a checksum for every file.

## The language at this version

Invented keywords (ven, sil, olo, zo, pas, mor, kel, kan…), indentation blocks, static types,
kels with ! for change, nis/tov contracts, checked indexes and overflow, units of measure (mira),
range types (tal 1 ta 6) proved by the compiler where possible, unit-generic functions (olo f[u](…)),
and seeds (format 7) that are verified before they run and list every ability they use.

Since the `flexible` tag:

    ven count [ser -> tal] : [->]                 ~ a kor: values found by key
    count["cat"] : count.aho("cat", 0) + 1        ~ aho: the value, or a fallback
    ven twice : olo(x tal) : x * 2                ~ a function as a value
    olo apply(f olo(tal) ru tal, v tal) ru tal : f(v)
    ven odd : [n pas n ov 1 ta 9 zo n % 2 = 1]   ~ a gathering
    kan [n -> n * n pas n ov odd]                 ~ a kor gathering
    kan 7 ov odd                                  ~ is it there?
    kan odd[-1]                                   ~ the last item
    olo greet(name ser, mark ser : "!") ru ser : "hi " + name + mark
    kan greet(mark: "?", name: "Bo")              ~ named values, in any order

Since the `c-logic` tag:

    kan 9223372036854775807                       ~ tal is 64-bit, and overflow stops the program
    lum left                                      ~ a number as a condition: nai only when it is 0
    passed : passed + (m >= 50)                   ~ ya and nai are 1 and 0 beside numbers
    kan 9007199254740993 = 9007199254740992.0     ~ nai: a tal and a dek compare exactly
    kan 9007199254740993 tu dek                   ~ tu dek rounds on purpose
    ven d dek : 9007199254740993                  ~ stops: by itself a tal becomes a dek only exactly

Since the `exact` tag:

    ven f : 12345678901234567890123                ~ too big for a tal, so it is a zan: exact, any size
    sil n zan : 1
    pas i ov 1 ta 100
        n : n * i                                 ~ 100! exactly, all 158 digits
    ven a sef : 0.1                               ~ a sef is an exact fraction: 0.1 is 1/10
    kan a + 0.2 = 0.3                             ~ ya (with dek it is nai)
    kan nu.bol(6, -8)                             ~ -3/4: always reduced
    kan nu.pot(nu.bol(1, 2), 20)                  ~ 1/1048576
    kan nu.bol(1, 3) tu dek                       ~ correctly rounded: 0.3333333333333333
    kan 0.1 tu sef                                ~ 1/10; a dek variable tu sef gives its exact binary value
    kan nu.ort(f, 1000)                           ~ gcd
    kan nu.kok(f)                                 ~ whole square root
    kan nu.bek(6, 3)                              ~ bits: and, also bul, bix, bot, sag, boy
    kan nu.sol(1, 62)                             ~ shift left, checked for overflow
    kan nu.say(255)                               ~ count of ones
    kan nu.ekp(1.0)                               ~ e, the same bits on every VM; also lun, sen, kos, tan, ata, ata2

A `dek` never becomes exact by itself, and an exact number never becomes a `dek` by itself:
mixing them asks you to write `tu sef` or `tu dek`. A decimal written out next to a `sef` is taken
exactly (`price * 1.24`). Every `zan` is capped at 1,048,576 bits, and big numbers cost steps by size.

Since the `simulation` tag:

    mira m
    mira s
    ven g : tri(0.0, -9.81, 0.0) * 1.0 m/s^2      ~ a tri is a 3D vector; this one is in m/s^2
    sil p : tri(0.0, 10.0, 0.0) * 1.0 m
    sil v : tri(4.0, 0.0, 1.0) * 1.0 m/s
    ven dt : 0.01 s
    lum p.y > 0.0 m
        v : v + g * dt                            ~ m/s^2 times s is m/s: the compiler checks it
        p : p + v * dt
        gor.top(p, 0.2 m, "red")                  ~ draw a sphere
        gor.kar()                                 ~ show this frame
    kan nu.ab(v)                                  ~ a tri's length; also nu.nok, nu.kru, nu.yon
    ven r : zar(42)                               ~ random numbers, the same on every run and VM
    kan r.ses!()                                  ~ also ati!(a, b), gau!() and yon!()
    kan 6.674e-11                                 ~ numbers can have exponents

A program that draws lists the `draw` ability. On the command line, `--scene frames.jsonl` grants it
and writes each frame as one line of JSON. The JavaScript VM compiles long-running functions to
JavaScript on the fly (`runSeed(seed, out, { jit: false })` turns this off); the results and step
counts are the same either way.

Since the `precise` tag: `nu.ekp`, `nu.lun`, `nu.sen`, `nu.kos`, `nu.tan` and `nu.ata` are
correctly rounded, the best a `dek` can be, and the same on both VMs. The JavaScript VM's fast path
also compiles runs of simple instructions without the stack. How Indigent compares with C, Rust,
Java, JavaScript and Python on speed and precision, measured, is in `research/fastest-most-precise/`:
it is far from the fastest, and its maths functions are now more precise than this machine's C
library.

