// הקישור של הלקוח: ההדמיה שלו בתלת־ממד, בחירת המקום שבו יעבור הגיד על הלוח האמיתי, ואישור בחתימה דיגיטלית.
// בלי התחברות — רק הטוקן שבקישור. שום דבר לא נשמר עד שהלקוח מאשר.
import { useEffect, useRef, useState } from 'react';
import { PortalData, repo, stageOf, stoneLabel } from '../data/repo';
import { FINISH_HE, stoneFinish } from '../data/lucente';
import { CUT_HE, STAGE_HE, confirmItems, isVertical, letter } from '../core/model';
import { useStore } from '../store';
import { View3D } from './View3D';
import { Slabs } from './Slabs';
import { asset, cm, useStone } from './util';
import { JointShots, jointRows, useJointShots } from './Production';

const VEINS = 'ההדמיה להמחשה בלבד. מיקום, כיוון וגוון הגידים משתנים מלוח ללוח, ואין התחייבות לגידים.', LAYOUT = 'מיקום החלקים על הלוח שבחרתי ייחשב כהעדפה; ייתכנו התאמות קטנות לפי הלוח שיגיע בפועל.';
const TERMS = {
  pre: [VEINS, 'המידות בהדמיה משוערות. אחרי האישור נתאם מדידה בבית, ואת המידות הסופיות אאשר בחתימה נוספת לפני החיתוך.', LAYOUT],
  final: [VEINS, 'המידות בהדמיה הן המידות שנמדדו אצלי בבית, ולפיהן ייחתך המשטח.', LAYOUT],
};

function SignaturePad({ onChange }: { onChange: (png: string | null) => void }) {
  const cv = useRef<HTMLCanvasElement>(null), drawing = useRef(false), dirty = useRef(false);
  useEffect(() => {
    const c = cv.current!, r = c.getBoundingClientRect(), k = Math.min(devicePixelRatio || 1, 2);
    c.width = r.width * k; c.height = r.height * k; const g = c.getContext('2d')!; g.scale(k, k); g.lineWidth = 2.2; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#1b1a18';
  }, []);
  const pt = (e: React.PointerEvent) => { const r = cv.current!.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
  return (
    <div className="sigpad">
      <canvas ref={cv} onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); drawing.current = true; const g = cv.current!.getContext('2d')!, [x, y] = pt(e); g.beginPath(); g.moveTo(x, y); }}
        onPointerMove={(e) => { if (!drawing.current) return; const g = cv.current!.getContext('2d')!, [x, y] = pt(e); g.lineTo(x, y); g.stroke(); dirty.current = true; }}
        onPointerUp={() => { drawing.current = false; if (dirty.current) onChange(cv.current!.toDataURL('image/png')); }} />
      <span className="sig-hint">חתמו כאן באצבע או בעכבר</span>
      <button className="link" onClick={() => { const c = cv.current!; c.getContext('2d')!.clearRect(0, 0, c.width, c.height); dirty.current = false; onChange(null); }}>ניקוי</button>
    </div>
  );
}

export function Portal({ token }: { token: string }) {
  const [data, setData] = useState<PortalData | null>(null), [err, setErr] = useState('');
  const project = useStore((s) => s.project), nest = useStore((s) => s.nest), stone = useStone();
  const [name, setName] = useState(''), [sig, setSig] = useState<string | null>(null), [agree, setAgree] = useState(false), [oks, setOks] = useState<Record<string, boolean>>({}), [note, setNote] = useState('');
  // קנט וכיור בנוי: הלקוח מסמן כל אחד בנפרד לפני החתימה. מה שכבר אישר לפני המדידה (ולא השתנה) מסומן מראש.
  const stage = stageOf(data?.share), prevOk = data?.prev?.confirmed || [];
  const items = project ? confirmItems(project, stage).map((x) => ({ ...x, already: stage === 'final' && prevOk.includes(x.text) })) : [], allOk = items.every((x) => x.already || oks[x.id]);
  const [busy, setBusy] = useState(false), [signed, setSigned] = useState<{ at: string; name: string; sig: string } | null>(null);
  const original = useRef<string>(''), origStone = useRef<unknown>(null), stones = useStore((s) => s.stones);
  const { shots: jshots } = useJointShots(project, nest, stone.url, project ? stoneFinish(project, stone.en) : 'polished', 1000, 660);

  useEffect(() => {
    useStore.getState().loadStones();
    repo.portal<PortalData>({ mode: 'get', token }).then((d) => {
      setData(d); original.current = JSON.stringify(d.order.project.manual || {}); origStone.current = d.order.project.stoneId ?? null;
      useStore.getState().openPortal({ ...d.order, customer_id: '', stone_id: null, metrics: {}, created_at: d.order.updated_at } as never);
      if (d.share.signed_at) setSigned({ at: d.share.signed_at, name: d.share.signer_name || '', sig: d.share.signature || '' });
      setName(d.customer.name);
    }).catch((e) => setErr((e as Error).message));
  }, [token]);

  if (err) return <div className="login"><div className="box glass"><img className="plogo" src={asset('logo.png')} alt="Barstone" /><h1>לא הצלחנו לפתוח את הקישור</h1><p className="mute">{err}</p></div></div>;
  if (!data || !project) return <div className="login"><div className="spin dark" /></div>;

  const changed = JSON.stringify(project.manual || {}) !== original.current, overlap = !!nest?.overlaps?.length;
  const flat = project.pieces.filter((p) => !isVertical(p)), sinks = project.cutouts.filter((c) => c.kind === 'sink');
  // "נסו דגם אחר": תצוגה בלבד אצל הלקוח — ההזמנה לא משתנה, וחותמים רק על הדגם שבהזמנה
  const trying = String(project.stoneId ?? '') !== String(origStone.current ?? ''), others = stones.filter((x) => x.hasImage !== false && x.url).slice(0, 60);
  const tryStone = (id: unknown) => useStore.getState().apply((p) => ({ ...p, stoneId: id as never }));
  const askFor = () => { const t = `מעוניין/ת לקבל הצעה גם לדגם ${stoneLabel(stone)}.`; setNote((n) => (n.includes(t) ? n : (n ? n + ' ' : '') + t)); useStore.getState().setToast('הבקשה נוספה להערה לנציג, ותישלח עם האישור'); };
  const reset = () => useStore.getState().apply((p) => ({ ...p, manual: JSON.parse(original.current) }));
  async function sign() {
    if (!sig || !agree || !allOk || name.trim().length < 2 || overlap || trying) return; setBusy(true);
    try {
      const r = await repo.portal<{ signed_at: string }>({ mode: 'sign', token, name: name.trim(), signature: sig, note, manual: project!.manual || {}, confirmed: items.map((x) => x.text) });
      setSigned({ at: r.signed_at, name: name.trim(), sig }); scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) { useStore.getState().setToast((e as Error).message); }
    setBusy(false);
  }

  return (
    <div className="portal">
      <header className="p-head"><img src={asset('logo.png')} alt="Barstone" /><span className="sp" /><span className="mute">{data.order.order_no ? `הזמנה ${data.order.order_no}` : ''}</span></header>
      <section className="p-hero">
        <span className="eyebrow">ההדמיה שלך · {STAGE_HE[stage]}</span>
        <ol className="p-steps"><li className={stage === 'final' || signed ? 'on' : 'cur'}><i>{stage === 'final' || signed ? '✓' : '1'}</i>לפני מדידה<small>עיצוב, קנט וסוג כיור</small></li><li className={stage === 'pre' ? '' : signed ? 'on' : 'cur'}><i>{stage === 'final' && signed ? '✓' : '2'}</i>אחרי מדידה<small>המידות הסופיות</small></li></ol>
        <h1>{data.customer.name ? `${data.customer.name}, ` : ''}כך המטבח שלך ייראה</h1>
        <p className="mute">{data.order.title}{data.customer.address ? ` · ${data.customer.address}` : ''}</p>
        {signed && <div className="p-ok"><b>✓ אושר ונחתם</b><span>{signed.name} · {new Date(signed.at).toLocaleString('he-IL')}</span></div>}
      </section>

      <section className="p-3d"><View3D /></section>
      <p className="p-tip">אפשר לסובב את המטבח באצבע, להתקרב ולבחור זווית. כפתור "כיור" מתקרב לאזור הכיור.</p>

      <section className="p-card">
        <div className="p-stone"><i style={{ backgroundImage: `url("${stone.thumb || stone.url}")` }} /><div><span className="eyebrow">{trying ? 'דגם לניסיון (לא בהזמנה)' : 'האבן שנבחרה'}</span><b>{stoneLabel(stone)}</b><small>{FINISH_HE[stoneFinish(project, stone.en)]} · {project.thickness} מ"מ · {project.apronH ? `קנט ${cm(project.apronH)} ס"מ` : 'קנט ישר'}</small></div></div>
        <div className="p-facts">
          {flat.map((p) => <div key={p.id}><b>{letter(project.pieces.indexOf(p))}</b><span>{p.name}</span><small className="mono">{cm(Math.max(p.w, p.h))}×{cm(Math.min(p.w, p.h))} ס"מ</small></div>)}
          {sinks.map((c) => <div key={c.id}><b>⌂</b><span>{c.built ? 'כיור בנוי מאבן' : 'כיור'}{c.drainCover ? ' עם ונטיל' : ''}</span><small className="mono">{cm(c.w)}×{cm(c.h)}</small></div>)}
          {project.cutouts.filter((c) => c.kind === 'cooktop').map((c) => <div key={c.id}><b>◎</b><span>{CUT_HE[c.kind]}</span><small className="mono">{cm(c.w)}×{cm(c.h)}</small></div>)}
        </div>
      </section>

      {!signed && others.length > 1 && <section className="p-card">
        <span className="eyebrow">רוצים להשוות?</span>
        <h2>נסו דגם אחר במטבח שלכם</h2>
        <p className="mute">בוחרים דגם, וההדמיה למעלה מתחלפת מיד. זו תצוגה בלבד: ההזמנה לא משתנה.</p>
        <div className="p-try">{others.map((x) => <button key={String(x.id)} className={String(x.id) === String(project.stoneId ?? '') ? 'on' : ''} onClick={() => { tryStone(x.id); scrollTo({ top: 0, behavior: 'smooth' }); }}><i style={{ backgroundImage: `url("${x.thumb || x.url}")` }} /><span>{x.name}</span>{String(x.id) === String(origStone.current ?? '') && <em>הדגם שלי</em>}</button>)}</div>
        {trying && <div className="note"><b>מוצג עכשיו: {stoneLabel(stone)}</b> (לא הדגם שבהזמנה).
          <div className="row" style={{ gap: 8, marginTop: 8, flexWrap: 'wrap' }}><button className="btn sm primary" onClick={() => tryStone(origStone.current)}>חזרה לדגם שלי</button><button className="btn sm" onClick={askFor}>אהבתי, לבקש הצעה לדגם הזה</button></div></div>}
      </section>}

      {jointRows(project, nest).some((r) => r.focus) && <section className="p-card">
        <span className="eyebrow">החיבורים מקרוב</span>
        <h2>כך ייראו החיבורים</h2>
        <p className="mute">בכל מקום ששני חלקים נפגשים יש קו הדבקה דק בגוון האבן. הנה כל חיבור מקרוב.</p>
        <JointShots project={project} nest={nest} shots={jshots} max={9} />
      </section>}

      {nest && nest.slabs.length > 0 && <section className="p-card">
        <span className="eyebrow">איפה יעבור הגיד</span>
        <h2>בחרו את החלק היפה בלוח</h2>
        <p className="mute">זו תמונת הלוח האמיתית, וכל חלק מסומן במקום שממנו ייחתך. {signed ? '' : 'גררו חלק כדי להזיז אותו על הלוח, וההדמיה למעלה תתעדכן מיד.'}</p>
        <div className="p-slabs"><Slabs readOnly={!!signed} /></div>
        {overlap && !signed && <div className="note err">שני חלקים חופפים או שחלק יוצא מהלוח. מזיזים אותו למקום פנוי, או לוחצים "חזרה למיקום שהצענו".</div>}
        {changed && !signed && <div className="row"><span className="mute">שיניתם את המיקום.</span><span className="sp" /><button className="btn sm" onClick={reset}>חזרה למיקום שהצענו</button></div>}
      </section>}

      <section className="p-card p-sign">
        <span className="eyebrow">אישור</span>
        {signed ? <>
          <h2>{stage === 'pre' ? 'תודה, העיצוב אושר' : 'תודה, ההדמיה אושרה'}</h2>
          <p className="mute">{stage === 'pre' ? 'השלב הבא: נציג Barstone יתאם איתכם מדידה. אחרי המדידה תקבלו קישור עם המידות הסופיות לאישור אחרון.' : 'קיבלנו את האישור, וההזמנה עוברת להכנה לייצור. נציג Barstone ימשיך איתכם.'}</p>
          <div className="sig-done"><img src={signed.sig} alt="חתימה" /><span>{signed.name} · {new Date(signed.at).toLocaleDateString('he-IL')}</span></div>
        </> : <>
          <h2>{stage === 'pre' ? 'מאשרים את העיצוב לפני המדידה?' : 'מאשרים את המידות הסופיות?'}</h2>
          {data.prev && stage === 'final' && <div className="note">✓ אישרתם לפני המדידה ({data.prev.signer_name}, {new Date(data.prev.signed_at).toLocaleDateString('he-IL')}). עכשיו נשאר לאשר את המידות שנמדדו.</div>}
          <ul className="terms">{TERMS[stage].map((t) => <li key={t}>{t}</li>)}</ul>
          <label className="field"><span>שם מלא</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" /></label>
          <label className="field"><span>הערה לנציג (לא חובה)</span><textarea className="input" rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          {trying && <div className="note">מוצג עכשיו דגם אחר. החתימה היא על הדגם שבהזמנה, ולכן קודם <button className="link" onClick={() => tryStone(origStone.current)}>חוזרים לדגם שלי</button>.</div>}
          {items.length > 0 && <div className="p-confirm">
            <b>{stage === 'pre' ? 'מה מאשרים עכשיו. מסמנים כל אחד:' : 'פרטים שנכנסים לייצור כמו שהם. מסמנים כל אחד:'}</b>
            {items.map((x) => <label key={x.id} className={`row chk ${x.already ? 'already' : ''}`}><input type="checkbox" checked={x.already || !!oks[x.id]} disabled={x.already} onChange={(e) => setOks({ ...oks, [x.id]: e.target.checked })} /><span><small>{x.title}{x.already ? ' · אושר לפני המדידה' : ''}</small>{x.text}</span></label>)}
          </div>}
          <SignaturePad onChange={setSig} />
          <label className="row chk"><input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />קראתי ואני מאשר/ת את {stage === 'pre' ? 'העיצוב' : 'ההדמיה והמידות'}{changed ? ' ואת מיקום החלקים שבחרתי' : ''}</label>
          <button className="btn primary big" disabled={!sig || !agree || !allOk || name.trim().length < 2 || busy || overlap || trying} onClick={sign}>{busy ? <span className="spin" /> : 'אישור וחתימה'}</button>
        </>}
      </section>
      <footer className="p-foot">Barstone · משטחי אבן ופורצלן</footer>
    </div>
  );
}
