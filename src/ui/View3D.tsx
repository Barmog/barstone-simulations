// תצוגת התלת־ממד החיה. מתעדכנת מכל שינוי במודל, ומרנדרת רק כשמשהו השתנה.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { useStore } from '../store';
import { Built, buildKitchen, disposeGroup } from './scene';
import { hideWalls } from './render';
import { DAY, EVENING_EXPOSURE, TONE, addLook, envMap } from './look';
import { Icon } from './icons';
import { useMobile, useStone } from './util';
import { stoneFinish } from '../data/lucente';
import { mergeStatic } from './merge';
import { Real } from './real';

/** כמה דגימות נצברות כשהמצלמה עומדת. */
const SAMPLES = 40, FORCE = import.meta.env.DEV && typeof location !== 'undefined' && /[?&]refine\b/.test(location.search); // בפיתוח בלבד: צבירה גם במחשב איטי, לצילומי השוואה
type Cam = 'persp' | 'top' | 'front';
const texCache = new Map<string, Promise<THREE.Texture>>();
export const loadTex = (url: string) => { if (!texCache.has(url)) texCache.set(url, new THREE.TextureLoader().setCrossOrigin('anonymous').loadAsync(url).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; return t; })); return texCache.get(url)!; };

export function View3D({ still, onMax, max, stoneUrl }: { still?: boolean; onMax?: () => void; max?: boolean; stoneUrl?: string }) {
  const project = useStore((s) => s.project)!, nest = useStore((s) => s.nest), own = useStone(), stone = stoneUrl ? { url: stoneUrl } : own;
  const host = useRef<HTMLDivElement>(null), api = useRef<{ rebuild: (b: Built, light: string, kelvin: number) => void; cam: (c: Cam) => void; shot: () => string; focus: () => void; view: () => { pos: THREE.Vector3; target: THREE.Vector3; fov: number }; built?: Built } | null>(null);
  const [cam, setCam] = useState<Cam>('persp'), [err, setErr] = useState('');
  const portal = useStore((s) => s.portal), mobile = useMobile();
  useEffect(() => {
    const el = host.current!; let renderer: THREE.WebGLRenderer;
    // הצללת פינות (GTAO) רק במחשב: בטלפון — בלי, לטובת מהירות. כשיש שרשרת עיבוד, החלקת הקצוות של הקנבס לא משפיעה על התמונה ורק מבזבזת זיכרון.
    const ao = !still && !matchMedia('(max-width: 820px)').matches;
    try { renderer = new THREE.WebGLRenderer({ antialias: !ao, powerPreference: 'high-performance' }); } catch { setErr('הדפדפן לא תומך בתלת־ממד (WebGL).'); return; }
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = TONE; renderer.toneMappingExposure = DAY.exposure; renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    const scene = new THREE.Scene(); scene.background = new THREE.Color(0xece6dc);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = envMap(pm); scene.environmentIntensity = DAY.env;
    const hemi = new THREE.HemisphereLight(0xffffff, 0xd8cbb6, 0.5); scene.add(hemi);
    let points: THREE.PointLight[] = [];
    const KELVIN: Record<number, number> = { 3000: 0xffb46b, 4000: 0xffdcb4, 6000: 0xdfeaff };
    const sun = new THREE.DirectionalLight(DAY.sunColor, DAY.sun); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.02; sun.shadow.radius = DAY.shadowRadius; scene.add(sun, sun.target);
    const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 80);
    renderer.shadowMap.autoUpdate = false; // הצל מחושב מחדש רק כשהמטבח או הקירות המוסתרים משתנים, לא בכל פריים של סיבוב
    // הצללה במגעים ובפינות (GTAO): מתחת לארונות, בין משטח לחיפוי, ליד הכיור.
    const composer = ao ? new EffectComposer(renderer) : null;
    let gtao: GTAOPass | null = null;
    if (composer) { composer.addPass(new RenderPass(scene, camera)); gtao = new GTAOPass(scene, camera, 600, 400); gtao.blendIntensity = 0.85; gtao.updateGtaoMaterial({ radius: 0.28, distanceExponent: 1.4, thickness: 1, scale: 1 }); composer.addPass(gtao); composer.addPass(new OutputPass()); addLook(composer); }
    // השתקפויות אמיתיות תמיד; צבירת דגימות (קצוות וצללים רכים) רק כשהמצלמה עומדת ויש כרטיס מסך שעומד בזה
    const real = new Real(renderer, scene, camera, sun, ao); let refine = ao, still0 = 0, lastS = 0, slowS = 0;
    let shown = '';
    const draw = () => {
      const bl = api.current?.built;
      if (bl) { hideWalls(bl, camera); const v = bl.group.children.map((o) => (o.visible ? 1 : 0)).join(''); if (v !== shown) { shown = v; renderer.shadowMap.needsUpdate = true; } } // קיר (והארונות שעליו) שבין המצלמה למטבח מוסתר
      real.reset(); real.reflect();
      return composer ? composer.render() : renderer.render(scene, camera);
    };
    const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping = true; controls.dampingFactor = 0.09; controls.maxPolarAngle = Math.PI / 2 - 0.03; controls.minDistance = 0.8; controls.maxDistance = 18;
    let dirty = true, raf = 0, group: THREE.Group | null = null, first = true;
    const size = () => { const w = el.clientWidth || 600, h = el.clientHeight || 400; renderer.setSize(w, h, false); renderer.domElement.style.width = '100%'; renderer.domElement.style.height = '100%'; camera.aspect = w / h; camera.updateProjectionMatrix(); composer?.setPixelRatio(renderer.getPixelRatio()); composer?.setSize(w, h); real.reset(); const db = renderer.getDrawingBufferSize(new THREE.Vector2()); real.size(db.x, db.y); dirty = true; };
    const ro = new ResizeObserver(size); ro.observe(el); size();
    controls.addEventListener('change', () => (dirty = true));
    const place = (c: Cam, b: Built) => {
      const d = Math.max(2.9, b.radius * 2.55) / Math.min(1, camera.aspect / 1.55);
      controls.target.copy(b.center).setY(c === 'top' ? 0.9 : 0.85);
      if (c === 'persp') camera.position.set(b.center.x - d * 0.42, 0.9 + d * 0.5, b.center.z + d * 0.78);
      if (c === 'top') camera.position.set(b.center.x, 0.9 + d * 1.15, b.center.z + 0.02);
      if (c === 'front') camera.position.set(b.center.x, 1.25, b.center.z + d * 1.02);
      controls.update(); dirty = true;
    };
    // מכשיר חלש: בזמן סיבוב, כשהפריימים איטיים, מרנדרים זמנית ברזולוציה נמוכה יותר; כשהתנועה נעצרת — פריים מלא וחד כמו תמיד
    const fullPR = renderer.getPixelRatio(); let low = false, prevT = 0, slow = 0, lastMove = 0, moving = false;
    controls.addEventListener('start', () => (moving = true)); controls.addEventListener('end', () => (moving = false));
    const adapt = (t: number) => {
      if (dirty && (moving || t - lastMove < 300)) { if (prevT && t - prevT > 50) slow++; else if (prevT) slow = Math.max(0, slow - 1); prevT = t; lastMove = t; if (!low && slow >= 3) { low = true; renderer.setPixelRatio(fullPR * 0.6); size(); } }
      else { prevT = 0; slow = 0; if (low && !moving && t - lastMove > 250) { low = false; renderer.setPixelRatio(fullPR); size(); } }
    };
    const loop = (t = 0) => { raf = requestAnimationFrame(loop); if (!still) { controls.update(); adapt(t); } if (dirty) { dirty = false; draw(); still0 = t; lastS = 0; if (api.current?.built && !renderer.domElement.dataset.drawn) { renderer.domElement.dataset.drawn = '1'; dispatchEvent(new Event('bs-3d-drawn')); } }
      else if (refine && composer && api.current?.built && !low && !moving && real.n < SAMPLES && t - still0 > 180) {
        // מכשיר שלא עומד בקצב: מפסיקים לצבור, והתמונה הרגילה נשארת
        if (!FORCE && lastS && t - lastS > 140 && ++slowS >= 2) { refine = false; real.reset(); dirty = true; return; }
        lastS = t; const db = renderer.getDrawingBufferSize(new THREE.Vector2()); real.sample(composer, db.x, db.y, SAMPLES); if (real.n >= SAMPLES) renderer.domElement.dataset.still = '1';
      } };
    api.current = {
      rebuild(b, light, kelvin) {
        if (group) { scene.remove(group); disposeGroup(group); }
        mergeStatic(b.group); group = b.group; scene.add(group); api.current!.built = b;
        // תאורת יום / ערב וגוון הנורות (3000K חם · 4000K ניטרלי · 6000K קר)
        const evening = light === 'evening', color = KELVIN[kelvin] || KELVIN[4000];
        points.forEach((l) => scene.remove(l)); points = [];
        for (const pos of b.lamps.slice(0, 8)) { const l = new THREE.PointLight(color, evening ? 2.6 : 0.5, 4.5, 1.6); l.position.copy(pos); scene.add(l); points.push(l); }
        if (evening) { const c = new THREE.PointLight(color, 5, 9, 1.3); c.position.set(b.center.x, 2.35, b.center.z + 0.4); scene.add(c); points.push(c); }
        sun.intensity = evening ? 0.12 : DAY.sun; hemi.intensity = evening ? 0.1 : DAY.hemi; scene.environmentIntensity = evening ? 0.16 : DAY.env; renderer.toneMappingExposure = evening ? EVENING_EXPOSURE : DAY.exposure; sun.color.set(DAY.sunColor);
        (scene.background as THREE.Color).set(evening ? 0x24211e : DAY.bg);
        sun.position.set(b.center.x + DAY.sunPos[0], DAY.sunPos[1], b.center.z + DAY.sunPos[2]); sun.target.position.copy(b.center);
        const r = b.radius + 1.6, sc = sun.shadow.camera; sc.left = -r; sc.right = r; sc.top = r; sc.bottom = -r; sc.near = 0.5; sc.far = 22; sc.updateProjectionMatrix(); real.reset(); real.attach(b);
        if (first) { place('persp', b); first = false; } shown = ''; renderer.shadowMap.needsUpdate = true; dirty = true;
      },
      cam(c) { if (api.current?.built) place(c, api.current.built); },
      focus() { const b = api.current?.built, s = b?.sinks[0]; if (!b || !s) return; const k = s.z > b.center.z ? -1 : 1; controls.target.set(s.x, s.y - 0.08, s.z); camera.position.set(s.x - 0.25, s.y + 0.95, s.z + 0.95 * k); controls.update(); dirty = true; },
      view() { return { pos: camera.position.clone(), target: controls.target.clone(), fov: camera.fov }; },
      shot() {
        const w = el.clientWidth, h = el.clientHeight, W = 3840, Hh = Math.round((W * h) / w), pr = renderer.getPixelRatio();
        renderer.setPixelRatio(1); renderer.setSize(W, Hh, false); composer?.setPixelRatio(1); composer?.setSize(W, Hh); real.reset(); real.size(W, Hh); draw(); if (refine && composer) for (let i = 0; i < SAMPLES; i++) real.sample(composer, W, Hh, SAMPLES);
        const url = renderer.domElement.toDataURL('image/jpeg', 0.94);
        renderer.setPixelRatio(pr); size(); draw(); return url;
      },
    };
    loop();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); controls.dispose(); composer?.dispose(); gtao?.dispose(); real.dispose(); if (group) disposeGroup(group); pm.dispose(); renderer.dispose(); renderer.domElement.remove(); api.current = null; };
  }, []);

  useEffect(() => {
    let live = true;
    const t = setTimeout(() => { loadTex(stone.url).catch(() => null).then((tex) => { if (live && api.current) api.current.rebuild(buildKitchen(project, nest, tex, stoneFinish(project, own)), project.light || 'day', project.kelvin || 4000); }); }, 60);
    return () => { live = false; clearTimeout(t); };
  }, [project, nest, stone.url, own.en]);

  useEffect(() => { if (still) return; const f = () => setTimeout(() => api.current?.focus(), 120); addEventListener('bs-focus-sink', f); return () => removeEventListener('bs-focus-sink', f); }, [still]);
  const save = () => { const url = api.current?.shot(); if (!url) return; const a = document.createElement('a'); a.href = url; a.download = `${project.name || 'barstone'}-4K.jpg`; a.click(); };
  return (
    <div className="view" ref={host} style={{ background: '#ece6dc' }}>
      {!still && <>
        <span className="tag badge">הדמיה חיה · תלת־ממד</span>
        <div className="tools">
          <div className="pill">{(['persp', 'top', 'front'] as Cam[]).map((c) => <button key={c} className={cam === c ? 'on' : ''} onClick={() => { setCam(c); api.current?.cam(c); }}>{c === 'persp' ? 'פרספקטיבה' : c === 'top' ? 'מלמעלה' : 'חזית'}</button>)}</div>
          <div className="pill">{project.cutouts.some((c) => c.kind === 'sink') && <button title="זום לכיור" onClick={() => api.current?.focus()}>כיור</button>}{!mobile && <button title="שמירת תמונה ברזולוציית 4K" onClick={save}><Icon.download />4K</button>}{onMax && <button title={max ? 'חזרה לתצוגה מפוצלת' : 'מסך מלא'} className={max ? 'on' : ''} onClick={onMax}><Icon.max /></button>}</div>
        </div>
      </>}
      {err && <div className="empty" style={{ position: 'absolute', inset: 0, display: 'grid', placeContent: 'center' }}>{err}</div>}
    </div>
  );
}
