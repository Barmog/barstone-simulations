// מבט חזית על החיפוי ("פריסת קיר"): כל קיר נפרש שטוח, עם חתיכות החיפוי כמו שייחתכו מהלוח —
// רואים שהגיד ממשיך בין חתיכה לחתיכה ומהמשטח אל החיפוי, איפה החיבורים, ואיפה החלונות.
import { Piece, Project, SIDE_HE, Side, letter, splashParts } from '../core/model';
import { NestResult, isBody, segLocal, slabToLocalMatrix } from '../core/nesting';
import { cm } from './util';

/** מידה שנקראת נכון גם בתוך טקסט עברי (רוחב × גובה). */
const dim = (a: number, b: number) => `\u200E${cm(a)}×${cm(b)}\u200E`;

/** מהתצוגה (t לאורך הקיר, k עומק מהקיר) אל הקואורדינטות המקומיות של המשטח. */
const HOST_M: Record<Side, (p: Piece) => string> = { back: () => 'matrix(1,0,0,1,0,0)', front: (p) => `matrix(1,0,0,-1,0,${p.h})`, left: () => 'matrix(0,1,1,0,0,0)', right: (p) => `matrix(0,-1,1,0,0,${p.w})` };

export function WallElev({ project, nest, stoneUrl, only }: { project: Project; nest: NestResult | null; stoneUrl: string; only?: string }) {
  const splashes = project.pieces.filter((q) => q.kind === 'splash' && q.host && q.side && (!only || q.id === only));
  if (!splashes.length) return <p className="fine">אין חיפוי קיר בהזמנה הזו.</p>;
  const all = nest?.slabs.flatMap((s) => s.placements) || [], mirror = (pl: { slab: number }) => (project.bookmatch === 'yes' && pl.slab % 2 ? ` translate(${project.slabW},0) scale(-1,1)` : '');
  return (
    <div className="welev">
      {splashes.map((q) => {
        const host = project.pieces.find((p) => p.id === q.host)!, tag = letter(project.pieces.indexOf(q)), htag = letter(project.pieces.indexOf(host));
        const pls = all.filter((pl) => pl.pieceId === q.id && isBody(pl)).sort((a, b) => a.off - b.off), hpls = all.filter((pl) => pl.pieceId === host.id && isBody(pl));
        const wins = project.cutouts.filter((c) => c.pieceId === q.id && c.kind === 'window');
        const CT = 160, pad = Math.max(120, q.w * 0.035), fs = Math.max(34, q.w / 62), W = q.w + 2 * pad, H = q.h + CT + 2 * pad + fs * 2.4;
        // קיר שמאלי וקדמי נראים מהחדר במראה: הופכים את הגרפיקה, לא את הכיתוב
        const flip = q.side === 'left' || q.side === 'front', X = (x: number) => (flip ? q.w - x : x), o0 = q.off || 0;
        const seams = pls.slice(1).map((pl) => pl.off);
        // חלון מחלק את החיפוי לחתיכות נפרדות, עם חיבור בכל צד של החלון
        const sp = splashParts(q, wins), parts = sp.parts.flatMap((r) => { const cuts = [r.x, ...seams.filter((at) => at > r.x + 1 && at < r.x + r.w - 1), r.x + r.w]; return cuts.slice(1).map((b, i) => ({ ...r, x: cuts[i], w: b - cuts[i] })); }), split = parts.length > 1;
        return (
          <figure key={q.id} className="welev-wall">
            <figcaption><b>{tag}</b> {q.name} · קיר {SIDE_HE[q.side!]} · {dim(q.w, q.h)} ס"מ{split ? ` · ${parts.length} חתיכות` : ' · חתיכה אחת'}{wins.length ? ` · ${wins.length} ${wins.length > 1 ? 'חלונות' : 'חלון'}` : ''}</figcaption>
            <svg viewBox={`${-pad} ${-pad} ${W} ${H}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
              <defs>
                {pls.map((pl) => { const s = segLocal(q, pl); return <clipPath key={pl.key} id={`we-${q.id}-${pl.seg}`}><path fillRule="evenodd" clipRule="evenodd" d={`M${s.x},0H${s.x + s.w}V${q.h}H${s.x}Z ${wins.map((c) => `M${c.x},${c.y}H${c.x + c.w}V${c.y + c.h}H${c.x}Z`).join(' ')}`} /></clipPath>; })}
                <clipPath id={`wh-${q.id}`}><rect x={0} y={0} width={q.w} height={CT} /></clipPath>
              </defs>
              <g transform={flip ? `translate(${q.w},0) scale(-1,1)` : undefined}>
                <rect x={0} y={0} width={q.w} height={q.h} fill="#e9e4da" />
                {pls.map((pl) => <g key={pl.key} clipPath={`url(#we-${q.id}-${pl.seg})`}><image href={stoneUrl} width={project.slabW} height={project.slabH} preserveAspectRatio="none" transform={slabToLocalMatrix(q, pl) + mirror(pl)} /></g>)}
                {!pls.length && <rect x={0} y={0} width={q.w} height={q.h} fill="rgba(229,72,77,.2)" />}
                {/* המשטח שמתחת (16 ס"מ ראשונים מהקיר), כדי לראות שהגיד ממשיך מהמשטח אל החיפוי */}
                <g transform={`translate(0,${q.h})`} clipPath={`url(#wh-${q.id})`}>
                  <rect x={0} y={0} width={q.w} height={CT} fill="#ddd6c8" />
                  <g transform={`translate(${-o0},0) ${HOST_M[q.side!](host)}`}>{hpls.map((pl) => { const s = segLocal(host, pl); return <g key={pl.key}><clipPath id={`wc-${q.id}-${pl.seg}`}><rect x={s.x} y={s.y} width={s.w} height={s.h} /></clipPath><g clipPath={`url(#wc-${q.id}-${pl.seg})`}><image href={stoneUrl} width={project.slabW} height={project.slabH} preserveAspectRatio="none" transform={slabToLocalMatrix(host, pl) + mirror(pl)} /></g></g>; })}</g>
                  <rect x={0} y={0} width={q.w} height={CT} fill="rgba(27,26,24,.14)" />
                </g>
                {wins.map((c) => <g key={c.id}><rect x={c.x} y={c.y} width={c.w} height={c.h} fill="#cfe1ee" stroke="#3a3d42" strokeWidth={fs * 0.22} /><line x1={c.x + c.w / 2} y1={c.y} x2={c.x + c.w / 2} y2={c.y + c.h} stroke="#3a3d42" strokeWidth={fs * 0.12} /></g>)}
                {seams.map((at) => <line key={at} x1={at} y1={0} x2={at} y2={q.h} stroke="#E5484D" strokeWidth={fs * 0.16} strokeDasharray={`${fs * 0.5} ${fs * 0.35}`} />)}
                {sp.seams.map((m, i) => <line key={i} x1={m.x} y1={m.y0} x2={m.x} y2={m.y1} stroke="#E5484D" strokeWidth={fs * 0.16} strokeDasharray={`${fs * 0.5} ${fs * 0.35}`} />)}
                <rect x={0} y={0} width={q.w} height={q.h} fill="none" stroke="#1b1a18" strokeWidth={fs * 0.1} />
                <line x1={0} y1={q.h} x2={q.w} y2={q.h} stroke="#1b1a18" strokeWidth={fs * 0.2} />
              </g>
              {/* כיתוב (לא מתהפך) */}
              <g fontSize={fs} textAnchor="middle" fill="#1b1a18" stroke="rgba(255,255,255,.9)" strokeWidth={fs * 0.22} paintOrder="stroke">
                {parts.map((r, i) => r.kind === 'full' || !split
                  ? <text key={i} x={X(r.x + r.w / 2)} y={-fs * 0.55} fontWeight={700}>{`\u200E${tag}${split ? i + 1 : ''} · ${cm(r.w)}×${cm(r.h)}`}</text>
                  : r.h > fs * 2.6 ? <text key={i} x={X(r.x + r.w / 2)} y={r.y + r.h / 2 - fs * 0.15} fontWeight={700} fontSize={fs * 0.82}>{`\u200E${tag}${i + 1} · ${cm(r.w)}×${cm(r.h)}`}</text> : <text key={i} x={X(r.x + r.w / 2)} y={r.y + r.h / 2 + fs * 0.3} fontWeight={700} fontSize={Math.min(fs * 0.82, r.h * 0.6)}>{`\u200E${tag}${i + 1} · ${cm(r.w)}×${cm(r.h)}`}</text>)}
                {seams.map((at) => <text key={at} x={X(at)} y={fs * 1.4} fill="#E5484D" fontSize={fs * 0.85}>חיבור · {cm(at)}</text>)}
                {wins.map((c) => <text key={c.id} x={X(c.x + c.w / 2)} y={c.y + c.h / 2 + fs * 0.35}>חלון {dim(c.w, c.winH ?? c.h)}{c.winH ? ` · באבן ${cm(c.h)}` : ''}</text>)}
                <text x={q.w / 2} y={q.h + CT / 2 + fs * 0.35} fontSize={fs * 0.85}>משטח {htag} · {host.name}</text>
                <text x={q.w / 2} y={q.h + CT + fs * 1.5} fontSize={fs * 0.85} stroke="none" fill="#6d665c">{cm(q.w)} ס"מ</text>
              </g>
            </svg>
          </figure>
        );
      })}
    </div>
  );
}
