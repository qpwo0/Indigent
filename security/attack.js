// Feeds hostile seeds and programs to the JavaScript VM and sorts what happens:
//   rejected  - the VM refused the seed before running it
//   stopped   - a clean Indigent error (RuntimeError) while running
//   ran       - it ran to the end
//   CRASH     - the host itself failed (a JavaScript exception that isn't an Indigent error)
//   budget    - the step budget stopped it (how endless loops are meant to end)
//   FAULT     - the host failed but the VM contained it (a gap the verifier should have caught)
// Usage: node security/attack.js [fuzz-count]
const fs = require("fs"), path = require("path");
const S = require(path.join(__dirname, "..", "indigent.js"));
S.useCompiler(JSON.parse(fs.readFileSync(path.join(__dirname, "..", "compiler.seed"), "utf8")));
const clone = x => JSON.parse(JSON.stringify(x));
const DUMP = process.env.DUMP; let dumped = 0;
if (DUMP) fs.mkdirSync(DUMP, { recursive: true });
function attempt(seed, opts = {}) {
  if (DUMP && (opts.maxSteps || 0) <= 200000) { fs.writeFileSync(path.join(DUMP, String(dumped++).padStart(5, "0") + ".seed"), typeof seed === "string" ? seed : JSON.stringify(seed)); if (process.env.DUMP_ONLY) return "dumped"; }
  let out = 0;
  try {
    const sd = typeof seed === "string" ? seed : JSON.stringify(seed);
    const r = S.runSeed(JSON.parse(sd), s => { out += s.length; }, { maxSteps: 2000000, grant: ["input", "output", "draw"], draw: l => { out += l.length; }, input: '#12345"]],["x', ...opts });
    if (r.ok) return "ran";
    if (r.phase === "load") return "rejected";
    if (r.kind === "StepLimit") return "budget";
    if (r.kind === "InternalError") return "FAULT: " + r.error.slice(0, 100);
    return "stopped";
  } catch (e) {
    if (e instanceof S.RuntimeError) return e.kind === "StepLimit" ? "budget" : "stopped";
    if (S.SeedError && e instanceof S.SeedError) return "rejected";
    return "CRASH: " + (e && e.constructor && e.constructor.name) + ": " + String(e && e.message).slice(0, 80);
  }
}
const base = S.seedOf('kan "hi"\nolo f(n tal) ru tal : n + 1\nkan f(2)\nven xs : [1, 2]\nkan xs[1]');
const cases = [];
const add = (name, fn) => { const s = clone(base); const r = fn(s); cases.push([name, r === undefined ? s : r]); };
add("unknown opcode", s => { s.fns[0].code[0] = 99; });
add("negative opcode", s => { s.fns[0].code[0] = -1; });
add("jump past the end", s => { s.fns[0].code.unshift(36, 99999); s.fns[0].lines.unshift(1, 0); });
add("jump into an operand", s => { s.fns[0].code.unshift(36, 1); s.fns[0].lines.unshift(1, 0); });
add("stack underflow", s => { s.fns[0].code.unshift(3); s.fns[0].lines.unshift(1); });
add("slot out of range", s => { s.fns[0].code.unshift(6, 500, 3); s.fns[0].lines.unshift(1, 0, 1); });
add("constant out of range", s => { s.fns[0].code.unshift(1, 9999, 3); s.fns[0].lines.unshift(1, 0, 1); });
add("call missing function", s => { s.fns[0].code.unshift(41, 77, 0); s.fns[0].lines.unshift(1, 0, 0); });
add("call with wrong count", s => { s.fns[0].code.unshift(41, 1, 0); s.fns[0].lines.unshift(1, 0, 0); });
add("unknown built-in", s => { s.fns[0].code.unshift(44, 500, 0, -1); s.fns[0].lines.unshift(1, 0, 0, 0); });
add("type confusion: add text as numbers", s => { s.fns[0].code.unshift(1, 0, 1, 0, 14, 3); s.fns[0].lines.unshift(1, 0, 1, 0, 1, 1); });
add("type confusion: field of a number", s => { s.fns[0].code.unshift(2, 5, 8, 3, 3); s.fns[0].lines.unshift(1, 0, 1, 0, 1); });
add("type confusion: index a number", s => { s.fns[0].code.unshift(2, 5, 2, 0, 10, 3); s.fns[0].lines.unshift(1, 0, 1, 0, 1, 1); });
add("type confusion: say a list", s => { const lt = s.types.findIndex(t => t.k === "list"); s.fns[0].code.unshift(47, 0, lt, 52); s.fns[0].lines.unshift(1, 0, 0, 1); });
add("type confusion: list as a kel", s => { const lt = s.types.findIndex(t => t.k === "list"); s.fns[0].code.unshift(47, 0, lt, 8, 0, 3); s.fns[0].lines.unshift(1, 0, 0, 1, 0, 1); });
add("slot read before it is set", s => { s.fns[0].code.unshift(6, 0, 3); s.fns[0].lines.unshift(1, 0, 1); });
add("ret value from top level", s => { s.fns[0].code.unshift(2, 1, 43); s.fns[0].lines.unshift(1, 0, 1); });
add("reads input without listing it", s => { s.needs = ["output"]; s.fns[0].code.unshift(44, 0, 0, -1, 3); s.fns[0].lines.unshift(1, 0, 0, 0, 1); });
add("writes output without listing it", s => { s.needs = []; });
add("needs an unknown ability", s => { s.needs = ["output", "network"]; });
add("lists an ability twice", s => { s.needs = ["output", "output"]; });
add("kel holding itself", s => { s.types.push({ k: "shape", name: "Loop", fields: [["me", s.types.length]] }); });
add("falls off the end", s => { s.fns[0].code.pop(); s.fns[0].lines.pop(); });
add("empty code", s => { s.fns[0].code = []; s.fns[0].lines = []; });
add("lines shorter than code", s => { s.fns[0].lines = [1]; });
add("bad type number in STR", s => { s.fns[0].code.unshift(2, 1, 45, 900, 3); s.fns[0].lines.unshift(1, 0, 1, 0, 1); });
add("list type pointing at itself", s => { s.types.push({ k: "list", elem: s.types.length }); s.fns[0].code.unshift(47, 0, 45, s.types.length - 1, 52); s.fns[0].lines.unshift(1, 0, 1, 0, 1); });
add("a billion slots", s => { s.fns[0].slots = 1e9; });
add("negative slots", s => { s.fns[0].slots = -5; });
add("no functions", s => { s.fns = []; });
add("wrong version", s => { s.version = 7; });
add("not a seed", () => ({ hello: 1 }));
add("__proto__ keys", () => '{"magic":"indigent-seed","version":1,"__proto__":{"polluted":1},"types":[],"consts":[],"fns":[]}');
add("deeply nested JSON", () => "[".repeat(200000) + "]".repeat(200000));
add("huge number of instructions", s => { const c = []; for (let i = 0; i < 3e6; i++) c.push(4); s.fns[0].code = c.concat(s.fns[0].code); s.fns[0].lines = c.map(() => 1).concat(s.fns[0].lines); });
// ---- kors and function values (seed version 4)
const fbase = S.seedOf('ven m : ["a" -> 1]\nkan m["a"]\nven f : olo(x tal) : x + 1\nkan f(2)');
const addF = (name, fn) => { const s = clone(fbase); const r = fn(s); cases.push([name, r === undefined ? s : r]); };
const T = (s, d) => { s.types.push(d); return s.types.length - 1; };
const pre = (s, code) => { s.fns[0].code.unshift(...code); s.fns[0].lines.unshift(...code.map(() => 1)); };
const tOf = (s, k) => s.types.findIndex(t => t.k === k);
addF("kor keyed by dek", s => { T(s, { k: "map", key: tOf(s, "real"), val: 0 }); });
addF("kor holding itself", s => { T(s, { k: "map", key: 0, val: s.types.length }); });
addF("function type taking itself", s => { T(s, { k: "fn", params: [s.types.length], ret: 0 }); });
addF("list of kor of list cycle", s => { const n = s.types.length; T(s, { k: "list", elem: n + 1 }); T(s, { k: "map", key: 0, val: n }); });
addF("type-name size bomb", s => { let t = 0; for (let i = 0; i < 40; i++) t = T(s, { k: "fn", params: [t, t], ret: t }); });
addF("kor of nothing", s => { T(s, { k: "map", key: 0, val: tOf(s, "nothing") }); });
addF("KGET on a list", s => { const lt = T(s, { k: "list", elem: 0 }); pre(s, [47, 0, lt, 2, 0, 61, 3]); });
addF("KGET with the wrong key", s => { const mt = tOf(s, "map"); pre(s, [60, 0, mt, 2, 0, 61, 3]); });
addF("KNEW with missing pairs", s => { const mt = tOf(s, "map"); pre(s, [60, 5, mt, 3]); });
addF("KKEYS with the wrong list", s => { const mt = tOf(s, "map"), lt = T(s, { k: "list", elem: tOf(s, "real") }); pre(s, [60, 0, mt, 65, lt, 3]); });
addF("CLOS of the top level", s => { pre(s, [69, 0, 0, 3]); });
addF("CLOS of a missing function", s => { pre(s, [69, 999, 0, 3]); });
addF("CLOS keeping too much", s => { pre(s, [2, 1, 2, 1, 69, 1, 2, 3]); });
addF("CALLV on a number", s => { pre(s, [2, 1, 2, 1, 70, 1, 3]); });
addF("CALLV with the wrong count", s => { pre(s, [69, 1, 0, 70, 0, 3]); });
addF("CALLV with text for tal", s => { const c = s.consts.length; s.consts.push("x"); pre(s, [69, 1, 0, 1, c, 70, 1, 3]); });
addF("compare two functions", s => { const ft = tOf(s, "fn"); pre(s, [69, 1, 0, 69, 1, 0, 33, ft, 3]); });
addF("CALLV stack underflow", s => { pre(s, [70, 3]); });
// ---- 64-bit tal and exact widening (seed version 5)
addF("tal constant too big", s => { s.consts.push({ tal: "9223372036854775808" }); });
addF("tal constant with a plus sign", s => { s.consts.push({ tal: "+5" }); });
addF("tal constant with extra keys", s => { s.consts.push({ tal: "5", x: 1 }); });
addF("tal constant that is a number", s => { s.consts.push({ tal: 5 }); });
addF("tal constant used as text", s => { const c = s.consts.length; s.consts.push({ tal: "5" }); pre(s, [1, c, 52]); });
addF("TOREAL on text", s => { const c = s.consts.length; s.consts.push("x"); pre(s, [1, c, 71, 3]); });
addF("WIDEN on a dek", s => { const c = s.consts.length; s.consts.push(1.5); pre(s, [1, c, 72, 3]); });
addF("dek where a tal must be", s => { const c = s.consts.length; s.consts.push(1.5); pre(s, [1, c, 2, 1, 14, 3]); });
// exact numbers (seed format 6): forged constants, type confusion and size bombs
const zbase = S.seedOf('ven a : 12345678901234567890 tu zan\nven b : 0.5 tu sef\nkan a\nkan b\nkan nu.pot(a, 2)\nkan b + b');
const addZ = (name, fn) => { const s = clone(zbase); const r = fn(s); cases.push([name, r === undefined ? s : r]); };
const zi = s => s.consts.findIndex(c => c && typeof c === "object" && "zan" in c);
const qi = s => s.consts.findIndex(c => c && typeof c === "object" && "sef" in c);
for (const [label, v] of [["zan constant with letters", { zan: "12a" }], ["zan constant with spaces", { zan: " 1" }], ["zan constant empty", { zan: "" }], ["zan constant with leading zeros", { zan: "007" }], ["zan constant as a number", { zan: 5 }], ["zan constant of 2 million digits", { zan: "9".repeat(2000000) }], ["zan constant with extra fields", { zan: "1", sef: "1/2" }], ["sef constant over 0", { sef: "1/0" }], ["sef constant with no slash", { sef: "12" }], ["sef constant with a negative bottom", { sef: "1/-2" }], ["sef constant with two slashes", { sef: "1/2/3" }], ["sef constant of a huge size", { sef: "1/" + "7".repeat(400000) }], ["sef constant as a number", { sef: 0.5 }]])
  addZ(label, s => { const i = Math.max(zi(s), 0); s.consts.push(v); const j = s.consts.length - 1; for (const f of s.fns) for (let k = 0; k + 1 < f.code.length; k++) if (f.code[k] === 1 && f.code[k + 1] === i) { f.code[k + 1] = j; break; } });
addZ("zan rep claimed as sef", s => { for (const t of s.types) if (t.k === "zan") t.k = "sef"; });
addZ("sef rep claimed as zan", s => { for (const t of s.types) if (t.k === "sef") t.k = "zan"; });
addZ("zan type claimed as tal", s => { for (const t of s.types) if (t.k === "zan") t.k = "int"; });
addZ("sef type claimed as dek", s => { for (const t of s.types) if (t.k === "sef") t.k = "real"; });
addZ("zan constant swapped for sef", s => { const i = zi(s), j = qi(s); if (i >= 0 && j >= 0) [s.consts[i], s.consts[j]] = [s.consts[j], s.consts[i]]; });
// simulation (seed format 7): tri and zar confused with other kinds, drawing without the ability
const vbase = S.seedOf('ven v : tri(1.0, 2.0, 3.0)\nven r : zar(5)\nkan v + v\nkan r.ses!()\ngor.top(v, 1.0, "red")');
const addV = (name, fn) => { const s = clone(vbase); const r = fn(s); cases.push([name, r === undefined ? s : r]); };
addV("tri claimed as dek", s => { for (const t of s.types) if (t.k === "vec") t.k = "real"; });
addV("dek claimed as tri", s => { for (const t of s.types) if (t.k === "real") t.k = "vec"; });
addV("tri claimed as zar", s => { for (const t of s.types) if (t.k === "vec") t.k = "rng"; });
addV("zar claimed as a list", s => { for (const t of s.types) if (t.k === "rng") { t.k = "list"; t.elem = 0; } });
addV("drawing with draw taken out of needs", s => { s.needs = s.needs.filter(a => a !== "draw"); });
addV("an ability nobody knows", s => { s.needs.push("network"); });
addV("a tri with a unit that is too long", s => { for (const t of s.types) if (t.k === "vec") t.unit = "m".repeat(300); });
const progs = [
  ["one frame with too many shapes", 'pas i ov 0 tai 100001\n    gor.nok(tri(0.0, 0.0, 0.0), "red")'],
  ["endless frames (memory bomb)", 'lum ya\n    pas i ov 0 tai 1000\n        gor.top(tri(1.0, 2.0, 3.0), 1.0, "blue")\n    gor.kar()'],
  // the input holds a quote and brackets, to try to break out of the frame's JSON
  ["colour that tries to break the frame text", 'gor.top(tri(0.0, 0.0, 0.0), 1.0, kiri())'],
  ["plot name that tries to break the frame text", 'gor.ciz(kiri(), 1.0, 2.0)'],
  ["drawing at nan", 'gor.top(tri(0.0 / 0.0, 0.0, 0.0), 1.0, "red")'],
  ["drawing at infinity", 'gor.cig(tri(1.0 / 0.0, 0.0, 0.0), tri(0.0, 0.0, 0.0), "red")'],
  ["sphere of negative size", 'gor.top(tri(0.0, 0.0, 0.0), -1.0, "red")'],
  ["random range of every tal", 'ven r : zar(1)\nkan r.ati!(-9223372036854775808, 9223372036854775807)'],
  ["unit vector of a tiny tri", 'kan nu.yon(tri(1e-320, 0.0, 0.0))'],
  ["unit vector of an infinite tri", 'kan nu.yon(tri(1.0 / 0.0, 0.0, 0.0))'],
  ["zan doubling (size bomb)", 'sil z : 2 tu zan\nlum ya\n    z : z * z'],
  ["zan power bomb", 'kan nu.pot(3 tu zan, 9223372036854775807)'],
  ["zan shift bomb", 'kan nu.sol(1 tu zan, 9223372036854775807)'],
  ["sef power bomb", 'kan nu.pot(nu.bol(2, 3), 2000000)'],
  ["sef growing bottoms", 'sil q sef : 1\nsil k : 2\nlum ya\n    q : q + nu.bol(1, k)\n    k : k + 1'],
  ["huge zan text", 'sil t : "9"\nlum t.lar < 2000000\n    t : t + t\nkan (t tu zan) % 7'],
  ["slow zan products", 'sil z : nu.pot(7 tu zan, 300000)\nlum ya\n    z : (z * z) % nu.pot(10 tu zan, 300000)'],
  ["tal shift past 63 bits", 'kan nu.sol(1, 64)'],
  ["value holding itself, printed", 'kel N\n    kids [N] : []\nsil n : N()\nn.kids.pon(n)\nn.kids[0].kids.pon(n)\nkan n'],
  ["text doubling (memory bomb)", 'sil s : "xxxxxxxx"\nlum ya\n    s : s + s'],
  ["list growth (memory bomb)", 'ven xs [tal] : []\nlum ya\n    xs.pon(1)'],
  ["nested lists via pila", 'ven a : pila(10000, pila(10000, 0))\nkan a.lar'],
  ["infinite loop", 'sil n : 0\nlum ya\n    n : 1'],
  ["deep recursion", 'olo f(n tal) ru tal : f(n + 1)\nkan f(0)'],
  ["output flood", 'lum ya\n    kana "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"'],
  ["kor growth (memory bomb)", 'ven m [tal -> tal] : [->]\nsil i : 0\nlum ya\n    m[i] : i\n    i : i + 1'],
  ["olo calling itself forever", 'olo f(g olo(tal) ru tal, n tal) ru tal : g(n)\nolo h(n tal) ru tal : f(h, n + 1)\nkan h(0)'],
  ["64-bit factorial overflow", 'sil f : 1\npas i ov 1 ta 30\n    f : f * i\nkan f'],
  ["inexact widening", 'ven big : 9007199254740993\nven d dek : big\nkan d'],
  ["huge counts and positions", 'ven xs : [1]\nkan xs[9223372036854775807]'],
  ["gathering bomb", 'ven xs : [[a, b, c] pas a ov 0 tai 1000 pas b ov 0 tai 1000 pas c ov 0 tai 1000]\nkan xs.lar'],
];
for (const [name, src] of progs) {
  let seed; try { seed = S.seedOf(src); } catch (e) { cases.push([name + " (compile)", null]); continue; }
  cases.push([name, seed]);
}
const results = {};
for (const [name, seed] of cases) {
  const t0 = Date.now();
  const r = seed === null ? "compile error" : attempt(seed);
  results[name] = r;
  console.log(`${r.startsWith("CRASH") || r.startsWith("FAULT") ? "!!" : "  "} ${name.padEnd(38)} ${r}  (${Date.now() - t0} ms)`);
}
// random corruption of real seeds
const N = +process.argv[2] || 0;
if (N) {
  const pool = ["t5", "t7", "t8", "t9", "t10"].flatMap(d => fs.readdirSync(path.join(__dirname, "..", d)).filter(f => f.endsWith(".ind")).map(f => { try { return S.seedOf(fs.readFileSync(path.join(__dirname, "..", d, f), "utf8")); } catch (e) { return null; } })).filter(Boolean);
  let rnd = 12345; const R = n => { rnd = (rnd * 1103515245 + 12345) % 2147483648; return rnd % n; };
  const tally = {}; const crashes = {};
  for (let i = 0; i < N; i++) {
    const s = clone(pool[R(pool.length)]);
    const f = s.fns[R(s.fns.length)];
    if (R(5) === 0) {
      const pick = R(8);
      if (pick === 0) f.slots = R(3) ? f.slots + R(3) - 1 : -1;
      else if (pick === 1) f.params = f.params + R(3) - 1;
      else if (pick === 2 && f.ptypes.length) f.ptypes[R(f.ptypes.length)] = R(s.types.length + 2) - 1;
      else if (pick === 3) f.ret = R(s.types.length + 2) - 1;
      else if (pick === 4 && s.types.length) { const t = s.types[R(s.types.length)]; if (t.k === "list") t.elem = R(s.types.length); else if (t.k === "map") t[R(2) ? "key" : "val"] = R(s.types.length); else if (t.k === "fn") { if (t.params.length && R(2)) t.params[R(t.params.length)] = R(s.types.length); else t.ret = R(s.types.length); } else if (t.k === "shape" && t.fields.length) t.fields[0][1] = R(s.types.length); else t.k = ["int", "real", "text", "bool", "list", "map", "fn", "zan", "sef", "vec", "rng"][R(11)]; }
      else if (pick === 5 && s.consts.length) s.consts[R(s.consts.length)] = [1, "x", true, null, [], {}, { tal: "9223372036854775807" }, { tal: "x" }, { zan: "123456789012345678901234567890" }, { zan: "-0" }, { sef: "3/4" }, { sef: "4/6" }, { sef: "1/0" }][R(13)];
      else if (pick === 6) f.lines.pop();
      else s.fns.push(JSON.parse(JSON.stringify(f)));
    }
    for (let k = 0, m = 1 + R(3); k < m && f.code.length; k++) {
      const at = R(f.code.length), how = R(4);
      if (how === 0) f.code[at] = R(74); else if (how === 1) f.code[at] += R(5) - 2; else if (how === 2) f.code[at] = R(2000) - 1000; else f.code.splice(at, 1);
    }
    const r = attempt(s, { maxSteps: 200000 });
    const key = r.startsWith("CRASH") ? "CRASH" : r.startsWith("FAULT") ? "FAULT" : r;
    tally[key] = (tally[key] || 0) + 1;
    if (key === "CRASH" || key === "FAULT") crashes[r] = (crashes[r] || 0) + 1;
  }
  console.log("\nrandom corruption of " + N + " seeds:", tally);
  const top = Object.entries(crashes).sort((a, b) => b[1] - a[1]).slice(0, 8);
  for (const [k, v] of top) console.log("   " + v + "x " + k);
}
