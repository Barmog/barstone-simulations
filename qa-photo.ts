// QA: דוגמאות "צילום מקצועי" (path tracing) לתרחיש נבחר
import { SCENARIOS } from './tests/scenarios';
import { nest } from './src/core/nesting';
import { photoRender } from './src/ui/photo';
export async function shoot(name: string, view: any, samples: number, W = 1500, H = 950) {
  const p = SCENARIOS[name](), n = nest(p);
  return photoRender({ project: p, nest: n, stoneUrl: '/slabs/golden-clay.jpg', finish: 'polished', view, W, H, samples });
}
