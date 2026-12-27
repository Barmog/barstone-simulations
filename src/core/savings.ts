// חיסכון בלוחות: מנסים שינויים קטנים בהזמנה, ומציעים רק את אלה שבאמת מורידים לוח שלם (נבדק בנסטינג אמיתי).
import { Project, corners, setCorner, fitKids, isVertical, pieceWid, longIsX } from './model';
import { NestResult, nest } from './nesting';

export interface Saving { id: string; pieceId?: string; title: string; detail: string; label: string; apply: (p: Project) => Project; slabs: number }

const cm = (mm: number) => +(mm / 10).toFixed(1);

export function slabSavings(p: Project, cur: NestResult, max = 3): Saving[] {
  const now = cur.metrics.slabs; if (now < 2 || cur.unplaced.length) return [];
  const out: Saving[] = [];
  /** מחזיר את מספר הלוחות אחרי השינוי, רק אם הוא קטן יותר והכול עדיין משובץ. */
  const better = (q: Project) => { const r = nest(q); return !r.unplaced.length && !r.overlaps.length && r.metrics.slabs < now ? r.metrics.slabs : 0; };
  const push = (s: Omit<Saving, 'slabs' | 'detail'> & { why: string }, slabs: number) => out.push({ id: s.id, pieceId: s.pieceId, title: s.title, label: s.label, apply: s.apply, slabs, detail: `${s.why} חוסך ${now - slabs === 1 ? 'לוח שלם' : `${now - slabs} לוחות`}: ${now} ← ${slabs} לוחות.` });
  const setPiece = (id: string, patch: (q: Project['pieces'][number]) => Project['pieces'][number]) => (pr: Project) => fitKids({ ...pr, manual: undefined, pieces: pr.pieces.map((q) => (q.id === id ? patch(q) : q)) }, id);

  // 1. גיד נעול: שחרור בחלק אחד (מעדיפים חלק קטן / נסתר), ואם לא מספיק — בכולם
  const locked = p.pieces.filter((q) => q.grainLock).sort((a, b) => a.w * a.h - b.w * b.h);
  let one = false;
  for (const q of locked) { const f = setPiece(q.id, (x) => ({ ...x, grainLock: false })), s = better(f(p)); if (s) { push({ id: `save-grain-${q.id}`, pieceId: q.id, title: `שחרור כיוון הגיד ב"${q.name}" חוסך לוח`, why: q.kind === 'waterfall' ? 'המפל יסתובב על הלוח, ולכן הגיד לא ימשיך מהמשטח אל המפל.' : 'החלק יסתובב על הלוח (הגיד שלו יהיה בכיוון אחר).', label: 'שחרר גיד בחלק הזה', apply: f }, s); one = true; break; } }
  if (!one && locked.length > 1) { const f = (pr: Project) => ({ ...pr, manual: undefined, pieces: pr.pieces.map((q) => ({ ...q, grainLock: false })) }), s = better(f(p)); if (s) push({ id: 'save-grain-all', title: 'שחרור כיוון הגיד בכל החלקים חוסך לוח', why: 'החלקים יסתדרו על הלוחות בלי התחשבות בכיוון הגיד — מתאים לדגם בלי גיד בולט.', label: 'שחרר גיד בכולם', apply: f }, s); }

  // 2. חיפוי נמוך בכמה ס"מ
  for (const q of p.pieces.filter((x) => x.kind === 'splash' && x.h >= 400)) for (const d of [10, 20, 30, 50, 80]) {
    const f = setPiece(q.id, (x) => ({ ...x, h: x.h - d })), s = better(f(p));
    if (s) { push({ id: `save-splash-${q.id}`, pieceId: q.id, title: `"${q.name}" נמוך ב-${cm(d)} ס"מ חוסך לוח`, why: `גובה ${cm(q.h - d)} במקום ${cm(q.h)} ס"מ.`, label: `קצר ל-${cm(q.h - d)} ס"מ`, apply: f }, s); break; }
  }

  // 3. משטח / אי צר בכמה ס"מ (לא מתחת ל-60 במשטח ו-80 באי)
  for (const q of p.pieces.filter((x) => !isVertical(x) && !x.outline)) for (const d of [10, 20, 30, 50]) {
    const wid = pieceWid(q), min = q.kind === 'island' ? 800 : 600; if (wid - d < min) break;
    const f = setPiece(q.id, (x) => (longIsX(x) ? { ...x, h: x.h - d } : { ...x, w: x.w - d })), s = better(f(p));
    if (s) { push({ id: `save-wid-${q.id}`, pieceId: q.id, title: `"${q.name}" צר ב-${cm(d)} ס"מ חוסך לוח`, why: `עומק ${cm(wid - d)} במקום ${cm(wid)} ס"מ.`, label: `הצר ל-${cm(wid - d)} ס"מ`, apply: f }, s); break; }
  }

  // 4. פינה ב־45 מעלות → חיבור ישר (45 מאריך את החלק בעומק המשטח)
  for (const c of corners(p).filter((x) => x.miter)) { const f = (pr: Project) => setCorner(pr, 'butt', c.leg.id), s = better(f(p)); if (s) push({ id: `save-corner-${c.leg.id}`, pieceId: c.leg.id, title: `חיבור פינה ישר ב"${c.leg.name}" חוסך לוח`, why: 'בחיבור ב־45 מעלות החלק ארוך יותר.', label: 'החלף לחיבור ישר', apply: f }, s); }

  // 5. בוק־מאץ' דורש זוגות לוחות
  if (p.bookmatch === 'yes') { const f = (pr: Project) => ({ ...pr, manual: undefined, bookmatch: 'no' as const }), s = better(f(p)); if (s) push({ id: 'save-book', title: "בלי בוק־מאץ' חוסכים לוח", why: "בוק־מאץ' מחייב זוגות לוחות.", label: "בטל בוק־מאץ'", apply: f }, s); }

  return out.sort((a, b) => a.slabs - b.slabs).slice(0, max);
}
