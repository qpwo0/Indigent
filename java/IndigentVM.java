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
//   java IndigentVM build compiler.ind -o compiler.seed  (the compiler rebuilds itself)
//
// compiler.seed is looked for in $INDIGENT_HOME, next to IndigentVM.class, then in the current folder.

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.util.*;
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
  static final class CompileError extends RuntimeException {
    final int line, col;
    CompileError(String msg, int line, int col) { super(msg, null, false, false); this.line = line; this.col = col; }
  }

  // ===================================================================== seeds
  static final class TypeD { String k, unit; int elem = -1; String name; String[] fieldNames; int[] fieldTypes; }
  static final class Fn { String name, shortName, kind; int params, slots; int[] code, lines; String[] names; }
  static final class Seed { TypeD[] types; Object[] consts; Fn[] fns; }
  static final int SEED_VERSION = 1, MAX_DEPTH = 10000;

  static final String[] OPS = { "HALT", "CONST", "INT", "POP", "DUP", "DUP2", "LOAD", "STORE", "GETF", "SETF", "GETI", "SETI", "LEN", "SLICE",
    "ADDI", "SUBI", "MULI", "DIVI", "MODI", "NEGI", "ADDR", "SUBR", "MULR", "DIVR", "MODR", "NEGR",
    "CONCAT", "LT", "LE", "GT", "GE", "EQ", "NE", "EQD", "NED", "NOT", "JMP", "JF", "JT", "JFK", "JTK",
    "CALL", "RET", "RETV", "CALLB", "STR", "STRN", "LIST", "MAKE", "COPY", "SETALL", "FILL",
    "SAY", "WRITE", "TOINT", "PARSEI", "PARSER", "FAIL", "STEPCHK", "RANGETEST" };
  static final int[] ARITY = { 0, 1, 1, 0, 0, 0, 1, 1, 1, 1, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
    0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 1, 2, 0, 0, 3, 1, 1, 1, 2, 1, 0, 1, 0, 0, 0, 0, 0, 2, 0, 4 };
  static final int HALT = 0, CONST = 1, INT = 2, POP = 3, DUP = 4, DUP2 = 5, LOAD = 6, STORE = 7, GETF = 8, SETF = 9, GETI = 10, SETI = 11,
    LEN = 12, SLICE = 13, ADDI = 14, SUBI = 15, MULI = 16, DIVI = 17, MODI = 18, NEGI = 19, ADDR = 20, SUBR = 21, MULR = 22, DIVR = 23,
    MODR = 24, NEGR = 25, CONCAT = 26, LT = 27, LE = 28, GT = 29, GE = 30, EQ = 31, NE = 32, EQD = 33, NED = 34, NOT = 35, JMP = 36,
    JF = 37, JT = 38, JFK = 39, JTK = 40, CALL = 41, RET = 42, RETV = 43, CALLB = 44, STR = 45, STRN = 46, LIST = 47, MAKE = 48,
    COPY = 49, SETALL = 50, FILL = 51, SAY = 52, WRITE = 53, TOINT = 54, PARSEI = 55, PARSER = 56, FAIL = 57, STEPCHK = 58, RANGETEST = 59;
  static final String[] BUILTINS = { "io.input", "math.sqrt", "math.floor", "math.ceil", "math.round", "math.pow", "math.absi", "math.absr",
    "math.maxi", "math.mini", "math.maxr", "math.minr", "s.upper", "s.lower", "s.trim", "s.has", "s.starts", "s.ends", "s.find", "s.replace",
    "s.repeat", "s.split", "l.has", "l.find", "l.join", "l.add", "l.insert", "l.remove", "l.pop", "l.clear", "l.reversed", "l.sorted",
    "l.sumi", "l.sumr", "l.min", "l.max" };

  // ---- a small JSON reader, enough for seeds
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
    Object value() {
      char c = s.charAt(i);
      switch (c) {
        case '{': return obj();
        case '[': return arr();
        case '"': return str();
        case 't': i += 4; return Boolean.TRUE;
        case 'f': i += 5; return Boolean.FALSE;
        case 'n': i += 4; return null;
        default: return num();
      }
    }
    Map<String, Object> obj() {
      Map<String, Object> m = new LinkedHashMap<>();
      i++; ws();
      if (s.charAt(i) == '}') { i++; return m; }
      for (;;) {
        ws(); String k = str(); ws(); i++; ws();
        m.put(k, value()); ws();
        if (s.charAt(i++) == '}') return m;
      }
    }
    List<Object> arr() {
      List<Object> a = new ArrayList<>();
      i++; ws();
      if (s.charAt(i) == ']') { i++; return a; }
      for (;;) {
        ws(); a.add(value()); ws();
        if (s.charAt(i++) == ']') return a;
      }
    }
    String str() {
      i++;
      StringBuilder b = new StringBuilder();
      for (;;) {
        char c = s.charAt(i++);
        if (c == '"') return b.toString();
        if (c != '\\') { b.append(c); continue; }
        char e = s.charAt(i++);
        switch (e) {
          case 'n': b.append('\n'); break;
          case 't': b.append('\t'); break;
          case 'r': b.append('\r'); break;
          case 'b': b.append('\b'); break;
          case 'f': b.append('\f'); break;
          case 'u': b.append((char) Integer.parseInt(s.substring(i, i + 4), 16)); i += 4; break;
          default: b.append(e);
        }
      }
    }
    Double num() {
      int st = i;
      while (i < s.length() && "+-0123456789.eE".indexOf(s.charAt(i)) >= 0) i++;
      return Double.valueOf(s.substring(st, i));
    }
  }

  @SuppressWarnings("unchecked")
  static Seed loadSeed(String text) {
    Object o;
    try { o = Json.parse(text); } catch (RuntimeException e) { throw new IllegalArgumentException("this isn't a readable Indigent seed"); }
    if (!(o instanceof Map) || !"indigent-seed".equals(((Map<String, Object>) o).get("magic"))) throw new IllegalArgumentException("this isn't a Indigent seed");
    Map<String, Object> m = (Map<String, Object>) o;
    int version = ((Double) m.get("version")).intValue();
    if (version != SEED_VERSION) throw new IllegalArgumentException("this seed is version " + version + "; this VM runs version " + SEED_VERSION);
    Seed seed = new Seed();
    List<Object> types = (List<Object>) m.get("types");
    seed.types = new TypeD[types.size()];
    for (int i = 0; i < types.size(); i++) {
      Map<String, Object> t = (Map<String, Object>) types.get(i);
      TypeD d = new TypeD();
      d.k = (String) t.get("k");
      d.unit = (String) t.get("unit");
      if (t.containsKey("elem")) d.elem = ((Double) t.get("elem")).intValue();
      if ("shape".equals(d.k)) {
        d.name = (String) t.get("name");
        List<Object> fs = (List<Object>) t.get("fields");
        d.fieldNames = new String[fs.size()];
        d.fieldTypes = new int[fs.size()];
        for (int f = 0; f < fs.size(); f++) {
          List<Object> pair = (List<Object>) fs.get(f);
          d.fieldNames[f] = (String) pair.get(0);
          d.fieldTypes[f] = ((Double) pair.get(1)).intValue();
        }
      }
      seed.types[i] = d;
    }
    seed.consts = ((List<Object>) m.get("consts")).toArray();
    List<Object> fns = (List<Object>) m.get("fns");
    seed.fns = new Fn[fns.size()];
    for (int i = 0; i < fns.size(); i++) {
      Map<String, Object> f = (Map<String, Object>) fns.get(i);
      Fn fn = new Fn();
      fn.name = (String) f.get("name");
      fn.shortName = (String) f.get("short");
      fn.kind = (String) f.get("kind");
      fn.params = ((Double) f.get("params")).intValue();
      fn.slots = ((Double) f.get("slots")).intValue();
      fn.code = ints((List<Object>) f.get("code"));
      fn.lines = ints((List<Object>) f.get("lines"));
      List<Object> names = (List<Object>) f.get("names");
      fn.names = names.toArray(new String[0]);
      seed.fns[i] = fn;
    }
    return seed;
  }
  static int[] ints(List<Object> xs) {
    int[] r = new int[xs.size()];
    for (int i = 0; i < r.length; i++) r[i] = ((Double) xs.get(i)).intValue();
    return r;
  }

  // ===================================================================== formatting
  static String fmtDouble(double x) {
    if (Double.isNaN(x)) return "nan";
    if (x == Double.POSITIVE_INFINITY) return "infinity";
    if (x == Double.NEGATIVE_INFINITY) return "-infinity";
    if (x == 0) return "0";
    // shortest digits that read back as x, each try rounded exactly from x's true value
    java.math.BigDecimal exact = new java.math.BigDecimal(Math.abs(x)), r = null;
    for (int p = 1; p <= 17; p++) {
      r = exact.round(new java.math.MathContext(p, java.math.RoundingMode.HALF_EVEN));
      if (r.doubleValue() == Math.abs(x)) break;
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
      case "shape": return d.name;
      case "int": return d.unit == null ? "tal" : "tal " + d.unit;
      case "real": return d.unit == null ? "dek" : "dek " + d.unit;
      case "bool": return "vis";
      case "text": return "ser";
      default: return d.k;
    }
  }
  @SuppressWarnings("unchecked")
  static String fmtV(TypeD[] types, int id, Object v, boolean nested) {
    TypeD d = types[id];
    switch (d.k) {
      case "int": return d.unit == null ? Long.toString((long) (double) (Double) v) : Long.toString((long) (double) (Double) v) + " " + d.unit;
      case "real": return d.unit == null ? fmtDouble((Double) v) : fmtDouble((Double) v) + " " + d.unit;
      case "bool": return (Boolean) v ? "ya" : "nai";
      case "text": return nested ? quote((String) v) : (String) v;
      case "list": {
        StringBuilder b = new StringBuilder("[");
        List<Object> xs = (List<Object>) v;
        for (int i = 0; i < xs.size(); i++) { if (i > 0) b.append(", "); b.append(fmtV(types, d.elem, xs.get(i), true)); }
        return b.append(']').toString();
      }
      case "shape": {
        StringBuilder b = new StringBuilder(d.name).append('(');
        Object[] o = (Object[]) v;
        for (int i = 0; i < d.fieldNames.length; i++) {
          if (i > 0) b.append(", ");
          b.append(d.fieldNames[i]).append(": ").append(fmtV(types, d.fieldTypes[i], o[i], true));
        }
        return b.append(')').toString();
      }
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
  @SuppressWarnings("unchecked")
  static Object cloneV(TypeD[] types, int id, Object v) {
    TypeD d = types[id];
    if ("list".equals(d.k)) {
      List<Object> xs = (List<Object>) v, r = new ArrayList<>(xs.size());
      for (Object x : xs) r.add(cloneV(types, d.elem, x));
      return r;
    }
    if ("shape".equals(d.k)) {
      Object[] o = (Object[]) v, r = new Object[o.length];
      for (int i = 0; i < o.length; i++) r[i] = cloneV(types, d.fieldTypes[i], o[i]);
      return r;
    }
    return v;
  }
  @SuppressWarnings("unchecked")
  static boolean eqV(TypeD[] types, int id, Object a, Object b) {
    TypeD d = types[id];
    if ("list".equals(d.k)) {
      if (a == b) return true;
      List<Object> x = (List<Object>) a, y = (List<Object>) b;
      if (x.size() != y.size()) return false;
      for (int i = 0; i < x.size(); i++) if (!eqV(types, d.elem, x.get(i), y.get(i))) return false;
      return true;
    }
    if ("shape".equals(d.k)) {
      Object[] x = (Object[]) a, y = (Object[]) b;
      for (int i = 0; i < d.fieldTypes.length; i++) if (!eqV(types, d.fieldTypes[i], x[i], y[i])) return false;
      return true;
    }
    return same(a, b);
  }
  static boolean same(Object a, Object b) {
    if (a instanceof Double) return (double) (Double) a == (double) (Double) b;
    return a.equals(b);
  }

  // ===================================================================== runtime helpers
  static IndigentError rt(String kind, String msg) { return new IndigentError(kind, msg); }
  static IndigentError overflow() { return rt("OverflowError", "the result doesn't fit in a tal (from -2147483648 to 2147483647)"); }
  static double chkI(double r) { if (r > 2147483647.0 || r < -2147483648.0) throw overflow(); return r; }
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
  static double textToInt(String o) {
    if (!wholeNumberText(o)) throw rt("ParseError", cut(quote(o), 220) + " isn't a whole number");
    String t = trimWs(o);
    double v = Double.parseDouble(t);
    if (v > 2147483647.0 || v < -2147483648.0) throw rt("OverflowError", cut(t, 200) + " doesn't fit in a tal");
    return (double) (int) v;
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
  static int size(Object o) { return o instanceof String ? ((String) o).length() : ((List<?>) o).size(); }
  static int cmp(Object a, Object b) {
    if (a instanceof Double) { double x = (Double) a, y = (Double) b; return x < y ? -1 : x > y ? 1 : 0; }
    int c = ((String) a).compareTo((String) b);
    return c < 0 ? -1 : c > 0 ? 1 : 0;
  }
  static boolean less(Object a, Object b) {
    if (a instanceof Double) return (Double) a < (Double) b;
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
  long steps;

  IndigentVM(Seed seed, Consumer<String> out, String input) { this.seed = seed; this.out = out; this.input = input == null ? "" : input; }

  @SuppressWarnings("unchecked")
  Object builtin(int id, Object[] a, int t) {
    TypeD[] types = seed.types;
    switch (id) {
      case 0: return input;
      case 1: return Math.sqrt((Double) a[0]);
      case 2: return Math.floor((Double) a[0]);
      case 3: return Math.ceil((Double) a[0]);
      case 4: return roundAway((Double) a[0]);
      case 5: return StrictMath.pow((Double) a[0], (Double) a[1]);
      case 6: { double x = (Double) a[0]; if (x == -2147483648.0) throw overflow(); return Math.abs(x); }
      case 7: return Math.abs((Double) a[0]);
      case 8: { double x = (Double) a[0], y = (Double) a[1]; return x > y ? x : y; }
      case 9: { double x = (Double) a[0], y = (Double) a[1]; return x < y ? x : y; }
      case 10: { double x = (Double) a[0], y = (Double) a[1]; return Double.isNaN(x) || Double.isNaN(y) ? Double.NaN : x > y ? x : y; }
      case 11: { double x = (Double) a[0], y = (Double) a[1]; return Double.isNaN(x) || Double.isNaN(y) ? Double.NaN : x < y ? x : y; }
      case 12: return upper((String) a[0]);
      case 13: return lower((String) a[0]);
      case 14: return trimWs((String) a[0]);
      case 15: return ((String) a[0]).contains((String) a[1]);
      case 16: return ((String) a[0]).startsWith((String) a[1]);
      case 17: return ((String) a[0]).endsWith((String) a[1]);
      case 18: return (double) ((String) a[0]).indexOf((String) a[1]);
      case 19: {
        if (((String) a[1]).isEmpty()) throw rt("ArgumentError", "can't replace empty text");
        return ((String) a[0]).replace((String) a[1], (String) a[2]);
      }
      case 20: {
        double k = (Double) a[1];
        String s = (String) a[0];
        if (k < 0) throw rt("ArgumentError", "can't repeat text " + n(k) + " times");
        if (s.length() * k > 100000000) throw rt("OutOfMemoryError", "this text would be too long");
        return s.repeat((int) k);
      }
      case 21: return split((String) a[0], (String) a[1]);
      case 22: { for (Object x : (List<Object>) a[0]) if (eqV(types, t, x, a[1])) return true; return false; }
      case 23: {
        List<Object> xs = (List<Object>) a[0];
        for (int i = 0; i < xs.size(); i++) if (eqV(types, t, xs.get(i), a[1])) return (double) i;
        return -1.0;
      }
      case 24: {
        StringBuilder b = new StringBuilder();
        List<Object> xs = (List<Object>) a[0];
        for (int i = 0; i < xs.size(); i++) { if (i > 0) b.append((String) a[1]); b.append(fmtV(types, t, xs.get(i), false)); }
        return b.toString();
      }
      case 25: ((List<Object>) a[0]).add(a[1]); return null;
      case 26: {
        List<Object> xs = (List<Object>) a[0];
        double at = (Double) a[1];
        if (at < 0 || at > xs.size()) throw rt("IndexError", "can't insert at " + n(at) + " in a list of size " + xs.size());
        xs.add((int) at, a[2]);
        return null;
      }
      case 27: {
        List<Object> xs = (List<Object>) a[0];
        double at = (Double) a[1];
        if (at < 0 || at >= xs.size()) throw rt("IndexError", "index " + n(at) + " is outside the list (size " + xs.size() + ")");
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
        List<Object> xs = (List<Object>) a[0], r = new ArrayList<>(xs.size());
        for (int i = xs.size() - 1; i >= 0; i--) r.add(copyV(types, t, xs.get(i)));
        return r;
      }
      case 31: { List<Object> r = new ArrayList<>((List<Object>) a[0]); r.sort(IndigentVM::cmp); return r; }
      case 32: { double s = 0; for (Object x : (List<Object>) a[0]) s = chkI(s + (Double) x); return s; }
      case 33: { double s = 0; for (Object x : (List<Object>) a[0]) s += (Double) x; return s; }
      case 34: case 35: {
        List<Object> xs = (List<Object>) a[0];
        if (xs.isEmpty()) throw rt("EmptyListError", "can't take the " + (id == 34 ? "min" : "max") + " of an empty list");
        double m = (Double) xs.get(0);
        for (Object o : xs) { double x = (Double) o; if (Double.isNaN(x)) return Double.NaN; if (id == 35 ? x > m : x < m) m = x; }
        return m;
      }
    }
    throw new IllegalStateException("unknown built-in " + id);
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
          case INT: st[sp++] = (double) code[pc + 1]; pc += 2; break;
          case POP: sp--; pc += 1; break;
          case DUP: st[sp] = st[sp - 1]; sp++; pc += 1; break;
          case DUP2: st[sp] = st[sp - 2]; st[sp + 1] = st[sp - 1]; sp += 2; pc += 1; break;
          case LOAD: st[sp++] = locals[code[pc + 1]]; pc += 2; break;
          case STORE: locals[code[pc + 1]] = st[--sp]; pc += 2; break;
          case GETF: st[sp - 1] = ((Object[]) st[sp - 1])[code[pc + 1]]; pc += 2; break;
          case SETF: { Object v = st[--sp]; ((Object[]) st[--sp])[code[pc + 1]] = v; pc += 2; break; }
          case GETI: {
            double i = (Double) st[--sp];
            Object o = st[--sp];
            int len = size(o);
            if (i < 0 || i >= len) throw rt("IndexError", "index " + n(i) + " is outside the " + what(o) + " (size " + len + ")");
            st[sp++] = o instanceof String ? String.valueOf(((String) o).charAt((int) i)) : ((List<Object>) o).get((int) i);
            pc += 1; break;
          }
          case SETI: {
            Object v = st[--sp];
            double i = (Double) st[--sp];
            List<Object> o = (List<Object>) st[--sp];
            if (i < 0 || i >= o.size()) throw rt("IndexError", "index " + n(i) + " is outside the list (size " + o.size() + ")");
            o.set((int) i, v);
            pc += 1; break;
          }
          case LEN: st[sp - 1] = (double) size(st[sp - 1]); pc += 1; break;
          case SLICE: {
            double b = (Double) st[--sp], a = (Double) st[--sp];
            Object o = st[--sp];
            double end = code[pc + 1] != 0 ? b + 1 : b;
            int len = size(o);
            if (a < 0 || end > len || a > end) throw rt("IndexError", "slice " + n(a) + "..<" + n(end) + " is outside the " + what(o) + " (size " + len + ")");
            if (o instanceof String) st[sp++] = ((String) o).substring((int) a, (int) end);
            else {
              TypeD d = types[code[pc + 2]];
              List<Object> src = (List<Object>) o, r = new ArrayList<>((int) (end - a));
              for (int k = (int) a; k < (int) end; k++) r.add(copyV(types, d.elem, src.get(k)));
              st[sp++] = r;
            }
            pc += 3; break;
          }
          case ADDI: { double b = (Double) st[--sp]; st[sp - 1] = chkI((Double) st[sp - 1] + b); pc += 1; break; }
          case SUBI: { double b = (Double) st[--sp]; st[sp - 1] = chkI((Double) st[sp - 1] - b); pc += 1; break; }
          case MULI: { double b = (Double) st[--sp]; st[sp - 1] = (double) (int) chkI((Double) st[sp - 1] * b); pc += 1; break; }
          case DIVI: {
            double b = (Double) st[--sp], a = (Double) st[sp - 1];
            if (b == 0) throw rt("DivideByZeroError", "division by zero");
            if (a == -2147483648.0 && b == -1) throw overflow();
            st[sp - 1] = (double) (int) (a / b); pc += 1; break;
          }
          case MODI: {
            double b = (Double) st[--sp], a = (Double) st[sp - 1];
            if (b == 0) throw rt("DivideByZeroError", "division by zero");
            st[sp - 1] = (double) (int) (a % b); pc += 1; break;
          }
          case NEGI: { double a = (Double) st[sp - 1]; if (a == -2147483648.0) throw overflow(); st[sp - 1] = (double) (int) -a; pc += 1; break; }
          case ADDR: { double b = (Double) st[--sp]; st[sp - 1] = (Double) st[sp - 1] + b; pc += 1; break; }
          case SUBR: { double b = (Double) st[--sp]; st[sp - 1] = (Double) st[sp - 1] - b; pc += 1; break; }
          case MULR: { double b = (Double) st[--sp]; st[sp - 1] = (Double) st[sp - 1] * b; pc += 1; break; }
          case DIVR: { double b = (Double) st[--sp]; st[sp - 1] = (Double) st[sp - 1] / b; pc += 1; break; }
          case MODR: { double b = (Double) st[--sp]; st[sp - 1] = (Double) st[sp - 1] % b; pc += 1; break; }
          case NEGR: st[sp - 1] = -(Double) st[sp - 1]; pc += 1; break;
          case CONCAT: { String b = (String) st[--sp]; st[sp - 1] = (String) st[sp - 1] + b; pc += 1; break; }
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
            pc += 4; break;
          }
          case STR: st[sp - 1] = fmtV(types, code[pc + 1], st[sp - 1], false); pc += 2; break;
          case STRN: st[sp - 1] = fmtV(types, code[pc + 1], st[sp - 1], true); pc += 2; break;
          case LIST: {
            int k = code[pc + 1];
            List<Object> xs = new ArrayList<>(Math.max(k, 4));
            for (int i = sp - k; i < sp; i++) xs.add(st[i]);
            sp -= k;
            st[sp++] = xs;
            pc += 2; break;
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
            double k = (Double) st[--sp];
            if (k < 0) throw rt("ArgumentError", "can't fill a list with " + n(k) + " items");
            if (k > 50000000) throw rt("OutOfMemoryError", "not enough memory for this list");
            List<Object> r = new ArrayList<>((int) k);
            for (int i = 0; i < (int) k; i++) r.add(cloneV(types, code[pc + 1], v));
            st[sp++] = r;
            pc += 2; break;
          }
          case SAY: out.accept(st[--sp] + "\n"); pc += 1; break;
          case WRITE: out.accept((String) st[--sp]); pc += 1; break;
          case TOINT: {
            double x = (Double) st[sp - 1];
            if (Double.isNaN(x) || x <= -2147483649.0 || x >= 2147483648.0) throw rt("OverflowError", fmtDouble(x) + " doesn't fit in a tal");
            st[sp - 1] = (double) (int) x; pc += 1; break;
          }
          case PARSEI: st[sp - 1] = textToInt((String) st[sp - 1]); pc += 1; break;
          case PARSER: st[sp - 1] = textToReal((String) st[sp - 1]); pc += 1; break;
          case FAIL: {
            IndigentError e = rt((String) consts[code[pc + 1]], (String) st[--sp]);
            e.blameCaller = code[pc + 2] != 0;
            throw e;
          }
          case STEPCHK: if ((Double) st[--sp] == 0) throw rt("ArgumentError", "a range can't step by 0"); pc += 1; break;
          case RANGETEST: {
            double i = (Double) locals[code[pc + 1]], h = (Double) locals[code[pc + 2]], s = (Double) locals[code[pc + 3]];
            boolean incl = code[pc + 4] != 0;
            st[sp++] = s > 0 ? (incl ? i <= h : i < h) : (incl ? i >= h : i > h);
            pc += 5; break;
          }
          default: throw new IllegalStateException("bad opcode " + code[pc] + " at " + pc + " in " + fn.name);
        }
      }
    } catch (IndigentError e) {
      if (e.line == null) e.line = e.blameCaller ? frame.callLine : fn.lines[at];
      int first = e.blameCaller ? frames.size() - 2 : frames.size() - 1;
      for (int i = first; i >= 1; i--) e.trace.add(new Object[] { frames.get(i).fn.name, frames.get(i).callLine });
      throw e;
    } finally { this.steps = steps; }
  }
  static boolean isNaN(Object a, Object b) { return a instanceof Double && (Double.isNaN((Double) a) || Double.isNaN((Double) b)); }

  // ===================================================================== disassembler
  static String disassemble(Seed seed) {
    StringBuilder out = new StringBuilder();
    out.append("-- seed v1: ").append(pl(seed.fns.length, "function")).append(", ").append(pl(seed.consts.length, "constant"))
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
          case LIST: arg = a[0] + " items"; break;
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
    return String.valueOf(v);
  }

  // ===================================================================== host
  static final Map<String, String> KIND_TEXT = new HashMap<>();
  static {
    String[][] k = { { "IndexError", "out of range" }, { "OverflowError", "too big" }, { "DivideByZeroError", "division by zero" },
      { "ParseError", "not a number" }, { "NeedsError", "broken nis" }, { "GivesError", "broken tov" }, { "FailError", "drun" },
      { "CheckError", "failed vok" }, { "StackOverflowError", "too deep" }, { "EmptyListError", "empty list" },
      { "ArgumentError", "bad value" }, { "OutOfMemoryError", "out of memory" }, { "RangeError", "outside its range" }, { "StepLimit", "too many steps" } };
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

  // Runs compiler.seed on the source; returns the seed it writes, as JSON text.
  static String compileText(Seed compiler, String src) {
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
    String usage = "Usage: java IndigentVM run|build|dis file.ind|file.seed [-o out.seed]";
    if (argv.length < 2) { stderr.println(usage); System.exit(2); }
    String cmd = argv[0], file = argv[1];
    String raw = new String(Files.readAllBytes(Paths.get(file)), StandardCharsets.UTF_8);
    boolean isSeed = file.toLowerCase(Locale.ROOT).endsWith(".seed");
    String seedText;
    if (isSeed) seedText = raw;
    else {
      Path cp = findCompiler();
      if (cp == null) { stderr.println("can't find compiler.seed — put it next to IndigentVM or set INDIGENT_HOME"); System.exit(2); }
      Seed compiler = loadSeed(new String(Files.readAllBytes(cp), StandardCharsets.UTF_8));
      try { seedText = compileText(compiler, raw); }
      catch (CompileError e) { stderr.println(file + ":" + e.line + ":" + e.col + ": error: " + e.getMessage()); System.exit(1); return; }
    }
    switch (cmd) {
      case "run": {
        Seed seed;
        try { seed = loadSeed(seedText); } catch (IllegalArgumentException e) { stderr.println(file + ": " + e.getMessage()); System.exit(1); return; }
        String input = String.join(" ", Arrays.copyOfRange(argv, 2, argv.length));
        IndigentVM vm = new IndigentVM(seed, stdout::print, input);
        try { vm.run(0); stdout.flush(); }
        catch (IndigentError e) { stdout.flush(); stderr.println(errorText(e)); System.exit(1); }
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
        stdout.print(disassemble(loadSeed(seedText)));
        stdout.flush();
        break;
      default: stderr.println(usage); System.exit(2);
    }
  }
}
