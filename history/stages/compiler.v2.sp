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
        "mira" : tem ya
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

~ ---------------------------------------------------------------- units
~ A unit is kept as text like "kg^1 m^1 s^-2": its names in order, each with its power.
~ "" means no unit.

olo upart(c ser) ru [ser]
    zo c = "" ka tem []
    tem c.sek(" ")

olo uname1(p ser) ru ser : p.sek("^")[0]

olo upow1(p ser) ru tal : p.sek("^")[1] tu tal

olo ucanon(ns [ser], es [tal]) ru ser
    ven names [ser] : []
    pas n ov ns
        zo na names.kon(n) ka names.pon(n)
    ven out [ser] : []
    pas n ov names.ord()
        sil e : 0
        pas i, m ov ns
            zo m = n ka e : e + es[i]
        zo e =/= 0 ka out.pon(n + "^" + (e tu ser))
    tem out.jun(" ")

~ a times b to the power k
olo umul(a ser, b ser, k tal) ru ser
    ven ns [ser] : []
    ven es [tal] : []
    pas p ov upart(a)
        ns.pon(uname1(p))
        es.pon(upow1(p))
    pas p ov upart(b)
        ns.pon(uname1(p))
        es.pon(upow1(p) * k)
    tem ucanon(ns, es)

olo upow(a ser, k tal) ru ser : umul("", a, k)

~ the k-th root of a, or "?" when one of its powers isn't a multiple of k
olo uroot(a ser, k tal) ru ser
    ven ns [ser] : []
    ven es [tal] : []
    pas p ov upart(a)
        zo upow1(p) % k =/= 0 ka tem "?"
        ns.pon(uname1(p))
        es.pon(upow1(p) / k)
    tem ucanon(ns, es)

~ how a unit is shown: kg*m/s^2
olo ushow(c ser) ru ser
    ven top [ser] : []
    ven bot [ser] : []
    pas p ov upart(c)
        ven n : uname1(p)
        ven e : upow1(p)
        ven a : zo e < 0 ka 0 - e zal e
        ven s : zo a = 1 ka n zal n + "^" + (a tu ser)
        zo e > 0 ka top.pon(s) zal bot.pon(s)
    sil out : top.jun("*")
    zo out = "" ka out : "1"
    pas b ov bot
        out : out + "/" + b
    tem out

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
        zal zo "=<>+-*/%()[[]],.:^".kon(c)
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

olo unitsof(toks [Tok]) ru [ser]
    ven out [ser] : []
    pas i, t ov toks
        zo t.k = "kw" ek t.s = "mira" ek i + 1 < toks.lar ek toks[i + 1].k = "id" ka out.pon(toks[i + 1].s)
    tem out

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

olo ures(nd Node) ru ser
    ven ns [ser] : []
    ven es [tal] : []
    pas f ov nd.kids
        ns.pon(f.s)
        es.pon(f.n tu tal)
    tem ucanon(ns, es)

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
    units [ser] : []
    uvars [ser] : []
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
        zo t.k = "kw" ek (t.s = "tal" ul t.s = "dek")
            sil un : Node(k: "none")
            sil rg : Node(k: "none")
            zo isunit(pk(0)) ka un : unitx!()
            zo rangeahead() ka rg : rangex!()
            zo un.k = "none" ek rg.k = "none" ka tem Node(k: "type", s: t.s, line: t.line, col: t.col)
            tem Node(k: "type", s: t.s, line: t.line, col: t.col, kids: [un, rg])
        zo (t.k = "kw" ek istype(t.s)) ul t.k = "id" ka tem Node(k: "type", s: t.s, line: t.line, col: t.col)
        drun mis(t.line, t.col, "expected a type (tal, dek, vis, ser, [[type]] or a kel name) but found " + desc(t))

    ~ ---- units and ranges in types
    olo isunit(t Tok) ru vis : t.k = "id" ek (units.kon(t.s) ul uvars.kon(t.s))

    olo uterm!(sg tal, fs [Node])
        ven nm : nx!()
        zo na isunit(nm) ka drun mis(nm.line, nm.col, "expected a unit name but found " + desc(nm))
        sil e : 1
        zo isop("^")
            nx!()
            sil neg : nai
            zo isop("-")
                nx!()
                neg : ya
            ven nt : nx!()
            zo nt.k =/= "int" ka drun mis(nt.line, nt.col, "a unit's power is a whole number, like m^2 or s^-1")
            e : nt.n tu tal
            zo neg ka e : 0 - e
            zo e = 0 ka drun mis(nt.line, nt.col, "a power of 0 cancels the unit — leave it out")
        fs.pon(Node(k: "uf", s: nm.s, n: (sg * e) tu dek, line: nm.line, col: nm.col))

    olo umore!(fs [Node])
        lum (isop("*") ul isop("/")) ek isunit(pk(1))
            ven sg : zo nx!().s = "*" ka 1 zal -1
            uterm!(sg, fs)

    olo unitx!() ru Node
        ven t : pk(0)
        ven fs [Node] : []
        uterm!(1, fs)
        umore!(fs)
        tem Node(k: "unit", n: 1, line: t.line, col: t.col, kids: fs)

    olo rangeahead() ru vis
        zo isk("int") ul isk("dek") ka tem pk(1).k = "kw" ek (pk(1).s = "ta" ul pk(1).s = "tai")
        zo isop("-") ek (pk(1).k = "int" ul pk(1).k = "dek") ka tem pk(2).k = "kw" ek (pk(2).s = "ta" ul pk(2).s = "tai")
        tem nai

    olo rnum!() ru Node
        ven t : pk(0)
        sil neg : nai
        zo isop("-")
            nx!()
            neg : ya
        ven nt : nx!()
        zo nt.k =/= "int" ek nt.k =/= "dek" ka drun mis(nt.line, nt.col, "a range in a type needs plain numbers, like tal 1 ta 10")
        zo isunit(pk(0)) ka drun here("write the unit once, before the range: dek m 0.0 ta 10.0")
        tem Node(k: nt.k, n: zo neg ka 0.0 - nt.n zal nt.n, line: t.line, col: t.col)

    olo rangex!() ru Node
        ven lo : rnum!()
        ven incl : nx!().s = "ta"
        ven hi : rnum!()
        sil st : Node(k: "none")
        zo iskw("sal")
            nx!()
            st : rnum!()
        tem Node(k: "rng", n: zo incl ka 1 zal 0, line: lo.line, col: lo.col, kids: [lo, hi, st])

    olo miradecl!() ru Node
        nx!()
        ven name : expect!("id", "", "a unit name")
        sil df : Node(k: "none")
        zo isop(":")
            nx!()
            sil fac : 1.0
            sil hasn : nai
            zo isk("int") ul isk("dek")
                fac : nx!().n
                hasn : ya
            ven fs [Node] : []
            zo isop("/")
                nx!()
                uterm!(-1, fs)
                umore!(fs)
            zal zo isunit(pk(0))
                uterm!(1, fs)
                umore!(fs)
            zal zo na hasn
                drun here("expected a unit or a number after ':', like mira km : 1000 m")
            zo fac <= 0.0 ka drun mis(name.line, name.col, "a unit's size must be bigger than 0")
            df : Node(k: "unit", n: fac, line: name.line, col: name.col, kids: fs)
        endst!()
        tem Node(k: "mira", s: name.s, line: name.line, col: name.col, kids: [df])

    olo program!() ru [Node]
        ven items [Node] : []
        lum isk("NL")
            nx!()
        lum na isk("EOF")
            zo isk("IN") ka drun here("this line is indented, but nothing above it opens a block")
            zo iskw("kel")
                items.pon(shapedecl!())
            zal zo iskw("mira")
                items.pon(miradecl!())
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
        ven outer : uvars
        ven uvs [Node] : []
        zo isop("[[")
            nx!()
            ven mine [ser] : []
            pas v ov outer
                mine.pon(v)
            lum na isop("]]")
                ven v : expect!("id", "", "a name for a unit (any unit the caller uses)")
                zo units.kon(v.s) ka drun mis(v.line, v.col, "'" + v.s + "' is already a unit — pick another name")
                zo mine.kon(v.s) ka drun mis(v.line, v.col, "'" + v.s + "' is named twice")
                mine.pon(v.s)
                uvs.pon(Node(k: "uvar", s: v.s, line: v.line, col: v.col))
                zo na isop("]]") ka expect!("op", ",", "',' or ']]'")
            nx!()
            zo uvs.lar = 0 ka drun mis(name.line, name.col, "[[]] after a function name lists its unit names, like olo hyp[[u]](a dek u, b dek u)")
            uvars : mine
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
        uvars : outer
        tem Node(k: "olo", s: name.s, line: name.line, col: name.col, kids: [Node(k: "params", kids: params), rt, Node(k: "needs", kids: req), Node(k: "gives", kids: gv), body, Node(k: "uvars", kids: uvs)])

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
        zo iskw("olo") ul iskw("kel") ul iskw("mira") ka drun mis(t.line, t.col, t.s + " goes at the top level, not inside a block")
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
        zo nt.k = "int" ul nt.k = "dek"
            zo isunit(pk(0)) ka tem Node(k: nt.k, n: zo neg ka 0 - nt.n zal nt.n, line: t.line, col: t.col, kids: [unitx!()])
            tem Node(k: nt.k, n: zo neg ka 0 - nt.n zal nt.n, line: t.line, col: t.col)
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
        zo t.k = "int" ul t.k = "dek"
            zo isunit(pk(0)) ka tem Node(k: t.k, n: t.n, line: t.line, col: t.col, kids: [unitx!()])
            zo isk("id") ka drun here("'" + pk(0).s + "' isn't a unit — declare it at the top: mira " + pk(0).s)
            tem Node(k: t.k, n: t.n, line: t.line, col: t.col)
        zo t.k = "text" ka tem Node(k: "text", s: t.s, line: t.line, col: t.col)
        zo t.k = "interp"
            ven parts [Node] : []
            pas i, iscode ov t.pcode
                zo iscode
                    sil sub : Par(toks: lexi(t.parts[i], t.pline[i], t.pcol[i], ya), src: t.parts[i], shapes: shapes, units: units, uvars: uvars)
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

olo trunc(x dek) ru dek : zo x < 0.0 ka nu.sub(x) zal nu.baj(x)

~ a statement that never lets the code after it run
olo leaves(nd Node) ru vis
    zo nd.k = "tem" ul nd.k = "drun" ul nd.k = "kes" ul nd.k = "vel" ka tem ya
    zo nd.k = "block"
        pas kid ov nd.kids
            zo leaves(kid) ka tem ya
        tem nai
    zo nd.k = "zo" ka tem nd.kids[2].k =/= "none" ek leaves(nd.kids[1]) ek leaves(nd.kids[2])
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
    ~ numbers can carry a unit (tun) and a range (trg: tlo ta thi, tai when thx, sal tst)
    tun [ser] : ["", "", "", "", ""]
    trg [vis] : [nai, nai, nai, nai, nai]
    tlo [dek] : [0.0, 0.0, 0.0, 0.0, 0.0]
    thi [dek] : [0.0, 0.0, 0.0, 0.0, 0.0]
    thx [vis] : [nai, nai, nai, nai, nai]
    tst [dek] : [0.0, 0.0, 0.0, 0.0, 0.0]
    tid [ser] : ["tal", "dek", "vis", "ser", "nothing"]
    ~ declared units: what each is in base units, and its size
    uname [ser] : []
    ubase [ser] : []
    ufac [dek] : []
    uder [vis] : []
    umf dek : 1.0
    aun ser : ""
    ~ what is known about the last value: it lies in il ta ih when ik
    ik vis : nai
    il dek : 0.0
    ih dek : 0.0
    ivfor tal : -1
    exid tal : 0
    exst [tal] : []
    pinf dek : 1.0 / 0.0
    ~ what a check is about, for its message
    ctx ser : ""
    cwant tal : -1
    curuv [ser] : []
    ~ narrowed names, to undo at the end of their block
    nuv [tal] : []
    nuk [vis] : []
    nul [dek] : []
    nuh [dek] : []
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
    fuv [[ser]] : []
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
    vik [vis] : []
    vil [dek] : []
    vih [dek] : []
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
    olo tnew!(k ser, el tal, sh tal, key ser, id ser, un ser, rg vis, lo dek, hi dek, hx vis, st dek) ru tal
        tk.pon(k)
        tel.pon(el)
        tsh.pon(sh)
        tkey.pon(key)
        tid.pon(id)
        tun.pon(un)
        trg.pon(rg)
        tlo.pon(lo)
        thi.pon(hi)
        thx.pon(hx)
        tst.pon(st)
        tem tk.lar - 1

    olo tlist!(e tal) ru tal
        pas i, k ov tk
            zo k = "list" ek tel[i] = e ka tem i
        tem tnew!("list", e, -1, "[[" + tkey[e] + "]]", "", "", nai, 0.0, 0.0, nai, 0.0)

    ~ a number type: dek when rl, with a unit and maybe a range
    olo tnum!(rl vis, un ser, rg vis, lo dek, hi dek, hx vis, st dek) ru tal
        zo na rg ek un = "" ka tem zo rl ka 1 zal 0
        ven base : zo rl ka "dek" zal "tal"
        sil key : base + "|" + un
        sil disp : base
        zo un =/= "" ka disp : disp + " " + ushow(un)
        zo rg
            key : key + "|" + (lo tu ser) + "|" + (hi tu ser) + "|" + (zo hx ka "x" zal "i") + "|" + (st tu ser)
            disp : disp + " " + (lo tu ser) + (zo hx ka " tai " zal " ta ") + (hi tu ser)
            zo st > 0.0 ka disp : disp + " sal " + (st tu ser)
        ven i : tid.ken(key)
        zo i >= 0 ka tem i
        tem tnew!(zo rl ka "real" zal "int", -1, -1, disp, key, un, rg, lo, hi, hx, st)

    olo isi(t tal) ru vis : tk[t] = "int"
    olo isr(t tal) ru vis : tk[t] = "real"
    olo isn(t tal) ru vis : tk[t] = "int" ul tk[t] = "real"
    olo withu!(rl vis, un ser) ru tal : tnum!(rl, un, nai, 0.0, 0.0, nai, 0.0)
    ~ the same number type without its range
    olo strip!(t tal) ru tal
        zo na isn(t) ka tem t
        tem withu!(isr(t), tun[t])

    ~ ---- units
    olo udims(c ser) ru ser
        sil d : ""
        pas p ov upart(c)
            ven i : uname.ken(uname1(p))
            zo i >= 0
                d : umul(d, ubase[i], upow1(p))
            zal
                d : umul(d, uname1(p) + "^1", upow1(p))
        tem d
    olo ufact(c ser) ru dek
        sil f : 1.0
        pas p ov upart(c)
            ven i : uname.ken(uname1(p))
            zo i >= 0 ka f : f * nu.pot(ufac[i], upow1(p) tu dek)
        tem f
    olo realunit(c ser) ru vis
        pas p ov upart(c)
            zo na uname.kon(uname1(p)) ka tem nai
        tem ya
    olo ushow2(c ser) ru ser : zo c = "" ka "a plain number" zal "a number in " + ushow(c)

    ~ tidies a unit made by * or /: units of the same kind merge (km and m), a unit
    ~ with nothing left is dropped, and a known name is used when one fits (N for kg*m/s^2).
    ~ umf is what the value must be multiplied by.
    olo usimp!(c ser) ru ser
        umf : 1.0
        ven ns [ser] : []
        ven es [tal] : []
        pas p ov upart(c)
            ns.pon(uname1(p))
            es.pon(upow1(p))
        pas i ov 0 tai ns.lar
            zo es[i] =/= 0
                ven di : udims(ns[i] + "^1")
                pas j ov i + 1 tai ns.lar
                    zo es[j] =/= 0 ek udims(ns[j] + "^1") = di
                        umf : umf * nu.pot(ufact(ns[j] + "^1") / ufact(ns[i] + "^1"), es[j] tu dek)
                        es[i] : es[i] + es[j]
                        es[j] : 0
        sil r : ucanon(ns, es)
        zo r =/= "" ek udims(r) = ""
            umf : umf * ufact(r)
            r : ""
        ven parts : upart(r)
        zo parts.lar > 1 ul (parts.lar = 1 ek upow1(parts[0]) =/= 1)
            ven d : udims(r)
            ven f : ufact(r)
            pas i, n ov uname
                zo uder[i] ek ubase[i] = d ek ufac[i] = f ka tem n + "^1"
        tem r

    ~ ---- what is known about values
    olo tiv!(t tal) ru vis
        zo isn(t) ek trg[t]
            il : tlo[t]
            ih : thi[t]
            tem ya
        zo isi(t)
            il : -2147483648.0
            ih : 2147483647.0
            tem ya
        tem nai
    olo setiv!(lo dek, hi dek)
        zo lo - lo =/= 0.0 ul hi - hi =/= 0.0 ka tem
        il : lo
        ih : hi
        ivfor : exst[exst.lar - 1]
    olo curiv!(vi tal) ru vis
        zo vik[vi]
            il : vil[vi]
            ih : vih[vi]
            tem ya
        tem tiv!(vt[vi])
    olo setvar!(vi tal, lo dek, hi dek)
        nuv.pon(vi)
        nuk.pon(vik[vi])
        nul.pon(vil[vi])
        nuh.pon(vih[vi])
        vik[vi] : ya
        vil[vi] : lo
        vih[vi] : hi
    olo unnarrow!(n tal)
        lum nuv.lar > n
            ven vi : nuv.lez()
            vik[vi] : nuk.lez()
            vil[vi] : nul.lez()
            vih[vi] : nuh.lez()

    ~ the value of nd without writing code, when it is a number, a name, or minus one
    olo siv!(nd Node, un ser) ru vis
        zo nd.k = "int" ul nd.k = "dek"
            sil u : ""
            zo nd.kids.lar > 0 ka u : ures(nd.kids[0])
            zo u =/= un ka tem nai
            il : nd.n
            ih : nd.n
            tem ya
        zo nd.k = "un" ek nd.s = "-"
            zo na siv!(nd.kids[0], un) ka tem nai
            ven a : il
            il : 0.0 - ih
            ih : 0.0 - a
            tem ya
        zo nd.k = "name"
            ven vi : vfind(nd.s)
            zo vi < 0 ka tem nai
            zo na isn(vt[vi]) ul tun[vt[vi]] =/= un ka tem nai
            tem curiv!(vi)
        tem nai

    ~ after a condition c is known to be ya (pos) or nai, the fixed names in it are narrowed
    olo narrow!(c Node, pos vis)
        zo c.k = "un" ek c.s = "na"
            narrow!(c.kids[0], na pos)
            tem
        zo c.k =/= "bin" ka tem
        ven op : c.s
        zo op = "ek"
            zo pos
                narrow!(c.kids[0], ya)
                narrow!(c.kids[1], ya)
            tem
        zo op = "ul"
            zo na pos
                narrow!(c.kids[0], nai)
                narrow!(c.kids[1], nai)
            tem
        zo ["<", "<=", ">", ">=", "=", "=/="].kon(op)
            narrow1!(c.kids[0], op, c.kids[1], pos)
            narrow1!(c.kids[1], flipop(op), c.kids[0], pos)
    olo flipop(op ser) ru ser
        mor op
            "<" : tem ">"
            ">" : tem "<"
            "<=" : tem ">="
            ">=" : tem "<="
            zal : tem op
    olo negop(op ser) ru ser
        mor op
            "<" : tem ">="
            ">=" : tem "<"
            ">" : tem "<="
            "<=" : tem ">"
            "=" : tem "=/="
            zal : tem "="
    olo narrow1!(a Node, op0 ser, b Node, pos vis)
        zo a.k =/= "name" ka tem
        ven vi : vfind(a.s)
        zo vi < 0 ka tem
        zo vm[vi] ul na isn(vt[vi]) ka tem
        ven op : zo pos ka op0 zal negop(op0)
        zo op = "=/=" ka tem
        zo na siv!(b, tun[vt[vi]]) ka tem
        ven bl : il
        ven bh : ih
        sil lo : 0.0 - pinf
        sil hi : pinf
        zo curiv!(vi)
            lo : il
            hi : ih
        ven one : zo isi(vt[vi]) ka 1.0 zal 0.0
        zo op = "<" ka hi : nu.mun(hi, bh - one)
        zo op = "<=" ka hi : nu.mun(hi, bh)
        zo op = ">" ka lo : nu.mak(lo, bl + one)
        zo op = ">=" ka lo : nu.mak(lo, bl)
        zo op = "="
            lo : nu.mak(lo, bl)
            hi : nu.mun(hi, bh)
        zo lo <= hi ka setvar!(vi, lo, hi)

    olo rtype!(nd Node) ru tal
        zo nd.s = "[[]]" ka tem tlist!(rtype!(nd.kids[0]))
        ven pi : ["tal", "dek", "vis", "ser"].ken(nd.s)
        zo pi >= 0 ek nd.kids.lar = 0 ka tem pi
        zo pi >= 0
            sil un : ""
            zo nd.kids[0].k =/= "none" ka un : ures(nd.kids[0])
            ven rg : nd.kids[1]
            zo rg.k = "none" ka tem withu!(pi = 1, un)
            ven lo : rg.kids[0].n
            sil hi : rg.kids[1].n
            sil hx : rg.n = 0
            sil st : 0.0
            zo rg.kids[2].k =/= "none" ka st : rg.kids[2].n
            zo pi = 0
                zo rg.kids[0].k = "dek" ul rg.kids[1].k = "dek" ul rg.kids[2].k = "dek" ka drun mis(rg.line, rg.col, "a tal range needs whole numbers")
                zo hx
                    hi : hi - 1.0
                    hx : nai
            zo hi < lo ul (hx ek hi = lo) ka drun mis(rg.line, rg.col, "this range is empty — its start is past its end")
            zo rg.kids[2].k =/= "none" ek st <= 0.0 ka drun mis(rg.line, rg.col, "a range's step (sal) must be bigger than 0")
            tem tnum!(pi = 1, un, ya, lo, hi, hx, st)
        ven si : shn.ken(nd.s)
        zo si >= 0 ka tem sht[si]
        drun mis(nd.line, nd.col, "there's no type called '" + nd.s + "'" + typehint(nd.s))

    olo mismatch(fr tal, to tal, nd Node) ru ser
        sil hint : ""
        zo isr(fr) ek isi(to)
            hint : " — convert with tu tal (drops the fraction)"
        zal zo tk[fr] = "list" ek tk[to] = "list"
            hint : " — a list's type must match exactly, units and ranges included, because the list is shared"
        zal zo fr = 3 ek isn(to)
            hint : " — convert with tu " + tkey[to]
        zal zo to = 3 ek fr =/= 4
            hint : " — convert with tu ser, or write \"[[value]]\""
        tem mis(nd.line, nd.col, "expected " + tkey[to] + " but found " + tkey[fr] + hint)

    olo conv!(nd Node, to tal) ru tal
        ven what : ctx
        ctx : ""
        ven t : ex!(nd, to)
        tem conv2!(t, to, nd, what)

    olo conv2!(t tal, to tal, nd Node, what ser) ru tal
        zo t = to ka tem t
        zo isn(t) ek isn(to)
            zo isr(t) ek isi(to) ka drun mismatch(t, to, nd)
            fit!(t, to, nd, nai, what)
            tem to
        drun mismatch(t, to, nd)

    olo unitmsg(ut ser, uo ser, nd Node, what ser) ru ser
        ven who : zo what = "" ka "this" zal what
        zo ut = "" ka tem mis(nd.line, nd.col, who + " needs a unit (" + ushow(uo) + "), but this number has none — write it like 5.0 " + ushow(uo))
        zo uo = "" ka tem mis(nd.line, nd.col, "expected a plain number but found " + ushow2(ut) + " — divide by 1 " + ushow(ut) + " to drop the unit")
        tem mis(nd.line, nd.col, "the units don't match: expected " + ushow2(uo) + " but found " + ushow2(ut))

    ~ the value of type t on the stack becomes type to: units are converted, and a
    ~ range is proved here or checked when the program runs. explicit is for tu.
    olo fit!(t tal, to tal, nd Node, explicit vis, what ser)
        ven ok : ik
        sil lo : il
        sil hi : ih
        ven ut : tun[t]
        ven uo : tun[to]
        zo ut =/= uo
            ven zero : ok ek lo = 0.0 ek hi = 0.0 ek ut = ""
            zo udims(ut) =/= udims(uo)
                zo na (zero ul (explicit ek ut = "")) ka drun unitmsg(ut, uo, nd, what)
            zal
                ven r : ufact(ut) / ufact(uo)
                zo r =/= 1.0
                    zo isi(t) ek isi(to)
                        zo r =/= nu.baj(r) ul r < 1.0 ka drun mis(nd.line, nd.col, "can't turn " + ushow2(ut) + " into " + ushow2(uo) + " exactly with tal — use dek")
                        em1!("INT", r tu tal)
                        em!("MULI")
                    zal
                        em1!("CONST", knum!(r))
                        em!("MULR")
                    lo : lo * r
                    hi : hi * r
        zo isr(t) ek isi(to)
            em!("TOINT")
            lo : zo lo < 0.0 ka nu.sub(lo) zal nu.baj(lo)
            hi : zo hi < 0.0 ka nu.sub(hi) zal nu.baj(hi)
        zo trg[to] ka rcheck!(to, nd, ok, lo, hi, what)

    olo rcheck!(to tal, nd Node, ok vis, lo dek, hi dek, what ser)
        ven a : tlo[to]
        ven b : thi[to]
        ven st : tst[to]
        ven who : zo what = "" ka "this value" zal what
        zo ok
            ven above : zo thx[to] ka hi >= b zal hi > b
            ven aligned : st = 0.0 ul (lo = hi ek (lo - a) % st = 0.0)
            zo na above ek lo >= a ek aligned ka tem
            ven never : (zo thx[to] ka lo >= b zal lo > b) ul hi < a ul (lo = hi ek na aligned)
            zo never
                ven how : zo lo = hi ka "it is always " + (lo tu ser) zal "it is always between " + (lo tu ser) + " and " + (hi tu ser)
                drun mis(nd.line, nd.col, who + " must be " + tkey[to] + ", but " + how)
        ven tmp : newslot!("_check")
        em1!("STORE", tmp)
        ven fails [tal] : []
        em1!("LOAD", tmp)
        em1!("CONST", knum!(a))
        em!("GE")
        fails.pon(em1!("JF", 0))
        em1!("LOAD", tmp)
        em1!("CONST", knum!(b))
        em!(zo thx[to] ka "LT" zal "LE")
        fails.pon(em1!("JF", 0))
        zo st > 0.0
            em1!("LOAD", tmp)
            em1!("CONST", knum!(a))
            em!("SUBR")
            em1!("CONST", knum!(st))
            em!("MODR")
            em1!("CONST", knum!(0.0))
            em!("EQ")
            fails.pon(em1!("JF", 0))
        ven okj : em1!("JMP", 0)
        pas j ov fails
            patch!(j)
        em1!("CONST", ktext!(who + " must be " + tkey[to] + ", but it is "))
        em1!("LOAD", tmp)
        em1!("STR", to)
        em!("CONCAT")
        em2!("FAIL", ktext!("RangeError"), 0)
        patch!(okj)
        em1!("LOAD", tmp)

    ~ the right value, on top of the stack, is turned into the left value's unit for + - % and comparisons
    olo addunit!(lt tal, rt tal, lz vis, rz vis, nd Node, ints vis, what ser) ru dek
        ven a : tun[lt]
        ven b : tun[rt]
        aun : a
        zo a = b ka tem 1.0
        zo udims(a) = udims(b)
            ven r : ufact(b) / ufact(a)
            zo ints
                zo r =/= nu.baj(r) ul r < 1.0 ka drun mis(nd.line, nd.col, "'" + what + "' on tal would turn " + ushow2(b) + " into " + ushow2(a) + ", which isn't exact — use dek")
                em1!("INT", r tu tal)
                em!("MULI")
            zal
                em1!("CONST", knum!(r))
                em!("MULR")
            tem r
        zo rz ka tem 1.0
        zo lz
            aun : b
            tem 1.0
        drun mis(nd.line, nd.col, "'" + what + "' can't combine " + ushow2(a) + " with " + ushow2(b))

    olo cond!(nd Node, what ser)
        ven t : ex!(nd, -1)
        zo t =/= 2 ka drun mis(nd.line, nd.col, what + " must be ya or nai, not " + tkey[t])

    olo unify!(a tal, b tal, nd Node, what ser) ru tal
        zo a = b ka tem a
        zo isn(a) ek isn(b) ek tun[a] = tun[b] ka tem withu!(isr(a) ul isr(b), tun[a])
        zo isn(a) ek isn(b) ka drun mis(nd.line, nd.col, what + " must all have the same unit: found " + ushow2(tun[a]) + " and " + ushow2(tun[b]))
        drun mis(nd.line, nd.col, what + " must all have the same type: found " + tkey[a] + " and " + tkey[b])

    olo copyif!(t tal)
        zo tk[t] = "shape" ka em1!("COPY", t)

    olo def!(t tal)
        zo isn(t)
            sil v : 0.0
            zo trg[t] ek (0.0 < tlo[t] ul 0.0 > thi[t] ul (thx[t] ek 0.0 >= thi[t]) ul (tst[t] > 0.0 ek (0.0 - tlo[t]) % tst[t] =/= 0.0)) ka v : tlo[t]
            zo v = 0.0 ul isi(t)
                em1!("INT", v tu tal)
            zal
                em1!("CONST", knum!(v))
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
        vik.pon(nai)
        vil.pon(0.0)
        vih.pon(0.0)
    olo declare!(nm ser, t tal, mu vis, track vis, l tal, c tal) ru tal
        zo vfind(nm) >= 0 ka drun mis(l, c, "'" + nm + "' already exists here — pick another name")
        zo own >= 0 ek shfn[own].kon(nm) ka drun mis(l, c, "'" + nm + "' is a field of " + shn[own] + " — pick another name")
        zo ["print", "write", "assert", "nu", "pila", "kiri", "result"].kon(nm) ka drun mis(l, c, "'" + nm + "' is built into Sprout — pick another name")
        zo uname.kon(nm) ul curuv.kon(nm) ka drun mis(l, c, "'" + nm + "' is a unit — pick another name")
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
            vik.lez()
            vil.lez()
            vih.lez()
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
            ven n0 : nuv.lar
            pas s ov nd.kids
                st!(s)
            unnarrow!(n0)
            pop!()
            tem
        zo k = "decl"
            ven tn : nd.kids[0]
            ven init : nd.kids[1]
            sil t : 0
            sil known : nai
            sil klo : 0.0
            sil khi : 0.0
            zo tn.k = "none"
                t : ex!(init, -1)
                known : ik ek nd.n = 0
                klo : il
                khi : ih
                zo t = 4 ka drun mis(init.line, init.col, "this produces nothing, so it can't be stored in '" + nd.s + "'")
                ln : nd.line
                copyif!(t)
                zo nd.n = 1 ka t : strip!(t)
            zal
                t : rtype!(tn)
                zo init.k =/= "none"
                    ctx : "'" + nd.s + "'"
                    conv!(init, t)
                    ln : nd.line
                    copyif!(t)
                zal
                    def!(t)
            ln : nd.line
            em1!("STORE", declare!(nd.s, t, nd.n = 1, ya, nd.line, nd.col))
            zo known
                vik[vn.lar - 1] : ya
                vil[vn.lar - 1] : klo
                vih[vn.lar - 1] : khi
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
            ven n0 : nuv.lar
            narrow!(nd.kids[0], ya)
            st!(nd.kids[1])
            unnarrow!(n0)
            zo nd.kids[2].k =/= "none"
                ln : nd.line
                ven je : em1!("JMP", 0)
                patch!(jf)
                narrow!(nd.kids[0], nai)
                st!(nd.kids[2])
                unnarrow!(n0)
                patch!(je)
                zo leaves(nd.kids[2]) ka narrow!(nd.kids[0], ya)
            zal
                patch!(jf)
            zo leaves(nd.kids[1]) ka narrow!(nd.kids[0], nai)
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
                ctx : "the result of " + fnm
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
        zo na isi(t) ul tun[t] =/= "" ka drun mis(nd.line, nd.col, msg + tkey[t])

    olo forloop!(nd Node)
        push!()
        lb.pon([])
        lc.pon([])
        zo nd.n >= 0
            zo nd.kids.lar > 4 ka drun mis(nd.line, nd.col, "a range loop has one name: pas i ov 0 tai 10")
            needint!(nd.kids[0], "ranges count in tal, not ")
            ven ak : ik
            ven al : il
            ven ah : ih
            ln : nd.line
            ven slo : newslot!("_start")
            em1!("STORE", slo)
            needint!(nd.kids[1], "ranges count in tal, not ")
            ven bk : ik
            ven bl : il
            ven bh : ih
            sil up : 1
            ln : nd.line
            ven send : newslot!("_end")
            em1!("STORE", send)
            zo nd.kids[2].k =/= "none"
                needint!(nd.kids[2], "ranges count in tal, not ")
                up : 0
                zo ik ek il > 0.0 ka up : 1
                zo ik ek ih < 0.0 ka up : -1
                ln : nd.line
            zal
                em1!("INT", 1)
            ven sst : newslot!("_step")
            em1!("STORE", sst)
            em1!("LOAD", sst)
            em!("STEPCHK")
            ven si : declare!(nd.s, 0, nai, nai, nd.line, nd.col)
            zo ak ek bk ek up =/= 0
                ven gap : zo nd.n = 1 ka 0.0 zal 1.0
                ven lo : zo up > 0 ka al zal bl + gap
                ven hi : zo up > 0 ka bh - gap zal ah
                zo lo <= hi
                    vik[vn.lar - 1] : ya
                    vil[vn.lar - 1] : lo
                    vih[vn.lar - 1] : hi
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
                ctx : "'" + tg.s + "'"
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
                ctx : "'" + tg.s + "'"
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
            ctx : "'" + tg.s + "'"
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
            ctx : "this list item"
            conv!(v, tel[ot2])
            ln : tg.line
            copyif!(tel[ot2])
            em!("SETI")
            tem
        drun mis(tg.line, tg.col, "only names, fields and list items can be changed")

    ~ ---- expressions: check, write the code, and give back the type
    olo ex!(nd Node, want tal) ru tal
        exid : exid + 1
        ven my : exid
        exst.pon(my)
        ven t : ex0!(nd, want)
        exst.lez()
        zo ivfor = my
            ik : ya
        zal
            ik : tiv!(t)
        tem t

    olo ex0!(nd Node, want tal) ru tal
        ven k : nd.k
        zo k = "int"
            zo nd.n > 2147483647 ka drun mis(nd.line, nd.col, "this number is too big for a tal (the largest is 2147483647)")
            ln : nd.line
            em1!("INT", nd.n tu tal)
            setiv!(nd.n, nd.n)
            zo nd.kids.lar > 0 ka tem withu!(nai, ures(nd.kids[0]))
            tem 0
        zo k = "dek"
            ln : nd.line
            em1!("CONST", knum!(nd.n))
            setiv!(nd.n, nd.n)
            zo nd.kids.lar > 0 ka tem withu!(ya, ures(nd.kids[0]))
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
                zo vik[vi] ka setiv!(vil[vi], vih[vi])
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
            ven nk : ik
            ven nl : il
            ven nh : ih
            ln : nd.line
            zo nd.s = "na"
                zo t2 =/= 2 ka drun mis(nd.line, nd.col, "na needs ya or nai, not " + tkey[t2])
                em!("NOT")
                tem 2
            zo na isn(t2) ka drun mis(nd.line, nd.col, "- needs a number, not " + tkey[t2])
            em!(zo isi(t2) ka "NEGI" zal "NEGR")
            zo nk ka setiv!(0.0 - nh, 0.0 - nl)
            tem strip!(t2)
        zo k = "tu"
            ven fr : ex!(nd.kids[0], -1)
            ven fk : ik
            ven fl : il
            ven fh : ih
            sil to : rtype!(nd.kids[1])
            ln : nd.line
            zo to = 3 ek fr =/= 4
                zo fr =/= 3 ka em1!("STR", fr)
                tem 3
            zo (isn(fr) ul fr = 3) ek isn(to)
                zo fr = 3
                    em!(zo isi(to) ka "PARSEI" zal "PARSER")
                    ik : nai
                    ven pt : zo isi(to) ka 0 zal 1
                    zo to =/= pt ka fit!(pt, to, nd, ya, "the number read from the text")
                    tem to
                zo tun[to] = "" ek tun[fr] =/= "" ka to : tnum!(isr(to), tun[fr], trg[to], tlo[to], thi[to], thx[to], tst[to])
                ik : fk
                il : fl
                ih : fh
                fit!(fr, to, nd, ya, "the converted value")
                tem to
            zo fr = to ka tem to
            drun mis(nd.line, nd.col, "can't convert " + tkey[fr] + " to " + tkey[to])
        zo k = "bin" ka tem binop!(nd)
        zo k = "cond"
            cond!(nd.kids[0], "the condition after zo")
            ln : nd.line
            ven jf : em1!("JF", 0)
            ven n0 : nuv.lar
            narrow!(nd.kids[0], ya)
            ven a : ex!(nd.kids[1], want)
            ven ak : ik
            ven al : il
            ven ah : ih
            unnarrow!(n0)
            ln : nd.line
            ven je : em1!("JMP", 0)
            patch!(jf)
            narrow!(nd.kids[0], nai)
            ven b : ex!(nd.kids[2], want)
            ven bk : ik
            ven bl : il
            ven bh : ih
            unnarrow!(n0)
            patch!(je)
            ven r : unify!(a, b, nd, "both branches of zo ... ka ... zal")
            zo ak ek bk ka setiv!(nu.mun(al, bl), nu.mak(ah, bh))
            tem r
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
        zo k = "call"
            cwant : want
            tem call!(nd)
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
            ven n0 : nuv.lar
            narrow!(nd.kids[0], op = "ek")
            ven rt : ex!(nd.kids[1], -1)
            unnarrow!(n0)
            zo lt =/= 2 ul rt =/= 2 ka drun mis(nd.line, nd.col, "'" + op + "' doesn't work on " + tkey[lt] + " and " + tkey[rt])
            patch!(j)
            tem 2
        ven lt2 : ex!(nd.kids[0], -1)
        ven lk : ik
        ven ll : il
        ven lh : ih
        ven rt2 : ex!(nd.kids[1], zo tk[lt2] = "list" ka lt2 zal -1)
        ven rk : ik
        sil rl : il
        sil rh : ih
        ven lz : lk ek ll = 0.0 ek lh = 0.0 ek isn(lt2) ek tun[lt2] = ""
        ven rz : rk ek rl = 0.0 ek rh = 0.0 ek isn(rt2) ek tun[rt2] = ""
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
            zo na isn(lt2) ul na isn(rt2)
                zo op = "+" ek tk[lt2] = "list" ka drun mis(nd.line, nd.col, "to add to a list, call .pon(x)")
                drun bad
            ven m : zo isi(lt2) ek isi(rt2) ka "I" zal "R"
            ven base : mor op
                "+" : "ADD"
                "-" : "SUB"
                "*" : "MUL"
                "/" : "DIV"
                zal : "MOD"
            sil un : ""
            zo op = "*" ul op = "/"
                em!(base + m)
                un : usimp!(umul(tun[lt2], tun[rt2], zo op = "*" ka 1 zal -1))
                ven f : umf
                zo f =/= 1.0
                    zo m = "I"
                        zo f =/= nu.baj(f) ul f < 1.0 ka drun mis(nd.line, nd.col, "this tal arithmetic mixes units of the same kind (" + ushow(tun[lt2]) + ", " + ushow(tun[rt2]) + "), which isn't exact — use dek")
                        em1!("INT", f tu tal)
                        em!("MULI")
                    zal
                        em1!("CONST", knum!(f))
                        em!("MULR")
                zo lk ek rk
                    zo op = "*"
                        ven a1 : ll * rl
                        ven a2 : ll * rh
                        ven a3 : lh * rl
                        ven a4 : lh * rh
                        setiv!(nu.mun(nu.mun(a1, a2), nu.mun(a3, a4)) * f, nu.mak(nu.mak(a1, a2), nu.mak(a3, a4)) * f)
                    zal zo rl > 0.0 ul rh < 0.0
                        sil d1 : ll / rl
                        sil d2 : ll / rh
                        sil d3 : lh / rl
                        sil d4 : lh / rh
                        zo m = "I"
                            d1 : trunc(d1)
                            d2 : trunc(d2)
                            d3 : trunc(d3)
                            d4 : trunc(d4)
                        setiv!(nu.mun(nu.mun(d1, d2), nu.mun(d3, d4)) * f, nu.mak(nu.mak(d1, d2), nu.mak(d3, d4)) * f)
            zal
                ven r : addunit!(lt2, rt2, lz, rz, nd, m = "I", op)
                un : aun
                em!(base + m)
                rl : rl * r
                rh : rh * r
                zo lk ek rk
                    zo op = "+" ka setiv!(ll + rl, lh + rh)
                    zo op = "-" ka setiv!(ll - rh, lh - rl)
                    zo op = "%" ek m = "I" ek rl > 0.0
                        zo ll >= 0.0 ka setiv!(0.0, nu.mun(lh, rh - 1.0)) zal setiv!(1.0 - rh, rh - 1.0)
            tem withu!(m = "R", un)
        zo op = "<" ul op = ">" ul op = "<=" ul op = ">="
            zo na ((isn(lt2) ek isn(rt2)) ul (lt2 = 3 ek rt2 = 3)) ka drun bad
            zo isn(lt2) ka addunit!(lt2, rt2, lz, rz, nd, isi(lt2) ek isi(rt2), op)
            ven cop : mor op
                "<" : "LT"
                ">" : "GT"
                "<=" : "LE"
                zal : "GE"
            em!(cop)
            tem 2
        zo op = "=" ul op = "=/="
            zo (isn(lt2) ek isn(rt2)) ul (lt2 = 2 ek rt2 = 2) ul (lt2 = 3 ek rt2 = 3)
                zo isn(lt2) ka addunit!(lt2, rt2, lz, rz, nd, isi(lt2) ek isi(rt2), op)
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
            setiv!(0.0, 2147483647.0)
            tem 0
        zo tsh[ot] >= 0
            ven ft : fieldtype(tsh[ot], nd.s, nd)
            em1!("GETF", shfn[tsh[ot]].ken(nd.s))
            tem ft
        sil hint : ""
        zo ["length", "size", "count", "len", "Length", "Count"].kon(nd.s) ka hint : " — Sprout's word for size is .lar"
        drun mis(nd.line, nd.col, tkey[ot] + " has no '" + nd.s + "'" + hint)

    ~ checks and writes the values of a call, and gives back the result type,
    ~ with the function's own unit names worked out from the values
    olo callargs!(nd Node, fi tal, label ser) ru tal
        ven args : nd.kids[1 tai nd.kids.lar]
        ven need : fpt[fi].lar
        zo args.lar =/= need ka drun mis(nd.line, nd.col, label + " takes " + (need tu ser) + " value" + (zo need = 1 ka "" zal "s") + " but was given " + (args.lar tu ser))
        ven uv : fuv[fi]
        ven sn [ser] : []
        ven sv [ser] : []
        pas i, a ov args
            ven pt : fpt[fi][i]
            ven what : "'" + fpn[fi][i] + "' in " + label + "(...)"
            zo uv.lar > 0 ek tvars(pt, uv)
                ven t : ex!(a, -1)
                ven zero : ik ek il = 0.0 ek ih = 0.0 ek isn(t) ek tun[t] = ""
                zo na zero
                    solve!(pt, t, uv, sn, sv, a)
                    conv2!(t, subst!(pt, sn, sv), a, what)
            zal
                ctx : what
                conv!(a, pt)
            ln : nd.line
            copyif!(pt)
        ven r : fret[fi]
        zo uv.lar = 0 ka tem r
        pas v ov uv
            zo tvars(r, [v]) ek na sn.kon(v) ka drun mis(nd.line, nd.col, "can't tell which unit " + v + " is in this call to " + label + " — every value it came from was 0")
        tem subst!(r, sn, sv)

    olo tvars(t tal, uv [ser]) ru vis
        zo tk[t] = "list" ka tem tvars(tel[t], uv)
        zo na isn(t) ka tem nai
        pas p ov upart(tun[t])
            zo uv.kon(uname1(p)) ka tem ya
        tem nai

    olo solve!(pt tal, at tal, uv [ser], sn [ser], sv [ser], nd Node)
        zo tk[pt] = "list"
            zo tk[at] = "list" ka solve!(tel[pt], tel[at], uv, sn, sv, nd)
            tem
        zo na isn(pt) ul na isn(at) ka tem
        sil known : ""
        sil vname : ""
        sil vexp : 0
        pas p ov upart(tun[pt])
            ven n : uname1(p)
            ven e : upow1(p)
            ven si : sn.ken(n)
            zo si >= 0
                known : umul(known, sv[si], e)
            zal zo uv.kon(n)
                zo vname =/= "" ka drun mis(nd.line, nd.col, "can't work out both " + vname + " and " + n + " from one value — give " + n + " a parameter of its own, earlier")
                vname : n
                vexp : e
            zal
                known : umul(known, n + "^1", e)
        zo vname = "" ka tem
        ven sol : uroot(umul(tun[at], known, -1), vexp)
        zo sol = "?" ka drun mis(nd.line, nd.col, "this is " + ushow2(tun[at]) + ", which can't be " + ushow(tun[pt]) + " for any unit " + vname)
        sn.pon(vname)
        sv.pon(sol)

    olo subst!(t tal, sn [ser], sv [ser]) ru tal
        zo tk[t] = "list" ka tem tlist!(subst!(tel[t], sn, sv))
        zo na isn(t) ka tem t
        sil u : ""
        pas p ov upart(tun[t])
            ven i : sn.ken(uname1(p))
            zo i >= 0
                u : umul(u, sv[i], upow1(p))
            zal
                u : umul(u, p, 1)
        tem tnum!(isr(t), u, trg[t], tlo[t], thi[t], thx[t], tst[t])

    olo bcall!(nd Node, label ser, bname ser, ts [tal], rtt tal, elem tal, copyat tal) ru tal
        ven args : nd.kids[1 tai nd.kids.lar]
        zo args.lar =/= ts.lar ka drun mis(nd.line, nd.col, label + " takes " + (ts.lar tu ser) + " value" + (zo ts.lar = 1 ka "" zal "s") + " but was given " + (args.lar tu ser))
        pas i, a ov args
            ctx : "the value given to ." + label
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
        ven w : cwant
        zo cal.k = "name" ek vfind(cal.s) < 0
            zo cal.s = "pila"
                zo args.lar =/= 2 ka drun mis(nd.line, nd.col, "pila takes a count and a value: pila(10, 0)")
                conv!(args[0], 0)
                zo w >= 0 ek tk[w] = "list"
                    ctx : "the value given to pila"
                    conv!(args[1], tel[w])
                    ln : nd.line
                    em1!("FILL", tel[w])
                    tem w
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
                    ven r1 : callargs!(nd, mi2, cal.s)
                    ln : nd.line
                    em2!("CALL", fseed[mi2], args.lar + 1)
                    tem r1
                zo mfind(own, cal.s + "!") >= 0 ka drun mis(cal.line, cal.col, "'" + cal.s + "!' changes the shape, so its name needs the !: " + cal.s + "!(...)")
            ven f : ffind(cal.s)
            zo f < 0 ka drun mis(cal.line, cal.col, "there's no function called '" + cal.s + "'")
            ven r2 : callargs!(nd, f, cal.s)
            ln : nd.line
            em2!("CALL", fseed[f], args.lar)
            tem r2
        zo cal.k =/= "mem" ka drun mis(nd.line, nd.col, "this can't be called")
        ven on : cal.kids[0]
        ven nm : cal.s
        zo on.k = "name" ek on.s = "nu" ek vfind("nu") < 0
            ven m : mathfn(nm)
            zo m = "" ka drun mis(cal.line, cal.col, "nu has no function '" + nm + "'")
            ven need : zo m = "max" ul m = "min" ul m = "pow" ka 2 zal 1
            zo args.lar =/= need ka drun mis(nd.line, nd.col, "nu." + nm + " takes " + (need tu ser) + " value" + (zo need = 1 ka "" zal "s"))
            ven ts [tal] : []
            ven zs [vis] : []
            pas a ov args
                ven t : ex!(a, -1)
                zo na isn(t) ka drun mis(a.line, a.col, "nu." + nm + " needs a number, not " + tkey[t])
                zs.pon(ik ek il = 0.0 ek ih = 0.0 ek tun[t] = "")
                ts.pon(t)
                zo ts.lar = 2 ek (m = "max" ul m = "min") ka addunit!(ts[0], ts[1], zs[0], zs[1], nd, isi(ts[0]) ek isi(ts[1]), "nu." + nm)
            ven u0 : tun[ts[0]]
            sil rtt : withu!(ya, u0)
            sil bname : "math." + m
            zo m = "abs"
                rtt : strip!(ts[0])
                bname : bname + (zo isi(ts[0]) ka "i" zal "r")
            zo m = "max" ul m = "min"
                ven both : isi(ts[0]) ek isi(ts[1])
                rtt : withu!(na both, aun)
                bname : bname + (zo both ka "i" zal "r")
            zo m = "sqrt"
                ven root : uroot(u0, 2)
                zo root = "?" ka drun mis(nd.line, nd.col, "the square root of " + ushow2(u0) + " has no unit — its powers must be even")
                rtt : withu!(ya, root)
            zo m = "pow"
                zo tun[ts[1]] =/= "" ka drun mis(args[1].line, args[1].col, "a power can't have a unit")
                zo u0 =/= ""
                    sil pn : args[1]
                    sil sign : 1
                    zo pn.k = "un" ek pn.s = "-"
                        pn : pn.kids[0]
                        sign : -1
                    zo pn.k =/= "int" ka drun mis(args[1].line, args[1].col, "a number with a unit can only be raised to a whole number written out, like nu.pot(x, 2)")
                    rtt : withu!(ya, upow(u0, sign * (pn.n tu tal)))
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
                ven r3 : callargs!(nd, mi3, nm)
                ln : nd.line
                em2!("CALL", fseed[mi3], args.lar + 1)
                tem r3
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
            ven loose : strip!(el)
            zo lm = "has" ka tem bcall!(nd, nm, "l.has", [loose], 2, el, -1)
            zo lm = "find" ka tem bcall!(nd, nm, "l.find", [loose], 0, el, -1)
            zo lm = "join" ka tem bcall!(nd, nm, "l.join", [3], 3, el, -1)
            zo lm = "add" ka tem bcall!(nd, nm, "l.add", [el], 4, el, 0)
            zo lm = "insert" ka tem bcall!(nd, nm, "l.insert", [0, el], 4, el, 1)
            zo lm = "remove" ka tem bcall!(nd, nm, "l.remove", [0], 4, el, -1)
            zo lm = "pop" ka tem bcall!(nd, nm, "l.pop", [], el, el, -1)
            zo lm = "clear" ka tem bcall!(nd, nm, "l.clear", [], 4, el, -1)
            zo lm = "reversed" ka tem bcall!(nd, nm, "l.reversed", [], ot, el, -1)
            zo lm = "sorted"
                zo na (isn(el) ul el = 3) ka drun mis(cal.line, cal.col, "." + nm + "() works on lists of tal, dek or ser, not " + tkey[ot])
                tem bcall!(nd, nm, "l.sorted", [], ot, el, -1)
            zo na isn(el) ka drun mis(cal.line, cal.col, "." + nm + "() works on lists of tal or dek, not " + tkey[ot])
            zo lm = "sum" ka tem bcall!(nd, nm, zo isi(el) ka "l.sumi" zal "l.sumr", [], loose, el, -1)
            tem bcall!(nd, nm, "l." + lm, [], el, el, -1)
        sil hint : ""
        zo knownhint(nm) =/= "" ka hint : " — Sprout's word for that is ." + knownhint(nm) + "(...)"
        drun mis(cal.line, cal.col, tkey[ot] + " has no function '" + nm + "'" + hint)

    olo listlit!(nd Node, want tal) ru tal
        zo want >= 0 ek tk[want] = "list"
            pas it ov nd.kids
                ctx : "a list item"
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
                el : unify!(el, t, it, "list items")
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
            ctx : "'" + ini.s + "' in " + nd.s + "(...)"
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
        tem (isn(stt) ek isnum(lk)) ul lk = stt

    ~ a case's number, in the unit of the value being chosen on
    olo patval(lit Node, stt tal) ru dek
        sil u : ""
        zo lit.kids.lar > 0 ka u : ures(lit.kids[0])
        ven want : tun[stt]
        zo u = want ka tem lit.n
        zo lit.n = 0.0 ek u = "" ka tem 0.0
        zo udims(u) =/= udims(want) ka drun unitmsg(u, want, lit, "this case")
        tem lit.n * ufact(u) / ufact(want)

    olo emitlit!(lit Node, stt tal)
        zo isn(stt) ek (lit.kids.lar > 0 ul tun[stt] =/= "")
            em1!("CONST", knum!(patval(lit, stt)))
        zal zo lit.k = "int"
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
        zo na (isn(stt) ul stt = 2 ul stt = 3) ka drun mis(sub.line, sub.col, "mor works on tal, dek, ser or vis, not " + tkey[stt])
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
                    zo na isn(stt) ka drun mis(pt.line, pt.col, "ranges only match numbers")
                    zo na patok(lo, stt) ul na patok(hi, stt) ka drun mis(pt.line, pt.col, "range ends must be numbers")
                    zo patval(hi, stt) < patval(lo, stt) ka drun mis(pt.line, pt.col, "this range is empty — its start is bigger than its end")
                zal
                    zo na patok(lo, stt) ka drun mis(pt.line, pt.col, "this case is " + tkey[litkind(lo)] + ", but the value being chosen on is " + tkey[stt])
                    zo isn(stt) ka patval(lo, stt)
                    seen.pon(litstr(lo))
            zo ai = narms - 1 ul arm.n = 1
                ven at : ex!(arm.kids[0], want)
                rt : zo rt < 0 ka at zal unify!(rt, at, arm.kids[0], "the results of a mor")
            zal
                ven tobody [tal] : []
                ln : nd.line
                pas pt ov arm.kids[1 tai arm.kids.lar]
                    em1!("LOAD", ms)
                    emitlit!(pt.kids[0], stt)
                    zo pt.n >= 0
                        em!("GE")
                        ven skip : em1!("JF", 0)
                        em1!("LOAD", ms)
                        emitlit!(pt.kids[1], stt)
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
                rt : zo rt < 0 ka at2 zal unify!(rt, at2, arm.kids[0], "the results of a mor")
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
        ven uvs [ser] : []
        pas v ov it.kids[5].kids
            zo uname.kon(v.s) ka drun mis(v.line, v.col, "'" + v.s + "' is already a unit — pick another name")
            uvs.pon(v.s)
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
        fuv.pon(uvs)
        pas v ov uvs
            sil used : nai
            pas pt ov pts
                zo tvars(pt, [v]) ka used : ya
            zo na used ka drun mis(it.line, it.col, "the unit name " + v + " must appear in a parameter's type, so each call can tell which unit it is")

    olo reg!(items [Node])
        pas it ov items
            zo it.k = "mira"
                zo uname.kon(it.s) ka drun mis(it.line, it.col, "there's already a unit called '" + it.s + "'")
                ven df : it.kids[0]
                zo df.k = "none"
                    uname.pon(it.s)
                    ubase.pon(it.s + "^1")
                    ufac.pon(1.0)
                    uder.pon(nai)
                zal
                    pas f ov df.kids
                        zo na uname.kon(f.s) ka drun mis(f.line, f.col, "'" + f.s + "' must be declared before " + it.s + " can be made from it")
                    ven c : ures(df)
                    ven d : udims(c)
                    ven fc : df.n * ufact(c)
                    uname.pon(it.s)
                    ubase.pon(d)
                    ufac.pon(fc)
                    uder.pon(ya)
        pas it ov items
            zo it.k = "kel"
                zo uname.kon(it.s) ka drun mis(it.line, it.col, "'" + it.s + "' is already a unit")
                zo shn.kon(it.s) ka drun mis(it.line, it.col, "there's already a kel called '" + it.s + "'")
                shn.pon(it.s)
                sht.pon(tnew!("shape", -1, shn.lar - 1, it.s, "", "", nai, 0.0, 0.0, nai, 0.0))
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
                zo uname.kon(it.s) ka drun mis(it.line, it.col, "'" + it.s + "' is already a unit")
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
        vik : []
        vil : []
        vih : []
        nuv : []
        nuk : []
        nul : []
        nuh : []
        curuv : []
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
                ctx : "the default of '" + shfn[si][fi] + "'"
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
        curuv : fuv[fi]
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
            narrow!(cn.kids[0], ya)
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
            zo it.k =/= "kel" ek it.k =/= "olo" ek it.k =/= "mira" ka st!(it)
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
            zal zo (k = "int" ul k = "real") ek tun[i] =/= "" ek realunit(tun[i])
                ts.pon("{\"k\":" + jq(k) + ",\"unit\":" + jq(ushow(tun[i])) + "}")
            zal
                ts.pon("{\"k\":" + jq(k) + "}")
        ven fns [ser] : []
        pas i, nm ov oname
            fns.pon("{\"name\":" + jq(nm) + ",\"short\":" + jq(oshort[i]) + ",\"kind\":" + jq(okind[i]) + ",\"params\":" + (oparams[i] tu ser) + ",\"slots\":" + (oslots[i] tu ser) + ",\"code\":[[" + ocode[i].jun(",") + "]],\"lines\":[[" + olines[i].jun(",") + "]],\"names\":[[" + jqs(onames[i]) + "]]}")
        tem "{\"magic\":\"sprout-seed\",\"version\":1,\"types\":[[" + ts.jun(",") + "]],\"consts\":[[" + cv.jun(",") + "]],\"fns\":[[" + fns.jun(",") + "]]}"

~ ---------------------------------------------------------------- run

ven source : kiri()
ven tokens : lexi(source, 1, 1, nai)
sil parser : Par(toks: tokens, src: source, shapes: shapesof(tokens), units: unitsof(tokens))
ven program : parser.program!()
sil gen : Gen(src: source)
gen.build!(program)
kana gen.json()
