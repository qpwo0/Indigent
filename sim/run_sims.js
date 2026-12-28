// Runs every simulation on both VMs and requires the same printed text and the same frames.
//   node sim/run_sims.js        (the Java VM must be compiled first; see java/README.md)
const fs = require("fs"), path = require("path"), cp = require("child_process"), os = require("os");
const here = __dirname, root = path.join(here, "..");
const S = require(path.join(root, "indigent.js"));
S.useCompiler(JSON.parse(fs.readFileSync(path.join(root, "compiler.seed"), "utf8")));
const haveJava = fs.existsSync(path.join(root, "java", "IndigentVM.class"));
let same = 0, all = 0;
for (const f of fs.readdirSync(here).filter(f => f.endsWith(".ind")).sort()) {
  all++;
  const file = path.join(here, f), seed = S.seedOf(fs.readFileSync(file, "utf8"));
  let text = "", frames = [];
  const t0 = Date.now();
  const r = S.runSeed(seed, s => { text += s; }, { grant: ["output", "draw"], draw: l => frames.push(l), maxSteps: 4e9 });
  const ms = Date.now() - t0, bytes = frames.reduce((n, l) => n + l.length + 1, 0);
  let note = "";
  if (haveJava) {
    const sc = path.join(os.tmpdir(), "indigent-" + f + ".jsonl");
    const jv = cp.spawnSync("java", ["-cp", path.join(root, "java"), "IndigentVM", "run", file, "--scene", sc, "--max-steps", "4000000000"], { encoding: "utf8", maxBuffer: 1 << 28, env: { ...process.env, LC_ALL: "C.UTF-8" } });
    const jt = jv.stdout.split("\n").filter(l => !l.startsWith("Picked up")).join("\n");
    const jf = fs.existsSync(sc) ? fs.readFileSync(sc, "utf8") : "";
    const ok = jt === text && jf === frames.map(l => l + "\n").join("");
    if (ok) same++;
    note = ok ? "Java: identical" : "JAVA DIFFERS";
  }
  console.log(`${f.padEnd(16)} ${r.ok ? "ok" : r.error}  ${(r.steps / 1e6).toFixed(1).padStart(6)}M steps  ${String(ms).padStart(5)} ms  ${String(frames.length).padStart(4)} frames  ${(bytes / 1e6).toFixed(1)} MB  ${note}`);
}
if (haveJava) console.log(`both VMs identical on ${same} of ${all}`);
