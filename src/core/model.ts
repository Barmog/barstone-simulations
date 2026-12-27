// מודל המטבח האחיד — מקור האמת היחיד לכל המסכים. כל המידות במ"מ.
// מערכת צירים בתוכנית: x ימינה, y כלפי מטה (הקיר האחורי של המשטח הראשי ב-y הקטן).

export type Side = 'back' | 'front' | 'left' | 'right';
export type PieceKind = 'counter' | 'island' | 'splash' | 'waterfall' | 'panel';
/** window = חלון בחיפוי: x לאורך החיפוי מתחילתו, y מהקצה העליון של החיפוי (כמו בשאר החלקים). */
export type CutoutKind = 'sink' | 'cooktop' | 'faucet' | 'hole' | 'window';
export interface Pt { x: number; y: number }

export type Corner = 'tl' | 'tr' | 'br' | 'bl';
export interface Chamfer { corner: Corner; x: number; y: number }
export const CORNER_HE: Record<Corner, string> = { tl: 'אחורי־שמאל', tr: 'אחורי־ימין', br: 'קדמי־ימין', bl: 'קדמי־שמאל' };

export interface Piece {
  id: string;
  name: string;
  kind: PieceKind;
  /** מיקום בתוכנית (פינה שמאלית-עליונה). לחלקים אנכיים (חיפוי/מפל) מחושב מהמארח. */
  x: number;
  y: number;
  /** חלק אופקי: טביעת הרגל בתוכנית. חלק אנכי: w = אורך, h = גובה. */
  w: number;
  h: number;
  /** הצד שצמוד לקיר (למשטחים) — קובע היכן הארונות והחיפוי. */
  wall?: Side;
  /** חלק אנכי: לאיזה חלק ולאיזה צד הוא צמוד. */
  host?: string;
  side?: Side;
  /** חלק אנכי: היסט מתחילת הצלע (שלילי = ממשיך אחורה עד הפינה). */
  off?: number;
  /** גובה הקנט בחלק הזה במ"מ, כשהוא שונה מהגובה של ההזמנה (למשל סינר 15 ס"מ באי). ריק = כמו בהזמנה. */
  apronH?: number;
  /** צדדים עם קנט (פס אבן מודבק בגרונג, נחתך צמוד לחלק לשמירת רצף הגיד). */
  aprons: Side[];
  /** נעילת כיוון גיד: true = החלק לא מסתובב על הלוח. */
  grainLock: boolean;
  /** היכן לשים חיבור כשהחלק ארוך מהלוח: אוטומטי (רחוק מפתחים), במרכז הכיור או במרכז הכיריים. */
  joint?: 'auto' | 'sink' | 'cooktop';
  /** חיבור הפינה עם המשטח הסמוך: ישר או 45°. */
  corner?: 'butt' | 'miter';
  /** מיקומי חיבור ידניים לאורך החלק (מ"מ מתחילתו). ריק = לפי joint. */
  jointAt?: number[];
  /** ישיבה (דלפק / אי): הצד שבו המשטח בולט מעבר לארונות, עומק הבליטה ומספר הכיסאות. */
  seat?: Side;
  seatDepth?: number;
  chairs?: number;
  /** מתאר מדויק (מ-DXF, או מחושב מהקיטומים), בקואורדינטות מקומיות בתוך w×h. ריק = מלבן. */
  outline?: Pt[];
  /** פינות קטומות (אי / משטח בצורה קטומה): x = כמה נחתך לאורך הצלע האופקית, y = לאורך הצלע האנכית. */
  chamfers?: Chamfer[];
}

export interface Cutout {
  id: string;
  pieceId: string;
  kind: CutoutKind;
  name?: string;
  /** מיקום ומידות בקואורדינטות מקומיות של החלק. */
  x: number;
  y: number;
  w: number;
  h: number;
  round?: boolean;
  /** כיור: התקנה תחתונה / שטוחה / עליונה. */
  mount?: 'under' | 'flush' | 'top';
  /** כיור בנוי מאבן (נחתך מהלוח) או כיור קנוי. */
  /** חלון בחיפוי נמוך: הגובה האמיתי של החלון (האבן נחתכת רק עד קצה החיפוי, אבל בהדמיה רואים את החלון כולו). */
  winH?: number;
  built?: boolean;
  /** רוחב ארון הכיור במ"מ (600 / 700 / 800 / 900). */
  cabinet?: number;
  /** קערה אחת, כפול חצי-חצי, או כפול גדול + קטן. */
  bowls?: 'single' | 'even' | 'ls';
  /** כיור כפול גדול + קטן: רוחב התא הגדול במ"מ, ובאיזה צד הוא כשעומדים מול הכיור. */
  bigW?: number;
  bigSide?: 'left' | 'right';
  /** כיור בנוי בשיש טבעי: מלוטש (ברירת המחדל היא גרונג בלי ליטוש). */
  polished?: boolean;
  /** כיור בנוי: מכסה ניקוז (ונטיל) מאותה אבן. */
  drainCover?: boolean;
}

export interface Project {
  v: 1;
  name: string;
  stoneId: number | string | null;
  thickness: number;
  /** גובה הקנט הנראה (מ"מ). 0 = בלי קנט. */
  apronH: number;
  kerf: number;
  margin: number;
  slabW: number;
  slabH: number;
  counterH: number;
  cabinets: boolean;
  uppers: boolean;
  cabinetColor: string;
  wallColor?: string;
  floor: string;
  pieces: Piece[];
  cutouts: Cutout[];
  /** האם הדגם מגיע בוק־מאץ' (לוחות במראה) — מאפשר התאמת גידים בין לוחות. */
  bookmatch?: 'yes' | 'no' | 'unknown';
  /** אביזרי סטיילינג על המשטח בהדמיה (קרש חיתוך, פירות, עציץ). ברירת מחדל: מוצגים. */
  props?: boolean;
  /** המשכיות גידים: ברירת המחדל היא לחתוך חלקים שמתחברים (חיפוי, מפל) צמוד למשטח, כדי שהגיד ימשיך. false = מעדיפים חיסכון בלוחות. */
  veinMatch?: boolean;
  /** גיד רציף בפינת L: auto (ברירת מחדל) = רק כשזה לא מוסיף לוח; always = גם אם מוסיף לוח; off = בלי. */
  cornerVein?: 'auto' | 'always' | 'off';
  light?: 'day' | 'evening';
  kelvin?: 3000 | 4000 | 6000;
  disposal?: boolean;
  water?: boolean;
  /** הצגת פנים הארונות (שקוף) — לראות טוחן ומערכת מים. */
  xray?: boolean;
  /** תאורה מתחת לארונות העליונים (ברירת מחדל: דולקת). */
  underLight?: boolean;
  /** גובה הארונות העליונים במ"מ (הקו העליון קבוע ב-220 ס"מ). */
  upperH?: number;
  upperStyle?: UpperStyle;
  /** צבע חזיתות עליונות (ריק = כמו התחתונים) וגוון הזכוכית. */
  upperColor?: string;
  glassTint?: string;
  /** צוקל מאבן (נכנס לנסטינג) במקום צוקל רגיל. */
  plinthStone?: boolean;
  /** אבן טבעית שצולמה להזמנה הזו (stoneId = 'custom'): שם ותמונת הלוח. */
  customStone?: { name: string; url: string; w?: number; h?: number };
  /** חזיתות ארונות מבריקות (לכה) במקום מט. */
  cabinetGloss?: boolean;
  /** גימור פני האבן: מבריק / מט / סטרקצ׳ר (לפי מה שהדגם מגיע בו). */
  finish?: 'polished' | 'matte' | 'structure' | 'lappato' | 'brushed' | 'silk';
  /** מכשירים בהדמיה: קולט אדים, מקרר ותנור בארון גבוה. */
  appliances?: boolean;
  /** דגם וגימור הברז מהקטלוג. */
  faucet?: string;
  faucetFinish?: string;
  /** סידור ידני על הלוחות: מפתח שיבוץ → לוח ומיקום. שאר החלקים מסתדרים סביבם. */
  manual?: Record<string, { slab: number; x: number; y: number; rot?: boolean; turn?: number; cx?: number; cy?: number }>;
  notes: string;
  source: 'manual' | 'dxf' | 'plan' | 'template';
}

export type UpperStyle = 'doors' | 'klapa' | 'glass' | 'shelves';
export const UPPER_HE: Record<UpperStyle, string> = { doors: 'דלתות', klapa: 'קלאפות', glass: 'זכוכית', shelves: 'מדפים פתוחים' };
export const SLAB = { w: 3200, h: 1600 };
/** הקו העליון של הארונות העליונים, וגובה תחתיתם מהרצפה. */
export const UPPER_TOP = 2200, PLINTH_H = 100, SEAT_DEPTH = 300, CHAIR_W = 600;
export const upperBottom = (p: Project) => UPPER_TOP - Math.max(300, Math.min(1200, p.upperH || 700));
/** מספר הכיסאות לאורך צד הישיבה (כיסא לכל 60 ס"מ, אלא אם נקבע ידנית). */
export const chairCount = (p: Piece) => (p.seat ? p.chairs ?? Math.max(1, Math.floor(sideLen(p, p.seat) / CHAIR_W)) : 0);

let seq = 0;
export const uid = (p = 'p') => `${p}${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 5)}`;

export function emptyProject(name = 'הדמיה חדשה'): Project {
  return {
    v: 1, name, stoneId: null, thickness: 12, apronH: 40, kerf: 4, margin: 10, slabW: SLAB.w, slabH: SLAB.h,
    counterH: 900, cabinets: true, uppers: true, cabinetColor: '#f4f3ef', wallColor: '#f4f2ee', floor: 'oak',
    pieces: [], cutouts: [], notes: '', source: 'manual',
  };
}

export const isVertical = (p: Piece) => p.kind === 'splash' || p.kind === 'waterfall';
export const sideLen = (p: Piece, s: Side) => (s === 'front' || s === 'back' ? p.w : p.h);
/** האם הציר הארוך של החלק הוא ציר x (בתוכנית / במערכת המקומית). */
export const longIsX = (p: Piece) => isVertical(p) || p.w >= p.h;
export const pieceLen = (p: Piece) => (longIsX(p) ? p.w : p.h);
export const pieceWid = (p: Piece) => (longIsX(p) ? p.h : p.w);

export const KIND_HE: Record<PieceKind, string> = { counter: 'משטח', island: 'אי', splash: 'חיפוי קיר', waterfall: 'מפל', panel: 'פאנל' };
export const CUT_HE: Record<CutoutKind, string> = { sink: 'כיור', cooktop: 'כיריים', faucet: 'חור ברז', hole: 'פתח', window: 'חלון' };
export const SIDE_HE: Record<Side, string> = { back: 'אחורי', front: 'קדמי', left: 'שמאל', right: 'ימין' };

/** אותיות A, B, C… לחלקים לפי הסדר. */
export const letter = (i: number) => (i < 26 ? String.fromCharCode(65 + i) : `${String.fromCharCode(65 + (i % 26))}${Math.floor(i / 26)}`);

export function piece(partial: Partial<Piece> & Pick<Piece, 'kind' | 'w' | 'h'>): Piece {
  return { id: uid(), name: KIND_HE[partial.kind], x: 0, y: 0, aprons: [], grainLock: true, ...partial };
}

/** קו הקיר/הצמדה של חלק אנכי בתוכנית: נקודת התחלה, כיוון ונורמל (כלפי חוץ מהמארח). */
export function hostEdge(host: Piece, side: Side) {
  switch (side) {
    case 'back': return { x: host.x, y: host.y, dx: 1, dy: 0, nx: 0, ny: -1, len: host.w };
    case 'front': return { x: host.x, y: host.y + host.h, dx: 1, dy: 0, nx: 0, ny: 1, len: host.w };
    case 'left': return { x: host.x, y: host.y, dx: 0, dy: 1, nx: -1, ny: 0, len: host.h };
    case 'right': return { x: host.x + host.w, y: host.y, dx: 0, dy: 1, nx: 1, ny: 0, len: host.h };
  }
}

export function bounds(p: Project) {
  const hs = p.pieces.filter((q) => !isVertical(q));
  if (!hs.length) return { x: 0, y: 0, w: 3000, h: 2000 };
  const x0 = Math.min(...hs.map((q) => q.x)), y0 = Math.min(...hs.map((q) => q.y));
  const x1 = Math.max(...hs.map((q) => q.x + q.w)), y1 = Math.max(...hs.map((q) => q.y + q.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

// ---------- תבניות התחלה ----------
export type TemplateId = 'straight' | 'l' | 'u' | 'island' | 'l-island';
export const TEMPLATES: { id: TemplateId; name: string }[] = [
  { id: 'straight', name: 'ישר' }, { id: 'l', name: 'צורת L' }, { id: 'u', name: 'צורת U' },
  { id: 'island', name: 'ישר + אי' }, { id: 'l-island', name: 'L + אי' },
];

export function fromTemplate(id: TemplateId, name = 'הדמיה חדשה'): Project {
  const p = emptyProject(name); p.source = 'template';
  const L = 3000, D = 620;
  const main = piece({ kind: 'counter', name: 'משטח ראשי', x: 0, y: 0, w: L, h: D, wall: 'back', aprons: ['front'] });
  p.pieces.push(main);
  p.cutouts.push(
    { id: uid('c'), pieceId: main.id, kind: 'sink', x: 450, y: 110, w: 760, h: 400, mount: 'under' },
    { id: uid('c'), pieceId: main.id, kind: 'faucet', x: 812, y: 38, w: 35, h: 35, round: true },
    { id: uid('c'), pieceId: main.id, kind: 'cooktop', x: 1850, y: 65, w: 560, h: 490 },
  );
  if (id === 'l' || id === 'l-island' || id === 'u') p.pieces.push(piece({ kind: 'counter', name: 'משטח L', x: L - D, y: D, w: D, h: 1800, wall: 'right', aprons: ['left'] }));
  if (id === 'u') p.pieces.push(piece({ kind: 'counter', name: 'משטח U', x: 0, y: D, w: D, h: 1800, wall: 'left', aprons: ['right'] }));
  if (id === 'island' || id === 'l-island') {
    const isl = piece({ kind: 'island', name: 'אי', x: id === 'l-island' ? 0 : 400, y: D + 1100, w: id === 'l-island' ? 1900 : 2200, h: 1000, aprons: ['front', 'back', 'left', 'right'] });
    p.pieces.push(isl);
  }
  p.pieces.push(piece({ kind: 'splash', name: 'חיפוי קיר', w: L, h: 600, host: main.id, side: 'back' }));
  return p;
}

/** המרת הדמיה מהמערכת הישנה (שדות בס"מ) למודל האחיד. */
export function fromLegacy(sim: Record<string, any>): Project {
  const T = (v: any, d = 0) => Math.round((+v || d) * 10);
  const p = emptyProject(String(sim.client_name || 'הדמיה'));
  p.stoneId = sim.stone_id ?? null; p.thickness = T(sim.thickness_cm, 2); p.apronH = sim.edge === false ? 0 : +sim.edge_mm || 40; p.kerf = +sim.kerf_mm || 4;
  const L = T(sim.length_cm), D = T(sim.depth_cm, 60);
  const ap: Side[] = p.apronH ? ['front'] : [];
  const main = piece({ kind: 'counter', name: 'משטח ראשי', x: 0, y: 0, w: L, h: D, wall: 'back', aprons: ap });
  p.pieces.push(main);
  const byKey: Record<string, Piece> = { A: main };
  if (T(sim.l_length_cm)) { const d2 = T(sim.l_depth_cm) || D; byKey.B = piece({ kind: 'counter', name: 'משטח L', x: L - d2, y: D, w: d2, h: T(sim.l_length_cm), wall: 'right', aprons: p.apronH ? ['left'] : [] }); p.pieces.push(byKey.B); }
  if (T(sim.island_l_cm)) {
    const il = T(sim.island_l_cm), iw = T(sim.island_w_cm, 90);
    byKey.C = piece({ kind: 'island', name: 'אי', x: Math.max(0, (L - il) / 2), y: D + 1000 + (byKey.B ? 0 : 0), w: il, h: iw, aprons: p.apronH ? ['front', 'back'] : [] }); p.pieces.push(byKey.C);
    if (sim.island_waterfall) for (const s of ['left', 'right'] as Side[]) p.pieces.push(piece({ kind: 'waterfall', name: `מפל אי · ${SIDE_HE[s]}`, w: iw, h: p.counterH - p.thickness, host: byKey.C.id, side: s }));
  }
  if (T(sim.splash_h_cm)) p.pieces.push(piece({ kind: 'splash', name: 'חיפוי קיר', w: L, h: T(sim.splash_h_cm), host: main.id, side: 'back' }));
  const along = (host: Piece, cx: any, w: number) => { const len = pieceLen(host); const c = +cx > 0 ? T(cx) : len / 2; return Math.round(Math.min(len - w - 60, Math.max(60, c - w / 2))); };
  const put = (host: Piece, kind: CutoutKind, a: number, w: number, d: number, extra: Partial<Cutout> = {}) => {
    const across = Math.round((pieceWid(host) - d) / 2);
    p.cutouts.push(longIsX(host) ? { id: uid('c'), pieceId: host.id, kind, x: a, y: across, w, h: d, ...extra } : { id: uid('c'), pieceId: host.id, kind, x: across, y: a, w: d, h: w, ...extra });
  };
  if (sim.sink) {
    const host = byKey[sim.sink_piece] || main, w = T(sim.sink_w_cm, 60), d = Math.min(T(sim.sink_d_cm, 40), pieceWid(host) - 100), a = along(host, sim.sink_x_cm, w);
    put(host, 'sink', a, w, d, { mount: 'under' });
    if (sim.faucet_hole !== false && longIsX(host)) p.cutouts.push({ id: uid('c'), pieceId: host.id, kind: 'faucet', x: a + w / 2 - 17, y: Math.max(15, (pieceWid(host) - d) / 4 - 17), w: 35, h: 35, round: true });
  }
  if (sim.cooktop) { const host = byKey[sim.cooktop_piece] || main, w = T(sim.cooktop_w_cm, 56), d = T(sim.cooktop_d_cm, 49); put(host, 'cooktop', along(host, sim.cooktop_x_cm, w), w, d); }
  return p;
}

/** נטו משוער של כיור לפי רוחב הארון (פלוס־מינוס; תלוי בדגם ובפרזול). */
export function sinkNet(cabinet: number, built: boolean, thickness: number) {
  const w = built ? cabinet - 36 - 2 * thickness - 4 : cabinet - 100;
  return { w: Math.max(250, Math.round(w)), h: 400 };
}

/** פינות: חלק שנפגש עם חלק אחר בצלע משותפת. מחזיר את קו החיבור: ישר, או אלכסון 45° מהפינה הפנימית לחיצונית.
 *  בחיבור 45° החלק a מחזיק את ריבוע הפינה ומוותר על חצי ממנו (משולש), והחלק b ממשיך לתוכו. leg = החלק הניצב (הרגל). */
export function corners(p: Project): { a: Piece; b: Piece; leg: Piece; x1: number; y1: number; x2: number; y2: number; miter: boolean }[] {
  const flat = p.pieces.filter((q) => !isVertical(q) && q.kind !== 'panel'), out = [];
  for (const b of flat) for (const a of flat) {
    if (a === b || b.h <= b.w) continue; // b = הרגל (ארוכה לאורך y)
    const below = Math.abs(b.y - (a.y + a.h)) < 3, above = Math.abs(b.y + b.h - a.y) < 3, miter = b.corner === 'miter' || a.corner === 'miter';
    // רגל בגובה מלא (המשטח הראשי נצמד לצד שלה): ריבוע הפינה שייך לרגל
    const sideR = Math.abs(b.x - (a.x + a.w)) < 3, sideL = Math.abs(b.x + b.w - a.x) < 3;
    if ((sideR || sideL) && !(below || above) && a.w > a.h && b.y <= a.y + 3 && b.y + b.h >= a.y + a.h - 3) {
      const ex = sideR ? b.x : b.x + b.w, far = sideR ? b.x + b.w : b.x;
      // 45° אפשרי רק כשקצה הרגל מיושר עם המשטח (L). כשהרגל ממשיכה לשני הכיוונים (T) החיבור נשאר ישר
      const top = Math.abs(b.y - a.y) < 3, bottom = Math.abs(b.y + b.h - a.y - a.h) < 3;
      if (miter && (top || bottom)) { out.push({ a: b, b: a, leg: b, x1: ex, y1: top ? a.y + a.h : a.y, x2: far, y2: top ? a.y : a.y + a.h, miter }); continue; }
      out.push({ a, b, leg: b, x1: ex, y1: a.y, x2: ex, y2: a.y + a.h, miter: false }); continue;
    }
    if (!(below || above) || b.x < a.x - 3 || b.x + b.w > a.x + a.w + 3) continue;
    const ey = below ? a.y + a.h : a.y;
    if (!miter) { out.push({ a, b, leg: b, x1: b.x, y1: ey, x2: b.x + b.w, y2: ey, miter }); continue; }
    const outerRight = b.x + b.w / 2 > a.x + a.w / 2, oy = below ? a.y : a.y + a.h;
    out.push({ a, b, leg: b, x1: outerRight ? b.x : b.x + b.w, y1: ey, x2: outerRight ? b.x + b.w : b.x, y2: oy, miter });
  }
  return out;
}

/** פינות בחיבור 45° (קו אלכסוני מהפינה הפנימית לחיצונית). */
export const miterCorners = (p: Project) => corners(p).filter((c) => c.miter);
/** כמה חלק ממשיך לתוך ריבוע הפינה בחיבור 45°: לפני תחילתו (lead) ואחרי סופו (tail), לאורך הציר הארוך שלו. */
export function miterExt(p: Project, q: Piece): { lead: number; tail: number } {
  const out = { lead: 0, tail: 0 }; if (isVertical(q)) return out;
  const lx = longIsX(q), s0 = lx ? q.x : q.y, s1 = s0 + pieceLen(q);
  for (const c of miterCorners(p)) if (c.b.id === q.id) {
    const lo = lx ? Math.min(c.x1, c.x2) : Math.min(c.y1, c.y2), hi = lx ? Math.max(c.x1, c.x2) : Math.max(c.y1, c.y2);
    if (lo < s0 - 3) out.lead = Math.max(out.lead, s0 - lo); if (hi > s1 + 3) out.tail = Math.max(out.tail, hi - s1);
  }
  return out;
}
/** סוג החיבור בפינות של החלק (מכל אחד משני הצדדים). null = החלק לא נוגע בפינה. */
export function cornerOf(p: Project, id: string): 'butt' | 'miter' | null {
  const cs = corners(p).filter((c) => c.a.id === id || c.b.id === id); return cs.length ? (cs.some((c) => c.miter) ? 'miter' : 'butt') : null;
}
/** קביעת סוג החיבור בפינות (של חלק מסוים, או בכל הפינות). נשמר תמיד על הרגל, כך ששני החלקים בפינה מסכימים. */
export function setCorner(p: Project, kind: 'butt' | 'miter', id?: string): Project {
  const cs = corners(p).filter((c) => !id || c.a.id === id || c.b.id === id), legs = new Set(cs.map((c) => c.leg.id)), all = new Set(cs.flatMap((c) => [c.a.id, c.b.id]));
  // משטח שסומן בעבר על עצמו: מעבירים את הסימון לרגליים של הפינות האחרות שלו, כדי שהן לא ישתנו
  const keep = new Set(corners(p).filter((c) => c.miter && !cs.some((x) => x.leg.id === c.leg.id)).map((c) => c.leg.id));
  return { ...p, pieces: p.pieces.map((q) => (legs.has(q.id) ? { ...q, corner: kind } : keep.has(q.id) ? { ...q, corner: 'miter' as const } : all.has(q.id) && q.corner ? { ...q, corner: undefined } : q)) };
}
/** החלק החשוף של צלע (מ"מ לאורך הצלע): בלי הקטעים שבהם משטח אחר צמוד אליה. שם אין קנט, יש חיבור. */
export function openSpans(p: Project, q: Piece, s: Side): [number, number][] {
  const e = hostEdge(q, s); let parts: [number, number][] = [[0, e.len]];
  const lx = Math.abs(e.dx) > 0.5, s0 = lx ? e.x : e.y;
  for (const c of corners(p)) { const o = c.a.id === q.id ? c.b : c.b.id === q.id ? c.a : null; if (!o) continue;
    const touch = lx ? Math.abs(e.y - o.y) < 3 || Math.abs(e.y - o.y - o.h) < 3 : Math.abs(e.x - o.x) < 3 || Math.abs(e.x - o.x - o.w) < 3;
    const inward = lx ? (s === 'front' ? Math.abs(e.y - o.y) < 3 : Math.abs(e.y - o.y - o.h) < 3) : (s === 'right' ? Math.abs(e.x - o.x) < 3 : Math.abs(e.x - o.x - o.w) < 3);
    if (!touch || !inward) continue; const a = (lx ? o.x : o.y) - s0, b = a + (lx ? o.w : o.h);
    parts = parts.flatMap(([u, v]) => [[u, Math.min(v, a)], [Math.max(u, b), v]] as [number, number][]).filter(([u, v]) => v - u > 1); }
  return parts;
}
/** מצולע (קמור) חתוך בחצי־מישור: נשאר הצד של הקו (a→b) שבו נמצאת הנקודה keep. */
export function clipPoly(poly: Pt[], a: Pt, b: Pt, keep: Pt): Pt[] {
  const side = (q: Pt) => (b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x), s = Math.sign(side(keep)) || 1, out: Pt[] = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], sp = side(p) * s, sq = side(q) * s;
    if (sp >= 0) out.push(p);
    if ((sp > 0 && sq < 0) || (sp < 0 && sq > 0)) { const t = sp / (sp - sq); out.push({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t }); }
  });
  return out;
}
/** צורת החלק בתוכנית אחרי חיתוך 45° בפינות (בקואורדינטות מקומיות של החלק): מלבן r, מוארך לתוך הפינה וחתוך באלכסון. null = אין חיבור 45° בחלק. */
export function miterShape(p: Project, q: Piece, r = { x: 0, y: 0, w: q.w, h: q.h }): Pt[] | null {
  const cs = miterCorners(p).filter((c) => c.a.id === q.id || c.b.id === q.id); if (!cs.length) return null;
  let poly: Pt[] = [{ x: r.x, y: r.y }, { x: r.x + r.w, y: r.y }, { x: r.x + r.w, y: r.y + r.h }, { x: r.x, y: r.y + r.h }];
  for (const c of cs) {
    const ext = c.b.id === q.id, a = { x: c.x1 - q.x, y: c.y1 - q.y }, b = { x: c.x2 - q.x, y: c.y2 - q.y };
    if (ext) { // החלק שממשיך לתוך הפינה: מוארך עד הצלע החיצונית (רק המקטע שנוגע בפינה)
      const k = longIsX(q) ? 'x' : 'y', L = pieceLen(q), lo = Math.min(a[k], b[k]), hi = Math.max(a[k], b[k]);
      poly = poly.map((v) => (lo < -3 && Math.abs(v[k]) < 0.5 ? { ...v, [k]: lo } : hi > L + 3 && Math.abs(v[k] - L) < 0.5 ? { ...v, [k]: hi } : v));
    }
    poly = clipPoly(poly, a, b, { x: q.w / 2, y: q.h / 2 }); // נשאר הצד של מרכז החלק
  }
  return poly;
}

/** כמה צלע הקיר של משטח צריכה להמשיך לפני תחילתה ואחרי סופה, עד הקיר של משטח ניצב (פינת L / U). */
export function cornerExt(p: Project, host: Piece): { lead: number; tail: number } {
  const out = { lead: 0, tail: 0 }; if (!host.wall) return out;
  const e = hostEdge(host, host.wall), x1 = e.x + e.dx * e.len, y1 = e.y + e.dy * e.len, near = (a: number, b: number) => Math.abs(a - b) < 6;
  for (const q of p.pieces) {
    if (q === host || isVertical(q) || q.kind !== 'counter' || !q.wall) continue;
    if (e.dy) { // צלע לאורך y: מחפשים משטח עם קיר אחורי/קדמי שנוגע בתחילתה או בסופה
      if (e.x < q.x - 6 || e.x > q.x + q.w + 6) continue;
      if (q.wall === 'back' && near(q.y + q.h, e.y) && q.y < e.y) out.lead = Math.max(out.lead, e.y - q.y);
      if (q.wall === 'front' && near(q.y, y1) && q.y + q.h > y1) out.tail = Math.max(out.tail, q.y + q.h - y1);
    } else {
      if (e.y < q.y - 6 || e.y > q.y + q.h + 6) continue;
      if (q.wall === 'left' && near(q.x + q.w, e.x) && q.x < e.x) out.lead = Math.max(out.lead, e.x - q.x);
      if (q.wall === 'right' && near(q.x, x1) && q.x + q.w > x1) out.tail = Math.max(out.tail, q.x + q.w - x1);
    }
  }
  return out;
}

/** חיפוי קיר בלחיצה: בלי / 60 ס"מ / עד הארונות העליונים / עד התקרה. בפינה החיפוי ממשיך עד החיפוי של הקיר הניצב. */
export function setSplash(pr: Project, mode: 'none' | '60' | 'uppers' | 'ceiling' | number): Project {
  const hosts = pr.pieces.filter((q) => q.kind === 'counter' && q.wall), ids = new Set(hosts.map((q) => q.id));
  const rest = pr.pieces.filter((q) => !(q.kind === 'splash' && q.host && ids.has(q.host)));
  if (mode === 'none') return { ...pr, pieces: rest };
  const h = typeof mode === 'number' ? mode : mode === '60' ? 600 : mode === 'uppers' ? upperBottom(pr) - pr.counterH : Math.min(2500 - pr.counterH, pr.slabH - 2 * pr.margin);
  return { ...pr, pieces: [...rest, ...hosts.map((q) => {
    const { lead, tail } = cornerExt(pr, q), a = lead ? lead - pr.thickness : 0, b = tail ? tail - pr.thickness : 0;
    return piece({ kind: 'splash', name: 'חיפוי קיר', w: sideLen(q, q.wall!) + a + b, h, host: q.id, side: q.wall, off: a ? -a : undefined });
  })] };
}

/** חיפוי קיר ממשיך תמיד עד הפינה: חיפוי שמתחיל בתחילת המשטח או מגיע עד סופו נמתח אוטומטית עד הקיר הניצב
 *  (בפינת L / U), כך שלא נשאר קיר חשוף בפינה. חיפוי שקוצר בכוונה (לא מגיע לקצה המשטח) לא משתנה. חלונות נשארים במקומם על הקיר. */
export function autoCorners(pr: Project): Project {
  let changed = false, cutouts = pr.cutouts;
  const pieces = pr.pieces.map((q) => {
    if (q.kind !== 'splash' || !q.host || !q.side) return q;
    const host = pr.pieces.find((x) => x.id === q.host); if (!host?.wall || q.side !== host.wall) return q;
    const { lead, tail } = cornerExt(pr, host), a = lead ? lead - pr.thickness : 0, b = tail ? tail - pr.thickness : 0, len = sideLen(host, host.wall);
    const o0 = q.off || 0, end = o0 + q.w, s1 = o0 <= 5 ? -a : o0, e1 = end >= len - 5 ? len + b : end;
    if (Math.abs(s1 - o0) < 1 && Math.abs(e1 - end) < 1) return q;
    changed = true;
    if (Math.abs(s1 - o0) >= 1) cutouts = cutouts.map((c) => (c.pieceId === q.id ? { ...c, x: Math.max(0, Math.round(c.x + o0 - s1)) } : c));
    return { ...q, off: s1 ? s1 : undefined, w: e1 - s1 };
  });
  return changed ? { ...pr, pieces, cutouts } : pr;
}

export interface SplashPart { x: number; y: number; w: number; h: number; kind: 'full' | 'below' | 'above' | 'between' }
/** חיפוי עם חלון לא נחתך כחתיכה אחת עם חור: הוא מתחלק לחתיכות נפרדות — קטעים בגובה מלא בצדי החלון,
 *  פס מתחת לחלון ופס מעליו — עם חיבור אנכי בכל צד של החלון. הקואורדינטות מקומיות לחיפוי (y מלמעלה). */
export function splashParts(q: Piece, wins: { x: number; y: number; w: number; h: number }[]): { parts: SplashPart[]; seams: { x: number; y0: number; y1: number }[] } {
  const L = q.w, H = q.h, parts: SplashPart[] = [];
  if (!wins.length) return { parts: [{ x: 0, y: 0, w: L, h: H, kind: 'full' }], seams: [] };
  const xs = [...new Set([0, L, ...wins.flatMap((c) => [Math.max(0, Math.min(L, c.x)), Math.max(0, Math.min(L, c.x + c.w))])])].sort((a, b) => a - b);
  for (let i = 0; i + 1 < xs.length; i++) {
    const a = xs[i], b = xs[i + 1], mid = (a + b) / 2; if (b - a < 1) continue;
    const over = wins.filter((c) => c.x < mid && c.x + c.w > mid).map((c) => [Math.max(0, c.y), Math.min(H, c.y + c.h)]).sort((p, r) => p[0] - r[0]);
    if (!over.length) { const last = parts[parts.length - 1]; if (last && last.kind === 'full' && Math.abs(last.x + last.w - a) < 1) last.w += b - a; else parts.push({ x: a, y: 0, w: b - a, h: H, kind: 'full' }); continue; }
    let y = 0; over.forEach(([y0, y1], k) => { if (y0 - y >= 1) parts.push({ x: a, y, w: b - a, h: y0 - y, kind: k === 0 ? 'above' : 'between' }); y = Math.max(y, y1); });
    if (H - y >= 1) parts.push({ x: a, y, w: b - a, h: H - y, kind: 'below' });
  }
  const seams: { x: number; y0: number; y1: number }[] = [];
  for (const p of parts) if (p.kind !== 'full') for (const x of [p.x, p.x + p.w]) if (x > 0.5 && x < L - 0.5 && !seams.some((s) => Math.abs(s.x - x) < 1 && Math.abs(s.y0 - p.y) < 1)) seams.push({ x, y0: p.y, y1: p.y + p.h });
  return { parts, seams };
}

/** החתיכות הממוספרות של חיפוי (1, 2, 3…), משמאל לימין: החלוקה סביב חלונות, ובנוסף חיבורי אורך (cuts = מיקומי החיבורים לאורך החיפוי).
 *  אותו מספור בכל מקום: מבט החזית, הפריסה על הלוח, קובץ החיתוך ורשימת החיתוך. */
export function splashPieces(q: Piece, wins: { x: number; y: number; w: number; h: number }[], cuts: number[] = []): (SplashPart & { n: number })[] {
  return splashParts(q, wins).parts.flatMap((r) => { const xs = [r.x, ...cuts.filter((at) => at > r.x + 1 && at < r.x + r.w - 1).sort((a, b) => a - b), r.x + r.w]; return xs.slice(1).map((b, i) => ({ ...r, x: xs[i], w: b - xs[i] })); }).map((r, i) => ({ ...r, n: i + 1 }));
}

/** ברירת המחדל לחלון בחיפוי: 100×100 ס"מ, 15 ס"מ מעל המשטח. */
export const WINDOW_STD = { w: 1000, h: 1000, sill: 150 };
/** חלון חדש בחיפוי: במידות הסטנדרט (או עד קצה החיפוי אם הוא נמוך), במקום הפנוי הרחב ביותר — כך אפשר להוסיף כמה חלונות. */
export function newWindow(pr: Project, splash: Piece): Cutout | null {
  const wins = pr.cutouts.filter((c) => c.pieceId === splash.id && c.kind === 'window').sort((a, b) => a.x - b.x);
  const sill = Math.min(WINDOW_STD.sill, Math.max(0, splash.h - 200)), h = Math.min(WINDOW_STD.h, splash.h - sill); if (h < 100) return null;
  // הרווח הפנוי הרחב ביותר לאורך החיפוי
  const pts = [0, ...wins.flatMap((c) => [c.x, c.x + c.w]), splash.w]; let g0 = 0, g1 = 0;
  for (let i = 0; i < pts.length; i += 2) if (pts[i + 1] - pts[i] > g1 - g0) { g0 = pts[i]; g1 = pts[i + 1]; }
  const gap = g1 - g0, margin = wins.length ? 150 : 100, w = Math.min(WINDOW_STD.w, gap - 2 * margin); if (w < 300) return null;
  return { id: uid('c'), pieceId: splash.id, kind: 'window', name: 'חלון', x: Math.round(g0 + (gap - w) / 2), y: Math.round(splash.h - sill - h), w, h, ...(h < WINDOW_STD.h ? { winH: WINDOW_STD.h } : {}) };
}

/** סיבוב צלע ב-90° עם כיוון השעון (בתוכנית, y כלפי מטה): אחורי → ימין → קדמי → שמאל. */
const CW: Record<Side, Side> = { back: 'right', right: 'front', front: 'left', left: 'back' };

/** סיבוב חלק אופקי ב-90° סביב המרכז שלו: המידות, הקיר, הקנטים, הישיבה, הפתחים והחלקים האנכיים שעליו מסתובבים איתו. */
export function rotatePiece(pr: Project, id: string): Project {
  const p = pr.pieces.find((q) => q.id === id); if (!p || isVertical(p)) return pr;
  const H = p.h, dx = Math.trunc((p.w - p.h) / 2); // סביב המרכז; trunc כדי שארבעה סיבובים יחזירו בדיוק לאותו מקום
  const r: Piece = { ...p, x: p.x + dx, y: p.y - dx, w: p.h, h: p.w, wall: p.wall && CW[p.wall], aprons: p.aprons.map((s) => CW[s]), seat: p.seat && CW[p.seat], jointAt: undefined,
    outline: p.outline?.map((pt) => ({ x: H - pt.y, y: pt.x })),
    chamfers: p.chamfers?.map((c) => ({ corner: ({ tl: 'tr', tr: 'br', br: 'bl', bl: 'tl' } as const)[c.corner], x: c.y, y: c.x })) };
  const manual = Object.fromEntries(Object.entries(pr.manual || {}).filter(([k]) => !k.startsWith(id)));
  return { ...pr, manual,
    pieces: pr.pieces.map((q) => (q.id === id ? r : q.host === id && q.side ? { ...q, side: CW[q.side] } : q)),
    cutouts: pr.cutouts.map((c) => (c.pieceId === id ? { ...c, x: Math.round(H - c.y - c.h), y: c.x, w: c.h, h: c.w } : c)) };
}

/** מפל שפוגש קנט בפינה: הקצה האנכי של המפל נסגר בפס עיבוי (גרונג 45°) ברוחב הקנט, כך שהמפל נראה בעובי הקנט.
 *  מחזיר את צלעות המשטח (הסמוכות למפל) שבהן יש פס כזה. */
/** עובי המחיצה בין שני התאים בכיור כפול. */
export const BOWL_DIV = 14;
/** מידות התאים בכיור: רוחב כל תא לאורך הכיור, לפי הסדר משמאל לימין כשעומדים מול הכיור. */
export function bowlWidths(c: Cutout): number[] {
  const W = Math.max(c.w, c.h);
  if (!c.bowls || c.bowls === 'single') return [W];
  if (c.bowls === 'even') return [(W - BOWL_DIV) / 2, (W - BOWL_DIV) / 2];
  const big = Math.max(100, Math.min(W - BOWL_DIV - 100, c.bigW ?? Math.round(W * 0.06) * 10)), small = W - BOWL_DIV - big;
  return c.bigSide === 'right' ? [small, big] : [big, small];
}
/** מיקום המחיצה לאורך הכיור (0 עד 1), נמדד מתחילת הציר בתוכנית. "שמאל" הוא שמאל של מי שעומד מול הכיור:
 *  במשטח צמוד לקיר ימני או אחורי זה תחילת הציר, ובמשטח צמוד לקיר שמאלי זה סופו. */
export function bowlSplit(c: Cutout, host?: Piece | null): number | null {
  if (!c.bowls || c.bowls === 'single') return null;
  const W = Math.max(c.w, c.h), [first] = bowlWidths(c), f = (first + BOWL_DIV / 2) / W;
  return c.w < c.h && host?.wall === 'left' ? 1 - f : f;
}
const CM = (mm: number) => +(mm / 10).toFixed(1);
/** תיאור הכיור הבנוי כמו שהלקוח חותם עליו: סוג, מידה, ובכפול גם התאים והצד של הגדול. */
export function builtSinkText(c: Cutout): string {
  const W = Math.max(c.w, c.h), D = Math.min(c.w, c.h), b = bowlWidths(c), pol = c.polished ? ' · מלוטש' : '';
  if (b.length === 1) return `כיור בנוי יחיד · רוחב ${CM(W)} ס"מ, עומק ${CM(D)} ס"מ${pol}`;
  if (c.bowls === 'even') return `כיור בנוי כפול · שני תאים שווים של ${CM(b[0])} ס"מ · רוחב כולל ${CM(W)} ס"מ, עומק ${CM(D)} ס"מ${pol}`;
  const big = Math.max(...b), small = Math.min(...b);
  return `כיור בנוי כפול · תא גדול ${CM(big)} ס"מ מ${c.bigSide === 'right' ? 'ימין' : 'שמאל'}, תא קטן ${CM(small)} ס"מ · רוחב כולל ${CM(W)} ס"מ, עומק ${CM(D)} ס"מ${pol}`;
}

/** הפרטים שהלקוח מאשר במפורש בחתימה, אחד אחד: הקנט (גובה ואיפה) וכל כיור בנוי (סוג ומידה). */
export function confirmItems(pr: Project): { id: string; title: string; text: string }[] {
  const out = apronSummary(pr).map((a) => ({ id: `apron-${a.h}`, title: 'קנט (עיבוי)', text: `קנט בגובה ${a.h / 10} ס"מ · ${a.where.join(', ')}` }));
  for (const c of pr.cutouts) if (c.kind === 'sink' && c.built) out.push({ id: `sink-${c.id}`, title: 'כיור בנוי מהשיש', text: builtSinkText(c) });
  return out;
}

/** גובה הקנט של חלק: הגובה שנקבע לו, או הגובה של ההזמנה. */
export const apronOf = (pr: Project, p?: Piece | null) => p?.apronH ?? pr.apronH;
/** תיאור הקנט להזמנה כולה: גובה ואיפה (מה שהלקוח מאשר לפני המדידה). ריק כשאין קנט. */
export function apronSummary(pr: Project): { h: number; where: string[] }[] {
  const m = new Map<number, string[]>();
  for (const q of pr.pieces) { const h = apronOf(pr, q); if (isVertical(q) || !q.aprons.length || h <= 0) continue; m.set(h, [...(m.get(h) || []), q.name]); }
  return [...m.entries()].sort((a, b) => a[0] - b[0]).map(([h, where]) => ({ h, where }));
}
export const apronText = (pr: Project) => apronSummary(pr).map((a) => `${a.h / 10} ס"מ (${a.where.join(', ')})`).join(' · ');

export function fallReturns(pr: Project, w: Piece): Side[] {
  const h = w.host ? pr.pieces.find((q) => q.id === w.host) : undefined;
  if (!h || w.kind !== 'waterfall' || !w.side || apronOf(pr, h) <= pr.thickness) return [];
  const e = hostEdge(h, w.side), o0 = w.off || 0, adj: [Side, boolean][] = e.dx ? [['left', o0 < 1], ['right', o0 + w.w > e.len - 1]] : [['back', o0 < 1], ['front', o0 + w.w > e.len - 1]];
  const isFall = (sd: Side) => pr.pieces.some((x) => x.kind === 'waterfall' && x.host === h.id && x.side === sd);
  return adj.filter(([sd, atEnd]) => atEnd && h.aprons.includes(sd) && !isFall(sd)).map(([sd]) => sd);
}

export type Attach = 'right' | 'left' | 'legRight' | 'legLeft';
/** משטח חדש שצמוד לחלק קיים: המשך באותו קו (ימינה / שמאלה) או רגל של L שיורדת מהקצה. */
export function attachPiece(pr: Project, id: string, where: Attach, len = 1000): { project: Project; id: string } | null {
  const p = pr.pieces.find((q) => q.id === id); if (!p || isVertical(p)) return null;
  const horiz = p.w >= p.h, depth = Math.min(p.w, p.h);
  let q: Piece;
  if (horiz) {
    if (where === 'right') q = piece({ kind: 'counter', name: 'המשך משטח', x: p.x + p.w, y: p.y, w: len, h: p.h, wall: p.wall, aprons: p.aprons.filter((s) => s === 'front' || s === 'back') });
    else if (where === 'left') q = piece({ kind: 'counter', name: 'המשך משטח', x: p.x - len, y: p.y, w: len, h: p.h, wall: p.wall, aprons: p.aprons.filter((s) => s === 'front' || s === 'back') });
    else { const right = where === 'legRight', down = p.wall !== 'front'; q = piece({ kind: 'counter', name: 'רגל L', x: right ? p.x + p.w - depth : p.x, y: down ? p.y + p.h : p.y - len, w: depth, h: len, wall: right ? 'right' : 'left', aprons: [right ? 'left' : 'right', ...(down ? ['front' as Side] : ['back' as Side])] }); }
  } else {
    // חלק אנכי בתוכנית (רגל): "ימינה/שמאלה" = המשך למטה/למעלה, "רגל" = יציאה הצידה מהקצה התחתון
    if (where === 'right') q = piece({ kind: 'counter', name: 'המשך משטח', x: p.x, y: p.y + p.h, w: p.w, h: len, wall: p.wall, aprons: p.aprons.filter((s) => s === 'left' || s === 'right') });
    else if (where === 'left') q = piece({ kind: 'counter', name: 'המשך משטח', x: p.x, y: p.y - len, w: p.w, h: len, wall: p.wall, aprons: p.aprons.filter((s) => s === 'left' || s === 'right') });
    else q = piece({ kind: 'counter', name: 'רגל L', x: where === 'legRight' ? p.x + p.w : p.x - len, y: p.y + p.h - depth, w: len, h: depth, wall: 'front', aprons: ['back'] });
  }
  return { project: { ...pr, pieces: [...pr.pieces, q] }, id: q.id };
}

/** מתאר של מלבן w×h עם פינות קטומות (עם כיוון השעון, מהפינה האחורית־שמאלית). */
export function chamferOutline(w: number, h: number, ch: Chamfer[]): Pt[] {
  const c = (k: Corner) => { const f = ch.find((q) => q.corner === k); return f ? { x: Math.max(0, Math.min(w, f.x)), y: Math.max(0, Math.min(h, f.y)) } : null; };
  const pts: Pt[] = [], tl = c('tl'), tr = c('tr'), br = c('br'), bl = c('bl');
  if (tl) pts.push({ x: 0, y: tl.y }, { x: tl.x, y: 0 }); else pts.push({ x: 0, y: 0 });
  if (tr) pts.push({ x: w - tr.x, y: 0 }, { x: w, y: tr.y }); else pts.push({ x: w, y: 0 });
  if (br) pts.push({ x: w, y: h - br.y }, { x: w - br.x, y: h }); else pts.push({ x: w, y: h });
  if (bl) pts.push({ x: bl.x, y: h }, { x: 0, y: h - bl.y }); else pts.push({ x: 0, y: h });
  return pts.filter((q, i) => { const n = pts[(i + 1) % pts.length]; return Math.abs(q.x - n.x) > 0.5 || Math.abs(q.y - n.y) > 0.5; });
}

/** אחרי שינוי מידות או קיטום: חלק עם קיטומים מקבל מתאר מחושב; חלק בלי (ומידות שהשתנו) חוזר למלבן. */
export function reshape(p: Piece, sizeChanged: boolean): Piece {
  if (p.chamfers?.length) return { ...p, outline: chamferOutline(p.w, p.h, p.chamfers) };
  return sizeChanged ? { ...p, outline: undefined } : p;
}

/** חיפוי ומפל על חלק קטום מתקצרים לחלק הישר של הצלע (הקיטום אוכל את הקצה שלה). */
export function fitKids(pr: Project, id: string): Project {
  const p = pr.pieces.find((q) => q.id === id); if (!p) return pr;
  const cut = (k: Corner) => p.chamfers?.find((c) => c.corner === k);
  const span = (s: Side) => {
    const [a, b] = s === 'back' ? ['tl', 'tr'] : s === 'front' ? ['bl', 'br'] : s === 'left' ? ['tl', 'bl'] : ['tr', 'br'];
    const axis = s === 'back' || s === 'front' ? 'x' : 'y', full = axis === 'x' ? p.w : p.h, ca = cut(a as Corner)?.[axis] || 0, cb = cut(b as Corner)?.[axis] || 0;
    return { off: ca, len: Math.max(0, full - ca - cb) };
  };
  return { ...pr, pieces: pr.pieces.flatMap((q) => {
    if (q.host !== id || !q.side) return [q];
    const sp = span(q.side); if (sp.len < 100) return [];
    return [{ ...q, w: sp.len, off: sp.off || undefined }];
  }) };
}
