// המראה של ההדמיה: איזון תאורת היום ועיבוד התמונה (הצללת פינות, ניגודיות וחמימות קלה).
// משותף לתצוגה החיה ולצילומים למסמך, כדי שמה שרואים בסטודיו הוא מה שיוצא ב-PDF.
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

/** תאורת יום: שמש חמה ונמוכה (צללים ארוכים ורכים) עם מילוי מתון — יותר עומק, פחות "לבן שרוף". */
export const DAY = { sun: 2.9, sunColor: 0xfff0d9, hemi: 0.26, env: 0.46, exposure: 0.98, bg: 0xe9e3d9, sunPos: [-4.4, 5.2, 3.4] as [number, number, number] };

const Grade = {
  uniforms: { tDiffuse: { value: null }, vignette: { value: 0.32 }, contrast: { value: 1.06 }, warmth: { value: 0.012 } },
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
