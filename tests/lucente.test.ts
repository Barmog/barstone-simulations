import { describe, expect, it } from 'vitest';
import { existsSync } from 'node:fs';
import { LUCENTE, finishesFor, stoneFinish } from '../src/data/lucente';

describe('קטלוג LUCENTE (דמו)', () => {
  it('המזהים (lu + מיקום) והתמונות לא זזו: הדגם הראשון והאחרון במקומם, ולכל slug יש קובץ', () => {
    expect(LUCENTE[0][0]).toBe('golden-dust');
    expect(LUCENTE[38][0]).toBe('classic-white');
    expect(LUCENTE.length).toBe(39);
    for (const [slug] of LUCENTE) expect(existsSync(`public/slabs/${slug}.jpg`), slug).toBe(true);
    expect(new Set(LUCENTE.map((x) => x[0])).size).toBe(LUCENTE.length);
  });
  it('גימורים לפי הגיליון', () => {
    expect(finishesFor('Amber')).toEqual(['matte']);
    expect(finishesFor('Arbel Mirage')).toEqual(['matte']);
    expect(finishesFor('Stonevale')).toEqual(['matte']);
    expect(finishesFor('Wild Timber')).toEqual(['matte']);
    expect(finishesFor('Vena Marina')).toEqual(['polished']);
    expect(finishesFor('Arctic Beige')).toEqual(finishesFor('Arctic Sand'));
    expect(finishesFor('Taj Mahal')).toEqual(['matte', 'polished']);
  });
  it('פרויקט שנשמר עם גימור שהדגם לא מגיע בו נפתח בגימור הקיים', () => {
    expect(stoneFinish({ finish: 'polished' }, 'Amber')).toBe('matte');
    expect(stoneFinish({ finish: 'matte' }, 'Taj Mahal')).toBe('matte');
  });
});
