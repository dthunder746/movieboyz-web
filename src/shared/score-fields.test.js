import { describe, expect, it } from 'vitest';

import { dailyScore, weeklyScore } from './score-fields.js';

const movie = {
  release_date: '2026-06-05',
  score: { '2026-06-04': 0, '2026-06-05': -90.5, '2026-06-07': -90.5, '2026-06-08': 20, '2026-06-20': 50 },
  score_td: 20,
};

describe('dailyScore', () => {
  it('gives each day its change in Score, up to the latest date', () => {
    expect(dailyScore(movie, '2026-06-10')).toEqual({ '2026-06-05': -90, '2026-06-08': 110 });
  });

  it('puts the lost Breakeven of a Movie that took nothing on its release date', () => {
    const flop = { release_date: '2026-06-05', score: { '2026-06-05': 0 }, score_td: -5 };
    expect(dailyScore(flop, '2026-06-10')).toEqual({ '2026-06-05': -5 });
  });

  it('is empty until the Movie has a Score', () => {
    expect(dailyScore({ ...movie, score_td: null }, '2026-06-10')).toEqual({});
  });
});

describe('weeklyScore', () => {
  it('sums the days of each ISO week', () => {
    expect(weeklyScore({ '2026-06-05': -90, '2026-06-07': 10, '2026-06-08': 110 }))
      .toEqual({ '2026-W23': -80, '2026-W24': 110 });
  });
});
