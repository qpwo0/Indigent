const S = require("./indigent.js");
const cases = {
hello: `# Your first Indigent program
let name = "world"
print("Hello, {name}!")
print("2 + 3 = {2 + 3}")`,
fib: `fn fib(n) {
  if n < 2 { return n }
  return fib(n - 1) + fib(n - 2)
}
for i in range(10) {
  print("fib({i}) = {fib(i)}")
}`,
fizz: `for n in range(1, 16) {
  if n % 15 == 0 { print("FizzBuzz") }
  else if n % 3 == 0 { print("Fizz") }
  else if n % 5 == 0 { print("Buzz") }
  else { print(n) }
}`,
pipes: `let total = range(1, 11)
  |> filter(fn(x) => x % 2 == 0)
  |> map(fn(x) => x * x)
  |> sum
print("Sum of even squares: {total}")
let words = split("the quick brown fox jumps over the lazy dog")
print(words |> sort(fn(w) => len(w)) |> reverse |> slice(0, 3))`,
closures: `fn counter() {
  let count = 0
  return fn() {
    count += 1
    count
  }
}
let next = counter()
next(); next()
print("Counted to {next()}")
let add = fn(a) => fn(b) => a + b
print(add(2)(40))`,
maps: `let text = "to be or not to be that is the question"
let counts = {}
for w in split(text) {
  counts[w] = (counts[w] or 0) + 1
}
for w in keys(counts) |> sort {
  print(w, "*" * counts[w])
}
let pet = {name: "Miso", kind: "cat", age: 3}
pet.age += 1
print(pet)`,
errors1: `let x = 5\nprint(y)`,
errors2: `let a = [1,2,3]\nprint(a[5])`,
errors3: `print("hi" - 1)`,
errors4: `fn f( { }`,
errors5: `while true { }`,
errors6: `fn r(n) => r(n+1)\nr(0)`,
errors7: `x = 3`,
errors8: `print("unclosed)`,
misc: `print(0.1 + 0.2, 7 / 2, -7 % 3, [1, "a", nil, true], type(print))
let l = [3,1,2]
l[0] = 10
print(l, l[-1], len("héllo"), "a" < "b", not true or false)
print("brace \\{literal\\}", "nested {len("abc")}")
let i = 0
while true { i += 1; if i > 4 { break } }
print(i, has([1,2], 2), max(3, 9, 4), min([5,2]), join(["a","b"], "-"))
print(range(10, 0, -3), reverse("abc"), upper("x"), num("42") + 1)`
};
for (const [k, src] of Object.entries(cases)) {
  const r = S.run(src, { maxSteps: 200000 });
  console.log("== " + k);
  console.log(r.output.join("\n"));
  if (!r.ok) console.log(`!! line ${r.line}: ${r.error}`);
}
