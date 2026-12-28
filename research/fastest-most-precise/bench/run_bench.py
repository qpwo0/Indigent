# Times n-body and spectral norm in every language, best of 3, and checks that each answer
# agrees with C's to 9 decimals. Writes results/speed.md.
import subprocess, time, os, sys
B = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.abspath(os.path.join(B, "..", "..", ".."))
IND = os.path.join(ROOT, "indigent.js"); JV = os.path.join(ROOT, "java")
def cmds(prog, n):
    ind = os.path.join(B, prog + ".ind")
    # like C, Rust and Java, the Indigent program is built once before timing; "from source" includes the compiling
    seed = os.path.join("/tmp", prog + ".seed")
    subprocess.run(["node", IND, "build", ind, "-o", seed], check=True, capture_output=True)
    cls = "NBody" if prog == "nbody" else "Spectral"
    return [
        ("C (gcc -O2)", [os.path.join(B, prog + "_c"), n]),
        ("Rust (rustc -O)", [os.path.join(B, prog + "_rs"), n]),
        ("Java 21 (JIT)", ["java", "-cp", B, cls, n]),
        ("JavaScript (Node 22)", ["node", os.path.join(B, prog + ".js"), n]),
        ("Python 3 (CPython)", ["python3", os.path.join(B, prog + ".py"), n]),
        ("Indigent, JS VM, fast path", ["node", IND, "run", seed, n, "--max-steps", "100000000000"]),
        ("Indigent, JS VM, interpreted", ["node", IND, "run", seed, n, "--max-steps", "100000000000", "--no-fast"]),
        ("Indigent, Java VM", ["java", "-cp", JV, "IndigentVM", "run", seed, n, "--max-steps", "100000000000"]),
        ("Indigent, JS VM, fast path, from source", ["node", IND, "run", ind, n, "--max-steps", "100000000000"]),
    ]
def norm(out):
    vals = []
    for l in out.split("\n"):
        l = l.strip()
        if not l or l.startswith("Picked up"): continue
        vals.append("%.9f" % float(l))
    return vals
rows = []
for prog, n in [("nbody", sys.argv[1] if len(sys.argv) > 1 else "500000"), ("spectral", sys.argv[2] if len(sys.argv) > 2 else "500")]:
    ref = None
    for name, c in cmds(prog, n):
        best, out = None, None
        reps = 3
        for k in range(reps):
            t = time.perf_counter(); p = subprocess.run(c, capture_output=True, text=True); dt = time.perf_counter() - t
            if p.returncode != 0: out = "FAILED: " + p.stderr[-200:]; break
            out = norm(p.stdout); best = dt if best is None else min(best, dt)
            if dt > 20: break          # a slow one gets fewer runs
        if ref is None: ref = out
        rows.append((prog, n, name, best, out == ref, out))
        print(prog, name, best, out == ref, out, flush=True)
with open(os.path.join(B, "..", "results", "speed.md"), "w") as f:
    f.write("# Speed, best of up to 3 runs, wall clock, 2-core machine\n\n| Benchmark | Language | Seconds | Times slower than C | Same answer as C |\n|---|---|---|---|---|\n")
    for prog in ("nbody", "spectral"):
        c = [r for r in rows if r[0] == prog and r[2].startswith("C ")][0][3]
        for r in [r for r in rows if r[0] == prog]:
            f.write("| %s %s | %s | %s | %s | %s |\n" % (r[0], r[1], r[2], "%.3f" % r[3] if r[3] else "-", "%.1f" % (r[3] / c) if r[3] else "-", "yes" if r[4] else "NO"))
