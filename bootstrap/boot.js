// Bootstrapping helpers: run a compiler seed on the Indigent VM to compile Indigent source.
const S = require("./bootstrap/indigent-bootstrap.js");
const fs = require("fs");

// Runs a compiler seed with `src` as its input. Returns { seed } or { error: {line, col, msg} } or { crash }.
function compileWith(compilerSeed, src) {
  let out = "";
  const r = S.runSeed(compilerSeed, s => { out += s; }, { input: src });
  if (!r.ok) {
    if (r.kind === "FailError" && r.error.startsWith("@")) {
      const m = r.error.match(/^@(\d+):(\d+):([\s\S]*)$/);
      return { error: { line: +m[1], col: +m[2], msg: m[3] } };
    }
    return { crash: S.errorText(r), steps: r.steps };
  }
  return { seed: JSON.parse(out), text: out, steps: r.steps };
}

module.exports = { compileWith };

if (require.main === module) {
  const [cmd, a, b] = process.argv.slice(2);
  if (cmd === "stage1") {
    // the bootstrap (JS) compiler builds the Indigent compiler
    fs.writeFileSync(a, JSON.stringify(S.seedOf(fs.readFileSync("../compiler.ind", "utf8"))));
    console.log("stage 1 written to " + a);
  } else if (cmd === "self") {
    // compiler seed `a` compiles compiler.ind into seed `b`
    const t0 = Date.now();
    const r = compileWith(JSON.parse(fs.readFileSync(a, "utf8")), fs.readFileSync("../compiler.ind", "utf8"));
    if (!r.seed) { console.log(JSON.stringify(r)); process.exit(1); }
    fs.writeFileSync(b, r.text);
    console.log(`${b}: ${r.text.length} bytes, ${r.steps.toLocaleString("en")} VM steps, ${Date.now() - t0} ms`);
  } else if (cmd === "run") {
    // compile file `b` with compiler seed `a`, then run it
    const r = compileWith(JSON.parse(fs.readFileSync(a, "utf8")), fs.readFileSync(b, "utf8"));
    if (r.error) { console.error(`${b}:${r.error.line}:${r.error.col}: error: ${r.error.msg}`); process.exit(1); }
    if (r.crash) { console.error("COMPILER CRASH: " + r.crash); process.exit(2); }
    const x = S.runSeed(r.seed, s => process.stdout.write(s));
    if (!x.ok) { console.error(S.errorText(x)); process.exit(1); }
  }
}
