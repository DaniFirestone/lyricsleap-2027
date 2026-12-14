import { describe, expect, it } from 'vitest';
import { addSongCita, emptyCitaData, putCard } from '../collection';
import { mergeCitaImport, parseCitaImport } from '../import';
import { seen, song } from './helpers';

const oldCard = (id: string, ratedAt: string) => {
  const c = seen(id, '2026-12-20T00:00:00Z', ratedAt);
  const { learningSteps: _ls, ...rs } = c.reviewState;
  return { ...c, reviewState: { ...rs, nextReview: '2026-12-20T00:00:00Z' } };
};

describe('cita import', () => {
  it("reads the old palabra cita app's cards (list or { cards })", () => {
    const list = parseCitaImport(JSON.stringify([oldCard('w001-s1', '2026-11-01T10:00:00Z')]));
    expect(list?.cardCount).toBe(1);
    expect(list!.data.cards[0].reviewState.learningSteps).toBe(0);
    expect('nextReview' in list!.data.cards[0].reviewState).toBe(false);
    const obj = parseCitaImport(JSON.stringify({ cards: [oldCard('w001-s2', '2026-11-01T10:00:00Z')] }));
    expect(obj?.cardCount).toBe(1);
  });

  it("reads this app's own export", () => {
    let d = addSongCita(emptyCitaData(), song('s1', 'luna', 0, '2026-12-10T10:00:00Z'));
    d = putCard(d, seen('s1', '2026-12-20T00:00:00Z', '2026-12-11T10:00:00Z'));
    const r = parseCitaImport(JSON.stringify({ exportedAt: 'x', ...d }));
    expect(r).toMatchObject({ cardCount: 1, citaCount: 1 });
  });

  it('returns null for files with nothing usable', () => {
    expect(parseCitaImport('not json')).toBeNull();
    expect(parseCitaImport('{}')).toBeNull();
    expect(parseCitaImport('[{"x":1}]')).toBeNull();
  });

  it('keeps the more recent review and the earliest first-seen', () => {
    const mine = putCard(emptyCitaData(), seen('w1', '2026-12-20T00:00:00Z', '2026-12-05T10:00:00Z'));
    const imported = putCard(
      putCard(emptyCitaData(), { ...seen('w1', '2026-12-25T00:00:00Z', '2026-12-09T10:00:00Z'), firstSeen: '2026-10-01T00:00:00Z' }),
      seen('w2', '2026-12-25T00:00:00Z', '2026-12-09T10:00:00Z'),
    );
    const r = mergeCitaImport(mine, imported);
    expect(r).toMatchObject({ added: 1, updated: 1 });
    const w1 = r.data.cards.find(c => c.sentenceId === 'w1')!;
    expect(w1.lastAttempt!.ratedAt).toBe('2026-12-09T10:00:00Z');
    expect(w1.firstSeen).toBe('2026-10-01T00:00:00Z');

    const older = putCard(emptyCitaData(), { ...seen('w1', '2026-12-10T00:00:00Z', '2026-11-01T10:00:00Z'), firstSeen: '2026-09-01T00:00:00Z' });
    const r2 = mergeCitaImport(mine, older);
    expect(r2).toMatchObject({ added: 0, updated: 0 });
    expect(r2.data.cards[0].lastAttempt!.ratedAt).toBe('2026-12-05T10:00:00Z');
    expect(r2.data.cards[0].firstSeen).toBe('2026-09-01T00:00:00Z');
  });
});
