// כמויות מההדמיה מול ההזמנה ב-Odoo: השוואה, עדכון מטרים בהצעת מחיר (באישור מפורש), ופירוט כהערה בהזמנה.
import { useEffect, useState } from 'react';
import { Project } from '../core/model';
import { NestResult } from '../core/nesting';
import { factorHe, runningMeters } from '../core/pricing';
import { OdooLines, odoo } from '../data/odoo';
import { Modal } from './Home';
import { cm } from './util';

const nis = (v: number) => `₪${Math.round(v).toLocaleString('he-IL')}`;
const STATE_HE: Record<string, string> = { draft: 'הצעת מחיר', sent: 'הצעת מחיר שנשלחה', sale: 'הזמנה מאושרת', done: 'נעולה', cancel: 'מבוטלת' };

/** הכמויות שההדמיה מחשבת, בצורה שמשווים מול שורות ההזמנה. */
export function simQuantities(project: Project, nest: NestResult | null) {
  const rm = runningMeters(project), built = project.cutouts.filter((c) => c.kind === 'sink' && c.built);
  return { rm, meters: Math.round(rm.total * 100) / 100, builtSingle: built.filter((c) => !c.bowls || c.bowls === 'single').length, builtDouble: built.filter((c) => c.bowls && c.bowls !== 'single').length, slabs: nest?.metrics.slabs ?? 0 };
}

/** הפירוט שנשלח כהערה להזמנה (טקסט פשוט: Odoo מציג אותו כמו שהוא). */
export function quantitiesNote(project: Project, nest: NestResult | null, stoneName: string): string {
  const q = simQuantities(project, nest), L: string[] = ['כמויות מההדמיה (Barstone הדמיות)', `דגם: ${stoneName || '—'} · עובי ${project.thickness} מ"מ · ${q.slabs} לוחות ${cm(project.slabW)}×${cm(project.slabH)}`, `מטר רץ לחישוב: ${q.meters.toFixed(2)}`];
  for (const r of q.rm.rows) L.push(`• ${r.name}: ${cm(r.len)}×${cm(r.wid)} ס"מ · ${factorHe(r.factor)} · ${r.rm.toFixed(2)}`);
  if (q.rm.extras.length) L.push('תוספות: ' + q.rm.extras.map((x) => `${x.name} ${x.qty} ${x.unit}`).join(' · '));
  return L.join('\n');
}

export function OdooQty({ orderId, odooId, odooName, project, nest, stoneName, onToast }: { orderId: string; odooId: number; odooName?: string | null; project: Project; nest: NestResult | null; stoneName: string; onToast: (t: string) => void }) {
  const [open, setOpen] = useState(false), [data, setData] = useState<OdooLines | null>(null), [err, setErr] = useState(''), [busy, setBusy] = useState<'' | 'load' | 'set' | 'note'>(''), [sure, setSure] = useState(false);
  const q = simQuantities(project, nest);
  const load = async () => { setBusy('load'); setErr(''); try { setData(await odoo.lines(odooId)); } catch (e) { setErr((e as Error).message); } setBusy(''); };
  useEffect(() => { if (open) { setSure(false); load(); } }, [open, orderId]);
  const stones = data?.lines.filter((l) => l.stone) || [], line = stones.length === 1 ? stones[0] : null, inOrder = stones.reduce((s, l) => s + l.qty, 0);
  const diff = data ? Math.round((q.meters - inOrder) * 100) / 100 : 0;
  const sinks = (re: RegExp) => (data?.lines || []).filter((l) => re.test(l.product)).reduce((s, l) => s + l.qty, 0);
  const oSingle = sinks(/כיור בנוי(?! כפול)/), oDouble = sinks(/כיור בנוי כפול/);
  const newSub = line ? q.meters * line.price * (1 - line.discount / 100) : 0;
  const setMeters = async () => {
    if (!line) return; setBusy('set'); setErr('');
    try { const r = await odoo.setMeters(odooId, line.id, q.meters); onToast(`ההזמנה ב-Odoo עודכנה: ${r.before} ← ${r.qty} מטר`); setSure(false); await load(); } catch (e) { setErr((e as Error).message); }
    setBusy('');
  };
  const sendNote = async () => { setBusy('note'); setErr(''); try { await odoo.note(odooId, quantitiesNote(project, nest, stoneName)); onToast('הפירוט נשלח להזמנה ב-Odoo'); } catch (e) { setErr((e as Error).message); } setBusy(''); };
  const Row = ({ name, a, b, unit }: { name: string; a: number; b: number; unit: string }) => { const d = Math.round((b - a) * 100) / 100; return (
    <tr><td>{name}</td><td className="mono">{a ? +a.toFixed(2) : '—'}</td><td className="mono"><b>{b ? +b.toFixed(2) : '—'}</b></td><td className="mono" style={{ color: d ? '#B4541F' : '#2E7D4F' }}>{d ? `${d > 0 ? '+' : ''}${d} ${unit}` : '✓ תואם'}</td></tr>
  ); };
  return (
    <>
      <button className="btn" onClick={() => setOpen(true)}>כמויות להזמנה ב-Odoo{odooName ? ` · ${odooName}` : ''}</button>
      {open && <Modal title={`כמויות · הזמנה ${data?.order.name || odooName || ''}`} onClose={() => setOpen(false)} wide>
        <div className="oq">
          {busy === 'load' && !data && <div className="row"><span className="spin dark" /><span className="mute">קורא את ההזמנה מ-Odoo…</span></div>}
          {err && <div className="note err">{err}</div>}
          {data && <>
            <div className="mute" style={{ fontSize: 13 }}>{STATE_HE[data.order.state] || data.order.state} · סה"כ בהזמנה {nis(data.order.total)} כולל מע"מ</div>
            <table className="rm oqt"><thead><tr><th /><th>בהזמנה</th><th>בהדמיה</th><th>הפרש</th></tr></thead><tbody>
              <Row name={`מטר רץ${stones.length ? ` · ${stones.map((l) => l.product).join(' + ')}` : ''}`} a={inOrder} b={q.meters} unit="מ'" />
              {(q.builtSingle > 0 || oSingle > 0) && <Row name="כיור בנוי יחיד" a={oSingle} b={q.builtSingle} unit="" />}
              {(q.builtDouble > 0 || oDouble > 0) && <Row name="כיור בנוי כפול" a={oDouble} b={q.builtDouble} unit="" />}
            </tbody></table>
            <div className="mute" style={{ fontSize: 12.5 }}>בהדמיה: {stoneName || '—'} · {q.slabs} לוחות{q.rm.extras.length ? ` · ${q.rm.extras.map((x) => `${x.name} ${x.qty} ${x.unit}`).join(' · ')}` : ''}</div>
            {!stones.length && <div className="note">אין בהזמנה שורת אבן (מוצר מקטגוריית דגמי שיש). מוסיפים את הדגם בהזמנה ב-Odoo, ואז אפשר לעדכן מכאן את המטרים.</div>}
            {stones.length > 1 && <div className="note">יש בהזמנה {stones.length} שורות אבן, ולכן המטרים לא מתעדכנים אוטומטית. אפשר לשלוח את הפירוט כהערה.</div>}
            {line && Math.abs(diff) >= 0.01 && (data.order.editable ? (sure ? (
              <div className="note">
                <b>לעדכן את ההזמנה ב-Odoo ל-{q.meters.toFixed(2)} מטר?</b>
                <div>שורת האבן תשתנה מ-{nis(line.subtotal)} ל-{nis(newSub)} לפני מע"מ ({line.qty} ← {q.meters.toFixed(2)} מ' × {nis(line.price)}{line.discount ? `, הנחה ${line.discount}%` : ''}). השינוי נרשם בהיסטוריית ההזמנה.</div>
                <div className="row" style={{ marginTop: 8, gap: 8 }}><button className="btn primary sm" disabled={!!busy} onClick={setMeters}>{busy === 'set' ? <span className="spin" /> : 'כן, לעדכן'}</button><button className="btn sm" onClick={() => setSure(false)}>ביטול</button></div>
              </div>
            ) : <button className="btn primary" onClick={() => setSure(true)}>עדכון המטרים בהזמנה: {line.qty} ← {q.meters.toFixed(2)}</button>)
              : <div className="note">ההזמנה כבר מאושרת ב-Odoo, ולכן הכמות לא משתנה מכאן. אפשר לשלוח את הפירוט כהערה, ולעדכן ב-Odoo.</div>)}
            {(q.builtSingle !== oSingle || q.builtDouble !== oDouble) && <div className="note">מספר הכיורים הבנויים שונה בין ההדמיה להזמנה. את שורת הכיור מעדכנים ב-Odoo (יש לה מחיר משלה).</div>}
            <button className="btn" disabled={!!busy} onClick={sendNote}>{busy === 'note' ? <span className="spin dark" /> : 'שליחת הפירוט המלא כהערה בהזמנה'}</button>
            <details><summary className="mute" style={{ fontSize: 12.5, cursor: 'pointer' }}>מה יישלח בהערה</summary><pre className="oq-pre">{quantitiesNote(project, nest, stoneName)}</pre></details>
          </>}
        </div>
      </Modal>}
    </>
  );
}
