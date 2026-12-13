// Differential test: the new seed compiler + VM against the previous tree-walking interpreter.
const fs = require("fs");
const NEW = require("./indigent.js");
const REF = require("./tests/reference.js");
const progs = [];
for (const f of fs.readdirSync("tests").filter(f => f.endsWith(".ind")).sort()) progs.push([f, fs.readFileSync("tests/" + f, "utf8")]);
eval(fs.readFileSync("content.js", "utf8") + ";global.EX=EX;global.TOUR=TOUR;");
for (const [n, , s] of EX) progs.push(["example " + n, s]);
for (const t of TOUR) progs.push(["tour " + t[0], t[2]]);
let pass = 0, fail = 0;
for (const [name, src] of progs) {
  let o1 = "", o2 = "";
  const r1 = REF.run(src, s => { o1 += s; });
  const r2 = NEW.run(src, s => { o2 += s; });
  const e1 = r1.ok ? "" : REF.errorText(r1);
  const e2 = r2.ok ? "" : NEW.errorText(r2).split("\n").slice(0, 2).join("\n");
  if (o1 === o2 && e1 === e2) { pass++; console.log(`ok    ${name}${r2.ok ? "" : "   (" + (r2.kind || "compile error") + ")"}${r2.steps ? "   " + r2.steps + " steps" : ""}`); }
  else { fail++; console.log(`DIFF  ${name}\n  ref: ${JSON.stringify(o1.slice(-300))} ${JSON.stringify(e1)}\n  vm:  ${JSON.stringify(o2.slice(-300))} ${JSON.stringify(e2)}`); }
}
console.log(`\n${pass} identical, ${fail} different`);
