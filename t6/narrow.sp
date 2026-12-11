olo pick(i tal 0 ta 99) ru tal : i
olo a(n tal) ru tal
    zo n < 0 ul n > 99 ka tem -1
    tem pick(n)
olo b(n tal) ru tal
    nis n >= 0, n < 100
    tem pick(n)
olo c(n tal) ru tal : zo n >= 0 ek n <= 99 ka pick(n) zal 0
olo d() ru tal
    sil t : 0
    pas i ov 0 tai 100
        t : t + pick(i)
    tem t
olo e(n tal) ru tal : pick(n)
kan a(5) + b(6) + c(7) + d() + e(8)
