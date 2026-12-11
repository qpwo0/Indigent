// Indigent VM — runs seeds, Indigent's compiled programs.
//
// This file is the only part of Indigent written in another language. It contains:
//   * the Indigent VM: a stack machine with 60 instructions, its own call stack, and checks for
//     list bounds, tal overflow, division by zero, nis/tov contracts and call depth;
//   * a disassembler for seeds;
//   * a small host: it runs compiler.seed (the Indigent compiler, written in Indigent and compiled
//     by itself) to turn Indigent source into a seed, then runs that seed.
//
// Node:   node indigent.js run   program.ind|program.seed
//         node indigent.js build program.ind [-o program.seed]
//         node indigent.js dis   program.ind|program.seed
//         node indigent.js build compiler.ind -o compiler.seed     (the compiler rebuilds itself)
(function (root) {
  "use strict";

  // ===================================================================== errors
  class CompileError extends Error {
    constructor(msg, line, col) { super(msg); this.line = line; this.col = col; }
  }
  class RuntimeError extends Error {
    constructor(kind, msg, line) { super(msg); this.kind = kind; this.line = line; }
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
    return d.k === "list" ? `[${typeName(types, d.elem)}]` : d.k === "shape" ? d.name : (({ int: "tal", real: "dek", bool: "vis", text: "ser" }[d.k] || d.k) + (d.unit ? " " + d.unit : ""));
  }
  function fmtV(types, id, v, nested) {
    const d = types[id];
    switch (d.k) {
      case "int": return d.unit ? String(v) + " " + d.unit : String(v);
      case "real": return d.unit ? fmtDouble(v) + " " + d.unit : fmtDouble(v);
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
  const overflow = () => rt("OverflowError", "the result doesn't fit in a tal (from -2147483648 to 2147483647)");
  const chkI = r => { if (r > 2147483647 || r < -2147483648) throw overflow(); return r; };
  const roundAway = x => (x < 0 ? -Math.round(-x) : Math.round(x));
  function textToInt(o) {
    if (!/^[ \t\n\v\f\r]*[+-]?[0-9]+[ \t\n\v\f\r]*$/.test(o)) throw rt("ParseError", `${quote(o).slice(0, 220)} isn't a whole number`);
    const n = Number(o.replace(WS, ""));
    if (n > 2147483647 || n < -2147483648) throw rt("OverflowError", `${o.replace(WS, "").slice(0, 200)} doesn't fit in a tal`);
    return n | 0;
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
    "math.sqrt": a => Math.sqrt(a[0]),
    "math.floor": a => Math.floor(a[0]),
    "math.ceil": a => Math.ceil(a[0]),
    "math.round": a => roundAway(a[0]),
    "math.pow": a => Math.pow(a[0], a[1]),
    "math.absi": a => { if (a[0] === -2147483648) throw overflow(); return Math.abs(a[0]); },
    "math.absr": a => Math.abs(a[0]),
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
    "l.sumi": a => { let s = 0; for (const x of a[0]) s = chkI(s + x); return s; },
    "l.sumr": a => { let s = 0; for (const x of a[0]) s += x; return s; },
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

  // ===================================================================== the Indigent VM
  // A stack machine. Each call gets a frame with its own slots; the VM keeps its own call
  // stack, so deep recursion is limited by MAX_DEPTH rather than by the host.
  class VM {
    constructor(seed, out, input) {
      this.input = input || "";
      if (!seed || seed.magic !== "indigent-seed") throw new Error("this isn't a Indigent seed");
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
              const i = stack.pop(), o = stack.pop();
              if (i < 0 || i >= o.length) bad("IndexError", `index ${i} is outside the ${what(o)} (size ${o.length})`);
              stack.push(o[i]); pc += 1; break;
            }
            case SETI: {
              const v = stack.pop(), i = stack.pop(), o = stack.pop();
              if (i < 0 || i >= o.length) bad("IndexError", `index ${i} is outside the list (size ${o.length})`);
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
            case ADDI: { const b = stack.pop(), a = stack.pop(), r = a + b; if (r > 2147483647 || r < -2147483648) throw overflow(); stack.push(r); pc += 1; break; }
            case SUBI: { const b = stack.pop(), a = stack.pop(), r = a - b; if (r > 2147483647 || r < -2147483648) throw overflow(); stack.push(r); pc += 1; break; }
            case MULI: { const b = stack.pop(), a = stack.pop(), r = a * b; if (r > 2147483647 || r < -2147483648) throw overflow(); stack.push(r | 0); pc += 1; break; }
            case DIVI: {
              const b = stack.pop(), a = stack.pop();
              if (b === 0) bad("DivideByZeroError", "division by zero");
              if (a === -2147483648 && b === -1) throw overflow();
              stack.push(Math.trunc(a / b) | 0); pc += 1; break;
            }
            case MODI: {
              const b = stack.pop(), a = stack.pop();
              if (b === 0) bad("DivideByZeroError", "division by zero");
              stack.push((a % b) | 0); pc += 1; break;
            }
            case NEGI: { const a = stack.pop(); if (a === -2147483648) throw overflow(); stack.push(-a | 0); pc += 1; break; }
            case ADDR: { const b = stack.pop(); stack.push(stack.pop() + b); pc += 1; break; }
            case SUBR: { const b = stack.pop(); stack.push(stack.pop() - b); pc += 1; break; }
            case MULR: { const b = stack.pop(); stack.push(stack.pop() * b); pc += 1; break; }
            case DIVR: { const b = stack.pop(); stack.push(stack.pop() / b); pc += 1; break; }
            case MODR: { const b = stack.pop(); stack.push(stack.pop() % b); pc += 1; break; }
            case NEGR: stack.push(-stack.pop()); pc += 1; break;
            case CONCAT: { const b = stack.pop(); stack.push(stack.pop() + b); pc += 1; break; }
            case LT: { const b = stack.pop(); stack.push(stack.pop() < b); pc += 1; break; }
            case LE: { const b = stack.pop(); stack.push(stack.pop() <= b); pc += 1; break; }
            case GT: { const b = stack.pop(); stack.push(stack.pop() > b); pc += 1; break; }
            case GE: { const b = stack.pop(); stack.push(stack.pop() >= b); pc += 1; break; }
            case EQ: { const b = stack.pop(); stack.push(stack.pop() === b); pc += 1; break; }
            case NE: { const b = stack.pop(); stack.push(stack.pop() !== b); pc += 1; break; }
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
              if (Number.isNaN(x) || x <= -2147483649 || x >= 2147483648) bad("OverflowError", `${fmtDouble(x)} doesn't fit in a tal`);
              stack.push(Math.trunc(x) | 0); pc += 1; break;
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

  // ===================================================================== host: compiling with compiler.seed
  // The compiler is itself a seed. It reads source with kiri(), writes the compiled seed with kana,
  // and reports a mistake by stopping with "@line:col:message".
  let compilerSeed = null;
  function useCompiler(seed) { compilerSeed = seed; }

  function seedOf(src, opts) {
    if (!compilerSeed) throw new Error("the Indigent compiler (compiler.seed) isn't loaded");
    let out = "";
    const vm = new VM(compilerSeed, s => { out += s; }, src);
    try { vm.run(opts && opts.maxSteps); }
    catch (e) {
      if (e instanceof RuntimeError && e.kind === "FailError" && String(e.message).startsWith("@")) {
        const m = String(e.message).match(/^@(\d+):(\d+):([\s\S]*)$/);
        throw new CompileError(m[3], +m[1], +m[2]);
      }
      if (e instanceof RuntimeError) throw new Error("the compiler stopped unexpectedly: " + e.message);
      throw e;
    }
    return JSON.parse(out);
  }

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
    EmptyListError: "empty list", ArgumentError: "bad value", OutOfMemoryError: "out of memory", RangeError: "outside its range", StepLimit: "too many steps", OutputLimit: "too much output" };
  const kindText = k => KIND_TEXT[k] || k;
  function errorText(r) {
    if (r.phase === "compile") return `line ${r.line}, col ${r.col}: ${r.error}`;
    return `Indigent stopped on line ${r.line} (${kindText(r.kind)}):\n${r.error}${traceText(r.trace)}`;
  }

  // ===================================================================== exports
  const Indigent = { useCompiler, seedOf, run, runSeed, disassemble, errorText, traceText, kindText, fmtDouble, CompileError, RuntimeError, VM, OPS: OPS_TABLE.map(x => x[0]) };
  if (typeof module !== "undefined" && module.exports) module.exports = Indigent;
  else root.Indigent = Indigent;

  // Web Worker mode: the playground compiles and runs programs here so the page never freezes.
  if (typeof WorkerGlobalScope !== "undefined" && typeof self !== "undefined" && self instanceof WorkerGlobalScope) {
    let ready = null;
    const load = url => ready || (ready = fetch(url || "compiler.seed").then(r => r.json()).then(useCompiler));
    self.onmessage = m => load(m.data.compiler).then(() => {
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
      try { r = run(m.data.src, out, { input: m.data.input || "" }); }
      catch (e) { r = { ok: false, phase: "internal", error: String(e && e.message || e) }; }
      flush();
      self.postMessage(Object.assign({ type: "done", ms: Date.now() - t0 }, r));
    }, e => self.postMessage({ type: "done", ok: false, phase: "internal", error: "couldn't load compiler.seed: " + e.message, ms: 0 }));
  }

  // Node CLI
  if (typeof require !== "undefined" && typeof module !== "undefined" && require.main === module) {
    const fs = require("fs"), path = require("path");
    useCompiler(JSON.parse(fs.readFileSync(path.join(__dirname, "compiler.seed"), "utf8")));
    const [cmd, file, ...rest] = process.argv.slice(2);
    const usage = "Usage: node indigent.js run|build|dis file.ind|file.seed [-o out.seed]";
    if (!cmd || !file) { console.error(usage); process.exit(2); }
    const raw = fs.readFileSync(file, "utf8");
    const getSeed = () => {
      if (/\.seed$/i.test(file)) { try { return JSON.parse(raw); } catch (e) { console.error(`${file} isn't a readable seed`); process.exit(1); } }
      try { return seedOf(raw); }
      catch (e) { if (e instanceof CompileError) { console.error(`${file}:${e.line}:${e.col}: error: ${e.message}`); process.exit(1); } throw e; }
    };
    if (cmd === "run") {
      const r = runSeed(getSeed(), s => process.stdout.write(s), { input: rest.join(" ") });
      if (!r.ok) { console.error(errorText(r)); process.exit(1); }
    } else if (cmd === "dis") console.log(disassemble(getSeed()));
    else if (cmd === "build") {
      const oi = rest.indexOf("-o");
      const name = oi >= 0 ? rest[oi + 1] : file.replace(/\.[^.\/\\]+$/, "") + ".seed";
      fs.writeFileSync(name, JSON.stringify(getSeed()));
      console.log(`Planted ${name}`);
    } else { console.error(usage); process.exit(2); }
  }
})(typeof window !== "undefined" ? window : typeof self !== "undefined" ? self : this);
