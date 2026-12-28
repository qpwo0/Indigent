# Indigent security

No language can be made impenetrable by everything: every system runs on hardware, an operating
system and a host program that it does not control. What Indigent can do, and does, is close every
way in that its own design opens, check each closure with tests that try to break it, and say
plainly what is left outside.

## How languages are attacked, and what Indigent does about it

| How attackers get in | Where it has happened | Indigent |
|---|---|---|
| **Memory errors**: reading or writing past the end of a buffer, using freed memory | Most serious bugs in large C and C++ codebases ([Chromium](https://www.chromium.org/Home/chromium-security/memory-safety/)) | Both VMs are written in memory-safe languages (Java, JavaScript), and Indigent has no pointers, no manual memory and no way to reach the host's memory. |
| **Out-of-bounds indexes, integer overflow, uninitialized values** | Perennial entries on the [CWE Top 25](https://cwe.mitre.org/top25/) | Every index is checked, `tal` arithmetic and shifts are checked for overflow, `zan` and `sef` can't overflow at all, there is no null, the compiler rejects a read before a value is given, and range types (`tal 1 ta 6`) are proved or checked. |
| **Hostile bytecode**: a hand-made compiled file that misuses values to break out of the VM | The reason the [JVM verifies class files](https://docs.oracle.com/javase/specs/jvms/se21/html/jvms-4.html#jvms-4.10) and [WebAssembly validates modules](https://webassembly.github.io/spec/core/valid/index.html) before running them | **The seed verifier** (below) proves every seed safe before a single instruction runs, in both VMs, with identical rules. |
| **Injection**: data that gets run as code (SQL, shell, `eval`, format strings, lookups) | [Log4Shell](https://nvd.nist.gov/vuln/detail/CVE-2021-44228) | Indigent has no `eval`, no shell, no format strings and no way to load code at run time. A program's only contact with the world is its input text and its output text. |
| **Unsafe deserialization**: loading a file that builds live objects or runs code | Python `pickle`, Java serialization gadget chains, JavaScript prototype pollution | Seeds are plain JSON data. Both VMs read them with a strict parser that caps nesting, ignore inherited keys such as `__proto__`, and rebuild a fresh seed only from parts they checked. |
| **Resource exhaustion**: programs or inputs that eat all time, memory or stack | ReDoS, zip bombs, "billion laughs" | A step budget, charged by size for big exact numbers (so a gcd of two huge numbers costs what it really costs); a cap of 1,048,576 bits on every `zan`; a call depth limit (10,000); caps of 16,777,216 characters per text and items per list; a budget of 536,870,912 characters and items made in bulk per run; a 1,000-level limit when printing, comparing or copying nested values; size limits on every part of a seed. The VM keeps its own call stack, so deep recursion never reaches the host's stack. |
| **A sabotaged compiler**: a compiler binary that hides code found in no source and copies itself into every rebuild | Ken Thompson's [*Reflections on Trusting Trust*](https://dl.acm.org/doi/10.1145/358198.358210) (1984) | **Diverse double-compiling** ([David A. Wheeler](https://dwheeler.com/trusting-trust/)): `security/ddc.js` rebuilds the compiler with the separately written bootstrap compiler and VM and requires a byte-for-byte match. |
| **Supply chain**: a compromised dependency or build tool | The [xz backdoor](https://nvd.nist.gov/vuln/detail/CVE-2024-3094), malicious npm and PyPI packages | Indigent has no dependencies at all: one JavaScript file, one Java file using only the standard JDK, and its own compiler. Every file has a SHA-256 checksum in `SHA256SUMS`. |
| **Host faults**: a bug in the VM itself | Every large VM has had them | Defence in depth: anything the host throws while running a program is caught and reported as a clean stop (`VM fault`), never a crash or a stack trace. In all the attack runs below it never fired. |
| **Script injection in the playground** | Cross-site scripting | All program output, errors and code are escaped before they reach the page, and programs run in a Web Worker that the page can stop at any moment. |

## The AI era

AI has changed both sides. Models now find serious bugs in mature software at a scale no team of
people matched, and they also write and run code on people's behalf, which opens new ways in.

| How AI-era attacks work | Indigent |
|---|---|
| **AI-driven bug hunting**: agents that read code, fuzz it and confirm bugs at machine speed | Indigent runs the same methods against itself first. Its attack, fuzzing and differential suites below generate tens of thousands of hostile inputs and random programs, and the trusted core is small enough to audit: one compiler written in Indigent, and two short VMs that must agree with each other. |
| **Trojan Source and hidden text**: direction-changing, zero-width and invisible "tag" characters that make code look different to people and AI reviewers from what actually runs | **The source gate** refuses all of them anywhere in a program, comments and texts included, with the exact line, column and character. Names in code are plain ASCII, so look-alike letters (homoglyphs) can't disguise them. |
| **Prompt injection through output**: a program's output that carries terminal escape codes or hidden instructions for an AI agent reading it | **Safe output**: both command lines show control, direction-changing and invisible characters as visible `\u{...}` escapes unless `--raw-output` is given. The playground does the same. |
| **AI agents running untrusted code** with whatever the host process can do | **Abilities**: a program can do nothing outside its own memory unless its seed lists the ability and the host grants it. Nothing is granted by default. Today the abilities are `input`, `output` and `draw`; the verifier refuses a seed that uses one it doesn't list, and a VM refuses a seed that names an ability it doesn't know. `verify` shows what a program can do before it runs. |
| **Slopsquatting**: attackers publish packages under names that AI assistants invent | Indigent has no package registry and no way to fetch code by name. If modules are ever added, they must be named by the SHA-256 of their content, never by a name someone can register. |
| **Quantum computers** breaking today's signatures | Indigent's trust doesn't rest on signatures at all. **`reproduce`** proves a seed is exactly what its source compiles to by building it again, and `security/ddc.js` does the same for the compiler with an independent toolchain. Both rely only on rebuilding and on SHA-256, which large quantum computers weaken far less than the public-key signatures they break. If releases are signed one day, the plan is NIST's hash-based SLH-DSA (FIPS 205). |

## Design rules that keep it this way

These hold for every future version of Indigent:

1. **Nothing in a seed is trusted.** Every seed is verified before it runs, in every VM, by the same rules.
2. **No ambient authority.** Every new way to reach the world (files, network, clock, randomness) becomes a named ability that seeds must list and hosts must grant. Old VMs refuse abilities they don't know.
3. **No code by name.** Code from elsewhere is identified by the hash of its content.
4. **Builds are reproducible.** The same source and compiler always give the same seed, byte for byte, so anyone can check a seed by rebuilding it.
5. **Programs are deterministic.** The same seed and input give the same output on every VM. There is no hidden clock or randomness, which keeps behaviour auditable and reproducible.
6. **Two independent VMs must agree.** Any change to how programs run is checked against both.
7. **What reviewers see is what runs.** No hidden characters in source, and none passed raw to terminals.

## The seed verifier

Seeds (`.seed` files, Indigent's bytecode) may come from anywhere, so the VMs trust nothing in them.
Since seed format 2, each function states its parameter and result types and each new list states
its item type. Before a seed runs, `verify()` in `indigent.js` and `IndigentVM.java`:

1. checks the structure: every field present with the right kind of value, every size within limits,
   no type that contains itself, list, kor and function types nested no deeper than 64 levels and
   no bigger than 16,384 characters when written out, and kor keys that are only tal, vis, ser or zan;
2. decodes each function, refusing unknown instructions and instructions cut off at the end;
3. follows every path through every function, tracking what kind of value sits in each stack
   position and slot (whole number, real number, ya/nai, text, a list of something, a kor from one
   kind of key to one kind of value, a function value with its exact parameter and result types, a
   particular kel).
   It refuses a seed that could:
   - use a value as the wrong kind: text as a number, a number as a list, a list as a kel;
   - read a slot before it has a value, or touch a slot, constant, function, type or field that doesn't exist;
   - jump outside the code or into the middle of an instruction;
   - underflow its stack, let it grow past 4,096 entries, or reach one point with different stack shapes;
   - call a function, a function value or a built-in with the wrong number or kinds of values;
   - make a function value from the top level, from a kel's own functions, or from a function that
     doesn't exist, or keep more values in it than the function takes;
   - use a key or value of the wrong kind with a kor, or compare function values (they can't be
     compared, so `=`, `ov`, `kon` and `ken` refuse them);
   - fall off the end of a function, or return the wrong kind of result.

Seed format 4 adds kors, function values and the 11 instructions that use them (`KNEW` to
`KCLEAR`, `CLOS`, `CALLV`). Seed format 5 makes `tal` 64-bit: a whole number too big for an
instruction is written as an exact constant `{"tal":"digits"}`, which the verifier accepts only
with nothing but a canonical decimal inside the 64-bit range. `TOREAL` rounds a `tal` into a `dek` on
purpose (`tu dek`); `WIDEN`, which the compiler places wherever a `tal` becomes a `dek` by itself,
stops the program with `PrecisionError` unless the `dek` holds the `tal` exactly. Every whole-number
operation checks overflow at 64 bits in both VMs (and in the bootstrap VM), and a `tal` and a `dek`
compare exactly, so `9007199254740993 = 9007199254740992.0` is `nai` on every VM. A function value keeps copies of the values it uses, so it can't reach
another function's slots; a missing kor key stops the program with `KeyError` in both VMs.

Seed format 6 adds exact numbers. `zan` (a whole number of any size) and `sef` (an exact fraction,
always reduced, with a positive bottom) are new kinds that the verifier tracks like the others, so a
`zan` can never be used where a `sef`, `tal` or `dek` must be. Their constants are written
`{"zan":"digits"}` and `{"sef":"n/d"}`, and the verifier accepts only canonical digits (no signs on
the bottom, no leading zeros, no spaces, no bottom of 0) and refuses any constant bigger than the
size cap. The 58 new built-ins (whole numbers, fractions, bits of `tal` and `zan`, and the
elementary functions) have exact signatures in both VMs. Three rules keep them safe and identical:

- **A size cap.** No `zan`, and neither half of a `sef`, may have more than 1,048,576 bits.
  Anything bigger stops with `OutOfMemoryError` before it is made: a power, a shift or a product is
  checked from its operands' sizes first, so `nu.pot(3 tu zan, 9223372036854775807)` stops at once.
- **Charges by size.** Every operation on a big number adds steps for the work it really does:
  additions by the number of 64-bit words, products and divisions by words times words, and a gcd
  (which every fraction operation does) by 16 steps per pair of words, because Euclid's method takes
  about one division per bit. Writing a big `zan` out in digits and reading one from text are charged
  too. The charges are the same formula in both VMs, so both stop at exactly the same step. Before
  the gcd charge was raised, a loop adding 1/k to a fraction ran for 32 seconds before reaching its
  step budget; it now stops in 67 ms. The JavaScript VM also uses Lehmer's gcd, about four times
  faster than Euclid's on big numbers.
- **The same bits everywhere.** `tu dek` rounds a `zan` or `sef` correctly (to the nearest `dek`,
  ties to even) by the same integer method in both VMs. `exp`, `log`, `sin`, `cos`, `tan` and
  `atan` are correctly rounded: each result is the double nearest the true value, found from an
  interval of whole numbers that surely holds it and refined until both ends round alike (Ziv's
  method). The correctly rounded double is unique, so both VMs give the same bits by definition,
  not by copying one library. Tested on 600,000 fresh inputs, 120,000 published hard cases (the
  CORE-MATH lists) and 21,949 adversarial inputs against MPFR: no result was wrong, on either VM
  (see `research/fastest-most-precise/`). The precision is capped at 4,096 bits, so every call
  takes bounded time; no known input needs more than a few hundred. `atan2` still uses fdlibm's
  method (under 1 ulp), the same in both VMs: StrictMath in Java, `Math.atan2` in JavaScript,
  which matched on 200,024 inputs.
  Shortest-digit printing of a `dek` now matches in both VMs on every number, including the ties
  where Java used to print 17 digits (2^-24, for example).

Building these tests found a real Java bug: shifting a `zan` left by a count near 2^63 overflowed the
size check and returned 0 instead of stopping. It is fixed, and the case is in the attack suite.

Seed format 7 adds simulation. `tri` (a 3D vector of `dek`, which may carry a unit) and `zar` (a
seeded random number generator) are new kinds the verifier tracks like the others, so a `tri` can
never be used where a `dek` must be, nor a `zar` where a list must be. The 26 new built-ins have
exact signatures in both VMs. What makes them safe and identical:

- **Drawing is an ability.** The `gor` built-ins (spheres, boxes, lines, points, frames and plot
  points) work only in a seed that lists `draw` and a host that grants it; the verifier refuses a
  seed that draws without listing it. A frame is one line of JSON that the VM writes itself, the
  same way in both VMs. Nothing a program supplies goes into it as text except checked parts: a
  colour must be a known name or `#rrggbb`, a plot's name may hold only letters, digits, spaces and
  plain marks (no quotes or backslashes), and every number must be finite. A frame holds at most
  100,000 shapes and plot points, and every one counts against the run's memory budget; the
  playground also stops a program that draws more than 64 MB.
- **The same bits everywhere.** `tri` arithmetic is written out in one fixed order in both VMs.
  `zar` is xoshiro128** seeded by splitmix32 in 32-bit integer steps that JavaScript and Java do
  alike; `ati!(a, b)` draws without bias by rejection, over any range of `tal`; `gau!()` and
  `yon!()` use the elementary functions that already give identical bits.
- **The fast path changes nothing but speed.** The JavaScript VM compiles each function of a
  verified seed to JavaScript on the fly. The code for each instruction is the interpreter's own,
  copied from it with the instruction's operands written in, so the results, step counts, errors
  and their lines are the same; calls and returns go back to the interpreter, which keeps the call
  stack and its depth limit. Only whole numbers taken from verified code are written into the
  generated text, never text from the program, so a seed cannot get code of its own run. Where a
  host forbids generating code, everything runs interpreted. Every suite below ran with it on, and
  the Java VM, which has no fast path, agreed with it everywhere. Building it caught one real bug
  before release: a substitution meant for the word `this` in code also changed it inside an error
  message, which the comparison with Java found.

The compiler's own 393 KB seed is verified in about 26 ms. Building the verifier caught one real
inconsistency in the compiler: loop counters were advanced with real-number addition. They now use
checked whole-number addition.

## Checking it yourself

```
node selftest.js            # 62 programs: bootstrap compiler + VM vs the shipped compiler + verifying VM
                            # (3 cases changed on purpose with C's logic are checked against their new results)
node t6test.js              # 30 unit and range cases
node t7test.js              # 31 cases for kors, olo values, gatherings, ov, defaults and named values, on both VMs
node t8test.js              # 26 cases for 64-bit tal, exact comparisons and numbers as ya or nai, on both VMs
node t9test.js              # 28 cases for zan, sef, bits and elementary functions, with their errors, on both VMs
node t10test.js             # 23 cases for tri, zar, exponents and derived-unit roots, with their errors, on both VMs
node sim/run_sims.js        # ten simulations: the same text and the same frames on both VMs
node javatest.js            # 125 cases: the Java and JavaScript VMs give identical results
node security/ddc.js        # the trusting-trust check
node security/attack.js 20000            # hostile seeds and programs, then 20,000 corrupted seeds
DUMP=/tmp/seeds DUMP_ONLY=1 node security/attack.js 1500 && node security/parity.js /tmp/seeds
                            # both VMs give the same result on every hostile and corrupted seed
node security/compiler-fuzz.js 1000     # hostile and random source code fed to the compiler
node security/diff-fuzz.js 1500         # random valid programs, run three independent ways
node security/diff-fuzz.js 1000 23 flex # random programs using the flexible features, on both VMs
python3 security/exact-fuzz.py 150      # random exact arithmetic: Python, the JavaScript VM and the Java VM must agree
node indigent.js verify program.seed    # verify a seed and show what it may do (also: java IndigentVM verify)
node indigent.js reproduce program.seed program.ind   # prove a seed is what its source compiles to
```

Results when this version was made:

- **Simulation (seed format 7):** all 17 new hand-made attacks behave as intended: `tri` and `zar` types claimed as other kinds, a seed that draws with `draw` taken out of its needs, an unknown ability and an overlong unit are refused; a frame with too many shapes, endless frames, colours and plot names that try to break out of the frame's JSON, drawing at nan or infinity, negative sizes and unit vectors of tiny or infinite `tri` all stop cleanly. Across 20,000 corrupted seeds, now drawn also from the `t10` programs and with `tri` and `zar` kinds mixed in, there were no host crashes and no VM faults. Both VMs gave identical results on all 2,117 hostile and corrupted format-7 seeds, and on the ten simulations, frames included.
- **Exact numbers (seed format 6):** all 26 new hand-made attacks behave as intended: 13 forged `zan` and `sef` constants (letters, spaces, leading zeros, a bottom of 0 or below it, two million digits, the wrong JSON kind) and 5 type confusions (a `zan` claimed as a `sef` or `tal`, a `sef` as a `dek`, constants swapped) are all refused; squaring, power, shift and fraction bombs, a fraction whose bottom keeps growing, a two-million-digit text read as a `zan` and a 64-bit shift past 63 bits all stop cleanly. Across 20,000 corrupted seeds, now drawn also from the `t9` programs and with exact constants and kinds mixed in, there were no host crashes and no VM faults. Both VMs gave identical results on all 2,100 hostile and corrupted format-6 seeds. In 6,000 lines of random exact arithmetic (powers, gcds, square roots, bit functions, comparisons, floors and correctly rounded conversions on numbers of up to 80 digits), Python, the JavaScript VM and the Java VM agreed on every line. The 12 programs that check *The edge of mathematics* (see `research/.../edge-of-mathematics/indigent/`) give identical output on both VMs.
- **Hostile seeds:** all 74 hand-made attacks before format 6 behave as intended. Every malformed, type-confused or undeclared-ability seed is refused before it runs, and memory bombs, endless loops and self-holding values stop cleanly. The 21 added for seed format 4 include kors keyed by decimals, kor and function types that contain themselves, a type whose written form doubles 40 times, function values made from the top level, calls of numbers as functions, and compared functions: all refused. The 11 added for seed format 5 include out-of-range, signed, padded and mistyped `tal` constants, `TOREAL` and `WIDEN` on the wrong kinds of values, a `dek` passed where a `tal` must be (all refused), and 64-bit overflow, inexact widening and positions near 2^63 (all stopped cleanly).
- **Corrupted seeds:** across 20,000 randomly corrupted seeds, drawn from programs that use kors, function values and 64-bit numbers, there were no host crashes and no VM faults.
- **Both VMs:** they gave identical results on 1,538 hostile and corrupted format-2 seeds, on 842 format-3 seeds, on 863 format-4 seeds, and on 874 format-5 seeds.
- **Random programs:** all 1,500 random programs (about 15,000 lines) gave identical output and errors from the bootstrap compiler and VM, the self-hosted compiler on the JavaScript VM, and the same compiler on the Java VM. A further 1,000 random programs using kors, olo values, gatherings, `ov`, defaults, named values, positions from the end, 64-bit numbers and numbers as conditions gave identical results on both VMs.
- **Hostile source:** across 1,018 hostile or random sources, including 20,000 nested kors, 3,000 nested olo values and gatherings, and 2,000 literals of up to 40 digits, the compiler never crashed or faulted.
- **Trusting trust:** the independent build matches `compiler.seed` byte for byte.

## What is outside Indigent's reach

- **The machine underneath.** A compromised operating system, Node.js, JVM or browser, or a hardware
  flaw such as Spectre, is below anything a language can defend against.
- **Timing.** Indigent makes no promise that code runs in constant time, so it is not suited to writing
  cryptography that must resist timing attacks.
- **Memory under the budget.** The bulk-allocation budget and per-value caps bound what one run can
  build. A host with very little memory can still run out first; the Java VM then reports a
  `VM fault` stop, while Node.js may end the process.
- **Endless programs on the command line.** The command line has no step limit unless you pass
  `--max-steps N`. The playground always has one.
- **Absolute immunity.** No design can promise that nothing will ever get through. These defences remove whole classes of attack and test the rest hard, but a future bug in a VM, or a new class of attack nobody has thought of yet, stays possible. That is why the VMs are small, two of them must agree, and every check here can be rerun by anyone.
- **Logic mistakes in programs.** Indigent catches many errors, but it cannot tell whether a correct-looking
  program does what its author meant.
