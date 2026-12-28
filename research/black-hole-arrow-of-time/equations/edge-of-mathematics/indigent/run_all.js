// Runs every check in this folder on both Indigent VMs, requires identical output, and writes
// results.txt. From the repository root: node research/black-hole-arrow-of-time/equations/edge-of-mathematics/indigent/run_all.js
// The Java VM must be compiled first (see java/README.md); without Java, only the JavaScript VM runs.
const fs = require("fs"), path = require("path"), cp = require("child_process");
const here = __dirname, root = path.resolve(here, "../../../../..");
const files = fs.readdirSync(here).filter(f => f.endsWith(".ind")).sort();
const haveJava = fs.existsSync(path.join(root, "java", "IndigentVM.class"));
let out = "", same = 0;
for (const f of files) {
  const file = path.join(here, f);
  const t0 = Date.now();
  const js = cp.spawnSync("node", [path.join(root, "indigent.js"), "run", file, "--max-steps", "4000000000"], { encoding: "utf8", maxBuffer: 1 << 26 });
  const tj = (Date.now() - t0) / 1000;
  let note = "";
  if (haveJava) {
    const t1 = Date.now();
    const jv = cp.spawnSync("java", ["-cp", path.join(root, "java"), "IndigentVM", "run", file, "--max-steps", "4000000000"], { encoding: "utf8", maxBuffer: 1 << 26, env: { ...process.env, LC_ALL: "C.UTF-8" } });
    const clean = s => s.split("\n").filter(l => !l.startsWith("Picked up")).join("\n");
    const agree = jv.stdout === js.stdout && clean(jv.stderr) === js.stderr && jv.status === js.status;
    if (agree) same++;
    note = agree ? `, Java gave the same (${((Date.now() - t1) / 1000).toFixed(1)} s)` : ", JAVA DIFFERS";
  }
  out += `## ${f} (exit ${js.status}; JavaScript ${tj.toFixed(1)} s${note})\n${js.stdout}${js.stderr}\n`;
  process.stdout.write(`${f}: exit ${js.status}${note}\n`);
}
out += haveJava ? `Both VMs gave identical output for ${same} of ${files.length} programs.\n` : "Only the JavaScript VM was run.\n";
fs.writeFileSync(path.join(here, "results.txt"), out);
console.log(haveJava ? `both VMs identical on ${same} of ${files.length}` : "JavaScript only");
