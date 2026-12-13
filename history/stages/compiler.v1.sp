~ ============================================================================
~ The Sprout compiler, written in Sprout.
~
~ It reads Sprout source from kiri(), and writes the compiled program, a seed,
~ with kana. When the source has a mistake it stops with
~     drun "@line:col:message"
~ which the host shows as a compile error.
~
~ Parts: words and marks (lexi), the shape of the program (Par), and checking
~ plus code writing in one pass (Gen), which ends by writing the seed.
~ ============================================================================

~ ---------------------------------------------------------------- small helpers

olo mis(l tal, c tal, m ser) ru ser : "@" + (l tu ser) + ":" + (c tu ser) + ":" + m

olo isdig(c ser) ru vis : c >= "0" ek c <= "9"

olo isalpha(c ser) ru vis : (c >= "a" ek c <= "z") ul (c >= "A" ek c <= "Z") ul c = "_"

olo keyword(w ser) ru vis
    mor w
        "ven", "sil", "olo", "ru", "tem", "nis", "tov", "ula", "zo", "ka", "zal", "lum" : tem ya
        "pas", "ov", "ta", "tai", "sal", "tiru", "kes", "vel", "mor", "kel", "mi", "kan" : tem ya
        "kana", "vok", "drun", "tu", "ek", "ul", "na", "ya", "nai", "tal", "dek", "vis", "ser" : tem ya
        zal : tem nai

olo istype(w ser) ru vis : w = "tal" ul w = "dek" ul w = "vis" ul w = "ser"

olo isnum(t tal) ru vis : t = 0 ul t = 1

olo foreign(s ser) ru ser
    mor s
        "==" : tem "compare with a single ="
        "!=" : tem "write =/= for 'is not'"
        "->" : tem "the result type follows ru: olo f(x tal) ru tal"
        ".." : tem "ranges are written 1 ta 10 (through) or 0 tai 10 (up to)"
        "//", "#" : tem "notes start with ~"
        "&&", "&" : tem "write ek"
        "||", "|" : tem "write ul"
        "+=" : tem "write x : x + 1"
        "-=" : tem "write x : x - 1"
        "*=" : tem "write x : x * 2"
        "{" : tem "Sprout uses indentation, not braces"
        "}" : tem "Sprout uses indentation, not braces"
        ";" : tem "a line ends a statement — remove the ;"
        "!" : tem "write na for 'not'"
        "?" : tem "write zo c ka a zal b"
        "$" : tem "text fills in [[values]] by itself"
        "'" : tem "text goes in double quotes"
        zal : tem ""

olo jq(s ser) ru ser : "\"" + s.muta("\\", "\\\\").muta("\"", "\\\"").muta("\n", "\\n").muta("\t", "\\t").muta("\r", "\\r") + "\""

olo jqs(xs [ser]) ru ser
    ven out [ser] : []
    pas x ov xs
        out.pon(jq(x))
    tem out.jun(",")

~ ---------------------------------------------------------------- words and marks

kel Tok
    k ser
    s ser : ""
    n dek : 0
    line tal : 0
    col tal : 0
    a tal : 0
    b tal : 0
    parts [ser] : []
    pcode [vis] : []
    pline [tal] : []
    pcol [tal] : []

olo lexi(src ser, l0 tal, c0 tal, inline vis) ru [Tok]
    ven toks [Tok] : []
    ven ind [tal] : [0]
    ven n : src.lar
    sil i : 0
    sil line : l0
    sil col : c0
    sil depth : 0
    sil start : na inline
    lum i < n
        zo start
            sil j : i
            sil sp : 0
            lum j < n ek (src[j] = " " ul src[j] = "\r")
                zo src[j] = " " ka sp : sp + 1
                j : j + 1
            zo j < n ek src[j] = "\t" ka drun mis(line, j - i + 1, "indent with spaces, not tabs")
            zo j >= n
                i : j
                kes
            zo src[j] = "\n" ul src[j] = "~"
                lum j < n ek src[j] =/= "\n"
                    j : j + 1
                i : j + 1
                line : line + 1
                col : 1
                vel
            col : col + (j - i)
            i : j
            start : nai
            ven top : ind[ind.lar - 1]
            zo sp > top
                ind.pon(sp)
                toks.pon(Tok(k: "IN", line: line, col: col, a: i, b: i))
            zal zo sp < top
                lum sp < ind[ind.lar - 1]
                    ind.lez()
                    toks.pon(Tok(k: "DE", line: line, col: col, a: i, b: i))
                zo ind[ind.lar - 1] =/= sp ka drun mis(line, col, "this line's indentation doesn't line up with any block above it")
            vel
        ven c : src[i]
        zo c = "\n"
            zo depth > 0 ul inline
                i : i + 1
                line : line + 1
                col : 1
                vel
            zo toks.lar > 0 ek toks[toks.lar - 1].k =/= "NL" ka toks.pon(Tok(k: "NL", line: line, col: col, a: i, b: i))
            i : i + 1
            line : line + 1
            col : 1
            start : ya
            vel
        zo c = " " ul c = "\r"
            i : i + 1
            col : col + 1
            vel
        zo c = "\t" ka drun mis(line, col, "use spaces, not tabs")
        zo c = "~"
            lum i < n ek src[i] =/= "\n"
                i : i + 1
            vel
        zo isdig(c)
            sil j : i
            lum j < n ek isdig(src[j])
                j : j + 1
            sil isd : nai
            zo j + 1 < n ek src[j] = "." ek isdig(src[j + 1])
                isd : ya
                j : j + 1
                lum j < n ek isdig(src[j])
                    j : j + 1
            zo j < n ek isalpha(src[j]) ka drun mis(line, col, "'" + src[i tai j + 1] + "' isn't a number")
            toks.pon(Tok(k: zo isd ka "dek" zal "int", n: src[i tai j] tu dek, line: line, col: col, a: i, b: j))
            col : col + (j - i)
            i : j
            vel
        zo isalpha(c)
            sil j : i
            lum j < n ek (isalpha(src[j]) ul isdig(src[j]))
                j : j + 1
            sil w : src[i tai j]
            ven kwd : keyword(w)
            zo j < n ek src[j] = "!" ek na kwd
                w : w + "!"
                j : j + 1
            toks.pon(Tok(k: zo kwd ka "kw" zal "id", s: w, line: line, col: col, a: i, b: j))
            col : col + (j - i)
            i : j
            vel
        zo c = "\""
            sil j : i + 1
            sil buf : ""
            ven ps [ser] : []
            ven pc [vis] : []
            ven pl [tal] : []
            ven pcc [tal] : []
            sil done : nai
            lum na done
                zo j >= n ka drun mis(line, col, "this text is never closed — add a \" before the end of the line")
                zo src[j] = "\n" ka drun mis(line, col, "this text is never closed — add a \" before the end of the line")
                ven ch : src[j]
                zo ch = "\""
                    done : ya
                    j : j + 1
                zal zo ch = "\\"
                    sil e : ""
                    zo j + 1 < n ka e : src[j + 1]
                    mor e
                        "n" : buf : buf + "\n"
                        "t" : buf : buf + "\t"
                        "r" : buf : buf + "\r"
                        "\"" : buf : buf + "\""
                        "\\" : buf : buf + "\\"
                        zal : drun mis(line, col + (j - i), "unknown escape \\" + e + " — use \\n, \\t, \\\", \\\\, or [[[[ ]]]] for brackets")
                    j : j + 2
                zal zo ch = "[["
                    zo j + 1 < n ek src[j + 1] = "[["
                        buf : buf + "[["
                        j : j + 2
                    zal
                        sil d : 1
                        sil k : j + 1
                        lum k < n ek d > 0
                            ven x : src[k]
                            zo x = "\n" ka kes
                            zo x = "\""
                                k : k + 1
                                lum k < n ek src[k] =/= "\"" ek src[k] =/= "\n"
                                    zo src[k] = "\\" ka k : k + 1
                                    k : k + 1
                            zal zo x = "[["
                                d : d + 1
                            zal zo x = "]]"
                                d : d - 1
                            zo d > 0 ka k : k + 1
                        zo d > 0 ka drun mis(line, col + (j - i), "a [[ in this text is never closed with ]] (write [[[[ for a real bracket)")
                        zo buf =/= ""
                            ps.pon(buf)
                            pc.pon(nai)
                            pl.pon(0)
                            pcc.pon(0)
                        buf : ""
                        ps.pon(src[j + 1 tai k])
                        pc.pon(ya)
                        pl.pon(line)
                        pcc.pon(col + (j - i) + 1)
                        j : k + 1
                zal zo ch = "]]"
                    zo j + 1 < n ek src[j + 1] = "]]"
                        buf : buf + "]]"
                        j : j + 2
                    zal
                        drun mis(line, col + (j - i), "a lone ]] in text must be written ]]]]")
                zal
                    buf : buf + ch
                    j : j + 1
            zo ps.lar = 0
                toks.pon(Tok(k: "text", s: buf, line: line, col: col, a: i, b: j))
            zal
                zo buf =/= ""
                    ps.pon(buf)
                    pc.pon(nai)
                    pl.pon(0)
                    pcc.pon(0)
                toks.pon(Tok(k: "interp", line: line, col: col, a: i, b: j, parts: ps, pcode: pc, pline: pl, pcol: pcc))
            col : col + (j - i)
            i : j
            vel
        sil two : ""
        zo i + 1 < n ka two : src[i tai i + 2]
        sil three : ""
        zo i + 2 < n ka three : src[i tai i + 3]
        sil opw : ""
        zo three = "=/="
            opw : three
        zal zo two = "<=" ul two = ">="
            opw : two
        zal zo foreign(two) =/= ""
            drun mis(line, col, "'" + two + "' isn't Sprout — " + foreign(two))
        zal zo "=<>+-*/%()[[]],.:".kon(c)
            opw : c
        zal zo foreign(c) =/= ""
            drun mis(line, col, "'" + c + "' isn't Sprout — " + foreign(c))
        zal
            drun mis(line, col, "unexpected character '" + c + "'")
        zo opw = "(" ul opw = "[[" ka depth : depth + 1
        zo (opw = ")" ul opw = "]]") ek depth > 0 ka depth : depth - 1
        toks.pon(Tok(k: "op", s: opw, line: line, col: col, a: i, b: i + opw.lar))
        col : col + opw.lar
        i : i + opw.lar
    zo na inline
        zo toks.lar > 0 ek toks[toks.lar - 1].k =/= "NL" ka toks.pon(Tok(k: "NL", line: line, col: col, a: i, b: i))
        lum ind.lar > 1
            ind.lez()
            toks.pon(Tok(k: "DE", line: line, col: col, a: i, b: i))
    toks.pon(Tok(k: "EOF", line: line, col: col, a: i, b: i))
    tem toks

olo desc(t Tok) ru ser
    mor t.k
        "EOF" : tem "the end of the program"
        "NL" : tem "the end of the line"
        "IN" : tem "an indented line"
        "DE" : tem "the end of the block"
        "text", "interp" : tem "a text value"
        "int", "dek" : tem "the number " + (t.n tu ser)
        zal : tem "'" + t.s + "'"

olo shapesof(toks [Tok]) ru [ser]
    ven out [ser] : []
    pas i, t ov toks
        zo t.k = "kw" ek t.s = "kel" ek i + 1 < toks.lar ek toks[i + 1].k = "id" ka out.pon(toks[i + 1].s)
    tem out

~ ---------------------------------------------------------------- the shape of the program

kel Node
    k ser
    s ser : ""
    n dek : 0
    line tal : 0
    col tal : 0
    kids [Node] : []

olo litstr(nd Node) ru ser
    zo nd.k = "text" ka tem nd.s
    zo nd.k = "bool" ka tem zo nd.n = 1 ka "ya" zal "nai"
    tem nd.n tu ser

olo litshow(nd Node) ru ser
    zo nd.k = "text" ka tem "\"" + nd.s + "\""
    tem litstr(nd)

olo pattest(pt Node, hn ser, l tal, c tal) ru Node
    ven nm : Node(k: "name", s: hn, line: l, col: c)
    zo pt.n < 0 ka tem Node(k: "bin", s: "=", line: l, col: c, kids: [nm, pt.kids[0]])
    ven lo : Node(k: "bin", s: ">=", line: l, col: c, kids: [nm, pt.kids[0]])
    ven hi : Node(k: "bin", s: zo pt.n = 1 ka "<=" zal "<", line: l, col: c, kids: [nm, pt.kids[1]])
    tem Node(k: "bin", s: "ek", line: l, col: c, kids: [lo, hi])

kel Par
    toks [Tok]
    src ser
    shapes [ser]
    p tal : 0
    hid tal : 0

    olo pk(o tal) ru Tok
        sil q : p + o
        zo q >= toks.lar ka q : toks.lar - 1
        tem toks[q]
    olo nx!() ru Tok
        ven t : pk(0)
        p : p + 1
        tem t
    olo isk(k ser) ru vis : pk(0).k = k
    olo isop(s ser) ru vis : pk(0).k = "op" ek pk(0).s = s
    olo isopat(s ser, o tal) ru vis : pk(o).k = "op" ek pk(o).s = s
    olo iskw(s ser) ru vis : pk(0).k = "kw" ek pk(0).s = s
    olo atend() ru vis : isk("NL") ul isk("EOF") ul isk("DE") ul iskw("zal")
    olo here(m ser) ru ser : mis(pk(0).line, pk(0).col, m)

    olo expect!(k ser, s ser, what ser) ru Tok
        ven t : pk(0)
        zo t.k = k ek (s = "" ul t.s = s) ka tem nx!()
        drun mis(t.line, t.col, "expected " + what + " but found " + desc(t))

    olo endst!()
        zo isk("NL")
            nx!()
            tem
        zo isk("EOF") ul isk("DE") ka tem
        zo p > 0 ek toks[p - 1].k = "DE" ka tem
        drun here("expected the end of the line but found " + desc(pk(0)))

    olo typ!() ru Node
        ven t : pk(0)
        zo isop("[[")
            nx!()
            ven of : typ!()
            expect!("op", "]]", "']]' to close the list type")
            tem Node(k: "type", s: "[[]]", line: t.line, col: t.col, kids: [of])
        nx!()
        zo (t.k = "kw" ek istype(t.s)) ul t.k = "id" ka tem Node(k: "type", s: t.s, line: t.line, col: t.col)
        drun mis(t.line, t.col, "expected a type (tal, dek, vis, ser, [[type]] or a kel name) but found " + desc(t))

    olo program!() ru [Node]
        ven items [Node] : []
        lum isk("NL")
            nx!()
        lum na isk("EOF")
            zo isk("IN") ka drun here("this line is indented, but nothing above it opens a block")
            zo iskw("kel")
                items.pon(shapedecl!())
            zal zo iskw("olo")
                items.pon(fndecl!())
            zal
                items.pon(statement!())
        tem items

    olo block!(what ser) ru Node
        zo na isk("NL") ka drun here("expected the end of the line after " + what + " — its block goes on the indented lines below")
        nx!()
        zo na isk("IN") ka drun here(what + " needs an indented block on the next line")
        ven opener : nx!()
        ven body [Node] : []
        lum na isk("DE") ek na isk("EOF")
            body.pon(statement!())
        zo isk("DE") ka nx!()
        tem Node(k: "block", line: opener.line, col: opener.col, kids: body)

    olo shapedecl!() ru Node
        nx!()
        ven name : expect!("id", "", "a kel name")
        zo na (name.s[0] >= "A" ek name.s[0] <= "Z") ka drun mis(name.line, name.col, "kel names start with a capital letter, like Punto")
        zo na isk("NL") ka drun here("a kel's fields go on the indented lines below its name")
        nx!()
        zo na isk("IN") ka drun here("kel " + name.s + " needs at least one field on an indented line")
        nx!()
        ven fields [Node] : []
        ven methods [Node] : []
        lum na isk("DE") ek na isk("EOF")
            zo iskw("olo")
                methods.pon(fndecl!())
            zal
                ven f : expect!("id", "", "a field (name type) or a function (olo ...)")
                ven ty : typ!()
                sil df : Node(k: "none")
                zo isop(":")
                    nx!()
                    df : expr!()
                fields.pon(Node(k: "field", s: f.s, line: f.line, col: f.col, kids: [ty, df]))
                endst!()
        zo isk("DE") ka nx!()
        tem Node(k: "kel", s: name.s, line: name.line, col: name.col, kids: [Node(k: "fields", kids: fields), Node(k: "methods", kids: methods)])

    olo fndecl!() ru Node
        nx!()
        ven name : expect!("id", "", "a function name")
        expect!("op", "(", "'(' after the function name")
        ven params [Node] : []
        lum na isop(")")
            sil mu : nai
            zo iskw("sil")
                nx!()
                mu : ya
            ven pn : expect!("id", "", "a parameter name")
            zo isop(":") ka drun here("write the type right after the name, with no colon: " + pn.s + " tal")
            ven ty : typ!()
            params.pon(Node(k: "param", s: pn.s, n: zo mu ka 1 zal 0, line: pn.line, col: pn.col, kids: [ty]))
            zo na isop(")") ka expect!("op", ",", "',' or ')'")
        nx!()
        sil rt : Node(k: "none")
        zo iskw("ru")
            nx!()
            rt : typ!()
        ven req [Node] : []
        ven gv [Node] : []
        sil body : Node(k: "none")
        zo isop(":")
            ven eq : nx!()
            ven e : expr!()
            endst!()
            body : Node(k: "block", line: eq.line, col: eq.col, kids: [Node(k: "tem", line: eq.line, col: eq.col, kids: [e])])
        zal
            zo na isk("NL") ka drun here("expected ': value' or a body on the indented lines below")
            nx!()
            zo na isk("IN") ka drun here("olo " + name.s + " needs a body on the indented lines below")
            ven opener : nx!()
            lum iskw("nis") ul iskw("tov")
                ven isn : nx!().s = "nis"
                sil more : ya
                lum more
                    ven a : pk(0)
                    ven c : expr!()
                    ven b : toks[p - 1]
                    ven cn : Node(k: "cond", s: src[a.a tai b.b], line: a.line, col: a.col, kids: [c])
                    zo isn ka req.pon(cn) zal gv.pon(cn)
                    zo isop(",")
                        nx!()
                    zal
                        more : nai
                endst!()
            ven stmts [Node] : []
            lum na isk("DE") ek na isk("EOF")
                zo iskw("nis") ul iskw("tov") ka drun here("nis and tov go first, right under the olo line")
                stmts.pon(statement!())
            zo isk("DE") ka nx!()
            body : Node(k: "block", line: opener.line, col: opener.col, kids: stmts)
        tem Node(k: "olo", s: name.s, line: name.line, col: name.col, kids: [Node(k: "params", kids: params), rt, Node(k: "needs", kids: req), Node(k: "gives", kids: gv), body])

    olo statement!() ru Node
        ven t : pk(0)
        zo isk("IN") ka drun mis(t.line, t.col, "this line is indented more than the one above, but nothing there opens a block")
        zo iskw("zo") ka tem ifst!()
        zo iskw("lum")
            nx!()
            ven c : expr!()
            tem Node(k: "lum", line: t.line, col: t.col, kids: [c, block!("lum")])
        zo iskw("pas") ka tem forst!()
        zo iskw("tiru")
            nx!()
            ven cnt : expr!()
            hid : hid + 1
            ven start : Node(k: "int", n: 0, line: t.line, col: t.col)
            tem Node(k: "pas", s: "_tiru" + (hid tu ser), n: 0, line: t.line, col: t.col, kids: [start, cnt, Node(k: "none"), block!("tiru")])
        zo iskw("mor") ka tem morst!()
        zo iskw("olo") ul iskw("kel") ka drun mis(t.line, t.col, t.s + " goes at the top level, not inside a block")
        zo iskw("nis") ul iskw("tov") ka drun mis(t.line, t.col, t.s + " belongs right under an olo line")
        ven s : linest!()
        endst!()
        tem s

    olo linest!() ru Node
        ven t : pk(0)
        zo iskw("tem")
            nx!()
            zo atend() ka tem Node(k: "tem", line: t.line, col: t.col)
            tem Node(k: "tem", line: t.line, col: t.col, kids: [expr!()])
        zo iskw("kes")
            nx!()
            tem Node(k: "kes", line: t.line, col: t.col)
        zo iskw("vel")
            nx!()
            tem Node(k: "vel", line: t.line, col: t.col)
        zo iskw("kan")
            nx!()
            zo atend() ka tem Node(k: "kan", line: t.line, col: t.col)
            tem Node(k: "kan", line: t.line, col: t.col, kids: [expr!()])
        zo iskw("kana")
            nx!()
            tem Node(k: "kana", line: t.line, col: t.col, kids: [expr!()])
        zo iskw("vok")
            nx!()
            ven c : expr!()
            zo isop(",")
                nx!()
                tem Node(k: "vok", line: t.line, col: t.col, kids: [c, expr!()])
            tem Node(k: "vok", line: t.line, col: t.col, kids: [c])
        zo iskw("drun")
            nx!()
            tem Node(k: "drun", line: t.line, col: t.col, kids: [expr!()])
        zo iskw("ven") ul iskw("sil")
            ven mu : nx!().s = "sil"
            ven nm : expect!("id", "", "a name after " + (zo mu ka "sil" zal "ven"))
            sil ty : Node(k: "none")
            sil init : Node(k: "none")
            zo na isop(":") ek na atend() ka ty : typ!()
            zo isop(":")
                nx!()
                init : expr!()
            zo na mu ek init.k = "none" ka drun here("'" + nm.s + "' is fixed, so it needs its value now: ven " + nm.s + " : ...")
            zo mu ek ty.k = "none" ek init.k = "none" ka drun here("give sil " + nm.s + " a type or a value: sil " + nm.s + " : 0")
            tem Node(k: "decl", s: nm.s, n: zo mu ka 1 zal 0, line: nm.line, col: nm.col, kids: [ty, init])
        ven e : expr!()
        zo isop(":")
            ven a : nx!()
            tem Node(k: "set", line: a.line, col: a.col, kids: [e, expr!()])
        tem Node(k: "do", line: t.line, col: t.col, kids: [e])

    olo ifst!() ru Node
        ven t : nx!()
        ven c : expr!()
        zo iskw("ka")
            nx!()
            ven one : linest!()
            sil els : Node(k: "none")
            zo iskw("zal")
                nx!()
                ven o2 : linest!()
                els : Node(k: "block", line: o2.line, col: o2.col, kids: [o2])
            endst!()
            tem Node(k: "zo", line: t.line, col: t.col, kids: [c, Node(k: "block", line: one.line, col: one.col, kids: [one]), els])
        ven th : block!("zo")
        sil els2 : Node(k: "none")
        zo iskw("zal")
            nx!()
            zo iskw("zo")
                els2 : ifst!()
            zal
                els2 : block!("zal")
        tem Node(k: "zo", line: t.line, col: t.col, kids: [c, th, els2])

    olo forst!() ru Node
        ven t : nx!()
        ven n1 : expect!("id", "", "a name for each item")
        sil n2 : ""
        zo isop(",")
            nx!()
            n2 : expect!("id", "", "a second name").s
        expect!("kw", "ov", "'ov'")
        ven a : expr!()
        ven first : Node(k: "name", s: n1.s, line: n1.line, col: n1.col)
        zo iskw("ta") ul iskw("tai")
            ven incl : nx!().s = "ta"
            ven hi : expr!()
            sil stp : Node(k: "none")
            zo iskw("sal")
                nx!()
                stp : expr!()
            ven bd : block!("pas")
            ven kids [Node] : [a, hi, stp, bd]
            zo n2 =/= "" ka kids.pon(first)
            tem Node(k: "pas", s: zo n2 = "" ka n1.s zal n2, n: zo incl ka 1 zal 0, line: t.line, col: t.col, kids: kids)
        ven bd2 : block!("pas")
        ven kids2 [Node] : [a, bd2]
        zo n2 =/= "" ka kids2.pon(first)
        tem Node(k: "pas", s: zo n2 = "" ka n1.s zal n2, n: -1, line: t.line, col: t.col, kids: kids2)

    olo lit!() ru Node
        ven t : nx!()
        sil neg : nai
        sil nt : t
        zo t.k = "op" ek t.s = "-"
            neg : ya
            nt : nx!()
        zo nt.k = "int" ul nt.k = "dek" ka tem Node(k: nt.k, n: zo neg ka 0 - nt.n zal nt.n, line: t.line, col: t.col)
        zo neg ka drun mis(nt.line, nt.col, "expected a number after -")
        zo nt.k = "text" ka tem Node(k: "text", s: nt.s, line: t.line, col: t.col)
        zo nt.k = "kw" ek (nt.s = "ya" ul nt.s = "nai") ka tem Node(k: "bool", n: zo nt.s = "ya" ka 1 zal 0, line: t.line, col: t.col)
        drun mis(nt.line, nt.col, "a case must be a fixed value like 3, \"yes\", ya, or a range like 1 ta 5")

    olo pattern!() ru Node
        ven lo : lit!()
        zo iskw("ta") ul iskw("tai")
            ven incl : nx!().s = "ta"
            ven hi : lit!()
            tem Node(k: "pat", n: zo incl ka 1 zal 0, line: lo.line, col: lo.col, kids: [lo, hi])
        tem Node(k: "pat", n: -1, line: lo.line, col: lo.col, kids: [lo])

    olo arms!(isexpr vis) ru [Node]
        zo na isk("NL") ka drun here("the cases of mor go on indented lines below it")
        nx!()
        zo na isk("IN") ka drun here("mor needs its cases on indented lines below it")
        nx!()
        ven arms [Node] : []
        ven seen [ser] : []
        lum na isk("DE") ek na isk("EOF")
            ven at : pk(0)
            ven pats [Node] : []
            sil isz : nai
            zo iskw("zal")
                nx!()
                isz : ya
            zal
                sil more : ya
                lum more
                    ven pt : pattern!()
                    zo pt.n < 0
                        ven key : pt.kids[0].k + ":" + litstr(pt.kids[0])
                        zo seen.kon(key) ka drun mis(pt.line, pt.col, "the case " + litshow(pt.kids[0]) + " is already covered above")
                        seen.pon(key)
                    pats.pon(pt)
                    zo isop(",")
                        nx!()
                    zal
                        more : nai
            expect!("op", ":", "':' and what to do in this case")
            ven bd : zo isexpr ka expr!() zal linest!()
            ven kids [Node] : [bd]
            pas pt ov pats
                kids.pon(pt)
            arms.pon(Node(k: "arm", n: zo isz ka 1 zal 0, line: at.line, col: at.col, kids: kids))
            endst!()
        zo isk("DE") ka nx!()
        tem arms

    olo morst!() ru Node
        ven t : nx!()
        ven subj : expr!()
        ven arms : arms!(nai)
        hid : hid + 1
        ven hn : "_mor" + (hid tu ser)
        sil chain : Node(k: "none")
        sil k : arms.lar - 1
        lum k >= 0
            ven a : arms[k]
            ven bd : Node(k: "block", line: a.line, col: a.col, kids: [a.kids[0]])
            zo a.n = 1
                zo k =/= arms.lar - 1 ka drun mis(a.line, a.col, "zal must be the last case")
                chain : bd
            zal
                sil cond : Node(k: "none")
                pas pt ov a.kids[1 tai a.kids.lar]
                    ven tst : pattest(pt, hn, t.line, t.col)
                    cond : zo cond.k = "none" ka tst zal Node(k: "bin", s: "ul", line: t.line, col: t.col, kids: [cond, tst])
                chain : Node(k: "zo", line: a.line, col: a.col, kids: [cond, bd, chain])
            k : k - 1
        ven decl : Node(k: "decl", s: hn, n: 0, line: t.line, col: t.col, kids: [Node(k: "none"), subj])
        ven out [Node] : [decl]
        zo chain.k =/= "none" ka out.pon(chain)
        tem Node(k: "block", line: t.line, col: t.col, kids: out)

    olo expr!() ru Node : binary!(0)

    olo prec(t Tok) ru tal
        zo t.k = "op"
            mor t.s
                "=", "=/=", "<", ">", "<=", ">=" : tem 4
                "+", "-" : tem 5
                "*", "/", "%" : tem 6
                zal : tem 0
        zo t.k = "kw" ek t.s = "ul" ka tem 1
        zo t.k = "kw" ek t.s = "ek" ka tem 2
        tem 0

    olo binary!(mn tal) ru Node
        sil l : Node(k: "none")
        zo iskw("na") ek mn < 3
            ven t : nx!()
            l : Node(k: "un", s: "na", line: t.line, col: t.col, kids: [binary!(3)])
        zal
            l : unary!()
        sil go : ya
        lum go
            ven t : pk(0)
            ven pr : prec(t)
            zo pr = 0 ul pr <= mn
                go : nai
            zal
                nx!()
                sil r : Node(k: "none")
                zo iskw("na") ek pr < 3
                    ven nt : nx!()
                    r : Node(k: "un", s: "na", line: nt.line, col: nt.col, kids: [binary!(3)])
                zal
                    r : binary!(pr)
                l : Node(k: "bin", s: t.s, line: t.line, col: t.col, kids: [l, r])
        tem l

    olo unary!() ru Node
        ven t : pk(0)
        zo isop("-")
            nx!()
            tem Node(k: "un", s: "-", line: t.line, col: t.col, kids: [unary!()])
        tem postfix!()

    olo postfix!() ru Node
        sil e : primary!()
        sil go : ya
        lum go
            ven t : pk(0)
            zo isop("(")
                nx!()
                zo e.k = "name" ek shapes.kon(e.s)
                    e : shapelit!(e)
                zal
                    ven kids [Node] : [e]
                    lum na isop(")")
                        zo isk("EOF") ka drun mis(t.line, t.col, "missing )")
                        zo isk("id") ek isopat(":", 1) ka drun here("only kel values take named fields — functions take values in order")
                        kids.pon(expr!())
                        zo na isop(")") ka expect!("op", ",", "',' or ')'")
                    nx!()
                    e : Node(k: "call", line: t.line, col: t.col, kids: kids)
            zal zo isop("[[")
                nx!()
                ven ix : expr!()
                zo iskw("ta") ul iskw("tai")
                    ven incl : nx!().s = "ta"
                    ven hi : expr!()
                    expect!("op", "]]", "']]'")
                    e : Node(k: "slice", n: zo incl ka 1 zal 0, line: t.line, col: t.col, kids: [e, ix, hi])
                zal
                    expect!("op", "]]", "']]'")
                    e : Node(k: "idx", line: t.line, col: t.col, kids: [e, ix])
            zal zo isop(".")
                nx!()
                ven nm : expect!("id", "", "a name after '.'")
                e : Node(k: "mem", s: nm.s, line: nm.line, col: nm.col, kids: [e])
            zal zo iskw("tu")
                nx!()
                e : Node(k: "tu", line: t.line, col: t.col, kids: [e, typ!()])
            zal
                go : nai
        tem e

    olo shapelit!(nm Node) ru Node
        ven inits [Node] : []
        lum na isop(")")
            ven f : expect!("id", "", "a field name (" + nm.s + "(field: value, ...))")
            expect!("op", ":", "':' — kel values name their fields, like x: 3")
            inits.pon(Node(k: "init", s: f.s, line: f.line, col: f.col, kids: [expr!()]))
            zo na isop(")") ka expect!("op", ",", "',' or ')'")
        nx!()
        tem Node(k: "shp", s: nm.s, line: nm.line, col: nm.col, kids: inits)

    olo primary!() ru Node
        ven t : nx!()
        zo t.k = "int" ul t.k = "dek" ka tem Node(k: t.k, n: t.n, line: t.line, col: t.col)
        zo t.k = "text" ka tem Node(k: "text", s: t.s, line: t.line, col: t.col)
        zo t.k = "interp"
            ven parts [Node] : []
            pas i, iscode ov t.pcode
                zo iscode
                    sil sub : Par(toks: lexi(t.parts[i], t.pline[i], t.pcol[i], ya), src: t.parts[i], shapes: shapes)
                    zo sub.isk("EOF") ka drun mis(t.pline[i], t.pcol[i], "empty [[]] in text — write [[[[]]]] for real brackets")
                    ven e : sub.expr!()
                    zo na sub.isk("EOF") ka drun sub.here("unexpected " + desc(sub.pk(0)) + " inside [[ ]]")
                    parts.pon(e)
                zal
                    parts.pon(Node(k: "part", s: t.parts[i], line: t.line, col: t.col))
            tem Node(k: "interp", line: t.line, col: t.col, kids: parts)
        zo t.k = "id" ka tem Node(k: "name", s: t.s, line: t.line, col: t.col)
        zo t.k = "kw"
            zo t.s = "ya" ul t.s = "nai" ka tem Node(k: "bool", n: zo t.s = "ya" ka 1 zal 0, line: t.line, col: t.col)
            zo t.s = "mi" ka tem Node(k: "mi", line: t.line, col: t.col)
            zo t.s = "ula" ka tem Node(k: "name", s: "result", line: t.line, col: t.col)
            zo t.s = "mor"
                ven subj : expr!()
                ven arms : arms!(ya)
                ven kids [Node] : [subj]
                pas a ov arms
                    kids.pon(a)
                tem Node(k: "mor", line: t.line, col: t.col, kids: kids)
            zo t.s = "zo"
                ven c : expr!()
                expect!("kw", "ka", "'ka'")
                ven a : expr!()
                expect!("kw", "zal", "'zal' — a zo used as a value needs both branches")
                ven b : expr!()
                tem Node(k: "cond", line: t.line, col: t.col, kids: [c, a, b])
            zo istype(t.s) ka drun mis(t.line, t.col, "'" + t.s + "' is a type — to convert a value write value tu " + t.s)
        zo t.k = "op" ek t.s = "("
            ven e2 : expr!()
            expect!("op", ")", "')'")
            tem e2
        zo t.k = "op" ek t.s = "[["
            ven items [Node] : []
            lum na isop("]]")
                zo isk("EOF") ka drun mis(t.line, t.col, "missing ]]")
                items.pon(expr!())
                zo na isop("]]") ka expect!("op", ",", "',' or ']]'")
            nx!()
            tem Node(k: "list", line: t.line, col: t.col, kids: items)
        drun mis(t.line, t.col, "expected a value but found " + desc(t))

~ ---------------------------------------------------------------- checking and code

olo mathfn(s ser) ru ser
    mor s
        "kar" : tem "sqrt"
        "baj" : tem "floor"
        "sub" : tem "ceil"
        "ron" : tem "round"
        "ab" : tem "abs"
        "mak" : tem "max"
        "mun" : tem "min"
        "pot" : tem "pow"
        zal : tem ""

olo textfn(s ser) ru ser
    mor s
        "mayu" : tem "upper"
        "minu" : tem "lower"
        "lis" : tem "trim"
        "kon" : tem "has"
        "ini" : tem "starts"
        "fin" : tem "ends"
        "ken" : tem "find"
        "muta" : tem "replace"
        "ripa" : tem "repeat"
        "sek" : tem "split"
        zal : tem ""

olo listfn(s ser) ru ser
    mor s
        "kon" : tem "has"
        "ken" : tem "find"
        "jun" : tem "join"
        "pon" : tem "add"
        "ens" : tem "insert"
        "dro" : tem "remove"
        "lez" : tem "pop"
        "vas" : tem "clear"
        "tur" : tem "reversed"
        "ord" : tem "sorted"
        "som" : tem "sum"
        "mun" : tem "min"
        "mak" : tem "max"
        zal : tem ""

olo knownhint(s ser) ru ser
    mor s
        "add", "push", "append" : tem "pon"
        "contains", "has" : tem "kon"
        "indexOf", "find" : tem "ken"
        "join" : tem "jun"
        "split" : tem "sek"
        "replace" : tem "muta"
        "upper", "toUpperCase" : tem "mayu"
        "lower" : tem "minu"
        "trim" : tem "lis"
        "pop" : tem "lez"
        "remove" : tem "dro"
        "insert" : tem "ens"
        "sort", "sorted" : tem "ord"
        "reverse" : tem "tur"
        "sum" : tem "som"
        "max" : tem "mak"
        "min" : tem "mun"
        zal : tem ""

olo typehint(s ser) ru ser
    mor s
        "int" : tem " — whole numbers are tal"
        "string", "text" : tem " — text is ser"
        "double", "real", "float" : tem " — decimal numbers are dek"
        "bool" : tem " — yes/no values are vis"
        "List" : tem " — a list of tal is written [[tal]]"
        "void" : tem " — leave out ru for a function with no result"
        zal : tem ""

olo namehint(s ser) ru ser
    mor s
        "nu" : tem " — use it as nu.kar(...), nu.pi"
        "print" : tem " — write kan value"
        "true" : tem " — yes is ya"
        "false" : tem " — no is nai"
        "null", "nil" : tem " — Sprout has no empty value"
        zal : tem ""

olo rets(nd Node) ru vis
    zo nd.k = "tem" ul nd.k = "drun" ka tem ya
    zo nd.k = "block"
        pas kid ov nd.kids
            zo rets(kid) ka tem ya
        tem nai
    zo nd.k = "zo" ka tem nd.kids[2].k =/= "none" ek rets(nd.kids[1]) ek rets(nd.kids[2])
    zo nd.k = "lum" ka tem nd.kids[0].k = "bool" ek nd.kids[0].n = 1 ek na haskes(nd.kids[1])
    tem nai

olo haskes(nd Node) ru vis
    zo nd.k = "kes" ka tem ya
    zo nd.k = "block"
        pas kid ov nd.kids
            zo haskes(kid) ka tem ya
        tem nai
    zo nd.k = "zo" ka tem haskes(nd.kids[1]) ul (nd.kids[2].k =/= "none" ek haskes(nd.kids[2]))
    tem nai

olo litkind(nd Node) ru tal
    mor nd.k
        "int" : tem 0
        "dek" : tem 1
        "bool" : tem 2
        zal : tem 3

kel Gen
    src ser
    ~ the seed's type table: 0 tal, 1 dek, 2 vis, 3 ser, 4 nothing, then lists and kels
    tk [ser] : ["int", "real", "bool", "text", "nothing"]
    tel [tal] : [-1, -1, -1, -1, -1]
    tsh [tal] : [-1, -1, -1, -1, -1]
    tkey [ser] : ["tal", "dek", "vis", "ser", "nothing"]
    ~ constants, written as JSON
    cv [ser] : []
    ck [ser] : []
    ~ kels
    shn [ser] : []
    sht [tal] : []
    shfn [[ser]] : []
    shft [[tal]] : []
    shfd [[Node]] : []
    shinit [tal] : []
    shnode [Node] : []
    ~ functions and kel functions
    fname [ser] : []
    fown [tal] : []
    fmut [vis] : []
    fret [tal] : []
    fpt [[tal]] : []
    fpn [[ser]] : []
    fpm [[vis]] : []
    fnode [Node] : []
    fseed [tal] : []
    ~ the seed's functions
    oname [ser] : []
    oshort [ser] : []
    okind [ser] : []
    oparams [tal] : []
    oslots [tal] : []
    ocode [[tal]] : []
    olines [[tal]] : []
    onames [[ser]] : []
    ~ the function being written
    code [tal] : []
    lns [tal] : []
    snm [ser] : []
    ln tal : 1
    own tal : -1
    mutf vis : nai
    ret tal : 4
    inmain vis : ya
    fnm ser : ""
    gres tal : -1
    gexits [tal] : []
    lb [[tal]] : []
    lc [[tal]] : []
    ~ names in scope
    vn [ser] : []
    vt [tal] : []
    vm [vis] : []
    vu [vis] : []
    vs [tal] : []
    vd [tal] : []
    vl [tal] : []
    vc [tal] : []
    vtr [vis] : []
    depth tal : 0
    ~ instruction and built-in numbering of the Sprout VM
    opn [ser] : ["HALT", "CONST", "INT", "POP", "DUP", "DUP2", "LOAD", "STORE", "GETF", "SETF", "GETI", "SETI", "LEN", "SLICE", "ADDI", "SUBI", "MULI", "DIVI", "MODI", "NEGI", "ADDR", "SUBR", "MULR", "DIVR", "MODR", "NEGR", "CONCAT", "LT", "LE", "GT", "GE", "EQ", "NE", "EQD", "NED", "NOT", "JMP", "JF", "JT", "JFK", "JTK", "CALL", "RET", "RETV", "CALLB", "STR", "STRN", "LIST", "MAKE", "COPY", "SETALL", "FILL", "SAY", "WRITE", "TOINT", "PARSEI", "PARSER", "FAIL", "STEPCHK", "RANGETEST"]
    bin [ser] : ["io.input", "math.sqrt", "math.floor", "math.ceil", "math.round", "math.pow", "math.absi", "math.absr", "math.maxi", "math.mini", "math.maxr", "math.minr", "s.upper", "s.lower", "s.trim", "s.has", "s.starts", "s.ends", "s.find", "s.replace", "s.repeat", "s.split", "l.has", "l.find", "l.join", "l.add", "l.insert", "l.remove", "l.pop", "l.clear", "l.reversed", "l.sorted", "l.sumi", "l.sumr", "l.min", "l.max"]

    ~ ---- writing instructions
    olo em!(nm ser) ru tal
        ven at : code.lar
        code.pon(opn.ken(nm))
        lns.pon(ln)
        tem at
    olo em1!(nm ser, a tal) ru tal
        ven at : em!(nm)
        code.pon(a)
        lns.pon(0)
        tem at
    olo em2!(nm ser, a tal, b tal) ru tal
        ven at : em1!(nm, a)
        code.pon(b)
        lns.pon(0)
        tem at
    olo em3!(nm ser, a tal, b tal, c tal) ru tal
        ven at : em2!(nm, a, b)
        code.pon(c)
        lns.pon(0)
        tem at
    olo em4!(nm ser, a tal, b tal, c tal, d tal) ru tal
        ven at : em3!(nm, a, b, c)
        code.pon(d)
        lns.pon(0)
        tem at
    olo patch!(at tal)
        code[at + 1] : code.lar
    olo patchto!(at tal, to tal)
        code[at + 1] : to

    ~ ---- constants
    olo kk!(key ser, js ser) ru tal
        ven i : ck.ken(key)
        zo i >= 0 ka tem i
        ck.pon(key)
        cv.pon(js)
        tem ck.lar - 1
    olo ktext!(s ser) ru tal : kk!("s" + s, jq(s))
    olo knum!(x dek) ru tal : kk!("n" + (x tu ser), x tu ser)
    olo kbool!(b vis) ru tal : kk!(zo b ka "bt" zal "bf", zo b ka "true" zal "false")

    ~ ---- types
    olo tlist!(e tal) ru tal
        pas i, k ov tk
            zo k = "list" ek tel[i] = e ka tem i
        tk.pon("list")
        tel.pon(e)
        tsh.pon(-1)
        tkey.pon("[[" + tkey[e] + "]]")
        tem tk.lar - 1

    olo rtype!(nd Node) ru tal
        zo nd.s = "[[]]" ka tem tlist!(rtype!(nd.kids[0]))
        ven pi : ["tal", "dek", "vis", "ser"].ken(nd.s)
        zo pi >= 0 ka tem pi
        ven si : shn.ken(nd.s)
        zo si >= 0 ka tem sht[si]
        drun mis(nd.line, nd.col, "there's no type called '" + nd.s + "'" + typehint(nd.s))

    olo mismatch(fr tal, to tal, nd Node) ru ser
        sil hint : ""
        zo fr = 1 ek to = 0
            hint : " — convert with tu tal (drops the fraction)"
        zal zo fr = 3 ek isnum(to)
            hint : " — convert with tu " + tkey[to]
        zal zo to = 3 ek fr =/= 4
            hint : " — convert with tu ser, or write \"[[value]]\""
        tem mis(nd.line, nd.col, "expected " + tkey[to] + " but found " + tkey[fr] + hint)

    olo conv!(nd Node, to tal) ru tal
        ven t : ex!(nd, to)
        zo t =/= to ek na (t = 0 ek to = 1) ka drun mismatch(t, to, nd)
        tem t

    olo cond!(nd Node, what ser)
        ven t : ex!(nd, -1)
        zo t =/= 2 ka drun mis(nd.line, nd.col, what + " must be ya or nai, not " + tkey[t])

    olo unify(a tal, b tal, nd Node, what ser) ru tal
        zo a = b ka tem a
        zo isnum(a) ek isnum(b) ka tem 1
        drun mis(nd.line, nd.col, what + " must all have the same type: found " + tkey[a] + " and " + tkey[b])

    olo copyif!(t tal)
        zo tk[t] = "shape" ka em1!("COPY", t)

    olo def!(t tal)
        zo t = 0 ul t = 1
            em1!("INT", 0)
        zal zo t = 2
            em1!("CONST", kbool!(nai))
        zal zo t = 3
            em1!("CONST", ktext!(""))
        zal zo tk[t] = "list"
            em1!("LIST", 0)
        zal
            em2!("CALL", shinit[tsh[t]], 0)

    ~ ---- names
    olo vfind(nm ser) ru tal
        sil i : vn.lar - 1
        lum i >= 0
            zo vn[i] = nm ka tem i
            i : i - 1
        tem -1
    olo newslot!(nm ser) ru tal
        ven s : snm.lar
        snm.pon(nm)
        tem s
    olo addvar!(nm ser, t tal, mu vis, track vis, sl tal, l tal, c tal)
        vn.pon(nm)
        vt.pon(t)
        vm.pon(mu)
        vu.pon(nai)
        vs.pon(sl)
        vd.pon(depth)
        vl.pon(l)
        vc.pon(c)
        vtr.pon(track)
    olo declare!(nm ser, t tal, mu vis, track vis, l tal, c tal) ru tal
        zo vfind(nm) >= 0 ka drun mis(l, c, "'" + nm + "' already exists here — pick another name")
        zo own >= 0 ek shfn[own].kon(nm) ka drun mis(l, c, "'" + nm + "' is a field of " + shn[own] + " — pick another name")
        zo ["print", "write", "assert", "nu", "pila", "kiri", "result"].kon(nm) ka drun mis(l, c, "'" + nm + "' is built into Sprout — pick another name")
        ven sl : newslot!(nm)
        addvar!(nm, t, mu, track ek nm[0] =/= "_", sl, l, c)
        tem sl
    olo dropvars!(first tal)
        lum vn.lar > first
            vn.lez()
            vt.lez()
            vm.lez()
            vu.lez()
            vs.lez()
            vd.lez()
            vl.lez()
            vc.lez()
            vtr.lez()
    olo unused!(first tal)
        sil j : first
        lum j < vn.lar
            zo vtr[j] ek na vu[j] ka drun mis(vl[j], vc[j], "'" + vn[j] + "' is never used — remove it, or check the spelling of the name you meant")
            j : j + 1
    olo push!()
        depth : depth + 1
    olo pop!()
        sil first : vn.lar
        lum first > 0 ek vd[first - 1] = depth
            first : first - 1
        unused!(first)
        dropvars!(first)
        depth : depth - 1

    olo ffind(nm ser) ru tal
        pas i, x ov fname
            zo x = nm ek fown[i] < 0 ka tem i
        tem -1
    olo mfind(si tal, nm ser) ru tal
        pas i, x ov fname
            zo x = nm ek fown[i] = si ka tem i
        tem -1
    olo namemsg(nd Node) ru ser
        zo ffind(nd.s) >= 0 ka tem mis(nd.line, nd.col, "'" + nd.s + "' is a function — call it with " + nd.s + "(...)")
        zo shn.kon(nd.s) ka tem mis(nd.line, nd.col, "'" + nd.s + "' is a kel — make one with " + nd.s + "(field: value, ...)")
        tem mis(nd.line, nd.col, "'" + nd.s + "' isn't defined" + namehint(nd.s))
    olo mutwhy(nd Node) ru ser
        zo nd.k = "name"
            ven vi : vfind(nd.s)
            zo vi >= 0
                zo vm[vi] ka tem ""
                tem "'" + nd.s + "' is fixed — declare it with sil to let it change"
            zo mutf ka tem ""
            tem "can't change '" + nd.s + "' here — only a function whose name ends in ! can change its shape"
        zo nd.k = "mi"
            zo mutf ka tem ""
            tem "can't change mi here — only a function whose name ends in ! can change its shape"
        zo nd.k = "idx" ka tem ""
        zo nd.k = "mem" ka tem mutwhy(nd.kids[0])
        tem "only names, fields and list items can be changed"

    ~ ---- statements
    olo st!(nd Node)
        ln : nd.line
        ven k : nd.k
        zo k = "block"
            push!()
            pas s ov nd.kids
                st!(s)
            pop!()
            tem
        zo k = "decl"
            ven tn : nd.kids[0]
            ven init : nd.kids[1]
            sil t : 0
            zo tn.k = "none"
                t : ex!(init, -1)
                zo t = 4 ka drun mis(init.line, init.col, "this produces nothing, so it can't be stored in '" + nd.s + "'")
                ln : nd.line
                copyif!(t)
            zal
                t : rtype!(tn)
                zo init.k =/= "none"
                    conv!(init, t)
                    ln : nd.line
                    copyif!(t)
                zal
                    def!(t)
            ln : nd.line
            em1!("STORE", declare!(nd.s, t, nd.n = 1, ya, nd.line, nd.col))
            tem
        zo k = "set"
            assign!(nd)
            tem
        zo k = "do"
            ven e : nd.kids[0]
            zo e.k =/= "call" ka drun mis(nd.line, nd.col, "this value isn't used — a line must do something, like kan, a call or a change with :")
            ven t2 : ex!(e, -1)
            ln : nd.line
            zo t2 =/= 4 ka em!("POP")
            tem
        zo k = "kan" ul k = "kana"
            zo nd.kids.lar > 0
                ven t3 : ex!(nd.kids[0], -1)
                zo t3 = 4 ka drun mis(nd.kids[0].line, nd.kids[0].col, "this produces nothing, so there's nothing to show")
                ln : nd.line
                zo t3 =/= 3 ka em1!("STR", t3)
            zal
                em1!("CONST", ktext!(""))
            ln : nd.line
            em!(zo k = "kan" ka "SAY" zal "WRITE")
            tem
        zo k = "vok"
            cond!(nd.kids[0], "a vok check")
            ln : nd.line
            ven j : em1!("JT", 0)
            zo nd.kids.lar > 1
                conv!(nd.kids[1], 3)
            zal
                em1!("CONST", ktext!("check failed"))
            ln : nd.line
            em2!("FAIL", ktext!("CheckError"), 0)
            patch!(j)
            tem
        zo k = "drun"
            conv!(nd.kids[0], 3)
            ln : nd.line
            em2!("FAIL", ktext!("FailError"), 0)
            tem
        zo k = "zo"
            cond!(nd.kids[0], "a zo condition")
            ln : nd.line
            ven jf : em1!("JF", 0)
            st!(nd.kids[1])
            zo nd.kids[2].k =/= "none"
                ln : nd.line
                ven je : em1!("JMP", 0)
                patch!(jf)
                st!(nd.kids[2])
                patch!(je)
            zal
                patch!(jf)
            tem
        zo k = "lum"
            ven top : code.lar
            cond!(nd.kids[0], "a lum condition")
            ln : nd.line
            ven jf2 : em1!("JF", 0)
            lb.pon([])
            lc.pon([])
            st!(nd.kids[1])
            ln : nd.line
            ven bs : lb.lez()
            ven cs : lc.lez()
            pas jj ov cs
                patchto!(jj, top)
            em1!("JMP", top)
            patch!(jf2)
            pas jj ov bs
                patch!(jj)
            tem
        zo k = "pas"
            forloop!(nd)
            tem
        zo k = "tem"
            zo inmain
                zo nd.kids.lar > 0 ka drun mis(nd.line, nd.col, "top-level code can't give back a value — write tem on its own to stop early")
                em!("RET")
                tem
            zo nd.kids.lar > 0
                zo ret = 4 ka drun mis(nd.line, nd.col, "'" + fnm + "' has no result (no ru), so tem can't carry a value")
                conv!(nd.kids[0], ret)
                ln : nd.line
                zo gres >= 0
                    em1!("STORE", gres)
                    gexits.pon(em1!("JMP", 0))
                zal
                    em!("RETV")
            zal
                zo ret =/= 4 ka drun mis(nd.line, nd.col, "'" + fnm + "' must give back a " + tkey[ret] + " with tem")
                em!("RET")
            tem
        zo k = "kes" ul k = "vel"
            zo lb.lar = 0 ka drun mis(nd.line, nd.col, "'" + k + "' only works inside a loop")
            ven jm : em1!("JMP", 0)
            zo k = "kes" ka lb[lb.lar - 1].pon(jm) zal lc[lc.lar - 1].pon(jm)
            tem
        drun mis(nd.line, nd.col, "unknown statement " + k)

    olo needint!(nd Node, msg ser)
        ven t : ex!(nd, -1)
        zo t =/= 0 ka drun mis(nd.line, nd.col, msg + tkey[t])

    olo forloop!(nd Node)
        push!()
        lb.pon([])
        lc.pon([])
        zo nd.n >= 0
            zo nd.kids.lar > 4 ka drun mis(nd.line, nd.col, "a range loop has one name: pas i ov 0 tai 10")
            needint!(nd.kids[0], "ranges count in tal, not ")
            ln : nd.line
            ven slo : newslot!("_start")
            em1!("STORE", slo)
            needint!(nd.kids[1], "ranges count in tal, not ")
            ln : nd.line
            ven send : newslot!("_end")
            em1!("STORE", send)
            zo nd.kids[2].k =/= "none"
                needint!(nd.kids[2], "ranges count in tal, not ")
                ln : nd.line
            zal
                em1!("INT", 1)
            ven sst : newslot!("_step")
            em1!("STORE", sst)
            em1!("LOAD", sst)
            em!("STEPCHK")
            ven si : declare!(nd.s, 0, nai, nai, nd.line, nd.col)
            em1!("LOAD", slo)
            em1!("STORE", si)
            ven top : code.lar
            em4!("RANGETEST", si, send, sst, zo nd.n = 1 ka 1 zal 0)
            ven jf : em1!("JF", 0)
            st!(nd.kids[3])
            ln : nd.line
            pas jj ov lc[lc.lar - 1]
                patch!(jj)
            em1!("LOAD", si)
            em1!("LOAD", sst)
            em!("ADDR")
            em1!("STORE", si)
            em1!("JMP", top)
            patch!(jf)
        zal
            ven it : ex!(nd.kids[0], -1)
            sil el : 3
            zo tk[it] = "list"
                el : tel[it]
            zal zo it =/= 3
                drun mis(nd.kids[0].line, nd.kids[0].col, "pas can't go over " + tkey[it] + " — use a list, ser, or a range like 0 tai n")
            ln : nd.line
            ven sa : newslot!("_items")
            em1!("STORE", sa)
            em1!("INT", 0)
            ven sn : newslot!("_at")
            em1!("STORE", sn)
            sil six : -1
            zo nd.kids.lar > 2 ka six : declare!(nd.kids[2].s, 0, nai, nai, nd.line, nd.col)
            ven sv : declare!(nd.s, el, nai, nai, nd.line, nd.col)
            ven top2 : code.lar
            em1!("LOAD", sn)
            em1!("LOAD", sa)
            em!("LEN")
            em!("LT")
            ven jf2 : em1!("JF", 0)
            em1!("LOAD", sa)
            em1!("LOAD", sn)
            em!("GETI")
            copyif!(el)
            em1!("STORE", sv)
            zo six >= 0
                em1!("LOAD", sn)
                em1!("STORE", six)
            st!(nd.kids[1])
            ln : nd.line
            pas jj ov lc[lc.lar - 1]
                patch!(jj)
            em1!("LOAD", sn)
            em1!("INT", 1)
            em!("ADDR")
            em1!("STORE", sn)
            em1!("JMP", top2)
            patch!(jf2)
        ven bs : lb.lez()
        lc.lez()
        pas jj ov bs
            patch!(jj)
        pop!()

    olo fieldtype(si tal, nm ser, nd Node) ru tal
        ven fi : shfn[si].ken(nm)
        zo fi < 0
            zo mfind(si, nm) >= 0 ka drun mis(nd.line, nd.col, "'" + nm + "' is a function — call it with " + nm + "(...)")
            drun mis(nd.line, nd.col, shn[si] + " has no '" + nm + "'")
        tem shft[si][fi]

    olo assign!(nd Node)
        ven tg : nd.kids[0]
        ven v : nd.kids[1]
        zo tg.k = "name"
            ven vi : vfind(tg.s)
            zo vi >= 0
                vu[vi] : ya
                zo na vm[vi] ka drun mis(tg.line, tg.col, "'" + tg.s + "' is fixed — declare it with sil to let it change")
                conv!(v, vt[vi])
                ln : nd.line
                copyif!(vt[vi])
                em1!("STORE", vs[vi])
                tem
            zo own >= 0 ek shfn[own].kon(tg.s)
                ven fi : shfn[own].ken(tg.s)
                zo na mutf ka drun mis(tg.line, tg.col, "can't change '" + tg.s + "' here — only a function whose name ends in ! can change its shape")
                ln : nd.line
                em1!("LOAD", 0)
                conv!(v, shft[own][fi])
                ln : nd.line
                copyif!(shft[own][fi])
                em1!("SETF", fi)
                tem
            drun namemsg(tg)
        zo tg.k = "mi"
            zo own < 0 ka drun mis(tg.line, tg.col, "mi only exists inside a kel's functions")
            zo na mutf ka drun mis(tg.line, tg.col, "can't change mi here — only a function whose name ends in ! can change its shape")
            ln : nd.line
            em1!("LOAD", 0)
            conv!(v, sht[own])
            ln : nd.line
            copyif!(sht[own])
            em!("SETALL")
            tem
        zo tg.k = "mem"
            ven ot : ex!(tg.kids[0], -1)
            zo tsh[ot] < 0
                zo tg.s = "lar" ek (tk[ot] = "list" ul ot = 3) ka drun mis(tg.line, tg.col, "'lar' can't be changed")
                drun mis(tg.line, tg.col, tkey[ot] + " has no '" + tg.s + "'")
            ven ft : fieldtype(tsh[ot], tg.s, tg)
            ven why : mutwhy(tg.kids[0])
            zo why =/= "" ka drun mis(tg.line, tg.col, why)
            conv!(v, ft)
            ln : nd.line
            copyif!(ft)
            em1!("SETF", shfn[tsh[ot]].ken(tg.s))
            tem
        zo tg.k = "idx"
            ven ot2 : ex!(tg.kids[0], -1)
            needint!(tg.kids[1], "positions must be tal, not ")
            zo ot2 = 3 ka drun mis(tg.line, tg.col, "ser can't be changed in place — build new text instead")
            zo tk[ot2] =/= "list" ka drun mis(tg.line, tg.col, "can't use [[ ]] on " + tkey[ot2])
            conv!(v, tel[ot2])
            ln : tg.line
            copyif!(tel[ot2])
            em!("SETI")
            tem
        drun mis(tg.line, tg.col, "only names, fields and list items can be changed")

    ~ ---- expressions: check, write the code, and give back the type
    olo ex!(nd Node, want tal) ru tal
        ven k : nd.k
        zo k = "int"
            zo nd.n > 2147483647 ka drun mis(nd.line, nd.col, "this number is too big for a tal (the largest is 2147483647)")
            ln : nd.line
            em1!("INT", nd.n tu tal)
            tem 0
        zo k = "dek"
            ln : nd.line
            em1!("CONST", knum!(nd.n))
            tem 1
        zo k = "text"
            ln : nd.line
            em1!("CONST", ktext!(nd.s))
            tem 3
        zo k = "bool"
            ln : nd.line
            em1!("CONST", kbool!(nd.n = 1))
            tem 2
        zo k = "interp"
            sil cnt : 0
            pas pt ov nd.kids
                zo pt.k = "part"
                    ln : nd.line
                    em1!("CONST", ktext!(pt.s))
                zal
                    ven t : ex!(pt, -1)
                    zo t = 4 ka drun mis(pt.line, pt.col, "this produces nothing, so it can't go in ser")
                    ln : nd.line
                    zo t =/= 3 ka em1!("STR", t)
                zo cnt > 0 ka em!("CONCAT")
                cnt : cnt + 1
            zo cnt = 0 ka em1!("CONST", ktext!(""))
            tem 3
        zo k = "name"
            ven vi : vfind(nd.s)
            zo vi >= 0
                vu[vi] : ya
                ln : nd.line
                em1!("LOAD", vs[vi])
                tem vt[vi]
            zo own >= 0 ek shfn[own].kon(nd.s)
                ln : nd.line
                em1!("LOAD", 0)
                em1!("GETF", shfn[own].ken(nd.s))
                tem shft[own][shfn[own].ken(nd.s)]
            drun namemsg(nd)
        zo k = "mi"
            zo own < 0 ka drun mis(nd.line, nd.col, "mi only exists inside a kel's functions")
            ln : nd.line
            em1!("LOAD", 0)
            tem sht[own]
        zo k = "un"
            ven t2 : ex!(nd.kids[0], -1)
            ln : nd.line
            zo nd.s = "na"
                zo t2 =/= 2 ka drun mis(nd.line, nd.col, "na needs ya or nai, not " + tkey[t2])
                em!("NOT")
                tem 2
            zo na isnum(t2) ka drun mis(nd.line, nd.col, "- needs a number, not " + tkey[t2])
            em!(zo t2 = 0 ka "NEGI" zal "NEGR")
            tem t2
        zo k = "tu"
            ven fr : ex!(nd.kids[0], -1)
            ven to : rtype!(nd.kids[1])
            ln : nd.line
            zo to = 3 ek fr =/= 4
                zo fr =/= 3 ka em1!("STR", fr)
                tem 3
            zo (isnum(fr) ul fr = 3) ek isnum(to)
                zo fr = 3 ka em!(zo to = 0 ka "PARSEI" zal "PARSER")
                zo fr = 1 ek to = 0 ka em!("TOINT")
                tem to
            zo fr = to ka tem to
            drun mis(nd.line, nd.col, "can't convert " + tkey[fr] + " to " + tkey[to])
        zo k = "bin" ka tem binop!(nd)
        zo k = "cond"
            cond!(nd.kids[0], "the condition after zo")
            ln : nd.line
            ven jf : em1!("JF", 0)
            ven a : ex!(nd.kids[1], want)
            ln : nd.line
            ven je : em1!("JMP", 0)
            patch!(jf)
            ven b : ex!(nd.kids[2], want)
            patch!(je)
            tem unify(a, b, nd, "both branches of zo ... ka ... zal")
        zo k = "idx"
            ven ot : ex!(nd.kids[0], -1)
            needint!(nd.kids[1], "positions must be tal, not ")
            ln : nd.line
            em!("GETI")
            zo tk[ot] = "list" ka tem tel[ot]
            zo ot = 3 ka tem 3
            drun mis(nd.line, nd.col, "can't use [[ ]] on " + tkey[ot])
        zo k = "slice"
            ven ot2 : ex!(nd.kids[0], -1)
            needint!(nd.kids[1], "slice positions must be tal, not ")
            needint!(nd.kids[2], "slice positions must be tal, not ")
            zo tk[ot2] =/= "list" ek ot2 =/= 3 ka drun mis(nd.line, nd.col, "can't slice " + tkey[ot2])
            ln : nd.line
            em2!("SLICE", zo nd.n = 1 ka 1 zal 0, ot2)
            tem ot2
        zo k = "mem" ka tem member!(nd)
        zo k = "call" ka tem call!(nd)
        zo k = "list" ka tem listlit!(nd, want)
        zo k = "shp" ka tem shapelit!(nd)
        zo k = "mor" ka tem morx!(nd, want)
        drun mis(nd.line, nd.col, "unknown expression " + k)

    olo binop!(nd Node) ru tal
        ven op : nd.s
        zo op = "ek" ul op = "ul"
            ven lt : ex!(nd.kids[0], -1)
            ln : nd.line
            ven j : em1!(zo op = "ek" ka "JFK" zal "JTK", 0)
            ven rt : ex!(nd.kids[1], -1)
            zo lt =/= 2 ul rt =/= 2 ka drun mis(nd.line, nd.col, "'" + op + "' doesn't work on " + tkey[lt] + " and " + tkey[rt])
            patch!(j)
            tem 2
        ven lt2 : ex!(nd.kids[0], -1)
        ven rt2 : ex!(nd.kids[1], zo tk[lt2] = "list" ka lt2 zal -1)
        ln : nd.line
        ven bad : mis(nd.line, nd.col, "'" + op + "' doesn't work on " + tkey[lt2] + " and " + tkey[rt2])
        zo op = "+" ek (lt2 = 3 ul rt2 = 3)
            zo lt2 = 4 ul rt2 = 4 ka drun bad
            zo lt2 =/= 3
                ven tmp : newslot!("_rhs")
                em1!("STORE", tmp)
                em1!("STR", lt2)
                em1!("LOAD", tmp)
            zo rt2 =/= 3 ka em1!("STR", rt2)
            em!("CONCAT")
            tem 3
        zo op = "+" ul op = "-" ul op = "*" ul op = "/" ul op = "%"
            zo na isnum(lt2) ul na isnum(rt2)
                zo op = "+" ek tk[lt2] = "list" ka drun mis(nd.line, nd.col, "to add to a list, call .pon(x)")
                drun bad
            ven m : zo lt2 = 0 ek rt2 = 0 ka "I" zal "R"
            ven base : mor op
                "+" : "ADD"
                "-" : "SUB"
                "*" : "MUL"
                "/" : "DIV"
                zal : "MOD"
            em!(base + m)
            tem zo m = "I" ka 0 zal 1
        zo op = "<" ul op = ">" ul op = "<=" ul op = ">="
            zo na ((isnum(lt2) ek isnum(rt2)) ul (lt2 = 3 ek rt2 = 3)) ka drun bad
            ven cop : mor op
                "<" : "LT"
                ">" : "GT"
                "<=" : "LE"
                zal : "GE"
            em!(cop)
            tem 2
        zo op = "=" ul op = "=/="
            zo (isnum(lt2) ek isnum(rt2)) ul (lt2 = 2 ek rt2 = 2) ul (lt2 = 3 ek rt2 = 3)
                em!(zo op = "=" ka "EQ" zal "NE")
            zal zo lt2 = rt2 ek lt2 =/= 4
                em1!(zo op = "=" ka "EQD" zal "NED", lt2)
            zal
                drun mis(nd.line, nd.col, "can't compare " + tkey[lt2] + " with " + tkey[rt2])
            tem 2
        drun bad

    olo member!(nd Node) ru tal
        ven ob : nd.kids[0]
        zo ob.k = "name" ek ob.s = "nu" ek vfind("nu") < 0
            zo nd.s = "pi"
                ln : nd.line
                em1!("CONST", knum!(3.141592653589793))
                tem 1
            zo mathfn(nd.s) =/= "" ka drun mis(nd.line, nd.col, "nu has no '" + nd.s + "' — it's a function, add (...)")
            drun mis(nd.line, nd.col, "nu has no '" + nd.s + "'")
        ven ot : ex!(ob, -1)
        ln : nd.line
        zo (tk[ot] = "list" ul ot = 3) ek nd.s = "lar"
            em!("LEN")
            tem 0
        zo tsh[ot] >= 0
            ven ft : fieldtype(tsh[ot], nd.s, nd)
            em1!("GETF", shfn[tsh[ot]].ken(nd.s))
            tem ft
        sil hint : ""
        zo ["length", "size", "count", "len", "Length", "Count"].kon(nd.s) ka hint : " — Sprout's word for size is .lar"
        drun mis(nd.line, nd.col, tkey[ot] + " has no '" + nd.s + "'" + hint)

    olo callargs!(nd Node, fi tal, label ser)
        ven args : nd.kids[1 tai nd.kids.lar]
        ven need : fpt[fi].lar
        zo args.lar =/= need ka drun mis(nd.line, nd.col, label + " takes " + (need tu ser) + " value" + (zo need = 1 ka "" zal "s") + " but was given " + (args.lar tu ser))
        pas i, a ov args
            conv!(a, fpt[fi][i])
            ln : nd.line
            copyif!(fpt[fi][i])

    olo bcall!(nd Node, label ser, bname ser, ts [tal], rtt tal, elem tal, copyat tal) ru tal
        ven args : nd.kids[1 tai nd.kids.lar]
        zo args.lar =/= ts.lar ka drun mis(nd.line, nd.col, label + " takes " + (ts.lar tu ser) + " value" + (zo ts.lar = 1 ka "" zal "s") + " but was given " + (args.lar tu ser))
        pas i, a ov args
            conv!(a, ts[i])
            zo i = copyat
                ln : nd.line
                copyif!(ts[i])
        ln : nd.line
        em3!("CALLB", bin.ken(bname), args.lar + 1, elem)
        tem rtt

    olo call!(nd Node) ru tal
        ven cal : nd.kids[0]
        ven args : nd.kids[1 tai nd.kids.lar]
        zo cal.k = "name" ek vfind(cal.s) < 0
            zo cal.s = "pila"
                zo args.lar =/= 2 ka drun mis(nd.line, nd.col, "pila takes a count and a value: pila(10, 0)")
                conv!(args[0], 0)
                ven vt2 : ex!(args[1], -1)
                zo vt2 = 4 ka drun mis(args[1].line, args[1].col, "can't fill a list with nothing")
                ln : nd.line
                em1!("FILL", vt2)
                tem tlist!(vt2)
            zo cal.s = "kiri"
                zo args.lar > 0 ka drun mis(nd.line, nd.col, "kiri() takes no values")
                ln : nd.line
                em3!("CALLB", 0, 0, -1)
                tem 3
            zo own >= 0
                ven mi2 : mfind(own, cal.s)
                zo mi2 >= 0
                    zo fmut[mi2] ek na mutf ka drun mis(cal.line, cal.col, "'" + cal.s + "' changes the shape, so only another ! function can call it")
                    ln : nd.line
                    em1!("LOAD", 0)
                    callargs!(nd, mi2, cal.s)
                    ln : nd.line
                    em2!("CALL", fseed[mi2], args.lar + 1)
                    tem fret[mi2]
                zo mfind(own, cal.s + "!") >= 0 ka drun mis(cal.line, cal.col, "'" + cal.s + "!' changes the shape, so its name needs the !: " + cal.s + "!(...)")
            ven f : ffind(cal.s)
            zo f < 0 ka drun mis(cal.line, cal.col, "there's no function called '" + cal.s + "'")
            callargs!(nd, f, cal.s)
            ln : nd.line
            em2!("CALL", fseed[f], args.lar)
            tem fret[f]
        zo cal.k =/= "mem" ka drun mis(nd.line, nd.col, "this can't be called")
        ven on : cal.kids[0]
        ven nm : cal.s
        zo on.k = "name" ek on.s = "nu" ek vfind("nu") < 0
            ven m : mathfn(nm)
            zo m = "" ka drun mis(cal.line, cal.col, "nu has no function '" + nm + "'")
            ven need : zo m = "max" ul m = "min" ul m = "pow" ka 2 zal 1
            zo args.lar =/= need ka drun mis(nd.line, nd.col, "nu." + nm + " takes " + (need tu ser) + " value" + (zo need = 1 ka "" zal "s"))
            ven ts [tal] : []
            pas a ov args
                ven t : ex!(a, -1)
                zo na isnum(t) ka drun mis(a.line, a.col, "nu." + nm + " needs a number, not " + tkey[t])
                ts.pon(t)
            sil rtt : 1
            sil bname : "math." + m
            zo m = "abs"
                rtt : ts[0]
                bname : bname + (zo ts[0] = 0 ka "i" zal "r")
            zo m = "max" ul m = "min"
                rtt : zo ts[0] = 0 ek ts[1] = 0 ka 0 zal 1
                bname : bname + (zo rtt = 0 ka "i" zal "r")
            ln : nd.line
            em3!("CALLB", bin.ken(bname), args.lar, -1)
            tem rtt
        ven ot : ex!(on, -1)
        zo tsh[ot] >= 0
            ven si : tsh[ot]
            ven mi3 : mfind(si, nm)
            zo mi3 >= 0
                zo fmut[mi3]
                    ven why : mutwhy(on)
                    zo why =/= "" ka drun mis(on.line, on.col, why + " (" + nm + " changes it)")
                callargs!(nd, mi3, nm)
                ln : nd.line
                em2!("CALL", fseed[mi3], args.lar + 1)
                tem fret[mi3]
            zo mfind(si, nm + "!") >= 0 ka drun mis(cal.line, cal.col, "'" + nm + "!' changes " + tkey[ot] + ", so write the ! when you call it: ." + nm + "!(...)")
        zo ot = 3 ek textfn(nm) =/= ""
            ven tm : textfn(nm)
            zo tm = "upper" ul tm = "lower" ul tm = "trim" ka tem bcall!(nd, nm, "s." + tm, [], 3, -1, -1)
            zo tm = "has" ul tm = "starts" ul tm = "ends" ka tem bcall!(nd, nm, "s." + tm, [3], 2, -1, -1)
            zo tm = "find" ka tem bcall!(nd, nm, "s.find", [3], 0, -1, -1)
            zo tm = "replace" ka tem bcall!(nd, nm, "s.replace", [3, 3], 3, -1, -1)
            zo tm = "repeat" ka tem bcall!(nd, nm, "s.repeat", [0], 3, -1, -1)
            tem bcall!(nd, nm, "s.split", [3], tlist!(3), -1, -1)
        zo tk[ot] = "list" ek listfn(nm) =/= ""
            ven el : tel[ot]
            ven lm : listfn(nm)
            zo lm = "has" ka tem bcall!(nd, nm, "l.has", [el], 2, el, -1)
            zo lm = "find" ka tem bcall!(nd, nm, "l.find", [el], 0, el, -1)
            zo lm = "join" ka tem bcall!(nd, nm, "l.join", [3], 3, el, -1)
            zo lm = "add" ka tem bcall!(nd, nm, "l.add", [el], 4, el, 0)
            zo lm = "insert" ka tem bcall!(nd, nm, "l.insert", [0, el], 4, el, 1)
            zo lm = "remove" ka tem bcall!(nd, nm, "l.remove", [0], 4, el, -1)
            zo lm = "pop" ka tem bcall!(nd, nm, "l.pop", [], el, el, -1)
            zo lm = "clear" ka tem bcall!(nd, nm, "l.clear", [], 4, el, -1)
            zo lm = "reversed" ka tem bcall!(nd, nm, "l.reversed", [], ot, el, -1)
            zo lm = "sorted"
                zo na (isnum(el) ul el = 3) ka drun mis(cal.line, cal.col, "." + nm + "() works on lists of tal, dek or ser, not " + tkey[ot])
                tem bcall!(nd, nm, "l.sorted", [], ot, el, -1)
            zo na isnum(el) ka drun mis(cal.line, cal.col, "." + nm + "() works on lists of tal or dek, not " + tkey[ot])
            zo lm = "sum" ka tem bcall!(nd, nm, zo el = 0 ka "l.sumi" zal "l.sumr", [], el, el, -1)
            tem bcall!(nd, nm, "l." + lm, [], el, el, -1)
        sil hint : ""
        zo knownhint(nm) =/= "" ka hint : " — Sprout's word for that is ." + knownhint(nm) + "(...)"
        drun mis(cal.line, cal.col, tkey[ot] + " has no function '" + nm + "'" + hint)

    olo listlit!(nd Node, want tal) ru tal
        zo want >= 0 ek tk[want] = "list"
            pas it ov nd.kids
                conv!(it, tel[want])
                ln : nd.line
                copyif!(tel[want])
            ln : nd.line
            em1!("LIST", nd.kids.lar)
            tem want
        zo nd.kids.lar = 0 ka drun mis(nd.line, nd.col, "can't tell what [[]] holds here — give it a type, like ven xs [[tal]] : [[]]")
        sil el : -1
        pas it ov nd.kids
            ven t : ex!(it, -1)
            ln : nd.line
            copyif!(t)
            zo el < 0
                el : t
            zal
                el : unify(el, t, it, "list items")
        zo el = 4 ka drun mis(nd.line, nd.col, "a list can't hold nothing")
        ln : nd.line
        em1!("LIST", nd.kids.lar)
        tem tlist!(el)

    olo shapelit!(nd Node) ru tal
        ven si : shn.ken(nd.s)
        ln : nd.line
        em2!("CALL", shinit[si], 0)
        ven seen [ser] : []
        pas ini ov nd.kids
            ven fi : shfn[si].ken(ini.s)
            zo fi < 0 ka drun mis(ini.line, ini.col, nd.s + " has no field called '" + ini.s + "'")
            zo seen.kon(ini.s) ka drun mis(ini.line, ini.col, "'" + ini.s + "' is given twice")
            seen.pon(ini.s)
            ln : nd.line
            em!("DUP")
            conv!(ini.kids[0], shft[si][fi])
            ln : nd.line
            copyif!(shft[si][fi])
            em1!("SETF", fi)
        sil miss : ""
        pas fi2, fnm2 ov shfn[si]
            zo na seen.kon(fnm2) ek shfd[si][fi2].k = "none"
                zo miss = ""
                    miss : "'" + fnm2 + "'"
                zal
                    miss : miss + ", '" + fnm2 + "'"
        zo miss =/= "" ka drun mis(nd.line, nd.col, nd.s + " needs a value for " + miss + " (or give the field a default in the kel)")
        tem sht[si]

    olo patok(lit Node, stt tal) ru vis
        ven lk : litkind(lit)
        tem (isnum(stt) ek isnum(lk)) ul lk = stt

    olo emitlit!(lit Node)
        zo lit.k = "int"
            em1!("INT", lit.n tu tal)
        zal zo lit.k = "dek"
            em1!("CONST", knum!(lit.n))
        zal zo lit.k = "text"
            em1!("CONST", ktext!(lit.s))
        zal
            em1!("CONST", kbool!(lit.n = 1))

    olo morx!(nd Node, want tal) ru tal
        ven sub : nd.kids[0]
        ven stt : ex!(sub, -1)
        zo stt > 3 ka drun mis(sub.line, sub.col, "mor works on tal, dek, ser or vis, not " + tkey[stt])
        ln : nd.line
        ven ms : newslot!("_match")
        em1!("STORE", ms)
        ven ends [tal] : []
        ven seen [ser] : []
        sil hasz : nai
        sil rt : -1
        ven narms : nd.kids.lar - 1
        pas ai, arm ov nd.kids[1 tai nd.kids.lar]
            zo hasz ka drun mis(arm.line, arm.col, "zal must be the last case")
            zo arm.n = 1 ka hasz : ya
            pas pt ov arm.kids[1 tai arm.kids.lar]
                ven lo : pt.kids[0]
                zo pt.n >= 0
                    ven hi : pt.kids[1]
                    zo na isnum(stt) ka drun mis(pt.line, pt.col, "ranges only match numbers")
                    zo na patok(lo, stt) ul na patok(hi, stt) ka drun mis(pt.line, pt.col, "range ends must be numbers")
                    zo hi.n < lo.n ka drun mis(pt.line, pt.col, "this range is empty — its start is bigger than its end")
                zal
                    zo na patok(lo, stt) ka drun mis(pt.line, pt.col, "this case is " + tkey[litkind(lo)] + ", but the value being chosen on is " + tkey[stt])
                    seen.pon(litstr(lo))
            zo ai = narms - 1 ul arm.n = 1
                ven at : ex!(arm.kids[0], want)
                rt : zo rt < 0 ka at zal unify(rt, at, arm.kids[0], "the results of a mor")
            zal
                ven tobody [tal] : []
                ln : nd.line
                pas pt ov arm.kids[1 tai arm.kids.lar]
                    em1!("LOAD", ms)
                    emitlit!(pt.kids[0])
                    zo pt.n >= 0
                        em!("GE")
                        ven skip : em1!("JF", 0)
                        em1!("LOAD", ms)
                        emitlit!(pt.kids[1])
                        em!(zo pt.n = 1 ka "LE" zal "LT")
                        tobody.pon(em1!("JT", 0))
                        patch!(skip)
                    zal
                        em!("EQ")
                        tobody.pon(em1!("JT", 0))
                ven nxt : em1!("JMP", 0)
                pas jj ov tobody
                    patch!(jj)
                ven at2 : ex!(arm.kids[0], want)
                rt : zo rt < 0 ka at2 zal unify(rt, at2, arm.kids[0], "the results of a mor")
                ln : nd.line
                ends.pon(em1!("JMP", 0))
                patch!(nxt)
        pas jj ov ends
            patch!(jj)
        zo na hasz ek na (stt = 2 ek seen.kon("ya") ek seen.kon("nai")) ka drun mis(nd.line, nd.col, "this mor needs a zal case, so that every possible value is handled")
        zo rt = 4 ka drun mis(nd.line, nd.col, "a mor used as a value must produce something in every case")
        tem rt

    ~ ---- the whole program
    olo visit(si tal, via ser, ving [vis], dn [vis])
        zo dn[si] ka tem
        zo ving[si] ka drun mis(shnode[si].line, shnode[si].col, shn[si] + " contains itself through field '" + via + "' — that would be infinitely big (use a list instead)")
        ving[si] : ya
        pas fi, ft ov shft[si]
            zo tsh[ft] >= 0 ka visit(tsh[ft], shfn[si][fi], ving, dn)
        ving[si] : nai
        dn[si] : ya

    olo sig!(it Node, owner tal)
        ven params : it.kids[0]
        ven rn : it.kids[1]
        ven rtt : zo rn.k = "none" ka 4 zal rtype!(rn)
        ven names [ser] : []
        ven pts [tal] : []
        ven pms [vis] : []
        pas pr ov params.kids
            zo names.kon(pr.s) ka drun mis(pr.line, pr.col, "two parameters are called '" + pr.s + "'")
            names.pon(pr.s)
            pts.pon(rtype!(pr.kids[0]))
            pms.pon(pr.n = 1)
        ven mu : it.s.fin("!")
        zo mu ek owner < 0 ka drun mis(it.line, it.col, "only functions inside a kel can end in ! (it marks a function that changes its shape)")
        ven gv : it.kids[3]
        zo gv.kids.lar > 0 ek rtt = 4 ka drun mis(gv.kids[0].line, gv.kids[0].col, "'" + it.s + "' has no result (no ru), so it can't promise anything with tov")
        fname.pon(it.s)
        fown.pon(owner)
        fmut.pon(mu)
        fret.pon(rtt)
        fpt.pon(pts)
        fpn.pon(names)
        fpm.pon(pms)
        fnode.pon(it)
        fseed.pon(-1)

    olo reg!(items [Node])
        pas it ov items
            zo it.k = "kel"
                zo shn.kon(it.s) ka drun mis(it.line, it.col, "there's already a kel called '" + it.s + "'")
                shn.pon(it.s)
                tk.pon("shape")
                tel.pon(-1)
                tsh.pon(shn.lar - 1)
                tkey.pon(it.s)
                sht.pon(tk.lar - 1)
                shnode.pon(it)
                shfn.pon([])
                shft.pon([])
                shfd.pon([])
                shinit.pon(-1)
        pas si, sn ov shnode
            pas f ov sn.kids[0].kids
                zo shfn[si].kon(f.s) ka drun mis(f.line, f.col, sn.s + " already has a field called '" + f.s + "'")
                shfn[si].pon(f.s)
                shft[si].pon(rtype!(f.kids[0]))
                shfd[si].pon(f.kids[1])
        ven ving : pila(shn.lar, nai)
        ven dn : pila(shn.lar, nai)
        pas si ov 0 tai shn.lar
            visit(si, "", ving, dn)
        pas si, sn ov shnode
            pas m ov sn.kids[1].kids
                zo mfind(si, m.s) >= 0 ka drun mis(m.line, m.col, sn.s + " already has a function called '" + m.s + "'")
                zo shfn[si].kon(m.s) ka drun mis(m.line, m.col, "'" + m.s + "' is already a field of " + sn.s)
                sig!(m, si)
        pas it ov items
            zo it.k = "olo"
                zo ffind(it.s) >= 0 ka drun mis(it.line, it.col, "there's already a function called '" + it.s + "'")
                zo ["print", "write", "assert", "nu", "pila", "kiri", "result"].kon(it.s) ka drun mis(it.line, it.col, "'" + it.s + "' is built into Sprout — pick another name")
                sig!(it, -1)

    olo reset!(owner tal, mu vis, rtt tal, main vis, name ser)
        code : []
        lns : []
        snm : []
        vn : []
        vt : []
        vm : []
        vu : []
        vs : []
        vd : []
        vl : []
        vc : []
        vtr : []
        depth : 0
        lb : []
        lc : []
        gexits : []
        gres : -1
        own : owner
        mutf : mu
        ret : rtt
        inmain : main
        fnm : name

    olo store!(at tal, name ser, short ser, kind ser, nparams tal)
        oname[at] : name
        oshort[at] : short
        okind[at] : kind
        oparams[at] : nparams
        oslots[at] : snm.lar
        ocode[at] : code
        olines[at] : lns
        onames[at] : snm

    olo compileinit!(si tal)
        reset!(-1, nai, 4, ya, shn[si])
        ven fields : shnode[si].kids[0].kids
        pas fi, ft ov shft[si]
            ln : fields[fi].line
            ven d : shfd[si][fi]
            zo d.k =/= "none"
                conv!(d, ft)
                copyif!(ft)
            zal
                def!(ft)
        em2!("MAKE", sht[si], shft[si].lar)
        em!("RETV")
        store!(shinit[si], shn[si] + " defaults", shn[si], "init", 0)

    olo compilefn!(fi tal)
        ven nd : fnode[fi]
        ven owner : fown[fi]
        ven who : zo owner >= 0 ka shn[owner] + "." + fname[fi] zal fname[fi]
        reset!(owner, fmut[fi], fret[fi], nai, fname[fi])
        ln : nd.line
        zo owner >= 0 ka newslot!("self")
        ven params : nd.kids[0].kids
        pas pi, pr ov params
            declare!(pr.s, fpt[fi][pi], fpm[fi][pi], nai, pr.line, pr.col)
        ven nparams : snm.lar
        pas cn ov nd.kids[2].kids
            ln : cn.line
            cond!(cn.kids[0], "a nis condition")
            ln : cn.line
            ven j : em1!("JT", 0)
            em1!("CONST", ktext!(who + " needs " + cn.s))
            em2!("FAIL", ktext!("NeedsError"), 1)
            patch!(j)
        ven gv : nd.kids[3].kids
        ven shadown [ser] : []
        ven shadows [tal] : []
        zo gv.lar > 0
            pas pi, pr ov params
                zo fpm[fi][pi]
                    ven s : newslot!("_" + pr.s)
                    em1!("LOAD", vs[vfind(pr.s)])
                    copyif!(fpt[fi][pi])
                    em1!("STORE", s)
                    shadown.pon(pr.s)
                    shadows.pon(s)
            gres : newslot!("result")
        push!()
        pas s ov nd.kids[4].kids
            st!(s)
        pop!()
        zo gv.lar > 0
            pas jj ov gexits
                patch!(jj)
            ven first : vn.lar
            depth : depth + 1
            addvar!("result", ret, nai, nai, gres, 0, 0)
            ~ the shadow copies stand in for parameters the body may have changed
            pas i, sn ov shadown
                pas pi, pr ov params
                    zo pr.s = sn ka addvar!(sn, fpt[fi][pi], nai, nai, shadows[i], 0, 0)
            pas cn ov gv
                ln : cn.line
                cond!(cn.kids[0], "a tov promise")
                ln : cn.line
                ven j : em1!("JT", 0)
                em1!("CONST", ktext!(who + " promised " + cn.s + ", but returned "))
                em1!("LOAD", gres)
                em1!("STRN", ret)
                em!("CONCAT")
                em2!("FAIL", ktext!("GivesError"), 1)
                patch!(j)
            dropvars!(first)
            depth : depth - 1
            em1!("LOAD", gres)
            em!("RETV")
        zal
            em!("RET")
        zo ret =/= 4 ek na rets(nd.kids[4]) ka drun mis(nd.line, nd.col, "'" + fname[fi] + "' can reach its end without tem (it promises a " + tkey[ret] + ")")
        store!(fseed[fi], who, fname[fi], zo owner >= 0 ka "method" zal "fn", nparams)

    olo compilemain!(items [Node])
        reset!(-1, nai, 4, ya, "top level")
        pas it ov items
            zo it.k =/= "kel" ek it.k =/= "olo" ka st!(it)
        em!("RET")
        unused!(0)
        store!(0, "top level", "top level", "main", 0)

    olo build!(items [Node])
        reg!(items)
        sil nxt : 1
        pas fi, ow ov fown
            zo ow < 0
                fseed[fi] : nxt
                nxt : nxt + 1
        pas fi, ow ov fown
            zo ow >= 0
                fseed[fi] : nxt
                nxt : nxt + 1
        pas si ov 0 tai shn.lar
            shinit[si] : nxt
            nxt : nxt + 1
        tiru nxt
            oname.pon("")
            oshort.pon("")
            okind.pon("")
            oparams.pon(0)
            oslots.pon(0)
            ocode.pon([])
            olines.pon([])
            onames.pon([])
        pas si ov 0 tai shn.lar
            compileinit!(si)
        pas fi, ow ov fown
            zo ow < 0 ka compilefn!(fi)
        pas fi, ow ov fown
            zo ow >= 0 ka compilefn!(fi)
        compilemain!(items)

    olo json() ru ser
        ven ts [ser] : []
        pas i, k ov tk
            zo k = "list"
                ts.pon("{\"k\":\"list\",\"elem\":" + (tel[i] tu ser) + "}")
            zal zo k = "shape"
                ven si : tsh[i]
                ven fs [ser] : []
                pas fi, fnm2 ov shfn[si]
                    fs.pon("[[" + jq(fnm2) + "," + (shft[si][fi] tu ser) + "]]")
                ts.pon("{\"k\":\"shape\",\"name\":" + jq(shn[si]) + ",\"fields\":[[" + fs.jun(",") + "]]}")
            zal
                ts.pon("{\"k\":" + jq(k) + "}")
        ven fns [ser] : []
        pas i, nm ov oname
            fns.pon("{\"name\":" + jq(nm) + ",\"short\":" + jq(oshort[i]) + ",\"kind\":" + jq(okind[i]) + ",\"params\":" + (oparams[i] tu ser) + ",\"slots\":" + (oslots[i] tu ser) + ",\"code\":[[" + ocode[i].jun(",") + "]],\"lines\":[[" + olines[i].jun(",") + "]],\"names\":[[" + jqs(onames[i]) + "]]}")
        tem "{\"magic\":\"sprout-seed\",\"version\":1,\"types\":[[" + ts.jun(",") + "]],\"consts\":[[" + cv.jun(",") + "]],\"fns\":[[" + fns.jun(",") + "]]}"

~ ---------------------------------------------------------------- run

ven source : kiri()
ven tokens : lexi(source, 1, 1, nai)
sil parser : Par(toks: tokens, src: source, shapes: shapesof(tokens))
ven program : parser.program!()
sil gen : Gen(src: source)
gen.build!(program)
kana gen.json()
