// שליחה ללקוח לאישור: קישור אישי (בוואטסאפ או בהעתקה), ומעקב — נשלח · נצפה · אושר ונחתם.
import { useEffect, useState } from 'react';
import { Order, Share, isDemoOnLive, repo, stageOf } from '../data/repo';
import { odoo } from '../data/odoo';
import { Project, ShareStage, STAGE_HE, changedSincePre, confirmItems } from '../core/model';
import { approvalHash } from '../core/approval';
import { runningMeters } from '../core/pricing';
import { useStore } from '../store';
import { Modal } from './Home';

// בדמו הקישור נשאר בדמו (אחרת הוא נפתח מול המערכת האמיתית ולא נמצא)
export const shareUrl = (token: string) => `${location.origin}${location.pathname}${isDemoOnLive ? '?demo' : ''}#/p/${token}`;
const when = (s?: string | null) => (s ? new Date(s).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' }) : '');

/** מצב ההדמיה נרשם על ההזמנה ב-Odoo (סטטוס, הקישור של הלקוח ומטר רץ) — כך איציק והצוות רואים אותו שם.
 *  נשלח רק כשמשהו השתנה. שקט לגמרי: תקלה כאן לא מפריעה לעבודה. */
export async function syncOdooSim(order?: Order | null, project?: Project | null) {
  try {
    if (!order?.odoo_id || !project || !odoo.available() || isDemoOnLive) return;
    const list = await repo.shares(order.id), signed = list.find((x) => x.signed_at && stageOf(x) === 'final'), cur = signed || list[0];
    const status = order.approval && order.approval.hash === approvalHash(project) ? 'approved' : signed ? 'signed' : cur ? 'sent' : 'draft';
    const link = cur ? shareUrl(cur.token) : '', meters = Math.round(runningMeters(project).total * 100) / 100;
    const key = JSON.stringify([status, link, meters]), slot = `bs.osim.${order.id}`;
    if (localStorage.getItem(slot) === key) return;
    const r = await odoo.simState(order.odoo_id, status, link, meters); if (r.ok) localStorage.setItem(slot, key);
  } catch { /* Odoo לא זמין או שהמודול עוד לא עודכן — ננסה שוב בפעם הבאה */ }
}

/** הקישור האחרון של ההזמנה (למסמך ולסטודיו). */
export function useShares(orderId?: string) {
  const [list, setList] = useState<Share[]>([]);
  const load = () => { if (orderId) repo.shares(orderId).then(setList).catch(() => setList([])); };
  useEffect(load, [orderId]);
  // signed = האישור הסופי (אחרי המדידה) — הוא שקובע לייצור ולמסמך; pre = הקישור של לפני המדידה
  const fin = list.filter((x) => stageOf(x) === 'final'), pre = list.filter((x) => stageOf(x) === 'pre');
  return { list, signed: fin.find((x) => x.signed_at), preSigned: pre.find((x) => x.signed_at), cur: { pre: pre[0], final: fin[0] }, reload: load };
}

const STAGE_INFO: Record<ShareStage, { n: number; what: string; after: string }> = {
  pre: { n: 1, what: 'הלקוח מאשר את העיצוב, האבן, גובה הקנט וסוג הכיור הבנוי. אחרי האישור יוצאים למדידה.', after: 'אחרי המדידה' },
  final: { n: 2, what: 'אחרי המדידה הלקוח חותם על המידות הסופיות, כולל מידות הכיור הבנוי. רק אחרי החתימה הזאת ההזמנה יכולה לצאת למפעל.', after: '' },
};

function StageBox({ stage, cur, busy, locked, warn, onCreate, title, phone }: { stage: ShareStage; cur?: Share; busy: boolean; locked?: string; warn?: string[]; onCreate: () => void; title: string; phone?: string | null }) {
  const setToast = useStore((s) => s.setToast), info = STAGE_INFO[stage], url = cur ? shareUrl(cur.token) : '';
  const msg = stage === 'pre'
    ? `שלום, מצורפת ההדמיה של ${title} מ-Barstone לאישור לפני המדידה: העיצוב, האבן, גובה הקנט וסוג הכיור. אחרי האישור נתאם מדידה. ${url}`
    : `שלום, אחרי המדידה — אלה המידות הסופיות של ${title}. אפשר לעבור על ההדמיה ולאשר בחתימה, ואז ההזמנה יוצאת לייצור: ${url}`;
  const wa = `https://wa.me/${(phone || '').replace(/\D/g, '').replace(/^0/, '972')}?text=${encodeURIComponent(msg)}`;
  const done = !!cur?.signed_at, state = done ? 'done' : cur ? 'sent' : 'idle';
  return (
    <div className={`stagebox ${state}`}>
      <div className="stagehead"><i>{done ? '✓' : info.n}</i><div><b>שלב {info.n} · {STAGE_HE[stage]}</b><small>{info.what}</small></div></div>
      {!!warn?.length && <div className="note err"><b>השתנה אחרי שהלקוח אישר:</b>{warn.map((t) => <div key={t}>• {t}</div>)}צריך לשלוח לו קישור חדש לשלב הזה.</div>}
      {cur ? <>
        {!done && <><div className="sharebox"><input className="input mono" readOnly value={url} onFocus={(e) => e.target.select()} /><button className="btn" onClick={() => navigator.clipboard?.writeText(url).then(() => setToast('הקישור הועתק'))}>העתקה</button></div>
          <div className="row"><a className="btn primary" href={wa} target="_blank" rel="noreferrer">שליחה בוואטסאפ</a><a className="btn" href={url} target="_blank" rel="noreferrer">פתיחה כמו הלקוח</a></div></>}
        <ol className="track">
          <li className="on"><b>נשלח</b><span>{when(cur.created_at)}</span></li>
          <li className={cur.viewed_at ? 'on' : ''}><b>נצפה</b><span>{when(cur.viewed_at) || 'עוד לא נפתח'}</span></li>
          <li className={done ? 'on' : ''}><b>אושר ונחתם</b><span>{done ? `${cur.signer_name} · ${when(cur.signed_at)}` : 'ממתין'}</span></li>
        </ol>
        {done && !!cur.confirmed?.length && <div className="note"><b>הלקוח אישר במפורש:</b>{cur.confirmed.map((t) => <div key={t}>✓ {t}</div>)}</div>}
        {done && (cur.layout_changed || cur.customer_note) && <div className="note">{cur.layout_changed ? 'הלקוח שינה את מיקום החלקים על הלוח, והסידור שבחר נשמר בהזמנה.' : ''}{cur.customer_note ? ` הערת הלקוח: "${cur.customer_note}"` : ''}</div>}
        {cur.signature && <img className="sigimg" src={cur.signature} alt="חתימת הלקוח" />}
        <div className="row"><small className="mute">{done ? '' : `בתוקף עד ${new Date(cur.expires_at).toLocaleDateString('he-IL')}. שינויים בהזמנה מופיעים ללקוח בקישור הקיים.`}</small><span className="sp" /><button className="link" disabled={busy} onClick={onCreate}>קישור חדש</button></div>
      </> : <>
        {locked && <small className="mute">{locked}</small>}
        <div className="row"><button className={`btn ${locked ? '' : 'primary'}`} disabled={busy} onClick={onCreate}>{busy ? <span className="spin" /> : `יצירת קישור · ${STAGE_HE[stage]}`}</button></div>
      </>}
    </div>
  );
}

export function ShareModal({ orderId, title, phone, onClose }: { orderId: string; title: string; phone?: string | null; onClose: () => void }) {
  const { cur, preSigned, reload } = useShares(orderId), flush = useStore((s) => s.flush), setToast = useStore((s) => s.setToast), project = useStore((s) => s.project);
  const [busy, setBusy] = useState<ShareStage | null>(null);
  async function create(stage: ShareStage) {
    setBusy(stage);
    try { await flush(); await repo.createShare(orderId, stage); reload(); const st = useStore.getState(); void syncOdooSim(st.order, st.project); } catch (e) { setToast(`לא נוצר קישור: ${(e as Error).message}`); }
    setBusy(null);
  }
  // שינוי בקנט או בסוג הכיור אחרי שהלקוח אישר לפני המדידה — מסמנים, כדי שלא ייצא לייצור משהו שהוא לא אישר
  const stale = project && cur.pre?.signed_at ? changedSincePre(project, cur.pre.confirmed) : [];
  const preNeeded = !!project && confirmItems(project, 'pre').length > 0;
  return (
    <Modal title="שליחה ללקוח לאישור" onClose={onClose}>
      <p className="mute" style={{ margin: 0 }}>שני אישורים בקישור אישי: לפני המדידה ואחריה. בכל אחד הלקוח רואה את המטבח בתלת־ממד, בוחר איפה יעבור הגיד, מסמן את הפרטים ומאשר בחתימה.</p>
      <div className="stages">
        <StageBox stage="pre" cur={cur.pre} busy={busy === 'pre'} warn={stale} onCreate={() => create('pre')} title={title} phone={phone} />
        <StageBox stage="final" cur={cur.final} busy={busy === 'final'} onCreate={() => create('final')} title={title} phone={phone}
          locked={!preSigned && preNeeded ? 'עדיף אחרי שהלקוח אישר את שלב 1 ואחרי המדידה. אפשר גם עכשיו, אם המידות כבר סופיות.' : undefined} />
      </div>
    </Modal>
  );
}
