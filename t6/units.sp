~ units of measure
mira m
mira s
mira kg
mira km : 1000 m
mira h : 3600 s
mira N : kg*m/s^2
mira J : N*m
mira Hz : 1/s
mira dozen : 12

ven d : 42.195 km
ven t : 2.0 h + 30.0 * 60.0 s
kan "marathon: [d] in [t]"
ven v : d / t
kan "speed: [v]"
kan "in m/s: [v tu dek m/s]"
ven f : 80.0 kg * 9.81 m/s^2
kan "weight: [f]"
ven w : f * 3.0 m
kan "work: [w]"
kan "ratio: [5.0 km / 250.0 m]"
kan "freq: [1.0 / 0.5 s]"
kan "eggs: [3 dozen * 2] and [3 dozen + 6.0]"
ven side : nu.kar(16.0 m^2)
kan "side: [side]"
kan "area: [nu.pot(3.0 m, 2)]"
kan "bigger: [nu.mak(1.5 km, 900.0 m)]"
ven legs [dek km] : [10.0 km, 500.0 m, 2.5 km]
kan "legs: [legs], total [legs.som()]"
kan "zero ok: [0.0 + 3.0 m]"
kan "compare: [1.0 km > 999.0 m]"
kan "per hour: [d / 1.0 km] km"

olo hyp[u](a dek u, b dek u) ru dek u : nu.kar(a * a + b * b)
kan "hyp: [hyp(3.0 m, 4.0 m)] and [hyp(0.3 km, 400.0 m)]"
olo mean[u](xs [dek u]) ru dek u
    nis xs.lar > 0
    tem xs.som() / (xs.lar tu dek)
kan "mean: [mean([2.0 s, 4.0 s])]"
olo sq[u](x dek u) ru dek u^2 : x * x
kan "sq: [sq(3.0 m)] [sq(2.0 m/s)]"
mor 1.5 km
    0.0 m ta 1000.0 m : kan "short"
    zal : kan "long"
kan mor 2000.0 m
    2.0 km : "exactly 2 km"
    zal : "other"
