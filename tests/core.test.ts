import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fromLegacy, fromTemplate, piece, emptyProject, pieceLen, rotatePiece, autoCorners, newWindow, setSplash, WINDOW_STD } from '../src/core/model';
import { nest, localToSlab, slabToLocalMatrix, splitPoints } from '../src/core/nesting';
import { check } from '../src/core/checks';
import { parseDxf, exportNestDxf } from '../src/core/dxf';

const overlap = (a: any, b: any, k: number) => a.x < b.x + b.w + k && b.x < a.x + a.w + k && a.y < b.y + b.h + k && b.y < a.y + a.h + k;

function assertValid(p: ReturnType<typeof emptyProject>) {
  const r = nest(p);
  for (const s of r.slabs) {
    for (const pl of s.placements) {
      expect(pl.block.x).toBeGreaterThanOrEqual(p.margin); expect(pl.block.y).toBeGreaterThanOrEqual(p.margin);
      expect(pl.block.x + pl.block.w).toBeLessThanOrEqual(s.w - p.margin); expect(pl.block.y + pl.block.h).toBeLessThanOrEqual(s.h - p.margin);
    }
    for (let i = 0; i < s.placements.length; i++) for (let j = i + 1; j < s.placements.length; j++) { const a = s.placements[i], b = s.placements[j]; if (a.attached === b.key || b.attached === a.key) continue; expect(overlap(a.block, b.block, p.kerf - 0.01)).toBe(false); }
  }
  return r;
}

describe('נסטינג', () => {
  it('כל תבנית משובצת בלי חפיפות ובתוך גבולות הלוח', () => {
    for (const id of ['straight', 'l', 'u', 'island', 'l-island'] as const) { const r = assertValid(fromTemplate(id)); expect(r.unplaced).toHaveLength(0); expect(r.slabs.length).toBeGreaterThan(0); }
  });
  it('סכום אורכי המקטעים שווה לאורך החלק', () => {
    const p = fromTemplate('straight'); p.pieces[0].w = 4563; const r = nest(p), main = p.pieces[0];
    const segs = r.slabs.flatMap((s) => s.placements).filter((pl) => pl.pieceId === main.id && !pl.stripOf);
    expect(segs.length).toBe(2); expect(segs.reduce((s, x) => s + x.len, 0)).toBe(4563); expect(r.joints).toHaveLength(1);
  });
  it('חיבור לא עובר דרך פתח', () => {
    expect(splitPoints(4563, 3180, [[2000, 2700]])[1]).toSatisfy((c: number) => c <= 2000 || c >= 2700);
    const p = fromTemplate('straight'); p.pieces[0].w = 4563; p.cutouts[2].x = 2100; const r = nest(p), j = r.joints[0].at, c = p.cutouts[2];
    expect(j <= c.x - 60 || j >= c.x + c.w + 60).toBe(true);
  });
  it('אפשר לבחור חיבור במרכז הכיור או הכיריים; כיור בנוי מוסיף חלקים; 45° מאריך את הרגל', () => {
    const p = fromTemplate('straight'); p.pieces[0].w = 4563; p.pieces[0].joint = 'sink';
    const sink = p.cutouts[0]; sink.x = 1900; p.cutouts[2].x = 3300; let r = nest(p);
    expect(r.joints[0].at).toBe(Math.round(sink.x + sink.w / 2));
    expect(check(p, r).some((i) => i.id.startsWith('jc-'))).toBe(true); expect(check(p, r).some((i) => i.level === 'error')).toBe(false);
    const before = r.slabs.flatMap((s) => s.placements).length; sink.built = true; r = nest(p);
    expect(r.slabs.flatMap((s) => s.placements).filter((x) => x.extra).length).toBe(5); expect(r.slabs.flatMap((s) => s.placements).length).toBe(before + 5);
    const l = fromTemplate('l'), leg = l.pieces[1], plain = nest(l).slabs.flatMap((s) => s.placements).find((x) => x.pieceId === leg.id && !x.stripOf)!.len;
    leg.corner = 'miter'; expect(nest(l).slabs.flatMap((s) => s.placements).find((x) => x.pieceId === leg.id && !x.stripOf)!.len).toBe(plain + leg.w);
  });
  it('גיד נעול: החלק לא מסתובב; קנט ארוך צמוד לחלק', () => {
    const p = fromTemplate('straight'), r = nest(p), pl = r.slabs.flatMap((s) => s.placements).find((x) => x.pieceId === p.pieces[0].id)!;
    expect(pl.rot).toBe(false); expect(pl.strips).toHaveLength(1);
    expect(pl.strips[0].rect.y).toBe(pl.body.y + pl.body.h + p.kerf); expect(pl.strips[0].rect.h).toBe(p.apronH);
  });
  it('חלק גדול מהלוח מדווח כלא משובץ', () => {
    const p = emptyProject(); p.pieces.push(piece({ kind: 'island', w: 2000, h: 1700 }));
    const r = nest(p); expect(r.unplaced).toHaveLength(1); expect(check(p, r)[0].level).toBe('error');
  });
  it('מיפוי מקומי→לוח נשאר בתוך גוף החלק', () => {
    const p = fromTemplate('l'), r = nest(p);
    for (const pl of r.slabs.flatMap((s) => s.placements).filter((x) => !x.stripOf)) {
      const q = p.pieces.find((x) => x.id === pl.pieceId)!, lx = q.kind === 'splash' || q.w >= q.h;
      const a = localToSlab(q, pl, lx ? pl.off : 0, lx ? 0 : pl.off), b = localToSlab(q, pl, lx ? pl.off + pl.len : Math.min(q.w, q.h), lx ? Math.min(q.w, q.h) : pl.off + pl.len);
      for (const pt of [a, b]) { expect(pt.x).toBeGreaterThanOrEqual(pl.body.x - 0.01); expect(pt.x).toBeLessThanOrEqual(pl.body.x + pl.body.w + 0.01); expect(pt.y).toBeGreaterThanOrEqual(pl.body.y - 0.01); expect(pt.y).toBeLessThanOrEqual(pl.body.y + pl.body.h + 0.01); }
    }
  });
  it('דוגמאות פורת מהמערכת הישנה נטענות ומשובצות', () => {
    for (const f of ['porat-4012', 'porat-4035']) {
      const p = fromLegacy(JSON.parse(readFileSync(`legacy/samples/${f}.json`, 'utf8'))); const r = assertValid(p);
      expect(r.unplaced).toHaveLength(0); expect(pieceLen(p.pieces[0])).toBeGreaterThan(1000);
    }
  });
});

describe('בודק חכם', () => {
  it('מזהה כיור קרוב לכיריים ומתקן בלחיצה', () => {
    const p = fromTemplate('straight'); p.cutouts[2].x = p.cutouts[0].x + p.cutouts[0].w + 100;
    const is = check(p, nest(p)).find((i) => i.id.startsWith('sh-'))!; expect(is.fix).toBeTruthy();
    const fixed = is.fix!.apply(p); expect(check(fixed, nest(fixed)).some((i) => i.id.startsWith('sh-'))).toBe(false);
  });
  it('מזהה פתח קרוב לקצה ומתקן', () => {
    const p = fromTemplate('straight'); p.cutouts[0].x = 10;
    const is = check(p, nest(p)).find((i) => i.id.startsWith('end-'))!; const fixed = is.fix!.apply(p);
    expect(fixed.cutouts[0].x).toBe(60); expect(p.cutouts[0].x).toBe(10);
  });
  it('תבנית תקינה — בלי שגיאות', () => { const p = fromTemplate('l-island'); expect(check(p, nest(p)).filter((i) => i.level === 'error')).toHaveLength(0); });
});

const poly = (layer: string, pts: number[][]) => ['0', 'LWPOLYLINE', '8', layer, '90', String(pts.length), '70', '1', ...pts.flatMap(([x, y]) => ['10', String(x), '20', String(y)])].join('\n');
const line = (a: number[], b: number[]) => ['0', 'LINE', '8', '0', '10', a[0], '20', a[1], '11', b[0], '21', b[1]].join('\n');
const wrap = (body: string, units?: number) => [units ? `0\nSECTION\n2\nHEADER\n9\n$INSUNITS\n70\n${units}\n0\nENDSEC` : '', '0\nSECTION\n2\nENTITIES', body, '0\nENDSEC\n0\nEOF'].filter(Boolean).join('\n');

describe('DXF', () => {
  it('משטח עם כיור, כיריים וחור ברז', () => {
    const dxf = wrap([poly('0', [[0, 0], [3000, 0], [3000, 620], [0, 620]]), poly('0', [[500, 110], [1260, 110], [1260, 510], [500, 510]]), poly('0', [[2000, 65], [2560, 65], [2560, 555], [2000, 555]]), ['0', 'CIRCLE', '8', '0', '10', '880', '20', '570', '40', '17.5'].join('\n'), poly('0', [[0, 1000], [2000, 1000], [2000, 2000], [0, 2000]])].join('\n'), 4);
    const { project: p, info } = parseDxf(dxf);
    expect(info.pieces).toBe(2); expect(p.pieces.map((q) => [q.w, q.h]).sort()).toEqual([[2000, 1000], [3000, 620]]);
    const main = p.pieces.find((q) => q.w === 3000)!, cuts = p.cutouts.filter((c) => c.pieceId === main.id);
    expect(cuts.map((c) => c.kind).sort()).toEqual(['cooktop', 'faucet', 'sink']);
    const sink = cuts.find((c) => c.kind === 'sink')!; expect([sink.x, sink.w, sink.h]).toEqual([500, 760, 400]);
    // ב-DXF ציר y כלפי מעלה: הברז (y=570) קרוב לקצה האחורי = y קטן אצלנו
    expect(cuts.find((c) => c.kind === 'faucet')!.y).toBeLessThan(sink.y);
    expect(nest(p).unplaced).toHaveLength(0);
  });
  it('קווים בודדים מתחברים ללולאה; צורת L נשמרת כמתאר', () => {
    const pts = [[0, 0], [300, 0], [300, 62], [62, 62], [62, 200], [0, 200]];
    const dxf = wrap(pts.map((a, i) => line(a, pts[(i + 1) % pts.length])).join('\n'));
    const { project: p, info } = parseDxf(dxf);
    expect(info.units).toContain('ס"מ'); expect(p.pieces).toHaveLength(1); expect([p.pieces[0].w, p.pieces[0].h]).toEqual([3000, 2000]); expect(p.pieces[0].outline).toHaveLength(6);
  });
  it('פס צר באורך המשטח מזוהה כחיפוי קיר של אותו משטח', () => {
    const { project: p } = parseDxf(wrap([poly('0', [[0, 0], [3000, 0], [3000, 620], [0, 620]]), poly('0', [[0, 800], [3000, 800], [3000, 1052], [0, 1052]])].join('\n'), 4));
    const sp = p.pieces.find((q) => q.kind === 'splash')!, host = p.pieces.find((q) => q.kind === 'counter')!;
    expect([sp.w, sp.h, sp.host, sp.side]).toEqual([3000, 252, host.id, 'back']); expect(host.wall).toBe('back');
  });
  it('קובץ לא תקין זורק שגיאה ברורה', () => { expect(() => parseDxf('hello')).toThrow(/DXF/); });
  it('ייצוא נסטינג ל-DXF נקרא חזרה', () => {
    const p = fromTemplate('island'), out = exportNestDxf(nest(p).slabs); const back = parseDxf(out);
    expect(back.info.pieces).toBe(nest(p).slabs.length);
  });
});

describe('מטר רץ, סידור ידני, צוקל וחיבורים ידניים', () => {
  it('מקדם המטר הרץ לפי רוחב', async () => {
    const { rmFactor, runningMeters } = await import('../src/core/pricing');
    expect(rmFactor(200)).toBeCloseTo(1 / 3); expect(rmFactor(250)).toBe(0.5); expect(rmFactor(300)).toBe(0.5); expect(rmFactor(620)).toBe(1); expect(rmFactor(700)).toBe(1); expect(rmFactor(1000)).toBe(2); expect(rmFactor(1600)).toBe(2.5);
    const p = emptyProject(); p.pieces.push(piece({ kind: 'counter', w: 3000, h: 620 }), piece({ kind: 'island', w: 2000, h: 1000 }));
    expect(runningMeters(p).total).toBeCloseTo(3 + 4);
    // מפל באי בעומק 100 = 1.8 מטר רץ
    const w = fromTemplate('island'); const isl = w.pieces.find((q) => q.kind === 'island')!; w.pieces.push(piece({ kind: 'waterfall', w: isl.h, h: 888, host: isl.id, side: 'left' }));
    expect(runningMeters(w).rows.find((r) => r.id === w.pieces[w.pieces.length - 1].id)!.rm).toBeCloseTo(1.8);
    // L של 3 על 4 מטר (כל צלע עד הקיר): הפינה נספרת פעמיים = 7
    const l = fromTemplate('l'); l.pieces = l.pieces.filter((q) => q.kind === 'counter'); l.pieces[1].h = 4000 - 620;
    expect(runningMeters(l).total).toBeCloseTo(7);
    expect(runningMeters(l).extras.find((x) => x.id === 'apron')!.qty).toBeCloseTo(3 + 3.38);
  });
  it('חלק שסודר ידנית נשאר במקומו, והשאר לא עולים עליו', () => {
    const p = fromTemplate('l-island'), r0 = nest(p), own = r0.slabs.flatMap((s) => s.placements).filter((q) => !q.attached && q.block.w < 2500 && q.block.h < 1200), pl = own[0];
    p.manual = { [pl.key]: { slab: 0, x: 500, y: 300 } };
    const r = nest(p), moved = r.slabs.flatMap((s) => s.placements).find((q) => q.key === pl.key)!;
    expect(moved.block.x).toBe(500); expect(moved.block.y).toBe(300); expect(r.unplaced.length).toBe(0); expect(r.overlaps.length).toBe(0);
    for (const s of r.slabs) for (let i = 0; i < s.placements.length; i++) for (let j = i + 1; j < s.placements.length; j++) { const a = s.placements[i], b = s.placements[j]; if (a.attached === b.key || b.attached === a.key) continue; expect(overlap(a.block, b.block, -1)).toBe(false); }
    // שני חלקים ידניים באותו מקום: מדווח כחפיפה
    const other = own[1]; p.manual[other.key] = { slab: 0, x: 520, y: 320 };
    expect(nest(p).overlaps.length).toBeGreaterThan(0);
    expect(check(p, nest(p)).some((i) => i.id === 'manual-overlap')).toBe(true);
  });
  it('צוקל מאבן מוסיף חלקים, וחיבור ידני קובע את נקודת החיבור', () => {
    const p = fromTemplate('straight'), n0 = nest(p).slabs.flatMap((s) => s.placements).length;
    p.plinthStone = true; expect(nest(p).slabs.flatMap((s) => s.placements).filter((q) => q.extra === 'צוקל').length).toBe(1);
    expect(nest(p).slabs.flatMap((s) => s.placements).length).toBe(n0 + 1);
    p.pieces[0].w = 4200; p.pieces[0].jointAt = [1500];
    expect(nest(p).joints.map((j) => j.at)).toEqual([1500]);
  });
});

describe('המשכיות גידים: חיפוי, בוק־מאץ׳ ופינה', () => {
  const sameSlab = (p: any, r: any, id: string) => r.slabs.flatMap((s: any) => s.placements).filter((q: any) => q.pieceId === id);
  it('החיפוי נחתך צמוד לצלע הקיר של המשטח, והשורה התחתונה שלו ממשיכה את השורה האחורית', () => {
    for (const id of ['straight', 'l', 'u'] as const) {
      const p = fromTemplate(id), r = assertValid(p), sp = p.pieces.find((q) => q.kind === 'splash')!, host = p.pieces.find((q) => q.id === sp.host)!;
      const s = sameSlab(p, r, sp.id)[0], h = sameSlab(p, r, host.id).find((q: any) => q.key === s.attached);
      expect(s.slab).toBe(h.slab);
      // נקודה בתחתית החיפוי ונקודה בגב המשטח, באותו מקום לאורך — רחוקות זו מזו רק בעובי המסור
      const a = localToSlab(sp, s, 500, sp.h), b = localToSlab(host, h, 500, 0);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(p.kerf, 3);
    }
  });
  it('בוק־מאץ׳: המקטע השני יושב בלוח המראה, במקום המשלים', () => {
    const p = fromTemplate('straight'); p.pieces[0].w = 4400; p.bookmatch = 'yes';
    const r = assertValid(p), segs = sameSlab(p, r, p.pieces[0].id).sort((x: any, y: any) => x.seg - y.seg);
    expect(segs[1].slab).toBe(segs[0].slab + 1); expect(segs[0].slab % 2).toBe(0);
    // הקצה של מקטע A על הלוח הוא תמונת המראה של תחילת מקטע B
    expect(segs[0].body.x + segs[0].body.w).toBe(p.slabW - segs[1].body.x); expect(segs[0].body.y).toBe(segs[1].body.y);
  });
  it('חיפוי הרגל ממשיך עד הפינה', async () => {
    const { setSplash } = await import('../src/core/model');
    const p = setSplash(fromTemplate('l'), '60'), leg = p.pieces.find((q) => q.name === 'משטח L')!, sp = p.pieces.find((q) => q.kind === 'splash' && q.host === leg.id)!;
    expect(sp.off).toBe(-(620 - p.thickness)); expect(sp.w).toBe(leg.h + 620 - p.thickness);
    assertValid(p);
  });
});

describe('פינה כשהרגל היא זו שכוללת את ריבוע הפינה', () => {
  it('החיפוי של הקיר האחורי ממשיך אחורה עד הפינה', async () => {
    const { setSplash, cornerExt } = await import('../src/core/model');
    const p = emptyProject();
    const leg = piece({ kind: 'counter', name: 'רגל', x: 0, y: 0, w: 620, h: 2400, wall: 'left' });
    const back = piece({ kind: 'counter', name: 'אחורי', x: 620, y: 0, w: 3000, h: 620, wall: 'back' });
    p.pieces.push(leg, back);
    expect(cornerExt(p, back).lead).toBe(620);
    const q = setSplash(p, '60'), sp = q.pieces.find((x) => x.kind === 'splash' && x.host === back.id)!;
    expect(sp.off).toBe(-(620 - p.thickness)); assertValid(q);
  });
});

describe('עוזר מקומי (מצב הדגמה)', () => {
  it('"תוסיף אי 200 על 100 עם מפל בשני הצדדים" מוסיף אי במידות ושני מפלים', async () => {
    const { localAssist } = await import('../src/ai');
    const r = localAssist(fromTemplate('l'), 'תוסיף אי 200 על 100 עם מפל בשני הצדדים');
    const isl = r.project!.pieces.find((q) => q.kind === 'island')!;
    expect([isl.w, isl.h]).toEqual([2000, 1000]);
    expect(r.project!.pieces.filter((q) => q.kind === 'waterfall' && q.host === isl.id)).toHaveLength(2);
  });
  it('"תוסיף אי 2.4 על 1.2 מטר" במטרים', async () => {
    const { localAssist } = await import('../src/ai');
    const isl = localAssist(fromTemplate('straight'), 'תוסיף אי 2.4 על 1.2 מטר').project!.pieces.find((q) => q.kind === 'island')!;
    expect([isl.w, isl.h]).toEqual([2400, 1200]);
  });
});

describe('חיפוי בפינה', () => {
  it('רגל L ארוכה עם חיפוי שממשיך לפינה עדיין נכנסת בלוח (החיפוי מודבק או נחתך בנפרד)', async () => {
    const { setSplash } = await import('../src/core/model');
    const p = emptyProject();
    p.pieces = [piece({ kind: 'counter', name: 'ראשי', x: 0, y: 0, w: 2000, h: 620, wall: 'back' }), piece({ kind: 'counter', name: 'רגל', x: 1380, y: 620, w: 620, h: 3000, wall: 'right' })];
    const q = setSplash(p, '60'), r = nest(q);
    expect(r.unplaced).toHaveLength(0);
    for (const s of r.slabs) for (const pl of s.placements) { expect(pl.block.x + pl.block.w).toBeLessThanOrEqual(s.w); expect(pl.block.y + pl.block.h).toBeLessThanOrEqual(s.h); }
    // כל החיפויים נכנסו לנסטינג
    for (const sp of q.pieces.filter((x) => x.kind === 'splash')) expect(r.slabs.some((s) => s.placements.some((pl) => pl.pieceId === sp.id))).toBe(true);
  });
});

describe('ממצאי הבדיקה', () => {
  it('קנט לא נספר בצלע שיש עליה מפל', async () => {
    const { runningMeters } = await import('../src/core/pricing');
    const p = fromTemplate('island'), isl = p.pieces.find((q) => q.kind === 'island')!;
    const before = runningMeters(p).extras.find((x) => x.id === 'apron')?.qty || 0;
    const q = { ...p, pieces: [...p.pieces, piece({ kind: 'waterfall', name: 'מפל', w: isl.h, h: 888, host: isl.id, side: 'left' }), piece({ kind: 'waterfall', name: 'מפל', w: isl.h, h: 888, host: isl.id, side: 'right' })] };
    const after = runningMeters(q).extras.find((x) => x.id === 'apron')?.qty || 0;
    // שתי הצלעות עם המפל יורדות, ומתווספים 4 פסי עיבוי שסוגרים את קצות המפלים (גובה המטבח פחות הקנט)
    expect(+(before - after).toFixed(2)).toBeCloseTo(2 * isl.h / 1000 - 4 * (p.counterH - p.apronH) / 1000, 2);
  });
  it('פינה מזוהה גם כשהרגל בגובה מלא והמשטח הראשי נצמד לצד שלה', async () => {
    const { corners } = await import('../src/core/model');
    const p = emptyProject();
    p.pieces = [piece({ kind: 'counter', name: 'ראשי', x: 0, y: 0, w: 2380, h: 620, wall: 'back' }), piece({ kind: 'counter', name: 'רגל', x: 2380, y: 0, w: 620, h: 4000, wall: 'right' })];
    expect(corners(p)).toHaveLength(1);
  });
});

describe('סיבוב חלק והוספת משטח צמוד', () => {
  it('סיבוב ב-90° מחליף מידות, צלעות ופתחים ושומר על המרכז', async () => {
    const { rotatePiece } = await import('../src/core/model');
    const pr = emptyProject(), a = piece({ kind: 'counter', name: 'A', x: 0, y: 0, w: 2000, h: 600, wall: 'back', aprons: ['front'] });
    const sp = piece({ kind: 'splash', name: 'S', x: 0, y: 0, w: 2000, h: 600, host: a.id, side: 'back' });
    const p0 = { ...pr, pieces: [a, sp], cutouts: [{ id: 'c', pieceId: a.id, kind: 'sink' as const, x: 300, y: 100, w: 760, h: 400 }] };
    const r = rotatePiece(p0, a.id), b = r.pieces.find((q) => q.id === a.id)!;
    expect([b.w, b.h, b.x + b.w / 2, b.y + b.h / 2]).toEqual([600, 2000, 1000, 300]);
    expect([b.wall, b.aprons]).toEqual(['right', ['left']]);
    expect(r.pieces.find((q) => q.id === sp.id)!.side).toBe('right');
    const c = r.cutouts[0]; expect([c.x, c.y, c.w, c.h]).toEqual([600 - 100 - 400, 300, 400, 760]);
    expect(c.x + c.w <= b.w && c.y + c.h <= b.h).toBe(true);
    const back = rotatePiece(rotatePiece(rotatePiece(r, a.id), a.id), a.id);
    expect(back.pieces.find((q) => q.id === a.id)).toMatchObject({ x: 0, y: 0, w: 2000, h: 600, wall: 'back', aprons: ['front'] });
    expect(back.cutouts[0]).toMatchObject({ x: 300, y: 100, w: 760, h: 400 });
  });
  it('המשך ימינה ורגל L נצמדים בלי חפיפה, והפינה מזוהה', async () => {
    const { attachPiece, corners } = await import('../src/core/model');
    const pr = emptyProject(), a = piece({ kind: 'counter', name: 'A', x: 0, y: 0, w: 2000, h: 620, wall: 'back', aprons: ['front'] });
    const p0 = { ...pr, pieces: [a], cutouts: [] };
    const r1 = attachPiece(p0, a.id, 'right')!, n1 = r1.project.pieces.find((q) => q.id === r1.id)!;
    expect([n1.x, n1.y, n1.w, n1.h]).toEqual([2000, 0, 1000, 620]);
    const r2 = attachPiece(p0, a.id, 'legRight')!, n2 = r2.project.pieces.find((q) => q.id === r2.id)!;
    expect([n2.x, n2.y, n2.w, n2.h, n2.wall]).toEqual([1380, 620, 620, 1000, 'right']);
    expect(corners(r2.project).length).toBe(1);
    assertValid(r2.project);
  });
});

describe('צורה קטומה', () => {
  it('אי 220×92 שנשאר ישר 55 בתחתית ו-31 בצד שמאל, כמו בסקיצה', async () => {
    const { chamferOutline, rotatePiece } = await import('../src/core/model');
    const o = chamferOutline(2200, 920, [{ corner: 'bl', x: 2200 - 550, y: 920 - 310 }]);
    expect(o).toEqual([{ x: 0, y: 0 }, { x: 2200, y: 0 }, { x: 2200, y: 920 }, { x: 1650, y: 920 }, { x: 0, y: 310 }]);
    const pr = emptyProject(), a = { ...piece({ kind: 'island', name: 'אי', x: 0, y: 0, w: 2200, h: 920, aprons: ['back', 'front', 'left', 'right'] }), chamfers: [{ corner: 'bl' as const, x: 1650, y: 610 }], outline: o };
    let r: import('../src/core/model').Project = { ...pr, pieces: [a], cutouts: [] };
    for (let i = 0; i < 4; i++) r = rotatePiece(r, a.id);
    expect(r.pieces[0].chamfers).toEqual(a.chamfers); expect(r.pieces[0].outline).toEqual(o);
    assertValid(r);
  });
});

describe('אישור אחרי מדידה', () => {
  it('שינוי מידה או מיקום חיבור מבטל את האישור; שינוי צבע ארונות לא', async () => {
    const { approvalHash } = await import('../src/core/approval');
    const p = fromTemplate('l-island'), h = approvalHash(p);
    expect(approvalHash(JSON.parse(JSON.stringify(p)))).toBe(h);
    expect(approvalHash({ ...p, cabinetColor: '#000000' })).toBe(h);
    expect(approvalHash({ ...p, pieces: p.pieces.map((q, i) => (i ? q : { ...q, w: q.w + 1 })) })).not.toBe(h);
    expect(approvalHash({ ...p, pieces: p.pieces.map((q, i) => (i ? q : { ...q, jointAt: [1500] })) })).not.toBe(h);
    expect(approvalHash({ ...p, thickness: 20 })).not.toBe(h);
  });
});

describe('חלון בחיפוי', () => {
  it('מחולק לפסים במטר הרץ, נבדק מול פס צר, ונשאר בתוך החלק על הלוח', async () => {
    const { runningMeters } = await import('../src/core/pricing');
    const p = fromTemplate('straight'), host = p.pieces.find((q) => !q.host)!;
    const sp = piece({ kind: 'splash', name: 'חיפוי קיר', x: 0, y: 0, w: 2500, h: 1670, host: host.id, side: 'back', aprons: [] });
    const win = { id: 'w1', pieceId: sp.id, kind: 'window' as const, name: 'חלון', x: 750, y: 670, w: 1000, h: 800 };
    const pr = { ...p, pieces: [...p.pieces, sp], cutouts: [...p.cutouts, win] };
    const rm = runningMeters(pr), mine = rm.rows.filter((r) => r.id.startsWith(sp.id));
    // צדדים 1.5 מ' בגובה 167 (פי 2.5) + מעל החלון 67 (רגיל) + מתחת 20 (שליש)
    expect(mine.reduce((t, r) => t + r.rm, 0)).toBeCloseTo(1.5 * 2.5 + 1 + 1 / 3);
    expect(rm.extras.find((x) => x.id === 'window')?.qty).toBe(1);
    expect(check(pr, nest(pr)).filter((i) => i.cutoutId === 'w1' && i.level === 'error')).toEqual([]);
    const tight = { ...pr, cutouts: pr.cutouts.map((c) => (c.id === 'w1' ? { ...c, y: 1670 - 800 - 30 } : c)) };
    expect(check(tight, nest(tight)).some((i) => i.cutoutId === 'w1' && i.level === 'error')).toBe(true);
    assertValid(pr);
  });
});

describe('סיבוב ידני על הלוח: 0/90/180/270 במקום', () => {
  it('כל רבע סיבוב שומר על מרכז הבלוק, והמיפוי ללוח נשאר בתוך הגוף', () => {
    const p = fromTemplate('straight'), main = p.pieces[0]; main.grainLock = false; main.w = 1300; p.cutouts = []; p.pieces = [main];
    const key = nest(p).slabs[0].placements.find((q) => q.pieceId === main.id && !q.stripOf && !q.extra)!.key;
    const centres: [number, number][] = [], corners: string[] = [];
    let b0: any = null;
    for (let t = 0; t < 4; t++) {
      const cx = 1600, cy = 800;
      const pl0 = nest({ ...p, manual: { [key]: { slab: 0, x: 0, y: 0, turn: t } } }).slabs[0].placements.find((q) => q.key === key)!;
      p.manual = { [key]: { slab: 0, x: Math.round(cx - pl0.block.w / 2), y: Math.round(cy - pl0.block.h / 2), turn: t } };
      const pl = nest(p).slabs[0].placements.find((q) => q.key === key)!;
      b0 ??= pl.block;
      centres.push([pl.block.x + pl.block.w / 2, pl.block.y + pl.block.h / 2]);
      const c = localToSlab(main, pl, 1, 1); // פינה אחורית־שמאלית של המשטח
      expect(c.x).toBeGreaterThanOrEqual(pl.body.x - 1); expect(c.x).toBeLessThanOrEqual(pl.body.x + pl.body.w + 1);
      expect(c.y).toBeGreaterThanOrEqual(pl.body.y - 1); expect(c.y).toBeLessThanOrEqual(pl.body.y + pl.body.h + 1);
      corners.push(`${Math.round((c.x - pl.body.x) / pl.body.w)},${Math.round((c.y - pl.body.y) / pl.body.h)}`);
    }
    for (const [x, y] of centres) { expect(Math.abs(x - 1600)).toBeLessThanOrEqual(1); expect(Math.abs(y - 800)).toBeLessThanOrEqual(1); }
    expect(new Set(corners).size).toBe(4); // הפינה עוברת בין ארבע הפינות של הגוף
  });
});

it('גיד נעול: רק 0° ו-180° (הגיד נשאר לאורך הלוח)', () => {
  const p = fromTemplate('straight'), main = p.pieces[0];
  const key = nest(p).slabs[0].placements.find((q) => q.pieceId === main.id && !q.stripOf && !q.extra)!.key;
  const pl = nest({ ...p, manual: { [key]: { slab: 0, x: 0, y: 0, turn: 2 } } }).slabs[0].placements.find((q) => q.key === key)!;
  expect(pl.rot).toBe(false); expect(pl.pivot).toBeTruthy();
  const c = localToSlab(main, pl, 1, 1); expect(c.x).toBeGreaterThan(pl.body.x + pl.body.w - 5); // הפינה השמאלית עברה לימין
});

it('מטריצת השרטוט היא ההפך של המיפוי ללוח בכל רבע סיבוב', () => {
  const p = fromTemplate('straight'), main = p.pieces[0]; main.grainLock = false; main.w = 1300; p.cutouts = []; p.pieces = [main];
  const key = nest(p).slabs[0].placements.find((q) => q.pieceId === main.id && !q.stripOf)!.key;
  for (let t = 0; t < 4; t++) {
    p.manual = { [key]: { slab: 0, x: 300, y: 100, turn: t } };
    const pl = nest(p).slabs[0].placements.find((q) => q.key === key)!;
    const [a, b, c, d, e, f] = slabToLocalMatrix(main, pl).slice(7, -1).split(',').map(Number);
    for (const [lx, ly] of [[10, 20], [1200, 500], [640, 300]]) { const q = localToSlab(main, pl, lx, ly); expect(a * q.x + c * q.y + e).toBeCloseTo(lx, 6); expect(b * q.x + d * q.y + f).toBeCloseTo(ly, 6); }
  }
});

it('ארבעה סיבובים של חלק בשרטוט מחזירים אותו בדיוק למקום (גם במידות אי־זוגיות)', () => {
  let p = fromTemplate('straight'); const id = p.pieces[0].id; p.pieces[0].w = 2455; p.pieces[0].h = 623; const a = { ...p.pieces[0] };
  const cs: number[][] = [];
  for (let i = 0; i < 4; i++) { p = rotatePiece(p, id); const q = p.pieces.find((x) => x.id === id)!; cs.push([q.x + q.w / 2, q.y + q.h / 2]); }
  const b = p.pieces.find((x) => x.id === id)!;
  expect([b.x, b.y, b.w, b.h]).toEqual([a.x, a.y, a.w, a.h]);
  for (const [x, y] of cs) { expect(Math.abs(x - (a.x + a.w / 2))).toBeLessThanOrEqual(0.5); expect(Math.abs(y - (a.y + a.h / 2))).toBeLessThanOrEqual(0.5); }
});

describe('חלון בחיפוי: פסים סביב החלון, כל פס לפי הגובה שלו', () => {
  it('חיפוי 250×160 עם חלון 100×80: צדדים פי 2.5, מעל ומתחת לפי הגובה', async () => {
    const { runningMeters } = await import('../src/core/pricing');
    const p = fromTemplate('straight'); const host = p.pieces.find((q) => q.kind !== 'splash')!;
    p.pieces = [host, piece({ kind: 'splash', name: 'חיפוי', x: 0, y: 0, w: 2500, h: 1600, host: host.id, side: 'back', aprons: [] })];
    const sp = p.pieces[1]; p.cutouts = [{ id: 'w1', pieceId: sp.id, kind: 'window', x: 750, y: 400, w: 1000, h: 800 } as any];
    const r = runningMeters(p).rows.filter((x) => x.name.startsWith('חיפוי'));
    const get = (k: string) => r.find((x) => x.name.includes(k))!;
    expect(get('צדי').rm).toBeCloseTo(1.5 * 2.5, 6); expect(get('מעל').rm).toBeCloseTo(1, 6); expect(get('מתחת').rm).toBeCloseTo(1, 6);
    expect(r.reduce((s, x) => s + x.rm, 0)).toBeCloseTo(5.75, 6);
  });
  it('חלון נמוך (פס 15 ס"מ מתחתיו) = שליש, ופס עליון 65 = רגיל', async () => {
    const { windowStrips } = await import('../src/core/pricing');
    const st = windowStrips(piece({ kind: 'splash', name: 'x', x: 0, y: 0, w: 2000, h: 1600, aprons: [] }), [{ x: 0, y: 650, w: 900, h: 800 }]);
    expect(st).toEqual([{ kind: 'above', len: 900, wid: 650 }, { kind: 'below', len: 900, wid: 150 }, { kind: 'full', len: 1100, wid: 1600 }]);
  });
});

describe('חיפוי וחלונות', () => {
  it('חלון חדש: 100×100, 15 ס"מ מעל המשטח; בחיפוי נמוך נחתך עד קצה החיפוי ושומר את הגובה האמיתי', () => {
    const tall = setSplash(fromTemplate('straight'), 'ceiling'), sp = tall.pieces.find((q) => q.kind === 'splash')!, c = newWindow(tall, sp)!;
    expect([c.w, c.h, sp.h - c.y - c.h, c.winH]).toEqual([WINDOW_STD.w, WINDOW_STD.h, WINDOW_STD.sill, undefined]);
    const low = setSplash(fromTemplate('straight'), '60'), sl = low.pieces.find((q) => q.kind === 'splash')!, d = newWindow(low, sl)!;
    expect([d.h, d.y, d.winH]).toEqual([450, 0, 1000]);
  });
  it('אפשר להוסיף כמה חלונות, והם לא עולים זה על זה', () => {
    let p = setSplash(fromTemplate('straight'), '60'); const sp = p.pieces.find((q) => q.kind === 'splash')!;
    for (let i = 0; i < 2; i++) p = { ...p, cutouts: [...p.cutouts, newWindow(p, sp)!] };
    const w = p.cutouts.filter((c) => c.kind === 'window').sort((a, b) => a.x - b.x);
    expect(w.length).toBe(2); expect(w[0].x + w[0].w).toBeLessThanOrEqual(w[1].x); expect(w[1].x + w[1].w).toBeLessThanOrEqual(sp.w);
    expect(check(p, nest(p)).filter((i) => i.level === 'error')).toEqual([]);
  });
  it('חיפוי נמתח אוטומטית עד הפינה כשמוסיפים רגל L, והחלון נשאר במקומו על הקיר', () => {
    let p = fromTemplate('straight'); const main = p.pieces[0], sp = p.pieces.find((q) => q.kind === 'splash')!;
    p = { ...p, cutouts: [...p.cutouts, { id: 'w', pieceId: sp.id, kind: 'window', x: 300, y: 0, w: 800, h: 450 } as any] };
    // רגל שממשיכה את המשטח הראשי שמאלה לאורך הקיר השמאלי: הקיר האחורי מתארך עד הפינה
    p = { ...p, pieces: [...p.pieces, piece({ kind: 'counter', name: 'רגל', x: -620, y: 0, w: 620, h: 2000, wall: 'left', aprons: ['right'] })] };
    const q = autoCorners(p), s2 = q.pieces.find((x) => x.id === sp.id)!, w2 = q.cutouts.find((c) => c.id === 'w')!;
    expect(s2.off).toBe(-(620 - p.thickness)); expect(s2.w).toBe(main.w + 620 - p.thickness);
    expect((s2.off || 0) + w2.x).toBe(300); // אותו מקום על הקיר
    expect(autoCorners(q)).toBe(q); // יציב: הפעלה חוזרת לא משנה כלום
  });
});

describe('חיפוי עם חלון = כמה חתיכות עם חיבורים', () => {
  it('חלון באמצע חיפוי גבוה: שני צדדים בגובה מלא, פס מעל ופס מתחת, וארבעה חיבורים בצדי החלון', async () => {
    const { splashParts } = await import('../src/core/model');
    const q = piece({ kind: 'splash', name: 'חיפוי', x: 0, y: 0, w: 3000, h: 1600, aprons: [] });
    const { parts, seams } = splashParts(q, [{ x: 1000, y: 450, w: 1000, h: 1000 }]);
    expect(parts).toEqual([{ x: 0, y: 0, w: 1000, h: 1600, kind: 'full' }, { x: 1000, y: 0, w: 1000, h: 450, kind: 'above' }, { x: 1000, y: 1450, w: 1000, h: 150, kind: 'below' }, { x: 2000, y: 0, w: 1000, h: 1600, kind: 'full' }]);
    expect(seams).toEqual([{ x: 1000, y0: 0, y1: 450 }, { x: 2000, y0: 0, y1: 450 }, { x: 1000, y0: 1450, y1: 1600 }, { x: 2000, y0: 1450, y1: 1600 }]);
    // שטח החתיכות + החלון = שטח החיפוי
    expect(parts.reduce((s, r) => s + r.w * r.h, 0) + 1000 * 1000).toBe(3000 * 1600);
  });
  it('חיפוי נמוך שהחלון מגיע עד הקצה העליון שלו: רק פס מתחת לחלון, שני חיבורים', async () => {
    const { splashParts } = await import('../src/core/model');
    const { parts, seams } = splashParts(piece({ kind: 'splash', name: 'x', x: 0, y: 0, w: 3000, h: 600, aprons: [] }), [{ x: 1000, y: 0, w: 1000, h: 450 }]);
    expect(parts.map((r) => r.kind)).toEqual(['full', 'below', 'full']); expect(seams.length).toBe(2); expect(seams.every((m) => m.y0 === 450 && m.y1 === 600)).toBe(true);
  });
  it('בלי חלון: חתיכה אחת ובלי חיבורים; החיבורים מופיעים בטבלת החיבורים של טופס הייצור', async () => {
    const { splashParts } = await import('../src/core/model'); const { jointRows } = await import('../src/ui/Production');
    expect(splashParts(piece({ kind: 'splash', name: 'x', x: 0, y: 0, w: 3000, h: 600, aprons: [] }), [])).toEqual({ parts: [{ x: 0, y: 0, w: 3000, h: 600, kind: 'full' }], seams: [] });
    let p = setSplash(fromTemplate('straight'), '60'); const sp = p.pieces.find((x) => x.kind === 'splash')!; p = { ...p, cutouts: [...p.cutouts, newWindow(p, sp)!] };
    const rows = jointRows(p, nest(p)).filter((r) => r.type.includes('חיבור בחיפוי')); expect(rows.length).toBe(2); expect(rows[0].len).toBe(150);
  });
});

it('מספור חתיכות החיפוי זהה בכל מקום: מבט חזית, לוח, DXF ורשימת חיתוך', async () => {
  const { splashPieces } = await import('../src/core/model'); const { exportNestDxf } = await import('../src/core/dxf');
  let p = setSplash(fromTemplate('straight'), '60'); const sp = p.pieces.find((x) => x.kind === 'splash')!; for (let i = 0; i < 2; i++) p = { ...p, cutouts: [...p.cutouts, newWindow(p, sp)!] };
  const ps = splashPieces(sp, p.cutouts.filter((c) => c.kind === 'window')); expect(ps.map((r) => r.n)).toEqual([1, 2, 3, 4, 5]);
  for (let i = 1; i < ps.length; i++) expect(ps[i].x).toBeGreaterThanOrEqual(ps[i - 1].x); // משמאל לימין
  const dxf = exportNestDxf(nest(p).slabs, p), tagL = String.fromCharCode(65 + p.pieces.indexOf(sp));
  for (const r of ps) expect(dxf).toContain(`${tagL}${r.n} ${Math.round(r.w)}x${Math.round(r.h)}`);
});

describe('קנט לפי חלק וכיור בנוי', () => {
  it('קנט בגובה שונה באי: שורה נפרדת במטר רץ, והפס בלוח בגובה הנכון', async () => {
    const m = await import('../src/core/model'), { nest } = await import('../src/core/nesting'), { runningMeters } = await import('../src/core/pricing');
    const p = m.fromTemplate('island'), i = p.pieces.find((q) => q.kind === 'island')!; i.apronH = 150;
    expect(m.apronSummary(p).map((a) => a.h)).toEqual([40, 150]);
    const ex = runningMeters(p).extras.filter((x) => x.id.startsWith('apron'));
    expect(ex.map((x) => x.name)).toEqual(['קנט 4 ס"מ', 'קנט 15 ס"מ']);
    const n = nest(p), strips = n.slabs.flatMap((s) => s.placements).filter((pl) => pl.pieceId === i.id).flatMap((pl) => pl.strips || []);
    expect(strips.length).toBeGreaterThan(0);
    for (const st of strips) expect(Math.min(st.rect.w, st.rect.h)).toBe(150);
    expect(n.overlaps.length).toBe(0);
  });
  it('כיור כפול גדול + קטן: מידות התאים, הצד, והטקסט שהלקוח חותם עליו', async () => {
    const m = await import('../src/core/model');
    const c: any = { id: 'c1', pieceId: 'p', kind: 'sink', x: 0, y: 0, w: 800, h: 400, built: true, bowls: 'ls', bigW: 450, bigSide: 'right' };
    expect(m.bowlWidths(c)).toEqual([336, 450]);
    expect(m.bowlSplit(c, null)).toBeCloseTo((336 + 7) / 800, 5);
    expect(m.builtSinkText(c)).toContain('תא גדול 45 ס"מ מימין');
    expect(m.builtSinkText({ ...c, bowls: 'single' })).toContain('יחיד · רוחב 80 ס"מ');
    expect(m.bowlWidths({ ...c, bowls: 'even' })).toEqual([393, 393]);
  });
  it('אישורים קיימים לא מתבטלים: טביעת האצבע משתנה רק כשמשתמשים בשדות החדשים', async () => {
    const m = await import('../src/core/model'), { approvalHash } = await import('../src/core/approval');
    const p = m.fromTemplate('straight'), h0 = approvalHash(p);
    expect(approvalHash(JSON.parse(JSON.stringify(p)))).toBe(h0);
    p.pieces[0].apronH = 60; expect(approvalHash(p)).not.toBe(h0);
  });
  it('הלקוח מאשר קנט וכל כיור בנוי בנפרד', async () => {
    const m = await import('../src/core/model');
    const p = m.fromTemplate('straight'); p.cutouts[0].built = true;
    const it2 = m.confirmItems(p); expect(it2.map((x) => x.title)).toEqual(['קנט (עיבוי)', 'כיור בנוי מהשיש']);
  });
});

describe('שני שלבי אישור', () => {
  it('לפני המדידה: סוג הכיור בלי מידות; אחרי: עם מידות. קנט זהה בשניהם', async () => {
    const m = await import('../src/core/model');
    const p = m.fromTemplate('straight'); Object.assign(p.cutouts[0], { built: true, bowls: 'ls', bigSide: 'right' });
    const pre = m.confirmItems(p, 'pre'), fin = m.confirmItems(p, 'final');
    expect(pre[1].text).toBe('כיור בנוי כפול · תא גדול מימין ותא קטן · המידות ייקבעו במדידה');
    expect(fin[1].text).toMatch(/רוחב כולל/);
    expect(pre[0].text).toBe(fin[0].text);
  });
  it('שינוי בקנט או בסוג הכיור אחרי אישור לפני מדידה מתגלה; שינוי מידה בלבד לא', async () => {
    const m = await import('../src/core/model');
    const p = m.fromTemplate('straight'); p.cutouts[0].built = true;
    const ok = m.confirmItems(p, 'pre').map((x) => x.text);
    p.cutouts[0].w += 40; expect(m.changedSincePre(p, ok)).toEqual([]);
    p.pieces[0].apronH = 150; expect(m.changedSincePre(p, ok)).toEqual(['קנט בגובה 15 ס"מ · ' + p.pieces[0].name]);
    expect(m.changedSincePre(p, null)).toEqual([]);
  });
});
