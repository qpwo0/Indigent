// Differential fuzzing: writes random, valid Indigent programs and runs each one three independent ways.
//   A  the bootstrap compiler (JavaScript) on the bootstrap VM
//   B  the self-hosted compiler (Indigent) on the shipped JavaScript VM
//   C  the self-hosted compiler on the Java VM
// All three must print exactly the same output and stop with exactly the same error. A difference
// means one of them computes something wrong: the kind of bug automated, AI-driven testing finds at
// scale, so we look for it first.
//   node security/diff-fuzz.js [count] [seed] [flex]
// With "flex" the programs also use kors, olo values, gatherings, ov, defaults, named values and
// positions from the end. The bootstrap compiler predates those, so then only B and C are compared.
const fs = require("fs"), path = require("path"), cp = require("child_process");
const root = path.join(__dirname, "..");
const S = require(path.join(root, "indigent.js"));
const B = require(path.join(root, "bootstrap", "indigent-bootstrap.js"));
S.useCompiler(JSON.parse(fs.readFileSync(path.join(root, "compiler.seed"), "utf8")));
const N = +process.argv[2] || 200;
let seed = +process.argv[3] || 7;
const FLEX = process.argv[4] === "flex";
const R = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
const pick = xs => xs[R(xs.length)];

function program() {
  const lines = [];
  const ints = [], reals = [], texts = [], lists = [], fns = [], kors = [], olos = [];
  let uid = 0;
  const name = p => `${p}${uid++}`;
  const intLit = () => String(pick([0, 1, 2, 3, 7, 10, 100, 2147483000, 46341, 65536]));
  function intE(d) {
    const opts = [intLit];
    if (ints.length) opts.push(() => pick(ints), () => pick(ints));
    if (lists.length) opts.push(() => `${pick(lists)}.lar`);
    if (d > 0) {
      opts.push(() => `(${intE(d - 1)} ${pick(["+", "-", "*", "/", "%"])} ${intE(d - 1)})`);
      opts.push(() => `(0 - ${intE(d - 1)})`);
      if (lists.length) opts.push(() => `${pick(lists)}[${intE(d - 1)} % 4]`);
      if (fns.length) opts.push(() => `${pick(fns)}(${intE(d - 1)}, ${intE(d - 1)})`);
      opts.push(() => `nu.ab(${intE(d - 1)})`, () => `nu.mak(${intE(d - 1)}, ${intE(d - 1)})`);
      if (FLEX) {
        if (lists.length) opts.push(() => `${pick(lists)}[0 - 1 - (${intE(d - 1)} % 3)]`, () => `[x * 2 pas x ov ${pick(lists)} zo x > ${intE(d - 1)}].lar`);
        if (kors.length) opts.push(() => `${pick(kors)}.aho(${textE(d - 1)}, ${intE(d - 1)})`, () => `${pick(kors)}.lar`, () => `${pick(kors)}[${pick(['"a"', '"b"', '"c"'])}]`);
        if (olos.length) opts.push(() => `${pick(olos)}(${intE(d - 1)})`);
        if (fns.length) opts.push(() => `${pick(fns)}(b: ${intE(d - 1)}, a: ${intE(d - 1)})`, () => `${pick(fns)}(${intE(d - 1)})`);
        opts.push(() => `[y pas y ov 0 tai ${R(5)}].lar`, () => `(olo(q tal) : q * ${intLit()})(${intE(d - 1)})`);
        // C's logic: 64-bit numbers, and ya or nai as 1 or 0
        opts.push(() => pick(["9223372036854775807", "-9223372036854775808", "4294967296", "3037000499", "9007199254740993"]));
        opts.push(() => `(${intE(d - 1)} ${pick(["<", ">", "="])} ${intE(d - 1)})`.replace(/^/, "0 + "));
      }
    }
    return pick(opts)();
  }
  function realE(d) {
    const opts = [() => pick(["0.5", "2.25", "1e3".replace("1e3", "1000.0"), "0.1", "3.0"]), () => `(${intE(d)} tu dek)`];
    if (reals.length) opts.push(() => pick(reals));
    if (d > 0) opts.push(() => `(${realE(d - 1)} ${pick(["+", "-", "*", "/"])} ${realE(d - 1)})`, () => `nu.kar(nu.ab(${realE(d - 1)}))`);
    return pick(opts)();
  }
  function boolE(d) {
    const opts = [() => `${intE(d)} ${pick(["<", "<=", ">", ">=", "=", "=/="])} ${intE(d)}`, () => `${realE(d)} < ${realE(d)}`];
    if (d > 0) opts.push(() => `(${boolE(d - 1)}) ${pick(["ek", "ul"])} (${boolE(d - 1)})`, () => `na (${boolE(d - 1)})`);
    if (FLEX && d > 0) {
      opts.push(() => `${intE(d - 1)}`, () => `${intE(d - 1)} ${pick(["ek", "ul"])} ${intE(d - 1)}`, () => `${intE(d - 1)} = ${realE(d - 1)}`);
      if (lists.length) opts.push(() => `${intE(d - 1)} ov ${pick(lists)}`);
      if (kors.length) opts.push(() => `${textE(d - 1)} ov ${pick(kors)}`);
      opts.push(() => `${textE(d - 1)} ov ${textE(d - 1)}`);
    }
    return pick(opts)();
  }
  function textE(d) {
    const opts = [() => pick(['"a"', '"xyz"', '""']), () => `"[${intE(d)}] and [${realE(d)}]"`, () => `(${intE(d)} tu ser)`];
    if (texts.length) opts.push(() => pick(texts));
    if (lists.length) opts.push(() => `"[${pick(lists)}]"`);
    if (d > 0) opts.push(() => `${textE(d - 1)} + ${textE(d - 1)}`);
    if (FLEX && kors.length) opts.push(() => `"[${pick(kors)}]"`, () => `${pick(kors)}.kis().jun(",")`);
    if (FLEX && d > 0 && texts.length) opts.push(() => `${pick(texts)}[0 - 1]`);
    return pick(opts)();
  }
  // functions
  for (let f = 0, nf = R(3); f < nf; f++) {
    const fn = name("f");
    lines.push(FLEX ? `olo ${fn}(a tal, b tal : ${intLit()}) ru tal` : `olo ${fn}(a tal, b tal) ru tal`);
    lines.push(`    zo a > b ka tem a - b`);
    lines.push(`    tem (a * 3 + b) % 1000`);
    fns.push(fn);
  }
  // declarations
  for (let k = 0, nv = 2 + R(4); k < nv; k++) {
    const kind = R(4);
    const v = name("v");
    if (kind === 0) { lines.push(`sil ${v} : ${intE(2)}`); ints.push(v); }
    else if (kind === 1) { lines.push(`sil ${v} : ${realE(2)}`); reals.push(v); }
    else if (kind === 2) { lines.push(`sil ${v} : ${textE(1)}`); texts.push(v); }
    else { lines.push(`ven ${v} [tal] : [${intE(1)}, ${intE(1)}]`); lists.push(v); }
  }
  if (FLEX) {
    const k = name("k");
    lines.push(`ven ${k} [ser -> tal] : ${pick(["[->]", `["a" -> ${intE(1)}]`, `[t -> t.lar pas t ov ["a", "bb", ${textE(1)}]]`])}`);
    kors.push(k);
    const o = name("o");
    const cap = ints.length ? pick(ints) : intLit();
    lines.push(`ven ${o} : olo(x tal) ru tal : x + ${cap}`);
    olos.push(o);
  }
  // statements
  function stmt(ind, d) {
    const pad = "    ".repeat(ind);
    const opts = [];
    if (ints.length) opts.push(() => [`${pad}${pick(ints)} : ${intE(2)}`]);
    if (reals.length) opts.push(() => [`${pad}${pick(reals)} : ${realE(2)}`]);
    if (texts.length) opts.push(() => [`${pad}${pick(texts)} : ${textE(1)}`]);
    if (lists.length) opts.push(() => [`${pad}${pick(lists)}.pon(${intE(1)})`], () => [`${pad}${pick(lists)}[${intE(1)} % 3] : ${intE(1)}`]);
    opts.push(() => [`${pad}kan ${pick([intE, realE, textE, boolE])(2)}`]);
    if (FLEX && kors.length) opts.push(() => [`${pad}${pick(kors)}[${textE(1)}] : ${intE(1)}`], () => [`${pad}zo ${textE(1)} ov ${pick(kors)} ka ${pick(kors)}.dro(${textE(1)})`]);
    if (FLEX && kors.length && ints.length && d > 0) opts.push(() => { const kk = name("kk"), vv = name("vv"), v = pick(ints); return [`${pad}pas ${kk}, ${vv} ov ${pick(kors)}`, `${pad}    ${v} : ${v} + ${vv} + ${kk}.lar`]; });
    if (d > 0) {
      opts.push(() => [`${pad}zo ${boolE(1)}`, ...stmt(ind + 1, d - 1), `${pad}zal`, ...stmt(ind + 1, d - 1)]);
      if (ints.length) opts.push(() => {
        const i = name("i"), v = pick(ints);
        return [`${pad}pas ${i} ov 0 tai ${R(6)}`, `${pad}    ${v} : ${v} + ${i}`, ...stmt(ind + 1, d - 1)];
      });
    }
    return pick(opts)();
  }
  for (let k = 0, ns = 3 + R(8); k < ns; k++) lines.push(...stmt(0, 2));
  for (const v of [...ints, ...reals, ...texts, ...lists, ...kors]) lines.push(`kan ${v}`);
  for (const o of olos) lines.push(`kan ${o}(${intLit()})`);
  return lines.join("\n") + "\n";
}

const dir = "/tmp/indigent-diff-fuzz";
fs.rmSync(dir, { recursive: true, force: true });
fs.mkdirSync(dir, { recursive: true });
const progs = [];
let compileErrors = 0;
for (let i = 0; i < N; i++) {
  const src = program();
  const file = path.join(dir, `p${String(i).padStart(4, "0")}.ind`);
  fs.writeFileSync(file, src);
  let a = "", b = "";
  if (!FLEX) {
    try { const r = B.run(src, s => { a += s; }, { maxSteps: 2000000 }); if (!r.ok) a += B.errorText(r) + "\n"; }
    catch (e) { a = "COMPILE " + e.message; }
  }
  try { const r = S.run(src, s => { b += s; }, { maxSteps: 2000000, grant: ["output"] }); if (!r.ok) b += S.errorText(r) + "\n"; }
  catch (e) { b = "COMPILE " + e.message; }
  if ((FLEX ? b : a).startsWith("COMPILE")) compileErrors++;
  progs.push({ file, a, b });
}
let pending = progs.length, running = 0, next = 0, ab = 0, ac = 0;
const diffs = [];
const tally = { ran: 0, "stopped with an error": 0 };
function launch() {
  while (running < 4 && next < progs.length) {
    const p = progs[next++];
    running++;
    const child = cp.spawn("java", ["-cp", path.join(root, "java"), "IndigentVM", "run", p.file, "--max-steps", "2000000"], { env: { ...process.env, LC_ALL: "C.UTF-8" } });
    let out = "", err = "";
    child.stdout.on("data", d => { out += d; });
    child.stderr.on("data", d => { err += d; });
    child.on("close", () => {
      const c = out + err.split("\n").filter(l => !l.startsWith("Picked up")).join("\n");
      const cc = FLEX ? c.replace(/^.*:(\d+):(\d+): error: /, "line $1, col $2: ") : c.replace(/^.*:\d+:\d+: error: /, "COMPILE ");
      tally[(FLEX ? p.b : p.a).includes("Indigent stopped") ? "stopped with an error" : "ran"]++;
      if (FLEX || p.a === p.b) ab++; else diffs.push(`A/B ${p.file}\n  A: ${JSON.stringify(p.a.slice(-200))}\n  B: ${JSON.stringify(p.b.slice(-200))}`);
      if (p.b === cc || p.b === c) ac++; else diffs.push(`B/C ${p.file}\n  B: ${JSON.stringify(p.b.slice(-200))}\n  C: ${JSON.stringify(c.slice(-200))}`);
      running--; pending--;
      if (pending === 0) finish(); else launch();
    });
  }
}
function finish() {
  console.log(`${N} random programs (${compileErrors} rejected by the compiler), ${JSON.stringify(tally)}`);
  if (!FLEX) console.log(`bootstrap vs self-hosted: ${ab} identical`);
  console.log(`JavaScript VM vs Java VM: ${ac} identical`);
  if (diffs.length) { console.log(diffs.slice(0, 6).join("\n")); process.exit(1); }
  console.log(FLEX ? "both VMs agree on every program" : "all three agree on every program");
}
launch();
