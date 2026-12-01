// תרחישי בדיקה: כל סוגי המטבחים שההדמיה צריכה לתמוך בהם. משמש את הבדיקות האוטומטיות ואת גיליונות ה-QA.
import { fromTemplate, piece, uid, attachPiece, rotatePiece, reshape, setSplash, autoCorners, newWindow, Project } from '../src/core/model';

const fall = (p: Project, host: string, side: any) => { const h = p.pieces.find((q) => q.id === host)!; p.pieces.push(piece({ kind: 'waterfall', name: 'מפל', w: side === 'left' || side === 'right' ? h.h : h.w, h: p.counterH - p.thickness, host, side })); };
export const SCENARIOS: Record<string, () => Project> = {
  straight: () => fromTemplate('straight'),
  l: () => fromTemplate('l'),
  u: () => fromTemplate('u'),
  island2falls: () => { const p = fromTemplate('l-island'); const i = p.pieces.find((q) => q.kind === 'island')!; fall(p, i.id, 'left'); fall(p, i.id, 'right'); return p; },
  island1fall: () => { const p = fromTemplate('island'); const i = p.pieces.find((q) => q.kind === 'island')!; fall(p, i.id, 'right'); return p; },
  lmiter: () => { const p = fromTemplate('l'); p.pieces[1].corner = 'miter'; return p; },
  chamfer: () => { const p = fromTemplate('island'); const k = p.pieces.findIndex((q) => q.kind === 'island'); p.pieces[k] = reshape({ ...p.pieces[k], chamfers: [{ corner: 'br', x: 500, y: 400 }] }, false); return p; },
  window: () => { let p = fromTemplate('straight'); p = setSplash(p, 'ceiling'); const sp = p.pieces.find((q) => q.kind === 'splash')!; p.cutouts.push({ id: uid('c'), pieceId: sp.id, kind: 'window', name: 'חלון', x: 1000, y: sp.h - 200 - 800, w: 1000, h: 800 } as any); return p; },
  builtsink: () => { const p = fromTemplate('straight'); p.cutouts[0].built = true; return p; },
  noapron: () => { const p = fromTemplate('l-island'); p.apronH = 0; return p; },
  thick: () => { const p = fromTemplate('l'); p.thickness = 20; p.apronH = 60; return p; },
  long: () => { const p = fromTemplate('straight'); p.pieces[0].w = 4563; const sp = p.pieces.find((q) => q.kind === 'splash')!; sp.w = 4563; return p; },
  counterfall: () => { const p = fromTemplate('straight'); fall(p, p.pieces[0].id, 'left'); return p; },
  seat: () => { const p = fromTemplate('island'); const i = p.pieces.find((q) => q.kind === 'island')!; i.seat = 'front'; return p; },
  rotated: () => { let p = fromTemplate('island'); const i = p.pieces.find((q) => q.kind === 'island')!; fall(p, i.id, 'right'); p = rotatePiece(p, i.id); return p; },
  attach: () => { let p = fromTemplate('straight'); const r = attachPiece(p, p.pieces[0].id, 'legRight', 1500)!; return r.project; },
  ufalls: () => { const p = fromTemplate('u'); fall(p, p.pieces[1].id, 'front'); fall(p, p.pieces[2].id, 'front'); return p; },
  // L עם חיפוי 60 בשני הקירות, שני חלונות בקיר האחורי ואחד בקיר הימני (החלון גבוה מהחיפוי)
  windows3: () => { let p = setSplash(fromTemplate('l'), '60'); for (const k of [0, 0, 1]) { const sp = p.pieces.filter((q) => q.kind === 'splash')[k], c = newWindow(p, sp)!; p = { ...p, cutouts: [...p.cutouts, c] }; } return autoCorners(p); },
  islandfrontfall: () => { const p = fromTemplate('island'); const i = p.pieces.find((q) => q.kind === 'island')!; fall(p, i.id, 'front'); return p; },
};
