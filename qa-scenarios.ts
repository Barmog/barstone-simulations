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
  const j = await renderJoints(p, n, url, f, 1000, 640); Object.values(j).forEach((v, i) => (imgs['j' + i] = v));
  const iss = check(p, n), rm = runningMeters(p);
  return { imgs, info: `slabs ${n.metrics.slabs} joints ${jointRows(p, n).length} unplaced ${n.unplaced.length} overlaps ${n.overlaps.length} rm ${rm.total.toFixed(2)} issues: ${iss.map((i) => i.level[0] + ':' + i.title).join('; ')}` };
}
