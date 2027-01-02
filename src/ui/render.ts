// רינדור הדמיות למסמך: סצנה מחוץ למסך, כמה זוויות מצלמה, תמונות JPEG ברזולוציה גבוהה.
import { Finish } from '../data/lucente';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { Project } from '../core/model';
import { NestResult } from '../core/nesting';
import { mergeStatic } from './merge';
import { Real } from './real';
import { Built, buildKitchen, disposeGroup } from './scene';
import { loadTex } from './View3D';
import { DAY, EVENING_EXPOSURE, TONE, addLook, envMap } from './look';

/** מספר הדגימות המרבי לכל צילום במסמך. */
const SAMPLES = 32;
export type ViewName = 'hero' | 'left' | 'front' | 'right' | 'top' | 'sink';
const KELVIN: Record<number, number> = { 3000: 0xffb46b, 4000: 0xffdcb4, 6000: 0xdfeaff };

/** נקודת תקריב על חיבור, בקואורדינטות התוכנית (מ"מ): מרכז, כיוון קו החיבור, וכיוון הצופה. */
export interface Focus { key: string; x: number; y: number; dx: number; dy: number; ox: number; oy: number; fall?: boolean }

/** סצנה מחוץ למסך עם תאורה ו-AO: shoot() מצלם את מה שהמצלמה מכוונת אליו. */
async function stage(project: Project, nest: NestResult | null, stoneUrl: string, W: number, H: number, finish: Finish) {
  const canvas = document.createElement('canvas'); canvas.width = W; canvas.height = H;
  let renderer: THREE.WebGLRenderer;
  // כל צילום עובר בשרשרת העיבוד (GTAO), ולכן החלקת הקצוות של הקנבס עצמו לא משנה את התמונה — חוסכים אותה
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: false }); } catch { return null; }
  renderer.setPixelRatio(1); renderer.setSize(W, H, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = TONE; renderer.toneMappingExposure = project.light === 'evening' ? EVENING_EXPOSURE : DAY.exposure; renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(DAY.bg);
  const pm = new THREE.PMREMGenerator(renderer); scene.environment = envMap(pm); scene.environmentIntensity = DAY.env;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8cbb6, DAY.hemi));
  const tex = await loadTex(stoneUrl).catch(() => null);
  const b = buildKitchen(project, nest, tex, finish); scene.add(b.group);
  const sun = new THREE.DirectionalLight(DAY.sunColor, DAY.sun); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02; sun.shadow.radius = DAY.shadowRadius;
  sun.position.set(b.center.x + DAY.sunPos[0], DAY.sunPos[1], b.center.z + DAY.sunPos[2]); sun.target.position.copy(b.center); scene.add(sun, sun.target);
  const r = b.radius + 1.6, sc = sun.shadow.camera; sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 0.5; sc.far = 22; sc.updateProjectionMatrix();
  const color = KELVIN[project.kelvin || 4000];
  for (const pos of b.lamps.slice(0, 8)) { const l = new THREE.PointLight(color, project.light === 'evening' ? 2.6 : 0.5, 4.5, 1.6); l.position.copy(pos); scene.add(l); }
  const cam = new THREE.PerspectiveCamera(34, W / H, 0.02, 80), d = viewDist(b, W / H);
  const composer = new EffectComposer(renderer); composer.setPixelRatio(1); composer.setSize(W, H); composer.addPass(new RenderPass(scene, cam));
  let shown = ''; renderer.shadowMap.autoUpdate = false; mergeStatic(b.group);
  const gtao = new GTAOPass(scene, cam, W, H); gtao.blendIntensity = 0.9; gtao.updateGtaoMaterial({ radius: 0.28, distanceExponent: 1.4, thickness: 1, scale: 1 }); composer.addPass(gtao); composer.addPass(new OutputPass()); addLook(composer);
  const real = new Real(renderer, scene, cam, sun, true); real.size(W, H); real.attach(b); let samples = SAMPLES;
  return {
    b, cam, d,
    // הצל מחושב מחדש רק כשהקירות המוסתרים משתנים בין זווית לזווית
    shoot: () => { hideWalls(b, cam); const v = b.group.children.map((o) => (o.visible ? 1 : 0)).join(''); if (v !== shown) { shown = v; renderer.shadowMap.needsUpdate = true; } real.reset(); real.reflect(); composer.render(); 
      // כמה דגימות לצילום: לפי מהירות המכשיר, כדי שהמסמך לא יתעכב
      const px = new Uint8Array(4), gl = renderer.getContext(), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); sync();
      const t = performance.now();
      if (samples) { real.sample(composer, W, H, samples); sync(); const ms = performance.now() - t; samples = ms > 120 ? 0 : SAMPLES; if (!samples) { real.reset(); real.reflect(); composer.render(); } while (real.n && real.n < samples) { real.sample(composer, W, H, samples); sync(); } }
      return canvas.toDataURL('image/jpeg', 0.9); },
    dispose: () => { composer.dispose(); gtao.dispose(); real.dispose(); disposeGroup(b.group); pm.dispose(); renderer.dispose(); renderer.forceContextLoss(); },
  };
}

export async function renderViews(project: Project, nest: NestResult | null, stoneUrl: string, views: ViewName[], W = 2200, H = 1400, finish: Finish = 'polished'): Promise<Partial<Record<ViewName, string>>> {
  const st = await stage(project, nest, stoneUrl, W, H, finish); if (!st) return {};
  const out: Partial<Record<ViewName, string>> = {};
  for (const v of views) if (aimView(v, st.b, st.cam, st.d)) out[v] = st.shoot();
  st.dispose(); return out;
}

/** תקריב לכל חיבור: המצלמה קרובה, מעל ומחוץ למשטח, מכוונת לקו החיבור. */
export async function renderJoints(project: Project, nest: NestResult | null, stoneUrl: string, focus: Focus[], W = 1200, H = 800, finish: Finish = 'polished'): Promise<Record<string, string>> {
  if (!focus.length) return {};
  const st = await stage(project, nest, stoneUrl, W, H, finish); if (!st) return {};
  const out: Record<string, string> = {};
  // בין צילום לצילום משחררים את הדפדפן, כדי שהתלת־ממד החי וגלילה לא ייתקעו בזמן שהתקריבים מוכנים
  for (const f of focus) { aimJoint(f, project, st.cam); out[f.key] = st.shoot(); await new Promise((r) => setTimeout(r, 30)); }
  st.dispose(); return out;
}

export function aimJoint(f: Focus, project: Project, cam: THREE.PerspectiveCamera) {
  const S = 0.001, top = project.counterH * S, n = Math.hypot(f.ox, f.oy) || 1, ox = f.ox / n, oy = f.oy / n;
  const t = new THREE.Vector3(f.x * S, f.fall ? top - 0.07 : top, f.y * S);
  // קצת הצידה לאורך קו החיבור, כדי לראות גם את הקנט / את המפל מהזווית
  if (f.fall) cam.position.set(t.x + ox * 0.62, t.y + 0.22, t.z + oy * 0.62);
  else cam.position.set(t.x + ox * 0.6 + f.dy * 0.22, t.y + 0.38, t.z + oy * 0.6 - f.dx * 0.22);
  cam.fov = 40; cam.lookAt(t); cam.updateProjectionMatrix();
}

/** מיקום מצלמה לכל זווית. מחזיר false אם אין מה לצלם (תקריב בלי כיור). */
export function aimView(v: ViewName, b: Built, cam: THREE.PerspectiveCamera, d: number): boolean {
  const c = b.center;
    const t = new THREE.Vector3(c.x, 0.85, c.z);
    if (v === 'hero') cam.position.set(c.x - d * 0.42, 0.9 + d * 0.48, c.z + d * 0.78);
    else if (v === 'left') cam.position.set(c.x - d * 0.85, 1.2 + d * 0.32, c.z + d * 0.55);
    else if (v === 'right') cam.position.set(c.x + d * 0.55, 1.1 + d * 0.36, c.z + d * 0.8);
    else if (v === 'front') cam.position.set(c.x, 1.3, c.z + d * 1.02);
    else if (v === 'top') { cam.position.set(c.x, 0.9 + d * 1.2, c.z + 0.02); t.y = 0.9; }
    else { const s = b.sinks[0]; if (!s) return false; const k = s.z > c.z ? -1 : 1; t.set(s.x, s.y - 0.06, s.z); cam.position.set(s.x - 0.35, s.y + 0.85, s.z + 0.95 * k); }
    cam.lookAt(t); cam.updateProjectionMatrix(); return true;
}

/** קיר שעומד בין המצלמה למטבח מוסתר בצילום (כמו בהדמיה מקצועית). */
export function hideWalls(b: Built, cam: THREE.Camera) {
  // מבט מלמעלה: הארונות העליונים והקולט מוסתרים, אחרת הם מכסים את המשטח
  const top = cam.getWorldDirection(new THREE.Vector3()).y < -0.9, wp = new THREE.Vector3();
  for (const o of b.group.children) {
    const n = o.userData.wallN as [number, number] | undefined; if (!n) continue;
    o.getWorldPosition(wp); if (o.userData.upper || o.userData.tall) { const bb = new THREE.Box3().setFromObject(o); bb.getCenter(wp); }
    const behind = (cam.position.x - wp.x) * n[0] + (cam.position.z - wp.z) * n[1] > (o.userData.upper || o.userData.tall ? 0.2 : 0);
    o.visible = !behind && !(top && o.userData.upper);
  }
}

/** מרחק מצלמה סטנדרטי לפי גודל המטבח ויחס התמונה. */
export const viewDist = (b: Built, aspect: number) => Math.max(2.9, b.radius * 2.45) / Math.min(1, aspect / 1.55);
