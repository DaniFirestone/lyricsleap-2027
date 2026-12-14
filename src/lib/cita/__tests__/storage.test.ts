import { describe, expect, it } from 'vitest';
import { addSongCita, emptyCitaData, putCard } from '../collection';
import { CITA_STORAGE_KEY, createLocalCitaStore, parseCitaData } from '../storage';
import { seen, song } from './helpers';

function memoryStorage() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    raw: m,
  };
}

describe('parseCitaData', () => {
  it('starts empty for missing, broken or unknown data', () => {
    expect(parseCitaData(null)).toEqual(emptyCitaData());
    expect(parseCitaData('{oops')).toEqual(emptyCitaData());
    expect(parseCitaData(JSON.stringify({ version: 99, cards: [] }))).toEqual(emptyCitaData());
  });

  it('drops malformed rows but keeps the rest', () => {
    const good = seen('a', '2026-12-20T00:00:00.000Z', '2026-12-14T00:00:00.000Z');
    const raw = JSON.stringify({
      version: 1,
      cards: [good, { sentenceId: 'b' }, { ...good, sentenceId: 'c', reviewState: { ...good.reviewState, due: 'never' } }],
      songCitas: [song('a', 'cielo', 1, '2026-12-14T00:00:00.000Z'), { id: 'x' }],
    });
    const data = parseCitaData(raw);
    expect(data.cards.map(c => c.sentenceId)).toEqual(['a']);
    expect(data.songCitas.map(s => s.id)).toEqual(['a']);
  });

  it('fills fields older data lacks', () => {
    const good = seen('a', '2026-12-20T00:00:00.000Z', '2026-12-14T00:00:00.000Z');
    const { learningSteps: _drop, ...oldState } = good.reviewState;
    const data = parseCitaData(JSON.stringify({ version: 1, cards: [{ ...good, reviewState: oldState }], settings: { audioMode: 'auto' } }));
    expect(data.cards[0].reviewState.learningSteps).toBe(0);
    expect(data.settings).toMatchObject({ audioMode: 'auto', inputStrictness: 'forgiving', newPerDay: 12 });
  });
});

describe('createLocalCitaStore', () => {
  it('round-trips through storage and clears', () => {
    const storage = memoryStorage();
    const store = createLocalCitaStore(storage);
    let data = addSongCita(emptyCitaData(), song('a', 'cielo', 1, '2026-12-14T00:00:00.000Z'));
    data = putCard(data, seen('a', '2026-12-20T00:00:00.000Z', '2026-12-14T00:00:00.000Z'));
    store.save(data);
    expect(storage.raw.has(CITA_STORAGE_KEY)).toBe(true);
    expect(store.load()).toEqual(data);
    store.clear();
    expect(store.load()).toEqual(emptyCitaData());
  });

  it('is a no-op on the server, where there is no window', () => {
    const store = createLocalCitaStore();
    expect(store.load()).toEqual(emptyCitaData());
    expect(() => store.save(emptyCitaData())).not.toThrow();
  });
});
