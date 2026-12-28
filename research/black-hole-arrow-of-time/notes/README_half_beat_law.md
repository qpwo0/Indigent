# The half-beat law
Light x(t), gap g, M(g) = average of (x(t+g) - x(t))^3. Negative: slow rise, fast fall.

## 1. Mirror theorem (exact)
If x repeats with period P, then M(P - g) = -M(g), and so M(P/2) = 0.
Proof. x(t + P - g) = x(t - g). So M(P-g) = avg (x(t-g) - x(t))^3 = -avg (x(t) - x(t-g))^3 = -M(g), because an average over a whole period does not depend on where it starts. At g = P/2 the number equals its own negative. QED
Meaning: whatever the shape of the beat, a rise-and-fall arrow seen within half a beat MUST look reversed beyond it.

## 2. Imperfect beat (exact bound)
For any stationary light, |M(P-g) + M(g)| <= (3/2) |d|_3 ( |u|_3^2 + |v|_3^2 ), with u = x(t+P-g) - x(t), v = x(t-g) - x(t), d = x(t+P-g) - x(t-g), and |.|_3 the cube-root of the average absolute cube.
Proof. u^3 - v^3 = (u-v)(u^2 + uv + v^2), u - v = d, and |u^2+uv+v^2| <= (3/2)(u^2+v^2). Then Hoelder's inequality with 3 and 3/2. QED
Meaning: the better the light repeats after one beat (d small), the better the mirror. If it does not repeat, there is no mirror.

## 3. The shape of the arrow for a beat with one overtone (exact)
x = cos(wt) + a cos(2wt + p), angle T = wg: M = 6 a sin^2(T/2) sin(T) sin(p).
It is zero at half a beat and strongest at one third and two thirds of a beat. The sign within half a beat is set only by the overtone's lag p.
Proof. The change of the first part is f = -2 sin(T/2) sin(s), of the second h = -2a sin(T) sin(2s+p), with s = wt + T/2. Averages of f^3, f h^2 and h^3 vanish. 3 avg f^2 h = -24 a sin^2(T/2) sin(T) avg[sin^2(s) sin(2s+p)], and that average is -sin(p)/4. QED

## 4. Clock theorem (exact)
If every time in a source is stretched by c, its asymmetry at gap c g equals the old one at g. So two sources that differ only in speed can show OPPOSITE arrows at the same gap in seconds, and always the same arrow at the same fraction of the beat.
Proof. y(t) = x(t/c): y(t+cg) - y(t) = x(t/c + g) - x(t/c). QED

## What is not proved
That nature must choose slow rise and fast fall. The mathematics proves the turnover and the need for a clock; the direction is an observation (and follows for flows whose matter crosses the zones quickly, README_many_zones.md).
