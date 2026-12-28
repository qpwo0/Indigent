// The playground's 3D view and plots. Frames come from programs that use gor: each is one line of
// JSON, {"s": shapes, "p": plot points}. Drawn on a 2D canvas with no library: shapes are projected
// with a perspective camera, sorted back to front and shaded by depth.
(function (root) {
  "use strict";
  const MAX_FRAMES = 20000, MAX_CHARS = 64 * 1024 * 1024;
  let frames = [], chars = 0, dropped = 0, series = new Map(), order = [];
  let cur = 0, playing = true, follow = true, fps = 30, lastTick = 0;
  let yaw = 0.7, pitch = 0.45, zoom = 1, centre = [0, 0, 0], radius = 1, fitted = false;
  let el = null, plotEl = null, onChange = () => {};

  // ---- frames
  function reset() {
    frames = []; chars = 0; dropped = 0; series = new Map(); order = [];
    cur = 0; playing = true; follow = true; fitted = false;
    draw(); drawPlot(); onChange();
  }
  function addFrame(line) {
    if (frames.length >= MAX_FRAMES || chars + line.length > MAX_CHARS) { dropped++; return; }
    let f;
    try { f = JSON.parse(line); } catch (e) { return; }
    chars += line.length;
    const shapes = Array.isArray(f.s) ? f.s : [], pts = Array.isArray(f.p) ? f.p : [];
    for (const p of pts) {
      if (!Array.isArray(p) || typeof p[0] !== "string") continue;
      if (!series.has(p[0])) { series.set(p[0], []); order.push(p[0]); }
      series.get(p[0]).push([+p[1], +p[2]]);
    }
    if (shapes.length) frames.push(shapes);
    if (!fitted && shapes.length) fit(shapes);
    if (follow) cur = frames.length - 1;
    onChange();
  }
  const hasScene = () => frames.length > 0;
  const hasPlot = () => order.length > 0;

  // the camera looks at the middle of the first frame, far enough back to see all of it
  function fit(shapes) {
    let lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    const take = (x, y, z, r) => { const p = [x, y, z]; for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i] - r); hi[i] = Math.max(hi[i], p[i] + r); } };
    for (const s of shapes) {
      if (s[0] === "s") take(s[1], s[2], s[3], s[4]);
      else if (s[0] === "b") take(s[1], s[2], s[3], Math.max(s[4], s[5], s[6]) / 2);
      else if (s[0] === "l") { take(s[1], s[2], s[3], 0); take(s[4], s[5], s[6], 0); }
      else take(s[1], s[2], s[3], 0);
    }
    centre = lo.map((v, i) => (v + hi[i]) / 2);
    radius = Math.max(1e-9, Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) / 2);
    fitted = true; zoom = 1;
  }

  // ---- projection: rotate about the centre (yaw, then pitch), then perspective
  function camera(w, h) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const dist = radius * 3.2 / zoom, f = Math.min(w, h) * 1.25;
    return (x, y, z) => {
      x -= centre[0]; y -= centre[1]; z -= centre[2];
      const x1 = cy * x - sy * z, z1 = sy * x + cy * z;
      const y2 = cp * y - sp * z1, z2 = sp * y + cp * z1;
      const d = dist - z2;
      if (d <= radius * 0.02) return null;
      return [w / 2 + x1 * f / d, h / 2 - y2 * f / d, d, f / d];
    };
  }
  function shade(hex, k) {
    const n = parseInt(hex.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255];
    return "rgb(" + c.map(v => Math.max(0, Math.min(255, Math.round(v * k)))).join(",") + ")";
  }
  const BOX = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  function draw() {
    if (!el) return;
    const cv = el.canvas, dpr = Math.min(2, root.devicePixelRatio || 1);
    const w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#0c1813"; g.fillRect(0, 0, w, h);
    const P = camera(w, h);
    // a faint floor grid through the centre, so motion and depth read at a glance
    g.lineWidth = 1; g.strokeStyle = "rgba(160,200,170,0.13)";
    const step = niceStep(radius / 3), n = 6;
    for (let i = -n; i <= n; i++) {
      for (const [a, b] of [[[i * step, 0, -n * step], [i * step, 0, n * step]], [[-n * step, 0, i * step], [n * step, 0, i * step]]]) {
        const p = P(centre[0] + a[0], centre[1] - radius * 0.7, centre[2] + a[2]), q = P(centre[0] + b[0], centre[1] - radius * 0.7, centre[2] + b[2]);
        if (p && q) { g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); }
      }
    }
    const shapes = frames[cur] || [];
    const items = [];
    for (const s of shapes) {
      if (s[0] === "s") { const p = P(s[1], s[2], s[3]); if (p) items.push([p[2], 0, p, s[4] * p[3], s[5]]); }
      else if (s[0] === "p") { const p = P(s[1], s[2], s[3]); if (p) items.push([p[2], 1, p, 0, s[4]]); }
      else if (s[0] === "l") { const p = P(s[1], s[2], s[3]), q = P(s[4], s[5], s[6]); if (p && q) items.push([(p[2] + q[2]) / 2, 2, p, q, s[7]]); }
      else if (s[0] === "b") {
        const c = [s[1], s[2], s[3]], hs = [s[4] / 2, s[5] / 2, s[6] / 2], v = [];
        for (let k = 0; k < 8; k++) v.push(P(c[0] + (k & 1 ? hs[0] : -hs[0]), c[1] + (k & 2 ? hs[1] : -hs[1]), c[2] + (k & 4 ? hs[2] : -hs[2])));
        if (v.some(x => !x)) continue;
        BOX.forEach((face, fi) => {
          const q = face.map(k => v[k]);
          const area = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]);
          if (area <= 0) return;
          items.push([q.reduce((t, x) => t + x[2], 0) / 4, 3, q, [1, 0.62, 0.86, 0.74, 0.8, 0.7][fi], s[7]]);
        });
      }
    }
    items.sort((a, b) => b[0] - a[0]);
    const near = radius * 3.2 / zoom;
    for (const it of items) {
      const fog = Math.max(0.45, Math.min(1.15, 1.35 - 0.35 * it[0] / near));
      if (it[1] === 0) {
        const [x, y] = it[2], r = Math.max(0.6, it[3]);
        const gr = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
        gr.addColorStop(0, shade(it[4], 1.45 * fog)); gr.addColorStop(0.55, shade(it[4], 1.0 * fog)); gr.addColorStop(1, shade(it[4], 0.45 * fog));
        g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 6.283185307179586); g.fill();
      } else if (it[1] === 1) {
        g.fillStyle = shade(it[4], fog); g.fillRect(it[2][0] - 1.5, it[2][1] - 1.5, 3, 3);
      } else if (it[1] === 2) {
        g.strokeStyle = shade(it[4], fog); g.lineWidth = 1.6; g.beginPath(); g.moveTo(it[2][0], it[2][1]); g.lineTo(it[3][0], it[3][1]); g.stroke();
      } else {
        const q = it[2]; g.fillStyle = shade(it[4], it[3] * fog); g.strokeStyle = shade(it[4], it[3] * fog * 0.7);
        g.beginPath(); g.moveTo(q[0][0], q[0][1]); for (let k = 1; k < 4; k++) g.lineTo(q[k][0], q[k][1]); g.closePath(); g.fill(); g.stroke();
      }
    }
    el.label.textContent = frames.length ? `frame ${cur + 1} of ${frames.length}${dropped ? ` (${dropped} more not kept)` : ""} · ${shapes.length} shapes` : "";
    el.slider.max = Math.max(0, frames.length - 1); el.slider.value = cur;
    el.play.textContent = playing ? "❚❚ Pause" : "▶ Play";
  }
  function niceStep(x) { const p = Math.pow(10, Math.floor(Math.log10(x))), m = x / p; return (m < 2 ? 1 : m < 5 ? 2 : 5) * p; }

  // ---- plots: every series named in gor.ciz, drawn as a line with its name at its end
  const PAL = ["#8fd14f", "#7fcbe9", "#f2c879", "#f6a27f", "#c7a4ff", "#7fd8c4", "#ff8a80", "#e2eddb"];
  function drawPlot() {
    if (!plotEl) return;
    const cv = plotEl, dpr = Math.min(2, root.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    const g = cv.getContext("2d");
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#0c1813"; g.fillRect(0, 0, w, h);
    if (!order.length) return;
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    for (const nm of order) for (const [x, y] of series.get(nm)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    if (x1 === x0) { x0 -= 1; x1 += 1; }
    if (y1 === y0) { y0 -= 1; y1 += 1; }
    const pad = (y1 - y0) * 0.06; y0 -= pad; y1 += pad;
    const L = 76, R = 120, T = 16, B = 34;
    const X = x => L + (x - x0) / (x1 - x0) * (w - L - R), Y = y => h - B - (y - y0) / (y1 - y0) * (h - T - B);
    g.font = "12px 'JetBrains Mono', monospace"; g.fillStyle = "#9db3a1"; g.strokeStyle = "rgba(160,200,170,0.15)"; g.lineWidth = 1;
    const ty = niceStep((y1 - y0) / 4), tx = niceStep((x1 - x0) / 5);
    for (let i = Math.ceil(y0 / ty); i * ty <= y1; i++) { const v = i * ty; g.beginPath(); g.moveTo(L, Y(v)); g.lineTo(w - R, Y(v)); g.stroke(); g.textAlign = "right"; g.fillText(fmt(v, ty), L - 6, Y(v) + 4); }
    for (let i = Math.ceil(x0 / tx); i * tx <= x1; i++) { const v = i * tx; g.textAlign = "center"; g.fillText(fmt(v, tx), X(v), h - B + 18); }
    order.forEach((nm, i) => {
      const pts = series.get(nm), c = PAL[i % PAL.length];
      g.strokeStyle = c; g.lineWidth = 2; g.beginPath();
      pts.forEach(([x, y], k) => { if (k) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y)); });
      if (pts.length === 1) { g.fillStyle = c; g.fillRect(X(pts[0][0]) - 2, Y(pts[0][1]) - 2, 4, 4); }
      g.stroke();
      const last = pts[pts.length - 1]; g.fillStyle = c; g.textAlign = "left";
      g.fillText(nm.length > 14 ? nm.slice(0, 13) + "…" : nm, X(last[0]) + 6, Y(last[1]) + 4);
    });
  }
  // a tick label shows as many decimals as the tick spacing needs, so 0.9999 and 1.0001 stay apart
  const fmt = (v, step) => {
    if (Math.abs(v) >= 1e6) return v.toExponential(2);
    return v.toFixed(Math.max(0, Math.min(10, -Math.floor(Math.log10(step) + 1e-9))));
  };

  // ---- the controls
  function mount(box, plotCanvas, changed) {
    plotEl = plotCanvas; onChange = changed || (() => {});
    box.innerHTML = '<canvas class="scv" aria-label="3D view of the program\'s frames; drag to turn, scroll or pinch to zoom"></canvas>' +
      '<div class="sbar"><button class="sbtn" type="button" data-a="play">❚❚ Pause</button><input class="sld" type="range" min="0" max="0" value="0" aria-label="Frame">' +
      '<select class="sfps" aria-label="Frames per second"><option>10</option><option selected>30</option><option>60</option></select>' +
      '<button class="sbtn" type="button" data-a="fit">Reset view</button><span class="slab"></span></div>';
    el = { canvas: box.querySelector("canvas"), slider: box.querySelector(".sld"), play: box.querySelector('[data-a="play"]'), label: box.querySelector(".slab") };
    el.play.onclick = () => { playing = !playing; if (playing && cur >= frames.length - 1) cur = 0; follow = false; draw(); };
    box.querySelector('[data-a="fit"]').onclick = () => { yaw = 0.7; pitch = 0.45; zoom = 1; if (frames.length) fit(frames[0]); draw(); };
    el.slider.oninput = () => { cur = +el.slider.value; playing = false; follow = false; draw(); };
    box.querySelector(".sfps").onchange = e => { fps = +e.target.value; };
    let drag = null;
    const cv = el.canvas, pts = new Map();
    cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = pts.size === 1 ? [e.clientX, e.clientY] : null; });
    cv.addEventListener("pointermove", e => {
      if (!pts.has(e.pointerId)) return;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d0 = Math.hypot(a[0] - b[0], a[1] - b[1]);
        pts.set(e.pointerId, [e.clientX, e.clientY]);
        const [c, d] = [...pts.values()], d1 = Math.hypot(c[0] - d[0], c[1] - d[1]);
        if (d0 > 0) zoom = Math.max(0.05, Math.min(40, zoom * d1 / d0));
      } else if (drag) {
        yaw -= (e.clientX - drag[0]) * 0.008; pitch = Math.max(-1.5, Math.min(1.5, pitch + (e.clientY - drag[1]) * 0.008));
        drag = [e.clientX, e.clientY]; pts.set(e.pointerId, drag);
      }
      draw();
    });
    const up = e => { pts.delete(e.pointerId); drag = null; };
    cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", e => { e.preventDefault(); zoom = Math.max(0.05, Math.min(40, zoom * Math.exp(-e.deltaY * 0.0015))); draw(); }, { passive: false });
    cv.tabIndex = 0;
    cv.addEventListener("keydown", e => {
      const k = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key];
      if (k) { e.preventDefault(); yaw += k[0]; pitch = Math.max(-1.5, Math.min(1.5, pitch + k[1])); draw(); }
      else if (e.key === " ") { e.preventDefault(); el.play.click(); }
    });
    const tick = t => {
      if (playing && frames.length > 1 && t - lastTick >= 1000 / fps) {
        lastTick = t;
        if (follow) cur = frames.length - 1;
        else if (cur < frames.length - 1) cur++;
        else playing = false;
        draw();
      }
      root.requestAnimationFrame(tick);
    };
    root.requestAnimationFrame(tick);
    const ro = new ResizeObserver(() => { draw(); drawPlot(); });
    ro.observe(cv); ro.observe(plotCanvas);
  }
  // when the program has finished, play its frames from the start
  function done() { if (frames.length > 1) { follow = false; cur = 0; playing = true; } draw(); drawPlot(); }

  root.IndigentScene = { mount, reset, addFrame, done, draw, drawPlot, hasScene, hasPlot };
})(typeof window !== "undefined" ? window : this);
