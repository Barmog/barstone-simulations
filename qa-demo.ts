// QA: שלוש דוגמאות להמשכיות גידים (לתצוגת תכלית) — הדמיה, תקריבים ונסטינג לכל דגם
import { fromTemplate, piece, setSplash, autoCorners, Project } from './src/core/model';
import { nest } from './src/core/nesting';
import { runningMeters } from './src/core/pricing';
import { renderViews, renderJoints, Focus } from './src/ui/render';
import { slabImages } from './src/ui/drawings';

const D: Record<string, { url: string; finish: any; make: () => Project; focus: (p: Project) => Focus[]; views: any[] }> = {
  // 1. טרוונטין: אי עם מפל — הפסים של האבן מתקפלים מהמשטח אל המפל, ומהמשטח אל הקנט
  travertine: { url: '/slabs/bianco-travertino.jpg', finish: 'matte', views: ['hero', 'left'],
    make: () => { const p = fromTemplate('island'); const i = p.pieces.find((q) => q.kind === 'island')!; i.w = 2000; p.pieces.push(piece({ kind: 'waterfall', name: 'מפל', w: i.h, h: p.counterH - p.thickness, host: i.id, side: 'left' })); p.bookmatch = 'no'; p.props = false; return autoCorners(p); },
    focus: (p) => { const i = p.pieces.find((q) => q.kind === 'island')!; return [{ key: 'fold', x: i.x, y: i.y + i.h * 0.6, dx: 0, dy: 1, ox: -1, oy: 0.8, fall: true }, { key: 'front', x: i.x + i.w * 0.35, y: i.y + i.h, dx: 1, dy: 0, ox: -0.3, oy: 1, fall: true }]; } },
  // 2. טאג' מאהל: משטח + חיפוי 60 + קנט — הגיד ממשיך מהמשטח אל החיפוי ואל הקנט
  taj: { url: '/slabs/taj-mahal.jpg', finish: 'polished', views: ['hero', 'front'],
    make: () => { const p = setSplash(fromTemplate('l'), '60'); p.bookmatch = 'no'; p.props = false; return autoCorners(p); },
    focus: (p) => { const m = p.pieces[0]; return [{ key: 'splash', x: m.x + 1530, y: m.y + 30, dx: 1, dy: 0, ox: 0.05, oy: 1.5, fall: false }, { key: 'apron', x: m.x + 1530, y: m.y + m.h, dx: 1, dy: 0, ox: 0.15, oy: 1, fall: true }]; } },
  // 3. קלקטה (גידים): משטח ארוך מהלוח עם חיבור, בבוק־מאץ' — הגיד נפתח כמו ספר על החיבור
  calacatta: { url: '/slabs/calacatta-alba.jpg', finish: 'polished', views: ['hero', 'top'],
    make: () => { const p = fromTemplate('straight'); p.pieces[0].w = 4400; const sp = p.pieces.find((q) => q.kind === 'splash')!; sp.w = 4400; p.cutouts[2].x = 3300; p.bookmatch = 'yes'; p.props = false; return autoCorners(p); },
    focus: (p) => { const m = p.pieces[0], n = nest(p), at = n.joints.find((j) => j.pieceId === m.id)?.at ?? m.w / 2; return [{ key: 'joint', x: m.x + at, y: m.y + m.h * 0.6, dx: 0, dy: 1, ox: 0, oy: 1, fall: false }, { key: 'jointfront', x: m.x + at, y: m.y + m.h, dx: 1, dy: 0, ox: 0.1, oy: 1, fall: true }]; } },
};
export const NAMES = Object.keys(D);
export async function run(name: string) {
  const d = D[name], p = d.make(), n = nest(p), imgs: Record<string, string> = {};
  Object.assign(imgs, await renderViews(p, n, d.url, d.views, 1500, 950, d.finish));
  const j = await renderJoints(p, n, d.url, d.focus(p), 1400, 900, d.finish); for (const [k, v] of Object.entries(j)) imgs['zoom-' + k] = v;
  (await slabImages(p, n, d.url, 1500)).forEach((v, i) => (imgs['slab' + i] = v));
  const all = n.slabs.flatMap((s) => s.placements);
  return { imgs, info: { slabs: n.metrics.slabs, util: n.metrics.utilization, rm: +runningMeters(p).total.toFixed(2), attached: all.filter((x) => x.attached).map((x) => p.pieces.find((q) => q.id === x.pieceId)?.name), joints: n.joints.length, bookmatch: p.bookmatch, pieces: p.pieces.map((q) => `${q.name} ${q.w}×${q.h}`) } };
}
