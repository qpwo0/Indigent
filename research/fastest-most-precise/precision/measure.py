# Error in ulps of each tool's exp, log, sin, cos, tan, atan against mpmath at 200 digits.
# Tools: Indigent (JavaScript VM), C's glibc libm (through Python's math module, which calls it).
# 100,000 inputs per function: half random over the natural range, half in hard places.
import math, random, subprocess, sys, os, struct, json
import mpmath
mpmath.mp.dps = 200
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
N = int(sys.argv[1]) if len(sys.argv) > 1 else 100000
SEED = int(sys.argv[2]) if len(sys.argv) > 2 else 20261228
WC = sys.argv[3] if len(sys.argv) > 3 else ""        # a folder of CORE-MATH worst-case lists, to test those instead
OUT = sys.argv[4] if len(sys.argv) > 4 else "precision_before.json"
rng = random.Random(SEED)
def rnd_double(lo_e, hi_e):
    return math.ldexp(1 + rng.random(), rng.randint(lo_e, hi_e)) * rng.choice((1, -1))
def inputs(fn):
    if WC:
        vals = []
        for line in open(os.path.join(WC, fn + ".wc")):
            t = line.split("#")[0].strip().split()
            if not t: continue
            try: vals.append(float.fromhex(t[0]))
            except ValueError: pass
        step = max(1, len(vals) // N)
        return [v for v in vals[::step][:N] if math.isfinite(v)]
    xs = []
    for k in range(N):
        if fn == "exp": x = rng.uniform(-745, 709.7) if k % 2 == 0 else rnd_double(-60, 9)
        elif fn == "log": x = abs(rnd_double(-1074, 1023)) if k % 2 == 0 else 1 + rng.uniform(-1e-3, 1e-3) * rng.random() ** 8
        elif fn in ("sin", "cos", "tan"): x = rng.uniform(-10, 10) if k % 3 == 0 else (rnd_double(-30, 1023) if k % 3 == 1 else math.pi / 2 * rng.randint(1, 10 ** 6) * (1 + rng.uniform(-1e-15, 1e-15)))
        else: x = rnd_double(-60, 60)
        if fn == "exp" and x > 709.7: x = 709.7
        xs.append(x)
    return xs
def ulp_err(y, x, fn):
    f = {"exp": mpmath.exp, "log": mpmath.log, "sin": mpmath.sin, "cos": mpmath.cos, "tan": mpmath.tan, "atan": mpmath.atan}[fn]
    t = f(mpmath.mpf(x))
    if not math.isfinite(y): return 0.0 if (mpmath.isinf(t) or abs(t) > 1.7976931348623157e308) else float("inf")
    if t == 0: return 0.0 if y == 0 else float("inf")
    e = mpmath.floor(mpmath.log(abs(t), 2)); e = max(int(e), -1022)
    u = mpmath.mpf(2) ** (e - 52)
    return float(abs(mpmath.mpf(y) - t) / u)
NAMES = {"exp": "ekp", "log": "lun", "sin": "sen", "cos": "kos", "tan": "tan", "atan": "ata"}
def indigent(fn, xs, vm):
    src = "ven t : kiri()\nsil i : 0\nlum i < t.lar\n    sil j : i\n    lum t[j tai j + 1] =/= \"\\n\"\n        j : j + 1\n    kan nu.%s(t[i tai j] tu dek)\n    i : j + 1\n" % NAMES[fn]
    f = "/tmp/prec_%s.ind" % fn; open(f, "w").write(src)
    out = []
    for c0 in range(0, len(xs), 4000):
        inp = "\n".join(repr(x) for x in xs[c0:c0 + 4000]) + "\n"
        cmd = ["node", os.path.join(ROOT, "indigent.js"), "run", f, inp, "--max-steps", "100000000000"] if vm == "js" else ["java", "-cp", os.path.join(ROOT, "java"), "IndigentVM", "run", f, inp, "--max-steps", "100000000000"]
        p = subprocess.run(cmd, capture_output=True, text=True)
        if p.returncode: raise SystemExit(p.stderr[-500:])
        out += [l for l in p.stdout.split("\n") if l and not l.startswith("Picked")]
    conv = lambda s: float({"infinity": "inf", "-infinity": "-inf", "nan": "nan"}.get(s, s))
    return [conv(s) for s in out]
res = {}
for fn in ["exp", "log", "sin", "cos", "tan", "atan"]:
    xs = inputs(fn)
    ind = indigent(fn, xs, os.environ.get("VM", "js"))
    assert len(ind) == len(xs), (fn, len(ind))
    lib = [getattr(math, fn)(x) for x in xs]
    ei = [ulp_err(y, x, fn) for y, x in zip(ind, xs)]
    el = [ulp_err(y, x, fn) for y, x in zip(lib, xs)]
    row = {"n": len(xs),
           "indigent_max": max(ei), "indigent_wrong_rounding": sum(e > 0.5 for e in ei),
           "glibc_max": max(el), "glibc_wrong_rounding": sum(e > 0.5 for e in el)}
    worst = max(range(len(xs)), key=lambda k: ei[k]); row["indigent_worst_input"] = repr(xs[worst])
    res[fn] = row
    print(fn, json.dumps(row), flush=True)
json.dump(res, open(os.path.join(os.path.dirname(__file__), "..", "results", OUT), "w"), indent=1)
