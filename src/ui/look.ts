// המראה של ההדמיה: איזון תאורת היום, סביבת ההשתקפויות ועיבוד התמונה (הצללת פינות, ניגודיות וחמימות קלה).
// משותף לתצוגה החיה ולצילומים למסמך, כדי שמה שרואים בסטודיו הוא מה שיוצא ב-PDF.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/** כיווני מראה אפשריים. בקוד נשלח רק אחד (LOOK); השאר נשמרים כדי שאפשר יהיה להחליף בשורה אחת אם בעל העסק יבחר אחר. */
const LOOKS = {
  // אור יום טבעי (ברירת המחדל): לבן נקי עם נגיעת חום, שמש מהצד וצללים רכים — כמו צילום מטבח באור בוקר
  daylight: { sun: 2.6, sunColor: 0xfff6ea, hemi: 0.18, env: 0.46, exposure: 1.1, bg: 0xece8e1, sunPos: [-4.4, 5.2, 3.4] as [number, number, number], shadowRadius: 9, sky: 0xf5f8ff, warm: 0xfffcf8, vignette: 0.18, contrast: 1.06, warmth: -0.006 },
  // אולם תצוגה: לבן ניטרלי ובהיר, אור עליון רחב, צללים רכים מאוד — "קטלוג"
  showroom: { sun: 2.0, sunColor: 0xfffaf4, hemi: 0.24, env: 0.5, exposure: 1.14, bg: 0xf1f0ed, sunPos: [-2.4, 7.5, 2.6] as [number, number, number], shadowRadius: 14, sky: 0xffffff, warm: 0xffffff, vignette: 0.12, contrast: 1.05, warmth: -0.01 },
  // אחר צהריים חם: שמש זהובה ונמוכה וצללים ארוכים — אווירה ביתית
  golden: { sun: 3.0, sunColor: 0xffd9a8, hemi: 0.14, env: 0.32, exposure: 1.05, bg: 0xe8dccb, sunPos: [-5.2, 3.6, 2.8] as [number, number, number], shadowRadius: 7, sky: 0xffeedb, warm: 0xfff1e0, vignette: 0.22, contrast: 1.07, warmth: 0.01 },
};
export type LookName = keyof typeof LOOKS;
const LOOK: LookName = 'daylight';
/** תאורת יום של המראה שנבחר. */
export const DAY = LOOKS[LOOK];

/** טון: "ניטרלי" (Khronos PBR Neutral) שומר על הגוון האמיתי של האבן — בלי ההסטה לצהוב/כתום והרוויה של ACES. */
export const TONE = THREE.NeutralToneMapping;
/** חשיפה בתאורת ערב (הטון הניטרלי שומר על חום הנורות, ולכן מעט פחות מבעבר). */
export const EVENING_EXPOSURE = 1.05;

/** החדר שמשתקף באבן ובחזיתות: קירות לבנים, רצפה, חלונות (אור יום), תקרת תאורה ורהיטים כהים.
 *  נבנה פעם אחת לכל תצוגה ועובר סינון PMREM — אין לזה עלות בזמן הסיבוב. */
export function envMap(pm: THREE.PMREMGenerator): THREE.Texture {
  const env = new THREE.Scene(), geo = new THREE.BoxGeometry(), plane = new THREE.PlaneGeometry(), mats: THREE.Material[] = [];
  const mat = (color: number, k = 1) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }); mats.push(m); return m; };
  const boxAt = (m: THREE.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.scale.set(sx, sy, sz); o.rotation.y = ry; env.add(o); return o; };
  const panel = (m: THREE.Material, x: number, y: number, z: number, w: number, h: number, ry: number, rx = 0) => { const o = new THREE.Mesh(plane, m); o.position.set(x, y, z); o.scale.set(w, h, 1); o.rotation.set(rx, ry, 0, 'YXZ'); env.add(o); return o; };
  // המצלמה של ה-PMREM בגובה המשטח בערך: רצפה 0.9 מ' מתחת, תקרה 1.8 מ' מעל
  const room = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(DAY.warm).multiplyScalar(0.62), side: THREE.BackSide })); mats.push(room.material);
  room.scale.set(11, 2.7, 10); room.position.set(0, 0.45, 0); env.add(room);
  panel(mat(0xb8b2a8, 0.55), 0, -0.89, 0, 11, 10, 0, -Math.PI / 2); // רצפה (גוון עץ בהיר, לא דומיננטי)
  panel(mat(DAY.warm, 0.3), 0, 1.79, 0, 11, 10, 0, Math.PI / 2); // תקרה
  // חלון גדול בקיר השמאלי (מאותו צד של השמש) וחלון רחב בקיר האחורי — ההשתקפות הבהירה בחזיתות ובקנטים
  const sky = mat(DAY.sky, 11), frame = mat(0x3a3d42, 0.25);
  panel(sky, -5.45, 0.55, 0.6, 3.6, 1.9, Math.PI / 2);
  for (const z of [-0.6, 0.6, 1.8]) boxAt(frame, -5.4, 0.55, z, 0.05, 1.9, 0.05);
  boxAt(frame, -5.4, 0.55, 0.6, 0.05, 0.05, 3.6);
  panel(mat(DAY.sky, 9), 2.2, 0.75, -4.95, 3.2, 1.5, 0);
  boxAt(frame, 2.2, 0.75, -4.9, 0.05, 1.5, 0.05);
  // גופי תאורה שקועים בתקרה: מעטים וקטנים, כך שהתקרה עצמה עמומה — משטח כהה ומבריק (כיריים, אבן כהה מלוטשת)
  // נשאר כהה ועמוק, ורק נקודות האור והחלונות משתקפים בו, כמו בצילום אמיתי
  const lamp = mat(DAY.warm, 9);
  for (const x of [-2.4, 0, 2.4]) for (const z of [-2.2, 0.4, 2.6]) panel(lamp, x, 1.77, z, 0.55, 0.55, 0, Math.PI / 2);
  // רהיטים כהים יותר בחדר, כדי שההשתקפות לא תהיה "לבן אחיד"
  boxAt(mat(0x6b5a48, 0.5), 4.8, -0.3, 1.5, 1, 1.2, 3.2);
  boxAt(mat(0x2b2a28, 0.4), -2.5, -0.45, -4.6, 3, 0.9, 0.7);
  boxAt(mat(0xd8d2c8, 0.55), 0.5, 0.3, 4.7, 4, 2.4, 0.5);
  const tex = pm.fromScene(env, 0.03, 0.05, 30).texture;
  geo.dispose(); plane.dispose(); mats.forEach((m) => m.dispose());
  return tex;
}

const Grade = {
  uniforms: { tDiffuse: { value: null }, vignette: { value: DAY.vignette }, contrast: { value: DAY.contrast }, warmth: { value: DAY.warmth } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float vignette, contrast, warmth; varying vec2 vUv;
    void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 p = vUv - 0.5; float v = smoothstep(0.85, 0.25, length(p * vec2(1.0, 1.15)));
      c.rgb = (c.rgb - 0.5) * contrast + 0.5; c.rgb *= mix(1.0 - vignette, 1.0, v); c.r += warmth; c.b -= warmth; gl_FragColor = c; }`,
};

/** מוסיף לשרשרת העיבוד הצללת פינות וניגודיות. קוראים אחרי OutputPass (בצבעי התצוגה), כדי לא לשרוף את הלבנים. */
export function addLook(composer: EffectComposer) {
  const grade = new ShaderPass(Grade); composer.addPass(grade);
  return { grade };
}
