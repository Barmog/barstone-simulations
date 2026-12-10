// דגמי קטלוג LUCENTE שתמונת הלוח שלהם מגיעה עם האתר (public/slabs). משמש את מצב ההדגמה.
// השמות לפי "LUCENTE Catalog - Final Digital Viewing" שבדרייב; השם הקודם (נובו) לפי "שמות חדשים לדגמי שיש" (עמודה A).
// שימו לב: מזהה הדגם בדמו הוא המיקום ברשימה (lu0, lu1…) ונשמר בפרויקטים — מוסיפים רק בסוף, לא ממיינים ולא מוחקים.
// slug הוא שם קובץ התמונה (public/slabs) ולא משתנה גם כשהשם לתצוגה משתנה.
export const LUCENTE: [slug: string, he: string, en: string, series: 'PRO' | 'ULTRA', novo?: string][] = [
  ['golden-dust', 'גולדן דאסט', 'Golden Dust', 'PRO', 'נגב'],
  ['terrazzo-sabbia', 'טראצו סביה', 'Terrazzo Sabbia', 'PRO', 'טראצו סנד'],
  ['arbel-mirage', 'ארבל מיראז׳', 'Arbel Mirage', 'PRO', 'טרוורטין ארבל'],
  ['taj-mahal', 'טאג׳ מאהל', 'Taj Mahal', 'ULTRA'],
  ['taj-mahal-moon-light', 'טאג׳ מאהל מון לייט', 'Taj Mahal Moon Light', 'PRO', 'טאג׳ מאהל אוויה לייט / אביה לייט'],
  ['arctic-beige', 'ארקטיק בז׳', 'Arctic Beige', 'PRO', 'פולאר בז׳'],
  ['travertine-rosso', 'טרוונטין רוסו', 'Travertine Rosso', 'PRO', 'טרוונטין אדום'],
  ['amber', 'אמבר', 'Amber', 'ULTRA', 'ארדסיה אוטום'],
  ['taj-mahal-moon', 'טאג׳ מאהל מון', 'Taj Mahal Moon', 'PRO', 'טאג׳ מאהל אוויה / אביה'],
  ['vena-marina', 'ונה מרינה', 'Vena Marina', 'PRO', 'ארקטיק אושן'],
  ['vanilla-beige', 'ונילה בז׳', 'Vanilla Beige', 'ULTRA'],
  ['stonevale', 'סטון וייל', 'Stonevale', 'ULTRA', 'המרבל'],
  ['beige-cloud', 'בז׳ קלאוד', 'Beige Cloud', 'ULTRA'],
  ['stone-white', 'סטון ווייט', 'Stone White', 'ULTRA', 'בולוורד ווייט'],
  ['desert-sand', 'דזרט סנד', 'Desert Sand', 'PRO', 'סיאנה סנד מחוספס'],
  ['wild-timber', 'וויילד טימבר', 'Wild Timber', 'ULTRA', 'ווד אסנס אוק'],
  ['beige-harmony', 'בז׳ הרמוני', 'Beige Harmony', 'ULTRA', 'מרקנה'],
  ['mystic-euphoria', 'מיסטיק אופוריה', 'Mystic Euphoria', 'ULTRA', 'אמושן אופוריה'],
  ['mystic-hope', 'מיסטיק הופ', 'Mystic Hope', 'ULTRA', 'אמושן הופ'],
  ['antico-classico', 'אנטיקו קלאסיקו', 'Antico Classico', 'ULTRA', 'מרמו אנטיקו'],
  ['lasa-bianco', 'לאסה ביאנקו', 'Lasa Bianco', 'ULTRA', 'לאסה ווייט'],
  ['glow-ivory', 'אייבורי גלואו', 'Ivory Glow', 'ULTRA', 'גלאם אייבורי'],
  ['glow-green', 'גרין גלואו', 'Green Glow', 'ULTRA', 'גלאם גרין'],
  ['glow-violet', 'ויולט גלואו', 'Violet Glow', 'ULTRA', 'גלאם ויולט'],
  ['royal-emerald', 'רויאל אמרלד', 'Royal Emerald', 'ULTRA', 'גרין מג׳סטיק'],
  ['pietra-rock', 'פיאטרה רוק', 'Pietra Rock', 'ULTRA', 'פיאטרה גריג׳יה'],
  ['lincoln-oro', 'לינקולן אורו', 'Lincoln Oro', 'ULTRA', 'לינקולן דוראטו'],
  ['calacatta-alba', 'קלקטה מצ׳יה וצ׳יה', 'Calacatta Macchia Vecchia', 'ULTRA'],
  ['calacatta-camel', 'קלקטה קאמל', 'Calacatta Camel', 'ULTRA', 'קלקטה אורו'],
  ['vanilla-light', 'ונילה לייט', 'Vanilla Light', 'ULTRA', 'אלבסטרו'],
  ['fior-di-bosco', 'פיור די בוסקו', 'Fior di Bosco', 'ULTRA'],
  ['sahara-white', 'סהרה ווייט', 'Sahara White', 'ULTRA', 'נמיביה'],
  ['ivory-cloud', 'אייבורי קלאוד', 'Ivory Cloud', 'ULTRA', 'ארינריה סטון אייבורי'],
  ['stone-black', 'סטון בלאק', 'Stone Black', 'ULTRA', 'בולוורד בלאק'],
  ['stone-grey', 'סטון גריי', 'Stone Grey', 'ULTRA', 'בולוורד גריי'],
  ['patagonia', 'פטגוניה', 'Patagonia', 'ULTRA'],
  ['terra', 'טרה', 'Terra', 'ULTRA', 'מדרה'],
  ['bianco-travertino', 'ביאנקו טרוונטינו', 'Bianco Travertino', 'ULTRA', 'טרוונטין ווייט'],
  ['classic-white', 'קלאסיק ווייט', 'Classic White', 'ULTRA', 'טינטה יוניטה ביאנקו'],
];

// גימורים לפי "שמות חדשים לדגמי שיש" בדרייב (עמודת גימורים). מפתח: השם באנגלית באותיות קטנות.
export type Finish = 'polished' | 'matte' | 'structure';
export const FINISH_HE: Record<Finish, string> = { polished: 'מבריק', matte: 'מט', structure: 'סטרקצ׳ר' };
const MP: Finish[] = ['matte', 'polished'], M: Finish[] = ['matte'], P: Finish[] = ['polished'], ST: Finish[] = ['structure'];
const FIN: Record<string, Finish[]> = {
  'beige harmony': P, 'glow ivory': P, 'ivory glow': P, 'royal emerald': P, 'glow violet': P, 'violet glow': P, 'green glow': P, 'mystic hope': P, 'mystic euphoria': P,
  'soft mist': M, 'wild terra': M, 'travertine latte': M, 'golden sand': M, 'nova prime': M, 'cemento bianco': M, 'stone grey': M, 'stone white': M, 'stone black': M,
  'classic black': M, 'carbon rock': M, 'terrazzo grey': M, 'terrazzo sabbia': M, 'pietra terra': M, 'pietra rock': M, silvara: M, 'antico classico': M, terra: M, ocean: M,
  'travertine rosso': M, 'neo cloud': M, 'travertino sole': M, 'moon onyx': M, solara: M, 'calacatta blossom': M, 'iron blaze': M, 'nero lux': M, 'storm vein': M,
  'arbel mirage': M, amber: M, stonevale: M, 'wild timber': M, 'vena marina': P,
  'bianco travertino': ['matte', 'structure'], 'arctic beige': ST, 'ivory cloud': ST, 'travertine desert': ST, 'arctic black': ST, 'arctic sand': ST, cemento: ST, 'travertine roma': ST, 'limestone seychelles': ST, tectonic: ST,
};
/** הגימורים שהדגם מגיע בהם. דגם שלא ברשימה: מט ומבריק. */
export const finishesFor = (en?: string | null): Finish[] => FIN[(en || '').trim().toLowerCase()] || MP;
/** הגימור בפועל בפרויקט: מה שנבחר אם הדגם מגיע בו, אחרת מבריק אם יש, אחרת הראשון. */
export const stoneFinish = (p: { finish?: Finish }, en?: string | null): Finish => { const f = finishesFor(en); return p.finish && f.includes(p.finish) ? p.finish : f.includes('polished') ? 'polished' : f[0]; };
