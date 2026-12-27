import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { LUCENTE, finishesFor, stoneFinish } from '../src/data/lucente';

describe('קטלוג LUCENTE (דמו)', () => {
  it('המזהים (lu + מיקום) והתמונות לא זזו: הדגם הראשון והאחרון במקומם, ולכל slug יש קובץ', () => {
    expect(LUCENTE[0][0]).toBe('golden-dust');
    expect(LUCENTE[38][0]).toBe('classic-white');
    expect(LUCENTE.length).toBeGreaterThan(39);
    for (const [slug] of LUCENTE) expect(existsSync(`public/slabs/t/${slug}.jpg`), slug).toBe(true);
    for (const [slug] of LUCENTE) expect(existsSync(`public/slabs/${slug}.jpg`), slug).toBe(true);
    expect(new Set(LUCENTE.map((x) => x[0])).size).toBe(LUCENTE.length);
  });
  it('סנכרון עם Odoo: גימורים מהרשימה גוברים, ודגם שלא ברשימה לא מוצע בדמו', async () => {
    expect(finishesFor({ en: 'Amber', finishes: ['lappato', 'silk'] })).toEqual(['lappato', 'silk']);
    expect(stoneFinish({ finish: 'polished' }, { finishes: ['brushed'] })).toBe('brushed');
    const { repo } = await import('../src/data/repo'), list = await repo.stones();
    expect(list.map((x) => x.name)).not.toContain('רויאל אמרלד'); expect(list.map((x) => x.name)).toContain('אזוה באיה');
    expect(list.find((x) => x.id === 'lu3')!.en).toBe('Taj Mahal'); expect(list.every((x) => x.finishes?.length)).toBe(true); expect(new Set(list.map((x) => x.name)).size).toBe(list.length);
  });
  it('גימורים לפי הגיליון', () => {
    expect(finishesFor({ en: 'Amber' })).toEqual(['matte']);
    expect(finishesFor({ en: 'Arbel Mirage' })).toEqual(['matte']);
    expect(finishesFor({ en: 'Stonevale' })).toEqual(['matte']);
    expect(finishesFor({ en: 'Wild Timber' })).toEqual(['matte']);
    expect(finishesFor({ en: 'Vena Marina' })).toEqual(['polished']);
    expect(finishesFor({ en: 'Arctic Beige' })).toEqual(finishesFor({ en: 'Arctic Sand' }));
    expect(finishesFor({ en: 'Taj Mahal' })).toEqual(['matte', 'polished']);
  });
  it('פרויקט שנשמר עם גימור שהדגם לא מגיע בו נפתח בגימור הקיים', () => {
    expect(stoneFinish({ finish: 'polished' }, { en: 'Amber' })).toBe('matte');
    expect(stoneFinish({ finish: 'matte' }, { en: 'Taj Mahal' })).toBe('matte');
  });
});
