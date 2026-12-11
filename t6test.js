// Indigent's unit and range tests: runs t6 through the shipped runtime and compares with t6/expected.txt.
// node t6test.js --record writes the expected file from the current output.
const fs = require("fs"), cp = require("child_process"), path = require("path");
const cases = [];
for (const f of fs.readdirSync("t6").filter(f => f.endsWith(".ind")).sort()) cases.push([f, fs.readFileSync("t6/" + f, "utf8")]);
fs.readFileSync("t6/errors.txt", "utf8").split(/\n====\n/).forEach((c, i) => cases.push([`error case ${i + 1}`, c]));
fs.mkdirSync("/tmp/t6", { recursive: true });
const out = cases.map(([name, src]) => {
  const file = path.join("/tmp/t6", name.replace(/\W+/g, "_") + ".ind");
  fs.writeFileSync(file, src);
  const r = cp.spawnSync("node", ["indigent.js", "run", file], { encoding: "utf8" });
  return `### ${name} (exit ${r.status})\n${r.stdout}${r.stderr.replaceAll(file, "prog.ind")}`;
}).join("\n");
if (process.argv[2] === "--record") { fs.writeFileSync("t6/expected.txt", out); console.log(`recorded ${cases.length} cases`); }
else {
  const want = fs.readFileSync("t6/expected.txt", "utf8");
  const a = want.split("\n### "), b = out.split("\n### ");
  let bad = 0;
  b.forEach((x, i) => { if (x !== a[i]) { bad++; console.log("DIFF\n--- expected\n" + a[i] + "\n--- got\n" + x); } });
  console.log(`${cases.length - bad} as expected, ${bad} different`);
  process.exit(bad ? 1 : 0);
}
