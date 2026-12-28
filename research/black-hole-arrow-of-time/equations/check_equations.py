"""Check every closed-form equation of EQUATIONS.md by computing it two ways. Needs numpy only.
   python3 check_equations.py"""
import numpy as np
r = np.random.default_rng(1); worst = {}
def note(name, a, b): worst[name] = max(worst.get(name, 0), abs(a - b) / max(1e-12, abs(a), abs(b), 1e-3))
for _ in range(2000):
    ta, tb = np.exp(r.uniform(-1.5, 1.5, 2)); T, g = r.uniform(0.01, 3, 2); w = r.uniform(.3, 6); p, q = 1/ta, 1/tb
    Ra = lambda x: np.exp(-p*abs(x)); Rb = lambda x: np.exp(-q*abs(x))
    w1, w2 = r.uniform(.1, 2, 2)
    M = 6*w1*w2**2*(Rb(0)-Rb(g))*(Ra(T+g)-Ra(T-g))
    note("5 closed form", M, -12*w1*w2**2*(1-np.exp(-g*q))*np.exp(-max(g, T)*p)*np.sinh(min(g, T)*p))
    x = np.linspace(1e-4, 40, 400001); f = lambda x: (1-np.exp(-x*q))*np.exp(-np.maximum(x, T)*p)*np.sinh(np.minimum(x, T)*p)
    if _ < 100: note("6 strongest arrow", f(x).max(), f(max(T, tb*np.log(1+ta/tb))))
    C = lambda x: np.exp(-np.maximum(x, T)*p)*np.sinh(np.minimum(x, T)*p)
    if _ < 100: note("7 delay peaks at T", C(x).max(), C(T))
    note("8 pure rhythm", np.cos(w*(T+g))-np.cos(w*(T-g)), -2*np.sin(w*T)*np.sin(w*g))
    T2 = r.uniform(.02, .95)*np.pi/2/w; g0 = (np.pi-np.arctan(np.tanh(T2*p)/np.tan(w*T2)))/w
    if g0 > T2:
        R = lambda x: np.exp(-p*abs(x))*np.cos(w*x); note("9 flip of a fading rhythm", 1+R(T2+g0)-R(T2-g0), 1)
# many zones: exact formula against made-up light, gap 3 steps
def many(w, T, s2, tau, g):
    n = len(w); S = lambda k, x: sum(s2[i]*np.exp(-abs(x)/tau[i]) for i in range(k+1)); o = 0
    for k in range(n):
        for l in range(n):
            for m in range(n):
                o += w[k]*w[l]*w[m]*np.exp(S(min(l, m), T[m]-T[l]))*(np.exp(S(min(k, l), g+T[l]-T[k])+S(min(k, m), g+T[m]-T[k]))-np.exp(S(min(k, l), g-T[l]+T[k])+S(min(k, m), g-T[m]+T[k])))
    return 3*o
w, T, s2, tau = [.3, .4, .5], [0, 4, 7], [.06, .08, .1], [40., 15., 6.]; N = 400000; res = []
for rep in range(24):
    X = np.zeros((3, N))
    for i in range(3):
        a = np.exp(-1/tau[i]); e = r.normal(size=N)*np.sqrt(s2[i]*(1-a*a)); y = 0.0; out = np.empty(N)
        for t in range(N): y = a*y+e[t]; out[t] = y
        X[i] = out-s2[i]/2
    L = sum(w[k]*np.exp(sum(np.roll(X[i], T[k]) for i in range(k+1))) for k in range(3)); L = L[50:]
    res.append(((L[8:]-L[:-8])**3).mean())
res = np.array(res); e = res.std(ddof=1)/24**.5
for k, v in worst.items(): print("%-28s largest relative difference %.1e" % (k, v))
print("%-28s formula %.5f, made-up light %.5f +- %.5f" % ("4 many zones", many(w, T, s2, tau, 8), res.mean(), e))
