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
  class SeedError extends Error {}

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
  const SEED_VERSION = 7;
  // Everything a program can do outside its own memory is an ability it must list in its seed and the
  // host must grant. Nothing is granted by default, and a seed naming an ability this VM doesn't know
  // is refused, so new abilities can be added later without old VMs granting them by accident.
  const ABILITIES = ["input", "output", "draw"];
  const OPS_TABLE = [
    ["HALT", 0], ["CONST", 1], ["INT", 1], ["POP", 0], ["DUP", 0], ["DUP2", 0], ["LOAD", 1], ["STORE", 1],
    ["GETF", 1], ["SETF", 1], ["GETI", 0], ["SETI", 0], ["LEN", 0], ["SLICE", 2],
    ["ADDI", 0], ["SUBI", 0], ["MULI", 0], ["DIVI", 0], ["MODI", 0], ["NEGI", 0],
    ["ADDR", 0], ["SUBR", 0], ["MULR", 0], ["DIVR", 0], ["MODR", 0], ["NEGR", 0],
    ["CONCAT", 0], ["LT", 0], ["LE", 0], ["GT", 0], ["GE", 0], ["EQ", 0], ["NE", 0], ["EQD", 1], ["NED", 1], ["NOT", 0],
    ["JMP", 1], ["JF", 1], ["JT", 1], ["JFK", 1], ["JTK", 1],
    ["CALL", 2], ["RET", 0], ["RETV", 0], ["CALLB", 3],
    ["STR", 1], ["STRN", 1], ["LIST", 2], ["MAKE", 2], ["COPY", 1], ["SETALL", 0], ["FILL", 1],
    ["SAY", 0], ["WRITE", 0], ["TOINT", 0], ["PARSEI", 0], ["PARSER", 0],
    ["FAIL", 2], ["STEPCHK", 0], ["RANGETEST", 4],
    ["KNEW", 2], ["KGET", 0], ["KSET", 0], ["KHAS", 0], ["KDEL", 0], ["KKEYS", 1], ["KVALS", 1], ["KGETOR", 0], ["KCLEAR", 0],
    ["CLOS", 2], ["CALLV", 1], ["TOREAL", 0], ["WIDEN", 0]
  ];
  const OP = {};
  OPS_TABLE.forEach(([n], i) => { OP[n] = i; });
  const ARITY = OPS_TABLE.map(x => x[1]);
  const {
    HALT, CONST, INT, POP, DUP, DUP2, LOAD, STORE, GETF, SETF, GETI, SETI, LEN, SLICE,
    ADDI, SUBI, MULI, DIVI, MODI, NEGI, ADDR, SUBR, MULR, DIVR, MODR, NEGR,
    CONCAT, LT, LE, GT, GE, EQ, NE, EQD, NED, NOT, JMP, JF, JT, JFK, JTK,
    CALL, RET, RETV, CALLB, STR, STRN, LIST, MAKE, COPY, SETALL, FILL,
    SAY, WRITE, TOINT, PARSEI, PARSER, FAIL, STEPCHK, RANGETEST,
    KNEW, KGET, KSET, KHAS, KDEL, KKEYS, KVALS, KGETOR, KCLEAR, CLOS, CALLV, TOREAL, WIDEN
  } = OP;
  const MAX_DEPTH = 10000;
  // Limits that keep a hostile program or seed from exhausting the host. The same numbers are in IndigentVM.java.
  const MAX_TEXT = 16777216;        // characters in one text
  const MAX_LIST = 16777216;        // items in one list
  const MAX_ALLOC = 536870912;      // characters and items one run may create in bulk
  const LIMITS = { types: 65536, consts: 1048576, fns: 65536, code: 4194304, totalCode: 16777216, slots: 65535, params: 255, stack: 4096 };

  // ---- runtime helpers over the seed's type table
  function typeName(types, id) {
    const d = types[id];
    if (d.k === "map") return `[${typeName(types, d.key)} -> ${typeName(types, d.val)}]`;
    if (d.k === "fn") return `olo(${d.params.map(t => typeName(types, t)).join(", ")})` + (types[d.ret].k === "nothing" ? "" : " ru " + typeName(types, d.ret));
    return d.k === "list" ? `[${typeName(types, d.elem)}]` : d.k === "shape" ? d.name : (({ int: "tal", real: "dek", bool: "vis", text: "ser", zan: "zan", sef: "sef" }[d.k] || d.k) + (d.unit ? " " + d.unit : ""));
  }
  const MAX_NEST = 1000;
  // writing a big zan out in digits takes time that grows with the square of its size: STR charges it
  let fmtWork = 0;
  const textWork = z => { const w = wordsOf(z); return w > 16 ? (w * w) >> 6 : 0; };
  const tooDeep = () => rt("ArgumentError", "this value holds itself, or is nested more than 1000 levels deep, so it can't be shown, compared or copied");
  function fmtV(types, id, v, nested, depth = 0) {
    if (depth > MAX_NEST) throw tooDeep();
    const d = types[id];
    switch (d.k) {
      case "int": return d.unit ? String(v) + " " + d.unit : String(v);
      case "real": return d.unit ? fmtDouble(toR(v)) + " " + d.unit : fmtDouble(toR(v));
      case "bool": return v ? "ya" : "nai";
      case "text": return nested ? quote(v) : v;
      case "zan": fmtWork += textWork(v); return String(v);
      case "sef": fmtWork += textWork(v.n) + textWork(v.d); return sefText(v);
      case "vec": return "(" + fmtDouble(v.x) + ", " + fmtDouble(v.y) + ", " + fmtDouble(v.z) + ")" + (d.unit ? " " + d.unit : "");
      case "rng": return "zar";
      case "list": {
        let n = 2;
        const parts = v.map(x => { const p = fmtV(types, d.elem, x, true, depth + 1); n += p.length + 2; if (n > MAX_TEXT) throw tooLong(); return p; });
        return "[" + parts.join(", ") + "]";
      }
      case "shape": return `${d.name}(${d.fields.map(([n, t], i) => `${n}: ${fmtV(types, t, v[i], true, depth + 1)}`).join(", ")})`;
      case "map": {
        if (!v.size) return "[->]";
        let n = 2;
        const parts = [];
        for (const [k, x] of v) {
          const p = fmtV(types, d.key, k, true, depth + 1) + " -> " + fmtV(types, d.val, x, true, depth + 1);
          n += p.length + 2; if (n > MAX_TEXT) throw tooLong();
          parts.push(p);
        }
        return "[" + parts.join(", ") + "]";
      }
      case "fn": return "<" + typeName(types, id) + ">";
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
  function eqV(types, id, a, b, depth = 0) {
    if (depth > MAX_NEST) throw tooDeep();
    const d = types[id];
    if (d.k === "list") {
      if (a === b) return true;
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) if (!eqV(types, d.elem, a[i], b[i], depth + 1)) return false;
      return true;
    }
    if (d.k === "shape") {
      for (let i = 0; i < d.fields.length; i++) if (!eqV(types, d.fields[i][1], a[i], b[i], depth + 1)) return false;
      return true;
    }
    if (d.k === "map") {
      if (a === b) return true;
      if (a.size !== b.size) return false;
      for (const [k, x] of a) if (!b.has(k) || !eqV(types, d.val, x, b.get(k), depth + 1)) return false;
      return true;
    }
    if (d.k === "int" || d.k === "real") return a == b; // exact, also between a tal and a dek
    if (d.k === "sef") return a.n === b.n && a.d === b.d;
    if (d.k === "vec") return a.x === b.x && a.y === b.y && a.z === b.z;
    if (d.k === "rng") return a === b;
    return a === b;
  }
  const needsCopy = (types, id) => types[id].k === "shape";
  // fill() gives every item its own copy, lists included, so fill(3, fill(3, 0)) is a real grid
  function cloneV(types, id, v, depth = 0) {
    if (depth > MAX_NEST) throw tooDeep();
    const d = types[id];
    if (d.k === "list") return v.map(x => cloneV(types, d.elem, x, depth + 1));
    if (d.k === "shape") return d.fields.map(([, t], i) => cloneV(types, t, v[i], depth + 1));
    if (d.k === "map") { const m = new Map(); for (const [k, x] of v) m.set(k, cloneV(types, d.val, x, depth + 1)); return m; }
    return v;
  }

  const WS = /^[ \t\n\v\f\r]+|[ \t\n\v\f\r]+$/g;
  const rt = (kind, msg) => new RuntimeError(kind, msg, undefined);
  const tooLong = () => rt("OutOfMemoryError", "this text would be too long (over 16777216 characters)");
  const listFull = () => rt("OutOfMemoryError", "this list would be too long (over 16777216 items)");
  // how many items v holds, counting nested lists and kels, stopping once past cap
  function cellsOf(types, id, v, cap, depth = 0) {
    if (depth > MAX_NEST) throw tooDeep();
    const d = types[id];
    if (d.k === "list") { let n = v.length; for (let i = 0; i < v.length && n <= cap; i++) n += cellsOf(types, d.elem, v[i], cap - n, depth + 1); return n; }
    if (d.k === "shape") { let n = 1; for (let i = 0; i < d.fields.length && n <= cap; i++) n += cellsOf(types, d.fields[i][1], v[i], cap - n, depth + 1); return n; }
    if (d.k === "map") { let n = 2 * v.size; for (const x of v.values()) { if (n > cap) break; n += cellsOf(types, d.val, x, cap - n, depth + 1); } return n; }
    return 1;
  }
  const overflow = () => rt("OverflowError", "the result doesn't fit in a tal (from -9223372036854775808 to 9223372036854775807)");
  // A tal is a 64-bit whole number. It is kept as a plain JS number while it is a safe integer and
  // as a BigInt beyond that, always in that one form, so the same value is always the same key.
  const I_MIN = -(2n ** 63n), I_MAX = 2n ** 63n - 1n;
  const canon = b => (b >= -9007199254740991n && b <= 9007199254740991n ? Number(b) : b);
  const big = x => (typeof x === "bigint" ? x : BigInt(x));
  const chk64 = b => { if (b > I_MAX || b < I_MIN) throw overflow(); return canon(b); };
  const addI = (a, b) => { if (typeof a === "number" && typeof b === "number") { const r = a + b; if (Number.isSafeInteger(r)) return r; } return chk64(big(a) + big(b)); };
  const subI = (a, b) => { if (typeof a === "number" && typeof b === "number") { const r = a - b; if (Number.isSafeInteger(r)) return r; } return chk64(big(a) - big(b)); };
  const mulI = (a, b) => { if (typeof a === "number" && typeof b === "number") { const r = a * b; if (Number.isSafeInteger(r)) return r + 0; } return chk64(big(a) * big(b)); };
  const chkI = r => r;
  // a tal used as a dek must be exactly a dek; tu dek rounds on purpose
  const toR = x => {
    if (typeof x !== "bigint") return x;
    const n = Number(x);
    if (BigInt(n) !== x) throw rt("PrecisionError", `${x} can't be a dek exactly — write tu dek to round it on purpose`);
    return n;
  };
  // a whole number given where only small ones make sense (positions, counts): big ones are just big
  const small = x => (typeof x === "bigint" ? (x < 0n ? -Infinity : Infinity) : x);
  const roundAway = x => (x < 0 ? -Math.round(-x) : Math.round(x));
  // ===================================================================== exact numbers
  // zan: a whole number of any size, kept as a BigInt. sef: a fraction n/d of two zans, always reduced,
  // with d > 0. Both are immutable. Every result is checked against MAX_ZBITS, and every operation is
  // charged steps and memory by its size, so a huge number can't hang or exhaust the host. The Java VM
  // follows exactly the same rules and charges, so both give the same answer or the same stop.
  const MAX_ZBITS = 1048576;
  class Sef { constructor(n, d) { this.n = n; this.d = d; Object.freeze(this); } }
  const absB = x => (x < 0n ? -x : x);
  // bit length of |x|
  const bitsOf = x => {
    const a = absB(x);
    if (a < 4294967296n) return 32 - Math.clz32(Number(a));
    if (a < 9007199254740992n) return 64 - Math.clz32(Math.floor(Number(a) / 4294967296));
    const h = a.toString(16);
    return (h.length - 1) * 4 + (32 - Math.clz32(parseInt(h[0], 16)));
  };
  const wordsOf = x => (bitsOf(x) + 63) >> 6;
  const zTooBig = () => rt("OutOfMemoryError", `this zan would have more than ${MAX_ZBITS} bits`);
  const zres = (x, vm) => { const b = bitsOf(x); if (b > MAX_ZBITS) throw zTooBig(); if (b > 64) vm.spend(b >> 6); return x; };
  const work2 = (vm, a, b) => { vm.xwork += (wordsOf(a) * wordsOf(b)) >> 6; };
  const work1 = (vm, a, b) => { vm.xwork += (wordsOf(a) + wordsOf(b)) >> 6; };
  const zint = x => (typeof x === "bigint" ? x : BigInt(x));
  // Lehmer's gcd: runs Euclid on the top 31 bits with plain numbers, then applies those steps to the
  // big numbers at once, which is several times faster than Euclid's one division per step
  const GCD_SMALL = 1n << 64n;
  const gcdB = (a, b) => {
    a = absB(a); b = absB(b);
    if (a < b) { const t = a; a = b; b = t; }
    while (b >= GCD_SMALL) {
      const s = BigInt(bitsOf(a) - 31);
      let x = Number(a >> s), y = Number(b >> s), A = 1, B = 0, C = 0, D = 1;
      for (;;) {
        if (y + C === 0 || y + D === 0) break;
        const q = Math.floor((x + A) / (y + C));
        if (q !== Math.floor((x + B) / (y + D))) break;
        let t = A - q * C; A = C; C = t; t = B - q * D; B = D; D = t; t = x - q * y; x = y; y = t;
      }
      if (B === 0) { const t = a % b; a = b; b = t; }
      else { const na = BigInt(A) * a + BigInt(B) * b, nb = BigInt(C) * a + BigInt(D) * b; a = na; b = nb; }
    }
    while (b !== 0n) { const t = a % b; a = b; b = t; }
    return a;
  };
  // a gcd takes about one step per bit, each on numbers of the full size: 16 steps per pair of words
  const workG = (vm, a, b) => { vm.xwork += (wordsOf(a) * wordsOf(b)) << 4; };
  const zeroDiv = () => rt("DivideByZeroError", "division by zero");
  const sefOf = (n, d, vm) => {
    if (d === 0n) throw zeroDiv();
    if (d < 0n) { n = -n; d = -d; }
    workG(vm, n, d);
    const g = gcdB(n, d);
    if (g !== 1n) { n /= g; d /= g; }
    zres(n, vm); zres(d, vm);
    return new Sef(n, d);
  };
  const sefZ = z => new Sef(z, 1n);
  const sefText = q => (q.d === 1n ? String(q.n) : `${q.n}/${q.d}`);
  const cmpB = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const cmpQ = (a, b) => cmpB(a.n * b.d, b.n * a.d);
  const floorQ = q => (q.n >= 0n ? q.n / q.d : -((-q.n + q.d - 1n) / q.d));
  // n/d as the nearest dek (ties to even), or a stop when it is too big for one
  const tooBigDek = () => rt("OverflowError", "this number is too big for a dek");
  const toDek = (n, d) => {
    if (n === 0n) return 0;
    const neg = n < 0n;
    if (neg) n = -n;
    const s = 55 - (bitsOf(n) - bitsOf(d));
    const num = s >= 0 ? n << BigInt(s) : n, den = s >= 0 ? d : d << BigInt(-s);
    const q = num / den;
    let sticky = num % den !== 0n;
    const b = bitsOf(q), E = b - 1 - s;
    if (E < -1076) return neg ? -0 : 0;
    const p = E >= -1022 ? 53 : E + 1075;
    const drop = b - p;
    let m = q >> BigInt(drop);
    const rb = (q >> BigInt(drop - 1)) & 1n;
    if ((q & ((1n << BigInt(drop - 1)) - 1n)) !== 0n) sticky = true;
    if (rb === 1n && (sticky || (m & 1n) === 1n)) m += 1n;
    const v = Number(m) * Math.pow(2, E - p + 1);
    if (v === Infinity) throw tooBigDek();
    return neg ? -v : v;
  };
  // the exact fraction a dek holds
  const dekParts = x => {
    if (!Number.isFinite(x)) throw rt("ArgumentError", `${fmtDouble(x)} isn't a number with an exact value`);
    const f = new Float64Array([x]), u = new BigUint64Array(f.buffer)[0];
    const neg = (u >> 63n) === 1n, ex = Number((u >> 52n) & 0x7ffn), man = u & ((1n << 52n) - 1n);
    let n = ex === 0 ? man : man | (1n << 52n);
    let e = ex === 0 ? -1074 : ex - 1075;
    if (neg) n = -n;
    while (e < 0 && n !== 0n && (n & 1n) === 0n) { n >>= 1n; e++; }
    if (n === 0n) return [0n, 1n];
    return e >= 0 ? [n << BigInt(e), 1n] : [n, 1n << BigInt(-e)];
  };
  const textToZan = (o, vm) => {
    const t = o.replace(WS, "");
    if (!/^[+-]?[0-9]+$/.test(t)) throw rt("ParseError", `${quote(o).slice(0, 220)} isn't a whole number`);
    if (t.length > 400000) throw zTooBig();
    const z = BigInt(t);
    vm.xwork += (((t.length >> 4) + 1) * ((t.length >> 4) + 1)) >> 6;
    return zres(z, vm);
  };
  const textToSef = (o, vm) => {
    const t = o.replace(WS, "");
    let m = /^([+-]?[0-9]+)\/([0-9]+)$/.exec(t);
    if (m) { if (t.length > 400000) throw zTooBig(); return sefOf(BigInt(m[1]), BigInt(m[2]), vm); }
    m = /^([+-]?)([0-9]+)(?:\.([0-9]+))?$/.exec(t);
    if (!m) throw rt("ParseError", `${quote(o).slice(0, 220)} isn't a fraction like 3/4 or 1.25`);
    if (t.length > 400000) throw zTooBig();
    const fr = m[3] || "";
    return sefOf(BigInt(m[1] + m[2] + fr), 10n ** BigInt(fr.length), vm);
  };
  // ===================================================================== simulation
  // tri: a 3D vector of dek, immutable. Every operation is written out in one fixed order, so the
  // Java VM gives the same bits.
  class Tri { constructor(x, y, z) { this.x = x; this.y = y; this.z = z; } }
  const triLen = v => Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z);
  // zar: xoshiro128** seeded by splitmix32, in 32-bit integer steps that Java does the same way
  class Zar { constructor(s) { this.s = s; } }
  const rotl = (x, k) => (x << k) | (x >>> (32 - k));
  const zarOf = seed => {
    const b = BigInt.asUintN(64, big(seed));
    let st = (Number(b & 0xffffffffn) ^ Math.imul(Number(b >> 32n) | 0, 0x632BE5AB)) | 0;
    const sm = () => { st = (st + 0x9E3779B9) | 0; let z = st; z = Math.imul(z ^ (z >>> 16), 0x85EBCA6B); z = Math.imul(z ^ (z >>> 13), 0xC2B2AE35); return (z ^ (z >>> 16)) | 0; };
    const s = new Int32Array([sm(), sm(), sm(), sm()]);
    if ((s[0] | s[1] | s[2] | s[3]) === 0) s[0] = 1;
    return new Zar(s);
  };
  const zarNext = r => {
    const s = r.s, res = Math.imul(rotl(Math.imul(s[1], 5), 7), 9), t = s[1] << 9;
    s[2] ^= s[0]; s[3] ^= s[1]; s[1] ^= s[2]; s[0] ^= s[3]; s[2] ^= t; s[3] = rotl(s[3], 11);
    return res >>> 0;
  };
  const zarDek = r => { const a = zarNext(r) >>> 5, b = zarNext(r) >>> 6; return (a * 67108864 + b) / 9007199254740992; };
  const TWO_PI = 6.283185307179586;
  // what gor draws: colours by name or as #rrggbb
  const COLOURS = { red: "#e5484d", orange: "#f76b15", yellow: "#ffc53d", green: "#30a46c", teal: "#12a594", cyan: "#00a2c7", blue: "#3e63dd",
    purple: "#8e4ec6", pink: "#d6409f", brown: "#a18072", white: "#ffffff", gray: "#8b8d98", grey: "#8b8d98", black: "#111111" };
  const colourOf = c => {
    const k = c.toLowerCase();
    if (COLOURS[k]) return COLOURS[k];
    if (/^#[0-9a-f]{6}$/.test(k)) return k;
    throw rt("ArgumentError", `${quote(c).slice(0, 60)} isn't a colour: use a name such as "blue", or "#rrggbb"`);
  };
  const MAX_FRAME = 100000;
  const drawNum = (x, what) => { if (!Number.isFinite(x)) throw rt("ArgumentError", `can't draw ${what} at ${fmtDouble(x)}`); return fmtDouble(x); };
  const drawItem = (vm, text) => {
    if (vm.fs.length + vm.fp.length >= MAX_FRAME) throw rt("ArgumentError", `a frame can hold at most ${MAX_FRAME} shapes and plot points — show it with gor.kar() first`);
    vm.spend(text.length); vm.fs.push(text);
  };
  const triText = (v, what) => drawNum(v.x, what) + "," + drawNum(v.y, what) + "," + drawNum(v.z, what);
  // a frame is one line of JSON, written the same way by both VMs
  const drawFrame = vm => {
    const line = '{"s":[' + vm.fs.join(",") + '],"p":[' + vm.fp.join(",") + "]}";
    vm.fs = []; vm.fp = [];
    if (vm.draw) vm.draw(line);
  };

  // ===================================================================== correctly rounded functions
  // exp, log, sin, cos, tan and atan give the double nearest the true value, every time. Each is
  // computed as an interval [lo, hi] of whole numbers over 2^P that surely holds the true value:
  // lower ends are rounded down and upper ends up at every step, and every series' tail is added
  // to both ends. If lo and hi round to the same double, that double is the answer (rounding never
  // goes backwards, so the true value between them rounds there too). If not, P is doubled and the
  // interval is made again (Ziv's method). The answer is the unique correctly rounded double, so
  // it is the same on every VM whatever path led there.
  const CR_MAXP = 4096;
  const fdivB = (a, b) => { const q = a / b; return (a % b !== 0n && (a < 0n) !== (b < 0n)) ? q - 1n : q; };
  const cdivB = (a, b) => -fdivB(-a, b);
  const shF = (a, k) => a >> BigInt(k);                 // floor(a / 2^k)
  const shC = (a, k) => -((-a) >> BigInt(k));          // ceil(a / 2^k)
  const iAdd = (A, B) => [A[0] + B[0], A[1] + B[1]];
  const iSub = (A, B) => [A[0] - B[1], A[1] - B[0]];
  const iNeg = A => [-A[1], -A[0]];
  const iMul = (A, B, P) => {
    const c = [A[0] * B[0], A[0] * B[1], A[1] * B[0], A[1] * B[1]];
    let lo = c[0], hi = c[0];
    for (const v of c) { if (v < lo) lo = v; if (v > hi) hi = v; }
    return [shF(lo, P), shC(hi, P)];
  };
  const iDivN = (A, k) => [fdivB(A[0], k), cdivB(A[1], k)];         // by a whole number k > 0
  const iDiv = (A, B, P) => {                                        // B must not hold 0
    const c = [[A[0], B[0]], [A[0], B[1]], [A[1], B[0]], [A[1], B[1]]];
    let lo = null, hi = null;
    for (const [a, b] of c) {
      const l = fdivB(a << BigInt(P), b), h = cdivB(a << BigInt(P), b);
      if (lo === null || l < lo) lo = l; if (hi === null || h > hi) hi = h;
    }
    return [lo, hi];
  };
  const iRat = (n, d, P) => [fdivB(n << BigInt(P), d), cdivB(n << BigInt(P), d)];
  const iAbsMax = A => { const a = A[0] < 0n ? -A[0] : A[0], b = A[1] < 0n ? -A[1] : A[1]; return a > b ? a : b; };
  const iWiden = (A, t) => [A[0] - t, A[1] + t];
  // sqrt of an interval of non-negative numbers, scaled by 2^P
  const iSqrt = (A, P) => {
    const isq = n => { if (n <= 0n) return 0n; let x = 1n << BigInt((bitsOf(n) + 1) >> 1); for (;;) { const y = (x + n / x) >> 1n; if (y >= x) return x; x = y; } };
    const lo = isq(A[0] << BigInt(P)), hi0 = isq(A[1] << BigInt(P));
    return [lo, hi0 * hi0 === (A[1] << BigInt(P)) ? hi0 : hi0 + 1n];
  };
  // atan of a small interval t (|t| <= 1/4 or so) by its Taylor series, with the tail bound added
  const atanSeries = (T, P) => {
    const T2 = iMul(T, T, P);
    let term = T, sum = T;
    for (let j = 1; ; j++) {
      term = iNeg(iMul(term, T2, P));
      sum = iAdd(sum, iDivN(term, BigInt(2 * j + 1)));
      const m = iAbsMax(term);
      if (m < 4n) return iWiden(sum, m + 2n * BigInt(j) + 4n);
    }
  };
  // pi and ln 2, kept at the best precision made so far
  let crPi = null, crPiP = 0, crLn2 = null, crLn2P = 0;
  const piAt = P => {
    if (crPiP < P) {
      const Q = P + 16;
      const a = iMul([4n << BigInt(Q), 4n << BigInt(Q)], atanSeries(iRat(1n, 5n, Q), Q), Q);
      const b = atanSeries(iRat(1n, 239n, Q), Q);
      const pi = iSub(iMul([4n << BigInt(Q), 4n << BigInt(Q)], a, Q), iMul([4n << BigInt(Q), 4n << BigInt(Q)], b, Q));
      crPi = pi; crPiP = Q;
    }
    return [shF(crPi[0], crPiP - P), shC(crPi[1], crPiP - P)];
  };
  const ln2At = P => {
    if (crLn2P < P) {
      const Q = P + 16, z = iRat(1n, 3n, Q), z2 = iMul(z, z, Q);
      let term = z, sum = z;
      for (let j = 1; ; j++) {
        term = iMul(term, z2, Q);
        sum = iAdd(sum, iDivN(term, BigInt(2 * j + 1)));
        const m = iAbsMax(term);
        if (m < 4n) { sum = iWiden(sum, m + 4n); break; }
      }
      crLn2 = [sum[0] * 2n, sum[1] * 2n]; crLn2P = Q;
    }
    return [shF(crLn2[0], crLn2P - P), shC(crLn2[1], crLn2P - P)];
  };
  // an interval scaled by 2^P, times 2^k, rounded to the nearest double at both ends
  const crRound = (A, P, k) => {
    const sc = P - k;
    const rd = n => sc >= 0 ? toDek(n, 1n << BigInt(sc)) : toDek(n << BigInt(-sc), 1n);
    return [rd(A[0]), rd(A[1])];
  };
  const crDecide = (make, P0) => {
    let last = null;
    for (let P = P0; P <= CR_MAXP; P *= 2) {
      const [A, Pk, k] = make(P);
      if (A === null) continue;
      const r = crRound(A, Pk, k);
      if (r[0] === r[1] && (r[0] !== 0 || Object.is(r[0], r[1]))) return r[0];
      last = [A, Pk, k];
    }
    // never seen: the interval is narrower than 2^-4000 of the value; take its middle
    const [A, Pk, k] = last;
    return crRound([(A[0] + A[1]) >> 1n, (A[0] + A[1]) >> 1n], Pk, k)[0];
  };
  const xExp = x => {
    if (!(x * 0 === 0)) return x !== x ? x : (x > 0 ? x : 0);
    if (x === 0) return 1;
    if (x > 709.8) return Infinity;
    if (x < -745.2) return 0;
    const [n, d] = dekParts(x);
    const k = Math.round(x / 0.6931471805599453);
    try {
      return crDecide(P => {
        // r = x - k ln 2, with ln 2 to 12 more bits so that k ln 2 keeps P bits
        const X = iRat(n, d, P), L = ln2At(P + 12), K = BigInt(k);
        const KL = K >= 0n ? [K * L[0], K * L[1]] : [K * L[1], K * L[0]];
        const R = iSub(X, [shF(KL[0], 12), shC(KL[1], 12)]);
        const one = 1n << BigInt(P);
        let term = [one, one], sum = [one, one];
        for (let j = 1; ; j++) {
          term = iDivN(iMul(term, R, P), BigInt(j));
          sum = iAdd(sum, term);
          const m = iAbsMax(term);
          if (m < 4n) { sum = iWiden(sum, m + BigInt(j) + 4n); break; }
        }
        return [sum, P, k];
      }, 128);
    } catch (e) { if (e && e.kind === "OverflowError") return Infinity; throw e; }
  };
  const xLog = x => {
    if (x !== x || x < 0) return NaN;
    if (x === 0) return -Infinity;
    if (x === Infinity) return Infinity;
    if (x === 1) return 0;
    let [n, d] = dekParts(x);
    // x = y 2^e with y between 1/sqrt 2 and sqrt 2
    let e = bitsOf(n) - bitsOf(d);
    let N = e >= 0 ? n : n << BigInt(-e), D = e >= 0 ? d << BigInt(e) : d;   // y = N / D, from 1/2 up to 2
    if (N * N * 2n < D * D) { e -= 1; N = N << 1n; }
    else if (N * N > D * D * 2n) { e += 1; D = D << 1n; }
    const zn = N - D, zd = N + D;
    const lead = zn === 0n ? 0 : Math.max(0, bitsOf(zd) - bitsOf(zn < 0n ? -zn : zn));
    return crDecide(P => {
      const Z = iRat(zn, zd, P);
      const Z2 = iMul(Z, Z, P);
      let term = Z, sum = Z;
      for (let j = 1; ; j++) {
        term = iMul(term, Z2, P);
        sum = iAdd(sum, iDivN(term, BigInt(2 * j + 1)));
        const m = iAbsMax(term);
        if (m < 4n) { sum = iWiden(sum, m + BigInt(j) + 4n); break; }
      }
      let r = [sum[0] * 2n, sum[1] * 2n];
      if (e !== 0) { const L = ln2At(P); r = iAdd(r, e > 0 ? [L[0] * BigInt(e), L[1] * BigInt(e)] : [L[1] * BigInt(e), L[0] * BigInt(e)]); }
      return [r, P, 0];
    }, 128 + (e === 0 ? lead : 0));
  };
  // sin and cos of x together: x less the nearest multiple of pi/2, then the Taylor series
  const sinCos = (n, d, P) => {
    const mag = Math.max(0, bitsOf(n < 0n ? -n : n) - bitsOf(d));
    const Q = P + mag + 8;
    const pi = piAt(Q), half = [pi[0] >> 1n, -((-pi[1]) >> 1n)];
    const X = iRat(n, d, Q);
    // k = nearest whole number to x / (pi/2), from the middle of the interval (any k is safe)
    const k = fdivB((X[0] << 1n) + half[0], half[0] << 1n);
    const KH = k >= 0n ? [k * half[0], k * half[1]] : [k * half[1], k * half[0]];
    let R = iSub(X, KH);
    R = [shF(R[0], Q - P), shC(R[1], Q - P)];
    const one = 1n << BigInt(P), R2 = iMul(R, R, P);
    let ts = R, s = R, tc = [one, one], c = [one, one];
    for (let j = 1; ; j++) {
      tc = iNeg(iDivN(iMul(tc, R2, P), BigInt((2 * j - 1) * (2 * j))));
      ts = iNeg(iDivN(iMul(ts, R2, P), BigInt((2 * j) * (2 * j + 1))));
      c = iAdd(c, tc); s = iAdd(s, ts);
      const m = iAbsMax(tc) > iAbsMax(ts) ? iAbsMax(tc) : iAbsMax(ts);
      if (m < 4n) { const w = m + BigInt(j) + 4n; s = iWiden(s, w); c = iWiden(c, w); break; }
    }
    const q = Number(((k % 4n) + 4n) % 4n);
    return q === 0 ? [s, c] : q === 1 ? [c, iNeg(s)] : q === 2 ? [iNeg(s), iNeg(c)] : [iNeg(c), s];
  };
  const tinyLead = (n, d) => Math.max(0, bitsOf(d) - bitsOf(n < 0n ? -n : n));
  const xSin = x => {
    if (!(x * 0 === 0)) return NaN;
    if (x === 0) return x;
    const [n, d] = dekParts(x);
    return crDecide(P => [sinCos(n, d, P)[0], P, 0], 128 + tinyLead(n, d));
  };
  const xCos = x => {
    if (!(x * 0 === 0)) return NaN;
    if (x === 0) return 1;
    const [n, d] = dekParts(x);
    return crDecide(P => [sinCos(n, d, P)[1], P, 0], 128);
  };
  const xTan = x => {
    if (!(x * 0 === 0)) return NaN;
    if (x === 0) return x;
    const [n, d] = dekParts(x);
    return crDecide(P => {
      const [s, c] = sinCos(n, d, P);
      if (c[0] <= 0n && c[1] >= 0n) return [null, P, 0];
      return [iDiv(s, c, P), P, 0];
    }, 128 + tinyLead(n, d));
  };
  const xAtan = x => {
    if (x !== x) return NaN;
    if (x === 0) return x;
    const neg = x < 0, ax = Math.abs(x);
    let n = 1n, d = 1n;
    if (ax !== Infinity) [n, d] = dekParts(ax);
    const big = ax > 1;
    return crDecide(P => {
      const G = P + 8;
      // t = |x|, or 1/|x| when |x| > 1, then halved twice: atan t = 2 atan(t / (1 + sqrt(1 + t^2)))
      let T = ax === Infinity ? [0n, 0n] : big ? iRat(d, n, G) : iRat(n, d, G);
      const one = 1n << BigInt(G);
      for (let h = 0; h < 2; h++) {
        const S = iSqrt(iAdd([one, one], iMul(T, T, G)), G);
        T = iDiv(T, iAdd([one, one], S), G);
      }
      let A = atanSeries(T, G);
      A = [A[0] * 4n, A[1] * 4n];
      if (big) { const pi = piAt(G); A = iSub([pi[0] >> 1n, -((-pi[1]) >> 1n)], A); }
      if (neg) A = iNeg(A);
      return [[shF(A[0], 8), shC(A[1], 8)], P, 0];
    }, 128 + (big ? 0 : tinyLead(n, d)));
  };

  // tal as 64-bit two's complement for the bit functions
  const shiftBad = n => rt("ArgumentError", `can't shift by ${n} places`);
  const shlZ = (x, n, vm) => {
    if (n < 0) throw shiftBad(n);
    if (x === 0n) return 0n;
    if (bitsOf(x) + Number(n) > MAX_ZBITS) throw zTooBig();
    return zres(x << BigInt(n), vm);
  };
  const shrZ = (x, n) => { if (n < 0) throw shiftBad(n); return x >> BigInt(n); };
  const popZ = x => { let s = absB(x).toString(2), c = 0; for (let i = 0; i < s.length; i++) if (s.charCodeAt(i) === 49) c++; return c; };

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
  // a kor key as the program would write it
  const keyText = k => (typeof k === "string" ? quote(k.length > 200 ? k.slice(0, 200) + "…" : k) : typeof k === "boolean" ? (k ? "ya" : "nai") : String(k));
  const noKey = k => rt("KeyError", `the kor has no key ${keyText(k)}`);
  const korFull = () => rt("OutOfMemoryError", "this kor would be too big (over 16777216 keys)");

  // ---- built-in operations, called by CALLB with (args, element type, vm)
  const BUILTINS = {
    "io.input": (a, t, vm) => vm.input,
    "math.sqrt": a => Math.sqrt(toR(a[0])),
    "math.floor": a => Math.floor(toR(a[0])),
    "math.ceil": a => Math.ceil(toR(a[0])),
    "math.round": a => roundAway(toR(a[0])),
    "math.pow": a => Math.pow(toR(a[0]), toR(a[1])),
    "math.absi": a => (a[0] < 0 ? subI(0, a[0]) : a[0]),
    "math.absr": a => Math.abs(toR(a[0])),
    "math.maxi": a => (a[0] > a[1] ? a[0] : a[1]),
    "math.mini": a => (a[0] < a[1] ? a[0] : a[1]),
    "math.maxr": a => { const x = toR(a[0]), y = toR(a[1]); return Number.isNaN(x) || Number.isNaN(y) ? NaN : x > y ? x : y; },
    "math.minr": a => { const x = toR(a[0]), y = toR(a[1]); return Number.isNaN(x) || Number.isNaN(y) ? NaN : x < y ? x : y; },
    "s.upper": a => a[0].replace(/[a-z]+/g, c => c.toUpperCase()),
    "s.lower": a => a[0].replace(/[A-Z]+/g, c => c.toLowerCase()),
    "s.trim": a => a[0].replace(WS, ""),
    "s.has": a => a[0].includes(a[1]),
    "s.starts": a => a[0].startsWith(a[1]),
    "s.ends": a => a[0].endsWith(a[1]),
    "s.find": a => a[0].indexOf(a[1]),
    "s.replace": (a, t, vm) => {
      if (a[1] === "") throw rt("ArgumentError", "can't replace empty text");
      const parts = a[0].split(a[1]);
      const n = a[0].length + (parts.length - 1) * (a[2].length - a[1].length);
      if (n > MAX_TEXT) throw tooLong();
      vm.spend(n);
      return parts.join(a[2]);
    },
    "s.repeat": (a, t, vm) => {
      if (a[1] < 0) throw rt("ArgumentError", `can't repeat text ${a[1]} times`);
      const k = small(a[1]);
      if (a[0].length && a[0].length * k > MAX_TEXT) throw rt("OutOfMemoryError", "this text would be too long");
      if (!a[0].length) return "";
      vm.spend(a[0].length * k);
      return a[0].repeat(k);
    },
    "s.split": (a, t, vm) => { const r = a[1] === "" ? [a[0]] : a[0].split(a[1]); vm.spend(r.length); return r; },
    "l.has": (a, t, vm) => a[0].some(x => eqV(vm.types, t, x, a[1])),
    "l.find": (a, t, vm) => a[0].findIndex(x => eqV(vm.types, t, x, a[1])),
    "l.join": (a, t, vm) => {
      let n = 0;
      const parts = a[0].map(x => { const p = fmtV(vm.types, t, x, false); n += p.length + a[1].length; if (n > MAX_TEXT) throw tooLong(); return p; });
      vm.spend(n);
      return parts.join(a[1]);
    },
    "l.add": a => { if (a[0].length >= MAX_LIST) throw listFull(); a[0].push(a[1]); },
    "l.insert": a => {
      const at = small(a[1]);
      if (at < 0 || at > a[0].length) throw rt("IndexError", `can't insert at ${a[1]} in a list of size ${a[0].length}`);
      if (a[0].length >= MAX_LIST) throw listFull();
      a[0].splice(at, 0, a[2]);
    },
    "l.remove": a => {
      const at = small(a[1]);
      if (at < 0 || at >= a[0].length) throw rt("IndexError", `index ${a[1]} is outside the list (size ${a[0].length})`);
      a[0].splice(at, 1);
    },
    "l.pop": a => { if (!a[0].length) throw rt("EmptyListError", "can't pop from an empty list"); return a[0].pop(); },
    "l.clear": a => { a[0].length = 0; },
    "l.reversed": (a, t, vm) => { vm.spend(a[0].length); return a[0].map(x => copyV(vm.types, t, x)).reverse(); },
    "l.sorted": (a, t, vm) => {
      vm.spend(a[0].length);
      if (vm.types[t].k === "sef") return a[0].slice().sort(cmpQ);
      return a[0].slice().sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));
    },
    "l.sumi": a => { let s = 0; for (const x of a[0]) s = addI(s, x); return s; },
    "l.sumr": a => { let s = 0; for (const x of a[0]) s += toR(x); return s; },
    "l.min": (a, t, vm) => {
      if (!a[0].length) throw rt("EmptyListError", "can't take the min of an empty list");
      let m = a[0][0];
      if (vm.types[t].k === "sef") { for (const x of a[0]) if (cmpQ(x, m) < 0) m = x; return m; }
      for (const x of a[0]) { if (Number.isNaN(x)) return NaN; if (x < m) m = x; }
      return m;
    },
    "l.max": (a, t, vm) => {
      if (!a[0].length) throw rt("EmptyListError", "can't take the max of an empty list");
      let m = a[0][0];
      if (vm.types[t].k === "sef") { for (const x of a[0]) if (cmpQ(x, m) > 0) m = x; return m; }
      for (const x of a[0]) { if (Number.isNaN(x)) return NaN; if (x > m) m = x; }
      return m;
    },
    // ---- zan: whole numbers of any size
    "z.of": a => zint(a[0]),
    "z.toi": a => { const z = a[0]; if (z > I_MAX || z < I_MIN) throw rt("OverflowError", `${String(z).slice(0, 200)} doesn't fit in a tal`); return canon(z); },
    "z.add": (a, t, vm) => { work1(vm, a[0], a[1]); return zres(a[0] + a[1], vm); },
    "z.sub": (a, t, vm) => { work1(vm, a[0], a[1]); return zres(a[0] - a[1], vm); },
    "z.mul": (a, t, vm) => { if (bitsOf(a[0]) + bitsOf(a[1]) > MAX_ZBITS + 1) throw zTooBig(); work2(vm, a[0], a[1]); return zres(a[0] * a[1], vm); },
    "z.div": (a, t, vm) => { if (a[1] === 0n) throw zeroDiv(); work2(vm, a[0], a[1]); return zres(a[0] / a[1], vm); },
    "z.mod": (a, t, vm) => { if (a[1] === 0n) throw zeroDiv(); work2(vm, a[0], a[1]); return zres(a[0] % a[1], vm); },
    "z.neg": (a, t, vm) => zres(-a[0], vm),
    "z.cmp": (a, t, vm) => { work1(vm, a[0], a[1]); return cmpB(a[0], a[1]); },
    "z.pow": (a, t, vm) => {
      const x = a[0], e = a[1];
      if (e < 0) throw rt("ArgumentError", `a zan can only be raised to a whole power of 0 or more, not ${e}`);
      if (e === 0 || x === 1n) return 1n;
      if (x === 0n) return 0n;
      if (x === -1n) return big(e) % 2n === 0n ? 1n : -1n;
      if ((bitsOf(x) - 1) * Number(e) > MAX_ZBITS) throw zTooBig();
      const r = x ** big(e);
      vm.xwork += (wordsOf(r) * wordsOf(r)) >> 6;
      return zres(r, vm);
    },
    "z.gcd": (a, t, vm) => { workG(vm, a[0], a[1]); return gcdB(a[0], a[1]); },
    "z.isqrt": (a, t, vm) => {
      const x = a[0];
      if (x < 0n) throw rt("ArgumentError", `${String(x).slice(0, 200)} has no whole square root`);
      if (x < 2n) return x;
      vm.xwork += (wordsOf(x) * wordsOf(x)) >> 4;
      let r = 1n << BigInt((bitsOf(x) + 1) >> 1);
      for (;;) { const y = (r + x / r) >> 1n; if (y >= r) return r; r = y; }
    },
    "z.abs": (a, t, vm) => zres(absB(a[0]), vm),
    "z.tor": a => toDek(a[0], 1n),
    "z.ofr": (a, t, vm) => { if (typeof a[0] === "bigint") return a[0]; const [n, d] = dekParts(a[0]); return zres(n / d, vm); },
    "z.parse": (a, t, vm) => textToZan(a[0], vm),
    // ---- sef: exact fractions
    "q.ofz": a => sefZ(a[0]),
    "q.make": (a, t, vm) => sefOf(a[0], a[1], vm),
    "q.add": (a, t, vm) => { const [x, y] = a; return sefOf(x.n * y.d + y.n * x.d, x.d * y.d, vm); },
    "q.sub": (a, t, vm) => { const [x, y] = a; return sefOf(x.n * y.d - y.n * x.d, x.d * y.d, vm); },
    "q.mul": (a, t, vm) => { const [x, y] = a; return sefOf(x.n * y.n, x.d * y.d, vm); },
    "q.div": (a, t, vm) => { const [x, y] = a; if (y.n === 0n) throw zeroDiv(); return sefOf(x.n * y.d, x.d * y.n, vm); },
    "q.neg": a => new Sef(-a[0].n, a[0].d),
    "q.cmp": (a, t, vm) => { work1(vm, a[0].n, a[1].d); work1(vm, a[1].n, a[0].d); return cmpQ(a[0], a[1]); },
    "q.pow": (a, t, vm) => {
      const x = a[0], e = a[1];
      if (e === 0) return sefZ(1n);
      if (x.n === 0n) { if (e < 0) throw zeroDiv(); return x; }
      const k = e < 0 ? -big(e) : big(e);
      if ((Math.max(bitsOf(x.n), bitsOf(x.d)) - 1) * Number(k) > MAX_ZBITS) throw zTooBig();
      let n = x.n ** k, d = x.d ** k;
      vm.xwork += (wordsOf(n) * wordsOf(n) + wordsOf(d) * wordsOf(d)) >> 6;
      zres(n, vm); zres(d, vm);
      if (e < 0) { const t2 = n; n = d; d = t2; if (d < 0n) { n = -n; d = -d; } }
      return new Sef(n, d);
    },
    "q.abs": a => (a[0].n < 0n ? new Sef(-a[0].n, a[0].d) : a[0]),
    "q.floor": a => floorQ(a[0]),
    "q.trunc": a => a[0].n / a[0].d,
    "q.num": a => a[0].n,
    "q.den": a => a[0].d,
    "q.tor": a => toDek(a[0].n, a[0].d),
    "q.ofr": (a, t, vm) => { if (typeof a[0] === "bigint") return sefZ(a[0]); const [n, d] = dekParts(a[0]); return new Sef(zres(n, vm), d); },
    "q.parse": (a, t, vm) => textToSef(a[0], vm),
    // ---- bits of a tal, as 64-bit two's complement
    "b.and": a => canon(big(a[0]) & big(a[1])),
    "b.or": a => canon(big(a[0]) | big(a[1])),
    "b.xor": a => canon(big(a[0]) ^ big(a[1])),
    "b.not": a => canon(~big(a[0])),
    "b.shl": a => { if (a[1] < 0) throw shiftBad(a[1]); if (a[0] === 0) return 0; if (a[1] > 64) throw overflow(); return chk64(big(a[0]) << big(a[1])); },
    "b.shr": a => { if (a[1] < 0) throw shiftBad(a[1]); return canon(big(a[0]) >> big(a[1] > 64 ? 64 : a[1])); },
    "b.count": a => popZ(big(a[0])),
    "b.len": a => bitsOf(big(a[0])),
    // ---- bits of a zan
    "zb.and": (a, t, vm) => { work1(vm, a[0], a[1]); return zres(a[0] & a[1], vm); },
    "zb.or": (a, t, vm) => { work1(vm, a[0], a[1]); return zres(a[0] | a[1], vm); },
    "zb.xor": (a, t, vm) => { work1(vm, a[0], a[1]); return zres(a[0] ^ a[1], vm); },
    "zb.not": (a, t, vm) => zres(~a[0], vm),
    "zb.shl": (a, t, vm) => shlZ(a[0], a[1], vm),
    "zb.shr": a => shrZ(a[0], a[1]),
    "zb.count": (a, t, vm) => { vm.xwork += wordsOf(a[0]) >> 6; return popZ(a[0]); },
    "zb.len": a => bitsOf(a[0]),
    // ---- elementary functions, bit for bit the same as Java's StrictMath (fdlibm)
    "math.log": a => xLog(toR(a[0])),
    "math.exp": a => xExp(toR(a[0])),
    "math.sin": a => xSin(toR(a[0])),
    "math.cos": a => xCos(toR(a[0])),
    "math.tan": a => xTan(toR(a[0])),
    "math.atan": a => xAtan(toR(a[0])),
    "math.atan2": a => Math.atan2(toR(a[0]), toR(a[1])),
    // ---- sums of exact lists
    "l.sumz": (a, t, vm) => { let s = 0n; for (const x of a[0]) { work1(vm, s, x); s = zres(s + x, vm); } return s; },
    "l.sumq": (a, t, vm) => { let s = sefZ(0n); for (const x of a[0]) s = sefOf(s.n * x.d + x.n * s.d, s.d * x.d, vm); return s; },
    "v.make": a => new Tri(a[0], a[1], a[2]),
    "v.x": a => a[0].x, "v.y": a => a[0].y, "v.z": a => a[0].z,
    "v.add": a => new Tri(a[0].x + a[1].x, a[0].y + a[1].y, a[0].z + a[1].z),
    "v.sub": a => new Tri(a[0].x - a[1].x, a[0].y - a[1].y, a[0].z - a[1].z),
    "v.neg": a => new Tri(-a[0].x, -a[0].y, -a[0].z),
    "v.scale": a => new Tri(a[0].x * a[1], a[0].y * a[1], a[0].z * a[1]),
    "v.rscale": a => new Tri(a[0] * a[1].x, a[0] * a[1].y, a[0] * a[1].z),
    "v.div": a => new Tri(a[0].x / a[1], a[0].y / a[1], a[0].z / a[1]),
    "v.dot": a => a[0].x * a[1].x + a[0].y * a[1].y + a[0].z * a[1].z,
    "v.cross": a => { const p = a[0], q = a[1]; return new Tri(p.y * q.z - p.z * q.y, p.z * q.x - p.x * q.z, p.x * q.y - p.y * q.x); },
    "v.len": a => triLen(a[0]),
    "v.unit": a => { const v = a[0], l = triLen(v); if (!(l > 0) || l === Infinity) throw rt("ArgumentError", `a tri of length ${fmtDouble(l)} has no direction`); return new Tri(v.x / l, v.y / l, v.z / l); },
    "l.sumv": a => { let x = 0, y = 0, z = 0; for (const v of a[0]) { x += v.x; y += v.y; z += v.z; } return new Tri(x, y, z); },
    "r.make": a => zarOf(a[0]),
    "r.dek": a => zarDek(a[0]),
    "r.tal": a => {
      const r = a[0], lo = big(a[1]), hi = big(a[2]);
      if (hi < lo) throw rt("ArgumentError", `ati!(${a[1]}, ${a[2]}) needs the first to be no bigger than the second`);
      const n = hi - lo + 1n;
      if (n <= 4294967296n) {
        const m = Number(n), lim = Math.floor(4294967296 / m) * m;
        let x = zarNext(r); while (x >= lim) x = zarNext(r);
        return canon(lo + BigInt(x % m));
      }
      const lim = (18446744073709551616n / n) * n;
      for (;;) { const x = (BigInt(zarNext(r)) << 32n) | BigInt(zarNext(r)); if (x < lim) return canon(lo + x % n); }
    },
    "r.gau": a => { const u1 = 1 - zarDek(a[0]), u2 = zarDek(a[0]); return Math.sqrt(-2 * Math.log(u1)) * Math.cos(TWO_PI * u2); },
    "r.dir": a => { const z = 2 * zarDek(a[0]) - 1, ph = TWO_PI * zarDek(a[0]), q = Math.sqrt(Math.max(0, 1 - z * z)); return new Tri(q * Math.cos(ph), q * Math.sin(ph), z); },
    "g.sphere": (a, t, vm) => { if (!(a[1] >= 0)) throw rt("ArgumentError", `a sphere's size must be 0 or more, not ${fmtDouble(a[1])}`); drawItem(vm, '["s",' + triText(a[0], "a sphere") + "," + drawNum(a[1], "a sphere") + ',"' + colourOf(a[2]) + '"]'); },
    "g.box": (a, t, vm) => drawItem(vm, '["b",' + triText(a[0], "a box") + "," + triText(a[1], "a box") + ',"' + colourOf(a[2]) + '"]'),
    "g.line": (a, t, vm) => drawItem(vm, '["l",' + triText(a[0], "a line") + "," + triText(a[1], "a line") + ',"' + colourOf(a[2]) + '"]'),
    "g.point": (a, t, vm) => drawItem(vm, '["p",' + triText(a[0], "a point") + ',"' + colourOf(a[1]) + '"]'),
    "g.frame": (a, t, vm) => drawFrame(vm),
    "g.plot": (a, t, vm) => {
      if (!/^[A-Za-z0-9 _.,:;()+\-*\/=<>!?%#&@^~[\]{}|]{1,64}$/.test(a[0])) throw rt("ArgumentError", "a plot's name must be 1 to 64 letters, digits, spaces or marks (no quotes or backslashes)");
      if (vm.fs.length + vm.fp.length >= MAX_FRAME) throw rt("ArgumentError", `a frame can hold at most ${MAX_FRAME} shapes and plot points — show it with gor.kar() first`);
      const text = '["' + a[0] + '",' + drawNum(a[1], "a plot point") + "," + drawNum(a[2], "a plot point") + "]";
      vm.spend(text.length); vm.fp.push(text);
    }
  };
  const BUILTIN_LIST = Object.keys(BUILTINS);
  // what the exact-number, bit and elementary built-ins take and give
  const XSIG = {
    "z.of": [["I"], "Z"], "z.toi": [["Z"], "I"], "z.add": [["Z", "Z"], "Z"], "z.sub": [["Z", "Z"], "Z"], "z.mul": [["Z", "Z"], "Z"],
    "z.div": [["Z", "Z"], "Z"], "z.mod": [["Z", "Z"], "Z"], "z.neg": [["Z"], "Z"], "z.cmp": [["Z", "Z"], "I"], "z.pow": [["Z", "I"], "Z"],
    "z.gcd": [["Z", "Z"], "Z"], "z.isqrt": [["Z"], "Z"], "z.abs": [["Z"], "Z"], "z.tor": [["Z"], "R"], "z.ofr": [["n"], "Z"], "z.parse": [["T"], "Z"],
    "q.ofz": [["Z"], "Q"], "q.make": [["Z", "Z"], "Q"], "q.add": [["Q", "Q"], "Q"], "q.sub": [["Q", "Q"], "Q"], "q.mul": [["Q", "Q"], "Q"],
    "q.div": [["Q", "Q"], "Q"], "q.neg": [["Q"], "Q"], "q.cmp": [["Q", "Q"], "I"], "q.pow": [["Q", "I"], "Q"], "q.abs": [["Q"], "Q"],
    "q.floor": [["Q"], "Z"], "q.trunc": [["Q"], "Z"], "q.num": [["Q"], "Z"], "q.den": [["Q"], "Z"], "q.tor": [["Q"], "R"], "q.ofr": [["n"], "Q"],
    "q.parse": [["T"], "Q"],
    "b.and": [["I", "I"], "I"], "b.or": [["I", "I"], "I"], "b.xor": [["I", "I"], "I"], "b.not": [["I"], "I"], "b.shl": [["I", "I"], "I"],
    "b.shr": [["I", "I"], "I"], "b.count": [["I"], "I"], "b.len": [["I"], "I"],
    "zb.and": [["Z", "Z"], "Z"], "zb.or": [["Z", "Z"], "Z"], "zb.xor": [["Z", "Z"], "Z"], "zb.not": [["Z"], "Z"], "zb.shl": [["Z", "I"], "Z"],
    "zb.shr": [["Z", "I"], "Z"], "zb.count": [["Z"], "I"], "zb.len": [["Z"], "I"],
    "math.log": [["n"], "R"], "math.exp": [["n"], "R"], "math.sin": [["n"], "R"], "math.cos": [["n"], "R"], "math.tan": [["n"], "R"],
    "math.atan": [["n"], "R"], "math.atan2": [["n", "n"], "R"],
    "v.make": [["R", "R", "R"], "V"], "v.x": [["V"], "R"], "v.y": [["V"], "R"], "v.z": [["V"], "R"], "v.add": [["V", "V"], "V"],
    "v.sub": [["V", "V"], "V"], "v.neg": [["V"], "V"], "v.scale": [["V", "R"], "V"], "v.rscale": [["R", "V"], "V"], "v.div": [["V", "R"], "V"],
    "v.dot": [["V", "V"], "R"], "v.cross": [["V", "V"], "V"], "v.len": [["V"], "R"], "v.unit": [["V"], "V"],
    "r.make": [["I"], "G"], "r.dek": [["G"], "R"], "r.tal": [["G", "I", "I"], "I"], "r.gau": [["G"], "R"], "r.dir": [["G"], "V"],
    "g.sphere": [["V", "R", "T"], "N"], "g.box": [["V", "V", "T"], "N"], "g.line": [["V", "V", "T"], "N"], "g.point": [["V", "T"], "N"],
    "g.frame": [[], "N"], "g.plot": [["T", "R", "R"], "N"]
  };
  const BUILTIN_FNS = BUILTIN_LIST.map(n => BUILTINS[n]);
  const BUILTIN_ID = {};
  BUILTIN_LIST.forEach((n, i) => { BUILTIN_ID[n] = i; });


  // ===================================================================== the seed verifier
  // A seed may come from anywhere, so nothing in it is trusted. Before a seed runs, verify() checks
  // its whole structure and then follows every path through every function, tracking the kind of
  // value in each stack position and slot. A seed that could misuse a value, read outside its slots,
  // stack, constants or types, jump into the middle of an instruction, or run past its end is refused.
  // It gives back a fresh copy of the seed built only from what it checked.
  const OWN = (o, k) => (Object.prototype.hasOwnProperty.call(o, k) ? o[k] : undefined);
  const isWhole = x => typeof x === "number" && Number.isInteger(x);
  const NUMR = r => r === "I" || r === "R";
  const fits = (v, want) => v === want || (v === "I" && want === "R");
  const lub = (a, b) => (a === b ? a : NUMR(a) && NUMR(b) ? "R" : null);
  const verified = new WeakMap();

  function verify(raw) {
    if (raw && typeof raw === "object" && verified.has(raw)) return verified.get(raw);
    const fail = m => { throw new SeedError("this seed is broken: " + m); };
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new SeedError("this isn't an Indigent seed");
    if (OWN(raw, "magic") !== "indigent-seed") throw new SeedError("this isn't an Indigent seed");
    const ver = OWN(raw, "version");
    if (ver !== SEED_VERSION) throw new SeedError(`this seed is version ${String(ver).slice(0, 20)}; this VM runs version ${SEED_VERSION} — rebuild it from its source`);
    const types0 = OWN(raw, "types"), consts0 = OWN(raw, "consts"), fns0 = OWN(raw, "fns");
    if (!Array.isArray(types0) || !Array.isArray(consts0) || !Array.isArray(fns0)) fail("types, consts and fns must be lists");
    if (types0.length > LIMITS.types || consts0.length > LIMITS.consts || fns0.length > LIMITS.fns) fail("it is too big");
    const needs0 = OWN(raw, "needs");
    if (!Array.isArray(needs0) || needs0.length > 16) fail("needs must be a list of abilities");
    const needs = [];
    for (const a of needs0) {
      if (typeof a !== "string" || !ABILITIES.includes(a)) fail(`it needs ${typeof a === "string" ? "'" + a.slice(0, 40) + "'" : "something"}, which this VM doesn't know`);
      if (needs.includes(a)) fail(`it lists '${a}' twice`);
      needs.push(a);
    }
    if (!fns0.length) fail("it has no functions");

    // ---- types
    const nT = types0.length, isT = x => isWhole(x) && x >= 0 && x < nT;
    const types = types0.map((d, i) => {
      if (!d || typeof d !== "object" || Array.isArray(d)) fail(`type ${i} isn't a type`);
      const k = OWN(d, "k");
      if (k === "int" || k === "real" || k === "vec") {
        const u = OWN(d, "unit");
        if (u === undefined) return { k };
        if (typeof u !== "string" || u.length > 200) fail(`type ${i} has a bad unit`);
        return { k, unit: u };
      }
      if (k === "bool" || k === "text" || k === "nothing" || k === "zan" || k === "sef" || k === "rng") return { k };
      if (k === "list") { const e = OWN(d, "elem"); if (!isT(e)) fail(`type ${i} has a bad item type`); return { k, elem: e }; }
      if (k === "map") {
        const ky = OWN(d, "key"), v = OWN(d, "val");
        if (!isT(ky) || !isT(v)) fail(`type ${i} is a bad kor`);
        return { k, key: ky, val: v };
      }
      if (k === "fn") {
        const ps = OWN(d, "params"), r = OWN(d, "ret");
        if (!Array.isArray(ps) || ps.length > LIMITS.params || !ps.every(isT) || !isT(r)) fail(`type ${i} is a bad function type`);
        return { k, params: ps.slice(), ret: r };
      }
      if (k === "shape") {
        const name = OWN(d, "name"), fields = OWN(d, "fields");
        if (typeof name !== "string" || name.length > 200 || !Array.isArray(fields) || fields.length > 4096) fail(`type ${i} is a bad kel`);
        return { k, name, fields: fields.map(f => {
          if (!Array.isArray(f) || f.length !== 2 || typeof f[0] !== "string" || f[0].length > 200 || !isT(f[1])) fail(`type ${i} has a bad field`);
          return [f[0], f[1]];
        }) };
      }
      fail(`type ${i} has an unknown kind`);
    });
    // A kel may hold a list of itself (a tree), but no kel may hold itself directly, and no list
    // may be a list of itself: such values would be infinitely big.
    const acyclic = (kind, edges) => {
      const st = new Uint8Array(nT);
      for (let s0 = 0; s0 < nT; s0++) {
        const stack = [];
        const enter = i => {
          if (st[i] === 2) return;
          if (st[i] === 1) fail(`type ${i} contains itself`);
          st[i] = 1;
          stack.push([i, types[i].k === kind ? edges(types[i]) : [], 0]);
        };
        enter(s0);
        while (stack.length) {
          const top = stack[stack.length - 1];
          if (top[2] < top[1].length) enter(top[1][top[2]++]);
          else { st[top[0]] = 2; stack.pop(); }
        }
      }
    };
    // the types a list, kor or function type is made of (a kel is named, so it stops the chain)
    const inside = d => (d.k === "list" ? [d.elem] : d.k === "map" ? [d.key, d.val] : d.k === "fn" ? [...d.params, d.ret] : []);
    acyclic("shape", d => d.fields.map(f => f[1]));
    for (const kind of ["list", "map", "fn"]) acyclic(kind, inside);
    // A list, kor or function type may not contain itself except through a kel, may nest at most 64
    // deep, and its written form is capped, so checking it can never take more than a little time.
    const ld = new Int32Array(nT), rl = new Float64Array(nT), seen = new Uint8Array(nT);
    for (let s0 = 0; s0 < nT; s0++) {
      if (seen[s0]) continue;
      const stack = [[s0, 0]];
      seen[s0] = 1;
      while (stack.length) {
        const top = stack[stack.length - 1], i = top[0], kids = inside(types[i]);
        if (top[1] < kids.length) {
          const j = kids[top[1]++];
          if (seen[j] === 1) fail(`type ${j} contains itself`);
          if (!seen[j]) { seen[j] = 1; stack.push([j, 0]); }
          continue;
        }
        stack.pop();
        seen[i] = 2;
        let d = 0, n = types[i].k === "shape" ? 2 + String(i).length : 1;
        if (kids.length) { n = 3 + kids.length; for (const j of kids) { d = Math.max(d, ld[j]); n += rl[j]; } d += 1; }
        ld[i] = d; rl[i] = n;
        if (d > 64) fail(`type ${i} is nested too deeply`);
        if (n > 16384) fail(`type ${i} is too big`);
      }
    }
    types.forEach((d, i) => {
      const inner = d.k === "list" ? [d.elem] : d.k === "map" ? [d.key, d.val] : d.k === "fn" ? d.params : d.k === "shape" ? d.fields.map(f => f[1]) : [];
      if (inner.some(j => types[j].k === "nothing")) fail(`type ${i} holds nothing`);
      if (d.k === "map" && !["int", "bool", "text", "zan"].includes(types[d.key].k)) fail(`type ${i} is a kor whose keys aren't tal, vis, ser or zan`);
    });

    const REP = new Array(nT);
    const rep = i => {
      if (REP[i]) return REP[i];
      const d = types[i];
      return (REP[i] = d.k === "list" ? "L(" + rep(d.elem) + ")" : d.k === "map" ? "K(" + rep(d.key) + "|" + rep(d.val) + ")"
        : d.k === "fn" ? "F(" + d.params.map(rep).join(",") + ">" + rep(d.ret) + ")"
        : d.k === "shape" ? "S" + i : { int: "I", real: "R", bool: "B", text: "T", nothing: "N", zan: "Z", sef: "Q", vec: "V", rng: "G" }[d.k]);
    };
    for (let i = 0; i < nT; i++) rep(i);
    const isList = r => r.startsWith("L(");
    const elemOf = r => r.slice(2, -1);
    // splits r's inside at the given marks, skipping anything in brackets
    const splitTop = (r, marks) => {
      const out = [];
      let depth = 0, from = 2;
      for (let i = 2; i < r.length - 1; i++) {
        const ch = r[i];
        if (ch === "(") depth++;
        else if (ch === ")") depth--;
        else if (depth === 0 && marks.includes(ch)) { out.push(r.slice(from, i)); from = i + 1; }
      }
      out.push(r.slice(from, r.length - 1));
      return out;
    };
    const isMap = r => r.startsWith("K(");
    const korOf = r => splitTop(r, "|");
    const isFn = r => r.startsWith("F(");
    const fnOf = r => { const p = splitTop(r, ",>"), ret = p.pop(); return { params: p.length === 1 && p[0] === "" ? [] : p, ret }; };
    const holdsFn = r => r.includes("F(");

    // ---- constants
    // a tal too big for an instruction is written {"tal":"digits"}
    const CR = [];
    const consts = consts0.map((c, i) => {
      if (typeof c === "number" && Number.isFinite(c)) { CR.push("R"); return c; }
      if (typeof c === "string") { CR.push("T"); return c; }
      if (typeof c === "boolean") { CR.push("B"); return c; }
      // a zan is written {"zan":"digits"}, a sef {"sef":"n/d"}
      if (c && typeof c === "object" && !Array.isArray(c) && Object.keys(c).length === 1 && typeof OWN(c, "zan") === "string") {
        const ds = OWN(c, "zan");
        if (ds.length <= 400000 && /^-?(0|[1-9][0-9]*)$/.test(ds)) { const z = BigInt(ds); if (bitsOf(z) <= MAX_ZBITS) { CR.push("Z"); return z; } }
      }
      if (c && typeof c === "object" && !Array.isArray(c) && Object.keys(c).length === 1 && typeof OWN(c, "sef") === "string") {
        const ds = OWN(c, "sef"), m = ds.length <= 400000 ? /^(-?(?:0|[1-9][0-9]*))\/([1-9][0-9]*)$/.exec(ds) : null;
        if (m) {
          let n = BigInt(m[1]), d = BigInt(m[2]);
          const g = gcdB(n, d); if (g !== 1n) { n /= g; d /= g; }
          if (bitsOf(n) <= MAX_ZBITS && bitsOf(d) <= MAX_ZBITS) { CR.push("Q"); return new Sef(n, d); }
        }
      }
      if (c && typeof c === "object" && !Array.isArray(c) && Object.keys(c).length === 1) {
        const ds = OWN(c, "tal");
        if (typeof ds === "string" && /^-?(0|[1-9][0-9]{0,18})$/.test(ds)) {
          const b = BigInt(ds);
          if (b >= I_MIN && b <= I_MAX) { CR.push("I"); return canon(b); }
        }
      }
      fail(`constant ${i} isn't a number, text, tal, zan, sef or ya/nai`);
    });

    // ---- functions
    let total = 0;
    const fns = fns0.map((f, fi) => {
      if (!f || typeof f !== "object" || Array.isArray(f)) fail(`function ${fi} isn't a function`);
      const g = k => OWN(f, k);
      const name = g("name"), short = g("short"), kind = g("kind"), params = g("params"), slots = g("slots");
      const code = g("code"), lines = g("lines"), names = g("names"), ptypes = g("ptypes"), ret = g("ret");
      if (typeof name !== "string" || typeof short !== "string" || name.length > 400 || short.length > 400) fail(`function ${fi} has a bad name`);
      if (!["main", "fn", "method", "init"].includes(kind)) fail(`function ${fi} has an unknown kind`);
      if (!isWhole(params) || params < 0 || params > LIMITS.params) fail(`function ${fi} has a bad parameter count`);
      if (!isWhole(slots) || slots < params || slots > LIMITS.slots) fail(`function ${fi} has a bad slot count`);
      if (!Array.isArray(code) || !code.length || code.length > LIMITS.code) fail(`function ${fi} has bad code`);
      if (!Array.isArray(lines) || lines.length !== code.length) fail(`function ${fi} has bad line numbers`);
      if (!Array.isArray(names) || names.length !== slots || names.some(n => typeof n !== "string" || n.length > 400)) fail(`function ${fi} has bad slot names`);
      if (!Array.isArray(ptypes) || ptypes.length !== params || !ptypes.every(isT)) fail(`function ${fi} has bad parameter types`);
      if (!isT(ret)) fail(`function ${fi} has a bad result type`);
      if (ptypes.some(t => types[t].k === "nothing")) fail(`function ${fi} takes nothing as a value`);
      if (!code.every(x => isWhole(x) && x >= -2147483648 && x <= 2147483647)) fail(`function ${fi} has code that isn't whole numbers`);
      if (!lines.every(x => isWhole(x) && x >= 0 && x <= 2147483647)) fail(`function ${fi} has bad line numbers`);
      total += code.length;
      if (total > LIMITS.totalCode) fail("it has too much code");
      return { name, short, kind, params, slots, code: code.slice(), lines: lines.slice(), names: names.slice(), ptypes: ptypes.slice(), ret };
    });
    if (fns[0].kind !== "main" || fns[0].params !== 0 || types[fns[0].ret].k !== "nothing") fail("function 0 must be the top level");

    const BSIG = BUILTIN_LIST;
    fns.forEach((f, fi) => {
      const code = f.code, n = code.length, where = pc => `in ${f.name.slice(0, 60)}, at ${pc}: `;
      const start = new Uint8Array(n);
      for (let pc = 0; pc < n;) {
        const op = code[pc];
        if (op < 0 || op >= ARITY.length) fail(where(pc) + `unknown instruction ${op}`);
        if (pc + ARITY[op] > n - 1) fail(where(pc) + "an instruction is cut off");
        start[pc] = 1;
        pc += 1 + ARITY[op];
      }
      const R = rep, retR = rep(f.ret);
      const states = new Array(n);
      const work = [];
      const enter = (pc, st, from) => {
        if (pc < 0 || pc >= n || !start[pc]) fail(where(from) + `a jump to ${pc} doesn't land on an instruction`);
        const old = states[pc];
        if (!old) { states[pc] = { s: st.s.slice(), l: st.l.slice() }; work.push(pc); return; }
        if (old.s.length !== st.s.length) fail(where(pc) + "paths arrive with different stack heights");
        let changed = false;
        for (let i = 0; i < old.s.length; i++) {
          const m = lub(old.s[i], st.s[i]);
          if (m === null) fail(where(pc) + "paths arrive with different kinds of values on the stack");
          if (m !== old.s[i]) { old.s[i] = m; changed = true; }
        }
        for (let i = 0; i < old.l.length; i++) {
          if (old.l[i] === null) continue;
          const m = st.l[i] === null ? null : lub(old.l[i], st.l[i]);
          if (m !== old.l[i]) { old.l[i] = m; changed = true; }
        }
        if (changed) work.push(pc);
      };
      const first = { s: [], l: new Array(f.slots).fill(null) };
      f.ptypes.forEach((t, i) => { first.l[i] = R(t); });
      enter(0, first, 0);
      while (work.length) {
        const pc = work.pop();
        const st = { s: states[pc].s.slice(), l: states[pc].l.slice() };
        const op = code[pc], a = code[pc + 1], b = code[pc + 2], c = code[pc + 3];
        const bad = m => fail(where(pc) + m);
        const pop = () => { if (!st.s.length) bad("the stack runs empty"); return st.s.pop(); };
        const want = w => { const v = pop(); if (!fits(v, w)) bad(`expected ${w} but the stack has ${v}`); return v; };
        const num = () => { const v = pop(); if (!NUMR(v)) bad(`expected a number but the stack has ${v}`); return v; };
        const push = v => { st.s.push(v); if (st.s.length > LIMITS.stack) bad("the stack grows too deep"); };
        const typ = x => { if (!isT(x)) bad(`type ${x} doesn't exist`); return x; };
        const slot = x => { if (!isWhole(x) || x < 0 || x >= f.slots) bad(`slot ${x} doesn't exist`); return x; };
        const shape = v => { if (v[0] !== "S") bad(`expected a kel but the stack has ${v}`); return types[+v.slice(1)]; };
        let next = pc + 1 + ARITY[op], falls = true;
        switch (op) {
          case HALT: falls = false; break;
          case CONST: if (!isWhole(a) || a < 0 || a >= consts.length) bad(`constant ${a} doesn't exist`); push(CR[a]); break;
          case INT: push("I"); break;
          case POP: pop(); break;
          case DUP: { const v = pop(); push(v); push(v); break; }
          case DUP2: { const y = pop(), x = pop(); push(x); push(y); push(x); push(y); break; }
          case LOAD: { const v = st.l[slot(a)]; if (v === null) bad(`slot ${a} may be read before it is given a value`); push(v); break; }
          case STORE: st.l[slot(a)] = pop(); break;
          case GETF: { const d = shape(pop()); if (!isWhole(a) || a < 0 || a >= d.fields.length) bad(`field ${a} doesn't exist`); push(R(d.fields[a][1])); break; }
          case SETF: { const v = pop(), d = shape(pop()); if (!isWhole(a) || a < 0 || a >= d.fields.length) bad(`field ${a} doesn't exist`); if (!fits(v, R(d.fields[a][1]))) bad("a field gets the wrong kind of value"); break; }
          case GETI: { want("I"); const o = pop(); if (o === "T") push("T"); else if (isList(o)) push(elemOf(o)); else bad(`can't index ${o}`); break; }
          case SETI: { const v = pop(); want("I"); const o = pop(); if (!isList(o) || !fits(v, elemOf(o))) bad("a list item gets the wrong kind of value"); break; }
          case LEN: { const o = pop(); if (o !== "T" && !isList(o) && !isMap(o)) bad(`${o} has no size`); push("I"); break; }
          case SLICE: { want("I"); want("I"); const o = pop(); typ(b); if (o !== "T" && !(isList(o) && R(b) === o)) bad("a slice's type doesn't match its value"); push(o); break; }
          case ADDI: case SUBI: case MULI: case DIVI: case MODI: want("I"); want("I"); push("I"); break;
          case NEGI: want("I"); push("I"); break;
          case ADDR: case SUBR: case MULR: case DIVR: case MODR: num(); num(); push("R"); break;
          case NEGR: num(); push("R"); break;
          case CONCAT: want("T"); want("T"); push("T"); break;
          case LT: case LE: case GT: case GE: { const y = pop(), x = pop(); if (!((NUMR(x) && NUMR(y)) || (x === "T" && y === "T"))) bad(`can't order ${x} and ${y}`); push("B"); break; }
          case EQ: case NE: { const y = pop(), x = pop(); if (!((NUMR(x) && NUMR(y)) || (x === y && (x === "T" || x === "B")))) bad(`can't compare ${x} and ${y}`); push("B"); break; }
          case EQD: case NED: { const r = R(typ(a)); if (r === "N") bad("can't compare nothing"); if (holdsFn(r)) bad("functions can't be compared"); want(r); want(r); push("B"); break; }
          case NOT: want("B"); push("B"); break;
          case JMP: enter(a, st, pc); falls = false; break;
          case JF: case JT: want("B"); enter(a, st, pc); break;
          case JFK: case JTK: { const v = pop(); if (v !== "B") bad("expected ya or nai"); st.s.push("B"); enter(a, st, pc); st.s.pop(); break; }
          case CALL: {
            if (!isWhole(a) || a < 0 || a >= fns.length) bad(`function ${a} doesn't exist`);
            const g = fns[a];
            if (b !== g.params) bad(`${g.name.slice(0, 60)} takes ${g.params} values, not ${b}`);
            for (let i = g.params - 1; i >= 0; i--) want(R(g.ptypes[i]));
            if (R(g.ret) !== "N") push(R(g.ret));
            break;
          }
          case RET: if (retR !== "N") bad("this function must give back a value"); falls = false; break;
          case RETV: if (retR === "N") bad("this function gives back nothing"); want(retR); falls = false; break;
          case CALLB: {
            if (!isWhole(a) || a < 0 || a >= BSIG.length) bad(`built-in ${a} doesn't exist`);
            const nm = BSIG[a], k = b, et = c;
            if (et !== -1) typ(et);
            if (nm === "io.input" && !needs.includes("input")) bad("it reads input but doesn't list input in needs");
            if (nm.startsWith("g.") && !needs.includes("draw")) bad("it draws but doesn't list draw in needs");
            const need = { "io.input": 0, "math.pow": 2, "math.maxi": 2, "math.mini": 2, "math.maxr": 2, "math.minr": 2, "s.has": 2, "s.starts": 2, "s.ends": 2,
              "s.find": 2, "s.replace": 3, "s.repeat": 2, "s.split": 2, "l.has": 2, "l.find": 2, "l.join": 2, "l.add": 2, "l.insert": 3, "l.remove": 2 }[nm] ??
              (XSIG[nm] ? XSIG[nm][0].length : undefined);
            if (k !== (need === undefined ? 1 : need)) bad(`${nm} takes ${need === undefined ? 1 : need} values, not ${k}`);
            if (nm.startsWith("l.")) {
              const args = []; for (let i = 0; i < k; i++) args.unshift(pop());
              const L = args[0];
              if (!isList(L)) bad(`${nm} needs a list`);
              const e = elemOf(L);
              if (et === -1 || R(et) !== e) bad(`${nm} is told the wrong item type`);
              if ((nm === "l.has" || nm === "l.find") && holdsFn(e)) bad("functions can't be compared");
              const res = {
                "l.has": () => { if (!fits(args[1], e)) bad("wrong kind of item"); return "B"; },
                "l.find": () => { if (!fits(args[1], e)) bad("wrong kind of item"); return "I"; },
                "l.join": () => { if (args[1] !== "T") bad("join needs text"); return "T"; },
                "l.add": () => { if (!fits(args[1], e)) bad("wrong kind of item"); return null; },
                "l.insert": () => { if (args[1] !== "I" || !fits(args[2], e)) bad("wrong kind of item"); return null; },
                "l.remove": () => { if (args[1] !== "I") bad("a position must be tal"); return null; },
                "l.pop": () => e, "l.clear": () => null, "l.reversed": () => L,
                "l.sorted": () => { if (!(NUMR(e) || e === "T" || e === "Z" || e === "Q")) bad("only numbers and text can be sorted"); return L; },
                "l.sumi": () => { if (e !== "I") bad("sumi needs tal items"); return "I"; },
                "l.sumr": () => { if (!NUMR(e)) bad("sum needs numbers"); return "R"; },
                "l.sumz": () => { if (e !== "Z") bad("sumz needs zan items"); return "Z"; },
                "l.sumq": () => { if (e !== "Q") bad("sumq needs sef items"); return "Q"; },
                "l.sumv": () => { if (e !== "V") bad("sumv needs tri items"); return "V"; },
                "l.min": () => { if (!(NUMR(e) || e === "Z" || e === "Q")) bad("min needs numbers"); return e; },
                "l.max": () => { if (!(NUMR(e) || e === "Z" || e === "Q")) bad("max needs numbers"); return e; }
              }[nm]();
              if (res) push(res);
            } else {
              const sig = {
                "io.input": [[], "T"], "math.sqrt": [["n"], "R"], "math.floor": [["n"], "R"], "math.ceil": [["n"], "R"], "math.round": [["n"], "R"],
                "math.pow": [["n", "n"], "R"], "math.absi": [["I"], "I"], "math.absr": [["n"], "R"], "math.maxi": [["I", "I"], "I"], "math.mini": [["I", "I"], "I"],
                "math.maxr": [["n", "n"], "R"], "math.minr": [["n", "n"], "R"], "s.upper": [["T"], "T"], "s.lower": [["T"], "T"], "s.trim": [["T"], "T"],
                "s.has": [["T", "T"], "B"], "s.starts": [["T", "T"], "B"], "s.ends": [["T", "T"], "B"], "s.find": [["T", "T"], "I"],
                "s.replace": [["T", "T", "T"], "T"], "s.repeat": [["T", "I"], "T"], "s.split": [["T", "T"], "L(T)"], ...XSIG
              }[nm];
              for (let i = sig[0].length - 1; i >= 0; i--) { if (sig[0][i] === "n") num(); else want(sig[0][i]); }
              if (sig[1] !== "N") push(sig[1]);
            }
            break;
          }
          case STR: case STRN: { const r = R(typ(a)); if (r === "N") bad("can't show nothing"); want(r); push("T"); break; }
          case LIST: { const r = R(typ(b)); if (!isList(r)) bad("LIST needs a list type"); if (!isWhole(a) || a < 0 || a > st.s.length) bad("LIST takes more items than the stack has"); for (let i = 0; i < a; i++) want(elemOf(r)); push(r); break; }
          case MAKE: { const d = types[typ(a)]; if (d.k !== "shape" || b !== d.fields.length) bad("MAKE needs a kel and its field count"); for (let i = d.fields.length - 1; i >= 0; i--) want(R(d.fields[i][1])); push(R(a)); break; }
          case COPY: { const r = R(typ(a)), v = pop(); if (!fits(v, r)) bad("COPY is told the wrong type"); push(v); break; }
          case SETALL: { const v = pop(), o = pop(); if (v[0] !== "S" || v !== o) bad("SETALL needs two of the same kel"); break; }
          case FILL: { const r = R(typ(a)); if (r === "N") bad("can't fill with nothing"); want(r); want("I"); push("L(" + r + ")"); break; }
          case SAY: case WRITE: if (!needs.includes("output")) bad("it writes output but doesn't list output in needs"); want("T"); break;
          case TOINT: num(); push("I"); break;
          case TOREAL: case WIDEN: want("I"); push("R"); break;
          case PARSEI: want("T"); push("I"); break;
          case PARSER: want("T"); push("R"); break;
          case FAIL: if (!isWhole(a) || a < 0 || a >= consts.length || CR[a] !== "T") bad("FAIL needs a kind written as text"); want("T"); falls = false; break;
          case STEPCHK: want("I"); break;
          case RANGETEST: for (const x of [a, b, c]) { const v = st.l[slot(x)]; if (v !== "I") bad(`slot ${x} must hold a tal here`); } push("B"); break;
          case KNEW: {
            const r = R(typ(b));
            if (!isMap(r)) bad("KNEW needs a kor type");
            if (!isWhole(a) || a < 0 || 2 * a > st.s.length) bad("KNEW takes more items than the stack has");
            const [kr, vr] = korOf(r);
            for (let i = 0; i < a; i++) { want(vr); want(kr); }
            push(r); break;
          }
          case KGET: case KHAS: case KDEL: {
            const k = pop(), m = pop();
            if (!isMap(m)) bad(`expected a kor but the stack has ${m}`);
            const [kr, vr] = korOf(m);
            if (!fits(k, kr)) bad("a kor gets the wrong kind of key");
            if (op === KGET) push(vr); else if (op === KHAS) push("B");
            break;
          }
          case KSET: case KGETOR: {
            const v = pop(), k = pop(), m = pop();
            if (!isMap(m)) bad(`expected a kor but the stack has ${m}`);
            const [kr, vr] = korOf(m);
            if (!fits(k, kr) || !fits(v, vr)) bad("a kor gets the wrong kind of key or value");
            if (op === KGETOR) push(vr);
            break;
          }
          case KKEYS: case KVALS: {
            const m = pop();
            if (!isMap(m)) bad(`expected a kor but the stack has ${m}`);
            const [kr, vr] = korOf(m), r = R(typ(a));
            if (r !== "L(" + (op === KKEYS ? kr : vr) + ")") bad(`${op === KKEYS ? "KKEYS" : "KVALS"} is told the wrong list type`);
            push(r); break;
          }
          case KCLEAR: { const m = pop(); if (!isMap(m)) bad(`expected a kor but the stack has ${m}`); break; }
          case CLOS: {
            if (!isWhole(a) || a < 1 || a >= fns.length || fns[a].kind !== "fn") bad(`function ${a} can't be used as a value`);
            const g = fns[a];
            if (!isWhole(b) || b < 0 || b > g.params) bad("CLOS keeps more values than the function takes");
            for (let i = b - 1; i >= 0; i--) want(R(g.ptypes[i]));
            push("F(" + g.ptypes.slice(b).map(R).join(",") + ">" + R(g.ret) + ")");
            break;
          }
          case CALLV: {
            if (!isWhole(a) || a < 0 || a > LIMITS.params || a + 1 > st.s.length) bad("CALLV takes more values than the stack has");
            const fr = st.s[st.s.length - 1 - a];
            if (!isFn(fr)) bad(`expected a function but the stack has ${fr}`);
            const sig = fnOf(fr);
            if (sig.params.length !== a) bad(`this function takes ${sig.params.length} values, not ${a}`);
            for (let i = a - 1; i >= 0; i--) want(sig.params[i]);
            pop();
            if (sig.ret !== "N") push(sig.ret);
            break;
          }
          default: bad(`unknown instruction ${op}`);
        }
        if (falls) { if (next >= n) bad("the code can run past its end"); enter(next, st, pc); }
      }
    });
    const seed = { magic: "indigent-seed", version: SEED_VERSION, needs, types, consts, ckinds: CR, fns };
    verified.set(raw, seed); verified.set(seed, seed);
    return seed;
  }

  // ===================================================================== the Indigent VM
  // A stack machine. Each call gets a frame with its own slots; the VM keeps its own call
  // stack, so deep recursion is limited by MAX_DEPTH rather than by the host.
  class VM {
    constructor(seed, out, input) {
      this.input = input || "";
      seed = verify(seed);
      this.types = seed.types; this.consts = seed.consts; this.fns = seed.fns;
      this.out = out; this.steps = 0; this.alloc = 0; this.xwork = 0;
      this.draw = null; this.fs = []; this.fp = [];
      this.jit = true;
    }
    // counts what a run creates in bulk, so one program can't take all the host's memory
    spend(n) { if ((this.alloc += n) > MAX_ALLOC) throw rt("OutOfMemoryError", "this program has made more than 536870912 characters and items — it ran out of memory"); }

    run(maxSteps) {
      const fns = this.fns, consts = this.consts, types = this.types, out = this.out;
      const limit = maxSteps || Infinity;
      const stack = [];
      let sp = 0, sv;   // the stack is stack[0 ..< sp]; sv carries a value into it
      const take = n => { sp -= n; return stack.slice(sp, sp + n); };
      const frames = [];
      let fn = fns[0], code = fn.code, locals = new Array(fn.slots), pc = 0, at = 0, steps = 0;
      let frame = { fn, locals, pc: 0, callLine: 0 };
      frames.push(frame);
      const bad = (kind, msg) => { throw rt(kind, msg); };
      const useJit = this.jit, js = { stack, sp: 0, steps: 0, pc: 0, locals: null, limit, bad, at: 0, go: 0, fns, frames, frame: null, inner: null, sub: null };
      try {
        for (;;) {
          // the fast path runs this function from here until it reaches a call, a return or the end
          if (useJit && fn.jit !== null) {
            let jf = fn.jit;
            if (jf === undefined) jf = fn.jit = jitCompile(fn, fns);
            if (jf && jf.rix[pc] >= 0) {
              js.sp = sp; js.steps = steps; js.pc = pc; js.locals = locals; js.frame = frame;
              try { do jf.parts[jf.rix[js.pc]](js, this); while (js.go === 1 && jf.rix[js.pc] >= 0); }
              catch (e) {
                at = js.at; steps = js.steps; sp = js.sp;
                // an error inside a leaf function the fast path called: report it from there
                if (js.inner) { fn = js.inner.fn; code = fn.code; frame = js.inner.frame; at = js.inner.at; js.inner = null; }
                throw e;
              }
              sp = js.sp; steps = js.steps; pc = js.pc;
            }
          }
          at = pc;
          if (++steps > limit) bad("StepLimit", `stopped after ${limit.toLocaleString("en")} steps`);
          switch (code[pc]) {
            case HALT: return;
            case CONST: { sv = consts[code[pc + 1]]; stack[sp++] = sv; } pc += 2; break;
            case INT: { sv = code[pc + 1]; stack[sp++] = sv; } pc += 2; break;
            case POP: stack[--sp]; pc += 1; break;
            case DUP: { sv = stack[sp - 1]; stack[sp++] = sv; } pc += 1; break;
            case DUP2: { const n = sp; { sv = stack[n - 2]; stack[sp++] = sv; sv = stack[n - 1]; stack[sp++] = sv; } pc += 1; break; }
            case LOAD: { sv = locals[code[pc + 1]]; stack[sp++] = sv; } pc += 2; break;
            case STORE: locals[code[pc + 1]] = stack[--sp]; pc += 2; break;
            case GETF: { sv = stack[--sp][code[pc + 1]]; stack[sp++] = sv; } pc += 2; break;
            case SETF: { const v = stack[--sp]; stack[--sp][code[pc + 1]] = v; pc += 2; break; }
            case GETI: {
              const i0 = stack[--sp], o = stack[--sp], s0 = small(i0), i = s0 < 0 ? s0 + o.length : s0;
              if (i < 0 || i >= o.length) bad("IndexError", `index ${i0} is outside the ${what(o)} (size ${o.length})`);
              { sv = o[i]; stack[sp++] = sv; } pc += 1; break;
            }
            case SETI: {
              const v = stack[--sp], i0 = stack[--sp], o = stack[--sp], s0 = small(i0), i = s0 < 0 ? s0 + o.length : s0;
              if (i < 0 || i >= o.length) bad("IndexError", `index ${i0} is outside the list (size ${o.length})`);
              o[i] = v; pc += 1; break;
            }
            case LEN: { const o = stack[--sp]; { sv = o instanceof Map ? o.size : o.length; stack[sp++] = sv; } pc += 1; break; }
            case SLICE: {
              const b0 = stack[--sp], a0 = stack[--sp], o = stack[--sp];
              const A = big(a0), E = big(b0) + (code[pc + 1] ? 1n : 0n);
              if (A < 0n || E > BigInt(o.length) || A > E) bad("IndexError", `slice ${A}..<${E} is outside the ${what(o)} (size ${o.length})`);
              const a = Number(A), end = Number(E);
              this.spend(end - a);
              let r = o.slice(a, end);
              const d = types[code[pc + 2]];
              if (d.k === "list" && needsCopy(types, d.elem)) r = r.map(x => copyV(types, d.elem, x));
              { sv = r; stack[sp++] = sv; } pc += 3; break;
            }
            case ADDI: { const b = stack[--sp]; { sv = addI(stack[--sp], b); stack[sp++] = sv; } pc += 1; break; }
            case SUBI: { const b = stack[--sp]; { sv = subI(stack[--sp], b); stack[sp++] = sv; } pc += 1; break; }
            case MULI: { const b = stack[--sp]; { sv = mulI(stack[--sp], b); stack[sp++] = sv; } pc += 1; break; }
            case DIVI: {
              const b = stack[--sp], a = stack[--sp];
              if (b === 0) bad("DivideByZeroError", "division by zero");
              if (typeof a === "number" && typeof b === "number" && a <= 2147483647 && a >= -2147483647 && b <= 2147483647 && b >= -2147483647) { sv = Math.trunc(a / b) + 0; stack[sp++] = sv; }
              else { sv = chk64(big(a) / big(b)); stack[sp++] = sv; }
              pc += 1; break;
            }
            case MODI: {
              const b = stack[--sp], a = stack[--sp];
              if (b === 0) bad("DivideByZeroError", "division by zero");
              { sv = typeof a === "number" && typeof b === "number" ? (a % b) + 0 : canon(big(a) % big(b)); stack[sp++] = sv; } pc += 1; break;
            }
            case NEGI: { sv = subI(0, stack[--sp]); stack[sp++] = sv; } pc += 1; break;
            case ADDR: { const b = toR(stack[--sp]); { sv = toR(stack[--sp]) + b; stack[sp++] = sv; } pc += 1; break; }
            case SUBR: { const b = toR(stack[--sp]); { sv = toR(stack[--sp]) - b; stack[sp++] = sv; } pc += 1; break; }
            case MULR: { const b = toR(stack[--sp]); { sv = toR(stack[--sp]) * b; stack[sp++] = sv; } pc += 1; break; }
            case DIVR: { const b = toR(stack[--sp]); { sv = toR(stack[--sp]) / b; stack[sp++] = sv; } pc += 1; break; }
            case MODR: { const b = toR(stack[--sp]); { sv = toR(stack[--sp]) % b; stack[sp++] = sv; } pc += 1; break; }
            case NEGR: { sv = -toR(stack[--sp]); stack[sp++] = sv; } pc += 1; break;
            case CONCAT: {
              const b = stack[--sp], a = stack[--sp], n = a.length + b.length;
              if (n > MAX_TEXT) throw tooLong();
              if (n > 64) this.spend(n);
              { sv = a + b; stack[sp++] = sv; } pc += 1; break;
            }
            case LT: { const b = stack[--sp]; { sv = stack[--sp] < b; stack[sp++] = sv; } pc += 1; break; }
            case LE: { const b = stack[--sp]; { sv = stack[--sp] <= b; stack[sp++] = sv; } pc += 1; break; }
            case GT: { const b = stack[--sp]; { sv = stack[--sp] > b; stack[sp++] = sv; } pc += 1; break; }
            case GE: { const b = stack[--sp]; { sv = stack[--sp] >= b; stack[sp++] = sv; } pc += 1; break; }
            // numbers compare exactly, a tal with a dek included
            case EQ: { const b = stack[--sp]; { sv = stack[--sp] == b; stack[sp++] = sv; } pc += 1; break; }
            case NE: { const b = stack[--sp]; { sv = stack[--sp] != b; stack[sp++] = sv; } pc += 1; break; }
            case EQD: { const b = stack[--sp]; { sv = eqV(types, code[pc + 1], stack[--sp], b); stack[sp++] = sv; } pc += 2; break; }
            case NED: { const b = stack[--sp]; { sv = !eqV(types, code[pc + 1], stack[--sp], b); stack[sp++] = sv; } pc += 2; break; }
            case NOT: { sv = !stack[--sp]; stack[sp++] = sv; } pc += 1; break;
            case JMP: pc = code[pc + 1]; break;
            case JF: pc = stack[--sp] ? pc + 2 : code[pc + 1]; break;
            case JT: pc = stack[--sp] ? code[pc + 1] : pc + 2; break;
            case JFK: if (stack[sp - 1]) { stack[--sp]; pc += 2; } else pc = code[pc + 1]; break;
            case JTK: if (stack[sp - 1]) pc = code[pc + 1]; else { stack[--sp]; pc += 2; } break;
            case CALL: {
              const callee = fns[code[pc + 1]], n = code[pc + 2];
              if (frames.length > MAX_DEPTH) bad("StackOverflowError", `calls went too deep in '${callee.short}' — is a stopping case missing?`);
              const nl = new Array(callee.slots);
              for (let i = n - 1; i >= 0; i--) nl[i] = stack[--sp];
              frame.pc = pc + 3;
              frame = { fn: callee, locals: nl, pc: 0, callLine: fn.lines[at] };
              frames.push(frame);
              fn = callee; code = fn.code; locals = nl; pc = 0;
              break;
            }
            case RET: case RETV: {
              const v = code[pc] === RETV ? stack[--sp] : undefined;
              const isV = code[pc] === RETV;
              frames.pop();
              if (!frames.length) return;
              frame = frames[frames.length - 1];
              fn = frame.fn; code = fn.code; locals = frame.locals; pc = frame.pc;
              if (isV) { sv = v; stack[sp++] = sv; }
              break;
            }
            case CALLB: {
              const n = code[pc + 2];
              const args = n ? take(n) : [];
              const r = BUILTIN_FNS[code[pc + 1]](args, code[pc + 3], this);
              if (r !== undefined) { sv = r; stack[sp++] = sv; }
              // big exact numbers cost steps in proportion to their size
              if (this.xwork) { steps += this.xwork; this.xwork = 0; if (steps > limit) bad("StepLimit", `stopped after ${limit.toLocaleString("en")} steps`); }
              pc += 4; break;
            }
            case STR: case STRN: {
              fmtWork = 0;
              const t = fmtV(types, code[pc + 1], stack[--sp], code[pc] === STRN);
              if (t.length > 64) this.spend(t.length);
              if (fmtWork) { steps += fmtWork; fmtWork = 0; if (steps > limit) bad("StepLimit", `stopped after ${limit.toLocaleString("en")} steps`); }
              { sv = t; stack[sp++] = sv; } pc += 2; break;
            }
            case LIST: case MAKE: {
              const n = code[pc] === LIST ? code[pc + 1] : code[pc + 2];
              { sv = n ? take(n) : []; stack[sp++] = sv; }
              pc += 3; break;
            }
            case COPY: { sv = copyV(types, code[pc + 1], stack[--sp]); stack[sp++] = sv; } pc += 2; break;
            case SETALL: { const v = stack[--sp], o = stack[--sp]; for (let i = 0; i < v.length; i++) o[i] = v[i]; pc += 1; break; }
            case FILL: {
              const v = stack[--sp], n0 = stack[--sp], n = small(n0);
              if (n < 0) bad("ArgumentError", `can't fill a list with ${n0} items`);
              if (n > MAX_LIST) bad("OutOfMemoryError", "not enough memory for this list");
              const t = code[pc + 1];
              const each = cellsOf(types, t, v, MAX_ALLOC);
              if (n * each > MAX_ALLOC - this.alloc) bad("OutOfMemoryError", "not enough memory for this list");
              this.spend(n * each);
              const r = new Array(n);
              for (let i = 0; i < n; i++) r[i] = cloneV(types, t, v);
              { sv = r; stack[sp++] = sv; } pc += 2; break;
            }
            case SAY: out(stack[--sp] + "\n"); pc += 1; break;
            case WRITE: out(stack[--sp]); pc += 1; break;
            case TOINT: {
              const x = stack[--sp];
              if (typeof x === "bigint") { { sv = x; stack[sp++] = sv; } pc += 1; break; }
              if (!(x >= -9223372036854775808 && x < 9223372036854775808)) bad("OverflowError", `${fmtDouble(x)} doesn't fit in a tal`);
              { sv = canon(BigInt(Math.trunc(x))); stack[sp++] = sv; } pc += 1; break;
            }
            case TOREAL: { const x = stack[--sp]; { sv = typeof x === "bigint" ? Number(x) : x; stack[sp++] = sv; } pc += 1; break; }
            case WIDEN: { sv = toR(stack[--sp]); stack[sp++] = sv; } pc += 1; break;
            case PARSEI: { sv = textToInt(stack[--sp]); stack[sp++] = sv; } pc += 1; break;
            case PARSER: { sv = textToReal(stack[--sp]); stack[sp++] = sv; } pc += 1; break;
            case FAIL: {
              const e = rt(consts[code[pc + 1]], stack[--sp]);
              e.blameCaller = !!code[pc + 2];
              throw e;
            }
            case STEPCHK: if (stack[--sp] === 0) bad("ArgumentError", "a range can't step by 0"); pc += 1; break;
            case RANGETEST: {
              const i = locals[code[pc + 1]], h = locals[code[pc + 2]], s = locals[code[pc + 3]];
              { sv = s > 0 ? (code[pc + 4] ? i <= h : i < h) : (code[pc + 4] ? i >= h : i > h); stack[sp++] = sv; }
              pc += 5; break;
            }
            case KNEW: {
              const n = code[pc + 1], m = new Map();
              const kv = n ? take(2 * n) : [];
              for (let i = 0; i < kv.length; i += 2) m.set(kv[i], kv[i + 1]);
              { sv = m; stack[sp++] = sv; } pc += 3; break;
            }
            case KGET: { const k = stack[--sp], m = stack[--sp]; if (!m.has(k)) throw noKey(k); { sv = m.get(k); stack[sp++] = sv; } pc += 1; break; }
            case KSET: {
              const v = stack[--sp], k = stack[--sp], m = stack[--sp];
              if (!m.has(k) && m.size >= MAX_LIST) throw korFull();
              m.set(k, v); pc += 1; break;
            }
            case KHAS: { const k = stack[--sp]; { sv = stack[--sp].has(k); stack[sp++] = sv; } pc += 1; break; }
            case KDEL: { const k = stack[--sp], m = stack[--sp]; if (!m.delete(k)) throw noKey(k); pc += 1; break; }
            case KKEYS: case KVALS: {
              const m = stack[--sp];
              this.spend(m.size);
              let r = code[pc] === KKEYS ? [...m.keys()] : [...m.values()];
              const d = types[code[pc + 1]];
              if (needsCopy(types, d.elem)) r = r.map(x => copyV(types, d.elem, x));
              { sv = r; stack[sp++] = sv; } pc += 2; break;
            }
            case KGETOR: { const dflt = stack[--sp], k = stack[--sp], m = stack[--sp]; { sv = m.has(k) ? m.get(k) : dflt; stack[sp++] = sv; } pc += 1; break; }
            case KCLEAR: stack[--sp].clear(); pc += 1; break;
            case CLOS: {
              const n = code[pc + 2];
              { sv = { fi: code[pc + 1], caps: n ? take(n) : [] }; stack[sp++] = sv; }
              pc += 3; break;
            }
            case CALLV: {
              const n = code[pc + 1];
              const args = n ? take(n) : [];
              const fv = stack[--sp], callee = fns[fv.fi];
              if (frames.length > MAX_DEPTH) bad("StackOverflowError", `calls went too deep in '${callee.short}' — is a stopping case missing?`);
              const nl = new Array(callee.slots);
              const c = fv.caps.length;
              for (let i = 0; i < c; i++) nl[i] = fv.caps[i];
              for (let i = 0; i < n; i++) nl[c + i] = args[i];
              frame.pc = pc + 2;
              frame = { fn: callee, locals: nl, pc: 0, callLine: fn.lines[at] };
              frames.push(frame);
              fn = callee; code = fn.code; locals = nl; pc = 0;
              break;
            }
            default: throw new Error(`unknown instruction ${code[pc]} at ${pc} in ${fn.name}`);
          }
        }
      } catch (e0) {
        // anything the host itself throws is contained and reported like any other stop
        let e = e0;
        if (!(e instanceof RuntimeError)) e = rt("InternalError", "the VM hit an internal fault (" + String(e && e.message || e).slice(0, 200) + ") — the program was stopped safely");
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

  // ===================================================================== the fast path
  // Each function of a verified seed can be turned into one JavaScript function. Its code for every
  // instruction is the interpreter's own code for that instruction, taken from run() below, with
  // the instruction's operands written in as numbers, so it does exactly the same thing: the same
  // results, the same step count, the same errors on the same lines. Calls, returns and function
  // values go back to the interpreter, which keeps the call stack. Only whole numbers from verified
  // code are ever written into the generated text, so no program can put code of its own there.
  // Where a host forbids generating code (some web pages do), everything simply runs interpreted.
  let jitCases = null, jitOK = null;
  // a direct eval, so the generated code sees this file's helpers (addI, fmtV, BUILTIN_FNS, ...)
  const jitEval = src => eval(src);
  function jitSetup() {
    if (jitOK !== null) return jitOK;
    try { if (jitEval("(function () { return 7; })")() !== 7) throw 0; } catch (e) { return (jitOK = false); }
    const t = VM.prototype.run.toString();
    const a = t.indexOf("switch (code[pc]) {"), b = t.indexOf("            default: throw new Error(`unknown instruction");
    if (a < 0 || b < 0) return (jitOK = false);
    jitCases = {};
    for (const part of t.slice(a + 19, b).split(/\n(?=            case [A-Z])/)) {
      const m = /^\s*((?:case [A-Z0-9_]+: )+)/.exec(part);
      if (!m) continue;
      const body = part.slice(m[0].length).split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n");
      for (const lab of m[1].match(/case [A-Z0-9_]+:/g)) jitCases[OP[lab.slice(5, -1)]] = body;
    }
    return (jitOK = true);
  }
  const JIT_STOP = /\b(frames|frame|fn|fns|code|return)\b/;
  // A run of simple instructions is also compiled a second way: the values they pass to each other
  // go through JavaScript temporaries instead of the stack, and the step budget is checked once for
  // the whole run. If the run could cross the step limit, the exact code above runs instead, one
  // instruction at a time, so the program stops at exactly the same step. Each instruction's code
  // is still the interpreter's own: only "take a value from the stack" and "put one on it" change.
  const JIT_FAST_BUILTIN = /^(math\.|v\.|r\.(dek|tal|gau|dir)$|l\.len$)/;
  function jitFastOp(body, op, code, p, pops, temp) {
    if (op === OP.CALLB) {
      const nm = BUILTIN_LIST[code[p + 1]];
      if (!JIT_FAST_BUILTIN.test(nm)) return null;
      const n = code[p + 2], args = [];
      for (let k = 0; k < n; k++) args.unshift(pops());
      const t = temp();
      return { code: `at = ${p}; ${t} = BUILTIN_FNS[${code[p + 1]}]([${args.join(", ")}], ${code[p + 3]}, vm);`, push: t };
    }
    if (/\b(take|steps|frames|frame|fn|fns|return|this|vm|sp\b(?!\+\+))/.test(body.replace(/stack\[--sp\]|stack\[sp\+\+\]/g, ""))) return null;
    let b = body.replace(/code\[pc \+ (\d+)\]/g, (m, k) => String(code[p + +k])).replace(/code\[pc\]/g, String(op));
    // the jump, if any, must be the run's last instruction
    let jump = null;
    const jm = /(?:^|[;{}\s])pc = ([^;]+);\s*break;\s*\}?\s*$/.exec(b);
    if (jm) { jump = jm[1].replace(/\bpc\b/g, String(p)); b = b.slice(0, jm.index + (jm[0].startsWith("pc") ? 0 : 1)); }
    else {
      const len = ARITY[op] + 1, end = `pc += ${len}; break;`, at = b.lastIndexOf(end);
      if (at < 0 || !/^\s*\}?\s*$/.test(b.slice(at + end.length))) return null;
      b = b.slice(0, at) + b.slice(at + end.length);
    }
    if (/\bpc\b/.test(b)) return null;
    // a value put on the stack becomes a temporary; one taken off is the latest temporary
    let push = null;
    b = b.replace(/\{ sv = ([^;]+); stack\[sp\+\+\] = sv; \}/g, (m, e) => { if (push) return m; push = temp(); return `${push} = ${e};`; });
    if (/stack\[sp\+\+\]/.test(b)) return null;
    // stack[--sp] is evaluated left to right in the interpreter's code, so the pops are named in that order
    const names = [];
    const count = (b.match(/stack\[--sp\]/g) || []).length;
    for (let k = 0; k < count; k++) names.push(pops());
    let k = 0;
    b = b.replace(/stack\[--sp\]/g, () => names[k++]);
    return { code: `at = ${p}; ${b.trim()}`, push, jump };
  }

  // V8 only optimises functions up to a certain size, so a long function is cut into regions of
  // JIT_REGION instructions, each its own JavaScript function; a jump to another region goes there
  const jitEnv = k => (typeof process !== "undefined" && process.env && process.env[k]) ? +process.env[k] : 0;
  const JIT_REGION = jitEnv("INDIGENT_JIT_REGION") || 60, JIT_LOOPX = jitEnv("INDIGENT_JIT_LOOPX") || 4;
  // a leaf: a function that calls nothing and whose every instruction the fast path compiles, so
  // a call to it can run to its return inside compiled code
  const jitLeaf = callee => {
    const c = callee.code;
    for (let p = 0; p < c.length; p += ARITY[c[p]] + 1) {
      const op = c[p];
      if (op === OP.RET || op === OP.RETV) continue;
      const b = jitCases[op];
      if (b === undefined || JIT_STOP.test(b.replace(/code\[pc \+ (\d+)\]/g, "1").replace(/code\[pc\]/g, "1"))) return false;
    }
    return true;
  };
  // the body of a leaf that is one straight run of simple instructions ending in its return, as
  // code that can be written into its caller: its locals become M<site>_<k>, its temporaries
  // U<site>_<n>, and "at" becomes "cat" so an error can be reported from inside the leaf
  const jitInline = (callee, site) => {
    const c = callee.code;
    let n = 0, out = [], sym = [], decl = [], ok = true, p = 0;
    const temp = () => { const t = `U${site}_${n++}`; decl.push(t); return t; };
    const pops = () => { if (sym.length) return sym.pop(); ok = false; return "undefined"; };
    const offs = [];
    while (p < c.length && c[p] !== OP.RET && c[p] !== OP.RETV) {
      const body = jitCases[c[p]];
      if (body === undefined) return null;
      const r = jitFastOp(body, c[p], c, p, pops, temp);
      if (!r || r.jump || !ok) return null;
      out.push(r.code); if (r.push) sym.push(r.push);
      offs[p] = offs.length ? 0 : 0;
      p += ARITY[c[p]] + 1;
    }
    if (p >= c.length) return null;
    const retv = c[p] === OP.RETV;
    if (sym.length !== (retv ? 1 : 0)) return null;
    // steps up to and including each instruction of the run, for errors inside it
    const off = {}; let k = 0;
    for (let q = 0; q < p; q += ARITY[c[q]] + 1) off[q] = ++k;
    let code = out.join(" ").replace(/\blocals\[(\d+)\]/g, (m, j) => `M${site}_${j}`).replace(/\bat = /g, "cat = ");
    if (/\blocals\b/.test(code)) return null;
    const locs = new Set(); for (const m of code.matchAll(new RegExp(`M${site}_(\\d+)`, "g"))) locs.add(+m[1]);
    for (let j = 0; j < callee.slots; j++) locs.add(j);
    return { code, len: k, decl: decl.concat([...locs].map(j => `M${site}_${j}`)), ret: retv ? sym[0] : null, retv, off, rp: p };
  };
  function jitCompile(fn, fns) {
    if (!jitSetup()) return null;
    const code = fn.code, pcs = [], ix = new Int32Array(code.length + 1).fill(-1), rix = new Int32Array(code.length + 1).fill(-1);
    // instructions are numbered 0, 1, 2, ... so that each region's switch is a dense jump table
    for (let p = 0; p < code.length; p += ARITY[code[p]] + 1) { ix[p] = pcs.length; pcs.push(p); }
    // where runs start: the first instruction, every jump target, and every instruction after a jump
    const lead = new Uint8Array(code.length + 1);
    lead[0] = 1;
    for (const p of pcs) {
      const body = jitCases[code[p]];
      if (body === undefined) { lead[p] = 1; lead[p + ARITY[code[p]] + 1] = 1; continue; }
      const re = /pc = [^;]*/g; let m;
      while ((m = re.exec(body))) {
        for (const t of m[0].matchAll(/code\[pc \+ (\d+)\]/g)) lead[code[p + +t[1]]] = 1;
        lead[p + ARITY[code[p]] + 1] = 1;
      }
    }
    // the fast code for the run that starts at p, or "" if there is none worth making
    const offs = new Int32Array(code.length + 1);
    const fastRun = p0 => {
      let n = 0, depth = 0, out = [], sym = [], decl = [], len = 0, p = p0, jump = null;
      const temp = () => { const t = "t" + n++; decl.push(t); return t; };
      const pops = () => sym.length ? sym.pop() : (() => { const t = temp(); out.push(`${t} = stack[--sp];`); depth++; return t; })();
      while (p < code.length && (p === p0 || !lead[p])) {
        const op = code[p], body = jitCases[op];
        if (body === undefined) break;
        const save = [out.length, sym.slice(), decl.length, n];
        const r = jitFastOp(body, op, code, p, pops, temp);
        if (!r) { out.length = save[0]; sym = save[1]; decl.length = save[2]; n = save[3]; break; }
        out.push(r.code);
        if (r.push) sym.push(r.push);
        len++; offs[p] = len;
        p += ARITY[op] + 1;
        if (r.jump) { jump = r.jump; break; }
      }
      if (len < 3) return "";
      const flush = sym.map(t => `stack[sp++] = ${t};`).join(" ");
      return `if (steps + ${len} <= limit) { base = steps; steps += ${len}; let ${decl.join(", ")}; ${out.join(" ")} ${flush} base = -1; pc = ${jump === null ? p : jump}; break; }`;
    };
    // regions: about JIT_REGION instructions each, but a loop that starts in a region is kept whole
    // in it when the loop is no longer than JIT_LOOPX regions, so that it never leaves and comes back
    const loops = [];
    for (const p of pcs) {
      const body = jitCases[code[p]];
      if (body === undefined) continue;
      for (const m of body.matchAll(/pc = [^;]*/g))
        for (const t of m[0].matchAll(/code\[pc \+ (\d+)\]/g)) { const tg = code[p + +t[1]]; if (tg <= p && ix[tg] >= 0) loops.push([ix[tg], ix[p]]); }
    }
    const cuts = [];
    for (let r0 = 0; r0 < pcs.length;) {
      let e = Math.min(pcs.length, r0 + JIT_REGION), grew = true;
      while (grew) {
        grew = false;
        for (const [a, b] of loops) if (a >= r0 && a < e && b >= e && b + 1 - r0 <= JIT_LOOPX * JIT_REGION) { e = b + 1; grew = true; }
      }
      cuts.push([r0, e]);
      for (let i = r0; i < e; i++) rix[pcs[i]] = cuts.length - 1;
      r0 = e;
    }
    const parts = [];
    const inlines = {};
    for (const [r0, r1] of cuts) {
      const cases = [];
      for (const p of pcs.slice(r0, r1)) {
        const op = code[p], len = ARITY[op] + 1;
        const fast = lead[p] ? fastRun(p) : "";
        let body = jitCases[op];
        if (body !== undefined) {
          body = body.replace(/code\[pc \+ (\d+)\]/g, (m, k) => String(code[p + +k])).replace(/code\[pc\]/g, String(op)).replace(/\bthis(?=\.[A-Za-z_]|\))/g, "vm")
            .replace(/\btake\(([^()]*)\)/g, (m, n) => `(sp -= (${n}), stack.slice(sp, sp + (${n})))`);
          if (JIT_STOP.test(body)) body = undefined;
        }
        if (op === OP.CALL && fns && jitLeaf(fns[code[p + 1]])) {
          // the interpreter's CALL and RET, done here: the same frame, the same steps, the same errors
          const id = code[p + 1], n = code[p + 2];
          const inl = jitInline(fns[id], p);
          // a straight leaf is written in place when its whole run and its return fit in the budget
          const inlined = !inl ? "" : `if (steps + ${inl.len + 2} <= limit) {
            const callee = st.fns[${id}];
            at = ${p}; ++steps;
            if (st.frames.length > MAX_DEPTH) bad("StackOverflowError", \`calls went too deep in '\${callee.short}' — is a stopping case missing?\`);
            let ${inl.decl.join(", ")};
            ${Array.from({ length: n }, (_, i) => n - 1 - i).map(i => `M${p}_${i} = stack[--sp];`).join(" ")}
            st.frame.pc = ${p + 3};
            const fr = { fn: callee, locals: null, pc: 0, callLine: ${JSON.stringify(fn.lines[p])} };
            st.frames.push(fr);
            cfn = callee; cfr = fr; coff = INL[${p}]; cbase = steps; steps += ${inl.len};
            ${inl.code}
            cat = -1; steps += 1;
            st.frames.pop();
            ${inl.retv ? `sv = ${inl.ret}; stack[sp++] = sv;` : ""}
            pc = ${p + 3}; break;
          }`;
          if (inl) inlines[p] = inl.off;
          cases.push(`case ${ix[p]}: ${fast} ${inlined} {
            const callee = st.fns[${id}];
            let cj = callee.jit;
            if (cj === undefined) cj = callee.jit = jitCompile(callee, st.fns);
            if (!cj) { st.pc = ${p}; st.sp = sp; st.steps = steps; st.go = 0; return; }
            at = ${p}; if (++steps > limit) bad("StepLimit", \`stopped after \${limit.toLocaleString("en")} steps\`);
            if (st.frames.length > MAX_DEPTH) bad("StackOverflowError", \`calls went too deep in '\${callee.short}' — is a stopping case missing?\`);
            const nl = new Array(callee.slots);
            for (let i = ${n - 1}; i >= 0; i--) nl[i] = stack[--sp];
            st.frame.pc = ${p + 3};
            const fr = { fn: callee, locals: nl, pc: 0, callLine: ${JSON.stringify(fn.lines[p])} };
            st.frames.push(fr);
            const s2 = st.sub || (st.sub = { stack, sp: 0, steps: 0, pc: 0, locals: null, limit, bad, at: 0, go: 0, fns: st.fns, frames: st.frames, frame: null, inner: null, sub: null });
            s2.sp = sp; s2.steps = steps; s2.pc = 0; s2.locals = nl; s2.frame = fr;
            try { do cj.parts[cj.rix[s2.pc]](s2, vm); while (s2.go === 1 && cj.rix[s2.pc] >= 0); }
            catch (e) { sp = s2.sp; steps = s2.steps; st.inner = { fn: callee, at: s2.at, frame: fr }; throw e; }
            sp = s2.sp; steps = s2.steps;
            const rp = s2.pc, rop = callee.code[rp];
            if (++steps > limit) { st.inner = { fn: callee, at: rp, frame: fr }; bad("StepLimit", \`stopped after \${limit.toLocaleString("en")} steps\`); }
            st.frames.pop();
            if (rop === ${OP.RETV}) { sv = stack[--sp]; stack[sp++] = sv; }
            pc = ${p + 3}; break;
          }`);
          continue;
        }
        if (body === undefined) { cases.push(`case ${ix[p]}: ${fast} st.pc = ${p}; st.sp = sp; st.steps = steps; st.go = 0; return;`); continue; }
        // the instruction's last "pc += len; break;" falls through to the next instruction instead
        const end = `pc += ${len}; break;`, at = body.lastIndexOf(end);
        if (at >= 0 && /^\s*\}?\s*$/.test(body.slice(at + end.length))) body = body.slice(0, at) + `pc += ${len};` + body.slice(at + end.length);
        cases.push(`case ${ix[p]}: ${fast} { at = ${p}; if (++steps > limit) bad("StepLimit", \`stopped after \${limit.toLocaleString("en")} steps\`); ${body.trim()}\n }`);
      }
      // the locals this region uses are kept in JavaScript variables (L3 for local 3), read when it
      // starts and written back whenever it hands control to anything else
      let body = cases.join("\n            ");
      const used = new Set();
      body = body.replace(/\blocals\[(\d+)\]/g, (m, k) => { used.add(+k); return "L" + k; });
      const keep = used.size && !/\blocals\b/.test(body);
      if (!keep) body = cases.join("\n            ");
      const names = keep ? [...used].sort((a, b) => a - b) : [];
      const load = names.map(k => `L${k} = locals[${k}]`).join(", ");
      // only the locals this region can change need writing back
      const save = names.filter(k => new RegExp("\\bL" + k + "\\s*=[^=]").test(body)).map(k => `locals[${k}] = L${k};`).join(" ");
      if (keep) body = body.replace(/st\.pc = /g, save + " st.pc = ");
      // pc is outside this region (a jump, or the region's end): the caller goes on from there
      const src = `(function (IX, OFF, INL) { return function jitted(st, vm) {
        const stack = st.stack, locals = st.locals, consts = vm.consts, types = vm.types, out = vm.out, limit = st.limit, bad = st.bad;
        let sp = st.sp, steps = st.steps, pc = st.pc, at = pc, sv, base = -1, cat = -1, cfn = null, cfr = null, coff = null, cbase = 0${load ? ", " + load : ""};
        try {
          for (;;) switch (IX[pc]) {
            ${body}
            default: ${save} st.pc = pc; st.sp = sp; st.steps = steps; st.go = 1; return;
          }
        } catch (e) {
          ${save} if (base >= 0) steps = base + OFF[at];
          if (cat >= 0) { steps = cbase + coff[cat]; st.inner = { fn: cfn, at: cat, frame: cfr }; }
          st.at = at; st.sp = sp; st.steps = steps; throw e;
        }
      }; })`;
      try { parts.push(jitEval(src)(ix, offs, inlines)); }
      catch (e) { if (typeof process !== "undefined" && process.env.INDIGENT_JIT_DEBUG) console.error("fast path: " + fn.name + ": " + e.message); return null; }
    }
    return { parts, rix };
  }

  // ===================================================================== disassembler
  function disassemble(seed) {
    seed = verify(seed);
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
          case CONST: arg = seed.ckinds[a[0]] === "I" ? String(seed.consts[a[0]]) : show(seed.consts[a[0]]); break;
          case INT: arg = String(a[0]); break;
          case LOAD: case STORE: arg = `${a[0]}  ${f.names[a[0]]}`; break;
          case GETF: case SETF: arg = `.${a[0]}`; break;
          case SLICE: arg = `${a[0] ? ".." : "..<"}  ${T(a[1])}`; break;
          case EQD: case NED: case STR: case STRN: case COPY: case FILL: arg = T(a[0]); break;
          case JMP: case JF: case JT: case JFK: case JTK: arg = `→ ${String(a[0]).padStart(4, "0")}`; break;
          case CALL: arg = `${seed.fns[a[0]].name}  (${a[1]} in)`; break;
          case CALLB: arg = `${BUILTIN_LIST[a[0]]}  (${a[1]} in)`; break;
          case LIST: arg = `${a[0]} items  ${T(a[1])}`; break;
          case KNEW: arg = `${a[0]} pairs  ${T(a[1])}`; break;
          case KKEYS: case KVALS: arg = T(a[0]); break;
          case CLOS: arg = `${seed.fns[a[0]].name}  (keeps ${a[1]})`; break;
          case CALLV: arg = `(${a[0]} in)`; break;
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

  // ===================================================================== the source gate
  // Characters that can make code look different from what runs (Trojan Source, CVE-2021-42574),
  // hide text from people or AI reviewers (zero-width and Unicode tag characters), or drive a
  // terminal are refused anywhere in a program, comments and texts included. Names in code are
  // plain ASCII, so look-alike letters can't disguise them. The same rules are in IndigentVM.java.
  function hiddenKind(c) {
    if ((c < 0x20 && c !== 9 && c !== 10 && c !== 13) || (c >= 0x7f && c <= 0x9f)) return "a control character";
    if (c === 0x61c || c === 0x200e || c === 0x200f || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069)) return "a character that changes text direction (Trojan Source)";
    if (c >= 0xe0000 && c <= 0xe007f) return "an invisible Unicode tag character, used to hide text from people reading the code";
    if (c === 0xad || c === 0x34f || c === 0x115f || c === 0x1160 || c === 0x17b4 || c === 0x17b5 || (c >= 0x180b && c <= 0x180f) ||
        (c >= 0x200b && c <= 0x200d) || (c >= 0x2060 && c <= 0x2064) || (c >= 0x206a && c <= 0x206f) || c === 0x3164 || c === 0xffa0 ||
        c === 0xfeff || (c >= 0xfff9 && c <= 0xfffb) || (c >= 0xfe00 && c <= 0xfe0d) || (c >= 0xe0100 && c <= 0xe01ef)) return "an invisible character";
    return null;
  }
  const hex = c => "U+" + c.toString(16).toUpperCase().padStart(4, "0");
  function sourceGate(src) {
    let line = 1, col = 1;
    for (let i = 0; i < src.length; i++) {
      let c = src.charCodeAt(i), w = 1;
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < src.length && src.charCodeAt(i + 1) >= 0xdc00 && src.charCodeAt(i + 1) <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (src.charCodeAt(i + 1) - 0xdc00); w = 2; }
      else if (c >= 0xd800 && c <= 0xdfff) throw new CompileError("a broken character (a lone UTF-16 surrogate) — the file may be damaged", line, col);
      const k = hiddenKind(c);
      if (k) throw new CompileError(`${hex(c)} is ${k}; Indigent doesn't allow it anywhere in a program, because it can make code look different from what runs`, line, col);
      if (c === 10) { line++; col = 1; } else col += w;
      i += w - 1;
    }
  }
  // Program output goes to terminals and to AI agents that read it, so the same characters are
  // shown escaped, as \u{...}, unless raw output is asked for.
  function safeText(s) {
    let out = "", from = 0;
    for (let i = 0; i < s.length; i++) {
      let c = s.charCodeAt(i), w = 1;
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length && s.charCodeAt(i + 1) >= 0xdc00 && s.charCodeAt(i + 1) <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (s.charCodeAt(i + 1) - 0xdc00); w = 2; }
      const bad = (c >= 0xd800 && c <= 0xdfff) || hiddenKind(c);
      if (bad) { out += s.slice(from, i) + "\\u{" + c.toString(16).toUpperCase() + "}"; from = i + w; }
      i += w - 1;
    }
    return from ? out + s.slice(from) : s;
  }

  // ===================================================================== host: compiling with compiler.seed
  // The compiler is itself a seed. It reads source with kiri(), writes the compiled seed with kana,
  // and reports a mistake by stopping with "@line:col:message".
  let compilerSeed = null;
  function useCompiler(seed) { compilerSeed = seed; }

  function seedOf(src, opts) {
    if (!compilerSeed) throw new Error("the Indigent compiler (compiler.seed) isn't loaded");
    sourceGate(src);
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

  // parses seed text without letting it build anything but plain data
  function parseSeed(text) {
    if (typeof text !== "string" || text.length > 268435456) throw new SeedError("this seed is too big");
    let d = 0, inStr = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text.charCodeAt(i);
      if (inStr) { if (ch === 92) i++; else if (ch === 34) inStr = false; continue; }
      if (ch === 34) inStr = true; else if (ch === 91 || ch === 123) { if (++d > 32) throw new SeedError("this seed is nested too deeply"); } else if (ch === 93 || ch === 125) d--;
    }
    try { return JSON.parse(text); } catch (e) { throw new SeedError("this isn't a readable Indigent seed"); }
  }

  // opts.grant lists the abilities the host allows, e.g. ["input", "output"]; nothing is granted otherwise
  function runSeed(seed, out, opts) {
    let vm;
    try { vm = new VM(typeof seed === "string" ? parseSeed(seed) : seed, out || (s => (typeof process !== "undefined" ? process.stdout.write(s) : console.log(s))), opts && opts.input); }
    catch (e) { if (e instanceof SeedError) return { ok: false, phase: "load", kind: "SeedError", error: e.message, line: 0, trace: [], steps: 0 }; throw e; }
    const granted = (opts && opts.grant) || [];
    const missing = verify(seed).needs.filter(a => !granted.includes(a));
    if (missing.length) return { ok: false, phase: "grant", kind: "NotGranted", error: `it needs ${missing.join(" and ")}, which ${missing.length > 1 ? "weren't" : "wasn't"} granted`, missing, line: 0, trace: [], steps: 0 };
    vm.draw = (opts && opts.draw) || null;
    if (opts && opts.jit === false) vm.jit = false;
    try { vm.run(opts && opts.maxSteps); if (vm.fs.length || vm.fp.length) drawFrame(vm); return { ok: true, steps: vm.steps }; }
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
  const KIND_TEXT = { PrecisionError: "not exact", KeyError: "no such key", IndexError: "out of range", OverflowError: "too big", DivideByZeroError: "division by zero", ParseError: "not a number",
    NeedsError: "broken nis", GivesError: "broken tov", FailError: "drun", CheckError: "failed vok", StackOverflowError: "too deep",
    EmptyListError: "empty list", ArgumentError: "bad value", OutOfMemoryError: "out of memory", RangeError: "outside its range", InternalError: "VM fault", SeedError: "broken seed", StepLimit: "too many steps", OutputLimit: "too much output" };
  const kindText = k => KIND_TEXT[k] || k;
  function errorText(r) {
    if (r.phase === "compile") return `line ${r.line}, col ${r.col}: ${r.error}`;
    if (r.phase === "load") return `Indigent refused to run this seed:\n${r.error}`;
    if (r.phase === "grant") return `Indigent didn't run this program: ${r.error}${r.hint || ""}`;
    return `Indigent stopped on line ${r.line} (${kindText(r.kind)}):\n${r.error}${traceText(r.trace)}`;
  }

  // ===================================================================== exports
  const Indigent = { useCompiler, seedOf, run, runSeed, verify, parseSeed, sourceGate, safeText, ABILITIES, disassemble, errorText, traceText, kindText, fmtDouble, CompileError, RuntimeError, SeedError, VM, LIMITS, OPS: OPS_TABLE.map(x => x[0]) };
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
        buf += safeText(s);
        if (buf.length > 8192 || Date.now() - last > 60) flush();
      };
      const t0 = Date.now();
      let r;
      // what a program draws goes to the page one frame at a time, up to 64 MB in all
      let drawn = 0;
      const draw = line => {
        drawn += line.length;
        if (drawn > 64 * 1024 * 1024) throw new RuntimeError("OutputLimit", "stopped: the program drew more than 64 MB of frames", undefined);
        flush(); self.postMessage({ type: "frame", line });
      };
      try { r = run(m.data.src, out, { input: m.data.input || "", grant: ["input", "output", "draw"], draw }); }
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
    const usage = "Usage: node indigent.js run|build|dis|verify|reproduce file.ind|file.seed [input text] [-o out.seed] [--max-steps N] [--allow input] [--scene frames.jsonl] [--no-fast] [--raw-output]";
    if (!cmd || !file) { console.error(usage); process.exit(2); }
    const raw = fs.readFileSync(file, "utf8");
    // the seed exactly as a file holds it: the file itself, or what the compiler writes for a source file
    let seedTextCache = null;
    const seedText = () => {
      if (seedTextCache === null) seedTextCache = /\.seed$/i.test(file) ? raw : JSON.stringify(getSeed());
      return seedTextCache;
    };
    const getSeed = () => {
      if (/\.seed$/i.test(file)) { try { return verify(parseSeed(raw)); } catch (e) { if (e instanceof SeedError) { console.error(`${file}: ${e.message}`); process.exit(1); } throw e; } }
      try { return seedOf(raw); }
      catch (e) { if (e instanceof CompileError) { console.error(`${file}:${e.line}:${e.col}: error: ${e.message}`); process.exit(1); } throw e; }
    };
    const mi = rest.indexOf("--max-steps");
    const maxSteps = mi >= 0 ? +rest.splice(mi, 2)[1] : undefined;
    const ai = rest.indexOf("--allow");
    const allowed = ai >= 0 ? rest.splice(ai, 2)[1].split(",") : [];
    // --no-fast runs every instruction in the interpreter, without the fast path
    const nf = rest.indexOf("--no-fast");
    if (nf >= 0) rest.splice(nf, 1);
    const si = rest.indexOf("--scene");
    const sceneFile = si >= 0 ? rest.splice(si, 2)[1] : null;
    const ri = rest.indexOf("--raw-output");
    const rawOut = ri >= 0 && !!rest.splice(ri, 1);
    if (cmd === "run") {
      // output is granted on the command line; input is granted by giving input text or --allow input
      const input = rest.join(" ");
      const grant = ["output"].concat(input !== "" || allowed.includes("input") ? ["input"] : [], sceneFile ? ["draw"] : []);
      // with --scene, every frame the program draws is one line of JSON in that file
      let sfd = null;
      const draw = sceneFile ? line => { if (sfd === null) sfd = fs.openSync(sceneFile, "w"); fs.writeSync(sfd, line + "\n"); } : null;
      const r = runSeed(getSeed(), s => process.stdout.write(rawOut ? s : safeText(s)), { input, maxSteps, grant, draw, jit: nf < 0 });
      if (sfd !== null) fs.closeSync(sfd);
      if (r.phase === "grant") r.hint = r.missing && r.missing.includes("draw") ? " — on the command line, add --scene frames.jsonl to save what it draws" : " — on the command line, give input text after the file name, or add --allow input";
      if (!r.ok) { console.error(errorText(r)); process.exitCode = 1; }
    } else if (cmd === "dis") console.log(disassemble(getSeed()));
    else if (cmd === "verify") {
      const s = getSeed();
      console.log(`${file}: verified — ${s.fns.length} functions, ${s.fns.reduce((n, f) => n + f.code.length, 0)} code words, every path type-checked`);
      console.log(`needs: ${s.needs.length ? s.needs.join(", ") : "nothing"}`);
      console.log(`sha256: ${require("crypto").createHash("sha256").update(seedText(), "utf8").digest("hex")}`);
    }
    else if (cmd === "reproduce") {
      // proves a seed was built from a source by building it again: no keys or signatures to steal or break
      const src = rest.find(x => /\.ind$/i.test(x));
      if (!/\.seed$/i.test(file) || !src) { console.error("Usage: node indigent.js reproduce program.seed program.ind"); process.exit(2); }
      getSeed();
      let b;
      try { b = JSON.stringify(seedOf(fs.readFileSync(src, "utf8"))); }
      catch (e) { if (e instanceof CompileError) { console.error(`${src}:${e.line}:${e.col}: error: ${e.message}`); process.exit(1); } throw e; }
      if (raw === b) console.log(`reproduced: ${file} is exactly what ${src} compiles to`);
      else { console.log(`NOT reproduced: ${file} is not what ${src} compiles to`); process.exitCode = 1; }
    }
    else if (cmd === "build") {
      const oi = rest.indexOf("-o");
      const name = oi >= 0 ? rest[oi + 1] : file.replace(/\.[^.\/\\]+$/, "") + ".seed";
      fs.writeFileSync(name, JSON.stringify(getSeed()));
      console.log(`Planted ${name}`);
    } else { console.error(usage); process.exit(2); }
  }
})(typeof window !== "undefined" ? window : typeof self !== "undefined" ? self : this);
