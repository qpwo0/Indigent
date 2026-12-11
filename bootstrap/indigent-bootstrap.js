// Indigent — a small, statically typed, memory-safe language with its own bytecode and VM.
//
// Layout by indentation; a line is a statement; comments start with --.
//   x = 5            a fixed value          ~x = 0     a value that can change
//   shape Vec        a value type with fields and methods; scale!(...) marks a changing method
//   fn f(a: int) -> int   with  needs <cond>  (checked on entry)  and  gives <cond on result>  (on exit)
//   for i in 0..<10 by 2,  repeat n,  match x  ->  cases with ranges and a required else
//   say / write / check / fail,   and / or / not,   value as type
//
// Pipeline: lexer (with INDENT/DEDENT) -> parser -> type checker -> seed compiler -> Indigent VM.
// A seed is Indigent's bytecode: a type table, a constant pool and flat code per function. The VM
// is a stack machine with its own call stack; it checks list bounds, int overflow, division by
// zero, needs/gives contracts and call depth, and reports errors with the chain of calls.
//
// Node CLI:
//   node indigent.js run   program.ind|program.seed   compile (if needed) and run on the VM
//   node indigent.js build program.ind [-o out.seed]  save the compiled seed
//   node indigent.js dis   program.ind|program.seed   show the bytecode
//   node indigent.js check program.ind                type-check only
(function (root) {
  "use strict";

  // ===================================================================== errors
  class CompileError extends Error {
    constructor(msg, line, col) { super(msg); this.line = line; this.col = col; }
  }
  class RuntimeError extends Error {
    constructor(kind, msg, line) { super(msg); this.kind = kind; this.line = line; }
  }

  // ===================================================================== lexer
  // Indigent's words. Every keyword is invented for Indigent:
  //   ven fixed value · sil changeable value · olo function · ru result type · tem give back
  //   nis needs · tov promises · ula the result · zo when · ka then · zal otherwise
  //   lum while · pas ... ov for each · ta through · tai up to · sal step · tiru repeat
  //   kes stop · vel skip · mor choose · kel shape · mi this shape · kan say · kana write
  //   vok check · drun stop with a message · tu convert · ek and · ul or · na not · ya/nai yes/no
  //   tal whole number · dek decimal number · vis yes-or-no · ser text
  const KEYWORDS = new Set(["ven", "sil", "olo", "ru", "tem", "nis", "tov", "ula", "zo", "ka", "zal", "lum",
    "pas", "ov", "ta", "tai", "sal", "tiru", "kes", "vel", "mor", "kel", "mi", "kan", "kana", "vok", "drun",
    "tu", "ek", "ul", "na", "ya", "nai", "tal", "dek", "vis", "ser"]);
  const TYPE_KW = new Set(["tal", "dek", "vis", "ser"]);
  const OPS = ["=/=", "<=", ">=", "=", "<", ">", "+", "-", "*", "/", "%", "(", ")", "[", "]", ",", ".", ":"];
  const FOREIGN = [
    ["==", "compare with a single ="], ["!=", "write =/= for 'is not'"], ["->", "the result type follows ru: olo f(x tal) ru tal"],
    ["..", "ranges are written 1 ta 10 (through) or 0 tai 10 (up to)"], ["//", "notes start with ~"], ["#", "notes start with ~"],
    ["&&", "write ek"], ["||", "write ul"], ["+=", "write x : x + 1"], ["-=", "write x : x - 1"], ["*=", "write x : x * 2"],
    ["{", "Indigent uses indentation, not braces"], ["}", "Indigent uses indentation, not braces"],
    [";", "a line ends a statement — remove the ;"], ["!", "write na for 'not'"], ["?", "write zo c ka a zal b"],
    ["$", "text fills in [values] by itself"], ["'", "text goes in double quotes"], ["&", "write ek"], ["|", "write ul"]
  ];

  function lex(src, line0, col0, inline) {
    const toks = [];
    let i = 0, line = line0 || 1, col = col0 || 1, depth = 0, lineStart = !inline;
    const indents = [0];
    const adv = n => { for (let k = 0; k < n; k++) { if (src[i] === "\n") { line++; col = 1; } else col++; i++; } };
    const last = () => (toks.length ? toks[toks.length - 1].type : "NEWLINE");
    const layout = type => toks.push({ type, value: null, line, col, ecol: col, start: i, end: i });
    while (i < src.length) {
      if (lineStart) {
        let j = i, n = 0;
        while (j < src.length && (src[j] === " " || src[j] === "\t" || src[j] === "\r")) {
          if (src[j] === "\t") throw new CompileError("indent with spaces, not tabs", line, j - i + 1);
          if (src[j] === " ") n++;
          j++;
        }
        if (j >= src.length) { adv(j - i); break; }
        if (src[j] === "\n" || src[j] === "~") {
          while (i < src.length && src[i] !== "\n") adv(1);
          if (i < src.length) adv(1);
          continue;
        }
        adv(j - i);
        lineStart = false;
        const topI = indents[indents.length - 1];
        if (n > topI) { indents.push(n); layout("INDENT"); }
        else if (n < topI) {
          while (n < indents[indents.length - 1]) { indents.pop(); layout("DEDENT"); }
          if (indents[indents.length - 1] !== n) throw new CompileError("this line's indentation doesn't line up with any block above it", line, col);
        }
        continue;
      }
      const c = src[i];
      if (c === "\n") {
        if (depth > 0 || inline) { adv(1); continue; }
        if (last() !== "NEWLINE") layout("NEWLINE");
        adv(1);
        lineStart = true;
        continue;
      }
      if (c === " " || c === "\r") { adv(1); continue; }
      if (c === "\t") throw new CompileError("use spaces, not tabs", line, col);
      if (c === "~") { while (i < src.length && src[i] !== "\n") adv(1); continue; }
      const L = line, C = col, start = i;
      const push = (type, value) => toks.push({ type, value, line: L, col: C, ecol: C + (i - start), start, end: i });
      if (c >= "0" && c <= "9") {
        let j = i, dbl = false;
        while (j < src.length && src[j] >= "0" && src[j] <= "9") j++;
        if (src[j] === "." && src[j + 1] >= "0" && src[j + 1] <= "9") { dbl = true; j++; while (j < src.length && src[j] >= "0" && src[j] <= "9") j++; }
        if (/[A-Za-z_]/.test(src[j] || "")) throw new CompileError(`'${src.slice(i, j + 1)}' isn't a number`, L, C);
        const txt = src.slice(i, j);
        adv(j - i);
        push(dbl ? "real" : "int", Number(txt));
        continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        let j = i;
        while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
        let w = src.slice(i, j);
        if (src[j] === "!" && !KEYWORDS.has(w)) { w += "!"; j++; }
        adv(j - i);
        push(KEYWORDS.has(w) ? "kw" : "ident", w);
        continue;
      }
      if (c === '"') {
        adv(1);
        const parts = [];
        let buf = "";
        for (;;) {
          if (i >= src.length || src[i] === "\n") throw new CompileError("this text is never closed — add a \" before the end of the line", L, C);
          const ch = src[i];
          if (ch === '"') { adv(1); break; }
          if (ch === "\\") {
            const e = src[i + 1];
            const m = { n: "\n", t: "\t", r: "\r", '"': '"', "\\": "\\" };
            if (!(e in m)) throw new CompileError(`unknown escape \\${e || ""} — use \\n, \\t, \\", \\\\, or [[ ]] for brackets`, line, col);
            buf += m[e]; adv(2); continue;
          }
          if (ch === "[") {
            if (src[i + 1] === "[") { buf += "["; adv(2); continue; }
            let d = 1, j = i + 1;
            while (j < src.length && d > 0) {
              const x = src[j];
              if (x === "\n") break;
              if (x === '"') { j++; while (j < src.length && src[j] !== '"' && src[j] !== "\n") { if (src[j] === "\\") j++; j++; } }
              else if (x === "[") d++;
              else if (x === "]") d--;
              if (d > 0) j++;
            }
            if (d > 0) throw new CompileError("a [ in this text is never closed with ] (write [[ for a real bracket)", line, col);
            if (buf) parts.push(buf);
            buf = "";
            parts.push({ code: src.slice(i + 1, j), line, col: col + 1 });
            adv(j + 1 - i); continue;
          }
          if (ch === "]") {
            if (src[i + 1] === "]") { buf += "]"; adv(2); continue; }
            throw new CompileError("a lone ] in text must be written ]]", line, col);
          }
          buf += ch; adv(1);
        }
        if (!parts.length) push("text", buf);
        else { if (buf) parts.push(buf); push("interp", parts); }
        continue;
      }
      const op = OPS.find(o => src.startsWith(o, i));
      const foreign = FOREIGN.find(f => src.startsWith(f[0], i));
      if (foreign && !(op && op.length >= foreign[0].length)) throw new CompileError(`'${foreign[0]}' isn't Indigent — ${foreign[1]}`, L, C);
      if (op) {
        adv(op.length);
        if (op === "(" || op === "[") depth++;
        if ((op === ")" || op === "]") && depth > 0) depth--;
        push("op", op);
        continue;
      }
      throw new CompileError(`unexpected character '${c}'`, L, C);
    }
    if (!inline) {
      if (last() !== "NEWLINE") layout("NEWLINE");
      while (indents.length > 1) { indents.pop(); layout("DEDENT"); }
    }
    toks.push({ type: "eof", value: null, line, col, ecol: col, start: i, end: i });
    return toks;
  }

  // ===================================================================== parser
  const PREC = { ul: 1, ek: 2, "=": 4, "=/=": 4, "<": 4, ">": 4, "<=": 4, ">=": 4, "+": 5, "-": 5, "*": 6, "/": 6, "%": 6 };
  const BINOP = { ul: "||", ek: "&&", "=": "==", "=/=": "!=" };
  const VT = { int: "int", real: "double", text: "string", bool: "bool" };

  function describe(t) {
    if (t.type === "eof") return "the end of the program";
    if (t.type === "NEWLINE") return "the end of the line";
    if (t.type === "INDENT") return "an indented line";
    if (t.type === "DEDENT") return "the end of the block";
    if (t.type === "text" || t.type === "interp") return "a text value";
    if (t.type === "int" || t.type === "real") return `the number ${t.value}`;
    return `'${t.value}'`;
  }

  class Parser {
    constructor(toks, src, shapes) {
      this.t = toks; this.p = 0; this.src = src; this.hidden = 0;
      this.shapes = shapes || new Set();
      if (!shapes) for (let k = 0; k + 1 < toks.length; k++)
        if (toks[k].type === "kw" && toks[k].value === "kel" && toks[k + 1].type === "ident") this.shapes.add(toks[k + 1].value);
    }
    peek(o) { return this.t[Math.min(this.p + (o || 0), this.t.length - 1)]; }
    next() { return this.t[this.p++]; }
    is(type, v, o) { const t = this.peek(o); return t.type === type && (v === undefined || t.value === v); }
    op(v, o) { return this.is("op", v, o); }
    kw(v, o) { return this.is("kw", v, o); }
    pos(t) { return { line: t.line, col: t.col }; }
    fail(msg, t) { t = t || this.peek(); throw new CompileError(msg, t.line, t.col); }
    expect(type, v, what) {
      if (this.is(type, v)) return this.next();
      this.fail(`expected ${what || `'${v}'`} but found ${describe(this.peek())}`);
    }
    endStmt() {
      if (this.is("NEWLINE")) { this.next(); return; }
      if (this.is("eof") || this.is("DEDENT")) return;
      const prev = this.t[this.p - 1];
      if (prev && prev.type === "DEDENT") return;
      this.fail(`expected the end of the line but found ${describe(this.peek())}`);
    }
    hiddenName(base) { return `_${base}${++this.hidden}`; }

    type() {
      const t = this.peek();
      if (this.op("[")) {
        this.next();
        const of = this.type();
        this.expect("op", "]", "']' to close the list type");
        return { name: "[]", of, line: t.line, col: t.col };
      }
      this.next();
      if ((t.type === "kw" && TYPE_KW.has(t.value)) || t.type === "ident") return { name: t.value, line: t.line, col: t.col };
      this.fail(`expected a type (tal, dek, vis, ser, [type] or a kel name) but found ${describe(t)}`, t);
    }

    program() {
      const items = [];
      while (this.is("NEWLINE")) this.next();
      while (!this.is("eof")) {
        if (this.is("INDENT")) this.fail("this line is indented, but nothing above it opens a block");
        if (this.kw("kel")) items.push(this.shapeDecl());
        else if (this.kw("olo")) items.push(this.fnDecl());
        else items.push(this.statement());
      }
      return items;
    }

    block(what) {
      if (!this.is("NEWLINE")) this.fail(`expected the end of the line after ${what} — its block goes on the indented lines below`);
      this.next();
      if (!this.is("INDENT")) this.fail(`${what} needs an indented block on the next line`);
      const open = this.next();
      const body = [];
      while (!this.is("DEDENT") && !this.is("eof")) body.push(this.statement());
      if (this.is("DEDENT")) this.next();
      return { k: "Block", body, line: open.line, col: open.col };
    }

    shapeDecl() {
      this.next();
      const name = this.expect("ident", undefined, "a kel name");
      if (!/^[A-Z]/.test(name.value)) this.fail("kel names start with a capital letter, like Punto", name);
      if (!this.is("NEWLINE")) this.fail("a kel's fields go on the indented lines below its name");
      this.next();
      if (!this.is("INDENT")) this.fail(`kel ${name.value} needs at least one field on an indented line`);
      this.next();
      const fields = [], methods = [];
      while (!this.is("DEDENT") && !this.is("eof")) {
        if (this.kw("olo")) { methods.push(this.fnDecl()); continue; }
        const f = this.expect("ident", undefined, "a field (name type) or a function (olo ...)");
        const ty = this.type();
        let def = null;
        if (this.op(":")) { this.next(); def = this.expr(); }
        fields.push({ type: ty, name: f.value, def, line: f.line, col: f.col });
        this.endStmt();
      }
      if (this.is("DEDENT")) this.next();
      return { k: "Struct", name: name.value, fields, methods, line: name.line, col: name.col };
    }

    fnDecl() {
      this.next();
      const name = this.expect("ident", undefined, "a function name");
      this.expect("op", "(", "'(' after the function name");
      const params = [];
      while (!this.op(")")) {
        const m = this.kw("sil") ? (this.next(), true) : false;
        const pn = this.expect("ident", undefined, "a parameter name");
        if (this.op(":")) this.fail(`write the type right after the name, with no colon: ${pn.value} tal`);
        params.push({ type: this.type(), name: pn.value, mut: m, line: pn.line, col: pn.col });
        if (!this.op(")")) this.expect("op", ",", "',' or ')'");
      }
      this.next();
      let ret = null;
      if (this.kw("ru")) { this.next(); ret = this.type(); }
      const req = [], gives = [];
      let body;
      if (this.op(":")) {
        const eq = this.next();
        const e = this.expr();
        this.endStmt();
        body = { k: "Block", body: [{ k: "Return", value: e, line: eq.line, col: eq.col }], line: eq.line, col: eq.col };
      } else {
        if (!this.is("NEWLINE")) this.fail("expected ': value' or a body on the indented lines below");
        this.next();
        if (!this.is("INDENT")) this.fail(`olo ${name.value} needs a body on the indented lines below`);
        const open = this.next();
        while (this.kw("nis") || this.kw("tov")) {
          const which = this.next().value === "nis" ? req : gives;
          for (;;) {
            const a = this.peek();
            const cond = this.expr();
            const b = this.t[this.p - 1];
            which.push({ cond, text: this.src.slice(a.start, b.end), line: a.line, col: a.col });
            if (!this.op(",")) break;
            this.next();
          }
          this.endStmt();
        }
        const stmts = [];
        while (!this.is("DEDENT") && !this.is("eof")) {
          if (this.kw("nis") || this.kw("tov")) this.fail("nis and tov go first, right under the olo line");
          stmts.push(this.statement());
        }
        if (this.is("DEDENT")) this.next();
        body = { k: "Block", body: stmts, line: open.line, col: open.col };
      }
      return { k: "Func", ret, name: name.value, params, req, gives, body, line: name.line, col: name.col };
    }

    statement() {
      const t = this.peek();
      if (this.is("INDENT")) this.fail("this line is indented more than the one above, but nothing there opens a block");
      if (this.kw("zo")) return this.ifStmt(true);
      if (this.kw("lum")) { this.next(); const cond = this.expr(); return { k: "While", cond, body: this.block("lum"), ...this.pos(t) }; }
      if (this.kw("pas")) return this.forStmt();
      if (this.kw("tiru")) {
        this.next();
        const n = this.expr();
        return { k: "For", names: [this.hiddenName("tiru")], iter: null, range: { lo: { k: "Int", v: 0, ...this.pos(t) }, hi: n, incl: false, step: null }, body: this.block("tiru"), ...this.pos(t) };
      }
      if (this.kw("mor")) return this.matchStmt();
      if (this.kw("olo") || this.kw("kel")) this.fail(`${t.value} goes at the top level, not inside a block`);
      if (this.kw("nis") || this.kw("tov")) this.fail(`${t.value} belongs right under an olo line`);
      const s = this.lineStmt();
      this.endStmt();
      return s;
    }

    lineStmt() {
      const t = this.peek();
      const P = this.pos(t);
      const atEnd = () => this.is("NEWLINE") || this.is("eof") || this.is("DEDENT") || this.kw("zal");
      const call = (name, args) => ({ k: "ExprStmt", e: { k: "Call", callee: { k: "Name", name, ...P }, args, ...P }, ...P });
      if (this.kw("tem")) { this.next(); return { k: "Return", value: atEnd() ? null : this.expr(), ...P }; }
      if (this.kw("kes")) { this.next(); return { k: "Break", ...P }; }
      if (this.kw("vel")) { this.next(); return { k: "Continue", ...P }; }
      if (this.kw("kan")) { this.next(); return call("print", atEnd() ? [] : [this.expr()]); }
      if (this.kw("kana")) { this.next(); return call("write", [this.expr()]); }
      if (this.kw("vok")) {
        this.next();
        const args = [this.expr()];
        if (this.op(",")) { this.next(); args.push(this.expr()); }
        return call("assert", args);
      }
      if (this.kw("drun")) { this.next(); return { k: "Fail", msg: this.expr(), ...P }; }
      if (this.kw("ven") || this.kw("sil")) {
        const m = this.next().value === "sil";
        const nm = this.expect("ident", undefined, `a name after ${m ? "sil" : "ven"}`);
        let ty = null, init = null;
        if (!this.op(":") && !atEnd()) ty = this.type();
        if (this.op(":")) { this.next(); init = this.expr(); }
        if (!m && !init) this.fail(`'${nm.value}' is fixed, so it needs its value now: ven ${nm.value} : ...`);
        if (m && !ty && !init) this.fail(`give sil ${nm.value} a type or a value: sil ${nm.value} : 0`);
        return { k: "Decl", mut: m, type: ty, name: nm.value, init, line: nm.line, col: nm.col };
      }
      const e = this.expr();
      if (this.op(":")) {
        const a = this.next();
        return { k: "Assign", op: "=", target: e, value: this.expr(), line: a.line, col: a.col };
      }
      return { k: "ExprStmt", e, ...P };
    }

    ifStmt(top) {
      const t = this.next();
      const cond = this.expr();
      if (this.kw("ka")) {
        this.next();
        const one = this.lineStmt();
        let els = null;
        if (this.kw("zal")) {
          this.next();
          const o2 = this.lineStmt();
          els = { k: "Block", body: [o2], line: o2.line, col: o2.col };
        }
        this.endStmt();
        void top;
        return { k: "If", cond, then: { k: "Block", body: [one], line: one.line, col: one.col }, els, line: t.line, col: t.col };
      }
      const then = this.block("zo");
      let els = null;
      if (this.kw("zal")) {
        this.next();
        els = this.kw("zo") ? this.ifStmt(false) : this.block("zal");
      }
      return { k: "If", cond, then, els, line: t.line, col: t.col };
    }

    forStmt() {
      const t = this.next();
      const names = [this.expect("ident", undefined, "a name for each item").value];
      if (this.op(",")) { this.next(); names.push(this.expect("ident", undefined, "a second name").value); }
      this.expect("kw", "ov", "'ov'");
      const a = this.expr();
      let range = null;
      if (this.kw("ta") || this.kw("tai")) {
        const incl = this.next().value === "ta";
        const hi = this.expr();
        let step = null;
        if (this.kw("sal")) { this.next(); step = this.expr(); }
        range = { lo: a, hi, incl, step };
      }
      return { k: "For", names, iter: range ? null : a, range, body: this.block("pas"), line: t.line, col: t.col };
    }

    lit() {
      const t = this.next();
      let neg = false, n = t;
      if (t.type === "op" && t.value === "-") { neg = true; n = this.next(); }
      if (n.type === "int" || n.type === "real") return { vt: VT[n.type], v: neg ? -n.value : n.value, line: t.line, col: t.col };
      if (neg) this.fail("expected a number after -", n);
      if (n.type === "text") return { vt: "string", v: n.value, line: t.line, col: t.col };
      if (n.type === "kw" && (n.value === "ya" || n.value === "nai")) return { vt: "bool", v: n.value === "ya", line: t.line, col: t.col };
      this.fail("a case must be a fixed value like 3, \"yes\", ya, or a range like 1 ta 5", n);
    }
    pattern() {
      const lo = this.lit();
      if (this.kw("ta") || this.kw("tai")) {
        const incl = this.next().value === "ta";
        return { k: "range", lo, hi: this.lit(), incl, line: lo.line, col: lo.col };
      }
      return { k: "lit", ...lo };
    }
    arms(body) {
      if (!this.is("NEWLINE")) this.fail("the cases of mor go on indented lines below it");
      this.next();
      if (!this.is("INDENT")) this.fail("mor needs its cases on indented lines below it");
      this.next();
      const arms = [];
      const seen = new Set();
      while (!this.is("DEDENT") && !this.is("eof")) {
        const at = this.peek();
        let pats = null;
        if (this.kw("zal")) this.next();
        else {
          pats = [];
          for (;;) {
            const p = this.pattern();
            if (p.k === "lit") {
              const key = p.vt + ":" + p.v;
              if (seen.has(key)) this.fail(`the case ${p.vt === "string" ? JSON.stringify(p.v) : p.vt === "bool" ? (p.v ? "ya" : "nai") : p.v} is already covered above`, p);
              seen.add(key);
            }
            pats.push(p);
            if (!this.op(",")) break;
            this.next();
          }
        }
        this.expect("op", ":", "':' and what to do in this case");
        arms.push({ pats, e: body(), line: at.line, col: at.col });
        this.endStmt();
      }
      if (this.is("DEDENT")) this.next();
      return arms;
    }
    matchExpr(t) {
      const subj = this.expr();
      return { k: "Match", subj, arms: this.arms(() => this.expr()), line: t.line, col: t.col };
    }
    matchStmt() {
      const t = this.next();
      const subj = this.expr();
      const arms = this.arms(() => this.lineStmt());
      const P = this.pos(t);
      const hn = this.hiddenName("mor");
      const name = () => ({ k: "Name", name: hn, ...P });
      const litNode = l => ({ k: { int: "Int", double: "Double", string: "Str", bool: "Bool" }[l.vt], v: l.v, line: l.line, col: l.col });
      const test = p => p.k === "range"
        ? { k: "Bin", op: "&&", l: { k: "Bin", op: ">=", l: name(), r: litNode(p.lo), ...P }, r: { k: "Bin", op: p.incl ? "<=" : "<", l: name(), r: litNode(p.hi), ...P }, ...P }
        : { k: "Bin", op: "==", l: name(), r: litNode(p), ...P };
      let chain = null;
      for (let k = arms.length - 1; k >= 0; k--) {
        const a = arms[k];
        const body = { k: "Block", body: [a.e], line: a.line, col: a.col };
        if (!a.pats) { if (k !== arms.length - 1) this.fail("zal must be the last case", a); chain = body; continue; }
        const cond = a.pats.map(test).reduce((x, y) => ({ k: "Bin", op: "||", l: x, r: y, ...P }));
        chain = { k: "If", cond, then: body, els: chain, line: a.line, col: a.col };
      }
      return { k: "Block", body: [{ k: "Decl", mut: false, type: null, name: hn, init: subj, ...P }].concat(chain ? [chain] : []), ...P };
    }

    expr() { return this.binary(0); }
    binary(min) {
      let l;
      if (this.kw("na") && min < 3) {
        const t = this.next();
        l = { k: "Unary", op: "!", e: this.binary(3), line: t.line, col: t.col };
      } else l = this.unary();
      for (;;) {
        const t = this.peek();
        const key = t.type === "op" || t.type === "kw" ? t.value : null;
        const p = key !== null && Object.prototype.hasOwnProperty.call(PREC, key) ? PREC[key] : 0;
        if (!p || p <= min) break;
        this.next();
        let r;
        if (this.kw("na") && p < 3) { const nt = this.next(); r = { k: "Unary", op: "!", e: this.binary(3), line: nt.line, col: nt.col }; }
        else r = this.binary(p);
        l = { k: "Bin", op: BINOP[key] || key, l, r, line: t.line, col: t.col };
      }
      return l;
    }
    unary() {
      const t = this.peek();
      if (this.op("-")) { this.next(); return { k: "Unary", op: "-", e: this.unary(), line: t.line, col: t.col }; }
      return this.postfix();
    }
    postfix() {
      let e = this.primary();
      for (;;) {
        const t = this.peek();
        if (this.op("(")) {
          this.next();
          if (e.k === "Name" && this.shapes.has(e.name)) { e = this.shapeLit(e); continue; }
          const args = [];
          while (!this.op(")")) {
            if (this.is("eof")) this.fail("missing )", t);
            if (this.is("ident") && this.op(":", 1)) this.fail("only kel values take named fields — functions take values in order");
            args.push(this.expr());
            if (!this.op(")")) this.expect("op", ",", "',' or ')'");
          }
          this.next();
          e = { k: "Call", callee: e, args, line: t.line, col: t.col };
        } else if (this.op("[")) {
          this.next();
          const index = this.expr();
          if (this.kw("ta") || this.kw("tai")) {
            const incl = this.next().value === "ta";
            const hi = this.expr();
            this.expect("op", "]", "']'");
            e = { k: "Slice", obj: e, lo: index, hi, incl, line: t.line, col: t.col };
          } else {
            this.expect("op", "]", "']'");
            e = { k: "Index", obj: e, index, line: t.line, col: t.col };
          }
        } else if (this.op(".")) {
          this.next();
          const n = this.expect("ident", undefined, "a name after '.'");
          e = { k: "Member", obj: e, name: n.value, line: n.line, col: n.col };
        } else if (this.kw("tu")) {
          this.next();
          e = { k: "As", e, to: this.type(), line: t.line, col: t.col };
        } else break;
      }
      return e;
    }
    shapeLit(nameNode) {
      const inits = [];
      while (!this.op(")")) {
        const f = this.expect("ident", undefined, `a field name (${nameNode.name}(field: value, ...))`);
        this.expect("op", ":", "':' — kel values name their fields, like x: 3");
        inits.push({ name: f.value, value: this.expr(), line: f.line, col: f.col });
        if (!this.op(")")) this.expect("op", ",", "',' or ')'");
      }
      this.next();
      return { k: "StructLit", name: nameNode.name, inits, line: nameNode.line, col: nameNode.col };
    }
    primary() {
      const t = this.next();
      const P = this.pos(t);
      switch (t.type) {
        case "int": return { k: "Int", v: t.value, ...P };
        case "real": return { k: "Double", v: t.value, ...P };
        case "text": return { k: "Str", v: t.value, ...P };
        case "interp": {
          const parts = t.value.map(p => {
            if (typeof p === "string") return p;
            const sub = new Parser(lex(p.code, p.line, p.col, true), p.code, this.shapes);
            if (sub.is("eof")) throw new CompileError("empty [] in text — write [[]] for real brackets", p.line, p.col);
            const e = sub.expr();
            if (!sub.is("eof")) sub.fail(`unexpected ${describe(sub.peek())} inside [ ]`);
            return e;
          });
          return { k: "Interp", parts, ...P };
        }
        case "ident": return { k: "Name", name: t.value, ...P };
        case "kw":
          if (t.value === "ya" || t.value === "nai") return { k: "Bool", v: t.value === "ya", ...P };
          if (t.value === "mi") return { k: "Self", ...P };
          if (t.value === "ula") return { k: "Name", name: "result", ...P };
          if (t.value === "mor") return this.matchExpr(t);
          if (t.value === "zo") {
            const c = this.expr();
            this.expect("kw", "ka", "'ka'");
            const a = this.expr();
            this.expect("kw", "zal", "'zal' — a zo used as a value needs both branches");
            const b = this.expr();
            return { k: "Cond", c, a, b, line: t.line, col: t.col };
          }
          if (TYPE_KW.has(t.value)) this.fail(`'${t.value}' is a type — to convert a value write value tu ${t.value}`, t);
          break;
        case "op":
          if (t.value === "(") { const e = this.expr(); this.expect("op", ")", "')'"); return e; }
          if (t.value === "[") {
            const items = [];
            while (!this.op("]")) {
              if (this.is("eof")) this.fail("missing ]", t);
              items.push(this.expr());
              if (!this.op("]")) this.expect("op", ",", "',' or ']'");
            }
            this.next();
            return { k: "ListLit", items, ...P };
          }
      }
      this.fail(`expected a value but found ${describe(t)}`, t);
    }
  }

  // ===================================================================== types
  const T = { int: { k: "int" }, double: { k: "double" }, bool: { k: "bool" }, string: { k: "string" }, void: { k: "void" } };
  const listT = e => ({ k: "list", elem: e });
  function tname(t) {
    switch (t.k) {
      case "list": return "[" + tname(t.elem) + "]";
      case "struct": return t.name;
      case "void": return "nothing";
      case "int": return "tal";
      case "double": return "dek";
      case "bool": return "vis";
      case "string": return "ser";
    }
    return t.k;
  }
  const same = (a, b) => tname(a) === tname(b);
  const isNum = t => t.k === "int" || t.k === "double";
  const isSeq = t => t.k === "list";
  const sortable = t => t.k === "int" || t.k === "double" || t.k === "string";
  const BUILTIN_NAMES = new Set(["print", "write", "assert", "nu", "pila", "kiri", "result"]);
  const VTNAME = { int: "tal", double: "dek", string: "ser", bool: "vis" };
  const MATH_FNS = { kar: "sqrt", baj: "floor", sub: "ceil", ron: "round", ab: "abs", mak: "max", mun: "min", pot: "pow" };
  const TEXT_FNS = { mayu: "upper", minu: "lower", lis: "trim", kon: "has", ini: "starts", fin: "ends", ken: "find", muta: "replace", ripa: "repeat", sek: "split" };
  const LIST_FNS = { kon: "has", ken: "find", jun: "join", pon: "add", ens: "insert", dro: "remove", lez: "pop", vas: "clear", tur: "reversed", ord: "sorted", som: "sum", mun: "min", mak: "max" };

  // ===================================================================== checker
  class Checker {
    constructor(items) {
      this.items = items;
      this.structs = new Map(); this.structList = [];
      this.funcs = new Map(); this.funcList = []; this.methodList = [];
      this.main = [];
      this.types = new Map();
      this.scopes = [];
      this.fn = null; this.self = null; this.loop = 0;
    }
    err(msg, n) { throw new CompileError(msg, n.line, n.col); }
    use(t) {
      const k = tname(t);
      if (!this.types.has(k)) {
        this.types.set(k, t);
        if (t.elem) this.use(t.elem);
        if (t.k === "struct" && t.fields) t.fields.forEach(f => f.t && this.use(f.t));
      }
      return t;
    }
    rtype(s) {
      if (s.name === "[]") return listT(this.rtype(s.of));
      const prim = { tal: T.int, dek: T.double, vis: T.bool, ser: T.string }[s.name];
      if (prim) return prim;
      if (this.structs.has(s.name)) return this.structs.get(s.name);
      const hint = { int: " — whole numbers are tal", string: " — text is ser", text: " — text is ser", double: " — decimal numbers are dek", real: " — decimal numbers are dek", float: " — decimal numbers are dek", bool: " — yes/no values are vis", List: " — a list of tal is written [tal]", void: " — leave out ru for a function with no result" }[s.name] || "";
      this.err(`there's no type called '${s.name}'${hint}`, s);
    }
    mismatch(from, to, e) {
      let hint = "";
      if (from.k === "double" && to.k === "int") hint = " — convert with tu tal (drops the fraction)";
      else if (from.k === "string" && isNum(to)) hint = ` — convert with tu ${tname(to)}`;
      else if (to.k === "string" && from.k !== "void") hint = " — convert with tu ser, or write \"[value]\"";
      this.err(`expected ${tname(to)} but found ${tname(from)}${hint}`, e);
    }
    assignable(from, to) { return same(from, to) || (from.k === "int" && to.k === "double"); }
    conv(e, to) {
      const t = this.ex(e, to);
      if (!this.assignable(t, to)) this.mismatch(t, to, e);
      return t;
    }
    cond(e, what) {
      const t = this.ex(e);
      if (t.k !== "bool") this.err(`${what || "a condition"} must be ya or nai, not ${tname(t)}`, e);
    }
    unify(a, b, e, what) {
      if (same(a, b)) return a;
      if (isNum(a) && isNum(b)) return T.double;
      this.err(`${what} must all have the same type: found ${tname(a)} and ${tname(b)}`, e);
    }

    check() {
      for (const it of this.items) if (it.k === "Struct") {
        if (this.structs.has(it.name)) this.err(`there's already a kel called '${it.name}'`, it);
        const st = { k: "struct", name: it.name, fields: null, methods: new Map(), decl: it };
        this.structs.set(it.name, st);
        this.structList.push(st);
      }
      for (const st of this.structList) {
        const seen = new Set();
        st.fields = st.decl.fields.map(f => {
          if (seen.has(f.name)) this.err(`${st.name} already has a field called '${f.name}'`, f);
          seen.add(f.name);
          return { name: f.name, t: this.rtype(f.type), def: f.def, node: f };
        });
      }
      const visiting = new Set(), done = new Set();
      const visit = (st, via) => {
        if (done.has(st.name)) return;
        if (visiting.has(st.name)) this.err(`${st.name} contains itself through field '${via}' — that would be infinitely big (use a list instead)`, st.decl);
        visiting.add(st.name);
        for (const f of st.fields) if (f.t.k === "struct") visit(f.t, f.name);
        visiting.delete(st.name); done.add(st.name);
      };
      this.structList.forEach(s => visit(s, ""));
      this.structList.forEach(s => this.use(s));
      const sig = (it, owner) => {
        const ret = it.ret ? this.use(this.rtype(it.ret)) : T.void;
        const names = new Set();
        const params = it.params.map(p => {
          if (names.has(p.name)) this.err(`two parameters are called '${p.name}'`, p);
          names.add(p.name);
          return { name: p.name, t: this.use(this.rtype(p.type)), mut: p.mut, node: p };
        });
        const mut = it.name.endsWith("!");
        if (mut && !owner) this.err("only functions inside a kel can end in ! (it marks a function that changes its shape)", it);
        if (it.gives.length && ret.k === "void") this.err(`'${it.name}' has no result (no ru), so it can't promise anything with tov`, it.gives[0]);
        return { name: it.name, ret, params, req: it.req, gives: it.gives, body: it.body, mut, owner, decl: it, line: it.line };
      };
      for (const st of this.structList) for (const m of st.decl.methods) {
        if (st.methods.has(m.name)) this.err(`${st.name} already has a function called '${m.name}'`, m);
        if (st.fields.some(f => f.name === m.name)) this.err(`'${m.name}' is already a field of ${st.name}`, m);
        const f = sig(m, st);
        st.methods.set(m.name, f);
        this.methodList.push(f);
      }
      for (const it of this.items) if (it.k === "Func") {
        if (this.funcs.has(it.name)) this.err(`there's already a function called '${it.name}'`, it);
        if (BUILTIN_NAMES.has(it.name)) this.err(`'${it.name}' is built into Indigent — pick another name`, it);
        const f = sig(it, null);
        this.funcs.set(it.name, f);
        this.funcList.push(f);
      }
      for (const st of this.structList) for (const f of st.fields) if (f.def) {
        this.fn = null; this.self = null; this.scopes = [new Map()];
        this.conv(f.def, f.t);
      }
      for (const f of this.funcList.concat(this.methodList)) {
        this.fn = f; this.self = f.owner; this.loop = 0;
        if (f.gives.length) {
          this.scopes = [new Map()];
          f.params.forEach(p => this.declare(p.name, p.t, p.node, false));
          this.scopes[0].set("result", { t: f.ret, mut: false, used: true });
          for (const g of f.gives) this.cond(g.cond, "a tov promise");
        }
        this.scopes = [new Map()];
        f.params.forEach(p => this.declare(p.name, p.t, p.node, p.mut));
        for (const r of f.req) this.cond(r.cond, "a nis condition");
        this.st(f.body);
        if (f.ret.k !== "void" && !returns(f.body)) this.err(`'${f.name}' can reach its end without tem (it promises a ${tname(f.ret)})`, f.decl);
      }
      this.fn = null; this.self = null; this.loop = 0;
      this.scopes = [new Map()];
      for (const it of this.items) if (it.k !== "Struct" && it.k !== "Func") { this.st(it); this.main.push(it); }
      this.unused(this.scopes[0]);
      return this;
    }

    push() { this.scopes.push(new Map()); }
    pop() { this.unused(this.scopes.pop()); }
    unused(scope) {
      for (const [name, s] of scope) if (s.track && !s.used) this.err(`'${name}' is never used — remove it, or check the spelling of the name you meant`, s.node);
    }
    lookup(name) {
      for (let i = this.scopes.length - 1; i >= 0; i--) if (this.scopes[i].has(name)) return this.scopes[i].get(name);
      return null;
    }
    declare(name, t, node, mut, track) {
      if (this.lookup(name)) this.err(`'${name}' already exists here — pick another name`, node);
      if (this.self && this.self.fields.some(f => f.name === name)) this.err(`'${name}' is a field of ${this.self.name} — pick another name`, node);
      if (BUILTIN_NAMES.has(name)) this.err(`'${name}' is built into Indigent — pick another name`, node);
      this.scopes[this.scopes.length - 1].set(name, { t, mut: !!mut, track: !!track && !name.startsWith("_"), used: false, node });
    }
    scoped(s) { this.push(); this.st(s); this.pop(); }

    st(s) {
      switch (s.k) {
        case "Block": this.push(); s.body.forEach(x => this.st(x)); this.pop(); return;
        case "Decl": {
          let t;
          if (!s.type) {
            t = this.ex(s.init);
            if (t.k === "void") this.err(`this produces nothing, so it can't be stored in '${s.name}'`, s.init);
          } else {
            t = this.rtype(s.type);
            if (s.init) this.conv(s.init, t);
          }
          s.vt = this.use(t);
          this.declare(s.name, t, s, s.mut, true);
          return;
        }
        case "Assign": {
          const tt = this.place(s.target);
          s.tt = tt;
          this.conv(s.value, tt);
          return;
          const vt = this.ex(s.value);
          if (s.op === "+=" && tt.k === "string") {
            if (vt.k === "void") this.err("can't add nothing to text", s.value);
            s.mode = "concat"; return;
          }
          
          if (!isNum(tt) || !isNum(vt)) this.err(`'${s.op}' needs numbers, but found ${tname(tt)} and ${tname(vt)}`, s);
          if (tt.k === "int" && vt.k === "double") this.mismatch(vt, tt, s.value);
          s.mode = tt.k;
          return;
        }
        case "ExprStmt":
          if (s.e.k !== "Call") this.err("this value isn't used — a line must do something, like kan, a call or a change with :", s);
          this.ex(s.e);
          return;
        case "Fail": this.conv(s.msg, T.string); return;
        case "If":
          this.cond(s.cond, "a zo condition");
          this.scoped(s.then);
          if (s.els) this.scoped(s.els);
          return;
        case "While":
          this.cond(s.cond, "a lum condition");
          this.loop++; this.scoped(s.body); this.loop--;
          return;
        case "For": {
          this.push();
          if (s.range) {
            if (s.names.length > 1) this.err("a range loop has one name: pas i ov 0 tai 10", s);
            for (const x of [s.range.lo, s.range.hi, s.range.step]) if (x) { const t = this.ex(x); if (t.k !== "int") this.err(`ranges count in tal, not ${tname(t)}`, x); }
            this.declare(s.names[0], T.int, s, false);
          } else {
            const it = this.ex(s.iter);
            let el;
            if (isSeq(it)) el = it.elem;
            else if (it.k === "string") el = T.string;
            else this.err(`pas can't go over ${tname(it)} — use a list, ser, or a range like 0 tai n`, s.iter);
            s.it = it; s.vt = this.use(el);
            if (s.names.length > 1) this.declare(s.names[0], T.int, s, false);
            this.declare(s.names[s.names.length - 1], el, s, false);
          }
          this.loop++; this.scoped(s.body); this.loop--;
          this.pop();
          return;
        }
        case "Return": {
          if (!this.fn) { if (s.value) this.err("top-level code can't give back a value — write tem on its own to stop early", s); return; }
          const rt = this.fn.ret;
          if (rt.k === "void") { if (s.value) this.err(`'${this.fn.name}' has no result (no ru), so tem can't carry a value`, s); }
          else { if (!s.value) this.err(`'${this.fn.name}' must give back a ${tname(rt)} with tem`, s); this.conv(s.value, rt); }
          return;
        }
        case "Break": case "Continue":
          if (!this.loop) this.err(`'${s.k === "Break" ? "kes" : "vel"}' only works inside a loop`, s);
          return;
      }
      this.err("unknown statement", s);
    }

    place(e) {
      const t = this.ex(e);
      const why = this.mutWhy(e);
      if (why) this.err(why, e);
      return t;
    }
    mutWhy(e) {
      switch (e.k) {
        case "Name": return e.slot.mut ? null : `'${e.name}' is fixed — declare it with sil to let it change`;
        case "Field": return this.fn && this.fn.mut ? null : `can't change '${e.name}' here — only a function whose name ends in ! can change its shape`;
        case "Self": return this.fn && this.fn.mut ? null : "can't change mi here — only a function whose name ends in ! can change its shape";
        case "Index": return e.obj.t.k === "string" ? "ser can't be changed in place — build new text instead" : null;
        case "Member": return e.field ? this.mutWhy(e.obj) : `'${e.name}' can't be changed`;
        default: return "only names, fields and list items can be changed";
      }
    }

    ex(e, want) { const t = this.ex0(e, want); e.t = t; this.use(t); return t; }
    ex0(e, want) {
      switch (e.k) {
        case "Int": if (e.v > 2147483647) this.err("this number is too big for a tal (the largest is 2147483647)", e); return T.int;
        case "Double": return T.double;
        case "Str": return T.string;
        case "Bool": return T.bool;
        case "Interp":
          e.parts.forEach(p => { if (typeof p !== "string" && this.ex(p).k === "void") this.err("this produces nothing, so it can't go in ser", p); });
          return T.string;
        case "Name": {
          const v = this.lookup(e.name);
          if (v) { e.slot = v; v.used = true; return v.t; }
          if (this.self) {
            const f = this.self.fields.find(f => f.name === e.name);
            if (f) { e.k = "Field"; e.field = f; return f.t; }
          }
          if (this.funcs.has(e.name)) this.err(`'${e.name}' is a function — call it with ${e.name}(...)`, e);
          if (this.structs.has(e.name)) this.err(`'${e.name}' is a kel — make one with ${e.name}(field: value, ...)`, e);
          const hint = { nu: " — use it as nu.kar(...), nu.pi", print: " — write kan value", true: " — yes is ya", false: " — no is nai", null: " — Indigent has no empty value", nil: " — Indigent has no empty value" }[e.name] || "";
          this.err(`'${e.name}' isn't defined${hint}`, e);
          break;
        }
        case "Self":
          if (!this.self) this.err("mi only exists inside a kel's functions", e);
          return this.self;
        case "Unary": {
          const t = this.ex(e.e);
          if (e.op === "!") { if (t.k !== "bool") this.err(`na needs ya or nai, not ${tname(t)}`, e); return T.bool; }
          if (!isNum(t)) this.err(`- needs a number, not ${tname(t)}`, e);
          return t;
        }
        case "As": {
          const from = this.ex(e.e), to = this.rtype(e.to);
          if (to.k === "string" && from.k !== "void") return to;
          if ((isNum(from) || from.k === "string") && isNum(to)) return to;
          if (same(from, to)) return to;
          this.err(`can't convert ${tname(from)} to ${tname(to)}`, e);
          break;
        }
        case "Bin": {
          let lt, rt;
          const op = e.op;
          if (e.l.k === "ListLit" && e.r.k !== "ListLit") { rt = this.ex(e.r); lt = this.ex(e.l, isSeq(rt) ? rt : undefined); }
          else { lt = this.ex(e.l); rt = this.ex(e.r, isSeq(lt) ? lt : undefined); }
          const word = { "&&": "ek", "||": "ul", "==": "=", "!=": "=/=" }[op] || op;
          const bad = () => this.err(`'${word}' doesn't work on ${tname(lt)} and ${tname(rt)}`, e);
          if (op === "+" && (lt.k === "string" || rt.k === "string")) {
            if (lt.k === "void" || rt.k === "void") bad();
            e.mode = "concat"; return T.string;
          }
          if ("+-*/%".includes(op)) {
            if (!isNum(lt) || !isNum(rt)) { if (op === "+" && isSeq(lt)) this.err("to add to a list, call .pon(x)", e); bad(); }
            const t = lt.k === "int" && rt.k === "int" ? T.int : T.double;
            e.mode = t.k; return t;
          }
          if (["<", ">", "<=", ">="].includes(op)) {
            if (isNum(lt) && isNum(rt)) e.mode = "num";
            else if (lt.k === "string" && rt.k === "string") e.mode = "str";
            else bad();
            return T.bool;
          }
          if (op === "==" || op === "!=") {
            if ((isNum(lt) && isNum(rt)) || (lt.k === "bool" && rt.k === "bool")) e.mode = "num";
            else if (lt.k === "string" && rt.k === "string") e.mode = "str";
            else if (same(lt, rt) && lt.k !== "void") e.mode = "deep";
            else this.err(`can't compare ${tname(lt)} with ${tname(rt)}`, e);
            return T.bool;
          }
          if (op === "&&" || op === "||") { if (lt.k !== "bool" || rt.k !== "bool") bad(); return T.bool; }
          bad();
          break;
        }
        case "Cond": {
          this.cond(e.c, "the condition after zo");
          return this.unify(this.ex(e.a, want), this.ex(e.b, want), e, "both branches of zo ... ka ... zal");
        }
        case "Index": {
          const ot = this.ex(e.obj), it = this.ex(e.index);
          if (it.k !== "int") this.err(`positions must be tal, not ${tname(it)}`, e.index);
          if (isSeq(ot)) return ot.elem;
          if (ot.k === "string") return T.string;
          this.err(`can't use [ ] on ${tname(ot)}`, e);
          break;
        }
        case "Slice": {
          const ot = this.ex(e.obj);
          for (const x of [e.lo, e.hi]) { const t = this.ex(x); if (t.k !== "int") this.err(`slice positions must be tal, not ${tname(t)}`, x); }
          if (!isSeq(ot) && ot.k !== "string") this.err(`can't slice ${tname(ot)}`, e);
          return ot;
        }
        case "Member": return this.member(e);
        case "Call": return this.call(e);
        case "ListLit": {
          if (want && isSeq(want)) { e.items.forEach(x => this.conv(x, want.elem)); return want; }
          if (!e.items.length) this.err("can't tell what [] holds here — give it a type, like ven xs [tal] : []", e);
          let el = this.ex(e.items[0]);
          for (const x of e.items.slice(1)) el = this.unify(el, this.ex(x), x, "list items");
          if (el.k === "void") this.err("a list can't hold nothing", e);
          return listT(el);
        }
        case "StructLit": {
          const st = this.structs.get(e.name);
          const seen = new Set();
          for (const i of e.inits) {
            const f = st.fields.find(f => f.name === i.name);
            if (!f) this.err(`${st.name} has no field called '${i.name}'`, i);
            if (seen.has(i.name)) this.err(`'${i.name}' is given twice`, i);
            seen.add(i.name);
            i.field = f;
            this.conv(i.value, f.t);
          }
          const missing = st.fields.filter(f => !seen.has(f.name) && !f.def).map(f => f.name);
          if (missing.length) this.err(`${st.name} needs a value for ${missing.map(m => `'${m}'`).join(", ")} (or give the field a default in the kel)`, e);
          return st;
        }
        case "Match": return this.match(e, want);
      }
      this.err("unknown expression", e);
    }

    match(e, want) {
      const st = this.ex(e.subj);
      if (!["int", "double", "string", "bool"].includes(st.k)) this.err(`mor works on tal, dek, ser or vis, not ${tname(st)}`, e.subj);
      let rt = null, hasElse = false;
      const seen = new Set();
      e.arms.forEach(arm => {
        if (hasElse) this.err("zal must be the last case", arm);
        if (!arm.pats) hasElse = true;
        else for (const p of arm.pats) {
          const ok = v => (isNum(st) && (v.vt === "int" || v.vt === "double")) || v.vt === st.k;
          if (p.k === "range") {
            if (!isNum(st)) this.err("ranges only match numbers", p);
            if (!ok(p.lo) || !ok(p.hi)) this.err("range ends must be numbers", p);
            if (p.hi.v < p.lo.v) this.err("this range is empty — its start is bigger than its end", p);
          } else {
            if (!ok(p)) this.err(`this case is ${VTNAME[p.vt]}, but the value being chosen on is ${tname(st)}`, p);
            seen.add(String(p.v));
          }
        }
        const at = this.ex(arm.e, want);
        rt = rt === null ? at : this.unify(rt, at, arm.e, "the results of a match");
      });
      if (!hasElse && !(st.k === "bool" && seen.has("true") && seen.has("false")))
        this.err("this mor needs a zal case, so that every possible value is handled", e);
      if (rt.k === "void") this.err("a mor used as a value must produce something in every case", e);
      e.st = st;
      return rt;
    }

    member(e) {
      if (e.obj.k === "Name" && e.obj.name === "nu" && !this.lookup("nu")) {
        if (e.name === "pi") { e.builtin = "math.pi"; return T.double; }
        this.err(`nu has no '${e.name}'${MATH_FNS[e.name] ? " — it's a function, add (...)" : ""}`, e);
      }
      const ot = this.ex(e.obj);
      if ((isSeq(ot) || ot.k === "string") && e.name === "lar") { e.builtin = ot.k === "string" ? "slen" : "len"; return T.int; }
      if (ot.k === "struct") {
        const f = ot.fields.find(f => f.name === e.name);
        if (f) { e.field = f; return f.t; }
        if (ot.methods.has(e.name)) this.err(`'${e.name}' is a function — call it with ${e.name}(...)`, e);
      }
      const hint = ["length", "size", "count", "len", "Length", "Count"].includes(e.name) ? " — Indigent's word for size is .lar" : "";
      this.err(`${tname(ot)} has no '${e.name}'${hint}`, e);
    }

    args(e, ts, name) {
      if (e.args.length !== ts.length) this.err(`${name} takes ${ts.length} value${ts.length === 1 ? "" : "s"} but was given ${e.args.length}`, e);
      e.args.forEach((a, i) => this.conv(a, ts[i]));
    }

    call(e) {
      const c = e.callee;
      const sig = (name, ts, ret, label) => { this.args(e, ts, label || name); e.builtin = name; return ret; };
      if (c.k === "Name" && !this.lookup(c.name)) {
        if (c.name === "print" || c.name === "write") {
          if (e.args.length && this.ex(e.args[0]).k === "void") this.err("this produces nothing, so there's nothing to show", e.args[0]);
          e.builtin = c.name; return T.void;
        }
        if (c.name === "assert") {
          this.cond(e.args[0], "a vok check");
          if (e.args[1]) this.conv(e.args[1], T.string);
          e.builtin = "assert"; return T.void;
        }
        if (c.name === "pila") {
          if (e.args.length !== 2) this.err("pila takes a count and a value: pila(10, 0)", e);
          this.conv(e.args[0], T.int);
          const vt = this.ex(e.args[1]);
          if (vt.k === "void") this.err("can't fill a list with nothing", e.args[1]);
          e.builtin = "fill"; return listT(vt);
        }
        if (c.name === "kiri") {
          if (e.args.length) this.err("kiri() takes no values", e);
          e.builtin = "input"; return T.string;
        }
        if (this.self) {
          const m = this.self.methods.get(c.name);
          if (m) {
            if (m.mut && !(this.fn && this.fn.mut)) this.err(`'${c.name}' changes the shape, so only another ! function can call it`, c);
            this.args(e, m.params.map(p => p.t), c.name);
            e.method = m; e.implicit = true;
            return m.ret;
          }
          if (this.self.methods.has(c.name + "!")) this.err(`'${c.name}!' changes the shape, so its name needs the !: ${c.name}!(...)`, c);
        }
        const f = this.funcs.get(c.name);
        if (!f) this.err(`there's no function called '${c.name}'`, c);
        this.args(e, f.params.map(p => p.t), c.name);
        e.fn = f;
        return f.ret;
      }
      if (c.k !== "Member") this.err("this can't be called", e);
      const on = c.obj;
      if (on.k === "Name" && on.name === "nu" && !this.lookup("nu")) {
        const m = MATH_FNS[c.name];
        if (!m) this.err(`nu has no function '${c.name}'`, c);
        const n = ["max", "min", "pow"].includes(m) ? 2 : 1;
        if (e.args.length !== n) this.err(`nu.${c.name} takes ${n} value${n === 1 ? "" : "s"}`, e);
        const ts = e.args.map(a => { const t = this.ex(a); if (!isNum(t)) this.err(`nu.${c.name} needs a number, not ${tname(t)}`, a); return t; });
        e.builtin = "math." + m;
        if (m === "abs") return ts[0];
        if (m === "max" || m === "min") return ts[0].k === "int" && ts[1].k === "int" ? T.int : T.double;
        return T.double;
      }
      const ot = this.ex(on);
      if (ot.k === "struct") {
        const m = ot.methods.get(c.name);
        if (m) {
          if (m.mut) { const why = this.mutWhy(on); if (why) this.err(`${why} (${c.name} changes it)`, on); }
          this.args(e, m.params.map(p => p.t), c.name);
          e.method = m;
          return m.ret;
        }
        if (ot.methods.has(c.name + "!")) this.err(`'${c.name}!' changes ${tname(ot)}, so write the ! when you call it: .${c.name}!(...)`, c);
      }
      if (ot.k === "string" && TEXT_FNS[c.name]) {
        const m = TEXT_FNS[c.name];
        switch (m) {
          case "upper": case "lower": case "trim": return sig("s." + m, [], T.string, c.name);
          case "has": case "starts": case "ends": return sig("s." + m, [T.string], T.bool, c.name);
          case "find": return sig("s.find", [T.string], T.int, c.name);
          case "replace": return sig("s.replace", [T.string, T.string], T.string, c.name);
          case "repeat": return sig("s.repeat", [T.int], T.string, c.name);
          case "split": this.use(listT(T.string)); return sig("s.split", [T.string], listT(T.string), c.name);
        }
      }
      if (isSeq(ot) && LIST_FNS[c.name]) {
        const el = ot.elem, m = LIST_FNS[c.name];
        switch (m) {
          case "has": return sig("l.has", [el], T.bool, c.name);
          case "find": return sig("l.find", [el], T.int, c.name);
          case "join": return sig("l.join", [T.string], T.string, c.name);
          case "add": return sig("l.add", [el], T.void, c.name);
          case "insert": return sig("l.insert", [T.int, el], T.void, c.name);
          case "remove": return sig("l.remove", [T.int], T.void, c.name);
          case "pop": return sig("l.pop", [], el, c.name);
          case "clear": return sig("l.clear", [], T.void, c.name);
          case "reversed": return sig("l.reversed", [], ot, c.name);
          case "sum": case "min": case "max": case "sorted":
            if (m === "sorted" ? !sortable(el) : !isNum(el)) this.err(`.${c.name}() works on lists of ${m === "sorted" ? "tal, dek or ser" : "tal or dek"}, not ${tname(ot)}`, c);
            return sig("l." + m, [], m === "sorted" ? ot : el, c.name);
        }
      }
      const known = { add: "pon", push: "pon", append: "pon", contains: "kon", has: "kon", indexOf: "ken", find: "ken", join: "jun", split: "sek", replace: "muta", upper: "mayu", toUpperCase: "mayu", lower: "minu", trim: "lis", pop: "lez", remove: "dro", insert: "ens", sort: "ord", sorted: "ord", reverse: "tur", sum: "som", max: "mak", min: "mun" };
      const hint = known[c.name] ? ` — Indigent's word for that is .${known[c.name]}(...)` : "";
      this.err(`${tname(ot)} has no function '${c.name}'${hint}`, c);
    }
  }
  const want = () => undefined;

  function hasBreak(s) {
    if (!s) return false;
    switch (s.k) {
      case "Break": return true;
      case "Block": return s.body.some(hasBreak);
      case "If": return hasBreak(s.then) || hasBreak(s.els);
      default: return false;
    }
  }
  function returns(s) {
    if (!s) return false;
    switch (s.k) {
      case "Return": case "Fail": return true;
      case "Block": return s.body.some(returns);
      case "If": return !!s.els && returns(s.then) && returns(s.els);
      case "While": return s.cond.k === "Bool" && s.cond.v === true && !hasBreak(s.body);
      default: return false;
    }
  }

  function compile(src) {
    const items = new Parser(lex(src), src).program();
    return new Checker(items).check();
  }

  // ===================================================================== formatting
  function fmtDouble(x) {
    if (Number.isNaN(x)) return "nan";
    if (x === Infinity) return "infinity";
    if (x === -Infinity) return "-infinity";
    if (x === 0) return "0";
    let [m, e] = x.toExponential().split("e");
    const neg = m[0] === "-";
    if (neg) m = m.slice(1);
    const d = m.replace(".", "");
    const ex = parseInt(e, 10);
    let body;
    if (ex >= 15 || ex < -5) body = d[0] + (d.length > 1 ? "." + d.slice(1) : "") + "e" + ex;
    else if (ex >= 0) body = d.length <= ex + 1 ? d + "0".repeat(ex + 1 - d.length) : d.slice(0, ex + 1) + "." + d.slice(ex + 1);
    else body = "0." + "0".repeat(-ex - 1) + d;
    return (neg ? "-" : "") + body;
  }
  function quote(s) {
    return '"' + s.replace(/[\\"\n\t\r]/g, c => ({ "\\": "\\\\", '"': '\\"', "\n": "\\n", "\t": "\\t", "\r": "\\r" })[c]) + '"';
  }

  // ===================================================================== seeds: Indigent's bytecode
  // A seed is a self-contained compiled program: a table of types, a pool of constants and a list
  // of functions. Each function has flat code (opcode, operands...), a parallel table of source
  // lines, and names for its slots. Function 0 is the top-level code.
  const SEED_VERSION = 1;
  const OPS_TABLE = [
    ["HALT", 0], ["CONST", 1], ["INT", 1], ["POP", 0], ["DUP", 0], ["DUP2", 0], ["LOAD", 1], ["STORE", 1],
    ["GETF", 1], ["SETF", 1], ["GETI", 0], ["SETI", 0], ["LEN", 0], ["SLICE", 2],
    ["ADDI", 0], ["SUBI", 0], ["MULI", 0], ["DIVI", 0], ["MODI", 0], ["NEGI", 0],
    ["ADDR", 0], ["SUBR", 0], ["MULR", 0], ["DIVR", 0], ["MODR", 0], ["NEGR", 0],
    ["CONCAT", 0], ["LT", 0], ["LE", 0], ["GT", 0], ["GE", 0], ["EQ", 0], ["NE", 0], ["EQD", 1], ["NED", 1], ["NOT", 0],
    ["JMP", 1], ["JF", 1], ["JT", 1], ["JFK", 1], ["JTK", 1],
    ["CALL", 2], ["RET", 0], ["RETV", 0], ["CALLB", 3],
    ["STR", 1], ["STRN", 1], ["LIST", 1], ["MAKE", 2], ["COPY", 1], ["SETALL", 0], ["FILL", 1],
    ["SAY", 0], ["WRITE", 0], ["TOINT", 0], ["PARSEI", 0], ["PARSER", 0],
    ["FAIL", 2], ["STEPCHK", 0], ["RANGETEST", 4]
  ];
  const OP = {};
  OPS_TABLE.forEach(([n], i) => { OP[n] = i; });
  const ARITY = OPS_TABLE.map(x => x[1]);
  const {
    HALT, CONST, INT, POP, DUP, DUP2, LOAD, STORE, GETF, SETF, GETI, SETI, LEN, SLICE,
    ADDI, SUBI, MULI, DIVI, MODI, NEGI, ADDR, SUBR, MULR, DIVR, MODR, NEGR,
    CONCAT, LT, LE, GT, GE, EQ, NE, EQD, NED, NOT, JMP, JF, JT, JFK, JTK,
    CALL, RET, RETV, CALLB, STR, STRN, LIST, MAKE, COPY, SETALL, FILL,
    SAY, WRITE, TOINT, PARSEI, PARSER, FAIL, STEPCHK, RANGETEST
  } = OP;
  const MAX_DEPTH = 10000;

  // ---- runtime helpers over the seed's type table
  function typeName(types, id) {
    const d = types[id];
    return d.k === "list" ? `[${typeName(types, d.elem)}]` : d.k === "shape" ? d.name : ({ int: "tal", real: "dek", bool: "vis", text: "ser" }[d.k] || d.k);
  }
  function fmtV(types, id, v, nested) {
    const d = types[id];
    switch (d.k) {
      case "int": return String(v);
      case "real": return fmtDouble(num(v));
      case "bool": return v ? "ya" : "nai";
      case "text": return nested ? quote(v) : v;
      case "list": return "[" + v.map(x => fmtV(types, d.elem, x, true)).join(", ") + "]";
      case "shape": return `${d.name}(${d.fields.map(([n, t], i) => `${n}: ${fmtV(types, t, v[i], true)}`).join(", ")})`;
    }
    return "?";
  }
  function copyV(types, id, v) {
    const d = types[id];
    if (d.k !== "shape") return v;
    const o = new Array(d.fields.length);
    for (let i = 0; i < o.length; i++) o[i] = copyV(types, d.fields[i][1], v[i]);
    return o;
  }
  function eqV(types, id, a, b) {
    const d = types[id];
    if (d.k === "list") {
      if (a === b) return true;
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) if (!eqV(types, d.elem, a[i], b[i])) return false;
      return true;
    }
    if (d.k === "shape") {
      for (let i = 0; i < d.fields.length; i++) if (!eqV(types, d.fields[i][1], a[i], b[i])) return false;
      return true;
    }
    return a === b;
  }
  const needsCopy = (types, id) => types[id].k === "shape";
  // fill() gives every item its own copy, lists included, so fill(3, fill(3, 0)) is a real grid
  function cloneV(types, id, v) {
    const d = types[id];
    if (d.k === "list") return v.map(x => cloneV(types, d.elem, x));
    if (d.k === "shape") return d.fields.map(([, t], i) => cloneV(types, t, v[i]));
    return v;
  }

  const WS = /^[ \t\n\v\f\r]+|[ \t\n\v\f\r]+$/g;
  const rt = (kind, msg) => new RuntimeError(kind, msg, undefined);
  const overflow = () => rt("OverflowError", "the result doesn't fit in a tal (from -9223372036854775808 to 9223372036854775807)");
  // tal is 64-bit: a plain number while it is a safe integer, a BigInt beyond that
  const I_MIN = -(2n ** 63n), I_MAX = 2n ** 63n - 1n;
  const canon = b => (b >= -9007199254740991n && b <= 9007199254740991n ? Number(b) : b);
  const big = x => (typeof x === "bigint" ? x : BigInt(x));
  const chk64 = b => { if (b > I_MAX || b < I_MIN) throw overflow(); return canon(b); };
  const addI = (a, b) => { if (typeof a === "number" && typeof b === "number") { const r = a + b; if (Number.isSafeInteger(r)) return r; } return chk64(big(a) + big(b)); };
  const subI = (a, b) => { if (typeof a === "number" && typeof b === "number") { const r = a - b; if (Number.isSafeInteger(r)) return r; } return chk64(big(a) - big(b)); };
  const mulI = (a, b) => { if (typeof a === "number" && typeof b === "number") { const r = a * b; if (Number.isSafeInteger(r)) return r + 0; } return chk64(big(a) * big(b)); };
  const num = x => (typeof x === "bigint" ? Number(x) : x);
  const chkI = r => r;
  const roundAway = x => (x < 0 ? -Math.round(-x) : Math.round(x));
  function textToInt(o) {
    if (!/^[ \t\n\v\f\r]*[+-]?[0-9]+[ \t\n\v\f\r]*$/.test(o)) throw rt("ParseError", `${quote(o).slice(0, 220)} isn't a whole number`);
    const t = o.replace(WS, "");
    const b = t.replace(/^[+-]?0*/, "").length > 20 ? I_MAX + 1n : BigInt(t);
    if (b > I_MAX || b < I_MIN) throw rt("OverflowError", `${t.slice(0, 200)} doesn't fit in a tal`);
    return canon(b);
  }
  function textToReal(o) {
    const s = o.replace(WS, "");
    const n = /^[0-9+\-.eE]+$/.test(s) && /[0-9]/.test(s) ? Number(s) : NaN;
    if (Number.isNaN(n)) throw rt("ParseError", `${quote(o).slice(0, 220)} isn't a number`);
    return n;
  }
  const what = o => (typeof o === "string" ? "text" : "list");

  // ---- built-in operations, called by CALLB with (args, element type, vm)
  const BUILTINS = {
    "io.input": (a, t, vm) => vm.input,
    "math.sqrt": a => Math.sqrt(num(a[0])),
    "math.floor": a => Math.floor(num(a[0])),
    "math.ceil": a => Math.ceil(num(a[0])),
    "math.round": a => roundAway(num(a[0])),
    "math.pow": a => Math.pow(num(a[0]), num(a[1])),
    "math.absi": a => (a[0] < 0 ? subI(0, a[0]) : a[0]),
    "math.absr": a => Math.abs(num(a[0])),
    "math.maxi": a => (a[0] > a[1] ? a[0] : a[1]),
    "math.mini": a => (a[0] < a[1] ? a[0] : a[1]),
    "math.maxr": a => (Number.isNaN(a[0]) || Number.isNaN(a[1]) ? NaN : a[0] > a[1] ? a[0] : a[1]),
    "math.minr": a => (Number.isNaN(a[0]) || Number.isNaN(a[1]) ? NaN : a[0] < a[1] ? a[0] : a[1]),
    "s.upper": a => a[0].replace(/[a-z]+/g, c => c.toUpperCase()),
    "s.lower": a => a[0].replace(/[A-Z]+/g, c => c.toLowerCase()),
    "s.trim": a => a[0].replace(WS, ""),
    "s.has": a => a[0].includes(a[1]),
    "s.starts": a => a[0].startsWith(a[1]),
    "s.ends": a => a[0].endsWith(a[1]),
    "s.find": a => a[0].indexOf(a[1]),
    "s.replace": a => { if (a[1] === "") throw rt("ArgumentError", "can't replace empty text"); return a[0].split(a[1]).join(a[2]); },
    "s.repeat": a => {
      if (a[1] < 0) throw rt("ArgumentError", `can't repeat text ${a[1]} times`);
      if (a[0].length * a[1] > 100000000) throw rt("OutOfMemoryError", "this text would be too long");
      return a[0].repeat(a[1]);
    },
    "s.split": a => (a[1] === "" ? [a[0]] : a[0].split(a[1])),
    "l.has": (a, t, vm) => a[0].some(x => eqV(vm.types, t, x, a[1])),
    "l.find": (a, t, vm) => a[0].findIndex(x => eqV(vm.types, t, x, a[1])),
    "l.join": (a, t, vm) => a[0].map(x => fmtV(vm.types, t, x, false)).join(a[1]),
    "l.add": a => { a[0].push(a[1]); },
    "l.insert": a => {
      if (a[1] < 0 || a[1] > a[0].length) throw rt("IndexError", `can't insert at ${a[1]} in a list of size ${a[0].length}`);
      a[0].splice(a[1], 0, a[2]);
    },
    "l.remove": a => {
      if (a[1] < 0 || a[1] >= a[0].length) throw rt("IndexError", `index ${a[1]} is outside the list (size ${a[0].length})`);
      a[0].splice(a[1], 1);
    },
    "l.pop": a => { if (!a[0].length) throw rt("EmptyListError", "can't pop from an empty list"); return a[0].pop(); },
    "l.clear": a => { a[0].length = 0; },
    "l.reversed": (a, t, vm) => a[0].map(x => copyV(vm.types, t, x)).reverse(),
    "l.sorted": a => a[0].slice().sort((x, y) => (x < y ? -1 : x > y ? 1 : 0)),
    "l.sumi": a => { let s = 0; for (const x of a[0]) s = addI(s, x); return s; },
    "l.sumr": a => { let s = 0; for (const x of a[0]) s += num(x); return s; },
    "l.min": a => {
      if (!a[0].length) throw rt("EmptyListError", "can't take the min of an empty list");
      let m = a[0][0];
      for (const x of a[0]) { if (Number.isNaN(x)) return NaN; if (x < m) m = x; }
      return m;
    },
    "l.max": a => {
      if (!a[0].length) throw rt("EmptyListError", "can't take the max of an empty list");
      let m = a[0][0];
      for (const x of a[0]) { if (Number.isNaN(x)) return NaN; if (x > m) m = x; }
      return m;
    }
  };
  const BUILTIN_LIST = Object.keys(BUILTINS);
  const BUILTIN_FNS = BUILTIN_LIST.map(n => BUILTINS[n]);
  const BUILTIN_ID = {};
  BUILTIN_LIST.forEach((n, i) => { BUILTIN_ID[n] = i; });

  // ===================================================================== seed compiler
  // Turns the checked syntax tree into a seed. Names become numbered slots, control flow
  // becomes jumps, and every safety check is a single instruction or a short sequence.
  class SeedCompiler {
    constructor(chk) {
      this.chk = chk;
      this.types = []; this.typeIds = new Map();
      this.consts = []; this.constIds = new Map();
      this.fns = []; this.fnIds = new Map(); this.initIds = new Map();
      this.cur = null; this.curFn = null;
    }
    tid(t) {
      const key = tname(t);
      if (this.typeIds.has(key)) return this.typeIds.get(key);
      const id = this.types.length;
      this.typeIds.set(key, id);
      const d = { k: { int: "int", double: "real", bool: "bool", string: "text", list: "list", struct: "shape", void: "nothing" }[t.k] };
      this.types.push(d);
      if (t.k === "list") d.elem = this.tid(t.elem);
      if (t.k === "struct") { d.name = t.name; d.fields = t.fields.map(f => [f.name, this.tid(f.t)]); }
      return id;
    }
    k(v) {
      const key = typeof v + ":" + String(v);
      if (!this.constIds.has(key)) { this.constIds.set(key, this.consts.length); this.consts.push(v); }
      return this.constIds.get(key);
    }

    compile() {
      const chk = this.chk;
      const all = chk.funcList.concat(chk.methodList);
      this.fns.push(null);
      for (const f of all) { this.fnIds.set(f, this.fns.length); this.fns.push(null); }
      for (const st of chk.structList) { this.initIds.set(st.name, this.fns.length); this.fns.push(null); }
      for (const f of all) this.fns[this.fnIds.get(f)] = this.compileFn(f);
      for (const st of chk.structList) this.fns[this.initIds.get(st.name)] = this.compileInit(st);
      this.fns[0] = this.compileMain(chk.main);
      return { magic: "indigent-seed", version: SEED_VERSION, types: this.types, consts: this.consts, fns: this.fns };
    }

    ctx(name, short, kind, line) {
      return { name, short, kind, code: [], lines: [], scopes: [new Map()], nslots: 0, names: [], loops: [], line, gives: null };
    }
    pack(c, params) { return { name: c.name, short: c.short, kind: c.kind, params, slots: c.nslots, code: c.code, lines: c.lines, names: c.names }; }
    slot(name) { const c = this.cur; const s = c.nslots++; c.names.push(name); c.scopes[c.scopes.length - 1].set(name, s); return s; }
    hidden(name) { const c = this.cur; const s = c.nslots++; c.names.push(name); return s; }
    find(name) {
      const sc = this.cur.scopes;
      for (let i = sc.length - 1; i >= 0; i--) if (sc[i].has(name)) return sc[i].get(name);
      throw new Error("internal: no slot for " + name);
    }
    emit(op, ...a) {
      const c = this.cur;
      const at = c.code.length;
      c.code.push(op, ...a);
      c.lines.push(c.line, ...a.map(() => 0));
      return at;
    }
    here() { return this.cur.code.length; }
    patch(at, to) { this.cur.code[at + 1] = to === undefined ? this.here() : to; }
    copyIf(t) { if (t.k === "struct") this.emit(COPY, this.tid(t)); }
    def(t) {
      switch (t.k) {
        case "int": case "double": this.emit(INT, 0); return;
        case "bool": this.emit(CONST, this.k(false)); return;
        case "string": this.emit(CONST, this.k("")); return;
        case "list": this.emit(LIST, 0); return;
        case "struct": this.emit(CALL, this.initIds.get(t.name), 0); return;
      }
    }

    compileMain(stmts) {
      this.cur = this.ctx("top level", "top level", "main", 1);
      this.curFn = null;
      for (const s of stmts) this.st(s);
      this.emit(RET);
      return this.pack(this.cur, 0);
    }

    compileInit(st) {
      this.cur = this.ctx(`${st.name} defaults`, st.name, "init", st.decl.line);
      this.curFn = null;
      for (const f of st.fields) {
        this.cur.line = f.node.line;
        if (f.def) { this.expr(f.def); this.copyIf(f.t); } else this.def(f.t);
      }
      this.emit(MAKE, this.tid(st), st.fields.length);
      this.emit(RETV);
      return this.pack(this.cur, 0);
    }

    compileFn(f) {
      const who = (f.owner ? f.owner.name + "." : "") + f.name;
      const c = this.cur = this.ctx(who, f.name, f.owner ? "method" : "fn", f.line);
      this.curFn = f;
      if (f.owner) this.slot("self");
      for (const p of f.params) this.slot(p.name);
      const nparams = c.nslots;
      for (const r of f.req) {
        c.line = r.line;
        this.expr(r.cond);
        c.line = r.line;
        const j = this.emit(JT, 0);
        this.emit(CONST, this.k(`${who} needs ${r.text}`));
        this.emit(FAIL, this.k("NeedsError"), 1);
        this.patch(j);
      }
      if (f.gives.length) {
        const shadow = new Map();
        for (const p of f.params) if (p.mut) {
          const s = this.hidden("_" + p.name);
          this.emit(LOAD, this.find(p.name));
          this.copyIf(p.t);
          this.emit(STORE, s);
          shadow.set(p.name, s);
        }
        c.gives = { result: this.hidden("result"), shadow, exits: [] };
      }
      c.scopes.push(new Map());
      for (const s of f.body.body) this.st(s);
      c.scopes.pop();
      if (c.gives) {
        for (const j of c.gives.exits) this.patch(j);
        c.scopes.push(new Map([["result", c.gives.result], ...c.gives.shadow]));
        for (const g of f.gives) {
          c.line = g.line;
          this.expr(g.cond);
          c.line = g.line;
          const j = this.emit(JT, 0);
          this.emit(CONST, this.k(`${who} promised ${g.text}, but returned `));
          this.emit(LOAD, c.gives.result);
          this.emit(STRN, this.tid(f.ret));
          this.emit(CONCAT);
          this.emit(FAIL, this.k("GivesError"), 1);
          this.patch(j);
        }
        c.scopes.pop();
        this.emit(LOAD, c.gives.result);
        this.emit(RETV);
      } else this.emit(RET);
      return this.pack(c, nparams);
    }

    // ---- statements
    st(s) {
      const c = this.cur;
      const L = s.line || c.line;
      c.line = L;
      const at = () => { c.line = L; };
      switch (s.k) {
        case "Block":
          c.scopes.push(new Map());
          for (const x of s.body) this.st(x);
          c.scopes.pop();
          return;
        case "Decl": {
          if (s.init) { this.expr(s.init); at(); this.copyIf(s.vt); } else this.def(s.vt);
          at();
          this.emit(STORE, this.slot(s.name));
          return;
        }
        case "Assign": this.assign(s, at); return;
        case "ExprStmt":
          this.expr(s.e);
          at();
          if (s.e.t.k !== "void") this.emit(POP);
          return;
        case "Fail":
          this.expr(s.msg); at();
          this.emit(FAIL, this.k("FailError"), 0);
          return;
        case "If": {
          this.expr(s.cond); at();
          const jf = this.emit(JF, 0);
          this.st(s.then);
          if (s.els) {
            at();
            const je = this.emit(JMP, 0);
            this.patch(jf);
            this.st(s.els);
            this.patch(je);
          } else this.patch(jf);
          return;
        }
        case "While": {
          const top = this.here();
          this.expr(s.cond); at();
          const jf = this.emit(JF, 0);
          const loop = { breaks: [], conts: [] };
          c.loops.push(loop);
          this.st(s.body);
          c.loops.pop();
          at();
          loop.conts.forEach(j => this.patch(j, top));
          this.emit(JMP, top);
          this.patch(jf);
          loop.breaks.forEach(j => this.patch(j));
          return;
        }
        case "For": {
          c.scopes.push(new Map());
          const loop = { breaks: [], conts: [] };
          if (s.range) {
            const r = s.range;
            this.expr(r.lo); at();
            const i = this.slot(s.names[0]);
            this.emit(STORE, i);
            this.expr(r.hi); at();
            const h = this.hidden("_end");
            this.emit(STORE, h);
            if (r.step) { this.expr(r.step); at(); } else this.emit(INT, 1);
            const stp = this.hidden("_step");
            this.emit(STORE, stp);
            this.emit(LOAD, stp);
            this.emit(STEPCHK);
            const top = this.here();
            this.emit(RANGETEST, i, h, stp, r.incl ? 1 : 0);
            const jf = this.emit(JF, 0);
            c.loops.push(loop);
            this.st(s.body);
            c.loops.pop();
            at();
            loop.conts.forEach(j => this.patch(j));
            this.emit(LOAD, i); this.emit(LOAD, stp); this.emit(ADDR); this.emit(STORE, i);
            this.emit(JMP, top);
            this.patch(jf);
          } else {
            this.expr(s.iter); at();
            const a = this.hidden("_items");
            this.emit(STORE, a);
            this.emit(INT, 0);
            const n = this.hidden("_at");
            this.emit(STORE, n);
            const v = this.slot(s.names[s.names.length - 1]);
            const ix = s.names.length > 1 ? this.slot(s.names[0]) : -1;
            const top = this.here();
            this.emit(LOAD, n); this.emit(LOAD, a); this.emit(LEN); this.emit(LT);
            const jf = this.emit(JF, 0);
            this.emit(LOAD, a); this.emit(LOAD, n); this.emit(GETI);
            this.copyIf(s.vt);
            this.emit(STORE, v);
            if (ix >= 0) { this.emit(LOAD, n); this.emit(STORE, ix); }
            c.loops.push(loop);
            this.st(s.body);
            c.loops.pop();
            at();
            loop.conts.forEach(j => this.patch(j));
            this.emit(LOAD, n); this.emit(INT, 1); this.emit(ADDR); this.emit(STORE, n);
            this.emit(JMP, top);
            this.patch(jf);
          }
          loop.breaks.forEach(j => this.patch(j));
          c.scopes.pop();
          return;
        }
        case "Return":
          if (c.kind === "main") { this.emit(RET); return; }
          if (s.value) {
            this.expr(s.value); at();
            if (c.gives) { this.emit(STORE, c.gives.result); c.gives.exits.push(this.emit(JMP, 0)); }
            else this.emit(RETV);
          } else this.emit(RET);
          return;
        case "Break": c.loops[c.loops.length - 1].breaks.push(this.emit(JMP, 0)); return;
        case "Continue": c.loops[c.loops.length - 1].conts.push(this.emit(JMP, 0)); return;
      }
      throw new Error("seed compiler: unknown statement " + s.k);
    }

    fieldIndex(e) {
      const owner = e.k === "Field" ? this.curFn.owner : e.obj.t;
      return owner.fields.indexOf(e.field);
    }

    assign(s, at) {
      const t = s.target, compound = s.op !== "=";
      const opcode = () => {
        at();
        if (s.mode === "concat") { if (s.value.t.k !== "string") this.emit(STR, this.tid(s.value.t)); return CONCAT; }
        return OP[{ "+": "ADD", "-": "SUB", "*": "MUL", "/": "DIV", "%": "MOD" }[s.op[0]] + (s.mode === "int" ? "I" : "R")];
      };
      const value = () => { this.expr(s.value); at(); this.copyIf(s.tt); };
      switch (t.k) {
        case "Name": {
          const sl = this.find(t.name);
          if (compound) { at(); this.emit(LOAD, sl); this.expr(s.value); this.emit(opcode()); }
          else value();
          at(); this.emit(STORE, sl);
          return;
        }
        case "Field": case "Member": {
          if (t.k === "Field") { at(); this.emit(LOAD, 0); } else this.expr(t.obj);
          const fi = this.fieldIndex(t);
          if (compound) { at(); this.emit(DUP); this.emit(GETF, fi); this.expr(s.value); this.emit(opcode()); }
          else value();
          at(); this.emit(SETF, fi);
          return;
        }
        case "Index":
          this.expr(t.obj); this.expr(t.index);
          if (compound) { c_line(this, t.line); this.emit(DUP2); this.emit(GETI); this.expr(s.value); this.emit(opcode()); }
          else value();
          c_line(this, t.line); this.emit(SETI);
          return;
        case "Self":
          at(); this.emit(LOAD, 0); value(); this.emit(SETALL);
          return;
      }
      throw new Error("seed compiler: can't assign to " + t.k);
    }

    // ---- expressions
    expr(e) {
      const c = this.cur;
      const L = e.line || c.line;
      const em = (...a) => { c.line = L; return this.emit(...a); };
      switch (e.k) {
        case "Int": em(INT, e.v); return;
        case "Double": case "Str": case "Bool": em(CONST, this.k(e.v)); return;
        case "Interp": {
          let n = 0;
          for (const p of e.parts) {
            if (typeof p === "string") { if (!p) continue; em(CONST, this.k(p)); }
            else { this.expr(p); if (p.t.k !== "string") em(STR, this.tid(p.t)); }
            if (n++) em(CONCAT);
          }
          if (!n) em(CONST, this.k(""));
          return;
        }
        case "Name": em(LOAD, this.find(e.name)); return;
        case "Field": em(LOAD, 0); em(GETF, this.fieldIndex(e)); return;
        case "Self": em(LOAD, 0); return;
        case "Unary":
          this.expr(e.e);
          em(e.op === "!" ? NOT : e.t.k === "int" ? NEGI : NEGR);
          return;
        case "As": {
          this.expr(e.e);
          const from = e.e.t.k, to = e.t.k;
          if (to === "string") { if (from !== "string") em(STR, this.tid(e.e.t)); }
          else if (from === "string") em(to === "int" ? PARSEI : PARSER);
          else if (to === "int" && from === "double") em(TOINT);
          return;
        }
        case "Bin": {
          if (e.op === "&&" || e.op === "||") {
            this.expr(e.l);
            const j = em(e.op === "&&" ? JFK : JTK, 0);
            this.expr(e.r);
            this.patch(j);
            return;
          }
          this.expr(e.l);
          if (e.mode === "concat" && e.l.t.k !== "string") em(STR, this.tid(e.l.t));
          this.expr(e.r);
          if (e.mode === "concat") { if (e.r.t.k !== "string") em(STR, this.tid(e.r.t)); em(CONCAT); return; }
          if (e.mode === "int" || e.mode === "double") {
            em(OP[{ "+": "ADD", "-": "SUB", "*": "MUL", "/": "DIV", "%": "MOD" }[e.op] + (e.mode === "int" ? "I" : "R")]);
            return;
          }
          if (e.mode === "deep") { em(e.op === "==" ? EQD : NED, this.tid(e.l.t)); return; }
          em({ "<": LT, "<=": LE, ">": GT, ">=": GE, "==": EQ, "!=": NE }[e.op]);
          return;
        }
        case "Cond": {
          this.expr(e.c);
          const jf = em(JF, 0);
          this.expr(e.a);
          const je = em(JMP, 0);
          this.patch(jf);
          this.expr(e.b);
          this.patch(je);
          return;
        }
        case "Index": this.expr(e.obj); this.expr(e.index); em(GETI); return;
        case "Slice": this.expr(e.obj); this.expr(e.lo); this.expr(e.hi); em(SLICE, e.incl ? 1 : 0, this.tid(e.obj.t)); return;
        case "Member":
          if (e.builtin === "len" || e.builtin === "slen") { this.expr(e.obj); em(LEN); return; }
          if (e.builtin === "math.pi") { em(CONST, this.k(Math.PI)); return; }
          if (e.builtin === "math.e") { em(CONST, this.k(Math.E)); return; }
          this.expr(e.obj);
          em(GETF, this.fieldIndex(e));
          return;
        case "Call": this.call(e, em); return;
        case "ListLit":
          for (const x of e.items) { this.expr(x); c.line = L; this.copyIf(e.t.elem); }
          em(LIST, e.items.length);
          return;
        case "StructLit": {
          for (const f of e.t.fields) {
            const init = e.inits.find(i => i.name === f.name);
            if (init) { this.expr(init.value); c.line = L; this.copyIf(f.t); }
            else if (f.def) { this.expr(f.def); c.line = L; this.copyIf(f.t); }
            else { c.line = L; this.def(f.t); }
          }
          em(MAKE, this.tid(e.t), e.t.fields.length);
          return;
        }
        case "Match": {
          this.expr(e.subj);
          const s = this.hidden("_match");
          em(STORE, s);
          const ends = [];
          const litOp = p => (p.vt === "int" ? [INT, p.v] : [CONST, this.k(p.v)]);
          e.arms.forEach((arm, i) => {
            if (i === e.arms.length - 1 || !arm.pats) { this.expr(arm.e); return; }
            const toBody = [];
            for (const p of arm.pats) {
              if (p.k === "range") {
                em(LOAD, s); em(...litOp(p.lo)); em(GE);
                const skip = em(JF, 0);
                em(LOAD, s); em(...litOp(p.hi)); em(p.incl ? LE : LT);
                toBody.push(em(JT, 0));
                this.patch(skip);
              } else {
                em(LOAD, s); em(...litOp(p)); em(EQ);
                toBody.push(em(JT, 0));
              }
            }
            const next = em(JMP, 0);
            toBody.forEach(j => this.patch(j));
            this.expr(arm.e);
            ends.push(em(JMP, 0));
            this.patch(next);
          });
          ends.forEach(j => this.patch(j));
          return;
        }
      }
      throw new Error("seed compiler: unknown expression " + e.k);
    }

    call(e, em) {
      const c = this.cur;
      if (e.fn) {
        e.args.forEach((a, i) => { this.expr(a); c.line = e.line; this.copyIf(e.fn.params[i].t); });
        em(CALL, this.fnIds.get(e.fn), e.args.length);
        return;
      }
      if (e.method) {
        if (e.implicit) em(LOAD, 0); else this.expr(e.callee.obj);
        e.args.forEach((a, i) => { this.expr(a); c.line = e.line; this.copyIf(e.method.params[i].t); });
        em(CALL, this.fnIds.get(e.method), e.args.length + 1);
        return;
      }
      switch (e.builtin) {
        case "print": case "write":
          if (e.args.length) { this.expr(e.args[0]); if (e.args[0].t.k !== "string") em(STR, this.tid(e.args[0].t)); }
          else em(CONST, this.k(""));
          em(e.builtin === "print" ? SAY : WRITE);
          return;
        case "assert": {
          this.expr(e.args[0]);
          const j = em(JT, 0);
          if (e.args[1]) this.expr(e.args[1]); else em(CONST, this.k("check failed"));
          em(FAIL, this.k("CheckError"), 0);
          this.patch(j);
          return;
        }
        case "fill":
          this.expr(e.args[0]); this.expr(e.args[1]);
          em(FILL, this.tid(e.args[1].t));
          return;
      }
      let name = e.builtin;
      if (name === "input") name = "io.input";
      if (name === "math.abs" || name === "math.max" || name === "math.min") name += e.t.k === "int" ? "i" : "r";
      if (name === "l.sum") name += e.t.k === "int" ? "i" : "r";
      const recv = name.startsWith("s.") || name.startsWith("l.");
      let elemT = -1;
      if (recv) {
        this.expr(e.callee.obj);
        if (name.startsWith("l.")) elemT = this.tid(e.callee.obj.t.elem);
      }
      e.args.forEach((a, i) => {
        this.expr(a);
        if ((name === "l.add" && i === 0) || (name === "l.insert" && i === 1)) { c.line = e.line; this.copyIf(e.callee.obj.t.elem); }
      });
      em(CALLB, BUILTIN_ID[name], e.args.length + (recv ? 1 : 0), elemT);
    }
  }
  function c_line(comp, line) { if (line) comp.cur.line = line; }

  // ===================================================================== the Indigent VM
  // A stack machine. Each call gets a frame with its own slots; the VM keeps its own call
  // stack, so deep recursion is limited by MAX_DEPTH rather than by the host.
  class VM {
    constructor(seed, out, input) {
      this.input = input || "";
      if (!seed || seed.magic !== "indigent-seed") throw new Error("this isn't an Indigent seed");
      if (seed.version !== SEED_VERSION) throw new Error(`this seed is version ${seed.version}; this VM runs version ${SEED_VERSION}`);
      this.types = seed.types; this.consts = seed.consts; this.fns = seed.fns;
      this.out = out; this.steps = 0;
    }

    run(maxSteps) {
      const fns = this.fns, consts = this.consts, types = this.types, out = this.out;
      const limit = maxSteps || Infinity;
      const stack = [];
      const frames = [];
      let fn = fns[0], code = fn.code, locals = new Array(fn.slots), pc = 0, at = 0, steps = 0;
      let frame = { fn, locals, pc: 0, callLine: 0 };
      frames.push(frame);
      const bad = (kind, msg) => { throw rt(kind, msg); };
      try {
        for (;;) {
          at = pc;
          if (++steps > limit) bad("StepLimit", `stopped after ${limit.toLocaleString("en")} steps`);
          switch (code[pc]) {
            case HALT: return;
            case CONST: stack.push(consts[code[pc + 1]]); pc += 2; break;
            case INT: stack.push(code[pc + 1]); pc += 2; break;
            case POP: stack.pop(); pc += 1; break;
            case DUP: stack.push(stack[stack.length - 1]); pc += 1; break;
            case DUP2: { const n = stack.length; stack.push(stack[n - 2], stack[n - 1]); pc += 1; break; }
            case LOAD: stack.push(locals[code[pc + 1]]); pc += 2; break;
            case STORE: locals[code[pc + 1]] = stack.pop(); pc += 2; break;
            case GETF: stack.push(stack.pop()[code[pc + 1]]); pc += 2; break;
            case SETF: { const v = stack.pop(); stack.pop()[code[pc + 1]] = v; pc += 2; break; }
            case GETI: {
              const i0 = stack.pop(), o = stack.pop(), i = i0 < 0 ? i0 + o.length : i0;
              if (i < 0 || i >= o.length) bad("IndexError", `index ${i0} is outside the ${what(o)} (size ${o.length})`);
              stack.push(o[i]); pc += 1; break;
            }
            case SETI: {
              const v = stack.pop(), i0 = stack.pop(), o = stack.pop(), i = i0 < 0 ? i0 + o.length : i0;
              if (i < 0 || i >= o.length) bad("IndexError", `index ${i0} is outside the list (size ${o.length})`);
              o[i] = v; pc += 1; break;
            }
            case LEN: stack.push(stack.pop().length); pc += 1; break;
            case SLICE: {
              const b = stack.pop(), a = stack.pop(), o = stack.pop();
              const end = code[pc + 1] ? b + 1 : b;
              if (a < 0 || end > o.length || a > end) bad("IndexError", `slice ${a}..<${end} is outside the ${what(o)} (size ${o.length})`);
              let r = o.slice(a, end);
              const d = types[code[pc + 2]];
              if (d.k === "list" && needsCopy(types, d.elem)) r = r.map(x => copyV(types, d.elem, x));
              stack.push(r); pc += 3; break;
            }
            case ADDI: { const b = stack.pop(); stack.push(addI(stack.pop(), b)); pc += 1; break; }
            case SUBI: { const b = stack.pop(); stack.push(subI(stack.pop(), b)); pc += 1; break; }
            case MULI: { const b = stack.pop(); stack.push(mulI(stack.pop(), b)); pc += 1; break; }
            case DIVI: {
              const b = stack.pop(), a = stack.pop();
              if (b === 0) bad("DivideByZeroError", "division by zero");
              stack.push(chk64(big(a) / big(b))); pc += 1; break;
            }
            case MODI: {
              const b = stack.pop(), a = stack.pop();
              if (b === 0) bad("DivideByZeroError", "division by zero");
              stack.push(canon(big(a) % big(b))); pc += 1; break;
            }
            case NEGI: stack.push(subI(0, stack.pop())); pc += 1; break;
            case ADDR: { const b = num(stack.pop()); stack.push(num(stack.pop()) + b); pc += 1; break; }
            case SUBR: { const b = num(stack.pop()); stack.push(num(stack.pop()) - b); pc += 1; break; }
            case MULR: { const b = num(stack.pop()); stack.push(num(stack.pop()) * b); pc += 1; break; }
            case DIVR: { const b = num(stack.pop()); stack.push(num(stack.pop()) / b); pc += 1; break; }
            case MODR: { const b = num(stack.pop()); stack.push(num(stack.pop()) % b); pc += 1; break; }
            case NEGR: stack.push(-num(stack.pop())); pc += 1; break;
            case CONCAT: { const b = stack.pop(); stack.push(stack.pop() + b); pc += 1; break; }
            case LT: { const b = stack.pop(); stack.push(stack.pop() < b); pc += 1; break; }
            case LE: { const b = stack.pop(); stack.push(stack.pop() <= b); pc += 1; break; }
            case GT: { const b = stack.pop(); stack.push(stack.pop() > b); pc += 1; break; }
            case GE: { const b = stack.pop(); stack.push(stack.pop() >= b); pc += 1; break; }
            case EQ: { const b = stack.pop(); stack.push(stack.pop() == b); pc += 1; break; }
            case NE: { const b = stack.pop(); stack.push(stack.pop() != b); pc += 1; break; }
            case EQD: { const b = stack.pop(); stack.push(eqV(types, code[pc + 1], stack.pop(), b)); pc += 2; break; }
            case NED: { const b = stack.pop(); stack.push(!eqV(types, code[pc + 1], stack.pop(), b)); pc += 2; break; }
            case NOT: stack.push(!stack.pop()); pc += 1; break;
            case JMP: pc = code[pc + 1]; break;
            case JF: pc = stack.pop() ? pc + 2 : code[pc + 1]; break;
            case JT: pc = stack.pop() ? code[pc + 1] : pc + 2; break;
            case JFK: if (stack[stack.length - 1]) { stack.pop(); pc += 2; } else pc = code[pc + 1]; break;
            case JTK: if (stack[stack.length - 1]) pc = code[pc + 1]; else { stack.pop(); pc += 2; } break;
            case CALL: {
              const callee = fns[code[pc + 1]], n = code[pc + 2];
              if (frames.length > MAX_DEPTH) bad("StackOverflowError", `calls went too deep in '${callee.short}' — is a stopping case missing?`);
              const nl = new Array(callee.slots);
              for (let i = n - 1; i >= 0; i--) nl[i] = stack.pop();
              frame.pc = pc + 3;
              frame = { fn: callee, locals: nl, pc: 0, callLine: fn.lines[at] };
              frames.push(frame);
              fn = callee; code = fn.code; locals = nl; pc = 0;
              break;
            }
            case RET: case RETV: {
              const v = code[pc] === RETV ? stack.pop() : undefined;
              const isV = code[pc] === RETV;
              frames.pop();
              if (!frames.length) return;
              frame = frames[frames.length - 1];
              fn = frame.fn; code = fn.code; locals = frame.locals; pc = frame.pc;
              if (isV) stack.push(v);
              break;
            }
            case CALLB: {
              const n = code[pc + 2];
              const args = n ? stack.splice(stack.length - n, n) : [];
              const r = BUILTIN_FNS[code[pc + 1]](args, code[pc + 3], this);
              if (r !== undefined) stack.push(r);
              pc += 4; break;
            }
            case STR: stack.push(fmtV(types, code[pc + 1], stack.pop(), false)); pc += 2; break;
            case STRN: stack.push(fmtV(types, code[pc + 1], stack.pop(), true)); pc += 2; break;
            case LIST: case MAKE: {
              const n = code[pc] === LIST ? code[pc + 1] : code[pc + 2];
              stack.push(n ? stack.splice(stack.length - n, n) : []);
              pc += code[pc] === LIST ? 2 : 3; break;
            }
            case COPY: stack.push(copyV(types, code[pc + 1], stack.pop())); pc += 2; break;
            case SETALL: { const v = stack.pop(), o = stack.pop(); for (let i = 0; i < v.length; i++) o[i] = v[i]; pc += 1; break; }
            case FILL: {
              const v = stack.pop(), n = stack.pop();
              if (n < 0) bad("ArgumentError", `can't fill a list with ${n} items`);
              if (n > 50000000) bad("OutOfMemoryError", "not enough memory for this list");
              const t = code[pc + 1], r = new Array(n);
              for (let i = 0; i < n; i++) r[i] = cloneV(types, t, v);
              stack.push(r); pc += 2; break;
            }
            case SAY: out(stack.pop() + "\n"); pc += 1; break;
            case WRITE: out(stack.pop()); pc += 1; break;
            case TOINT: {
              const x = stack.pop();
              if (typeof x === "bigint") { stack.push(x); pc += 1; break; }
              if (!(x >= -9223372036854775808 && x < 9223372036854775808)) bad("OverflowError", `${fmtDouble(x)} doesn't fit in a tal`);
              stack.push(canon(BigInt(Math.trunc(x)))); pc += 1; break;
            }
            case PARSEI: stack.push(textToInt(stack.pop())); pc += 1; break;
            case PARSER: stack.push(textToReal(stack.pop())); pc += 1; break;
            case FAIL: {
              const e = rt(consts[code[pc + 1]], stack.pop());
              e.blameCaller = !!code[pc + 2];
              throw e;
            }
            case STEPCHK: if (stack.pop() === 0) bad("ArgumentError", "a range can't step by 0"); pc += 1; break;
            case RANGETEST: {
              const i = locals[code[pc + 1]], h = locals[code[pc + 2]], s = locals[code[pc + 3]];
              stack.push(s > 0 ? (code[pc + 4] ? i <= h : i < h) : (code[pc + 4] ? i >= h : i > h));
              pc += 5; break;
            }
            default: throw new Error(`bad opcode ${code[pc]} at ${pc} in ${fn.name}`);
          }
        }
      } catch (e) {
        if (e instanceof RuntimeError) {
          if (e.line === undefined) e.line = e.blameCaller ? frame.callLine : fn.lines[at];
          const trace = [];
          const first = e.blameCaller ? frames.length - 2 : frames.length - 1;
          for (let i = first; i >= 1; i--) trace.push({ name: frames[i].fn.name, line: frames[i].callLine });
          e.trace = trace;
        }
        throw e;
      } finally { this.steps = steps; }
    }
  }

  // ===================================================================== disassembler
  function disassemble(seed) {
    const lines = [];
    const T = id => typeName(seed.types, id);
    const show = v => (typeof v === "string" ? quote(v.length > 40 ? v.slice(0, 40) + "…" : v) : typeof v === "number" ? fmtDouble(v) : String(v));
    const pl = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    lines.push(`-- seed v${seed.version}: ${pl(seed.fns.length, "function")}, ${pl(seed.consts.length, "constant")}, ${pl(seed.types.length, "type")}`);
    seed.fns.forEach((f, fi) => {
      const head = f.kind === "main" ? "top level" : f.kind === "init" ? `shape ${f.name}` : `fn ${f.name}`;
      lines.push("");
      lines.push(`${head}   (#${fi}, ${f.params} in, ${f.slots} slots)`);
      let pc = 0, last = -1;
      while (pc < f.code.length) {
        const op = f.code[pc], n = ARITY[op], a = f.code.slice(pc + 1, pc + 1 + n);
        const name = OPS_TABLE[op][0];
        let arg = "";
        switch (op) {
          case CONST: arg = show(seed.consts[a[0]]); break;
          case INT: arg = String(a[0]); break;
          case LOAD: case STORE: arg = `${a[0]}  ${f.names[a[0]]}`; break;
          case GETF: case SETF: arg = `.${a[0]}`; break;
          case SLICE: arg = `${a[0] ? ".." : "..<"}  ${T(a[1])}`; break;
          case EQD: case NED: case STR: case STRN: case COPY: case FILL: arg = T(a[0]); break;
          case JMP: case JF: case JT: case JFK: case JTK: arg = `→ ${String(a[0]).padStart(4, "0")}`; break;
          case CALL: arg = `${seed.fns[a[0]].name}  (${a[1]} in)`; break;
          case CALLB: arg = `${BUILTIN_LIST[a[0]]}  (${a[1]} in)`; break;
          case LIST: arg = `${a[0]} items`; break;
          case MAKE: arg = `${T(a[0])}  (${a[1]} fields)`; break;
          case FAIL: arg = seed.consts[a[0]] + (a[1] ? "  (blames the caller)" : ""); break;
          case RANGETEST: arg = `${f.names[a[0]]} ${a[3] ? ".." : "..<"} ${f.names[a[1]]} by ${f.names[a[2]]}`; break;
          default: arg = a.join(" ");
        }
        const ln = f.lines[pc] !== last ? `L${f.lines[pc]}`.padStart(5) : "     ";
        last = f.lines[pc];
        lines.push(`${ln}  ${String(pc).padStart(4, "0")}  ${name.padEnd(9)} ${arg}`.trimEnd());
        pc += 1 + n;
      }
    });
    return lines.join("\n");
  }

  // ===================================================================== public API
  function seedOf(src) { return new SeedCompiler(compile(src)).compile(); }

  function runSeed(seed, out, opts) {
    const vm = new VM(seed, out || (s => (typeof process !== "undefined" ? process.stdout.write(s) : console.log(s))), opts && opts.input);
    try { vm.run(opts && opts.maxSteps); return { ok: true, steps: vm.steps }; }
    catch (e) {
      if (e instanceof RuntimeError) return { ok: false, phase: "runtime", kind: e.kind, error: e.message, line: e.line, trace: e.trace || [], steps: vm.steps };
      throw e;
    }
  }

  function run(src, out, opts) {
    let seed;
    try { seed = seedOf(src); }
    catch (e) {
      if (e instanceof CompileError) return { ok: false, phase: "compile", error: e.message, line: e.line, col: e.col };
      throw e;
    }
    return runSeed(seed, out, opts);
  }

  function traceText(trace) {
    if (!trace || !trace.length) return "";
    const shown = trace.slice(0, 6).map(t => `  inside ${t.name}, called on line ${t.line}`);
    if (trace.length > 6) shown.push(`  … and ${trace.length - 6} more calls`);
    return "\n" + shown.join("\n");
  }
  const KIND_TEXT = { IndexError: "out of range", OverflowError: "too big", DivideByZeroError: "division by zero", ParseError: "not a number",
    NeedsError: "broken nis", GivesError: "broken tov", FailError: "drun", CheckError: "failed vok", StackOverflowError: "too deep",
    EmptyListError: "empty list", ArgumentError: "bad value", OutOfMemoryError: "out of memory", StepLimit: "too many steps", OutputLimit: "too much output" };
  const kindText = k => KIND_TEXT[k] || k;
  function errorText(r) {
    if (r.phase === "compile") return `line ${r.line}, col ${r.col}: ${r.error}`;
    return `Indigent stopped on line ${r.line} (${kindText(r.kind)}):\n${r.error}${traceText(r.trace)}`;
  }

  // ===================================================================== exports
  const Indigent = { lex, compile, seedOf, run, runSeed, disassemble, errorText, traceText, kindText, fmtDouble, CompileError, RuntimeError, VM, OPS: OPS_TABLE.map(x => x[0]), KEYWORDS: [...KEYWORDS] };
  if (typeof module !== "undefined" && module.exports) module.exports = Indigent;
  else root.Indigent = Indigent;

  // Web Worker mode: the playground runs programs here so the page never freezes.
  if (typeof WorkerGlobalScope !== "undefined" && typeof self !== "undefined" && self instanceof WorkerGlobalScope) {
    self.onmessage = m => {
      let buf = "", total = 0, last = Date.now();
      const flush = () => { if (buf) { self.postMessage({ type: "out", text: buf }); buf = ""; } last = Date.now(); };
      const out = s => {
        total += s.length;
        if (total > 2000000) throw new RuntimeError("OutputLimit", "stopped: the program printed more than 2 MB", undefined);
        buf += s;
        if (buf.length > 8192 || Date.now() - last > 60) flush();
      };
      const t0 = Date.now();
      let r;
      try { r = run(m.data.src, out); }
      catch (e) { r = { ok: false, phase: "internal", error: String(e && e.message || e) }; }
      flush();
      self.postMessage(Object.assign({ type: "done", ms: Date.now() - t0 }, r));
    };
  }

  // Node CLI
  if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
    const fs = require("fs");
    const [cmd, file, ...rest] = process.argv.slice(2);
    const usage = "Usage: node indigent.js run|check|build|dis file.ind|file.seed [-o out.seed]";
    if (!cmd || !file) { console.error(usage); process.exit(2); }
    const raw = fs.readFileSync(file, "utf8");
    const isSeed = /\.seed$/i.test(file);
    const die = e => { console.error(`${file}:${e.line}:${e.col}: error: ${e.message}`); process.exit(1); };
    const getSeed = () => {
      if (isSeed) { try { return JSON.parse(raw); } catch (e) { console.error(`${file} isn't a readable seed`); process.exit(1); } }
      try { return seedOf(raw); } catch (e) { if (e instanceof CompileError) die(e); throw e; }
    };
    if (cmd === "run") {
      const r = runSeed(getSeed(), s => process.stdout.write(s));
      if (!r.ok) { console.error(errorText(r)); process.exit(1); }
    } else if (cmd === "check") { getSeed(); console.log("OK: no errors"); }
    else if (cmd === "dis") { console.log(disassemble(getSeed())); }
    else if (cmd === "build") {
      const oi = rest.indexOf("-o");
      const name = oi >= 0 ? rest[oi + 1] : file.replace(/\.[^.\/\\]+$/, "") + ".seed";
      fs.writeFileSync(name, JSON.stringify(getSeed()));
      console.log(`Planted ${name} — run it with: node indigent.js run ${name}`);
    } else { console.error(usage); process.exit(2); }
  }
})(typeof window !== "undefined" ? window : typeof self !== "undefined" ? self : this);
