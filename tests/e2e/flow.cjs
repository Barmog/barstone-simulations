// בדיקה מקצה לקצה במצב הדגמה: עריכה, סיבובים, לוחות, DXF, סיכום, מסמכים, אישור לייצור וחתימת לקוח בטלפון.
// הרצה: npm run build && npx vite preview --port 5175 &  ואז  node tests/e2e/flow.cjs
const { chromium, devices } = require('playwright'); const fs = require('fs'); const S = process.argv[2] || require('os').tmpdir(), URL = (process.env.E2E_URL || 'http://localhost:5175/') + '?demo';
let pass = 0, fail = 0; const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log(cond ? '✓' : '✗ FAIL', name, extra); };
(async () => { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, locale: 'he-IL', acceptDownloads: true }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|ERR_|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
  const orders = () => p.evaluate(() => JSON.parse(localStorage.getItem('bs.orders') || '[]'));
  const cur = async () => (await orders()).find((o) => /L עם אי/.test(o.title));
  const step = async (name) => { await p.locator('.steps button', { hasText: name }).click(); await p.waitForTimeout(700); };

  await p.goto(URL); await p.waitForTimeout(3000);
  ok('דף הבית נטען עם לקוחות', await p.locator('.citem').count() > 0);
  await p.locator('.citem').first().click(); await p.click('.ocard >> text=מטבח L עם אי'); await p.waitForTimeout(3500);
  ok('הסטודיו נפתח עם תלת־ממד', await p.locator('canvas').count() > 0 && await p.locator('.steps button').count() === 5);
  // שלב האבן ראשון, ושאלת הבוק־מאץ' חובה: בלי תשובה לא ממשיכים
  ok('הזמנה חדשה נפתחת בשלב האבן', /אבן/.test(await p.locator('.steps button.on').innerText()));
  await p.locator('.steps button', { hasText: 'מידות' }).click(); await p.waitForTimeout(500);
  ok('בלי תשובה על בוק־מאץ׳ לא ממשיכים למידות', /אבן/.test(await p.locator('.steps button.on').innerText()));
  await p.locator('.seg button', { hasText: /^לא$/ }).first().click(); await p.waitForTimeout(600); await step('מידות');
  ok('אחרי התשובה ממשיכים למידות', /מידות/.test(await p.locator('.steps button.on').innerText()));
  const o0 = await cur(), isl0 = o0.project.pieces.find((q) => q.kind === 'island');

  // --- סיבוב חלק בשרטוט: 4 פעמים וחוזר למקום ---
  await p.locator('.plist .pitem', { hasText: 'אי' }).first().click().catch(() => {}); await p.waitForTimeout(400);
  const rotBtn = p.locator('button:has-text("סיבוב ב-90°")').first();
  if (await rotBtn.count()) { for (let i = 0; i < 4; i++) { await rotBtn.click(); await p.waitForTimeout(350); } await p.waitForTimeout(1800);
    const isl = (await cur()).project.pieces.find((q) => q.kind === 'island'); ok('סיבוב חלק בשרטוט: 4 סיבובים מחזירים בדיוק למקום', isl.x === isl0.x && isl.y === isl0.y && isl.w === isl0.w && isl.h === isl0.h, `${isl.x},${isl.y} ${isl.w}×${isl.h}`); }
  else ok('כפתור סיבוב בשרטוט נמצא', false);

  // --- לוחות: בוחרים חלק ומסובבים ---
  const slab = p.locator('.slabs .slab svg').first(); await slab.scrollIntoViewIfNeeded(); const bb = await slab.boundingBox();
  await p.mouse.click(bb.x + bb.width * 0.5, bb.y + bb.height * 0.6); await p.waitForTimeout(500);
  const turnBtn = p.locator('.slabbar button:has-text("סיבוב")');
  ok('לוחות: בחירת חלק מציגה כפתור סיבוב', await turnBtn.count() === 1);
  if (await turnBtn.count()) { const seen = []; for (let i = 0; i < 4; i++) { await turnBtn.click(); await p.waitForTimeout(600); seen.push((await turnBtn.innerText()).replace(/\s+/g, ' ')); }
    ok('לוחות: הסיבוב מתקדם וחוזר ל-0°', /0°/.test(seen[3]) && new Set(seen).size >= 2, seen.join(' | '));
    ok('לוחות: אין חפיפה אחרי הסיבובים', await p.locator('.slabs rect[stroke="#E5484D"]').count() === 0);
    await p.click('text=סידור אוטומטי').catch(() => {}); await p.waitForTimeout(600); }

  // --- בדיקה ונסטינג: הצעות חיסכון + DXF ---
  await step('בדיקה');
  const dl = p.waitForEvent('download', { timeout: 15000 }).catch(() => null); await p.click('text=ייצוא תוכנית החיתוך ל-DXF'); const d = await dl;
  if (d) { const f = S + '/e2e.dxf'; await d.saveAs(f); const t = fs.readFileSync(f, 'utf8'); ok('DXF יורד עם שכבות פתחים, גרונג ואותיות', /CUTOUTS/.test(t) && /MITER45/.test(t) && /\nA \d+x\d+/.test(t) && !/NaN|undefined/.test(t), `${t.length} תווים`); } else ok('DXF יורד', false);
  const slabsBefore = (await cur()).metrics?.slabs;
  const save = p.locator('.issue, [class*="issue"]', { hasText: 'חוסך לוח' }).first();
  if (await save.count()) { const txt = (await save.innerText()).split('\n')[0]; await save.locator('button').first().click(); await p.waitForTimeout(2500); const after = (await cur()).metrics?.slabs;
    ok('הצעת חיסכון: היישום באמת מוריד לוח', after < slabsBefore, `"${txt}" · ${slabsBefore} ← ${after}`);
    await p.keyboard.press('Control+z'); await p.waitForTimeout(2500); ok('ביטול (Ctrl+Z) מחזיר את מספר הלוחות', (await cur()).metrics?.slabs === slabsBefore); }
  else console.log('  (אין הצעת חיסכון במטבח הזה)');

  // --- סיכום: חיבורים מקרוב ---
  await step('סיכום'); await p.waitForSelector('.jshot img', { timeout: 120000 }).catch(() => {});
  const nj = await p.locator('.jshot').count(), ni = await p.locator('.jshot img').count(); ok('סיכום: תקריב לכל חיבור', nj > 0 && ni === nj, `${ni}/${nj}`);
  await p.locator('.jshot').first().click(); await p.waitForTimeout(500); ok('סיכום: תקריב נפתח בגדול', await p.locator('.modal .jbig img').count() === 1);
  await p.locator('.modal button:has-text("הבא")').click(); await p.waitForTimeout(300); ok('סיכום: מעבר לחיבור הבא', /2 \//.test(await p.locator('.modal').innerText())); await p.keyboard.press('Escape');
  ok('סיכום: טבלת מטר רץ עם סכום', /\d+\.\d{2}/.test(await p.locator('section', { hasText: 'מטר רץ לחישוב' }).first().innerText()));

  // --- מסמך ללקוח ---
  await p.click('button:has-text("מסמך ללקוח")'); await p.waitForSelector('.a3', { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(1500);
  const titles = await p.locator('.a3 .a3-head b').allInnerTexts(); ok('מסמך ללקוח: כל העמודים', titles.length >= 6 && titles.some((t) => /חיבורים מקרוב/.test(t)) && titles.some((t) => /פריסת לוחות/.test(t)), `${titles.length} עמודים`);
  await p.waitForFunction(() => document.querySelectorAll('.a3 .ph').length === 0, null, { timeout: 180000 }).catch(() => {});
  ok('מסמך ללקוח: כל התמונות נטענו', await p.locator('.a3 .ph').count() === 0, `${await p.locator('.a3 img').count()} תמונות`);

  // --- קישור ללקוח ---
  await p.click('text=שליחה ללקוח'); await p.waitForTimeout(500); await p.click('text=יצירת קישור · אישור סופי אחרי מדידה'); await p.waitForTimeout(1200);
  const token = await p.evaluate(() => JSON.parse(localStorage.getItem('bs.shares') || '[]')[0]?.token); ok('קישור ללקוח נוצר', !!token); await p.keyboard.press('Escape');

  // --- טופס ייצור ואישור ---
  await p.click('text=טופס ייצור'); await p.waitForTimeout(2500); await p.waitForSelector('.a3', { timeout: 30000 }).catch(() => {});
  const pt = await p.locator('.a3 .a3-head b').allInnerTexts(); ok('טופס ייצור: רשימת חיתוך, חיבורים, תקריבים ופריסה', pt.some((t) => /רשימת חיתוך/.test(t)) && pt.some((t) => /חיבורים מקרוב/.test(t)) && pt.some((t) => /פריסה על הלוח/.test(t)), `${pt.length} עמודים`);
  await p.locator('label:has-text("שם המאשר") input').fill('בודק אוטומטי'); await p.locator('label:has-text("אומתו במדידה") input').check(); await p.click('button:has-text("אישור לייצור")'); await p.waitForTimeout(2500);
  const ap = (await cur()).approval; ok('אישור לייצור נשמר על ההזמנה', !!ap && ap.by === 'בודק אוטומטי', ap ? `מאת ${ap.by}` : '');
  ok('חותמת "מאושר" מופיעה בטופס', /מאושר/.test(await p.locator('.a3').first().innerText()));

  // --- הלקוח בטלפון: דגם אחר, חזרה, סיבוב חלק, חתימה ---
  const m = await b.newContext({ ...devices['iPhone 13'], locale: 'he-IL', storageState: await ctx.storageState() }); const c = await m.newPage(); const cerr = []; c.on('pageerror', (e) => cerr.push(String(e).slice(0, 200)));
  await c.goto(URL + '#/p/' + token); await c.waitForTimeout(6000);
  ok('לקוח: הקישור נפתח עם תלת־ממד', await c.locator('.p-3d canvas').count() > 0 && /כך המטבח שלך ייראה/.test(await c.locator('.p-hero').innerText()));
  const tries = await c.locator('.p-try button').count(); ok('לקוח: דגמים לניסיון', tries > 5, `${tries} דגמים`);
  await c.locator('.p-try button').nth(3).click(); await c.waitForTimeout(2500);
  ok('לקוח: בדגם ניסיון החתימה חסומה', await c.locator('.p-sign button.big').isDisabled() && /דגם לניסיון/.test(await c.locator('.p-stone').innerText()));
  await c.locator('button:has-text("חזרה לדגם שלי")').first().click(); await c.waitForTimeout(2000); ok('לקוח: חזרה לדגם שבהזמנה', /האבן שנבחרה/.test(await c.locator('.p-stone').innerText()));
  await c.waitForSelector('.jshot img', { timeout: 150000 }).catch(() => {}); ok('לקוח: תקריבי חיבורים', await c.locator('.jshot img').count() > 0);
  // סיבוב חלק על הלוח אצל הלקוח
  const cs = c.locator('.p-slabs .slab svg').first(); await cs.scrollIntoViewIfNeeded(); const cb = await cs.boundingBox(); await c.mouse.click(cb.x + cb.width * 0.5, cb.y + cb.height * 0.6); await c.waitForTimeout(500);
  const ct = c.locator('.slabbar button:has-text("סיבוב")'); if (await ct.count()) { await ct.click(); await c.waitForTimeout(800); }
  const overlapNote = await c.locator('.p-card .note.err').count();
  await c.locator('.p-sign input.input').fill('ישראל ישראלי'); const pad = c.locator('.sigpad canvas'); await pad.scrollIntoViewIfNeeded(); const pb = await pad.boundingBox();
  await c.mouse.move(pb.x + 30, pb.y + 40); await c.mouse.down(); for (let i = 0; i < 12; i++) await c.mouse.move(pb.x + 30 + i * 18, pb.y + 40 + (i % 2 ? 25 : -10)); await c.mouse.up();
  const chks = c.locator('.p-sign input[type=checkbox]'), nchk = await chks.count(); await chks.nth(nchk - 1).check(); await c.waitForTimeout(300);
  if (nchk > 1) { ok('לקוח: בלי לסמן קנט וכיור בנוי החתימה חסומה', await c.locator('.p-sign button.big').isDisabled(), `${nchk - 1} פרטים`); for (let i = 0; i < nchk - 1; i++) await chks.nth(i).check(); await c.waitForTimeout(300); }
  if (overlapNote) { await c.click('text=חזרה למיקום שהצענו'); await c.waitForTimeout(600); }
  ok('לקוח: כפתור החתימה פעיל', !(await c.locator('.p-sign button.big').isDisabled()));
  await c.locator('.p-sign button.big').click(); await c.waitForTimeout(2500);
  ok('לקוח: החתימה התקבלה', /אושר ונחתם/.test(await c.locator('.p-hero').innerText()));
  const sh = await c.evaluate((t) => JSON.parse(localStorage.getItem('bs.shares') || '[]').find((x) => x.token === t), token);
  ok('החתימה נשמרה עם שם וחתימה', !!sh?.signed_at && sh.signer_name === 'ישראל ישראלי' && String(sh.signature).startsWith('data:image/png'));
  const man = Object.values((await c.evaluate(() => JSON.parse(localStorage.getItem('bs.orders') || '[]').find((o) => /L עם אי/.test(o.title)))).project.manual || {});
  console.log('  סידור שנחתם:', JSON.stringify(man).slice(0, 160));
  await c.reload(); await c.waitForTimeout(4000); ok('לקוח: אחרי רענון הקישור מציג "אושר", בלי אפשרות לחתום שוב', /אושר ונחתם/.test(await c.locator('.p-hero').innerText()) && await c.locator('.sigpad').count() === 0);
  ok('לקוח: בלי שגיאות בדפדפן', cerr.length === 0, cerr.join(' ; '));

  // --- טלפון: הסטודיו נפתח גם במסך קטן ---
  const ms = await m.newPage(); await ms.goto(URL); await ms.waitForTimeout(2500); await ms.locator('.citem').first().click(); await ms.click('.ocard >> text=מטבח ישר'); await ms.waitForTimeout(3500); await ms.locator('.seg button', { hasText: /^לא$/ }).first().click().catch(() => {}); await ms.waitForTimeout(500);
  ok('טלפון: הסטודיו נפתח עם לשוניות הדמיה / שרטוט / לוחות', await ms.locator('.vtabs button').count() === 3);
  await ms.locator('.vtabs button', { hasText: 'לוחות' }).click(); await ms.waitForTimeout(800); ok('טלפון: תצוגת לוחות', await ms.locator('.slabs .slab').count() > 0);

  ok('צוות: בלי שגיאות בדפדפן לאורך כל המסלול', errs.length === 0, [...new Set(errs)].join(' ; '));
  console.log(`\n${pass} עברו, ${fail} נכשלו`); await b.close(); process.exit(fail ? 1 : 0); })().catch((e) => { console.log('✗ FAIL הבדיקה נעצרה:', String(e).slice(0, 400)); console.log(`\n${pass} עברו, ${fail + 1} נכשלו`); process.exit(1); });
