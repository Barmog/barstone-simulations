// בדיקות רגרסיה להדמיה: כל תרחיש נבנה בתלת־ממד בלי דפדפן, ונבדקות תכונות שחייבות להתקיים תמיד
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { SCENARIOS } from './scenarios';
import { nest } from '../src/core/nesting';
import { check } from '../src/core/checks';
import { runningMeters } from '../src/core/pricing';
import { buildKitchen } from '../src/ui/scene';
import { jointRows } from '../src/ui/Production';
import { exportNestDxf, parseDxf } from '../src/core/dxf';
const parseDxfLoops = (d: string) => parseDxf(d).info.loops;

// בלי דפדפן: קנבס דמה לטקסטורות (רצפה, ארונות) — הגיאומטריה היא מה שנבדק כאן
const noop: any = new Proxy(function () {}, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : noop), apply: () => noop, set: () => true });
(globalThis as any).document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => noop, style: {} }) };

describe.each(Object.keys(SCENARIOS))('תרחיש %s', (name) => {
  const p = SCENARIOS[name](), n = nest(p);
  it('כל החלקים משובצים על לוחות, בלי חפיפות', () => { expect(n.unplaced).toEqual([]); expect(n.overlaps).toEqual([]); });
  it('מטר רץ חיובי ובלי שגיאות חוסמות', () => { expect(runningMeters(p).total).toBeGreaterThan(0); expect(check(p, n).filter((i) => i.level === 'error')).toEqual([]); });
  it('ההדמיה נבנית בלי NaN בגיאומטריה ובמיפוי הגיד', () => {
    const b = buildKitchen(p, n, null, 'polished'), H = p.counterH / 1000;
    let meshes = 0;
    b.group.updateMatrixWorld(true);
    b.group.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; meshes++;
      const pos = m.geometry.attributes.position; for (let i = 0; i < pos.count * 3; i++) if (!Number.isFinite(pos.array[i])) throw new Error(`NaN in ${name}`);
      const uv = m.geometry.attributes.uv; if (uv) for (let i = 0; i < uv.count * 2; i++) if (!Number.isFinite(uv.array[i])) throw new Error(`NaN uv in ${name}`); });
    expect(meshes).toBeGreaterThan(10);
    expect(b.radius).toBeGreaterThan(0.5); expect(Number.isFinite(b.center.x + b.center.z)).toBe(true); expect(H).toBeGreaterThan(0.5);
  });
  it('לכל חיבור אופקי יש נקודת תקריב בתוך גבולות המטבח', () => {
    const xs = p.pieces.filter((q) => q.kind !== 'splash' && q.kind !== 'waterfall').flatMap((q) => [q.x, q.x + q.w]), ys = p.pieces.filter((q) => q.kind !== 'splash' && q.kind !== 'waterfall').flatMap((q) => [q.y, q.y + q.h]);
    for (const r of jointRows(p, n)) if (r.focus) { expect(r.focus.x).toBeGreaterThanOrEqual(Math.min(...xs) - 1); expect(r.focus.x).toBeLessThanOrEqual(Math.max(...xs) + 1); expect(r.focus.y).toBeGreaterThanOrEqual(Math.min(...ys) - 1); expect(r.focus.y).toBeLessThanOrEqual(Math.max(...ys) + 1); }
  });
  it('קובץ החיתוך: כל גוף חלק מסומן באות שלו, פתחים וגרונג בשכבות, ואין NaN', () => {
    const d = exportNestDxf(n.slabs, p); expect(d).not.toMatch(/NaN|undefined|Infinity/);
    const bodies = n.slabs.flatMap((s) => s.placements).filter((q) => !q.stripOf && !q.extra).length;
    expect((d.match(/\n(?:[A-Z]\d*) \d+x\d+/g) || []).length).toBeGreaterThanOrEqual(bodies); // חיפוי עם חלון מקבל תווית לכל חתיכה
    if (p.cutouts.some((c) => c.kind !== 'faucet')) expect(d).toContain('CUTOUTS');
    if (p.apronH > p.thickness && p.pieces.some((q) => q.aprons.length)) expect(d).toContain('MITER45');
    expect(parseDxfLoops(d)).toBeGreaterThan(bodies); // נקרא חזרה כ-DXF תקין
  });
});

describe('הצעות חיסכון בלוחות', () => {
  it('כל הצעה באמת מורידה לוח כשמיישמים אותה, והחישוב מהיר', async () => {
    const { slabSavings } = await import('../src/core/savings');
    let found = 0; const t0 = Date.now();
    for (const name of Object.keys(SCENARIOS)) {
      const p = SCENARIOS[name](), n = nest(p);
      for (const s of slabSavings(p, n, 10)) { found++; const q = s.apply(p), r = nest(q); expect(r.metrics.slabs, `${name} · ${s.title}`).toBe(s.slabs); expect(r.metrics.slabs).toBeLessThan(n.metrics.slabs); expect(r.unplaced).toEqual([]); }
    }
    expect(found).toBeGreaterThan(0);
    expect(Date.now() - t0).toBeLessThan(4000);
  });
});

describe('המשכיות גידים: מפל נחתך צמוד לקצה המשטח', () => {
  const inside = (a: any, b: any) => a.x >= b.x - 1 && a.y >= b.y - 1 && a.x + a.w <= b.x + b.w + 1 && a.y + a.h <= b.y + b.h + 1;
  const cross = (a: any, b: any) => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;
  it.each(['island1fall', 'island2falls', 'rotated', 'counterfall', 'islandfrontfall', 'ufalls'])('%s: מפל צמוד יושב בתוך הבלוק של המשטח, לא עולה על הגוף, והגיד מתקפל בדיוק על הצלע', async (name) => {
    const { localToSlab } = await import('../src/core/nesting');
    const p = SCENARIOS[name](), n = nest(p), all = n.slabs.flatMap((s) => s.placements);
    const falls = all.filter((pl) => pl.attached && p.pieces.find((q) => q.id === pl.pieceId)?.kind === 'waterfall');
    for (const f of falls) {
      const host = all.find((x) => x.key === f.attached)!, w = p.pieces.find((q) => q.id === f.pieceId)!, h = p.pieces.find((q) => q.id === w.host)!;
      expect(f.slab).toBe(host.slab); expect(inside(f.body, host.block)).toBe(true); expect(cross(f.body, host.body)).toBe(false);
      for (const st of host.strips) expect(cross(f.body, st.rect)).toBe(false);
      // נקודה על צלע המשטח מול אותה נקודה בראש המפל: מרחק = עובי המסור בלבד
      const e = w.side === 'left' ? [0, 300] : w.side === 'right' ? [h.w, 300] : w.side === 'back' ? [300, 0] : [300, h.h];
      const a = localToSlab(h, host, e[0], e[1]), b = localToSlab(w, f, 300, 0);
      expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(p.kerf, 3);
    }
    if (name === 'island1fall' || name === 'rotated') expect(falls.length).toBe(1);
    if (name === 'counterfall') expect(falls.length).toBe(0); // משטח של 3 מטר + מפל לא נכנסים יחד בלוח: המפל נחתך בנפרד
    if (name === 'island2falls') expect(falls.length).toBe(1); // שניים לא נכנסים בלוח יחד עם האי: אחד צמוד, השני נפרד
    expect(n.unplaced).toEqual([]); expect(n.overlaps).toEqual([]);
  });
  it('"העדף חיסכון" מבטל את ההצמדה', () => {
    const p = { ...SCENARIOS.island1fall(), veinMatch: false }, all = nest(p).slabs.flatMap((s) => s.placements);
    expect(all.some((pl) => pl.attached)).toBe(false);
  });
});
