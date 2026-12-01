// QA חזותי (לא נכנס לבנייה): נטען רק מהדפדפן בזמן בדיקה, ומרנדר כל תרחיש מכל הזוויות
import { SCENARIOS as S } from './tests/scenarios';
import { nest } from './src/core/nesting';
import { check } from './src/core/checks';
import { runningMeters } from './src/core/pricing';
import { renderViews, renderJoints } from './src/ui/render';
import { jointRows } from './src/ui/Production';
export const NAMES = Object.keys(S);
export async function run(name: string) {
  const p = S[name](), n = nest(p), url = '/slabs/golden-clay.jpg';
  const imgs: Record<string, string> = { ...(await renderViews(p, n, url, ['hero', 'left', 'right', 'top'], 1000, 640)) } as any;
  const f = jointRows(p, n).flatMap((r) => (r.focus ? [r.focus] : [])).slice(0, 4);
  if (name === 'island2falls') { const i = p.pieces.find((q) => q.kind === 'island')!; f.length = 0; f.push({ key: 'fc', x: i.x, y: i.y + i.h, dx: 1, dy: 0, ox: -0.8, oy: 1, fall: true }, { key: 'fw', x: i.x + 300, y: i.y + i.h, dx: 1, dy: 0, ox: -1.2, oy: 3.2, fall: true }); }
  if (name.startsWith('chamfer')) { const i = p.pieces.find((q) => q.kind === 'island')!; f.push({ key: 'ch', x: i.x + i.w - 250, y: i.y + i.h - 200, dx: 1, dy: 0, ox: 0.7, oy: 1, fall: true }, { key: 'ch2', x: i.x + i.w, y: i.y + i.h - 400, dx: 1, dy: 0, ox: 0.5, oy: 0.35, fall: true }); }
  const j = await renderJoints(p, n, url, f, 1000, 640); Object.values(j).forEach((v, i) => (imgs['j' + i] = v));
  if (name === 'windows3') { imgs.elev = await elevPng(p, n, url); const { slabImages } = await import('./src/ui/drawings'); (await slabImages(p, n, url)).forEach((v: string, i: number) => (imgs['slab' + i] = v)); /* slabPngs */
    const sp = p.pieces.filter((q) => q.kind === 'splash'), h0 = p.pieces[0], h1 = p.pieces[1]; f.length = 0;
    f.push({ key: 'w1', x: h0.x + 1500, y: h0.y + 60, dx: 1, dy: 0, ox: 0.15, oy: 2.6, fall: false } as any, { key: 'w2', x: h1.x + h1.w - 60, y: h1.y + 900, dx: 0, dy: 1, ox: -2.6, oy: 0.2, fall: false } as any); void sp; }
  const iss = check(p, n), rm = runningMeters(p);
  return { imgs, info: `slabs ${n.metrics.slabs} joints ${jointRows(p, n).length} unplaced ${n.unplaced.length} overlaps ${n.overlaps.length} rm ${rm.total.toFixed(2)} issues: ${iss.map((i) => i.level[0] + ':' + i.title).join('; ')}` };
}

// מבט החזית על החיפוי, כתמונה (מרנדרים את רכיב ה-React ל-SVG ומציירים לקנבס)
async function elevPng(p: any, n: any, url: string): Promise<string> {
  const React = await import('react'), { createRoot } = await import('react-dom/client'), { WallElev } = await import('./src/ui/WallElev');
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:0;top:0;width:1400px;background:#fff;z-index:99999;padding:12px;direction:rtl'; host.id = 'elev-host'; document.body.appendChild(host);
  createRoot(host).render(React.createElement(WallElev, { project: p, nest: n, stoneUrl: url })); await new Promise((r) => setTimeout(r, 1500));
  return 'data:image/jpeg;base64,';
}
