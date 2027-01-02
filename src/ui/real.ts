// ריאליזם בזמן אמת, משותף לתצוגה החיה ולצילומי המסמך:
// 1. השתקפות אמיתית של המטבח במשטח מלוטש וברצפה (מראה מישורית, נמהלת לפי החספוס ולפי זווית המבט).
// 2. אי־אחידות עדינה בחומרים: ברק שמשתנה מעט, נירוסטה מוברשת. נעלמת כשהיא קטנה מפיקסל, כך שאין ריצוד.
// 3. כשהמצלמה עומדת: צבירת דגימות — קצוות חלקים, צללי שמש שמתרככים עם המרחק, ואור רך מכל כיווני החדר עם הצללים שלו.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import type { Built } from './scene';
import { DAY } from './look';

interface Uni { rMap: { value: THREE.Texture | null }; rMatrix: { value: THREE.Matrix4 }; rY: { value: number }; rOn: { value: number } }
/** חלק אור הסביבה שנשאר "שטוח"; בזמן צבירה רובו מוחלף באור כיפה עם צללים. ערך נפרד לכל תצוגה, כדי שתצוגה חיה לא תשפיע על צילום מסמך. */
const FLAT = 0.3;

/** מראה אופקית בגובה y: מצלמה משוקפת מתחת למשטח, עם מישור חיתוך כדי שרק מה שמעל המשטח ישתקף. */
class Mirror {
  uni: Uni = { rMap: { value: null }, rMatrix: { value: new THREE.Matrix4() }, rY: { value: 0 }, rOn: { value: 0 } };
  private rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 0 });
  private cam = new THREE.PerspectiveCamera();
  size(w: number, h: number) { this.rt.setSize(Math.max(4, Math.round(w)), Math.max(4, Math.round(h))); }
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera) {
    const y = this.uni.rY.value, c = this.cam, eye = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld);
    if (eye.y <= y + 0.01) return false;
    const fwd = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    c.position.set(eye.x, 2 * y - eye.y, eye.z); c.up.set(up.x, -up.y, up.z); c.lookAt(c.position.x + fwd.x, c.position.y - fwd.y, c.position.z + fwd.z);
    c.near = camera.near; c.far = camera.far; c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix); c.projectionMatrix.elements[8] *= -1; c.projectionMatrix.elements[12] *= -1;
    this.uni.rMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // מישור החיתוך הקרוב מוצמד למשטח (Lengyel): כל מה שמתחתיו לא נכנס להשתקפות
    const pl = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(y + 0.0015)).applyMatrix4(c.matrixWorldInverse), k = new THREE.Vector4(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = c.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(k.x) + P[8]) / P[0], (Math.sign(k.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); k.multiplyScalar(2 / k.dot(q));
    P[2] = k.x; P[6] = k.y; P[10] = k.z + 1; P[14] = k.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const bg = scene.background, old = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha();
    scene.background = null; renderer.setRenderTarget(this.rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, c);
    renderer.setRenderTarget(old); renderer.setClearColor(col, al); scene.background = bg; return true;
  }
  on(v: boolean) { this.uni.rOn.value = v ? 1 : 0; this.uni.rMap.value = v ? this.rt.texture : null; }
  dispose() { this.rt.dispose(); }
}

const NOISE = `
  uniform sampler2D rMap; uniform mat4 rMatrix; uniform float rY, rOn, rAmb; uniform vec3 mScale; uniform float mRough, mWave; varying vec3 vRW, vRN;
  float rHash(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
  float rNoise(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(rHash(i), rHash(i + vec3(1,0,0)), f.x), mix(rHash(i + vec3(0,1,0)), rHash(i + vec3(1,1,0)), f.x), f.y), mix(mix(rHash(i + vec3(0,0,1)), rHash(i + vec3(1,0,1)), f.x), mix(rHash(i + vec3(0,1,1)), rHash(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float rFade(vec3 p){ vec3 w = fwidth(p); return 1.0 - smoothstep(0.35, 1.0, max(w.x, max(w.y, w.z))); }
  vec4 rTap(vec2 u, float rough){ vec2 sz = vec2(textureSize(rMap, 0)); float r = rough * rough * sz.y * 0.34, lod = max(0.0, log2(1.0 + r) - 1.0); vec2 o = r * 0.55 / sz;
    if (r < 0.6) return textureLod(rMap, u, 0.0);
    return (textureLod(rMap, u, lod) * 2.0 + textureLod(rMap, u + o * vec2(0.9, 0.4), lod) + textureLod(rMap, u + o * vec2(-0.4, 0.9), lod) + textureLod(rMap, u + o * vec2(-0.9, -0.4), lod) + textureLod(rMap, u + o * vec2(0.4, -0.9), lod)) / 6.0; }
`;
const DUMMY: Uni = { rMap: { value: null }, rMatrix: { value: new THREE.Matrix4() }, rY: { value: -9 }, rOn: { value: 0 } };

/** מוסיף לחומר קיים השתקפות מישורית ואי־אחידות. שאר החומר (צבע, גיד, לכה) לא משתנה. */
function enhance(mat: THREE.MeshStandardMaterial, amb: { value: number }, mirror: Mirror | null, scale: [number, number, number], rough: number, wave: number) {
  const u = { ...(mirror?.uni || DUMMY), mScale: { value: new THREE.Vector3(...scale) }, mRough: { value: rough }, mWave: { value: wave }, rAmb: amb };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW, vRN;').replace('#include <project_vertex>', '#include <project_vertex>\nvRW = (modelMatrix * vec4(transformed, 1.0)).xyz; vRN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${NOISE}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        vec3 mP = vRW * mScale; float mF = rFade(mP); roughnessFactor = clamp(roughnessFactor * (1.0 + mRough * mF * (rNoise(mP) + 0.5 * rNoise(mP * 2.7) - 0.75) * 2.0), 0.03, 1.0);`)
      .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
        #ifdef USE_CLEARCOAT
          if (mWave > 0.0) { vec3 wp = vRW * 9.0; clearcoatNormal = normalize(clearcoatNormal + mWave * (vec3(rNoise(wp), rNoise(wp + 31.7), rNoise(wp + 77.1)) - 0.5)); }
        #endif`)
      .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        #if defined( RE_IndirectDiffuse ) && defined( USE_ENVMAP )
          iblIrradiance *= rAmb;
        #endif
        #if defined( RE_IndirectSpecular ) && defined( USE_ENVMAP )
        if (rOn > 0.5 && vRN.y > 0.9 && abs(vRW.y - rY) < 0.004) {
          vec4 rq = rMatrix * vec4(vRW, 1.0); vec2 ru = rq.xy / rq.w + (normal.xy - nonPerturbedNormal.xy) * 0.06;
          vec4 rb = rTap(ru, material.roughness); radiance = radiance * (1.0 - rb.a) + rb.rgb;
          #ifdef USE_CLEARCOAT
            vec2 rcu = rq.xy / rq.w + (clearcoatNormal.xy - nonPerturbedNormal.xy) * 0.5;
            vec4 rc = rTap(rcu, material.clearcoatRoughness); clearcoatRadiance = clearcoatRadiance * (1.0 - rc.a) + rc.rgb;
          #endif
        }
        #endif`);
  };
  mat.customProgramCacheKey = () => 'bs-real'; mat.needsUpdate = true;
}

/** עוצמת אור הכיפה ביחס לאור הסביבה, כך שמשטח פתוח נשאר באותה בהירות. */
const DOME = 2.2;
const halton = (i: number, b: number) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const COPY = { vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; uniform float k; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb, k); }' };

export class Real {
  private top = new Mirror(); private floor: Mirror | null;
  private acc: THREE.WebGLRenderTarget | null = null; private quad: FullScreenQuad | null = null; private cmat: THREE.ShaderMaterial | null = null; private polished = false;
  n = 0; private amb = { value: 1 }; private dome = new THREE.DirectionalLight(DAY.sky, 0); private base: THREE.WebGLRenderTarget | null = null; private sunAt = new THREE.Vector3(); private sunR = 0;
  /** full: גם השתקפות ברצפה (מחשב ומסמכים). בטלפון — רק השתקפות במשטח. */
  constructor(private renderer: THREE.WebGLRenderer, private scene: THREE.Scene, private camera: THREE.PerspectiveCamera, private sun: THREE.DirectionalLight, full: boolean) {
    this.floor = full ? new Mirror() : null;
    const d = this.dome; d.visible = false; d.castShadow = true; d.shadow.mapSize.set(1024, 1024); d.shadow.bias = -0.0006; d.shadow.normalBias = 0.03; d.shadow.radius = 5; scene.add(d, d.target);
  }

  size(w: number, h: number) { const k = Math.max(0.5, Math.min(1, 1000 / Math.max(w, h))); this.top.size(w * k, h * k); this.floor?.size(w * 0.5, h * 0.5); this.acc?.setSize(w, h); this.base?.setSize(w, h); this.n = 0; }

  /** מחבר את השיפורים לחומרי המטבח. קוראים אחרי שהקבוצה נוספה לסצנה והתאורה נקבעה. */
  attach(b: Built) {
    this.top.uni.rY.value = b.topY; if (this.floor) this.floor.uni.rY.value = 0; this.polished = false;
    const seen = new Set<THREE.Material>();
    b.group.traverse((o) => { const mm = (o as THREE.Mesh).material; for (const m of Array.isArray(mm) ? mm : mm ? [mm] : []) {
      const s = m as THREE.MeshPhysicalMaterial; if (seen.has(m) || !s.isMeshStandardMaterial) continue; seen.add(m);
      if (s.userData.surface === 'stone') { const shiny = s.roughness < 0.45; if (shiny) this.polished = true; enhance(s, this.amb, shiny ? this.top : null, [14, 14, 14], 0.16, s.clearcoat > 0.9 ? 0.004 : 0); }
      else if (s.userData.surface === 'floor') enhance(s, this.amb, this.floor, [3, 3, 3], 0.14, 0);
      else if (s.metalness > 0.7) enhance(s, this.amb, null, [10, 1400, 1400], 0.1, 0);
      else enhance(s, this.amb, null, [6, 6, 6], s.clearcoat > 0 ? 0.1 : 0, s.clearcoat > 0.9 ? 0.012 : 0);
    } });
    const r = b.radius + 1.8, c = this.dome.shadow.camera; c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 0.5; c.far = 22; c.updateProjectionMatrix(); this.dome.target.position.copy(b.center);
    this.n = 0;
  }
  private mirrors(v: boolean) { this.top.on(v && this.polished); this.floor?.on(v); }
  /** ההשתקפויות לזווית הנוכחית. קוראים לפני כל ציור של הסצנה. */
  reflect() {
    this.camera.updateMatrixWorld(); this.mirrors(false);
    const t = this.polished && this.top.render(this.renderer, this.scene, this.camera), f = !!this.floor?.render(this.renderer, this.scene, this.camera);
    this.top.on(t); this.floor?.on(f);
  }
  /** המצלמה זזה: מתחילים את הצבירה מחדש. */
  reset() { if (this.n) { this.amb.value = 1; this.dome.visible = false; this.camera.clearViewOffset(); this.sun.position.copy(this.sunAt); this.sun.shadow.radius = this.sunR; this.renderer.shadowMap.needsUpdate = true; } this.n = 0; }
  /** דגימה אחת נוספת: הזזה של פחות מפיקסל, נקודה אחרת על פני השמש וכיוון אחר של אור החדר. מוצג מעבר רך מהתמונה הרגילה לממוצע. */
  sample(composer: EffectComposer, W: number, H: number, total: number) {
    const i = this.n + 1, sh = this.sun.shadow; if (!this.n) { this.sunAt.copy(this.sun.position); this.sunR = sh.radius; }
    if (!this.acc) { this.acc = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false }); this.cmat = new THREE.ShaderMaterial({ ...COPY, uniforms: { t: { value: null }, k: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, toneMapped: false }); this.quad = new FullScreenQuad(this.cmat); this.base = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false }); }
    const show = (from: THREE.Texture, to: THREE.WebGLRenderTarget | null, k: number) => { const ac = this.renderer.autoClear; this.renderer.autoClear = false; this.cmat!.uniforms.t.value = from; this.cmat!.uniforms.k.value = k; this.renderer.setRenderTarget(to); this.quad!.render(this.renderer); this.renderer.autoClear = ac; };
    const shot = () => { const was = composer.renderToScreen; composer.renderToScreen = false; composer.render(); composer.renderToScreen = was; return composer.readBuffer.texture; };
    if (!this.n) show(shot(), this.base, 1);
    this.camera.setViewOffset(W, H, halton(i, 2) - 0.5, halton(i, 3) - 0.5, W, H);
    const dir = this.sunAt.clone().sub(this.sun.target.position), a = new THREE.Vector3(0, 1, 0).cross(dir).normalize(), c = dir.clone().normalize().cross(a), r = Math.sqrt(halton(i, 5)) * dir.length() * 0.05, th = halton(i, 7) * Math.PI * 2;
    this.sun.position.copy(this.sunAt).addScaledVector(a, r * Math.cos(th)).addScaledVector(c, r * Math.sin(th)); sh.radius = 2.5; this.renderer.shadowMap.needsUpdate = true;
    // אור החדר: כיוון אקראי־אחיד בכיפה (משקל קוסינוס), נוטה מעט לצד שממנו נכנס האור
    const el = Math.acos(Math.sqrt(1 - halton(i, 2) * 0.93)), az = halton(i, 3) * Math.PI * 2, t = this.dome.target.position; this.dome.position.set(t.x + 9 * Math.sin(el) * Math.cos(az), t.y + 9 * Math.cos(el), t.z + 9 * Math.sin(el) * Math.sin(az));
    this.dome.visible = true; this.dome.intensity = this.scene.environmentIntensity * DOME; this.amb.value = FLAT;
    this.reflect(); show(shot(), this.acc, 1 / i);
    const f = Math.min(1, Math.max(0, (i - total * 0.25) / (total * 0.75))); show(this.base!.texture, null, 1); if (f > 0) show(this.acc.texture, null, f * f * (3 - 2 * f));
    this.n = i;
  }
  dispose() { this.top.dispose(); this.floor?.dispose(); this.base?.dispose(); this.dome.dispose(); this.amb.value = 1; this.acc?.dispose(); this.cmat?.dispose(); this.quad?.dispose(); }
}
