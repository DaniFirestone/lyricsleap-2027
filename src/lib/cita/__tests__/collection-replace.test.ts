import { describe, expect, it } from 'vitest';
import { addSongCita, emptyCitaData, putCard, replaceSongCita } from '../collection';
import { seen, song } from './helpers';

describe('replaceSongCita', () => {
  it('updates a cita in place and keeps its progress', () => {
    const a = song('a', 'cielo', 2, '2026-12-14T00:00:00.000Z');
    let data = putCard(addSongCita(emptyCitaData(), a), seen('a', '2026-12-20T00:00:00.000Z', '2026-12-14T00:00:00.000Z'));
    data = replaceSongCita(data, { ...a, gloss: 'sky' });
    expect(data.songCitas[0].gloss).toBe('sky');
    expect(data.cards).toHaveLength(1);
    expect(replaceSongCita(data, { ...a, id: 'missing' })).toBe(data);
  });
});
