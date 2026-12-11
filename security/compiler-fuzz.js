// Feeds hostile and random source text to the self-hosted compiler. Every input must end in either
// a seed, a clean compile error, or a stop by the step or memory budget (for inputs far bigger than
// any real program) — never a host crash or a VM fault.
//   node security/compiler-fuzz.js [count]
const fs = require("fs"), path = require("path");
const S = require(path.join(__dirname, "..", "indigent.js"));
S.useCompiler(JSON.parse(fs.readFileSync(path.join(__dirname, "..", "compiler.seed"), "utf8")));
const tally = {}, bad = [];
function feed(name, src) {
  let r;
  try { S.seedOf(src, { maxSteps: 50000000 }); r = "compiled"; }
  catch (e) {
    if (e instanceof S.CompileError) r = "compile error";
    else if (/stopped after|ran out of memory/.test(e.message)) r = "budget";
    else if (/too deep/.test(e.message)) r = "too deep (clean)";
    else r = "FAULT: " + e.message.slice(0, 120);
  }
  tally[r.split(":")[0]] = (tally[r.split(":")[0]] || 0) + 1;
  if (r.startsWith("FAULT")) bad.push(name + " → " + r);
  return r;
}
const named = [
  ["200k nested brackets", "kan " + "(".repeat(200000) + "1" + ")".repeat(200000)],
  ["200k nested lists", "kan " + "[".repeat(200000) + "]".repeat(200000)],
  ["5000 nested blocks", Array.from({ length: 5000 }, (_, i) => " ".repeat(i * 4) + "zo ya").join("\n") + "\n" + " ".repeat(20000) + "kan 1"],
  ["a 5 MB text", 'kan "' + "x".repeat(5000000) + '"'],
  ["a 200k-digit number", "kan " + "9".repeat(200000)],
  ["50k chained plus", "kan 1" + " + 1".repeat(50000)],
  ["NUL and control bytes", "kan \u0000\u0001\u0002 \u001b[31m"],
  ["lone surrogates", 'kan "𐏿\ud800"'],
  ["only indentation", "    \n\t\t\n        "],
  ["10k units", Array.from({ length: 10000 }, (_, i) => `mira u${i}`).join("\n")],
  ["unit chain", "mira a0\n" + Array.from({ length: 2000 }, (_, i) => `mira a${i + 1} : 2 a${i}`).join("\n") + "\nkan 1.0 a2000"],
  ["200k nested kors", "kan " + "[1 -> ".repeat(20000) + "1" + "]".repeat(20000)],
  ["deep olo nesting", "ven f : " + "olo(x tal) : ".repeat(3000) + "1"],
  ["deep gathering", "kan " + "[x pas x ov ".repeat(3000) + "[1]" + "]".repeat(3000)],
  ["5000 named values", "olo g(a tal : 0) ru tal : a\nkan g(" + Array.from({ length: 5000 }, () => "a: 1").join(", ") + ")"],
  ["huge literals", "kan " + Array.from({ length: 2000 }, (_, i) => "9".repeat(1 + i % 40)).join(" + ")],
  ["deep truthiness", "kan " + "na ".repeat(3000) + "0"],
  ["deep interpolation", 'kan "' + "[\"".repeat(2000) + "x" + "\"]".repeat(2000) + '"'],
];
for (const [n, s] of named) console.log(`  ${n.padEnd(26)} ${feed(n, s)}`);
const N = +process.argv[2] || 300;
const corpus = fs.readdirSync(path.join(__dirname, "..", "t5")).concat(fs.readdirSync(path.join(__dirname, "..", "t6")).map(f => "../t6/" + f), fs.readdirSync(path.join(__dirname, "..", "t7")).map(f => "../t7/" + f), fs.readdirSync(path.join(__dirname, "..", "t8")).map(f => "../t8/" + f)).filter(f => f.endsWith(".ind")).map(f => fs.readFileSync(path.join(__dirname, "..", "t5", f), "utf8"));
const tokens = ["ven", "sil", "olo", "zo", "ka", "zal", "pas", "ov", "ta", "tai", "lum", "mor", "kel", "tem", "kan", "nis", "tov", "mira", "(", ")", "[", "]", ":", ",", ".", "+", "-", "*", "/", "^", "\n", "    ", "x", "1", "2.5", '"t"', "ya", "nai", "tal", "dek", "[tal]", "m", "!", "->", "[->]", "olo(x tal) :", "pas x ov", "zo", "a:", "-1", "[x pas x ov xs]", "[ser -> tal]", "olo(tal) ru tal", "9223372036854775807", "-9223372036854775808", "99999999999999999999", "na 0", "ya + 1"];
let seed = 99; const R = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; };
for (let i = 0; i < N; i++) {
  let src;
  if (i % 2) { src = Array.from({ length: 5 + R(200) }, () => tokens[R(tokens.length)]).join(" "); }
  else {
    src = corpus[R(corpus.length)];
    for (let k = 0, m = 1 + R(6); k < m; k++) { const at = R(src.length + 1); src = src.slice(0, at) + (R(2) ? tokens[R(tokens.length)] : "") + src.slice(at + R(8)); }
  }
  feed("random " + i, src);
}
console.log("totals:", tally);
if (bad.length) { console.log(bad.slice(0, 10).join("\n")); process.exit(1); }
