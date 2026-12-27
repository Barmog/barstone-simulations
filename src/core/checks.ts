// הבודק החכם: כללי מקצוע דטרמיניסטיים. כל ממצא מסביר מה הבעיה, ואם אפשר — מציע תיקון בלחיצה.
import { nest as nestOf } from './nesting';
import { slabSavings } from './savings';
import { CUT_HE, Cutout, Piece, Project, cornerExt, corners as cornersOf, setCorner, isVertical, longIsX, pieceLen, pieceWid, piece as mkPiece, SIDE_HE, Side } from './model';
import { CornerVein, NestResult } from './nesting';

export interface Issue {
  id: string;
  level: 'error' | 'warn' | 'tip';
  title: string;
  detail: string;
  pieceId?: string;
  cutoutId?: string;
  fix?: { label: string; apply: (p: Project) => Project };
}

const END = 60;   // מרחק מינימלי של פתח מקצה החלק / מחיבור
const RIM = 50;   // רצועת אבן מינימלית לפני/אחרי פתח (חוזק)
const SINK_HOB = 300;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const patchCut = (id: string, fn: (c: Cutout) => Partial<Cutout>) => (p: Project): Project => ({ ...p, cutouts: p.cutouts.map((c) => (c.id === id ? { ...c, ...fn(c) } : c)) });
const patchPiece = (id: string, fn: (q: Piece) => Partial<Piece>) => (p: Project): Project => ({ ...p, pieces: p.pieces.map((q) => (q.id === id ? { ...q, ...fn(q) } : q)) });

const slabsHe = (n: number) => (n === 1 ? 'לוח אחד' : `${n} לוחות`);
/** גיד רציף בפינת L: האם הגיד ממשיך מהמשטח אל הרגל בפריסה האמיתית, ואם לא — למה ומה אפשר לעשות. */
export function cornerVeinIssue(p: Project, nest: NestResult, c: CornerVein): Issue | null {
  const leg = p.pieces.find((q) => q.id === c.b), main = p.pieces.find((q) => q.id === c.a); if (!leg || !main) return null;
  const id = `corner-vein-${c.leg}${c.leg === c.b ? '' : `-${c.b}`}`, how = c.mode === 'fold' ? `"${leg.name}" נחתך מהלוח המראה (בוק־מאץ׳), בדיוק במקום שמשקף את "${main.name}" סביב קו החיבור — הגיד נפתח כמו ספר על הקו ולא נקטע` : `"${leg.name}" נחתך צמוד ל"${main.name}" באותו לוח, כך שהגיד ממשיך ישר מעבר לחיבור (רק עובי המסור ביניהם; ברגל הגיד רץ לרוחב)`;
  if (c.status === 'on') return { id, level: 'tip', pieceId: leg.id, title: `הגיד ממשיך סביב הפינה · "${leg.name}"`, detail: `${how}.${c.extra ? ` זה מוסיף ${slabsHe(c.extra)}, לפי הבחירה.` : ' בלי לוח נוסף.'}`, fix: c.extra ? { label: 'העדף חיסכון בלוחות', apply: (pr) => ({ ...pr, cornerVein: undefined, manual: undefined }) } : undefined };
  if (c.status === 'costs') return { id, level: 'tip', pieceId: leg.id, title: `גיד רציף בפינה מוסיף ${slabsHe(c.extra || 1)} · "${leg.name}"`, detail: `אפשר: ${how}. אבל זה דורש ${nest.metrics.slabs + (c.extra || 1)} לוחות במקום ${nest.metrics.slabs}, ולכן כרגע נבחר החיסכון.`, fix: { label: `גיד רציף בפינה (+${slabsHe(c.extra || 1)})`, apply: (pr) => ({ ...pr, cornerVein: 'always', manual: undefined }) } };
  if (c.status !== 'impossible') return null;
  const bm = p.bookmatch === 'yes', title = `בפינה של "${leg.name}" הגיד לא ימשיך`;
  if (bm && !c.miter) return { id, level: 'tip', pieceId: leg.id, title, detail: 'בחיבור ישר הרגל הייתה צריכה לשבת על הלוח בניצב למשטח, והיא ארוכה מדי לכך. בחיבור ב־45 מעלות הרגל נחתכת לאורך הלוח המראה, והגיד נפתח כמו ספר סביב הפינה.', fix: { label: 'החלף ל־45 מעלות', apply: (pr) => setCorner(pr, 'miter', leg.id) } };
  if (bm) return { id, level: 'tip', pieceId: leg.id, title, detail: 'אין בלוח המראה מקום פנוי שמשקף את המשטח (למשל כשפינה אחרת כבר משתמשת בו). אפשר לסדר ידנית על הלוחות.' };
  return { id, level: 'tip', pieceId: leg.id, title, detail: c.miter ? 'בחיבור ב־45 מעלות הגיד ממשיך סביב הפינה רק בדגם בוק־מאץ׳: חלק אחד נחתך מהלוח המראה. בלוח רגיל שני החלקים נחתכים משני מקומות שונים בלוח.' : 'כדי שהגיד ימשיך בחיבור ישר, המשטח והרגל צריכים להיחתך מלוח אחד בצורת L, וה-L הזה גדול מהלוח. בדגם בוק־מאץ׳ עם חיבור ב־45 מעלות הגיד נפתח כמו ספר סביב הפינה.' };
}

export function check(p: Project, nest: NestResult): Issue[] {
  const out: Issue[] = [];
  const byId = Object.fromEntries(p.pieces.map((q) => [q.id, q]));
  const flat = p.pieces.filter((q) => !isVertical(q));

  // --- חלקים שלא נכנסים בלוח ---
  for (const u of nest.unplaced) {
    const q = byId[u.pieceId]; if (!q) continue;
    out.push({
      id: `fit-${q.id}`, level: 'error', pieceId: q.id, title: `"${q.name}" לא נכנס בלוח`,
      detail: `החלק \u200E${u.len}×${u.wid}\u200E מ"מ (כולל קנט) גדול מלוח \u200E${p.slabW}×${p.slabH}\u200E. ${q.grainLock ? 'כיוון הגיד נעול, ולכן אי אפשר לסובב אותו.' : ''}`,
      fix: q.grainLock ? { label: 'שחרר את כיוון הגיד', apply: patchPiece(q.id, () => ({ grainLock: false })) } : undefined,
    });
  }

  // --- חפיפה בין חלקים בתוכנית ---
  for (let i = 0; i < flat.length; i++) for (let j = i + 1; j < flat.length; j++) {
    const a = flat[i], b = flat[j];
    const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    if (ox > 2 && oy > 2) out.push({ id: `ov-${a.id}-${b.id}`, level: 'error', pieceId: b.id, title: `"${a.name}" ו"${b.name}" חופפים`, detail: `יש חפיפה של \u200E${Math.round(ox)}×${Math.round(oy)}\u200E מ"מ בתוכנית. גררו אחד מהם או תקנו מידות.` });
  }

  // --- פתחים ---
  for (const c of p.cutouts) {
    const q = byId[c.pieceId]; if (!q) continue;
    const name = c.name || CUT_HE[c.kind], lx = longIsX(q), len = pieceLen(q), wid = pieceWid(q);
    const a0 = lx ? c.x : c.y, aLen = lx ? c.w : c.h, b0 = lx ? c.y : c.x, bLen = lx ? c.h : c.w;
    const setAlong = (v: number) => (lx ? { x: Math.round(v) } : { y: Math.round(v) });
    const setAcross = (v: number) => (lx ? { y: Math.round(v) } : { x: Math.round(v) });
    if (c.kind === 'window') {
      // חלון בחיפוי: צריך פס אבן בכל צד; פס צר נשבר בחיתוך ובהובלה
      const sides = [['משמאל', c.x], ['מימין', q.w - c.x - c.w], ['למעלה', c.y], ['למטה (מעל המשטח)', q.h - c.y - c.h]] as const;
      if (c.w >= q.w - 2 * RIM || c.h >= q.h) { out.push({ id: `win-big-${c.id}`, level: 'error', cutoutId: c.id, pieceId: q.id, title: 'החלון גדול מהחיפוי', detail: `חלון \u200E${c.w}×${c.h}\u200E מ"מ לא נכנס בחיפוי ${q.w}×${q.h}.` }); continue; }
      for (const [where, v] of sides) {
        if (v <= 0) continue; // חלון שמגיע עד הקצה (למשל עד התקרה) — אין פס, וזה בסדר
        if (v < RIM) out.push({ id: `win-${where}-${c.id}`, level: 'error', cutoutId: c.id, pieceId: q.id, title: `פס אבן של ${Math.round(v)} מ"מ ${where} לחלון`, detail: 'פס צר מ-5 ס"מ נשבר בחיתוך ובהובלה. מזיזים את החלון, מגדילים אותו עד הקצה, או מקטינים.' });
        else if (v < 100) out.push({ id: `win-${where}-${c.id}`, level: 'warn', cutoutId: c.id, pieceId: q.id, title: `פס אבן צר ${where} לחלון`, detail: `נשארים ${Math.round(v)} מ"מ. אפשר, אבל עדיף לפחות 10 ס"מ.` });
      }
      // חלון מעל הכיריים: אין מקום לקולט אדים על הקיר (החיפוי צמוד למשטח, ולכן X של החלון ושל הכיריים על אותו ציר)
      const host = q.host ? byId[q.host] : undefined, off = q.off || 0;
      if (host && longIsX(host)) for (const k of p.cutouts.filter((x) => x.pieceId === host.id && x.kind === 'cooktop')) {
        if (off + c.x < k.x + k.w - 50 && off + c.x + c.w > k.x + 50) out.push({ id: `win-hood-${c.id}`, level: 'warn', cutoutId: c.id, pieceId: q.id, title: 'חלון מעל הכיריים', detail: 'הקולט יושב מול החלון. מוודאים עם הלקוח: קולט תקרה / קולט נשלף מהמשטח, או מזיזים את הכיריים.' });
      }
      continue;
    }
    if (c.kind === 'faucet' || c.kind === 'hole') {
      if (b0 < 25 || b0 + bLen > wid - 25 || a0 < 25 || a0 + aLen > len - 25) out.push({ id: `hole-${c.id}`, level: 'warn', cutoutId: c.id, pieceId: q.id, title: `${name} קרוב מדי לקצה`, detail: 'נדרשים לפחות 25 מ"מ אבן סביב קידוח כדי שלא ייסדק.', fix: { label: 'הזז פנימה', apply: patchCut(c.id, () => ({ ...setAlong(clamp(a0, 25, len - aLen - 25)), ...setAcross(clamp(b0, 25, wid - bLen - 25)) })) } });
      continue;
    }
    if (aLen > len - 2 * END || bLen > wid - 2 * 20) { out.push({ id: `big-${c.id}`, level: 'error', cutoutId: c.id, pieceId: q.id, title: `ה${name} גדול מהחלק`, detail: `פתח \u200E${aLen}×${bLen}\u200E מ"מ לא נכנס ב"${q.name}" (${len}×${wid}). צריך משטח עמוק יותר או ${name} קטן יותר.` }); continue; }
    if (a0 < END || a0 + aLen > len - END) out.push({ id: `end-${c.id}`, level: 'warn', cutoutId: c.id, pieceId: q.id, title: `ה${name} קרוב מדי לקצה המשטח`, detail: `נשארים פחות מ-${END / 10} ס"מ אבן בצד — נקודת שבר בהובלה ובהתקנה.`, fix: { label: `הזז ל-${END / 10} ס"מ מהקצה`, apply: patchCut(c.id, () => setAlong(clamp(a0, END, len - aLen - END))) } });
    const front = wid - b0 - bLen;
    if (b0 < RIM || front < RIM) out.push({ id: `rim-${c.id}`, level: 'warn', cutoutId: c.id, pieceId: q.id, title: `רצועת אבן צרה ליד ה${name}`, detail: `נשארים ${Math.round(Math.min(b0, front))} מ"מ בלבד ${b0 < front ? 'מאחורי' : 'לפני'} הפתח. מומלץ לפחות ${RIM} מ"מ, אחרת הרצועה נשברת.`, fix: bLen + 2 * RIM <= wid ? { label: 'מרכז את הפתח', apply: patchCut(c.id, () => setAcross((wid - bLen) / 2)) } : undefined });
    // חיבור שעובר דרך פתח: במרכז הכיור/הכיריים זה החיבור המועדף (הכי קצר); בכל מקום אחר זו טעות
    for (const j of nest.joints.filter((j) => j.pieceId === q.id)) if (j.at > a0 - END && j.at < a0 + aLen + END) {
      const centered = Math.abs(j.at - (a0 + aLen / 2)) < 6, kind = c.kind as 'sink' | 'cooktop';
      if (centered) { out.push({ id: `jc-${c.id}`, level: 'tip', cutoutId: c.id, pieceId: q.id, title: `החיבור במרכז ה${name}`, detail: `נשארים רק ${Math.round((wid - bLen) / 10)} ס"מ של חיבור נראה (לפני ואחרי הפתח) — זו הבחירה המועדפת כשחייבים חיבור.` }); continue; }
      out.push({ id: `joint-${c.id}`, level: 'error', cutoutId: c.id, pieceId: q.id, title: `חיבור עובר בצד ה${name}`, detail: `החלק ארוך מהלוח, והחיבור יוצא ב-${Math.round(j.at / 10)} ס"מ — בתוך אזור הפתח אבל לא במרכזו. עדיף להעביר אותו בדיוק למרכז ה${name}.`, fix: { label: `העבר את החיבור למרכז ה${name}`, apply: patchPiece(q.id, () => ({ joint: kind })) } });
    }
  }

  // --- כיור מול כיריים ---
  for (const s of p.cutouts.filter((c) => c.kind === 'sink')) for (const h of p.cutouts.filter((c) => c.kind === 'cooktop' && c.pieceId === s.pieceId)) {
    const q = byId[s.pieceId]; if (!q) continue;
    const lx = longIsX(q), sa = lx ? s.x : s.y, sl = lx ? s.w : s.h, ha = lx ? h.x : h.y, hl = lx ? h.w : h.h, len = pieceLen(q);
    const gap = ha > sa ? ha - (sa + sl) : sa - (ha + hl);
    if (gap < SINK_HOB) {
      const target = ha > sa ? sa + sl + SINK_HOB : sa - SINK_HOB - hl, ok = target >= END && target + hl <= len - END;
      out.push({ id: `sh-${s.id}-${h.id}`, level: 'warn', cutoutId: h.id, pieceId: q.id, title: 'הכיור והכיריים קרובים מדי', detail: `המרחק ביניהם ${Math.round(gap / 10)} ס"מ. מומלץ לפחות ${SINK_HOB / 10} ס"מ — גם לנוחות עבודה וגם לחוזק הרצועה שביניהם.`, fix: ok ? { label: `הרחק את הכיריים ל-${SINK_HOB / 10} ס"מ`, apply: patchCut(h.id, () => (lx ? { x: Math.round(target) } : { y: Math.round(target) })) } : undefined });
    }
  }

  // --- ברז ---
  for (const s of p.cutouts.filter((c) => c.kind === 'sink')) {
    const q = byId[s.pieceId]; if (!q || !longIsX(q)) continue;
    const has = p.cutouts.some((c) => c.kind === 'faucet' && c.pieceId === q.id);
    if (!has && s.y >= 85) out.push({ id: `fa-${s.id}`, level: 'tip', cutoutId: s.id, pieceId: q.id, title: 'אין חור ברז', detail: 'לכיור אין קידוח לברז. אם הברז יוצא מהמשטח (ולא מהקיר) — כדאי להוסיף.', fix: { label: 'הוסף חור ברז Ø35', apply: (pr) => ({ ...pr, cutouts: [...pr.cutouts, { id: `c${Date.now().toString(36)}`, pieceId: q.id, kind: 'faucet', x: Math.round(s.x + s.w / 2 - 17.5), y: Math.round(s.y / 2 - 17.5), w: 35, h: 35, round: true }] }) } });
    if (!has && s.y < 85) out.push({ id: `fa2-${s.id}`, level: 'tip', cutoutId: s.id, pieceId: q.id, title: 'אין מקום לברז מאחורי הכיור', detail: `מאחורי הכיור נשארים ${Math.round(s.y)} מ"מ. מומלץ ברז קיר, או להזיז את הכיור קדימה.` });
  }

  // --- חיבורים ---
  for (const j of nest.joints) {
    const q = byId[j.pieceId]; if (!q) continue;
    if (out.some((i) => (i.id.startsWith('joint-') || i.id.startsWith('jc-')) && i.pieceId === q.id)) continue;
    const opt = (['sink', 'cooktop'] as const).find((k) => p.cutouts.some((c) => c.pieceId === q.id && c.kind === k));
    out.push({ id: `j-${q.id}-${j.at}`, level: 'tip', pieceId: q.id, title: `חיבור ב"${q.name}"`, detail: `החלק (${pieceLen(q) / 10} ס"מ) ארוך מהלוח, ולכן יש חיבור ב-${Math.round(j.at / 10)} ס"מ. ${opt ? `בדרך כלל עדיף חיבור במרכז ה${CUT_HE[opt]} — שם הוא הכי קצר.` : 'שני המקטעים נחתכים ברצף מאותו לוח.'}`, fix: opt ? { label: `חיבור במרכז ה${CUT_HE[opt]}`, apply: patchPiece(q.id, () => ({ joint: opt })) } : undefined });
  }
  for (const c of cornersOf(p)) out.push({ id: `corner-${c.leg.id}-${(c.a === c.leg ? c.b : c.a).id}`, level: 'tip', pieceId: c.leg.id, title: `חיבור ${c.miter ? 'ב־45 מעלות' : 'ישר'} בפינה · "${c.leg.name}"`, detail: c.miter ? 'החיבור יוצא באלכסון מהפינה הפנימית לחיצונית. נראה יוקרתי, אבל צורך יותר אבן. הגיד ממשיך סביב הפינה כשהרגל נחתכת מהלוח המראה (דגם בוק־מאץ׳).' : 'החיבור ישר לאורך קצה המשטח. חסכוני ופשוט; באבן עם גיד בולט שווה לשקול 45 מעלות.', fix: { label: c.miter ? 'החלף לחיבור ישר' : 'החלף ל־45 מעלות', apply: (pr) => setCorner(pr, c.miter ? 'butt' : 'miter', c.leg.id) } });
  for (const c of nest.corners || []) { const it = cornerVeinIssue(p, nest, c); if (it) out.push(it); }
  if (p.pieces.length && (p.bookmatch || 'unknown') === 'unknown' && (nest.joints.length || nest.slabs.length > 1)) out.push({ id: 'bm', level: 'tip', title: 'לוודא: האם הדגם בוק־מאץ׳?', detail: 'יש חיבורים או יותר מלוח אחד. אם הדגם מגיע בוק־מאץ׳ אפשר להתאים גידים בין הלוחות. מסמנים בשלב "אבן".' });

  // --- הצעות עיצוב ---
  for (const isl of flat.filter((q) => q.kind === 'island')) {
    const falls = p.pieces.filter((w) => w.kind === 'waterfall' && w.host === isl.id);
    if (!falls.length && nest.metrics.utilization < 70) out.push({
      id: `wf-${isl.id}`, level: 'tip', pieceId: isl.id, title: 'מפל לאי — מראה יוקרתי', detail: 'צדי האי יכולים לרדת עד הרצפה מאותו לוח, כך שהגיד "נשפך" מהמשטח למטה ברצף. יש מספיק מקום פנוי בלוחות.',
      fix: { label: 'הוסף מפל בשני הצדדים', apply: (pr) => { const lx = longIsX(isl); const sides: Side[] = lx ? ['left', 'right'] : ['back', 'front']; return { ...pr, pieces: [...pr.pieces.map((q) => (q.id === isl.id ? { ...q, aprons: q.aprons.filter((a) => !sides.includes(a)) } : q)), ...sides.map((s) => mkPiece({ kind: 'waterfall', name: `מפל · ${SIDE_HE[s]}`, w: pieceWid(isl), h: pr.counterH - pr.thickness, host: isl.id, side: s }))] }; } },
    });
    if (pieceWid(isl) > 1250) out.push({ id: `deep-${isl.id}`, level: 'tip', pieceId: isl.id, title: 'אי עמוק מאוד', detail: `עומק ${pieceWid(isl) / 10} ס"מ קשה לניקוי במרכז, ומשאיר שארית קטנה בלוח. 100–120 ס"מ הוא הטווח הנוח.` });
  }
  for (const q of flat.filter((q) => q.kind === 'counter' && q.wall)) {
    if (!p.pieces.some((s) => s.kind === 'splash' && s.host === q.id)) out.push({
      id: `sp-${q.id}`, level: 'tip', pieceId: q.id, title: `חיפוי קיר מעל "${q.name}"`, detail: 'חיפוי מאותה אבן יוצר מראה אחיד וממשיך את הגיד מהמשטח אל הקיר.',
      fix: { label: 'הוסף חיפוי 60 ס"מ', apply: (pr) => ({ ...pr, pieces: [...pr.pieces, mkPiece({ kind: 'splash', name: 'חיפוי קיר', w: sideLenOf(q, q.wall!), h: 600, host: q.id, side: q.wall })] }) },
    });
  }
  if (p.apronH === 0 && p.thickness <= 12 && flat.length) out.push({ id: 'apron', level: 'tip', title: 'משטח 12 מ"מ בלי קנט', detail: 'בלי קנט המשטח נראה דק מאוד וחושף את הארון. קנט 40 מ"מ בגרונג נותן מראה מלא עם גיד רציף.', fix: { label: 'הוסף קנט 40 מ"מ', apply: (pr) => ({ ...pr, apronH: 40 }) } });
  if (flat.some((q) => !q.grainLock) && flat.some((q) => q.grainLock)) out.push({ id: 'grain', level: 'tip', title: 'כיווני גיד מעורבים', detail: 'בחלק מהמשטחים הגיד משוחרר וייתכן שיסתובב ב-90° על הלוח. באבן עם גיד בולט זה ייראה בפינות.', fix: { label: 'נעל גיד בכל החלקים', apply: (pr) => ({ ...pr, pieces: pr.pieces.map((q) => ({ ...q, grainLock: true })) }) } });

  // --- ניצולת ---
  const last = nest.slabs[nest.slabs.length - 1];
  // הצעות קונקרטיות שנבדקו בנסטינג אמיתי; אם אין — טיפ כללי כשהלוח האחרון כמעט ריק
  const saves = last && last.used < 60 ? slabSavings(p, nest) : [];
  for (const s of saves) out.push({ id: s.id, level: 'tip', pieceId: s.pieceId, title: s.title, detail: s.detail, fix: { label: s.label, apply: s.apply } });
  if (!saves.length && nest.slabs.length > 1 && last && last.used < 18) out.push({ id: 'waste', level: 'tip', title: `הלוח האחרון מנוצל רק ב-${last.used}%`, detail: 'קיצור קטן של אחד החלקים, ויתור על קנט בצד נסתר, או שחרור כיוון גיד בחלק קטן — עשויים לחסוך לוח שלם.' });

  // --- המשכיות גידים (ברירת המחדל): איפה היא מושגת, איפה לא, וכמה היא עולה ---
  const all = nest.slabs.flatMap((sl) => sl.placements);
  if (p.veinMatch === false) out.push({ id: 'vein-off', level: 'tip', title: 'המשכיות גידים כבויה (העדפת חיסכון)', detail: 'החיפוי והמפלים נחתכים איפה שיש מקום בלוח, בלי המשך גיד מהמשטח.', fix: { label: 'החזר המשכיות גידים', apply: (pr) => ({ ...pr, veinMatch: undefined, manual: undefined }) } });
  else {
    const plain = nestOf({ ...p, veinMatch: false, bookmatch: p.bookmatch === 'yes' ? 'no' : p.bookmatch, manual: undefined }).metrics.slabs, extra = nest.metrics.slabs - plain;
    if (extra > 0 && !Object.keys(p.manual || {}).length) out.push({ id: 'vein-cost', level: 'tip', title: `התאמת הגידים מוסיפה ${extra === 1 ? 'לוח אחד' : `${extra} לוחות`}`, detail: `${nest.metrics.slabs} לוחות במקום ${plain}, כדי שהגיד ימשיך בין החלקים${p.bookmatch === 'yes' ? " (בוק־מאץ')" : ''}.`, fix: { label: 'העדף חיסכון בלוחות', apply: (pr) => ({ ...pr, veinMatch: false, manual: undefined }) } });
    for (const w of p.pieces.filter((q) => q.kind === 'waterfall' && q.host)) if (!all.some((pl) => pl.pieceId === w.id && pl.attached)) out.push({ id: `vein-fall-${w.id}`, level: 'tip', pieceId: w.id, title: `"${w.name}" נחתך בנפרד, בלי המשך גיד מהמשטח`, detail: 'המשטח והמפל לא נכנסים יחד ברצף בלוח אחד. אפשר לסדר ידנית על הלוח כדי לקרב את הגידים.' });
  }
  if (p.bookmatch !== 'yes') for (const id of new Set(nest.joints.map((j) => j.pieceId))) { const q = byId[id]; if (q && !isVertical(q)) out.push({ id: `vein-joint-${id}`, level: 'tip', pieceId: id, title: `בחיבור של "${q.name}" הגיד לא ימשיך`, detail: "החלק ארוך מהלוח, ולכן שני המקטעים נחתכים משני מקומות. המשך גיד מושלם על החיבור אפשרי רק בדגם בוק־מאץ'." }); }

  // --- חיפוי שלא מגיע לפינה ---
  for (const q of p.pieces.filter((x) => x.kind === 'splash' && x.host)) {
    const host = byId[q.host!]; if (!host?.wall || q.side !== host.wall) continue;
    const { lead, tail } = cornerExt(p, host), a = lead ? lead - p.thickness : 0, b = tail ? tail - p.thickness : 0, o0 = q.off || 0;
    if ((a && o0 > -a + 5) || (b && o0 + q.w < sideLenOf(host, host.wall) + b - 5)) out.push({ id: `corner-${q.id}`, level: 'warn', pieceId: q.id, title: `החיפוי מעל "${host.name}" לא מגיע לפינה`, detail: 'בפינה נשאר קיר בלי חיפוי. ההשלמה ממשיכה את החיפוי עד הקיר הניצב, באותה חתיכה כדי שהגיד יהיה רציף.', fix: { label: 'השלם עד הפינה', apply: patchPiece(q.id, () => ({ off: a ? -a : undefined, w: sideLenOf(host, host.wall!) + a + b })) } });
  }
  // --- סידור ידני על הלוח ---
  if (nest.overlaps.length) out.push({ id: 'manual-overlap', level: 'error', title: 'חלקים חופפים או חורגים בלוח', detail: `${nest.overlaps.length} חלקים שסודרו ידנית עולים על חלק אחר או יוצאים משולי הלוח. הם מסומנים באדום בלוחות.`, fix: { label: 'אפס סידור ידני', apply: (pr) => ({ ...pr, manual: undefined }) } });
  // --- דלפק / אי: מעל 80 ס"מ רוחב בדרך כלל יש ישיבה ---
  for (const q of flat) if (pieceWid(q) > 800 && !q.seat && !q.outline) {
    const side: Side = q.kind === 'island' ? (longIsX(q) ? 'front' : 'right') : q.wall === 'back' ? 'front' : q.wall === 'front' ? 'back' : q.wall === 'left' ? 'right' : q.wall === 'right' ? 'left' : longIsX(q) ? 'front' : 'right';
    out.push({ id: `seat-${q.id}`, level: 'tip', pieceId: q.id, title: `"${q.name}" · רוחב ${Math.round(pieceWid(q) / 10)} ס"מ — דלפק או אי?`, detail: 'מעל 80 ס"מ רוחב זה בדרך כלל דלפק או אי עם ישיבה: בליטה של 30 ס"מ וכיסא לכל 60 ס"מ.', fix: { label: 'הוסף ישיבה', apply: patchPiece(q.id, () => ({ seat: side })) } });
  }
  const rank = { error: 0, warn: 1, tip: 2 };
  return out.sort((a, b) => rank[a.level] - rank[b.level]);
}

const sideLenOf = (q: Piece, s: Side) => (s === 'front' || s === 'back' ? q.w : q.h);
