kel In
    v tal
kel Out
    inner In
    tags [ser] : []
    olo bump!()
        inner.v : inner.v + 1
    olo reset!()
        mi : Out(inner: In(v: 0))
sil o : Out(inner: In(v: 1))
o.bump!()
ven xs : [o, o]
xs[0].inner.v : 50
xs[1].bump!()
kan "[o] [xs]"
ven ys : xs[0 tai 2]
ys[0].inner.v : 99
kan "[xs[0].inner.v] [ys[0].inner.v]"
ven zs : xs.tur()
zs[0].inner.v : 7
kan "[xs[1].inner.v] [zs[0].inner.v]"
o.reset!()
kan o
sil total : 0
pas i ov 0 tai 5
    pas j ov 0 tai 5
        zo j > i ka kes
        zo j = 1 ka vel
        total : total + j
kan total
pas i, w ov ["a", "b"]
    kana "[i][w] "
kan
