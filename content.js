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
 ["nu.lun · ekp · sen · kos · tan · ata · ata2", "ln · e^x · sin · cos · tan · atan · atan of y/x by quadrant", "nu.ata2(1.0, -1.0)"]
];
