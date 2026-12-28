const EX = [
 ["Hello", "hello.ind", `~ Code runs from the top. Text fills in [values] by itself.
ven name : "world"
kan "Hello, [name]!"

ven apples : 3
ven price : 0.5
kan "[apples] apples cost [apples * price] euros"`],
 ["ven & sil", "values.ind", `~ ven makes a fixed value. sil makes one that can change.
ven limit : 5
sil total : 0

pas i ov 1 ta limit
    total : total + i
kan "1 + 2 + ... + [limit] = [total]"

~ Try it: remove the ~ below and press Run.
~ limit : 6`],
 ["Kels", "vek.ind", `kel Vek
    x dek
    y dek

    olo lar() ru dek : nu.kar(x * x + y * y)

    olo plus(o Vek) ru Vek : Vek(x: x + o.x, y: y + o.y)

    ~ a name ending in ! marks a function that changes its kel
    olo skal!(k dek)
        x : x * k
        y : y * k

ven a : Vek(x: 3, y: 4)
sil b : a             ~ a copy: changing b leaves a alone
b.skal!(2)            ~ the ! shows the change where it happens

kan a
kan b
kan "length of a: [a.lar()]"
kan "a + b = [a.plus(b)]"
kan "a = Vek(x: 3, y: 4)? [a = Vek(x: 3, y: 4)]"`],
 ["Mor", "mor.ind", `olo describe(n tal) ru ser : mor n % 15
    0 : "FizzBuzz"
    3, 6, 9, 12 : "Fizz"
    5, 10 : "Buzz"
    zal : n tu ser

pas n ov 1 ta 15
    kana describe(n) + " "
kan

ven score : 83
ven grade : mor score
    90 ta 100 : "A"
    80 tai 90 : "B"
    65 tai 80 : "C"
    zal : "keep going"
kan "score [score] is a [grade]"`],
 ["Promises", "promises.ind", `~ nis: what must be true when the function is called
~ tov: what the function promises about its result, ula
olo klamp(x tal, lo tal, hi tal) ru tal
    nis lo <= hi
    tov ula >= lo, ula <= hi
    zo x < lo ka tem lo
    zo x > hi ka tem hi
    tem x

olo sloppy(x tal) ru tal
    tov ula >= 0
    tem x          ~ forgot the negative case

kan klamp(15, 0, 10)
kan klamp(-3, 0, 10)
kan sloppy(5)
kan sloppy(-5)`],
 ["Primes", "primes.ind", `ven n : 60
ven composite : pila(n + 1, nai)
ven primes [tal] : []

pas i ov 2 ta n
    zo composite[i] ka vel
    primes.pon(i)
    pas j ov i * i ta n sal i
        composite[j] : ya

kan "[primes.lar] primes up to [n]:"
kan primes.jun(", ")
kan "sum [primes.som()], the last five [primes[primes.lar - 5 tai primes.lar]]"`],
 ["Words", "words.ind", `ven sentence : "the quick brown fox jumps over the lazy dog the end"
ven words : sentence.sek(" ")

ven unique [ser] : []
pas w ov words
    zo na unique.kon(w) ka unique.pon(w)
kan "[words.lar] words, [unique.lar] different"

sil longest : ""
sil at : 0
pas i, w ov unique
    zo w.lar > longest.lar
        longest : w
        at : i
kan "longest: [longest.mayu()] (word #[at + 1])"
kan unique.ord()`],
 ["Safety", "safety.ind", `~ Reading past the end of a list, or counting past the largest tal,
~ doesn't quietly give a wrong answer: the VM stops with a clear message.
ven scores : [90, 75, 60]
kan scores[2]

sil big : 2147483647
kan big

kan scores[3]   ~ there is no index 3`],
 ["Traces", "traces.ind", `~ When something goes wrong deep inside, the VM reports
~ the whole chain of calls that led there.
olo find(users [ser], id tal) ru ser
    nis id >= 0
    zo id < users.lar ka tem users[id]
    drun "no user with id [id]"

olo greet(users [ser], id tal)
    kan "hello, [find(users, id)]"

olo greet_all(users [ser], ids [tal])
    pas id ov ids
        greet(users, id)

greet_all(["ada", "grace", "edsger"], [0, 2, 5])`],
 ["Input", "input.ind", `~ kiri() gives the text typed in the input box below the editor.
ven given : kiri()
ven parts : given.sek(" ")
sil total : 0
pas p ov parts
    total : total + (p tu tal)
kan "[parts.lar] numbers, total [total]"`, "4 8 15 16 23 42"],
 ["Units", "units.ind", `~ mira declares a unit. Units made from others convert by themselves.
mira m
mira s
mira kg
mira km : 1000 m
mira h : 3600 s
mira N : kg*m/s^2

ven trip : 42.195 km
ven time : 2.0 h + 1800.0 s       ~ s is turned into h before adding
ven speed : trip / time
kan "speed: [speed], or [speed tu dek m/s]"

ven force : 80.0 kg * 9.81 m/s^2  ~ kg*m/s^2 has a name: N
kan "weight: [force]"

~ [u] names a unit the caller picks; the compiler works it out per call
olo hyp[u](a dek u, b dek u) ru dek u : nu.kar(a * a + b * b)
kan hyp(3.0 m, 4.0 m)
kan hyp(0.3 km, 400.0 m)

~ Mixing kinds of unit is caught before anything runs. Remove the ~ to see:
~ kan trip + time
`],
 ["Ranges", "ranges.ind", `~ A number type can carry its range: tal 1 ta 6, dek 0.0 ta 1.0, tal 0 ta 100 sal 5.
~ The compiler proves what it can; anything else is checked as the program runs.
olo die(face tal 1 ta 6) ru ser : ["one", "two", "three", "four", "five", "six"][face - 1]

kel Hero
    hp tal 0 ta 100 : 100
    olo hurt!(d tal 0 ta 1000)
        sil left : hp - d
        zo left < 0 ka left : 0
        hp : left             ~ proved: left is 0 or more here

olo safe(n tal) ru ser
    zo n < 1 ul n > 6 ka tem "no such face"
    tem die(n)                ~ proved: the line above ruled out the rest

sil h : Hero()
h.hurt!(30)
kan h
kan safe(3)
kan safe(9)

ven rolls [tal 1 ta 6] : [2, 6, 3]
kan rolls
~ Remove the two ~ below: the compiler sees input is always 7 and refuses to run.
~ ven input : 7
~ kan die(input)
`],
 ["Kors", "kors.ind", `~ A kor finds values by key. [ser -> tal] maps text to whole numbers.
ven text : "the cat saw the dog and the cat ran"
ven count [ser -> tal] : [->]
pas w ov text.sek(" ")
    count[w] : count.aho(w, 0) + 1   ~ aho: the value, or 0 if it's missing

kan count
pas w, n ov count                     ~ keys and values, in the order they came
    zo n > 1 ka kan "[w] x [n]"
kan "dog" ov count                    ~ ov asks: is this key there?
count.dro("dog")
kan count.kis()
kan count["dog"]                      ~ a missing key stops the program`],
 ["olo values", "olo.ind", `~ Functions are values: keep them, pass them, give them back.
ven twice : olo(x tal) : x * 2
kan twice(21)

olo apply(f olo(tal) ru tal, v tal) ru tal : f(v)
kan apply(twice, 5)
kan apply(olo(n tal) : n - 1, 5)

~ an olo value keeps a copy of the names it uses
olo adder(n tal) ru olo(tal) ru tal : olo(x tal) : x + n
ven add10 : adder(10)
kan add10(5)

ven ops [ser -> olo(dek, dek) ru dek] : ["+" -> olo(p dek, q dek) : p + q, "*" -> olo(p dek, q dek) : p * q]
kan ops["*"](1.5, 4.0)`],
 ["Gatherings", "gather.ind", `~ A gathering builds a list from a loop, with an optional zo filter.
kan [x * x pas x ov 1 ta 8]
kan [x pas x ov 1 ta 30 zo x % 7 = 0]
kan [[a, b] pas a ov 1 ta 3 pas b ov 1 ta 3 zo a < b]

~ with key -> value it builds a kor
ven names : ["Ana", "Bo", "Cy"]
kan [nm -> nm.lar pas nm ov names]
kan [nm -> i pas i, nm ov names]

~ positions can count from the end: -1 is the last item
kan names[-1]

~ defaults and named values
olo greet(name ser, mark ser : "!") ru ser : "hi " + name + mark
kan greet("Ana")
kan greet(mark: "?", name: "Bo")`],
 ["C logic", "clogic.ind", `~ tal is a 64-bit whole number: exact, and checked
sil f : 1
pas i ov 1 ta 20
    f : f * i
kan "20! = [f]"
kan 9223372036854775807              ~ the largest tal

~ As in C, a number is nai only when it is 0,
~ and ya and nai are 1 and 0 beside numbers.
sil left : 3
lum left
    kana "[left] "
    left : left - 1
kan ""
ven marks : [72, 45, 90, 61]
sil passed : 0
pas m ov marks
    passed : passed + (m >= 50)
kan "[passed] passed"
kan [m pas m ov marks zo m % 2]      ~ the odd ones

~ Unlike C, a tal and a dek compare exactly, and a tal
~ becomes a dek by itself only when nothing is lost.
kan 9007199254740993 = 9007199254740992.0
kan 9007199254740993 tu dek          ~ tu dek rounds on purpose
ven d dek : 9007199254740993         ~ stops: it can't be a dek exactly
kan d`],
 ["Exact numbers", "exact.ind", `~ zan: whole numbers of any size. sef: exact fractions.
sil f zan : 1
pas i ov 1 ta 30
    f : f * i
kan "30! = [f]"

ven tenth sef : 0.1
kan tenth + 0.2 = 0.3                ~ ya: 1/10 + 2/10 is exactly 3/10
kan 0.1 + 0.2 = 0.3                  ~ nai: as dek they are rounded

~ add 1/2 + 1/4 + ... + 1/2^20 exactly
sil s sef : 0
pas k ov 1 ta 20
    s : s + nu.pot(nu.bol(1, 2), k)
kan "[s], short of 1 by [1 - s]"
kan s tu dek                         ~ rounded correctly, only when asked

kan nu.ort(f, nu.pot(2 tu zan, 40))  ~ gcd: the 2s in 30!
kan nu.say(255)                      ~ bits: how many ones`],
 ["Orbits", "orbits.ind", `~ N-body gravity: the Sun, the inner planets and Jupiter, with leapfrog (kick, drift, kick) steps.
~ Lengths in AU and time in years; mu = G M, so the Sun's mu is 4 pi^2 AU^3/yr^2.
mira AU
mira yr
ven sunmu : 4.0 * nu.pi * nu.pi * 1.0 AU^3/yr^2

kel Body
    p tri AU
    v tri AU/yr
    mu dek AU^3/yr^2
    size dek AU
    col ser

olo planet(a dek AU, frac dek, size dek AU, col ser, sunmu dek AU^3/yr^2) ru Body
    ~ a circular orbit: speed sqrt(mu / a)
    ven speed : nu.kar(sunmu / a)
    tem Body(p: tri(1.0, 0.0, 0.0) * a, v: tri(0.0, 0.0, 1.0) * speed, mu: sunmu * frac, size: size, col: col)

sil bs [Body] : []
bs.pon(Body(p: tri(0.0, 0.0, 0.0) * 1.0 AU, v: tri(0.0, 0.0, 0.0) * 1.0 AU/yr, mu: sunmu, size: 0.25 AU, col: "yellow"))
bs.pon(planet(0.387 AU, 1.66e-7, 0.05 AU, "gray", sunmu))
bs.pon(planet(0.723 AU, 2.45e-6, 0.08 AU, "orange", sunmu))
bs.pon(planet(1.0 AU, 3.0e-6, 0.09 AU, "blue", sunmu))
bs.pon(planet(1.524 AU, 3.2e-7, 0.07 AU, "red", sunmu))
bs.pon(planet(5.203 AU, 9.55e-4, 0.18 AU, "brown", sunmu))

~ the accelerations every body feels from all the others
olo accel(bs [Body]) ru [tri AU/yr^2]
    sil acc [tri AU/yr^2] : pila(bs.lar, tri(0.0, 0.0, 0.0) * 1.0 AU/yr^2)
    pas i ov 0 tai bs.lar
        pas j ov i + 1 tai bs.lar
            ven d : bs[j].p - bs[i].p
            ven r : nu.ab(d)
            ven u : d / (r * r * r)
            acc[i] : acc[i] + u * bs[j].mu
            acc[j] : acc[j] - u * bs[i].mu
    tem acc

olo energy(bs [Body]) ru dek
    sil e : 0.0 AU^5/yr^4
    pas i ov 0 tai bs.lar
        e : e + 0.5 * bs[i].mu * nu.nok(bs[i].v, bs[i].v)
        pas j ov i + 1 tai bs.lar
            e : e - bs[i].mu * bs[j].mu / nu.ab(bs[j].p - bs[i].p)
    tem e / (1.0 AU^5/yr^4)

olo spin(bs [Body]) ru tri
    sil l : tri(0.0, 0.0, 0.0) * 1.0 AU^5/yr^3
    pas b ov bs
        l : l + nu.kru(b.p, b.v) * b.mu
    tem l / (1.0 AU^5/yr^3)

ven e0 : energy(bs)
ven l0 : spin(bs)
ven dt : 0.0005 yr
sil a : accel(bs)
sil t : 0.0 yr
pas step ov 1 ta 24000
    pas i ov 0 tai bs.lar
        sil b : bs[i]
        b.v : b.v + a[i] * (dt / 2.0)
        b.p : b.p + b.v * dt
        bs[i] : b
    a : accel(bs)
    pas i ov 0 tai bs.lar
        sil b : bs[i]
        b.v : b.v + a[i] * (dt / 2.0)
        bs[i] : b
    t : t + dt
    zo step % 80 = 0
        pas b ov bs
            gor.top(b.p, b.size, b.col)
        gor.ciz("Earth to Sun (AU)", t / (1.0 yr), nu.ab(bs[3].p - bs[0].p) / (1.0 AU))
        gor.kar()
kan "after [t]: the energy changed by [nu.ab((energy(bs) - e0) / e0)] of itself"
kan "angular momentum changed by [nu.ab(spin(bs) - l0) / nu.ab(l0)] of itself"
kan "Earth is [nu.ab(bs[3].p - bs[0].p)] from the Sun"`],
 ["Bouncing balls", "balls.ind", `~ Balls in a box: gravity, bounces off the walls, and elastic collisions between balls.
mira m
mira s
mira kg
ven g : tri(0.0, -9.81, 0.0) * 1.0 m/s^2
ven dt : 0.004 s
ven half : 2.0 m
ven n : 24

kel Ball
    p tri m
    v tri m/s
    r dek m
    w dek kg
    col ser

ven rnd : zar(7)
ven cols : ["red", "orange", "yellow", "green", "teal", "blue", "purple", "pink"]
sil balls [Ball] : []
pas i ov 0 tai n
    ven r : (0.12 + 0.12 * rnd.ses!()) * 1.0 m
    ven p : tri(rnd.ses!() * 3.0 - 1.5, rnd.ses!() * 2.0, rnd.ses!() * 3.0 - 1.5) * 1.0 m
    ven v : rnd.yon!() * 3.0 m/s
    balls.pon(Ball(p: p, v: v, r: r, w: r * r * r / (0.001 m^3) * 1.0 kg, col: cols[i % cols.lar]))

olo energy(bs [Ball], g tri m/s^2) ru dek
    sil e : 0.0
    pas b ov bs
        e : e + (0.5 * b.w * nu.nok(b.v, b.v) - b.w * nu.nok(g, b.p)) / (1.0 kg * m^2/s^2)
    tem e

kan "energy at the start: [energy(balls, g)]"
sil step : 0
lum step < 2500
    pas i ov 0 tai n
        sil b : balls[i]
        b.v : b.v + g * dt
        b.p : b.p + b.v * dt
        ven lim : half - b.r
        ~ the walls: a ball that went past one is mirrored back, and so is its velocity
        zo b.p.y < -lim
            b.p : tri(b.p.x, -2.0 * lim - b.p.y, b.p.z)
            b.v : tri(b.v.x, -b.v.y, b.v.z)
        zo nu.ab(b.p.x) > lim
            ven wx : zo b.p.x > 0.0 m ka lim zal -lim
            b.p : tri(2.0 * wx - b.p.x, b.p.y, b.p.z)
            b.v : tri(-b.v.x, b.v.y, b.v.z)
        zo nu.ab(b.p.z) > lim
            ven wz : zo b.p.z > 0.0 m ka lim zal -lim
            b.p : tri(b.p.x, b.p.y, 2.0 * wz - b.p.z)
            b.v : tri(b.v.x, b.v.y, -b.v.z)
        balls[i] : b
    ~ ball against ball: swap the velocity along the line between centres, weighted by mass
    pas i ov 0 tai n
        pas j ov i + 1 tai n
            ven d : balls[j].p - balls[i].p
            ven gap : nu.ab(d)
            ven u : nu.nok(balls[j].v - balls[i].v, d)
            zo gap < balls[i].r + balls[j].r ek u < 0.0 m^2/s
                ven k : 2.0 * u / (gap * gap) / (balls[i].w + balls[j].w)
                balls[i].v : balls[i].v + d * (k * balls[j].w)
                balls[j].v : balls[j].v - d * (k * balls[i].w)
    zo step % 10 = 0
        pas b ov balls
            gor.top(b.p, b.r, b.col)
        ~ the box as its 12 edges: pairs of corners that differ in one coordinate
        pas c ov 0 tai 8
            pas bit ov [1, 2, 4]
                zo c % (2 * bit) < bit
                    ven d : c + bit
                    ven a1 : tri(zo c % 2 = 1 ka 2.0 zal -2.0, zo c % 4 >= 2 ka 2.0 zal -2.0, zo c >= 4 ka 2.0 zal -2.0) * 1.0 m
                    ven b1 : tri(zo d % 2 = 1 ka 2.0 zal -2.0, zo d % 4 >= 2 ka 2.0 zal -2.0, zo d >= 4 ka 2.0 zal -2.0) * 1.0 m
                    gor.cig(a1, b1, "#5f8f74")
        gor.ciz("energy", step tu dek, energy(balls, g))
        gor.kar()
    step : step + 1
kan "energy at the end: [energy(balls, g)]"`],
 ["Lorenz", "lorenz.ind", `~ The Lorenz system, solved with the classic fourth-order Runge-Kutta method.
~ dx/dt = s (y - x), dy/dt = x (r - z) - y, dz/dt = x y - b z
olo f(p tri) ru tri : tri(10.0 * (p.y - p.x), p.x * (28.0 - p.z) - p.y, p.x * p.y - 8.0 / 3.0 * p.z)

olo rk4(p tri, h dek) ru tri
    ven k1 : f(p)
    ven k2 : f(p + k1 * (h / 2.0))
    ven k3 : f(p + k2 * (h / 2.0))
    ven k4 : f(p + k3 * h)
    tem p + (k1 + k2 * 2.0 + k3 * 2.0 + k4) * (h / 6.0)

ven h : 0.005
sil p : tri(1.0, 1.0, 1.0)
sil q : tri(1.0, 1.0, 1.000001)        ~ a second start, a millionth away
sil trail [tri] : []
pas i ov 1 ta 6000
    ven np : rk4(p, h)
    trail.pon(np)
    p : np
    q : rk4(q, h)
    zo i % 40 = 0
        ~ the last 1600 points of the path, as 400 segments, brighter towards the end
        ven from : nu.mak(0, trail.lar - 1600)
        pas k ov from + 4 tai trail.lar sal 4
            gor.cig(trail[k - 4], trail[k], zo k > trail.lar - 400 ka "cyan" zal "#2f6f7d")
        gor.top(p, 0.6, "yellow")
        gor.top(q, 0.6, "pink")
        gor.ciz("x", i tu dek * h, p.x)
        gor.ciz("distance", i tu dek * h, nu.ab(p - q))
        gor.kar()
kan "after [6000.0 * h] time units: [p]"
kan "the two starts, a millionth apart, are now [nu.ab(p - q)] apart"`],
 ["Ripples", "ripples.ind", `~ Ripples on a pond: the wave equation u_tt = c^2 (u_xx + u_yy) on a 48 x 48 grid, stepped
~ with the leapfrog scheme. Two drops fall in; the waves spread, cross and bounce off the edges.
ven n : 48
ven cc : 0.25                        ~ (c dt / dx)^2: below 1/2, so the scheme is stable
sil now [[dek]] : pila(n, pila(n, 0.0))
sil before [[dek]] : pila(n, pila(n, 0.0))
olo drop(u [[dek]], ci tal, cj tal, depth dek)
    pas i ov 1 tai u.lar - 1
        pas j ov 1 tai u.lar - 1
            ven d2 : ((i - ci) * (i - ci) + (j - cj) * (j - cj)) tu dek
            u[i][j] : u[i][j] - depth * nu.ekp(0.0 - d2 / 6.0)
drop(now, 14, 16, 1.0)
drop(now, 32, 30, 0.7)
before : [[v pas v ov row] pas row ov now]
olo energy(u [[dek]], w [[dek]], cc dek) ru dek
    sil e : 0.0
    pas i ov 1 tai u.lar - 1
        pas j ov 1 tai u.lar - 1
            ven ut : u[i][j] - w[i][j]
            ven ux : u[i + 1][j] - u[i][j]
            ven uy : u[i][j + 1] - u[i][j]
            e : e + ut * ut + cc * (ux * ux + uy * uy)
    tem e
pas step ov 0 tai 360
    sil next [[dek]] : pila(n, pila(n, 0.0))
    pas i ov 1 tai n - 1
        pas j ov 1 tai n - 1
            next[i][j] : 2.0 * now[i][j] - before[i][j] + cc * (now[i - 1][j] + now[i + 1][j] + now[i][j - 1] + now[i][j + 1] - 4.0 * now[i][j])
    before : now
    now : next
    zo step % 6 = 0
        pas i ov 0 tai n sal 2
            pas j ov 0 tai n sal 2
                ven hgt : now[i][j]
                gor.top(tri(i tu dek - 23.5, 3.0 * hgt, j tu dek - 23.5), 0.55, zo hgt > 0.02 ka "#7fcbe9" zal zo hgt < -0.02 ka "#1f4f9a" zal "#3e63dd")
        gor.ciz("energy", step tu dek, energy(now, before, cc))
        gor.kar()
kan "the wave energy after 360 steps: [energy(now, before, cc)]"`],
 ["Flock", "boids.ind", `~ Boids: a flock with three rules (keep apart, match your neighbours' heading, move to their
~ middle), plus a gentle pull back towards the centre. Every bird is an agent with its own state.
kel Bird
    p tri
    v tri

ven rnd : zar(11)
ven n : 90
sil fl [Bird] : []
pas i ov 0 tai n
    fl.pon(Bird(p: rnd.yon!() * (6.0 * rnd.ses!()), v: rnd.yon!() * 0.6))

olo limit(v tri, top dek) ru tri
    ven s : nu.ab(v)
    zo s > top ka tem v * (top / s)
    tem v

pas step ov 0 tai 400
    sil nx [Bird] : []
    pas i ov 0 tai n
        sil apart : tri(0.0, 0.0, 0.0)
        sil head : tri(0.0, 0.0, 0.0)
        sil mid : tri(0.0, 0.0, 0.0)
        sil near : 0
        pas j ov 0 tai n
            zo i =/= j
                ven d : fl[j].p - fl[i].p
                ven r : nu.ab(d)
                zo r < 3.0
                    near : near + 1
                    head : head + fl[j].v
                    mid : mid + fl[j].p
                    zo r < 0.8 ka apart : apart - d / (r * r + 0.01)
        sil v : fl[i].v + apart * 0.03 - fl[i].p * 0.002
        zo near > 0
            ven k : near tu dek
            v : v + (head / k - fl[i].v) * 0.05 + (mid / k - fl[i].p) * 0.01
        v : limit(v, 0.9)
        nx.pon(Bird(p: fl[i].p + v * 0.1, v: v))
    fl : nx
    zo step % 4 = 0
        pas b ov fl
            gor.top(b.p, 0.18, "white")
            gor.cig(b.p, b.p - nu.yon(b.v) * 0.5, "cyan")
        gor.kar()
sil spread : 0.0
ven centre : [b.p pas b ov fl].som() / (n tu dek)
pas b ov fl
    spread : spread + nu.ab(b.p - centre)
kan "the flock's middle is at [centre], and a bird is on average [spread / (n tu dek)] from it"`],
 ["Epidemic", "epidemic.ind", `~ Two models of the same epidemic. First the SIR equations, solved with RK4:
~ dS/dt = -b S I / N, dI/dt = b S I / N - g I, dR/dt = g I.
~ Then 400 random-walking people who infect each other when close and recover at the same rate.
ven b : 0.32
ven g : 0.1
ven pop : 400.0
olo f(q tri, b dek, g dek, pop dek) ru tri
    ven new : b * q.x * q.y / pop
    tem tri(0.0 - new, new - g * q.y, g * q.y)
sil q : tri(pop - 4.0, 4.0, 0.0)
ven h : 0.25
pas i ov 1 ta 640
    ven k1 : f(q, b, g, pop)
    ven k2 : f(q + k1 * (h / 2.0), b, g, pop)
    ven k3 : f(q + k2 * (h / 2.0), b, g, pop)
    ven k4 : f(q + k3 * h, b, g, pop)
    q : q + (k1 + k2 * 2.0 + k3 * 2.0 + k4) * (h / 6.0)
    zo i % 4 = 0 ka gor.ciz("ill (equations)", i tu dek * h, q.y)
kan "equations: in the end [q.z] of [pop] had it"

~ the agents: 0 well, 1 ill, 2 recovered
kel Who
    p tri
    state tal
ven rnd : zar(99)
sil folk [Who] : []
pas i ov 0 tai 400
    folk.pon(Who(p: tri(rnd.ses!() * 20.0 - 10.0, 0.0, rnd.ses!() * 20.0 - 10.0), state: zo i < 4 ka 1 zal 0))
pas day ov 0 tai 160
    pas i ov 0 tai folk.lar
        sil w : folk[i]
        ven step : rnd.yon!() * 0.9
        w.p : tri(nu.mak(-10.0, nu.mun(10.0, w.p.x + step.x)), 0.0, nu.mak(-10.0, nu.mun(10.0, w.p.z + step.z)))
        zo w.state = 1 ek rnd.ses!() < g ka w.state : 2
        folk[i] : w
    ~ each ill person passes it to each well person within reach with a small chance
    pas i ov 0 tai folk.lar
        zo folk[i].state = 1
            pas j ov 0 tai folk.lar
                zo folk[j].state = 0 ek nu.ab(folk[j].p - folk[i].p) < 0.9 ek rnd.ses!() < 0.5
                    sil w2 : folk[j]
                    w2.state : 1
                    folk[j] : w2
    sil ill : 0
    pas w ov folk
        ill : ill + (w.state = 1)
        ven col : mor w.state
            0 : "white"
            1 : "red"
            zal : "teal"
        gor.top(w.p, 0.22, col)
    gor.ciz("ill (people)", day tu dek, ill tu dek)
    gor.kar()
sil had : 0
pas w ov folk
    had : had + (w.state > 0)
kan "people: in the end [had] of [folk.lar] had it"`],
 ["Compile error", "oops.ind", `~ The compiler catches mistakes before anything runs.
sil count : 0
pas i ov 1 ta 3
    count : count + i
kan "Total: [count]"

~ a misspelled name makes a new value that is never used:
ven cuont : count + 1`]
];

const TOUR = [
 ["ven and sil", "ven makes a value that never changes; sil makes one that can. Change a value with name : new value. A value that is never used is an error, which catches typos.", `ven limit : 10        ~ fixed
sil tries : 0         ~ can change
ven city ser : "Athens"
tries : tries + 1
kan "[city]: [tries]/[limit]"`],
 ["Blocks", "A block is the indented lines under the line that opens it. Short blocks fit on one line with ka.", `ven n : 7
zo n % 2 = 0
    kan "even"
zal
    kan "odd"
zo n > 5 ka kan "big" zal kan "small"`],
 ["Text", "Any text can hold [expressions]; [[ and ]] are real brackets. Slices use ranges.", `ven who : "Ada Lovelace"
kan "[who] has [who.lar] letters"
kan who[0 tai 3].mayu()
kan who.muta("Ada", "Augusta")
kan "-".ripa(12)`],
 ["Lists", "[tal] is a list of whole numbers. Every index is checked, and = compares contents.", `ven squares [tal] : []
pas i ov 0 tai 5
    squares.pon(i * i)
kan squares
kan "[squares.som()] [squares.mak()] [squares[1 ta 3]]"
kan squares = [0, 1, 4, 9, 16]`],
 ["Ranges and loops", "a ta b goes through b; a tai b stops before it; sal sets the step. tiru repeats a block.", `pas i ov 1 ta 10 sal 3
    kana "[i] "
kan
pas i ov 10 ta 0 sal -2
    kana "[i] "
kan
tiru 3
    kana "hi "
kan`],
 ["Kels", "A kel bundles named fields with its own functions. Only functions named with ! may change the fields.", `kel Plant
    name ser
    days tal : 0
    olo grow!(n tal)
        days : days + n
    olo ready() ru vis : days >= 30

sil p : Plant(name: "Basil")
p.grow!(31)
kan "[p] ready: [p.ready()]"`],
 ["Mor", "mor chooses by value or range. It must handle every case, and a repeated case is an error.", `ven hour : 14
ven part : mor hour
    5 tai 12 : "morning"
    12 tai 18 : "afternoon"
    18 ta 22 : "evening"
    zal : "night"
kan "good [part]"`],
 ["Promises", "nis is checked when a function is called; tov is checked against ula, the result, when it gives back.", `olo root(x dek) ru dek
    nis x >= 0
    tov ula * ula <= x + 0.000001
    tem nu.kar(x)

kan root(2)
kan root(-1)`]
,
 ["Units", "mira declares a unit, alone or made from others. Units travel with numbers through every calculation, and the compiler converts or rejects mixtures.", `mira m
mira s
mira km : 1000 m
ven d : 1.5 km + 300.0 m
ven t : 90.0 s
kan "[d] in [t] is [d / t]"
kan d / 1.0 m             ~ dividing by a unit gives a plain number`],
 ["Ranges in types", "A type like tal 0 ta 100 holds only those values. A check runs only where the compiler can't prove the value fits.", `olo percent(x tal 0 ta 100) ru ser : "[x]%"
ven done : 42
kan percent(done)          ~ proved: done is always 42
sil level : 95
level : level + 10
kan percent(level)         ~ checked as it runs: 105 is too much`],
 ["Kors", "A kor holds values found by key. Its type is written [key -> value]; keys are tal, vis or ser. An empty kor is [->].", `ven stock [ser -> tal] : ["apple" -> 3]
stock["pear"] : 5
stock["apple"] : stock["apple"] + 1
kan stock
kan stock.aho("plum", 0)
kan "pear" ov stock`],
 ["olo values", "olo(x tal) : x * 2 is a function you can keep in a value. It keeps a copy of any names it uses, and its type is written olo(tal) ru tal.", `ven bump : olo(x tal) : x + 1
olo twice(f olo(tal) ru tal, v tal) ru tal : f(f(v))
kan twice(bump, 5)
kan twice(olo(x tal) : x * 10, 5)`],
 ["Gatherings and ov", "[e pas x ov xs zo test] builds a list in one line; with k -> v it builds a kor. ov alone asks if something is in a list, text or kor.", `ven odd : [n pas n ov 1 ta 9 zo n % 2 = 1]
kan odd
kan 7 ov odd
kan [n -> n * n pas n ov odd]
kan odd[-1]               ~ -1 is the last item`],
 ["Defaults and names", "A parameter can have a default value. A call can name its values, in any order, after the ones given in order.", `olo box(w tal : 1, h tal : 1, fill ser : "#") ru ser
    tem (fill.ripa(w) + "\\n").ripa(h)
kana box()
kana box(h: 2, w: 4)
kana box(fill: "*", w: 3)`],
 ["64-bit tal", "A tal holds any whole number from -9223372036854775808 to 9223372036854775807, exactly. Going past either end stops the program instead of wrapping around.", `sil f : 1
pas i ov 1 ta 25
    f : f * i              ~ 21! no longer fits
    kan "[i]! = [f]"`],
 ["Exact numbers", "zan is a whole number of any size, and sef is an exact fraction, always in lowest terms. They never round and never overflow. A dek never turns exact by itself, and an exact number never turns into a dek by itself: write tu sef or tu dek.", `sil n zan : 1
tiru 100
    n : n * 2
kan n
ven price sef : 19.99
kan price * 1.24              ~ exactly 61969/2500
kan (price * 1.24) tu dek
kan nu.bol(355, 113) - 3`],
 ["Vectors with units", "tri is a 3D vector of dek. It can carry a unit, and the compiler checks the physics: a tri m/s times a dek s is a tri m, and adding metres to seconds doesn't compile. nu.ab gives a tri's length, nu.nok and nu.kru its dot and cross products, nu.yon its direction.", `mira m
mira s
ven g : tri(0.0, -9.81, 0.0) * 1.0 m/s^2
sil p : tri(0.0, 10.0, 0.0) * 1.0 m
sil v : tri(4.0, 0.0, 1.0) * 1.0 m/s
ven dt : 0.01 s
lum p.y > 0.0 m
    v : v + g * dt
    p : p + v * dt
kan "landed at [p], going [nu.ab(v)]"
kan nu.kru(tri(1.0, 0.0, 0.0), tri(0.0, 1.0, 0.0))`],
 ["Random numbers", "zar(seed) makes random numbers that are the same on every run and every VM, so a simulation can be repeated exactly. ses!() gives a dek from 0 up to 1, ati!(a, b) a whole number from a to b, gau!() a normal one, yon!() a random direction.", `ven r : zar(42)
kan r.ses!()
kan [r.ati!(1, 6) pas i ov 0 tai 10]
kan r.gau!()
kan r.yon!()`],
 ["Drawing", "gor draws: top (a sphere), kut (a box), cig (a line), nok (a point), and kar shows what has been drawn as one frame. ciz adds a point to a plot. A program that draws lists the draw ability, and here the 3D and Plot tabs show it.", `pas i ov 0 tai 60
    ven a : i tu dek * 0.2
    pas k ov 0 tai 12
        ven b : k tu dek * 0.5236
        gor.top(tri(nu.kos(a + b) * 3.0, nu.sen(a * 2.0 + b), nu.sen(a + b) * 3.0), 0.3, zo k % 2 = 0 ka "cyan" zal "pink")
    gor.ciz("height", i tu dek, nu.sen(a * 2.0))
    gor.kar()`],
 ["Numbers as ya or nai", "As in C, a number used as a condition is nai only when it is 0, and ya and nai count as 1 and 0 beside numbers. A tal becomes a dek by itself only when it fits exactly; tu dek rounds on purpose.", `ven scores : [0, 7, 0, 3]
sil nonzero : 0
pas s ov scores
    nonzero : nonzero + (s =/= 0)
    zo s ka kan "scored [s]"
kan "[nonzero] of [scores.lar]"`]
];

const WORDS = [
 ["ven", "make a fixed value", "ven max : 10"],
 ["sil", "make a value that can change", "sil count : 0"],
 [":", "give a value; change a sil value", "count : count + 1"],
 ["olo … ru", "a function, and the type of its result", "olo twice(n tal) ru tal : n * 2"],
 ["tem", "give back a result (or stop early)", "tem total"],
 ["nis", "what a function needs when called", "nis b =/= 0"],
 ["tov · ula", "what a function promises · its result", "tov ula >= 0"],
 ["zo · ka · zal", "when · then (one line) · otherwise", "zo x > 3 ka kan \"big\" zal kan \"small\""],
 ["lum", "keep going while", "lum n > 0"],
 ["pas … ov", "for each item in a list, text, range or kor (its keys)", "pas w ov words"],
 ["ta · tai · sal", "through · up to (not including) · step", "pas i ov 0 tai 10 sal 2"],
 ["tiru", "repeat a block n times", "tiru 3"],
 ["kes · vel", "stop the loop · skip to the next round", "zo i = 5 ka kes"],
 ["mor", "choose by value or range; zal is the other case", "mor n\n    0 : \"none\"\n    zal : \"some\""],
 ["kel · mi", "a bundle of named fields with functions · the bundle itself", "kel Punto"],
 ["name!", "a kel function that changes its kel; callers write the ! too", "p.grow!(3)"],
 ["kan · kana", "show a value, with or without a new line", "kan \"hi\""],
 ["vok", "check something is true, or stop", "vok total >= 0, \"negative\""],
 ["drun", "stop with a message", "drun \"no user [id]\""],
 ["tu", "convert: numbers, text to numbers, anything to text", "\"42\" tu tal"],
 ["ek · ul · na", "and · or · not", "na (a ek b)"],
 ["ya · nai", "yes · no", "ven ok : ya"],
 ["= · =/=", "is the same as · is not", "a =/= b"],
 ["~", "a note to the reader, ignored by the compiler", "~ like this"],
 ["tal · dek · vis · ser", "64-bit whole number · decimal number · yes/no · text", "ven x dek : 2.5"],
 ["[tal]", "a list of tal (any type works inside the brackets)", "ven xs [tal] : []"],
 ["kiri()", "the text given to the program as input", "ven line : kiri()"],
 ["pila(n, v)", "a list of n independent copies of v", "pila(3, 0)"],
 ["x.lar · x[i] · x[a tai b]", "size · one item · a slice, for lists and text", "words.lar"],
 ["pon · ens · dro · lez · vas", "add · insert at · remove at · take the last · empty", "xs.pon(4)"],
 ["kon · ken · jun", "contains · find (−1 if not) · join into text", "xs.jun(\", \")"],
 ["ord · tur · som · mak · mun", "sorted · reversed · sum · largest · smallest", "xs.ord()"],
 ["mayu · minu · lis", "upper case · lower case · trim spaces (text)", "s.mayu()"],
 ["sek · muta · ripa · ini · fin", "split · replace · repeat · starts with · ends with (text)", "s.sek(\" \")"],
 ["nu.kar · pot · ab · mak · mun", "square root · power · absolute · larger · smaller", "nu.kar(2)"],
 ["nu.baj · sub · ron · pi", "round down · round up · round · π", "nu.ron(2.5)"],
 ["mira", "declare a unit, or make one from others", "mira km : 1000 m"],
 ["5.0 km · dek m/s", "a number with a unit · a type with a unit", "ven v dek m/s : 3.0 m/s"],
 ["tal 1 ta 6", "a number type that only holds that range (sal adds a step)", "olo die(f tal 1 ta 6)"],
 ["olo f[u](…)", "a function for any unit u, worked out at each call", "olo sq[u](x dek u) ru dek u^2"],
 ["[ser -> tal]", "a kor: values found by key; keys are tal, vis, ser or zan", "ven age [ser -> tal] : [\"Ana\" -> 31]"],
 ["[->] · m[k]", "an empty kor · the value for a key (stops if missing)", "age[\"Bo\"] : 4"],
 ["aho · kis · vos", "the value or a fallback · the keys · the values (kor)", "age.aho(\"Cy\", 0)"],
 ["kon · dro · vas", "has the key · remove a key · empty (kor)", "age.dro(\"Bo\")"],
 ["olo(x tal) : …", "a function as a value; it keeps a copy of the names it uses", "ven sq : olo(x tal) : x * x"],
 ["olo(tal) ru tal", "the type of a function value", "olo on(f olo(tal) ru tal) ru tal : f(1)"],
 ["[e pas x ov xs zo c]", "a gathering: a list (or a kor, with k -> v) built from a loop", "[x * x pas x ov xs zo x > 0]"],
 ["x ov xs", "is x in the list or text, or a key of the kor", "zo \"a\" ov name ka kan \"yes\""],
 ["xs[-1]", "count from the end: −1 is the last item", "kan words[-1]"],
 ["p tal : 1 · f(p: 2)", "a default value · a value given by name", "greet(mark: \"?\", name: \"Bo\")"],
 ["zo n · lum n", "a number as a condition: nai only when it is 0", "lum left"],
 ["ya + 1", "ya and nai are 1 and 0 beside numbers", "count : count + (x > 3)"],
 ["tu dek", "a tal as a dek, rounded if it must be; by itself it must fit exactly", "big tu dek"],
 ["zan · sef", "a whole number of any size · an exact fraction, always reduced", "ven third sef : nu.bol(1, 3)"],
 ["nu.bol · pay · nim", "make a fraction · its top · its bottom", "nu.bol(6, -8)"],
 ["nu.ort · kok", "greatest common divisor · whole square root", "nu.ort(84, 36)"],
 ["nu.bek · bul · bix · bot", "bits: and · or · either but not both · flip every bit", "nu.bix(6, 3)"],
 ["nu.sol · sag · say · boy", "shift left (checked) · shift right · count the ones · bits needed", "nu.sol(1, 10)"],
 ["nu.lun · ekp · sen · kos · tan · ata · ata2", "ln · e^x · sin · cos · tan · atan · atan of y/x by quadrant", "nu.ata2(1.0, -1.0)"],
 ["6.674e-11", "a number with an exponent: 6.674 times 10 to the -11", "ven G : 6.674e-11"],
 ["tri · tri m/s", "a 3D vector of dek · one with a unit", "ven v : tri(1.0, 2.0, 0.0) * 1.0 m/s"],
 ["v.x · v.y · v.z", "a tri's three parts", "kan p.y"],
 ["nu.ab · nok · kru · yon", "a tri's length · dot product · cross product · direction", "nu.kru(a, b)"],
 ["zar(seed)", "random numbers, the same on every run and every VM", "ven r : zar(42)"],
 ["ses! · ati! · gau! · yon!", "from 0 up to 1 · a whole number from a to b · normal · a direction", "r.ati!(1, 6)"],
 ["gor.top · kut · cig · nok", "draw a sphere · a box · a line · a point", "gor.top(p, 0.5, \"red\")"],
 ["gor.kar · ciz", "show what is drawn as one frame · add a point to a plot", "gor.ciz(\"energy\", t, e)"]
];
