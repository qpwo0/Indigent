// Diverse double-compiling (David A. Wheeler's defence against Ken Thompson's "trusting trust" attack).
//
// compiler.seed is the Indigent compiler compiled by itself. A tampered compiler could hide code
// that is in no source file and copy itself into every new build. To rule that out, this script
// builds the compiler a second way that shares nothing with compiler.seed:
//   1. the retired bootstrap compiler (JavaScript, written separately) compiles compiler.ind;
//   2. the result, run on the bootstrap's own VM, compiles compiler.ind again.
// If compiler.seed matches its source, step 2 gives back compiler.seed byte for byte.
//   node security/ddc.js
const fs = require("fs"), path = require("path");
const root = path.join(__dirname, "..");
const B = require(path.join(root, "bootstrap", "indigent-bootstrap.js"));
const src = fs.readFileSync(path.join(root, "compiler.ind"), "utf8");
const shipped = fs.readFileSync(path.join(root, "compiler.seed"), "utf8");
let t = Date.now();
const stage1 = B.seedOf(src);
console.log(`1. bootstrap compiler built compiler.ind (${Date.now() - t} ms)`);
t = Date.now();
let out = "";
const r = B.runSeed(stage1, s => { out += s; }, { input: src });
if (!r.ok) { console.error("stage 1 stopped: " + B.errorText(r)); process.exit(1); }
const stage2 = JSON.stringify(JSON.parse(out));
console.log(`2. that compiler, on the bootstrap VM, built compiler.ind again (${Date.now() - t} ms)`);
const crypto = require("crypto");
const h = x => crypto.createHash("sha256").update(x).digest("hex").slice(0, 16);
console.log(`   shipped compiler.seed  ${h(shipped)}  ${shipped.length} bytes`);
console.log(`   independent rebuild    ${h(stage2)}  ${stage2.length} bytes`);
if (stage2 === shipped) { console.log("PASS: compiler.seed is exactly what compiler.ind says, built without trusting it"); }
else { console.log("FAIL: compiler.seed differs from an independent build of its source"); process.exit(1); }
