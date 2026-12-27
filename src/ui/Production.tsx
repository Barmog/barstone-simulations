// טופס ייצור: מה שהמפעל צריך אחרי שההדמיה אושרה במדידה — רשימת חיתוך, חיבורים, ומיקום כל חלק על הלוח.
import { useEffect, useState } from 'react';
import { apronOf, CUT_HE, Piece, Project, SIDE_HE, Side, corners, hostEdge, isVertical, letter, longIsX, pieceLen, splashParts, splashPieces } from '../core/model';
import type { Focus } from './render';
import type { Finish } from '../data/lucente';
import { NestResult, isBody, plTurn } from '../core/nesting';
import { Issue } from '../core/checks';
import { Approval } from '../data/repo';
import { cm } from './util';

const mm = (v: number) => String(Math.round(v));
const tag = (project: Project, id: string) => letter(project.pieces.findIndex((q) => q.id === id));
const when = (s: string) => new Date(s).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' });

/** כל החיבורים בהזמנה: בתוך משטח, בפינה, ומפלים. */
/** מאיפה מסתכלים על החלק: מהצד הרחוק מהקיר (אי — מהחזית). */
const OUT: Record<Side, [number, number]> = { back: [0, 1], front: [0, -1], left: [1, 0], right: [-1, 0] };
/** נקודת המבט לתקריב: על קו החיבור, קרוב לקצה הגלוי (מול המצלמה). */
function seamFocus(key: string, a: [number, number], b: [number, number], out: [number, number]): Focus {
  const [far, near] = (a[0] - b[0]) * out[0] + (a[1] - b[1]) * out[1] > 0 ? [b, a] : [a, b], L = Math.hypot(near[0] - far[0], near[1] - far[1]) || 1;
  const k = Math.max(0.5, 1 - 150 / L); // כ-15 ס"מ מהקצה הקדמי
  return { key, x: far[0] + (near[0] - far[0]) * k, y: far[1] + (near[1] - far[1]) * k, dx: (near[0] - far[0]) / L, dy: (near[1] - far[1]) / L, ox: out[0], oy: out[1] };
}

export function jointRows(project: Project, nest: NestResult | null) {
  const rows: { key: string; where: string; type: string; at: string; len: number; note: string; focus?: Focus }[] = [];
  const outOf = (p: Piece): [number, number] => (p.wall ? OUT[p.wall] : [0, 1]);
  // בפינה: מסתכלים מהכיוון שבו קו החיבור יוצא אל הקצה הגלוי (של המשטח או של הרגל)
  const along = (d: [number, number], a: [number, number], b: [number, number]) => (Math.abs(d[0] * a[0] + d[1] * a[1]) >= Math.abs(d[0] * b[0] + d[1] * b[1]) ? a : b);
  for (const j of nest?.joints || []) {
    const p = project.pieces.find((q) => q.id === j.pieceId); if (!p) continue;
    const lx = longIsX(p), wid = lx ? p.h : p.w;
    const through = project.cutouts.find((c) => c.pieceId === p.id && c.kind !== 'faucet' && (lx ? j.at > c.x && j.at < c.x + c.w : j.at > c.y && j.at < c.y + c.h));
    rows.push({ key: `j-${p.id}-${j.at}`, where: `${tag(project, p.id)} · ${p.name}`, type: 'חיבור ישר', at: `${mm(j.at)} מ"מ מ${isVertical(p) ? 'תחילת החלק' : lx ? 'הקצה השמאלי' : 'הקצה האחורי'} (נשאר ${mm(pieceLen(p) - j.at)})`, len: wid,
      note: through ? `עובר במרכז ${CUT_HE[through.kind]}: אורך הדבקה קצר` : '',
      focus: isVertical(p) ? undefined : seamFocus(`j-${p.id}-${j.at}`, lx ? [p.x + j.at, p.y] : [p.x, p.y + j.at], lx ? [p.x + j.at, p.y + p.h] : [p.x + p.w, p.y + j.at], outOf(p)) });
  }
  for (const c of corners(project)) rows.push({ key: `c-${c.a.id}-${c.b.id}`, where: `${tag(project, c.a.id)} ↔ ${tag(project, c.b.id)} · ${c.a.name} / ${c.b.name}`, type: c.miter ? 'פינה · חיבור ב־45 מעלות' : 'פינה · חיבור ישר', at: 'בפינה', len: Math.hypot(c.x2 - c.x1, c.y2 - c.y1), note: [c.miter ? 'חיתוך אלכסוני בשני החלקים' : '', nest?.corners?.some((v) => v.b === c.b.id && v.a === c.a.id && v.status === 'on') ? (nest.corners.find((v) => v.b === c.b.id)!.mode === 'fold' ? 'גיד רציף: הרגל מהלוח המראה (בוק־מאץ׳)' : 'גיד רציף: נחתכים צמודים באותו לוח') : ''].filter(Boolean).join(' · '), focus: seamFocus(`c-${c.a.id}-${c.b.id}`, [c.x1, c.y1], [c.x2, c.y2], along([c.x2 - c.x1, c.y2 - c.y1], outOf(c.a), outOf(c.b))) });
  for (const w of project.pieces.filter((q) => q.kind === 'waterfall' && q.host)) { const h = project.pieces.find((q) => q.id === w.host); if (h) rows.push({ key: `w-${w.id}`, where: `${tag(project, h.id)} ↔ ${tag(project, w.id)} · ${h.name} / ${w.name}`, type: 'מפל · גרונג 45°', at: `צד ${SIDE_HE[w.side!]}`, len: w.w, note: 'המשך גיד מהמשטח למפל', focus: fallFocus(`w-${w.id}`, h, w.side!, outOf(h)) }); }
  // חיפוי עם חלון: חיבור אנכי בכל צד של החלון (הפס שמתחת לחלון / מעליו הוא חתיכה נפרדת)
  for (const q of project.pieces.filter((x) => x.kind === 'splash')) {
    const wins = project.cutouts.filter((c) => c.pieceId === q.id && c.kind === 'window'); if (!wins.length) continue;
    for (const m of splashParts(q, wins).seams) rows.push({ key: `s-${q.id}-${m.x}-${m.y0}`, where: `${tag(project, q.id)} · ${q.name}`, type: 'חיבור בחיפוי · צד החלון', at: `${mm(m.x)} מ"מ מתחילת החיפוי, ${m.y1 >= q.h - 1 ? 'מתחת לחלון' : m.y0 <= 1 ? 'מעל החלון' : 'בין החלונות'}`, len: m.y1 - m.y0, note: '' });
  }
  return rows;
}

/** מפל: הפינה שבה המשטח פוגש את המפל, מהצד הגלוי. */
function fallFocus(key: string, h: Piece, side: Side, out: [number, number]): Focus {
  const e = hostEdge(h, side), a: [number, number] = [e.x, e.y], b: [number, number] = [e.x + e.dx * e.len, e.y + e.dy * e.len];
  const f = seamFocus(key, a, b, out); return { ...f, ox: e.nx * 0.8 + out[0] * 0.6, oy: e.ny * 0.8 + out[1] * 0.6, fall: true };
}

export function CutList({ project, nest, stoneName }: { project: Project; nest: NestResult | null; stoneName: string }) {
  // חתיכות החיפוי, באותו מספור כמו במבט החזית ועל הלוח (כולל חיבורי אורך)
  const partsOf = (p: Piece) => (p.kind === 'splash' ? splashPieces(p, project.cutouts.filter((c) => c.pieceId === p.id && c.kind === 'window'), (nest?.joints || []).filter((j) => j.pieceId === p.id).map((j) => j.at)) : []);
  const segs = (p: Piece) => (partsOf(p).length > 1 ? partsOf(p).length : (nest?.joints || []).filter((j) => j.pieceId === p.id).length + 1);
  return (
    <table className="parts"><thead><tr><th>#</th><th>חלק</th><th>אורך × רוחב (מ"מ)</th><th>מקטעים</th><th>קנט</th><th>פתחים (מ"מ, מיקום מהפינה)</th><th>גיד</th><th>הערות</th></tr></thead><tbody>
      {project.pieces.map((p, i) => { const cuts = project.cutouts.filter((c) => c.pieceId === p.id), ap = !isVertical(p) && p.aprons.length ? Math.max(0, apronOf(project, p)) : 0; return (
        <tr key={p.id}><td><b className="mono">{letter(i)}</b></td><td>{p.name}</td><td className="mono">{mm(p.w)} × {mm(p.h)}</td><td className="mono">{segs(p)}</td>
          <td>{ap ? `גרונג ${ap} · ${p.aprons.map((s) => SIDE_HE[s]).join(', ')}` : isVertical(p) ? '—' : 'ישר'}</td>
          <td>{cuts.map((c) => `${c.name || CUT_HE[c.kind]}${c.built ? ' בנוי' : ''} ${c.round ? `Ø${mm(c.w)}` : `\u200E${mm(c.w)}×${mm(c.h)}`} @ ${mm(c.x)},${mm(c.y)}\u200E`).join(' · ') || '—'}</td>
          <td>{p.grainLock ? 'נעול' : 'חופשי'}</td>
          <td>{[partsOf(p).length > 1 ? `${partsOf(p).length} חתיכות: ${partsOf(p).map((r) => `\u200E${tag(project, p.id)}${r.n} ${mm(r.w)}×${mm(r.h)}\u200E`).join(' · ')}` : '', p.chamfers?.length ? `צורה קטומה: ${p.chamfers.map((c) => `נשאר ${mm(p.w - c.x)}/${mm(p.h - c.y)}`).join(', ')}` : p.outline ? 'צורה לא מלבנית (לפי DXF)' : '', p.kind === 'waterfall' ? 'גרונג 45° למשטח' : '', p.corner === 'miter' ? 'פינה 45°' : ''].filter(Boolean).join(' · ') || '—'}</td></tr>); })}
      <tr className="sum"><td /><td>{project.pieces.length} חלקים · {stoneName} · {project.thickness} מ"מ</td><td /><td /><td /><td>{project.cutouts.length} פתחים</td><td /><td /></tr>
    </tbody></table>
  );
}

export function JointTable({ project, nest }: { project: Project; nest: NestResult | null }) {
  const rows = jointRows(project, nest);
  if (!rows.length) return <p className="fine">אין חיבורים בהזמנה הזו: כל חלק נחתך מלוח אחד, ואין פינות.</p>;
  return (
    <table className="parts"><thead><tr><th>#</th><th>בין / בתוך</th><th>סוג החיבור</th><th>מיקום</th><th>אורך החיבור (מ"מ)</th><th>הערות</th></tr></thead><tbody>
      {rows.map((r, i) => <tr key={r.key}><td className="mono">{i + 1}</td><td>{r.where}</td><td>{r.type}</td><td>{r.at}</td><td className="mono">{mm(r.len)}</td><td>{r.note || '—'}</td></tr>)}
    </tbody></table>
  );
}

/** טבלת מיקומים לכל לוח: מאיפה נחתך כל חלק (X מהקצה השמאלי, Y מהקצה העליון של הלוח). */
export function SlabTable({ project, nest, slab }: { project: Project; nest: NestResult; slab: number }) {
  const s = nest.slabs[slab], body = s.placements.filter(isBody), other = s.placements.filter((p) => !isBody(p));
  return (
    <table className="parts tight"><thead><tr><th>חלק</th><th>מידה על הלוח</th><th>X</th><th>Y</th><th>כיוון</th></tr></thead><tbody>
      {body.map((pl) => { const p = project.pieces.find((q) => q.id === pl.pieceId); return <tr key={pl.key}><td><b className="mono">{tag(project, pl.pieceId)}{pl.segs > 1 ? pl.seg + 1 : ''}</b> {p?.name}{pl.attached ? ' · צמוד למשטח' : ''}</td><td className="mono">{mm(pl.body.w)}×{mm(pl.body.h)}{pl.strips.length ? ` +${pl.strips.length} קנט` : ''}</td><td className="mono">{mm(pl.body.x)}</td><td className="mono">{mm(pl.body.y)}</td><td>{plTurn(pl) ? `מסובב ${plTurn(pl) * 90}°` : 'לאורך'}</td></tr>; })}
      {other.map((pl) => <tr key={pl.key}><td>{pl.extra || `קנט ${SIDE_HE[pl.stripOf!]}`} · <span className="mono">{tag(project, pl.pieceId)}</span></td><td className="mono">{mm(pl.block.w)}×{mm(pl.block.h)}</td><td className="mono">{mm(pl.block.x)}</td><td className="mono">{mm(pl.block.y)}</td><td>—</td></tr>)}
      <tr className="sum"><td>לוח {slab + 1} · {'\u200E'}{cm(s.w)}×{cm(s.h)}{'\u200E'} ס"מ</td><td>ניצולת {s.used}%</td><td /><td /><td /></tr>
    </tbody></table>
  );
}

/** החותמת של הטופס: מאושר (מי ומתי), או טיוטה. */
export function Stamp({ approval, valid }: { approval?: Approval | null; valid: boolean }) {
  if (approval && valid) return <div className="stamp ok"><b>מאושר לייצור</b><span>אחרי מדידה · {approval.by}</span><span>{when(approval.at)}</span></div>;
  return <div className="stamp"><b>טיוטה · לא מאושר</b><span>{approval ? 'ההזמנה שונתה אחרי האישור' : 'ממתין לאישור אחרי מדידה'}</span></div>;
}

/** אישור אחרי מדידה: בדיקות חוסמות, שם המאשר, והצהרה שהמידות אומתו בשטח. */
export function ApprovePanel({ issues, nest, approval, valid, signedBy, defaultName, busy, onApprove, onRevoke }: { issues: Issue[]; nest: NestResult | null; approval?: Approval | null; valid: boolean; signedBy?: string | null; defaultName: string; busy: boolean; onApprove: (by: string, note: string) => void; onRevoke: () => void }) {
  const [by, setBy] = useState(defaultName), [note, setNote] = useState(''), [sure, setSure] = useState(false);
  const errors = issues.filter((i) => i.level === 'error'), warns = issues.filter((i) => i.level === 'warn');
  const blocks = [...errors.map((e) => e.title), ...(nest?.overlaps.length ? ['חלקים חופפים או חורגים מהלוח בפריסה'] : []), ...(nest?.unplaced.length ? [`${nest.unplaced.length} חלקים לא נכנסים ללוח`] : [])];
  if (approval && valid) return (
    <div className="approve ok noprint"><div><b>✓ ההזמנה מאושרת לייצור</b><p>אושרה אחרי מדידה על ידי {approval.by}, {when(approval.at)}.{approval.note ? ` הערה: ${approval.note}` : ''} כל שינוי במידות, בחיבורים או בפריסה יבטל את האישור.</p></div><button className="link" disabled={busy} onClick={onRevoke}>ביטול האישור</button></div>
  );
  return (
    <div className="approve noprint">
      <div><b>{approval ? 'ההזמנה שונתה אחרי האישור: צריך לאשר שוב' : 'אישור אחרי מדידה'}</b><p>הטופס למפעל יוצא רק אחרי אישור. מאשרים כשהמידות בהזמנה הן המידות שנמדדו בשטח.</p></div>
      <ul>
        <li className={blocks.length ? 'bad' : 'good'}>{blocks.length ? `חוסם: ${blocks.join(' · ')}` : 'אין שגיאות בבדיקה, וכל החלקים נכנסים ללוחות'}</li>
        {!!warns.length && <li className="warn">{warns.length} התראות לבדיקה (לא חוסם): {warns.slice(0, 3).map((w) => w.title).join(' · ')}{warns.length > 3 ? '…' : ''}</li>}
        <li className={signedBy ? 'good' : 'warn'}>{signedBy ? `הלקוח אישר את ההדמיה בחתימה (${signedBy})` : 'הלקוח עוד לא חתם על ההדמיה (לא חוסם)'}</li>
      </ul>
      <div className="row" style={{ flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <label className="field" style={{ flex: '1 1 180px' }}>שם המאשר<input className="input" value={by} onChange={(e) => setBy(e.target.value)} /></label>
        <label className="field" style={{ flex: '2 1 240px' }}>הערה למפעל (לא חובה)<input className="input" value={note} onChange={(e) => setNote(e.target.value)} /></label>
      </div>
      <label className="row chk"><input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} />המידות, הפתחים והחיבורים אומתו במדידה בשטח</label>
      <button className="btn primary big" disabled={busy || !sure || by.trim().length < 2 || blocks.length > 0} onClick={() => onApprove(by.trim(), note.trim())}>{busy ? <span className="spin" /> : 'אישור לייצור והפקת הטופס'}</button>
    </div>
  );
}

/** תקריבי חיבורים: תמונה מקרוב של כל חיבור, כמו שייראה במטבח (גיד, קו ההדבקה, הקנט). */
export function useJointShots(project: Project | null, nest: NestResult | null, stoneUrl: string, finish: Finish, W = 1200, H = 800) {
  const [shots, setShots] = useState<Record<string, string>>({}), [busy, setBusy] = useState(false);
  const key = project ? JSON.stringify([project.pieces, project.cutouts, project.counterH, project.thickness, project.apronH, nest?.joints, nest?.slabs.map((s) => s.placements.map((p) => [p.key, p.slab, p.block, p.rot, p.pivot])), stoneUrl, finish]) : '';
  useEffect(() => {
    if (!project) return; let live = true;
    const focus = jointRows(project, nest).flatMap((r) => (r.focus ? [r.focus] : []));
    if (!focus.length) { setShots({}); return; }
    setBusy(true);
    const t = setTimeout(async () => {
      // קודם ההדמיה החיה מופיעה, ורק אחריה התקריבים: שניהם כבדים, ובטלפון חלש הם נלחמים על אותו מעבד
      if (document.querySelector('.view canvas:not([data-drawn])')) await new Promise((r) => { addEventListener('bs-3d-drawn', r, { once: true }); setTimeout(r, 60000); });
      if (!live) return;
      const { renderJoints } = await import('./render');
      const s = await renderJoints(project, nest, stoneUrl, focus, W, H, finish); if (live) { setShots(s); setBusy(false); }
    }, 700);
    return () => { live = false; clearTimeout(t); };
  }, [key]);
  return { shots, busy };
}

export function JointShots({ project, nest, shots, onOpen, max }: { project: Project; nest: NestResult | null; shots: Record<string, string>; onOpen?: (i: number) => void; max?: number }) {
  const rows = jointRows(project, nest).filter((r) => r.focus).slice(0, max);
  if (!rows.length) return <p className="fine">אין חיבורים — כל חלק נחתך מלוח אחד.</p>;
  return (
    <div className={`jshots ${rows.length <= 2 ? 'few' : ''}`}>
      {rows.map((r, i) => (
        <figure key={r.key} className="shot jshot" onClick={onOpen && (() => onOpen(i))} style={onOpen ? { cursor: 'zoom-in' } : undefined}>
          {shots[r.key] ? <img src={shots[r.key]} alt={r.type} /> : <div className="ph"><span className="spin dark" /></div>}
          <figcaption><b className="mono">{i + 1}</b> {r.type} · {r.where}{r.note ? ` · ${r.note}` : ''}</figcaption>
        </figure>
      ))}
    </div>
  );
}
