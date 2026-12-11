// Runs every test through the JavaScript VM (node indigent.js) and the Java VM (java IndigentVM)
// and requires identical stdout, stderr and exit code.
const fs = require("fs"), path = require("path"), cp = require("child_process");
const cases = [];
for (const d of ["t5", "t6"]) {
  for (const f of fs.readdirSync(d).filter(f => f.endsWith(".ind")).sort()) cases.push([d + "/" + f, fs.readFileSync(d + "/" + f, "utf8")]);
  fs.readFileSync(d + "/errors.txt", "utf8").split(/\n====\n/).forEach((c, i) => cases.push([`${d} error case ${i + 1}`, c]));
}
eval(fs.readFileSync("content.js", "utf8") + ";global.EX=EX;global.TOUR=TOUR;");
for (const e of EX) cases.push(["example " + e[0], e[2], e[3]]);
for (const t of TOUR) cases.push(["tour " + t[0], t[2]]);
fs.mkdirSync("/tmp/jt", { recursive: true });
const clean = s => s.split("\n").filter(l => !l.startsWith("Picked up")).join("\n");
let pass = 0, fail = 0;
for (const [name, src, input] of cases) {
  const file = path.join("/tmp/jt", name.replace(/\W+/g, "_") + ".ind");
  fs.writeFileSync(file, src);
  const args = input ? input.split(" ") : [];
  const a = cp.spawnSync("node", ["indigent.js", "run", file, ...args, "--allow", "input"], { encoding: "utf8" });
  const b = cp.spawnSync("java", ["-cp", "java", "IndigentVM", "run", file, ...args, "--allow", "input"], { encoding: "utf8" });
  const ra = [a.stdout, a.stderr, a.status].join("\u0000"), rb = [b.stdout, clean(b.stderr), b.status].join("\u0000");
  if (ra === rb) { pass++; console.log(`ok    ${name}`); }
  else { fail++; console.log(`DIFF  ${name}\n  js:   ${JSON.stringify(ra.slice(-300))}\n  java: ${JSON.stringify(rb.slice(-300))}`); }
}
console.log(`\n${pass} identical, ${fail} different`);
process.exit(fail ? 1 : 0);
