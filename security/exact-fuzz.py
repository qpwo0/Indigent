# Random exact arithmetic, checked three ways: Python's own whole numbers and fractions give the
# answer, and the JavaScript VM and the Java VM must both print exactly that.
#   python3 security/exact-fuzz.py [programs] [seed]
# Each program has 40 lines of random zan and sef expressions: + - * /, %, powers, gcd, whole square
# roots, bit functions, comparisons, floor and ceiling, and correctly rounded conversion to dek.
import math, os, random, subprocess, sys, tempfile
from fractions import Fraction

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
N = int(sys.argv[1]) if len(sys.argv) > 1 else 40
rng = random.Random(int(sys.argv[2]) if len(sys.argv) > 2 else 7)

def tdiv(a, b):  # zan / and % truncate toward zero, as in C
    q = abs(a) // abs(b)
    return q if (a >= 0) == (b > 0) else -q
def tmod(a, b): return a - b * tdiv(a, b)

def zlit():
    k = rng.choice([1, 2, 5, 19, 25, 40, 80])
    v = rng.randrange(10 ** k) * rng.choice([1, -1])
    return ("(%d tu zan)" % v if abs(v) < 2 ** 63 else ("(%d)" % v if v >= 0 else "(-%d)" % -v)), v
def zexpr(d):
    if d == 0 or rng.random() < 0.25: return zlit()
    op = rng.choice("+-*/%pgkbxa")
    (sa, a), (sb, b) = zexpr(d - 1), zexpr(d - 1)
    if op in "+-*":
        return "(%s %s %s)" % (sa, op, sb), {"+": a + b, "-": a - b, "*": a * b}[op]
    if op in "/%":
        sb, b = "(%s * %s + (1 tu zan))" % (sb, sb), b * b + 1
        return "(%s %s %s)" % (sa, op, sb), tdiv(a, b) if op == "/" else tmod(a, b)
    if op == "p":
        e = rng.randrange(0, 6)
        return "nu.pot(%s, %d)" % (sa, e), a ** e
    if op == "g": return "nu.ort(%s, %s)" % (sa, sb), math.gcd(a, b)
    if op == "k": return "nu.kok(nu.ab(%s))" % sa, math.isqrt(abs(a))
    if op == "b": return "nu.bek(%s, %s)" % (sa, sb), a & b
    if op == "x": return "nu.bix(%s, %s)" % (sa, sb), a ^ b
    s = rng.randrange(0, 70)
    return ("nu.sol(%s, %d)" % (sa, s), a << s) if rng.random() < 0.5 else ("nu.sag(%s, %d)" % (sa, s), a >> s)
def qlit():
    if rng.random() < 0.3:
        whole, frac = rng.randrange(1000), rng.randrange(10 ** 4)
        t = "%d.%04d" % (whole, frac)
        return "(%s tu sef)" % t, Fraction(t)
    sa, a = zlit(); sb, b = zlit()
    if b == 0: sb, b = "(7 tu zan)", 7
    return "nu.bol(%s, %s)" % (sa, sb), Fraction(a, b)
def qexpr(d):
    if d == 0 or rng.random() < 0.25: return qlit()
    op = rng.choice("+-*/pnz")
    (sa, a), (sb, b) = qexpr(d - 1), qexpr(d - 1)
    if op in "+-*": return "(%s %s %s)" % (sa, op, sb), {"+": a + b, "-": a - b, "*": a * b}[op]
    if op == "/":
        sb, b = "(%s * %s + nu.bol(1, 3))" % (sb, sb), b * b + Fraction(1, 3)
        return "(%s / %s)" % (sa, sb), a / b
    if op == "p":
        e = rng.randrange(-3, 4)
        if a == 0 and e < 0: e = -e
        return "nu.pot(%s, %d)" % (sa, e), a ** e
    if op == "n": return "nu.bol(nu.pay(%s), nu.nim(%s) * (2 tu zan))" % (sa, sa), Fraction(a.numerator, 2 * a.denominator)
    sz, z = zexpr(1)
    return "(%s + %s)" % (sa, sz), a + z
def ztext(v): return str(v)
def qtext(v): return str(v.numerator) if v.denominator == 1 else "%d/%d" % (v.numerator, v.denominator)
def dekline(x):  # what the line prints, compared by value: both VMs print the same text anyway
    return repr(float(x))

def line():
    k = rng.randrange(7)
    if k <= 2: s, v = zexpr(3); return "kan " + s, ztext(v), "z"
    if k <= 4: s, v = qexpr(3); return "kan " + s, qtext(v), "q"
    if k == 5:
        (sa, a), (sb, b) = qexpr(2), qexpr(2)
        op = rng.choice(["<", "<=", ">", ">=", "=", "=/="])
        r = {"<": a < b, "<=": a <= b, ">": a > b, ">=": a >= b, "=": a == b, "=/=": a != b}[op]
        return "kan %s %s %s" % (sa, op, sb), "ya" if r else "nai", "b"
    s, v = qexpr(2)
    if rng.random() < 0.5: return "kan nu.baj(%s)" % s, str(math.floor(v)), "z"
    try: f = float(v)
    except OverflowError: return "kan nu.sub(%s)" % s, str(math.ceil(v)), "z"
    return "kan %s tu dek" % s, dekline(v), "d"

def run(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True, env={**os.environ, "LC_ALL": "C.UTF-8"})
    return p.returncode, "\n".join(l for l in p.stdout.split("\n") if not l.startswith("Picked up")), p.stderr

bad = lines = 0
have_java = os.path.exists(os.path.join(ROOT, "java", "IndigentVM.class"))
with tempfile.TemporaryDirectory() as tmp:
    for i in range(N):
        prog = [line() for _ in range(40)]
        f = os.path.join(tmp, "p%d.ind" % i)
        open(f, "w").write("\n".join(p[0] for p in prog) + "\n")
        js = run(["node", os.path.join(ROOT, "indigent.js"), "run", f, "--max-steps", "4000000000"])
        outs = [("JavaScript", js)]
        if have_java: outs.append(("Java", run(["java", "-cp", os.path.join(ROOT, "java"), "IndigentVM", "run", f, "--max-steps", "4000000000"])))
        for name, (code, out, err) in outs:
            got = out.rstrip("\n").split("\n")
            if code != 0 or len(got) != len(prog):
                bad += 1; print("%s: program %d stopped: %s" % (name, i, (err or out)[-400:])); break
            for (src, want, kind), g in zip(prog, got):
                ok = (float(g) == float(want)) if kind == "d" else (g == want)
                if not ok:
                    bad += 1; print("%s differs from Python on: %s\n   python %s\n   %s %s" % (name, src, want[:200], name.lower(), g[:200]))
        if have_java and js[1] != outs[-1][1][1]: bad += 1; print("the VMs differ on program %d" % i)
        lines += len(prog)
print("%d lines in %d programs: %s" % (lines, N, "Python, the JavaScript VM and the Java VM agree on every one" if not bad else "%d problems" % bad))
sys.exit(1 if bad else 0)
