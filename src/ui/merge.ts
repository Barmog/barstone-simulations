// פחות קריאות ציור: חלקים קבועים של המטבח שיש להם אותו חומר מאוחדים לרשת אחת.
// התמונה זהה (אותה גאומטריה, אותו חומר, אותם צללים) — רק שהמעבד הגרפי מקבל עשרות פקודות במקום מאות.
// קירות וארונות שמוסתרים לפי זווית המצלמה (userData.wallN), חומרים שקופים ורשתות מיוחדות נשארים כמו שהם.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export function mergeStatic(group: THREE.Object3D) {
  const buckets = new Map<string, THREE.Mesh[]>();
  for (const o of group.children) {
    const m = o as THREE.Mesh, mat = m.material as THREE.Material, g = m.geometry;
    if (!m.isMesh || m.type !== 'Mesh' || !m.matrixAutoUpdate || m.children.length || o.userData.wallN || !m.visible || m.renderOrder || Array.isArray(mat) || mat.transparent || m.onBeforeRender !== THREE.Object3D.prototype.onBeforeRender) continue;
    if (Object.keys(g.morphAttributes).length || g.drawRange.start !== 0 || g.drawRange.count !== Infinity) continue;
    m.updateMatrix(); if (m.matrix.determinant() <= 0) continue; // שיקוף הופך את כיוון המשולשים — לא מאחדים
    const attrs = Object.entries(g.attributes).map(([k, a]) => `${k}:${a.itemSize}:${a.normalized}:${(a as THREE.BufferAttribute).array?.constructor.name}`).sort().join(',');
    const key = [mat.uuid, m.castShadow, m.receiveShadow, m.frustumCulled, g.index ? 1 : 0, attrs].join('|');
    let list = buckets.get(key); if (!list) buckets.set(key, (list = [])); list.push(m);
  }
  for (const list of buckets.values()) {
    if (list.length < 2) continue;
    const geos = list.map((m) => m.geometry.clone().applyMatrix4(m.matrix));
    const merged = mergeGeometries(geos, false); geos.forEach((x) => x.dispose());
    if (!merged) continue;
    const a = list[0], one = new THREE.Mesh(merged, a.material);
    one.castShadow = a.castShadow; one.receiveShadow = a.receiveShadow; one.frustumCulled = a.frustumCulled; one.name = 'merged';
    for (const m of list) { group.remove(m); m.geometry.dispose(); }
    group.add(one);
  }
}
