// תצוגת הנסטינג: כל לוח עם תמונת האבן האמיתית, החלקים שנחתכים ממנו ופסי הקנט.
// אפשר לגרור חלק על הלוח, לסובב אותו ולהעביר אותו ללוח אחר — שאר החלקים מסתדרים סביבו.
import { useRef, useState } from 'react';
import { Project, corners, letter } from '../core/model';
import { NestResult, Placement, isBody, localToSlab, plTurn, segLocal } from '../core/nesting';
import { splashParts, splashPieces } from '../core/model';
import { useStore } from '../store';
import { useStone } from './util';

/** night-corner: מצב הגיד בפינות L — שורה קצרה לכל פינה; בעריכה גם הבחירה כשהרצף מוסיף לוח. */
export function CornerNote({ project, nest, edit, onApply, only }: { project: Project; nest: NestResult | null; edit?: boolean; onApply?: (fn: (p: Project) => Project) => void; only?: 'on' }) {
  const list = (nest?.corners || []).filter((c) => (only ? c.status === only : c.status !== 'off' && c.status !== 'manual'));
  if (!list.length) return null;
  const tag = (id: string) => letter(project.pieces.findIndex((q) => q.id === id)), name = (id: string) => project.pieces.find((q) => q.id === id)?.name || '';
  return (
    <div className="cornernote">
      {list.map((c) => <div key={c.b} className={`cn ${c.status}`}>
        <b className="mono">{tag(c.a)}↔{tag(c.b)}</b>
        {c.status === 'on' ? <span>הגיד ממשיך סביב הפינה{c.mode === 'fold' ? ` — "${name(c.b)}" נחתך מהלוח המראה (B), ושני החלקים נפתחים כמו ספר על קו ה${c.miter ? '-45°' : 'חיבור'}` : ` — "${name(c.b)}" נחתך צמוד ל"${name(c.a)}" באותו לוח`}{c.extra ? ` (+${c.extra} לוח)` : ''}</span>
          : c.status === 'costs' ? <span>גיד רציף בפינה אפשרי, אבל מוסיף {c.extra === 1 ? 'לוח אחד' : `${c.extra} לוחות`}. כרגע נבחר החיסכון.</span>
          : <span>בפינה הגיד לא ממשיך: {project.bookmatch === 'yes' ? (c.miter ? 'אין מקום מתאים בלוח המראה' : 'בחיבור ישר הרגל ארוכה מדי — בגרונג 45° זה אפשרי') : 'אפשרי רק בדגם בוק־מאץ׳ עם גרונג 45°, או ב-L קטן שנכנס כולו בלוח אחד'}</span>}
        {edit && onApply && c.status === 'costs' && <button className="btn sm" onClick={() => onApply((p) => ({ ...p, cornerVein: 'always', manual: undefined }))}>גיד רציף (+{c.extra === 1 ? 'לוח' : `${c.extra} לוחות`})</button>}
        {edit && onApply && c.status === 'on' && !!c.extra && <button className="btn sm" onClick={() => onApply((p) => ({ ...p, cornerVein: undefined, manual: undefined }))}>העדף חיסכון</button>}
        {edit && onApply && c.status === 'impossible' && project.bookmatch === 'yes' && !c.miter && <button className="btn sm" onClick={() => onApply((p) => ({ ...p, pieces: p.pieces.map((q) => (q.id === c.b ? { ...q, corner: 'miter' as const } : q)) }))}>החלף לגרונג 45°</button>}
      </div>)}
    </div>
  );
}

export function Slabs({ readOnly }: { readOnly?: boolean }) {
  const project = useStore((s) => s.project)!, nest = useStore((s) => s.nest), sel = useStore((s) => s.sel), select = useStore((s) => s.select), apply = useStore((s) => s.apply);
  const stone = useStone();
  const [pick, setPick] = useState<string | null>(null), [drag, setDrag] = useState<{ key: string; dx: number; dy: number } | null>(null);
  const start = useRef<{ key: string; sx: number; sy: number; k: number; pl: Placement; moved: boolean } | null>(null);
  if (!nest?.slabs.length) return <div className="view"><div className="empty" style={{ padding: 30 }}>הלוחות יופיעו כאן אחרי שיהיו חלקים</div></div>;
  const idx = new Map(project.pieces.map((p, i) => [p.id, i])), byId = new Map(project.pieces.map((p) => [p.id, p]));
  const all = nest.slabs.flatMap((s) => s.placements), cur = all.find((p) => p.key === pick), bad = new Set(nest.overlaps), manual = project.manual || {};
  /** חיפוי שמתחלק לכמה חתיכות (חלון): התווית הכללית מוחלפת במספור לכל חתיכה. */
  const splitSplash = (pl: Placement) => { const q = byId.get(pl.pieceId); return !!q && q.kind === 'splash' && isBody(pl) && project.cutouts.some((c) => c.pieceId === q.id && c.kind === 'window'); };
  const canRot = (pl: Placement) => !!pl.extra || !!pl.stripOf || !byId.get(pl.pieceId)?.grainLock;
  const put = (pl: Placement, patch: Partial<{ slab: number; x: number; y: number; turn: number; cx: number; cy: number }>) => apply((p) => ({ ...p, manual: { ...(p.manual || {}), [pl.key]: { slab: pl.slab, x: pl.block.x, y: pl.block.y, turn: plTurn(pl), ...patch } } }), `nest-${pl.key}`);
  // סיבוב ב-90° בכל לחיצה (גיד נעול: 180°), סביב מרכז החלק — החלק נשאר במקומו על הלוח
  // חלק שארוך מרוחב הלוח לא נעמד ב-90°: עוברים ישר ל-180°
  // night-corner: קו החיבור בפינה על הלוח — אלכסון הגרונג (קו חיתוך נוסף), ובגיד רציף גם הקו שעליו הגיד ממשיך
  const cs = corners(project);
  const cornerLines = (pl: Placement) => { const q = byId.get(pl.pieceId); if (!q || !isBody(pl)) return []; const s = segLocal(q, pl), inS = (v: { x: number; y: number }) => v.x >= s.x - 1 && v.x <= s.x + s.w + 1 && v.y >= s.y - 1 && v.y <= s.y + s.h + 1;
    return cs.filter((c) => (c.a.id === q.id || c.b.id === q.id) && (c.miter || !!pl.corner)).flatMap((c) => { const a = { x: c.x1 - q.x, y: c.y1 - q.y }, b = { x: c.x2 - q.x, y: c.y2 - q.y }; if (!inS(a) || !inS(b)) return [];
      return [{ k: c.b.id, A: localToSlab(q, pl, a.x, a.y), B: localToSlab(q, pl, b.x, b.y), miter: c.miter, on: !!pl.corner }]; }); };
  const fits90 = (pl: Placement) => pl.block.h <= nest.slabs[pl.slab].w && pl.block.w <= nest.slabs[pl.slab].h;
  const turn = (pl: Placement) => {
    const step = canRot(pl) && fits90(pl) ? 1 : 2, b = pl.block, swap = step % 2 === 1, sl = nest.slabs[pl.slab], mg = project.margin;
    // מרכז "עוגן" נשמר בין הסיבובים: אם החלק נדחק פנימה ליד שפת הלוח, הוא חוזר בדיוק למקומו בסיבוב הבא
    const m = manual[pl.key], cx = m?.cx ?? b.x + b.w / 2, cy = m?.cy ?? b.y + b.h / 2, w = swap ? b.h : b.w, h = swap ? b.w : b.h;
    const clamp = (v: number, lo: number, hi: number) => Math.round(Math.max(lo, Math.min(Math.max(lo, hi), v)));
    put(pl, { turn: (plTurn(pl) + step) % 4, cx, cy, x: clamp(cx - w / 2, mg, sl.w - mg - w), y: clamp(cy - h / 2, mg, sl.h - mg - h) });
  };
  const free = (key?: string) => apply((p) => { if (!key) return { ...p, manual: undefined }; const m = { ...(p.manual || {}) }; delete m[key]; return { ...p, manual: Object.keys(m).length ? m : undefined }; });
  // הצמדה: לרשת של ס"מ, לשולי הלוח ולקצוות של חלקים אחרים (עם מרווח מסור)
  const snap = (pl: Placement, x: number, y: number) => {
    const s = nest.slabs[pl.slab], m = project.margin, kf = project.kerf, tx = [m, s.w - m - pl.block.w], ty = [m, s.h - m - pl.block.h];
    for (const o of s.placements) if (o.key !== pl.key) { tx.push(o.block.x + o.block.w + kf, o.block.x - kf - pl.block.w, o.block.x); ty.push(o.block.y + o.block.h + kf, o.block.y - kf - pl.block.h, o.block.y); }
    const near = (v: number, t: number[]) => { const h = t.find((q) => Math.abs(q - v) < 28); return h ?? Math.round(v / 10) * 10; };
    return { x: Math.max(0, Math.min(s.w - pl.block.w, near(x, tx))), y: Math.max(0, Math.min(s.h - pl.block.h, near(y, ty))) };
  };
  return (
    <div className="view">
      {!readOnly && <div className="slabbar">
        {cur ? <div className="pill">
          <button title={!canRot(cur) ? 'כיוון הגיד נעול — סיבוב ב-180°' : !fits90(cur) ? 'ארוך מרוחב הלוח — סיבוב ב-180°' : 'סיבוב ב-90° (במקום)'} onClick={() => turn(cur)}>↻ סיבוב <span className="mono" style={{ opacity: 0.6 }}>{plTurn(cur) * 90}°</span></button>
          <button disabled={cur.slab === 0} style={{ opacity: cur.slab ? 1 : 0.35 }} onClick={() => put(cur, { slab: cur.slab - 1 })}>ללוח הקודם</button>
          <button onClick={() => put(cur, { slab: cur.slab + 1 })}>ללוח הבא</button>
          {manual[cur.key] && <button onClick={() => free(cur.key)}>שחרר</button>}
        </div> : <span className="badge">גררו חלק כדי לסדר אותו על הלוח</span>}
        {(() => { const on = (nest.corners || []).filter((c) => c.status === 'on'), cost = (nest.corners || []).find((c) => c.status === 'costs'); // night-corner
          return on.length ? <span className="badge ok">✓ גיד רציף בפינה</span> : cost ? <div className="pill"><button onClick={() => apply((p) => ({ ...p, cornerVein: 'always', manual: undefined }))}>גיד רציף בפינה (+{cost.extra} לוח)</button></div> : null; })()}
        {Object.keys(manual).length > 0 && <div className="pill"><button onClick={() => { free(); setPick(null); }}>סידור אוטומטי</button></div>}
      </div>}
      <div className="slabs" style={readOnly ? undefined : { paddingTop: 44 }}>
        {nest.slabs.map((s, i) => (
          <div className="slab" key={i}>
            <svg viewBox={`0 0 ${s.w} ${s.h}`} preserveAspectRatio="xMidYMid meet" className={drag ? 'drag' : ''} style={{ touchAction: readOnly ? undefined : 'none' }}
              onPointerMove={(e) => { const st = start.current; if (!st) return; const dx = (e.clientX - st.sx) * st.k, dy = (e.clientY - st.sy) * st.k; if (!st.moved && Math.hypot(dx, dy) < 12) return; st.moved = true; const q = snap(st.pl, st.pl.block.x + dx, st.pl.block.y + dy); setDrag({ key: st.key, dx: q.x - st.pl.block.x, dy: q.y - st.pl.block.y }); }}
              onPointerUp={() => { const st = start.current; start.current = null; if (st?.moved && drag) put(st.pl, { x: st.pl.block.x + drag.dx, y: st.pl.block.y + drag.dy }); setDrag(null); }}
              onPointerCancel={() => { start.current = null; setDrag(null); }}>
              <defs><mask id={`m${i}`}><rect width={s.w} height={s.h} fill="#fff" />{s.placements.map((p, n) => <g key={n}><rect {...p.body} width={p.body.w} height={p.body.h} fill="#000" />{p.strips.map((st, m) => <rect key={m} x={st.rect.x} y={st.rect.y} width={st.rect.w} height={st.rect.h} fill="#000" />)}</g>)}</mask></defs>
              <image href={stone.url} width={s.w} height={s.h} preserveAspectRatio="none" transform={project.bookmatch === 'yes' && i % 2 ? `translate(${s.w},0) scale(-1,1)` : undefined} />
              <rect width={s.w} height={s.h} fill="rgba(245,241,234,.62)" mask={`url(#m${i})`} />
              {s.placements.map((p) => {
                const on = pick === p.key || (!!p.attached && pick === p.attached) || (!pick && sel?.type === 'piece' && sel.id === p.pieceId), pi = idx.get(p.pieceId) ?? 0, small = Math.min(p.body.w, p.body.h) < 240, d = drag?.key === p.key ? drag : null, err = bad.has(p.key);
                return (
                  <g key={p.key} className={readOnly ? undefined : 'pl'} transform={d ? `translate(${d.dx},${d.dy})` : undefined} opacity={d ? 0.85 : 1}
                    onPointerDown={readOnly ? undefined : (e) => { const t = (p.attached && all.find((x) => x.key === p.attached)) || p, svg = e.currentTarget.ownerSVGElement!; svg.setPointerCapture(e.pointerId); start.current = { key: t.key, sx: e.clientX, sy: e.clientY, k: s.w / svg.getBoundingClientRect().width, pl: t, moved: false }; setPick(t.key); select({ type: 'piece', id: t.pieceId }); }}>
                    <rect x={p.body.x} y={p.body.y} width={p.body.w} height={p.body.h} fill={err ? 'rgba(229,72,77,.3)' : on ? 'rgba(180,155,116,.22)' : 'transparent'} stroke={err ? '#E5484D' : on ? '#B49B74' : p.stripOf ? '#E0428F' : p.extra ? '#5B7FD6' : p.attached ? '#C08A2E' : '#1f8f5a'} strokeDasharray={p.attached ? '28 14' : undefined} strokeWidth={on || err ? 14 : 7} />
                    {p.strips.map((st, m) => <rect key={m} x={st.rect.x} y={st.rect.y} width={st.rect.w} height={st.rect.h} fill="rgba(224,66,143,.16)" stroke="#E0428F" strokeWidth={5} />)}
                    {cornerLines(p).map((l) => <g key={`cl-${l.k}`} pointerEvents="none" className="cline">
                      <line x1={l.A.x} y1={l.A.y} x2={l.B.x} y2={l.B.y} stroke={l.on ? '#1f8f5a' : '#E0428F'} strokeWidth={l.on ? 18 : 10} strokeDasharray={l.on ? undefined : '30 16'} strokeLinecap="round" />
                      {(() => { const mx = (l.A.x + l.B.x) / 2, my = (l.A.y + l.B.y) / 2, t = l.on ? (l.miter ? 'גיד רציף · 45°' : 'גיד רציף') : '45°', w = t.length * 30 + 40;
                        return <g style={{ direction: 'rtl' }}><rect x={mx - w / 2} y={my - 34} width={w} height={68} rx={34} fill={l.on ? '#1f8f5a' : '#E0428F'} /><text x={mx} y={my + 14} textAnchor="middle" fontSize={44} fontWeight="600" fill="#fff">{t}</text></g>; })()}
                    </g>)}
                    {(() => { const piece = project.pieces.find((q) => q.id === p.pieceId); if (!piece || !isBody(p)) return null;
                      // חלון בחיפוי (ופתחים אחרים) — במקום שבו הוא נחתך מהלוח
                      return project.cutouts.filter((c) => c.pieceId === piece.id && c.kind === 'window').map((c) => { const pts = [[c.x, c.y], [c.x + c.w, c.y + c.h]].map(([lx, ly]) => localToSlab(piece, p, lx, ly)); const x0 = Math.max(p.body.x, Math.min(pts[0].x, pts[1].x)), x1 = Math.min(p.body.x + p.body.w, Math.max(pts[0].x, pts[1].x)), y0 = Math.max(p.body.y, Math.min(pts[0].y, pts[1].y)), y1 = Math.min(p.body.y + p.body.h, Math.max(pts[0].y, pts[1].y));
                        return x1 - x0 > 2 && y1 - y0 > 2 ? <rect key={c.id} x={x0} y={y0} width={x1 - x0} height={y1 - y0} fill="rgba(207,227,240,.85)" stroke="#1b1a18" strokeWidth={5} strokeDasharray="22 14" pointerEvents="none" /> : null; }); })()}
                    {(() => { const piece = project.pieces.find((q) => q.id === p.pieceId); if (!piece || piece.kind !== 'splash' || !isBody(p)) return null;
                      // קווי החיתוך בין חתיכות החיפוי (בצדי החלון)
                      const sg = segLocal(piece, p), wins = project.cutouts.filter((c) => c.pieceId === piece.id && c.kind === 'window');
                      return splashParts(piece, wins).seams.filter((m) => m.x > sg.x + 1 && m.x < sg.x + sg.w - 1).map((m, i) => { const a = localToSlab(piece, p, m.x, m.y0), b = localToSlab(piece, p, m.x, m.y1); return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#E5484D" strokeWidth={7} strokeDasharray="26 14" pointerEvents="none" />; }); })()}
                    {manual[p.key] && <circle cx={p.body.x + 36} cy={p.body.y + 36} r={16} fill="#B49B74" stroke="#fff" strokeWidth={6} />}
                    {(() => { const piece = byId.get(p.pieceId); if (!piece || piece.kind !== 'splash' || !isBody(p)) return null;
                      // מספור החתיכות של החיפוי (כמו במבט החזית): כל חתיכה במקום שממנו היא נחתכת
                      const sg = segLocal(piece, p), cuts = all.filter((x) => x.pieceId === piece.id && isBody(x) && x.off > 0).map((x) => x.off), ps = splashPieces(piece, project.cutouts.filter((c) => c.pieceId === piece.id && c.kind === 'window'), cuts);
                      if (ps.length < 2) return null;
                      return ps.filter((r) => r.x + r.w / 2 > sg.x && r.x + r.w / 2 < sg.x + sg.w).map((r) => { const c = localToSlab(piece, p, r.x + r.w / 2, r.y + r.h / 2), fs = Math.max(34, Math.min(70, Math.min(r.w, r.h) * 0.42)), t = `${letter(pi)}${r.n}`;
                        return <g key={r.n} style={{ direction: 'ltr' }} textAnchor="middle" pointerEvents="none"><rect x={c.x - fs * (t.length * 0.36 + 0.3)} y={c.y - fs * 0.72} width={fs * (t.length * 0.72 + 0.6)} height={fs * 1.3} rx={fs * 0.35} fill="#1B1A18" /><text x={c.x} y={c.y + fs * 0.3} fontSize={fs} fontWeight="600" fill="#fff" fontFamily="var(--mono)">{t}</text></g>; }); })()}
                    {!small && !splitSplash(p) && <g style={{ direction: 'ltr' }} textAnchor="middle" pointerEvents="none">
                      <rect x={p.body.x + p.body.w / 2 - 85} y={p.body.y + p.body.h / 2 - 80} width={170} height={112} rx={30} fill="#1B1A18" />
                      <text x={p.body.x + p.body.w / 2} y={p.body.y + p.body.h / 2 + 4} fontSize={82} fontWeight="600" fill="#fff" fontFamily="var(--mono)">{p.extra ? (p.extra === 'צוקל' ? 'צ' : 'כ') : letter(pi)}{p.segs > 1 ? p.seg + 1 : ''}</text>
                      <text x={p.body.x + p.body.w / 2} y={p.body.y + p.body.h / 2 + 112} fontSize={66} fill="#1B1A18" stroke="rgba(255,255,255,.85)" strokeWidth={16} paintOrder="stroke" fontFamily="var(--mono)">{p.body.w / 10}×{p.body.h / 10}</text>
                    </g>}
                  </g>
                );
              })}
            </svg>
            <div className="lbl"><span>לוח {i + 1}{project.bookmatch === 'yes' ? (i % 2 ? ' · B (מראה)' : ' · A') : ''} · <span className="mono">{s.w / 10}×{s.h / 10}</span></span><b className="mono">{s.used}%</b></div>
          </div>
        ))}
      </div>
    </div>
  );
}
