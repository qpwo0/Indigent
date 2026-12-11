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
    const r = S.runSeed(JSON.parse(sd), s => { out += s.length; }, { maxSteps: 2000000, grant: ["input", "output"], ...opts });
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
const progs = [
  ["value holding itself, printed", 'kel N\n    kids [N] : []\nsil n : N()\nn.kids.pon(n)\nn.kids[0].kids.pon(n)\nkan n'],
  ["text doubling (memory bomb)", 'sil s : "xxxxxxxx"\nlum ya\n    s : s + s'],
  ["list growth (memory bomb)", 'ven xs [tal] : []\nlum ya\n    xs.pon(1)'],
  ["nested lists via pila", 'ven a : pila(10000, pila(10000, 0))\nkan a.lar'],
  ["infinite loop", 'sil n : 0\nlum ya\n    n : 1'],
  ["deep recursion", 'olo f(n tal) ru tal : f(n + 1)\nkan f(0)'],
  ["output flood", 'lum ya\n    kana "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"'],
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
  const pool = fs.readdirSync(path.join(__dirname, "..", "t5")).filter(f => f.endsWith(".ind")).map(f => { try { return S.seedOf(fs.readFileSync(path.join(__dirname, "..", "t5", f), "utf8")); } catch (e) { return null; } }).filter(Boolean);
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
      else if (pick === 4 && s.types.length) { const t = s.types[R(s.types.length)]; if (t.k === "list") t.elem = R(s.types.length); else if (t.k === "shape" && t.fields.length) t.fields[0][1] = R(s.types.length); else t.k = ["int", "real", "text", "bool", "list"][R(5)]; }
      else if (pick === 5 && s.consts.length) s.consts[R(s.consts.length)] = [1, "x", true, null, [], {}][R(6)];
      else if (pick === 6) f.lines.pop();
      else s.fns.push(JSON.parse(JSON.stringify(f)));
    }
    for (let k = 0, m = 1 + R(3); k < m && f.code.length; k++) {
      const at = R(f.code.length), how = R(4);
      if (how === 0) f.code[at] = R(64); else if (how === 1) f.code[at] += R(5) - 2; else if (how === 2) f.code[at] = R(2000) - 1000; else f.code.splice(at, 1);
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
