// Indigent VM, in Java — runs seeds, Indigent's compiled programs.
//
// This is the only part of Indigent written in another language. It contains the Indigent VM (a stack
// machine with 60 instructions, its own call stack, and checks for list bounds, tal overflow,
// division by zero, nis/tov promises and call depth), a disassembler, and a small host that runs
// compiler.seed — the Indigent compiler, written in Indigent and compiled by itself — to turn Indigent
// source into seeds. No libraries beyond the standard JDK.
//
//   javac IndigentVM.java
//   java IndigentVM run   program.ind [input text]     compile with compiler.seed, then run
//   java IndigentVM run   program.seed [input text]
//   java IndigentVM build program.ind [-o out.seed]
//   java IndigentVM dis   program.ind|program.seed
//   java IndigentVM verify program.seed               (check a seed without running it)
//   java IndigentVM build compiler.ind -o compiler.seed  (the compiler rebuilds itself)
//   add --max-steps N to stop a program after N steps
//
// Every seed is verified before it runs, with the same rules and messages as indigent.js: see verify().
//
// compiler.seed is looked for in $INDIGENT_HOME, next to IndigentVM.class, then in the current folder.

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
import java.math.BigInteger;
import java.util.function.Consumer;

public final class IndigentVM {

  // ===================================================================== errors
  static final class IndigentError extends RuntimeException {
    final String kind;
    Integer line;
    boolean blameCaller;
    List<Object[]> trace = new ArrayList<>();
    IndigentError(String kind, String msg) { super(msg, null, false, false); this.kind = kind; }
  }
  static final class SeedError extends RuntimeException {
    SeedError(String msg) { super(msg, null, false, false); }
  }
  static final class CompileError extends RuntimeException {
    final int line, col;
    CompileError(String msg, int line, int col) { super(msg, null, false, false); this.line = line; this.col = col; }
  }

  // ===================================================================== seeds
  static final class TypeD { String k, unit; int elem = -1, key = -1, val = -1, ret = -1; String name; String[] fieldNames; int[] fieldTypes, params; }
  // a function value: which function, and the values it keeps from where it was made
  static final class Clo { final int fi; final Object[] caps; Clo(int fi, Object[] caps) { this.fi = fi; this.caps = caps; } }
  static final class Fn { String name, shortName, kind; int params, slots, ret; int[] code, lines, ptypes; String[] names; }
  static final class Seed { List<String> needs; TypeD[] types; Object[] consts; Fn[] fns; }
  static final int SEED_VERSION = 7, MAX_DEPTH = 10000;
  // Everything a program can do outside its own memory is an ability it must list in its seed and the
  // host must grant. Nothing is granted by default, and a seed naming an ability this VM doesn't know
  // is refused, so new abilities can be added later without old VMs granting them by accident.
  static final List<String> ABILITIES = Arrays.asList("input", "output", "draw");
  // Limits that keep a hostile program or seed from exhausting the host. The same numbers are in indigent.js.
  static final int MAX_TEXT = 16777216, MAX_LIST = 16777216, MAX_NEST = 1000;
  static final long MAX_ALLOC = 536870912L;
  static final int L_TYPES = 65536, L_CONSTS = 1048576, L_FNS = 65536, L_CODE = 4194304, L_TOTAL = 16777216,
    L_SLOTS = 65535, L_PARAMS = 255, L_STACK = 4096;

  static final String[] OPS = { "HALT", "CONST", "INT", "POP", "DUP", "DUP2", "LOAD", "STORE", "GETF", "SETF", "GETI", "SETI", "LEN", "SLICE",
    "ADDI", "SUBI", "MULI", "DIVI", "MODI", "NEGI", "ADDR", "SUBR", "MULR", "DIVR", "MODR", "NEGR",
    "CONCAT", "LT", "LE", "GT", "GE", "EQ", "NE", "EQD", "NED", "NOT", "JMP", "JF", "JT", "JFK", "JTK",
    "CALL", "RET", "RETV", "CALLB", "STR", "STRN", "LIST", "MAKE", "COPY", "SETALL", "FILL",
    "SAY", "WRITE", "TOINT", "PARSEI", "PARSER", "FAIL", "STEPCHK", "RANGETEST",
    "KNEW", "KGET", "KSET", "KHAS", "KDEL", "KKEYS", "KVALS", "KGETOR", "KCLEAR", "CLOS", "CALLV", "TOREAL", "WIDEN" };
  static final int[] ARITY = { 0, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 2, 0, 0, 3, 1, 1, 2, 2, 1, 0, 1, 0, 0, 0, 0, 0, 2, 0, 4,
    2, 0, 0, 0, 0, 1, 1, 0, 0, 2, 1, 0, 0 };
  static final int HALT = 0, CONST = 1, INT = 2, POP = 3, DUP = 4, DUP2 = 5, LOAD = 6, STORE = 7, GETF = 8, SETF = 9, GETI = 10, SETI = 11,
    LEN = 12, SLICE = 13, ADDI = 14, SUBI = 15, MULI = 16, DIVI = 17, MODI = 18, NEGI = 19, ADDR = 20, SUBR = 21, MULR = 22, DIVR = 23,
    MODR = 24, NEGR = 25, CONCAT = 26, LT = 27, LE = 28, GT = 29, GE = 30, EQ = 31, NE = 32, EQD = 33, NED = 34, NOT = 35, JMP = 36,
    JF = 37, JT = 38, JFK = 39, JTK = 40, CALL = 41, RET = 42, RETV = 43, CALLB = 44, STR = 45, STRN = 46, LIST = 47, MAKE = 48,
    COPY = 49, SETALL = 50, FILL = 51, SAY = 52, WRITE = 53, TOINT = 54, PARSEI = 55, PARSER = 56, FAIL = 57, STEPCHK = 58, RANGETEST = 59,
    KNEW = 60, KGET = 61, KSET = 62, KHAS = 63, KDEL = 64, KKEYS = 65, KVALS = 66, KGETOR = 67, KCLEAR = 68, CLOS = 69, CALLV = 70, TOREAL = 71, WIDEN = 72;
  static final String[] BUILTINS = { "io.input", "math.sqrt", "math.floor", "math.ceil", "math.round", "math.pow", "math.absi", "math.absr",
    "math.maxi", "math.mini", "math.maxr", "math.minr", "s.upper", "s.lower", "s.trim", "s.has", "s.starts", "s.ends", "s.find", "s.replace",
    "s.repeat", "s.split", "l.has", "l.find", "l.join", "l.add", "l.insert", "l.remove", "l.pop", "l.clear", "l.reversed", "l.sorted",
    "l.sumi", "l.sumr", "l.min", "l.max",
    "z.of", "z.toi", "z.add", "z.sub", "z.mul", "z.div", "z.mod", "z.neg", "z.cmp", "z.pow", "z.gcd", "z.isqrt", "z.abs", "z.tor", "z.ofr", "z.parse",
    "q.ofz", "q.make", "q.add", "q.sub", "q.mul", "q.div", "q.neg", "q.cmp", "q.pow", "q.abs", "q.floor", "q.trunc", "q.num", "q.den", "q.tor", "q.ofr", "q.parse",
    "b.and", "b.or", "b.xor", "b.not", "b.shl", "b.shr", "b.count", "b.len",
    "zb.and", "zb.or", "zb.xor", "zb.not", "zb.shl", "zb.shr", "zb.count", "zb.len",
    "math.log", "math.exp", "math.sin", "math.cos", "math.tan", "math.atan", "math.atan2", "l.sumz", "l.sumq",
    "v.make", "v.x", "v.y", "v.z", "v.add", "v.sub", "v.neg", "v.scale", "v.rscale", "v.div", "v.dot", "v.cross", "v.len", "v.unit", "l.sumv",
    "r.make", "r.dek", "r.tal", "r.gau", "r.dir", "g.sphere", "g.box", "g.line", "g.point", "g.frame", "g.plot" };

  // ---- a strict JSON reader for seeds; anything malformed is an error
  static final class Json {
    final String s; int i;
    Json(String s) { this.s = s; }
    static Object parse(String s) {
      Json j = new Json(s);
      j.ws();
      Object v = j.value();
      j.ws();
      if (j.i != s.length()) throw new IllegalArgumentException("unexpected text after the seed");
      return v;
    }
    void ws() { while (i < s.length() && " \t\n\r".indexOf(s.charAt(i)) >= 0) i++; }
    char at() { if (i >= s.length()) throw new IllegalArgumentException("the seed ends too soon"); return s.charAt(i); }
    void word(String w) { if (!s.startsWith(w, i)) throw new IllegalArgumentException("bad word"); i += w.length(); }
    Object value() {
      char c = at();
      switch (c) {
        case '{': return obj();
        case '[': return arr();
        case '"': return str();
        case 't': word("true"); return Boolean.TRUE;
        case 'f': word("false"); return Boolean.FALSE;
        case 'n': word("null"); return null;
        default: return num();
      }
    }
    Map<String, Object> obj() {
      Map<String, Object> m = new LinkedHashMap<>();
      i++; ws();
      if (at() == '}') { i++; return m; }
      for (;;) {
        ws();
        if (at() != '"') throw new IllegalArgumentException("expected a key");
        String k = str(); ws();
        if (at() != ':') throw new IllegalArgumentException("expected :");
        i++; ws();
        m.put(k, value()); ws();
        char c = at(); i++;
        if (c == '}') return m;
        if (c != ',') throw new IllegalArgumentException("expected , or }");
      }
    }
    List<Object> arr() {
      List<Object> a = new ArrayList<>();
      i++; ws();
      if (at() == ']') { i++; return a; }
      for (;;) {
        ws(); a.add(value()); ws();
        char c = at(); i++;
        if (c == ']') return a;
        if (c != ',') throw new IllegalArgumentException("expected , or ]");
      }
    }
    String str() {
      i++;
      StringBuilder b = new StringBuilder();
      for (;;) {
        char c = at(); i++;
        if (c == '"') return b.toString();
        if (c < 0x20) throw new IllegalArgumentException("control character in text");
        if (c != '\\') { b.append(c); continue; }
        char e = at(); i++;
        switch (e) {
          case 'n': b.append('\n'); break;
          case 't': b.append('\t'); break;
          case 'r': b.append('\r'); break;
          case 'b': b.append('\b'); break;
          case 'f': b.append('\f'); break;
          case '"': case '\\': case '/': b.append(e); break;
          case 'u': {
            if (i + 4 > s.length()) throw new IllegalArgumentException("bad escape");
            String h = s.substring(i, i + 4);
            if (!h.matches("[0-9a-fA-F]{4}")) throw new IllegalArgumentException("bad escape");
            b.append((char) Integer.parseInt(h, 16)); i += 4; break;
          }
          default: throw new IllegalArgumentException("bad escape");
        }
      }
    }
    static final java.util.regex.Pattern NUM = java.util.regex.Pattern.compile("-?(0|[1-9][0-9]*)(\\.[0-9]+)?([eE][+-]?[0-9]+)?");
    Double num() {
      int st = i;
      while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++;
      String t = s.substring(st, i);
      if (!NUM.matcher(t).matches()) throw new IllegalArgumentException("bad number");
      return Double.valueOf(t);
    }
  }

  // parses seed text without letting it build anything but plain data
  static Object parseSeed(String text) {
    if (text.length() > 268435456) throw new SeedError("this seed is too big");
    int d = 0;
    boolean in = false;
    for (int i = 0; i < text.length(); i++) {
      char ch = text.charAt(i);
      if (in) { if (ch == '\\') i++; else if (ch == '"') in = false; continue; }
      if (ch == '"') in = true;
      else if (ch == '[' || ch == '{') { if (++d > 32) throw new SeedError("this seed is nested too deeply"); }
      else if (ch == ']' || ch == '}') d--;
    }
    try { return Json.parse(text); } catch (RuntimeException e) { throw new SeedError("this isn't a readable Indigent seed"); }
  }
  static Seed loadSeed(String text) { return verify(parseSeed(text)); }

  // ===================================================================== the seed verifier
  // A seed may come from anywhere, so nothing in it is trusted. Before a seed runs, verify() checks
  // its whole structure and then follows every path through every function, tracking the kind of
  // value in each stack position and slot: I tal, R dek, B vis, T ser, N nothing, L(x) a list of x,
  // Sn the kel of type n. A seed that could misuse a value, read outside its slots, stack, constants
  // or types, jump into the middle of an instruction, or run past its end is refused. The rules and
  // messages are the same as verify() in indigent.js, so both VMs refuse the same seeds.
  static boolean whole(Object x) { if (!(x instanceof Double)) return false; double v = (Double) x; return !Double.isInfinite(v) && v == Math.rint(v); }
  static int iv(Object x) { return (int) (double) (Double) x; }
  static boolean numr(String r) { return "I".equals(r) || "R".equals(r); }
  static boolean fits(String v, String w) { return v.equals(w) || ("I".equals(v) && "R".equals(w)); }
  static String lub(String a, String b) { return a.equals(b) ? a : numr(a) && numr(b) ? "R" : null; }
  static boolean isListR(String r) { return r.startsWith("L("); }
  static String elemOf(String r) { return r.substring(2, r.length() - 1); }
  static SeedError broken(String m) { return new SeedError("this seed is broken: " + m); }
  @SuppressWarnings("unchecked")
  static String jsStr(Object v) {
    if (v == null) return "null";
    if (v instanceof Double) return n((Double) v);
    if (v instanceof List) {
      StringBuilder b = new StringBuilder();
      List<Object> xs = (List<Object>) v;
      for (int i = 0; i < xs.size(); i++) { if (i > 0) b.append(','); if (xs.get(i) != null) b.append(jsStr(xs.get(i))); }
      return b.toString();
    }
    if (v instanceof Map) return "[object Object]";
    return String.valueOf(v);
  }

  @SuppressWarnings("unchecked")
  static Seed verify(Object raw) {
    if (!(raw instanceof Map)) throw new SeedError("this isn't an Indigent seed");
    Map<String, Object> m = (Map<String, Object>) raw;
    if (!"indigent-seed".equals(m.get("magic"))) throw new SeedError("this isn't an Indigent seed");
    Object ver = m.get("version");
    if (!(ver instanceof Double) || (Double) ver != SEED_VERSION) {
      String vs = m.containsKey("version") ? jsStr(ver) : "undefined";
      throw new SeedError("this seed is version " + cut(vs, 20) + "; this VM runs version " + SEED_VERSION + " — rebuild it from its source");
    }
    Object t0 = m.get("types"), c0 = m.get("consts"), f0 = m.get("fns");
    if (!(t0 instanceof List) || !(c0 instanceof List) || !(f0 instanceof List)) throw broken("types, consts and fns must be lists");
    List<Object> types0 = (List<Object>) t0, consts0 = (List<Object>) c0, fns0 = (List<Object>) f0;
    if (types0.size() > L_TYPES || consts0.size() > L_CONSTS || fns0.size() > L_FNS) throw broken("it is too big");
    Object n0 = m.get("needs");
    if (!(n0 instanceof List) || ((List<Object>) n0).size() > 16) throw broken("needs must be a list of abilities");
    List<String> needs = new ArrayList<>();
    for (Object a : (List<Object>) n0) {
      if (!(a instanceof String) || !ABILITIES.contains(a)) throw broken("it needs " + (a instanceof String ? "'" + cut((String) a, 40) + "'" : "something") + ", which this VM doesn't know");
      if (needs.contains(a)) throw broken("it lists '" + a + "' twice");
      needs.add((String) a);
    }
    if (fns0.isEmpty()) throw broken("it has no functions");

    // ---- types
    final int nT = types0.size();
    java.util.function.Predicate<Object> isT = x -> whole(x) && (Double) x >= 0 && (Double) x < nT;
    TypeD[] types = new TypeD[nT];
    for (int i = 0; i < nT; i++) {
      Object o = types0.get(i);
      if (!(o instanceof Map)) throw broken("type " + i + " isn't a type");
      Map<String, Object> d = (Map<String, Object>) o;
      Object k = d.get("k");
      TypeD t = new TypeD();
      if ("int".equals(k) || "real".equals(k) || "vec".equals(k)) {
        t.k = (String) k;
        if (d.containsKey("unit")) {
          Object u = d.get("unit");
          if (!(u instanceof String) || ((String) u).length() > 200) throw broken("type " + i + " has a bad unit");
          t.unit = (String) u;
        }
      } else if ("bool".equals(k) || "text".equals(k) || "nothing".equals(k) || "zan".equals(k) || "sef".equals(k) || "rng".equals(k)) t.k = (String) k;
      else if ("list".equals(k)) {
        Object e = d.get("elem");
        if (!isT.test(e)) throw broken("type " + i + " has a bad item type");
        t.k = "list"; t.elem = iv(e);
      } else if ("map".equals(k)) {
        Object ky = d.get("key"), v = d.get("val");
        if (!isT.test(ky) || !isT.test(v)) throw broken("type " + i + " is a bad kor");
        t.k = "map"; t.key = iv(ky); t.val = iv(v);
      } else if ("fn".equals(k)) {
        Object ps = d.get("params"), r = d.get("ret");
        boolean ok = ps instanceof List && ((List<Object>) ps).size() <= L_PARAMS && isT.test(r);
        if (ok) for (Object o2 : (List<Object>) ps) if (!isT.test(o2)) ok = false;
        if (!ok) throw broken("type " + i + " is a bad function type");
        List<Object> pl = (List<Object>) ps;
        t.k = "fn"; t.ret = iv(r); t.params = new int[pl.size()];
        for (int q = 0; q < pl.size(); q++) t.params[q] = iv(pl.get(q));
      } else if ("shape".equals(k)) {
        Object name = d.get("name"), fields = d.get("fields");
        if (!(name instanceof String) || ((String) name).length() > 200 || !(fields instanceof List) || ((List<Object>) fields).size() > 4096) throw broken("type " + i + " is a bad kel");
        List<Object> fs = (List<Object>) fields;
        t.k = "shape"; t.name = (String) name; t.fieldNames = new String[fs.size()]; t.fieldTypes = new int[fs.size()];
        for (int f = 0; f < fs.size(); f++) {
          Object fo = fs.get(f);
          if (!(fo instanceof List) || ((List<Object>) fo).size() != 2) throw broken("type " + i + " has a bad field");
          List<Object> pair = (List<Object>) fo;
          if (!(pair.get(0) instanceof String) || ((String) pair.get(0)).length() > 200 || !isT.test(pair.get(1))) throw broken("type " + i + " has a bad field");
          t.fieldNames[f] = (String) pair.get(0); t.fieldTypes[f] = iv(pair.get(1));
        }
      } else throw broken("type " + i + " has an unknown kind");
      types[i] = t;
    }
    // A kel may hold a list of itself (a tree), but no kel may hold itself directly, and no list
    // may be a list of itself: such values would be infinitely big.
    for (String kind : new String[] { "shape", "list", "map", "fn" }) {
      byte[] st = new byte[nT];
      for (int s0 = 0; s0 < nT; s0++) {
        ArrayDeque<int[]> stack = new ArrayDeque<>();
        if (enterT(s0, types, st, stack)) {
          while (!stack.isEmpty()) {
            int[] top = stack.peekLast();
            int[] edges = edgesOf(types[top[0]], kind);
            if (top[1] < edges.length) enterT(edges[top[1]++], types, st, stack);
            else { st[top[0]] = 2; stack.pollLast(); }
          }
        }
      }
    }
    // A list, kor or function type may not contain itself except through a kel, may nest at most 64
    // deep, and its written form is capped, so checking it can never take more than a little time.
    int[] ld = new int[nT];
    double[] rl = new double[nT];
    byte[] seen = new byte[nT];
    for (int s0 = 0; s0 < nT; s0++) {
      if (seen[s0] != 0) continue;
      ArrayDeque<int[]> stack = new ArrayDeque<>();
      stack.addLast(new int[] { s0, 0 });
      seen[s0] = 1;
      while (!stack.isEmpty()) {
        int[] top = stack.peekLast();
        int i = top[0];
        int[] kids = inside(types[i]);
        if (top[1] < kids.length) {
          int j = kids[top[1]++];
          if (seen[j] == 1) throw broken("type " + j + " contains itself");
          if (seen[j] == 0) { seen[j] = 1; stack.addLast(new int[] { j, 0 }); }
          continue;
        }
        stack.pollLast();
        seen[i] = 2;
        int dd = 0;
        double nn = "shape".equals(types[i].k) ? 2 + String.valueOf(i).length() : 1;
        if (kids.length > 0) { nn = 3 + kids.length; for (int j : kids) { dd = Math.max(dd, ld[j]); nn += rl[j]; } dd += 1; }
        ld[i] = dd; rl[i] = nn;
        if (dd > 64) throw broken("type " + i + " is nested too deeply");
        if (nn > 16384) throw broken("type " + i + " is too big");
      }
    }
    for (int i = 0; i < nT; i++) {
      TypeD d = types[i];
      int[] inner = "list".equals(d.k) ? new int[] { d.elem } : "map".equals(d.k) ? new int[] { d.key, d.val } : "fn".equals(d.k) ? d.params : "shape".equals(d.k) ? d.fieldTypes : new int[0];
      for (int j : inner) if ("nothing".equals(types[j].k)) throw broken("type " + i + " holds nothing");
      if ("map".equals(d.k)) { String kk = types[d.key].k; if (!kk.equals("int") && !kk.equals("bool") && !kk.equals("text") && !kk.equals("zan")) throw broken("type " + i + " is a kor whose keys aren't tal, vis, ser or zan"); }
    }
    String[] REP = new String[nT];
    for (int i = 0; i < nT; i++) rep(types, REP, i);

    // ---- constants
    Object[] consts = new Object[consts0.size()];
    String[] CR = new String[consts.length];
    for (int i = 0; i < consts.length; i++) {
      Object c = consts0.get(i);
      if (c instanceof Double && !((Double) c).isInfinite() && !((Double) c).isNaN()) CR[i] = "R";
      else if (c instanceof String) CR[i] = "T";
      else if (c instanceof Boolean) CR[i] = "B";
      else if (c instanceof Map && ((Map<String, Object>) c).size() == 1 && ((Map<String, Object>) c).get("tal") instanceof String
        && ((String) ((Map<String, Object>) c).get("tal")).matches("-?(0|[1-9][0-9]{0,18})")
        && new java.math.BigInteger((String) ((Map<String, Object>) c).get("tal")).bitLength() <= 63) {
        // a tal too big for an instruction is written {"tal":"digits"}
        CR[i] = "I"; c = Long.parseLong((String) ((Map<String, Object>) c).get("tal"));
      }
      else if (c instanceof Map && ((Map<String, Object>) c).size() == 1 && ((Map<String, Object>) c).get("zan") instanceof String
        && ((String) ((Map<String, Object>) c).get("zan")).length() <= 400000 && ((String) ((Map<String, Object>) c).get("zan")).matches("-?(0|[1-9][0-9]*)")
        && new BigInteger((String) ((Map<String, Object>) c).get("zan")).abs().bitLength() <= MAX_ZBITS) {
        // a zan is written {"zan":"digits"}
        CR[i] = "Z"; c = new BigInteger((String) ((Map<String, Object>) c).get("zan"));
      }
      else if (c instanceof Map && ((Map<String, Object>) c).size() == 1 && ((Map<String, Object>) c).get("sef") instanceof String
        && ((String) ((Map<String, Object>) c).get("sef")).length() <= 400000 && ((String) ((Map<String, Object>) c).get("sef")).matches("-?(0|[1-9][0-9]*)/[1-9][0-9]*")
        && sefConst((String) ((Map<String, Object>) c).get("sef")) != null) {
        // a sef is written {"sef":"n/d"}
        CR[i] = "Q"; c = sefConst((String) ((Map<String, Object>) c).get("sef"));
      }
      else throw broken("constant " + i + " isn't a number, text, tal, zan, sef or ya/nai");
      consts[i] = c;
    }

    // ---- functions
    long total = 0;
    Fn[] fns = new Fn[fns0.size()];
    for (int fi = 0; fi < fns.length; fi++) {
      Object fo = fns0.get(fi);
      if (!(fo instanceof Map)) throw broken("function " + fi + " isn't a function");
      Map<String, Object> f = (Map<String, Object>) fo;
      Object name = f.get("name"), shrt = f.get("short"), kind = f.get("kind"), params = f.get("params"), slots = f.get("slots");
      Object code = f.get("code"), lines = f.get("lines"), names = f.get("names"), ptypes = f.get("ptypes"), ret = f.get("ret");
      if (!(name instanceof String) || !(shrt instanceof String) || ((String) name).length() > 400 || ((String) shrt).length() > 400) throw broken("function " + fi + " has a bad name");
      if (!Arrays.asList("main", "fn", "method", "init").contains(kind)) throw broken("function " + fi + " has an unknown kind");
      if (!whole(params) || (Double) params < 0 || (Double) params > L_PARAMS) throw broken("function " + fi + " has a bad parameter count");
      if (!whole(slots) || (Double) slots < (Double) params || (Double) slots > L_SLOTS) throw broken("function " + fi + " has a bad slot count");
      if (!(code instanceof List) || ((List<Object>) code).isEmpty() || ((List<Object>) code).size() > L_CODE) throw broken("function " + fi + " has bad code");
      List<Object> cl = (List<Object>) code;
      if (!(lines instanceof List) || ((List<Object>) lines).size() != cl.size()) throw broken("function " + fi + " has bad line numbers");
      int np = iv(params), ns = iv(slots);
      boolean namesOk = names instanceof List && ((List<Object>) names).size() == ns;
      if (namesOk) for (Object o : (List<Object>) names) if (!(o instanceof String) || ((String) o).length() > 400) namesOk = false;
      if (!namesOk) throw broken("function " + fi + " has bad slot names");
      boolean ptOk = ptypes instanceof List && ((List<Object>) ptypes).size() == np;
      if (ptOk) for (Object o : (List<Object>) ptypes) if (!isT.test(o)) ptOk = false;
      if (!ptOk) throw broken("function " + fi + " has bad parameter types");
      if (!isT.test(ret)) throw broken("function " + fi + " has a bad result type");
      Fn fn = new Fn();
      fn.ptypes = new int[np];
      for (int i = 0; i < np; i++) fn.ptypes[i] = iv(((List<Object>) ptypes).get(i));
      for (int t : fn.ptypes) if ("nothing".equals(types[t].k)) throw broken("function " + fi + " takes nothing as a value");
      fn.code = new int[cl.size()];
      for (int i = 0; i < cl.size(); i++) {
        Object x = cl.get(i);
        if (!whole(x) || (Double) x < -2147483648.0 || (Double) x > 2147483647.0) throw broken("function " + fi + " has code that isn't whole numbers");
        fn.code[i] = iv(x);
      }
      List<Object> ll = (List<Object>) lines;
      fn.lines = new int[ll.size()];
      for (int i = 0; i < ll.size(); i++) {
        Object x = ll.get(i);
        if (!whole(x) || (Double) x < 0 || (Double) x > 2147483647.0) throw broken("function " + fi + " has bad line numbers");
        fn.lines[i] = iv(x);
      }
      total += fn.code.length;
      if (total > L_TOTAL) throw broken("it has too much code");
      fn.name = (String) name; fn.shortName = (String) shrt; fn.kind = (String) kind; fn.params = np; fn.slots = ns; fn.ret = iv(ret);
      fn.names = ((List<Object>) names).toArray(new String[0]);
      fns[fi] = fn;
    }
    if (!"main".equals(fns[0].kind) || fns[0].params != 0 || !"nothing".equals(types[fns[0].ret].k)) throw broken("function 0 must be the top level");
    for (Fn f : fns) verifyCode(f, fns, types, REP, consts, CR, needs);
    Seed seed = new Seed();
    seed.needs = needs; seed.types = types; seed.consts = consts; seed.fns = fns;
    return seed;
  }
  static boolean enterT(int i, TypeD[] types, byte[] st, ArrayDeque<int[]> stack) {
    if (st[i] == 2) return false;
    if (st[i] == 1) throw broken("type " + i + " contains itself");
    st[i] = 1;
    stack.addLast(new int[] { i, 0 });
    return true;
  }
  static int[] edgesOf(TypeD d, String kind) {
    if (!kind.equals(d.k)) return new int[0];
    return "shape".equals(kind) ? d.fieldTypes : inside(d);
  }
  // the types a list, kor or function type is made of (a kel is named, so it stops the chain)
  static int[] inside(TypeD d) {
    switch (d.k) {
      case "list": return new int[] { d.elem };
      case "map": return new int[] { d.key, d.val };
      case "fn": { int[] r = Arrays.copyOf(d.params, d.params.length + 1); r[d.params.length] = d.ret; return r; }
      default: return new int[0];
    }
  }
  static boolean isMapR(String r) { return r.startsWith("K("); }
  static boolean isFnR(String r) { return r.startsWith("F("); }
  static boolean holdsFn(String r) { return r.contains("F("); }
  // splits r's inside at the given marks, skipping anything in brackets
  static ArrayList<String> splitTop(String r, String marks) {
    ArrayList<String> out = new ArrayList<>();
    int depth = 0, from = 2;
    for (int i = 2; i < r.length() - 1; i++) {
      char ch = r.charAt(i);
      if (ch == '(') depth++;
      else if (ch == ')') depth--;
      else if (depth == 0 && marks.indexOf(ch) >= 0) { out.add(r.substring(from, i)); from = i + 1; }
    }
    out.add(r.substring(from, r.length() - 1));
    return out;
  }
  static String rep(TypeD[] types, String[] REP, int i) {
    if (REP[i] != null) return REP[i];
    TypeD d = types[i];
    String r;
    switch (d.k) {
      case "list": r = "L(" + rep(types, REP, d.elem) + ")"; break;
      case "map": r = "K(" + rep(types, REP, d.key) + "|" + rep(types, REP, d.val) + ")"; break;
      case "fn": {
        StringBuilder b = new StringBuilder("F(");
        for (int q = 0; q < d.params.length; q++) { if (q > 0) b.append(','); b.append(rep(types, REP, d.params[q])); }
        r = b.append('>').append(rep(types, REP, d.ret)).append(')').toString();
        break;
      }
      case "shape": r = "S" + i; break;
      case "int": r = "I"; break;
      case "real": r = "R"; break;
      case "bool": r = "B"; break;
      case "text": r = "T"; break;
      case "zan": r = "Z"; break;
      case "sef": r = "Q"; break;
      case "vec": r = "V"; break;
      case "rng": r = "G"; break;
      default: r = "N";
    }
    return REP[i] = r;
  }

  static final class VState { ArrayList<String> s; String[] l; VState(ArrayList<String> s, String[] l) { this.s = s; this.l = l; } }
  static final Map<String, Integer> BNEED = new HashMap<>();
  static final Map<String, String[]> BSIG = new HashMap<>();
  static {
    String[] two = { "math.pow", "math.maxi", "math.mini", "math.maxr", "math.minr", "s.has", "s.starts", "s.ends", "s.find", "s.repeat", "s.split",
      "l.has", "l.find", "l.join", "l.add", "l.remove" };
    for (String b : two) BNEED.put(b, 2);
    BNEED.put("io.input", 0); BNEED.put("s.replace", 3); BNEED.put("l.insert", 3);
    // the exact-number, bit and elementary built-ins: name, result, then each value
    String[][] xsig = {
      { "z.of", "Z", "I" }, { "z.toi", "I", "Z" }, { "z.add", "Z", "Z", "Z" }, { "z.sub", "Z", "Z", "Z" }, { "z.mul", "Z", "Z", "Z" },
      { "z.div", "Z", "Z", "Z" }, { "z.mod", "Z", "Z", "Z" }, { "z.neg", "Z", "Z" }, { "z.cmp", "I", "Z", "Z" }, { "z.pow", "Z", "Z", "I" },
      { "z.gcd", "Z", "Z", "Z" }, { "z.isqrt", "Z", "Z" }, { "z.abs", "Z", "Z" }, { "z.tor", "R", "Z" }, { "z.ofr", "Z", "n" }, { "z.parse", "Z", "T" },
      { "q.ofz", "Q", "Z" }, { "q.make", "Q", "Z", "Z" }, { "q.add", "Q", "Q", "Q" }, { "q.sub", "Q", "Q", "Q" }, { "q.mul", "Q", "Q", "Q" },
      { "q.div", "Q", "Q", "Q" }, { "q.neg", "Q", "Q" }, { "q.cmp", "I", "Q", "Q" }, { "q.pow", "Q", "Q", "I" }, { "q.abs", "Q", "Q" },
      { "q.floor", "Z", "Q" }, { "q.trunc", "Z", "Q" }, { "q.num", "Z", "Q" }, { "q.den", "Z", "Q" }, { "q.tor", "R", "Q" }, { "q.ofr", "Q", "n" },
      { "q.parse", "Q", "T" },
      { "b.and", "I", "I", "I" }, { "b.or", "I", "I", "I" }, { "b.xor", "I", "I", "I" }, { "b.not", "I", "I" }, { "b.shl", "I", "I", "I" },
      { "b.shr", "I", "I", "I" }, { "b.count", "I", "I" }, { "b.len", "I", "I" },
      { "zb.and", "Z", "Z", "Z" }, { "zb.or", "Z", "Z", "Z" }, { "zb.xor", "Z", "Z", "Z" }, { "zb.not", "Z", "Z" }, { "zb.shl", "Z", "Z", "I" },
      { "zb.shr", "Z", "Z", "I" }, { "zb.count", "I", "Z" }, { "zb.len", "I", "Z" },
      { "math.log", "R", "n" }, { "math.exp", "R", "n" }, { "math.sin", "R", "n" }, { "math.cos", "R", "n" }, { "math.tan", "R", "n" },
      { "math.atan", "R", "n" }, { "math.atan2", "R", "n", "n" },
      { "v.make", "V", "R", "R", "R" }, { "v.x", "R", "V" }, { "v.y", "R", "V" }, { "v.z", "R", "V" }, { "v.add", "V", "V", "V" },
      { "v.sub", "V", "V", "V" }, { "v.neg", "V", "V" }, { "v.scale", "V", "V", "R" }, { "v.rscale", "V", "R", "V" }, { "v.div", "V", "V", "R" },
      { "v.dot", "R", "V", "V" }, { "v.cross", "V", "V", "V" }, { "v.len", "R", "V" }, { "v.unit", "V", "V" },
      { "r.make", "G", "I" }, { "r.dek", "R", "G" }, { "r.tal", "I", "G", "I", "I" }, { "r.gau", "R", "G" }, { "r.dir", "V", "G" },
      { "g.sphere", "N", "V", "R", "T" }, { "g.box", "N", "V", "V", "T" }, { "g.line", "N", "V", "V", "T" }, { "g.point", "N", "V", "T" },
      { "g.frame", "N" }, { "g.plot", "N", "T", "R", "R" } };
    for (String[] x : xsig) { BSIG.put(x[0], x); BNEED.put(x[0], x.length - 2); }
    // name, result, then each value: "n" means any number
    String[][] sig = { { "io.input", "T" }, { "math.sqrt", "R", "n" }, { "math.floor", "R", "n" }, { "math.ceil", "R", "n" }, { "math.round", "R", "n" },
      { "math.pow", "R", "n", "n" }, { "math.absi", "I", "I" }, { "math.absr", "R", "n" }, { "math.maxi", "I", "I", "I" }, { "math.mini", "I", "I", "I" },
      { "math.maxr", "R", "n", "n" }, { "math.minr", "R", "n", "n" }, { "s.upper", "T", "T" }, { "s.lower", "T", "T" }, { "s.trim", "T", "T" },
      { "s.has", "B", "T", "T" }, { "s.starts", "B", "T", "T" }, { "s.ends", "B", "T", "T" }, { "s.find", "I", "T", "T" },
      { "s.replace", "T", "T", "T", "T" }, { "s.repeat", "T", "T", "I" }, { "s.split", "L(T)", "T", "T" } };
    for (String[] x : sig) BSIG.put(x[0], x);
  }

  static void verifyCode(Fn f, Fn[] fns, TypeD[] types, String[] REP, Object[] consts, String[] CR, List<String> needs) {
    final int[] code = f.code;
    final int n = code.length;
    final String where0 = "in " + (f.name.length() > 60 ? f.name.substring(0, 60) : f.name) + ", at ";
    boolean[] start = new boolean[n];
    for (int pc = 0; pc < n;) {
      int op = code[pc];
      if (op < 0 || op >= ARITY.length) throw broken(where0 + pc + ": unknown instruction " + op);
      if (pc + ARITY[op] > n - 1) throw broken(where0 + pc + ": an instruction is cut off");
      start[pc] = true;
      pc += 1 + ARITY[op];
    }
    final String retR = REP[f.ret];
    VState[] states = new VState[n];
    ArrayList<Integer> work = new ArrayList<>();
    String[] l0 = new String[f.slots];
    for (int i = 0; i < f.ptypes.length; i++) l0[i] = REP[f.ptypes[i]];
    enterV(0, new VState(new ArrayList<>(), l0), 0, states, work, start, where0);
    while (!work.isEmpty()) {
      final int pc = work.remove(work.size() - 1);
      VState st = new VState(new ArrayList<>(states[pc].s), states[pc].l.clone());
      int op = code[pc];
      int a = pc + 1 < n ? code[pc + 1] : 0, b = pc + 2 < n ? code[pc + 2] : 0, c = pc + 3 < n ? code[pc + 3] : 0;
      String w = where0 + pc + ": ";
      int next = pc + 1 + ARITY[op];
      boolean falls = true;
      switch (op) {
        case HALT: falls = false; break;
        case CONST: if (a < 0 || a >= consts.length) throw broken(w + "constant " + a + " doesn't exist"); push(st, CR[a], w); break;
        case INT: push(st, "I", w); break;
        case POP: pop(st, w); break;
        case DUP: { String v = pop(st, w); push(st, v, w); push(st, v, w); break; }
        case DUP2: { String y = pop(st, w), x = pop(st, w); push(st, x, w); push(st, y, w); push(st, x, w); push(st, y, w); break; }
        case LOAD: { String v = st.l[slot(f, a, w)]; if (v == null) throw broken(w + "slot " + a + " may be read before it is given a value"); push(st, v, w); break; }
        case STORE: { int sl = slot(f, a, w); st.l[sl] = pop(st, w); break; }
        case GETF: { TypeD d = shape(types, pop(st, w), w); if (a < 0 || a >= d.fieldTypes.length) throw broken(w + "field " + a + " doesn't exist"); push(st, REP[d.fieldTypes[a]], w); break; }
        case SETF: {
          String v = pop(st, w); TypeD d = shape(types, pop(st, w), w);
          if (a < 0 || a >= d.fieldTypes.length) throw broken(w + "field " + a + " doesn't exist");
          if (!fits(v, REP[d.fieldTypes[a]])) throw broken(w + "a field gets the wrong kind of value");
          break;
        }
        case GETI: { want(st, "I", w); String o = pop(st, w); if ("T".equals(o)) push(st, "T", w); else if (isListR(o)) push(st, elemOf(o), w); else throw broken(w + "can't index " + o); break; }
        case SETI: { String v = pop(st, w); want(st, "I", w); String o = pop(st, w); if (!isListR(o) || !fits(v, elemOf(o))) throw broken(w + "a list item gets the wrong kind of value"); break; }
        case LEN: { String o = pop(st, w); if (!"T".equals(o) && !isListR(o) && !isMapR(o)) throw broken(w + o + " has no size"); push(st, "I", w); break; }
        case SLICE: { want(st, "I", w); want(st, "I", w); String o = pop(st, w); typ(b, types, w); if (!"T".equals(o) && !(isListR(o) && REP[b].equals(o))) throw broken(w + "a slice's type doesn't match its value"); push(st, o, w); break; }
        case ADDI: case SUBI: case MULI: case DIVI: case MODI: want(st, "I", w); want(st, "I", w); push(st, "I", w); break;
        case NEGI: want(st, "I", w); push(st, "I", w); break;
        case ADDR: case SUBR: case MULR: case DIVR: case MODR: num(st, w); num(st, w); push(st, "R", w); break;
        case NEGR: num(st, w); push(st, "R", w); break;
        case CONCAT: want(st, "T", w); want(st, "T", w); push(st, "T", w); break;
        case LT: case LE: case GT: case GE: { String y = pop(st, w), x = pop(st, w); if (!((numr(x) && numr(y)) || ("T".equals(x) && "T".equals(y)))) throw broken(w + "can't order " + x + " and " + y); push(st, "B", w); break; }
        case EQ: case NE: { String y = pop(st, w), x = pop(st, w); if (!((numr(x) && numr(y)) || (x.equals(y) && ("T".equals(x) || "B".equals(x))))) throw broken(w + "can't compare " + x + " and " + y); push(st, "B", w); break; }
        case EQD: case NED: { String r = REP[typ(a, types, w)]; if ("N".equals(r)) throw broken(w + "can't compare nothing"); if (holdsFn(r)) throw broken(w + "functions can't be compared"); want(st, r, w); want(st, r, w); push(st, "B", w); break; }
        case NOT: want(st, "B", w); push(st, "B", w); break;
        case JMP: enterV(a, st, pc, states, work, start, where0); falls = false; break;
        case JF: case JT: want(st, "B", w); enterV(a, st, pc, states, work, start, where0); break;
        case JFK: case JTK: { String v = pop(st, w); if (!"B".equals(v)) throw broken(w + "expected ya or nai"); st.s.add("B"); enterV(a, st, pc, states, work, start, where0); st.s.remove(st.s.size() - 1); break; }
        case CALL: {
          if (a < 0 || a >= fns.length) throw broken(w + "function " + a + " doesn't exist");
          Fn g = fns[a];
          if (b != g.params) throw broken(w + (g.name.length() > 60 ? g.name.substring(0, 60) : g.name) + " takes " + g.params + " values, not " + b);
          for (int i = g.params - 1; i >= 0; i--) want(st, REP[g.ptypes[i]], w);
          if (!"N".equals(REP[g.ret])) push(st, REP[g.ret], w);
          break;
        }
        case RET: if (!"N".equals(retR)) throw broken(w + "this function must give back a value"); falls = false; break;
        case RETV: if ("N".equals(retR)) throw broken(w + "this function gives back nothing"); want(st, retR, w); falls = false; break;
        case CALLB: {
          if (a < 0 || a >= BUILTINS.length) throw broken(w + "built-in " + a + " doesn't exist");
          String nm = BUILTINS[a];
          int k = b, et = c;
          if (et != -1) typ(et, types, w);
          if (nm.equals("io.input") && !needs.contains("input")) throw broken(w + "it reads input but doesn't list input in needs");
          if (nm.startsWith("g.") && !needs.contains("draw")) throw broken(w + "it draws but doesn't list draw in needs");
          int need = BNEED.getOrDefault(nm, 1);
          if (k != need) throw broken(w + nm + " takes " + need + " values, not " + k);
          if (nm.startsWith("l.")) {
            String[] args = new String[k];
            for (int i = k - 1; i >= 0; i--) args[i] = pop(st, w);
            String L = args[0];
            if (!isListR(L)) throw broken(w + nm + " needs a list");
            String e = elemOf(L);
            if (et == -1 || !REP[et].equals(e)) throw broken(w + nm + " is told the wrong item type");
            if ((nm.equals("l.has") || nm.equals("l.find")) && holdsFn(e)) throw broken(w + "functions can't be compared");
            String res;
            switch (nm) {
              case "l.has": if (!fits(args[1], e)) throw broken(w + "wrong kind of item"); res = "B"; break;
              case "l.find": if (!fits(args[1], e)) throw broken(w + "wrong kind of item"); res = "I"; break;
              case "l.join": if (!"T".equals(args[1])) throw broken(w + "join needs text"); res = "T"; break;
              case "l.add": if (!fits(args[1], e)) throw broken(w + "wrong kind of item"); res = null; break;
              case "l.insert": if (!"I".equals(args[1]) || !fits(args[2], e)) throw broken(w + "wrong kind of item"); res = null; break;
              case "l.remove": if (!"I".equals(args[1])) throw broken(w + "a position must be tal"); res = null; break;
              case "l.pop": res = e; break;
              case "l.clear": res = null; break;
              case "l.reversed": res = L; break;
              case "l.sorted": if (!(numr(e) || "T".equals(e) || "Z".equals(e) || "Q".equals(e))) throw broken(w + "only numbers and text can be sorted"); res = L; break;
              case "l.sumi": if (!"I".equals(e)) throw broken(w + "sumi needs tal items"); res = "I"; break;
              case "l.sumr": if (!numr(e)) throw broken(w + "sum needs numbers"); res = "R"; break;
              case "l.sumz": if (!"Z".equals(e)) throw broken(w + "sumz needs zan items"); res = "Z"; break;
              case "l.sumq": if (!"Q".equals(e)) throw broken(w + "sumq needs sef items"); res = "Q"; break;
              case "l.sumv": if (!"V".equals(e)) throw broken(w + "sumv needs tri items"); res = "V"; break;
              case "l.min": if (!(numr(e) || "Z".equals(e) || "Q".equals(e))) throw broken(w + "min needs numbers"); res = e; break;
              default: if (!(numr(e) || "Z".equals(e) || "Q".equals(e))) throw broken(w + "max needs numbers"); res = e; break;
            }
            if (res != null) push(st, res, w);
          } else {
            String[] sig = BSIG.get(nm);
            for (int i = sig.length - 1; i >= 2; i--) { if ("n".equals(sig[i])) num(st, w); else want(st, sig[i], w); }
            if (!"N".equals(sig[1])) push(st, sig[1], w);
          }
          break;
        }
        case STR: case STRN: { String r = REP[typ(a, types, w)]; if ("N".equals(r)) throw broken(w + "can't show nothing"); want(st, r, w); push(st, "T", w); break; }
        case LIST: {
          String r = REP[typ(b, types, w)];
          if (!isListR(r)) throw broken(w + "LIST needs a list type");
          if (a < 0 || a > st.s.size()) throw broken(w + "LIST takes more items than the stack has");
          for (int i = 0; i < a; i++) want(st, elemOf(r), w);
          push(st, r, w);
          break;
        }
        case MAKE: {
          TypeD d = types[typ(a, types, w)];
          if (!"shape".equals(d.k) || b != d.fieldTypes.length) throw broken(w + "MAKE needs a kel and its field count");
          for (int i = d.fieldTypes.length - 1; i >= 0; i--) want(st, REP[d.fieldTypes[i]], w);
          push(st, REP[a], w);
          break;
        }
        case COPY: { String r = REP[typ(a, types, w)], v = pop(st, w); if (!fits(v, r)) throw broken(w + "COPY is told the wrong type"); push(st, v, w); break; }
        case SETALL: { String v = pop(st, w), o = pop(st, w); if (v.charAt(0) != 'S' || !v.equals(o)) throw broken(w + "SETALL needs two of the same kel"); break; }
        case FILL: { String r = REP[typ(a, types, w)]; if ("N".equals(r)) throw broken(w + "can't fill with nothing"); want(st, r, w); want(st, "I", w); push(st, "L(" + r + ")", w); break; }
        case SAY: case WRITE: if (!needs.contains("output")) throw broken(w + "it writes output but doesn't list output in needs"); want(st, "T", w); break;
        case TOINT: num(st, w); push(st, "I", w); break;
        case TOREAL: case WIDEN: want(st, "I", w); push(st, "R", w); break;
        case PARSEI: want(st, "T", w); push(st, "I", w); break;
        case PARSER: want(st, "T", w); push(st, "R", w); break;
        case FAIL: if (a < 0 || a >= consts.length || !"T".equals(CR[a])) throw broken(w + "FAIL needs a kind written as text"); want(st, "T", w); falls = false; break;
        case STEPCHK: want(st, "I", w); break;
        case RANGETEST:
          for (int x : new int[] { a, b, c }) { String v = st.l[slot(f, x, w)]; if (!"I".equals(v)) throw broken(w + "slot " + x + " must hold a tal here"); }
          push(st, "B", w);
          break;
        case KNEW: {
          String r = REP[typ(b, types, w)];
          if (!isMapR(r)) throw broken(w + "KNEW needs a kor type");
          if (a < 0 || 2L * a > st.s.size()) throw broken(w + "KNEW takes more items than the stack has");
          ArrayList<String> kv = splitTop(r, "|");
          for (int i = 0; i < a; i++) { want(st, kv.get(1), w); want(st, kv.get(0), w); }
          push(st, r, w);
          break;
        }
        case KGET: case KHAS: case KDEL: {
          String k = pop(st, w), m = pop(st, w);
          if (!isMapR(m)) throw broken(w + "expected a kor but the stack has " + m);
          ArrayList<String> kv = splitTop(m, "|");
          if (!fits(k, kv.get(0))) throw broken(w + "a kor gets the wrong kind of key");
          if (op == KGET) push(st, kv.get(1), w); else if (op == KHAS) push(st, "B", w);
          break;
        }
        case KSET: case KGETOR: {
          String v = pop(st, w), k = pop(st, w), m = pop(st, w);
          if (!isMapR(m)) throw broken(w + "expected a kor but the stack has " + m);
          ArrayList<String> kv = splitTop(m, "|");
          if (!fits(k, kv.get(0)) || !fits(v, kv.get(1))) throw broken(w + "a kor gets the wrong kind of key or value");
          if (op == KGETOR) push(st, kv.get(1), w);
          break;
        }
        case KKEYS: case KVALS: {
          String m = pop(st, w);
          if (!isMapR(m)) throw broken(w + "expected a kor but the stack has " + m);
          ArrayList<String> kv = splitTop(m, "|");
          String r = REP[typ(a, types, w)];
          if (!r.equals("L(" + (op == KKEYS ? kv.get(0) : kv.get(1)) + ")")) throw broken(w + (op == KKEYS ? "KKEYS" : "KVALS") + " is told the wrong list type");
          push(st, r, w);
          break;
        }
        case KCLEAR: { String m = pop(st, w); if (!isMapR(m)) throw broken(w + "expected a kor but the stack has " + m); break; }
        case CLOS: {
          if (a < 1 || a >= fns.length || !"fn".equals(fns[a].kind)) throw broken(w + "function " + a + " can't be used as a value");
          Fn g = fns[a];
          if (b < 0 || b > g.params) throw broken(w + "CLOS keeps more values than the function takes");
          for (int i = b - 1; i >= 0; i--) want(st, REP[g.ptypes[i]], w);
          StringBuilder r = new StringBuilder("F(");
          for (int i = b; i < g.params; i++) { if (i > b) r.append(','); r.append(REP[g.ptypes[i]]); }
          push(st, r.append('>').append(REP[g.ret]).append(')').toString(), w);
          break;
        }
        case CALLV: {
          if (a < 0 || a > L_PARAMS || a + 1 > st.s.size()) throw broken(w + "CALLV takes more values than the stack has");
          String fr = st.s.get(st.s.size() - 1 - a);
          if (!isFnR(fr)) throw broken(w + "expected a function but the stack has " + fr);
          ArrayList<String> p = splitTop(fr, ",>");
          String ret = p.remove(p.size() - 1);
          if (p.size() == 1 && p.get(0).isEmpty()) p.clear();
          if (p.size() != a) throw broken(w + "this function takes " + p.size() + " values, not " + a);
          for (int i = a - 1; i >= 0; i--) want(st, p.get(i), w);
          pop(st, w);
          if (!"N".equals(ret)) push(st, ret, w);
          break;
        }
        default: throw broken(w + "unknown instruction " + op);
      }
      if (falls) { if (next >= n) throw broken(w + "the code can run past its end"); enterV(next, st, pc, states, work, start, where0); }
    }
  }
  static void enterV(int pc, VState st, int from, VState[] states, ArrayList<Integer> work, boolean[] start, String where0) {
    if (pc < 0 || pc >= states.length || !start[pc]) throw broken(where0 + from + ": a jump to " + pc + " doesn't land on an instruction");
    VState old = states[pc];
    if (old == null) { states[pc] = new VState(new ArrayList<>(st.s), st.l.clone()); work.add(pc); return; }
    if (old.s.size() != st.s.size()) throw broken(where0 + pc + ": paths arrive with different stack heights");
    boolean changed = false;
    for (int i = 0; i < old.s.size(); i++) {
      String m = lub(old.s.get(i), st.s.get(i));
      if (m == null) throw broken(where0 + pc + ": paths arrive with different kinds of values on the stack");
      if (!m.equals(old.s.get(i))) { old.s.set(i, m); changed = true; }
    }
    for (int i = 0; i < old.l.length; i++) {
      if (old.l[i] == null) continue;
      String m = st.l[i] == null ? null : lub(old.l[i], st.l[i]);
      if (m == null || !m.equals(old.l[i])) { old.l[i] = m; changed = true; }
    }
    if (changed) work.add(pc);
  }
  static String pop(VState st, String w) { if (st.s.isEmpty()) throw broken(w + "the stack runs empty"); return st.s.remove(st.s.size() - 1); }
  static void push(VState st, String v, String w) { st.s.add(v); if (st.s.size() > L_STACK) throw broken(w + "the stack grows too deep"); }
  static String want(VState st, String r, String w) { String v = pop(st, w); if (!fits(v, r)) throw broken(w + "expected " + r + " but the stack has " + v); return v; }
  static String num(VState st, String w) { String v = pop(st, w); if (!numr(v)) throw broken(w + "expected a number but the stack has " + v); return v; }
  static int typ(int x, TypeD[] types, String w) { if (x < 0 || x >= types.length) throw broken(w + "type " + x + " doesn't exist"); return x; }
  static int slot(Fn f, int x, String w) { if (x < 0 || x >= f.slots) throw broken(w + "slot " + x + " doesn't exist"); return x; }
  static TypeD shape(TypeD[] types, String v, String w) { if (v.charAt(0) != 'S') throw broken(w + "expected a kel but the stack has " + v); return types[Integer.parseInt(v.substring(1))]; }

  // ===================================================================== formatting
  static String fmtDouble(double x) {
    if (Double.isNaN(x)) return "nan";
    if (x == Double.POSITIVE_INFINITY) return "infinity";
    if (x == Double.NEGATIVE_INFINITY) return "-infinity";
    if (x == 0) return "0";
    // shortest digits that read back as x, each try rounded exactly from x's true value
    // (as JavaScript does: the fewest digits; of those, the closest to x; of two as close, the even)
    java.math.BigDecimal exact = new java.math.BigDecimal(Math.abs(x)), r = null;
    for (int p = 1; p <= 17 && r == null; p++) {
      for (java.math.RoundingMode mode : new java.math.RoundingMode[] { java.math.RoundingMode.HALF_EVEN, java.math.RoundingMode.FLOOR, java.math.RoundingMode.CEILING }) {
        java.math.BigDecimal c = exact.round(new java.math.MathContext(p, mode));
        if (c.doubleValue() != Math.abs(x)) continue;
        if (r == null) { r = c; continue; }
        int cmp = c.subtract(exact).abs().compareTo(r.subtract(exact).abs());
        if (cmp < 0 || (cmp == 0 && !c.unscaledValue().testBit(0) && r.unscaledValue().testBit(0))) r = c;
      }
    }
    boolean neg = x < 0;
    String d = r.unscaledValue().toString().replaceAll("0+$", "");
    if (d.isEmpty()) d = "0";
    int ex = r.precision() - r.scale() - 1;
    String body;
    if (ex >= 15 || ex < -5) body = d.charAt(0) + (d.length() > 1 ? "." + d.substring(1) : "") + "e" + ex;
    else if (ex >= 0) body = d.length() <= ex + 1 ? d + "0".repeat(ex + 1 - d.length()) : d.substring(0, ex + 1) + "." + d.substring(ex + 1);
    else body = "0." + "0".repeat(-ex - 1) + d;
    return (neg ? "-" : "") + body;
  }
  // how a whole number is shown inside messages
  static String n(double v) { return (v == Math.rint(v) && Math.abs(v) < 9.007199254740992E15) ? Long.toString((long) v) : fmtDouble(v); }
  static String quote(String s) {
    StringBuilder b = new StringBuilder("\"");
    for (int i = 0; i < s.length(); i++) {
      char c = s.charAt(i);
      switch (c) {
        case '\\': b.append("\\\\"); break;
        case '"': b.append("\\\""); break;
        case '\n': b.append("\\n"); break;
        case '\t': b.append("\\t"); break;
        case '\r': b.append("\\r"); break;
        default: b.append(c);
      }
    }
    return b.append('"').toString();
  }
  static String typeName(TypeD[] types, int id) {
    TypeD d = types[id];
    switch (d.k) {
      case "list": return "[" + typeName(types, d.elem) + "]";
      case "map": return "[" + typeName(types, d.key) + " -> " + typeName(types, d.val) + "]";
      case "fn": {
        StringBuilder b = new StringBuilder("olo(");
        for (int i = 0; i < d.params.length; i++) { if (i > 0) b.append(", "); b.append(typeName(types, d.params[i])); }
        b.append(')');
        if (!"nothing".equals(types[d.ret].k)) b.append(" ru ").append(typeName(types, d.ret));
        return b.toString();
      }
      case "shape": return d.name;
      case "int": return d.unit == null ? "tal" : "tal " + d.unit;
      case "real": return d.unit == null ? "dek" : "dek " + d.unit;
      case "bool": return "vis";
      case "text": return "ser";
      default: return d.k;
    }
  }
  static IndigentError tooDeep() { return rt("ArgumentError", "this value holds itself, or is nested more than 1000 levels deep, so it can't be shown, compared or copied"); }
  static IndigentError tooLong() { return rt("OutOfMemoryError", "this text would be too long (over 16777216 characters)"); }
  static IndigentError listFull() { return rt("OutOfMemoryError", "this list would be too long (over 16777216 items)"); }
  static String fmtV(TypeD[] types, int id, Object v, boolean nested) { return fmtV(types, id, v, nested, 0); }
  // writing a big zan out in digits takes time that grows with the square of its size: STR charges it
  static final ThreadLocal<Long> FMT_WORK = ThreadLocal.withInitial(() -> 0L);
  static long textWork(BigInteger z) { long w = (z.bitLength() + 63) >> 6; return w > 16 ? (w * w) >> 6 : 0; }
  @SuppressWarnings("unchecked")
  static String fmtV(TypeD[] types, int id, Object v, boolean nested, int depth) {
    if (depth > MAX_NEST) throw tooDeep();
    TypeD d = types[id];
    switch (d.k) {
      case "int": return d.unit == null ? Long.toString((Long) v) : Long.toString((Long) v) + " " + d.unit;
      case "real": return d.unit == null ? fmtDouble(toR(v)) : fmtDouble(toR(v)) + " " + d.unit;
      case "bool": return (Boolean) v ? "ya" : "nai";
      case "text": return nested ? quote((String) v) : (String) v;
      case "zan": FMT_WORK.set(FMT_WORK.get() + textWork((BigInteger) v)); return v.toString();
      case "sef": FMT_WORK.set(FMT_WORK.get() + textWork(((Sef) v).n) + textWork(((Sef) v).d)); return v.toString();
      case "vec": { Tri t = (Tri) v; return "(" + fmtDouble(t.x) + ", " + fmtDouble(t.y) + ", " + fmtDouble(t.z) + ")" + (d.unit == null ? "" : " " + d.unit); }
      case "rng": return "zar";
      case "list": {
        StringBuilder b = new StringBuilder("[");
        List<Object> xs = (List<Object>) v;
        long n = 2;
        for (int i = 0; i < xs.size(); i++) {
          String p = fmtV(types, d.elem, xs.get(i), true, depth + 1);
          n += p.length() + 2;
          if (n > MAX_TEXT) throw tooLong();
          if (i > 0) b.append(", ");
          b.append(p);
        }
        return b.append(']').toString();
      }
      case "shape": {
        StringBuilder b = new StringBuilder(d.name).append('(');
        Object[] o = (Object[]) v;
        for (int i = 0; i < d.fieldNames.length; i++) {
          if (i > 0) b.append(", ");
          b.append(d.fieldNames[i]).append(": ").append(fmtV(types, d.fieldTypes[i], o[i], true, depth + 1));
        }
        return b.append(')').toString();
      }
      case "map": {
        Map<Object, Object> m = (Map<Object, Object>) v;
        if (m.isEmpty()) return "[->]";
        StringBuilder b = new StringBuilder("[");
        long n = 2;
        boolean firstP = true;
        for (Map.Entry<Object, Object> e : m.entrySet()) {
          String p = fmtV(types, d.key, e.getKey(), true, depth + 1) + " -> " + fmtV(types, d.val, e.getValue(), true, depth + 1);
          n += p.length() + 2;
          if (n > MAX_TEXT) throw tooLong();
          if (!firstP) b.append(", ");
          firstP = false;
          b.append(p);
        }
        return b.append(']').toString();
      }
      case "fn": return "<" + typeName(types, id) + ">";
    }
    return "?";
  }
  static Object copyV(TypeD[] types, int id, Object v) {
    TypeD d = types[id];
    if (!"shape".equals(d.k)) return v;
    Object[] o = (Object[]) v, r = new Object[o.length];
    for (int i = 0; i < o.length; i++) r[i] = copyV(types, d.fieldTypes[i], o[i]);
    return r;
  }
  static Object cloneV(TypeD[] types, int id, Object v) { return cloneV(types, id, v, 0); }
  @SuppressWarnings("unchecked")
  static Object cloneV(TypeD[] types, int id, Object v, int depth) {
    if (depth > MAX_NEST) throw tooDeep();
    TypeD d = types[id];
    if ("list".equals(d.k)) {
      List<Object> xs = (List<Object>) v, r = new ArrayList<>(xs.size());
      for (Object x : xs) r.add(cloneV(types, d.elem, x, depth + 1));
      return r;
    }
    if ("shape".equals(d.k)) {
      Object[] o = (Object[]) v, r = new Object[o.length];
      for (int i = 0; i < o.length; i++) r[i] = cloneV(types, d.fieldTypes[i], o[i], depth + 1);
      return r;
    }
    if ("map".equals(d.k)) {
      LinkedHashMap<Object, Object> r = new LinkedHashMap<>();
      for (Map.Entry<Object, Object> e : ((Map<Object, Object>) v).entrySet()) r.put(e.getKey(), cloneV(types, d.val, e.getValue(), depth + 1));
      return r;
    }
    return v;
  }
  static boolean eqV(TypeD[] types, int id, Object a, Object b) { return eqV(types, id, a, b, 0); }
  @SuppressWarnings("unchecked")
  static boolean eqV(TypeD[] types, int id, Object a, Object b, int depth) {
    if (depth > MAX_NEST) throw tooDeep();
    TypeD d = types[id];
    if ("zan".equals(d.k) || "sef".equals(d.k)) return a.equals(b);
    if ("vec".equals(d.k)) { Tri p = (Tri) a, q = (Tri) b; return p.x == q.x && p.y == q.y && p.z == q.z; }
    if ("rng".equals(d.k)) return a == b;
    if ("list".equals(d.k)) {
      if (a == b) return true;
      List<Object> x = (List<Object>) a, y = (List<Object>) b;
      if (x.size() != y.size()) return false;
      for (int i = 0; i < x.size(); i++) if (!eqV(types, d.elem, x.get(i), y.get(i), depth + 1)) return false;
      return true;
    }
    if ("shape".equals(d.k)) {
      Object[] x = (Object[]) a, y = (Object[]) b;
      for (int i = 0; i < d.fieldTypes.length; i++) if (!eqV(types, d.fieldTypes[i], x[i], y[i], depth + 1)) return false;
      return true;
    }
    if ("map".equals(d.k)) {
      if (a == b) return true;
      Map<Object, Object> x = (Map<Object, Object>) a, y = (Map<Object, Object>) b;
      if (x.size() != y.size()) return false;
      for (Map.Entry<Object, Object> e : x.entrySet()) if (!y.containsKey(e.getKey()) || !eqV(types, d.val, e.getValue(), y.get(e.getKey()), depth + 1)) return false;
      return true;
    }
    if ("int".equals(d.k) || "real".equals(d.k)) return ncmp(a, b) == 0;
    return same(a, b);
  }
  // how many items v holds, counting nested lists and kels, stopping once past cap
  @SuppressWarnings("unchecked")
  static long cellsOf(TypeD[] types, int id, Object v, long cap, int depth) {
    if (depth > MAX_NEST) throw tooDeep();
    TypeD d = types[id];
    if ("list".equals(d.k)) { List<Object> xs = (List<Object>) v; long n = xs.size(); for (int i = 0; i < xs.size() && n <= cap; i++) n += cellsOf(types, d.elem, xs.get(i), cap - n, depth + 1); return n; }
    if ("shape".equals(d.k)) { Object[] o = (Object[]) v; long n = 1; for (int i = 0; i < d.fieldTypes.length && n <= cap; i++) n += cellsOf(types, d.fieldTypes[i], o[i], cap - n, depth + 1); return n; }
    if ("map".equals(d.k)) { Map<Object, Object> m = (Map<Object, Object>) v; long n = 2L * m.size(); for (Object x : m.values()) { if (n > cap) break; n += cellsOf(types, d.val, x, cap - n, depth + 1); } return n; }
    return 1;
  }
  static boolean same(Object a, Object b) {
    if (a instanceof Number) return ncmp(a, b) == 0;
    return a.equals(b);
  }
  // ---- numbers: a tal is a Long, a dek a Double; a dek place may also hold a tal
  static final double TWO63 = 9.223372036854775808E18;
  // a tal used as a dek must be exactly a dek; tu dek rounds on purpose
  static double toR(Object x) {
    if (x instanceof Double) return (Double) x;
    long l = (Long) x;
    double d = (double) l;
    if (d == TWO63 || (long) d != l) throw rt("PrecisionError", l + " can't be a dek exactly — write tu dek to round it on purpose");
    return d;
  }
  // compares two numbers exactly: -1, 0, 1, or 2 when one is nan
  static int ncmp(Object a, Object b) {
    if (a instanceof Long && b instanceof Long) return Long.compare((Long) a, (Long) b);
    if (a instanceof Double && b instanceof Double) {
      double x = (Double) a, y = (Double) b;
      return Double.isNaN(x) || Double.isNaN(y) ? 2 : x < y ? -1 : x > y ? 1 : 0;
    }
    if (a instanceof Long) return cmpLD((Long) a, (Double) b);
    int r = cmpLD((Long) b, (Double) a);
    return r == 2 ? 2 : -r;
  }
  static int cmpLD(long l, double d) {
    if (Double.isNaN(d)) return 2;
    if (d >= TWO63) return -1;
    if (d < -TWO63) return 1;
    long t = (long) d;
    if (l != t) return l < t ? -1 : 1;
    double frac = d - (double) t;
    return frac > 0 ? -1 : frac < 0 ? 1 : 0;
  }
  static long addI(long a, long b) { long r = a + b; if (((a ^ r) & (b ^ r)) < 0) throw overflow(); return r; }
  static long subI(long a, long b) { long r = a - b; if (((a ^ b) & (a ^ r)) < 0) throw overflow(); return r; }
  static long mulI(long a, long b) { try { return Math.multiplyExact(a, b); } catch (ArithmeticException e) { throw overflow(); } }

  // ===================================================================== runtime helpers
  static IndigentError rt(String kind, String msg) { return new IndigentError(kind, msg); }
  static IndigentError overflow() { return rt("OverflowError", "the result doesn't fit in a tal (from -9223372036854775808 to 9223372036854775807)"); }
  static boolean ws(char c) { return c == ' ' || c == '\t' || c == '\n' || c == 0x0B || c == '\f' || c == '\r'; }
  static String trimWs(String s) {
    int a = 0, b = s.length();
    while (a < b && ws(s.charAt(a))) a++;
    while (b > a && ws(s.charAt(b - 1))) b--;
    return s.substring(a, b);
  }
  static boolean wholeNumberText(String s) {
    int i = 0, n = s.length();
    while (i < n && ws(s.charAt(i))) i++;
    if (i < n && (s.charAt(i) == '+' || s.charAt(i) == '-')) i++;
    int d = i;
    while (i < n && s.charAt(i) >= '0' && s.charAt(i) <= '9') i++;
    if (i == d) return false;
    while (i < n && ws(s.charAt(i))) i++;
    return i == n;
  }
  static long textToInt(String o) {
    if (!wholeNumberText(o)) throw rt("ParseError", cut(quote(o), 220) + " isn't a whole number");
    String t = trimWs(o);
    java.math.BigInteger v = new java.math.BigInteger(t.startsWith("+") ? t.substring(1) : t);
    if (v.bitLength() > 63) throw rt("OverflowError", cut(t, 200) + " doesn't fit in a tal");
    return v.longValue();
  }
  static double textToReal(String o) {
    String s = trimWs(o);
    boolean ok = !s.isEmpty(), digit = false;
    for (int i = 0; i < s.length() && ok; i++) {
      char c = s.charAt(i);
      if ("0123456789+-.eE".indexOf(c) < 0) ok = false;
      if (c >= '0' && c <= '9') digit = true;
    }
    if (ok && digit) { try { return Double.parseDouble(s); } catch (NumberFormatException e) { /* falls through */ } }
    throw rt("ParseError", cut(quote(o), 220) + " isn't a number");
  }
  static String cut(String s, int n) { return s.length() > n ? s.substring(0, n) : s; }
  static double roundAway(double x) {
    if (Double.isNaN(x) || Double.isInfinite(x) || Math.abs(x) >= 4.503599627370496E15) return x;
    return x < 0 ? -(double) Math.round(-x) : (double) Math.round(x);
  }
  static String upper(String s) {
    StringBuilder b = new StringBuilder(s.length());
    for (int i = 0; i < s.length(); i++) { char c = s.charAt(i); b.append(c >= 'a' && c <= 'z' ? (char) (c - 32) : c); }
    return b.toString();
  }
  static String lower(String s) {
    StringBuilder b = new StringBuilder(s.length());
    for (int i = 0; i < s.length(); i++) { char c = s.charAt(i); b.append(c >= 'A' && c <= 'Z' ? (char) (c + 32) : c); }
    return b.toString();
  }
  static List<Object> split(String s, String sep) {
    List<Object> r = new ArrayList<>();
    if (sep.isEmpty()) { r.add(s); return r; }
    int from = 0;
    for (;;) {
      int at = s.indexOf(sep, from);
      if (at < 0) { r.add(s.substring(from)); return r; }
      r.add(s.substring(from, at));
      from = at + sep.length();
    }
  }
  static String what(Object o) { return o instanceof String ? "text" : "list"; }
  static int size(Object o) { return o instanceof String ? ((String) o).length() : o instanceof Map ? ((Map<?, ?>) o).size() : ((List<?>) o).size(); }
  // kor keys: a tal is kept as a plain whole number, so 0 and -0 are one key
  static Object key(Object k) { return k; }
  static String keyText(Object k) {
    if (k instanceof String) { String s = (String) k; return quote(s.length() > 200 ? s.substring(0, 200) + "…" : s); }
    if (k instanceof Boolean) return (Boolean) k ? "ya" : "nai";
    return k.toString();
  }
  static IndigentError noKey(Object k) { return rt("KeyError", "the kor has no key " + keyText(k)); }
  static int cmp(Object a, Object b) {
    if (a instanceof BigInteger) return ((BigInteger) a).compareTo((BigInteger) b);
    if (a instanceof Sef) return cmpQ((Sef) a, (Sef) b);
    if (a instanceof Number) { int r = ncmp(a, b); return r == 2 ? 0 : r; }
    int c = ((String) a).compareTo((String) b);
    return c < 0 ? -1 : c > 0 ? 1 : 0;
  }
  static boolean less(Object a, Object b) {
    if (a instanceof Number) return ncmp(a, b) == -1;
    return ((String) a).compareTo((String) b) < 0;
  }

  // ===================================================================== the Indigent VM
  static final class Frame {
    final Fn fn; final Object[] locals; int pc; final int callLine;
    Frame(Fn fn, Object[] locals, int callLine) { this.fn = fn; this.locals = locals; this.callLine = callLine; }
  }

  final Seed seed;
  final Consumer<String> out;
  final String input;
  long steps, alloc;
  // counts what a run creates in bulk, so one program can't take all the host's memory
  void spend(long k) { if ((alloc += k) > MAX_ALLOC) throw rt("OutOfMemoryError", "this program has made more than 536870912 characters and items — it ran out of memory"); }

  IndigentVM(Seed seed, Consumer<String> out, String input) { this.seed = seed; this.out = out; this.input = input == null ? "" : input; }

  // ===================================================================== simulation
  // tri: a 3D vector of dek, immutable; every operation in the same order as the JavaScript VM
  static final class Tri { final double x, y, z; Tri(double x, double y, double z) { this.x = x; this.y = y; this.z = z; } }
  static double triLen(Tri v) { return Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z); }
  // zar: xoshiro128** seeded by splitmix32
  static final class Zar { final int[] s = new int[4]; }
  static Zar zarOf(long seed) {
    int lo = (int) seed, hi = (int) (seed >>> 32);
    int[] st = { lo ^ (hi * 0x632BE5AB) };
    Zar r = new Zar();
    for (int i = 0; i < 4; i++) {
      st[0] += 0x9E3779B9; int z = st[0];
      z = (z ^ (z >>> 16)) * 0x85EBCA6B; z = (z ^ (z >>> 13)) * 0xC2B2AE35;
      r.s[i] = z ^ (z >>> 16);
    }
    if ((r.s[0] | r.s[1] | r.s[2] | r.s[3]) == 0) r.s[0] = 1;
    return r;
  }
  static long zarNext(Zar r) {
    int[] s = r.s;
    int res = Integer.rotateLeft(s[1] * 5, 7) * 9, t = s[1] << 9;
    s[2] ^= s[0]; s[3] ^= s[1]; s[1] ^= s[2]; s[0] ^= s[3]; s[2] ^= t; s[3] = Integer.rotateLeft(s[3], 11);
    return res & 0xffffffffL;
  }
  static double zarDek(Zar r) { long a = zarNext(r) >>> 5, b = zarNext(r) >>> 6; return (a * 67108864.0 + b) / 9007199254740992.0; }
  static final double TWO_PI = 6.283185307179586;
  static final Map<String, String> COLOURS = new HashMap<>();
  static {
    String[] cs = { "red", "#e5484d", "orange", "#f76b15", "yellow", "#ffc53d", "green", "#30a46c", "teal", "#12a594", "cyan", "#00a2c7", "blue", "#3e63dd",
      "purple", "#8e4ec6", "pink", "#d6409f", "brown", "#a18072", "white", "#ffffff", "gray", "#8b8d98", "grey", "#8b8d98", "black", "#111111" };
    for (int i = 0; i < cs.length; i += 2) COLOURS.put(cs[i], cs[i + 1]);
  }
  static String colourOf(String c) {
    String k = c.toLowerCase(Locale.ROOT);
    if (COLOURS.containsKey(k)) return COLOURS.get(k);
    if (k.matches("#[0-9a-f]{6}")) return k;
    throw rt("ArgumentError", cut(quote(c), 60) + " isn't a colour: use a name such as \"blue\", or \"#rrggbb\"");
  }
  static final int MAX_FRAME = 100000;
  Consumer<String> draw = null;
  List<String> fs = new ArrayList<>(), fp = new ArrayList<>();
  static String drawNum(double x, String what) { if (Double.isNaN(x) || Double.isInfinite(x)) throw rt("ArgumentError", "can't draw " + what + " at " + fmtDouble(x)); return fmtDouble(x); }
  static String triText(Tri v, String what) { return drawNum(v.x, what) + "," + drawNum(v.y, what) + "," + drawNum(v.z, what); }
  void drawItem(String text) {
    if (fs.size() + fp.size() >= MAX_FRAME) throw rt("ArgumentError", "a frame can hold at most " + MAX_FRAME + " shapes and plot points — show it with gor.kar() first");
    spend(text.length()); fs.add(text);
  }
  // a frame is one line of JSON, written the same way by both VMs
  void drawFrame() {
    String line = "{\"s\":[" + String.join(",", fs) + "],\"p\":[" + String.join(",", fp) + "]}";
    fs = new ArrayList<>(); fp = new ArrayList<>();
    if (draw != null) draw.accept(line);
  }
  // after a run that ended well, whatever is still drawn becomes the last frame
  void endFrames() { if (!fs.isEmpty() || !fp.isEmpty()) drawFrame(); }
  static final java.util.regex.Pattern PLOT_NAME = java.util.regex.Pattern.compile("[A-Za-z0-9 _.,:;()+\\-*/=<>!?%#&@^~\\[\\]{}|]{1,64}");
  Object simbuiltin(String nm, Object[] a) {
    switch (nm) {
      case "v.make": return new Tri((Double) a[0], (Double) a[1], (Double) a[2]);
      case "v.x": return ((Tri) a[0]).x;
      case "v.y": return ((Tri) a[0]).y;
      case "v.z": return ((Tri) a[0]).z;
      case "v.add": { Tri p = (Tri) a[0], q = (Tri) a[1]; return new Tri(p.x + q.x, p.y + q.y, p.z + q.z); }
      case "v.sub": { Tri p = (Tri) a[0], q = (Tri) a[1]; return new Tri(p.x - q.x, p.y - q.y, p.z - q.z); }
      case "v.neg": { Tri p = (Tri) a[0]; return new Tri(-p.x, -p.y, -p.z); }
      case "v.scale": { Tri p = (Tri) a[0]; double k = (Double) a[1]; return new Tri(p.x * k, p.y * k, p.z * k); }
      case "v.rscale": { double k = (Double) a[0]; Tri p = (Tri) a[1]; return new Tri(k * p.x, k * p.y, k * p.z); }
      case "v.div": { Tri p = (Tri) a[0]; double k = (Double) a[1]; return new Tri(p.x / k, p.y / k, p.z / k); }
      case "v.dot": { Tri p = (Tri) a[0], q = (Tri) a[1]; return p.x * q.x + p.y * q.y + p.z * q.z; }
      case "v.cross": { Tri p = (Tri) a[0], q = (Tri) a[1]; return new Tri(p.y * q.z - p.z * q.y, p.z * q.x - p.x * q.z, p.x * q.y - p.y * q.x); }
      case "v.len": return triLen((Tri) a[0]);
      case "v.unit": {
        Tri v = (Tri) a[0]; double l = triLen(v);
        if (!(l > 0) || l == Double.POSITIVE_INFINITY) throw rt("ArgumentError", "a tri of length " + fmtDouble(l) + " has no direction");
        return new Tri(v.x / l, v.y / l, v.z / l);
      }
      case "l.sumv": { double x = 0, y = 0, z = 0; for (Object o : (List<?>) a[0]) { Tri v = (Tri) o; x += v.x; y += v.y; z += v.z; } return new Tri(x, y, z); }
      case "r.make": return zarOf((Long) a[0]);
      case "r.dek": return zarDek((Zar) a[0]);
      case "r.tal": {
        Zar r = (Zar) a[0]; long lo = (Long) a[1], hi = (Long) a[2];
        if (hi < lo) throw rt("ArgumentError", "ati!(" + lo + ", " + hi + ") needs the first to be no bigger than the second");
        BigInteger n = BigInteger.valueOf(hi).subtract(BigInteger.valueOf(lo)).add(BigInteger.ONE);
        if (n.compareTo(BigInteger.ONE.shiftLeft(32)) <= 0) {
          long m = n.longValue(), lim = (4294967296L / m) * m;
          long x = zarNext(r); while (x >= lim) x = zarNext(r);
          return lo + x % m;
        }
        BigInteger lim = BigInteger.ONE.shiftLeft(64).divide(n).multiply(n);
        for (;;) {
          BigInteger x = BigInteger.valueOf(zarNext(r)).shiftLeft(32).or(BigInteger.valueOf(zarNext(r)));
          if (x.compareTo(lim) < 0) return BigInteger.valueOf(lo).add(x.mod(n)).longValue();
        }
      }
      case "r.gau": { Zar r = (Zar) a[0]; double u1 = 1 - zarDek(r), u2 = zarDek(r); return Math.sqrt(-2 * StrictMath.log(u1)) * StrictMath.cos(TWO_PI * u2); }
      case "r.dir": {
        Zar r = (Zar) a[0]; double z = 2 * zarDek(r) - 1, ph = TWO_PI * zarDek(r), q = Math.sqrt(Math.max(0, 1 - z * z));
        return new Tri(q * StrictMath.cos(ph), q * StrictMath.sin(ph), z);
      }
      case "g.sphere": {
        double rr = (Double) a[1];
        if (!(rr >= 0)) throw rt("ArgumentError", "a sphere's size must be 0 or more, not " + fmtDouble(rr));
        drawItem("[\"s\"," + triText((Tri) a[0], "a sphere") + "," + drawNum(rr, "a sphere") + ",\"" + colourOf((String) a[2]) + "\"]"); return null;
      }
      case "g.box": drawItem("[\"b\"," + triText((Tri) a[0], "a box") + "," + triText((Tri) a[1], "a box") + ",\"" + colourOf((String) a[2]) + "\"]"); return null;
      case "g.line": drawItem("[\"l\"," + triText((Tri) a[0], "a line") + "," + triText((Tri) a[1], "a line") + ",\"" + colourOf((String) a[2]) + "\"]"); return null;
      case "g.point": drawItem("[\"p\"," + triText((Tri) a[0], "a point") + ",\"" + colourOf((String) a[1]) + "\"]"); return null;
      case "g.frame": drawFrame(); return null;
      case "g.plot": {
        String name = (String) a[0];
        if (!PLOT_NAME.matcher(name).matches()) throw rt("ArgumentError", "a plot's name must be 1 to 64 letters, digits, spaces or marks (no quotes or backslashes)");
        if (fs.size() + fp.size() >= MAX_FRAME) throw rt("ArgumentError", "a frame can hold at most " + MAX_FRAME + " shapes and plot points — show it with gor.kar() first");
        String text = "[\"" + name + "\"," + drawNum((Double) a[1], "a plot point") + "," + drawNum((Double) a[2], "a plot point") + "]";
        spend(text.length()); fp.add(text); return null;
      }
      default: throw new IllegalStateException("no built-in " + nm);
    }
  }

  @SuppressWarnings("unchecked")
  Object builtin(int id, Object[] a, int t) {
    TypeD[] types = seed.types;
    switch (id) {
      case 0: return input;
      case 1: return Math.sqrt(toR(a[0]));
      case 2: return Math.floor(toR(a[0]));
      case 3: return Math.ceil(toR(a[0]));
      case 4: return roundAway(toR(a[0]));
      case 5: return StrictMath.pow(toR(a[0]), toR(a[1]));
      case 6: { long x = (Long) a[0]; return x < 0 ? subI(0, x) : x; }
      case 7: return Math.abs(toR(a[0]));
      case 8: { long x = (Long) a[0], y = (Long) a[1]; return x > y ? x : y; }
      case 9: { long x = (Long) a[0], y = (Long) a[1]; return x < y ? x : y; }
      case 10: { double x = toR(a[0]), y = toR(a[1]); return Double.isNaN(x) || Double.isNaN(y) ? Double.NaN : x > y ? x : y; }
      case 11: { double x = toR(a[0]), y = toR(a[1]); return Double.isNaN(x) || Double.isNaN(y) ? Double.NaN : x < y ? x : y; }
      case 12: return upper((String) a[0]);
      case 13: return lower((String) a[0]);
      case 14: return trimWs((String) a[0]);
      case 15: return ((String) a[0]).contains((String) a[1]);
      case 16: return ((String) a[0]).startsWith((String) a[1]);
      case 17: return ((String) a[0]).endsWith((String) a[1]);
      case 18: return (long) ((String) a[0]).indexOf((String) a[1]);
      case 19: {
        String s = (String) a[0], from = (String) a[1], to = (String) a[2];
        if (from.isEmpty()) throw rt("ArgumentError", "can't replace empty text");
        long hits = 0;
        for (int at = s.indexOf(from); at >= 0; at = s.indexOf(from, at + from.length())) hits++;
        long size = s.length() + hits * (to.length() - from.length());
        if (size > MAX_TEXT) throw tooLong();
        spend(size);
        return s.replace(from, to);
      }
      case 20: {
        long k = (Long) a[1];
        String s = (String) a[0];
        if (k < 0) throw rt("ArgumentError", "can't repeat text " + k + " times");
        if (s.isEmpty()) return "";
        if (k > MAX_TEXT || s.length() * k > MAX_TEXT) throw rt("OutOfMemoryError", "this text would be too long");
        spend((long) (s.length() * k));
        return s.repeat((int) k);
      }
      case 21: { List<Object> r = split((String) a[0], (String) a[1]); spend(r.size()); return r; }
      case 22: { for (Object x : (List<Object>) a[0]) if (eqV(types, t, x, a[1])) return true; return false; }
      case 23: {
        List<Object> xs = (List<Object>) a[0];
        for (int i = 0; i < xs.size(); i++) if (eqV(types, t, xs.get(i), a[1])) return (long) i;
        return -1L;
      }
      case 24: {
        StringBuilder b = new StringBuilder();
        List<Object> xs = (List<Object>) a[0];
        String sep = (String) a[1];
        long size = 0;
        for (int i = 0; i < xs.size(); i++) {
          String p = fmtV(types, t, xs.get(i), false);
          size += p.length() + sep.length();
          if (size > MAX_TEXT) throw tooLong();
          if (i > 0) b.append(sep);
          b.append(p);
        }
        spend(size);
        return b.toString();
      }
      case 25: { List<Object> xs = (List<Object>) a[0]; if (xs.size() >= MAX_LIST) throw listFull(); xs.add(a[1]); return null; }
      case 26: {
        List<Object> xs = (List<Object>) a[0];
        long at = (Long) a[1];
        if (at < 0 || at > xs.size()) throw rt("IndexError", "can't insert at " + at + " in a list of size " + xs.size());
        if (xs.size() >= MAX_LIST) throw listFull();
        xs.add((int) at, a[2]);
        return null;
      }
      case 27: {
        List<Object> xs = (List<Object>) a[0];
        long at = (Long) a[1];
        if (at < 0 || at >= xs.size()) throw rt("IndexError", "index " + at + " is outside the list (size " + xs.size() + ")");
        xs.remove((int) at);
        return null;
      }
      case 28: {
        List<Object> xs = (List<Object>) a[0];
        if (xs.isEmpty()) throw rt("EmptyListError", "can't pop from an empty list");
        return xs.remove(xs.size() - 1);
      }
      case 29: ((List<Object>) a[0]).clear(); return null;
      case 30: {
        List<Object> xs = (List<Object>) a[0];
        spend(xs.size());
        List<Object> r = new ArrayList<>(xs.size());
        for (int i = xs.size() - 1; i >= 0; i--) r.add(copyV(types, t, xs.get(i)));
        return r;
      }
      case 31: { spend(((List<Object>) a[0]).size()); List<Object> r = new ArrayList<>((List<Object>) a[0]); r.sort(IndigentVM::cmp); return r; }
      case 32: { long s = 0; for (Object x : (List<Object>) a[0]) s = addI(s, (Long) x); return s; }
      case 33: { double s = 0; for (Object x : (List<Object>) a[0]) s += toR(x); return s; }
      case 34: case 35: {
        List<Object> xs = (List<Object>) a[0];
        if (xs.isEmpty()) throw rt("EmptyListError", "can't take the " + (id == 34 ? "min" : "max") + " of an empty list");
        Object m = xs.get(0);
        if (m instanceof BigInteger || m instanceof Sef) {
          for (Object o : xs) { int c = cmp(o, m); if (id == 35 ? c > 0 : c < 0) m = o; }
          return m;
        }
        for (Object o : xs) {
          if (o instanceof Double && Double.isNaN((Double) o)) return Double.NaN;
          int c = ncmp(o, m);
          if (id == 35 ? c == 1 : c == -1) m = o;
        }
        return m;
      }
      default: return xbuiltin(BUILTINS[id], a);
    }
  }

  // ===================================================================== exact numbers
  // zan: a whole number of any size (BigInteger). sef: a fraction n/d, always reduced, d > 0. The
  // rules, limits, messages and step charges are the same as the JavaScript VM's, line for line.
  static final int MAX_ZBITS = 1048576;
  static final class Sef {
    final BigInteger n, d;
    Sef(BigInteger n, BigInteger d) { this.n = n; this.d = d; }
    @Override public boolean equals(Object o) { return o instanceof Sef && ((Sef) o).n.equals(n) && ((Sef) o).d.equals(d); }
    @Override public int hashCode() { return n.hashCode() * 31 + d.hashCode(); }
    @Override public String toString() { return d.equals(BigInteger.ONE) ? n.toString() : n + "/" + d; }
  }
  static Sef sefConst(String t) {
    int at = t.indexOf('/');
    BigInteger n = new BigInteger(t.substring(0, at)), d = new BigInteger(t.substring(at + 1));
    BigInteger g = n.gcd(d);
    if (!g.equals(BigInteger.ONE)) { n = n.divide(g); d = d.divide(g); }
    if (n.abs().bitLength() > MAX_ZBITS || d.bitLength() > MAX_ZBITS) return null;
    return new Sef(n, d);
  }
  long xwork;
  static int bitsOf(BigInteger x) { return x.abs().bitLength(); }
  static long wordsOf(BigInteger x) { return (bitsOf(x) + 63) >> 6; }
  static IndigentError zTooBig() { return rt("OutOfMemoryError", "this zan would have more than " + MAX_ZBITS + " bits"); }
  static IndigentError zeroDiv() { return rt("DivideByZeroError", "division by zero"); }
  static IndigentError shiftBad(long n) { return rt("ArgumentError", "can't shift by " + n + " places"); }
  BigInteger zres(BigInteger x) { int b = bitsOf(x); if (b > MAX_ZBITS) throw zTooBig(); if (b > 64) spend(b >> 6); return x; }
  void work2(BigInteger a, BigInteger b) { xwork += (wordsOf(a) * wordsOf(b)) >> 6; }
  // a gcd takes about one step per bit, each on numbers of the full size: 16 steps per pair of words
  void workG(BigInteger a, BigInteger b) { xwork += (wordsOf(a) * wordsOf(b)) << 4; }
  void work1(BigInteger a, BigInteger b) { xwork += (wordsOf(a) + wordsOf(b)) >> 6; }
  Sef sefOf(BigInteger n, BigInteger d) {
    if (d.signum() == 0) throw zeroDiv();
    if (d.signum() < 0) { n = n.negate(); d = d.negate(); }
    workG(n, d);
    BigInteger g = n.gcd(d);
    if (!g.equals(BigInteger.ONE)) { n = n.divide(g); d = d.divide(g); }
    zres(n); zres(d);
    return new Sef(n, d);
  }
  static Sef sefZ(BigInteger z) { return new Sef(z, BigInteger.ONE); }
  static int cmpQ(Sef a, Sef b) { return a.n.multiply(b.d).compareTo(b.n.multiply(a.d)); }
  static BigInteger floorQ(Sef q) {
    if (q.n.signum() >= 0) return q.n.divide(q.d);
    return q.n.negate().add(q.d).subtract(BigInteger.ONE).divide(q.d).negate();
  }
  // n/d as the nearest dek (ties to even), or a stop when it is too big for one
  static double toDek(BigInteger n, BigInteger d) {
    if (n.signum() == 0) return 0.0;
    boolean neg = n.signum() < 0;
    if (neg) n = n.negate();
    int s = 55 - (n.bitLength() - d.bitLength());
    BigInteger num = s >= 0 ? n.shiftLeft(s) : n, den = s >= 0 ? d : d.shiftLeft(-s);
    BigInteger[] qr = num.divideAndRemainder(den);
    BigInteger q = qr[0];
    boolean sticky = qr[1].signum() != 0;
    int b = q.bitLength(), E = b - 1 - s;
    if (E < -1076) return neg ? -0.0 : 0.0;
    int p = E >= -1022 ? 53 : E + 1075;
    int drop = b - p;
    BigInteger m = q.shiftRight(drop);
    boolean rb = q.testBit(drop - 1);
    if (q.and(BigInteger.ONE.shiftLeft(drop - 1).subtract(BigInteger.ONE)).signum() != 0) sticky = true;
    if (rb && (sticky || m.testBit(0))) m = m.add(BigInteger.ONE);
    double v = Math.scalb((double) m.longValue(), E - p + 1);
    if (Double.isInfinite(v)) throw rt("OverflowError", "this number is too big for a dek");
    return neg ? -v : v;
  }
  // the exact fraction a dek holds
  // ===================================================================== correctly rounded functions
  // The same method as the JavaScript VM: an interval of whole numbers over 2^P that surely holds
  // the true value, made again with twice the precision until both ends round to the same double.
  // That double is the unique correctly rounded result, so both VMs give the same bits.
  static final int CR_MAXP = 4096;
  static final BigInteger B4 = BigInteger.valueOf(4);
  static BigInteger fdivB(BigInteger a, BigInteger b) {
    BigInteger[] qr = a.divideAndRemainder(b);
    return (qr[1].signum() != 0 && (a.signum() < 0) != (b.signum() < 0)) ? qr[0].subtract(BigInteger.ONE) : qr[0];
  }
  static BigInteger cdivB(BigInteger a, BigInteger b) { return fdivB(a.negate(), b).negate(); }
  static BigInteger shF(BigInteger a, int k) { return a.shiftRight(k); }
  static BigInteger shC(BigInteger a, int k) { return a.negate().shiftRight(k).negate(); }
  static BigInteger[] iv(BigInteger a, BigInteger b) { return new BigInteger[] { a, b }; }
  static BigInteger[] iAdd(BigInteger[] A, BigInteger[] B) { return iv(A[0].add(B[0]), A[1].add(B[1])); }
  static BigInteger[] iSub(BigInteger[] A, BigInteger[] B) { return iv(A[0].subtract(B[1]), A[1].subtract(B[0])); }
  static BigInteger[] iNeg(BigInteger[] A) { return iv(A[1].negate(), A[0].negate()); }
  static BigInteger[] iMul(BigInteger[] A, BigInteger[] B, int P) {
    BigInteger[] c = { A[0].multiply(B[0]), A[0].multiply(B[1]), A[1].multiply(B[0]), A[1].multiply(B[1]) };
    BigInteger lo = c[0], hi = c[0];
    for (BigInteger v : c) { if (v.compareTo(lo) < 0) lo = v; if (v.compareTo(hi) > 0) hi = v; }
    return iv(shF(lo, P), shC(hi, P));
  }
  static BigInteger[] iDivN(BigInteger[] A, long k) { BigInteger K = BigInteger.valueOf(k); return iv(fdivB(A[0], K), cdivB(A[1], K)); }
  static BigInteger[] iDiv(BigInteger[] A, BigInteger[] B, int P) {
    BigInteger lo = null, hi = null;
    for (BigInteger a : A) for (BigInteger b : B) {
      BigInteger l = fdivB(a.shiftLeft(P), b), h = cdivB(a.shiftLeft(P), b);
      if (lo == null || l.compareTo(lo) < 0) lo = l;
      if (hi == null || h.compareTo(hi) > 0) hi = h;
    }
    return iv(lo, hi);
  }
  static BigInteger[] iRat(BigInteger n, BigInteger d, int P) { return iv(fdivB(n.shiftLeft(P), d), cdivB(n.shiftLeft(P), d)); }
  static BigInteger iAbsMax(BigInteger[] A) { BigInteger a = A[0].abs(), b = A[1].abs(); return a.compareTo(b) > 0 ? a : b; }
  static BigInteger[] iWiden(BigInteger[] A, BigInteger t) { return iv(A[0].subtract(t), A[1].add(t)); }
  static BigInteger isqB(BigInteger n) {
    if (n.signum() <= 0) return BigInteger.ZERO;
    BigInteger x = BigInteger.ONE.shiftLeft((n.bitLength() + 1) >> 1);
    for (;;) { BigInteger y = x.add(n.divide(x)).shiftRight(1); if (y.compareTo(x) >= 0) return x; x = y; }
  }
  static BigInteger[] iSqrt(BigInteger[] A, int P) {
    BigInteger lo = isqB(A[0].shiftLeft(P)), h0 = isqB(A[1].shiftLeft(P));
    return iv(lo, h0.multiply(h0).equals(A[1].shiftLeft(P)) ? h0 : h0.add(BigInteger.ONE));
  }
  static boolean small4(BigInteger m) { return m.compareTo(B4) < 0; }
  static BigInteger[] atanSeries(BigInteger[] T, int P) {
    BigInteger[] T2 = iMul(T, T, P), term = T, sum = T;
    for (int j = 1; ; j++) {
      term = iNeg(iMul(term, T2, P));
      sum = iAdd(sum, iDivN(term, 2L * j + 1));
      BigInteger m = iAbsMax(term);
      if (small4(m)) return iWiden(sum, m.add(BigInteger.valueOf(2L * j + 4)));
    }
  }
  static BigInteger[] crPi = null, crLn2 = null;
  static int crPiP = 0, crLn2P = 0;
  static synchronized BigInteger[] piAt(int P) {
    if (crPiP < P) {
      int Q = P + 16;
      BigInteger[] four = iv(B4.shiftLeft(Q), B4.shiftLeft(Q));
      BigInteger[] a = iMul(four, atanSeries(iRat(BigInteger.ONE, BigInteger.valueOf(5), Q), Q), Q);
      BigInteger[] b = atanSeries(iRat(BigInteger.ONE, BigInteger.valueOf(239), Q), Q);
      crPi = iSub(iMul(four, a, Q), iMul(four, b, Q)); crPiP = Q;
    }
    return iv(shF(crPi[0], crPiP - P), shC(crPi[1], crPiP - P));
  }
  static synchronized BigInteger[] ln2At(int P) {
    if (crLn2P < P) {
      int Q = P + 16;
      BigInteger[] z = iRat(BigInteger.ONE, BigInteger.valueOf(3), Q), z2 = iMul(z, z, Q), term = z, sum = z;
      for (int j = 1; ; j++) {
        term = iMul(term, z2, Q);
        sum = iAdd(sum, iDivN(term, 2L * j + 1));
        BigInteger m = iAbsMax(term);
        if (small4(m)) { sum = iWiden(sum, m.add(B4)); break; }
      }
      crLn2 = iv(sum[0].shiftLeft(1), sum[1].shiftLeft(1)); crLn2P = Q;
    }
    return iv(shF(crLn2[0], crLn2P - P), shC(crLn2[1], crLn2P - P));
  }
  static double crRd(BigInteger n, int sc) { return sc >= 0 ? toDek(n, BigInteger.ONE.shiftLeft(sc)) : toDek(n.shiftLeft(-sc), BigInteger.ONE); }
  interface CrMake { Object[] make(int P); }   // { interval, P, k } or { null, P, k }
  static double crDecide(CrMake mk, int P0) {
    Object[] last = null;
    for (int P = P0; P <= CR_MAXP; P *= 2) {
      Object[] r = mk.make(P);
      if (r[0] == null) continue;
      BigInteger[] A = (BigInteger[]) r[0];
      int sc = (Integer) r[1] - (Integer) r[2];
      double lo = crRd(A[0], sc), hi = crRd(A[1], sc);
      if (Double.doubleToRawLongBits(lo) == Double.doubleToRawLongBits(hi)) return lo;
      last = r;
    }
    BigInteger[] A = (BigInteger[]) last[0];
    return crRd(A[0].add(A[1]).shiftRight(1), (Integer) last[1] - (Integer) last[2]);
  }
  static int tinyLead(BigInteger n, BigInteger d) { return Math.max(0, bitsOf(d) - bitsOf(n)); }
  static double xExp(double x) {
    if (Double.isNaN(x)) return x;
    if (Double.isInfinite(x)) return x > 0 ? x : 0;
    if (x == 0) return 1;
    if (x > 709.8) return Double.POSITIVE_INFINITY;
    if (x < -745.2) return 0;
    BigInteger[] nd = dekParts(x);
    final long k = Math.round(x / 0.6931471805599453);
    try {
      return crDecide(P -> {
        BigInteger[] X = iRat(nd[0], nd[1], P), L = ln2At(P + 12);
        BigInteger K = BigInteger.valueOf(k);
        BigInteger[] KL = k >= 0 ? iv(K.multiply(L[0]), K.multiply(L[1])) : iv(K.multiply(L[1]), K.multiply(L[0]));
        BigInteger[] R = iSub(X, iv(shF(KL[0], 12), shC(KL[1], 12)));
        BigInteger one = BigInteger.ONE.shiftLeft(P);
        BigInteger[] term = iv(one, one), sum = iv(one, one);
        for (int j = 1; ; j++) {
          term = iDivN(iMul(term, R, P), j);
          sum = iAdd(sum, term);
          BigInteger m = iAbsMax(term);
          if (small4(m)) { sum = iWiden(sum, m.add(BigInteger.valueOf(j + 4L))); break; }
        }
        return new Object[] { sum, P, (int) k };
      }, 128);
    } catch (IndigentError e) { if ("OverflowError".equals(e.kind)) return Double.POSITIVE_INFINITY; throw e; }
  }
  static double xLog(double x) {
    if (Double.isNaN(x) || x < 0) return Double.NaN;
    if (x == 0) return Double.NEGATIVE_INFINITY;
    if (Double.isInfinite(x)) return x;
    if (x == 1) return 0;
    BigInteger[] nd = dekParts(x);
    BigInteger n = nd[0], d = nd[1];
    int e0 = bitsOf(n) - bitsOf(d);
    BigInteger N = e0 >= 0 ? n : n.shiftLeft(-e0), D = e0 >= 0 ? d.shiftLeft(e0) : d;
    if (N.multiply(N).shiftLeft(1).compareTo(D.multiply(D)) < 0) { e0 -= 1; N = N.shiftLeft(1); }
    else if (N.multiply(N).compareTo(D.multiply(D).shiftLeft(1)) > 0) { e0 += 1; D = D.shiftLeft(1); }
    final int e = e0;
    final BigInteger zn = N.subtract(D), zd = N.add(D);
    int lead = zn.signum() == 0 ? 0 : Math.max(0, bitsOf(zd) - bitsOf(zn));
    return crDecide(P -> {
      BigInteger[] Z = iRat(zn, zd, P), Z2 = iMul(Z, Z, P), term = Z, sum = Z;
      for (int j = 1; ; j++) {
        term = iMul(term, Z2, P);
        sum = iAdd(sum, iDivN(term, 2L * j + 1));
        BigInteger m = iAbsMax(term);
        if (small4(m)) { sum = iWiden(sum, m.add(BigInteger.valueOf(j + 4L))); break; }
      }
      BigInteger[] r = iv(sum[0].shiftLeft(1), sum[1].shiftLeft(1));
      if (e != 0) {
        BigInteger[] L = ln2At(P); BigInteger E = BigInteger.valueOf(e);
        r = iAdd(r, e > 0 ? iv(L[0].multiply(E), L[1].multiply(E)) : iv(L[1].multiply(E), L[0].multiply(E)));
      }
      return new Object[] { r, P, 0 };
    }, 128 + (e == 0 ? lead : 0));
  }
  // sin and cos of x = n/d together
  static BigInteger[][] sinCos(BigInteger n, BigInteger d, int P) {
    int mag = Math.max(0, bitsOf(n) - bitsOf(d));
    int Q = P + mag + 8;
    BigInteger[] pi = piAt(Q), half = iv(pi[0].shiftRight(1), pi[1].negate().shiftRight(1).negate());
    BigInteger[] X = iRat(n, d, Q);
    BigInteger k = fdivB(X[0].shiftLeft(1).add(half[0]), half[0].shiftLeft(1));
    BigInteger[] KH = k.signum() >= 0 ? iv(k.multiply(half[0]), k.multiply(half[1])) : iv(k.multiply(half[1]), k.multiply(half[0]));
    BigInteger[] R = iSub(X, KH);
    R = iv(shF(R[0], Q - P), shC(R[1], Q - P));
    BigInteger one = BigInteger.ONE.shiftLeft(P);
    BigInteger[] R2 = iMul(R, R, P), ts = R, s = R, tc = iv(one, one), c = iv(one, one);
    for (int j = 1; ; j++) {
      tc = iNeg(iDivN(iMul(tc, R2, P), (2L * j - 1) * (2L * j)));
      ts = iNeg(iDivN(iMul(ts, R2, P), (2L * j) * (2L * j + 1)));
      c = iAdd(c, tc); s = iAdd(s, ts);
      BigInteger mc = iAbsMax(tc), ms = iAbsMax(ts), m = mc.compareTo(ms) > 0 ? mc : ms;
      if (small4(m)) { BigInteger w = m.add(BigInteger.valueOf(j + 4L)); s = iWiden(s, w); c = iWiden(c, w); break; }
    }
    int q = k.mod(B4).intValue();
    return q == 0 ? new BigInteger[][] { s, c } : q == 1 ? new BigInteger[][] { c, iNeg(s) } : q == 2 ? new BigInteger[][] { iNeg(s), iNeg(c) } : new BigInteger[][] { iNeg(c), s };
  }
  static double xSin(double x) {
    if (Double.isNaN(x) || Double.isInfinite(x)) return Double.NaN;
    if (x == 0) return x;
    BigInteger[] nd = dekParts(x);
    return crDecide(P -> new Object[] { sinCos(nd[0], nd[1], P)[0], P, 0 }, 128 + tinyLead(nd[0], nd[1]));
  }
  static double xCos(double x) {
    if (Double.isNaN(x) || Double.isInfinite(x)) return Double.NaN;
    if (x == 0) return 1;
    BigInteger[] nd = dekParts(x);
    return crDecide(P -> new Object[] { sinCos(nd[0], nd[1], P)[1], P, 0 }, 128);
  }
  static double xTan(double x) {
    if (Double.isNaN(x) || Double.isInfinite(x)) return Double.NaN;
    if (x == 0) return x;
    BigInteger[] nd = dekParts(x);
    return crDecide(P -> {
      BigInteger[][] sc = sinCos(nd[0], nd[1], P);
      if (sc[1][0].signum() <= 0 && sc[1][1].signum() >= 0) return new Object[] { null, P, 0 };
      return new Object[] { iDiv(sc[0], sc[1], P), P, 0 };
    }, 128 + tinyLead(nd[0], nd[1]));
  }
  static double xAtan(double x) {
    if (Double.isNaN(x)) return x;
    if (x == 0) return x;
    final boolean neg = x < 0;
    final double ax = Math.abs(x);
    BigInteger n0 = BigInteger.ONE, d0 = BigInteger.ONE;
    if (!Double.isInfinite(ax)) { BigInteger[] nd = dekParts(ax); n0 = nd[0]; d0 = nd[1]; }
    final BigInteger n = n0, d = d0;
    final boolean big = ax > 1;
    return crDecide(P -> {
      int G = P + 8;
      BigInteger[] T = Double.isInfinite(ax) ? iv(BigInteger.ZERO, BigInteger.ZERO) : big ? iRat(d, n, G) : iRat(n, d, G);
      BigInteger one = BigInteger.ONE.shiftLeft(G);
      for (int h = 0; h < 2; h++) {
        BigInteger[] S = iSqrt(iAdd(iv(one, one), iMul(T, T, G)), G);
        T = iDiv(T, iAdd(iv(one, one), S), G);
      }
      BigInteger[] A = atanSeries(T, G);
      A = iv(A[0].shiftLeft(2), A[1].shiftLeft(2));
      if (big) { BigInteger[] pi = piAt(G); A = iSub(iv(pi[0].shiftRight(1), pi[1].negate().shiftRight(1).negate()), A); }
      if (neg) A = iNeg(A);
      return new Object[] { iv(shF(A[0], 8), shC(A[1], 8)), P, 0 };
    }, 128 + (big ? 0 : tinyLead(n, d)));
  }
  static BigInteger[] dekParts(double x) {
    if (Double.isNaN(x) || Double.isInfinite(x)) throw rt("ArgumentError", fmtDouble(x) + " isn't a number with an exact value");
    long u = Double.doubleToRawLongBits(x);
    boolean neg = u < 0;
    int ex = (int) ((u >>> 52) & 0x7ff);
    long man = u & ((1L << 52) - 1);
    BigInteger n = BigInteger.valueOf(ex == 0 ? man : man | (1L << 52));
    int e = ex == 0 ? -1074 : ex - 1075;
    if (neg) n = n.negate();
    while (e < 0 && n.signum() != 0 && !n.testBit(0)) { n = n.shiftRight(1); e++; }
    if (n.signum() == 0) return new BigInteger[] { BigInteger.ZERO, BigInteger.ONE };
    return e >= 0 ? new BigInteger[] { n.shiftLeft(e), BigInteger.ONE } : new BigInteger[] { n, BigInteger.ONE.shiftLeft(-e) };
  }
  BigInteger textToZan(String o) {
    String t = trimWs(o);
    if (!t.matches("[+-]?[0-9]+")) throw rt("ParseError", cut(quote(o), 220) + " isn't a whole number");
    if (t.length() > 400000) throw zTooBig();
    BigInteger z = new BigInteger(t);
    long w = (t.length() >> 4) + 1;
    xwork += (w * w) >> 6;
    return zres(z);
  }
  static final java.util.regex.Pattern FRAC = java.util.regex.Pattern.compile("([+-]?[0-9]+)/([0-9]+)");
  static final java.util.regex.Pattern DECI = java.util.regex.Pattern.compile("([+-]?)([0-9]+)(?:\\.([0-9]+))?");
  Sef textToSef(String o) {
    String t = trimWs(o);
    java.util.regex.Matcher m = FRAC.matcher(t);
    if (m.matches()) { if (t.length() > 400000) throw zTooBig(); return sefOf(new BigInteger(m.group(1)), new BigInteger(m.group(2))); }
    m = DECI.matcher(t);
    if (!m.matches()) throw rt("ParseError", cut(quote(o), 220) + " isn't a fraction like 3/4 or 1.25");
    if (t.length() > 400000) throw zTooBig();
    String fr = m.group(3) == null ? "" : m.group(3);
    return sefOf(new BigInteger(m.group(1) + m.group(2) + fr), BigInteger.TEN.pow(fr.length()));
  }
  static long popZ(BigInteger x) { return x.abs().bitCount(); }
  static long fitTal(BigInteger z) { if (z.bitLength() > 63) throw overflow(); return z.longValue(); }

  @SuppressWarnings("unchecked")
  Object xbuiltin(String nm, Object[] a) {
    if (nm.startsWith("v.") || nm.startsWith("r.") || nm.startsWith("g.") || nm.equals("l.sumv")) return simbuiltin(nm, a);
    switch (nm) {
      case "z.of": return BigInteger.valueOf((Long) a[0]);
      case "z.toi": { BigInteger z = (BigInteger) a[0]; if (z.bitLength() > 63) throw rt("OverflowError", cut(z.toString(), 200) + " doesn't fit in a tal"); return z.longValue(); }
      case "z.add": { BigInteger x = (BigInteger) a[0], y = (BigInteger) a[1]; work1(x, y); return zres(x.add(y)); }
      case "z.sub": { BigInteger x = (BigInteger) a[0], y = (BigInteger) a[1]; work1(x, y); return zres(x.subtract(y)); }
      case "z.mul": { BigInteger x = (BigInteger) a[0], y = (BigInteger) a[1]; if ((long) bitsOf(x) + bitsOf(y) > MAX_ZBITS + 1) throw zTooBig(); work2(x, y); return zres(x.multiply(y)); }
      case "z.div": { BigInteger x = (BigInteger) a[0], y = (BigInteger) a[1]; if (y.signum() == 0) throw zeroDiv(); work2(x, y); return zres(x.divide(y)); }
      case "z.mod": { BigInteger x = (BigInteger) a[0], y = (BigInteger) a[1]; if (y.signum() == 0) throw zeroDiv(); work2(x, y); return zres(x.remainder(y)); }
      case "z.neg": return zres(((BigInteger) a[0]).negate());
      case "z.cmp": { BigInteger x = (BigInteger) a[0], y = (BigInteger) a[1]; work1(x, y); return (long) x.compareTo(y); }
      case "z.pow": {
        BigInteger x = (BigInteger) a[0];
        long e = (Long) a[1];
        if (e < 0) throw rt("ArgumentError", "a zan can only be raised to a whole power of 0 or more, not " + e);
        if (e == 0 || x.equals(BigInteger.ONE)) return BigInteger.ONE;
        if (x.signum() == 0) return BigInteger.ZERO;
        if (x.equals(BigInteger.ONE.negate())) return e % 2 == 0 ? BigInteger.ONE : BigInteger.ONE.negate();
        if (e > MAX_ZBITS || (long) (bitsOf(x) - 1) * e > MAX_ZBITS) throw zTooBig();
        BigInteger r = x.pow((int) e);
        xwork += (wordsOf(r) * wordsOf(r)) >> 6;
        return zres(r);
      }
      case "z.gcd": { BigInteger x = (BigInteger) a[0], y = (BigInteger) a[1]; workG(x, y); return x.gcd(y); }
      case "z.isqrt": {
        BigInteger x = (BigInteger) a[0];
        if (x.signum() < 0) throw rt("ArgumentError", cut(x.toString(), 200) + " has no whole square root");
        if (x.compareTo(BigInteger.TWO) < 0) return x;
        xwork += (wordsOf(x) * wordsOf(x)) >> 4;
        return x.sqrt();
      }
      case "z.abs": return zres(((BigInteger) a[0]).abs());
      case "z.tor": return toDek((BigInteger) a[0], BigInteger.ONE);
      case "z.ofr": { if (a[0] instanceof Long) return BigInteger.valueOf((Long) a[0]); BigInteger[] nd = dekParts((Double) a[0]); return zres(nd[0].divide(nd[1])); }
      case "z.parse": return textToZan((String) a[0]);
      case "q.ofz": return sefZ((BigInteger) a[0]);
      case "q.make": return sefOf((BigInteger) a[0], (BigInteger) a[1]);
      case "q.add": { Sef x = (Sef) a[0], y = (Sef) a[1]; return sefOf(x.n.multiply(y.d).add(y.n.multiply(x.d)), x.d.multiply(y.d)); }
      case "q.sub": { Sef x = (Sef) a[0], y = (Sef) a[1]; return sefOf(x.n.multiply(y.d).subtract(y.n.multiply(x.d)), x.d.multiply(y.d)); }
      case "q.mul": { Sef x = (Sef) a[0], y = (Sef) a[1]; return sefOf(x.n.multiply(y.n), x.d.multiply(y.d)); }
      case "q.div": { Sef x = (Sef) a[0], y = (Sef) a[1]; if (y.n.signum() == 0) throw zeroDiv(); return sefOf(x.n.multiply(y.d), x.d.multiply(y.n)); }
      case "q.neg": { Sef x = (Sef) a[0]; return new Sef(x.n.negate(), x.d); }
      case "q.cmp": { Sef x = (Sef) a[0], y = (Sef) a[1]; work1(x.n, y.d); work1(y.n, x.d); return (long) cmpQ(x, y); }
      case "q.pow": {
        Sef x = (Sef) a[0];
        long e = (Long) a[1];
        if (e == 0) return sefZ(BigInteger.ONE);
        if (x.n.signum() == 0) { if (e < 0) throw zeroDiv(); return x; }
        if (x.d.equals(BigInteger.ONE) && x.n.abs().equals(BigInteger.ONE)) return sefZ(x.n.signum() > 0 || e % 2 == 0 ? BigInteger.ONE : BigInteger.ONE.negate());
        if (e == Long.MIN_VALUE || Math.abs(e) > MAX_ZBITS || (long) (Math.max(bitsOf(x.n), bitsOf(x.d)) - 1) * Math.abs(e) > MAX_ZBITS) throw zTooBig();
        int k = (int) Math.abs(e);
        BigInteger n = x.n.pow(k), d = x.d.pow(k);
        xwork += (wordsOf(n) * wordsOf(n) + wordsOf(d) * wordsOf(d)) >> 6;
        zres(n); zres(d);
        if (e < 0) { BigInteger t2 = n; n = d; d = t2; if (d.signum() < 0) { n = n.negate(); d = d.negate(); } }
        return new Sef(n, d);
      }
      case "q.abs": { Sef x = (Sef) a[0]; return x.n.signum() < 0 ? new Sef(x.n.negate(), x.d) : x; }
      case "q.floor": return floorQ((Sef) a[0]);
      case "q.trunc": { Sef x = (Sef) a[0]; return x.n.divide(x.d); }
      case "q.num": return ((Sef) a[0]).n;
      case "q.den": return ((Sef) a[0]).d;
      case "q.tor": { Sef x = (Sef) a[0]; return toDek(x.n, x.d); }
      case "q.ofr": { if (a[0] instanceof Long) return sefZ(BigInteger.valueOf((Long) a[0])); BigInteger[] nd = dekParts((Double) a[0]); return new Sef(zres(nd[0]), nd[1]); }
      case "q.parse": return textToSef((String) a[0]);
      case "b.and": return (Long) a[0] & (Long) a[1];
      case "b.or": return (Long) a[0] | (Long) a[1];
      case "b.xor": return (Long) a[0] ^ (Long) a[1];
      case "b.not": return ~(Long) a[0];
      case "b.shl": {
        long x = (Long) a[0], n = (Long) a[1];
        if (n < 0) throw shiftBad(n);
        if (x == 0) return 0L;
        if (n > 64) throw overflow();
        return fitTal(BigInteger.valueOf(x).shiftLeft((int) n));
      }
      case "b.shr": { long x = (Long) a[0], n = (Long) a[1]; if (n < 0) throw shiftBad(n); return n >= 63 ? (x < 0 ? -1L : 0L) : x >> n; }
      case "b.count": return popZ(BigInteger.valueOf((Long) a[0]));
      case "b.len": return (long) bitsOf(BigInteger.valueOf((Long) a[0]));
      case "zb.and": { BigInteger x = (BigInteger) a[0], y = (BigInteger) a[1]; work1(x, y); return zres(x.and(y)); }
      case "zb.or": { BigInteger x = (BigInteger) a[0], y = (BigInteger) a[1]; work1(x, y); return zres(x.or(y)); }
      case "zb.xor": { BigInteger x = (BigInteger) a[0], y = (BigInteger) a[1]; work1(x, y); return zres(x.xor(y)); }
      case "zb.not": return zres(((BigInteger) a[0]).not());
      case "zb.shl": {
        BigInteger x = (BigInteger) a[0];
        long n = (Long) a[1];
        if (n < 0) throw shiftBad(n);
        if (x.signum() == 0) return BigInteger.ZERO;
        if (n > MAX_ZBITS || bitsOf(x) + n > MAX_ZBITS) throw zTooBig();   // n first: bitsOf(x) + n can overflow
        return zres(x.shiftLeft((int) n));
      }
      case "zb.shr": { BigInteger x = (BigInteger) a[0]; long n = (Long) a[1]; if (n < 0) throw shiftBad(n); return x.shiftRight((int) Math.min(n, MAX_ZBITS + 1L)); }
      case "zb.count": { BigInteger x = (BigInteger) a[0]; xwork += wordsOf(x) >> 6; return popZ(x); }
      case "zb.len": return (long) bitsOf((BigInteger) a[0]);
      case "math.log": return xLog(toR(a[0]));
      case "math.exp": return xExp(toR(a[0]));
      case "math.sin": return xSin(toR(a[0]));
      case "math.cos": return xCos(toR(a[0]));
      case "math.tan": return xTan(toR(a[0]));
      case "math.atan": return xAtan(toR(a[0]));
      case "math.atan2": return StrictMath.atan2(toR(a[0]), toR(a[1]));
      case "l.sumz": { BigInteger s = BigInteger.ZERO; for (Object x : (List<Object>) a[0]) { work1(s, (BigInteger) x); s = zres(s.add((BigInteger) x)); } return s; }
      case "l.sumq": { Sef s = sefZ(BigInteger.ZERO); for (Object o : (List<Object>) a[0]) { Sef x = (Sef) o; s = sefOf(s.n.multiply(x.d).add(x.n.multiply(s.d)), s.d.multiply(x.d)); } return s; }
    }
    throw new IllegalStateException("unknown built-in " + nm);
  }

  @SuppressWarnings("unchecked")
  void run(long maxSteps) {
    final Fn[] fns = seed.fns;
    final Object[] consts = seed.consts;
    final TypeD[] types = seed.types;
    final long limit = maxSteps > 0 ? maxSteps : Long.MAX_VALUE;
    Object[] st = new Object[256];
    int sp = 0;
    final ArrayList<Frame> frames = new ArrayList<>();
    Fn fn = fns[0];
    int[] code = fn.code;
    Object[] locals = new Object[fn.slots];
    Frame frame = new Frame(fn, locals, 0);
    frames.add(frame);
    int pc = 0, at = 0;
    long steps = 0;
    try {
      for (;;) {
        at = pc;
        if (++steps > limit) throw rt("StepLimit", "stopped after " + String.format(Locale.ROOT, "%,d", limit) + " steps");
        if (sp + 8 > st.length) st = Arrays.copyOf(st, st.length * 2);
        switch (code[pc]) {
          case HALT: return;
          case CONST: st[sp++] = consts[code[pc + 1]]; pc += 2; break;
          case INT: st[sp++] = (long) code[pc + 1]; pc += 2; break;
          case POP: sp--; pc += 1; break;
          case DUP: st[sp] = st[sp - 1]; sp++; pc += 1; break;
          case DUP2: st[sp] = st[sp - 2]; st[sp + 1] = st[sp - 1]; sp += 2; pc += 1; break;
          case LOAD: st[sp++] = locals[code[pc + 1]]; pc += 2; break;
          case STORE: locals[code[pc + 1]] = st[--sp]; pc += 2; break;
          case GETF: st[sp - 1] = ((Object[]) st[sp - 1])[code[pc + 1]]; pc += 2; break;
          case SETF: { Object v = st[--sp]; ((Object[]) st[--sp])[code[pc + 1]] = v; pc += 2; break; }
          case GETI: {
            long i0 = (Long) st[--sp];
            Object o = st[--sp];
            int len = size(o);
            long i = i0 < 0 ? i0 + len : i0;
            if (i < 0 || i >= len) throw rt("IndexError", "index " + i0 + " is outside the " + what(o) + " (size " + len + ")");
            st[sp++] = o instanceof String ? String.valueOf(((String) o).charAt((int) i)) : ((List<Object>) o).get((int) i);
            pc += 1; break;
          }
          case SETI: {
            Object v = st[--sp];
            long i0 = (Long) st[--sp];
            List<Object> o = (List<Object>) st[--sp];
            long i = i0 < 0 ? i0 + o.size() : i0;
            if (i < 0 || i >= o.size()) throw rt("IndexError", "index " + i0 + " is outside the list (size " + o.size() + ")");
            o.set((int) i, v);
            pc += 1; break;
          }
          case LEN: st[sp - 1] = (long) size(st[sp - 1]); pc += 1; break;
          case SLICE: {
            long b0 = (Long) st[--sp], a = (Long) st[--sp];
            Object o = st[--sp];
            boolean incl = code[pc + 1] != 0;
            int len = size(o);
            if (a < 0 || (incl ? b0 >= len : b0 > len) || (incl ? a - 1 > b0 : a > b0)) {
              String endText = incl ? java.math.BigInteger.valueOf(b0).add(java.math.BigInteger.ONE).toString() : Long.toString(b0);
              throw rt("IndexError", "slice " + a + "..<" + endText + " is outside the " + what(o) + " (size " + len + ")");
            }
            long end = incl ? b0 + 1 : b0;
            spend(end - a);
            if (o instanceof String) st[sp++] = ((String) o).substring((int) a, (int) end);
            else {
              TypeD d = types[code[pc + 2]];
              List<Object> src = (List<Object>) o, r = new ArrayList<>((int) (end - a));
              for (int k = (int) a; k < (int) end; k++) r.add(copyV(types, d.elem, src.get(k)));
              st[sp++] = r;
            }
            pc += 3; break;
          }
          case ADDI: { long b = (Long) st[--sp]; st[sp - 1] = addI((Long) st[sp - 1], b); pc += 1; break; }
          case SUBI: { long b = (Long) st[--sp]; st[sp - 1] = subI((Long) st[sp - 1], b); pc += 1; break; }
          case MULI: { long b = (Long) st[--sp]; st[sp - 1] = mulI((Long) st[sp - 1], b); pc += 1; break; }
          case DIVI: {
            long b = (Long) st[--sp], a = (Long) st[sp - 1];
            if (b == 0) throw rt("DivideByZeroError", "division by zero");
            if (a == Long.MIN_VALUE && b == -1) throw overflow();
            st[sp - 1] = a / b; pc += 1; break;
          }
          case MODI: {
            long b = (Long) st[--sp], a = (Long) st[sp - 1];
            if (b == 0) throw rt("DivideByZeroError", "division by zero");
            st[sp - 1] = a % b; pc += 1; break;
          }
          case NEGI: st[sp - 1] = subI(0, (Long) st[sp - 1]); pc += 1; break;
          case ADDR: { double b = toR(st[--sp]); st[sp - 1] = toR(st[sp - 1]) + b; pc += 1; break; }
          case SUBR: { double b = toR(st[--sp]); st[sp - 1] = toR(st[sp - 1]) - b; pc += 1; break; }
          case MULR: { double b = toR(st[--sp]); st[sp - 1] = toR(st[sp - 1]) * b; pc += 1; break; }
          case DIVR: { double b = toR(st[--sp]); st[sp - 1] = toR(st[sp - 1]) / b; pc += 1; break; }
          case MODR: { double b = toR(st[--sp]); st[sp - 1] = toR(st[sp - 1]) % b; pc += 1; break; }
          case NEGR: st[sp - 1] = -toR(st[sp - 1]); pc += 1; break;
          case CONCAT: {
            String b = (String) st[--sp], a = (String) st[sp - 1];
            long size = (long) a.length() + b.length();
            if (size > MAX_TEXT) throw tooLong();
            if (size > 64) spend(size);
            st[sp - 1] = a + b; pc += 1; break;
          }
          case LT: { Object b = st[--sp]; st[sp - 1] = less(st[sp - 1], b); pc += 1; break; }
          case LE: { Object b = st[--sp]; st[sp - 1] = !less(b, st[sp - 1]) && !isNaN(st[sp - 1], b); pc += 1; break; }
          case GT: { Object b = st[--sp]; st[sp - 1] = less(b, st[sp - 1]); pc += 1; break; }
          case GE: { Object b = st[--sp]; st[sp - 1] = !less(st[sp - 1], b) && !isNaN(st[sp - 1], b); pc += 1; break; }
          case EQ: { Object b = st[--sp]; st[sp - 1] = same(st[sp - 1], b); pc += 1; break; }
          case NE: { Object b = st[--sp]; st[sp - 1] = !same(st[sp - 1], b); pc += 1; break; }
          case EQD: { Object b = st[--sp]; st[sp - 1] = eqV(types, code[pc + 1], st[sp - 1], b); pc += 2; break; }
          case NED: { Object b = st[--sp]; st[sp - 1] = !eqV(types, code[pc + 1], st[sp - 1], b); pc += 2; break; }
          case NOT: st[sp - 1] = !(Boolean) st[sp - 1]; pc += 1; break;
          case JMP: pc = code[pc + 1]; break;
          case JF: pc = (Boolean) st[--sp] ? pc + 2 : code[pc + 1]; break;
          case JT: pc = (Boolean) st[--sp] ? code[pc + 1] : pc + 2; break;
          case JFK: if ((Boolean) st[sp - 1]) { sp--; pc += 2; } else pc = code[pc + 1]; break;
          case JTK: if ((Boolean) st[sp - 1]) pc = code[pc + 1]; else { sp--; pc += 2; } break;
          case CALL: {
            Fn callee = fns[code[pc + 1]];
            int k = code[pc + 2];
            if (frames.size() > MAX_DEPTH) throw rt("StackOverflowError", "calls went too deep in '" + callee.shortName + "' — is a stopping case missing?");
            Object[] nl = new Object[callee.slots];
            for (int i = k - 1; i >= 0; i--) nl[i] = st[--sp];
            frame.pc = pc + 3;
            frame = new Frame(callee, nl, fn.lines[at]);
            frames.add(frame);
            fn = callee; code = fn.code; locals = nl; pc = 0;
            break;
          }
          case RET: case RETV: {
            boolean isV = code[pc] == RETV;
            Object v = isV ? st[--sp] : null;
            frames.remove(frames.size() - 1);
            if (frames.isEmpty()) return;
            frame = frames.get(frames.size() - 1);
            fn = frame.fn; code = fn.code; locals = frame.locals; pc = frame.pc;
            if (isV) st[sp++] = v;
            break;
          }
          case CALLB: {
            int k = code[pc + 2];
            Object[] args = new Object[k];
            for (int i = k - 1; i >= 0; i--) args[i] = st[--sp];
            Object r = builtin(code[pc + 1], args, code[pc + 3]);
            if (r != null) st[sp++] = r;
            // big exact numbers cost steps in proportion to their size
            if (xwork != 0) { steps += xwork; xwork = 0; if (steps > limit) throw rt("StepLimit", "stopped after " + String.format(Locale.ROOT, "%,d", limit) + " steps"); }
            pc += 4; break;
          }
          case STR: case STRN: {
            FMT_WORK.set(0L);
            String t = fmtV(types, code[pc + 1], st[sp - 1], code[pc] == STRN);
            if (t.length() > 64) spend(t.length());
            long fw = FMT_WORK.get();
            if (fw != 0) { FMT_WORK.set(0L); steps += fw; if (steps > limit) throw rt("StepLimit", "stopped after " + String.format(Locale.ROOT, "%,d", limit) + " steps"); }
            st[sp - 1] = t; pc += 2; break;
          }
          case LIST: {
            int k = code[pc + 1];
            List<Object> xs = new ArrayList<>(Math.max(k, 4));
            for (int i = sp - k; i < sp; i++) xs.add(st[i]);
            sp -= k;
            st[sp++] = xs;
            pc += 3; break;
          }
          case MAKE: {
            int k = code[pc + 2];
            Object[] o = new Object[k];
            System.arraycopy(st, sp - k, o, 0, k);
            sp -= k;
            st[sp++] = o;
            pc += 3; break;
          }
          case COPY: st[sp - 1] = copyV(types, code[pc + 1], st[sp - 1]); pc += 2; break;
          case SETALL: { Object[] v = (Object[]) st[--sp], o = (Object[]) st[--sp]; System.arraycopy(v, 0, o, 0, v.length); pc += 1; break; }
          case FILL: {
            Object v = st[--sp];
            long k = (Long) st[--sp];
            if (k < 0) throw rt("ArgumentError", "can't fill a list with " + k + " items");
            if (k > MAX_LIST) throw rt("OutOfMemoryError", "not enough memory for this list");
            long each = cellsOf(types, code[pc + 1], v, MAX_ALLOC, 0);
            if (k * each > MAX_ALLOC - alloc) throw rt("OutOfMemoryError", "not enough memory for this list");
            spend((long) (k * each));
            List<Object> r = new ArrayList<>((int) k);
            for (int i = 0; i < (int) k; i++) r.add(cloneV(types, code[pc + 1], v));
            st[sp++] = r;
            pc += 2; break;
          }
          case SAY: out.accept(st[--sp] + "\n"); pc += 1; break;
          case WRITE: out.accept((String) st[--sp]); pc += 1; break;
          case TOINT: {
            if (st[sp - 1] instanceof Long) { pc += 1; break; }
            double x = (Double) st[sp - 1];
            if (!(x >= -TWO63 && x < TWO63)) throw rt("OverflowError", fmtDouble(x) + " doesn't fit in a tal");
            st[sp - 1] = (long) x; pc += 1; break;
          }
          case TOREAL: st[sp - 1] = (double) (long) (Long) st[sp - 1]; pc += 1; break;
          case WIDEN: st[sp - 1] = toR(st[sp - 1]); pc += 1; break;
          case PARSEI: st[sp - 1] = textToInt((String) st[sp - 1]); pc += 1; break;
          case PARSER: st[sp - 1] = textToReal((String) st[sp - 1]); pc += 1; break;
          case FAIL: {
            IndigentError e = rt((String) consts[code[pc + 1]], (String) st[--sp]);
            e.blameCaller = code[pc + 2] != 0;
            throw e;
          }
          case STEPCHK: if ((Long) st[--sp] == 0) throw rt("ArgumentError", "a range can't step by 0"); pc += 1; break;
          case RANGETEST: {
            long i = (Long) locals[code[pc + 1]], h = (Long) locals[code[pc + 2]], s = (Long) locals[code[pc + 3]];
            boolean incl = code[pc + 4] != 0;
            st[sp++] = s > 0 ? (incl ? i <= h : i < h) : (incl ? i >= h : i > h);
            pc += 5; break;
          }
          case KNEW: {
            int k = code[pc + 1];
            LinkedHashMap<Object, Object> m = new LinkedHashMap<>();
            int base = sp - 2 * k;
            for (int i = 0; i < k; i++) m.put(key(st[base + 2 * i]), st[base + 2 * i + 1]);
            for (int i = base; i < sp; i++) st[i] = null;
            sp = base;
            st[sp++] = m; pc += 3; break;
          }
          case KGET: {
            Object k = key(st[--sp]);
            Map<Object, Object> m = (Map<Object, Object>) st[--sp];
            if (!m.containsKey(k)) throw noKey(k);
            st[sp++] = m.get(k); pc += 1; break;
          }
          case KSET: {
            Object v = st[--sp], k = key(st[--sp]);
            Map<Object, Object> m = (Map<Object, Object>) st[--sp];
            if (!m.containsKey(k) && m.size() >= MAX_LIST) throw rt("OutOfMemoryError", "this kor would be too big (over 16777216 keys)");
            m.put(k, v); pc += 1; break;
          }
          case KHAS: { Object k = key(st[--sp]); st[sp - 1] = ((Map<Object, Object>) st[sp - 1]).containsKey(k); pc += 1; break; }
          case KDEL: {
            Object k = key(st[--sp]);
            Map<Object, Object> m = (Map<Object, Object>) st[--sp];
            if (!m.containsKey(k)) throw noKey(k);
            m.remove(k); pc += 1; break;
          }
          case KKEYS: case KVALS: {
            Map<Object, Object> m = (Map<Object, Object>) st[--sp];
            spend(m.size());
            ArrayList<Object> r = new ArrayList<>(code[pc] == KKEYS ? m.keySet() : m.values());
            TypeD d = types[code[pc + 1]];
            if ("shape".equals(types[d.elem].k)) for (int i = 0; i < r.size(); i++) r.set(i, copyV(types, d.elem, r.get(i)));
            st[sp++] = r; pc += 2; break;
          }
          case KGETOR: {
            Object dflt = st[--sp], k = key(st[--sp]);
            Map<Object, Object> m = (Map<Object, Object>) st[--sp];
            st[sp++] = m.containsKey(k) ? m.get(k) : dflt; pc += 1; break;
          }
          case KCLEAR: ((Map<Object, Object>) st[--sp]).clear(); pc += 1; break;
          case CLOS: {
            int k = code[pc + 2];
            Object[] caps = new Object[k];
            for (int i = k - 1; i >= 0; i--) caps[i] = st[--sp];
            st[sp++] = new Clo(code[pc + 1], caps); pc += 3; break;
          }
          case CALLV: {
            int k = code[pc + 1];
            Object[] args = new Object[k];
            for (int i = k - 1; i >= 0; i--) args[i] = st[--sp];
            Clo fv = (Clo) st[--sp];
            Fn callee = fns[fv.fi];
            if (frames.size() > MAX_DEPTH) throw rt("StackOverflowError", "calls went too deep in '" + callee.shortName + "' — is a stopping case missing?");
            Object[] nl = new Object[callee.slots];
            int c = fv.caps.length;
            System.arraycopy(fv.caps, 0, nl, 0, c);
            System.arraycopy(args, 0, nl, c, k);
            frame.pc = pc + 2;
            frame = new Frame(callee, nl, fn.lines[at]);
            frames.add(frame);
            fn = callee; code = fn.code; locals = nl; pc = 0;
            break;
          }
          default: throw new IllegalStateException("unknown instruction " + code[pc] + " at " + pc + " in " + fn.name);
        }
      }
    } catch (RuntimeException | StackOverflowError | OutOfMemoryError e0) {
      // anything the host itself throws is contained and reported like any other stop
      IndigentError e = e0 instanceof IndigentError ? (IndigentError) e0
        : rt("InternalError", "the VM hit an internal fault (" + cut(String.valueOf(e0.getMessage() != null ? e0.getMessage() : e0.getClass().getSimpleName()), 200) + ") — the program was stopped safely");
      if (e.line == null) e.line = e.blameCaller ? frame.callLine : fn.lines[at];
      int first = e.blameCaller ? frames.size() - 2 : frames.size() - 1;
      for (int i = first; i >= 1; i--) e.trace.add(new Object[] { frames.get(i).fn.name, frames.get(i).callLine });
      throw e;
    } finally { this.steps = steps; }
  }
  static boolean isNaN(Object a, Object b) { return a instanceof Number && ncmp(a, b) == 2; }

  // ===================================================================== disassembler
  static String disassemble(Seed seed) {
    StringBuilder out = new StringBuilder();
    out.append("-- seed v" + SEED_VERSION + ": ").append(pl(seed.fns.length, "function")).append(", ").append(pl(seed.consts.length, "constant"))
       .append(", ").append(pl(seed.types.length, "type")).append('\n');
    for (int fi = 0; fi < seed.fns.length; fi++) {
      Fn f = seed.fns[fi];
      String head = "main".equals(f.kind) ? "top level" : "init".equals(f.kind) ? "shape " + f.name : "fn " + f.name;
      out.append('\n').append(head).append("   (#").append(fi).append(", ").append(f.params).append(" in, ").append(f.slots).append(" slots)\n");
      int pc = 0, last = -1;
      while (pc < f.code.length) {
        int op = f.code[pc], k = ARITY[op];
        int[] a = Arrays.copyOfRange(f.code, pc + 1, pc + 1 + k);
        String arg;
        switch (op) {
          case CONST: arg = show(seed.consts[a[0]]); break;
          case INT: arg = String.valueOf(a[0]); break;
          case LOAD: case STORE: arg = a[0] + "  " + f.names[a[0]]; break;
          case GETF: case SETF: arg = "." + a[0]; break;
          case SLICE: arg = (a[0] != 0 ? ".." : "..<") + "  " + typeName(seed.types, a[1]); break;
          case EQD: case NED: case STR: case STRN: case COPY: case FILL: arg = typeName(seed.types, a[0]); break;
          case JMP: case JF: case JT: case JFK: case JTK: arg = "→ " + String.format("%04d", a[0]); break;
          case CALL: arg = seed.fns[a[0]].name + "  (" + a[1] + " in)"; break;
          case CALLB: arg = BUILTINS[a[0]] + "  (" + a[1] + " in)"; break;
          case LIST: arg = a[0] + " items  " + typeName(seed.types, a[1]); break;
          case KNEW: arg = a[0] + " pairs  " + typeName(seed.types, a[1]); break;
          case KKEYS: case KVALS: arg = typeName(seed.types, a[0]); break;
          case CLOS: arg = seed.fns[a[0]].name + "  (keeps " + a[1] + ")"; break;
          case CALLV: arg = "(" + a[0] + " in)"; break;
          case MAKE: arg = typeName(seed.types, a[0]) + "  (" + a[1] + " fields)"; break;
          case FAIL: arg = seed.consts[a[0]] + (a[1] != 0 ? "  (blames the caller)" : ""); break;
          case RANGETEST: arg = f.names[a[0]] + " " + (a[3] != 0 ? ".." : "..<") + " " + f.names[a[1]] + " by " + f.names[a[2]]; break;
          default: {
            StringBuilder b = new StringBuilder();
            for (int i = 0; i < a.length; i++) { if (i > 0) b.append(' '); b.append(a[i]); }
            arg = b.toString();
          }
        }
        String ln = f.lines[pc] != last ? String.format("%5s", "L" + f.lines[pc]) : "     ";
        last = f.lines[pc];
        out.append((ln + "  " + String.format("%04d", pc) + "  " + String.format("%-9s", OPS[op]) + " " + arg).replaceAll("\\s+$", "")).append('\n');
        pc += 1 + k;
      }
    }
    return out.toString();
  }
  static String pl(int k, String w) { return k + " " + w + (k == 1 ? "" : "s"); }
  static String show(Object v) {
    if (v instanceof String) { String s = (String) v; return quote(s.length() > 40 ? s.substring(0, 40) + "…" : s); }
    if (v instanceof Double) return fmtDouble((Double) v);
    return String.valueOf(v);   // a Long shows its digits
  }

  // ===================================================================== host
  static final Map<String, String> KIND_TEXT = new HashMap<>();
  static {
    String[][] k = { { "PrecisionError", "not exact" }, { "KeyError", "no such key" }, { "IndexError", "out of range" }, { "OverflowError", "too big" }, { "DivideByZeroError", "division by zero" },
      { "ParseError", "not a number" }, { "NeedsError", "broken nis" }, { "GivesError", "broken tov" }, { "FailError", "drun" },
      { "CheckError", "failed vok" }, { "StackOverflowError", "too deep" }, { "EmptyListError", "empty list" },
      { "ArgumentError", "bad value" }, { "OutOfMemoryError", "out of memory" }, { "RangeError", "outside its range" }, { "InternalError", "VM fault" }, { "SeedError", "broken seed" }, { "StepLimit", "too many steps" } };
    for (String[] p : k) KIND_TEXT.put(p[0], p[1]);
  }
  static String errorText(IndigentError e) {
    StringBuilder b = new StringBuilder("Indigent stopped on line ").append(e.line).append(" (")
      .append(KIND_TEXT.getOrDefault(e.kind, e.kind)).append("):\n").append(e.getMessage());
    int shown = Math.min(6, e.trace.size());
    for (int i = 0; i < shown; i++) b.append("\n  inside ").append(e.trace.get(i)[0]).append(", called on line ").append(e.trace.get(i)[1]);
    if (e.trace.size() > 6) b.append("\n  … and ").append(e.trace.size() - 6).append(" more calls");
    return b.toString();
  }

  // ===================================================================== the source gate
  // Characters that can make code look different from what runs (Trojan Source, CVE-2021-42574),
  // hide text from people or AI reviewers (zero-width and Unicode tag characters), or drive a
  // terminal are refused anywhere in a program, comments and texts included. Names in code are
  // plain ASCII, so look-alike letters can't disguise them. The same rules are in indigent.js.
  static String hiddenKind(int c) {
    if ((c < 0x20 && c != 9 && c != 10 && c != 13) || (c >= 0x7f && c <= 0x9f)) return "a control character";
    if (c == 0x61c || c == 0x200e || c == 0x200f || (c >= 0x202a && c <= 0x202e) || (c >= 0x2066 && c <= 0x2069)) return "a character that changes text direction (Trojan Source)";
    if (c >= 0xe0000 && c <= 0xe007f) return "an invisible Unicode tag character, used to hide text from people reading the code";
    if (c == 0xad || c == 0x34f || c == 0x115f || c == 0x1160 || c == 0x17b4 || c == 0x17b5 || (c >= 0x180b && c <= 0x180f) ||
        (c >= 0x200b && c <= 0x200d) || (c >= 0x2060 && c <= 0x2064) || (c >= 0x206a && c <= 0x206f) || c == 0x3164 || c == 0xffa0 ||
        c == 0xfeff || (c >= 0xfff9 && c <= 0xfffb) || (c >= 0xfe00 && c <= 0xfe0d) || (c >= 0xe0100 && c <= 0xe01ef)) return "an invisible character";
    return null;
  }
  static String hex(int c) { String h = Integer.toHexString(c).toUpperCase(Locale.ROOT); return "U+" + "0000".substring(Math.min(4, h.length())) + h; }
  static void sourceGate(String src) {
    int line = 1, col = 1;
    for (int i = 0; i < src.length(); i++) {
      int c = src.charAt(i), w = 1;
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < src.length() && src.charAt(i + 1) >= 0xdc00 && src.charAt(i + 1) <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (src.charAt(i + 1) - 0xdc00); w = 2; }
      else if (c >= 0xd800 && c <= 0xdfff) throw new CompileError("a broken character (a lone UTF-16 surrogate) — the file may be damaged", line, col);
      String k = hiddenKind(c);
      if (k != null) throw new CompileError(hex(c) + " is " + k + "; Indigent doesn't allow it anywhere in a program, because it can make code look different from what runs", line, col);
      if (c == 10) { line++; col = 1; } else col += w;
      i += w - 1;
    }
  }
  // Program output goes to terminals and to AI agents that read it, so the same characters are
  // shown escaped (a backslash, u, then the code in braces) unless raw output is asked for.
  static String safeText(String s) {
    StringBuilder out = null;
    int from = 0;
    for (int i = 0; i < s.length(); i++) {
      int c = s.charAt(i), w = 1;
      if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length() && s.charAt(i + 1) >= 0xdc00 && s.charAt(i + 1) <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (s.charAt(i + 1) - 0xdc00); w = 2; }
      boolean bad = (c >= 0xd800 && c <= 0xdfff) || hiddenKind(c) != null;
      if (bad) {
        if (out == null) out = new StringBuilder();
        out.append(s, from, i).append("\\u{").append(Integer.toHexString(c).toUpperCase(Locale.ROOT)).append('}');
        from = i + w;
      }
      i += w - 1;
    }
    return out == null ? s : out.append(s, from, s.length()).toString();
  }

  // Runs compiler.seed on the source; returns the seed it writes, as JSON text.
  static String compileText(Seed compiler, String src) {
    sourceGate(src);
    StringBuilder out = new StringBuilder();
    IndigentVM vm = new IndigentVM(compiler, out::append, src);
    try { vm.run(0); }
    catch (IndigentError e) {
      String m = e.getMessage();
      if ("FailError".equals(e.kind) && m.startsWith("@")) {
        int a = m.indexOf(':'), b = m.indexOf(':', a + 1);
        throw new CompileError(m.substring(b + 1), Integer.parseInt(m.substring(1, a)), Integer.parseInt(m.substring(a + 1, b)));
      }
      throw new IllegalStateException("the compiler stopped unexpectedly: " + m);
    }
    return out.toString();
  }

  static Path findCompiler() {
    List<Path> places = new ArrayList<>();
    String home = System.getenv("INDIGENT_HOME");
    if (home != null) places.add(Paths.get(home, "compiler.seed"));
    try {
      java.security.CodeSource cs = IndigentVM.class.getProtectionDomain().getCodeSource();
      if (cs != null && cs.getLocation() != null) {
        Path p = Paths.get(cs.getLocation().toURI());
        places.add((Files.isDirectory(p) ? p : p.getParent()).resolve("compiler.seed"));
      }
    } catch (Exception ignored) { /* look elsewhere */ }
    places.add(Paths.get("compiler.seed"));
    for (Path p : places) if (Files.isRegularFile(p)) return p;
    return null;
  }

  public static void main(String[] argv) throws IOException {
    PrintStream stdout = new PrintStream(new FileOutputStream(FileDescriptor.out), false, StandardCharsets.UTF_8);
    PrintStream stderr = new PrintStream(new FileOutputStream(FileDescriptor.err), true, StandardCharsets.UTF_8);
    String usage = "Usage: java IndigentVM run|build|dis|verify|reproduce file.ind|file.seed [input text] [-o out.seed] [--max-steps N] [--allow input] [--scene frames.jsonl] [--raw-output]";
    long maxSteps = 0;
    List<String> args = new ArrayList<>(Arrays.asList(argv));
    int mi = args.indexOf("--max-steps");
    if (mi >= 0 && mi + 1 < args.size()) { maxSteps = Long.parseLong(args.get(mi + 1)); args.remove(mi + 1); args.remove(mi); }
    List<String> allowed = new ArrayList<>();
    int ai = args.indexOf("--allow");
    if (ai >= 0 && ai + 1 < args.size()) { allowed.addAll(Arrays.asList(args.get(ai + 1).split(","))); args.remove(ai + 1); args.remove(ai); }
    final boolean rawOut = args.remove("--raw-output");
    String sceneFile = null;
    int si = args.indexOf("--scene");
    if (si >= 0 && si + 1 < args.size()) { sceneFile = args.get(si + 1); args.remove(si + 1); args.remove(si); }
    argv = args.toArray(new String[0]);
    if (argv.length < 2) { stderr.println(usage); System.exit(2); }
    String cmd = argv[0], file = argv[1];
    String raw = new String(Files.readAllBytes(Paths.get(file)), StandardCharsets.UTF_8);
    boolean isSeed = file.toLowerCase(Locale.ROOT).endsWith(".seed");
    String seedText;
    if (isSeed) seedText = raw;
    else {
      Path cp = findCompiler();
      if (cp == null) { stderr.println("can't find compiler.seed — put it next to IndigentVM or set INDIGENT_HOME"); System.exit(2); }
      Seed compiler;
      try { compiler = loadSeed(new String(Files.readAllBytes(cp), StandardCharsets.UTF_8)); }
      catch (SeedError e) { stderr.println(cp + ": " + e.getMessage()); System.exit(1); return; }
      try { seedText = compileText(compiler, raw); }
      catch (CompileError e) { stderr.println(file + ":" + e.line + ":" + e.col + ": error: " + e.getMessage()); System.exit(1); return; }
    }
    switch (cmd) {
      case "run": {
        Seed seed;
        try { seed = loadSeed(seedText); } catch (SeedError e) { stderr.println(file + ": " + e.getMessage()); System.exit(1); return; }
        String input = String.join(" ", Arrays.copyOfRange(argv, 2, argv.length));
        // output is granted on the command line; input is granted by giving input text or --allow input
        List<String> grant = new ArrayList<>(Arrays.asList("output"));
        if (!input.isEmpty() || allowed.contains("input")) grant.add("input");
        if (sceneFile != null) grant.add("draw");
        List<String> missing = new ArrayList<>();
        for (String a : seed.needs) if (!grant.contains(a)) missing.add(a);
        if (!missing.isEmpty()) {
          stderr.println("Indigent didn't run this program: it needs " + String.join(" and ", missing) + ", which " + (missing.size() > 1 ? "weren't" : "wasn't")
            + " granted — on the command line, " + (missing.contains("draw") ? "add --scene frames.jsonl to save what it draws" : "give input text after the file name, or add --allow input"));
          System.exit(1); return;
        }
        IndigentVM vm = new IndigentVM(seed, s -> stdout.print(rawOut ? s : safeText(s)), input);
        // with --scene, every frame the program draws is one line of JSON in that file
        final Writer[] sw = { null };
        final String sf = sceneFile;
        if (sf != null) vm.draw = line -> {
          try { if (sw[0] == null) sw[0] = new BufferedWriter(new OutputStreamWriter(new FileOutputStream(sf), StandardCharsets.UTF_8)); sw[0].write(line); sw[0].write("\n"); }
          catch (IOException e) { throw new UncheckedIOException(e); }
        };
        try { vm.run(maxSteps); vm.endFrames(); stdout.flush(); if (sw[0] != null) sw[0].close(); }
        catch (IndigentError e) { stdout.flush(); if (sw[0] != null) sw[0].close(); stderr.println(errorText(e)); System.exit(1); }
        break;
      }
      case "build": {
        int oi = Arrays.asList(argv).indexOf("-o");
        String name = oi >= 0 && oi + 1 < argv.length ? argv[oi + 1] : file.replaceAll("\\.[^./\\\\]+$", "") + ".seed";
        Files.write(Paths.get(name), seedText.getBytes(StandardCharsets.UTF_8));
        stdout.println("Planted " + name);
        stdout.flush();
        break;
      }
      case "dis":
      case "verify": {
        Seed seed;
        try { seed = loadSeed(seedText); } catch (SeedError e) { stderr.println(file + ": " + e.getMessage()); System.exit(1); return; }
        if (cmd.equals("dis")) stdout.print(disassemble(seed));
        else {
          long words = 0;
          for (Fn f : seed.fns) words += f.code.length;
          stdout.println(file + ": verified — " + seed.fns.length + " functions, " + words + " code words, every path type-checked");
          stdout.println("needs: " + (seed.needs.isEmpty() ? "nothing" : String.join(", ", seed.needs)));
          stdout.println("sha256: " + sha256(seedText));
        }
        stdout.flush();
        break;
      }
      case "reproduce": {
        // proves a seed was built from a source by building it again: no keys or signatures to steal or break
        String src = null;
        for (int i = 2; i < argv.length; i++) if (argv[i].toLowerCase(Locale.ROOT).endsWith(".ind")) { src = argv[i]; break; }
        if (!isSeed || src == null) { stderr.println("Usage: java IndigentVM reproduce program.seed program.ind"); System.exit(2); return; }
        try { loadSeed(seedText); } catch (SeedError e) { stderr.println(file + ": " + e.getMessage()); System.exit(1); return; }
        Path cp = findCompiler();
        if (cp == null) { stderr.println("can't find compiler.seed — put it next to IndigentVM or set INDIGENT_HOME"); System.exit(2); return; }
        String rebuilt;
        try { rebuilt = compileText(loadSeed(new String(Files.readAllBytes(cp), StandardCharsets.UTF_8)), new String(Files.readAllBytes(Paths.get(src)), StandardCharsets.UTF_8)); }
        catch (CompileError e) { stderr.println(src + ":" + e.line + ":" + e.col + ": error: " + e.getMessage()); System.exit(1); return; }
        if (rebuilt.equals(seedText)) stdout.println("reproduced: " + file + " is exactly what " + src + " compiles to");
        else { stdout.println("NOT reproduced: " + file + " is not what " + src + " compiles to"); stdout.flush(); System.exit(1); }
        stdout.flush();
        break;
      }
      default: stderr.println(usage); System.exit(2);
    }
  }
  static String sha256(String text) {
    try {
      byte[] h = java.security.MessageDigest.getInstance("SHA-256").digest(text.getBytes(StandardCharsets.UTF_8));
      StringBuilder b = new StringBuilder();
      for (byte x : h) b.append(String.format("%02x", x));
      return b.toString();
    } catch (java.security.NoSuchAlgorithmException e) { throw new IllegalStateException(e); }
  }
}
