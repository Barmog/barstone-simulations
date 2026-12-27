// גיד רציף בפינת L: הרגל נחתכת מהלוח כך שהגיד ממשיך מהמשטח הראשי אל הרגל — בפריסה האמיתית, לא רק בהדמיה.
import { describe, expect, it } from 'vitest';
import { Piece, Project, cornerOf, corners, fromTemplate, miterExt, miterShape, openSpans, piece, setCorner } from '../src/core/model';
import { Placement, isBody, localToSlab, nest, segLocal } from '../src/core/nesting';
import { check } from '../src/core/checks';
import { exportNestDxf } from '../src/core/dxf';

/** ההזמנה לדוגמה "מטבח L עם אי" (כמו בזרע של מצב ההדגמה). */
function demo(): Project {
  const a = fromTemplate('l-island', 'מטבח L עם אי'), isl = a.pieces.find((q) => q.kind === 'island')!;
  a.pieces.push(...(['left', 'right'] as const).map((s) => piece({ kind: 'waterfall', name: s, w: isl.h, h: a.counterH - a.thickness, host: isl.id, side: s })));
  return a;
}
const legOf = (p: Project) => p.pieces.find((q) => q.name === 'משטח L')!;
const mainOf = (p: Project) => p.pieces.find((q) => q.name === 'משטח ראשי')!;
const withCorner = (p: Project, corner: 'butt' | 'miter', bookmatch: 'yes' | 'no', extra: Partial<Project> = {}): Project => ({ ...p, bookmatch, ...extra, pieces: p.pieces.map((q) => (q.name === 'משטח L' ? { ...q, corner } : q)) });
const bodies = (r: ReturnType<typeof nest>, id: string) => r.slabs.flatMap((s) => s.placements).filter((pl) => pl.pieceId === id && isBody(pl));
/** שיקוף נקודה סביב קו (קו החיבור בפינה). */
const reflect = (x: number, y: number, c: { x1: number; y1: number; x2: number; y2: number }) => {
  const dx = c.x2 - c.x1, dy = c.y2 - c.y1, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, t = (x - c.x1) * ux + (y - c.y1) * uy, px = c.x1 + ux * t, py = c.y1 + uy * t;
  return { x: 2 * px - x, y: 2 * py - y };
};
/** הנקודה בתמונת הלוח (A) שממנה נלקח הגיד: בלוח B (אי-זוגי, בוק־מאץ') התמונה במראה. */
const img = (p: Project, q: Piece, pl: Placement, lx: number, ly: number) => { const s = localToSlab(q, pl, lx, ly); return p.bookmatch === 'yes' && pl.slab % 2 ? { x: p.slabW - s.x, y: s.y } : s; };

/** פריסה תקינה: כל שיבוץ בתוך שולי הלוח ובלי חפיפה (כולל מרווח מסור). */
function valid(p: Project, r: ReturnType<typeof nest>) {
  const k = p.kerf - 0.01, ov = (a: any, b: any) => a.x < b.x + b.w + k && b.x < a.x + a.w + k && a.y < b.y + b.h + k && b.y < a.y + a.h + k;
  expect(r.unplaced).toHaveLength(0); expect(r.overlaps).toEqual([]);
  for (const s of r.slabs) {
    for (const pl of s.placements) {
      expect(pl.block.x).toBeGreaterThanOrEqual(p.margin - 0.5); expect(pl.block.y).toBeGreaterThanOrEqual(p.margin - 0.5);
      expect(pl.block.x + pl.block.w).toBeLessThanOrEqual(s.w - p.margin + 0.5); expect(pl.block.y + pl.block.h).toBeLessThanOrEqual(s.h - p.margin + 0.5);
    }
    for (let i = 0; i < s.placements.length; i++) for (let j = i + 1; j < s.placements.length; j++) { const a = s.placements[i], b = s.placements[j]; if (a.attached === b.key || b.attached === a.key) continue; expect(ov(a.block, b.block)).toBe(false); }
  }
}

describe('פינת L בגרונג 45°: המשולש בפינה שייך לרגל', () => {
  it('ברגל שיוצאת מתחת למשטח הראשי ההארכה בגרונג היא בתחילת הרגל (בפינה), לא בסופה', () => {
    const p = withCorner(fromTemplate('l'), 'miter', 'no'), leg = legOf(p);
    expect(miterExt(p, leg)).toEqual({ lead: leg.w, tail: 0 });
    const pl = bodies(nest(p), leg.id)[0], s = segLocal(leg, pl);
    expect(pl.off).toBe(-leg.w); expect(s.y).toBe(-leg.w); expect(s.h).toBe(leg.h + leg.w);
    // כל הרגל, כולל המשולש בפינה, נמצאת בתוך המלבן שנחתך מהלוח
    for (const [lx, ly] of [[0, -leg.w], [leg.w, -leg.w], [leg.w, leg.h], [0, leg.h]]) {
      const q = localToSlab(leg, pl, lx, ly);
      expect(q.x).toBeGreaterThanOrEqual(pl.body.x - 0.01); expect(q.x).toBeLessThanOrEqual(pl.body.x + pl.body.w + 0.01);
      expect(q.y).toBeGreaterThanOrEqual(pl.body.y - 0.01); expect(q.y).toBeLessThanOrEqual(pl.body.y + pl.body.h + 0.01);
    }
  });
  it('חיבור ישר לא משנה דבר', () => {
    const p = withCorner(fromTemplate('l'), 'butt', 'no'), leg = legOf(p);
    expect(miterExt(p, leg)).toEqual({ lead: 0, tail: 0 }); expect(bodies(nest(p), leg.id)[0].off).toBe(0);
  });
});

describe('גיד רציף בפינה — בוק־מאץ׳ (שיקוף סביב קו הגרונג)', () => {
  for (const [name, mk] of [['תבנית L', () => fromTemplate('l')], ['מטבח L עם אי', demo]] as const) it(`${name}: הרגל נחתכת מהלוח המראה, והגיד נפתח כמו ספר על קו ה-45°`, () => {
    const p = withCorner(mk(), 'miter', 'yes'), r = nest(p), leg = legOf(p), main = mainOf(p), c = corners(p).find((x) => x.b.id === leg.id)!;
    valid(p, r);
    const info = r.corners!.find((x) => x.b === leg.id)!;
    expect(info.status).toBe('on'); expect(info.mode).toBe('fold');
    const pl = bodies(r, leg.id)[0], pm = bodies(r, main.id)[0];
    expect(pl.slab).toBe(pm.slab ^ 1); // זוג לוחות A / B
    expect(pl.corner?.mode).toBe('fold'); expect(pm.corner?.with).toBe(pl.key);
    // כל נקודה ברגל (כולל המשולש) מקבלת את הגיד של נקודת המראה שלה במשטח הראשי
    for (const [lx, ly] of [[10, -600], [600, -15], [300, -300], [50, 500], [580, 1700], [310, 900]]) {
      const P = { x: leg.x + lx, y: leg.y + ly }, Q = reflect(P.x, P.y, c);
      const a = img(p, leg, pl, lx, ly), b = img(p, main, pm, Q.x - main.x, Q.y - main.y);
      expect(a.x).toBeCloseTo(b.x, 6); expect(a.y).toBeCloseTo(b.y, 6);
    }
    // על קו החיבור עצמו: אותה נקודה בתמונת הלוח משני הצדדים — הגיד ממשיך בלי קפיצה
    for (const t of [0, 0.25, 0.5, 0.9, 1]) {
      const X = c.x1 + (c.x2 - c.x1) * t, Y = c.y1 + (c.y2 - c.y1) * t, a = img(p, leg, pl, X - leg.x, Y - leg.y), b = img(p, main, pm, X - main.x, Y - main.y);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1e-6);
    }
  });

  it('לא מוסיף לוח כשאפשר: מספר הלוחות לא גדל לעומת חיתוך בלי רצף בפינה', () => {
    for (const mk of [() => fromTemplate('l'), demo]) {
      const p = withCorner(mk(), 'miter', 'yes'), on = nest(p), off = nest({ ...p, cornerVein: 'off' });
      expect(on.metrics.slabs).toBeLessThanOrEqual(off.metrics.slabs);
      expect(off.corners!.every((x) => x.status === 'off')).toBe(true);
    }
  });
});

describe('גיד רציף בפינה — חיתוך ישיר מאותו לוח', () => {
  /** L קטן שכולו נכנס בלוח אחד: משטח 2.6 מ' ורגל 80 ס"מ, בלי קנט וחיפוי. */
  const small = (): Project => {
    const p = fromTemplate('l'); p.pieces = p.pieces.filter((q) => q.kind !== 'splash');
    for (const q of p.pieces) q.aprons = [];
    const main = mainOf(p), leg = legOf(p); main.w = 2600; leg.x = 2600 - leg.w; leg.h = 800; p.cutouts = p.cutouts.filter((c) => c.kind !== 'cooktop');
    return p;
  };
  it('חיבור ישר בלי בוק־מאץ׳: הרגל נחתכת צמוד לצלע המשטח (מרווח מסור בלבד), והגיד ממשיך', () => {
    const p = withCorner(small(), 'butt', 'no'), r = nest(p), leg = legOf(p), main = mainOf(p), c = corners(p).find((x) => x.b.id === leg.id)!;
    valid(p, r);
    const info = r.corners!.find((x) => x.b === leg.id)!; expect(info.status).toBe('on'); expect(info.mode).toBe('direct');
    const pl = bodies(r, leg.id)[0], pm = bodies(r, main.id)[0]; expect(pl.slab).toBe(pm.slab);
    for (const t of [0, 0.5, 1]) {
      const X = c.x1 + (c.x2 - c.x1) * t, Y = c.y1, a = localToSlab(leg, pl, X - leg.x, Y - leg.y), b = localToSlab(main, pm, X - main.x, Y - main.y);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(p.kerf, 6); // רק עובי המסור מפריד
    }
    expect(r.metrics.slabs).toBe(nest({ ...p, cornerVein: 'off' }).metrics.slabs);
  });
});

describe('כשאין אפשרות או כשזה עולה לוח', () => {
  it('ההזמנה לדוגמה (חיבור ישר, בלי בוק־מאץ׳): אין רצף בפינה, והפריסה זהה לפריסה בלי הניסיון', () => {
    const p = withCorner(demo(), 'butt', 'no'), r = nest(p), off = nest({ ...p, cornerVein: 'off' });
    expect(r.corners![0].status).toBe('impossible');
    expect(JSON.stringify(r.slabs)).toBe(JSON.stringify(off.slabs));
    expect(check(p, r).some((i) => i.id === `corner-vein-${legOf(p).id}`)).toBe(true);
  });
  it('רצף שעולה לוח לא מופעל בשקט: מוצג כבחירה, ו"גם אם מוסיף לוח" מפעיל אותו', () => {
    // L קטן שכולו נכנס בלוח אחד; בבוק־מאץ' הרגל צריכה את הלוח המראה — כלומר לוח נוסף
    const base = fromTemplate('l'); base.pieces = base.pieces.filter((q) => q.kind !== 'splash'); base.cutouts = base.cutouts.filter((c) => c.kind !== 'cooktop');
    const main = mainOf(base), leg0 = legOf(base); main.w = 2000; leg0.x = 2000 - leg0.w; leg0.h = 1000;
    const p = withCorner(base, 'miter', 'yes'), r = nest(p), off = nest({ ...p, cornerVein: 'off' }), leg = legOf(p);
    expect(off.metrics.slabs).toBe(1);
    const info = r.corners!.find((x) => x.b === leg.id)!;
    expect(info.status).toBe('costs'); expect(info.extra).toBe(1);
    expect(r.metrics.slabs).toBe(1); expect(JSON.stringify(r.slabs)).toBe(JSON.stringify(off.slabs)); // ברירת המחדל: לא מוסיפים לוח בשקט
    const is = check(p, r).find((i) => i.id === `corner-vein-${leg.id}`)!; expect(is.title).toMatch(/לוח/);
    const q = is.fix!.apply(p), r2 = nest(q);
    expect(q.cornerVein).toBe('always'); valid(q, r2);
    expect(r2.corners!.find((x) => x.b === leg.id)!.status).toBe('on'); expect(r2.metrics.slabs).toBe(2);
  });
  it('סידור ידני של הרגל גובר על הרצף האוטומטי', () => {
    const p = withCorner(fromTemplate('l'), 'miter', 'yes'), key = bodies(nest(p), legOf(p).id)[0].key;
    const q = { ...p, manual: { [key]: { slab: 1, x: 10, y: 10 } } }, r = nest(q);
    expect(r.corners![0].status).toBe('manual'); valid(q, r);
  });
});

/** L שבו הרגל יורדת לכל הגובה והמשטח הראשי נצמד לצד שלה (כמו בצילום של בר: A 270×62, B 62×180). */
const sideL = (o: { mirror?: boolean; up?: boolean; on?: 'A' | 'B'; kind?: 'butt' | 'miter'; len?: number } = {}): Project => {
  const p = fromTemplate('l'), L = 2400, W = 620, H = o.len || 1800; p.cutouts = []; p.veinMatch = true;
  p.pieces = [
    piece({ kind: 'counter', name: 'A', x: o.mirror ? W : 0, y: 0, w: L, h: W, wall: 'back', aprons: ['front'], ...(o.on === 'A' ? { corner: o.kind || 'miter' } : {}) }),
    piece({ kind: 'counter', name: 'B', x: o.mirror ? 0 : L, y: o.up ? W - H : 0, w: W, h: H, wall: o.mirror ? 'left' : 'right', aprons: [o.mirror ? 'right' : 'left'], ...(o.on !== 'A' ? { corner: o.kind || 'miter' } : {}) }),
  ];
  return p;
};
const area = (q: { x: number; y: number }[]) => Math.abs(q.reduce((s, a, i) => { const b = q[(i + 1) % q.length]; return s + a.x * b.y - b.x * a.y; }, 0)) / 2;

describe('חיבור ב־45 מעלות כשהרגל בגובה מלא והמשטח נצמד לצד שלה', () => {
  for (const mirror of [false, true]) for (const up of [false, true]) for (const on of ['A', 'B'] as const) it(`${mirror ? 'שמאל' : 'ימין'} · ${up ? 'למעלה' : 'למטה'} · סומן על ${on}: אלכסון מהפינה הפנימית לחיצונית`, () => {
    const p = sideL({ mirror, up, on }), [A, B] = p.pieces, cs = corners(p); expect(cs).toHaveLength(1); const c = cs[0];
    expect(c.miter).toBe(true); expect(Math.abs(c.x2 - c.x1)).toBe(620); expect(Math.abs(c.y2 - c.y1)).toBe(620); // 45° בדיוק
    expect([c.x1, c.y1]).toEqual([mirror ? 620 : 2400, up ? 0 : 620]); expect([c.x2, c.y2]).toEqual([mirror ? 0 : 3020, up ? 620 : 0]);
    // שני החלקים יחד מכסים בדיוק את ה-L: בלי חור ובלי חפיפה
    expect(area(miterShape(p, A)!) + area(miterShape(p, B)!)).toBeCloseTo(A.w * A.h + B.w * B.h, 3);
    expect(area(miterShape(p, A)!)).toBeCloseTo(A.w * A.h + (620 * 620) / 2, 3);
    expect(miterExt(p, A)).toEqual(mirror ? { lead: 620, tail: 0 } : { lead: 0, tail: 620 }); expect(miterExt(p, B)).toEqual({ lead: 0, tail: 0 });
    const r = nest(p); valid(p, r);
    const pl = bodies(r, A.id)[0]; expect(pl.len).toBe(3020);
    for (const q of miterShape(p, A)!) { const s = localToSlab(A, pl, q.x, q.y); expect(s.x).toBeGreaterThanOrEqual(pl.body.x - 0.01); expect(s.x).toBeLessThanOrEqual(pl.body.x + pl.body.w + 0.01); expect(s.y).toBeGreaterThanOrEqual(pl.body.y - 0.01); expect(s.y).toBeLessThanOrEqual(pl.body.y + pl.body.h + 0.01); }
    // בקובץ החיתוך יש קו אלכסוני בשני החלקים
    expect(exportNestDxf(r.slabs, p).split('45 CORNER').length - 1).toBe(2);
  });
  it('כמו בצילום (A 270×62, B 62×180): הצלע החיצונית 332 ס"מ ארוכה מהלוח, ולכן נוסף חיבור ב-A והאלכסון נשאר', () => {
    const p = sideL(); p.pieces[0].w = 2700; p.pieces[1].x = 2700; const r = nest(p); valid(p, r);
    expect(corners(p)[0].miter).toBe(true); expect(r.joints).toHaveLength(1); expect(exportNestDxf(r.slabs, p).split('45 CORNER').length - 1).toBe(2);
  });
  it('בוק־מאץ׳: הגיד נפתח כמו ספר על קו ה-45°', () => {
    const p = { ...sideL({ len: 1800 }), bookmatch: 'yes' as const }; p.pieces.forEach((q) => { q.aprons = []; }); p.pieces[0].w = 2300; p.pieces[1].x = 2300;
    const r = nest(p), [A, B] = p.pieces, c = corners(p)[0]; valid(p, r); const n2 = nest({ ...p, cornerVein: 'always' });
    expect(n2.corners![0].status).toBe('on'); const pa = bodies(n2, A.id)[0], pb = bodies(n2, B.id)[0]; expect(pa.slab).toBe(pb.slab ^ 1);
    for (const t of [0, 0.3, 0.7, 1]) { const X = c.x1 + (c.x2 - c.x1) * t, Y = c.y1 + (c.y2 - c.y1) * t, a = img(p, A, pa, X - A.x, Y - A.y), b = img(p, B, pb, X - B.x, Y - B.y); expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(1e-6); }
  });
  it('רגל שממשיכה לשני הכיוונים (T): נשאר חיבור ישר', () => {
    const p = sideL(); p.pieces[1].y = -600; const c = corners(p)[0]; expect(c.miter).toBe(false); expect(c.x1).toBe(c.x2); expect(miterExt(p, p.pieces[0])).toEqual({ lead: 0, tail: 0 });
  });
  it('בחירה מכל אחד מהחלקים משנה את אותה פינה, הלוך וחזור', () => {
    for (const id of [0, 1]) { let p = sideL({ kind: 'butt' }); expect(cornerOf(p, p.pieces[id].id)).toBe('butt'); p = setCorner(p, 'miter', p.pieces[id].id); expect(p.pieces.map((q) => cornerOf(p, q.id))).toEqual(['miter', 'miter']); p = setCorner(p, 'butt', p.pieces[id].id); expect(corners(p)[0].miter).toBe(false); }
    const old = sideL({ on: 'A' }); expect(corners(setCorner(old, 'butt', old.pieces[1].id))[0].miter).toBe(false);
  });
  it('U: שתי פינות ב־45 — המשטח מתארך משני הצדדים והכיסוי מדויק', () => {
    const p = sideL(); p.pieces.push(piece({ kind: 'counter', name: 'C', x: -620, y: 0, w: 620, h: 1500, wall: 'left', aprons: ['right'], corner: 'miter' }));
    expect(corners(p).filter((c) => c.miter)).toHaveLength(2); expect(miterExt(p, p.pieces[0])).toEqual({ lead: 620, tail: 620 });
    expect(p.pieces.reduce((s, q) => s + area(miterShape(p, q)!), 0)).toBeCloseTo(p.pieces.reduce((s, q) => s + q.w * q.h, 0), 3);
    const q = setCorner(p, 'butt', p.pieces[2].id); expect(corners(q).filter((c) => c.miter)).toHaveLength(1);
  });
  it('אין קו קנט על החיבור עצמו: רק על החלק החשוף של הצלע', () => {
    const p = sideL(), [A, B] = p.pieces; expect(openSpans(p, B, 'left')).toEqual([[620, 1800]]); expect(openSpans(p, A, 'front')).toEqual([[0, 2400]]);
    const q = fromTemplate('l'), m = mainOf(q), l = legOf(q); expect(openSpans(q, m, 'front')).toEqual([[0, m.w - l.w]]);
  });
});
