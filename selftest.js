// Every test program is compiled twice: by the bootstrap compiler (JavaScript) and by the
// self-hosted compiler (Indigent, running on the VM). The bootstrap's seed runs on the bootstrap's own
// VM; the self-hosted compiler's seed runs on the shipped, verifying VM. Outputs and error messages
// must be identical. Compile errors must match too.
const fs = require("fs");
const S = require("./bootstrap/indigent-bootstrap.js");   // reference: the retired JavaScript compiler
const V = require("./indigent.js");                          // the shipped runtime: VM + compiler.seed
V.useCompiler(JSON.parse(fs.readFileSync(process.argv[2] || "compiler.seed", "utf8")));
const progs = [];
for (const f of fs.readdirSync("t5").filter(f => f.endsWith(".ind")).sort()) progs.push([f, fs.readFileSync("t5/" + f, "utf8")]);
if (fs.existsSync("t5/errors.txt")) {
  // each case separated by a line of ====
  fs.readFileSync("t5/errors.txt", "utf8").split(/\n====\n/).forEach((c, i) => progs.push([`error case ${i + 1}`, c]));
}
let pass = 0, fail = 0, changed = 0;
// Rules the language changed on purpose after the bootstrap compiler was retired. For these the
// bootstrap's old answer must still be what it was, and the shipped compiler must give the new one.
const CHANGED = {
  "error case 31": ["compile error 1:5: na needs ya or nai, not tal", "nai\n", "a number counts as nai only when it is 0"],
  "error case 33": ["compile error 1:5: this number is too big for a tal (the largest is 2147483647)", "3000000000\n", "tal is 64-bit"],
  "error case 40": ["compile error 2:7: '+' doesn't work on vis and tal", "2\n", "ya and nai are 1 and 0 next to numbers"]
};
const runOld = seed => { let o = ""; const r = S.runSeed(seed, s => { o += s; }, { input: "seed input" }); return o + (r.ok ? "" : S.errorText(r)); };
const runNew = seed => { let o = ""; const r = V.runSeed(seed, s => { o += s; }, { input: "seed input", grant: ["input", "output"] }); return o + (r.ok ? "" : V.errorText(r)); };
for (const [name, src] of progs) {
  let a, b;
  try { a = runOld(S.seedOf(src)); }
  catch (e) { if (e instanceof S.CompileError) a = `compile error ${e.line}:${e.col}: ${e.message}`; else throw e; }
  try { b = runNew(V.seedOf(src)); }
  catch (e) { if (e instanceof V.CompileError) b = `compile error ${e.line}:${e.col}: ${e.message}`; else b = "SELF-HOSTED COMPILER CRASHED: " + e.message; }
  if (CHANGED[name] && a === CHANGED[name][0] && b === CHANGED[name][1]) { changed++; console.log(`new   ${name}   ${CHANGED[name][2]}`); continue; }
  if (a === b) { pass++; console.log(`ok    ${name}   ${a.split("\n").filter(Boolean).pop().slice(0, 90)}`); }
  else { fail++; console.log(`DIFF  ${name}\n  bootstrap:   ${JSON.stringify(a.slice(-400))}\n  self-hosted: ${JSON.stringify(b.slice(-400))}`); }
}
console.log(`\n${pass} identical, ${changed} changed on purpose, ${fail} different`);
process.exit(fail ? 1 : 0);
