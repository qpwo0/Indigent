// Indigent 4 — a small, statically typed, memory-safe language that compiles to C.
//
// Layout by indentation; a line is a statement; comments start with --.
//   x = 5            a fixed value          ~x = 0     a value that can change
//   shape Vec        a value type with fields and methods; scale!(...) marks a changing method
//   fn f(a: int) -> int   with  needs <cond>  (checked on entry)  and  gives <cond on result>  (on exit)
//   for i in 0..<10 by 2,  repeat n,  match x  ->  cases with ranges and a required else
//   say / write / check / fail,   and / or / not,   value as type
//
// Front end: lexer (with INDENT/DEDENT) -> parser -> type checker.
// Back ends: a checked interpreter (the playground uses it) and a C code generator for
// native programs. Both check list bounds, int overflow, division by zero, contracts and
// stack depth, and report every error with the same words.
//
// Node CLI:
//   node indigent.js run   program.ind            run with the interpreter
//   node indigent.js check program.ind            type-check only
//   node indigent.js c     program.ind            print the generated C
//   node indigent.js build program.ind [-o name]  build a native program (needs gcc or clang)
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
  const KEYWORDS = new Set(["fn", "shape", "if", "then", "else", "while", "for", "in", "by", "repeat", "return",
    "stop", "skip", "match", "needs", "gives", "say", "write", "check", "fail", "as", "and", "or", "not",
    "true", "false", "self", "int", "real", "bool", "text"]);
  const TYPE_KW = new Set(["int", "real", "bool", "text"]);
  const OPS = ["..<", "..", "->", "==", "!=", "<=", ">=", "+=", "-=", "*=", "/=", "%=",
    "+", "-", "*", "/", "%", "<", ">", "=", "(", ")", "[", "]", ",", ".", ":", "~"];
  const FOREIGN = [
    ["//", "comments start with --"],
    ["&&", "write and"], ["||", "write or"], ["++", "write x += 1"],
    ["{", "Indigent uses indentation instead of { } — indent a block's lines under the line that opens it"],
    ["}", "Indigent uses indentation instead of { } — end a block by indenting less"],
    [";", "a statement ends at the end of its line — remove the ;"],
    ["!", "write not"], ["?", "write: if c then a else b"], ["$", "strings fill in {values} by themselves"],
    ["&", "write and"], ["|", "write or"]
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
        if (src[j] === "\n" || (src[j] === "-" && src[j + 1] === "-")) {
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
      if (c === " " || c === "\r" || (c === "\t" && !lineStart)) { adv(1); continue; }
      if (c === "-" && src[i + 1] === "-") { while (i < src.length && src[i] !== "\n") adv(1); continue; }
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
        push(dbl ? "real" : "int", Number(txt));
        continue;
      }
      if (/[A-Za-z_]/.test(c)) {
        let j = i;
        while (j < src.length && /[A-Za-z0-9_]/.test(src[j])) j++;
        let w = src.slice(i, j);
        if (src[j] === "!" && src[j + 1] !== "=" && !KEYWORDS.has(w)) { w += "!"; j++; }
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
            const m = { n: "\n", t: "\t", '"': '"', "\\": "\\" };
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
            if (d > 0) throw new CompileError("a { in this text is never closed with } (write {{ for a real brace)", line, col);
            if (buf) parts.push(buf);
            buf = "";
            parts.push({ code: src.slice(i + 1, j), line, col: col + 1 });
            adv(j + 1 - i); continue;
          }
          if (ch === "}") {
            if (src[i + 1] === "}") { buf += "}"; adv(2); continue; }
            throw new CompileError("a lone } in text must be written }}", line, col);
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
  const PREC = { or: 1, and: 2, "==": 4, "!=": 4, "<": 4, ">": 4, "<=": 4, ">=": 4, "+": 5, "-": 5, "*": 6, "/": 6, "%": 6 };
  const ASSIGN_OPS = ["=", "+=", "-=", "*=", "/=", "%="];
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
        if (toks[k].type === "kw" && toks[k].value === "shape" && toks[k + 1].type === "ident") this.shapes.add(toks[k + 1].value);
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
      this.fail(`expected a type (int, real, bool, text, [type] or a shape) but found ${describe(t)}`, t);
    }

    program() {
      const items = [];
      while (this.is("NEWLINE")) this.next();
      while (!this.is("eof")) {
        if (this.is("INDENT")) this.fail("this line is indented, but nothing above it opens a block");
        if (this.kw("shape")) items.push(this.shapeDecl());
        else if (this.kw("fn")) items.push(this.fnDecl());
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
      const s = this.next();
      const name = this.expect("ident", undefined, "a shape name");
      if (!/^[A-Z]/.test(name.value)) this.fail("shape names start with a capital letter, like Point", name);
      if (!this.is("NEWLINE")) this.fail("a shape's fields go on the indented lines below its name");
      this.next();
      if (!this.is("INDENT")) this.fail(`shape ${name.value} needs at least one field on an indented line`);
      this.next();
      const fields = [], methods = [];
      while (!this.is("DEDENT") && !this.is("eof")) {
        if (this.kw("fn")) { methods.push(this.fnDecl()); continue; }
        const f = this.expect("ident", undefined, "a field (name: type) or a method (fn ...)");
        this.expect("op", ":", "':' and the field's type");
        const ty = this.type();
        let def = null;
        if (this.op("=")) { this.next(); def = this.expr(); }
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
        const m = this.op("~") ? (this.next(), true) : false;
        const pn = this.expect("ident", undefined, "a parameter name");
        this.expect("op", ":", `':' and a type for parameter '${pn.value}'`);
        params.push({ type: this.type(), name: pn.value, mut: m, line: pn.line, col: pn.col });
        if (!this.op(")")) this.expect("op", ",", "',' or ')'");
      }
      this.next();
      let ret = null;
      if (this.op("->")) { this.next(); ret = this.type(); }
      const req = [], gives = [];
      let body;
      if (this.op("=")) {
        const eq = this.next();
        const e = this.expr();
        this.endStmt();
        body = { k: "Block", body: [{ k: "Return", value: e, line: eq.line, col: eq.col }], line: eq.line, col: eq.col };
      } else {
        if (!this.is("NEWLINE")) this.fail("expected '= value' or a body on the indented lines below");
        this.next();
        if (!this.is("INDENT")) this.fail(`fn ${name.value} needs a body on the indented lines below`);
        const open = this.next();
        while (this.kw("needs") || this.kw("gives")) {
          const which = this.next().value === "needs" ? req : gives;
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
          if (this.kw("needs") || this.kw("gives")) this.fail("needs and gives go first, right under the fn line");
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
      if (this.kw("if")) return this.ifStmt(true);
      if (this.kw("while")) { this.next(); const cond = this.expr(); return { k: "While", cond, body: this.block("while"), ...this.pos(t) }; }
      if (this.kw("for")) return this.forStmt();
      if (this.kw("repeat")) {
        this.next();
        const n = this.expr();
        return { k: "For", names: [this.hiddenName("rep")], iter: null, range: { lo: { k: "Int", v: 0, ...this.pos(t) }, hi: n, incl: false, step: null }, body: this.block("repeat"), ...this.pos(t) };
      }
      if (this.kw("match")) return this.matchStmt();
      if (this.kw("fn") || this.kw("shape")) this.fail(`${t.value} declarations go at the top level, not inside a block`);
      if (this.kw("needs") || this.kw("gives")) this.fail(`${t.value} belongs right under a fn line`);
      const s = this.lineStmt();
      this.endStmt();
      return s;
    }

    // a statement that fits on one line (also allowed after 'then' and in match cases)
    lineStmt() {
      const t = this.peek();
      const P = this.pos(t);
      const atEnd = () => this.is("NEWLINE") || this.is("eof") || this.is("DEDENT") || this.kw("else");
      if (this.kw("return")) { this.next(); return { k: "Return", value: atEnd() ? null : this.expr(), ...P }; }
      if (this.kw("stop")) { this.next(); return { k: "Break", ...P }; }
      if (this.kw("skip")) { this.next(); return { k: "Continue", ...P }; }
      if (this.kw("say") || this.kw("write")) {
        const w = this.next().value;
        const args = atEnd() && w === "say" ? [] : [this.expr()];
        return { k: "ExprStmt", e: { k: "Call", callee: { k: "Name", name: w === "say" ? "print" : "write", ...P }, args, ...P }, ...P };
      }
      if (this.kw("check")) {
        this.next();
        const args = [this.expr()];
        if (this.op(",")) { this.next(); args.push(this.expr()); }
        return { k: "ExprStmt", e: { k: "Call", callee: { k: "Name", name: "assert", ...P }, args, ...P }, ...P };
      }
      if (this.kw("fail")) { this.next(); return { k: "Fail", msg: this.expr(), ...P }; }
      if (this.op("~")) {
        this.next();
        const nm = this.expect("ident", undefined, "a name after ~");
        let ty = null, init = null;
        if (this.op(":")) { this.next(); ty = this.type(); }
        if (this.op("=")) { this.next(); init = this.expr(); }
        if (!ty && !init) this.fail(`give ~${nm.value} a value (~${nm.value} = 0) or a type (~${nm.value}: int)`);
        return { k: "Decl", mut: true, type: ty, name: nm.value, init, line: nm.line, col: nm.col };
      }
      if (this.is("ident") && this.op(":", 1)) {
        const nm = this.next(); this.next();
        const ty = this.type();
        this.expect("op", "=", `'=' and a value — ${nm.value} is fixed, so it needs one now (or declare ~${nm.value}: ...)`);
        return { k: "Decl", mut: false, type: ty, name: nm.value, init: this.expr(), line: nm.line, col: nm.col };
      }
      if (this.is("ident") && this.is("ident", undefined, 1) && (this.op("=", 2) || this.is("NEWLINE", undefined, 2))) {
        const ty = { string: "text", double: "real", float: "real", var: null, let: null, const: null, auto: null }[t.value];
        const nm = this.peek(1).value;
        if (ty === null) this.fail(`Indigent needs no '${t.value}': write ${nm} = ... for a fixed value, or ~${nm} = ... for one that changes`);
        this.fail(`write the name first: ${nm}: ${ty || t.value} = ...`);
      }
      if (this.is("kw") && TYPE_KW.has(t.value) && this.is("ident", undefined, 1))
        this.fail(`write the name first: ${this.peek(1).value}: ${t.value} = ...`);
      const e = this.expr();
      const a = this.peek();
      if (a.type === "op" && ASSIGN_OPS.includes(a.value)) {
        this.next();
        const value = this.expr();
        if (a.value === "=" && e.k === "Name") return { k: "Bind", name: e.name, init: value, line: e.line, col: e.col };
        return { k: "Assign", op: a.value, target: e, value, line: a.line, col: a.col };
      }
      return { k: "ExprStmt", e, ...P };
    }

    ifStmt(top) {
      const t = this.next();
      const cond = this.expr();
      if (this.kw("then")) {
        this.next();
        const one = this.lineStmt();
        let els = null;
        if (this.kw("else")) {
          this.next();
          if (this.kw("if")) this.fail("chain with else if using indented blocks");
          const o2 = this.lineStmt();
          els = { k: "Block", body: [o2], line: o2.line, col: o2.col };
        }
        if (top) this.endStmt();
        return { k: "If", cond, then: { k: "Block", body: [one], line: one.line, col: one.col }, els, line: t.line, col: t.col };
      }
      const then = this.block("if");
      let els = null;
      if (this.kw("else")) {
        this.next();
        els = this.kw("if") ? this.ifStmt(false) : this.block("else");
      }
      return { k: "If", cond, then, els, line: t.line, col: t.col };
    }

    forStmt() {
      const t = this.next();
      if (this.op("(")) this.fail("Indigent loops read: for i in 0..<10 or for x in items");
      const names = [this.expect("ident", undefined, "a loop variable name").value];
      if (this.op(",")) { this.next(); names.push(this.expect("ident", undefined, "a second loop variable").value); }
      this.expect("kw", "in", "'in'");
      const a = this.expr();
      let range = null;
      if (this.op("..") || this.op("..<")) {
        const incl = this.next().value === "..";
        const hi = this.expr();
        let step = null;
        if (this.kw("by")) { this.next(); step = this.expr(); }
        range = { lo: a, hi, incl, step };
      }
      return { k: "For", names, iter: range ? null : a, range, body: this.block("for"), line: t.line, col: t.col };
    }

    lit() {
      const t = this.next();
      let neg = false, n = t;
      if (t.type === "op" && t.value === "-") { neg = true; n = this.next(); }
      if (n.type === "int" || n.type === "real") return { vt: VT[n.type], v: neg ? -n.value : n.value, line: t.line, col: t.col };
      if (neg) this.fail("expected a number after -", n);
      if (n.type === "text") return { vt: "string", v: n.value, line: t.line, col: t.col };
      if (n.type === "kw" && (n.value === "true" || n.value === "false")) return { vt: "bool", v: n.value === "true", line: t.line, col: t.col };
      this.fail("a case must be a fixed value like 3, \"yes\", true, or a range like 1..5", n);
    }
    pattern() {
      const lo = this.lit();
      if (this.op("..") || this.op("..<")) {
        const incl = this.next().value === "..";
        return { k: "range", lo, hi: this.lit(), incl, line: lo.line, col: lo.col };
      }
      return { k: "lit", ...lo };
    }
    // match cases: (else | pattern, pattern ...) -> body NEWLINE
    arms(t, body) {
      if (!this.is("NEWLINE")) this.fail("the cases of a match go on indented lines below it");
      this.next();
      if (!this.is("INDENT")) this.fail("match needs its cases on indented lines below it");
      this.next();
      const arms = [];
      const seen = new Set();
      while (!this.is("DEDENT") && !this.is("eof")) {
        const at = this.peek();
        let pats = null;
        if (this.kw("else")) this.next();
        else {
          pats = [];
          for (;;) {
            const p = this.pattern();
            if (p.k === "lit") {
              const key = p.vt + ":" + p.v;
              if (seen.has(key)) this.fail(`the case ${p.vt === "string" ? JSON.stringify(p.v) : p.v} is already covered above`, p);
              seen.add(key);
            }
            pats.push(p);
            if (!this.op(",")) break;
            this.next();
          }
        }
        this.expect("op", "->", "'->'");
        arms.push({ pats, e: body(), line: at.line, col: at.col });
        this.endStmt();
      }
      if (this.is("DEDENT")) this.next();
      void t;
      return arms;
    }
    matchExpr(t) {
      const subj = this.expr();
      return { k: "Match", subj, arms: this.arms(t, () => this.expr()), line: t.line, col: t.col };
    }
    // a match used as a statement becomes: _m = value; if ... else if ... else ...
    matchStmt() {
      const t = this.next();
      const subj = this.expr();
      const arms = this.arms(t, () => this.lineStmt());
      const P = this.pos(t);
      const hn = this.hiddenName("m");
      const name = () => ({ k: "Name", name: hn, ...P });
      const litNode = l => ({ k: { int: "Int", double: "Double", string: "Str", bool: "Bool" }[l.vt], v: l.v, line: l.line, col: l.col });
      const test = p => p.k === "range"
        ? { k: "Bin", op: "&&", l: { k: "Bin", op: ">=", l: name(), r: litNode(p.lo), ...P }, r: { k: "Bin", op: p.incl ? "<=" : "<", l: name(), r: litNode(p.hi), ...P }, ...P }
        : { k: "Bin", op: "==", l: name(), r: litNode(p), ...P };
      let chain = null;
      for (let k = arms.length - 1; k >= 0; k--) {
        const a = arms[k];
        const body = { k: "Block", body: [a.e], line: a.line, col: a.col };
        if (!a.pats) { if (k !== arms.length - 1) this.fail("else must be the last case", a); chain = body; continue; }
        const cond = a.pats.map(test).reduce((x, y) => ({ k: "Bin", op: "||", l: x, r: y, ...P }));
        chain = { k: "If", cond, then: body, els: chain && chain.k === "If" ? chain : chain, line: a.line, col: a.col };
      }
      return { k: "Block", body: [{ k: "Decl", mut: false, type: null, name: hn, init: subj, ...P }].concat(chain ? [chain] : []), ...P };
    }

    expr() {
      if (this.kw("if")) {
        const t = this.next();
        const c = this.expr();
        this.expect("kw", "then", "'then'");
        const a = this.expr();
        this.expect("kw", "else", "'else' — an if used as a value needs both branches");
        const b = this.expr();
        return { k: "Cond", c, a, b, line: t.line, col: t.col };
      }
      return this.binary(0);
    }
    binary(min) {
      let l;
      if (this.kw("not") && min < 3) {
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
        if (this.kw("not") && p < 3) { const nt = this.next(); r = { k: "Unary", op: "!", e: this.binary(3), line: nt.line, col: nt.col }; }
        else r = this.binary(p);
        l = { k: "Bin", op: key === "and" ? "&&" : key === "or" ? "||" : key, l, r, line: t.line, col: t.col };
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
            if (this.is("ident") && this.op(":", 1)) this.fail("only shapes take named values — functions take values in order");
            args.push(this.expr());
            if (!this.op(")")) this.expect("op", ",", "',' or ')'");
          }
          this.next();
          e = { k: "Call", callee: e, args, line: t.line, col: t.col };
        } else if (this.op("[")) {
          this.next();
          const index = this.expr();
          if (this.op("..") || this.op("..<")) {
            const incl = this.next().value === "..";
            const hi = this.expr();
            this.expect("op", "]", "']'");
            e = { k: "Slice", obj: e, lo: index, hi, incl, line: t.line, col: t.col };
          } else {
            this.expect("op", "]", "']'");
            e = { k: "Index", obj: e, index, line: t.line, col: t.col };
          }
        } else if (this.op(".")) {
          this.next();
          const n = this.peek();
          if (n.type !== "ident" && n.type !== "kw") this.fail(`expected a name after '.' but found ${describe(n)}`);
          this.next();
          e = { k: "Member", obj: e, name: n.value, line: n.line, col: n.col };
        } else if (this.kw("as")) {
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
        this.expect("op", ":", "':' — shape values name their fields, like x: 3");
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
            if (sub.is("eof")) throw new CompileError("empty {} in text — write {{}} for real braces", p.line, p.col);
            const e = sub.expr();
            if (!sub.is("eof")) sub.fail(`unexpected ${describe(sub.peek())} inside { }`);
            return e;
          });
          return { k: "Interp", parts, ...P };
        }
        case "ident": return { k: "Name", name: t.value, ...P };
        case "kw":
          if (t.value === "true" || t.value === "false") return { k: "Bool", v: t.value === "true", ...P };
          if (t.value === "self") return { k: "Self", ...P };
          if (t.value === "match") return this.matchExpr(t);
          if (t.value === "if") { this.p--; return this.expr(); }
          if (t.value === "not") { this.p--; return this.binary(2); }
          if (TYPE_KW.has(t.value)) this.fail(`'${t.value}' is a type — to convert a value write value as ${t.value}`, t);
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
  }

  // ===================================================================== types
  const T = { int: { k: "int" }, double: { k: "double" }, bool: { k: "bool" }, string: { k: "string" }, void: { k: "void" } };
  const listT = e => ({ k: "list", elem: e });
  function tname(t) {
    switch (t.k) {
      case "list": return "[" + tname(t.elem) + "]";
      case "struct": return t.name;
      case "void": return "nothing";
      case "double": return "real";
      case "string": return "text";
      default: return t.k;
    }
  }
  const same = (a, b) => tname(a) === tname(b);
  const isNum = t => t.k === "int" || t.k === "double";
  const isSeq = t => t.k === "list";
  const sortable = t => t.k === "int" || t.k === "double" || t.k === "string";
  const BUILTIN_NAMES = new Set(["print", "write", "assert", "math", "fill", "result"]);
  const VTNAME = { int: "int", double: "real", string: "text", bool: "bool" };
  const MATH_FNS = ["sqrt", "floor", "ceil", "round", "abs", "max", "min", "pow"];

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
      const prim = { int: T.int, real: T.double, bool: T.bool, text: T.string }[s.name];
      if (prim) return prim;
      if (this.structs.has(s.name)) return this.structs.get(s.name);
      const hint = { string: " — Indigent calls it text", double: " — Indigent calls it real", float: " — Indigent calls it real", List: " — a list of ints is written [int]", void: " — leave out -> for a function with no result" }[s.name] || "";
      this.err(`there's no type called '${s.name}'${hint}`, s);
    }
    mismatch(from, to, e) {
      let hint = "";
      if (from.k === "double" && to.k === "int") hint = " — convert with as int (drops the fraction)";
      else if (from.k === "string" && isNum(to)) hint = ` — convert with as ${tname(to)}`;
      else if (to.k === "string" && from.k !== "void") hint = " — convert with as text, or write \"{value}\"";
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
      if (t.k !== "bool") this.err(`${what || "a condition"} must be true or false, not ${tname(t)}`, e);
    }
    unify(a, b, e, what) {
      if (same(a, b)) return a;
      if (isNum(a) && isNum(b)) return T.double;
      this.err(`${what} must all have the same type: found ${tname(a)} and ${tname(b)}`, e);
    }

    check() {
      for (const it of this.items) if (it.k === "Struct") {
        if (this.structs.has(it.name)) this.err(`there's already a shape called '${it.name}'`, it);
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
        if (mut && !owner) this.err("only methods inside a shape can end in ! (it marks a method that changes its shape)", it);
        if (it.gives.length && ret.k === "void") this.err(`'${it.name}' has no result, so it can't promise anything with gives`, it.gives[0]);
        return { name: it.name, ret, params, req: it.req, gives: it.gives, body: it.body, mut, owner, decl: it, line: it.line };
      };
      for (const st of this.structList) for (const m of st.decl.methods) {
        if (st.methods.has(m.name)) this.err(`${st.name} already has a method called '${m.name}'`, m);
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
          for (const g of f.gives) this.cond(g.cond, "a gives condition");
        }
        this.scopes = [new Map()];
        f.params.forEach(p => this.declare(p.name, p.t, p.node, p.mut));
        for (const r of f.req) this.cond(r.cond, "a needs condition");
        this.st(f.body);
        if (f.ret.k !== "void" && !returns(f.body)) this.err(`'${f.name}' can reach its end without returning a value (it promises ${/^[aeiou]/.test(tname(f.ret)) ? "an" : "a"} ${tname(f.ret)})`, f.decl);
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
        case "Bind": {
          const v = this.lookup(s.name);
          const isField = !v && this.self && this.self.fields.some(f => f.name === s.name);
          if (v || isField) {
            Object.assign(s, { k: "Assign", op: "=", target: { k: "Name", name: s.name, line: s.line, col: s.col }, value: s.init });
            return this.st(s);
          }
          Object.assign(s, { k: "Decl", mut: false, type: null });
          return this.st(s);
        }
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
          if (s.op === "=") { this.conv(s.value, tt); return; }
          const vt = this.ex(s.value);
          if (s.op === "+=" && tt.k === "string") {
            if (vt.k === "void") this.err("can't add nothing to text", s.value);
            s.mode = "concat"; return;
          }
          if (s.op === "+=" && tt.k === "list") this.err("to add to a list, call .add(x)", s);
          if (!isNum(tt) || !isNum(vt)) this.err(`'${s.op}' needs numbers, but found ${tname(tt)} and ${tname(vt)}`, s);
          if (tt.k === "int" && vt.k === "double") this.mismatch(vt, tt, s.value);
          s.mode = tt.k;
          return;
        }
        case "ExprStmt":
          if (s.e.k !== "Call") this.err("this value isn't used — a line must do something, like say, a call or an assignment", s);
          this.ex(s.e);
          return;
        case "Fail": this.conv(s.msg, T.string); return;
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
            if (s.names.length > 1) this.err("a range loop has one variable: for i in 0..<10", s);
            for (const x of [s.range.lo, s.range.hi, s.range.step]) if (x) { const t = this.ex(x); if (t.k !== "int") this.err(`ranges count in int, not ${tname(t)}`, x); }
            this.declare(s.names[0], T.int, s, false);
          } else {
            const it = this.ex(s.iter);
            let el;
            if (isSeq(it)) el = it.elem;
            else if (it.k === "string") el = T.string;
            else this.err(`can't loop over ${tname(it)} — loop over a list, text, or a range like 0..<n`, s.iter);
            s.it = it; s.vt = this.use(el);
            if (s.names.length > 1) this.declare(s.names[0], T.int, s, false);
            this.declare(s.names[s.names.length - 1], el, s, false);
          }
          this.loop++; this.scoped(s.body); this.loop--;
          this.pop();
          return;
        }
        case "Return": {
          if (!this.fn) { if (s.value) this.err("top-level code can't return a value — write return on its own to stop early", s); return; }
          const rt = this.fn.ret;
          if (rt.k === "void") { if (s.value) this.err(`'${this.fn.name}' has no result (no -> type), so return can't carry a value`, s); }
          else { if (!s.value) this.err(`'${this.fn.name}' must return a ${tname(rt)}`, s); this.conv(s.value, rt); }
          return;
        }
        case "Break": case "Continue":
          if (!this.loop) this.err(`'${s.k === "Break" ? "stop" : "skip"}' only works inside a loop`, s);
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
        case "Name": return e.slot.mut ? null : `'${e.name}' is fixed — declare it as ~${e.name} to let it change`;
        case "Field": return this.fn && this.fn.mut ? null : `can't change '${e.name}' here — only a method whose name ends in ! can change its shape`;
        case "Self": return this.fn && this.fn.mut ? null : "can't change self here — only a method whose name ends in ! can change its shape";
        case "Index": return e.obj.t.k === "string" ? "text can't be changed in place — build new text instead" : null;
        case "Member": return e.field ? this.mutWhy(e.obj) : `'${e.name}' can't be changed`;
        default: return "only names, fields and list items can be changed";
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
          e.parts.forEach(p => { if (typeof p !== "string" && this.ex(p).k === "void") this.err("this produces nothing, so it can't go in text", p); });
          return T.string;
        case "Name": {
          const v = this.lookup(e.name);
          if (v) { e.slot = v; v.used = true; return v.t; }
          if (this.self) {
            const f = this.self.fields.find(f => f.name === e.name);
            if (f) { e.k = "Field"; e.field = f; return f.t; }
          }
          if (this.funcs.has(e.name)) this.err(`'${e.name}' is a function — call it with ${e.name}(...)`, e);
          if (this.structs.has(e.name)) this.err(`'${e.name}' is a shape — make one with ${e.name}(field: value, ...)`, e);
          const hint = { math: " — use it as math.sqrt(...), math.pi", print: " — write say value", Console: " — write say value", null: " — Indigent has no null", nil: " — Indigent has no null" }[e.name] || "";
          this.err(`'${e.name}' isn't defined${hint}`, e);
          break;
        }
        case "Self":
          if (!this.self) this.err("self only exists inside a shape's methods", e);
          return this.self;
        case "Unary": {
          const t = this.ex(e.e);
          if (e.op === "!") { if (t.k !== "bool") this.err(`not needs true or false, not ${tname(t)}`, e); return T.bool; }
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
          const word = { "&&": "and", "||": "or" }[op] || op;
          const bad = () => this.err(`'${word}' doesn't work on ${tname(lt)} and ${tname(rt)}`, e);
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
            else if (same(lt, rt) && lt.k !== "void") e.mode = "deep";
            else this.err(`can't compare ${tname(lt)} with ${tname(rt)}`, e);
            return T.bool;
          }
          if (op === "&&" || op === "||") { if (lt.k !== "bool" || rt.k !== "bool") bad(); return T.bool; }
          bad();
          break;
        }
        case "Cond": {
          this.cond(e.c, "the condition after if");
          return this.unify(this.ex(e.a, want), this.ex(e.b, want), e, "both branches of if ... then ... else");
        }
        case "Index": {
          const ot = this.ex(e.obj), it = this.ex(e.index);
          if (it.k !== "int") this.err(`positions must be int, not ${tname(it)}`, e.index);
          if (isSeq(ot)) return ot.elem;
          if (ot.k === "string") return T.string;
          this.err(`can't use [ ] on ${tname(ot)}`, e);
          break;
        }
        case "Slice": {
          const ot = this.ex(e.obj);
          for (const x of [e.lo, e.hi]) { const t = this.ex(x); if (t.k !== "int") this.err(`slice positions must be int, not ${tname(t)}`, x); }
          if (!isSeq(ot) && ot.k !== "string") this.err(`can't slice ${tname(ot)}`, e);
          return ot;
        }
        case "Member": return this.member(e);
        case "Call": return this.call(e);
        case "ListLit": {
          if (want && isSeq(want)) { e.items.forEach(x => this.conv(x, want.elem)); return want; }
          if (!e.items.length) this.err("can't tell what [] holds here — give it a type, like xs: [int] = []", e);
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
          if (missing.length) this.err(`${st.name} needs a value for ${missing.map(m => `'${m}'`).join(", ")} (or give the field a default in the shape)`, e);
          return st;
        }
        case "Match": return this.match(e, want);
      }
      this.err("unknown expression", e);
    }

    match(e, want) {
      const st = this.ex(e.subj);
      if (!["int", "double", "string", "bool"].includes(st.k)) this.err(`match works on int, real, text or bool, not ${tname(st)}`, e.subj);
      let rt = null, hasElse = false;
      const seen = new Set();
      e.arms.forEach(arm => {
        if (hasElse) this.err("else must be the last case", arm);
        if (!arm.pats) hasElse = true;
        else for (const p of arm.pats) {
          const ok = v => (isNum(st) && (v.vt === "int" || v.vt === "double")) || v.vt === st.k;
          if (p.k === "range") {
            if (!isNum(st)) this.err("ranges only match numbers", p);
            if (!ok(p.lo) || !ok(p.hi)) this.err("range ends must be numbers", p);
            if (p.hi.v < p.lo.v) this.err("this range is empty — its start is bigger than its end", p);
          } else {
            if (!ok(p)) this.err(`this case is ${VTNAME[p.vt]}, but the value being matched is ${tname(st)}`, p);
            seen.add(String(p.v));
          }
        }
        const at = this.ex(arm.e, want);
        rt = rt === null ? at : this.unify(rt, at, arm.e, "the results of a match");
      });
      if (!hasElse && !(st.k === "bool" && seen.has("true") && seen.has("false")))
        this.err("this match needs an else case, so that every possible value is handled", e);
      if (rt.k === "void") this.err("a match used as a value must produce something in every case", e);
      e.st = st;
      return rt;
    }

    member(e) {
      if (e.obj.k === "Name" && e.obj.name === "math" && !this.lookup("math")) {
        if (e.name === "pi" || e.name === "e") { e.builtin = "math." + e.name; return T.double; }
        this.err(`math has no '${e.name}'${MATH_FNS.includes(e.name) ? " — it's a function, add (...)" : ""}`, e);
      }
      const ot = this.ex(e.obj);
      if ((isSeq(ot) || ot.k === "string") && e.name === "size") { e.builtin = ot.k === "string" ? "slen" : "len"; return T.int; }
      if (ot.k === "struct") {
        const f = ot.fields.find(f => f.name === e.name);
        if (f) { e.field = f; return f.t; }
        if (ot.methods.has(e.name)) this.err(`'${e.name}' is a method — call it with ${e.name}(...)`, e);
      }
      const hint = ["length", "Length", "Count", "count", "len"].includes(e.name) ? " — Indigent uses .size" : "";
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
          if (e.args.length && this.ex(e.args[0]).k === "void") this.err("this produces nothing, so there's nothing to say", e.args[0]);
          e.builtin = c.name; return T.void;
        }
        if (c.name === "assert") {
          this.cond(e.args[0], "a check");
          if (e.args[1]) this.conv(e.args[1], T.string);
          e.builtin = "assert"; return T.void;
        }
        if (c.name === "fill") {
          if (e.args.length !== 2) this.err("fill takes a count and a value: fill(10, 0)", e);
          this.conv(e.args[0], T.int);
          const vt = this.ex(e.args[1], want(e));
          if (vt.k === "void") this.err("can't fill a list with nothing", e.args[1]);
          e.builtin = "fill"; return listT(vt);
        }
        if (this.self) {
          const m = this.self.methods.get(c.name);
          if (m) {
            if (m.mut && !(this.fn && this.fn.mut)) this.err(`'${c.name}' changes the shape, so only another ! method can call it`, c);
            this.args(e, m.params.map(p => p.t), c.name);
            e.method = m; e.implicit = true;
            return m.ret;
          }
          if (this.self.methods.has(c.name + "!")) this.err(`'${c.name}!' changes the shape, so its name needs the !: ${c.name}!(...)`, c);
        }
        const f = this.funcs.get(c.name);
        if (!f) {
          const hint = { len: " — use .size", print: " — write say value", Console: " — write say value" }[c.name] || "";
          this.err(`there's no function called '${c.name}'${hint}`, c);
        }
        this.args(e, f.params.map(p => p.t), c.name);
        e.fn = f;
        return f.ret;
      }
      if (c.k !== "Member") this.err("this can't be called", e);
      const on = c.obj;
      if (on.k === "Name" && on.name === "math" && !this.lookup("math")) {
        if (!MATH_FNS.includes(c.name)) this.err(`math has no function '${c.name}'`, c);
        const n = ["max", "min", "pow"].includes(c.name) ? 2 : 1;
        if (e.args.length !== n) this.err(`math.${c.name} takes ${n} value${n === 1 ? "" : "s"}`, e);
        const ts = e.args.map(a => { const t = this.ex(a); if (!isNum(t)) this.err(`math.${c.name} needs a number, not ${tname(t)}`, a); return t; });
        e.builtin = "math." + c.name;
        if (c.name === "abs") return ts[0];
        if (c.name === "max" || c.name === "min") return ts[0].k === "int" && ts[1].k === "int" ? T.int : T.double;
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
      if (ot.k === "string") {
        switch (c.name) {
          case "upper": case "lower": case "trim": return sig("s." + c.name, [], T.string);
          case "has": case "starts": case "ends": return sig("s." + c.name, [T.string], T.bool);
          case "find": return sig("s.find", [T.string], T.int);
          case "replace": return sig("s.replace", [T.string, T.string], T.string);
          case "repeat": return sig("s.repeat", [T.int], T.string);
          case "split": this.use(listT(T.string)); return sig("s.split", [T.string], listT(T.string));
        }
      }
      if (isSeq(ot)) {
        const el = ot.elem;
        switch (c.name) {
          case "has": return sig("l.has", [el], T.bool);
          case "find": return sig("l.find", [el], T.int);
          case "join": return sig("l.join", [T.string], T.string);
          case "add": return sig("l.add", [el], T.void);
          case "insert": return sig("l.insert", [T.int, el], T.void);
          case "remove": return sig("l.remove", [T.int], T.void);
          case "pop": return sig("l.pop", [], el);
          case "clear": return sig("l.clear", [], T.void);
          case "reversed": return sig("l.reversed", [], ot);
          case "sum": case "min": case "max": case "sorted":
            if (c.name === "sorted" ? !sortable(el) : !isNum(el)) this.err(`.${c.name}() works on lists of ${c.name === "sorted" ? "int, real or text" : "int or real"}, not ${tname(ot)}`, c);
            return sig("l." + c.name, [], c.name === "sorted" ? ot : el);
        }
      }
      const hints = { contains: "has", Contains: "has", indexOf: "find", IndexOf: "find", push: "add", Add: "add", append: "add", length: "size", startsWith: "starts", endsWith: "ends", toUpper: "upper", ToUpper: "upper", removeAt: "remove", RemoveAt: "remove", substring: "a slice like s[1..<4]", slice: "a slice like s[1..<4]", toInt: "as int", ToString: "as text", toString: "as text" };
      const hint = hints[c.name] ? ` — try ${/ /.test(hints[c.name]) ? hints[c.name] : "." + hints[c.name] + (hints[c.name] === "size" ? "" : "(...)")}` : "";
      this.err(`${tname(ot)} has no method '${c.name}'${hint}`, c);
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
      case "list": return "[" + v.map(x => fmt(t.elem, x, true)).join(", ") + "]";
      case "struct": return `${t.name}(${t.fields.map(f => `${f.name}: ${fmt(f.t, v[f.name], true)}`).join(", ")})`;
    }
    return "?";
  }
  const top = (t, v) => fmt(t, v, false);
  function deepEq(t, a, b) {
    switch (t.k) {
      case "list":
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
  const indexFail = (i, n, what, line) => new RuntimeError("IndexError", `index ${i} is outside the ${what} (size ${n})`, line);
  const seqWord = t => (t.k === "string" ? "text" : "list");
  function d2i(x, line) {
    if (Number.isNaN(x) || x <= -2147483649 || x >= 2147483648) throw new RuntimeError("OverflowError", `${fmtDouble(x)} doesn't fit in an int`, line);
    return Math.trunc(x) | 0;
  }
  const roundAway = x => (x < 0 ? -Math.round(-x) : Math.round(x));
  const divZero = line => new RuntimeError("DivideByZeroError", "division by zero", line);
  function textToInt(o, line) {
    if (!/^[ \t\n\v\f\r]*[+-]?[0-9]+[ \t\n\v\f\r]*$/.test(o)) throw new RuntimeError("ParseError", `${quote(o).slice(0, 220)} isn't a whole number`, line);
    const n = Number(o.replace(WS, ""));
    if (n > 2147483647 || n < -2147483648) throw new RuntimeError("OverflowError", `${o.replace(WS, "").slice(0, 200)} doesn't fit in an int`, line);
    return n | 0;
  }
  function textToReal(o, line) {
    const s = o.replace(WS, "");
    const n = /^[0-9+\-.eE]+$/.test(s) && /[0-9]/.test(s) ? Number(s) : NaN;
    if (Number.isNaN(n)) throw new RuntimeError("ParseError", `${quote(o).slice(0, 220)} isn't a number`, line);
    return n;
  }
  function sliceBounds(n, a, b, incl, what, line) {
    const end = incl ? b + 1 : b;
    if (a < 0 || end > n || a > end) throw new RuntimeError("IndexError", `slice ${a}..<${end} is outside the ${what} (size ${n})`, line);
    return end;
  }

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
        case "list": return [];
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
        case "Decl": env.v.set(s.name, s.init ? copy(s.vt, this.ev(s.init, env)) : this.defV(s.vt)); return;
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
        case "Fail": throw new RuntimeError("FailError", this.ev(s.msg, env), s.line);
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
            if (step === 0) throw new RuntimeError("ArgumentError", "a range can't step by 0", s.line);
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
          const v = this.ev(e.e, env), from = e.e.t.k, to = e.t.k;
          if (to === "string") return top(e.e.t, v);
          if (from === "string") return to === "int" ? textToInt(v, e.line) : textToReal(v, e.line);
          if (to === "int" && from === "double") return d2i(v, e.line);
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
        case "Slice": {
          const o = this.ev(e.obj, env), a = this.ev(e.lo, env), b = this.ev(e.hi, env);
          const end = sliceBounds(o.length, a, b, e.incl, seqWord(e.obj.t), e.line);
          return o.slice(a, end);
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
      if (f.owner) fe.v.set("self", self);
      f.params.forEach((p, i) => fe.v.set(p.name, args[i]));
      const who = (f.owner ? f.owner.name + "." : "") + f.name;
      try {
        for (const r of f.req) if (!this.ev(r.cond, fe)) throw new RuntimeError("NeedsError", `${who} needs ${r.text}`, line);
        let result = null;
        try { this.block(f.body, fe); }
        catch (x) { if (x instanceof Ret) result = x.v; else throw x; }
        if (f.gives.length) {
          const ge = new Env(null);
          if (f.owner) ge.v.set("self", self);
          f.params.forEach((p, i) => ge.v.set(p.name, args[i]));
          ge.v.set("result", result);
          for (const g of f.gives) if (!this.ev(g.cond, ge)) throw new RuntimeError("GivesError", `${who} promised ${g.text}, but returned ${fmt(f.ret, result, true)}`, line);
        }
        return result;
      } finally { if (this.depth > 0) this.depth--; }
    }

    builtin(e, env) {
      const A = e.args.map(a => this.ev(a, env));
      const L = e.line;
      switch (e.builtin) {
        case "print": this.out((A.length ? top(e.args[0].t, A[0]) : "") + "\n"); return null;
        case "write": this.out(top(e.args[0].t, A[0])); return null;
        case "assert": if (!A[0]) throw new RuntimeError("CheckError", A.length > 1 ? A[1] : "check failed", L); return null;
        case "fill": {
          if (A[0] < 0) throw new RuntimeError("ArgumentError", `can't fill a list with ${A[0]} items`, L);
          if (A[0] > 50000000) throw new RuntimeError("OutOfMemoryError", "not enough memory for this list", L);
          const r = new Array(A[0]);
          for (let i = 0; i < A[0]; i++) r[i] = copy(e.args[1].t, A[1]);
          return r;
        }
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
      const el = e.callee.obj.t.elem;
      switch (e.builtin) {
        case "s.upper": return o.replace(/[a-z]+/g, c => c.toUpperCase());
        case "s.lower": return o.replace(/[A-Z]+/g, c => c.toLowerCase());
        case "s.trim": return o.replace(WS, "");
        case "s.has": return o.includes(A[0]);
        case "s.starts": return o.startsWith(A[0]);
        case "s.ends": return o.endsWith(A[0]);
        case "s.find": return o.indexOf(A[0]);
        case "s.replace":
          if (A[0] === "") throw new RuntimeError("ArgumentError", "can't replace empty text", L);
          return o.split(A[0]).join(A[1]);
        case "s.repeat":
          if (A[0] < 0) throw new RuntimeError("ArgumentError", `can't repeat text ${A[0]} times`, L);
          if (o.length * A[0] > 100000000) throw new RuntimeError("OutOfMemoryError", "this text would be too long", L);
          return o.repeat(A[0]);
        case "s.split": return A[0] === "" ? [o] : o.split(A[0]);
        case "l.has": return o.some(x => deepEq(el, x, A[0]));
        case "l.find": return o.findIndex(x => deepEq(el, x, A[0]));
        case "l.join": return o.map(x => top(el, x)).join(A[0]);
        case "l.add": o.push(copy(el, A[0])); return null;
        case "l.insert":
          if (A[0] < 0 || A[0] > o.length) throw new RuntimeError("IndexError", `can't insert at ${A[0]} in a list of size ${o.length}`, L);
          o.splice(A[0], 0, copy(el, A[1])); return null;
        case "l.remove":
          if (A[0] < 0 || A[0] >= o.length) throw indexFail(A[0], o.length, "list", L);
          o.splice(A[0], 1); return null;
        case "l.pop":
          if (!o.length) throw new RuntimeError("EmptyListError", "can't pop from an empty list", L);
          return o.pop();
        case "l.clear": o.length = 0; return null;
        case "l.reversed": return o.slice().reverse();
        case "l.sorted": return o.slice().sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
        case "l.sum": {
          let s = 0;
          for (const x of o) s = el.k === "int" ? chkI(s + x, L) : s + x;
          return s;
        }
        case "l.min": case "l.max": {
          if (!o.length) throw new RuntimeError("EmptyListError", `can't take the ${e.builtin.slice(2)} of an empty list`, L);
          let m = o[0];
          for (const x of o) { if (Number.isNaN(x)) return NaN; if (e.builtin === "l.max" ? x > m : x < m) m = x; }
          return m;
        }
      }
      throw new Error("internal error: unknown built-in " + e.builtin);
    }
  }
  const stackFail = (f, line) => new RuntimeError("StackOverflowError", `calls went too deep in '${f.name}' — is a stopping case missing?`, line);

  function errorText(r) {
    if (r.phase === "compile") return `line ${r.line}, col ${r.col}: ${r.error}`;
    return `Indigent stopped on line ${r.line}: ${r.kind}\n${r.error}`;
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

  const C_PRELUDE = String.raw`/* Generated by the Indigent compiler. Build: cc -O2 -o program program.c -lm */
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
  fprintf(stderr, "Indigent stopped on line %d: %s\n%s\n", line, kind, msg);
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
  snprintf(m, sizeof m, "index %d is outside the %s (size %d)", (int)i, what, (int)n);
  sp_fail("IndexError", m, line);
}

/* ---- checked int arithmetic: C leaves overflow undefined; Indigent stops the program */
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
  if (i < 0 || i >= n) sp_index_fail(i, n, "text", line);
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
  if (!*a) sp_fail("ArgumentError", "can't replace empty text", line);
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
  if (n < 0) { char m[80]; snprintf(m, sizeof m, "can't repeat text %d times", (int)n); sp_fail("ArgumentError", m, line); }
  size_t l = strlen(s);
  if ((double)l * n > 100000000.0) sp_fail("OutOfMemoryError", "this text would be too long", line);
  char* r = sp_alloc(l * (size_t)n + 1);
  for (int32_t i = 0; i < n; i++) memcpy(r + l * (size_t)i, s, l);
  return r;
}
static int32_t sp_slice_end(int32_t n, int32_t a, int32_t b, bool incl, const char* what, int line) {
  int64_t end = incl ? (int64_t)b + 1 : b;
  if (a < 0 || end > n || a > end) {
    char m[160]; snprintf(m, sizeof m, "slice %d..<%lld is outside the %s (size %d)", (int)a, (long long)end, what, (int)n);
    sp_fail("IndexError", m, line);
  }
  return (int32_t)end;
}
static str sp_slice(str s, int32_t a, int32_t b, bool incl, int line) {
  int32_t end = sp_slice_end(sp_len(s), a, b, incl, "text", line);
  char* r = sp_alloc((size_t)(end - a) + 1); memcpy(r, s + a, (size_t)(end - a));
  return r;
}
static int cmp_int(const void* a, const void* b) { int32_t x = *(const int32_t*)a, y = *(const int32_t*)b; return (x > y) - (x < y); }
static int cmp_dbl(const void* a, const void* b) { double x = *(const double*)a, y = *(const double*)b; return (x > y) - (x < y); }
static int cmp_str(const void* a, const void* b) { return strcmp(*(const str*)a, *(const str*)b); }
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
static void sp_println(str s) { fputs(s, stdout); fputc('\n', stdout); }
static void sp_print(str s) { fputs(s, stdout); }
static void sp_check(bool c, str msg, int line) { if (!c) sp_fail("CheckError", msg, line); }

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
      case "list": return "A_" + ckey(t.elem);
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
      case "list": return ckey(t) + "*";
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
  const cid = name => name.replace(/!/g, "_x");
  const INT_OP = { "+": "sp_add", "-": "sp_sub", "*": "sp_mul", "/": "sp_div", "%": "sp_mod" };

  class CGen {
    constructor(chk) { this.chk = chk; this.tmp = 0; this.fn = null; }
    t() { return "_t" + (this.tmp++); }
    cname(f) { return f.owner ? `m_${f.owner.name}_${cid(f.name)}` : `f_${cid(f.name)}`; }

    gen() {
      const chk = this.chk;
      const out = [C_PRELUDE];
      const lists = new Map();
      for (const t of chk.types.values()) if (isSeq(t)) lists.set(ckey(t), t);
      const structs = [];
      {
        const done = new Set();
        const visit = st => { if (done.has(st.name)) return; done.add(st.name); st.fields.forEach(f => f.t.k === "struct" && visit(f.t)); structs.push(st); };
        chk.structList.forEach(visit);
      }
      out.push("/* ---- types */");
      for (const st of structs) out.push(`typedef struct ${ckey(st)} ${ckey(st)};`);
      for (const [k] of lists) out.push(`typedef struct ${k} ${k};`);
      for (const st of structs) {
        const fs = st.fields.map(f => `  ${ctype(f.t)} F_${f.name};`);
        out.push(`struct ${ckey(st)} {\n${fs.join("\n")}\n};`);
      }
      for (const [k, t] of lists) out.push(`struct ${k} { int32_t len, cap; ${ctype(t.elem)}* data; };`);
      out.push("\n/* ---- helper prototypes */");
      for (const st of structs) {
        const K = ckey(st);
        out.push(`static ${K} def_${K}(void);\nstatic str str_${K}(${K} v);\nstatic str raw_${K}(${K} v);\nstatic bool eq_${K}(${K} a, ${K} b);`);
      }
      for (const [K] of lists) out.push(`static ${K}* def_${K}(void);\nstatic ${K}* new_${K}(int32_t n, int line);\nstatic str str_${K}(${K}* a);\nstatic str raw_${K}(${K}* a);\nstatic bool eq_${K}(${K}* a, ${K}* b);`);
      out.push("\n/* ---- function prototypes */");
      for (const f of chk.funcList.concat(chk.methodList)) out.push(`static ${this.sig(f, this.cname(f), true)};`);
      out.push("\n/* ---- helpers */");
      for (const st of structs) out.push(this.structHelpers(st));
      for (const [K, t] of lists) out.push(this.listHelpers(K, t.elem));
      if (lists.has("A_str")) out.push(String.raw`static A_str* sp_split(str s, str sep) {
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
      out.push("\n/* ---- top-level code */\nint main(void) {");
      this.fn = null;
      const body = [];
      for (const s of chk.main) this.st(s, body, 1);
      out.push(body.join("\n"));
      out.push("  return 0;\n}\n");
      return out.join("\n");
    }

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
      const parts = st.fields.map((f, i) => `  sb_add(&b, ${cstr((i ? ", " : "") + f.name + ": ")}); sb_add(&b, str_${ckey(f.t)}(v.F_${f.name}));`).join("\n");
      s += `static str str_${K}(${K} v) {\n  sp_sb b = {0};\n  sb_add(&b, ${cstr(st.name + "(")});\n${parts}\n  sb_add(&b, ")");\n  return sb_done(&b);\n}\n`;
      s += `static str raw_${K}(${K} v) { return str_${K}(v); }\n`;
      const eqs = st.fields.map(f => `eq_${ckey(f.t)}(a.F_${f.name}, b.F_${f.name})`).join(" && ") || "true";
      s += `static bool eq_${K}(${K} a, ${K} b) { return ${eqs}; }`;
      return s;
    }

    listHelpers(K, el) {
      const E = ctype(el), EK = ckey(el);
      let s = String.raw`static ${K}* new_${K}(int32_t n, int line) {
  if (n < 0) { char m[80]; snprintf(m, sizeof m, "can't make a list with %d items", (int)n); sp_fail("ArgumentError", m, line); }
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
static ${K}* fill_${K}(int32_t n, ${E} v, int line) {
  if (n < 0) { char m[80]; snprintf(m, sizeof m, "can't fill a list with %d items", (int)n); sp_fail("ArgumentError", m, line); }
  ${K}* a = new_${K}(n, line);
  for (int32_t i = 0; i < n; i++) a->data[i] = v;
  return a;
}
static ${E}* at_${K}(${K}* a, int32_t i, int line) {
  if (i < 0 || i >= a->len) sp_index_fail(i, a->len, "list", line);
  return &a->data[i];
}
static ${K}* slice_${K}(${K}* a, int32_t lo, int32_t hi, bool incl, int line) {
  int32_t end = sp_slice_end(a->len, lo, hi, incl, "list", line);
  ${K}* r = new_${K}(end - lo, line);
  for (int32_t i = lo; i < end; i++) r->data[i - lo] = a->data[i];
  return r;
}
static void add_${K}(${K}* a, ${E} v) {
  if (a->len == a->cap) {
    a->cap = a->cap ? a->cap * 2 : 4;
    a->data = sp_grow(a->data, sizeof(${E}) * (size_t)a->cap);
  }
  a->data[a->len++] = v;
}
static void insert_${K}(${K}* a, int32_t i, ${E} v, int line) {
  if (i < 0 || i > a->len) { char m[120]; snprintf(m, sizeof m, "can't insert at %d in a list of size %d", (int)i, (int)a->len); sp_fail("IndexError", m, line); }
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
static ${K}* reversed_${K}(${K}* a) {
  ${K}* r = new_${K}(a->len, 0);
  for (int32_t i = 0; i < a->len; i++) r->data[i] = a->data[a->len - 1 - i];
  return r;
}
static bool eq_${K}(${K}* a, ${K}* b) {
  if (a == b) return true;
  if (a->len != b->len) return false;
  for (int32_t i = 0; i < a->len; i++) if (!eq_${EK}(a->data[i], b->data[i])) return false;
  return true;
}
static int32_t find_${K}(${K}* a, ${E} v) {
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
      if (sortable(el)) s += `
static ${K}* sorted_${K}(${K}* a) {
  ${K}* r = reversed_${K}(a);
  for (int32_t i = 0; i < a->len; i++) r->data[i] = a->data[i];
  qsort(r->data, (size_t)r->len, sizeof(${E}), cmp_${EK});
  return r;
}`;
      if (el.k === "int") s += `
static int32_t sum_${K}(${K}* a, int line) { int32_t s = 0; for (int32_t i = 0; i < a->len; i++) s = sp_add(s, a->data[i], line); return s; }
static int32_t minmax_${K}(${K}* a, bool mx, int line) {
  if (!a->len) sp_fail("EmptyListError", mx ? "can't take the max of an empty list" : "can't take the min of an empty list", line);
  int32_t m = a->data[0];
  for (int32_t i = 1; i < a->len; i++) if (mx ? a->data[i] > m : a->data[i] < m) m = a->data[i];
  return m;
}`;
      if (el.k === "double") s += `
static double sum_${K}(${K}* a, int line) { (void)line; double s = 0; for (int32_t i = 0; i < a->len; i++) s += a->data[i]; return s; }
static double minmax_${K}(${K}* a, bool mx, int line) {
  if (!a->len) sp_fail("EmptyListError", mx ? "can't take the max of an empty list" : "can't take the min of an empty list", line);
  double m = a->data[0];
  for (int32_t i = 0; i < a->len; i++) { if (isnan(a->data[i])) return NAN; if (mx ? a->data[i] > m : a->data[i] < m) m = a->data[i]; }
  return m;
}`;
      return s;
    }

    func(f) {
      this.fn = f;
      const N = this.cname(f);
      const lines = [`static ${this.sig(f, N + "_body", false)} {`];
      for (const s of f.body.body) this.st(s, lines, 1);
      if (f.ret.k !== "void") lines.push(`  return def_${ckey(f.ret)}();`);
      lines.push("}");
      const args = (f.owner ? ["self"] : []).concat(f.params.map(p => "v_" + p.name)).join(", ");
      const who = (f.owner ? f.owner.name + "." : "") + f.name;
      lines.push(`static ${this.sig(f, N, true)} {`);
      lines.push(`  if (++sp_depth > ${MAX_DEPTH}) sp_fail("StackOverflowError", ${cstr(`calls went too deep in '${f.name}' — is a stopping case missing?`)}, sp_line);`);
      for (const r of f.req) lines.push(`  if (!(${this.g(r.cond)})) sp_fail("NeedsError", ${cstr(`${who} needs ${r.text}`)}, sp_line);`);
      if (f.ret.k === "void") lines.push(`  ${N}_body(${args});\n  sp_depth--;`);
      else {
        lines.push(`  ${ctype(f.ret)} v_result = ${N}_body(${args});`);
        for (const g of f.gives) lines.push(`  if (!(${this.g(g.cond)})) sp_fail("GivesError", sp_concat(${cstr(`${who} promised ${g.text}, but returned `)}, str_${ckey(f.ret)}(v_result)), sp_line);`);
        lines.push("  sp_depth--;\n  return v_result;");
      }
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
          const x = this.g(e.e), from = e.e.t.k, to = e.t.k;
          if (to === "string") return this.topOf(e.e.t, x);
          if (from === "string") return to === "int" ? `sp_to_int(${x}, ${L})` : `sp_to_double(${x}, ${L})`;
          if (to === "int" && from === "double") return `sp_d2i(${x}, ${L})`;
          if (to === "double") return `((double)(${x}))`;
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
          return `(*at_${ckey(e.obj.t)}(${this.g(e.obj)}, ${this.g(e.index)}, ${L}))`;
        case "Slice":
          if (e.obj.t.k === "string") return `sp_slice(${this.g(e.obj)}, ${this.g(e.lo)}, ${this.g(e.hi)}, ${e.incl}, ${L})`;
          return `slice_${ckey(e.obj.t)}(${this.g(e.obj)}, ${this.g(e.lo)}, ${this.g(e.hi)}, ${e.incl}, ${L})`;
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
        case "StructLit": {
          const K = ckey(e.t);
          if (!e.inits.length) return `def_${K}()`;
          const v = this.t();
          return `({ ${K} ${v} = def_${K}(); ${e.inits.map(i => `${v}.F_${i.name} = ${this.g(i.value)};`).join(" ")} ${v}; })`;
        }
        case "Match": {
          const s = this.t(), r = this.t();
          const test = p => {
            if (p.k === "range") return `(${s} >= ${p.lo.v} && ${s} ${p.incl ? "<=" : "<"} ${p.hi.v})`;
            if (e.st.k === "string") return `(sp_cmp(${s}, ${cstr(p.v)}) == 0)`;
            return `(${s} == ${p.v})`;
          };
          const parts = [`${ctype(e.st)} ${s} = ${this.g(e.subj)};`, `${ctype(e.t)} ${r};`];
          e.arms.forEach((arm, i) => {
            const body = `{ ${r} = ${this.g(arm.e)}; }`;
            if (i === e.arms.length - 1) parts.push(i ? `else ${body}` : body);
            else parts.push(`${i ? "else " : ""}if (${arm.pats.map(test).join(" || ")}) ${body}`);
          });
          parts.push(`${r};`);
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
        case "assert": return `sp_check(${a[0]}, ${a.length > 1 ? a[1] : '"check failed"'}, ${L})`;
        case "fill": return `fill_${ckey(e.t)}(${a[0]}, ${a[1]}, ${L})`;
        case "math.sqrt": return `sqrt(${a[0]})`;
        case "math.floor": return `floor(${a[0]})`;
        case "math.ceil": return `ceil(${a[0]})`;
        case "math.round": return `round(${a[0]})`;
        case "math.pow": return `pow(${a[0]}, ${a[1]})`;
        case "math.abs": return e.t.k === "int" ? `sp_abs(${a[0]}, ${L})` : `fabs(${a[0]})`;
        case "math.max": return e.t.k === "int" ? `sp_imax(${a[0]}, ${a[1]})` : `sp_dmax(${a[0]}, ${a[1]})`;
        case "math.min": return e.t.k === "int" ? `sp_imin(${a[0]}, ${a[1]})` : `sp_dmin(${a[0]}, ${a[1]})`;
        case "s.upper": return `sp_upper(${o()})`;
        case "s.lower": return `sp_lower(${o()})`;
        case "s.trim": return `sp_trim(${o()})`;
        case "s.has": return `sp_contains(${o()}, ${a[0]})`;
        case "s.starts": return `sp_starts(${o()}, ${a[0]})`;
        case "s.ends": return `sp_ends(${o()}, ${a[0]})`;
        case "s.find": return `sp_index_of(${o()}, ${a[0]})`;
        case "s.replace": return `sp_replace(${o()}, ${a[0]}, ${a[1]}, ${L})`;
        case "s.repeat": return `sp_repeat(${o()}, ${a[0]}, ${L})`;
        case "s.split": return `sp_split(${o()}, ${a[0]})`;
        case "l.has": return `(find_${K()}(${o()}, ${a[0]}) >= 0)`;
        case "l.find": return `find_${K()}(${o()}, ${a[0]})`;
        case "l.join": return `join_${K()}(${o()}, ${a[0]})`;
        case "l.add": return `add_${K()}(${o()}, ${a[0]})`;
        case "l.insert": return `insert_${K()}(${o()}, ${a[0]}, ${a[1]}, ${L})`;
        case "l.remove": return `rm_${K()}(${o()}, ${a[0]}, ${L})`;
        case "l.pop": return `pop_${K()}(${o()}, ${L})`;
        case "l.clear": return `clear_${K()}(${o()})`;
        case "l.reversed": return `reversed_${K()}(${o()})`;
        case "l.sorted": return `sorted_${K()}(${o()})`;
        case "l.sum": return `sum_${K()}(${o()}, ${L})`;
        case "l.min": return `minmax_${K()}(${o()}, false, ${L})`;
        case "l.max": return `minmax_${K()}(${o()}, true, ${L})`;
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
        case "Fail": out.push(`${I}sp_fail("FailError", ${this.g(s.msg)}, ${L});`); return;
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
            out.push(`${I}  if (${st} == 0) sp_fail("ArgumentError", "a range can't step by 0", ${L});`);
            const cmp = r.incl ? `(${st} > 0 ? ${i} <= ${hi} : ${i} >= ${hi})` : `(${st} > 0 ? ${i} < ${hi} : ${i} > ${hi})`;
            out.push(`${I}  for (int64_t ${i} = ${lo}; ${cmp}; ${i} += ${st}) {`);
            out.push(`${I}    int32_t v_${s.names[0]} = (int32_t)${i};${s.names[0].startsWith("_") ? ` (void)v_${s.names[0]};` : ""}`);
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
  const Indigent = { lex, compile, run, toC, errorText, fmtDouble, CompileError, RuntimeError, KEYWORDS: [...KEYWORDS] };
  if (typeof module !== "undefined" && module.exports) module.exports = Indigent;
  else root.Indigent = Indigent;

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
    const usage = "Usage: node indigent.js run|check|c|build program.ind [-o name]";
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
