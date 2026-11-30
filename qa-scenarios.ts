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
  const iss = check(p, n), rm = runningMeters(p);
  return { imgs, info: `slabs ${n.metrics.slabs} joints ${jointRows(p, n).length} unplaced ${n.unplaced.length} overlaps ${n.overlaps.length} rm ${rm.total.toFixed(2)} issues: ${iss.map((i) => i.level[0] + ':' + i.title).join('; ')}` };
}
