// סיור מודרך למוכר חדש: משימות קצרות על ההזמנה הפתוחה. כל משימה מסמנת איפה ללחוץ ומתקדמת לבד כשהיא בוצעה.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Project, isVertical } from '../core/model';
import { Step, useStore } from '../store';

interface Ctx { project: Project; step: Step; start: Project; shared: boolean; sel: boolean }
interface Mission { id: string; title: string; text: string; why: string; /** סלקטורים לפי סדר עדיפות, מופרדים ב-|| */ target: string; needStep?: Step; done: (c: Ctx) => boolean }

const flatSize = (p: Project) => p.pieces.filter((q) => !isVertical(q)).map((q) => `${q.w}x${q.h}`).join(',');
const splashH = (p: Project) => p.pieces.filter((q) => q.kind === 'splash').map((q) => `${q.w}x${q.h}`).join(',');
const kantH = (p: Project) => p.pieces.map((q) => q.apronH ?? '').join(',');
const sinkSig = (p: Project) => p.cutouts.filter((x) => x.kind === 'sink').map((x) => `${!!x.built}/${x.bowls || ''}/${x.bigSide || ''}/${x.bigW || ''}`).join(',');
const builtDouble = (p: Project) => p.cutouts.some((x) => x.kind === 'sink' && x.built && x.bowls === 'ls' && x.bigSide);

export const MISSIONS: Mission[] = [
  { id: 'stone', title: 'בוחרים אבן', text: 'לחצו על אחד הדגמים ברשימה. המטבח יתלבש עליו מיד.', why: 'מתחילים מהאבן כי הגיד והלוח קובעים איך המטבח ייחתך.', target: '.stonegrid', needStep: 'stone', done: (c) => c.project.stoneId != null && c.project.stoneId !== c.start.stoneId },
  { id: 'bm', title: 'עונים על בוק־מאץ׳', text: 'שואלים את הלקוח: רוצים שהגיד ימשיך כמו מראה בין שני לוחות? בחרו כן או לא.', why: 'בוק־מאץ׳ יפה יותר, ולפעמים מוסיף לוח. המערכת תגיד לכם אם כן.', target: '[data-tour="bm"]', needStep: 'stone', done: (c) => c.project.bookmatch === 'yes' || c.project.bookmatch === 'no' },
  { id: 'dims', title: 'עוברים למידות', text: 'לחצו על שלב "מידות" בסרגל למעלה.', why: 'הסרגל הוא מפת הדרכים: חמישה שלבים לפי הסדר, ואפשר תמיד לחזור אחורה.', target: '.steps button:nth-child(2)', done: (c) => c.step === 'dims' },
  { id: 'size', title: 'משנים מידה', text: 'לחצו על משטח בשרטוט, ואז גררו ידית לבנה או לחצו על המספר השחור והקלידו מידה בס"מ.', why: 'כל שינוי מעדכן מיד את התלת־ממד, את הלוחות ואת המטר הרץ.', target: '.center .view', needStep: 'dims', done: (c) => flatSize(c.project) !== flatSize(c.start) },
  { id: 'kant', title: 'גובה קנט לחלק אחד', text: 'לחצו על האי בשרטוט. בפאנל, תחת "גובה הקנט בחלק הזה", בחרו גובה בס"מ, למשל 15 לאי. אם השדה לא מופיע, סמנו קודם צד ב"קנט בצדדים".', why: 'הקנט הוא העובי שרואים בשפת המשטח. אפשר אי עם קנט 15 ומשטח עם 4, והגובה נכנס לחישוב הלוחות והמחיר.', target: '[data-tour="kant"] || [data-tour="piece"] || .center .view', needStep: 'dims', done: (c) => kantH(c.project) !== kantH(c.start) && c.project.pieces.some((q) => q.apronH != null) },
  { id: 'sink', title: 'כיור בנוי כפול', text: 'לחצו על הכיור בשרטוט. ב"סוג הכיור" בחרו "בנוי מאבן", ב"קערות" בחרו "כפול גדול + קטן", ואז את הצד של התא הגדול.', why: 'הצד נקבע כשעומדים מול הכיור. שואלים את הלקוח איפה נוח לו לשטוף סירים, כי המפעל חותך בדיוק לפי זה.', target: '[data-tour="sink"] || .center .view', needStep: 'dims', done: (c) => builtDouble(c.project) && sinkSig(c.project) !== sinkSig(c.start) },
  { id: 'design', title: 'מעצבים את החדר', text: 'עברו לשלב "עיצוב" ובחרו צבע ארונות או ריצוף.', why: 'לקוח שרואה את המטבח שלו, עם הארונות שלו, סוגר מהר יותר.', target: '.steps button:nth-child(3)', done: (c) => c.step === 'design' },
  { id: 'splash', title: 'מוסיפים חיפוי קיר', text: 'בפאנל, תחת "חיפוי קיר", בחרו גובה: 60 ס"מ, עד הארונות או עד התקרה.', why: 'החיפוי נחתך צמוד למשטח באותו לוח, ולכן הגיד ממשיך ממנו אל הקיר.', target: '[data-tour="splash"]', needStep: 'design', done: (c) => splashH(c.project) !== splashH(c.start) && c.project.pieces.some((q) => q.kind === 'splash') },
  { id: 'window', title: 'חלון בחיפוי', text: 'חזרו לשלב "מידות". החיפוי פרוס בשרטוט מעל המשטח: לחצו עליו, ואז "+ חלון" בפאנל. את החלון אפשר לגרור.', why: 'חלון רגיל: מטר על מטר, 15 ס"מ מעל המשטח. הארונות העליונים יורדים לבד מעליו.', target: '.center .view', needStep: 'dims', done: (c) => c.project.cutouts.filter((x) => x.kind === 'window').length > c.start.cutouts.filter((x) => x.kind === 'window').length },
  { id: 'check', title: 'בודקים ורואים את הלוחות', text: 'עברו לשלב "בדיקה ונסטינג". קראו את ההתראות, והסתכלו איך החלקים יושבים על הלוח.', why: 'כאן רואים כמה לוחות צריך, ואם אפשר לחסוך לוח. חלק אפשר לגרור או לסובב.', target: '.steps button:nth-child(4)', done: (c) => c.step === 'check' },
  { id: 'summary', title: 'סיכום', text: 'עברו לשלב "סיכום". שם המטר הרץ, התוספות והמסמך ללקוח.', why: 'המטרים מחושבים לבד לפי הכללים של Barstone, כולל חלון, מפל וקנט.', target: '.steps button:nth-child(5)', done: (c) => c.step === 'summary' },
  { id: 'share', title: 'שולחים ללקוח', text: 'לחצו "שליחה ללקוח" למעלה. הלקוח מקבל קישור, רואה את המטבח בתלת־ממד וחותם.', why: 'אחרי החתימה ההזמנה מתעדכנת, והמפעל מקבל את תוכנית החיתוך.', target: '[data-tour="share"]', done: (c) => c.shared },
];

const KEY = 'bs.tour';
export const tourSeen = () => { try { return !!localStorage.getItem(KEY); } catch { return true; } };
const markSeen = () => { try { localStorage.setItem(KEY, '1'); } catch { /* */ } };

export function Tour({ onClose }: { onClose: () => void }) {
  const project = useStore((s) => s.project)!, step = useStore((s) => s.step), sel = useStore((s) => s.sel);
  const start = useRef(project), [i, setI] = useState(0), [shared, setShared] = useState(false), [won, setWon] = useState(false), [pop, setPop] = useState(false), [box, setBox] = useState<DOMRect | null>(null);
  const m = MISSIONS[i], ok = !won && m.done({ project, step, start: start.current, shared, sel: !!sel });

  useEffect(() => { markSeen(); }, []);
  // משימה שבוצעה: וי קופץ, ואחרי רגע עוברים לבאה
  useEffect(() => {
    if (!ok) return; setPop(true);
    const t = setTimeout(() => { setPop(false); start.current = useStore.getState().project!; setShared(false); if (i === MISSIONS.length - 1) setWon(true); else setI(i + 1); }, 950);
    return () => clearTimeout(t);
  }, [ok, i]);
  useEffect(() => { const f = (e: Event) => { if ((e.target as HTMLElement).closest?.('[data-tour="share"]')) setShared(true); }; addEventListener('click', f, true); return () => removeEventListener('click', f, true); }, []);
  // הטבעת סביב היעד עוקבת אחריו גם כשהמסך משתנה
  useLayoutEffect(() => {
    if (won) return setBox(null);
    const tick = () => { const el = m.target.split('||').map((t) => document.querySelector(t.trim())).find(Boolean); setBox(el ? el.getBoundingClientRect() : null); };
    tick(); const t = setInterval(tick, 300); return () => clearInterval(t);
  }, [m.target, won, step]);

  const wrongStep = m.needStep && m.needStep !== step;
  if (won) return <div className="tour-win" role="dialog" aria-label="סיום המדריך">
    <Confetti />
    <div className="tour-card win"><div className="tour-medal">✓</div><h3>סיימתם את המדריך</h3><p>עברתם את כל הדרך: אבן, מידות, קנט, כיור בנוי, עיצוב, חיפוי, חלון, בדיקה ושליחה ללקוח. מכאן זה אותו דבר בכל הזמנה.</p><button className="btn primary" onClick={onClose}>יוצאים לעבוד</button></div>
  </div>;
  return <>
    {box && <div className={`tour-ring ${pop ? 'ok' : ''}`} style={{ left: box.left - 6, top: box.top - 6, width: box.width + 12, height: box.height + 12 }} />}
    <aside className={`tour-card ${pop ? 'ok' : ''}`} role="dialog" aria-label="מדריך">
      <div className="tour-top"><span className="cap">מדריך · משימה {i + 1} מתוך {MISSIONS.length}</span><button className="link" onClick={onClose}>סגירה</button></div>
      <div className="tour-bar">{MISSIONS.map((x, n) => <i key={x.id} className={n < i || (n === i && pop) ? 'on' : n === i ? 'cur' : ''} />)}</div>
      <h3><span className={`tour-check ${pop ? 'on' : ''}`}>{pop ? '✓' : i + 1}</span>{m.title}</h3>
      <p>{wrongStep ? `המשימה הזו נמצאת בשלב אחר. לחצו "קחו אותי לשם".` : m.text}</p>
      <p className="tour-why">{m.why}</p>
      <div className="tour-actions">
        {wrongStep && <button className="btn primary sm" onClick={() => useStore.getState().setStep(m.needStep!)}>קחו אותי לשם</button>}
        {i > 0 && <button className="btn sm" onClick={() => { start.current = useStore.getState().project!; setI(i - 1); }}>הקודמת</button>}
        <button className="btn sm" onClick={() => { start.current = useStore.getState().project!; if (i === MISSIONS.length - 1) setWon(true); else setI(i + 1); }}>דילוג</button>
      </div>
    </aside>
  </>;
}

/** קונפטי קצר בצבעי האבן. נכבה לבד, ולא רץ למי שביקש פחות תנועה. */
function Confetti() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!, g = cv.getContext('2d')!; if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const W = (cv.width = innerWidth), H = (cv.height = innerHeight), cols = ['#C9A46A', '#2E7D4F', '#1B1A18', '#E8D9BE', '#D4488F'];
    const ps = Array.from({ length: 110 }, () => ({ x: W / 2 + (Math.random() - 0.5) * 240, y: H * 0.42, vx: (Math.random() - 0.5) * 13, vy: -Math.random() * 13 - 3, r: 4 + Math.random() * 5, a: Math.random() * 6, c: cols[(Math.random() * cols.length) | 0] }));
    let t = 0, raf = 0;
    const loop = () => { g.clearRect(0, 0, W, H); for (const p of ps) { p.vy += 0.32; p.x += p.vx; p.y += p.vy; p.a += 0.2; g.save(); g.translate(p.x, p.y); g.rotate(p.a); g.fillStyle = p.c; g.globalAlpha = Math.max(0, 1 - t / 150); g.fillRect(-p.r, -p.r / 2, p.r * 2, p.r); g.restore(); } if (++t < 150) raf = requestAnimationFrame(loop); else g.clearRect(0, 0, W, H); };
    loop(); return () => cancelAnimationFrame(raf);
  }, []);
  return <canvas ref={ref} className="tour-confetti" />;
}
