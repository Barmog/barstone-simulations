// סימון הלוח בצילום: ארבע ידיות שגוררים לפינות האבן, ותצוגה חיה של הלוח אחרי היישור.
import { useEffect, useRef, useState } from 'react';
import { Quad, landscape, warp } from './slabWarp';
import { CleanOpts, Dab, cleanSlab } from './slabClean';

export function SlabCropper({ bmp, url, quad, aspect, onChange, clean, onClean }: { bmp: ImageBitmap; url: string; quad: Quad; aspect: number; onChange: (q: Quad) => void; clean: CleanOpts; onClean: (c: CleanOpts) => void }) {
  const svg = useRef<SVGSVGElement>(null), prev = useRef<HTMLCanvasElement>(null), drag = useRef(-1), painting = useRef(false);
  const [brush, setBrush] = useState(0.03), [info, setInfo] = useState<{ edgePct: number } | null>(null), [live, setLive] = useState<Dab[]>([]);
  const W = bmp.width, H = bmp.height, r = Math.max(W, H) / 28;
  // תצוגה מקדימה של הלוח המיושר והנקי (מתעדכנת אחרי שמשחררים ידית או מסיימים למחוק)
  useEffect(() => {
    const t = setTimeout(() => { const c = prev.current; if (!c) return; const pw = 720, ph = Math.round(pw / aspect), res = cleanSlab(warp(bmp, landscape(quad), pw, ph), clean); c.width = pw; c.height = ph; c.getContext('2d')!.drawImage(res.canvas, 0, 0); setInfo(res.info); setLive([]); }, 140);
    return () => clearTimeout(t);
  }, [bmp, quad, aspect, clean]);
  const at = (e: React.PointerEvent): [number, number] => { const m = svg.current!.getScreenCTM()!.inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); return [Math.max(0, Math.min(W, p.x)), Math.max(0, Math.min(H, p.y))]; };
  const dab = (e: React.PointerEvent): Dab => { const b = prev.current!.getBoundingClientRect(); return { x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height, r: brush }; };
  const set = (patch: Partial<CleanOpts>) => onClean({ ...clean, ...patch });
  const erased = clean.erase?.length || 0;
  return (
    <div className="cropper">
      <div className="crop-img" style={{ width: `min(100%, ${(40 * W) / H}vh)`, margin: "0 auto" }}>
        <img src={url} alt="" />
        <svg ref={svg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none"
          onPointerMove={(e) => { if (drag.current < 0) return; const q = quad.map((p) => [...p]) as Quad; q[drag.current] = at(e); onChange(q); }}
          onPointerUp={() => { drag.current = -1; }} onPointerLeave={() => { drag.current = -1; }}>
          <path d={`M0,0H${W}V${H}H0Z M${quad.map((p) => p.join(',')).join('L')}Z`} fill="rgba(20,18,15,.55)" fillRule="evenodd" />
          <polygon points={quad.map((p) => p.join(',')).join(' ')} fill="none" stroke="#fff" strokeWidth={r / 5} />
          {quad.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r={r} fill="rgba(255,255,255,.35)" stroke="#fff" strokeWidth={r / 4} style={{ cursor: 'grab', touchAction: 'none' }}
            onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); drag.current = i; }} onPointerMove={(e) => { if (drag.current !== i) return; const q = quad.map((x) => [...x]) as Quad; q[i] = at(e); onChange(q); }} onPointerUp={() => { drag.current = -1; }} />)}
        </svg>
      </div>
      <span className="mute" style={{ fontSize: 12.5 }}>1. גוררים את ארבע הנקודות לפינות הלוח. 2. למטה רואים את הלוח כמו שייכנס לנסטינג: נקי, מיושר ומחודד. נשאר משהו שאינו אבן (מדבקה, מלחציים, כיתוב)? מציירים עליו והוא נמחק.</span>
      <div className="crop-clean">
        <canvas ref={prev} className="crop-prev" style={{ touchAction: 'none', cursor: 'crosshair' }}
          onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); painting.current = true; setLive([dab(e)]); }}
          onPointerMove={(e) => { if (painting.current) setLive((l) => [...l, dab(e)]); }}
          onPointerUp={() => { if (!painting.current) return; painting.current = false; if (live.length) set({ erase: [...(clean.erase || []), ...live] }); }} />
        {/* סימון המחיקה בזמן הציור (לפני שהלוח מתעדכן) */}
        <svg className="crop-live" viewBox="0 0 1000 1000" preserveAspectRatio="none">{live.map((d, i) => <ellipse key={i} cx={d.x * 1000} cy={d.y * 1000} rx={d.r * 1000} ry={d.r * 1000 * aspect} fill="rgba(229,72,77,.45)" />)}</svg>
      </div>
      <div className="chips">
        <button className={`chip ${clean.edges !== false ? 'on' : ''}`} onClick={() => set({ edges: clean.edges === false })}>ניקוי שוליים{info && clean.edges !== false && info.edgePct > 0 ? ` · ${info.edgePct}%` : ''}</button>
        <button className={`chip ${clean.light !== false ? 'on' : ''}`} onClick={() => set({ light: clean.light === false })}>יישור תאורה</button>
        <button className={`chip ${clean.sharpen !== false ? 'on' : ''}`} onClick={() => set({ sharpen: clean.sharpen === false })}>חידוד</button>
        <span className="sp" style={{ flex: 1 }} />
        <span className="mute" style={{ fontSize: 12.5 }}>מברשת</span>
        {([[0.015, 'קטנה'], [0.03, 'בינונית'], [0.06, 'גדולה']] as const).map(([v, n]) => <button key={v} className={`chip ${brush === v ? 'on' : ''}`} onClick={() => setBrush(v)}>{n}</button>)}
        {erased > 0 && <button className="chip" onClick={() => set({ erase: [] })}>ביטול המחיקות</button>}
      </div>
    </div>
  );
}
