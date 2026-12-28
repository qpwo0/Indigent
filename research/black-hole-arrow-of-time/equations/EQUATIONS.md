# The equations

Everything this research can put into a formula, with the standing of each one. Companion to the article [Black hole light climbs slowly and falls fast](https://www.thinkingworld.org/p/black-hole-light-climbs-slowly-falls-fast/).

This page has two separate parts: the black hole equations (1 to 16), and [the edge of mathematics](#the-edge-of-mathematics), a different project.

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
- The outer flicker sets the sign: $M(g)<0 \iff R_a(T+g)<R_a(T-g)$. The inner flicker sets only the size.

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

**Proven** (`damped_flip`). For $0<\omega T<\pi/2$ the first flip is therefore at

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

---

# The edge of mathematics

A separate project from the black hole work above. It takes eleven questions at the frontier of mathematics and keeps what can be proven in a small space. These are known theorems, retold and credited. None is claimed as new.

**Standing here**

- **Proven in Lean**: accepted by Lean 4.36.0 with Mathlib, with no gaps and only its three standard axioms. The name in brackets is the theorem in [`EdgeOfMathematics.lean`](edge-of-mathematics/EdgeOfMathematics.lean).
- **By hand**: a full argument exists, but no machine has checked it.
- **Cited**: proven by others and not checked here.

The sources sit in fold-out boxes. Each label says what is inside.

## E1. The Jacobian conjecture is false in three dimensions

```math
\begin{aligned} f_1&=(1+xy)^3z+y^2(1+xy)(4+3xy)\\
f_2&=y+3x(1+xy)^2z+3xy^2(4+3xy)\\
f_3&=2x-3x^2y-x^3z\end{aligned}
```

```math
\boxed{\,\det JF=-2\quad\text{everywhere, yet}\quad F(0,0,-\tfrac14)=F(1,-\tfrac32,\tfrac{13}2)=F(-1,\tfrac32,\tfrac{13}2)=(-\tfrac14,0,0)\,}
```

**Proven in Lean** (`jacobian_det`, `collision`). What still holds:

- One dimension: $f'=a$ constant gives $f(x)=ax+b$. **Proven in Lean** (`keller_dim_one`).
- Degree at most 2, any dimension: $F(q)-F(p)=JF\big(\tfrac{p+q}2\big)(q-p)$, so no two points collide. **Proven in Lean** (`quadratic_injective`).

Still open: two dimensions.

<details>
<summary><b>Sources for E1: who found the counterexample, and the degree 2 theorem</b></summary>

- [Gao 2026](https://doi.org/10.48550/arXiv.2608.00222): account of Alpöge's counterexample of 19 July 2026, found with Claude
- [A 2026 paper that quotes the formula](https://arxiv.org/pdf/2608.19069), from which it was copied
- [Wang 1980](https://doi.org/10.1016/0021-8693%2880%2990233-1): maps of degree at most 2

</details>

## E2. Cycle double covers

Give each edge $e$ of a graph with three edges at every vertex a nonzero triple of bits $\varphi(e)$, adding to zero at each vertex. If $h_1+h_2+h_3=0$ and $h_i\cdot\varphi_i=0$ at a vertex, then

```math
\boxed{\,h_1\cdot\varphi_2\;\equiv\;\text{number of nonzero }h_i\pmod 2\,}
```

Summed over the graph, each edge counts twice, so the total is 0 and the equations for the cover always have a solution. Every edge then gets exactly two of eight labels, and each label occurs an even number of times at every vertex.

**Proven in Lean**: the rule (`parity`), the solution (`system_solvable`) and the cover (`cycle_double_cover`). The labels $\varphi$ exist by Jaeger's 8-flow theorem, **cited**. The step from any graph without bridges to three edges at every vertex is **by hand**.

<details>
<summary><b>Sources for E2: the 2026 proof, its full Lean version, and the 8-flow theorem</b></summary>

- [Oum 2026](https://doi.org/10.48550/arXiv.2607.16356): exposition of the proof OpenAI announced in July 2026
- [Bajpai, Carmesin and Okur 2026](https://doi.org/10.5281/zenodo.21410822): complete Lean version
- [Jaeger 1979](https://doi.org/10.1016/0095-8956%2879%2990057-1): the 8-flow theorem

</details>

## E3. Unit distances in the plane

Most pairs at distance exactly 1 among $n$ points:

```math
\tfrac12\,n\log_2n\;\le\;u(n)\;\le\;4n^{4/3}+5n
```

The left side holds for $n=2^k$. **By hand**, both sides. **Cited**: $u(n)>n^{1.014}$ for arbitrarily large $n$, which refutes a guess of Erdős.

<details>
<summary><b>Sources for E3: the disproof of Erdős's guess, the 1.014 bound, and the upper bound</b></summary>

- [Alon and others 2026](https://doi.org/10.48550/arXiv.2605.20695): checked version of OpenAI's disproof
- [Sawin 2026](https://doi.org/10.48550/arXiv.2605.20579): the exponent 1.014
- [Székely 1997](https://doi.org/10.1017/S0963548397002976): the crossing argument for the upper bound

</details>

## E4. Kakeya sets over a finite field

If $K$ holds a full line in every direction, in $n$ dimensions over a field with $q$ elements:

```math
\boxed{\,|K|\ge\binom{q+n-1}{n}\,}
```

**Proven in Lean** (`dvir`). **Cited**: in ordinary three-dimensional space such sets have full dimension.

<details>
<summary><b>Sources for E4: the finite field proof and the three-dimensional theorem</b></summary>

- [Dvir 2008](https://doi.org/10.1090/S0894-0347-08-00607-3): the finite field proof
- [Wang and Zahl 2025](https://doi.org/10.48550/arXiv.2502.17655): ordinary space, three dimensions

</details>

## E5. Ramsey numbers

```math
\boxed{\,2^{k/2}<R(k)\le\binom{2k-2}{k-1}\le4^{k-1}\,}
```

**Proven in Lean** (`ramsey_upper`; `ramsey_lower` for $k\ge3$). **Cited**: $R(k)\le(4-\varepsilon)^k$.

<details>
<summary><b>Sources for E5: the random colouring argument and the first better upper bound</b></summary>

- [Erdős 1947](https://doi.org/10.1090/S0002-9904-1947-08785-1): the lower bound
- [Campos, Griffiths, Morris and Sahasrabudhe 2026](https://doi.org/10.4007/annals.2026.203.3.4): below 4^k by a fixed factor in the base

</details>

## E6. Union-closed families

If a union-closed family contains a set with one or two elements, one of those elements lies in at least half of its sets. **Proven in Lean** (`singleton_half`, `pair_half`).

For every family, some element lies in at least

```math
1-\frac1\varphi=\frac{3-\sqrt5}2=0.3819\ldots\qquad\Big(\varphi=\tfrac{1+\sqrt5}2\Big)
```

of the sets. **By hand**, from one **cited** inequality. Half is the conjecture, and it is open.

<details>
<summary><b>Sources for E6: the entropy method and the 38.19% inequality</b></summary>

- [Gilmer 2022](https://doi.org/10.48550/arXiv.2211.09055): first fixed percentage
- [Alweiss, Huang and Sellke 2024](https://doi.org/10.37236/12232): the inequality and the constant

</details>

## E7. No zeros of zeta on the line Re s = 1

```math
3+4\cos\theta+\cos2\theta=2(1+\cos\theta)^2\ge0\qquad\Longrightarrow\qquad\boxed{\,\zeta(1+it)\ne0\,}
```

**Proven in Lean** (`three_four_one`; `zeta_line_one`, which uses the proof already in Mathlib). The Riemann hypothesis itself has a Lean proof by others, certified by the Lean and Mathlib teams in November 2026. **Cited**, not rerun here. No refereed publication of it was found.

<details>
<summary><b>Sources for E7: the certified Lean proof of the Riemann hypothesis, and accounts of it</b></summary>

- [Lean community statement, 21 November 2026](https://leanprover-community.github.io/blog/posts/riemann-hypothesis/)
- [Banks 2026](https://doi.org/10.48550/arXiv.2612.09198): exposition of the Alpöge and Claude proof

</details>

## E8. Sphere packing in n dimensions

If all centres are at least 2 apart, then around any point $x$, over any finite group of centres,

```math
\boxed{\,\sum_i\big(2-|c_i-x|^2\big)\le2\,}
```

**Proven in Lean** (`blichfeldt`). With volumes it gives the upper bound for the share of space that equal balls can fill:

```math
2^{-n}\le\Delta_n\le\frac{n+2}2\,2^{-n/2}
```

**By hand**, both sides. **Cited**: lattices that reach order $n^2/2^n$.

<details>
<summary><b>Sources for E8: the upper bound idea and the best refereed lattices</b></summary>

- [Blichfeldt 1929](https://doi.org/10.1007/BF01454863): the soft ball idea
- [Klartag 2026](https://doi.org/10.1007/s00222-026-01412-w): lattices of order n²/2ⁿ

</details>

## E9. Matrix multiplication

With $m_1=(a+d)(e+h)$, $m_2=(c+d)e$, $m_3=a(f-h)$, $m_4=d(g-e)$, $m_5=(a+b)h$, $m_6=(c-a)(e+f)$, $m_7=(b-d)(g+h)$:

```math
\begin{aligned}m_1+m_4-m_5+m_7&=ae+bg & m_3+m_5&=af+bh\\
m_2+m_4&=ce+dg & m_1-m_2+m_3+m_6&=cf+dh\end{aligned}
```

**Proven in Lean** for entries whose order matters (`strassen`). Seven products in place of eight give $2\le\omega\le\log_27\approx2.807$, **by hand**. **Cited**: $\omega\le9/4$, a preprint with a Lean proof.

<details>
<summary><b>Sources for E9: Strassen's identity and the 9/4 bound</b></summary>

- [Strassen 1969](https://doi.org/10.1007/BF02165411): the seven products
- [OpenAI 2026](https://doi.org/10.83295/hmut-cgw9): exponent at most 9/4
- [Pass 2026](https://doi.org/10.48550/arXiv.2610.28627): an elementary construction

</details>

## E10. The lonely runner

For two speeds $a,b$ with no common factor, some time $m/(a+b)$ puts both runners at least a third of a lap from the start:

```math
\exists\,m:\quad\Big\|\tfrac{ma}{a+b}\Big\|\ge\tfrac13,\quad\Big\|\tfrac{mb}{a+b}\Big\|\ge\tfrac13
```

And the bound cannot be better. For speeds $1,\dots,k$ and every time $t$:

```math
\min_{1\le m\le k}\|mt\|\le\frac1{k+1}
```

$\Vert x\Vert$ is the distance to the nearest whole number. **Proven in Lean** (`lonely_three`, `lonely_sharp`). **Cited**: true for up to 13 runners.

<details>
<summary><b>Source for E10: the proof for 11, 12 and 13 runners</b></summary>

- [Sungkawichai and Trakulthongchai 2026](https://doi.org/10.1090/mcom/4304)

</details>

## E11. No program can bound halting times

There is no computable $S$ such that every program that halts does so within $S(\text{program})$ steps. **Proven in Lean** (`no_computable_time_bound`), for programs in Mathlib's model of computation.

For Turing machines with five states the longest finite run is $S(5)=47{,}176{,}870$ steps. The record machine was run here and halts at exactly that step. That none lasts longer is **cited**.

<details>
<summary><b>Source for E11: the proof that S(5) = 47,176,870</b></summary>

- [Blanchard and others 2026](https://doi.org/10.1145/3798129.3806376): proven with the Coq proof program

</details>

## Check this part yourself

- `edge-of-mathematics/EdgeOfMathematics.lean`: all 19 theorems. In a project with Mathlib v4.36.0: `lake env lean EdgeOfMathematics.lean`.
- `edge-of-mathematics/edge.ind`: the Jacobian determinant on 400 grid points, the 336 cases of the rule in E2 and a four-state busy beaver, in Indigent, a programming language under construction by the author.
- `edge-of-mathematics/check.py` and `bb.c`: covers for 302 graphs, small cases of E1, E4, E5, E6 and E10, and the busy beaver runs.

The cited papers were read as abstracts, official pages or summaries, not in full. Records are as found on 28 December 2026.
