// Sprout 2 — a small statically typed language with C#-style syntax.
// Front end: lexer -> parser -> type checker.
// Back ends: a checked interpreter (used by the playground) and a C code generator
// (for native executables via gcc/clang). Both perform the same runtime checks:
// array bounds, integer overflow, division by zero, stack depth.
//
// Node CLI:
//   node sprout.js run   program.sp        run with the interpreter
//   node sprout.js check program.sp        type-check only
//   node sprout.js c     program.sp        print the generated C
//   node sprout.js build program.sp [-o name]   compile to a native executable (needs cc)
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
  const KEYWORDS = new Set(["int", "double", "bool", "string", "void", "var", "struct", "static", "public",
    "return", "if", "else", "while", "for", "foreach", "in", "break", "continue", "true", "false", "new"]);
  const TYPE_KW = new Set(["int", "double", "bool", "string", "void", "var"]);
  const OPS = ["==", "!=", "<=", ">=", "&&", "||", "++", "--", "+=", "-=", "*=", "/=", "%=",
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
        if (i >= src.length) throw new CompileError("This /* comment is never closed with */", L, C);
        adv(2); continue;
      }
      const L = line, C = col, start = i;
      const push = (type, value) => toks.push({ type, value, line: L, col: C, ecol: C + (i - start) });
      if (c >= "0" && c <= "9") {
        let j = i, dbl = false;
        while (j < src.length && /[0-9_]/.test(src[j])) j++;
        if (src[j] === "." && /[0-9]/.test(src[j + 1] || "")) { dbl = true; j++; while (j < src.length && /[0-9_]/.test(src[j])) j++; }
        if (/[eE]/.test(src[j] || "") && /[0-9]/.test((/[+-]/.test(src[j + 1] || "") ? src[j + 2] : src[j + 1]) || "")) {
          dbl = true; j++; if (/[+-]/.test(src[j])) j++;
          while (j < src.length && /[0-9]/.test(src[j])) j++;
        }
        const txt = src.slice(i, j).replace(/_/g, "");
        if (/[A-Za-z_]/.test(src[j] || "")) throw new CompileError(`Invalid number '${src.slice(i, j + 1)}'`, L, C);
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
      if (c === '"' || (c === "$" && src[i + 1] === '"')) {
        const interp = c === "$";
        adv(interp ? 2 : 1);
        const parts = [];
        let buf = "";
        for (;;) {
          if (i >= src.length || src[i] === "\n") throw new CompileError("This string is never closed — add a \" before the end of the line", L, C);
          const ch = src[i];
          if (ch === '"') { adv(1); break; }
          if (ch === "\\") {
            const e = src[i + 1];
            const m = { n: "\n", t: "\t", '"': '"', "\\": "\\", r: "\r" };
            if (!(e in m)) throw new CompileError(`Unrecognized escape sequence \\${e || ""}`, line, col);
            buf += m[e]; adv(2); continue;
          }
          if (interp && ch === "{") {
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
            if (d > 0) throw new CompileError("A { in this $\"...\" string is never closed with }", line, col);
            if (buf) parts.push(buf);
            buf = "";
            parts.push({ code: src.slice(i + 1, j), line, col: col + 1 });
            adv(j + 1 - i); continue;
          }
          if (interp && ch === "}") {
            if (src[i + 1] === "}") { buf += "}"; adv(2); continue; }
            throw new CompileError("A single } in a $\"...\" string must be written as }}", line, col);
          }
          buf += ch; adv(1);
        }
        if (interp) { if (buf || !parts.length) parts.push(buf); push("interp", parts); }
        else push("string", buf);
        continue;
      }
      const op = OPS.find(o => src.startsWith(o, i));
      if (op) { adv(op.length); push("op", op); continue; }
      throw new CompileError(`Unexpected character '${c}'`, L, C);
    }
    toks.push({ type: "eof", value: null, line, col, ecol: col });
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
    constructor(toks) { this.t = toks; this.p = 0; }
    peek(o) { return this.t[Math.min(this.p + (o || 0), this.t.length - 1)]; }
    next() { return this.t[this.p++]; }
    is(type, v, o) { const t = this.peek(o); return t.type === type && (v === undefined || t.value === v); }
    op(v, o) { return this.is("op", v, o); }
    kw(v, o) { return this.is("kw", v, o); }
    pos(t) { return { line: t.line, col: t.col }; }
    fail(msg, t) { t = t || this.peek(); throw new CompileError(msg, t.line, t.col); }
    expect(type, v, what) {
      if (this.is(type, v)) return this.next();
      this.fail(`Expected ${what || `'${v}'`} but found ${describe(this.peek())}`);
    }
    semi() {
      if (this.op(";")) return this.next();
      const prev = this.t[this.p - 1];
      if (prev) throw new CompileError("; expected", prev.line, prev.ecol);
      this.fail("; expected");
    }

    // number of tokens forming a type starting at offset o (0 if none)
    typeAhead(o) {
      let j = o;
      const t = this.peek(j);
      if (t.type === "kw" && TYPE_KW.has(t.value)) j++;
      else if (t.type === "ident") {
        j++;
        if (t.value === "List" && this.op("<", j)) {
          j++;
          const n = this.typeAhead(j);
          if (!n) return 0;
          j += n;
          if (!this.op(">", j)) return 0;
          j++;
        }
      } else return 0;
      while (this.op("[", j) && this.op("]", j + 1)) j += 2;
      return j - o;
    }
    isDecl() { const n = this.typeAhead(0); return n > 0 && this.is("ident", undefined, n); }

    baseType() {
      const t = this.next();
      let ty;
      if (t.type === "kw" && TYPE_KW.has(t.value)) ty = { name: t.value };
      else if (t.type === "ident") {
        if (t.value === "List" && this.op("<")) {
          this.next();
          const a = this.type();
          this.expect("op", ">", "'>'");
          ty = { name: "List", arg: a };
        } else ty = { name: t.value };
      } else this.fail(`Expected a type but found ${describe(t)}`, t);
      ty.line = t.line; ty.col = t.col; ty.arr = 0;
      return ty;
    }
    type() {
      const ty = this.baseType();
      while (this.op("[") && this.op("]", 1)) { this.next(); this.next(); ty.arr++; }
      return ty;
    }

    program() {
      const items = [];
      while (!this.is("eof")) items.push(this.topItem());
      return items;
    }

    topItem() {
      let mods = false;
      const first = this.peek();
      while (this.kw("static") || this.kw("public")) { this.next(); mods = true; }
      if (this.kw("struct")) return this.structDecl();
      const n = this.typeAhead(0);
      if (n && this.is("ident", undefined, n) && this.op("(", n + 1)) return this.funcDecl();
      if (mods) this.fail("Expected a method or struct declaration after 'static'", first);
      return this.statement();
    }

    structDecl() {
      const s = this.next();
      const name = this.expect("ident", undefined, "a struct name");
      this.expect("op", "{", "'{'");
      const fields = [];
      while (!this.op("}")) {
        if (this.is("eof")) this.fail("This struct is never closed with }", s);
        while (this.kw("public")) this.next();
        if (this.kw("static")) this.fail("Sprout structs hold data only — declare methods outside the struct");
        const ty = this.type();
        for (;;) {
          const f = this.expect("ident", undefined, "a field name");
          if (this.op("(")) this.fail("Sprout structs hold data only — declare methods outside the struct", f);
          if (this.op("=")) this.fail("Fields can't have initial values here — they start at their default", this.peek());
          fields.push({ type: ty, name: f.value, line: f.line, col: f.col });
          if (!this.op(",")) break;
          this.next();
        }
        this.semi();
      }
      this.next();
      if (this.op(";")) this.next();
      return { k: "Struct", name: name.value, fields, line: name.line, col: name.col };
    }

    funcDecl() {
      const ret = this.type();
      const name = this.next();
      this.expect("op", "(");
      const params = [];
      while (!this.op(")")) {
        const ty = this.type();
        const pn = this.expect("ident", undefined, "a parameter name");
        params.push({ type: ty, name: pn.value, line: pn.line, col: pn.col });
        if (!this.op(")")) this.expect("op", ",", "',' or ')'");
      }
      this.next();
      if (!this.op("{")) this.fail("Expected '{' to start the method body");
      const body = this.block();
      return { k: "Func", ret, name: name.value, params, body, line: name.line, col: name.col };
    }

    block() {
      const open = this.expect("op", "{", "'{'");
      const body = [];
      while (!this.op("}")) {
        if (this.is("eof")) this.fail("} expected — a block that starts here is never closed", open);
        body.push(this.statement());
      }
      this.next();
      return { k: "Block", body, line: open.line, col: open.col };
    }

    statement() {
      const t = this.peek();
      const P = this.pos(t);
      if (this.op("{")) return this.block();
      if (this.op(";")) { this.next(); return { k: "Block", body: [], ...P }; }
      if (this.kw("if")) {
        this.next(); this.expect("op", "(", "'(' after if");
        const cond = this.expr(); this.expect("op", ")", "')'");
        const then = this.statement();
        let els = null;
        if (this.kw("else")) { this.next(); els = this.statement(); }
        return { k: "If", cond, then, els, ...P };
      }
      if (this.kw("while")) {
        this.next(); this.expect("op", "(", "'(' after while");
        const cond = this.expr(); this.expect("op", ")", "')'");
        return { k: "While", cond, body: this.statement(), ...P };
      }
      if (this.kw("for")) {
        this.next(); this.expect("op", "(", "'(' after for");
        let init = null, cond = null;
        const update = [];
        if (!this.op(";")) init = this.isDecl() ? this.varDecl() : this.simple();
        this.semi();
        if (!this.op(";")) cond = this.expr();
        this.semi();
        while (!this.op(")")) {
          update.push(this.simple());
          if (!this.op(")")) this.expect("op", ",", "',' or ')'");
        }
        this.next();
        return { k: "For", init, cond, update, body: this.statement(), ...P };
      }
      if (this.kw("foreach")) {
        this.next(); this.expect("op", "(", "'(' after foreach");
        const ty = this.type();
        const nm = this.expect("ident", undefined, "a loop variable name");
        this.expect("kw", "in", "'in'");
        const iter = this.expr();
        this.expect("op", ")", "')'");
        return { k: "Foreach", type: ty, name: nm.value, iter, body: this.statement(), ...P };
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
      if (this.kw("static") || this.kw("struct")) this.fail("Methods and structs must be declared at the top level of the program, not inside a block");
      if (this.isDecl()) {
        if (this.op("(", this.typeAhead(0) + 1)) this.fail("Methods must be declared at the top level of the program, not inside another method or block");
        const s = this.varDecl();
        this.semi();
        return s;
      }
      const s = this.simple();
      this.semi();
      return s;
    }

    varDecl() {
      const ty = this.type();
      const nm = this.expect("ident", undefined, "a variable name");
      let init = null;
      if (this.op("=")) {
        this.next();
        init = this.op("{") ? this.arrayInit() : this.expr();
      }
      if (this.op(",")) this.fail("Declare one variable per statement in Sprout");
      return { k: "Var", type: ty, name: nm.value, init, line: nm.line, col: nm.col };
    }

    arrayInit() {
      const open = this.next();
      const items = [];
      while (!this.op("}")) {
        if (this.is("eof")) this.fail("} expected", open);
        items.push(this.expr());
        if (!this.op("}")) this.expect("op", ",", "',' or '}'");
      }
      this.next();
      return { k: "ArrayInit", items, line: open.line, col: open.col };
    }

    simple() {
      const t = this.peek();
      if (this.op("++") || this.op("--")) {
        const o = this.next().value;
        const target = this.unary();
        return { k: "IncDec", op: o, target, line: t.line, col: t.col };
      }
      const e = this.expr();
      const a = this.peek();
      if (a.type === "op" && ASSIGN_OPS.includes(a.value)) {
        this.next();
        const value = this.op("{") ? this.arrayInit() : this.expr();
        return { k: "Assign", op: a.value, target: e, value, line: a.line, col: a.col };
      }
      if (a.type === "op" && (a.value === "++" || a.value === "--")) {
        this.next();
        return { k: "IncDec", op: a.value, target: e, line: a.line, col: a.col };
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
      if (this.op("!") || this.op("-") || this.op("+")) {
        this.next();
        return { k: "Unary", op: t.value, e: this.unary(), line: t.line, col: t.col };
      }
      if (this.op("++") || this.op("--")) this.fail("Sprout only allows ++ and -- as statements of their own, like i++;");
      if (this.op("(") && this.is("kw", undefined, 1) && ["int", "double", "bool", "string"].includes(this.peek(1).value) && this.op(")", 2)) {
        this.next();
        const to = this.next().value;
        this.next();
        return { k: "Cast", to, e: this.unary(), line: t.line, col: t.col };
      }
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
            if (this.is("eof")) this.fail(") expected", t);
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
          const n = this.expect("ident", undefined, "a member name after '.'");
          e = { k: "Member", obj: e, name: n.value, line: n.line, col: n.col };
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
            const sub = new Parser(lex(p.code, p.line, p.col));
            if (sub.is("eof")) throw new CompileError("Empty {} in an interpolated string", p.line, p.col);
            const e = sub.expr();
            if (!sub.is("eof")) sub.fail(`Unexpected ${describe(sub.peek())} inside { }`);
            return e;
          });
          return { k: "Interp", parts, ...P };
        }
        case "ident": return { k: "Name", name: t.value, ...P };
        case "kw":
          if (t.value === "true" || t.value === "false") return { k: "Bool", v: t.value === "true", ...P };
          if (["int", "double", "string", "bool"].includes(t.value) && this.op(".")) return { k: "TypeName", name: t.value, ...P };
          if (t.value === "new") return this.newExpr(t);
          if (TYPE_KW.has(t.value)) this.fail(`Expected a variable name after '${t.value}'`, this.peek());
          break;
        case "op":
          if (t.value === "(") { const e = this.expr(); this.expect("op", ")", "')'"); return e; }
          if (t.value === "{") this.fail("A { ... } list of values needs a type in front: new int[] { ... }", t);
      }
      this.fail(`Unexpected ${describe(t)}`, t);
    }

    newExpr(t) {
      const P = this.pos(t);
      const base = this.baseType();
      if (this.op("[") && !this.op("]", 1)) {
        this.next();
        const size = this.expr();
        this.expect("op", "]", "']'");
        let extra = 0;
        while (this.op("[") && this.op("]", 1)) { this.next(); this.next(); extra++; }
        return { k: "NewArray", elem: Object.assign({}, base, { arr: extra }), size, ...P };
      }
      if (this.op("[")) {
        let n = 0;
        while (this.op("[") && this.op("]", 1)) { this.next(); this.next(); n++; }
        if (!this.op("{")) this.fail("Expected '{' with the array's values, or a size like new int[10]");
        const init = this.arrayInit();
        return { k: "ArrayLit", elem: Object.assign({}, base, { arr: n - 1 }), items: init.items, ...P };
      }
      let called = false;
      if (this.op("(")) { this.next(); this.expect("op", ")", "')' — Sprout constructors take no arguments"); called = true; }
      let inits = null, items = null;
      if (this.op("{")) {
        if (this.is("ident", undefined, 1) && this.op("=", 2)) {
          this.next();
          inits = [];
          while (!this.op("}")) {
            const f = this.expect("ident", undefined, "a field name");
            this.expect("op", "=", "'='");
            inits.push({ name: f.value, value: this.expr(), line: f.line, col: f.col });
            if (!this.op("}")) this.expect("op", ",", "',' or '}'");
          }
          this.next();
        } else items = this.arrayInit().items;
      } else if (!called) this.fail("Expected '()' or '{' after the type in a new expression");
      return { k: "NewObj", type: base, inits, items, ...P };
    }
  }

  // ===================================================================== types
  const T = { int: { k: "int" }, double: { k: "double" }, bool: { k: "bool" }, string: { k: "string" }, void: { k: "void" } };
  const arrT = e => ({ k: "array", elem: e });
  const listT = e => ({ k: "list", elem: e });
  function tname(t) {
    switch (t.k) {
      case "array": return tname(t.elem) + "[]";
      case "list": return `List<${tname(t.elem)}>`;
      case "struct": return t.name;
      default: return t.k;
    }
  }
  const same = (a, b) => tname(a) === tname(b);
  const isNum = t => t.k === "int" || t.k === "double";
  const isSeq = t => t.k === "array" || t.k === "list";
  const eqable = t => t.k === "int" || t.k === "double" || t.k === "bool" || t.k === "string";

  // ===================================================================== checker
  class Checker {
    constructor(items) {
      this.items = items;
      this.structs = new Map();
      this.structList = [];
      this.funcs = new Map();
      this.funcList = [];
      this.main = [];
      this.types = new Map();
      this.scopes = [];
      this.fn = null;
      this.loop = 0;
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
      if (s.name === "var") this.err("'var' can only be used for a local variable with a value", s);
      if (T[s.name]) t = T[s.name];
      else if (s.name === "List") {
        if (!s.arg) this.err("List needs an element type, like List<int>", s);
        const e = this.rtype(s.arg);
        if (e.k === "void") this.err("A list can't hold void", s);
        t = listT(e);
      } else if (this.structs.has(s.name)) t = this.structs.get(s.name);
      else if (["Dictionary", "char", "long", "float", "object", "decimal"].includes(s.name))
        this.err(`The type '${s.name}' isn't part of Sprout yet`, s);
      else this.err(`The type or namespace name '${s.name}' could not be found`, s);
      for (let i = 0; i < (s.arr || 0); i++) {
        if (t.k === "void") this.err("An array can't hold void", s);
        t = arrT(t);
      }
      return t;
    }

    check() {
      // 1. structs
      for (const it of this.items) if (it.k === "Struct") {
        if (this.structs.has(it.name) || T[it.name] || it.name === "List") this.err(`The type '${it.name}' is already defined`, it);
        const st = { k: "struct", name: it.name, fields: null, decl: it };
        this.structs.set(it.name, st);
        this.structList.push(st);
      }
      for (const st of this.structList) {
        const seen = new Set();
        st.fields = st.decl.fields.map(f => {
          if (seen.has(f.name)) this.err(`The type '${st.name}' already contains a definition for '${f.name}'`, f);
          seen.add(f.name);
          if (f.name === st.name) this.err(`Member names can't be the same as their enclosing type`, f);
          const t = this.rtype(f.type);
          if (t.k === "void") this.err("A field can't be void", f);
          return { name: f.name, t };
        });
      }
      // structs can't contain themselves by value
      const visiting = new Set(), done = new Set();
      const visit = (st, via) => {
        if (done.has(st.name)) return;
        if (visiting.has(st.name)) this.err(`Struct member '${via}' causes a cycle in the struct layout of '${st.name}'`, st.decl);
        visiting.add(st.name);
        for (const f of st.fields) if (f.t.k === "struct") visit(f.t, f.name);
        visiting.delete(st.name);
        done.add(st.name);
      };
      this.structList.forEach(s => visit(s, ""));
      this.structList.forEach(s => this.use(s));
      // 2. function signatures
      for (const it of this.items) if (it.k === "Func") {
        if (this.funcs.has(it.name)) this.err(`A method named '${it.name}' is already defined — Sprout has no overloading`, it);
        if (this.structs.has(it.name)) this.err(`'${it.name}' is already the name of a struct`, it);
        const ret = this.use(it.ret.name === "void" && !it.ret.arr ? T.void : this.rtype(it.ret));
        const names = new Set();
        const params = it.params.map(p => {
          if (names.has(p.name)) this.err(`The parameter name '${p.name}' is a duplicate`, p);
          names.add(p.name);
          const t = this.rtype(p.type);
          if (t.k === "void") this.err("A parameter can't be void", p);
          return { name: p.name, t: this.use(t), node: p };
        });
        const f = { name: it.name, ret, params, body: it.body, decl: it, line: it.line };
        this.funcs.set(it.name, f);
        this.funcList.push(f);
      }
      // 3. function bodies
      for (const f of this.funcList) {
        this.fn = f; this.loop = 0;
        this.scopes = [new Map()];
        f.params.forEach(p => this.declare(p.name, p.t, p.node));
        this.st(f.body);
        if (f.ret.k !== "void" && !returns(f.body)) this.err(`'${f.name}': not all code paths return a value`, f.decl);
      }
      // 4. top-level statements
      this.fn = null; this.loop = 0;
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
    declare(name, t, node, ro) {
      if (this.lookup(name)) this.err(`A local variable or parameter named '${name}' is already defined in this scope`, node);
      this.scopes[this.scopes.length - 1].set(name, { t, ro: !!ro });
    }
    assignable(from, to) { return same(from, to) || (from.k === "int" && to.k === "double"); }
    conv(e, to) {
      const t = this.ex(e);
      if (!this.assignable(t, to)) {
        let hint = "";
        if (t.k === "double" && to.k === "int") hint = ". An explicit conversion exists — write (int)";
        else if (t.k === "string" && isNum(to)) hint = `. To read a number from text use ${to.k}.Parse(...)`;
        else if (isNum(t) && to.k === "string") hint = ". Use .ToString() or $\"{...}\"";
        this.err(`Cannot implicitly convert type '${tname(t)}' to '${tname(to)}'${hint}`, e);
      }
      return t;
    }
    cond(e) {
      const t = this.ex(e);
      if (t.k !== "bool") this.err(`Cannot implicitly convert type '${tname(t)}' to 'bool' — a condition must be true or false`, e);
    }
    scoped(s) { this.push(); this.st(s); this.pop(); }

    st(s) {
      switch (s.k) {
        case "Block": this.push(); s.body.forEach(x => this.st(x)); this.pop(); return;
        case "Var": {
          let t;
          if (s.type.name === "var" && !s.type.arr) {
            if (!s.init) this.err("Implicitly-typed variables must be initialized", s);
            if (s.init.k === "ArrayInit") this.err("Can't use 'var' with { ... } — write the type, like int[]", s);
            t = this.ex(s.init);
            if (t.k === "void") this.err("Cannot assign void to an implicitly-typed variable", s.init);
          } else {
            t = this.rtype(s.type);
            if (t.k === "void") this.err("A variable can't be void", s);
            if (s.init) {
              if (s.init.k === "ArrayInit") {
                if (t.k !== "array") this.err(`A { ... } initializer can only fill an array, not a '${tname(t)}'`, s.init);
                s.init.items.forEach(x => this.conv(x, t.elem));
                s.init.t = t;
              } else this.conv(s.init, t);
            }
          }
          s.vt = this.use(t);
          this.declare(s.name, t, s);
          return;
        }
        case "Assign": {
          const tt = this.lv(s.target);
          s.tt = tt;
          if (s.op === "=") {
            if (s.value.k === "ArrayInit") {
              if (tt.k !== "array") this.err("A { ... } initializer can only fill an array", s.value);
              s.value.items.forEach(x => this.conv(x, tt.elem));
              s.value.t = tt;
            } else this.conv(s.value, tt);
            return;
          }
          if (s.value.k === "ArrayInit") this.err("Unexpected { ... } here", s.value);
          const vt = this.ex(s.value);
          if (s.op === "+=" && tt.k === "string") {
            if (vt.k === "void") this.err("Can't add void to a string", s.value);
            s.mode = "concat";
            return;
          }
          if (!isNum(tt) || !isNum(vt)) this.err(`Operator '${s.op}' cannot be applied to operands of type '${tname(tt)}' and '${tname(vt)}'`, s);
          if (tt.k === "int" && vt.k === "double") this.err("Cannot implicitly convert type 'double' to 'int'. An explicit conversion exists — write (int)", s.value);
          s.mode = tt.k;
          return;
        }
        case "IncDec": {
          const tt = this.lv(s.target);
          if (!isNum(tt)) this.err(`Operator '${s.op}' cannot be applied to a '${tname(tt)}'`, s);
          s.tt = tt;
          return;
        }
        case "ExprStmt":
          if (s.e.k !== "Call") this.err("Only assignment, call, increment and decrement can be used as a statement", s);
          this.ex(s.e);
          return;
        case "If":
          this.cond(s.cond);
          if (s.then.k === "Var" || (s.els && s.els.k === "Var")) this.err("A declaration can't be the whole body of an if — wrap it in { }", s);
          this.scoped(s.then);
          if (s.els) this.scoped(s.els);
          return;
        case "While":
          this.cond(s.cond);
          this.loop++; this.scoped(s.body); this.loop--;
          return;
        case "For":
          this.push();
          if (s.init) this.st(s.init);
          if (s.cond) this.cond(s.cond);
          s.update.forEach(u => {
            if (u.k === "ExprStmt" && u.e.k !== "Call") this.err("A for-loop step must be an assignment, call, ++ or --", u);
            this.st(u);
          });
          this.loop++; this.scoped(s.body); this.loop--;
          this.pop();
          return;
        case "Foreach": {
          const it = this.ex(s.iter);
          let el;
          if (isSeq(it)) el = it.elem;
          else if (it.k === "string") el = T.string;
          else this.err(`foreach statement cannot operate on variables of type '${tname(it)}'`, s.iter);
          let vt;
          if (s.type.name === "var" && !s.type.arr) vt = el;
          else {
            vt = this.rtype(s.type);
            if (!this.assignable(el, vt)) this.err(`Cannot convert type '${tname(el)}' to '${tname(vt)}'`, s);
          }
          s.vt = this.use(vt); s.it = it;
          this.push();
          this.declare(s.name, vt, s, true);
          this.loop++; this.scoped(s.body); this.loop--;
          this.pop();
          return;
        }
        case "Return": {
          if (!this.fn) {
            if (s.value) this.err("Top-level code can't return a value — use return; to stop early", s);
            return;
          }
          const rt = this.fn.ret;
          if (rt.k === "void") { if (s.value) this.err(`Since '${this.fn.name}' returns void, a return keyword must not be followed by an expression`, s); }
          else {
            if (!s.value) this.err(`'${this.fn.name}' must return a value of type '${tname(rt)}'`, s);
            this.conv(s.value, rt);
          }
          return;
        }
        case "Break": case "Continue":
          if (!this.loop) this.err("No enclosing loop out of which to break or continue", s);
          return;
      }
      this.err("Unknown statement", s);
    }

    lv(e) {
      if (e.k === "Name") {
        const t = this.ex(e);
        if (e.slot.ro) this.err(`Cannot assign to '${e.name}' because it is a 'foreach iteration variable'`, e);
        return t;
      }
      if (e.k === "Index") {
        const t = this.ex(e);
        if (e.obj.t.k === "string") this.err("Strings can't be changed in place — build a new string instead", e);
        return t;
      }
      if (e.k === "Member") {
        const t = this.ex(e);
        if (!e.field) this.err(`'${e.name}' can't be assigned to — it is read only`, e);
        if (!this.isLv(e.obj)) this.err("Cannot modify this struct field because the struct is not stored in a variable", e);
        return t;
      }
      this.err("The left-hand side of an assignment must be a variable, field or indexer", e);
    }
    isLv(e) {
      if (e.k === "Name") return !e.slot.ro;
      if (e.k === "Index") return e.obj.t.k !== "string";
      if (e.k === "Member") return !!e.field && this.isLv(e.obj);
      return false;
    }

    ex(e) { const t = this.ex0(e); e.t = t; this.use(t); return t; }
    ex0(e) {
      switch (e.k) {
        case "Int":
          if (e.v > 2147483647) this.err("Integral constant is too large for an int (largest is 2147483647)", e);
          return T.int;
        case "Double": return T.double;
        case "Str": return T.string;
        case "Bool": return T.bool;
        case "Interp":
          e.parts.forEach(p => { if (typeof p !== "string" && this.ex(p).k === "void") this.err("A void value can't be put in a string", p); });
          return T.string;
        case "Name": {
          const v = this.lookup(e.name);
          if (v) { e.slot = v; return v.t; }
          if (this.funcs.has(e.name)) this.err(`'${e.name}' is a method — call it with ${e.name}(...)`, e);
          if (e.name === "Console" || e.name === "Math") this.err(`'${e.name}' is a class, not a value`, e);
          this.err(`The name '${e.name}' does not exist in the current context`, e);
          break;
        }
        case "TypeName": this.err(`'${e.name}' is a type, not a value`, e); break;
        case "Unary": {
          const t = this.ex(e.e);
          if (e.op === "!") { if (t.k !== "bool") this.err(`Operator '!' cannot be applied to operand of type '${tname(t)}'`, e); return T.bool; }
          if (!isNum(t)) this.err(`Operator '${e.op}' cannot be applied to operand of type '${tname(t)}'`, e);
          return t;
        }
        case "Cast": {
          const t = this.ex(e.e);
          if ((e.to === "int" || e.to === "double") && isNum(t)) return T[e.to];
          if (t.k === e.to) return t;
          const hint = t.k === "string" && isNum(T[e.to]) ? ` — use ${e.to}.Parse(...)` : e.to === "string" ? " — use .ToString()" : "";
          this.err(`Cannot convert type '${tname(t)}' to '${e.to}'${hint}`, e);
          break;
        }
        case "Bin": {
          const lt = this.ex(e.l), rt = this.ex(e.r), op = e.op;
          const bad = () => this.err(`Operator '${op}' cannot be applied to operands of type '${tname(lt)}' and '${tname(rt)}'`, e);
          if (op === "+" && (lt.k === "string" || rt.k === "string")) {
            if (lt.k === "void" || rt.k === "void") bad();
            e.mode = "concat"; return T.string;
          }
          if ("+-*/%".includes(op)) {
            if (!isNum(lt) || !isNum(rt)) bad();
            const t = lt.k === "int" && rt.k === "int" ? T.int : T.double;
            e.mode = t.k; return t;
          }
          if (["<", ">", "<=", ">="].includes(op)) {
            if (!isNum(lt) || !isNum(rt)) bad();
            e.mode = "num"; return T.bool;
          }
          if (op === "==" || op === "!=") {
            if ((isNum(lt) && isNum(rt)) || (lt.k === "bool" && rt.k === "bool")) e.mode = "num";
            else if (lt.k === "string" && rt.k === "string") e.mode = "str";
            else if (isSeq(lt) && same(lt, rt)) e.mode = "ref";
            else bad();
            return T.bool;
          }
          if (op === "&&" || op === "||") {
            if (lt.k !== "bool" || rt.k !== "bool") bad();
            return T.bool;
          }
          bad();
          break;
        }
        case "Cond": {
          this.cond(e.c);
          const a = this.ex(e.a), b = this.ex(e.b);
          if (same(a, b)) return a;
          if (isNum(a) && isNum(b)) return T.double;
          this.err(`Type of conditional expression cannot be determined because there is no implicit conversion between '${tname(a)}' and '${tname(b)}'`, e);
          break;
        }
        case "Index": {
          const ot = this.ex(e.obj), it = this.ex(e.index);
          if (it.k !== "int") this.err(`Cannot implicitly convert type '${tname(it)}' to 'int' — positions must be ints`, e.index);
          if (isSeq(ot)) return ot.elem;
          if (ot.k === "string") return T.string;
          this.err(`Cannot apply indexing with [] to an expression of type '${tname(ot)}'`, e);
          break;
        }
        case "Member": return this.member(e);
        case "Call": return this.call(e);
        case "NewArray": {
          const el = this.rtype(e.elem);
          if (el.k === "void") this.err("An array can't hold void", e);
          const st = this.ex(e.size);
          if (st.k !== "int") this.err(`Array size must be an int, not '${tname(st)}'`, e.size);
          e.el = el;
          return arrT(el);
        }
        case "ArrayLit": {
          const el = this.rtype(e.elem);
          if (el.k === "void") this.err("An array can't hold void", e);
          e.items.forEach(x => this.conv(x, el));
          e.el = el;
          return arrT(el);
        }
        case "NewObj": {
          const t = this.rtype(e.type);
          if (t.k === "list") {
            if (e.inits) this.err("A list initializer takes values, like new List<int> { 1, 2 }", e);
            (e.items || []).forEach(x => this.conv(x, t.elem));
            return t;
          }
          if (t.k === "struct") {
            if (e.items) this.err(`Initialize struct fields by name, like new ${t.name} { Field = value }`, e);
            const seen = new Set();
            (e.inits || []).forEach(i => {
              const f = t.fields.find(f => f.name === i.name);
              if (!f) this.err(`'${t.name}' does not contain a definition for '${i.name}'`, i);
              if (seen.has(i.name)) this.err(`Member '${i.name}' is set more than once`, i);
              seen.add(i.name);
              i.field = f;
              this.conv(i.value, f.t);
            });
            return t;
          }
          if (t.k === "array") this.err("Write an array size or values: new int[5] or new int[] { 1, 2 }", e);
          this.err(`Cannot create a '${tname(t)}' with new — just write a value`, e);
          break;
        }
        case "ArrayInit": this.err("A { ... } list of values can only be used when declaring an array — elsewhere write new int[] { ... }", e); break;
      }
      this.err("Unknown expression", e);
    }

    isClass(e, name) { return e.k === "Name" && e.name === name && !this.lookup(name); }

    member(e) {
      if (this.isClass(e.obj, "Math")) {
        if (e.name === "PI" || e.name === "E") { e.builtin = "Math." + e.name; return T.double; }
        this.err(`'Math' does not contain a definition for '${e.name}'${MATH_FNS.includes(e.name) ? " — it's a method, add (...)" : ""}`, e);
      }
      if (this.isClass(e.obj, "Console")) this.err(`'Console.${e.name}' is a method — call it with (...)`, e);
      if (e.obj.k === "TypeName") {
        if (e.obj.name === "int" && (e.name === "MaxValue" || e.name === "MinValue")) { e.builtin = "int." + e.name; return T.int; }
        this.err(`'${e.obj.name}' does not contain a definition for '${e.name}'`, e);
      }
      const ot = this.ex(e.obj);
      if (ot.k === "array" && e.name === "Length") { e.builtin = "len"; return T.int; }
      if (ot.k === "list" && e.name === "Count") { e.builtin = "len"; return T.int; }
      if (ot.k === "string" && e.name === "Length") { e.builtin = "slen"; return T.int; }
      if (ot.k === "struct") {
        const f = ot.fields.find(f => f.name === e.name);
        if (f) { e.field = f; return f.t; }
      }
      let hint = "";
      if (ot.k === "list" && e.name === "Length") hint = " — lists use .Count";
      if (ot.k === "array" && e.name === "Count") hint = " — arrays use .Length";
      if (/^(To|Add|Remove|Contains|Substring|Split|Trim|Replace|IndexOf|Clear|StartsWith|EndsWith)/.test(e.name)) hint = " — if it's a method, add (...)";
      this.err(`'${tname(ot)}' does not contain a definition for '${e.name}'${hint}`, e);
    }

    args(e, ts, name) {
      if (e.args.length !== ts.length) this.err(`'${name}' takes ${ts.length} argument${ts.length === 1 ? "" : "s"} but was given ${e.args.length}`, e);
      e.args.forEach((a, i) => this.conv(a, ts[i]));
    }

    call(e) {
      const c = e.callee;
      if (c.k === "Name") {
        const f = this.funcs.get(c.name);
        if (!f) {
          if (this.lookup(c.name)) this.err(`'${c.name}' is a variable but is used like a method`, c);
          this.err(`The name '${c.name}' does not exist in the current context`, c);
        }
        this.args(e, f.params.map(p => p.t), c.name);
        e.fn = f;
        return f.ret;
      }
      if (c.k !== "Member") this.err("This expression can't be called like a method", e);
      const on = c.obj;
      const sig = (name, ts, ret) => { this.args(e, ts, name); e.builtin = name; return ret; };
      if (this.isClass(on, "Console")) {
        if (c.name === "WriteLine" || c.name === "Write") {
          const max = 1, min = c.name === "Write" ? 1 : 0;
          if (e.args.length < min || e.args.length > max) this.err(`Console.${c.name} takes ${min === max ? "1 argument" : "0 or 1 arguments"} in Sprout — use $"..." to combine values`, e);
          if (e.args.length && this.ex(e.args[0]).k === "void") this.err("Can't print a void value", e.args[0]);
          e.builtin = "Console." + c.name;
          return T.void;
        }
        this.err(`'Console' does not contain a definition for '${c.name}'`, c);
      }
      if (this.isClass(on, "Math")) {
        if (!MATH_FNS.includes(c.name)) this.err(`'Math' does not contain a definition for '${c.name}'`, c);
        const n = ["Max", "Min", "Pow"].includes(c.name) ? 2 : 1;
        if (e.args.length !== n) this.err(`Math.${c.name} takes ${n} argument${n === 1 ? "" : "s"}`, e);
        const ts = e.args.map(a => { const t = this.ex(a); if (!isNum(t)) this.err(`Math.${c.name} needs a number, not '${tname(t)}'`, a); return t; });
        e.builtin = "Math." + c.name;
        if (c.name === "Abs") return ts[0];
        if (c.name === "Max" || c.name === "Min") return ts[0].k === "int" && ts[1].k === "int" ? T.int : T.double;
        return T.double;
      }
      if (on.k === "TypeName") {
        if (on.name === "int" && c.name === "Parse") return sig("int.Parse", [T.string], T.int);
        if (on.name === "double" && c.name === "Parse") return sig("double.Parse", [T.string], T.double);
        if (on.name === "string" && c.name === "Join") {
          if (e.args.length !== 2) this.err("string.Join takes 2 arguments: a separator and an array or List", e);
          this.conv(e.args[0], T.string);
          const t = this.ex(e.args[1]);
          if (!isSeq(t)) this.err("string.Join needs an array or List as its second argument", e.args[1]);
          e.builtin = "string.Join";
          return T.string;
        }
        this.err(`'${on.name}' does not contain a definition for '${c.name}'`, c);
      }
      const ot = this.ex(on);
      if (c.name === "ToString") {
        if (e.args.length) this.err("ToString takes no arguments in Sprout", e);
        if (ot.k === "void") this.err("Can't call ToString on void", e);
        e.builtin = "ToString";
        return T.string;
      }
      if (ot.k === "string") {
        switch (c.name) {
          case "ToUpper": case "ToLower": case "Trim": return sig("s." + c.name, [], T.string);
          case "Contains": case "StartsWith": case "EndsWith": return sig("s." + c.name, [T.string], T.bool);
          case "IndexOf": return sig("s.IndexOf", [T.string], T.int);
          case "Replace": return sig("s.Replace", [T.string, T.string], T.string);
          case "Split": this.use(arrT(T.string)); return sig("s.Split", [T.string], arrT(T.string));
          case "Substring":
            if (e.args.length < 1 || e.args.length > 2) this.err("Substring takes 1 or 2 arguments: a start and an optional length", e);
            e.args.forEach(a => this.conv(a, T.int));
            e.builtin = "s.Substring";
            return T.string;
        }
      }
      if (ot.k === "list") {
        switch (c.name) {
          case "Add": return sig("l.Add", [ot.elem], T.void);
          case "RemoveAt": return sig("l.RemoveAt", [T.int], T.void);
          case "Clear": return sig("l.Clear", [], T.void);
          case "Contains":
            if (!eqable(ot.elem)) this.err(`Contains works on lists of int, double, bool or string, not '${tname(ot.elem)}'`, c);
            return sig("l.Contains", [ot.elem], T.bool);
        }
      }
      this.err(`'${tname(ot)}' does not contain a definition for '${c.name}'`, c);
    }
  }
  const MATH_FNS = ["Sqrt", "Floor", "Ceiling", "Round", "Abs", "Max", "Min", "Pow"];

  function hasBreak(s) {
    if (!s) return false;
    switch (s.k) {
      case "Break": return true;
      case "Block": return s.body.some(hasBreak);
      case "If": return hasBreak(s.then) || hasBreak(s.els);
      default: return false; // loops own their breaks
    }
  }
  function returns(s) {
    if (!s) return false;
    switch (s.k) {
      case "Return": return true;
      case "Block": return s.body.some(returns);
      case "If": return !!s.els && returns(s.then) && returns(s.els);
      case "While": return s.cond.k === "Bool" && s.cond.v === true && !hasBreak(s.body);
      case "For": return !s.cond && !hasBreak(s.body);
      default: return false;
    }
  }

  function compile(src) {
    const items = new Parser(lex(src)).program();
    return new Checker(items).check();
  }

  // ===================================================================== formatting (shared with C runtime)
  function fmtDouble(x) {
    if (Number.isNaN(x)) return "NaN";
    if (x === Infinity) return "∞";
    if (x === -Infinity) return "-∞";
    if (x === 0) return "0";
    const s = x.toExponential();
    let [m, e] = s.split("e");
    const neg = m[0] === "-";
    if (neg) m = m.slice(1);
    const d = m.replace(".", "");
    const ex = parseInt(e, 10);
    let body;
    if (ex >= 15 || ex < -5) body = d[0] + (d.length > 1 ? "." + d.slice(1) : "") + "E" + (ex < 0 ? "-" : "+") + String(Math.abs(ex)).padStart(2, "0");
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
      case "bool": return v ? "True" : "False";
      case "string": return nested ? quote(v) : v;
      case "array": case "list": return "[" + v.map(x => fmt(t.elem, x, true)).join(", ") + "]";
      case "struct": return t.fields.length ? `${t.name} { ${t.fields.map(f => `${f.name} = ${fmt(f.t, v[f.name], true)}`).join(", ")} }` : `${t.name} { }`;
    }
    return "?";
  }
  const top = (t, v) => fmt(t, v, false);

  // ===================================================================== interpreter
  const MAX_DEPTH = 10000;
  class Ret { constructor(v) { this.v = v; } }
  const BRK = { brk: 1 }, CNT = { cnt: 1 };
  const WS = /^[ \t\n\v\f\r]+|[ \t\n\v\f\r]+$/g;

  class Env {
    constructor(parent) { this.v = new Map(); this.parent = parent; }
    get(n) { for (let e = this; e; e = e.parent) { const x = e.v.get(n); if (x !== undefined || e.v.has(n)) return x; } }
    holder(n) { for (let e = this; e; e = e.parent) if (e.v.has(n)) return e.v; }
  }

  function defV(t) {
    switch (t.k) {
      case "int": case "double": return 0;
      case "bool": return false;
      case "string": return "";
      case "array": case "list": return [];
      case "struct": { const o = {}; for (const f of t.fields) o[f.name] = defV(f.t); return o; }
    }
    return null;
  }
  function copy(t, v) {
    if (t.k !== "struct") return v;
    const o = {};
    for (const f of t.fields) o[f.name] = copy(f.t, v[f.name]);
    return o;
  }
  const overflow = line => new RuntimeError("OverflowException", "Arithmetic operation resulted in an overflow.", line);
  const chkI = (r, line) => { if (r > 2147483647 || r < -2147483648) throw overflow(line); return r; };
  function indexFail(i, n, list, line) {
    if (list) return new RuntimeError("ArgumentOutOfRangeException", `Index was out of range. Must be non-negative and less than the size of the collection. Index: ${i}, Count: ${n}.`, line);
    return new RuntimeError("IndexOutOfRangeException", `Index was outside the bounds of the array. Index: ${i}, Length: ${n}.`, line);
  }
  function d2i(x, line) {
    if (Number.isNaN(x) || x <= -2147483649 || x >= 2147483648) throw overflow(line);
    return Math.trunc(x) | 0;
  }
  function roundEven(x) {
    if (!isFinite(x)) return x;
    const f = Math.floor(x), d = x - f;
    if (d < 0.5) return f;
    if (d > 0.5) return f + 1;
    return f % 2 === 0 ? f : f + 1;
  }
  const isSpace = c => " \t\n\v\f\r".includes(c);

  class Machine {
    constructor(chk, out) { this.chk = chk; this.out = out; this.depth = 0; }
    run() {
      const env = new Env(null);
      try { for (const s of this.chk.main) this.st(s, env); }
      catch (e) { if (!(e instanceof Ret)) throw e; }
    }

    block(s, env) { if (s.k === "Block") { const e2 = new Env(env); for (const x of s.body) this.st(x, e2); } else this.st(s, new Env(env)); }

    st(s, env) {
      switch (s.k) {
        case "Block": { const e2 = new Env(env); for (const x of s.body) this.st(x, e2); return; }
        case "Var": {
          let v;
          if (!s.init) v = defV(s.vt);
          else if (s.init.k === "ArrayInit") v = s.init.items.map(x => copy(s.vt.elem, this.ev(x, env)));
          else v = copy(s.vt, this.ev(s.init, env));
          env.v.set(s.name, v);
          return;
        }
        case "Assign": {
          let v = s.value.k === "ArrayInit" ? s.value.items.map(x => copy(s.tt.elem, this.ev(x, env))) : this.ev(s.value, env);
          const ref = this.ref(s.target, env);
          if (s.op === "=") { ref.set(copy(s.tt, v)); return; }
          const old = ref.get();
          if (s.mode === "concat") ref.set(old + top(s.value.t, v));
          else ref.set(this.arith(s.op[0], s.mode, old, v, s.line));
          return;
        }
        case "IncDec": {
          const ref = this.ref(s.target, env);
          const d = s.op === "++" ? 1 : -1;
          const r = ref.get() + d;
          ref.set(s.tt.k === "int" ? chkI(r, s.line) : r);
          return;
        }
        case "ExprStmt": this.ev(s.e, env); return;
        case "If":
          if (this.ev(s.cond, env)) this.block(s.then, env);
          else if (s.els) this.block(s.els, env);
          return;
        case "While":
          while (this.ev(s.cond, env)) {
            try { this.block(s.body, env); }
            catch (e) { if (e === BRK) break; if (e !== CNT) throw e; }
          }
          return;
        case "For": {
          const e2 = new Env(env);
          if (s.init) this.st(s.init, e2);
          while (!s.cond || this.ev(s.cond, e2)) {
            try { this.block(s.body, e2); }
            catch (e) { if (e === BRK) break; if (e !== CNT) throw e; }
            for (const u of s.update) this.st(u, e2);
          }
          return;
        }
        case "Foreach": {
          const it = this.ev(s.iter, env);
          if (s.it.k === "string") {
            for (let i = 0; i < it.length; i++) {
              const e2 = new Env(env); e2.v.set(s.name, it[i]);
              try { this.block(s.body, e2); }
              catch (e) { if (e === BRK) break; if (e !== CNT) throw e; }
            }
            return;
          }
          for (let i = 0; i < it.length; i++) {
            const e2 = new Env(env); e2.v.set(s.name, copy(s.vt, it[i]));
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
      if (e.k === "Index") {
        const o = this.ev(e.obj, env), i = this.ev(e.index, env);
        if (i < 0 || i >= o.length) throw indexFail(i, o.length, e.obj.t.k === "list", e.line);
        return { get: () => o[i], set: v => { o[i] = v; } };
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
          case "/":
            if (b === 0) throw new RuntimeError("DivideByZeroException", "Attempted to divide by zero.", line);
            if (a === -2147483648 && b === -1) throw overflow(line);
            return Math.trunc(a / b) | 0;
          case "%":
            if (b === 0) throw new RuntimeError("DivideByZeroException", "Attempted to divide by zero.", line);
            return (a % b) | 0;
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
        case "Unary": {
          const v = this.ev(e.e, env);
          if (e.op === "!") return !v;
          if (e.op === "+") return v;
          if (e.t.k === "int") { if (v === -2147483648) throw overflow(e.line); return -v | 0; }
          return -v;
        }
        case "Cast": {
          const v = this.ev(e.e, env);
          if (e.to === "int" && e.e.t.k === "double") return d2i(v, e.line);
          return v;
        }
        case "Bin": {
          if (e.op === "&&") return this.ev(e.l, env) && this.ev(e.r, env);
          if (e.op === "||") return this.ev(e.l, env) || this.ev(e.r, env);
          const a = this.ev(e.l, env), b = this.ev(e.r, env);
          switch (e.mode) {
            case "concat": return top(e.l.t, a) + top(e.r.t, b);
            case "int": case "double": return this.arith(e.op, e.mode, a, b, e.line);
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
          if (i < 0 || i >= o.length) throw indexFail(i, o.length, e.obj.t.k === "list", e.line);
          return o[i];
        }
        case "Member":
          if (e.builtin === "len" || e.builtin === "slen") return this.ev(e.obj, env).length;
          if (e.builtin === "Math.PI") return Math.PI;
          if (e.builtin === "Math.E") return Math.E;
          if (e.builtin === "int.MaxValue") return 2147483647;
          if (e.builtin === "int.MinValue") return -2147483648;
          return this.ev(e.obj, env)[e.name];
        case "Call": return e.fn ? this.callUser(e, env) : this.builtin(e, env);
        case "NewArray": {
          const n = this.ev(e.size, env);
          if (n < 0) throw overflow(e.line);
          if (n > 50000000) throw new RuntimeError("OutOfMemoryException", "Insufficient memory to continue the execution of the program.", e.line);
          const a = new Array(n);
          for (let i = 0; i < n; i++) a[i] = defV(e.el);
          return a;
        }
        case "ArrayLit": return e.items.map(x => copy(e.el, this.ev(x, env)));
        case "NewObj": {
          if (e.t.k === "list") return (e.items || []).map(x => copy(e.t.elem, this.ev(x, env)));
          const o = defV(e.t);
          for (const i of e.inits || []) o[i.name] = copy(i.field.t, this.ev(i.value, env));
          return o;
        }
      }
      throw new Error("Internal error: unknown expression " + e.k);
    }

    callUser(e, env) {
      const f = e.fn;
      this.lastFn = f;
      const args = e.args.map((a, i) => copy(f.params[i].t, this.ev(a, env)));
      if (++this.depth > MAX_DEPTH) { this.depth = 0; throw stackFail(f); }
      const fe = new Env(null);
      f.params.forEach((p, i) => fe.v.set(p.name, args[i]));
      try { this.block(f.body, fe); return null; }
      catch (x) { if (x instanceof Ret) return x.v; throw x; }
      finally { if (this.depth > 0) this.depth--; }
    }

    builtin(e, env) {
      const A = e.args.map(a => this.ev(a, env));
      const L = e.line;
      const recv = () => this.ev(e.callee.obj, env);
      switch (e.builtin) {
        case "Console.WriteLine": this.out((A.length ? top(e.args[0].t, A[0]) : "") + "\n"); return null;
        case "Console.Write": this.out(top(e.args[0].t, A[0])); return null;
        case "Math.Sqrt": return Math.sqrt(A[0]);
        case "Math.Floor": return Math.floor(A[0]);
        case "Math.Ceiling": return Math.ceil(A[0]);
        case "Math.Round": return roundEven(A[0]);
        case "Math.Pow": return Math.pow(A[0], A[1]);
        case "Math.Abs":
          if (e.t.k === "int") { if (A[0] === -2147483648) throw overflow(L); return Math.abs(A[0]); }
          return Math.abs(A[0]);
        case "Math.Max": case "Math.Min": {
          const [a, b] = A;
          if (Number.isNaN(a) || Number.isNaN(b)) return NaN;
          return e.builtin === "Math.Max" ? (a > b ? a : b) : (a < b ? a : b);
        }
        case "int.Parse": {
          const s = A[0];
          if (!/^[ \t\n\v\f\r]*[+-]?[0-9]+[ \t\n\v\f\r]*$/.test(s)) throw new RuntimeError("FormatException", `The input string '${s.slice(0, 200)}' was not in a correct format.`, L);
          const n = Number(s.replace(WS, ""));
          if (n > 2147483647 || n < -2147483648) throw new RuntimeError("OverflowException", "Value was either too large or too small for an Int32.", L);
          return n | 0;
        }
        case "double.Parse": {
          const s = A[0].replace(WS, "");
          const n = /^[0-9+\-.eE]+$/.test(s) && /[0-9]/.test(s) ? Number(s) : NaN;
          if (Number.isNaN(n)) throw new RuntimeError("FormatException", `The input string '${A[0].slice(0, 200)}' was not in a correct format.`, L);
          return n;
        }
        case "string.Join": return A[1].map(x => top(e.args[1].t.elem, x)).join(A[0]);
        case "ToString": return top(e.callee.obj.t, recv());
      }
      const o = recv();
      switch (e.builtin) {
        case "s.ToUpper": return o.replace(/[a-z]+/g, c => c.toUpperCase());
        case "s.ToLower": return o.replace(/[A-Z]+/g, c => c.toLowerCase());
        case "s.Trim": return o.replace(WS, "");
        case "s.Contains": return o.includes(A[0]);
        case "s.StartsWith": return o.startsWith(A[0]);
        case "s.EndsWith": return o.endsWith(A[0]);
        case "s.IndexOf": return o.indexOf(A[0]);
        case "s.Replace":
          if (A[0] === "") throw new RuntimeError("ArgumentException", "String cannot be of zero length. (Parameter 'oldValue')", L);
          return o.split(A[0]).join(A[1]);
        case "s.Split": return A[0] === "" ? [o] : o.split(A[0]);
        case "s.Substring": {
          const st = A[0];
          if (st < 0 || st > o.length) throw new RuntimeError("ArgumentOutOfRangeException", "startIndex cannot be larger than length of string.", L);
          const len = A.length > 1 ? A[1] : o.length - st;
          if (len < 0 || st + len > o.length) throw new RuntimeError("ArgumentOutOfRangeException", "Index and length must refer to a location within the string.", L);
          return o.substr(st, len);
        }
        case "l.Add": o.push(copy(e.callee.obj.t.elem, A[0])); return null;
        case "l.RemoveAt":
          if (A[0] < 0 || A[0] >= o.length) throw indexFail(A[0], o.length, true, L);
          o.splice(A[0], 1); return null;
        case "l.Clear": o.length = 0; return null;
        case "l.Contains": return o.includes(A[0]);
      }
      throw new Error("Internal error: unknown built-in " + e.builtin);
    }
  }
  const stackFail = f => new RuntimeError("StackOverflowException", `The program recursed too deeply in '${f.name}'.`, f.line);

  function errorText(r) {
    if (r.phase === "compile") return `error (line ${r.line}, col ${r.col}): ${r.error}`;
    return `Unhandled exception. System.${r.kind}: ${r.error}\n   at line ${r.line}`;
  }

  // run(src, out) -> { ok, phase?, kind?, error?, line?, col? }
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
      if (e instanceof RangeError && m.lastFn) { const x = stackFail(m.lastFn); return { ok: false, phase: "runtime", kind: x.kind, error: x.message, line: x.line }; }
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
#include <errno.h>

typedef const char* str;
static int sp_depth __attribute__((unused)) = 0;

static void sp_fail(const char* kind, const char* msg, int line) {
  fflush(stdout);
  fprintf(stderr, "Unhandled exception. System.%s: %s\n   at line %d\n", kind, msg, line);
  exit(1);
}
static void sp_overflow(int line) { sp_fail("OverflowException", "Arithmetic operation resulted in an overflow.", line); }
static void* sp_alloc(size_t n) {
  void* p = calloc(1, n ? n : 1);
  if (!p) sp_fail("OutOfMemoryException", "Insufficient memory to continue the execution of the program.", 0);
  return p;
}
static void* sp_grow(void* p, size_t n) {
  p = realloc(p, n);
  if (!p) sp_fail("OutOfMemoryException", "Insufficient memory to continue the execution of the program.", 0);
  return p;
}
static void sp_index_fail(int32_t i, int32_t n, bool list, int line) {
  char m[200];
  if (list) {
    snprintf(m, sizeof m, "Index was out of range. Must be non-negative and less than the size of the collection. Index: %d, Count: %d.", (int)i, (int)n);
    sp_fail("ArgumentOutOfRangeException", m, line);
  }
  snprintf(m, sizeof m, "Index was outside the bounds of the array. Index: %d, Length: %d.", (int)i, (int)n);
  sp_fail("IndexOutOfRangeException", m, line);
}

/* ---- checked int arithmetic (C leaves overflow undefined; Sprout stops the program) */
static int32_t sp_add(int32_t a, int32_t b, int line) { int32_t r; if (__builtin_add_overflow(a, b, &r)) sp_overflow(line); return r; }
static int32_t sp_sub(int32_t a, int32_t b, int line) { int32_t r; if (__builtin_sub_overflow(a, b, &r)) sp_overflow(line); return r; }
static int32_t sp_mul(int32_t a, int32_t b, int line) { int32_t r; if (__builtin_mul_overflow(a, b, &r)) sp_overflow(line); return r; }
static int32_t sp_div(int32_t a, int32_t b, int line) {
  if (b == 0) sp_fail("DivideByZeroException", "Attempted to divide by zero.", line);
  if (a == INT32_MIN && b == -1) sp_overflow(line);
  return a / b;
}
static int32_t sp_mod(int32_t a, int32_t b, int line) {
  if (b == 0) sp_fail("DivideByZeroException", "Attempted to divide by zero.", line);
  if (b == -1) return 0;
  return a % b;
}
static int32_t sp_neg(int32_t a, int line) { if (a == INT32_MIN) sp_overflow(line); return -a; }
static int32_t sp_abs(int32_t a, int line) { if (a == INT32_MIN) sp_overflow(line); return a < 0 ? -a : a; }
static int32_t sp_imax(int32_t a, int32_t b) { return a > b ? a : b; }
static int32_t sp_imin(int32_t a, int32_t b) { return a < b ? a : b; }
static double sp_dmax(double a, double b) { return (isnan(a) || isnan(b)) ? NAN : (a > b ? a : b); }
static double sp_dmin(double a, double b) { return (isnan(a) || isnan(b)) ? NAN : (a < b ? a : b); }
static int32_t sp_d2i(double x, int line) {
  if (isnan(x) || x <= -2147483649.0 || x >= 2147483648.0) sp_overflow(line);
  return (int32_t)x;
}

/* ---- strings (immutable; memory is released when the program exits) */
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
static bool sp_streq(str a, str b) { return strcmp(a, b) == 0; }
static str sp_int_str(int32_t v) { char* r = sp_alloc(16); snprintf(r, 16, "%d", (int)v); return r; }
static str sp_dbl_str(double x) {
  if (isnan(x)) return "NaN";
  if (isinf(x)) return x > 0 ? "\xE2\x88\x9E" : "-\xE2\x88\x9E";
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
    sprintf(o, "E%c%02d", ex < 0 ? '-' : '+', ex < 0 ? -ex : ex);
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
  if (i < 0 || i >= n) sp_index_fail(i, n, false, line);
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
  if (!*a) sp_fail("ArgumentException", "String cannot be of zero length. (Parameter 'oldValue')", line);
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
static str sp_substr(str s, int32_t st, int32_t len, bool has_len, int line) {
  int32_t n = sp_len(s);
  if (st < 0 || st > n) sp_fail("ArgumentOutOfRangeException", "startIndex cannot be larger than length of string.", line);
  if (!has_len) len = n - st;
  if (len < 0 || (int64_t)st + len > n) sp_fail("ArgumentOutOfRangeException", "Index and length must refer to a location within the string.", line);
  char* r = sp_alloc((size_t)len + 1); memcpy(r, s + st, (size_t)len);
  return r;
}
static void sp_format_fail(str s, int line) {
  char m[300];
  snprintf(m, sizeof m, "The input string '%.200s' was not in a correct format.", s);
  sp_fail("FormatException", m, line);
}
static int32_t sp_parse_int(str s, int line) {
  const char* p = s;
  while (sp_ws(*p)) p++;
  const char* st = p;
  if (*p == '+' || *p == '-') p++;
  if (!isdigit((unsigned char)*p)) sp_format_fail(s, line);
  while (isdigit((unsigned char)*p)) p++;
  const char* end = p;
  while (sp_ws(*p)) p++;
  if (*p) sp_format_fail(s, line);
  char tmp[64]; size_t n = (size_t)(end - st);
  if (n > 40) sp_fail("OverflowException", "Value was either too large or too small for an Int32.", line);
  memcpy(tmp, st, n); tmp[n] = 0;
  long long v = strtoll(tmp, NULL, 10);
  if (v > INT32_MAX || v < INT32_MIN) sp_fail("OverflowException", "Value was either too large or too small for an Int32.", line);
  return (int32_t)v;
}
static double sp_parse_dbl(str s, int line) {
  str t = sp_trim(s);
  bool digit = false;
  for (const char* p = t; *p; p++) {
    if (!strchr("0123456789+-.eE", *p)) sp_format_fail(s, line);
    if (isdigit((unsigned char)*p)) digit = true;
  }
  if (!digit) sp_format_fail(s, line);
  char* end; double v = strtod(t, &end);
  if (*end) sp_format_fail(s, line);
  return v;
}
static void sp_println(str s) { fputs(s, stdout); fputc('\n', stdout); }
static void sp_print(str s) { fputs(s, stdout); }

/* ---- per-type helpers for the built-in value types */
static int32_t def_int(void) { return 0; }
static double def_dbl(void) { return 0; }
static bool def_bool(void) { return false; }
static str def_str(void) { return ""; }
static str str_int(int32_t v) { return sp_int_str(v); }
static str str_dbl(double v) { return sp_dbl_str(v); }
static str str_bool(bool v) { return v ? "True" : "False"; }
static str str_str(str v) { return sp_quote(v); }
static str raw_int(int32_t v) { return sp_int_str(v); }
static str raw_dbl(double v) { return sp_dbl_str(v); }
static str raw_bool(bool v) { return v ? "True" : "False"; }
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

  class CGen {
    constructor(chk) { this.chk = chk; this.tmp = 0; this.loops = []; }
    t() { return "_t" + (this.tmp++); }

    gen() {
      const chk = this.chk;
      const out = [C_PRELUDE];
      const arrays = new Map();
      for (const t of chk.types.values()) if (isSeq(t)) arrays.set(ckey(t), t);
      const structs = [];
      { // topological order: a struct's by-value struct fields come first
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
        out.push(`static ${K} def_${K}(void);\nstatic str str_${K}(${K} v);\nstatic str raw_${K}(${K} v);`);
      }
      for (const [K, t] of arrays) {
        const E = ctype(t.elem);
        out.push(`static ${K}* def_${K}(void);\nstatic ${K}* new_${K}(int32_t n, int line);\nstatic str str_${K}(${K}* a);\nstatic str raw_${K}(${K}* a);`);
        void E;
      }
      out.push("\n/* ---- method prototypes */");
      for (const f of chk.funcList) out.push(`static ${this.sig(f, "f_" + f.name)};`);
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
      out.push("\n/* ---- methods */");
      for (const f of chk.funcList) out.push(this.func(f));
      out.push("\n/* ---- top-level statements */\nint main(void) {");
      this.fn = null;
      const body = [];
      for (const s of chk.main) this.st(s, body, 1);
      out.push(body.join("\n"));
      out.push("  return 0;\n}\n");
      return out.join("\n");
    }

    sig(f, name) {
      const ps = f.params.map(p => `${ctype(p.t)} v_${p.name}`).join(", ") || "void";
      return `${ctype(f.ret)} ${name}(${ps})`;
    }

    structHelpers(st) {
      const K = ckey(st);
      const init = st.fields.map(f => `  v.F_${f.name} = def_${ckey(f.t)}();`).join("\n");
      let s = `static ${K} def_${K}(void) {\n  ${K} v;\n  memset(&v, 0, sizeof v);\n${init}\n  return v;\n}\n`;
      if (!st.fields.length) s += `static str str_${K}(${K} v) { (void)v; return "${st.name} { }"; }\n`;
      else {
        const parts = st.fields.map((f, i) => `  sb_add(&b, ${cstr((i ? ", " : "") + f.name + " = ")}); sb_add(&b, str_${ckey(f.t)}(v.F_${f.name}));`).join("\n");
        s += `static str str_${K}(${K} v) {\n  sp_sb b = {0};\n  sb_add(&b, ${cstr(st.name + " { ")});\n${parts}\n  sb_add(&b, " }");\n  return sb_done(&b);\n}\n`;
      }
      s += `static str raw_${K}(${K} v) { return str_${K}(v); }`;
      return s;
    }

    arrayHelpers(K, el) {
      const E = ctype(el), EK = ckey(el);
      let s = String.raw`static ${K}* new_${K}(int32_t n, int line) {
  if (n < 0) sp_overflow(line);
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
static ${E}* at_${K}(${K}* a, int32_t i, bool list, int line) {
  if (i < 0 || i >= a->len) sp_index_fail(i, a->len, list, line);
  return &a->data[i];
}
static void add_${K}(${K}* a, ${E} v) {
  if (a->len == a->cap) {
    a->cap = a->cap ? a->cap * 2 : 4;
    a->data = sp_grow(a->data, sizeof(${E}) * (size_t)a->cap);
  }
  a->data[a->len++] = v;
}
static void rm_${K}(${K}* a, int32_t i, int line) {
  if (i < 0 || i >= a->len) sp_index_fail(i, a->len, true, line);
  memmove(a->data + i, a->data + i + 1, sizeof(${E}) * (size_t)(a->len - i - 1));
  a->len--;
}
static void clear_${K}(${K}* a) { a->len = 0; }
static str str_${K}(${K}* a) {
  sp_sb b = {0};
  sb_add(&b, "[");
  for (int32_t i = 0; i < a->len; i++) { if (i) sb_add(&b, ", "); sb_add(&b, str_${EK}(a->data[i])); }
  sb_add(&b, "]");
  return sb_done(&b);
}
static str raw_${K}(${K}* a) { return str_${K}(a); }
static str join_${K}(str sep, ${K}* a) {
  sp_sb b = {0};
  for (int32_t i = 0; i < a->len; i++) { if (i) sb_add(&b, sep); sb_add(&b, raw_${EK}(a->data[i])); }
  return sb_done(&b);
}`;
      if (eqable(el)) s += `\nstatic bool has_${K}(${K}* a, ${E} v) {\n  for (int32_t i = 0; i < a->len; i++) if (eq_${EK}(a->data[i], v)) return true;\n  return false;\n}`;
      return s;
    }

    func(f) {
      this.fn = f;
      const lines = [];
      lines.push(`static ${this.sig(f, "f_" + f.name + "_body")} {`);
      for (const s of f.body.body) this.st(s, lines, 1);
      lines.push("}");
      const args = f.params.map(p => "v_" + p.name).join(", ");
      const guard = `  if (++sp_depth > ${MAX_DEPTH}) sp_fail("StackOverflowException", ${cstr(`The program recursed too deeply in '${f.name}'.`)}, ${f.line});`;
      lines.push(`static ${this.sig(f, "f_" + f.name)} {`);
      lines.push(guard);
      if (f.ret.k === "void") lines.push(`  f_${f.name}_body(${args});\n  sp_depth--;`);
      else lines.push(`  ${ctype(f.ret)} r = f_${f.name}_body(${args});\n  sp_depth--;\n  return r;`);
      lines.push("}");
      return lines.join("\n");
    }

    // value of e as a string for printing / concatenation
    top(e) { return e.t.k === "string" ? this.g(e) : `str_${ckey(e.t)}(${this.g(e)})`; }
    topOf(t, x) { return t.k === "string" ? x : `str_${ckey(t)}(${x})`; }

    g(e) {
      const L = e.line;
      switch (e.k) {
        case "Int": return e.v === 2147483648 ? "2147483648" : `INT32_C(${e.v})`;
        case "Double": {
          if (!isFinite(e.v)) return "HUGE_VAL";
          let s = String(e.v);
          if (!/[.eE]/.test(s)) s += ".0";
          return s;
        }
        case "Str": return cstr(e.v);
        case "Bool": return e.v ? "true" : "false";
        case "Interp": {
          const ps = e.parts.filter(p => p !== "").map(p => typeof p === "string" ? cstr(p) : this.top(p));
          if (!ps.length) return '""';
          return ps.reduce((a, b) => `sp_concat(${a}, ${b})`);
        }
        case "Name": return "v_" + e.name;
        case "Unary": {
          const x = this.g(e.e);
          if (e.op === "!") return `(!${x})`;
          if (e.op === "+") return x;
          return e.t.k === "int" ? `sp_neg(${x}, ${L})` : `(-${x})`;
        }
        case "Cast": {
          const x = this.g(e.e);
          if (e.to === "int" && e.e.t.k === "double") return `sp_d2i(${x}, ${L})`;
          if (e.to === "double") return `((double)(${x}))`;
          return x;
        }
        case "Bin": {
          if (e.mode === "concat") return `sp_concat(${this.top(e.l)}, ${this.top(e.r)})`;
          const a = this.g(e.l), b = this.g(e.r);
          if (e.op === "&&" || e.op === "||") return `(${a} ${e.op} ${b})`;
          if (e.mode === "int") {
            const fn = { "+": "sp_add", "-": "sp_sub", "*": "sp_mul", "/": "sp_div", "%": "sp_mod" }[e.op];
            return `${fn}(${a}, ${b}, ${L})`;
          }
          if (e.mode === "double") {
            if (e.op === "%") return `fmod((double)(${a}), (double)(${b}))`;
            return `((double)(${a}) ${e.op} (double)(${b}))`;
          }
          if (e.mode === "str") return e.op === "==" ? `sp_streq(${a}, ${b})` : `(!sp_streq(${a}, ${b}))`;
          return `(${a} ${e.op} ${b})`;
        }
        case "Cond": return `(${this.g(e.c)} ? ${this.g(e.a)} : ${this.g(e.b)})`;
        case "Index": {
          if (e.obj.t.k === "string") return `sp_str_at(${this.g(e.obj)}, ${this.g(e.index)}, ${L})`;
          return `(*at_${ckey(e.obj.t)}(${this.g(e.obj)}, ${this.g(e.index)}, ${e.obj.t.k === "list"}, ${L}))`;
        }
        case "Member":
          switch (e.builtin) {
            case "len": return `((${this.g(e.obj)})->len)`;
            case "slen": return `sp_len(${this.g(e.obj)})`;
            case "Math.PI": return "3.141592653589793";
            case "Math.E": return "2.718281828459045";
            case "int.MaxValue": return "INT32_MAX";
            case "int.MinValue": return "INT32_MIN";
          }
          return `(${this.g(e.obj)}).F_${e.name}`;
        case "Call": return e.fn ? `f_${e.fn.name}(${e.args.map(a => this.g(a)).join(", ")})` : this.builtin(e);
        case "NewArray": return `new_${ckey(e.t)}(${this.g(e.size)}, ${L})`;
        case "ArrayLit": case "ArrayInit": return this.seqLit(e.t, e.items, L);
        case "NewObj": {
          if (e.t.k === "list") return this.seqLit(e.t, e.items || [], L);
          const K = ckey(e.t);
          if (!e.inits || !e.inits.length) return `def_${K}()`;
          const v = this.t();
          const sets = e.inits.map(i => `${v}.F_${i.name} = ${this.g(i.value)};`).join(" ");
          return `({ ${K} ${v} = def_${K}(); ${sets} ${v}; })`;
        }
      }
      throw new Error("C generator: unknown expression " + e.k);
    }

    seqLit(t, items, L) {
      const K = ckey(t);
      if (!items.length) return `new_${K}(0, ${L})`;
      return `from_${K}(${items.length}, (${ctype(t.elem)}[]){ ${items.map(x => this.g(x)).join(", ")} })`;
    }

    builtin(e) {
      const a = e.args.map(x => this.g(x));
      const L = e.line;
      const o = () => this.g(e.callee.obj);
      switch (e.builtin) {
        case "Console.WriteLine": return `sp_println(${e.args.length ? this.top(e.args[0]) : '""'})`;
        case "Console.Write": return `sp_print(${this.top(e.args[0])})`;
        case "Math.Sqrt": return `sqrt(${a[0]})`;
        case "Math.Floor": return `floor(${a[0]})`;
        case "Math.Ceiling": return `ceil(${a[0]})`;
        case "Math.Round": return `nearbyint(${a[0]})`;
        case "Math.Pow": return `pow(${a[0]}, ${a[1]})`;
        case "Math.Abs": return e.t.k === "int" ? `sp_abs(${a[0]}, ${L})` : `fabs(${a[0]})`;
        case "Math.Max": return e.t.k === "int" ? `sp_imax(${a[0]}, ${a[1]})` : `sp_dmax(${a[0]}, ${a[1]})`;
        case "Math.Min": return e.t.k === "int" ? `sp_imin(${a[0]}, ${a[1]})` : `sp_dmin(${a[0]}, ${a[1]})`;
        case "int.Parse": return `sp_parse_int(${a[0]}, ${L})`;
        case "double.Parse": return `sp_parse_dbl(${a[0]}, ${L})`;
        case "string.Join": return `join_${ckey(e.args[1].t)}(${a[0]}, ${a[1]})`;
        case "ToString": return this.topOf(e.callee.obj.t, o());
        case "s.ToUpper": return `sp_upper(${o()})`;
        case "s.ToLower": return `sp_lower(${o()})`;
        case "s.Trim": return `sp_trim(${o()})`;
        case "s.Contains": return `sp_contains(${o()}, ${a[0]})`;
        case "s.StartsWith": return `sp_starts(${o()}, ${a[0]})`;
        case "s.EndsWith": return `sp_ends(${o()}, ${a[0]})`;
        case "s.IndexOf": return `sp_index_of(${o()}, ${a[0]})`;
        case "s.Replace": return `sp_replace(${o()}, ${a[0]}, ${a[1]}, ${L})`;
        case "s.Split": return `sp_split(${o()}, ${a[0]})`;
        case "s.Substring": return a.length === 1 ? `sp_substr(${o()}, ${a[0]}, 0, false, ${L})` : `sp_substr(${o()}, ${a[0]}, ${a[1]}, true, ${L})`;
        case "l.Add": return `add_${ckey(e.callee.obj.t)}(${o()}, ${a[0]})`;
        case "l.RemoveAt": return `rm_${ckey(e.callee.obj.t)}(${o()}, ${a[0]}, ${L})`;
        case "l.Clear": return `clear_${ckey(e.callee.obj.t)}(${o()})`;
        case "l.Contains": return `has_${ckey(e.callee.obj.t)}(${o()}, ${a[0]})`;
      }
      throw new Error("C generator: unknown built-in " + e.builtin);
    }

    body(s, out, d) {
      if (s.k === "Block") { for (const x of s.body) this.st(x, out, d); }
      else this.st(s, out, d);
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
        case "Var": {
          const init = s.init ? this.g(s.init) : `def_${ckey(s.vt)}()`;
          out.push(`${I}${ctype(s.vt)} v_${s.name} = ${init};`);
          return;
        }
        case "Assign": {
          const vt = s.value.t;
          const v = this.t();
          if (s.op === "=") {
            out.push(`${I}{ ${ctype(s.tt)} ${v} = ${this.g(s.value)}; ${this.g(s.target)} = ${v}; }`);
            return;
          }
          const p = this.t();
          let rhs;
          if (s.mode === "concat") rhs = `sp_concat(*${p}, ${this.topOf(vt, v)})`;
          else if (s.mode === "int") rhs = `${{ "+": "sp_add", "-": "sp_sub", "*": "sp_mul", "/": "sp_div", "%": "sp_mod" }[s.op[0]]}(*${p}, ${v}, ${L})`;
          else rhs = s.op[0] === "%" ? `fmod(*${p}, (double)${v})` : `*${p} ${s.op[0]} (double)${v}`;
          out.push(`${I}{ ${ctype(vt)} ${v} = ${this.g(s.value)}; ${ctype(s.tt)}* ${p} = &(${this.g(s.target)}); *${p} = ${rhs}; }`);
          return;
        }
        case "IncDec": {
          const p = this.t();
          const rhs = s.tt.k === "int" ? `${s.op === "++" ? "sp_add" : "sp_sub"}(*${p}, 1, ${L})` : `*${p} ${s.op[0]} 1`;
          out.push(`${I}{ ${ctype(s.tt)}* ${p} = &(${this.g(s.target)}); *${p} = ${rhs}; }`);
          return;
        }
        case "ExprStmt": out.push(`${I}${this.g(s.e)};`); return;
        case "If": {
          out.push(`${I}if (${this.g(s.cond)}) {`);
          this.body(s.then, out, d + 1);
          if (s.els) {
            out.push(`${I}} else {`);
            this.body(s.els, out, d + 1);
          }
          out.push(I + "}");
          return;
        }
        case "While":
          out.push(`${I}while (${this.g(s.cond)}) {`);
          this.loops.push(null);
          this.body(s.body, out, d + 1);
          this.loops.pop();
          out.push(I + "}");
          return;
        case "For": {
          const label = "next_" + (this.tmp++);
          out.push(I + "{");
          if (s.init) this.st(s.init, out, d + 1);
          out.push(`${I}  for (;;) {`);
          if (s.cond) out.push(`${I}    if (!(${this.g(s.cond)})) break;`);
          this.loops.push(label);
          this.body(s.body, out, d + 2);
          this.loops.pop();
          out.push(`${I}    ${label}: ;`);
          for (const u of s.update) this.st(u, out, d + 2);
          out.push(`${I}  }`);
          out.push(I + "}");
          return;
        }
        case "Foreach": {
          const a = this.t(), i = this.t();
          out.push(I + "{");
          if (s.it.k === "string") {
            out.push(`${I}  str ${a} = ${this.g(s.iter)};`);
            out.push(`${I}  for (int32_t ${i} = 0; ${i} < sp_len(${a}); ${i}++) {`);
            out.push(`${I}    str v_${s.name} = sp_str_at(${a}, ${i}, ${L});`);
          } else {
            out.push(`${I}  ${ctype(s.it)} ${a} = ${this.g(s.iter)};`);
            out.push(`${I}  for (int32_t ${i} = 0; ${i} < ${a}->len; ${i}++) {`);
            out.push(`${I}    ${ctype(s.vt)} v_${s.name} = ${a}->data[${i}];`);
          }
          this.loops.push(null);
          this.body(s.body, out, d + 2);
          this.loops.pop();
          out.push(`${I}  }`);
          out.push(I + "}");
          return;
        }
        case "Return":
          if (!this.fn) out.push(`${I}return 0;`);
          else out.push(s.value ? `${I}return ${this.g(s.value)};` : `${I}return;`);
          return;
        case "Break": out.push(I + "break;"); return;
        case "Continue": {
          const l = this.loops[this.loops.length - 1];
          out.push(l ? `${I}goto ${l};` : `${I}continue;`);
          return;
        }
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
        if (total > 2000000) throw new RuntimeError("OutputLimit", "Stopped: the program printed more than 2 MB of output.", 0);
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
    const die = r => { console.error(`${file}(${r.line},${r.col}): ${r.error}`); process.exit(1); };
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
