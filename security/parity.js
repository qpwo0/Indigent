// Runs the same seeds through both VMs (node indigent.js and java IndigentVM) and requires the
// same output, the same error text and the same exit code. The seeds come from attack.js:
// its hand-made hostile seeds plus randomly corrupted ones.
//   DUMP=/tmp/seeds DUMP_ONLY=1 node security/attack.js 2000 && node security/parity.js /tmp/seeds
const fs = require("fs"), path = require("path"), cp = require("child_process");
const dir = process.argv[2], root = path.join(__dirname, "..");
const files = fs.readdirSync(dir).filter(f => f.endsWith(".seed")).sort();
const clean = s => s.split("\n").filter(l => !l.startsWith("Picked up")).join("\n");
let same = 0, diff = 0;
const tally = {};
for (const f of files) {
  const file = path.join(dir, f);
  const a = cp.spawnSync("node", [path.join(root, "indigent.js"), "run", file, "--max-steps", "200000"], { encoding: "utf8", timeout: 60000, maxBuffer: 1 << 26 });
  const b = cp.spawnSync("java", ["-cp", path.join(root, "java"), "IndigentVM", "run", file, "--max-steps", "200000"], { encoding: "utf8", timeout: 60000, maxBuffer: 1 << 26 });
  const ra = [a.stdout, a.stderr, a.status].join("\u0000"), rb = [b.stdout, clean(b.stderr), b.status].join("\u0000");
  const kind = /refused|broken|isn't|nested|version/.test(a.stderr) ? "refused" : a.status === 0 ? "ran" : /too many steps/.test(a.stderr) ? "step budget" : /VM fault/.test(a.stderr) ? "FAULT" : "stopped";
  tally[kind] = (tally[kind] || 0) + 1;
  if (ra === rb) same++;
  else { diff++; if (diff <= 8) console.log(`DIFF ${f}\n  js:   ${JSON.stringify(ra.slice(0, 300))}\n  java: ${JSON.stringify(rb.slice(0, 300))}`); }
}
console.log(`${same} identical, ${diff} different`, tally);
process.exit(diff ? 1 : 0);
