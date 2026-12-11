~ checked value ranges
olo roll(n tal 1 ta 6) ru tal 1 ta 6 : 7 - n
kan roll(1)
kan roll(6)

kel Hero
    name ser
    hp tal 0 ta 100 : 100
    luck dek 0.0 ta 1.0 : 0.5

    olo hurt!(d tal 0 ta 1000)
        sil left : hp - d
        zo left < 0 ka left : 0
        hp : left

sil h : Hero(name: "Ana")
h.hurt!(30)
kan h
h.hurt!(500)
kan h

olo pct(x tal) ru tal 0 ta 100
    nis x >= 0, x <= 100
    tem x
kan pct(42)

olo grade(score tal) ru ser
    zo score < 0 ul score > 100 ka tem "invalid"
    ven p : pct(score)
    tem "ok [p]"
kan grade(70)
kan grade(140)

sil xs [tal 1 ta 6] : [3, 4]
xs.pon(5)
kan xs
ven zs [tal 0 ta 9] : pila(3, 0)
kan zs
pas i ov 0 tai 10
    zs.pon(i)
kan zs.lar
ven evens tal 0 ta 10 sal 2 : 4
kan evens
sil c tal 1 ta 3
kan c
ven q : 3
ven r tal 0 ta 5 : q + 2
kan r
kan "7" tu tal 0 ta 9
kan zo q > 2 ka 10 zal 20
