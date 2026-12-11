// Indigent's flexible-feature tests (kors, olo values, gatherings, ov, defaults, named values, positions from the end): runs t7 through the shipped runtime and compares with t7/expected.txt.
// node t7test.js --record writes the expected file from the current output.
const fs = require("fs"), cp = require("child_process"), path = require("path");
const cases = [];
for (const f of fs.readdirSync("t7").filter(f => f.endsWith(".ind")).sort()) cases.push([f, fs.readFileSync("t7/" + f, "utf8")]);
fs.readFileSync("t7/errors.txt", "utf8").split(/\n====\n/).forEach((c, i) => cases.push([`error case ${i + 1}`, c]));
fs.mkdirSync("/tmp/t7", { recursive: true });
const clean = s => s.split("\n").filter(l => !l.startsWith("Picked up")).join("\n");
const javaDiff = [];
const out = cases.map(([name, src]) => {
  const file = path.join("/tmp/t7", name.replace(/\W+/g, "_") + ".ind");
  fs.writeFileSync(file, src);
  const r = cp.spawnSync("node", ["indigent.js", "run", file], { encoding: "utf8" });
  const text = `### ${name} (exit ${r.status})\n${r.stdout}${r.stderr.replaceAll(file, "prog.ind")}`;
  // the Java VM must give exactly the same result
  const j = cp.spawnSync("java", ["-cp", "java", "IndigentVM", "run", file], { encoding: "utf8", env: { ...process.env, LC_ALL: "C.UTF-8" } });
  const jtext = `### ${name} (exit ${j.status})\n${j.stdout}${clean(j.stderr).replaceAll(file, "prog.ind")}`;
  if (jtext !== text) javaDiff.push(`${name}\n--- JS\n${text}\n--- Java\n${jtext}`);
  return text;
}).join("\n");
if (process.argv[2] === "--record") { fs.writeFileSync("t7/expected.txt", out); console.log(`recorded ${cases.length} cases`); }
else {
  const want = fs.readFileSync("t7/expected.txt", "utf8");
  const a = want.split("\n### "), b = out.split("\n### ");
  let bad = 0;
  b.forEach((x, i) => { if (x !== a[i]) { bad++; console.log("DIFF\n--- expected\n" + a[i] + "\n--- got\n" + x); } });
  for (const d of javaDiff) console.log("JAVA DIFFERS: " + d);
  console.log(`${cases.length - bad} as expected, ${bad} different; Java gave the same in ${cases.length - javaDiff.length} of ${cases.length}`);
  process.exit(bad || javaDiff.length ? 1 : 0);
}
