// Sprout 3 — a small, statically typed, memory-safe language.
// C#-shaped braces and types, its own ideas: values are fixed unless marked `mut`,
// functions can state `require` contracts, loops run over ranges, `match` must
// cover every case, structs carry methods, and `==` compares values deeply.
//
// Front end: lexer -> parser -> type checker.
// Back ends: a checked interpreter (the playground uses it) and a C code generator
// for native programs. Both check array bounds, int overflow, division by zero,
// contracts and stack depth, and report errors with the same words.
//
// Node CLI:
//   node sprout.js run   program.sp            run with the interpreter
//   node sprout.js check program.sp            type-check only
//   node sprout.js c     program.sp            print the generated C
//   node sprout.js build program.sp [-o name]  build a native program (needs gcc or clang)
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
  const KEYWORDS = new Set(["fn", "mut", "let", "struct", "return", "if", "else", "while", "for", "in", "step",
    "break", "continue", "true", "false", "new", "match", "require", "as", "self", "int", "double", "bool", "string"]);
  const TYPE_KW = new Set(["int", "double", "bool", "string"]);
  const OPS = ["..=", "..", "=>", "==", "!=", "<=", ">=", "&&", "||", "+=", "-=", "*=", "/=", "%=",
    "+", "-", "*", "/", "%", "<", ">", "=", "!", "(", ")", "{", "}", "[", "]", ",", ".", ";", ":", "?"];

  function lex(src, line0, col0) {
    const toks = [];
    let i = 0, line = line0 || 1, col = col0 || 1;
    const adv = n => { for (let k = 0; k < n; k++) { if (src[i] === "\n") { line++; col = 1; } else col++; i++; } };
    while (i < src.length) {
      const c = src[i];
      if (c === "\n" || c === " " || c === "\t" || c === "\r") { adv(1); continue; }
      if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") adv(1); continue; }
      if (c === "/" && src[i + 1] === "*") {
        const L = line, C = col;
        adv(2);
        while (i < src.length && !(src[i] === "*" && src[i + 1] === "/")) adv(1);
        if (i >= src.length) throw new CompileError("this /* comment is never closed with */", L, C);
        adv(2); continue;
      }
      const L = line, C = col, start = i;
      const push = (type, value) => toks.push({ type, value, line: L, col: C, ecol: C + (i - start), start, end: i });
      if (c >= "0" && c <= "9") {
        let j = i, dbl = false;
        while (j < src.length && /[0-9_]/.test(src[j])) j++;
        if (src[j] === "." && /[0-9]/.test(src[j + 1] || "")) { dbl = true; j++; while (j < src.length && /[0-9_]/.test(src[j])) j++; }
        if (/[eE]/.test(src[j] || "") && /[0-9]/.test((/[+-]/.test(src[j + 1] || "") ? src[j + 2] : src[j + 1]) || "")) {
          dbl = true; j++; if (/[+-]/.test(src[j])) j++;
          while (j < src.length && /[0-9]/.test(src[j])) j++;
        }
        if (/[A-Za-z_]/.test(src[j] || "")) throw new CompileError(`'${src.slice(i, j + 1)}' isn't a valid number`, L, C);
        const txt = src.slice(i, j).replace(/_/g, "");
        adv(j - i);
        push(dbl ? "double" : "int", Number(txt));
        continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        let j = i;
        while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
        const w = src.slice(i, j);
        adv(j - i);
        push(KEYWORDS.has(w) ? "kw" : "ident", w);
        continue;
      }
      if (c === "$" && src[i + 1] === '"') throw new CompileError("Sprout strings fill in {values} by themselves — remove the $", L, C);
      if (c === '"') {
        adv(1);
        const parts = [];
        let buf = "";
        for (;;) {
          if (i >= src.length || src[i] === "\n") throw new CompileError("this string is never closed — add a \" before the end of the line", L, C);
          const ch = src[i];
          if (ch === '"') { adv(1); break; }
          if (ch === "\\") {
            const e = src[i + 1];
            const m = { n: "\n", t: "\t", '"': '"', "\\": "\\", r: "\r" };
            if (!(e in m)) throw new CompileError(`unknown escape \\${e || ""} — use \\n, \\t, \\", \\\\ or {{ }} for braces`, line, col);
            buf += m[e]; adv(2); continue;
          }
          if (ch === "{") {
            if (src[i + 1] === "{") { buf += "{"; adv(2); continue; }
            let d = 1, j = i + 1;
            while (j < src.length && d > 0) {
              const x = src[j];
              if (x === "\n") break;
              if (x === '"') { j++; while (j < src.length && src[j] !== '"' && src[j] !== "\n") { if (src[j] === "\\") j++; j++; } }
              else if (x === "{") d++;
              else if (x === "}") d--;
              if (d > 0) j++;
            }
            if (d > 0) throw new CompileError("a { in this string is never closed with } (write {{ for a literal brace)", line, col);
            if (buf) parts.push(buf);
            buf = "";
            parts.push({ code: src.slice(i + 1, j), line, col: col + 1 });
            adv(j + 1 - i); continue;
          }
          if (ch === "}") {
            if (src[i + 1] === "}") { buf += "}"; adv(2); continue; }
            throw new CompileError("a lone } in a string must be written }}", line, col);
          }
          buf += ch; adv(1);
        }
        if (parts.length === 0) push("string", buf);
        else { if (buf) parts.push(buf); push("interp", parts); }
        continue;
      }
      if ((c === "+" && src[i + 1] === "+") || (c === "-" && src[i + 1] === "-"))
        throw new CompileError(`Sprout has no ${c}${c} — write x ${c}= 1`, L, C);
      const op = OPS.find(o => src.startsWith(o, i));
      if (op) { adv(op.length); push("op", op); continue; }
      throw new CompileError(`unexpected character '${c}'`, L, C);
    }
    toks.push({ type: "eof", value: null, line, col, ecol: col, start: i, end: i });
    return toks;
  }

  // ===================================================================== parser
  const PREC = { "||": 1, "&&": 2, "==": 3, "!=": 3, "<": 4, ">": 4, "<=": 4, ">=": 4, "+": 5, "-": 5, "*": 6, "/": 6, "%": 6 };
  const ASSIGN_OPS = ["=", "+=", "-=", "*=", "/=", "%="];

  function describe(t) {
    if (t.type === "eof") return "the end of the program";
    if (t.type === "string" || t.type === "interp") return "a string";
    if (t.type === "int" || t.type === "double") return `the number ${t.value}`;
    return `'${t.value}'`;
  }

  class Parser {
    constructor(toks, src, structNames) {
      this.t = toks; this.p = 0; this.src = src;
      this.structs = structNames || new Set();
      if (!structNames) for (let k = 0; k + 1 < toks.length; k++)
        if (toks[k].type === "kw" && toks[k].value === "struct" && toks[k + 1].type === "ident") this.structs.add(toks[k + 1].value);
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
    semi() {
      if (this.op(";")) return this.next();
      const prev = this.t[this.p - 1];
      if (prev) throw new CompileError("missing ; at the end of this statement", prev.line, prev.ecol);
      this.fail("missing ;");
    }

    // tokens in a type at offset o: base [] or [..] suffixes
    typeAhead(o) {
      let j = o;
      const t = this.peek(j);
      if ((t.type === "kw" && TYPE_KW.has(t.value)) || t.type === "ident") j++;
      else return 0;
      for (;;) {
        if (this.op("[", j) && this.op("]", j + 1)) j += 2;
        else if (this.op("[", j) && this.op("..", j + 1) && this.op("]", j + 2)) j += 3;
        else break;
      }
      return j - o;
    }
    isDecl() {
      const t = this.peek();
      if (t.type === "kw" && TYPE_KW.has(t.value)) return true;
      const n = this.typeAhead(0);
      return n > 0 && this.is("ident", undefined, n);
    }
    baseType() {
      const t = this.next();
      if (!((t.type === "kw" && TYPE_KW.has(t.value)) || t.type === "ident")) this.fail(`expected a type but found ${describe(t)}`, t);
      return { name: t.value, suf: [], line: t.line, col: t.col };
    }
    suffixes(ty) {
      for (;;) {
        if (this.op("[") && this.op("]", 1)) { this.next(); this.next(); ty.suf.push("[]"); }
        else if (this.op("[") && this.op("..", 1) && this.op("]", 2)) { this.next(); this.next(); this.next(); ty.suf.push("[..]"); }
        else break;
      }
      return ty;
    }
    type() { return this.suffixes(this.baseType()); }

    program() {
      const items = [];
      while (!this.is("eof")) items.push(this.topItem());
      return items;
    }
    topItem() {
      if (this.kw("struct")) return this.structDecl();
      if (this.kw("fn")) return this.funcDecl(false);
      if (this.kw("mut") && this.kw("fn", 1)) this.fail("'mut fn' is for methods inside a struct");
      const t = this.peek();
      if (t.type === "ident" && ["static", "public", "void", "class", "using", "namespace", "var"].includes(t.value)) {
        const hint = { static: "functions start with fn: fn int Add(int a, int b) { ... }", public: "struct fields don't need public", void: "a function with no result is written fn Name() { ... }", class: "Sprout has structs (with methods) rather than classes", using: "Sprout needs no using lines", namespace: "Sprout has no namespaces", var: "use let for a fixed value or mut for one that changes" }[t.value];
        this.fail(`'${t.value}' isn't Sprout — ${hint}`, t);
      }
      return this.statement();
    }

    structDecl() {
      const s = this.next();
      const name = this.expect("ident", undefined, "a struct name");
      this.expect("op", "{", "'{'");
      const fields = [], methods = [];
      while (!this.op("}")) {
        if (this.is("eof")) this.fail("this struct is never closed with }", s);
        if (this.kw("fn")) { methods.push(this.funcDecl(false)); continue; }
        if (this.kw("mut") && this.kw("fn", 1)) { this.next(); methods.push(this.funcDecl(true)); continue; }
        if (this.is("ident", "public")) this.fail("struct fields don't need 'public' in Sprout");
        const ty = this.type();
        const f = this.expect("ident", undefined, "a field name");
        if (this.op("(")) this.fail("methods start with fn: fn double Length() { ... }", f);
        let def = null;
        if (this.op("=")) { this.next(); def = this.expr(); }
        fields.push({ type: ty, name: f.value, def, line: f.line, col: f.col });
        this.semi();
      }
      this.next();
      return { k: "Struct", name: name.value, fields, methods, line: name.line, col: name.col };
    }

    funcDecl(isMut) {
      const fnTok = this.next();
      let ret = null;
      const n = this.typeAhead(0);
      if (n && this.is("ident", undefined, n) && this.op("(", n + 1)) ret = this.type();
      const name = this.expect("ident", undefined, "a function name");
      this.expect("op", "(", "'(' after the function name");
      const params = [];
      while (!this.op(")")) {
        const m = this.kw("mut") ? (this.next(), true) : false;
        const ty = this.type();
        const pn = this.expect("ident", undefined, "a parameter name");
        params.push({ type: ty, name: pn.value, mut: m, line: pn.line, col: pn.col });
        if (!this.op(")")) this.expect("op", ",", "',' or ')'");
      }
      this.next();
      const req = [];
      if (this.kw("require")) {
        this.next();
        for (;;) {
          const a = this.peek();
          const cond = this.expr();
          const b = this.t[this.p - 1];
          req.push({ cond, text: this.src.slice(a.start, b.end), line: a.line, col: a.col });
          if (!this.op(",")) break;
          this.next();
        }
      }
      if (!this.op("{")) this.fail("expected '{' to start the function body");
      const body = this.block();
      return { k: "Func", ret, name: name.value, params, req, body, mut: isMut, line: name.line, col: name.col, fnLine: fnTok.line };
    }

    block() {
      const open = this.expect("op", "{", "'{'");
      const body = [];
      while (!this.op("}")) {
        if (this.is("eof")) this.fail("this block is never closed with }", open);
        body.push(this.statement());
      }
      this.next();
      return { k: "Block", body, line: open.line, col: open.col };
    }
    needBlock(what) {
      if (!this.op("{")) this.fail(`${what} needs a { block } — Sprout always uses braces`);
      return this.block();
    }

    statement() {
      const t = this.peek();
      const P = this.pos(t);
      if (this.op("{")) return this.block();
      if (this.kw("if")) return this.ifStmt();
      if (this.kw("while")) {
        this.next();
        const cond = this.expr();
        return { k: "While", cond, body: this.needBlock("while"), ...P };
      }
      if (this.kw("for")) {
        this.next();
        if (this.op("(")) this.fail("Sprout loops read: for i in 0..10 { ... } or for x in items { ... }");
        const names = [this.expect("ident", undefined, "a loop variable name").value];
        if (this.op(",")) { this.next(); names.push(this.expect("ident", undefined, "a second loop variable").value); }
        this.expect("kw", "in", "'in'");
        const a = this.expr();
        let range = null;
        if (this.op("..") || this.op("..=")) {
          const incl = this.next().value === "..=";
          const hi = this.expr();
          let step = null;
          if (this.kw("step")) { this.next(); step = this.expr(); }
          range = { lo: a, hi, incl, step };
        }
        return { k: "For", names, iter: range ? null : a, range, body: this.needBlock("for"), ...P };
      }
      if (this.kw("return")) {
        this.next();
        const value = this.op(";") ? null : this.expr();
        this.semi();
        return { k: "Return", value, ...P };
      }
      if (this.kw("break") || this.kw("continue")) {
        const w = this.next().value;
        this.semi();
        return { k: w === "break" ? "Break" : "Continue", ...P };
      }
      if (this.kw("fn") || this.kw("struct")) this.fail("functions and structs are declared at the top level, not inside a block");
      if (this.kw("let") || (this.kw("mut") && this.is("ident", undefined, 1) && this.op("=", 2))) {
        const m = this.next().value === "mut";
        const nm = this.expect("ident", undefined, "a name");
        this.expect("op", "=", "'=' and a value");
        const init = this.expr();
        this.semi();
        return { k: "Decl", mut: m, type: null, name: nm.value, init, line: nm.line, col: nm.col };
      }
      if (this.kw("mut") || this.isDecl()) {
        const m = this.kw("mut") ? (this.next(), true) : false;
        const ty = this.type();
        const nm = this.expect("ident", undefined, "a variable name");
        let init = null;
        if (this.op("=")) { this.next(); init = this.expr(); }
        if (this.op(",")) this.fail("declare one variable per statement");
        this.semi();
        return { k: "Decl", mut: m, type: ty, name: nm.value, init, line: nm.line, col: nm.col };
      }
      const s = this.simple();
      this.semi();
      return s;
    }

    ifStmt() {
      const t = this.next();
      const cond = this.expr();
      const then = this.needBlock("if");
      let els = null;
      if (this.kw("else")) {
        this.next();
        els = this.kw("if") ? this.ifStmt() : this.needBlock("else");
      }
      return { k: "If", cond, then, els, line: t.line, col: t.col };
    }

    simple() {
      const t = this.peek();
      const e = this.expr();
      const a = this.peek();
      if (a.type === "op" && ASSIGN_OPS.includes(a.value)) {
        this.next();
        return { k: "Assign", op: a.value, target: e, value: this.expr(), line: a.line, col: a.col };
      }
      return { k: "ExprStmt", e, line: t.line, col: t.col };
    }

    expr() {
      const c = this.binary(0);
      if (this.op("?")) {
        const q = this.next();
        const a = this.expr();
        this.expect("op", ":", "':'");
        const b = this.expr();
        return { k: "Cond", c, a, b, line: q.line, col: q.col };
      }
      return c;
    }
    binary(min) {
      let l = this.unary();
      for (;;) {
        const t = this.peek();
        const p = t.type === "op" ? PREC[t.value] : undefined;
        if (!p || p <= min) break;
        this.next();
        const r = this.binary(p);
        l = { k: "Bin", op: t.value, l, r, line: t.line, col: t.col };
      }
      return l;
    }
    unary() {
      const t = this.peek();
      if (this.op("!") || this.op("-")) {
        this.next();
        return { k: "Unary", op: t.value, e: this.unary(), line: t.line, col: t.col };
      }
      if (this.op("(") && this.is("kw", undefined, 1) && TYPE_KW.has(this.peek(1).value) && this.op(")", 2))
        this.fail(`Sprout converts with as: value as ${this.peek(1).value}`);
      return this.postfix();
    }
    postfix() {
      let e = this.primary();
      for (;;) {
        const t = this.peek();
        if (this.op("(")) {
          this.next();
          const args = [];
          while (!this.op(")")) {
            if (this.is("eof")) this.fail("missing )", t);
            args.push(this.expr());
            if (!this.op(")")) this.expect("op", ",", "',' or ')'");
          }
          this.next();
          e = { k: "Call", callee: e, args, line: t.line, col: t.col };
        } else if (this.op("[")) {
          this.next();
          const index = this.expr();
          this.expect("op", "]", "']'");
          e = { k: "Index", obj: e, index, line: t.line, col: t.col };
        } else if (this.op(".")) {
          this.next();
          const n = this.expect("ident", undefined, "a name after '.'");
          e = { k: "Member", obj: e, name: n.value, line: n.line, col: n.col };
        } else if (this.kw("as")) {
          this.next();
          e = { k: "As", e, to: this.type(), line: t.line, col: t.col };
        } else break;
      }
      return e;
    }

    primary() {
      const t = this.next();
      const P = this.pos(t);
      switch (t.type) {
        case "int": return { k: "Int", v: t.value, ...P };
        case "double": return { k: "Double", v: t.value, ...P };
        case "string": return { k: "Str", v: t.value, ...P };
        case "interp": {
          const parts = t.value.map(p => {
            if (typeof p === "string") return p;
            const sub = new Parser(lex(p.code, p.line, p.col), p.code, this.structs);
            if (sub.is("eof")) throw new CompileError("empty {} in a string — write {{}} for literal braces", p.line, p.col);
            const e = sub.expr();
            if (!sub.is("eof")) sub.fail(`unexpected ${describe(sub.peek())} inside { }`);
            return e;
          });
          return { k: "Interp", parts, ...P };
        }
        case "ident":
          if (this.structs.has(t.value) && this.op("{") && (this.op("}", 1) || (this.is("ident", undefined, 1) && this.op(":", 2)))) return this.structLit(t);
          return { k: "Name", name: t.value, ...P };
        case "kw":
          if (t.value === "true" || t.value === "false") return { k: "Bool", v: t.value === "true", ...P };
          if (t.value === "self") return { k: "Self", ...P };
          if (t.value === "new") return this.newExpr(t);
          if (t.value === "match") return this.matchExpr(t);
          if (TYPE_KW.has(t.value)) this.fail(`'${t.value}' is a type; to convert a value write value as ${t.value}`, t);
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
      this.fail(`unexpected ${describe(t)}`, t);
    }

    structLit(t) {
      this.next();
      const inits = [];
      while (!this.op("}")) {
        const f = this.expect("ident", undefined, "a field name");
        this.expect("op", ":", "':'");
        inits.push({ name: f.value, value: this.expr(), line: f.line, col: f.col });
        if (!this.op("}")) this.expect("op", ",", "',' or '}'");
      }
      this.next();
      return { k: "StructLit", name: t.value, inits, line: t.line, col: t.col };
    }

    newExpr(t) {
      const P = this.pos(t);
      const base = this.baseType();
      if (this.op("[") && this.op("..", 1) && this.op("]", 2)) {
        this.next(); this.next(); this.next();
        this.suffixes(base);
        return { k: "NewList", elem: base, ...P };
      }
      if (this.op("[") && !this.op("]", 1)) {
        this.next();
        const size = this.expr();
        this.expect("op", "]", "']'");
        this.suffixes(base);
        return { k: "NewArray", elem: base, size, ...P };
      }
      this.fail("new makes an array or list: new int[10] or new int[..]. Struct values are written Point { x: 1, y: 2 }");
    }

    matchExpr(t) {
      const subj = this.expr();
      const open = this.expect("op", "{", "'{' after the value to match");
      const arms = [];
      while (!this.op("}")) {
        if (this.is("eof")) this.fail("this match is never closed with }", open);
        const at = this.peek();
        let pats = null;
        if (this.kw("else")) this.next();
        else {
          pats = [];
          for (;;) {
            pats.push(this.pattern());
            if (!this.op(",") || this.op("=>", 1)) break;
            if (this.op(",")) this.next();
          }
        }
        this.expect("op", "=>", "'=>'");
        const e = this.expr();
        arms.push({ pats, e, line: at.line, col: at.col });
        if (!this.op("}")) this.expect("op", ",", "',' between cases");
      }
      this.next();
      return { k: "Match", subj, arms, line: t.line, col: t.col };
    }
    lit() {
      const t = this.next();
      let neg = false, n = t;
      if (t.type === "op" && t.value === "-") { neg = true; n = this.next(); }
      if (n.type === "int" || n.type === "double") return { vt: n.type, v: neg ? -n.value : n.value, line: t.line, col: t.col };
      if (neg) this.fail("expected a number after -", n);
      if (n.type === "string") return { vt: "string", v: n.value, line: t.line, col: t.col };
      if (n.type === "kw" && (n.value === "true" || n.value === "false")) return { vt: "bool", v: n.value === "true", line: t.line, col: t.col };
      this.fail("a case must be a fixed value like 3, \"yes\", true or a range like 1..=5", n);
    }
    pattern() {
      const lo = this.lit();
      if (this.op("..") || this.op("..=")) {
        const incl = this.next().value === "..=";
        const hi = this.lit();
        return { k: "range", lo, hi, incl, line: lo.line, col: lo.col };
      }
      return { k: "lit", ...lo };
    }
  }

  // ===================================================================== types
  const T = { int: { k: "int" }, double: { k: "double" }, bool: { k: "bool" }, string: { k: "string" }, void: { k: "void" } };
  const arrT = e => ({ k: "array", elem: e });
  const listT = e => ({ k: "list", elem: e });
  function tname(t) {
    switch (t.k) {
      case "array": return tname(t.elem) + "[]";
      case "list": return tname(t.elem) + "[..]";
      case "struct": return t.name;
      case "void": return "nothing";
      default: return t.k;
    }
  }
  const same = (a, b) => tname(a) === tname(b);
  const isNum = t => t.k === "int" || t.k === "double";
  const isSeq = t => t.k === "array" || t.k === "list";
  const BUILTIN_NAMES = new Set(["print", "write", "assert", "math"]);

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
      let t;
      if (T[s.name] && s.name !== "void") t = T[s.name];
      else if (this.structs.has(s.name)) t = this.structs.get(s.name);
      else {
        const hint = { List: " — a growing list of ints is written int[..]", var: " — use let or mut", void: " — leave the result type out: fn Name() { ... }", char: " — Sprout uses one-letter strings", long: " — Sprout's int is 32-bit", float: " — use double" }[s.name] || "";
        this.err(`there's no type called '${s.name}'${hint}`, s);
      }
      for (const x of s.suf) t = x === "[]" ? arrT(t) : listT(t);
      return t;
    }
    mismatch(from, to, e) {
      let hint = "";
      if (from.k === "double" && to.k === "int") hint = " — convert with as int (drops the fraction)";
      else if (from.k === "string" && isNum(to)) hint = ` — read a number from text with .to${to.k === "int" ? "Int" : "Double"}()`;
      else if (to.k === "string" && from.k !== "void") hint = " — convert with as string, or write \"{value}\"";
      else if (isSeq(from) && isSeq(to) && same(from.elem, to.elem)) hint = from.k === "array" ? " — fixed arrays and growing lists are different types" : " — fixed arrays and growing lists are different types";
      this.err(`type mismatch: expected ${tname(to)} but found ${tname(from)}${hint}`, e);
    }
    assignable(from, to) { return same(from, to) || (from.k === "int" && to.k === "double"); }
    conv(e, to) {
      const t = this.ex(e, to);
      if (!this.assignable(t, to)) this.mismatch(t, to, e);
      return t;
    }
    cond(e, what) {
      const t = this.ex(e);
      if (t.k !== "bool") this.err(`${what || "a condition"} must be true or false, not ${tname(t)}`, e);
    }
    unify(a, b, e, what) {
      if (same(a, b)) return a;
      if (isNum(a) && isNum(b)) return T.double;
      this.err(`${what} must all have the same type: found ${tname(a)} and ${tname(b)}`, e);
    }

    check() {
      // 1. struct names
      for (const it of this.items) if (it.k === "Struct") {
        if (this.structs.has(it.name) || T[it.name]) this.err(`'${it.name}' is already defined`, it);
        const st = { k: "struct", name: it.name, fields: null, methods: new Map(), decl: it };
        this.structs.set(it.name, st);
        this.structList.push(st);
      }
      // 2. fields
      for (const st of this.structList) {
        const seen = new Set();
        st.fields = st.decl.fields.map(f => {
          if (seen.has(f.name)) this.err(`'${st.name}' already has a field called '${f.name}'`, f);
          seen.add(f.name);
          return { name: f.name, t: this.rtype(f.type), def: f.def, node: f };
        });
      }
      const visiting = new Set(), done = new Set();
      const visit = (st, via) => {
        if (done.has(st.name)) return;
        if (visiting.has(st.name)) this.err(`'${st.name}' contains itself through field '${via}' — that would be infinitely big (use a list instead)`, st.decl);
        visiting.add(st.name);
        for (const f of st.fields) if (f.t.k === "struct") visit(f.t, f.name);
        visiting.delete(st.name); done.add(st.name);
      };
      this.structList.forEach(s => visit(s, ""));
      this.structList.forEach(s => this.use(s));
      // 3. signatures
      const sig = (it, owner) => {
        const ret = it.ret ? this.use(this.rtype(it.ret)) : T.void;
        const names = new Set();
        const params = it.params.map(p => {
          if (names.has(p.name)) this.err(`two parameters are called '${p.name}'`, p);
          names.add(p.name);
          return { name: p.name, t: this.use(this.rtype(p.type)), mut: p.mut, node: p };
        });
        return { name: it.name, ret, params, req: it.req, body: it.body, mut: it.mut, owner, decl: it, line: it.line };
      };
      for (const st of this.structList) for (const m of st.decl.methods) {
        if (st.methods.has(m.name)) this.err(`'${st.name}' already has a method called '${m.name}'`, m);
        if (st.fields.some(f => f.name === m.name)) this.err(`'${m.name}' is already a field of ${st.name}`, m);
        const f = sig(m, st);
        st.methods.set(m.name, f);
        this.methodList.push(f);
      }
      for (const it of this.items) if (it.k === "Func") {
        if (this.funcs.has(it.name)) this.err(`there's already a function called '${it.name}'`, it);
        if (this.structs.has(it.name)) this.err(`'${it.name}' is already the name of a struct`, it);
        if (BUILTIN_NAMES.has(it.name)) this.err(`'${it.name}' is built into Sprout — pick another name`, it);
        const f = sig(it, null);
        this.funcs.set(it.name, f);
        this.funcList.push(f);
      }
      // 4. field defaults
      for (const st of this.structList) for (const f of st.fields) if (f.def) {
        this.fn = null; this.self = null; this.scopes = [new Map()];
        this.conv(f.def, f.t);
      }
      // 5. bodies
      for (const f of this.funcList.concat(this.methodList)) {
        this.fn = f; this.self = f.owner; this.loop = 0;
        this.scopes = [new Map()];
        f.params.forEach(p => this.declare(p.name, p.t, p.node, p.mut));
        for (const r of f.req) this.cond(r.cond, "a require condition");
        this.st(f.body);
        if (f.ret.k !== "void" && !returns(f.body)) this.err(`'${f.name}' can reach its end without returning a value (it promises a result of type ${tname(f.ret)})`, f.decl);
      }
      // 6. top level
      this.fn = null; this.self = null; this.loop = 0;
      this.scopes = [new Map()];
      for (const it of this.items) if (it.k !== "Struct" && it.k !== "Func") { this.st(it); this.main.push(it); }
      return this;
    }

    push() { this.scopes.push(new Map()); }
    pop() { this.scopes.pop(); }
    lookup(name) {
      for (let i = this.scopes.length - 1; i >= 0; i--) if (this.scopes[i].has(name)) return this.scopes[i].get(name);
      return null;
    }
    declare(name, t, node, mut) {
      if (this.lookup(name)) this.err(`'${name}' is already declared here — pick another name`, node);
      if (this.self && this.self.fields.some(f => f.name === name)) this.err(`'${name}' is a field of ${this.self.name} — pick another name`, node);
      if (BUILTIN_NAMES.has(name)) this.err(`'${name}' is built into Sprout — pick another name`, node);
      this.scopes[this.scopes.length - 1].set(name, { t, mut: !!mut });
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
            else if (!s.mut) this.err(`'${s.name}' is fixed, so give it a value now: ${tname(t)} ${s.name} = ...; (or declare it mut)`, s);
          }
          s.vt = this.use(t);
          this.declare(s.name, t, s, s.mut);
          return;
        }
        case "Assign": {
          const tt = this.place(s.target);
          s.tt = tt;
          if (s.op === "=") { this.conv(s.value, tt); return; }
          const vt = this.ex(s.value);
          if (s.op === "+=" && tt.k === "string") {
            if (vt.k === "void") this.err("can't add nothing to a string", s.value);
            s.mode = "concat"; return;
          }
          if (s.op === "+=" && tt.k === "list") this.err("to add to a list, call .add(x)", s);
          if (!isNum(tt) || !isNum(vt)) this.err(`'${s.op}' needs numbers, but found ${tname(tt)} and ${tname(vt)}`, s);
          if (tt.k === "int" && vt.k === "double") this.mismatch(vt, tt, s.value);
          s.mode = tt.k;
          return;
        }
        case "ExprStmt":
          if (s.e.k !== "Call" && s.e.k !== "Match") this.err("this value isn't used — a statement must do something, like a call or an assignment", s);
          this.ex(s.e);
          return;
        case "If":
          this.cond(s.cond, "an if condition");
          this.scoped(s.then);
          if (s.els) this.scoped(s.els);
          return;
        case "While":
          this.cond(s.cond, "a while condition");
          this.loop++; this.scoped(s.body); this.loop--;
          return;
        case "For": {
          this.push();
          if (s.range) {
            if (s.names.length > 1) this.err("a range loop has one variable: for i in 0..10", s);
            for (const x of [s.range.lo, s.range.hi, s.range.step]) if (x) { const t = this.ex(x); if (t.k !== "int") this.err(`range bounds and steps must be int, not ${tname(t)}`, x); }
            this.declare(s.names[0], T.int, s, false);
          } else {
            const it = this.ex(s.iter);
            let el;
            if (isSeq(it)) el = it.elem;
            else if (it.k === "string") el = T.string;
            else this.err(`can't loop over a ${tname(it)} — loop over a list, array, string or range like 0..n`, s.iter);
            s.it = it; s.vt = this.use(el);
            if (s.names.length > 1) this.declare(s.names[0], T.int, s, false);
            this.declare(s.names[s.names.length - 1], el, s, false);
          }
          this.loop++; this.scoped(s.body); this.loop--;
          this.pop();
          return;
        }
        case "Return": {
          if (!this.fn) { if (s.value) this.err("top-level code can't return a value — use return; to stop early", s); return; }
          const rt = this.fn.ret;
          if (rt.k === "void") { if (s.value) this.err(`'${this.fn.name}' has no result type, so return can't carry a value`, s); }
          else { if (!s.value) this.err(`'${this.fn.name}' must return a value of type ${tname(rt)}`, s); this.conv(s.value, rt); }
          return;
        }
        case "Break": case "Continue":
          if (!this.loop) this.err(`'${s.k.toLowerCase()}' only works inside a loop`, s);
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
        case "Name": return e.slot.mut ? null : `'${e.name}' is fixed — declare it with mut to change it`;
        case "Field": return this.fn && this.fn.mut ? null : `can't change field '${e.name}' here — only a mut fn can change its struct`;
        case "Self": return this.fn && this.fn.mut ? null : "can't change self here — only a mut fn can change its struct";
        case "Index": return e.obj.t.k === "string" ? "strings can't be changed in place — build a new string" : null;
        case "Member": return e.field ? this.mutWhy(e.obj) : `'${e.name}' can't be changed`;
        default: return "only variables, fields and list items can be changed";
      }
    }

    ex(e, want) { const t = this.ex0(e, want); e.t = t; this.use(t); return t; }
    ex0(e, want) {
      switch (e.k) {
        case "Int": if (e.v > 2147483647) this.err("this number is too big for an int (the largest is 2147483647)", e); return T.int;
        case "Double": return T.double;
        case "Str": return T.string;
        case "Bool": return T.bool;
        case "Interp":
          e.parts.forEach(p => { if (typeof p !== "string" && this.ex(p).k === "void") this.err("this produces nothing, so it can't go in a string", p); });
          return T.string;
        case "Name": {
          const v = this.lookup(e.name);
          if (v) { e.slot = v; return v.t; }
          if (this.self) {
            const f = this.self.fields.find(f => f.name === e.name);
            if (f) { e.k = "Field"; e.field = f; return f.t; }
          }
          if (this.funcs.has(e.name)) this.err(`'${e.name}' is a function — call it with ${e.name}(...)`, e);
          const hint = { Console: " — Sprout prints with print(...)", Math: " — Sprout's maths is math.sqrt(...) and friends", math: " — use it as math.sqrt(...), math.pi" }[e.name] || "";
          this.err(`'${e.name}' isn't defined${hint}`, e);
          break;
        }
        case "Self":
          if (!this.self) this.err("self only exists inside a struct's methods", e);
          return this.self;
        case "Unary": {
          const t = this.ex(e.e);
          if (e.op === "!") { if (t.k !== "bool") this.err(`! needs true or false, not ${tname(t)}`, e); return T.bool; }
          if (!isNum(t)) this.err(`- needs a number, not ${tname(t)}`, e);
          return t;
        }
        case "As": {
          const from = this.ex(e.e), to = this.rtype(e.to);
          if (to.k === "string" && from.k !== "void") return to;
          if (isNum(from) && isNum(to)) return to;
          if (same(from, to)) return to;
          const hint = from.k === "string" && isNum(to) ? ` — use .to${to.k === "int" ? "Int" : "Double"}() to read a number from text` : "";
          this.err(`can't convert ${tname(from)} to ${tname(to)}${hint}`, e);
          break;
        }
        case "Bin": {
          let lt, rt;
          const op = e.op;
          if (e.l.k === "ListLit" && e.r.k !== "ListLit") { rt = this.ex(e.r); lt = this.ex(e.l, isSeq(rt) ? rt : undefined); }
          else { lt = this.ex(e.l); rt = this.ex(e.r, isSeq(lt) ? lt : undefined); }
          const bad = () => this.err(`'${op}' doesn't work on ${tname(lt)} and ${tname(rt)}`, e);
          if (op === "+" && (lt.k === "string" || rt.k === "string")) {
            if (lt.k === "void" || rt.k === "void") bad();
            e.mode = "concat"; return T.string;
          }
          if ("+-*/%".includes(op)) {
            if (!isNum(lt) || !isNum(rt)) { if (op === "+" && isSeq(lt)) this.err("to add to a list, call .add(x)", e); bad(); }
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
            else if (same(lt, rt) && lt.k !== "void") { e.mode = "deep"; }
            else this.err(`can't compare ${tname(lt)} with ${tname(rt)}`, e);
            return T.bool;
          }
          if (op === "&&" || op === "||") { if (lt.k !== "bool" || rt.k !== "bool") bad(); return T.bool; }
          bad();
          break;
        }
        case "Cond": {
          this.cond(e.c, "the condition before ?");
          return this.unify(this.ex(e.a, want), this.ex(e.b, want), e, "both sides of ?:");
        }
        case "Index": {
          const ot = this.ex(e.obj), it = this.ex(e.index);
          if (it.k !== "int") this.err(`positions must be int, not ${tname(it)}`, e.index);
          if (isSeq(ot)) return ot.elem;
          if (ot.k === "string") return T.string;
          this.err(`can't use [ ] on a ${tname(ot)}`, e);
          break;
        }
        case "Member": return this.member(e);
        case "Call": return this.call(e);
        case "ListLit": {
          if (want && isSeq(want)) { e.items.forEach(x => this.conv(x, want.elem)); return want; }
          if (!e.items.length) this.err("can't tell what [] holds here — give it a type, like int[] xs = [];", e);
          let el = this.ex(e.items[0]);
          for (const x of e.items.slice(1)) el = this.unify(el, this.ex(x), x, "list items");
          if (el.k === "void") this.err("a list can't hold nothing", e);
          return arrT(el);
        }
        case "NewArray": {
          const el = this.rtype(e.elem);
          const st = this.ex(e.size);
          if (st.k !== "int") this.err(`an array size must be int, not ${tname(st)}`, e.size);
          e.el = this.use(el);
          return arrT(el);
        }
        case "NewList": return listT(this.use(this.rtype(e.elem)));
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
          if (missing.length) this.err(`${st.name} needs a value for ${missing.map(m => `'${m}'`).join(", ")} (or give the field a default in the struct)`, e);
          return st;
        }
        case "Match": return this.match(e, want);
      }
      this.err("unknown expression", e);
    }

    match(e, want) {
      const st = this.ex(e.subj);
      if (!["int", "double", "string", "bool"].includes(st.k)) this.err(`match works on int, double, string or bool, not ${tname(st)}`, e.subj);
      let rt = null, hasElse = false;
      const seen = new Set();
      e.arms.forEach((arm, i) => {
        if (hasElse) this.err("else must be the last case", arm);
        if (!arm.pats) hasElse = true;
        else for (const p of arm.pats) {
          const ok = v => (isNum(st) && (v.vt === "int" || v.vt === "double")) || v.vt === st.k;
          if (p.k === "range") {
            if (!isNum(st)) this.err("ranges only match numbers", p);
            if (!ok(p.lo) || !ok(p.hi)) this.err("range ends must be numbers", p);
            if (p.hi.v < p.lo.v) this.err("this range is empty — the start is bigger than the end", p);
          } else {
            if (!ok(p)) this.err(`this case is a ${p.vt}, but the value being matched is ${tname(st)}`, p);
            const key = String(p.v);
            if (seen.has(key)) this.err(`the case ${p.vt === "string" ? JSON.stringify(p.v) : key} is already covered above`, p);
            seen.add(key);
          }
        }
        const at = this.ex(arm.e, want);
        rt = rt === null ? at : this.unify(rt, at, arm.e, "the results of a match");
        void i;
      });
      if (!hasElse && !(st.k === "bool" && seen.has("true") && seen.has("false")))
        this.err("this match needs an else case, so that every possible value is handled", e);
      e.st = st;
      return rt;
    }

    member(e) {
      if (e.obj.k === "Name" && e.obj.name === "math" && !this.lookup("math")) {
        if (e.name === "pi" || e.name === "e") { e.builtin = "math." + e.name; return T.double; }
        this.err(`math has no '${e.name}'${MATH_FNS.includes(e.name) ? " — it's a function, add (...)" : ""}`, e);
      }
      const ot = this.ex(e.obj);
      if ((isSeq(ot) || ot.k === "string") && e.name === "length") { e.builtin = ot.k === "string" ? "slen" : "len"; return T.int; }
      if (ot.k === "struct") {
        const f = ot.fields.find(f => f.name === e.name);
        if (f) { e.field = f; return f.t; }
        if (ot.methods.has(e.name)) this.err(`'${e.name}' is a method — call it with ${e.name}(...)`, e);
      }
      let hint = "";
      if (["Length", "Count", "count", "size"].includes(e.name)) hint = " — Sprout uses .length";
      else if (/^[A-Z]/.test(e.name) && ot.k !== "struct") hint = ` — Sprout's built-in methods start with a small letter, like .${e.name[0].toLowerCase() + e.name.slice(1)}`;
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
          const min = c.name === "write" ? 1 : 0;
          if (e.args.length < min || e.args.length > 1) this.err(`${c.name} takes ${min ? "one value" : "zero or one value"} — combine values with "{a} {b}"`, e);
          if (e.args.length && this.ex(e.args[0]).k === "void") this.err("this produces nothing, so there's nothing to print", e.args[0]);
          e.builtin = c.name; return T.void;
        }
        if (c.name === "assert") {
          if (e.args.length < 1 || e.args.length > 2) this.err("assert takes a condition and an optional message", e);
          this.cond(e.args[0], "an assert condition");
          if (e.args[1]) this.conv(e.args[1], T.string);
          e.builtin = "assert"; return T.void;
        }
        if (this.self && this.self.methods.has(c.name)) {
          const m = this.self.methods.get(c.name);
          if (m.mut && !(this.fn && this.fn.mut)) this.err(`'${c.name}' is a mut fn, so it can only be called from another mut fn`, c);
          this.args(e, m.params.map(p => p.t), c.name);
          e.method = m; e.implicit = true;
          return m.ret;
        }
        const f = this.funcs.get(c.name);
        if (!f) this.err(`there's no function called '${c.name}'`, c);
        this.args(e, f.params.map(p => p.t), c.name);
        e.fn = f;
        return f.ret;
      }
      if (c.k !== "Member") this.err("this can't be called", e);
      const on = c.obj;
      if (on.k === "Name" && !this.lookup(on.name)) {
        if (on.name === "math") {
          if (!MATH_FNS.includes(c.name)) this.err(`math has no function '${c.name}'`, c);
          const n = ["max", "min", "pow"].includes(c.name) ? 2 : 1;
          if (e.args.length !== n) this.err(`math.${c.name} takes ${n} value${n === 1 ? "" : "s"}`, e);
          const ts = e.args.map(a => { const t = this.ex(a); if (!isNum(t)) this.err(`math.${c.name} needs a number, not ${tname(t)}`, a); return t; });
          e.builtin = "math." + c.name;
          if (c.name === "abs") return ts[0];
          if (c.name === "max" || c.name === "min") return ts[0].k === "int" && ts[1].k === "int" ? T.int : T.double;
          return T.double;
        }
        if (on.name === "Console") this.err("Sprout prints with print(x) and write(x)", c);
        if (on.name === "Math") this.err(`Sprout's maths lives in math: math.${c.name.toLowerCase()}(...)`, c);
      }
      const ot = this.ex(on);
      if (ot.k === "struct") {
        const m = ot.methods.get(c.name);
        if (m) {
          if (m.mut) { const why = this.mutWhy(on); if (why) this.err(`${why} (${c.name} is a mut fn, so it changes the struct)`, on); }
          this.args(e, m.params.map(p => p.t), c.name);
          e.method = m;
          return m.ret;
        }
      }
      if (ot.k === "string") {
        switch (c.name) {
          case "upper": case "lower": case "trim": return sig("s." + c.name, [], T.string);
          case "contains": case "startsWith": case "endsWith": return sig("s." + c.name, [T.string], T.bool);
          case "indexOf": return sig("s.indexOf", [T.string], T.int);
          case "replace": return sig("s.replace", [T.string, T.string], T.string);
          case "repeat": return sig("s.repeat", [T.int], T.string);
          case "split": this.use(arrT(T.string)); return sig("s.split", [T.string], arrT(T.string));
          case "toInt": return sig("s.toInt", [], T.int);
          case "toDouble": return sig("s.toDouble", [], T.double);
          case "slice":
            if (e.args.length < 1 || e.args.length > 2) this.err("slice takes a start and an optional end", e);
            e.args.forEach(a => this.conv(a, T.int));
            e.builtin = "s.slice"; return T.string;
        }
      }
      if (isSeq(ot)) {
        switch (c.name) {
          case "contains": return sig("l.contains", [ot.elem], T.bool);
          case "indexOf": return sig("l.indexOf", [ot.elem], T.int);
          case "join": return sig("l.join", [T.string], T.string);
        }
        if (ot.k === "list") switch (c.name) {
          case "add": return sig("l.add", [ot.elem], T.void);
          case "insert": return sig("l.insert", [T.int, ot.elem], T.void);
          case "removeAt": return sig("l.removeAt", [T.int], T.void);
          case "pop": return sig("l.pop", [], ot.elem);
          case "clear": return sig("l.clear", [], T.void);
        }
        if (ot.k === "array" && ["add", "insert", "removeAt", "pop", "clear"].includes(c.name))
          this.err(`a fixed array can't ${c.name} — use a growing list: ${tname(ot.elem)}[..]`, c);
      }
      let hint = "";
      if (/^[A-Z]/.test(c.name)) hint = ` — Sprout's built-in methods start with a small letter, like .${c.name[0].toLowerCase() + c.name.slice(1)}()`;
      if (c.name === "ToString") hint = " — write value as string";
      this.err(`${tname(ot)} has no method '${c.name}'${hint}`, c);
    }
  }
  const MATH_FNS = ["sqrt", "floor", "ceil", "round", "abs", "max", "min", "pow"];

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
      case "Return": return true;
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

  // ===================================================================== formatting (mirrored in the C runtime)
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
  function fmt(t, v, nested) {
    switch (t.k) {
      case "int": return String(v);
      case "double": return fmtDouble(v);
      case "bool": return v ? "true" : "false";
      case "string": return nested ? quote(v) : v;
      case "array": case "list": return "[" + v.map(x => fmt(t.elem, x, true)).join(", ") + "]";
      case "struct": return t.fields.length ? `${t.name} { ${t.fields.map(f => `${f.name}: ${fmt(f.t, v[f.name], true)}`).join(", ")} }` : `${t.name} {}`;
    }
    return "?";
  }
  const top = (t, v) => fmt(t, v, false);
  function deepEq(t, a, b) {
    switch (t.k) {
      case "array": case "list":
        if (a === b) return true;
        if (a.length !== b.length) return false;
        for (let i = 0; i < a.length; i++) if (!deepEq(t.elem, a[i], b[i])) return false;
        return true;
      case "struct":
        for (const f of t.fields) if (!deepEq(f.t, a[f.name], b[f.name])) return false;
        return true;
      default: return a === b;
    }
  }

  // ===================================================================== interpreter
  const MAX_DEPTH = 10000;
  class Ret { constructor(v) { this.v = v; } }
  const BRK = { brk: 1 }, CNT = { cnt: 1 };
  const WS = /^[ \t\n\v\f\r]+|[ \t\n\v\f\r]+$/g;

  class Env {
    constructor(parent) { this.v = new Map(); this.parent = parent; }
    get(n) { for (let e = this; e; e = e.parent) if (e.v.has(n)) return e.v.get(n); }
    holder(n) { for (let e = this; e; e = e.parent) if (e.v.has(n)) return e.v; }
  }
  function copy(t, v) {
    if (t.k !== "struct") return v;
    const o = {};
    for (const f of t.fields) o[f.name] = copy(f.t, v[f.name]);
    return o;
  }
  const overflow = line => new RuntimeError("OverflowError", "the result doesn't fit in an int (from -2147483648 to 2147483647)", line);
  const chkI = (r, line) => { if (r > 2147483647 || r < -2147483648) throw overflow(line); return r; };
  const indexFail = (i, n, what, line) => new RuntimeError("IndexError", `index ${i} is outside the ${what} (length ${n})`, line);
  const seqWord = t => t.k === "list" ? "list" : t.k === "string" ? "string" : "array";
  function d2i(x, line) {
    if (Number.isNaN(x) || x <= -2147483649 || x >= 2147483648) throw new RuntimeError("OverflowError", `${fmtDouble(x)} doesn't fit in an int`, line);
    return Math.trunc(x) | 0;
  }
  const roundAway = x => (x < 0 ? -Math.round(-x) : Math.round(x));
  const divZero = line => new RuntimeError("DivideByZeroError", "division by zero", line);

  class Machine {
    constructor(chk, out) { this.chk = chk; this.out = out; this.depth = 0; this.lastFn = null; this.lastLine = 0; }
    run() {
      const env = new Env(null);
      try { for (const s of this.chk.main) this.st(s, env); }
      catch (e) { if (!(e instanceof Ret)) throw e; }
    }
    defV(t) {
      switch (t.k) {
        case "int": case "double": return 0;
        case "bool": return false;
        case "string": return "";
        case "array": case "list": return [];
        case "struct": {
          const o = {};
          for (const f of t.fields) o[f.name] = f.def ? copy(f.t, this.ev(f.def, new Env(null))) : this.defV(f.t);
          return o;
        }
      }
      return null;
    }
    block(s, env) { const e2 = new Env(env); for (const x of s.body) this.st(x, e2); }

    st(s, env) {
      switch (s.k) {
        case "Block": this.block(s, env); return;
        case "Decl":
          env.v.set(s.name, s.init ? copy(s.vt, this.ev(s.init, env)) : this.defV(s.vt));
          return;
        case "Assign": {
          const v = this.ev(s.value, env);
          const ref = this.ref(s.target, env);
          if (s.op === "=") { ref.set(copy(s.tt, v)); return; }
          const old = ref.get();
          if (s.mode === "concat") ref.set(old + top(s.value.t, v));
          else ref.set(this.arith(s.op[0], s.mode, old, v, s.line));
          return;
        }
        case "ExprStmt": this.ev(s.e, env); return;
        case "If":
          if (this.ev(s.cond, env)) this.block(s.then, env);
          else if (s.els) { if (s.els.k === "If") this.st(s.els, env); else this.block(s.els, env); }
          return;
        case "While":
          while (this.ev(s.cond, env)) {
            try { this.block(s.body, env); }
            catch (e) { if (e === BRK) break; if (e !== CNT) throw e; }
          }
          return;
        case "For": {
          if (s.range) {
            const lo = this.ev(s.range.lo, env), hi = this.ev(s.range.hi, env);
            const step = s.range.step ? this.ev(s.range.step, env) : 1;
            if (step === 0) throw new RuntimeError("ArgumentError", "a range can't have step 0", s.line);
            const incl = s.range.incl;
            for (let i = lo; step > 0 ? (incl ? i <= hi : i < hi) : (incl ? i >= hi : i > hi); i += step) {
              const e2 = new Env(env); e2.v.set(s.names[0], i);
              try { this.block(s.body, e2); }
              catch (e) { if (e === BRK) break; if (e !== CNT) throw e; }
            }
            return;
          }
          const it = this.ev(s.iter, env);
          const two = s.names.length > 1;
          for (let i = 0; i < it.length; i++) {
            const e2 = new Env(env);
            if (two) e2.v.set(s.names[0], i);
            e2.v.set(s.names[s.names.length - 1], copy(s.vt, it[i]));
            try { this.block(s.body, e2); }
            catch (e) { if (e === BRK) break; if (e !== CNT) throw e; }
          }
          return;
        }
        case "Return": throw new Ret(s.value ? this.ev(s.value, env) : null);
        case "Break": throw BRK;
        case "Continue": throw CNT;
      }
    }

    ref(e, env) {
      if (e.k === "Name") { const h = env.holder(e.name); return { get: () => h.get(e.name), set: v => h.set(e.name, v) }; }
      if (e.k === "Field") { const o = env.get("self"); return { get: () => o[e.name], set: v => { o[e.name] = v; } }; }
      if (e.k === "Index") {
        const o = this.ev(e.obj, env), i = this.ev(e.index, env);
        if (i < 0 || i >= o.length) throw indexFail(i, o.length, seqWord(e.obj.t), e.line);
        return { get: () => o[i], set: v => { o[i] = v; } };
      }
      if (e.k === "Self") {
        const o = env.get("self");
        return { get: () => o, set: v => { for (const k of Object.keys(v)) o[k] = v[k]; } };
      }
      const o = this.ev(e.obj, env);
      return { get: () => o[e.name], set: v => { o[e.name] = v; } };
    }

    arith(op, mode, a, b, line) {
      if (mode === "int") {
        switch (op) {
          case "+": return chkI(a + b, line);
          case "-": return chkI(a - b, line);
          case "*": return chkI(a * b, line);
          case "/": if (b === 0) throw divZero(line); if (a === -2147483648 && b === -1) throw overflow(line); return Math.trunc(a / b) | 0;
          case "%": if (b === 0) throw divZero(line); return (a % b) | 0;
        }
      }
      switch (op) {
        case "+": return a + b;
        case "-": return a - b;
        case "*": return a * b;
        case "/": return a / b;
        case "%": return a % b;
      }
    }

    ev(e, env) {
      switch (e.k) {
        case "Int": case "Double": case "Str": case "Bool": return e.v;
        case "Interp": { let s = ""; for (const p of e.parts) s += typeof p === "string" ? p : top(p.t, this.ev(p, env)); return s; }
        case "Name": return env.get(e.name);
        case "Field": return env.get("self")[e.name];
        case "Self": return env.get("self");
        case "Unary": {
          const v = this.ev(e.e, env);
          if (e.op === "!") return !v;
          if (e.t.k === "int") { if (v === -2147483648) throw overflow(e.line); return -v | 0; }
          return -v;
        }
        case "As": {
          const v = this.ev(e.e, env);
          if (e.t.k === "string") return top(e.e.t, v);
          if (e.t.k === "int" && e.e.t.k === "double") return d2i(v, e.line);
          return v;
        }
        case "Bin": {
          if (e.op === "&&") return this.ev(e.l, env) && this.ev(e.r, env);
          if (e.op === "||") return this.ev(e.l, env) || this.ev(e.r, env);
          const a = this.ev(e.l, env), b = this.ev(e.r, env);
          switch (e.mode) {
            case "concat": return top(e.l.t, a) + top(e.r.t, b);
            case "int": case "double": return this.arith(e.op, e.mode, a, b, e.line);
            case "deep": { const r = deepEq(e.l.t, a, b); return e.op === "==" ? r : !r; }
            default:
              switch (e.op) {
                case "<": return a < b; case ">": return a > b; case "<=": return a <= b; case ">=": return a >= b;
                case "==": return a === b; case "!=": return a !== b;
              }
          }
          break;
        }
        case "Cond": return this.ev(e.c, env) ? this.ev(e.a, env) : this.ev(e.b, env);
        case "Index": {
          const o = this.ev(e.obj, env), i = this.ev(e.index, env);
          if (i < 0 || i >= o.length) throw indexFail(i, o.length, seqWord(e.obj.t), e.line);
          return o[i];
        }
        case "Member":
          if (e.builtin === "len" || e.builtin === "slen") return this.ev(e.obj, env).length;
          if (e.builtin === "math.pi") return Math.PI;
          if (e.builtin === "math.e") return Math.E;
          return this.ev(e.obj, env)[e.name];
        case "Call":
          if (e.fn) return this.callFn(e.fn, e.args.map((a, i) => copy(e.fn.params[i].t, this.ev(a, env))), null, e.line);
          if (e.method) {
            const recv = e.implicit ? env.get("self") : this.ev(e.callee.obj, env);
            const args = e.args.map((a, i) => copy(e.method.params[i].t, this.ev(a, env)));
            return this.callFn(e.method, args, recv, e.line);
          }
          return this.builtin(e, env);
        case "ListLit": { const el = e.t.elem; return e.items.map(x => copy(el, this.ev(x, env))); }
        case "NewArray": {
          const n = this.ev(e.size, env);
          if (n < 0) throw new RuntimeError("ArgumentError", `an array can't have a negative size (${n})`, e.line);
          if (n > 50000000) throw new RuntimeError("OutOfMemoryError", "not enough memory for this array", e.line);
          const a = new Array(n);
          for (let i = 0; i < n; i++) a[i] = this.defV(e.el);
          return a;
        }
        case "NewList": return [];
        case "StructLit": {
          const o = this.defV(e.t);
          for (const i of e.inits) o[i.name] = copy(i.field.t, this.ev(i.value, env));
          return o;
        }
        case "Match": {
          const s = this.ev(e.subj, env);
          for (const arm of e.arms) {
            if (!arm.pats || arm.pats.some(p => p.k === "range" ? (s >= p.lo.v && (p.incl ? s <= p.hi.v : s < p.hi.v)) : s === p.v))
              return this.ev(arm.e, env);
          }
          return this.ev(e.arms[e.arms.length - 1].e, env);
        }
      }
      throw new Error("internal error: unknown expression " + e.k);
    }

    callFn(f, args, self, line) {
      this.lastFn = f; this.lastLine = line;
      if (++this.depth > MAX_DEPTH) { this.depth = 0; throw stackFail(f, line); }
      const fe = new Env(null);
      if (f.owner) fe.v.set("self", f.mut ? self : self);
      f.params.forEach((p, i) => fe.v.set(p.name, args[i]));
      try {
        for (const r of f.req) if (!this.ev(r.cond, fe)) throw new RuntimeError("RequireError", `${f.owner ? f.owner.name + "." : ""}${f.name} requires ${r.text}`, line);
        this.block(f.body, fe);
        return null;
      } catch (x) { if (x instanceof Ret) return x.v; throw x; }
      finally { if (this.depth > 0) this.depth--; }
    }

    builtin(e, env) {
      const A = e.args.map(a => this.ev(a, env));
      const L = e.line;
      switch (e.builtin) {
        case "print": this.out((A.length ? top(e.args[0].t, A[0]) : "") + "\n"); return null;
        case "write": this.out(top(e.args[0].t, A[0])); return null;
        case "assert": if (!A[0]) throw new RuntimeError("AssertError", A.length > 1 ? A[1] : "assertion failed", L); return null;
        case "math.sqrt": return Math.sqrt(A[0]);
        case "math.floor": return Math.floor(A[0]);
        case "math.ceil": return Math.ceil(A[0]);
        case "math.round": return roundAway(A[0]);
        case "math.pow": return Math.pow(A[0], A[1]);
        case "math.abs":
          if (e.t.k === "int") { if (A[0] === -2147483648) throw overflow(L); return Math.abs(A[0]); }
          return Math.abs(A[0]);
        case "math.max": case "math.min": {
          const [a, b] = A;
          if (Number.isNaN(a) || Number.isNaN(b)) return NaN;
          return e.builtin === "math.max" ? (a > b ? a : b) : (a < b ? a : b);
        }
      }
      const o = this.ev(e.callee.obj, env);
      switch (e.builtin) {
        case "s.upper": return o.replace(/[a-z]+/g, c => c.toUpperCase());
        case "s.lower": return o.replace(/[A-Z]+/g, c => c.toLowerCase());
        case "s.trim": return o.replace(WS, "");
        case "s.contains": return o.includes(A[0]);
        case "s.startsWith": return o.startsWith(A[0]);
        case "s.endsWith": return o.endsWith(A[0]);
        case "s.indexOf": return o.indexOf(A[0]);
        case "s.replace":
          if (A[0] === "") throw new RuntimeError("ArgumentError", "can't replace an empty string", L);
          return o.split(A[0]).join(A[1]);
        case "s.repeat":
          if (A[0] < 0) throw new RuntimeError("ArgumentError", `can't repeat a string ${A[0]} times`, L);
          if (o.length * A[0] > 100000000) throw new RuntimeError("OutOfMemoryError", "this string would be too long", L);
          return o.repeat(A[0]);
        case "s.split": return A[0] === "" ? [o] : o.split(A[0]);
        case "s.toInt": {
          if (!/^[ \t\n\v\f\r]*[+-]?[0-9]+[ \t\n\v\f\r]*$/.test(o)) throw new RuntimeError("ParseError", `${quote(o.slice(0, 200))} isn't a whole number`, L);
          const n = Number(o.replace(WS, ""));
          if (n > 2147483647 || n < -2147483648) throw new RuntimeError("OverflowError", `${o.replace(WS, "").slice(0, 200)} doesn't fit in an int`, L);
          return n | 0;
        }
        case "s.toDouble": {
          const s = o.replace(WS, "");
          const n = /^[0-9+\-.eE]+$/.test(s) && /[0-9]/.test(s) ? Number(s) : NaN;
          if (Number.isNaN(n)) throw new RuntimeError("ParseError", `${quote(o.slice(0, 200))} isn't a number`, L);
          return n;
        }
        case "s.slice": {
          const n = o.length, a = A[0], b = A.length > 1 ? A[1] : n;
          if (a < 0 || b > n || a > b) throw new RuntimeError("IndexError", `slice ${a}..${b} is outside the string (length ${n})`, L);
          return o.slice(a, b);
        }
        case "l.contains": { const el = e.callee.obj.t.elem; return o.some(x => deepEq(el, x, A[0])); }
        case "l.indexOf": { const el = e.callee.obj.t.elem; return o.findIndex(x => deepEq(el, x, A[0])); }
        case "l.join": { const el = e.callee.obj.t.elem; return o.map(x => top(el, x)).join(A[0]); }
        case "l.add": o.push(copy(e.callee.obj.t.elem, A[0])); return null;
        case "l.insert":
          if (A[0] < 0 || A[0] > o.length) throw new RuntimeError("IndexError", `can't insert at ${A[0]} in a list of length ${o.length}`, L);
          o.splice(A[0], 0, copy(e.callee.obj.t.elem, A[1])); return null;
        case "l.removeAt":
          if (A[0] < 0 || A[0] >= o.length) throw indexFail(A[0], o.length, "list", L);
          o.splice(A[0], 1); return null;
        case "l.pop":
          if (!o.length) throw new RuntimeError("EmptyListError", "can't pop from an empty list", L);
          return o.pop();
        case "l.clear": o.length = 0; return null;
      }
      throw new Error("internal error: unknown built-in " + e.builtin);
    }
  }
  const stackFail = (f, line) => new RuntimeError("StackOverflowError", `calls went too deep in '${f.name}' — is a stopping case missing?`, line);

  function errorText(r) {
    if (r.phase === "compile") return `line ${r.line}, col ${r.col}: ${r.error}`;
    return `Sprout stopped on line ${r.line}: ${r.kind}\n${r.error}`;
  }

  function run(src, out) {
    let chk;
    try { chk = compile(src); }
    catch (e) {
      if (e instanceof CompileError) return { ok: false, phase: "compile", error: e.message, line: e.line, col: e.col };
      throw e;
    }
    const m = new Machine(chk, out || (s => (typeof process !== "undefined" ? process.stdout.write(s) : console.log(s))));
    try { m.run(); return { ok: true }; }
    catch (e) {
      if (e instanceof RuntimeError) return { ok: false, phase: "runtime", kind: e.kind, error: e.message, line: e.line };
      if (e instanceof RangeError && m.lastFn) { const x = stackFail(m.lastFn, m.lastLine); return { ok: false, phase: "runtime", kind: x.kind, error: x.message, line: x.line }; }
      throw e;
    }
  }

  // ===================================================================== C code generator
  const C_PRELUDE = String.raw`/* Generated by the Sprout compiler. Build: cc -O2 -o program program.c -lm */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <stdbool.h>
#include <math.h>
#include <ctype.h>

typedef const char* str;
static int sp_depth __attribute__((unused)) = 0;

static void sp_fail(const char* kind, const char* msg, int line) {
  fflush(stdout);
  fprintf(stderr, "Sprout stopped on line %d: %s\n%s\n", line, kind, msg);
  exit(1);
}
static void sp_overflow(int line) { sp_fail("OverflowError", "the result doesn't fit in an int (from -2147483648 to 2147483647)", line); }
static void* sp_alloc(size_t n) {
  void* p = calloc(1, n ? n : 1);
  if (!p) sp_fail("OutOfMemoryError", "not enough memory", 0);
  return p;
}
static void* sp_grow(void* p, size_t n) {
  p = realloc(p, n);
  if (!p) sp_fail("OutOfMemoryError", "not enough memory", 0);
  return p;
}
static void sp_index_fail(int32_t i, int32_t n, const char* what, int line) {
  char m[160];
  snprintf(m, sizeof m, "index %d is outside the %s (length %d)", (int)i, what, (int)n);
  sp_fail("IndexError", m, line);
}

/* ---- checked int arithmetic: C leaves overflow undefined; Sprout stops the program */
static int32_t sp_add(int32_t a, int32_t b, int line) { int32_t r; if (__builtin_add_overflow(a, b, &r)) sp_overflow(line); return r; }
static int32_t sp_sub(int32_t a, int32_t b, int line) { int32_t r; if (__builtin_sub_overflow(a, b, &r)) sp_overflow(line); return r; }
static int32_t sp_mul(int32_t a, int32_t b, int line) { int32_t r; if (__builtin_mul_overflow(a, b, &r)) sp_overflow(line); return r; }
static int32_t sp_div(int32_t a, int32_t b, int line) {
  if (b == 0) sp_fail("DivideByZeroError", "division by zero", line);
  if (a == INT32_MIN && b == -1) sp_overflow(line);
  return a / b;
}
static int32_t sp_mod(int32_t a, int32_t b, int line) {
  if (b == 0) sp_fail("DivideByZeroError", "division by zero", line);
  if (b == -1) return 0;
  return a % b;
}
static int32_t sp_neg(int32_t a, int line) { if (a == INT32_MIN) sp_overflow(line); return -a; }
static int32_t sp_abs(int32_t a, int line) { if (a == INT32_MIN) sp_overflow(line); return a < 0 ? -a : a; }
static int32_t sp_imax(int32_t a, int32_t b) { return a > b ? a : b; }
static int32_t sp_imin(int32_t a, int32_t b) { return a < b ? a : b; }
static double sp_dmax(double a, double b) { return (isnan(a) || isnan(b)) ? NAN : (a > b ? a : b); }
static double sp_dmin(double a, double b) { return (isnan(a) || isnan(b)) ? NAN : (a < b ? a : b); }
static str sp_dbl_str(double x);
static int32_t sp_d2i(double x, int line) {
  if (isnan(x) || x <= -2147483649.0 || x >= 2147483648.0) {
    char m[96]; snprintf(m, sizeof m, "%s doesn't fit in an int", sp_dbl_str(x));
    sp_fail("OverflowError", m, line);
  }
  return (int32_t)x;
}

/* ---- strings: immutable; memory is released when the program exits */
typedef struct { char* p; size_t n, cap; } sp_sb;
static void sb_add(sp_sb* b, str s) {
  size_t l = strlen(s);
  if (b->n + l + 1 > b->cap) { b->cap = (b->n + l + 1) * 2; b->p = sp_grow(b->p, b->cap); }
  memcpy(b->p + b->n, s, l);
  b->n += l;
  b->p[b->n] = 0;
}
static str sb_done(sp_sb* b) { return b->p ? b->p : ""; }
static str sp_concat(str a, str b) {
  size_t la = strlen(a), lb = strlen(b);
  char* r = sp_alloc(la + lb + 1);
  memcpy(r, a, la); memcpy(r + la, b, lb + 1);
  return r;
}
static int32_t sp_len(str s) { return (int32_t)strlen(s); }
static int sp_cmp(str a, str b) { return strcmp(a, b); }
static str sp_int_str(int32_t v) { char* r = sp_alloc(16); snprintf(r, 16, "%d", (int)v); return r; }
static str sp_dbl_str(double x) {
  if (isnan(x)) return "nan";
  if (isinf(x)) return x > 0 ? "infinity" : "-infinity";
  if (x == 0) return "0";
  char buf[64]; int p;
  for (p = 1; p <= 17; p++) { snprintf(buf, sizeof buf, "%.*e", p - 1, x); if (strtod(buf, NULL) == x) break; }
  int neg = buf[0] == '-';
  char d[32]; int nd = 0; const char* q = buf + neg;
  for (; *q && *q != 'e'; q++) if (*q != '.') d[nd++] = *q;
  d[nd] = 0;
  int ex = atoi(q + 1);
  char* r = sp_alloc(64); char* o = r;
  if (neg) *o++ = '-';
  if (ex >= 15 || ex < -5) {
    *o++ = d[0];
    if (nd > 1) { *o++ = '.'; memcpy(o, d + 1, nd - 1); o += nd - 1; }
    sprintf(o, "e%d", ex);
  } else if (ex >= 0) {
    if (nd <= ex + 1) { memcpy(o, d, nd); o += nd; for (int i = nd; i < ex + 1; i++) *o++ = '0'; }
    else { memcpy(o, d, ex + 1); o += ex + 1; *o++ = '.'; memcpy(o, d + ex + 1, nd - ex - 1); o += nd - ex - 1; }
    *o = 0;
  } else {
    *o++ = '0'; *o++ = '.';
    for (int i = 0; i < -ex - 1; i++) *o++ = '0';
    memcpy(o, d, nd); o += nd; *o = 0;
  }
  return r;
}
static str sp_quote(str s) {
  sp_sb b = {0};
  sb_add(&b, "\"");
  for (; *s; s++) {
    char c[2] = { *s, 0 };
    switch (*s) {
      case '"': sb_add(&b, "\\\""); break;
      case '\\': sb_add(&b, "\\\\"); break;
      case '\n': sb_add(&b, "\\n"); break;
      case '\t': sb_add(&b, "\\t"); break;
      case '\r': sb_add(&b, "\\r"); break;
      default: sb_add(&b, c);
    }
  }
  sb_add(&b, "\"");
  return sb_done(&b);
}
static str sp_str_at(str s, int32_t i, int line) {
  int32_t n = sp_len(s);
  if (i < 0 || i >= n) sp_index_fail(i, n, "string", line);
  char* r = sp_alloc(2); r[0] = s[i];
  return r;
}
static str sp_upper(str s) { size_t n = strlen(s); char* r = sp_alloc(n + 1); for (size_t i = 0; i < n; i++) r[i] = (s[i] >= 'a' && s[i] <= 'z') ? s[i] - 32 : s[i]; return r; }
static str sp_lower(str s) { size_t n = strlen(s); char* r = sp_alloc(n + 1); for (size_t i = 0; i < n; i++) r[i] = (s[i] >= 'A' && s[i] <= 'Z') ? s[i] + 32 : s[i]; return r; }
static bool sp_ws(char c) { return c == ' ' || c == '\t' || c == '\n' || c == '\v' || c == '\f' || c == '\r'; }
static str sp_trim(str s) {
  while (*s && sp_ws(*s)) s++;
  size_t n = strlen(s);
  while (n && sp_ws(s[n - 1])) n--;
  char* r = sp_alloc(n + 1); memcpy(r, s, n);
  return r;
}
static bool sp_contains(str a, str b) { return strstr(a, b) != NULL; }
static bool sp_starts(str a, str b) { return strncmp(a, b, strlen(b)) == 0; }
static bool sp_ends(str a, str b) { size_t la = strlen(a), lb = strlen(b); return lb <= la && strcmp(a + la - lb, b) == 0; }
static int32_t sp_index_of(str a, str b) { const char* p = strstr(a, b); return p ? (int32_t)(p - a) : -1; }
static str sp_replace(str s, str a, str b, int line) {
  if (!*a) sp_fail("ArgumentError", "can't replace an empty string", line);
  sp_sb r = {0}; size_t la = strlen(a);
  for (;;) {
    const char* p = strstr(s, a);
    if (!p) { sb_add(&r, s); break; }
    char* chunk = sp_alloc((size_t)(p - s) + 1); memcpy(chunk, s, (size_t)(p - s));
    sb_add(&r, chunk); sb_add(&r, b);
    free(chunk);
    s = p + la;
  }
  return sb_done(&r);
}
static str sp_repeat(str s, int32_t n, int line) {
  if (n < 0) { char m[80]; snprintf(m, sizeof m, "can't repeat a string %d times", (int)n); sp_fail("ArgumentError", m, line); }
  size_t l = strlen(s);
  if ((double)l * n > 100000000.0) sp_fail("OutOfMemoryError", "this string would be too long", line);
  char* r = sp_alloc(l * (size_t)n + 1);
  for (int32_t i = 0; i < n; i++) memcpy(r + l * (size_t)i, s, l);
  return r;
}
static str sp_slice(str s, int32_t a, int32_t b, bool has_b, int line) {
  int32_t n = sp_len(s);
  if (!has_b) b = n;
  if (a < 0 || b > n || a > b) { char m[120]; snprintf(m, sizeof m, "slice %d..%d is outside the string (length %d)", (int)a, (int)b, (int)n); sp_fail("IndexError", m, line); }
  char* r = sp_alloc((size_t)(b - a) + 1); memcpy(r, s + a, (size_t)(b - a));
  return r;
}
static void sp_parse_fail(str s, const char* what, int line) {
  char m[300];
  str q = sp_quote(s);
  snprintf(m, sizeof m, "%.220s isn't %s", q, what);
  sp_fail("ParseError", m, line);
}
static int32_t sp_to_int(str s, int line) {
  const char* p = s;
  while (sp_ws(*p)) p++;
  const char* st = p;
  if (*p == '+' || *p == '-') p++;
  if (!isdigit((unsigned char)*p)) sp_parse_fail(s, "a whole number", line);
  while (isdigit((unsigned char)*p)) p++;
  const char* end = p;
  while (sp_ws(*p)) p++;
  if (*p) sp_parse_fail(s, "a whole number", line);
  size_t n = (size_t)(end - st);
  char tmp[64];
  long long v = 0;
  if (n <= 40) { memcpy(tmp, st, n); tmp[n] = 0; v = strtoll(tmp, NULL, 10); }
  if (n > 40 || v > INT32_MAX || v < INT32_MIN) {
    char m[300]; snprintf(m, sizeof m, "%.*s doesn't fit in an int", (int)(n < 200 ? n : 200), st);
    sp_fail("OverflowError", m, line);
  }
  return (int32_t)v;
}
static double sp_to_double(str s, int line) {
  str t = sp_trim(s);
  bool digit = false;
  for (const char* p = t; *p; p++) {
    if (!strchr("0123456789+-.eE", *p)) sp_parse_fail(s, "a number", line);
    if (isdigit((unsigned char)*p)) digit = true;
  }
  if (!digit) sp_parse_fail(s, "a number", line);
  char* end; double v = strtod(t, &end);
  if (*end) sp_parse_fail(s, "a number", line);
  return v;
}
static double sp_round(double x) { return round(x); }
static void sp_println(str s) { fputs(s, stdout); fputc('\n', stdout); }
static void sp_print(str s) { fputs(s, stdout); }
static void sp_assert(bool c, str msg, int line) { if (!c) sp_fail("AssertError", msg, line); }

/* ---- per-type helpers for the built-in value types */
static int32_t def_int(void) { return 0; }
static double def_dbl(void) { return 0; }
static bool def_bool(void) { return false; }
static str def_str(void) { return ""; }
static str str_int(int32_t v) { return sp_int_str(v); }
static str str_dbl(double v) { return sp_dbl_str(v); }
static str str_bool(bool v) { return v ? "true" : "false"; }
static str str_str(str v) { return sp_quote(v); }
static str raw_int(int32_t v) { return sp_int_str(v); }
static str raw_dbl(double v) { return sp_dbl_str(v); }
static str raw_bool(bool v) { return v ? "true" : "false"; }
static str raw_str(str v) { return v; }
static bool eq_int(int32_t a, int32_t b) { return a == b; }
static bool eq_dbl(double a, double b) { return a == b; }
static bool eq_bool(bool a, bool b) { return a == b; }
static bool eq_str(str a, str b) { return strcmp(a, b) == 0; }
`;

  function ckey(t) {
    switch (t.k) {
      case "int": return "int";
      case "double": return "dbl";
      case "bool": return "bool";
      case "string": return "str";
      case "array": case "list": return "A_" + ckey(t.elem);
      case "struct": return "S_" + t.name;
    }
    return "void";
  }
  function ctype(t) {
    switch (t.k) {
      case "int": return "int32_t";
      case "double": return "double";
      case "bool": return "bool";
      case "string": return "str";
      case "void": return "void";
      case "array": case "list": return ckey(t) + "*";
      case "struct": return ckey(t);
    }
  }
  function cstr(s) {
    const bytes = new TextEncoder().encode(s);
    let o = '"';
    for (const b of bytes) {
      if (b === 34) o += '\\"';
      else if (b === 92) o += "\\\\";
      else if (b === 10) o += "\\n";
      else if (b === 9) o += "\\t";
      else if (b === 13) o += "\\r";
      else if (b === 63) o += "\\?";
      else if (b >= 32 && b < 127) o += String.fromCharCode(b);
      else o += "\\" + b.toString(8).padStart(3, "0");
    }
    return o + '"';
  }
  const INT_OP = { "+": "sp_add", "-": "sp_sub", "*": "sp_mul", "/": "sp_div", "%": "sp_mod" };

  class CGen {
    constructor(chk) { this.chk = chk; this.tmp = 0; this.fn = null; }
    t() { return "_t" + (this.tmp++); }
    cname(f) { return f.owner ? `m_${f.owner.name}_${f.name}` : `f_${f.name}`; }

    gen() {
      const chk = this.chk;
      const out = [C_PRELUDE];
      const arrays = new Map();
      for (const t of chk.types.values()) if (isSeq(t)) arrays.set(ckey(t), t);
      const structs = [];
      {
        const done = new Set();
        const visit = st => { if (done.has(st.name)) return; done.add(st.name); st.fields.forEach(f => f.t.k === "struct" && visit(f.t)); structs.push(st); };
        chk.structList.forEach(visit);
      }
      out.push("/* ---- types */");
      for (const st of structs) out.push(`typedef struct ${ckey(st)} ${ckey(st)};`);
      for (const [k] of arrays) out.push(`typedef struct ${k} ${k};`);
      for (const st of structs) {
        const fs = st.fields.map(f => `  ${ctype(f.t)} F_${f.name};`);
        if (!fs.length) fs.push("  char unused_;");
        out.push(`struct ${ckey(st)} {\n${fs.join("\n")}\n};`);
      }
      for (const [k, t] of arrays) out.push(`struct ${k} { int32_t len, cap; ${ctype(t.elem)}* data; };`);
      out.push("\n/* ---- helper prototypes */");
      for (const st of structs) {
        const K = ckey(st);
        out.push(`static ${K} def_${K}(void);\nstatic str str_${K}(${K} v);\nstatic str raw_${K}(${K} v);\nstatic bool eq_${K}(${K} a, ${K} b);`);
      }
      for (const [K] of arrays) out.push(`static ${K}* def_${K}(void);\nstatic ${K}* new_${K}(int32_t n, int line);\nstatic str str_${K}(${K}* a);\nstatic str raw_${K}(${K}* a);\nstatic bool eq_${K}(${K}* a, ${K}* b);`);
      out.push("\n/* ---- function prototypes */");
      for (const f of chk.funcList.concat(chk.methodList)) out.push(`static ${this.sig(f, this.cname(f), true)};`);
      out.push("\n/* ---- helpers */");
      for (const st of structs) out.push(this.structHelpers(st));
      for (const [K, t] of arrays) out.push(this.arrayHelpers(K, t.elem));
      if (arrays.has("A_str")) out.push(String.raw`static A_str* sp_split(str s, str sep) {
  A_str* a = new_A_str(0, 0);
  size_t ls = strlen(sep);
  if (!ls) { add_A_str(a, s); return a; }
  for (;;) {
    const char* p = strstr(s, sep);
    size_t n = p ? (size_t)(p - s) : strlen(s);
    char* part = sp_alloc(n + 1); memcpy(part, s, n);
    add_A_str(a, part);
    if (!p) break;
    s = p + ls;
  }
  return a;
}`);
      out.push("\n/* ---- functions */");
      for (const f of chk.funcList.concat(chk.methodList)) out.push(this.func(f));
      out.push("\n/* ---- top-level statements */\nint main(void) {");
      this.fn = null;
      const body = [];
      for (const s of chk.main) this.st(s, body, 1);
      out.push(body.join("\n"));
      out.push("  return 0;\n}\n");
      return out.join("\n");
    }

    // withLine: the public wrapper takes the caller's line for error messages
    sig(f, name, withLine) {
      const ps = [];
      if (f.owner) ps.push(f.mut ? `${ckey(f.owner)}* self` : `${ckey(f.owner)} self`);
      for (const p of f.params) ps.push(`${ctype(p.t)} v_${p.name}`);
      if (withLine) ps.push("int sp_line");
      return `${ctype(f.ret)} ${name}(${ps.join(", ") || "void"})`;
    }

    structHelpers(st) {
      const K = ckey(st);
      this.fn = null;
      const init = st.fields.map(f => `  v.F_${f.name} = ${f.def ? this.g(f.def) : `def_${ckey(f.t)}()`};`).join("\n");
      let s = `static ${K} def_${K}(void) {\n  ${K} v;\n  memset(&v, 0, sizeof v);\n${init}\n  return v;\n}\n`;
      if (!st.fields.length) s += `static str str_${K}(${K} v) { (void)v; return ${cstr(st.name + " {}")}; }\n`;
      else {
        const parts = st.fields.map((f, i) => `  sb_add(&b, ${cstr((i ? ", " : "") + f.name + ": ")}); sb_add(&b, str_${ckey(f.t)}(v.F_${f.name}));`).join("\n");
        s += `static str str_${K}(${K} v) {\n  sp_sb b = {0};\n  sb_add(&b, ${cstr(st.name + " { ")});\n${parts}\n  sb_add(&b, " }");\n  return sb_done(&b);\n}\n`;
      }
      s += `static str raw_${K}(${K} v) { return str_${K}(v); }\n`;
      const eqs = st.fields.map(f => `eq_${ckey(f.t)}(a.F_${f.name}, b.F_${f.name})`).join(" && ") || "true";
      s += `static bool eq_${K}(${K} a, ${K} b) { (void)a; (void)b; return ${eqs}; }`;
      return s;
    }

    arrayHelpers(K, el) {
      const E = ctype(el), EK = ckey(el);
      return String.raw`static ${K}* new_${K}(int32_t n, int line) {
  if (n < 0) { char m[80]; snprintf(m, sizeof m, "an array can't have a negative size (%d)", (int)n); sp_fail("ArgumentError", m, line); }
  ${K}* a = sp_alloc(sizeof(${K}));
  a->len = n; a->cap = n;
  a->data = sp_alloc(sizeof(${E}) * (size_t)(n ? n : 1));
  for (int32_t i = 0; i < n; i++) a->data[i] = def_${EK}();
  return a;
}
static ${K}* def_${K}(void) { return new_${K}(0, 0); }
static ${K}* from_${K}(int32_t n, ${E}* items) {
  ${K}* a = new_${K}(n, 0);
  for (int32_t i = 0; i < n; i++) a->data[i] = items[i];
  return a;
}
static ${E}* at_${K}(${K}* a, int32_t i, const char* what, int line) {
  if (i < 0 || i >= a->len) sp_index_fail(i, a->len, what, line);
  return &a->data[i];
}
static void add_${K}(${K}* a, ${E} v) {
  if (a->len == a->cap) {
    a->cap = a->cap ? a->cap * 2 : 4;
    a->data = sp_grow(a->data, sizeof(${E}) * (size_t)a->cap);
  }
  a->data[a->len++] = v;
}
static void insert_${K}(${K}* a, int32_t i, ${E} v, int line) {
  if (i < 0 || i > a->len) { char m[120]; snprintf(m, sizeof m, "can't insert at %d in a list of length %d", (int)i, (int)a->len); sp_fail("IndexError", m, line); }
  add_${K}(a, v);
  memmove(a->data + i + 1, a->data + i, sizeof(${E}) * (size_t)(a->len - 1 - i));
  a->data[i] = v;
}
static void rm_${K}(${K}* a, int32_t i, int line) {
  if (i < 0 || i >= a->len) sp_index_fail(i, a->len, "list", line);
  memmove(a->data + i, a->data + i + 1, sizeof(${E}) * (size_t)(a->len - i - 1));
  a->len--;
}
static ${E} pop_${K}(${K}* a, int line) {
  if (a->len == 0) sp_fail("EmptyListError", "can't pop from an empty list", line);
  return a->data[--a->len];
}
static void clear_${K}(${K}* a) { a->len = 0; }
static bool eq_${K}(${K}* a, ${K}* b) {
  if (a == b) return true;
  if (a->len != b->len) return false;
  for (int32_t i = 0; i < a->len; i++) if (!eq_${EK}(a->data[i], b->data[i])) return false;
  return true;
}
static int32_t index_${K}(${K}* a, ${E} v) {
  for (int32_t i = 0; i < a->len; i++) if (eq_${EK}(a->data[i], v)) return i;
  return -1;
}
static str str_${K}(${K}* a) {
  sp_sb b = {0};
  sb_add(&b, "[");
  for (int32_t i = 0; i < a->len; i++) { if (i) sb_add(&b, ", "); sb_add(&b, str_${EK}(a->data[i])); }
  sb_add(&b, "]");
  return sb_done(&b);
}
static str raw_${K}(${K}* a) { return str_${K}(a); }
static str join_${K}(${K}* a, str sep) {
  sp_sb b = {0};
  for (int32_t i = 0; i < a->len; i++) { if (i) sb_add(&b, sep); sb_add(&b, raw_${EK}(a->data[i])); }
  return sb_done(&b);
}`;
    }

    func(f) {
      this.fn = f;
      const N = this.cname(f);
      const lines = [`static ${this.sig(f, N + "_body", false)} {`];
      for (const s of f.body.body) this.st(s, lines, 1);
      lines.push("}");
      const args = (f.owner ? ["self"] : []).concat(f.params.map(p => "v_" + p.name)).join(", ");
      lines.push(`static ${this.sig(f, N, true)} {`);
      lines.push(`  if (++sp_depth > ${MAX_DEPTH}) sp_fail("StackOverflowError", ${cstr(`calls went too deep in '${f.name}' — is a stopping case missing?`)}, sp_line);`);
      for (const r of f.req) lines.push(`  if (!(${this.g(r.cond)})) sp_fail("RequireError", ${cstr(`${f.owner ? f.owner.name + "." : ""}${f.name} requires ${r.text}`)}, sp_line);`);
      if (f.ret.k === "void") lines.push(`  ${N}_body(${args});\n  sp_depth--;`);
      else lines.push(`  ${ctype(f.ret)} r = ${N}_body(${args});\n  sp_depth--;\n  return r;`);
      lines.push("}");
      return lines.join("\n");
    }

    top(e) { return e.t.k === "string" ? this.g(e) : `str_${ckey(e.t)}(${this.g(e)})`; }
    topOf(t, x) { return t.k === "string" ? x : `str_${ckey(t)}(${x})`; }
    selfVal() { return this.fn && this.fn.mut ? "(*self)" : "self"; }

    g(e) {
      const L = e.line;
      switch (e.k) {
        case "Int": return `INT32_C(${e.v})`;
        case "Double": { if (!isFinite(e.v)) return "HUGE_VAL"; let s = String(e.v); if (!/[.eE]/.test(s)) s += ".0"; return s; }
        case "Str": return cstr(e.v);
        case "Bool": return e.v ? "true" : "false";
        case "Interp": {
          const ps = e.parts.filter(p => p !== "").map(p => typeof p === "string" ? cstr(p) : this.top(p));
          return ps.length ? ps.reduce((a, b) => `sp_concat(${a}, ${b})`) : '""';
        }
        case "Name": return "v_" + e.name;
        case "Field": return this.fn && this.fn.mut ? `(self->F_${e.name})` : `(self.F_${e.name})`;
        case "Self": return this.selfVal();
        case "Unary": {
          const x = this.g(e.e);
          if (e.op === "!") return `(!${x})`;
          return e.t.k === "int" ? `sp_neg(${x}, ${L})` : `(-${x})`;
        }
        case "As": {
          const x = this.g(e.e);
          if (e.t.k === "string") return this.topOf(e.e.t, x);
          if (e.t.k === "int" && e.e.t.k === "double") return `sp_d2i(${x}, ${L})`;
          if (e.t.k === "double") return `((double)(${x}))`;
          return x;
        }
        case "Bin": {
          if (e.mode === "concat") return `sp_concat(${this.top(e.l)}, ${this.top(e.r)})`;
          const a = this.g(e.l), b = this.g(e.r);
          if (e.op === "&&" || e.op === "||") return `(${a} ${e.op} ${b})`;
          if (e.mode === "int") return `${INT_OP[e.op]}(${a}, ${b}, ${L})`;
          if (e.mode === "double") return e.op === "%" ? `fmod((double)(${a}), (double)(${b}))` : `((double)(${a}) ${e.op} (double)(${b}))`;
          if (e.mode === "str") return `(sp_cmp(${a}, ${b}) ${e.op} 0)`;
          if (e.mode === "deep") return `(${e.op === "!=" ? "!" : ""}eq_${ckey(e.l.t)}(${a}, ${b}))`;
          return `(${a} ${e.op} ${b})`;
        }
        case "Cond": return `(${this.g(e.c)} ? ${this.g(e.a)} : ${this.g(e.b)})`;
        case "Index":
          if (e.obj.t.k === "string") return `sp_str_at(${this.g(e.obj)}, ${this.g(e.index)}, ${L})`;
          return `(*at_${ckey(e.obj.t)}(${this.g(e.obj)}, ${this.g(e.index)}, "${seqWord(e.obj.t)}", ${L}))`;
        case "Member":
          switch (e.builtin) {
            case "len": return `((${this.g(e.obj)})->len)`;
            case "slen": return `sp_len(${this.g(e.obj)})`;
            case "math.pi": return "3.141592653589793";
            case "math.e": return "2.718281828459045";
          }
          return `(${this.g(e.obj)}).F_${e.name}`;
        case "Call": {
          if (e.fn) return `${this.cname(e.fn)}(${e.args.map(a => this.g(a)).concat([String(L)]).join(", ")})`;
          if (e.method) {
            const m = e.method;
            let recv;
            if (e.implicit) recv = m.mut ? "self" : this.selfVal();
            else recv = m.mut ? `&(${this.g(e.callee.obj)})` : this.g(e.callee.obj);
            return `${this.cname(m)}(${[recv].concat(e.args.map(a => this.g(a)), [String(L)]).join(", ")})`;
          }
          return this.builtin(e);
        }
        case "ListLit": {
          const K = ckey(e.t);
          if (!e.items.length) return `new_${K}(0, ${L})`;
          return `from_${K}(${e.items.length}, (${ctype(e.t.elem)}[]){ ${e.items.map(x => this.g(x)).join(", ")} })`;
        }
        case "NewArray": return `new_${ckey(e.t)}(${this.g(e.size)}, ${L})`;
        case "NewList": return `new_${ckey(e.t)}(0, ${L})`;
        case "StructLit": {
          const K = ckey(e.t);
          if (!e.inits.length) return `def_${K}()`;
          const v = this.t();
          return `({ ${K} ${v} = def_${K}(); ${e.inits.map(i => `${v}.F_${i.name} = ${this.g(i.value)};`).join(" ")} ${v}; })`;
        }
        case "Match": {
          const s = this.t(), r = this.t();
          const sv = e.st.k === "string";
          const test = p => {
            if (p.k === "range") return `(${s} >= ${p.lo.v} && ${s} ${p.incl ? "<=" : "<"} ${p.hi.v})`;
            if (sv) return `(sp_cmp(${s}, ${cstr(p.v)}) == 0)`;
            if (p.vt === "bool") return `(${s} == ${p.v})`;
            return `(${s} == ${p.v})`;
          };
          const isVoid = e.t.k === "void";
          const parts = [`${ctype(e.st)} ${s} = ${this.g(e.subj)};`];
          if (!isVoid) parts.push(`${ctype(e.t)} ${r};`);
          e.arms.forEach((arm, i) => {
            const last = i === e.arms.length - 1;
            const body = isVoid ? `{ ${this.g(arm.e)}; }` : `{ ${r} = ${this.g(arm.e)}; }`;
            if (last) parts.push(i ? `else ${body}` : body);
            else parts.push(`${i ? "else " : ""}if (${arm.pats.map(test).join(" || ")}) ${body}`);
          });
          if (!isVoid) parts.push(`${r};`);
          return `({ ${parts.join(" ")} })`;
        }
      }
      throw new Error("C generator: unknown expression " + e.k);
    }

    builtin(e) {
      const a = e.args.map(x => this.g(x));
      const L = e.line;
      const o = () => this.g(e.callee.obj);
      const K = () => ckey(e.callee.obj.t);
      switch (e.builtin) {
        case "print": return `sp_println(${e.args.length ? this.top(e.args[0]) : '""'})`;
        case "write": return `sp_print(${this.top(e.args[0])})`;
        case "assert": return `sp_assert(${a[0]}, ${a.length > 1 ? a[1] : '"assertion failed"'}, ${L})`;
        case "math.sqrt": return `sqrt(${a[0]})`;
        case "math.floor": return `floor(${a[0]})`;
        case "math.ceil": return `ceil(${a[0]})`;
        case "math.round": return `sp_round(${a[0]})`;
        case "math.pow": return `pow(${a[0]}, ${a[1]})`;
        case "math.abs": return e.t.k === "int" ? `sp_abs(${a[0]}, ${L})` : `fabs(${a[0]})`;
        case "math.max": return e.t.k === "int" ? `sp_imax(${a[0]}, ${a[1]})` : `sp_dmax(${a[0]}, ${a[1]})`;
        case "math.min": return e.t.k === "int" ? `sp_imin(${a[0]}, ${a[1]})` : `sp_dmin(${a[0]}, ${a[1]})`;
        case "s.upper": return `sp_upper(${o()})`;
        case "s.lower": return `sp_lower(${o()})`;
        case "s.trim": return `sp_trim(${o()})`;
        case "s.contains": return `sp_contains(${o()}, ${a[0]})`;
        case "s.startsWith": return `sp_starts(${o()}, ${a[0]})`;
        case "s.endsWith": return `sp_ends(${o()}, ${a[0]})`;
        case "s.indexOf": return `sp_index_of(${o()}, ${a[0]})`;
        case "s.replace": return `sp_replace(${o()}, ${a[0]}, ${a[1]}, ${L})`;
        case "s.repeat": return `sp_repeat(${o()}, ${a[0]}, ${L})`;
        case "s.split": return `sp_split(${o()}, ${a[0]})`;
        case "s.toInt": return `sp_to_int(${o()}, ${L})`;
        case "s.toDouble": return `sp_to_double(${o()}, ${L})`;
        case "s.slice": return a.length === 1 ? `sp_slice(${o()}, ${a[0]}, 0, false, ${L})` : `sp_slice(${o()}, ${a[0]}, ${a[1]}, true, ${L})`;
        case "l.contains": return `(index_${K()}(${o()}, ${a[0]}) >= 0)`;
        case "l.indexOf": return `index_${K()}(${o()}, ${a[0]})`;
        case "l.join": return `join_${K()}(${o()}, ${a[0]})`;
        case "l.add": return `add_${K()}(${o()}, ${a[0]})`;
        case "l.insert": return `insert_${K()}(${o()}, ${a[0]}, ${a[1]}, ${L})`;
        case "l.removeAt": return `rm_${K()}(${o()}, ${a[0]}, ${L})`;
        case "l.pop": return `pop_${K()}(${o()}, ${L})`;
        case "l.clear": return `clear_${K()}(${o()})`;
      }
      throw new Error("C generator: unknown built-in " + e.builtin);
    }

    st(s, out, d) {
      const I = "  ".repeat(d);
      const L = s.line;
      switch (s.k) {
        case "Block":
          out.push(I + "{");
          for (const x of s.body) this.st(x, out, d + 1);
          out.push(I + "}");
          return;
        case "Decl":
          out.push(`${I}${ctype(s.vt)} v_${s.name} = ${s.init ? this.g(s.init) : `def_${ckey(s.vt)}()`};`);
          return;
        case "Assign": {
          const vt = s.value.t, v = this.t();
          if (s.op === "=") { out.push(`${I}{ ${ctype(s.tt)} ${v} = ${this.g(s.value)}; ${this.g(s.target)} = ${v}; }`); return; }
          const p = this.t();
          let rhs;
          if (s.mode === "concat") rhs = `sp_concat(*${p}, ${this.topOf(vt, v)})`;
          else if (s.mode === "int") rhs = `${INT_OP[s.op[0]]}(*${p}, ${v}, ${L})`;
          else rhs = s.op[0] === "%" ? `fmod(*${p}, (double)${v})` : `*${p} ${s.op[0]} (double)${v}`;
          out.push(`${I}{ ${ctype(vt)} ${v} = ${this.g(s.value)}; ${ctype(s.tt)}* ${p} = &(${this.g(s.target)}); *${p} = ${rhs}; }`);
          return;
        }
        case "ExprStmt": out.push(`${I}${this.g(s.e)};`); return;
        case "If":
          out.push(`${I}if (${this.g(s.cond)}) {`);
          for (const x of s.then.body) this.st(x, out, d + 1);
          if (s.els) {
            out.push(`${I}} else {`);
            if (s.els.k === "If") this.st(s.els, out, d + 1);
            else for (const x of s.els.body) this.st(x, out, d + 1);
          }
          out.push(I + "}");
          return;
        case "While":
          out.push(`${I}while (${this.g(s.cond)}) {`);
          for (const x of s.body.body) this.st(x, out, d + 1);
          out.push(I + "}");
          return;
        case "For": {
          const i = this.t();
          out.push(I + "{");
          if (s.range) {
            const lo = this.t(), hi = this.t(), st = this.t();
            const r = s.range;
            out.push(`${I}  int64_t ${lo} = ${this.g(r.lo)}, ${hi} = ${this.g(r.hi)}, ${st} = ${r.step ? this.g(r.step) : "1"};`);
            out.push(`${I}  if (${st} == 0) sp_fail("ArgumentError", "a range can't have step 0", ${L});`);
            const cmp = r.incl ? `(${st} > 0 ? ${i} <= ${hi} : ${i} >= ${hi})` : `(${st} > 0 ? ${i} < ${hi} : ${i} > ${hi})`;
            out.push(`${I}  for (int64_t ${i} = ${lo}; ${cmp}; ${i} += ${st}) {`);
            out.push(`${I}    int32_t v_${s.names[0]} = (int32_t)${i};`);
          } else {
            const a = this.t();
            const two = s.names.length > 1;
            if (s.it.k === "string") {
              out.push(`${I}  str ${a} = ${this.g(s.iter)};`);
              out.push(`${I}  for (int32_t ${i} = 0; ${i} < sp_len(${a}); ${i}++) {`);
              out.push(`${I}    str v_${s.names[s.names.length - 1]} = sp_str_at(${a}, ${i}, ${L});`);
            } else {
              out.push(`${I}  ${ctype(s.it)} ${a} = ${this.g(s.iter)};`);
              out.push(`${I}  for (int32_t ${i} = 0; ${i} < ${a}->len; ${i}++) {`);
              out.push(`${I}    ${ctype(s.vt)} v_${s.names[s.names.length - 1]} = ${a}->data[${i}];`);
            }
            if (two) out.push(`${I}    int32_t v_${s.names[0]} = ${i};`);
          }
          for (const x of s.body.body) this.st(x, out, d + 2);
          out.push(`${I}  }`);
          out.push(I + "}");
          return;
        }
        case "Return":
          if (!this.fn) out.push(`${I}return 0;`);
          else out.push(s.value ? `${I}return ${this.g(s.value)};` : `${I}return;`);
          return;
        case "Break": out.push(I + "break;"); return;
        case "Continue": out.push(I + "continue;"); return;
      }
      throw new Error("C generator: unknown statement " + s.k);
    }
  }

  function toC(src) { return new CGen(compile(src)).gen(); }

  // ===================================================================== exports
  const Sprout = { lex, compile, run, toC, errorText, fmtDouble, CompileError, RuntimeError, KEYWORDS: [...KEYWORDS] };
  if (typeof module !== "undefined" && module.exports) module.exports = Sprout;
  else root.Sprout = Sprout;

  // Web Worker mode: the playground runs programs here so the page never freezes.
  if (typeof WorkerGlobalScope !== "undefined" && typeof self !== "undefined" && self instanceof WorkerGlobalScope) {
    self.onmessage = m => {
      let buf = "", total = 0, last = Date.now();
      const flush = () => { if (buf) { self.postMessage({ type: "out", text: buf }); buf = ""; } last = Date.now(); };
      const out = s => {
        total += s.length;
        if (total > 2000000) throw new RuntimeError("OutputLimit", "stopped: the program printed more than 2 MB", 0);
        buf += s;
        if (buf.length > 8192 || Date.now() - last > 60) flush();
      };
      const t0 = Date.now();
      let r;
      try { r = run(m.data.src, out); }
      catch (e) { r = e instanceof RuntimeError ? { ok: false, phase: "runtime", kind: e.kind, error: e.message, line: e.line } : { ok: false, phase: "internal", error: String(e && e.message || e) }; }
      flush();
      self.postMessage(Object.assign({ type: "done", ms: Date.now() - t0 }, r));
    };
  }

  // Node CLI
  if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
    const fs = require("fs");
    const [cmd, file, ...rest] = process.argv.slice(2);
    const usage = "Usage: node sprout.js run|check|c|build program.sp [-o name]";
    if (!cmd || !file) { console.error(usage); process.exit(2); }
    const src = fs.readFileSync(file, "utf8");
    const die = r => { console.error(`${file}:${r.line}:${r.col}: error: ${r.error}`); process.exit(1); };
    const comp = () => { try { return compile(src); } catch (e) { if (e instanceof CompileError) die({ line: e.line, col: e.col, error: e.message }); throw e; } };
    if (cmd === "run") {
      const r = run(src, s => process.stdout.write(s));
      if (!r.ok) { if (r.phase === "compile") die(r); console.error(errorText(r)); process.exit(1); }
    } else if (cmd === "check") { comp(); console.log("OK: no errors"); }
    else if (cmd === "c") { comp(); process.stdout.write(toC(src)); }
    else if (cmd === "build") {
      comp();
      const oi = rest.indexOf("-o");
      const name = oi >= 0 ? rest[oi + 1] : file.replace(/\.[^.\/\\]+$/, "");
      const cfile = name + ".c";
      fs.writeFileSync(cfile, toC(src));
      const cc = process.env.CC || "cc";
      const r = require("child_process").spawnSync(cc, ["-O2", "-std=gnu11", "-o", name, cfile, "-lm"], { stdio: "inherit" });
      if (r.status !== 0) { console.error("The C compiler failed (is gcc or clang installed?)"); process.exit(1); }
      console.log(`Built ${name}`);
    } else { console.error(usage); process.exit(2); }
  }
})(typeof window !== "undefined" ? window : typeof self !== "undefined" ? self : this);
