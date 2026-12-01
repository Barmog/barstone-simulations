// ניקוי ושיפור תמונת לוח אחרי היישור: בנסטינג צריך לראות רק אבן.
// 1. שוליים: שאריות רקע בקצוות (לוח טבעי לא חתוך ישר) מזוהות וממולאות באבן שלידן.
// 2. מחיקה ידנית: מה שמסמנים במברשת (מדבקה, מלחציים, כיתוב, השתקפות) ממולא באבן שמסביב.
// 3. איכות: יישור תאורה (צד אחד כהה מהשני), הרחבת טווח עדינה, וחידוד.
// הכול רץ בדפדפן, בלי שרת.

export interface Dab { x: number; y: number; r: number } // מנורמל 0..1 לרוחב/גובה הלוח; r ביחס לרוחב
export interface CleanOpts { edges?: boolean; light?: boolean; sharpen?: boolean; erase?: Dab[] }
export interface CleanInfo { edgePct: number; erased: number }

const lum = (d: Uint8ClampedArray, i: number) => 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];

/** מסכת רקע בשוליים (ברזולוציה נמוכה): צבע רחוק מצבע האבן, ומחובר לקצה התמונה. */
function edgeMask(d: Uint8ClampedArray, w: number, h: number): Uint8Array {
  const n = w * h, mask = new Uint8Array(n);
  // צבע האבן: חציון של מרכז הלוח; הסף לפי הפיזור שם (גידים כהים באמצע האבן לא נחשבים רקע)
  const pts: number[][] = [];
  for (let y = Math.round(h * 0.2); y < h * 0.8; y += 2) for (let x = Math.round(w * 0.2); x < w * 0.8; x += 2) { const i = (y * w + x) * 4; pts.push([d[i], d[i + 1], d[i + 2]]); }
  if (pts.length < 50) return mask;
  const med = [0, 1, 2].map((c) => pts.map((p) => p[c]).sort((a, b) => a - b)[pts.length >> 1]);
  const dist = (i: number) => Math.hypot(d[i * 4] - med[0], d[i * 4 + 1] - med[1], d[i * 4 + 2] - med[2]);
  const inner = pts.map((p) => Math.hypot(p[0] - med[0], p[1] - med[1], p[2] - med[2])).sort((a, b) => a - b);
  const T = Math.max(46, inner[Math.floor(inner.length * 0.985)] * 1.25);
  const far = new Uint8Array(n); for (let i = 0; i < n; i++) far[i] = dist(i) > T ? 1 : 0;
  // הצפה מהקצוות דרך פיקסלים "רחוקים" בלבד
  const st: number[] = [];
  const seed = (i: number) => { if (far[i] && !mask[i]) { mask[i] = 1; st.push(i); } };
  for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); } for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
  while (st.length) { const j = st.pop()!, x = j % w, y = (j / w) | 0; if (x > 0) seed(j - 1); if (x < w - 1) seed(j + 1); if (y > 0) seed(j - w); if (y < h - 1) seed(j + w); }
  let cnt = 0; for (let i = 0; i < n; i++) cnt += mask[i];
  // יותר מרבע מהתמונה "רקע": הזיהוי לא אמין (אבן עם גוונים קיצוניים) — לא נוגעים
  if (cnt > n * 0.25) return new Uint8Array(n);
  // הרחבה קלה, כדי לכסות גם את קו המעבר בין האבן לרקע
  const out = new Uint8Array(mask);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { if (mask[y * w + x]) continue; let hit = 0; for (let dy = -2; dy <= 2 && !hit; dy++) for (let dx = -2; dx <= 2; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h && mask[yy * w + xx]) { hit = 1; break; } } out[y * w + x] = hit; }
  return out;
}

/** מילוי האזור המסומן מהאבן שסביבו: מהשוליים פנימה (BFS), ואז החלקה בתוך האזור. */
function inpaint(d: Uint8ClampedArray, w: number, h: number, mask: Uint8Array) {
  const n = w * h, known = new Uint8Array(n), q: number[] = [];
  for (let i = 0; i < n; i++) known[i] = mask[i] ? 0 : 1;
  const nb = (i: number, f: (j: number) => void) => { const x = i % w, y = (i / w) | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < w && yy < h) f(yy * w + xx); } };
  const queued = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (!known[i]) { let edge = false; nb(i, (j) => { if (known[j]) edge = true; }); if (edge) { q.push(i); queued[i] = 1; } }
  for (let k = 0; k < q.length; k++) {
    const i = q[k]; let r = 0, g = 0, b = 0, c = 0;
    nb(i, (j) => { if (known[j]) { r += d[j * 4]; g += d[j * 4 + 1]; b += d[j * 4 + 2]; c++; } });
    if (c) { d[i * 4] = r / c; d[i * 4 + 1] = g / c; d[i * 4 + 2] = b / c; }
    known[i] = 1; nb(i, (j) => { if (!known[j] && !queued[j]) { queued[j] = 1; q.push(j); } });
  }
  // החלקה בתוך האזור הממולא (מעלימה פסים של המילוי)
  for (let pass = 0; pass < 6; pass++) for (const i of q) { let r = 0, g = 0, b = 0, c = 0; nb(i, (j) => { r += d[j * 4]; g += d[j * 4 + 1]; b += d[j * 4 + 2]; c++; }); d[i * 4] = (d[i * 4] + r / c) / 2; d[i * 4 + 1] = (d[i * 4 + 1] + g / c) / 2; d[i * 4 + 2] = (d[i * 4 + 2] + b / c) / 2; }
}

/** מאיפה מעתיקים מרקם לכל פיקסל שנמחק (היסט בפיקסלים, ברזולוציה הנמוכה).
 *  שוליים: פנימה, בניצב לקצה הקרוב. אזור שנמחק ידנית: כל האזור מועתק מאזור נקי באותו גודל שלידו, זה שהגוון שלו הכי קרוב. */
function cloneOffsets(d: Uint8ClampedArray, w: number, h: number, mask: Uint8Array, edge: Uint8Array): [Int16Array, Int16Array] {
  const n = w * h, ox = new Int16Array(n), oy = new Int16Array(n);
  // שוליים: עומק מקסימלי של הרקע בכל צד, והיסט פנימה מעבר לו
  let dep = 0; for (let i = 0; i < n; i++) if (edge[i]) { const x = i % w, y = (i / w) | 0; dep = Math.max(dep, Math.min(x, w - 1 - x, y, h - 1 - y)); }
  const T = Math.min(Math.round(Math.min(w, h) * 0.25), dep * 2 + 10);
  for (let i = 0; i < n; i++) if (edge[i]) { const x = i % w, y = (i / w) | 0, m = Math.min(x, w - 1 - x, y, h - 1 - y); if (m === x) ox[i] = T; else if (m === w - 1 - x) ox[i] = -T; else if (m === y) oy[i] = T; else oy[i] = -T; }
  // אזורים שנמחקו ידנית: רכיבים קשירים
  const lab = new Int32Array(n); let cur = 0;
  for (let s0 = 0; s0 < n; s0++) {
    if (!mask[s0] || edge[s0] || lab[s0]) continue; cur++;
    const st = [s0], px: number[] = []; lab[s0] = cur; let x0 = w, x1 = 0, y0 = h, y1 = 0;
    while (st.length) { const j = st.pop()!, x = j % w, y = (j / w) | 0; px.push(j); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const q of [x > 0 ? j - 1 : -1, x < w - 1 ? j + 1 : -1, y > 0 ? j - w : -1, y < h - 1 ? j + w : -1]) if (q >= 0 && mask[q] && !edge[q] && !lab[q]) { lab[q] = cur; st.push(q); } }
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1, mean = (ax: number, ay: number, bx: number, by: number, skip: boolean) => { let r = 0, g = 0, b = 0, c = 0; for (let y = Math.max(0, ay); y <= Math.min(h - 1, by); y += 2) for (let x = Math.max(0, ax); x <= Math.min(w - 1, bx); x += 2) { const k = y * w + x; if (skip && mask[k]) continue; r += d[k * 4]; g += d[k * 4 + 1]; b += d[k * 4 + 2]; c++; } return c ? [r / c, g / c, b / c] : null; };
    const ring = mean(x0 - 6, y0 - 6, x1 + 6, y1 + 6, true); let best: [number, number] | null = null, bestCost = Infinity;
    for (const k of [1.15, 1.6, 2.2]) for (const [ux, uy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const dx = Math.round(ux * (bw * k + 4)), dy = Math.round(uy * (bh * k + 4)); if (x0 + dx < 0 || y0 + dy < 0 || x1 + dx >= w || y1 + dy >= h) continue;
      let clean = true; for (let y = y0 + dy; y <= y1 + dy && clean; y += 2) for (let x = x0 + dx; x <= x1 + dx; x += 2) if (mask[y * w + x]) { clean = false; break; }
      if (!clean) continue;
      const m = mean(x0 + dx, y0 + dy, x1 + dx, y1 + dy, false), cost = m && ring ? Math.hypot(m[0] - ring[0], m[1] - ring[1], m[2] - ring[2]) + k * 2 : 999;
      if (cost < bestCost) { bestCost = cost; best = [dx, dy]; }
    }
    if (best) for (const j of px) { ox[j] = best[0]; oy[j] = best[1]; }
  }
  // הרחבה לשכנים (אזור הריכוך בקצה המסכה)
  for (let pass = 0; pass < 3; pass++) { const ax = new Int16Array(ox), ay = new Int16Array(oy);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (ax[i] || ay[i]) continue; for (const q of [i - 1, i + 1, i - w, i + w]) if (ax[q] || ay[q]) { ox[i] = ax[q]; oy[i] = ay[q]; break; } } }
  return [ox, oy];
}

/** טשטוש קופסה מהיר (מופרד), על ערוץ אחד. */
function boxBlur(src: Float32Array, w: number, h: number, r: number): Float32Array {
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length), k = 2 * r + 1;
  for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += src[o + Math.max(0, Math.min(w - 1, x))]; for (let x = 0; x < w; x++) { tmp[o + x] = s / k; s += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[Math.max(0, Math.min(h - 1, y)) * w + x]; for (let y = 0; y < h; y++) { out[y * w + x] = s / k; s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; } }
  return out;
}

export function cleanSlab(src: HTMLCanvasElement, o: CleanOpts = {}): { canvas: HTMLCanvasElement; info: CleanInfo } {
  const W = src.width, H = src.height, info: CleanInfo = { edgePct: 0, erased: 0 };
  const out = document.createElement('canvas'); out.width = W; out.height = H; const g = out.getContext('2d', { willReadFrequently: true })!; g.drawImage(src, 0, 0);

  // --- ניקוי: שוליים + מחיקה ידנית, ברזולוציה נמוכה ואז חזרה לגודל המלא עם גרעיניות של האבן ---
  const sw = Math.min(W, 640), sh = Math.max(8, Math.round((sw * H) / W)), sc = document.createElement('canvas'); sc.width = sw; sc.height = sh;
  const sg = sc.getContext('2d', { willReadFrequently: true })!; sg.imageSmoothingQuality = 'high'; sg.drawImage(out, 0, 0, sw, sh);
  const sd = sg.getImageData(0, 0, sw, sh), mask = o.edges === false ? new Uint8Array(sw * sh) : edgeMask(sd.data, sw, sh);
  const edgeOnly = new Uint8Array(mask);
  let edge = 0; for (const v of mask) edge += v; info.edgePct = Math.round((edge / (sw * sh)) * 1000) / 10;
  for (const dab of o.erase || []) {
    const cx = dab.x * sw, cy = dab.y * sh, r = Math.max(2, dab.r * sw), r2 = r * r;
    for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(sh - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(sw - 1, Math.ceil(cx + r)); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r2 && !mask[y * sw + x]) { mask[y * sw + x] = 1; info.erased++; }
  }
  let any = 0; for (const v of mask) any += v;
  const full = g.getImageData(0, 0, W, H), d = full.data;
  if (any) {
    const src0 = new Uint8ClampedArray(sd.data); // לפני המילוי: לבחירת אזור המקור
    inpaint(sd.data, sw, sh, mask); sg.putImageData(sd, 0, 0);
    const [offX, offY] = cloneOffsets(src0, sw, sh, mask, edgeOnly);
    // המילוי והמסכה חוזרים לגודל המלא (המסכה מרוככת בקצה, כדי שלא יראו תפר)
    const fc = document.createElement('canvas'); fc.width = W; fc.height = H; const fg = fc.getContext('2d', { willReadFrequently: true })!; fg.imageSmoothingQuality = 'high'; fg.drawImage(sc, 0, 0, W, H);
    const mc = document.createElement('canvas'); mc.width = sw; mc.height = sh; const mg = mc.getContext('2d')!, mi = mg.createImageData(sw, sh);
    for (let i = 0; i < sw * sh; i++) { mi.data[i * 4] = mi.data[i * 4 + 1] = mi.data[i * 4 + 2] = mask[i] ? 255 : 0; mi.data[i * 4 + 3] = 255; } mg.putImageData(mi, 0, 0);
    const Mc = document.createElement('canvas'); Mc.width = W; Mc.height = H; const Mg = Mc.getContext('2d', { willReadFrequently: true })!; Mg.filter = `blur(${Math.max(1, W / sw)}px)`; Mg.drawImage(mc, 0, 0, W, H);
    const F = fg.getImageData(0, 0, W, H).data, M = Mg.getImageData(0, 0, W, H).data;
    // המילוי נותן את הגוון; את המרקם (גידים דקים, גרעין) מעתיקים מאזור אבן נקי שליד — כמו חותמת שכפול, כך שזה נראה אבן ולא כתם חלק
    const L0 = new Float32Array(W * H); for (let i = 0; i < W * H; i++) L0[i] = lum(d, i * 4);
    const rb = Math.max(2, Math.round(W / 90)), B0 = boxBlur(boxBlur(L0, W, H, rb), W, H, rb), kx = sw / W, ky = sh / H;
    const res = new Float32Array(W * H * 3);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, a = M[i * 4] / 255; if (a < 0.02) continue;
      const si = Math.min(sh - 1, (y * ky) | 0) * sw + Math.min(sw - 1, (x * kx) | 0), ox = offX[si], oy = offY[si];
      let detail = 0;
      if (ox || oy) { const X = Math.round(x + ox / kx), Y = Math.round(y + oy / ky); if (X >= 0 && Y >= 0 && X < W && Y < H) { const j = Y * W + X; if (M[j * 4] < 40) detail = L0[j] - B0[j]; } }
      for (let c = 0; c < 3; c++) res[i * 3 + c] = d[i * 4 + c] * (1 - a) + (F[i * 4 + c] + detail) * a;
    }
    for (let i = 0; i < W * H; i++) { if (M[i * 4] / 255 < 0.02) continue; d[i * 4] = res[i * 3]; d[i * 4 + 1] = res[i * 3 + 1]; d[i * 4 + 2] = res[i * 3 + 2]; }
  }

  // --- יישור תאורה: מפת בהירות גסה מאוד; מתקנים רק חצי מההפרש כדי לא למחוק גוונים אמיתיים של האבן ---
  if (o.light !== false) {
    const gw = 24, gh = Math.max(6, Math.round((gw * H) / W)), grid = new Float32Array(gw * gh), cnt = new Float32Array(gw * gh);
    for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) { const k = Math.min(gh - 1, ((y * gh) / H) | 0) * gw + Math.min(gw - 1, ((x * gw) / W) | 0); grid[k] += lum(d, (y * W + x) * 4); cnt[k]++; }
    let mean = 0; for (let k = 0; k < grid.length; k++) { grid[k] /= cnt[k] || 1; mean += grid[k]; } mean /= grid.length;
    const sm = boxBlur(boxBlur(grid, gw, gh, 3), gw, gh, 3);
    for (let y = 0; y < H; y++) { const fy = Math.min(gh - 1.001, Math.max(0, (y / H) * gh - 0.5)), y0 = fy | 0, ty = fy - y0;
      for (let x = 0; x < W; x++) { const fx = Math.min(gw - 1.001, Math.max(0, (x / W) * gw - 0.5)), x0 = fx | 0, tx = fx - x0;
        const L = (sm[y0 * gw + x0] * (1 - tx) + sm[y0 * gw + x0 + 1] * tx) * (1 - ty) + (sm[(y0 + 1) * gw + x0] * (1 - tx) + sm[(y0 + 1) * gw + x0 + 1] * tx) * ty;
        const gain = Math.max(0.78, Math.min(1.32, Math.sqrt(mean / Math.max(8, L)))), i = (y * W + x) * 4; d[i] *= gain; d[i + 1] *= gain; d[i + 2] *= gain; } }
    // טווח: נקודה שחורה ולבנה עדינות (צילום מחסן יוצא "אפור")
    const hist = new Uint32Array(256); let tot = 0; for (let i = 0; i < W * H; i += 5) { hist[Math.min(255, lum(d, i * 4) | 0)]++; tot++; }
    let lo = 0, hi = 255, acc = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= tot * 0.004) { lo = v; break; } } acc = 0; for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc >= tot * 0.004) { hi = v; break; } }
    const b0 = lo * 0.45, k = Math.min(1.22, 246 / Math.max(60, hi - b0));
    if (k > 1.01 || b0 > 2) for (let i = 0; i < W * H * 4; i += 4) { d[i] = (d[i] - b0) * k; d[i + 1] = (d[i + 1] - b0) * k; d[i + 2] = (d[i + 2] - b0) * k; }
  }

  // --- חידוד (unsharp mask על הבהירות): הגידים והגרעין של האבן חדים יותר, בלי להגביר רעש חלק ---
  if (o.sharpen !== false) {
    const L = new Float32Array(W * H); for (let i = 0; i < W * H; i++) L[i] = lum(d, i * 4);
    const r = Math.max(1, Math.round(W / 1400)), B = boxBlur(boxBlur(L, W, H, r), W, H, r), amount = 0.85;
    for (let i = 0; i < W * H; i++) { const diff = L[i] - B[i]; if (Math.abs(diff) < 1.2) continue; const a = amount * diff; d[i * 4] += a; d[i * 4 + 1] += a; d[i * 4 + 2] += a; }
  }
  g.putImageData(full, 0, 0);
  return { canvas: out, info };
}
