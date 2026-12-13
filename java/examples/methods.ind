kel Counter
    label ser
    count tal : 0
    olo tick!()
        count : count + 1
    olo ticks!(n tal)
        nis n >= 0
        tiru n
            tick!()
    olo show() ru ser : "[label]: [count]"
sil c : Counter(label: "clicks")
c.ticks!(3)
c.tick!()
kan c.show()
ven many : [Counter(label: "a"), Counter(label: "b")]
many[1].ticks!(2)
kan many
c.ticks!(-1)
