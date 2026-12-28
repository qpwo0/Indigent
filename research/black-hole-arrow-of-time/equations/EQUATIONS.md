# The equations

Everything this research can put into a formula, with the standing of each one. Companion to the article [Black hole light climbs slowly and falls fast](https://www.thinkingworld.org/p/black-hole-light-climbs-slowly-falls-fast/).

This page has two separate parts: the black hole equations (1 to 16), and [Current edge of mathematics](#current-edge-of-mathematics), a different project.

**Standing**

- **Proven**: checked by machine in Lean, with no gaps. It holds in the model, under the assumptions named.
- **Derived**: worked out by hand and checked by numbers.
- **Measured**: read from real recordings. It can change with more data.
- **Fitted**: a recipe that matches one object, with adjustable settings.

**Symbols**

| Symbol | Meaning |
|---|---|
| $L(t)$ | light at time $t$ |
| $g$ | gap between the two moments compared, $g>0$ |
| $T$ | travel time from the outer to the inner zone |
| $w_1, w_2$ | brightness of the outer and the inner zone |
| $a(t), b(t)$ | outer (slow) and inner (fast) flicker, independent, steady, as often up as down |
| $R_a(x), R_b(x)$ | how alike each flicker is to itself after a time $x$ (autocovariance) |
| $\tau_a, \tau_b$ | memory times of the outer and the inner flicker |
| $f_q$ | the slow quarter: a quarter of the flicker power lies below this frequency |

## 1. The arrow

```math
M(g)=\big\langle\,[L(t+g)-L(t)]^3\,\big\rangle ,\qquad A(g)=\frac{M(g)}{\sigma_L^{3}}
```

$A<0$: slow rise, fast fall. $A>0$: the reverse. $\sigma_L$ is the spread of the light. This measure is known as time skewness (Priedhorsky and colleagues 1979; Maccarone and Coppi 2002).

If the source looks the same with the film reversed, then $M(g)=0$ for every $g$. **Proven** (`FromNoise.lean`).

## 2. The falling matter equation

Light of two zones, where disturbances travel inwards and multiply:

```math
L(t)=w_1\,[1+a(t)]+w_2\,[1+a(t-T)]\,[1+b(t)]
```

```math
\boxed{\,M(g)=6\,w_1w_2^{2}\,\big[R_b(0)-R_b(g)\big]\,\big[R_a(T+g)-R_a(T-g)\big]\,}
```

**Proven**, exact for every travel time and gap (`FallingMatter.lean`, for repeating patterns of whole numbers; fractions follow by a common denominator, real numbers by continuity). The spread is

```math
\sigma_L^2=w_1^2R_a(0)+w_2^2\Big\{[1+R_a(0)][1+R_b(0)]-1\Big\}+2w_1w_2R_a(T)
```

**Derived**.

- No travel, no arrow: $T=0\Rightarrow M=0$.
- The outer flicker sets the sign: $M(g)<0 \iff R_a(T+g)\lt R_a(T-g)$. The inner flicker sets only the size.

## 3. The fingerprint: arrow and colour delay are one thing

In a cool colour the zones shine with $s_1,s_2$, in a hot colour with $h_1,h_2$. Take the delay curve

```math
C(g)=\big\langle s(t)\,h(t+g)-h(t)\,s(t+g)\big\rangle=(s_1h_2-s_2h_1)\,\big[R_a(T-g)-R_a(T+g)\big]
```

where $s$ and $h$ are the cool and the hot light. Then

```math
(s_1h_2-s_2h_1)\,M(g)=-6\,w_1w_2^{2}\,\big[R_b(0)-R_b(g)\big]\,C(g)
```

**Proven**. If the hot light belongs more to the inner zone, cool light leads exactly when the light rises slowly and falls fast.

## 4. Any number of zones

Zone $k$ shines with $w_k$, is reached at time $T_k$, and carries the product of all flickers from outside up to itself, each log-normal with memory $R_i$. With $S_u=R_1+\dots+R_u$ and $D_{kl}=T_l-T_k$:

```math
M(g)=3\sum_{k,l,m}w_kw_lw_m\,e^{S_{\min(l,m)}(D_{lm})}\Big[e^{E_{klm}(g)}-e^{E_{klm}(-g)}\Big]
```

```math
E_{klm}(g)=S_{\min(k,l)}(g+D_{kl})+S_{\min(k,m)}(g+D_{km})
```

**Proven** from the noise upwards (`FromNoise.lean`). If every memory fades with time, $M(g)<0$ for two or more zones whenever the travel times are short enough. For long travel times the sign can turn.

## 5. The curve in closed form (new)

For memories that fade, $R_a=\sigma_a^2e^{-|x|/\tau_a}$ and $R_b=\sigma_b^2e^{-|x|/\tau_b}$:

```math
\boxed{\,M(g)=-12\,w_1w_2^{2}\,\sigma_a^2\sigma_b^2\,\big(1-e^{-g/\tau_b}\big)\,e^{-\max(g,T)/\tau_a}\,\sinh\!\frac{\min(g,T)}{\tau_a}\,}
```

**Proven** (`Equations.lean`: `outer_far`, `outer_near`, `closed_form`). It is negative at every gap, so fading memory alone never flips the arrow in this model.

## 6. Where the arrow is strongest (new)

```math
\boxed{\,g_{\text{strongest}}=\max\!\Big(T,\;\tau_b\ln\!\big(1+\tfrac{\tau_a}{\tau_b}\big)\Big)\,}
```

**Proven** (`f_le_gstar`, `f_anti`, `near_mono`). As long as the travel time is short, it does not appear at all: the pattern keeps time with the memory of the flicker, not with the travel. That fits what was measured, where adding the travel time to the clock did not help.

## 7. The travel time can be read from the colours (new)

For fading memory the delay curve $C(g)$ is largest exactly at

```math
\boxed{\,g_{\text{delay peak}}=T\,}
```

and falls as $e^{-g/\tau_a}$ beyond it. **Proven** (`delay_peaks_at_T`). Together with equation 6:

```math
g_{\text{delay peak}}\le g_{\text{strongest}}
```

**Test on real light:** in 30 of 31 usable NICER recordings the order is as the equation says. The exception, one recording of Swift J1727.8-1613, has a loud steady beat. The rule was written down first, but the recordings had been used before, so this is support, not confirmation. Flares were not put to the same test.

Cygnus X-1 (NICER, 2022) read in this way: the delay peaks at $T\approx0.14$ s and falls off with $\tau_a\approx0.8$ s. These are effective numbers for a two-zone picture. The two-zone curve has no flip, so it does not describe this object fully.

## 8. A rhythm flips the arrow (new)

Outer flicker with a pure rhythm, $R_a=\sigma_a^2\cos\omega x$:

```math
M(g)=-12\,w_1w_2^2\,\sigma_a^2\,\big[R_b(0)-R_b(g)\big]\,\sin(\omega T)\,\sin(\omega g)
```

The flip comes at $g=\pi/\omega$, half a period, whatever the travel time. **Proven** (`outer_rhythm`, `rhythm_flips_at_half`).

## 9. A fading rhythm (new)

For $R_a=\sigma_a^2e^{-|x|/\tau_a}\cos\omega x$ and gaps beyond $T$, the arrow is zero exactly when

```math
\tan(\omega g)\,\tan(\omega T)=-\tanh(T/\tau_a)
```

**Proven** (`damped_flip`). For $0\lt \omega T\lt \pi/2$ the first flip is therefore at

```math
\boxed{\,g_{\text{flip}}=\frac1\omega\left[\pi-\arctan\frac{\tanh(T/\tau_a)}{\tan(\omega T)}\right]\,}
```

**Derived** from it, provided this gap is longer than $T$. It is always a little less than half a period.

## 10. Short travel: the slope of the memory (new)

For any smooth outer memory, to first order in $T$:

```math
M(g)\simeq12\,w_1w_2^{2}\,\big[R_b(0)-R_b(g)\big]\;T\;R_a'(g)
```

**Proven** as a derivative at $T=0$ (`short_travel`). The arrow is negative while the outer flicker is still forgetting itself, and it flips where its self-likeness has its first minimum.

In real light the flip comes much earlier, at 0.09 to 0.31 of the first minimum of the total light in 8 of 9 groups of recordings. So this simplest case does not explain the real flips.

## 11. One clock

If every time in the source is stretched by $c$, the curve is stretched and nothing else changes:

```math
M_c(c\,g)=M(g)\qquad\Longrightarrow\qquad g_{\text{any feature}}\times f_q=\text{constant for one object}
```

The first part is **proven** (`one_clock`). The second is what it predicts if the source only changes speed.

**Measured:** $g\propto f_q^{-1.28\pm0.14}$ over 12 groups. The reading method turns an exact power of 1 into about 1.2.

The constant differs from object to object. Gap at which the arrow crosses zero, times $f_q$, with 68% ranges:

| Object | Recordings | $g_{\text{flip}}\ f_q$ |
|---|---|---|
| Cygnus X-1 (RXTE) | 151 | 0.046 (0.043 to 0.050) |
| 1E 1724-3045 (RXTE) | 38 | 0.147 (0.144 to 0.168) |
| Swift J1753.5-0127 (RXTE) | 218 | 0.265 (0.259 to 0.276) |
| XTE J1118+480 (RXTE) | 58 | 0.038 (0.031 to 0.045) |

In XTE J1118+480 the crossing was found in 85% of resamples, in the others in 99% or more. 1E 1724-3045 is a neutron star.

So there is one clock for each object, but not one number for all. $f_q$ also depends on the length of the light curve pieces used, 128 s here.

## 12. Cygnus X-1: how the flip slides

```math
g_{\text{flip}}\approx0.57\ \text{s}\,\left(\frac{f_c}{0.34\ \text{s}^{-1}}\right)^{-2.25}
```

$f_c$ is the mean flicker frequency (average of its logarithm, 1/32 to 4 per second). **Measured** on 78 RXTE recordings and passed on 78 closed ones and on seven NICER recordings eleven years later.

## 13. Colour delay against speed

Delay of hot behind cool light, read at twice the slow quarter:

```math
\Delta t\approx0.125\ \text{s}\left(\frac{f_q}{0.1\ \text{s}^{-1}}\right)^{-0.73}\quad\text{MAXI J1820+070}
```

```math
\Delta t\approx0.10\ \text{s}\left(\frac{f_q}{0.1\ \text{s}^{-1}}\right)^{-0.89}\quad\text{GX 339-4}
```

**Measured**, 18 and 13 recordings. The power is not $-1$, so the delay does not follow the same clock as the arrow. That delays shorten with frequency was known before.

## 14. The mirror law of a beat

For light that repeats with period $P$, whatever its shape:

```math
M(P-g)=-M(g),\qquad M(P/2)=0
```

**Proven** (`mirror`, `half_beat`). For a beat with one overtone, $x=\cos\omega t+\alpha\cos(2\omega t+\varphi)$:

```math
M(g)=6\,\alpha\,\sin^2\!\tfrac{\omega g}{2}\,\sin(\omega g)\,\sin\varphi
```

**Derived**.

## 15. The general machine

Any flow in which the light is a sum of exponentials of Gaussian flickers, $L=\sum_p w_p\ e^{x_p-\frac12\mathrm{var}\ x_p}$, with $S_{pq}(g)=\mathrm{cov}[x_p(t),x_q(t+g)]$:

```math
M(g)=3\sum_{p,q,r}w_pw_qw_r\,e^{S_{pq}(0)}\Big[e^{S_{pr}(g)+S_{qr}(g)}-e^{S_{pr}(-g)+S_{qr}(-g)}\Big]
```

**Derived**, checked against made-up light. Travel both ways, echoes, zones that answer in reverse and colours that respond to the supply are all special cases: only $S_{pq}$ changes.

## 16. The recipe that fits Cygnus X-1

Eight zones, matter travelling inwards, light in colour $c$ (cool or hot):

```math
L_c(t)\propto\sum_{k=0}^{7}w_{c,k}\,\exp\!\big[\gamma_k\,x_k(t)+\alpha_c\,x_0(t)\big],\qquad x_k(t)=\sum_{j\le k}e^{-\delta(k-j)}\,n_j\big(t-T_k+T_j\big)
```

$n_j$ is the new flicker of zone $j$ and $\delta$ its fading on the way. $\gamma_k$ runs evenly from about $-0.6$ in the outermost zone to $+1.3$ in the innermost. $\alpha_{\text{cool}}\approx0$ and $\alpha_{\text{hot}}\approx-1.2$ to $-1.5$.

In words: the outermost zones dim when their supply rises, and the hot light falls at once when the outer supply rises.

**Fitted**: 21 settings, misfit 117 and 118 for 87 numbers, on recordings already seen. Without $\alpha$ or without the change of sign in $\gamma$ the flip is lost. The recipe fails to predict how three moments of light are tied together (misfit 674 and 761, limit 160), so it is a lead, not the final equation.

## What no equation here covers

- Three moments of light at once: no model tried predicts them.
- Which way matter moves, from light alone. It needs the colours, and the assumption that hotter means further in.
- Whether a real source is such a flow. An equation says what follows, not what is.

## Check them yourself

- `../lean/Equations.lean` holds the proofs of equations 5 to 11 (Lean 4.36.0 with Mathlib). `../lean/README.md` lists the rest.
- `check_equations.py` computes equations 4 to 9 in two ways (needs numpy, takes seconds).
- `../indigent/closed_form.ind` checks equation 5 and the peak in equation 7 with whole numbers only, in Indigent: 288 of 288 cases, and all 12 travel times.
- `../results/order_of_arrow_and_delay.csv` holds the test in equation 7.

The exact forms in 2 to 4 were not found in earlier literature searches. "New" on equations 5 to 10 means new in this project: the literature has not been searched for them yet. The travelling flow itself goes back to Lyubarskii (1997), and Ingram and van der Klis (2013) worked out its power spectrum exactly.

Please cite: Panagiotidis, A. (2026). Black hole light climbs slowly and falls fast: what falling matter proves, predicts and leaves open. Thinking World, 28 December 2026.

<details>
<summary><b>Sources for the black hole equations: the measure, the travelling flow, and the data</b></summary>

- [Priedhorsky and others 1979](https://doi.org/10.1086/157396): time skewness of Cygnus X-1 (equation 1)
- [Maccarone and Coppi 2002](https://doi.org/10.1046/j.1365-8711.2002.05807.x): higher order measures of the flicker (equation 1)
- [Weiss 1975](https://doi.org/10.1017/s0021900200048804): time reversal in random processes (equation 1)
- [Maccarone 2013](https://doi.org/10.1093/mnras/stt1546) and [Scaringi and others 2014](https://doi.org/10.1093/mnras/stu1824): slow rises and fast falls from travelling disturbances (equation 2)
- [Arévalo and Uttley 2006](https://doi.org/10.1111/j.1365-2966.2006.09989.x): the travelling flow, simulated (equations 2 to 4)
- [Lyubarskii 1997](https://doi.org/10.1093/mnras/292.3.679): the travelling flow (equations 2 to 4)
- [Ingram and van der Klis 2013](https://doi.org/10.1093/mnras/stt1107): its power spectrum worked out exactly (equations 2 to 4)
- [NICER and RXTE recordings, NASA HEASARC](https://heasarc.gsfc.nasa.gov/): the measured and fitted equations (7, 10 to 13 and 16)

</details>

---

# Current edge of mathematics

A separate project from the black hole work above. Statements E1 to E10 were accepted by Lean 4.36.0 with Mathlib, with no gaps and only its three standard axioms. The name in brackets is the theorem in [`EdgeOfMathematics.lean`](edge-of-mathematics/EdgeOfMathematics.lean).

These are known theorems, credited in the fold-out boxes. None is claimed as new. Each label says what is inside.

What was not run through Lean stands apart, in [Not checked by Lean](#not-checked-by-lean).

## E1. The Jacobian conjecture is false in three dimensions

```math
\begin{aligned} f_1&=(1+xy)^3z+y^2(1+xy)(4+3xy)\\
f_2&=y+3x(1+xy)^2z+3xy^2(4+3xy)\\
f_3&=2x-3x^2y-x^3z\end{aligned}
```

```math
\det JF=-2\quad\text{everywhere, yet}\quad F(0,0,-\tfrac14)=F(1,-\tfrac32,\tfrac{13}2)=F(-1,\tfrac32,\tfrac{13}2)=(-\tfrac14,0,0)
```

(`jacobian_det`, `collision`)

Two cases where such a collision cannot happen, over any field of characteristic 0:

- One dimension: if $f'=a$ is constant, then $f(x)=ax+b$. (`keller_dim_one`)
- Degree at most 2, any dimension: if the derivative never sends a nonzero vector to zero, no two points collide. (`quadratic_injective`)

<details>
<summary><b>Sources for E1: who found the counterexample, where the formula is from, and the degree 2 theorem</b></summary>

- Levent Alpöge, announced 19 July 2026, found with Claude; account in [Gao 2026](https://doi.org/10.48550/arXiv.2608.00222)
- [A 2026 paper that quotes the formula](https://arxiv.org/pdf/2608.19069), from which it was copied
- [Wang 1980](https://doi.org/10.1016/0021-8693%2880%2990233-1): maps of degree at most 2

</details>

## E2. Cycle double covers

Take a finite graph with three edges at every vertex, and suppose each edge $e$ carries a nonzero triple of bits $\varphi(e)$, adding to zero at each vertex. If $h_1+h_2+h_3=0$ and $h_i\cdot\varphi_i=0$ at a vertex, then

```math
h_1\cdot\varphi_2\equiv\text{number of nonzero }h_i\pmod 2
```

(`parity`). From this, the equations for a cover always have a solution (`system_solvable`). So every edge can be given exactly two of eight labels, with each label occurring an even number of times at every vertex (`cycle_double_cover`).

<details>
<summary><b>Sources for E2: the argument that was formalised here, and other Lean versions</b></summary>

- [Geelen 2026](https://doi.org/10.48550/arXiv.2607.15399): OpenAI's proof of the theorem
- [Oum 2026](https://doi.org/10.48550/arXiv.2607.16356): exposition, the version followed here
- [Bajpai, Carmesin and Okur 2026](https://doi.org/10.5281/zenodo.21410822): complete Lean version by others

</details>

## E3. Kakeya sets over a finite field

If $K$ holds a full line in every direction, in $n$ dimensions over a field with $q$ elements:

```math
|K|\ge\binom{q+n-1}{n}
```

(`dvir`)

<details>
<summary><b>Source for E3: the original proof</b></summary>

- [Dvir 2008](https://doi.org/10.1090/S0894-0347-08-00607-3)

</details>

## E4. Ramsey numbers

$R(k)$ is the smallest number of people that forces $k$ mutual friends or $k$ mutual strangers. For $k\ge3$:

```math
2^{k/2}\lt R(k)\le\binom{2k-2}{k-1}
```

(`ramsey_lower`, `ramsey_upper`)

<details>
<summary><b>Sources for E4: the upper bound of 1935 and the lower bound of 1947</b></summary>

- [Erdős and Szekeres 1935](https://www.numdam.org/item/CM_1935__2__463_0/): the upper bound
- [Erdős 1947](https://doi.org/10.1090/S0002-9904-1947-08785-1): the lower bound, by counting

</details>

## E5. Union-closed families with a small set

If a union-closed family contains a set with one or two elements, one of those elements lies in at least half of its sets. (`singleton_half`, `pair_half`)

<details>
<summary><b>Sources for E5: the first proof for sets of one or two elements, and a survey</b></summary>

- [Sarvate and Renaud 1989](https://openalex.org/W7249006347), On the union-closed sets conjecture, as credited by [MathWorld](https://mathworld.wolfram.com/Union-ClosedSetsConjecture.html)
- [Bruhn and Schaudt 2015](https://doi.org/10.1007/s00373-014-1515-0): survey

</details>

## E6. No zeros of zeta on the line Re s = 1

```math
3+4\cos\theta+\cos2\theta\ge0,\qquad\zeta(1+it)\ne0
```

for every real $\theta$ and $t$. (`three_four_one`; `zeta_line_one`, which uses the proof already in Mathlib)

<details>
<summary><b>Sources for E6: the 1896 theorem, the cosine trick, and the library that holds the Lean proof</b></summary>

- [Hadamard 1896](https://doi.org/10.24033/bsmf.545): no zeros on this line, found independently by de la Vallée Poussin
- [Mertens 1898](https://portal.mardi4nfdi.de/wiki/Publication:1514105): the short version with the cosines, as told in [Elkies' lecture notes](https://people.math.harvard.edu/~elkies/M259.06/free.pdf)
- [The mathlib Community 2020](https://doi.org/10.1145/3372885.3373824): the Lean library

</details>

## E7. Soft balls never pile up

If finitely many centres $c_i$ are at least 2 apart, then for every point $x$, in any number of dimensions:

```math
\sum_i\big(2-|c_i-x|^2\big)\le2
```

(`blichfeldt`)

<details>
<summary><b>Source for E7: the origin of the soft ball idea</b></summary>

- [Blichfeldt 1929](https://doi.org/10.1007/BF01454863)

</details>

## E8. Strassen's seven products

With $m_1=(a+d)(e+h)$, $m_2=(c+d)e$, $m_3=a(f-h)$, $m_4=d(g-e)$, $m_5=(a+b)h$, $m_6=(c-a)(e+f)$, $m_7=(b-d)(g+h)$, even when the order of products matters:

```math
\begin{aligned}m_1+m_4-m_5+m_7&=ae+bg & m_3+m_5&=af+bh\\
m_2+m_4&=ce+dg & m_1-m_2+m_3+m_6&=cf+dh\end{aligned}
```

(`strassen`)

<details>
<summary><b>Source for E8: the original identity</b></summary>

- [Strassen 1969](https://doi.org/10.1007/BF02165411)

</details>

## E9. The lonely runner

$\Vert x\Vert$ is the distance from $x$ to the nearest whole number. For two positive whole speeds $a,b$ with no common factor, some whole $m$ gives

```math
\Big\Vert\tfrac{ma}{a+b}\Big\Vert\ge\tfrac13,\qquad\Big\Vert\tfrac{mb}{a+b}\Big\Vert\ge\tfrac13
```

(`lonely_three`). For speeds $1,\dots,k$ the bound $1/(k+1)$ cannot be better, at any time $t$:

```math
\min_{1\le m\le k}\Vert mt\Vert\le\frac1{k+1}
```

(`lonely_sharp`)

<details>
<summary><b>Sources for E9: where the question comes from, and a survey</b></summary>

- [Wills 1967](https://doi.org/10.1007/BF01298332) and [Cusick 1973](https://doi.org/10.1007/BF01832623): the question
- [Betke and Wills 1972](https://doi.org/10.1007/BF01322924): early lower bounds
- [Perarnau and Serra 2025](https://doi.org/10.1016/j.cosrev.2025.100798): survey
- The second formula is Dirichlet's approximation theorem, as proven in [Mathlib](https://doi.org/10.1145/3372885.3373824)

</details>

## E10. No program can bound halting times

There is no computable $S$ such that every program that halts does so within the step budget $S(\text{program})$, for programs in Mathlib's model of computation. (`no_computable_time_bound`)

<details>
<summary><b>Sources for E10: the halting problem, busy beavers, and its Lean form</b></summary>

- [Turing 1937](https://doi.org/10.1112/plms/s2-42.1.230): the halting problem
- [Radó 1962](https://doi.org/10.1002/j.1538-7305.1962.tb00480.x): functions that outgrow every program
- [Carneiro 2019](https://doi.org/10.4230/LIPIcs.ITP.2019.12): computability in Lean

</details>

# Not checked by Lean

These belong to the same eleven questions, but Lean did not check them here. **By hand** means that a full argument exists and no machine has checked it. **By others** means that it is proven in the source named, and only quoted here.

## N1. Unit distances in the plane

The most pairs at distance exactly 1 among $n$ points. The left side is for $n=2^k$. **By hand.**

```math
\tfrac12n\log_2n\le u(n)\le4n^{4/3}+5n
```

**By others:** $u(n)\gt n^{1.014}$ for arbitrarily large $n$, which refutes a guess of Erdős.

<details>
<summary><b>Sources for N1: the upper bound, the disproof of Erdős's guess, and the 1.014 bound</b></summary>

- [Spencer, Szemerédi and Trotter 1984](https://openalex.org/W170892534): the exponent 4/3
- [Székely 1997](https://doi.org/10.1017/S0963548397002976): the short proof used for the constants here
- [Alon and others 2026](https://doi.org/10.48550/arXiv.2605.20695): checked version of OpenAI's disproof
- [Sawin 2026](https://doi.org/10.48550/arXiv.2605.20579): the exponent 1.014

</details>

## N2. Cycle double covers for every graph without bridges

The labels that E2 starts from always exist, by Jaeger's 8-flow theorem. **By others.** Any graph without bridges can be reduced to three edges at every vertex. **By hand.** With E2, every such graph has a cycle double cover.

<details>
<summary><b>Sources for N2: the 8-flow theorem</b></summary>

- [Jaeger 1979](https://doi.org/10.1016/0095-8956%2879%2990057-1)

</details>

## N3. Kakeya sets in ordinary space

A set in three dimensions that holds a unit needle in every direction has full dimension 3. **By others.**

<details>
<summary><b>Source for N3: the three-dimensional theorem</b></summary>

- [Wang and Zahl 2025](https://doi.org/10.48550/arXiv.2502.17655)

</details>

## N4. Ramsey numbers: a smaller base

```math
R(k)\le(4-\varepsilon)^k
```

for some fixed $\varepsilon\gt0$ and large $k$. **By others.**

<details>
<summary><b>Source for N4: the first exponential improvement since 1935</b></summary>

- [Campos, Griffiths, Morris and Sahasrabudhe 2026](https://doi.org/10.4007/annals.2026.203.3.4)

</details>

## N5. Union-closed families of any kind

Some element lies in at least this share of the sets. **By hand**, from one inequality proven by others.

```math
\frac{3-\sqrt5}2=0.3819\ldots
```

<details>
<summary><b>Sources for N5: the entropy method and the inequality</b></summary>

- [Gilmer 2022](https://doi.org/10.48550/arXiv.2211.09055): the method and the first fixed share
- [Alweiss, Huang and Sellke 2024](https://doi.org/10.37236/12232): the inequality and this constant

</details>

## N6. The Riemann hypothesis

All zeros of $\zeta(s)$ with $0\lt\mathrm{Re}\ s\lt1$ have real part $1/2$. **By others.** Their proof is itself written in Lean, and the Lean and Mathlib teams certified it on 21 November 2026. It was not rerun here, and no refereed publication was found.

<details>
<summary><b>Sources for N6: the certification, and an account of the proof</b></summary>

- [Statement of the Lean and Mathlib teams](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/)
- [Banks 2026](https://doi.org/10.48550/arXiv.2612.09198): exposition of the Alpöge and Claude proof

</details>

## N7. Sphere packing in n dimensions

The largest share of space that equal balls can fill. **By hand**; the upper bound follows from E7.

```math
2^{-n}\le\Delta_n\le\frac{n+2}2\ 2^{-n/2}
```

**By others:** lattices that reach order $n^2/2^n$.

<details>
<summary><b>Sources for N7: the upper bound and the best refereed lattices</b></summary>

- [Blichfeldt 1929](https://doi.org/10.1007/BF01454863): the upper bound
- [Klartag 2026](https://doi.org/10.1007/s00222-026-01412-w): the lattices

</details>

## N8. The speed of matrix multiplication

$\omega$ is the smallest power of $n$ that is enough for $n\times n$ tables. **By hand**, from E8:

```math
2\le\omega\le\log_27\approx2.807
```

**By others:** $\omega\le9/4$, a preprint with a Lean proof of its own.

<details>
<summary><b>Sources for N8: the first fast method and the 9/4 bound</b></summary>

- [Strassen 1969](https://doi.org/10.1007/BF02165411)
- [OpenAI 2026](https://doi.org/10.83295/hmut-cgw9): at most 9/4
- [Pass 2026](https://doi.org/10.48550/arXiv.2610.28627): an elementary construction

</details>

## N9. More lonely runners

With up to 13 runners, each one at some time has all others at least $1/(k+1)$ of a lap away, where $k+1$ is the number of runners. **By others.**

<details>
<summary><b>Sources for N9: the proofs for up to 10, and for 11 to 13 runners</b></summary>

- [Trakulthongchai 2026](https://doi.org/10.37236/14972): nine and ten runners
- [Sungkawichai and Trakulthongchai 2026](https://doi.org/10.1090/mcom/4304): eleven, twelve and thirteen

</details>

## N10. The fifth busy beaver number

The longest finite run of a Turing machine with five states and two symbols, from an empty tape:

```math
S(5)=47{,}176{,}870
```

**By others**, in the proof program Coq. The record machine was run here and stops at exactly that step.

<details>
<summary><b>Source for N10: the proof</b></summary>

- [Blanchard and others 2026](https://doi.org/10.1145/3798129.3806376)

</details>

## Check this part yourself

- `edge-of-mathematics/EdgeOfMathematics.lean`: all 19 theorems. In a project with Mathlib v4.36.0: `lake env lean EdgeOfMathematics.lean`.
- `edge-of-mathematics/edge.ind`: a second check of two of them, the Jacobian determinant and the rule in E2, in Indigent, a programming language under construction by the author.

The papers in the boxes were read as records, abstracts or summaries, not in full. Records are as found on 28 December 2026.

\*nudge [renpf]
